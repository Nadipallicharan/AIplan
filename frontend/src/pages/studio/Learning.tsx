import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { request } from "../../services/api";
import { client, useData } from "../../app/providers";
import {
  type Row,
  localDate,
  MaterialPicker,
  source,
  useSaved,
  useTask,
  sync,
  patch,
  download,
  userKey,
} from "./shared";
import { Reading } from "../../components/ui/Reading";
import Companion from "../../components/scene/Companion";
import { ArrowRight, CalendarClock, CheckCircle2 } from "lucide-react";

export function Agent({ xp = 0 }: { xp?: number }) {
  const [topic, write] = useState(""),
    [material, choose] = useState(""),
    [preview, show] = useState<Row | null>(null);
  const [start, first] = useState(localDate()),
    [exam, last] = useState(localDate(7)),
    [hours, budget] = useState(2),
    [strategy, aim] = useState("automatic"),
    [preferred, time] = useState("17:00"),
    [recovery, catchup] = useState(false);
  const [saved, mark] = useState<string[]>([]),
    { run, feedback, busy } = useTask();
  const [notes, setNotes] = useState(true),
    [cards, setCards] = useState(true);
  async function accept() {
    if (!preview) return;
    const lessons = preview.lessons;
    if (!saved.includes("plan")) {
      await request("/semester/generate", "post", preview.config);
      mark((s) => [...s, "plan"]);
      void client.invalidateQueries({ queryKey: ["/semester/current"] });
    }
    if (notes && !saved.includes("notes")) {
      await request("/notes/generate", "post", {
        title: preview.config.title,
        subject: lessons[0].subject,
        source_text: lessons
          .map((l: Row) => l.topic + "\n" + l.notes)
          .join("\n"),
      });
      mark((s) => [...s, "notes"]);
      void client.invalidateQueries({ queryKey: ["/notes"] });
    }
    if (cards && !saved.includes("cards")) {
      await request("/studio/cards", "post", {
        topic: preview.config.title,
        cards: lessons.map((l: Row) => l.card),
      });
      mark((s) => [...s, "cards"]);
      await sync();
    }
  }
  const done =
    saved.includes("plan") &&
    (!notes || saved.includes("notes")) &&
    (!cards || saved.includes("cards"));
  return (
    <>
      <section className="agent-hero">
        <div>
          <small>STUDY AGENT</small>
          <h1>
            From syllabus to <span>exam day.</span>
          </h1>
          <p>
            Build a schedule around your goals, recent mistakes and available
            hours.
          </p>
        </div>
        <Companion
          gold={xp >= 100}
          mood={busy ? "thinking" : done ? "celebrate" : "idle"}
        />
      </section>
      <div className="lab-grid">
        <section>
          <form
            onChange={() => {
              show(null);
              mark([]);
            }}
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                const draft = await request("/studio/plan", "post", {
                  ...source(topic, material),
                  hours,
                  start,
                  exam,
                  preferred,
                  strategy,
                  recovery,
                });
                show(draft);
                mark([]);
              }, "Analyzing your goals and building a draft…");
            }}
          >
            <label>
              Study goal
              <textarea
                value={topic}
                minLength={2}
                maxLength={250}
                required
                onChange={(e) => write(e.target.value)}
                placeholder="Prepare for DBMS and networks. I struggle with normalization and subnetting."
              />
            </label>
            <MaterialPicker value={material} select={choose} />
            <label>
              Exam ambition
              <select value={strategy} onChange={(e) => aim(e.target.value)}>
                <option value="automatic">Automatic · adapt to my time</option>
                <option value="essentials">
                  Essentials · focus on passing
                </option>
                <option value="high marks">High marks · broad coverage</option>
                <option value="mastery">
                  Mastery · advanced exam practice
                </option>
              </select>
            </label>
            <div className="fields">
              <label>
                Start date
                <input
                  type="date"
                  required
                  value={start}
                  onChange={(e) => first(e.target.value)}
                />
              </label>
              <label>
                Exam date
                <input
                  type="date"
                  required
                  value={exam}
                  onChange={(e) => last(e.target.value)}
                />
              </label>
              <label>
                Hours per day
                <input
                  required
                  type="number"
                  step=".5"
                  min=".5"
                  max="10"
                  value={hours}
                  onChange={(e) => budget(+e.target.value)}
                />
              </label>
              <label>
                Peak focus time
                <input
                  type="time"
                  value={preferred}
                  required
                  onChange={(e) => time(e.target.value)}
                />
              </label>
            </div>
            <div className="actions">
              {[1, 3, 7, 14, 30].map((n) => (
                <button
                  type="button"
                  key={n}
                  onClick={() => {
                    first(localDate());
                    last(localDate(n));
                    show(null);
                  }}
                >
                  {n === 1 ? "24 hours" : n + " days"}
                </button>
              ))}
            </div>
            <label className="doc">
              <input
                type="checkbox"
                checked={recovery}
                onChange={(e) => catchup(e.target.checked)}
              />
              Prioritize overdue work from my current plan
            </label>
            <button disabled={!!busy} className="primary">
              Preview study plan <ArrowRight size={16} />
            </button>
          </form>
          {feedback}
        </section>
        <section>
          {preview ? (
            <>
              <h3>
                {preview.strategy} · {preview.sessions.length} sessions ·{" "}
                {preview.lessons.length} lessons
              </h3>
              {preview.overflow.length > 0 && (
                <p className="notice">
                  Outside your time budget ·{" "}
                  {preview.overflow.map((x: Row) => x.topic).join(", ")}
                </p>
              )}
              <div className="scroll-list">
                {preview.sessions.map((x: Row) => (
                  <div className="study-row" key={x.id}>
                    <small>
                      {x.scheduled_date} · {x.start_time}
                    </small>
                    <b>{x.topic}</b>
                    <p>
                      {x.subject} · {x.duration_minutes} min
                    </p>
                  </div>
                ))}
              </div>
              <details>
                <summary>Preview notes &amp; flashcards</summary>
                {preview.lessons.map((x: Row, i: number) => (
                  <div key={i}>
                    <h3>{x.topic}</h3>
                    <Reading text={x.notes} />
                    <b>{x.card.front}</b>
                    <p>{x.card.back}</p>
                  </div>
                ))}
              </details>
              <label className="doc">
                <input
                  type="checkbox"
                  checked={notes}
                  disabled={!!busy}
                  onChange={(e) => setNotes(e.target.checked)}
                />
                Generate a revision sheet in Smart notes
              </label>
              <label className="doc">
                <input
                  type="checkbox"
                  checked={cards}
                  disabled={!!busy}
                  onChange={(e) => setCards(e.target.checked)}
                />
                Save lesson flashcards
              </label>
              {saved.length > 0 && <p>Saved · {saved.join(", ")}</p>}
              {done ? (
                <div className="actions">
                  <Link to="/semester">View timetable</Link>
                  <Link
                    to={
                      "/studio?tab=Exam&topic=" +
                      encodeURIComponent(preview.config.title)
                    }
                  >
                    Start mock exam
                  </Link>
                </div>
              ) : (
                <>
                  <p>
                    Approval archives the current plan and activates this
                    schedule.
                  </p>
                  <button
                    disabled={!!busy}
                    className="primary"
                    onClick={() => run(accept, "Saving your study materials…")}
                  >
                    {saved.length ? "Continue saving" : "Approve & activate"}
                  </button>
                </>
              )}
            </>
          ) : (
            <>
              <h3>How it works</h3>
              {[
                [
                  "01",
                  "Choose a goal",
                  "Include an uploaded syllabus, notes or exam paper, or start from a topic.",
                ],
                [
                  "02",
                  "Review the workload",
                  "Check difficulty, practice blocks and any topics that will not fit.",
                ],
                [
                  "03",
                  "Activate your schedule",
                  "Save a revision sheet and a set of flashcards alongside your timetable.",
                ],
                [
                  "04",
                  "Practice and adjust",
                  "Complete a timed exam. Your next plan takes recent mistakes into account.",
                ],
              ].map(([n, t, d]) => (
                <div className="study-row" key={n}>
                  <small>{n}</small>
                  <b>{t}</b>
                  <p>{d}</p>
                </div>
              ))}
              <Link to="/syllabus">Upload syllabus →</Link>
            </>
          )}
        </section>
      </div>
      <Planner />
    </>
  );
}
function Planner() {
  const q = useData("/semester/current"),
    sessions: Row[] = q.data?.sessions || [],
    plan = q.data?.plan;
  const [held, setHeld] = useSaved("held", 0),
    [attended, setAttended] = useSaved("attended", 0),
    [target, setTarget] = useSaved("target", 75);
  const [cg, cgSet] = useSaved("cg", 0),
    [credits, setCredits] = useSaved("credits", 0),
    [next, setNext] = useSaved("credits-next", 20),
    [goal, aim] = useSaved("aim", 9);
  const [alerts, toggle] = useSaved("reminders", false);
  const gap = Math.ceil((target * held - 100 * attended) / (100 - target)),
    needed = (goal * (credits + next) - cg * credits) / next;
  const { feedback, run } = useTask();
  const overdue = sessions
    .filter((s) => s.status !== "completed" && s.scheduled_date < localDate())
    .map((s) => s.id);
  const iso = (d: string, t: string) =>
    d.replaceAll("-", "") + "T" + t.slice(0, 5).replaceAll(":", "") + "00";
  function exportCal() {
    const escape = (s: string) =>
      s.replace(/[\r\n]+/g, " ").replace(/[,;\\]/g, "\\$&");
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//StudyMind//Planner//EN",
    ];
    for (const s of sessions)
      lines.push(
        "BEGIN:VEVENT",
        "UID:" + s.id + "@studymind",
        "DTSTAMP:" +
          new Date().toISOString().replace(/[-:]/g, "").split(".")[0] +
          "Z",
        "SUMMARY:" + escape(s.subject + " · " + s.topic),
        "DTSTART:" + iso(s.scheduled_date, s.start_time),
        "DTEND:" + iso(s.scheduled_date, s.end_time),
        "BEGIN:VALARM",
        "TRIGGER:-PT10M",
        "ACTION:DISPLAY",
        "DESCRIPTION:Study reminder",
        "END:VALARM",
        "END:VEVENT",
      );
    download(
      [...lines, "END:VCALENDAR", ""].join("\r\n"),
      "StudyMind.ics",
      "text/calendar",
    );
  }
  return (
    <>
      <section>
        <header>
          <h3>Calendar & reminders</h3>
          <CalendarClock />
        </header>
        {plan ? (
          <>
            {plan.config?.exam_dates?.map((x: Row, i: number) => (
              <b key={i}>
                {x.subject} ·{" "}
                {Math.round(
                  (Date.parse(x.exam_date) - Date.parse(localDate())) /
                    86400000,
                )}{" "}
                days to exam{" "}
              </b>
            ))}
            <div className="actions">
              <button onClick={exportCal}>Download calendar</button>
              <a
                href="https://calendar.google.com/calendar/u/0/r/settings/export"
                target="_blank"
                rel="noreferrer"
              >
                Import into Google Calendar ↗
              </a>
              <button
                onClick={async () => {
                  if (alerts) {
                    toggle(false);
                    return;
                  }
                  if (
                    "Notification" in window &&
                    (await Notification.requestPermission()) === "granted"
                  )
                    toggle(true);
                }}
              >
                {alerts ? "Disable" : "Enable"} in-app reminders
              </button>
              {!!overdue.length && (
                <button
                  onClick={() =>
                    run(
                      async () => {
                        await request("/semester/reschedule", "post", {
                          plan_id: plan.id,
                          missed_session_ids: overdue,
                          from_date: localDate(),
                          reason: "Backlog recovery",
                        });
                        await q.refetch();
                      },
                      "Replanning…",
                      "New plan activated",
                    )
                  }
                >
                  Reschedule {overdue.length} overdue sessions
                </button>
              )}
            </div>
            <p>
              Exports the loaded timetable with ten-minute reminders. In-app
              reminders require an open tab.
            </p>
            {feedback}
          </>
        ) : (
          <Link to="/semester">Set up a timetable →</Link>
        )}
      </section>
      <div className="lab-grid">
        {[
          [
            "Attendance calculator",
            [
              ["Classes held", held, setHeld],
              ["Attended", attended, setAttended],
              ["Target %", target, setTarget],
            ],
            held >= attended &&
            target > 0 &&
            target < 100 &&
            held > 0 &&
            attended >= 0
              ? Math.round((100 * attended) / held) +
                "% · " +
                (gap > 0
                  ? "Attend the next " + gap + " classes"
                  : "Target reached")
              : "Enter valid counts and a target below 100%.",
          ],
          [
            "CGPA target",
            [
              ["Current CGPA", cg, cgSet],
              ["Credits earned", credits, setCredits],
              ["New credits", next, setNext],
              ["Target CGPA", goal, aim],
            ],
            next > 0 &&
            credits >= 0 &&
            cg >= 0 &&
            cg <= 10 &&
            goal >= 0 &&
            goal <= 10
              ? needed > 10
                ? "Target exceeds 10 this semester."
                : Math.max(0, needed).toFixed(2) + " required semester GPA"
              : "Use a 10-point scale and positive new credits.",
          ],
        ].map(([t, fields, msg]: any) => (
          <section key={t}>
            <h3>{t}</h3>
            <div className="fields">
              {fields.map(([k, v, f]: any) => (
                <label key={k}>
                  {k}
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={v}
                    onChange={(e) => f(+e.target.value)}
                  />
                </label>
              ))}
            </div>
            <p className="notice">{msg}</p>
          </section>
        ))}
      </div>
    </>
  );
}

