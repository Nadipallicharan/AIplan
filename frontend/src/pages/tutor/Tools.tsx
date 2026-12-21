import { useState, useEffect, useRef } from "react";
import {
  Mic,
  ImagePlus,
  Volume2,
  Square,
  Pin,
  Trash2,
  Pencil,
} from "lucide-react";
import { request } from "../../services/api";
import {
  addItem,
  dictate,
  speak,
  ocr,
  useTask,
  sync,
  type Row,
} from "../studio/shared";
import { client, useData, State } from "../../app/providers";
import { useNavigate } from "react-router-dom";

export function Capture({
  language,
  receive,
  error,
  disabled,
}: {
  language: string;
  receive: (s: string) => void;
  error: (s: string) => void;
  disabled: boolean;
}) {
  const image = useRef<HTMLInputElement>(null),
    mic = useRef<any>(null);
  const [active, set] = useState(false),
    [reading, wait] = useState(false);
  useEffect(
    () => () => {
      mic.current?.abort();
      window.speechSynthesis?.cancel();
    },
    [],
  );
  return (
    <>
      <input
        ref={image}
        hidden
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          wait(true);
          try {
            receive(await ocr(f));
          } catch (e) {
            error((e as Error).message);
          } finally {
            wait(false);
          }
        }}
      />
      <button
        title="Read text from a photo"
        aria-label="Read a photo"
        disabled={disabled || reading}
        onClick={() => image.current?.click()}
      >
        {reading ? "OCR…" : <ImagePlus size={17} />}
      </button>
      <button
        title="Dictate question"
        aria-label="Dictate question"
        disabled={disabled}
        onClick={() => {
          if (active) {
            mic.current?.stop();
            return;
          }
          const rec = dictate(language, receive, error);
          if (rec) {
            mic.current = rec;
            set(true);
            rec.onend = () => set(false);
          }
        }}
      >
        {active ? <Square size={15} /> : <Mic size={17} />}
      </button>
    </>
  );
}

export function AnswerTools({
  prompt,
  text,
  language,
  edit,
  retry,
}: {
  prompt: string;
  text: string;
  language: string;
  edit: () => void;
  retry: () => void;
}) {
  const { feedback, run } = useTask();
  const go = useNavigate();
  return (
    <>
      <details className="reply-menu">
        <summary>Save or use this answer</summary>
        <div className="answer-tools">
          <button onClick={() => run(async () => speak(text, language))}>
            <Volume2 size={14} />
            Read
          </button>
          <button onClick={() => window.speechSynthesis?.cancel()}>Stop</button>
          <button onClick={edit}>Edit question</button>
          <button onClick={retry}>Regenerate</button>
          <button
            onClick={() =>
              run(
                () => addItem("bookmarks", { title: prompt, text }),
                "Saving…",
                "Saved to Study Studio",
              )
            }
          >
            Bookmark
          </button>
          <button
            onClick={() =>
              run(
                async () => {
                  await request("/notes/generate", "post", {
                    source_text: text,
                    title: prompt.slice(0, 150),
                    subject: "Study notes",
                  });
                  await client.invalidateQueries({ queryKey: ["/notes"] });
                },
                "Making notes…",
                "Added to Smart notes",
              )
            }
          >
            Make notes
          </button>
          <button
            onClick={() =>
              run(
                async () => {
                  await request("/studio/generate-cards", "post", {
                    topic: prompt.slice(0, 240),
                    text,
                  });
                  await sync();
                },
                "Making cards…",
                "Added to Flashcards",
              )
            }
          >
            Make cards
          </button>
          {text.includes("```") && (
            <button
              onClick={() =>
                go("/studio?tab=Code", {
                  state: {
                    source: text.match(/```[^\n]*\n([\s\S]*?)```/)?.[1],
                  },
                })
              }
            >
              Open in lab
            </button>
          )}
        </div>
      </details>
      {feedback}
    </>
  );
}
export function SavedChats({
  filter,
  load,
  discard,
}: {
  filter: string;
  load: (r: Row) => void;
  discard: (id: string) => void;
}) {
  const q = useData("/tutor/conversations"),
    { feedback, run } = useTask();
  return (
    <>
      <h3>Saved conversations</h3>
      <State query={q} />
      {feedback}
      {q.data?.items
        .filter((c: Row) =>
          c.title.toLowerCase().includes(filter.toLowerCase()),
        )
        .map((c: Row) => {
          const path = "/tutor/conversations/" + encodeURIComponent(c.id);
          const edit = (data: Row) =>
            run(async () => {
              await request(path, "patch", data);
              await q.refetch();
            });
          return (
            <div className="saved-thread" key={c.id}>
              <button
                onClick={() =>
                  run(async () => {
                    const r = await request(path);
                    if (r) load(r);
                  })
                }
              >
                {c.title}
              </button>
              <button
                title="Pin or unpin"
                aria-pressed={!!c.pinned}
                onClick={() => edit({ pinned: !c.pinned })}
              >
                <Pin size={15} />
              </button>
              <button
                title="Rename chat"
                onClick={() => {
                  const title = window
                    .prompt("Conversation name", c.title)
                    ?.trim();
                  if (title) edit({ title });
                }}
              >
                <Pencil size={15} />
              </button>
              <button
                title="Delete chat"
                onClick={() => {
                  if (
                    window.confirm(
                      "Delete this conversation and its saved messages permanently?",
                    )
                  )
                    void run(async () => {
                      await request(path, "delete");
                      discard(c.id);
                      await q.refetch();
                    });
                }}
              >
                <Trash2 size={15} />
              </button>
            </div>
          );
        })}
    </>
  );
}
