import axios from "axios";
import { auth } from "./auth";
export type RecordData = Record<string, any>;
export interface Envelope<T> {
  success: boolean;
  message: string;
  data: T;
  error: null | { code: string; details: unknown };
}
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8000/api/v1",
  timeout: 120000,
});
api.interceptors.request.use(async (c) => {
  const user = auth?.currentUser;
  if (!user) throw Error("Sign in to continue");
  const token = await user.getIdToken();
  c.headers.Authorization = "Bearer " + token;
  if (c.url === "/auth/verify") c.data = { id_token: token };
  return c;
});
api.interceptors.response.use(
  (r) => r,
  async (e) => {
    const { response: r, config: c } = e;
    if (r?.status === 401 && !c.retried && auth?.currentUser) {
      c.retried = true;
      await auth.currentUser.getIdToken(true);
      return api(c);
    }
    let d = r?.data;
    if (typeof ReadableStream !== "undefined" && d instanceof ReadableStream)
      try {
        d = await new Response(d).json();
      } catch {
        d = null;
      }
    if (d instanceof Blob)
      try {
        d = JSON.parse(await d.text());
      } catch {
        d = null;
      }
    const messages: Record<number, string> = {
      401: "Your session expired. Sign in again.",
      403: "You don’t have access to this item.",
      404: "No matching record was found.",
      413: "This file is too large. Choose a smaller PDF.",
      422: "Check your inputs and try again.",
      429: "Too many requests. Try again shortly.",
      500: "The service could not complete your request. Please try again.",
      502: "The connected service is unavailable. Try again shortly.",
      503: "This feature is currently unavailable.",
    };
    const status = r?.status;
    const details = d?.error?.details ?? d?.detail;
    const issues =
      status === 422 && Array.isArray(details)
        ? details.slice(0, 3).map((item) => {
            const field = String(
              item?.field || item?.loc?.at(-1) || "Input",
            ).replaceAll("_", " ");
            return (
              field[0].toUpperCase() +
              field.slice(1) +
              " — " +
              (item?.issue || item?.msg || "Check this value")
            );
          })
        : [];
    const studioFailure =
      status === 502 && c?.url === "/studio/generate-cards"
        ? String(d?.error?.code || "").startsWith("AI_")
          ? "The AI could not generate this deck. Try again or choose a smaller section."
          : "Could not confirm the new deck. Check your cards before trying again."
        : status === 502 && c?.url?.startsWith("/studio/exams/")
          ? "The exam service could not confirm your submission."
          : "";
    const message =
      (d?.error?.code === "COMPILER_BUSY" &&
        "The compiler is busy. No score was recorded. Retry or change compiler.") ||
      studioFailure ||
      issues.join(" · ") ||
      (status &&
      status < 500 &&
      ![401, 403, 413, 429].includes(status) &&
      typeof d?.message === "string"
        ? d.message
        : "") ||
      messages[status] ||
      (e.code === "ECONNABORTED"
        ? "This is taking longer than expected. Try again."
        : e.code === "ERR_NETWORK"
          ? "Cannot reach StudyMind. Check your connection and try again."
          : e.message);
    throw Object.assign(Error(message), { status });
  },
);
export async function request<T = RecordData>(
  url: string,
  method = "get",
  data?: unknown,
  progress?: (n: number) => void,
  signal?: AbortSignal,
) {
  const pdf = /\/(export|download)$/.test(url);
  const r = await api.request<Envelope<T>>({
    method,
    url,
    data,
    signal,
    responseType: pdf ? "blob" : "json",
    onUploadProgress: (e) => progress?.(Math.round((e.progress || 0) * 100)),
  });
  if (pdf && r.data instanceof Blob) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(r.data);
    a.download = url.split("/")[1] + ".pdf";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    return null;
  }
  if (!r.data.success) throw Error(r.data.message);
  return r.data.data;
}
