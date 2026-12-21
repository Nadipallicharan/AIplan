import { useState } from "react";
import { ArrowRight, BookOpen, Check, RotateCcw } from "lucide-react";
import { Reading, CopyButton } from "../../components/ui/Reading";

export type Source = {
  document_id: string;
  page_number: number;
  excerpt: string;
};
export type ResponseData = {
  allowed: boolean;
  category: string;
  answer: string;
  conversation_id?: string;
  sources?: Source[];
};
export type DocumentRef = { id: string; name: string; pages?: number };
export type Question = {
  question: string;
  options: string[];
  correct_answer: string;
  explanation: string;
};
export type QuizData = { topic: string; questions: Question[] };
export function decision(category: string) {
  switch (category) {
    case "AMBIGUOUS":
      return "More context needed";
    case "NON_EDUCATIONAL":
      return "Study questions only";
    default:
      return "Request declined";
  }
}
export function Answer({
  value,
  documents,
}: {
  value: ResponseData;
  documents: DocumentRef[];
}) {
  const sources = value.sources || [];
  return (
    <div className="answer">
      {!value.allowed && (
        <span className="notice">{decision(value.category)}</span>
      )}
      <Reading text={value.answer} />
      {sources.length > 0 && (
        <details className="citations">
          <summary>
            <BookOpen size={16} /> {sources.length} source
            {sources.length === 1 ? "" : "s"}
          </summary>
          {sources.map((s, i) => (
            <blockquote key={i}>
              <b>
                {documents.find((d) => d.id === s.document_id)?.name ||
                  "Study material"}{" "}
                · Page {s.page_number}{" "}
                <button
                  onClick={() =>
                    window.open(
                      "/studio?tab=Documents&doc=" +
                        encodeURIComponent(s.document_id) +
                        "&page=" +
                        s.page_number,
                      "_blank",
                      "noopener",
                    )
                  }
                >
                  Open page
                </button>
              </b>
              <p>{s.excerpt}</p>
            </blockquote>
          ))}
        </details>
      )}
      {value.allowed && <CopyButton text={() => value.answer} />}
    </div>
  );
}
export function validQuiz(v: QuizData) {
  return (
    Array.isArray(v?.questions) &&
    v.questions.length > 0 &&
    v.questions.every(
      (q) =>
        typeof q?.question === "string" &&
        Array.isArray(q.options) &&
        q.options.length > 1 &&
        q.options.every((x) => typeof x === "string") &&
        typeof q.correct_answer === "string" &&
        correctIndex(q) >= 0 &&
        correctIndex(q) < q.options.length,
    )
  );
}
function correctIndex(q: Question) {
  const answer = q.correct_answer.trim();
  const exact = q.options.findIndex((x) => x === answer);
  if (exact >= 0) return exact;
  return /^[A-Z](?:\)|\.|$)/i.test(answer)
    ? answer.toUpperCase().charCodeAt(0) - 65
    : -1;
}
export function Practice({ quiz }: { quiz: QuizData }) {
  const [choices, choose] = useState<number[]>([]),
    [i, move] = useState(0);
  const q = quiz.questions[i],
    picked = choices[i],
    score = choices.filter(
      (c, k) => c === correctIndex(quiz.questions[k]),
    ).length;
  if (!q)
    return (
      <div className="practice">
        <small>Practice complete</small>
        <h2>
          {score} / {choices.length} correct
        </h2>
        <button
          onClick={() => {
            choose([]);
            move(0);
          }}
        >
          <RotateCcw size={16} /> Try again
        </button>
      </div>
    );
  return (
    <div className="practice">
      <header>
        <strong>{quiz.topic}</strong>
        <small>
          Question {i + 1} of {quiz.questions.length}
        </small>
      </header>
      <progress value={choices.length} max={quiz.questions.length} />
      <Reading text={q.question} />
      {q.options.map((x, n) => (
        <button
          key={n}
          disabled={picked != null}
          className={
            picked == null
              ? ""
              : correctIndex(q) === n
                ? "correct"
                : picked === n
                  ? "miss"
                  : ""
          }
          onClick={() => choose([...choices, n])}
        >
          {x}
          {picked != null && correctIndex(q) === n && <Check size={17} />}
        </button>
      ))}
      {picked != null && (
        <>
          <strong>
            {picked === correctIndex(q)
              ? "Correct!"
              : "Review the highlighted answer"}
          </strong>
          <Reading text={q.explanation || ""} />
          <button className="primary" onClick={() => move(i + 1)}>
            {i + 1 === quiz.questions.length ? "See score" : "Next question"}
            <ArrowRight size={16} />
          </button>
        </>
      )}
    </div>
  );
}