export function Cards({ p }: { p: Row }) {
  const [topic, write] = useState(""),
    [material, choose] = useState(""),
    [flip, turn] = useState(false),
    [i, move] = useState(0),
    [all, browse] = useState(false);
  const { feedback, busy, run } = useTask();
  const deck: Row[] = p.cards || [],
    due = deck.filter((c) => c.due <= p.today),
    rows = all ? deck : due;
  const c = rows[i % rows.length],
    x = useRef(0);
  const go = (n: number) => {
    turn(false);
    move((i + n + rows.length) % rows.length);
  };
  const grade = (grade: string) =>
    run(
      async () => {
        await request("/studio/cards/" + c.id, "post", { grade });
        turn(false);
        move(0);
        await sync();
      },
      "Scheduling review…",
      "Deck updated",
    );
  return (
    <div className="lab-grid">
      <section>
        <h3>Make a deck</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(
              async () => {
                await request(
                  "/studio/generate-cards",
                  "post",
                  source(topic, material),
                );
                await sync();
                move(0);
                turn(false);
              },
              "Preparing recall questions…",
              "New cards added",
            );
          }}
        >
          <label>
            Topic
            <input
              required
              minLength={2}
              value={topic}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <MaterialPicker value={material} select={choose} />
          <button disabled={!!busy} className="primary">
            Generate flashcards
          </button>
        </form>
        <p>
          Review cards you find difficult sooner. A successful review earns 5
          XP.
        </p>
        {feedback}
        <button
          onClick={() => {
            if (localStorage.getItem(userKey("offline"))) {
              localStorage.removeItem(userKey("offline"));
              alert("Offline deck removed.");
            } else {
              localStorage.setItem(userKey("offline"), JSON.stringify(deck));
              alert("Snapshot saved on this device for offline reading.");
            }
          }}
        >
          Save or remove offline copy
        </button>
      </section>
      <section>
        <header>
          <h3>
            {due.length} due · {deck.length} cards
          </h3>
          <button
            onClick={() => {
              browse(!all);
              move(0);
              turn(false);
            }}
          >
            {all ? "Due today" : "Browse all"}
          </button>
        </header>
        {c ? (
          <>
            <small>
              {c.topic} · {(i % rows.length) + 1} / {rows.length} · Due {c.due}
            </small>
            <button
              className={"flip " + (flip ? "reverse" : "")}
              onTouchStart={(e) => (x.current = e.touches[0].clientX)}
              onTouchEnd={(e) => {
                const delta = e.changedTouches[0].clientX - x.current;
                if (Math.abs(delta) > 60) go(delta < 0 ? 1 : -1);
              }}
              onClick={() => turn(!flip)}
            >
              <span>{c.front}</span>
              <span>{c.back}</span>
            </button>
            <div className="actions">
              <button onClick={() => go(-1)}>←</button>
              <button onClick={() => turn(!flip)}>Flip card</button>
              <button onClick={() => go(1)}>→</button>
              <button
                disabled={!!busy}
                onClick={() => {
                  if (confirm("Delete this card?")) void grade("delete");
                }}
              >
                Remove
              </button>
            </div>
            {flip && c.due <= p.today && (
              <div className="actions">
                {["again", "hard", "good", "easy"].map((g) => (
                  <button key={g} disabled={!!busy} onClick={() => grade(g)}>
                    {g}
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <p>
            {deck.length
              ? "All caught up. Browse your cards any time."
              : "Generate cards from a topic or an uploaded PDF."}
          </p>
        )}
      </section>
    </div>
  );
}

export function Exam({ topic: initial }: { topic: string }) {
  const [topic, write] = useState(initial),
    [material, select] = useState(""),
    [count, size] = useState(5),
    [minutes, limit] = useState(10),
    [difficulty, level] = useState("medium");
  const [exam, start] = useSaved<Row | null>("exam", null),
    [answers, pick] = useSaved<number[]>("answers", []);
  const [result, grade] = useState<Row | null>(null),
    [time, tick] = useState(Date.now());
  const { run, busy, feedback, fail } = useTask();
  const left = Math.max(0, Math.ceil((exam?.end || 0) - time / 1000));
  const auto = useRef(false);
  const [failed, submissionFailed] = useState(false);
  const [draft, draftStatus] = useState("");
  const serial = useRef(Promise.resolve());
  useEffect(() => {
    if (!exam || !answers.some((x) => x >= 0) || Date.now() >= exam.end * 1000)
      return;
    let current = true;
    draftStatus("Saving answers…");
    const timer = setTimeout(() => {
      serial.current = serial.current.then(async () => {
        if (!current) return;
        try {
          await request("/studio/exams/" + exam.id + "/draft", "put", {
            answers,
          });
          if (current) draftStatus("Answers saved");
        } catch {
          if (current)
            draftStatus(
              "Server save failed. Your choices are still on this device.",
            );
        }
      });
    }, 350);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [exam, answers]);
  function finish() {
    void run(async () => {
      const submit = () =>
        request("/studio/exams/" + exam?.id, "post", { answers });
      let r;
      try {
        try {
          r = await submit();
        } catch (e) {
          if (![502, 503, 504].includes((e as { status?: number }).status || 0))
            throw e;
          await new Promise((resolve) => setTimeout(resolve, 1000));
          r = await submit();
        }
      } catch (e) {
        submissionFailed(true);
        throw e;
      }
      submissionFailed(false);
      draftStatus("");
      grade(r);
      start(null);
      pick([]);
      await sync();
    }, "Scoring…");
  }
  useEffect(() => {
    if (exam) {
      const t = setInterval(() => tick(Date.now()), 500);
      return () => clearInterval(t);
    }
  }, [exam]);
  useEffect(() => {
    if (exam && !left && !auto.current && !busy) {
      auto.current = true;
      finish();
    }
  }, [left, busy, exam]);
  return (
    <section>
      {feedback}
      {!exam && !result && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              const data = await request("/studio/exams", "post", {
                ...source(topic, material),
                minutes,
                count,
                difficulty,
              });
              pick(Array(data?.questions.length).fill(-1));
              auto.current = false;
              submissionFailed(false);
              draftStatus("");
              tick(Date.now());
              start(data);
            }, "Writing your paper…");
          }}
        >
          <h3>Timed mock exam</h3>
          <label>
            Subject or topic
            <input
              required
              minLength={2}
              value={topic}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <MaterialPicker value={material} select={select} />
          <div className="fields">
            <label>
              Questions
              <input
                type="number"
                min="1"
                max="20"
                required
                value={count}
                onChange={(e) => size(+e.target.value)}
              />
            </label>
            <label>
              Time in minutes
              <input
                type="number"
                min="1"
                max="180"
                required
                value={minutes}
                onChange={(e) => limit(+e.target.value)}
              />
            </label>
          </div>
          <label>
            Difficulty
            <select value={difficulty} onChange={(e) => level(e.target.value)}>
              {["easy", "medium", "hard"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <p>
            The server starts the clock when the questions are ready. Stay on
            this page for automatic submission. If submission is late, only
            answers saved before time ran out count.
          </p>
          <button disabled={!!busy} className="primary">
            Generate & start
          </button>
        </form>
      )}
      {exam && (
        <>
          {failed && !busy && (
            <div className="exam-recovery">
              <h3>Submission could not be confirmed</h3>
              <p>
                Your choices are still on this device. Retry to retrieve your
                score or submit again.
              </p>
              <button
                onClick={() => {
                  if (
                    confirm(
                      "Remove this attempt from this device? Unsaved answers will be lost.",
                    )
                  ) {
                    start(null);
                    pick([]);
                    submissionFailed(false);
                    draftStatus("");
                    fail("");
                  }
                }}
              >
                Dismiss attempt
              </button>
            </div>
          )}
          <header className="clock">
            <b>
              {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}{" "}
              remaining
            </b>
            <button className="primary" disabled={!!busy} onClick={finish}>
              {busy ? "Scoring…" : failed ? "Retry submission" : "Submit exam"}
            </button>
          </header>
          <p role="status">
            {answers.filter((n) => n >= 0).length} of {exam.questions.length}{" "}
            answered · {left ? draft : "Time is up"}
          </p>
          {exam.questions.map((q: Row, i: number) => (
            <fieldset
              className="study-row exam-options"
              key={i}
              disabled={!left || !!busy}
            >
              <legend>
                {i + 1}. {q.question}
              </legend>
              {q.options.map((s: string, j: number) => (
                <button
                  key={j}
                  aria-pressed={answers[i] === j}
                  onClick={() => pick(answers.map((a, k) => (k === i ? j : a)))}
                >
                  {s}
                </button>
              ))}
            </fieldset>
          ))}
        </>
      )}
      {result && (
        <>
          <h2>
            {result.score}% · {result.topic}
          </h2>
          {result.late && (
            <p>
              Submission arrived late. Only answers saved on the server before
              the deadline were graded.
            </p>
          )}
          <progress value={result.score} max="100" />
          {result.questions.map((q: Row, i: number) => (
            <details key={i} open={!q.passed}>
              <summary>
                {q.passed ? "✓" : "Review"} · {q.question}
              </summary>
              <p>Your answer · {q.options[q.picked] || "Skipped"}</p>
              <b>Correct · {q.options[q.correct_answer.charCodeAt(0) - 65]}</b>
              <Reading text={q.explanation} />
            </details>
          ))}
          <button onClick={() => grade(null)}>New exam</button>
        </>
      )}
    </section>
  );
}
