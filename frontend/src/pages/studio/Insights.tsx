import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { localDate, patch, useTask, useSaved, type Row } from "./shared";
import { useData } from "../../app/providers";
import { Chart } from "../../components/charts/Visuals";
import { FocusTimer } from "../dashboard";
import { Reading } from "../../components/ui/Reading";
import { request } from "../../services/api";

function Universe({ topics }: { topics: string[] }) {
  const go = useNavigate(),
    [active, set] = useState(""),
    [angle, rotate] = useState(-10);
  const root = useRef<HTMLDivElement>(null);
  return (
    <section>
      <h3>Knowledge universe</h3>
      <p>Drag to rotate. Select a subject to explore its topics.</p>
      <div
        ref={root}
        className="universe"
        onPointerMove={(e) => {
          if (e.buttons) rotate((a) => a + e.movementX * 0.6);
        }}
      >
        <div
          className="orbiting"
          style={{ transform: "rotateX(-16deg) rotateY(" + angle + "deg)" }}
        >
          <div className="sun-core" />
          {topics.slice(0, 10).map((t, i) => {
            const theta = (360 * i) / Math.min(topics.length, 10);
            return (
              <button
                key={t}
                onClick={() => set(t)}
                style={{
                  transform:
                    "rotateY(" +
                    theta +
                    "deg) translateZ(var(--radius)) rotateY(" +
                    (-theta - angle) +
                    "deg) rotateX(16deg)",
                  filter: "hue-rotate(" + i * 57 + "deg)",
                }}
              >
                <b />
                {t.slice(0, 26)}
              </button>
            );
          })}
        </div>
      </div>
      <input
        aria-label="Orbit angle"
        type="range"
        min="-360"
        max="360"
        value={angle % 360}
        onChange={(e) => rotate(+e.target.value)}
      />
      {active && (
        <div className="actions">
          <b>{active}</b>
          <button
            onClick={() =>
              go("/tutor", {
                state: {
                  subject: active.slice(0, 120),
                  prompt: "Explain the essential concepts in " + active,
                },
              })
            }
          >
            Explore topic
          </button>
          <Link to={"/studio?tab=Exam&topic=" + encodeURIComponent(active)}>
            Test yourself
          </Link>
        </div>
      )}
      {!topics.length && (
        <p>Generate flashcards or take an exam to populate your universe.</p>
      )}
    </section>
  );
}
export function Insights({ p }: { p: Row }) {
  const events: Row[] = p.events || [],
    scores: Row[] = p.scores || [],
    cards: Row[] = p.cards || [];
  const plan = useData("/semester/current"),
    weekly = useData("/reports/weekly");
  const hours = weekly.data?.metrics?.total_study_hours;
  const days = new Set(events.map((x) => x.day)),
    today = p.today || localDate();
  const xp = events.reduce((n, x) => n + x.xp, 0),
    level = 1 + Math.floor(xp / 100);
  let streak = 0;
  for (let d = days.has(today) ? 0 : -1; days.has(localDate(d)); d--) streak++;
  const subjects = [
    ...new Set<string>([
      ...scores.map((x) => x.topic),
      ...cards.map((x) => x.topic),
      ...(plan.data?.plan?.roadmap || []).map((s: Row) => s.subject),
    ]),
  ];
  const avg =
    scores.slice(-5).reduce((n, s) => n + s.score, 0) /
    Math.min(scores.length, 5);
  const { feedback, run, busy } = useTask(),
    [advice, tell] = useState("");
  const badges = [
    ["First exam", scores.length > 0],
    ["Perfect paper", scores.some((x) => x.score === 100)],
    ["Three-day streak", streak >= 3],
    ["Recall champion", events.filter((x) => x.kind === "review").length >= 20],
  ];
  const [marks, setMarks] = useSaved<Row[]>("actuals", []);
  return (
    <>
      <div className="stats">
        {[
          ["Level " + level, xp + " XP"],
          ["Active streak", streak + " days"],
          [
            "Personal best",
            scores.length ? Math.max(...scores.map((s) => s.score)) + "%" : "—",
          ],
          ["Mock readiness", scores.length ? Math.round(avg) + "%" : "—"],
        ].map(([k, v]) => (
          <section key={k}>
            <small>{k}</small>
            <h2>{v}</h2>
          </section>
        ))}
      </div>
      <section>
        <header>
          <h3>Daily mission · Review five cards</h3>
          <span>
            {
              events.filter((x) => x.day === today && x.kind === "review")
                .length
            }{" "}
            reviews today
          </span>
        </header>
        <progress
          max={5}
          value={
            events.filter((x) => x.day === today && x.kind === "review").length
          }
        />
        <small>
          {xp >= 100
            ? "★ Gold study companion unlocked"
            : 100 - xp + " XP to unlock the gold study companion"}
        </small>
        <div className="heat">
          {Array.from({ length: 56 }, (_, i) => {
            const d = localDate(i - 55),
              count = events.filter((x) => x.day === d).length;
            return (
              <i
                key={d}
                title={d + " · " + count + " activities"}
                style={{
                  background: count
                    ? "color-mix(in srgb,var(--accent) " +
                      Math.min(100, 30 + count * 12) +
                      "%,var(--tint))"
                    : "var(--line)",
                }}
              />
            );
          })}
        </div>
        <p>
          Last eight weeks of reviews and exams. Weekly challenge · Complete
          three mock exams (
          {scores.filter((s) => s.day >= localDate(-6)).length}/3).
        </p>
        <div className="actions">
          {badges.map(([title, earned]) => (
            <span key={String(title)} className="notice">
              {earned ? "★" : "☆"} {title}
            </span>
          ))}
        </div>
      </section>
      <div className="lab-grid">
        <section>
          <h3>Readiness by topic</h3>
          <p>
            Readiness is the average of your last five mock exams, not a
            predicted grade.
          </p>
          {subjects.map((t) => {
            const score = scores.filter((x) => x.topic === t).at(-1);
            return (
              <label key={t}>
                {t} · {score ? score.score + "%" : "Untested"}
                {score?.score < 70 ? " · Review recommended" : ""}
                <progress value={score?.score || 0} max={100} />
              </label>
            );
          })}
          <Chart
            rows={scores
              .slice(-10)
              .map((x) => ({ subject: x.day, score: x.score }))}
            metric="score"
          />
          {scores
            .slice(-10)
            .reverse()
            .map((s) => (
              <details key={s.exam}>
                <summary>
                  {s.topic} · {s.score}% · {s.day}
                </summary>
                {s.mistakes.map((m: string, i: number) => (
                  <p key={i}>{m}</p>
                ))}
                <Link
                  to={"/studio?tab=Exam&topic=" + encodeURIComponent(s.topic)}
                >
                  Practice again
                </Link>
              </details>
            ))}
        </section>
        <section>
          <h3>Retention estimate</h3>
          <p>
            Illustrative decay over time for your next scheduled card, based on
            its review interval.
          </p>
          {cards.length > 0 && (
            <Chart
              metric="recall"
              rows={Array.from({ length: 8 }, (_, day) => ({
                subject: "D+" + day,
                recall: Math.round(
                  100 * Math.exp(-day / (cards[0].interval || 1)),
                ),
              }))}
            />
          )}
          <p>
            {cards.filter((c) => c.due <= today).length} cards due.{" "}
            {hours ?? "—"} completed study hours in your weekly report.
          </p>
          <h3>Tutor activity</h3>
          <p>
            {p.usage?.responses ?? 0} measured replies in your latest 100
            messages ·{" "}
            {p.usage?.average_ms != null
              ? (p.usage.average_ms / 1000).toFixed(1) + "s average"
              : "No timings yet"}
          </p>
          <label className="doc">
            <input
              type="checkbox"
              checked={!!p.memory}
              onChange={(e) => {
                const memory = e.target.checked;
                run(() => patch({ memory }));
              }}
            />
            Use recent weak topics in AI Tutor
          </label>
          <button
            disabled={!scores.length || !!busy}
            onClick={() =>
              run(async () =>
                tell(
                  (
                    await request("/studio/workshop", "post", {
                      task: "calendar",
                      topic: "Study planning and academic progress",
                      text: JSON.stringify({
                        scores: scores.slice(-8),
                        weeklyHours: hours,
                        activity: events.slice(-40),
                      }),
                    })
                  )?.answer,
                ),
              )
            }
          >
            Analyze learning patterns
          </button>
          {feedback}
          <Reading text={advice} />
        </section>
      </div>
      <section>
        <h3>Prediction journal</h3>
        <form
          className="actions"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            setMarks([...marks, Object.fromEntries(f)]);
            e.currentTarget.reset();
          }}
        >
          <input required placeholder="Exam name" name="name" />
          <input
            required
            name="predicted"
            type="number"
            min="0"
            max="100"
            placeholder="Predicted %"
          />
          <input
            required
            name="actual"
            type="number"
            min="0"
            max="100"
            placeholder="Actual %"
          />
          <button>Record</button>
        </form>
        {marks.map((m, i) => (
          <p key={i}>
            {m.name} · Forecast {m.predicted}% · Actual {m.actual}% ·{" "}
            {m.actual - m.predicted} points difference
          </p>
        ))}
      </section>
      <Universe topics={subjects} />
    </>
  );
}

