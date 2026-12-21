import VoiceCoach from "./VoiceCoach";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  Mic2,
  GraduationCap,
  RotateCcw,
} from "lucide-react";
import { Reading } from "../../components/ui/Reading";
import { request } from "../../services/api";
import { useData } from "../../app/providers";
import { useSaved, userKey, localDate, type Row } from "./shared";
import "./lesson.css";

async function ask(message: string, conversation_id?: string) {
  const result = await request("/tutor/chat", "post", {
    message,
    conversation_id,
    mode: "deep",
    use_rag: false,
  });
  if (!result?.answer || result.allowed === false)
    throw Error(result?.answer || "No explanation arrived. Please try again.");
  return result;
}

export function Lesson({
  topic,
  context = "",
}: {
  topic: string;
  context?: string;
}) {
  const q = useQuery({
    queryKey: [userKey("guided-lesson"), topic, context],
    queryFn: () =>
      ask(
        "Teach a complete study lesson on " +
          topic.slice(0, 300) +
          ". " +
          (context
            ? "Connect it to these concept map relationships: " +
              context.slice(0, 1200) +
              ". "
            : "") +
          "Use clear Markdown headings. Start with the definition, purpose and prerequisites. Explain how it works step by step from basics to advanced ideas, solve a realistic example in full, explain a common misconception, then summarize key exam points. End with one application question for the student to answer without giving its solution.",
      ),
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  const [check, show] = useState(false);
  if (q.isError)
    return (
      <div role="alert">
        {q.error.message}{" "}
        <button onClick={() => void q.refetch()}>Retry lesson</button>
      </div>
    );
  if (!q.data)
    return (
      <p role="status" className="skeleton">
        Preparing a lesson on {topic}…
      </p>
    );
  return (
    <article className="guided">
      <div className="lesson-steps">
        <button aria-pressed={!check} onClick={() => show(false)}>
          <BookOpen size={16} />1 · Learn
        </button>
        <button aria-pressed={check} onClick={() => show(true)}>
          <Mic2 size={16} />2 · Teach back
        </button>
        <Link
          to={
            "/studio?tab=Exam&topic=" + encodeURIComponent(topic.slice(0, 120))
          }
        >
          <GraduationCap size={17} />3 · Quiz
        </Link>
      </div>
      {!check ? (
        <>
          <Reading text={q.data.answer} />
          <button className="primary" onClick={() => show(true)}>
            Try without notes <ArrowRight size={16} />
          </button>
        </>
      ) : (
        <VoiceCoach topic={topic} conversation={q.data.conversation_id} />
      )}
    </article>
  );
}

export default function Learn() {
  const plan = useData("/semester/current");
  const next = (plan.data?.sessions || []).find(
    (s: Row) =>
      s.status !== "completed" &&
      s.scheduled_date >= localDate() &&
      s.subject !== "Covered Topics",
  );
  const [recent, save] = useSaved<string[]>("recent-lessons", []);
  const [text, write] = useState(""),
    [topic, choose] = useState("");
  function start(value: string) {
    const t = value.trim().slice(0, 120);
    if (!t) return;
    choose(t);
    write(t);
    save([t, ...recent.filter((v) => v !== t)].slice(0, 5));
  }
  return (
    <div className="lesson-home">
      {topic ? (
        <section>
          <header>
            <h2>{topic}</h2>
            <button
              onClick={() => {
                choose("");
                write("");
              }}
            >
              <RotateCcw size={15} /> Change topic
            </button>
          </header>
          <Lesson key={topic} topic={topic} />
        </section>
      ) : (
        <>
          <section>
            <VoiceCoach />
          </section>
          <section className="lesson-start">
            <small>GUIDED LESSON</small>
            <h2>Can you teach it back?</h2>
            <p>
              Learn from a worked example, explain it in your own words and get
              feedback before a quiz.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                start(text);
              }}
            >
              <input
                aria-label="Lesson topic"
                value={text}
                onChange={(e) => write(e.target.value)}
                maxLength={120}
                placeholder="What do you want to understand?"
              />
              <button className="primary" disabled={!text.trim()}>
                Start lesson <ArrowRight size={16} />
              </button>
            </form>
            <div className="row-actions">
              {["Binary search", "Newton’s laws", "Compound interest"].map(
                (t) => (
                  <button key={t} onClick={() => start(t)}>
                    {t}
                  </button>
                ),
              )}
            </div>
          </section>
          {next && (
            <section>
              <small>FROM YOUR SEMESTER PLAN · {next.scheduled_date}</small>
              <header>
                <h3>{next.topic}</h3>
                <button
                  onClick={() => start(next.subject + " — " + next.topic)}
                >
                  Study now <ArrowRight size={15} />
                </button>
              </header>
            </section>
          )}
          {!!recent.length && (
            <section>
              <h3>Revisit a topic</h3>
              <div className="row-actions">
                {recent.map((t) => (
                  <button key={t} onClick={() => start(t)}>
                    {t}
                  </button>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
