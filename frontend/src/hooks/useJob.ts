import { useEffect, useRef } from "react";
import { request, type RecordData } from "../services/api";
export async function resolveJob(
  value: RecordData | null,
  signal: AbortSignal,
  status: (s: string) => void,
) {
  if (!value?.job_id) return value;
  for (let i = 0; !signal.aborted; i++) {
    if (i >= 24)
      throw Error(
        "Processing is taking longer than expected. Reopen the document later to check its status.",
      );
    status(i ? "Processing" : "Pending");
    await new Promise((r) => setTimeout(r, Math.min(1000 * 2 ** i, 15000)));
    const job = await request(
      "/jobs/" + encodeURIComponent(value.job_id),
      "get",
      undefined,
      undefined,
      signal,
    );
    if (job?.status === "completed") return job.result;
    if (job?.status === "failed") throw Error(job.error || "Job failed");
  }
  throw Error("Cancelled");
}
export function useJob() {
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  return () => {
    active.current?.abort();
    active.current = new AbortController();
    return active.current.signal;
  };
}
