import Calendar from "@fullcalendar/react";
import month from "@fullcalendar/daygrid";
import time from "@fullcalendar/timegrid";
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Check, CalendarDays, List, ArrowLeft, ArrowRight } from "lucide-react";
import { request, type RecordData as Row } from "../../services/api";
import { useTask, localDate } from "../studio/shared";
import "./schedule.css";
import { focusFor } from "../../components/FocusLock";
import { useData } from "../../app/providers";

export function TodayPlan({
  sessions,
  strategy,
}: {
  sessions: Row[];
  strategy?: string;
}) {
  const [day, updateDay] = useState(localDate());
  useEffect(() => {
    const t = setInterval(() => updateDay(localDate()), 30000);
    return () => clearInterval(t);
  }, []);
  const rows = describe(sessions),
    today = rows.filter((s) => s.scheduled_date === day);
  const pending = today.find((s) => s.status !== "completed");
  const backlog = rows.filter(
    (s) => s.scheduled_date < day && s.status !== "completed",
  );
  const next =
    pending ||
    backlog[0] ||
    rows.find((s) => s.scheduled_date > day && s.status !== "completed");
  const q = useData("/studio");
  const due = (q.data?.cards || []).filter((c: Row) => c.due <= day).length;
  const count = today.filter((s) => s.status === "completed").length;
  const topic = next?.topic || "";
  return (
    <section className="today-plan">
      <div>
        <small>
          {pending
            ? "TODAY’S NEXT LESSON"
            : backlog.length
              ? "CATCH UP"
              : next
                ? "COMING UP"
                : "ALL CAUGHT UP"}{" "}
          · {strategy || "Study plan"}
        </small>
        <h2>{topic || "Review what you’ve learned"}</h2>
        {next && (
          <p>
            {next.subject} · {pending ? next.start_time : next.scheduled_date} ·{" "}
            {next.duration_minutes} min
          </p>
        )}
        <div className="row-actions">
          {next && (
            <>
              <Link
                className="start-lesson"
                to="/tutor"
                state={{
                  prompt:
                    "Teach me " +
                    topic +
                    " for my " +
                    next.subject +
                    " exam in " +
                    next.duration_minutes +
                    " minutes. Start with an example, then ask one question at a time and evaluate my answers.",
                }}
              >
                Start lesson →
              </Link>
              <button onClick={() => focusFor(next.duration_minutes, topic)}>
                Focus
              </button>
              <Link to={"/studio?tab=Exam&topic=" + encodeURIComponent(topic)}>
                Test myself
              </Link>
            </>
          )}
          {!next && <Link to="/studio?tab=Agent">Create a plan →</Link>}
        </div>
      </div>
      <div className="today-tally">
        <strong>
          {count} / {today.length}
        </strong>
        <p>Completed today</p>
        <progress value={count} max={today.length || 1} />
        <Link to="/studio?tab=Flashcards">
          {due} {due === 1 ? "card" : "cards"} due
        </Link>
      </div>
    </section>
  );
}

function describe(rows: Row[]) {
  const studied = new Map<string, Row>();
  let revision = 0;
  return [...rows]
    .sort((a, b) =>
      (a.scheduled_date + a.start_time).localeCompare(
        b.scheduled_date + b.start_time,
      ),
    )
    .map((s) => {
      if (s.session_type === "study") studied.set(s.subject + s.topic, s);
      if (
        s.session_type !== "revision" ||
        !["Covered Topics", "Weekly Revision & Self-Assessment"].some(
          (x) => s.subject === x || s.topic === x,
        )
      )
        return s;
      const source = [...studied.values()][revision++ % studied.size];
      return {
        ...s,
        subject: source?.subject || "Revision",
        topic: source
          ? "Recall and self-test · " + source.topic
          : "Review your last lesson",
      };
    });
}
const date = (iso: string) => new Date(iso + "T12:00:00");
const fmt = (s: string) =>
  date(s).toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