export function Focus({ p }: { p: Row }) {
  const [scene, choose] = useSaved("space", "Observatory"),
    [sound, play] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!sound) return;
    const ctx = new AudioContext(),
      volume = ctx.createGain(),
      filter = ctx.createBiquadFilter();
    volume.gain.value = 0.08;
    volume.connect(ctx.destination);
    filter.connect(volume);
    filter.frequency.value =
      scene === "Rain" ? 4800 : scene === "Forest" ? 1600 : 420;
    const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate),
      samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    source.connect(filter);
    source.start();
    return () => {
      source.stop();
      void ctx.close();
    };
  }, [sound, scene]);
  return (
    <div className={"focus-space " + scene} ref={box}>
      <div className="actions">
        {["Observatory", "Rain", "Forest", "Library"].map((x) => (
          <button key={x} aria-pressed={scene === x} onClick={() => choose(x)}>
            {x}
          </button>
        ))}
      </div>
      <FocusTimer />
      <div className="actions">
        <button onClick={() => play(!sound)}>
          {sound ? "Silence" : "Ambient sound"}
        </button>
        <button
          onClick={() =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : document.documentElement.requestFullscreen?.()
          }
        >
          Full screen
        </button>
      </div>
      <small>{p.events?.length || 0} learning activities recorded</small>
    </div>
  );
}
