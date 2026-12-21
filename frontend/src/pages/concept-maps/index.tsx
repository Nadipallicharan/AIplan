import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  MarkerType,
  type ReactFlowInstance,
  useNodesState,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import { type Row, useSaved, download } from "../studio/shared";
import { Lesson } from "../studio/Lesson";

export default function MapView({
  nodes,
  edges,
}: {
  nodes: Row[];
  edges: Row[];
}) {
  const key = JSON.stringify(nodes.map((x) => [x.id, x.label])).slice(0, 1500);
  const [layout, save] = useSaved<Record<string, { x: number; y: number }>>(
    "map-layout-" + key,
    {},
  );
  const [known, mark] = useSaved<string[]>("map-known-" + key, []);
  const [active, select] = useState(nodes[0]?.id || ""),
    [filter, search] = useState(""),
    [only, toggle] = useState(false);
  const [learning, learn] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  function teach(id: string) {
    select(id);
    learn(true);
    requestAnimationFrame(() =>
      panel.current?.scrollIntoView({ block: "start" }),
    );
  }
  const flow = useRef<ReactFlowInstance | null>(null);
  const title = (n: Row) => String(n?.label || n?.data?.label || "Concept");
  const byId = (k: string) => nodes.find((n) => n.id === k);
  const connected = edges.filter(
    (e) => e.source === active || e.target === active,
  );
  const related = new Set([
    active,
    ...connected.flatMap((e) => [e.source, e.target]),
  ]);
  const tier: Record<string, number> = {};
  let layer = nodes
    .filter((n) => !edges.some((e) => e.target === n.id))
    .map((n) => n.id);
  if (!layer.length && nodes.length) layer = [nodes[0].id];
  for (let i = 0; layer.length; i++) {
    layer.forEach((id) => (tier[id] = i));
    layer = [
      ...new Set(
        edges
          .filter(
            (e) => layer.includes(e.source) && !Object.hasOwn(tier, e.target),
          )
          .map((e) => e.target),
      ),
    ];
  }
  const grouped = nodes.map((n) => tier[n.id] ?? 1);
  const defaults = nodes.map((n, i) => {
    const rank = grouped[i],
      peers = grouped.filter((r) => r === rank).length,
      col = grouped.slice(0, i).filter((r) => r === rank).length;
    return {
      id: n.id,
      data: { label: title(n) },
      position: { x: (col - (peers - 1) / 2) * 245, y: rank * 175 },
    };
  });
  const [positions, place, change] = useNodesState<Node>(
    defaults.map((n) => ({ ...n, position: layout[n.id] || n.position })),
  );
  const chosen = title(byId(active)!);
  function focus(id: string) {
    teach(id);
    const pos = positions.find((p) => p.id === id)?.position;
    if (pos)
      flow.current?.setCenter(pos.x + 92, pos.y + 38, {
        zoom: 1.05,
        duration: 350,
      });
  }
  return (
    <div className="map-view">
      <div className="toolstrip">
        <input
          aria-label="Find a concept"
          value={filter}
          placeholder="Find a concept"
          onChange={(e) => search(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              const n = nodes.find((n) =>
                title(n).toLowerCase().includes(filter.toLowerCase()),
              );
              if (n) focus(n.id);
            }
          }}
        />
        <button aria-pressed={only} onClick={() => toggle(!only)}>
          Show connections
        </button>
        <button
          onClick={() => {
            save({});
            place(defaults);
            toggle(false);
            setTimeout(() => flow.current?.fitView({ duration: 300 }), 50);
          }}
        >
          Reset layout
        </button>
        <button
          onClick={() =>
            download(
              nodes
                .map(
                  (n) =>
                    "## " +
                    title(n) +
                    "\n" +
                    edges
                      .filter((e) => e.source === n.id)
                      .map(
                        (e) => "- " + e.label + " → " + title(byId(e.target)!),
                      )
                      .join("\n"),
                )
                .join("\n\n"),
              "concept-map.md",
            )
          }
        >
          Export outline
        </button>
      </div>
      {filter && (
        <div className="toolstrip">
          {nodes
            .filter((n) =>
              title(n).toLowerCase().includes(filter.toLowerCase()),
            )
            .map((n) => (
              <button key={n.id} onClick={() => focus(n.id)}>
                {title(n)}
              </button>
            ))}
        </div>
      )}
      <p>Select a topic for an AI lesson and a practice question.</p>
      <div className="map-canvas">
        <ReactFlow<Node>
          fitView
          minZoom={0.15}
          nodesConnectable={false}
          deleteKeyCode={null}
          onInit={(f) => {
            flow.current = f;
          }}
          nodes={positions.map((n) => ({
            ...n,
            hidden: only && !related.has(n.id),
            style: {
              color: n.id === active ? "white" : "var(--ink)",
              background:
                n.id === active
                  ? "#6146d5"
                  : known.includes(n.id)
                    ? "var(--ice)"
                    : related.has(n.id)
                      ? "var(--tint)"
                      : "var(--card)",
              border:
                "1px solid " +
                (known.includes(n.id)
                  ? "var(--good)"
                  : related.has(n.id)
                    ? "var(--accent)"
                    : "var(--line)"),
            },
          }))}
          onNodesChange={change}
          onNodeDragStop={(_, n) =>
            save((prev) => ({ ...prev, [n.id]: n.position }))
          }
          edges={edges.map((e, i) => ({
            id: e.id || "edge" + i,
            source: e.source,
            target: e.target,
            label: e.label,
            type: "smoothstep",
            animated: connected.includes(e),
            style: {
              stroke: connected.includes(e) ? "#8066eb" : "#979db8",
              strokeWidth: 2,
            },
            markerEnd: { type: MarkerType.ArrowClosed },
            hidden: only && !connected.includes(e),
          }))}
          onNodeClick={(_, n) => teach(n.id)}
        >
          <Background gap={20} />
          <Controls />
          {nodes.length > 6 && <MiniMap pannable zoomable />}
        </ReactFlow>
      </div>
      <div className="map-info" ref={panel}>
        <header>
          <h3>{chosen}</h3>
          <small>
            {known.length} / {nodes.length} understood
          </small>
        </header>
        <progress value={known.length} max={nodes.length || 1} />
        <div className="toolstrip">
          {connected.map((e, i) => {
            const out = e.source === active,
              target = out ? e.target : e.source;
            return (
              <button key={i} onClick={() => focus(target)}>
                {out ? "→ " : "← "}
                {e.label} · {title(byId(target)!)}
              </button>
            );
          })}
        </div>
        <div className="toolstrip">
          {!learning && (
            <button className="primary" onClick={() => teach(active)}>
              Learn this concept
            </button>
          )}
          <button
            aria-pressed={known.includes(active)}
            onClick={() =>
              mark(
                known.includes(active)
                  ? known.filter((k) => k !== active)
                  : [...known, active],
              )
            }
          >
            {known.includes(active) ? "✓ Understood" : "Mark understood"}
          </button>
          {active && (
            <Link to={"/studio?tab=Exam&topic=" + encodeURIComponent(chosen)}>
              Practice this topic →
            </Link>
          )}
        </div>
        {learning && (
          <Lesson
            key={active}
            topic={chosen}
            context={connected
              .map(
                (e) =>
                  title(byId(e.source)!) +
                  " " +
                  (e.label || "relates to") +
                  " " +
                  title(byId(e.target)!),
              )
              .join("; ")}
          />
        )}
      </div>
    </div>
  );
}
