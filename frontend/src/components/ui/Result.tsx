import { Priorities } from "../../pages/question-papers/Priorities";
import { Link } from "react-router-dom";
import { lazy, Suspense } from "react";
import { ArrowUpRight, CheckCircle2, CircleX, FileText } from "lucide-react";
import { Chart } from "../charts/Visuals";
import type { RecordData as Row } from "../../services/api";
import { Reading, CopyButton } from "./Reading";
import { Answer } from "../../pages/tutor/Answer";

const Graph = lazy(() => import("../../pages/concept-maps"));
type Save = (value: Row) => void;
const titleCase = (s: string) =>
  s.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
export const titleOf = (x: Row) =>
  x.title ||
  x.name ||
  x.challenge_title ||
  x.partner?.display_name ||
  x.chapter ||
  x.headline ||
  x.display_name ||
  x.heading ||
  x.filename ||
  x.topic ||
  x.subject;
function Stat({ title, value }: { title: string; value: string | number }) {
  return (
    <div>
      <small>{title}</small>
      <b>{value ?? "—"}</b>
    </div>
  );
}
function LinkOut({ url, title }: { url: string; title: string }) {
  if (!/^https?:\/\//i.test(url)) return null;
  return (
    <a className="linkout" target="_blank" rel="noreferrer" href={url}>
      {title}
      <ArrowUpRight size={15} />
    </a>
  );
}
function List({ values }: { values?: string[] }) {
  if (!values?.length) return null;
  return (
    <ul className="points">
      {values.map((s, i) => (
        <li key={i}>
          <Reading text={String(s)} />
        </li>
      ))}
    </ul>
  );
}
function Report({ data: v }: { data: Row }) {
  const m = v.metrics;
  return (
    <div className="result">
      <header>
        <h3>Study report</h3>
        <p>
          {v.start_date} – {v.end_date}
        </p>
      </header>
      <div className="metrics">
        <Stat title="Study hours" value={m.total_study_hours} />
        <Stat
          title="Sessions completed"
          value={m.completed_sessions + " / " + m.total_scheduled_sessions}
        />
        <Stat title="Topic completion" value={m.topic_completion_rate + "%"} />
        <Stat
          title="Assessment average"
          value={
            m.average_assessment_score == null
              ? "—"
              : m.average_assessment_score + "%"
          }
        />
        <Stat title="Missed sessions" value={m.missed_sessions} />
        <Stat
          title="Revision consistency"
          value={m.revision_consistency + "%"}
        />
      </div>
      {v.subject_performance?.length > 0 && (
        <>
          <h3>Hours by subject</h3>
          <Chart rows={v.subject_performance} />
          {v.subject_performance.map((s: Row) => (
            <label key={s.subject}>
              {s.subject} · {s.completed} of {s.total} sessions
              <progress max={100} value={s.completion_rate} />
            </label>
          ))}
        </>
      )}
      <List values={v.recommendations} />
    </div>
  );
}
function Note({ note: v }: { note: Row }) {
  return (
    <div className="result note">
      <small>{v.subject}</small>
      <h2>{v.title}</h2>
      {v.summary && <Reading text={v.summary} />}
      {v.structured_notes?.map((n: Row, i: number) => (
        <div key={i}>
          <h3>{n.heading}</h3>
          <Reading text={n.explanation} />
          <List values={n.bullet_points} />
        </div>
      ))}
      {v.definitions?.length > 0 && (
        <div>
          <h3>Definitions</h3>
          {v.definitions.map((x: Row, i: number) => (
            <details key={i}>
              <summary>{x.term}</summary>
              <Reading text={x.definition} />
            </details>
          ))}
        </div>
      )}
      {v.formulas?.map((x: Row, i: number) => (
        <div className="inset" key={i}>
          <strong>{x.name}</strong>
          <Reading text={x.expression} />
          <p>{x.description}</p>
        </div>
      ))}
      {["key_points", "concise_notes", "revision_sheet"].map(
        (k) =>
          v[k]?.length > 0 && (
            <details key={k}>
              <summary>{titleCase(k)}</summary>
              <List values={v[k]} />
            </details>
          ),
      )}
    </div>
  );
}
function Roadmap({ data: v }: { data: Row }) {
  return (
    <div className="result">
      <h3>{v.title}</h3>
      {v.roadmap?.map((x: Row) => (
        <div className="line" key={x.subject}>
          <b>{x.subject}</b>
          <span>
            {x.sessions} sessions · {x.first_date} – {x.last_date}
          </span>
        </div>
      ))}
      {v.unscheduled_topics?.length > 0 && (
        <>
          <h3>Still to schedule</h3>
          <List
            values={v.unscheduled_topics.map(
              (x: Row) => x.subject + " · " + x.topic,
            )}
          />
        </>
      )}
      {v.subjects?.map((s: Row, i: number) => (
        <div key={i}>
          <h3>{s.name}</h3>
          {s.units?.map((u: Row, j: number) => (
            <details key={j}>
              <summary>
                Unit {u.unit_number} · {u.title}
              </summary>
              {u.topics?.map((t: Row, k: number) => (
                <div className="line" key={k}>
                  <span>{t.name}</span>
                  <small>
                    {t.estimated_hours} h · Difficulty {t.difficulty}/5
                  </small>
                </div>
              ))}
            </details>
          ))}
        </div>
      ))}
      {v.analysis_notes && <Reading text={v.analysis_notes} />}
    </div>
  );
}
function Paper({ data: v }: { data: Row }) {
  return (
    <div className="result">
      <h3>
        {v.subject} · {v.total_questions} questions
      </h3>
      {v.partial && (
        <p role="alert">
          Only the first 35,000 characters were analyzed. Split longer papers
          into sections.
        </p>
      )}
      {v.questions?.some((q: Row) => Number(q.marks) > 0) && (
        <p>
          {v.questions.reduce(
            (n: number, q: Row) => n + (Number(q.marks) || 0),
            0,
          )}{" "}
          marks identified, including optional questions
        </p>
      )}
      <Priorities questions={v.questions || []} />
      {Object.keys(v.unit_distribution || {}).length > 0 && (
        <Chart
          rows={Object.entries(v.unit_distribution).map(([subject, count]) => ({
            subject,
            count,
          }))}
          metric="count"
        />
      )}
      {v.recurring_concepts?.length > 0 && (
        <>
          <h3>Recurring concepts</h3>
          <List
            values={v.recurring_concepts.map(
              (x: Row) => x.concept + " · " + x.count + " times",
            )}
          />
        </>
      )}
      <details>
        <summary>Review questions</summary>
        {v.questions?.map((q: Row, i: number) => (
          <div key={i} className="inset">
            <small>
              {[q.unit, q.topic, q.difficulty, q.marks && q.marks + " marks"]
                .filter(Boolean)
                .join(" · ")}
            </small>
            <Reading text={q.text} />
            <Link
              to="/tutor"
              state={{
                prompt:
                  "Solve this exam question step by step and explain how marks are awarded. " +
                  q.text,
              }}
            >
              Work through with AI →
            </Link>
          </div>
        ))}
      </details>
      <p>{v.disclaimer}</p>
    </div>
  );
}
function Submission({ data: v }: { data: Row }) {
  return (
    <div className="result">
      <h3>{v.challenge_title}</h3>
      <div className="metrics">
        <Stat
          title="Tests passed"
          value={v.passed_count + " / " + v.total_tests}
        />
        <Stat title="Score" value={v.score + "%"} />
        <Stat title="Verdict" value={titleCase(v.verdict)} />
      </div>
      {v.results?.map((x: Row, i: number) => (
        <div key={i}>
          <div className="line">
            {x.passed ? (
              <CheckCircle2 color="var(--good)" size={18} />
            ) : (
              <CircleX color="var(--bad)" size={18} />
            )}
            Test {x.test_case} · {x.status}
            {x.time && <small>{x.time}s</small>}
          </div>
          {x.stderr && <pre>{x.stderr}</pre>}
        </div>
      ))}
    </div>
  );
}
function Guides({ data: v, save }: { data: Row; save?: Save }) {
  return (
    <div className="result">
      <h3>
        {v.subject} · {v.topic}
      </h3>
      {["verified_web_resources", "recommended_study_guides"].map(
        (k) =>
          v[k]?.length > 0 && (
            <div key={k}>
              <h3>
                {k === "verified_web_resources"
                  ? "Web resources"
                  : "Study guides"}
              </h3>
              {v[k].map((item: Row, i: number) => (
                <div className="inset" key={i}>
                  <strong>{item.title}</strong>
                  <p>{item.description}</p>
                  <div className="line">
                    {item.url ? (
                      <LinkOut url={item.url} title="Visit resource" />
                    ) : (
                      <small>{item.search_query}</small>
                    )}
                    {save && (
                      <button
                        onClick={() =>
                          save({ ...item, subject: v.subject, topic: v.topic })
                        }
                      >
                        Save favorite
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ),
      )}
      <List values={v.study_tips} />
    </div>
  );
}
function Room({ data: v }: { data: Row }) {
  const room = v.room || v;
  return (
    <div className="result">
      <h3>{room.name || "Group progress"}</h3>
      <p>{room.description}</p>
      {room.invite_code && (
        <div className="line">
          <span>
            Invite code · <b>{room.invite_code}</b>
          </span>
          <CopyButton text={() => room.invite_code} />
        </div>
      )}
      {v.total_goals != null && (
        <div className="metrics">
          <Stat title="Members" value={v.member_count} />
          <Stat title="Active goals" value={v.active_goals} />
          <Stat title="Completed" value={v.completed_goals} />
        </div>
      )}
      {(v.members || v.participation)?.map((m: Row, i: number) => (
        <div className="line" key={i}>
          <b>{m.display_name || titleCase(m.role) + " " + (i + 1)}</b>
          <small>
            {m.contributions || 0} contributions · {m.goals_completed || 0}{" "}
            goals
          </small>
        </div>
      ))}
      {v.goals?.length > 0 && <h3>Shared goals</h3>}
      {v.goals?.map((g: Row, i: number) => (
        <div className="inset" key={i}>
          <Result value={g} />
        </div>
      ))}
    </div>
  );
}
// Keep transport fields out of the reading view. Unsupported fields stay private by default.
const details = [
  "subject",
  "topic",
  "display_name",
  "institution",
  "degree",
  "semester",
  "preferred_language",
  "daily_study_goal_hours",
  "subjects",
  "credits",
  "target_grade",
  "difficulty",
  "language",
  "technologies",
  "completed_date",
  "issuer",
  "issue_date",
  "target_date",
  "status",
  "skills",
  "strengths",
  "learning_style",
  "available_time_slots",
  "academic_goals",
  "total_pages",
  "exam_year",
  "member_count",
  "my_role",
  "resource_type",
  "depth",
  "topics",
  "chapter",
  "due_date",
  "date",
  "task",
  "assignment",
  "completed",
];
const sections = [
  "description",
  "bio",
  "summary",
  "message",
  "input_format",
  "output_format",
  "constraints",
  "examples",
  "hints",
  "starter_code",
  "compiler_errors",
  "logical_issues",
  "time_complexity",
  "space_complexity",
  "suggestions",
  "corrected_example",
  "achievements",
  "projects",
  "certificates",
  "assignments",
  "activities",
];
function Profile({ v }: { v: Row }) {
  const title = titleOf(v);
  const props = details.filter(
    (k) =>
      v[k] != null &&
      v[k] !== "" &&
      v[k] !== title &&
      (!Array.isArray(v[k]) || v[k].length),
  );
  return (
    <div className="result">
      {title && <h3>{title}</h3>}
      {props.length > 0 && (
        <dl>
          {props.map((k) => (
            <div key={k}>
              <dt>{titleCase(k)}</dt>
              <dd>
                {Array.isArray(v[k])
                  ? v[k].join(", ")
                  : typeof v[k] === "boolean"
                    ? v[k]
                      ? "Yes"
                      : "No"
                    : String(v[k]).replaceAll("_", " ")}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {v.email && v.display_name && <p>{v.email}</p>}
      {v.invite_code && (
        <div className="line">
          <b>Invite code · {v.invite_code}</b>
          <CopyButton text={() => v.invite_code} />
        </div>
      )}
      {sections.map((k) => {
        const x = v[k];
        if (!x || (Array.isArray(x) && !x.length)) return null;
        return (
          <div key={k}>
            {!["description", "bio"].includes(k) && <h3>{titleCase(k)}</h3>}
            {k === "assignments" && Array.isArray(x) ? (
              x.map((entry, i) => (
                <dl className="inset" key={i}>
                  {Object.entries(entry as Row)
                    .filter(
                      ([k, x]) =>
                        !/(^|_)id$|hash|storage_path|sha256/i.test(k) &&
                        x != null &&
                        typeof x !== "object",
                    )
                    .map(([k, x]) => (
                      <div key={k}>
                        <dt>{titleCase(k)}</dt>
                        <dd>{String(x)}</dd>
                      </div>
                    ))}
                </dl>
              ))
            ) : k === "starter_code" || k === "corrected_example" ? (
              <pre>{String(x)}</pre>
            ) : k === "examples" && Array.isArray(x) ? (
              x.map((e, i) => (
                <pre key={i}>
                  Input · {e.input}
                  {"\n"}Output · {e.output}
                </pre>
              ))
            ) : (
              <Result value={x} />
            )}
          </div>
        );
      })}
      {["url", "shared_resource_url", "repo_url"].map(
        (k) =>
          v[k] && (
            <LinkOut
              key={k}
              url={v[k]}
              title={k === "repo_url" ? "Open repository" : "Open resource"}
            />
          ),
      )}
    </div>
  );
}
export function Result({ value: v, save }: { value: any; save?: Save }) {
  if (v == null || v === "") return null;
  if (Array.isArray(v))
    return v.every((x) => typeof x === "string") ? (
      <List values={v} />
    ) : (
      <>
        {v.map((item, i) => (
          <div className="inset" key={i}>
            <Result value={item} save={save} />
          </div>
        ))}
      </>
    );
  if (typeof v !== "object") return <Reading text={String(v)} />;
  if (v.allowed != null) return <Answer value={v} documents={[]} />;
  if (v.metrics) return <Report data={v} />;
  if (v.predicted_score != null)
    return (
      <div className="result">
        <h2>{v.predicted_score}% projected score</h2>
        <progress value={v.predicted_score} max={100} />
        <p>{v.disclaimer}</p>
      </div>
    );
  if (v.priority_topics)
    return (
      <div className="result">
        <List values={v.tips} />
        {v.priority_topics.map((t: Row, i: number) => (
          <div key={i} className="inset">
            <small>
              {t.subject} · {t.mastery_score}% mastery
            </small>
            <b>{t.topic}</b>
            <p>{t.recommended_action}</p>
          </div>
        ))}
      </div>
    );
  if (v.structured_notes || v.revision_sheet) return <Note note={v} />;
  if (v.plan || v.subjects?.[0]?.units) return <Roadmap data={v.plan || v} />;
  if (v.nodes && v.edges)
    return (
      <Suspense fallback="Drawing map…">
        <h3>{v.chapter || v.subject}</h3>
        <Graph key={v.id} nodes={v.nodes} edges={v.edges} />
      </Suspense>
    );
  if (v.unit_distribution) return <Paper data={v} />;
  if (v.total_tests != null) return <Submission data={v} />;
  if (v.verified_web_resources) return <Guides data={v} save={save} />;
  if (v.room || v.participation) return <Room data={v} />;
  if (v.partner) return <Profile v={v.partner} />;
  if (v.status === "uploaded" && v.filename)
    return (
      <div className="line">
        <FileText size={21} />
        <b>{v.title || v.filename}</b>
        <span>{v.total_pages} pages</span>
      </div>
    );
  return <Profile v={v} />;
}
