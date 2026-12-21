import { useEffect, useRef, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { api, request } from "../../services/api";
import { Reading } from "../../components/ui/Reading";
import { client, useData, State } from "../../app/providers";
import { useJob, resolveJob } from "../../hooks/useJob";
import {
  addItem,
  download,
  word,
  stream,
  speak,
  source,
  useTask,
  MaterialPicker,
  Row,
  patch,
  sync,
} from "./shared";

function Page({
  path,
  page,
  read,
  fail,
}: {
  path: string;
  page: number;
  read: (s: string) => void;
  fail: (s: string) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pdf, load] = useState<any>(null);
  useEffect(() => {
    const cancel = new AbortController();
    let job: any;
    load(null);
    (async () => {
      const [lib, worker, res] = await Promise.all([
        import("pdfjs-dist"),
        import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
        api.get(path + "?pdf=true", {
          responseType: "arraybuffer",
          signal: cancel.signal,
        }),
      ]);
      if (cancel.signal.aborted) return;
      lib.GlobalWorkerOptions.workerSrc = worker.default;
      job = lib.getDocument({ data: new Uint8Array(res.data) });
      const doc = await job.promise;
      if (!cancel.signal.aborted) load(doc);
    })().catch(() => {
      if (!cancel.signal.aborted) fail("Could not display this PDF.");
    });
    return () => {
      cancel.abort();
      job?.destroy();
    };
  }, [path]);
  useEffect(() => {
    if (!pdf) return;
    let active = true,
      render: any;
    (async () => {
      const p = await pdf.getPage(page);
      if (!active || !canvas.current) return;
      const target = canvas.current,
        viewport = p.getViewport({
          scale: Math.min(2, 1250 / p.getViewport({ scale: 1 }).width),
        });
      target.width = viewport.width;
      target.height = viewport.height;
      render = p.render({ canvas: target, viewport });
      const content = await p.getTextContent();
      if (active) read(content.items.map((x: Row) => x.str).join(" "));
      await render.promise;
    })().catch(() => {
      if (active) fail("Could not render that page.");
    });
    return () => {
      active = false;
      render?.cancel();
    };
  }, [pdf, page]);
  return (
    <canvas
      ref={canvas}
      className="pdf-page"
      aria-label={"Document page " + page}
    />
  );
}
export default function Documents({ p }: { p: Row }) {
  const [params] = useSearchParams();
  const [id, choose] = useState(
      params.get("doc") ? "note:" + params.get("doc") : "",
    ),
    [other, compare] = useState("");
  const [page, turn] = useState(Number(params.get("page")) || 1),
    [text, read] = useState(""),
    [selection, select] = useState(""),
    [annotation, comment] = useState("");
  const [query, search] = useState(""),
    [results, found] = useState<Row[]>([]),
    [question, ask] = useState(""),
    [answer, show] = useState(""),
    [conversation, thread] = useState("");
  const q = useData("/studio/materials"),
    { busy, feedback, run, fail } = useTask(),
    start = useJob();
  const [kind, item] = id.split(":"),
    path = "/studio/materials/" + kind + "/" + item;
  const doc = q.data?.items?.find((x: Row) => x.id === item && x.kind === kind);
  const raw = useData(id && doc ? path : "");
  useEffect(() => {
    if (raw.data && !doc?.pdf) read(raw.data.text);
  }, [raw.data, doc]);
  useEffect(() => {
    show("");
    thread("");
    comment("");
    select("");
    read("");
  }, [id, page]);
  async function task(name: string) {
    const chunk = selection || text || raw.data?.text || "";
    const payload = {
      topic: doc?.name || "Study material",
      text: chunk.slice(0, 16000),
    };
    if (name === "chat") {
      const result = await stream(
        {
          message: (question + "\nStudy excerpt:\n" + chunk).slice(0, 4000),
          conversation_id: conversation || undefined,
          use_rag: !!doc.indexed,
          document_ids: doc.indexed ? [item] : [],
        },
        start(),
        show,
      );
      show(result.answer);
      thread(result.conversation_id || "");
      ask("");
    } else if (name === "cards") {
      await request("/studio/generate-cards", "post", payload);
      await sync();
      show("Your deck is ready in Flashcards.");
    } else {
      if (name === "compare") {
        const b = await request("/studio/materials/" + other.replace(":", "/"));
        payload.text =
          "Source A: " +
          payload.text.slice(0, 9200) +
          "\nSource B: " +
          b?.text.slice(0, 9200);
      }
      const res = await request("/studio/workshop", "post", {
        ...payload,
        task: name,
      });
      show(res?.answer);
      if (name === "podcast") speak(res?.answer);
    }
  }
  return (
    <>
      <section>
        <div className="fields">
          <MaterialPicker
            value={id}
            select={(x) => {
              choose(x);
              turn(1);
            }}
          />
          <form
            className="actions"
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () =>
                found(
                  (
                    await request(
                      "/studio/search?q=" + encodeURIComponent(query),
                    )
                  )?.items,
                ),
              );
            }}
          >
            <input
              required
              minLength={2}
              placeholder="Search your library"
              aria-label="Search library"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <button>Search</button>
          </form>
        </div>
        <State query={q} />
        <State query={raw} />
        {results.map((r) => (
          <button
            className="hit"
            key={r.id}
            onClick={() => {
              choose(r.kind + ":" + r.id);
              turn(1);
              found([]);
            }}
          >
            <b>{r.title}</b>
            {r.excerpt}
          </button>
        ))}
        <div className="actions">
          <Link to="/notes">Upload study files →</Link>
          <Link to="/question-papers">Add a past paper →</Link>
        </div>
      </section>
      {doc && (
        <div className="lab-grid">
          <section>
            <header>
              <h3>{doc.name}</h3>
              {doc.pdf && (
                <div className="actions">
                  <button disabled={page <= 1} onClick={() => turn(page - 1)}>
                    ←
                  </button>
                  {page} / {doc.pages}
                  <button
                    disabled={page >= doc.pages}
                    onClick={() => turn(page + 1)}
                  >
                    →
                  </button>
                </div>
              )}
            </header>
            {doc.pdf && (
              <Page
                key={path}
                path={path}
                page={page}
                read={read}
                fail={fail}
              />
            )}
            <p>Select text below to ask about a passage or highlight it.</p>
            <div
              className="source-text"
              onMouseUp={() => select(window.getSelection()?.toString() || "")}
              onTouchEnd={() => select(window.getSelection()?.toString() || "")}
            >
              {text || raw.data?.text}
            </div>
            <details>
              <summary>Chapter outline</summary>
              {(raw.data?.text || "")
                .split("\n")
                .filter((l: string) =>
                  /^(unit|module|chapter|section|part)\b/i.test(l.trim()),
                )
                .slice(0, 60)
                .map((l: string, i: number) => (
                  <p key={i}>{l}</p>
                ))}
            </details>
            {doc.kind === "note" && doc.pdf && !doc.indexed && (
              <button
                disabled={!!busy}
                onClick={() =>
                  run(
                    async () => {
                      const job = await request(
                        "/studio/index/" + item,
                        "post",
                      );
                      await resolveJob(job, start(), () => {});
                      await q.refetch();
                      await client.invalidateQueries({ queryKey: ["/notes"] });
                    },
                    "Indexing in the background…",
                    "Available for document chat",
                  )
                }
              >
                Index for tutor
              </button>
            )}
          </section>
          <section>
            <h3>Reading desk</h3>
            {selection && <mark>{selection.slice(0, 220)}</mark>}
            <textarea
              maxLength={1200}
              placeholder="Question about the selected text or page"
              value={question}
              onChange={(e) => ask(e.target.value)}
            />
            <div className="actions">
              {["chat", "revision", "cards", "formulas", "podcast"].map((x) => (
                <button
                  key={x}
                  disabled={!!busy || (x === "chat" && !question.trim())}
                  onClick={() => run(() => task(x), "Reading…")}
                >
                  {x === "chat" ? "Ask tutor" : x}
                </button>
              ))}
              <button onClick={() => window.speechSynthesis?.cancel()}>
                Stop audio
              </button>
            </div>
            <details>
              <summary>Compare with another document</summary>
              <MaterialPicker value={other} select={compare} />
              <button
                disabled={!other || id === other || !!busy}
                onClick={() => run(() => task("compare"))}
              >
                Compare excerpts
              </button>
            </details>
            {feedback}
            {answer && <Reading text={answer} />}
            <div className="actions">
              <button
                onClick={() =>
                  download(answer || selection || text, "study.md")
                }
              >
                Markdown
              </button>
              <button
                onClick={() => run(() => word(answer || selection || text))}
              >
                Word
              </button>
              <button onClick={() => window.print()}>Print / PDF</button>
            </div>
            <label>
              Page note
              <input
                value={annotation}
                onChange={(e) => comment(e.target.value)}
              />
            </label>
            <button
              onClick={() =>
                run(async () => {
                  await addItem("annotations", {
                    doc: id,
                    page: String(page),
                    text: selection.slice(0, 1500),
                    note: annotation,
                  });
                  comment("");
                  select("");
                })
              }
            >
              Save highlight or bookmark
            </button>
            {p.annotations?.map(
              (a: Row, i: number) =>
                a.doc === id && (
                  <div className="study-row" key={i}>
                    <button onClick={() => turn(+a.page)}>Page {a.page}</button>
                    <mark>{a.text}</mark>
                    <p>{a.note}</p>
                    <button
                      onClick={() =>
                        run(() =>
                          patch({
                            annotations: p.annotations.filter(
                              (_: Row, j: number) => j !== i,
                            ),
                          }),
                        )
                      }
                    >
                      Remove
                    </button>
                  </div>
                ),
            )}
          </section>
        </div>
      )}
      {!doc && feedback}
      <section>
        <h3>Saved answers</h3>
        {!p.bookmarks?.length && (
          <p>Bookmark a reply in AI Tutor to read it here.</p>
        )}
        {p.bookmarks?.map((b: Row, i: number) => (
          <details key={i}>
            <summary>{b.title}</summary>
            <Reading text={b.text} />
            <button
              onClick={() =>
                run(() =>
                  patch({
                    bookmarks: p.bookmarks.filter(
                      (_: Row, j: number) => j !== i,
                    ),
                  }),
                )
              }
            >
              Remove bookmark
            </button>
          </details>
        ))}
      </section>
    </>
  );
}
