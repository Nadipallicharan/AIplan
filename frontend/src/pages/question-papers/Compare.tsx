import { useState } from "react";
import { Link } from "react-router-dom";
import { request, type RecordData as Row } from "../../services/api";
import { useTask } from "../studio/shared";

export function Compare({
  papers,
}: {
  papers: { id: string; name: string }[];
}) {
  const [ids, pick] = useState<string[]>([]),
    [result, show] = useState<
      { name: string; count: number; papers: number }[] | null
    >(null);
  const { busy, feedback, run } = useTask();
  return (
    <section>
      <h3>Compare past papers</h3>
      <p>
        Choose two to five analyzed papers from the same subject. Topics are
        matched by name.
      </p>
      {papers.map((p) => (
        <label key={p.id} className="doc">
          <input
            type="checkbox"
            disabled={!!busy || (ids.length >= 5 && !ids.includes(p.id))}
            checked={ids.includes(p.id)}
            onChange={(e) => {
              show(null);
              pick(
                e.target.checked
                  ? [...ids, p.id]
                  : ids.filter((i) => i !== p.id),
              );
            }}
          />
          {p.name}
        </label>
      ))}
      <button
        disabled={ids.length < 2 || !!busy}
        onClick={() =>
          run(async () => {
            const rows = new Map<
              string,
              { name: string; count: number; papers: number }
            >();
            await Promise.all(
              ids.map(async (id) => {
                const paper = await request(
                  "/question-papers/" + encodeURIComponent(id) + "/analysis",
                ).catch((err) => {
                  if (err.status === 404)
                    throw Error(
                      "Analyze " +
                        papers.find((p) => p.id === id)?.name +
                        " first.",
                    );
                  throw err;
                });
                const seen = new Set<string>();
                for (const q of (paper?.questions || []) as Row[]) {
                  const name = String(q.topic || "").trim(),
                    key = name.toLowerCase().replace(/\s+/g, " ");
                  if (!key || key === "unclassified") continue;
                  const row = rows.get(key) || { name, count: 0, papers: 0 };
                  row.count++;
                  if (!seen.has(key)) row.papers++;
                  seen.add(key);
                  rows.set(key, row);
                }
              }),
            );
            show(
              [...rows.values()]
                .filter((r) => r.papers > 1)
                .sort((a, b) => b.papers - a.papers || b.count - a.count),
            );
          }, "Comparing topics…")
        }
      >
        Find repeated topics
      </button>
      {feedback}
      {result?.length === 0 && <p>No topic names matched across papers.</p>}
      {result?.map((r) => (
        <div className="study-row" key={r.name}>
          <b>{r.name}</b>
          <p>
            {r.count} questions across {r.papers} of {ids.length} papers
          </p>
          <progress max={ids.length} value={r.papers} />
          <Link
            to={
              "/studio?tab=Exam&topic=" +
              encodeURIComponent(r.name.slice(0, 120))
            }
          >
            Practice →
          </Link>
        </div>
      ))}
    </section>
  );
}
