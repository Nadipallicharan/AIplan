import { useState, useEffect } from "react";
import { useLocation, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Shuffle,
  Timer,
  GraduationCap,
  Briefcase,
  Terminal,
  ArrowLeft,
} from "lucide-react";
import { useData, client } from "../../app/providers";
import { request } from "../../services/api";
import { localDate, useSaved, useTask, type Row } from "../studio/shared";
import { Reading } from "../../components/ui/Reading";
import "./practice.css";

export function Practice({
  editor: Editor,
}: {
  editor: React.ComponentType<{
    lang: string;
    language: (s: string) => void;
    problem?: Row;
    onAccepted?: () => void;
  }>;
}) {
  const [track, select] = useSaved("practice-track", "placement");
  return <Track key={track} track={track} select={select} Editor={Editor} />;
}
function Track({
  track,
  select,
  Editor,
}: {
  track: string;
  select: (s: string) => void;
  Editor: React.ComponentType<{
    lang: string;
    language: (s: string) => void;
    problem?: Row;
    onAccepted?: () => void;
  }>;
}) {
  const college = track === "college",
    launch = useLocation().state;
  const [lang, language] = useSaved("code-language", "python");
  const [saved, save] = useSaved<string[]>("practice-stars", []);
  const [round, setRound] = useSaved<{
    ids: string[];
    end: number;
    solved: string[];
  } | null>("practice-round-" + track, null);
  const [now, tick] = useState(Date.now()),
    [day, date] = useState(localDate());
  const [active, open] = useState<Row | null>(null),
    [free, compiler] = useState(!!launch?.source);
  const [text, search] = useState(""),
    [level, setLevel] = useState(""),
    [unit, setUnit] = useState(""),
    [filter, setFilter] = useState("");
  const [goal, write] = useState("");
  const [marks, setMarks] = useState("");
  const { busy, feedback, run } = useTask();
  const library = useData("/coding/practice");
  const key = ["coding-daily", track, day];
  const daily = useQuery({
    queryKey: key,
    queryFn: () => request("/studio/daily", "post", { track, day }),
    staleTime: Infinity,
    retry: false,
  });
  const batch = daily.data;
  useEffect(() => {
    if (batch?.goal) write(batch.goal);
  }, [batch]);
  useEffect(() => {
    const timer = setInterval(
      () => {
        tick(Date.now());
        date(localDate());
      },
      round ? 1000 : 30000,
    );
    return () => clearInterval(timer);
  }, [!!round]);
  const progress = library.data?.progress || {};
  const bank: Row[] = (library.data?.items || []).filter(
    (q: Row) => q.track === track,
  );
  const status = (q: Row) =>
    progress[q.id]?.best === 100
      ? "Solved"
      : progress[q.id]
        ? "Attempted"
        : "Todo";
  const done = bank.filter((q) => status(q) === "Solved").length;
  const pool = bank.filter(
    (q) =>
      (!level || level === q.difficulty) &&
      (!unit || unit === q.topic) &&
      (!marks ||
        (marks === "priority" ? q.important : String(q.marks) === marks)) &&
      (!filter ||
        (filter === "Saved" ? saved.includes(q.id) : filter === status(q))) &&
      (q.title + " " + q.topic)
        .toLowerCase()
        .includes(text.trim().toLowerCase()),
  );
  const left = round ? Math.max(0, Math.ceil((round.end - now) / 1000)) : 0;
  const queue = round
    ? round.ids
        .map((id) => bank.find((q) => q.id === id))
        .filter((v): v is Row => !!v)
    : college
      ? [...pool].sort((a, b) => Number(!!b.important) - Number(!!a.important))
      : pool;
  const sections = Array.from(
    new Set(queue.map((q) => (round ? "Timed practice" : q.topic))),
  ).map((topic) => ({
    topic,
    rows: round ? queue : queue.filter((q) => q.topic === topic),
  }));
  function choose(q: Row | null) {
    open(q);
    compiler(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function star(q: Row) {
    save(
      saved.includes(q.id) ? saved.filter((v) => v !== q.id) : [...saved, q.id],
    );
  }
  function begin() {
    const candidates = pool.slice();
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    candidates.sort(
      (a, b) => Number(status(a) === "Solved") - Number(status(b) === "Solved"),
    );
    const problems = candidates.slice(0, 3);
    tick(Date.now());
    setRound({
      ids: problems.map((q) => q.id),
      end: Date.now() + 45 * 60000,
      solved: [],
    });
    choose(problems[0]);
  }
  function update(target: string) {
    void run(async () => {
      const r = await request("/studio/daily", "post", {
        track,
        day,
        goal: target,
      });
      client.setQueryData(key, r);
    }, "Preparing two new problems…");
  }
  const candidates = queue.filter(
    (q) =>
      q.id !== active?.id &&
      (round ? !round.solved.includes(q.id) : status(q) !== "Solved"),
  );
  const next = round
    ? candidates[0]
    : candidates.find((q) => status(q) === "Attempted") ||
      candidates.find((q) => q.topic === active?.topic) ||
      candidates.find((q) => q.difficulty === "Easy") ||
      candidates[0];
  return (
    <div className="practice">
      <div className="practice-nav">
        {active || free ? (
          <button onClick={() => choose(null)}>
            <ArrowLeft size={16} /> Problems
          </button>
        ) : (
          <>
            <button aria-pressed={!college} onClick={() => select("placement")}>
              <Briefcase size={16} />
              Placements
            </button>
            <button aria-pressed={college} onClick={() => select("college")}>
              <GraduationCap size={17} />
              College exams
            </button>
          </>
        )}
        {active && next && (
          <button onClick={() => choose(next)}>
            Next problem <ChevronRight size={15} />
          </button>
        )}
        {!free && (
          <button
            onClick={() => {
              open(null);
              compiler(true);
            }}
          >
            <Terminal size={16} />
            Free compiler
          </button>
        )}
      </div>
      {round && (
        <section className="round">
          <header>
            <b>
              <Timer size={16} />{" "}
              {left
                ? Math.floor(left / 60) +
                  ":" +
                  String(left % 60).padStart(2, "0")
                : "Time up"}{" "}
              · {round.solved.length}/{round.ids.length} solved in this round
            </b>
            <button
              onClick={() => {
                setRound(null);
                choose(null);
              }}
            >
              End round
            </button>
          </header>
          <div className="actions">
            {queue.map((q, i) => (
              <button
                key={q.id}
                aria-pressed={active?.id === q.id}
                onClick={() => choose(q)}
              >
                {round.solved.includes(q.id) ? "✓ " : ""}
                {i + 1}. {q.title}
              </button>
            ))}
          </div>
          {!left && <p>Practice can continue. Your timed score is final.</p>}
        </section>
      )}
      {free ? (
        <Editor key={lang} lang={lang} language={language} />
      ) : active ? (
        <div className="solve-layout">
          <section className="statement">
            <small>
              {status(active) === "Solved" && (
                <strong className="accepted-code">✓ Solved · </strong>
              )}
              {active.topic || batch?.goal} · {active.difficulty}{" "}
              {active.marks && " · " + active.marks + " marks"}
            </small>
            <h2>{active.title}</h2>
            {progress[active.id] && (
              <p>
                Best score · {progress[active.id].best}% across{" "}
                {progress[active.id].attempts} submissions
              </p>
            )}
            <Reading text={active.description} />
            <h4>Input</h4>
            <p>{active.input_format}</p>
            <h4>Output</h4>
            <p>{active.output_format}</p>
            {active.examples.map((e: Row, i: number) => (
              <div key={i}>
                <h4>Example {i + 1}</h4>
                <pre>
                  Input{"\n"}
                  {e.input}
                  {"\n\n"}Output{"\n"}
                  {e.output}
                </pre>
              </div>
            ))}
            {active.hint && (
              <details key={active.id}>
                <summary>Show hint</summary>
                <p>{active.hint}</p>
              </details>
            )}
            <Link
              className="action-link"
              to="/tutor"
              state={{
                mode: "socratic",
                prompt:
                  "Give me a hint without solving this programming problem. " +
                  active.description,
              }}
            >
              Ask the tutor →
            </Link>
          </section>
          <div className="solution">
            <Editor
              key={lang + active.id}
              lang={lang}
              language={language}
              problem={active}
              onAccepted={() => {
                if (
                  round &&
                  round.end > Date.now() &&
                  round.ids.includes(active.id)
                )
                  setRound((prev) =>
                    prev && prev.end === round.end
                      ? {
                          ...prev,
                          solved: Array.from(
                            new Set([...prev.solved, active.id]),
                          ),
                        }
                      : prev,
                  );
              }}
            />
          </div>
        </div>
      ) : (
        <>
          {!round && (
            <section className="practice-hero">
              <header>
                <div>
                  <small>DAILY PRACTICE · {day}</small>
                  <h2>
                    {college
                      ? "Programming practicals"
                      : "Placement preparation"}
                  </h2>
                </div>
                {bank.length > 0 && (
                  <div>
                    <b>
                      {done} / {bank.length} solved
                    </b>
                    <progress value={done} max={bank.length} />
                  </div>
                )}
              </header>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  update(goal.trim());
                }}
                className="practice-goal"
              >
                <input
                  aria-label={college ? "College exam goal" : "Placement goal"}
                  value={goal}
                  onChange={(e) => write(e.target.value)}
                  minLength={3}
                  maxLength={140}
                  required
                  placeholder={
                    college
                      ? "C programming · semester 2 · arrays and functions"
                      : "TCS Prime · arrays and strings"
                  }
                />
                <button
                  disabled={!!busy || daily.isFetching}
                  className="primary"
                >
                  Set AI goal
                </button>
              </form>
              <small>
                {college
                  ? "Two daily exercises for your course. Marks in the library are suggested practice weights."
                  : "Two original daily tasks for your target role. Company names describe your goal."}
              </small>
              {feedback}
              {daily.isLoading && (
                <p role="status">
                  Preparing today’s pair… Browse the library below while you
                  wait.
                </p>
              )}
              {daily.isError && (
                <button onClick={() => daily.refetch()}>
                  Retry daily questions
                </button>
              )}
              {batch && !batch.generated && (
                <p>
                  AI unavailable · Today’s pair comes from the practice library.
                </p>
              )}
              <div className="daily-pair">
                {batch?.items.map((q: Row, i: number) => (
                  <button key={q.id} onClick={() => choose(q)}>
                    <small>
                      {status(q) === "Solved" ? "✓ Solved" : "0" + (i + 1)} ·{" "}
                      {q.difficulty}
                    </small>
                    <b>{q.title}</b>
                  </button>
                ))}
              </div>
            </section>
          )}
          <section>
            <header>
              <h3>{round ? "Round problems" : "Problem library"}</h3>
              {!round && (
                <div className="actions">
                  <button
                    disabled={!pool.length}
                    onClick={() =>
                      choose(pool[Math.floor(Math.random() * pool.length)])
                    }
                  >
                    <Shuffle size={15} />
                    Random
                  </button>
                  <button disabled={!pool.length} onClick={begin}>
                    <Timer size={16} />
                    45 min · {Math.min(pool.length, 3)}{" "}
                    {pool.length === 1 ? "task" : "tasks"}
                  </button>
                </div>
              )}
            </header>
            {!round && (
              <div className="practice-filters">
                <input
                  type="search"
                  placeholder="Search problems"
                  aria-label="Search problems"
                  value={text}
                  onChange={(e) => search(e.target.value)}
                />
                {college && (
                  <select
                    aria-label="Marks"
                    value={marks}
                    onChange={(e) => setMarks(e.target.value)}
                  >
                    <option value="">All marks</option>
                    <option value="priority">Important only</option>
                    {[2, 5, 10].map((n) => (
                      <option key={n} value={n}>
                        {n} marks
                      </option>
                    ))}
                  </select>
                )}
                {(
                  [
                    [
                      unit,
                      setUnit,
                      college ? "All units" : "All topics",
                      Array.from(new Set(bank.map((q) => q.topic))),
                    ],
                    [level, setLevel, "Difficulty", ["Easy", "Medium", "Hard"]],
                    [
                      filter,
                      setFilter,
                      "Progress",
                      ["Todo", "Attempted", "Solved", "Saved"],
                    ],
                  ] as [string, (v: string) => void, string, string[]][]
                ).map(([value, set, label, items]) => (
                  <select
                    key={label}
                    aria-label={label}
                    value={value}
                    onChange={(e) => set(e.target.value)}
                  >
                    <option value="">{label}</option>
                    {items.map((x: string) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                ))}
              </div>
            )}
            {college && !round && (
              <p>
                Important questions cover core practical skills. Use your
                syllabus to confirm exam coverage.
              </p>
            )}
            {next && !round && (
              <button className="recommended-code" onClick={() => choose(next)}>
                {status(next) === "Attempted"
                  ? "Retry · " + progress[next.id].best + "% best"
                  : "Suggested next"}{" "}
                · {next.title} <ChevronRight size={15} />
              </button>
            )}
            {library.isError ? (
              <button onClick={() => library.refetch()}>Reload problems</button>
            ) : library.isLoading ? (
              <p>Loading problems…</p>
            ) : (
              !queue.length && <p>No matching problems. Try another filter.</p>
            )}
            {sections.map(({ topic, rows }, i) => {
              const solved = rows.filter((q) => status(q) === "Solved").length;
              return (
                <details
                  className="sheet-unit"
                  key={[topic, filter, marks, text, level, unit, track].join(
                    "|",
                  )}
                  open={
                    !!round ||
                    !!unit ||
                    !!text ||
                    !!filter ||
                    !!marks ||
                    i === 0
                  }
                >
                  <summary>
                    <b>{topic}</b>
                    <span>
                      {solved === rows.length ? "✓ " : ""}
                      {solved} / {rows.length} solved
                    </span>
                    <progress
                      aria-label={topic + " solved"}
                      value={solved}
                      max={rows.length}
                    />
                  </summary>
                  {rows.map((q) => (
                    <div
                      className="problem-row"
                      data-solved={status(q) === "Solved"}
                      key={q.id}
                    >
                      <button
                        className="problem-name"
                        onClick={() => choose(q)}
                      >
                        <span>
                          {status(q) === "Solved" ? (
                            <CheckCircle2 size={18} />
                          ) : (
                            q.id.replace(/^lab-[pc]/, "")
                          )}
                        </span>
                        <div>
                          <b>{q.title}</b>
                          <small>
                            {q.important && (
                              <strong className="priority-label">
                                Important ·{" "}
                              </strong>
                            )}
                            {q.topic} · {q.minutes} min{" "}
                            {q.marks && " · " + q.marks + " marks"}
                          </small>
                        </div>
                      </button>
                      <span className={"difficulty " + q.difficulty}>
                        {q.difficulty}
                      </span>
                      <small>
                        {status(q)}
                        {progress[q.id]
                          ? " · " + progress[q.id].best + "%"
                          : ""}
                      </small>
                      <button
                        className="quiet"
                        aria-label={"Save " + q.title}
                        aria-pressed={saved.includes(q.id)}
                        onClick={() => star(q)}
                      >
                        <Bookmark
                          size={17}
                          fill={saved.includes(q.id) ? "currentColor" : "none"}
                        />
                      </button>
                    </div>
                  ))}
                </details>
              );
            })}
          </section>
        </>
      )}
    </div>
  );
}
