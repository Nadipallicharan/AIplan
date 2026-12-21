import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { request } from "../../services/api";
import { Reading } from "../../components/ui/Reading";
import {
  useTask,
  useSaved,
  localDate,
  word,
  download,
  patch,
  type Row,
} from "./shared";
import { lazy, Suspense } from "react";
const Editor = lazy(() => import("../../components/forms/LocalEditor"));
const DiffEditor = lazy(() =>
  import("../../components/forms/LocalEditor").then((m) => ({
    default: m.DiffEditor,
  })),
);

export function Career({ p }: { p: Row }) {
  const portfolio = useLocation().state?.portfolio;
  const [role, setRole] = useSaved("role", "Software engineer"),
    [company, setCompany] = useSaved("company", ""),
    [resume, edit] = useSaved("resume", p.career || ""),
    [body, write] = useState(""),
    [result, show] = useState("");
  const { run, busy, feedback } = useTask(),
    go = useNavigate();
  const jobs: Row[] = p.applications || [];
  const [handle, account] = useState("");
  const actions: Record<string, string> = {
    resume: "Review resume",
    skills: "Analyze skill gaps",
    projects: "Suggest projects",
    roadmap: "Placement roadmap",
    aptitude: "Aptitude practice",
    interview: "Review interview answer",
  };
  const context = () =>
    [role, company].filter(Boolean).join(" at ").slice(0, 210);
  async function generate(task: string) {
    const response = await request("/studio/workshop", "post", {
      task,
      topic: "Career preparation for " + context(),
      text: (resume + "\n" + body).slice(0, 29999),
    });
    show(response?.answer);
  }
  return (
    <>
      <div className="lab-grid">
        <section>
          <h3>Placement preparation</h3>
          {portfolio && (
            <button
              onClick={() => {
                if (
                  !resume ||
                  confirm(
                    "Replace your local resume draft with your portfolio?",
                  )
                )
                  edit(portfolio.slice(0, 16000));
              }}
            >
              Import portfolio for feedback
            </button>
          )}
          <div className="fields">
            <label>
              Target role
              <input value={role} onChange={(e) => setRole(e.target.value)} />
            </label>
            <label>
              Company
              <input
                value={company}
                onChange={(e) => setCompany(e.target.value)}
              />
            </label>
          </div>
          <label>
            Resume · Markdown supported
            <textarea
              className="long"
              value={resume}
              maxLength={16000}
              onChange={(e) => edit(e.target.value)}
              placeholder="Add education, projects, experience and skills."
            />
          </label>
          <p>
            Drafts are autosaved on this browser. Remove private details before
            sending material to an AI service.
          </p>
          <div className="actions">
            <button
              onClick={() =>
                edit(
                  resume +
                    "\n## Education\n\n## Experience\n\n## Projects\n\n## Skills\n",
                )
              }
            >
              Insert headings
            </button>
            <button
              onClick={() =>
                run(() => patch({ career: resume }), "Saving…", "Resume saved")
              }
            >
              Save to account
            </button>
            <button onClick={() => run(() => word(resume))}>Word</button>
            <button onClick={() => download(resume, "resume.md")}>
              Markdown
            </button>
          </div>
          <label>
            Job description or interview question and answer
            <textarea value={body} onChange={(e) => write(e.target.value)} />
          </label>
          <div className="actions">
            {Object.entries(actions).map(([task, label]) => (
              <button
                key={task}
                disabled={!!busy}
                onClick={() => run(() => generate(task), "Preparing feedback…")}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="actions">
            {["Technical", "HR"].map((type) => (
              <button
                className="primary"
                key={type}
                onClick={() =>
                  go("/tutor", {
                    state: {
                      prompt:
                        "Help me prepare for my placement interview. Run a " +
                        type +
                        " interview for " +
                        context() +
                        ". Ask one question at a time.",
                      mode: "interview",
                    },
                  })
                }
              >
                {type} mock interview
              </button>
            ))}
          </div>
          <label>
            Public GitHub username
            <input value={handle} onChange={(e) => account(e.target.value)} />
          </label>
          <button
            disabled={!/^[a-zA-Z0-9-]{1,39}$/.test(handle) || !!busy}
            onClick={() =>
              run(
                async () => {
                  const res = await fetch(
                    "https://api.github.com/users/" +
                      encodeURIComponent(handle) +
                      "/repos?sort=updated&per_page=25",
                  );
                  if (!res.ok)
                    throw Error("Check the username or try again later.");
                  const repos: Row[] = await res.json();
                  write(
                    repos
                      .map((x) =>
                        [x.name, x.language, x.description, x.html_url].join(
                          " · ",
                        ),
                      )
                      .join("\n"),
                  );
                },
                "Loading public repositories…",
                "Public repository descriptions loaded. Review them before analysis.",
              )
            }
          >
            Import public repositories
          </button>
          <button
            disabled={!body || !!busy}
            onClick={() => run(() => generate("github"))}
          >
            Analyze public portfolio
          </button>
          {feedback}
        </section>
        <section>
          <h3>{result ? "Career feedback" : "Resume preview"}</h3>
          <Reading text={result || resume} />
          {result && <button onClick={() => show("")}>Back to resume</button>}
        </section>
      </div>
      <section>
        <h3>Application tracker</h3>
        <form
          className="actions"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              item = Object.fromEntries(new FormData(form));
            run(async () => {
              await patch({
                applications: [...jobs, { ...item, status: "Applied" }],
              });
              form.reset();
            });
          }}
        >
          <input required name="role" placeholder="Company and internship" />
          <input name="date" type="date" defaultValue={localDate()} required />
          <button>Add application</button>
        </form>
        {jobs.map((j, i) => (
          <div className="line" key={i}>
            <b>{j.role}</b>
            <small>{j.date}</small>
            <select
              value={j.status}
              aria-label="Application status"
              onChange={(e) => {
                const status = e.target.value;
                run(() =>
                  patch({
                    applications: jobs.map((x, k) =>
                      i === k ? { ...x, status } : x,
                    ),
                  }),
                );
              }}
            >
              {["Applied", "Interview", "Offer", "Rejected", "Withdrawn"].map(
                (x) => (
                  <option key={x}>{x}</option>
                ),
              )}
            </select>
          </div>
        ))}
      </section>
    </>
  );
}

function Visualizer() {
  const [input, set] = useState("8,3,6,2,7,1"),
    [step, seek] = useState(0),
    [mode, switchMode] = useState("Bubble sort");
  const values = input
    .split(",")
    .map(Number)
    .filter(Number.isFinite)
    .slice(0, 30);
  const frames = [values.slice()];
  if (mode === "Bubble sort")
    for (let end = values.length - 1; end > 0; end--)
      for (let i = 0; i < end; i++) {
        if (values[i] > values[i + 1])
          [values[i], values[i + 1]] = [values[i + 1], values[i]];
        frames.push(values.slice());
      }
  else {
    while (values.length) {
      if (mode === "Stack") values.pop();
      else values.shift();
      frames.push(values.slice());
    }
  }
  const frame = frames[step] || frames[0];
  return (
    <section>
      <h3>Algorithm player</h3>
      <div className="fields">
        <label>
          Algorithm
          <select
            value={mode}
            onChange={(e) => {
              switchMode(e.target.value);
              seek(0);
            }}
          >
            <option>Bubble sort</option>
            <option>Stack</option>
            <option>Queue</option>
          </select>
        </label>
        <label>
          Values
          <input
            value={input}
            onChange={(e) => {
              set(e.target.value);
              seek(0);
            }}
          />
        </label>
      </div>
      <div className="bars">
        {frame.map((n, i) => (
          <span
            key={i}
            style={{
              height:
                30 + (95 * Math.abs(n)) / Math.max(1, ...frame.map(Math.abs)),
            }}
          >
            {n}
          </span>
        ))}
      </div>
      <p>
        Step {step} of {frames.length - 1} ·{" "}
        {mode === "Stack"
          ? "Last in, first out"
          : mode === "Queue"
            ? "First in, first out"
            : "Compare adjacent values and swap when out of order"}
      </p>
      <div className="actions">
        <button disabled={!step} onClick={() => seek(step - 1)}>
          Previous
        </button>
        <button
          disabled={step >= frames.length - 1}
          onClick={() => seek(step + 1)}
        >
          Next step
        </button>
        <button onClick={() => seek(0)}>Reset</button>
      </div>
    </section>
  );
}

export function Code() {
  return <Practice editor={Sandbox} />;
}
function Sandbox({
  onAccepted,
  problem,
  lang,
  language,
}: {
  problem?: Row;
  onAccepted?: () => void;
  lang: string;
  language: (value: string) => void;
}) {
  const launch = useLocation().state;
  const [files, save] = useSaved<Record<string, string>>(
      "code-" + lang + (problem?.id || ""),
      {
        main: "",
      },
    ),
    [file, open] = useState("main"),
    [stdin, input] = useState(problem?.examples[0].input || ""),
    [result, show] = useState<Row>({}),
    [review, explain] = useState("");
  const [history, record] = useSaved<string[]>(
      "versions-" + lang + (problem?.id || ""),
      [],
    ),
    [diff, select] = useState(-1);
  const { run, busy, feedback } = useTask();

  const [grade, score] = useState<Row | null>(null);
  const failure = grade?.results?.find((r: Row) => !r.passed);
  const diagnostic =
    result.stderr ||
    result.compile_output ||
    failure?.stderr ||
    (failure
      ? "Failed private test " +
        failure.test_case +
        ". Expected output unavailable."
      : "");
  function coach(debug: boolean) {
    return run(async () => {
      explain("");
      const message = [
        debug
          ? "Debug my programming exercise. Identify the cause and line if known, suggest a minimal fix and a test. Never guess private test data."
          : "Teach me how to approach this programming exercise. Give a hint, trace one example, then give pseudocode and complexity.",
        "Language: " + lang,
        problem &&
          [
            problem.title,
            problem.description,
            problem.input_format,
            problem.output_format,
            JSON.stringify(problem.examples?.[0]),
          ]
            .join("\n")
            .slice(0, 1000),
        debug &&
          "Compiler or test feedback: " + String(diagnostic).slice(0, 650),
        debug &&
          !grade &&
          "Input: " +
            stdin.slice(0, 150) +
            " Output: " +
            String(result.stdout || "").slice(0, 150),
        debug &&
          "Main file (possibly truncated):\n" + files.main.slice(0, 1700),
      ]
        .filter(Boolean)
        .join("\n");
      const data = await request("/tutor/chat", "post", {
        message: message.slice(0, 4000),
        mode: "coding",
        use_rag: false,
      });
      explain(
        data?.answer || "The tutor returned no feedback. Please try again.",
      );
    }, "Reviewing the exercise…");
  }
  const [provider, changeProvider] = useSaved("compiler-provider", "wandbox");
  const engine = provider === "wandbox" ? "Wandbox" : "Judge0";
  const start: Record<string, string> = {
    python: "import sys\nvalues = sys.stdin.read().split()\n",
    java: "import java.util.*;\nclass Main {\n    public static void main(String[] args) {\n        Scanner input = new Scanner(System.in);\n    }\n}",
    cpp: "#include <iostream>\n#include <vector>\nusing namespace std;\nint main() {\n    return 0;\n}",
    c: "#include <stdio.h>\nint main(void) {\n    return 0;\n}",
  };
  return (
    <>
      <section>
        <header>
          <h3>{problem?.title || "Free compiler"}</h3>
          <select
            aria-label="Compiler provider"
            value={provider}
            onChange={(e) => changeProvider(e.target.value)}
          >
            <option value="wandbox">Wandbox</option>
            <option value="judge0">Judge0</option>
          </select>
          <select
            aria-label="Language"
            value={lang}
            onChange={(e) => {
              language(e.target.value);
            }}
          >
            {["python", "java", "c", "cpp"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </header>
        <div className="actions">
          {Object.keys(files).map((f) => (
            <button
              key={f}
              aria-pressed={file === f}
              onClick={() => {
                open(f);
                select(-1);
              }}
            >
              {f}
            </button>
          ))}
          <button
            disabled={Object.keys(files).length > 6}
            onClick={() => {
              const name = prompt("Supporting file name, e.g. helpers.py");
              if (!name) return;
              if (
                !/^[a-zA-Z_]\w{0,60}\.(py|java|cpp|h|c|hpp)$/.test(name) ||
                Object.hasOwn(files, name)
              )
                return alert("Choose a unique source filename.");
              save({ ...files, [name]: "" });
              open(name);
            }}
          >
            + File
          </button>
          {!files.main && (
            <button
              onClick={() => {
                save({ ...files, main: start[lang] });
                open("main");
                select(-1);
              }}
            >
              Insert starter code
            </button>
          )}
          {file !== "main" && (
            <button
              onClick={() => {
                const next = { ...files };
                delete next[file];
                save(next);
                open("main");
              }}
            >
              Remove file
            </button>
          )}
        </div>
        {launch?.source && (
          <button
            onClick={() => {
              if (
                files.main &&
                !confirm("Replace the main file with the tutor snippet?")
              )
                return;
              save({ ...files, main: launch.source });
              open("main");
              select(-1);
            }}
          >
            Import tutor snippet
          </button>
        )}
        <Suspense fallback={<p>Loading editor…</p>}>
          {diff < 0 ? (
            <Editor
              height="380px"
              theme="vs-dark"
              language={lang}
              value={files[file] || ""}
              onChange={(text) => {
                save({ ...files, [file]: text || "" });
                score(null);
                show({});
              }}
              options={{ automaticLayout: true, minimap: { enabled: false } }}
            />
          ) : (
            <DiffEditor
              height="380px"
              theme="vs-dark"
              language={lang}
              original={history[diff]}
              modified={files.main}
              options={{ readOnly: true }}
            />
          )}
        </Suspense>
        {problem && (
          <div className="actions">
            {problem.examples.map((e: Row, i: number) => (
              <button
                aria-pressed={stdin === e.input}
                key={i}
                onClick={() => {
                  input(e.input);
                  show({});
                }}
              >
                Example {i + 1}
              </button>
            ))}
          </div>
        )}
        <label>
          Standard input
          <textarea
            value={stdin}
            onChange={(e) => {
              input(e.target.value);
              show({});
            }}
          />
        </label>
        <small>
          Run sends source files and input to {engine}. Submit sends the main
          file and test inputs. Keep secrets out of code.
        </small>
        {lang === "java" && (
          <small>
            Use class Main. Wandbox uses prog.java, so the runner removes public
            from the Main class declaration for that run.
          </small>
        )}
        <div className="actions">
          <button
            className="primary"
            disabled={!!busy || !files.main}
            onClick={() =>
              run(
                async () => {
                  const r = await request("/studio/run", "post", {
                    provider,
                    source: files.main,
                    language: lang,
                    stdin,
                    files: Object.entries(files)
                      .filter(([k]) => k !== "main")
                      .map(([name, content]) => ({ name, content })),
                  });
                  record([files.main, ...history.slice(0, 9)]);
                  score(null);
                  explain("");
                  show(r || {});
                  select(-1);
                },
                "Running on " + engine + "…",
              )
            }
          >
            Run on {engine}
          </button>
          {problem && (
            <button
              disabled={!!busy || !files.main}
              onClick={() =>
                run(async () => {
                  const data = await request("/coding/submit", "post", {
                    provider,
                    challenge_id: problem.id,
                    language: lang,
                    source_code: files.main,
                  });
                  show({});
                  explain("");
                  score(data);
                  if (data?.verdict === "accepted") onAccepted?.();
                  void client.invalidateQueries({
                    queryKey: ["/coding/practice"],
                  });
                  await client.invalidateQueries({
                    queryKey: ["/coding/history"],
                  });
                }, "Checking the main file against hidden tests…")
              }
            >
              Submit to {engine}
            </button>
          )}
          {grade && (
            <b role="status">
              {grade.passed_count} / {grade.total_tests} tests passed ·{" "}
              {grade.score}%
            </b>
          )}
          {problem && (
            <button disabled={!!busy} onClick={() => coach(false)}>
              AI walkthrough
            </button>
          )}
          <button
            disabled={!!busy || !files.main.trim()}
            onClick={() => coach(true)}
          >
            {diagnostic ? "Explain error with AI" : "Debug with AI"}
          </button>
          <select
            aria-label="Compare runs"
            value={diff}
            onChange={(e) => select(+e.target.value)}
          >
            <option value={-1}>Edit code</option>
            {history.map((_, i) => (
              <option value={i} key={i}>
                Compare run {history.length - i}
              </option>
            ))}
          </select>
        </div>
        {feedback}
        {grade?.results && (
          <div className="case-results">
            <h3 className={grade.verdict === "accepted" ? "accepted-code" : ""}>
              {grade.verdict === "accepted" ? "Accepted" : "Try again"}
            </h3>
            {grade.results.map((r: Row) => (
              <div key={r.test_case}>
                {r.passed ? "✓" : "×"} Test {r.test_case} ·{" "}
                {r.passed
                  ? "Passed"
                  : r.stderr ||
                    (r.status === "Accepted" ? "Wrong answer" : r.status)}
              </div>
            ))}
          </div>
        )}
        {result.status && (
          <>
            {problem?.examples
              .filter((e: Row) => e.input === stdin)
              .map((e: Row, i: number) => (
                <p key={i}>
                  {result.status.id === 3 &&
                  !result.stderr &&
                  (result.stdout || "").trim() === e.output.trim()
                    ? "✓ Sample passed"
                    : "Expected output · " + e.output}
                </p>
              ))}
            <small>
              {result.status.description}{" "}
              {result.time != null && " · " + result.time + " s"}{" "}
              {result.memory != null && " · " + result.memory + " KB"}
            </small>
            <pre>
              {[result.stdout, result.stderr, result.compile_output]
                .filter(Boolean)
                .join("\n") || "No output"}
            </pre>
          </>
        )}
        <small>
          Debugging shares the main code and available run feedback with the AI
          tutor. Keep secrets out of your input.
        </small>
        {review && (
          <div className="coach-answer" aria-live="polite">
            <button className="quiet" onClick={() => explain("")}>
              Close help
            </button>
            <Reading text={review} />
          </div>
        )}
      </section>
      <details>
        <summary>Visualize an algorithm</summary>
        <Visualizer />
      </details>
    </>
  );
}
import { Practice } from "../coding/Practice";
import { client } from "../../app/providers";
