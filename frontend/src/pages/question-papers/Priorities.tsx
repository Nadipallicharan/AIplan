import { useState } from "react";
import { Link } from "react-router-dom";
import type { RecordData as Row } from "../../services/api";

export function priorities(questions: Row[], minutes: number) {
  const marks =
    questions.length > 0 &&
    questions.every(
      (q) => Number.isFinite(Number(q.marks)) && Number(q.marks) > 0,
    );
  const groups = new Map<
    string,
    { name: string; count: number; weight: number }
  >();
  for (const q of questions) {
    const name =
      String(q.topic || q.concept || q.unit || "").trim() || "Other questions";
    const key = name.toLowerCase().replace(/\s+/g, " ");
    const g = groups.get(key) || { name, count: 0, weight: 0 };
    g.count++;
    g.weight += marks ? Number(q.marks) : 1;
    groups.set(key, g);
  }
  const sorted = [...groups.values()].sort(
    (a, b) => b.weight - a.weight || b.count - a.count,
  );
  const total = sorted.reduce((n, g) => n + g.weight, 0);
  const rows = sorted.map((g) => ({
    ...g,
    share: g.weight / total,
    time: Math.floor((minutes * g.weight) / total),
  }));
  const spare = minutes - rows.reduce((n, g) => n + g.time, 0);
  [...rows]
    .sort((a, b) => b.share * minutes - b.time - (a.share * minutes - a.time))
    .slice(0, spare)
    .forEach((g) => g.time++);
  return { marks, rows };
}
export function Priorities({ questions }: { questions: Row[] }) {
  const [minutes, set] = useState(60);
  const { marks, rows } = priorities(questions, minutes);
  if (!rows.length) return null;
  return (
    <section>
      <h3>What to study first</h3>
      <p>
        {marks
          ? "Ranked by marks across all detected questions, including optional ones."
          : "Some marks are missing, so each question counts equally."}{" "}
        Check the extracted questions below before planning your revision.
      </p>
      <label>
        Available study time
        <select value={minutes} onChange={(e) => set(Number(e.target.value))}>
          {[30, 60, 90, 120, 180, 240].map((t) => (
            <option key={t} value={t}>
              {t} minutes
            </option>
          ))}
        </select>
      </label>
      {rows.map((g, i) => (
        <article className="paper-priority" key={g.name}>
          <small>
            {i === 0 ? "START HERE" : "PRIORITY " + (i + 1)} ·{" "}
            {g.time ? g.time + " min" : "Quick review"}
          </small>
          <h3>{g.name}</h3>
          <span>
            {g.count} {g.count === 1 ? "question" : "questions"}
            {marks ? " · " + g.weight + " marks" : ""} ·{" "}
            {Math.round(100 * g.share)}% of {marks ? "marks" : "questions"}
          </span>
          <progress value={g.share} max={1} />
          <div className="row-actions">
            <Link
              to="/tutor"
              state={{
                prompt:
                  "Help me revise " +
                  g.name +
                  " for my exam. Walk me through a sample question and the key marking points.",
              }}
            >
              Study with AI
            </Link>
            <Link
              to={
                "/studio?tab=Exam&topic=" +
                encodeURIComponent(g.name.slice(0, 120))
              }
            >
              Practice →
            </Link>
          </div>
        </article>
      ))}
    </section>
  );
}
