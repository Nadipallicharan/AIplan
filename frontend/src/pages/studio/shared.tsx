import { useEffect, useState } from "react";
import { api, request, type RecordData } from "../../services/api";
import { auth } from "../../services/auth";
import { client, useData } from "../../app/providers";
import type { TutorChatRequest } from "../../types/requests";
export type Row = RecordData;
export const localDate = (delta = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + delta);
  return d.toLocaleDateString("sv-SE");
};
export const userKey = (key: string) =>
  "studymind:" + auth?.currentUser?.uid + ":" + key;
export function useSaved<T>(key: string, initial: T) {
  const id = userKey(key);
  const [v, set] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem(id) || "null") ?? initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(id, JSON.stringify(v));
    } catch {}
  }, [v, id]);
  return [v, set] as const;
}
export function useTask() {
  const [busy, set] = useState(""),
    [error, fail] = useState(""),
    [notice, tell] = useState("");
  async function run(
    fn: () => Promise<unknown>,
    status = "Working…",
    done = "",
  ) {
    if (busy) return;
    set(status);
    fail("");
    tell("");
    try {
      await fn();
      tell(done);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      set("");
    }
  }
  return {
    run,
    busy,
    fail,
    tell,
    feedback: (
      <>
        {busy && (
          <p className="skeleton" role="status">
            {busy}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        {notice && (
          <p role="status" className="toast">
            {notice}
          </p>
        )}
      </>
    ),
  };
}
export async function sync() {
  await client.invalidateQueries({ queryKey: ["/studio"] });
}
export async function patch(data: Row) {
  await request("/studio", "patch", data);
  await sync();
}
export async function addItem(
  list: "annotations" | "bookmarks" | "applications",
  item: Row,
) {
  const p = await request("/studio");
  await patch({ [list]: [item, ...(p?.[list] || [])] });
}
export function MaterialPicker({
  value,
  select,
}: {
  value: string;
  select: (s: string) => void;
}) {
  const q = useData("/studio/materials");
  return (
    <label>
      Course material
      <select value={value} onChange={(e) => select(e.target.value)}>
        <option value="">No document · use topic only</option>
        {q.data?.items?.map((m: Row) => (
          <option key={m.id} value={m.kind + ":" + m.id}>
            {m.kind} · {m.name}
          </option>
        ))}
      </select>
      {q.error && <small>{q.error.message}</small>}
    </label>
  );
}
export function source(topic: string, id: string) {
  const [kind, item_id] = id.split(":");
  return { topic, ...(item_id ? { kind, item_id } : {}) };
}
export function download(
  content: string | Blob,
  name: string,
  type = "text/markdown",
) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    content instanceof Blob ? content : new Blob([content], { type }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
export async function word(text: string) {
  const { Document, Packer, Paragraph } = await import("docx");
  const doc = new Document({
    sections: [
      { children: text.split("\n").map((line) => new Paragraph(line)) },
    ],
  });
  download(await Packer.toBlob(doc), "studymind.docx");
}
export async function stream(
  payload: TutorChatRequest,
  signal: AbortSignal,
  show: (v: string) => void,
) {
  const r = await api
    .post("/tutor/stream", payload, {
      adapter: "fetch",
      responseType: "stream",
      signal,
    })
    .catch((e) => {
      if ([404, 405, 501].includes(e.status)) return null;
      throw e;
    });
  if (!r) {
    const { language, mode, ...compatible } = payload;
    if (mode === "documents" && !payload.use_rag)
      throw Error(
        "Document-only chat needs the updated tutor. Reopen StudyMind after the server updates.",
      );
    return await request("/tutor/chat", "post", compatible, undefined, signal);
  }
  const reader = r.data.pipeThrough(new TextDecoderStream()).getReader();
  let tail = "",
    partial = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const lines = (tail + value).split("\n");
      tail = lines.pop() || "";
      for (const line of lines) {
        if (!line) continue;
        const part = JSON.parse(line);
        if (part.error) throw Error(part.error);
        if (part.result) return part.result;
        if (part.delta) {
          partial += part.delta;
          show(partial);
        }
      }
    }
    throw Error(
      "The connection ended before the answer finished. Retry your question.",
    );
  } finally {
    reader.releaseLock();
  }
}
export const languages: Record<string, string> = {
  Telugu: "te-IN",
  Hindi: "hi-IN",
  English: "en-IN",
  Tamil: "ta-IN",
  French: "fr-FR",
  Spanish: "es-ES",
};
export function speak(text: string, lang = "English") {
  if (!("speechSynthesis" in window))
    throw Error("Speech playback is not available in this browser.");
  speechSynthesis.cancel();
  const voices = speechSynthesis
    .getVoices()
    .filter((v) => v.lang.startsWith(languages[lang]?.split("-")[0] || "en"));
  for (const paragraph of text.split(/\n+/)) {
    const cleaned = paragraph.replace(/^[AB]:\s*/, "").replace(/[*#_`]/g, "");
    for (const sentence of cleaned.match(/.{1,180}(?:\s|$)|.{1,180}/g) || []) {
      const u = new SpeechSynthesisUtterance(sentence);
      u.lang = languages[lang] || "en-IN";
      if (voices.length)
        u.voice = voices[paragraph.startsWith("B:") ? 1 % voices.length : 0];
      speechSynthesis.speak(u);
    }
  }
}
export function dictate(
  lang: string,
  onText: (text: string) => void,
  onError: (text: string) => void,
) {
  const Speech =
    (window as any).SpeechRecognition ||
    (window as any).webkitSpeechRecognition;
  if (!Speech) {
    onError("Voice input is unavailable in this browser.");
    return;
  }
  const mic = new Speech();
  mic.lang = languages[lang] || "en-IN";
  mic.onresult = (e: any) => onText(e.results[0][0].transcript);
  mic.onerror = () =>
    onError("No speech detected. Check your browser microphone permission.");
  mic.start();
  return mic;
}
export async function ocr(file: File) {
  return (await readPhotos([file]))[0];
}
export async function readPhotos(
  files: File[],
  progress?: (page: number) => void,
) {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    workerPath: location.origin + "/ocr/worker.min.js",
    corePath: location.origin + "/ocr/tesseract-core-lstm.wasm.js",
    langPath: location.origin + "/ocr",
  });
  try {
    const pages: string[] = [];
    for (const [i, file] of files.entries()) {
      progress?.(i + 1);
      const prefix = "Page " + (i + 1) + " (" + file.name + ")";
      if (file.size > 12000000)
        throw Error(prefix + " exceeds 12 MB. Choose a smaller image.");
      const r = await worker.recognize(file).catch(() => {
        throw Error(
          prefix + " could not be read. Replace that photo and retry.",
        );
      });
      if (!r.data.text.trim())
        throw Error(prefix + " has no readable text. Try a clearer photo.");
      pages.push(r.data.text.trim());
    }
    return pages;
  } finally {
    await worker.terminate();
  }
}
