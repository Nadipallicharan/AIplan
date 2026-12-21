import Learn from "./Lesson";
import { lazy, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Orbit,
  Brain,
  Layers,
  Timer,
  BookOpen,
  Code2,
  Users,
  Briefcase,
  PenLine,
  ChartSpline,
  WandSparkles,
} from "lucide-react";
import { useData, State } from "../../app/providers";
import { request } from "../../services/api";
import { Reading } from "../../components/ui/Reading";
import { Agent, Cards, Exam } from "./Learning";
import { Insights, Focus } from "./Insights";
import { Code, Career } from "./Skills";
import Room, { Board } from "./Room";
import { useSaved, useTask } from "./shared";
import "../../components/layout/workspace.css";
import "./studio.css";

const Documents = lazy(() => import("./Documents"));
const tabs = {
  Learn: Orbit,
  Agent: WandSparkles,
  Flashcards: Layers,
  Exam: Brain,
  Documents: BookOpen,
  Insights: ChartSpline,
  Focus: Timer,
  Code: Code2,
  Rooms: Users,
  Career: Briefcase,
  Whiteboard: PenLine,
};

function Sketch() {
  const [lines, draw] = useSaved<number[][][]>("whiteboard", []);
  const [topic, set] = useState(""),
    [answer, show] = useState("");
  const { busy, feedback, run } = useTask();
  return (
    <div className="lab-grid">
      <section>
        <h3>Sketch pad</h3>
        <p>Draw with your mouse, stylus or finger. Saved on this device.</p>
        <Board
          lines={lines}
          add={(points) => draw((prev) => [...prev.slice(-299), points])}
          clear={() => draw([])}
        />
        <button
          disabled={!lines.length}
          onClick={() => draw(lines.slice(0, -1))}
        >
          Undo stroke
        </button>
      </section>
      <section>
        <h3>Diagram tutor</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(
              async () =>
                show(
                  (await request("/studio/workshop", "post", {
                    topic,
                    task: "whiteboard",
                  }))!.answer,
                ),
              "Drawing relationships…",
            );
          }}
        >
          <label>
            Topic
            <input
              required
              maxLength={120}
              minLength={2}
              value={topic}
              onChange={(e) => set(e.target.value)}
              placeholder="How does recursion work?"
            />
          </label>
          <button disabled={!!busy} className="primary">
            Explain visually
          </button>
        </form>
        {feedback}
        {answer
          .split("\n")
          .filter((l) => l.includes("->"))
          .map((l, i) => (
            <div key={i} className="relations">
              {l.split("->").map((x, j) => (
                <span key={j}>{x.trim().replace(/\*/g, "")}</span>
              ))}
            </div>
          ))}
        <Reading
          text={answer
            .split("\n")
            .filter((l) => !l.includes("->"))
            .join("\n")}
        />
      </section>
    </div>
  );
}
export default function Studio() {
  const [params] = useSearchParams(),
    tab = params.get("tab") || "Learn";
  const q = useData("/studio"),
    p = q.data || {};
  const xp = (p.events || []).reduce(
    (total: number, event: { xp: number }) => total + event.xp,
    0,
  );
  const screens: Record<string, React.ReactNode> = {
    Learn: <Learn />,
    Agent: <Agent xp={xp} />,
    Flashcards: <Cards p={p} />,
    Exam: <Exam topic={params.get("topic") || ""} />,
    Insights: <Insights p={p} />,
    Focus: <Focus p={p} />,
    Documents: <Documents p={p} />,
    Code: <Code />,
    Rooms: <Room initial={params.get("room") || ""} />,
    Career: q.isLoading ? null : <Career p={p} />,
    Whiteboard: <Sketch />,
  };
  return (
    <>
      <header className="page-title">
        <h2>
          <Orbit size={21} />
          Study Studio
        </h2>
      </header>
      <div className="studio">
        <nav className="lab-tabs" aria-label="Study tools">
          {Object.entries(tabs)
            .filter(([name]) =>
              [
                "Learn",
                "Agent",
                "Flashcards",
                "Exam",
                "Documents",
                "Focus",
                tab,
              ].includes(name),
            )
            .map(([name, Icon]) => (
              <Link
                aria-current={tab === name ? "page" : undefined}
                key={name}
                to={"/studio?tab=" + name}
              >
                <Icon size={16} />
                {name === "Agent" ? "Study plan" : name}
              </Link>
            ))}
          <details>
            <summary>More</summary>
            <div>
              {Object.entries(tabs)
                .slice(5)
                .filter(([n]) => n !== "Focus")
                .map(([name, Icon]) => (
                  <Link
                    key={name}
                    to={"/studio?tab=" + name}
                    onClick={(e) =>
                      e.currentTarget
                        .closest("details")
                        ?.removeAttribute("open")
                    }
                  >
                    <Icon size={16} />
                    {name}
                  </Link>
                ))}
            </div>
          </details>
        </nav>
        <State query={q} />
        {Object.hasOwn(screens, tab) ? screens[tab] : screens.Learn}
      </div>
    </>
  );
}
