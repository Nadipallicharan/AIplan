import { useEffect, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  BookOpen,
  CalendarDays,
  NotebookText,
  Sparkles,
  Users,
  Network,
  CodeXml,
  Library,
  Files,
  Handshake,
  Briefcase,
  ChartColumn,
  Settings,
  Orbit,
  LogOut,
  Menu,
  Search,
  X,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { auth } from "../../services/auth";
import { pages } from "../../app/router";
import { Brand } from "../../pages/auth";
import FocusLock from "../FocusLock";
import "../../app/extras.css";

export const icons = [
  LayoutDashboard,
  BookOpen,
  CalendarDays,
  NotebookText,
  Sparkles,
  Users,
  Network,
  CodeXml,
  Library,
  Files,
  Handshake,
  Briefcase,
  ChartColumn,
  Settings,
  Orbit,
];
const groups = [
  { label: "Study", items: [0, 4, 2, 3] },
  { label: "Practice", items: [14, 9, 6, 7, 12] },
  { label: "Community", items: [5, 10, 11] },
];
export default function Navigation({ name }: { name?: string }) {
  const [open, set] = useState(false),
    [small, collapse] = useState(localStorage.getItem("nav") === "compact"),
    [term, filter] = useState(""),
    [idx, highlight] = useState(0);
  const navigate = useNavigate(),
    modal = useRef<HTMLDialogElement>(null),
    input = useRef<HTMLInputElement>(null);
  const display =
    name ||
    auth?.currentUser?.displayName ||
    auth?.currentUser?.email?.split("@")[0] ||
    "Student";
  const results = pages.filter((p) =>
    [p.title, p.id, ...Object.keys(p.actions)]
      .join(" ")
      .toLowerCase()
      .includes(term.toLowerCase().trim()),
  );
  function search() {
    filter("");
    highlight(0);
    modal.current?.showModal();
    input.current?.focus();
  }
  function go(id: string) {
    set(false);
    modal.current?.close();
    navigate("/" + id);
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        search();
      }
      if (e.key === "Escape") set(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  function link(i: number) {
    const p = pages[i],
      Icon = icons[i];
    return (
      <NavLink
        to={"/" + p.id}
        key={p.id}
        onClick={() => set(false)}
        title={p.title}
        aria-label={p.title}
      >
        <Icon size={18} />
        <span>{p.title}</span>
      </NavLink>
    );
  }
  return (
    <>
      <FocusLock />
      <div className="mobile">
        <Brand />
        <button
          aria-label="Toggle navigation"
          aria-expanded={open}
          onClick={() => set(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      <aside className={(open ? "visibleNav " : "") + (small ? "compact" : "")}>
        <div className="brand-line">
          <Brand />
          <button
            className="quiet collapse-button"
            aria-label={small ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => {
              localStorage.setItem("nav", small ? "full" : "compact");
              collapse(!small);
            }}
          >
            {small ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>
        <button
          className="search-btn"
          aria-label="Search workspace"
          onClick={search}
        >
          <Search size={16} />
          <span>Search</span>
          <kbd>Ctrl K</kbd>
        </button>
        <nav>
          {groups.map((g) => (
            <div key={g.label}>
              <small>{g.label}</small>
              {g.items.map(link)}
            </div>
          ))}
          <details className="extra-nav">
            <summary>More tools</summary>
            {[1, 8].map(link)}
          </details>
        </nav>
        <div className="account">
          {link(13)}
          <div className="identity">
            <button
              className="quiet user"
              onClick={() => go("settings")}
              title="My profile"
            >
              <b>{display.slice(0, 1).toUpperCase()}</b>
              <span>
                {display}
                <small>Student</small>
              </span>
            </button>
            <button
              className="quiet"
              title="Sign out"
              aria-label="Sign out"
              onClick={() => auth?.signOut()}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      <dialog ref={modal} className="palette" aria-label="Search workspace">
        <header>
          <Search size={19} />
          <input
            ref={input}
            aria-label="Search pages and actions"
            placeholder="Find a page or action…"
            value={term}
            onChange={(e) => {
              filter(e.target.value);
              highlight(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && results[idx]) go(results[idx].id);
              if (["ArrowDown", "ArrowUp"].includes(e.key) && results.length) {
                e.preventDefault();
                const n =
                  (idx + (e.key === "ArrowDown" ? 1 : -1) + results.length) %
                  results.length;
                highlight(n);
                modal.current
                  ?.querySelectorAll(".option")
                  [n]?.scrollIntoView({ block: "nearest" });
              }
            }}
          />
          <button
            className="quiet"
            aria-label="Close"
            onClick={() => modal.current?.close()}
          >
            <X size={17} />
          </button>
        </header>
        {!results.length && <p>No matching tools</p>}
        {results.map((p, i) => {
          const Icon = icons[pages.indexOf(p)];
          return (
            <button
              className={"option " + (i === idx ? "selected" : "")}
              key={p.id}
              onClick={() => go(p.id)}
            >
              <Icon size={17} />
              {p.title}
              <ChevronRight size={15} />
            </button>
          );
        })}
      </dialog>
    </>
  );
}
