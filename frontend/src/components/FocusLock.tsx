import { useEffect, useRef, useState } from "react";
import { Maximize, LockKeyhole } from "lucide-react";
import { userKey } from "../pages/studio/shared";

function stored() {
  try {
    return JSON.parse(localStorage.getItem(userKey("focus-until")) || "null");
  } catch {
    return null;
  }
}
export function focusFor(minutes: number, topic = "Independent study") {
  localStorage.setItem(
    userKey("focus-until"),
    JSON.stringify({ topic, minutes, end: Date.now() + minutes * 60000 }),
  );
  window.dispatchEvent(new Event("study-focus"));
  if (!document.fullscreenElement)
    void document.documentElement.requestFullscreen?.().catch(() => {});
}
export default function FocusLock() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [session, set] = useState(stored),
    [now, clock] = useState(Date.now()),
    [confirm, ask] = useState(false);
  const [full, screen] = useState(
    typeof document !== "undefined" && !!document.fullscreenElement,
  );
  const remaining = Math.max(0, Math.ceil(((session?.end || 0) - now) / 1000));
  useEffect(() => {
    const sync = (e: Event) => {
      if (e instanceof StorageEvent && e.key !== userKey("focus-until")) return;
      clock(Date.now());
      set(stored());
      ask(false);
    };
    const change = () => screen(!!document.fullscreenElement);
    window.addEventListener("study-focus", sync);
    window.addEventListener("storage", sync);
    document.addEventListener("fullscreenchange", change);
    return () => {
      window.removeEventListener("study-focus", sync);
      window.removeEventListener("storage", sync);
      document.removeEventListener("fullscreenchange", change);
    };
  }, []);
  function end() {
    localStorage.removeItem(userKey("focus-until"));
    set(null);
    ask(false);
    if (document.fullscreenElement)
      void document.exitFullscreen().catch(() => {});
  }
  useEffect(() => {
    if (!session) return;
    if (!remaining) {
      end();
      return;
    }
    const box = dialog.current!;
    box.showModal();
    const timer = setInterval(() => clock(Date.now()), 500);
    const guard = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener("keydown", guard, true);
    return () => {
      box.close();
      clearInterval(timer);
      window.removeEventListener("keydown", guard, true);
    };
  }, [session, !!remaining]);
  return (
    <dialog
      ref={dialog}
      className="focus-lock"
      onCancel={(e) => e.preventDefault()}
      aria-label="Focus session"
    >
      {session && (
        <div>
          <LockKeyhole />
          <small>FOCUS SESSION</small>
          <h2>{session.topic}</h2>
          <strong role="timer">
            {String(Math.floor(remaining / 60)).padStart(2, "0")}:
            {String(remaining % 60).padStart(2, "0")}
          </strong>
          <progress
            value={session.minutes * 60 - remaining}
            max={session.minutes * 60}
          />
          <p>
            StudyMind unlocks at{" "}
            {new Date(session.end).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
          {!full && (
            <button
              onClick={() =>
                document.documentElement.requestFullscreen?.().catch(() => {})
              }
            >
              <Maximize size={16} />
              Return to fullscreen
            </button>
          )}
          {confirm ? (
            <div className="row-actions">
              <button onClick={() => ask(false)}>Keep focusing</button>
              <button onClick={end}>End session early</button>
            </div>
          ) : (
            <button className="exit-lock" onClick={() => ask(true)}>
              Emergency exit
            </button>
          )}
        </div>
      )}
    </dialog>
  );
}
