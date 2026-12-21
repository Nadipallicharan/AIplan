import { focusFor } from "../../components/FocusLock";
import { useState, useEffect } from "react";
import { useData, State } from "../../app/providers";
import { Chart } from "../../components/charts/Visuals";
import { Result } from "../../components/ui/Result";
import Companion from "../../components/scene/Companion";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Clock,
  CheckCheck,
  CalendarDays,
  NotebookText,
  Sparkles,
  Network,
  ChartPie,
  BookOpen,
  RotateCcw,
} from "lucide-react";
import { auth } from "../../services/auth";
import { Widgets } from "../../app/Personal";
export function FocusTimer() {
  const key = auth?.currentUser?.uid + ":focus";
  const [minutes, select] = useState(
    () => Number(sessionStorage.getItem(key + "minutes")) || 25,
  );
  const left = minutes * 60;
  function reset(n = 25) {
    select(n);
    sessionStorage.setItem(key + "minutes", String(n));
  }
  return (
    <section className="focus">
      <header>
        <h3>Focus timer</h3>
        <select
          aria-label="Focus duration"

          value={minutes}
          onChange={(e) => reset(Number(e.target.value))}
        >
          {[15, 25, 40, 50].map((n) => (
            <option key={n} value={n}>
              {n} min
            </option>
          ))}
        </select>
      </header>
      <strong role="timer">
        {Math.floor(left / 60)
          .toString()
          .padStart(2, "0")}
        :{(left % 60).toString().padStart(2, "0")}
      </strong>
      <progress value={minutes * 60 - left} max={minutes * 60} />
      <div className="row-actions">
        <button className="primary" onClick={() => focusFor(minutes)}>
          Start focus
        </button>
        <button aria-label="Reset timer" onClick={() => reset()}>
          <RotateCcw size={16} />
        </button>
        {!left && <span role="status">Time for a break</span>}
      </div>
    </section>
  );
}
export default function Dashboard() {
  const profile = useData("/users/profile"),
    weekly = useData("/reports/weekly"),
    monthly = useData("/reports/monthly"),
    plan = useData("/semester/current"),
    tips = useData("/users/recommendations");
  const today = new Date().toLocaleDateString("sv-SE");
  const sessions: any[] = plan.data?.sessions || [],
    day = sessions
      .filter((s) => s.scheduled_date === today)
      .sort((a, b) => a.start_time.localeCompare(b.start_time));
  const w = weekly.data?.metrics,
    m = monthly.data?.metrics;
  const exams =
    plan.data?.plan?.config?.exam_dates?.filter(
      (x: any) => x.exam_date >= today,
    ) || [];
  const pending = [
    ...new Set(
      [
        ...sessions.filter((s) => s.status !== "completed"),
        ...(plan.data?.plan?.unscheduled_topics || []),
      ].map((s) => s.topic),
    ),
  ].slice(0, 5);
  const recent = sessions
    .filter((s) => s.status === "completed")
    .sort((a, b) => b.scheduled_date.localeCompare(a.scheduled_date))
    .slice(0, 5)
    .map((s) => s.scheduled_date + " · " + s.topic);
  const noPlan = (plan.error as { status?: number } | null)?.status === 404;
  const next = day.find((s) => s.status !== "completed");
  return (
    <>
      <section className="hero">
        <div>
          <small>
            {new Date().toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </small>
          <h1>
            Welcome,{" "}
            {profile.data?.display_name?.trim().split(" ")[0] || "student"}
          </h1>
          {next && (
            <p className="next-study">
              Up next · {next.start_time} · {next.topic} ·{" "}
              {next.duration_minutes} min
            </p>
          )}
          <Link
            className="start-study"
            to={next ? "/tutor" : noPlan ? "/studio" : "/semester"}
            state={
              next
                ? {
                    prompt:
                      "Help me study " +
                      next.topic +
                      " in " +
                      next.subject +
                      ". Start with the core idea and a worked example.",
                  }
                : undefined
            }
          >
            {next
              ? "Start lesson"
              : noPlan
                ? "Build a study plan"
                : "Open semester planner"}
            <ArrowRight size={16} />
          </Link>
        </div>
        <Companion />
      </section>
      <div className="dashboard-actions">
        {[
          { title: "Ask AI Tutor", url: "/tutor", Icon: Sparkles },
          { title: "Create notes", url: "/notes", Icon: NotebookText },
          {
            title: "Review flashcards",
            url: "/studio?tab=Flashcards",
            Icon: Network,
          },
          {
            title: "Take a mock exam",
            url: "/studio?tab=Exam",
            Icon: BookOpen,
          },
        ].map(({ title, url, Icon }, i) => (
          <Link key={url} to={url}>
            <span className={"tile tone" + i}>
              <Icon size={18} />
            </span>
            {title}
            <ArrowUpRight size={16} />
          </Link>
        ))}
      </div>
      <State query={weekly} />
      <State query={monthly} />
      <div className="stats">
        {[
          ["Weekly hours", w?.total_study_hours],
          ["Monthly completion", m && m.topic_completion_rate + "%"],
          ["Completed this month", m?.completed_sessions],
          ["Missed this month", m?.missed_sessions],
        ].map(([k, v], i) => {
          const Icon = [Clock, ChartPie, CheckCheck, CalendarDays][i];
          return (
            <section key={k}>
              <span className={"tile tone" + i}>
                <Icon size={19} />
              </span>
              <small>{k}</small>
              <h2>{v ?? "—"}</h2>
            </section>
          );
        })}
      </div>
      <Widgets>
        <section>
          <h3>Today’s sessions</h3>
          {!noPlan && <State query={plan} />}
          {day.map((s) => (
            <div className="session" key={s.id}>
              <b>{s.start_time}</b>
              <div>
                {s.topic}
                <small>
                  {s.subject} · {s.status}
                </small>
              </div>
              {s.status !== "completed" && <Link to="/semester">Open →</Link>}
            </div>
          ))}
          {!day.length && !plan.isLoading && (
            <>
              <p>
                {noPlan
                  ? "Add a syllabus to start scheduling."
                  : "No sessions scheduled today."}
              </p>
              <Link className="linkout" to={noPlan ? "/syllabus" : "/semester"}>
                {noPlan ? "Add a syllabus" : "View calendar"}
                <ArrowRight size={15} />
              </Link>
            </>
          )}
        </section>
        <FocusTimer />
        <section>
          <h3>Weekly hours by subject</h3>
          <Chart rows={weekly.data?.subject_performance || []} />
        </section>
        <section>
          <h3>Study recommendations</h3>
          <State query={tips} />
          <Result value={tips.data} />
        </section>
        {!!monthly.data?.subject_performance?.length && (
          <section>
            <h3>Monthly subject progress</h3>
            {monthly.data.subject_performance.map((x: any) => (
              <label key={x.subject}>
                {x.subject} · {x.completion_rate}%
                <progress value={x.completion_rate} max={100} />
              </label>
            ))}
          </section>
        )}
        {Object.entries({
          "Upcoming exams": exams.map(
            (x: any) => x.exam_date + " · " + x.subject,
          ),
          "Pending topics": pending,
          "Recent activity": recent,
        }).map(
          ([title, values]) =>
            values.length > 0 && (
              <section key={title}>
                <h3>{title}</h3>
                <Result value={values} />
              </section>
            ),
        )}
      </Widgets>
    </>
  );
}
