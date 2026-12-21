import { Compare } from "../../pages/question-papers/Compare";
import { prepareFile } from "../../services/studyFiles";
import {
  PaperPages,
  preparePaper,
} from "../../pages/question-papers/PaperPages";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  X,
  ArrowUpRight,
  CheckCircle2,
  FileText,
  Search,
  ChevronRight,
  Download,
  Trash2,
  Plus,
  BookOpen,
  RefreshCw,
} from "lucide-react";
import { useJob, resolveJob } from "../../hooks/useJob";
import { contracts } from "../../services/contracts";
import { request, type RecordData as Row } from "../../services/api";
import { auth } from "../../services/auth";
import { client, State, useData } from "../../app/providers";
import { pages, type Page } from "../../app/router";
import { Fields, defaults, label } from "../forms/Fields";
import { Result, titleOf } from "../ui/Result";
import { CopyButton } from "../ui/Reading";
import { icons } from "../navigation";
import "./workspace.css";
import { TodayPlan } from "../../pages/semester";
import { localDate as planDate } from "../../pages/studio/shared";
import { Portfolio, Network as PartnerNetwork } from "./Community";
const PracticeLab = lazy(() =>
  import("../../pages/studio/Skills").then((m) => ({ default: m.Code })),
);
import "../../pages/studio/studio.css";
const Dashboard = lazy(() => import("../../pages/dashboard"));
const Schedule = lazy(() => import("../../pages/semester"));
const intros: Record<string, string> = {
  syllabus:
    "Turn your course outline into editable subjects, units and topics.",
  semester: "Plan your study week around classes, revision and exams.",
  notes: "Create notes, definitions and revision sheets from your readings.",
  rooms:
    "Join a video meeting, share your screen and work together on a live whiteboard.",
  "concept-maps": "Connect ideas and explore how topics build on each other.",
  coding: "Practice in Python, Java, C or C++ with test feedback.",
  resources: "Find reading and video recommendations for your course.",
  "question-papers":
    "Upload an exam for AI analysis, compare past papers and practice the topics that repeat.",
  partners: "Find classmates with shared subjects and compatible study hours.",
  portfolio: "Collect projects, certificates and achievements in one place.",
  reports: "Review your study time, session completion and assessment scores.",
  settings: "Manage your student profile and study preferences.",
};
const secondary: Record<string, string[]> = {
  syllabus: ["Analyze", "Open syllabus"],
  notes: ["Generate notes"],
  semester: ["Reschedule"],
  rooms: ["Join"],
  coding: ["Run tests", "Explain code"],
  resources: ["Save favorite"],
  partners: [],
  portfolio: ["Add project", "Add certificate", "Export PDF"],
  settings: ["Add subject"],
  reports: ["Download PDF"],
  "question-papers": ["Analyze", "View analysis"],
};
const libraryTitles: Record<string, string> = {
  notes: "Notes library",
  coding: "Submission history",
  resources: "Favorites",
  partners: "Recommended partners",
  rooms: "Your rooms",
  "concept-maps": "Saved maps",
};
const rowActions: Record<string, string[]> = {
  notes: ["Read", "Export PDF", "Delete"],
  coding: ["Run tests"],
  partners: ["Send request"],
  rooms: ["Open", "Add goal", "Invite", "Progress"],
  "concept-maps": ["Explore"],
};
const noResult = [
  "Learning profile",
  "Edit profile",
  "Edit portfolio",
  "Add project",
  "Add certificate",
  "Save favorite",
  "Create room",
  "Join",
];
const headings: Record<string, string> = {
  "Predict performance": "Performance forecast",
  "Find resources": "Recommended resources",
  "Generate report": "Generated report",
  "Open syllabus": "Course outline",
  "View analysis": "Paper analysis",
  Analyze: "Analysis",
  "Edit topics": "Updated syllabus",
  "New challenge": "Practice challenge",
  "Run tests": "Test results",
  "Explain code": "Code review",
  "Generate notes": "Study notes",
  "Add goal": "Goal added",
  "Send request": "Request sent",
  Accept: "Study partner",
  "Learning profile": "Your learning profile",
  "Generate map": "Concept map",
  Explore: "Concept map",
  Read: "Note viewer",
  Open: "Room details",
  Invite: "Invite classmates",
  Progress: "Group progress",
  "Upload file": "Your document",
  "Upload paper": "Your paper",
  "Add subject": "New subject",
};
type Recent = { id: string; name: string };
function recents(key: string): Recent[] {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]").map(
      (r: Recent | string, i: number) =>
        typeof r === "string"
          ? { id: r, name: "Saved document " + (i + 1) }
          : r,
    );
  } catch {
    return [];
  }
}
export default function Workspace({ page }: { page: Page }) {
  const { id, actions, title } = page;
  const [period, periodSet] = useState("weekly"),
    [cursor, more] = useState(""),
    [search, filter] = useState("");
  const url = id === "reports" ? "/reports/" + period : page.url;
  const query = useData(
    url + (cursor ? "?cursor=" + encodeURIComponent(cursor) : ""),
  );
  const [challenges, addChallenge] = useState<Row[]>([]);
  const [selected, selectSession] = useState("");
  const [action, choose] = useState(""),
    [data, set] = useState<Row>({}),
    [out, show] = useState<Row | null>(null),
    [error, fail] = useState(""),
    [busy, wait] = useState(""),
    [toast, tell] = useState(""),
    [last, finished] = useState("");
  const base = id === "semester" && out?.sessions ? out : query.data || {};
  const incomplete =
    id === "semester" &&
    base.plan &&
    Array.isArray(base.sessions) &&
    (!base.sessions.length ||
      base.sessions.length < base.plan.total_sessions ||
      base.sessions.every((s: Row) => s.session_type === "revision"));
  const [context, remember] = useState<Row>({}),
    [recordName, nameRecord] = useState("");
  const uid = auth?.currentUser?.uid;
  const key = uid + ":" + id;
  const [recentFiles, save] = useState(() => recents(key));
  const library = useData(id === "question-papers" ? "/studio/materials" : "");
  const history: Recent[] =
    id === "question-papers"
      ? [
          ...new Map<string, Recent>(
            [
              ...recentFiles,
              ...(library.data?.items || []).filter(
                (x: Row) => x.kind === "paper",
              ),
            ].map((x) => [x.id, x]),
          ).values(),
        ]
      : recentFiles;
  const [notify, toggle] = useState(
    localStorage.getItem(key + "notify") === "on",
  );
  const modal = useRef<HTMLDialogElement>(null),
    start = useJob();
  const op = contracts[actions[action]],
    pathKey = op?.route.match(/\{(\w+)\}/)?.[1];
  const primary = Object.keys(actions)[0],
    Icon = icons[pages.findIndex((p) => p.id === id)];
  const displayed = (base.items || []).filter((x: Row) =>
    [titleOf(x), x.subject, x.language, x.topic, ...(x.partner?.subjects || [])]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const sources: Recent[] =
    id === "semester"
      ? recents(uid + ":syllabus")
      : id === "notes"
        ? (base.items || [])
            .filter((x: Row) => x.status === "uploaded")
            .map((x: Row) => ({ id: x.id, name: titleOf(x) }))
        : history;
  const mode404 = (query.error as { status?: number } | null)?.status === 404;
  const noSetup = mode404 && ["partners", "semester"].includes(id);
  const retry = useRef<() => void>(() => {});
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => tell(""), 3500);
      return () => clearTimeout(t);
    }
  }, [toast]);
  function open(a: string, seed: Row = {}, name = "") {
    if (busy) return;
    const spec = contracts[actions[a]],
      path = spec.route.match(/\{(\w+)\}/)?.[1];
    const input: Row = {
      ...(a === "Generate plan"
        ? {
            start_date: planDate(),
            end_date: planDate(60),
            syllabus_ids: sources.slice(0, 1).map((s) => s.id),
          }
        : {}),
      ...(a === "Generate report" ? { period } : {}),
      ...(spec.method === "put" ? base : {}),
      plan_id: base.plan?.id,
      ...context,
      ...seed,
    };
    const form = defaults("body" in spec ? spec.body : "", input);
    if (path) form[path] = input[path] || "";
    nameRecord(name);
    choose(a);
    set(form);
    fail("");
    tell("");
    if (spec.method === "get" && (!path || form[path])) {
      retry.current = () => void submit(a, form);
      retry.current();
    } else modal.current?.showModal();
  }
  useEffect(() => {
    if (
      id === "settings" &&
      query.data &&
      !base.institution &&
      !localStorage.getItem(key + "seen")
    ) {
      localStorage.setItem(key + "seen", "1");
      open("Edit profile");
    }
  }, [query.data]);
  async function submit(a: string, form: Row) {
    const signal = start(),
      spec = contracts[actions[a]],
      path = spec.route.match(/\{(\w+)\}/)?.[1];
    try {
      wait("Working…");
      fail("");
      let route: string = spec.route,
        body: Row = { ...form };
      if (path) {
        if (!form[path]?.trim() || [".", ".."].includes(form[path].trim()))
          throw Error("Select a valid record.");
        route = route.replace(
          "{" + path + "}",
          encodeURIComponent(form[path].trim()),
        );
        delete body[path];
      }
      if (spec.multipart) {
        if (a === "Upload paper")
          body.file = await preparePaper(body.file, wait);
        const file = new FormData();
        for (const [k, v] of Object.entries(body))
          if (v != null)
            file.append(k, v instanceof File ? await prepareFile(v, wait) : v);
        body = file;
      }
      const result = await request(
        route,
        spec.method,
        ["get", "delete"].includes(spec.method) ? undefined : body,
        (n) => {
          if (spec.multipart)
            wait(n < 100 ? "Uploading " + n + "%" : "Reading document…");
        },
        signal,
      );
      let r = await resolveJob(result, signal, wait);
      if (id === "question-papers" && spec.multipart && r?.id) {
        wait("Analyzing questions and topic frequency…");
        try {
          const analysis = await request(
            "/question-papers/analyze",
            "post",
            { paper_id: r.id },
            undefined,
            signal,
          );
          if (analysis) r = { ...analysis, filename: r.filename };
        } catch (err) {
          if (!signal.aborted)
            tell(
              "Paper saved. " +
                (err as Error).message +
                " Use Analyze to retry.",
            );
        }
      }
      if (signal.aborted) return;
      const next: Row = {};
      if (id === "syllabus")
        Object.assign(next, {
          syllabus_id: r.id,
          subjects: r.subjects,
          title: r.title,
        });
      if (id === "notes" && r)
        Object.assign(
          next,
          r.status === "uploaded"
            ? { document_id: r.id, title: r.title, subject: r.subject }
            : {
                note_id: r.id,
                document_id: undefined,
                title: undefined,
                subject: undefined,
              },
        );
      if (id === "question-papers") next.paper_id = r.paper_id || r.id;
      if (id === "reports" && r) next.report_id = r.id;
      if (id === "rooms")
        next.room_id = form.room_id || r.room_id || r.room?.id || r.id;
      if (id === "concept-maps") next.map_id = r.id;
      if (a === "New challenge") addChallenge([r, ...challenges]);
      if (id === "coding" && a !== "Explain code")
        Object.assign(next, {
          challenge_id: form.challenge_id || r.id,
          language: form.language,
          source_code: form.source_code || r.starter_code,
        });
      const ref = next.paper_id || next.syllabus_id;
      if (ref) {
        const recent = [
          {
            id: ref,
            name:
              r.filename ||
              r.title ||
              history.find((h) => h.id === ref)?.name ||
              r.subject ||
              "Study document",
          },
          ...history.filter((x) => x.id !== ref),
        ].slice(0, 50);
        save(recent);
        try {
          localStorage.setItem(key, JSON.stringify(recent));
        } catch {
          /* Recents remain in memory. */
        }
      }
      remember(spec.method === "delete" ? {} : { ...context, ...next });
      if (r) {
        finished(a);
        show(spec.method === "delete" || noResult.includes(a) ? null : r);
        if (id !== "semester") window.scrollTo({ top: 0 });
      }
      if (spec.method !== "get") {
        const modified = [
          page.url,
          "/studio/connections",
          "/studio/materials",
          "/users/recommendations",
          ...(id === "semester" || id === "coding"
            ? ["/reports/weekly", "/reports/monthly"]
            : []),
        ];
        void client.invalidateQueries({
          predicate: (q) =>
            modified.some(
              (path) => path && String(q.queryKey[0]).split("?")[0] === path,
            ),
        });
      }
      modal.current?.close();
      if (!r) tell("Your download has started.");
      else if (
        noResult.includes(a) ||
        spec.method === "delete" ||
        id === "semester"
      )
        tell(
          a === "Delete"
            ? "Removed from your library."
            : a === "Join"
              ? "Room joined."
              : "Changes saved.",
        );
      if (
        localStorage.getItem(uid + ":settingsnotify") === "on" &&
        document.hidden &&
        "Notification" in window &&
        Notification.permission === "granted"
      )
        new Notification("StudyMind · " + a + " complete");
    } catch (e) {
      if (!signal.aborted) fail((e as Error).message);
    } finally {
      if (!signal.aborted) wait("");
    }
  }
  function button(a: string, seed: Row = {}, name = "") {
    const Glyph =
      a.includes("PDF") && a !== "Upload file"
        ? Download
        : a === "Delete"
          ? Trash2
          : a === primary
            ? Plus
            : undefined;
    return (
      <button
        key={a}
        disabled={!!busy}
        className={a === primary ? "primary" : a === "Delete" ? "danger" : ""}
        onClick={() => open(a, seed, name)}
      >
        {Glyph && <Glyph size={16} />}
        {a === "Upload paper" ? "Upload & analyze" : a}
      </button>
    );
  }
  function row(x: Row, i: number) {
    const name = titleOf(x) || "Study record";
    const itemActions =
      id === "notes" && x.status === "uploaded"
        ? ["Generate notes", "Delete"]
        : rowActions[id] || [];
    const seed = {
      note_id: x.id,
      map_id: x.id,
      room_id: x.id,
      target_user_id: x.partner?.user_id,
      challenge_id: x.challenge_id,
      language: x.language,
      ...(id === "notes"
        ? { document_id: x.id, title: x.title, subject: x.subject }
        : {}),
      ...(id === "coding"
        ? {
            source_code:
              context.challenge_id === x.challenge_id
                ? context.source_code
                : "",
          }
        : {}),
    };
    return (
      <section className="record" key={x.id || x.partner?.user_id || i}>
        <div className="record-body">
          <span className={"tile tone" + (i % 4)}>
            <Icon size={19} />
          </span>
          <div>
            <b>{name}</b>
            <p>
              {[
                x.subject,
                x.topic,
                x.language,
                x.resource_type,
                x.status,
                x.member_count != null ? x.member_count + " members" : null,
                x.score != null ? x.score + "%" : null,
                x.partner?.subjects?.join(", "),
              ]
                .filter((n) => n && n !== name)
                .join(" · ")}
            </p>
            {x.match_score != null && (
              <label>
                {x.match_score}% match
                <progress max={100} value={x.match_score} />
              </label>
            )}
          </div>
        </div>
        <div className="row-actions">
          {id === "rooms" && x.id && (
            <Link to={"/studio?tab=Rooms&room=" + encodeURIComponent(x.id)}>
              Join meeting
            </Link>
          )}
          {id === "notes" && x.id && (
            <Link to={"/studio?tab=Documents&doc=" + encodeURIComponent(x.id)}>
              Read & annotate
            </Link>
          )}
          {itemActions.map((a) => button(a, seed, name))}
        </div>
        {["partners", "resources", "coding", "rooms"].includes(id) && (
          <details>
            <summary>Details</summary>
            <Result value={x} />
          </details>
        )}
      </section>
    );
  }
  const reference = ["syllabus", "question-papers", "notes"].includes(id)
    ? (
        {
          syllabus: "syllabus_id",
          "question-papers": "paper_id",
          notes: "document_id",
        } as Row
      )[id]
    : "";
  const autoKeys = [
    ...(action === "Upload paper" ? ["file"] : []),
    ...(action === "Reschedule"
      ? ["completed_session_ids", "missed_session_ids"]
      : []),
    ...(action === "Accept" ? ["target_user_id", "message"] : []),
    ...(action === "Send request" ? ["match_id"] : []),
    ...(action === "Reschedule" && data.plan_id ? ["plan_id"] : []),
    ...(recordName ? ["target_user_id", "room_id", "challenge_id"] : []),
    ...(action === "Run tests" && challenges.length ? ["challenge_id"] : []),
    ...(reference && sources.length ? [reference] : []),
    ...(action === "Generate plan" && sources.length ? ["syllabus_ids"] : []),
  ];
  return (
    <Suspense fallback={<div className="skeleton">Loading…</div>}>
      <header className="page-title">
        <h2>
          <Icon size={21} />
          {title}
        </h2>
        {id === "dashboard" && button(primary)}
      </header>
      {id === "semester" && base.plan ? (
        <div className="planner-bar">
          <div>
            <h2>{base.plan.title}</h2>
            <p>
              {base.plan.start_date} – {base.plan.end_date}
            </p>
          </div>
          <div className="row-actions">
            {!incomplete && button("Reschedule")}
            {button(primary)}
          </div>
        </div>
      ) : (
        !["dashboard", "coding"].includes(id) && (
          <section className="page-hero">
            <div>
              <h2>
                {
                  (
                    {
                      syllabus: "Map your course",
                      semester: "Your study week",
                      notes: "Build your revision library",
                      rooms: "Learn together",
                      "concept-maps": "See how ideas connect",
                      coding: "Practice with feedback",
                      resources: "Explore your subject",
                      "question-papers": "Learn from past exams",
                      partners: "Find a study partner",
                      portfolio: "Your academic portfolio",
                      reports: "Track your progress",
                      settings: "Your profile",
                    } as Row
                  )[id]
                }
              </h2>
              <p>{intros[id]}</p>
              <div className="row-actions">
                {button(primary)}
                {Object.entries({
                  notes: "Documents",
                  semester: "Agent",
                  coding: "Code",
                  syllabus: "Agent",
                  portfolio: "Career",
                  reports: "Insights",
                  "question-papers": "Exam",
                  rooms: "Rooms",
                }).map(
                  ([key, name]) =>
                    id === key && (
                      <Link to={"/studio?tab=" + name} key={key}>
                        Open {name} →
                      </Link>
                    ),
                )}
                {secondary[id]
                  ?.filter((a) => a !== "Reschedule" || base.plan)
                  .filter((a) =>
                    a === "Download PDF"
                      ? context.report_id && !out
                      : !["View analysis", "Open syllabus"].includes(a) ||
                        (!history.length && !out),
                  )
                  .map((a) => button(a))}
              </div>
            </div>
            <div className="sculpture" aria-hidden="true">
              <i />
              <i />
              <i>
                <Icon />
              </i>
            </div>
          </section>
        )
      )}
      {toast && (
        <p role="status" className="toast">
          <CheckCircle2 size={18} />
          {toast}
        </p>
      )}
      {busy && !modal.current?.open && (
        <div role="status" className="skeleton">
          {busy}
        </div>
      )}
      {error && !modal.current?.open && (
        <p role="alert">
          {error}
          <button onClick={retry.current}>Retry</button>
        </p>
      )}
      {out && id !== "semester" && (
        <section className="output">
          <header>
            <small>{headings[last] || last}</small>
            <button
              aria-label="Dismiss result"
              className="quiet"
              onClick={() => show(null)}
            >
              <X size={17} />
            </button>
          </header>
          <Result
            value={out}
            save={
              id === "resources" ? (v) => open("Save favorite", v) : undefined
            }
          />
          <div className="row-actions">
            {id === "reports" && button("Download PDF")}
            {id === "notes" &&
              (out.status === "uploaded"
                ? button("Generate notes")
                : button("Export PDF"))}
            {id === "syllabus" &&
              (out.subjects?.length ? (
                <>
                  {button("Edit topics", {}, out.title)}
                  <Link className="linkout" to="/semester">
                    Plan semester <ArrowUpRight size={15} />
                  </Link>
                </>
              ) : (
                button("Analyze")
              ))}
            {id === "question-papers" &&
              out.status === "uploaded" &&
              button("Analyze")}
            {id === "coding" &&
              last === "New challenge" &&
              button("Run tests", {}, out.title)}
            {id === "partners" && last === "Send request" && out.id && (
              <>
                <span>Match reference for the recipient</span>
                <CopyButton text={() => out.id} />
              </>
            )}
          </div>
        </section>
      )}
      {id === "dashboard" && <Dashboard />}
      {id === "coding" && (
        <>
          <div className="studio">
            <PracticeLab />
          </div>
          <details>
            <summary>Custom challenges</summary>
            <div className="toolstrip">
              {button(primary)}
              {button("Run tests")}
              {button("Explain code")}
            </div>
          </details>
        </>
      )}
      {id === "settings" && (
        <section>
          <h3>Account</h3>
          <p>{auth?.currentUser?.email}</p>
          <label className="doc">
            <input
              type="checkbox"
              checked={
                notify &&
                "Notification" in window &&
                Notification.permission === "granted"
              }
              onChange={async (e) => {
                const on =
                  e.target.checked &&
                  "Notification" in window &&
                  (await Notification.requestPermission()) === "granted";
                toggle(on);
                localStorage.setItem(key + "notify", on ? "on" : "off");
                tell(
                  on
                    ? "Notifications enabled"
                    : "Notifications off. Check browser permissions to enable them.",
                );
              }}
            />
            Notify me when a background task finishes
          </label>
        </section>
      )}
      {id === "reports" && !out && (
        <div className="row-actions">
          {["weekly", "monthly"].map((p) => (
            <button
              key={p}
              aria-pressed={period === p}
              onClick={() => periodSet(p)}
            >
              {label(p)}
            </button>
          ))}
        </div>
      )}
      {challenges.length > 0 && (
        <section>
          <h3>Practice challenges</h3>
          {challenges.map((c) => (
            <details key={c.id}>
              <summary>
                {c.title} · {c.language}
              </summary>
              <Result value={c} />
              {button(
                "Run tests",
                {
                  challenge_id: c.id,
                  source_code: c.starter_code,
                  language: c.language,
                },
                c.title,
              )}
            </details>
          ))}
        </section>
      )}
      {id === "question-papers" && history.length > 1 && (
        <Compare papers={history} />
      )}
      {history.length > 0 && ["question-papers", "syllabus"].includes(id) && (
        <section>
          <h3>Recent documents</h3>
          {history.map((x) => (
            <div className="line" key={x.id}>
              <FileText size={18} />
              <b>{x.name}</b>
              {id === "syllabus" ? (
                button("Open syllabus", { syllabus_id: x.id }, x.name)
              ) : (
                <>
                  {button("Analyze", { paper_id: x.id }, x.name)}
                  {button("View analysis", { paper_id: x.id }, x.name)}
                </>
              )}
            </div>
          ))}
        </section>
      )}
      {!page.url && !history.length && !out && id !== "dashboard" && (
        <section className="empty">
          <BookOpen />
          <h3>
            {id === "syllabus"
              ? "Start with your course outline"
              : "Bring in a past exam"}
          </h3>
          <p>
            {id === "syllabus"
              ? "Upload a file or choose Analyze to paste your syllabus."
              : "Upload a file to find the topics that appear most often."}
          </p>
        </section>
      )}
      {noSetup ? (
        <section className="empty">
          <Icon />
          <h3>
            {id === "partners"
              ? "Tell us when you study"
              : "No semester plan yet"}
          </h3>
          <p>
            {id === "partners"
              ? "Save your learning profile to see matches."
              : "Generate a plan from your syllabus or add subjects manually."}
          </p>
          {id === "semester" && (
            <Link className="linkout" to="/syllabus">
              Open syllabus <ChevronRight size={15} />
            </Link>
          )}
        </section>
      ) : (
        <State query={query} />
      )}
      {id === "semester" && (
        <div className="row-actions">
          <Link to="/studio?tab=Agent">Build an adaptive exam plan →</Link>
        </div>
      )}
      {incomplete && (
        <section className="empty">
          <h3>Your timetable is missing study sessions</h3>
          <p>
            Review the saved dates and subjects, then generate a new plan. You
            can add topics for more specific lessons.
          </p>
          <button
            className="primary"
            onClick={() => open("Generate plan", base.plan.config || {})}
          >
            Rebuild from saved settings
          </button>
        </section>
      )}
      {!!base.sessions?.length && !incomplete && (
        <TodayPlan sessions={base.sessions} strategy={base.plan?.strategy} />
      )}
      {!!base.sessions?.length && !incomplete && (
        <section>
          <Schedule
            key={base.plan?.id}
            sessions={base.sessions}
            refresh={async () => {
              await query.refetch();
              show(null);
              void client.invalidateQueries({ queryKey: ["/reports/weekly"] });
              void client.invalidateQueries({ queryKey: ["/reports/monthly"] });
            }}
            edit={(x) => {
              selectSession(x);
              open("Reschedule", { missed_session_ids: [x] });
            }}
          />
          <details>
            <summary>Subject roadmap</summary>
            <Result value={base} />
          </details>
        </section>
      )}
      {id === "partners" && base.items ? (
        <PartnerNetwork recommendations={base.items} />
      ) : id === "portfolio" && query.data ? (
        <Portfolio data={base} />
      ) : base.items ? (
        <>
          <header>
            <h3>{libraryTitles[id] || title}</h3>
            {base.items.length > 0 && (
              <label className="library-search">
                <Search size={16} />
                <input
                  aria-label="Filter records"
                  placeholder="Search this page…"
                  value={search}
                  onChange={(e) => filter(e.target.value)}
                />
              </label>
            )}
          </header>
          {!displayed.length && (
            <section className="empty">
              <Icon />
              <h3>{base.items.length ? "No matches" : "No entries yet"}</h3>
              <p>
                {base.items.length
                  ? "Try a different search."
                  : id === "partners"
                    ? "No partner matches are available yet."
                    : "Choose “" + primary + "” to get started."}
              </p>
            </section>
          )}
          {displayed.map(row)}
          <div className="row-actions">
            {cursor && (
              <button
                onClick={() => {
                  more("");
                  filter("");
                }}
              >
                First page
              </button>
            )}
            {base.next_cursor && (
              <button
                onClick={() => {
                  more(base.next_cursor);
                  filter("");
                }}
              >
                Next page
              </button>
            )}
          </div>
        </>
      ) : (
        query.data &&
        !base.sessions &&
        !(id === "reports" && out) && (
          <section>
            <Result value={base} />
          </section>
        )
      )}
      <dialog
        ref={modal}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        aria-label={action}
        onClose={() => {
          choose("");
          selectSession("");
          fail("");
        }}
      >
        {op && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit(action, data);
            }}
          >
            <header>
              <h2>{action}</h2>
              <button
                type="button"
                aria-label="Close"
                className="quiet"
                disabled={!!busy}
                onClick={() => modal.current?.close()}
              >
                <X />
              </button>
            </header>
            {recordName && <strong>{recordName}</strong>}
            {action === "Run tests" && challenges.length > 0 && !recordName && (
              <label>
                Challenge
                <select
                  required
                  value={data.challenge_id || ""}
                  onChange={(e) => {
                    const challenge = challenges.find(
                      (c) => c.id === e.target.value,
                    );
                    set({
                      ...data,
                      challenge_id: challenge?.id,
                      language: challenge?.language,
                      source_code: challenge?.starter_code,
                    });
                  }}
                >
                  <option value="">Select challenge</option>
                  {challenges.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {action === "Run tests" &&
              challenges.find((c) => c.id === data.challenge_id) && (
                <details open>
                  <summary>Problem</summary>
                  <Result
                    value={challenges.find((c) => c.id === data.challenge_id)}
                  />
                </details>
              )}
            {pathKey && !recordName && (
              <label>
                {label(pathKey)}
                <input
                  required
                  value={data[pathKey]}
                  onChange={(e) => set({ ...data, [pathKey]: e.target.value })}
                />
              </label>
            )}
            {op.method === "delete" && (
              <p>This permanently removes the selected record.</p>
            )}
            {action === "Reschedule" && !selected && (
              <fieldset className="session-list">
                <legend>Update sessions</legend>
                {base.sessions
                  ?.filter((s: Row) => s.status !== "completed")
                  .map((s: Row) => (
                    <label key={s.id}>
                      {s.subject} · {s.topic}
                      <small>
                        {s.scheduled_date} · {s.start_time}
                      </small>
                      <select
                        value={
                          data.completed_session_ids?.includes(s.id)
                            ? "completed"
                            : data.missed_session_ids?.includes(s.id)
                              ? "missed"
                              : ""
                        }
                        onChange={(e) => {
                          const change = (ids: string[] = [], value: string) =>
                            e.target.value === value
                              ? [...ids, s.id]
                              : ids.filter((id) => id !== s.id);
                          set({
                            ...data,
                            completed_session_ids: change(
                              data.completed_session_ids,
                              "completed",
                            ),
                            missed_session_ids: change(
                              data.missed_session_ids,
                              "missed",
                            ),
                          });
                        }}
                      >
                        <option value="">No change</option>
                        <option value="completed">Completed</option>
                        <option value="missed">Missed</option>
                      </select>
                    </label>
                  ))}
              </fieldset>
            )}
            {selected && (
              <label>
                {base.sessions?.find((s: Row) => s.id === selected)?.topic} ·
                Session outcome
                <select
                  value={
                    data.completed_session_ids?.length ? "completed" : "missed"
                  }
                  onChange={(e) =>
                    set({
                      ...data,
                      completed_session_ids:
                        e.target.value === "completed" ? [selected] : [],
                      missed_session_ids:
                        e.target.value === "missed" ? [selected] : [],
                    })
                  }
                >
                  <option value="completed">Completed</option>
                  <option value="missed">Missed · reschedule</option>
                </select>
              </label>
            )}
            {reference &&
              sources.length > 0 &&
              ["Analyze", "Generate notes"].includes(action) && (
                <label>
                  Source document
                  <select
                    required={id === "question-papers"}
                    value={data[reference] || ""}
                    onChange={(e) => {
                      const x = base.items?.find(
                        (n: Row) => n.id === e.target.value,
                      );
                      set({
                        ...data,
                        [reference]: e.target.value || undefined,
                        ...(x ? { title: x.title, subject: x.subject } : {}),
                      });
                    }}
                  >
                    <option value="">
                      {id === "question-papers"
                        ? "Select a paper"
                        : "Paste text below"}
                    </option>
                    {sources.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            {action === "Generate plan" && sources.length > 0 && (
              <div>
                <strong>Course outlines</strong>
                {sources.map((s) => (
                  <label className="doc" key={s.id}>
                    <input
                      type="checkbox"
                      checked={data.syllabus_ids.includes(s.id)}
                      onChange={(e) =>
                        set({
                          ...data,
                          syllabus_ids: e.target.checked
                            ? [...data.syllabus_ids, s.id]
                            : data.syllabus_ids.filter(
                                (v: string) => v !== s.id,
                              ),
                        })
                      }
                    />
                    {s.name}
                  </label>
                ))}
              </div>
            )}
            {action === "Upload paper" && (
              <PaperPages
                files={data.file || []}
                disabled={!!busy}
                change={(files) => {
                  set({ ...data, file: files });
                  fail("");
                }}
              />
            )}
            {"body" in op && (
              <Fields
                hiddenKeys={autoKeys}
                name={op.body}
                data={data}
                update={(next) => {
                  if (action === "Generate plan") fail("");
                  set(next);
                }}
              />
            )}
            {error && <p role="alert">{error}</p>}
            <button
              disabled={
                !!busy || (action === "Upload paper" && !data.file?.length)
              }
              className="primary"
            >
              {error && <RefreshCw size={15} />}
              {busy ||
                (error
                  ? "Retry"
                  : action === "Upload paper"
                    ? "Upload & analyze"
                    : action)}
            </button>
          </form>
        )}
      </dialog>
    </Suspense>
  );
}
