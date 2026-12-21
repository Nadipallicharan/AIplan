import { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import { useData, State, client } from "../../app/providers";
import { request } from "../../services/api";
import { type Row, useTask, download } from "../../pages/studio/shared";
import { Reading } from "../ui/Reading";

function Contact({ person }: { person: Row }) {
  return (
    <>
      <header>
        <div className="portrait">
          {person.display_name?.slice(0, 2).toUpperCase()}
        </div>
        <div>
          <b>{person.display_name}</b>
          <small>
            {person.preferred_language} · {person.learning_style} learning
          </small>
        </div>
      </header>
      <p>{person.bio}</p>
      <div className="mini-tags">
        {person.subjects?.map((x: string, i: number) => (
          <span key={i}>{x}</span>
        ))}
      </div>
      {person.strengths?.length > 0 && (
        <p>Can help with {person.strengths.join(", ")}</p>
      )}
      {person.academic_goals?.length > 0 && (
        <p>Goals · {person.academic_goals.join(", ")}</p>
      )}
      {person.available_time_slots?.length > 0 && (
        <small>{person.available_time_slots.join(" · ")}</small>
      )}
    </>
  );
}
function Discussion({ id, name }: { id: string; name: string }) {
  const path = "/studio/connections/" + encodeURIComponent(id);
  const q = useData(path),
    [text, set] = useState("");
  const { run, busy, feedback } = useTask(),
    ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const t = setInterval(() => {
      if (!document.hidden) void q.refetch();
    }, 12000);
    return () => clearInterval(t);
  }, [id]);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [q.data?.items.length]);
  return (
    <div>
      <h3>Study discussion · {name}</h3>
      <State query={q} />
      <div className="messages" ref={ref}>
        {q.data?.items.map((m: Row, i: number) => (
          <article key={i} className={m.mine ? "mine" : ""}>
            <small>
              {m.mine ? "You" : name} · {new Date(m.sent).toLocaleString()}
            </small>
            {m.text}
          </article>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await request(path, "post", { text });
            set("");
            await q.refetch();
          }, "Sending…");
        }}
      >
        <textarea
          required
          placeholder="Ask a question, share an idea or propose a study time…"
          maxLength={2000}
          value={text}
          onChange={(e) => set(e.target.value)}
        />
        <div className="toolstrip">
          <button
            type="button"
            onClick={() =>
              set(
                text +
                  "\nCould we review a topic together this week? I’m available ",
              )
            }
          >
            Suggest a session
          </button>
          <Link to="/rooms">Create a meeting</Link>
          <button className="primary" disabled={!!busy || !text.trim()}>
            Send message
          </button>
        </div>
        <small>
          Only you and this partner can read this discussion in the app. The
          latest 100 messages are kept.
        </small>
      </form>
      {feedback}
    </div>
  );
}
export function Network({ recommendations }: { recommendations: Row[] }) {
  const q = useData("/studio/connections"),
    rows: Row[] = q.data?.items || [];
  const [tab, switchTo] = useState("Discover"),
    [selected, choose] = useState(""),
    [filter, search] = useState("");
  const { busy, feedback, run } = useTask();
  const pending = rows.filter((x) => x.status === "pending"),
    connected = rows.filter((x) => x.status === "accepted");
  const matches = recommendations.filter(
    (x) =>
      !rows.some((r) => r.partner.user_id === x.partner.user_id) &&
      [x.partner.display_name, ...x.partner.subjects, ...x.partner.strengths]
        .join(" ")
        .toLowerCase()
        .includes(filter.toLowerCase()),
  );
  const people =
    tab === "Discover" ? matches : tab === "Invitations" ? pending : connected;
  const active = connected.find((c) => c.id === selected);
  function act(path: string, body?: Row) {
    run(async () => {
      await request(path, body ? "post" : "delete", body);
      await q.refetch();
      switchTo(path.endsWith("accept") ? "Connections" : "Invitations");
    }, "Updating…");
  }
  return (
    <section className="network">
      <div className="toolstrip">
        {["Discover", "Invitations", "Connections"].map((t, i) => (
          <button aria-pressed={tab === t} key={t} onClick={() => switchTo(t)}>
            {t}
            {i ? " · " + (i === 1 ? pending.length : connected.length) : ""}
          </button>
        ))}
        <button
          onClick={() => {
            q.refetch();
            client.invalidateQueries({
              queryKey: ["/partners/recommendations"],
            });
          }}
        >
          Refresh
        </button>
      </div>
      <State query={q} />
      {feedback}
      {tab === "Discover" && (
        <input
          placeholder="Search by subject, skill or name"
          value={filter}
          onChange={(e) => search(e.target.value)}
        />
      )}
      {tab === "Connections" && active && (
        <Discussion
          key={selected}
          id={selected}
          name={active.partner.display_name}
        />
      )}
      <div className="panel-duo">
        {people.map((r) => (
          <article key={r.partner.user_id}>
            <Contact person={r.partner} />
            {r.status === "accepted" ? (
              <button onClick={() => choose(r.id)}>Open discussion</button>
            ) : r.status === "pending" ? (
              <>
                <p>{r.message}</p>
                <div className="toolstrip">
                  {r.incoming && (
                    <button
                      disabled={!!busy}
                      className="primary"
                      onClick={() =>
                        act("/partners/accept", { match_id: r.id })
                      }
                    >
                      Accept
                    </button>
                  )}
                  <button
                    disabled={!!busy}
                    onClick={() =>
                      act("/studio/connections/" + encodeURIComponent(r.id))
                    }
                  >
                    {r.incoming ? "Decline" : "Withdraw invitation"}
                  </button>
                </div>
              </>
            ) : (
              <>
                <small>{r.match_score}% compatibility</small>
                <progress value={r.match_score} max={100} />
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    act("/partners/request", {
                      target_user_id: r.partner.user_id,
                      message: new FormData(e.currentTarget).get("intro"),
                    });
                  }}
                >
                  <input
                    placeholder="Introduce yourself"
                    maxLength={300}
                    name="intro"
                  />
                  <button disabled={!!busy}>Invite to study</button>
                </form>
              </>
            )}
          </article>
        ))}
      </div>
      {!people.length && (
        <p>
          {tab === "Discover"
            ? "No matching learners yet. Update your profile or try another subject."
            : tab === "Invitations"
              ? "No pending invitations."
              : "Accept an invitation to start a private study discussion."}
        </p>
      )}
    </section>
  );
}
export function Portfolio({ data }: { data: Row }) {
  const profile = useData("/users/profile").data;
  const name = profile?.display_name || "Student";
  const [tech, filter] = useState(""),
    projects: Row[] = data.projects || [],
    certs: Row[] = data.certificates || [];
  const skills: string[] = [
    ...new Set<string>([
      ...(data.skills || []),
      ...projects.flatMap((p) => p.technologies || []),
    ]),
  ];
  const sections = [
    [
      "Headline",
      data.headline && data.headline !== "Student Academic Portfolio",
    ],
    ["Bio", data.bio],
    ["Skills", skills.length],
    ["Projects", projects.length],
    ["Evidence", certs.length || data.achievements?.length],
  ];
  const completed = sections.filter((x) => x[1]).length;
  const summary = [
    name,
    data.headline,
    data.bio,
    skills.join(", "),
    ...projects.map((p) =>
      [p.title, p.description, p.repo_url].filter(Boolean).join("\n"),
    ),
    ...certs.map((c) => c.title + " · " + c.issuer),
    ...(data.achievements || []),
  ]
    .filter(Boolean)
    .join("\n\n");
  return (
    <section className="folio">
      <header>
        <div className="portrait">{name.slice(0, 2).toUpperCase()}</div>
        <div>
          <h2>{name}</h2>
          <b>{data.headline}</b>
          <p>{profile?.institution}</p>
        </div>
      </header>
      <Reading text={data.bio || ""} />
      <div className="mini-tags">
        {skills.map((x) => (
          <span key={x}>{x}</span>
        ))}
      </div>
      <p>Portfolio completeness · {completed} of 5</p>
      <progress max={5} value={completed} />
      {completed < 5 && (
        <small>
          Still to add ·{" "}
          {sections
            .filter((x) => !x[1])
            .map((x) => x[0])
            .join(", ")}
        </small>
      )}
      <div className="toolstrip">
        <button onClick={() => download(summary, "portfolio.md")}>
          Download Markdown
        </button>
        <Link to="/studio?tab=Career" state={{ portfolio: summary }}>
          Review for a job →
        </Link>
      </div>
      <div className="toolstrip">
        <h3>Projects · {projects.length}</h3>
        <input
          value={tech}
          onChange={(e) => filter(e.target.value)}
          placeholder="Filter by skill or title"
        />
      </div>
      <div className="panel-duo">
        {projects
          .filter((p) =>
            [p.title, ...(p.technologies || [])]
              .join(" ")
              .toLowerCase()
              .includes(tech.toLowerCase()),
          )
          .map((p) => (
            <article key={p.id}>
              <small>
                {p.subject} {p.completed_date}
              </small>
              <h3>{p.title}</h3>
              <p>{p.description}</p>
              <div className="mini-tags">
                {p.technologies?.map((t: string, i: number) => (
                  <span key={i}>{t}</span>
                ))}
              </div>
              {/^https?:\/\//i.test(p.repo_url || "") && (
                <a href={p.repo_url} target="_blank" rel="noreferrer">
                  Source code ↗
                </a>
              )}
            </article>
          ))}
      </div>
      <h3>Credentials</h3>
      {certs.map((c) => (
        <p key={c.id}>
          <b>{c.title}</b> · {c.issuer} {c.issue_date}
        </p>
      ))}
      {!certs.length && <p>Add a certificate to document your training.</p>}
      {["achievements", "activities", "assignments"].map(
        (k) =>
          data[k]?.length > 0 && (
            <div key={k}>
              <h3>{k[0].toUpperCase() + k.slice(1)}</h3>
              {data[k].map((v: any, i: number) => (
                <p key={i}>
                  {typeof v === "string"
                    ? v
                    : Object.values(v)
                        .filter((x) => typeof x === "string")
                        .join(" · ")}
                </p>
              ))}
            </div>
          ),
      )}
    </section>
  );
}