export default function Schedule({
  sessions,
  edit,
  refresh,
}: {
  sessions: Row[];
  edit: (id: string) => void;
  refresh?: () => Promise<void>;
}) {
  const rows = describe(sessions),
    today = localDate();
  const [calendar, toggle] = useState(!sessions.length);
  const first =
    rows.find((s) => s.scheduled_date >= today && s.status !== "completed") ||
    rows.find((s) => s.scheduled_date >= today) ||
    rows.at(-1);
  const [anchor, move] = useState(first?.scheduled_date || today);
  const { run, busy, feedback } = useTask();
  function plus(n: number) {
    const d = date(anchor);
    d.setDate(d.getDate() + n);
    return d.toLocaleDateString("sv-SE");
  }
  const week = rows.filter(
    (s) => s.scheduled_date >= anchor && s.scheduled_date < plus(7),
  );
  const done = week.filter((s) => s.status === "completed").length;
  const days = [...new Set<string>(week.map((s) => s.scheduled_date))];
  return (
    <div className="week-plan">
      <header>
        <div className="switcher">
          <button aria-pressed={!calendar} onClick={() => toggle(false)}>
            <List size={16} />
            Agenda
          </button>
          <button aria-pressed={calendar} onClick={() => toggle(true)}>
            <CalendarDays size={16} />
            Calendar
          </button>
        </div>
        {!calendar && (
          <div className="row-actions">
            <button aria-label="Previous week" onClick={() => move(plus(-7))}>
              <ArrowLeft size={16} />
            </button>
            <button onClick={() => move(today)}>Today</button>
            <button aria-label="Next week" onClick={() => move(plus(7))}>
              <ArrowRight size={16} />
            </button>
          </div>
        )}
      </header>
      {feedback}
      {calendar ? (
        <Calendar
          plugins={[month, time]}
          initialDate={anchor}
          headerToolbar={{
            left: "prev,next today",
            center: "title",
            right: "dayGridMonth,timeGridWeek,timeGridDay",
          }}
          height="auto"
          fixedWeekCount={false}
          dayMaxEvents={3}
          eventDisplay="block"
          eventTimeFormat={{
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          }}
          events={rows.map((s) => ({
            id: s.id,
            title: s.topic,
            start: s.scheduled_date + "T" + s.start_time,
            end: s.scheduled_date + "T" + s.end_time,
            color:
              s.status === "completed"
                ? "#12816e"
                : s.session_type === "revision"
                  ? "#3f68b3"
                  : "#684ccf",
          }))}
          eventClick={(e) => edit(e.event.id)}
        />
      ) : (
        <>
          <div className="weekly-summary">
            <div>
              <h3>
                {fmt(anchor)} – {fmt(plus(6))}
              </h3>
              <p>
                {done} of {week.length} sessions completed ·{" "}
                {week.reduce((n, s) => n + s.duration_minutes, 0)} min planned
              </p>
            </div>
            <progress value={done} max={week.length || 1} />
          </div>
          {days.map((day) => (
            <div className="day-block" key={day}>
              <h4>
                {day === today ? "Today · " : ""}
                {fmt(day)}
              </h4>
              {week
                .filter((s) => s.scheduled_date === day)
                .map((s) => (
                  <div className="agenda-row" key={s.id}>
                    <div>
                      <b>{s.start_time}</b>
                      <small>{s.duration_minutes} min</small>
                    </div>
                    <div>
                      <small>
                        {s.subject} · {s.session_type}
                      </small>
                      <b>{s.topic}</b>
                    </div>
                    <div className="row-actions">
                      {s.status === "completed" ? (
                        <span>✓ Completed</span>
                      ) : (
                        <>
                          <Link
                            to="/tutor"
                            state={{
                              subject: s.subject.slice(0, 120),
                              prompt:
                                "Help me study " +
                                s.topic +
                                " in " +
                                s.subject +
                                ". Explain the key idea and ask one practice question.",
                            }}
                          >
                            Study
                          </Link>
                          <button onClick={() => edit(s.id)}>Reschedule</button>
                          <button
                            className="primary"
                            disabled={!!busy}
                            onClick={() =>
                              run(async () => {
                                await request(
                                  "/semester/sessions/" + s.id + "/complete",
                                  "post",
                                );
                                await refresh?.();
                              }, "Saving progress…")
                            }
                          >
                            <Check size={15} />
                            Done
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          ))}
          {!week.length && (
            <div className="empty">
              <h3>No sessions this week</h3>
              {rows.some((s) => s.scheduled_date > plus(6)) ? (
                <button
                  onClick={() =>
                    move(
                      rows.find((s) => s.scheduled_date > plus(6))!
                        .scheduled_date,
                    )
                  }
                >
                  Next scheduled session
                </button>
              ) : (
                <Link to="/studio?tab=Agent">Plan another study week →</Link>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
