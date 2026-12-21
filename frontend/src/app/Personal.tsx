import {
  useEffect,
  useState,
  Children,
  type ReactNode,
  isValidElement,
} from "react";
import { Link } from "react-router-dom";
import { client, useData } from "./providers";
import { useSaved, userKey, type Row } from "../pages/studio/shared";

export function Reminders() {
  const [enabled, toggle] = useState(
    () => localStorage.getItem(userKey("reminders")) === "true",
  );
  const q = useData(enabled ? "/semester/current" : "");
  useEffect(() => {
    function check() {
      const allowed =
        localStorage.getItem(userKey("reminders")) === "true" &&
        "Notification" in window &&
        Notification.permission === "granted";
      toggle(allowed);
      if (!allowed) return;
      const plan = client.getQueryData<Row>(["/semester/current"]);
      for (const s of plan?.sessions || []) {
        const diff =
          Date.parse(s.scheduled_date + "T" + s.start_time) - Date.now();
        if (
          s.status !== "completed" &&
          diff > 0 &&
          diff < 600000 &&
          !sessionStorage.getItem(s.id)
        ) {
          try {
            new Notification("StudyMind · " + s.topic, {
              body: s.start_time + " · " + s.subject,
            });
            sessionStorage.setItem(s.id, "1");
          } catch {
            /* Some mobile browsers require service worker notifications */
          }
        }
      }
    }
    check();
    const timer = setInterval(check, 30000);
    return () => clearInterval(timer);
  }, [q.data]);
  return null;
}

export function Offline() {
  const [deck] = useSaved<Row[]>("offline", []);
  return (
    <main className="offline">
      <section>
        <h2>Offline study</h2>
        <p>You’re offline. Reconnect for AI tools and to sync progress.</p>
        {deck.length ? (
          <p>Saved flashcards · Read only</p>
        ) : (
          <p>
            Save a deck from Flashcards when you’re online to review it here.
          </p>
        )}
        {deck.map((c) => (
          <details key={c.id}>
            <summary>{c.front}</summary>
            <p>{c.back}</p>
          </details>
        ))}
        <button onClick={() => location.reload()}>Reconnect</button>
      </section>
    </main>
  );
}

const names = [
  "Today’s sessions",
  "Focus timer",
  "Weekly hours",
  "Recommendations",
  "Monthly progress",
  "Upcoming exams",
  "Pending topics",
  "Recent activity",
];
export function Widgets({ children }: { children: ReactNode }) {
  const [order, arrange] = useSaved("widget-order", names);
  const [hidden, hide] = useSaved<string[]>("hidden-widgets", []);
  const [wide, resize] = useSaved<string[]>("wide-widgets", []);
  const [palette, choose] = useState(
    localStorage.getItem("palette") || "Midnight",
  );
  const items: ReactNode[] = [];
  Children.forEach(children, (c) => items.push(c));
  function move(index: number, target: number) {
    if (index === target || target < 0 || target >= order.length || index < 0)
      return;
    const copy = order.slice();
    copy.splice(target, 0, ...copy.splice(index, 1));
    arrange(copy);
  }
  return (
    <>
      <div className="customize">
        <Link to="/studio">Study Studio →</Link>
        <select
          aria-label="Color palette"
          value={palette}
          onChange={(e) => {
            choose(e.target.value);
            localStorage.setItem("palette", e.target.value);
            window.dispatchEvent(new Event("palette"));
          }}
        >
          {["Midnight", "Aurora", "Ocean", "Cyberpunk", "Minimal", "OLED"].map(
            (v) => (
              <option key={v}>{v}</option>
            ),
          )}
        </select>
        <details>
          <summary>Customize dashboard</summary>
          {order.map((n, i) => (
            <div
              key={n}
              className="widget-controls"
              draggable
              onDragStart={(e) => e.dataTransfer.setData("text/plain", n)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                move(order.indexOf(e.dataTransfer.getData("text/plain")), i);
              }}
            >
              <label>
                <input
                  type="checkbox"
                  checked={!hidden.includes(n)}
                  onChange={() =>
                    hide(
                      hidden.includes(n)
                        ? hidden.filter((x) => x !== n)
                        : [...hidden, n],
                    )
                  }
                />
                {n}
              </label>
              <button
                aria-pressed={wide.includes(n)}
                onClick={() =>
                  resize(
                    wide.includes(n)
                      ? wide.filter((x) => x !== n)
                      : [...wide, n],
                  )
                }
              >
                Wide
              </button>
              <button
                disabled={!i}
                aria-label={"Move up " + n}
                onClick={() => move(i, i - 1)}
              >
                ↑
              </button>
              <button
                aria-label={"Move down " + n}
                disabled={i === order.length - 1}
                onClick={() => move(i, i + 1)}
              >
                ↓
              </button>
            </div>
          ))}
          <button
            onClick={() => {
              arrange(names);
              hide([]);
              resize([]);
            }}
          >
            Restore defaults
          </button>
        </details>
      </div>
      <div className="widget-grid">
        {order.map((name) => {
          const item = items[names.indexOf(name)];
          return !hidden.includes(name) && isValidElement(item) ? (
            <div key={name} className={wide.includes(name) ? "wide" : ""}>
              {item}
            </div>
          ) : null;
        })}
      </div>
    </>
  );
}
