import { prepareFile, studyTypes, fileHelp } from "../../services/studyFiles";
import { Capture, AnswerTools, SavedChats } from "./Tools";
import { useLocation } from "react-router-dom";
import { speak, stream, download, useSaved } from "../studio/shared";
import { Reading } from "../../components/ui/Reading";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Brain,
  ChevronDown,
  FileText,
  GraduationCap,
  History,
  Lightbulb,
  LoaderCircle,
  MessageSquare,
  Paperclip,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  UploadCloud,
  X,
  Calculator,
} from "lucide-react";
import { client, useData } from "../../app/providers";
import { request } from "../../services/api";
import { auth } from "../../services/auth";
import type {
  TutorChatRequest,
  QuizGenerateRequest,
} from "../../types/requests";
import { resolveJob } from "../../hooks/useJob";
import Companion from "../../components/scene/Companion";
import {
  Answer,
  Practice,
  validQuiz,
  type QuizData,
  type ResponseData,
  type DocumentRef,
} from "./Answer";
import "./tutor.css";

type Turn = { prompt: string; answer?: ResponseData; quiz?: QuizData };
type Chat = {
  key: string;
  id?: string;
  turns: Turn[];
  docs: string[];
  subject: string;
  level: NonNullable<TutorChatRequest["knowledge_level"]>;
  all: boolean;
};
type Panel = "history" | "documents" | "quiz" | "settings";
const fresh = (): Chat => ({
  key: crypto.randomUUID?.() || String(Date.now()),
  turns: [],
  docs: [],
  subject: "",
  level: "intermediate",
  all: false,
});
const suggestions = [
  {
    title: "Explain a concept",
    caption: "Break it down simply",
    icon: Lightbulb,
    prompt: "Explain this concept using a simple example: ",
  },
  {
    title: "Quiz me",
    caption: "Test my knowledge",
    icon: Brain,
    prompt: "quiz",
  },
  {
    title: "Solve a problem",
    caption: "Guide me step by step",
    icon: Calculator,
    prompt: "Help me solve this problem step by step: ",
  },
  {
    title: "Study a file",
    caption: "Ask about my notes",
    icon: FileText,
    prompt: "documents",
  },
];
export default function Tutor() {
  const uid = auth?.currentUser?.uid || "";
  const launch = useLocation().state;
  const [settings, preferences] = useSaved<{
    language: NonNullable<TutorChatRequest["language"]>;
    mode: NonNullable<TutorChatRequest["mode"]>;
    voice: boolean;
  }>("tutor-prefs", { language: "English", mode: "deep", voice: false });
  const [partial, render] = useState("");
  const docKey = uid + ":tutor";
  const cacheKey = ["tutor-state", uid];
  const cached = client.getQueryData<{ session: Chat; history: Chat[] }>(
    cacheKey,
  );
  const [session, update] = useState<Chat>(() => cached?.session || fresh());
  const [history, archive] = useState<Chat[]>(() => cached?.history || []);
  const library = useData(uid ? "/studio/materials" : "");
  useEffect(() => {
    if (!library.data?.items) return;
    const indexed = library.data.items
      .filter((m: any) => m.kind === "note" && m.indexed)
      .map(({ id, name, pages }: DocumentRef) => ({ id, name, pages }));
    save(indexed);
  }, [library.data]);
  const [documents, save] = useState<DocumentRef[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(docKey) || "[]").map(
        (x: DocumentRef | string, i: number) =>
          typeof x === "string" ? { id: x, name: "Saved PDF " + (i + 1) } : x,
      );
    } catch {
      return [];
    }
  });
  const [draft, write] = useState(""),
    [panel, show] = useState<Panel>("history"),
    [busy, wait] = useState(""),
    [pending, preview] = useState(""),
    [error, fail] = useState(""),
    [modalError, warn] = useState(""),
    [filter, search] = useState(""),
    [remove, confirm] = useState("");
  const [quiz, setQuiz] = useState<QuizGenerateRequest>({
    topic: "",
    num_questions: 5,
    difficulty: "medium",
  });
  const modal = useRef<HTMLDialogElement>(null),
    editor = useRef<HTMLTextAreaElement>(null),
    feed = useRef<HTMLDivElement>(null),
    active = useRef<AbortController | null>(null),
    file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (launch?.prompt) {
      write(launch.prompt);
      update({
        ...fresh(),
        subject: launch.subject || "",
        docs: launch.docs || [],
      });
      if (launch.mode) preferences({ ...settings, mode: launch.mode });
    }
  }, []);
  const started = session.turns.length > 0 || !!pending;
  const selected = documents.filter((d) => session.docs.includes(d.id));
  useEffect(() => {
    client.setQueryData(cacheKey, { session, history });
  }, [session, history]);
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    if (editor.current) {
      editor.current.style.height = "auto";
      editor.current.style.height = editor.current.scrollHeight + "px";
    }
  }, [draft]);
  useEffect(() => {
    const box = feed.current;
    if (box) {
      const last = box.lastElementChild as HTMLElement | null;
      box.scrollTop = last ? last.offsetTop - 14 : 0;
    }
  }, [session.key, session.turns.length, pending]);
  function open(value: Panel) {
    show(value);
    warn("");
    confirm("");
    search("");
    modal.current?.showModal();
  }
  function change(chat: Chat) {
    archive((list) =>
      [
        ...(session.turns.length ? [session] : []),
        ...list.filter((c) => c.key !== chat.key),
      ].slice(0, 20),
    );
    update({
      ...chat,
      docs: chat.docs.filter((id) => documents.some((d) => d.id === id)),
    });
    fail("");
    write("");
    modal.current?.close();
    editor.current?.focus();
  }
  function storeDocs(list: DocumentRef[]) {
    save(list);
    try {
      localStorage.setItem(docKey, JSON.stringify(list));
    } catch {
      warn("Document names could not be saved on this device.");
    }
  }
  async function run(task: () => Promise<void>, inside = false) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    fail("");
    warn("");
    try {
      await task();
    } catch (e) {
      if (!controller.signal.aborted)
        (inside ? warn : fail)((e as Error).message);
    } finally {
      active.current = null;
      wait("");
      preview("");
    }
  }
  async function call(path: string, payload: unknown, method = "post") {
    const signal = active.current!.signal;
    const res = await request(
      "/tutor/" + path,
      method,
      payload,
      (n) => {
        if (payload instanceof FormData)
          wait(n < 100 ? "Uploading " + n + "%" : "Reading document…");
      },
      signal,
    );
    const output = await resolveJob(res, signal, wait);
    signal.throwIfAborted();
    return output;
  }
  function send(override?: string) {
    const message = (override ?? draft).trim();
    if (!message || busy) return;
    void run(async () => {
      const payload: TutorChatRequest = {
        message,
        mode: settings.mode,
        language: settings.language,
        knowledge_level: session.level,
        subject: session.subject.trim() || undefined,
        conversation_id: session.id,
        document_ids: session.docs,
        use_rag: session.all || session.docs.length > 0,
      };
      wait("Thinking…");
      preview(message);
      render("");
      const answer: ResponseData = await stream(
        payload,
        active.current!.signal,
        render,
      );
      void client.invalidateQueries({ queryKey: ["/tutor/conversations"] });
      if (settings.voice && answer.answer && "speechSynthesis" in window)
        speak(answer.answer, settings.language);
      if (
        typeof answer?.answer !== "string" ||
        !answer.answer.trim() ||
        typeof answer.allowed !== "boolean"
      )
        throw Error(
          "The tutor returned an incomplete reply. Please try again.",
        );
      update({
        ...session,
        id: answer.conversation_id || session.id,
        turns: [...session.turns, { prompt: message, answer }],
      });
      write("");
    });
  }
  function generate() {
    void run(async () => {
      wait("Creating questions…");
      const result: QuizData = await call("quiz", {
        ...quiz,
        topic: quiz.topic.trim(),
        subject: session.subject || undefined,
      });
      if (!validQuiz(result))
        throw Error(
          "The quiz was incomplete. Generate a new set of questions.",
        );
      update({
        ...session,
        turns: [
          ...session.turns,
          { prompt: "Practice quiz · " + quiz.topic, quiz: result },
        ],
      });
      modal.current?.close();
    }, true);
  }
  function upload(pdf: File) {
    void run(async () => {
      pdf = await prepareFile(pdf, wait);
      wait("Uploading…");
      const body = new FormData();
      body.append("file", pdf);
      const r = await call("index-document", body);
      void client.invalidateQueries({ queryKey: ["/studio/materials"] });
      void client.invalidateQueries({ queryKey: ["/notes"] });
      if (!r?.document_id || !r.chunks_indexed)
        throw Error(
          "No readable text was found. The document is in Smart notes. Try a clearer copy.",
        );
      storeDocs([
        { id: r.document_id, name: pdf.name, pages: r.total_pages },
        ...documents,
      ]);
      update({
        ...session,
        all: false,
        docs: [r.document_id, ...session.docs].slice(0, 10),
      });
      modal.current?.close();
      editor.current?.focus();
    }, true);
  }
  function erase(id: string) {
    void run(async () => {
      wait("Removing…");
      await call("documents/" + encodeURIComponent(id), undefined, "delete");
      void client.invalidateQueries({ queryKey: ["/studio/materials"] });
      void client.invalidateQueries({ queryKey: ["/notes"] });
      storeDocs(documents.filter((d) => d.id !== id));
      update({ ...session, docs: session.docs.filter((x) => x !== id) });
      confirm("");
    }, true);
  }
  const chats = [...(session.turns.length ? [session] : []), ...history].filter(
    (c) =>
      c.turns.some((t) =>
        t.prompt.toLowerCase().includes(filter.toLowerCase()),
      ),
  );
  const options = {
    history: "Chat history",
    documents: "Study materials",
    quiz: "Practice quiz",
    settings: "Tutor preferences",
  };
  return (
    <div className={"tutor " + (started ? "conversation" : "welcome")}>
      <header className="tutor-head">
        <h2>
          <Sparkles size={21} /> AI Tutor
        </h2>
        <div>
          <button
            className="quiet"
            disabled={!!busy}
            onClick={() => open("history")}
            aria-label="Chat history"
          >
            <History size={17} />
            <span>History</span>
          </button>
          <button
            className="new-chat"
            disabled={!!busy}
            onClick={() => change(fresh())}
          >
            <Plus size={17} />
            New chat
          </button>
        </div>
      </header>
      <div className="tutor-stage">
        {!started ? (
          <div className="intro">
            <Companion />
            <h1>
              What would you like to <span>understand?</span>
            </h1>
            <p>
              Ask a question or attach your notes for a page-by-page
              explanation.
            </p>
          </div>
        ) : (
          <div className="feed" ref={feed} aria-live="polite">
            {session.turns.map((t, i) => (
              <div className="turn" key={session.key + i}>
                <p className="question">{t.prompt}</p>
                <div className="response">
                  <img src="/companion.png" alt="" />
                  <div>
                    <strong>StudyMind</strong>
                    {t.answer && (
                      <Answer value={t.answer} documents={documents} />
                    )}
                    {t.answer?.allowed && (
                      <AnswerTools
                        text={t.answer.answer}
                        language={settings.language}
                        prompt={t.prompt}
                        edit={() => {
                          write(t.prompt);
                          editor.current?.focus();
                        }}
                        retry={() => send(t.prompt)}
                      />
                    )}
                    {t.quiz && <Practice quiz={t.quiz} />}
                    {i === session.turns.length - 1 &&
                      t.answer &&
                      !pending &&
                      !draft && (
                        <div className="followups">
                          {(t.answer.allowed
                            ? [
                                "Explain it more simply",
                                "Show me a worked example",
                              ]
                            : [
                                "Explain a course topic",
                                "Plan a revision session",
                              ]
                          ).map((text, j) => (
                            <button
                              key={text}
                              onClick={() => {
                                write(
                                  t.answer?.allowed
                                    ? text + "."
                                    : j
                                      ? "Help me plan a revision session for "
                                      : "Explain this course topic with an example: ",
                                );
                                editor.current?.focus();
                              }}
                            >
                              {text}
                              <ArrowUpRight size={13} />
                            </button>
                          ))}
                        </div>
                      )}
                  </div>
                </div>
              </div>
            ))}
            {pending && (
              <div className="turn">
                <p className="question">{pending}</p>
                {partial && <Reading text={partial} />}
                <div className="pending">
                  <LoaderCircle className="spin" size={17} /> {busy}
                </div>
              </div>
            )}
          </div>
        )}
        <div className="composer-wrap">
          {error && (
            <p role="alert">
              {error}
              <button className="quiet" onClick={() => send()}>
                Retry
              </button>
            </p>
          )}
          <div
            className="composer"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (!busy && e.dataTransfer.files[0]) {
                open("documents");
                upload(e.dataTransfer.files[0]);
              }
            }}
          >
            {(selected.length > 0 || session.all || session.subject) && (
              <div className="attached">
                {session.subject && (
                  <button onClick={() => open("settings")}>
                    {session.subject}
                  </button>
                )}
                {session.all && (
                  <button onClick={() => open("documents")}>
                    All study materials
                  </button>
                )}
                {selected.map((d) => (
                  <button
                    disabled={!!busy}
                    key={d.id}
                    onClick={() =>
                      update({
                        ...session,
                        docs: session.docs.filter((x) => x !== d.id),
                      })
                    }
                  >
                    <FileText size={14} />
                    {d.name}
                    <X size={13} />
                  </button>
                ))}
              </div>
            )}
            <textarea
              ref={editor}
              rows={1}
              aria-label="Ask your tutor"
              readOnly={!!busy}
              value={pending ? "" : draft}
              maxLength={4000}
              onChange={(e) => write(e.target.value)}
              placeholder={
                started
                  ? "Ask a follow-up question…"
                  : "Ask a study question or drop a file here…"
              }
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            <div className="composer-tools">
              <button
                aria-label="Attach file"
                title="Attach file"
                disabled={!!busy}
                onClick={() => open("documents")}
              >
                <Paperclip size={18} />
                <span>Attach file</span>
              </button>
              <button
                aria-label="Tutor preferences"
                disabled={!!busy}
                onClick={() => open("settings")}
              >
                <SlidersHorizontal size={16} />
                {settings.mode === "deep" ? session.level : settings.mode}
                <ChevronDown size={14} />
              </button>
              {started && (
                <button
                  disabled={!!busy}
                  title="Create a quiz"
                  aria-label="Practice quiz"
                  onClick={() => open("quiz")}
                >
                  <Brain size={17} />
                  <span>Quiz</span>
                </button>
              )}
              <Capture
                language={settings.language}
                error={fail}
                disabled={!!busy}
                receive={(x) => {
                  write(x.slice(0, 4000));
                  fail("");
                  editor.current?.focus();
                }}
              />
              {pending ? (
                <button
                  className="send"
                  aria-label="Stop response"
                  onClick={() => active.current?.abort()}
                >
                  <Square size={16} fill="currentColor" />
                </button>
              ) : (
                <button
                  className="send"
                  aria-label="Send message"
                  disabled={!draft.trim() || !!busy}
                  onClick={() => send()}
                >
                  <ArrowUp size={22} />
                </button>
              )}
            </div>
          </div>
          {!started && (
            <div className="suggestions">
              {suggestions.map(({ title, caption, prompt, icon: Icon }, i) => (
                <button
                  key={title}
                  disabled={!!busy}
                  onClick={() => {
                    if (prompt === "quiz" || prompt === "documents")
                      open(prompt);
                    else {
                      write(prompt);
                      editor.current?.focus();
                    }
                  }}
                >
                  <span className={"tile tone" + i}>
                    <Icon size={20} />
                  </span>
                  <ArrowUpRight size={16} />
                  <b>{title}</b>
                  <small>{caption}</small>
                </button>
              ))}
            </div>
          )}
          <p className="footnote">
            AI can make mistakes. Check important details against your course
            material.
          </p>
        </div>
      </div>
      <dialog
        ref={modal}
        aria-label={options[panel]}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <header>
          <h3>{options[panel]}</h3>
          <button
            className="quiet"
            aria-label="Close"
            disabled={!!busy}
            onClick={() => modal.current?.close()}
          >
            <X size={20} />
          </button>
        </header>
        {panel === "history" && (
          <>
            <input
              aria-label="Search chats"
              placeholder="Search questions…"
              value={filter}
              onChange={(e) => search(e.target.value)}
            />
            {uid && (
              <SavedChats
                filter={filter}
                discard={(id) => {
                  archive((list) => list.filter((c) => c.id !== id));
                  if (session.id === id) update(fresh());
                }}
                load={(c) => {
                  const turns: Turn[] = [];
                  let prompt = "";
                  for (const m of c.messages) {
                    if (m.role === "user") prompt = m.content;
                    else if (prompt) {
                      turns.push({
                        prompt,
                        answer: {
                          answer: m.content,
                          allowed: true,
                          category: "EDUCATIONAL",
                          sources: m.sources,
                        },
                      });
                      prompt = "";
                    }
                  }
                  change({
                    ...fresh(),
                    turns,
                    id: c.id,
                    level: c.level || "intermediate",
                    subject: c.subject,
                    docs: c.docs || [],
                    all: c.use_rag && !c.docs?.length,
                  });
                  preferences({
                    ...settings,
                    mode: c.mode || "deep",
                    language: c.language || "English",
                  });
                }}
              />
            )}
            <p>Recent chats from this session</p>
            {session.turns.length > 0 && (
              <div className="row-actions">
                <button
                  onClick={() =>
                    download(
                      session.turns
                        .map(
                          (t) =>
                            "## " +
                            t.prompt +
                            "\n\n" +
                            (t.answer?.answer || t.quiz?.topic || ""),
                        )
                        .join("\n\n"),
                      "conversation.md",
                    )
                  }
                >
                  Markdown
                </button>
                <button
                  onClick={() => {
                    modal.current?.close();
                    window.print();
                  }}
                >
                  Print / PDF
                </button>
              </div>
            )}
            {!chats.length && (
              <p>
                {filter
                  ? "No matching questions."
                  : "Your conversations will appear here."}
              </p>
            )}
            {chats.map((c) => (
              <button
                className="chat-row"
                key={c.key}
                onClick={() => change(c)}
              >
                <MessageSquare size={17} />
                {c.turns[0].prompt.slice(0, 75)}
              </button>
            ))}
          </>
        )}
        {panel === "settings" && (
          <>
            <label>
              Teaching mode
              <select
                value={settings.mode}
                onChange={(e) =>
                  preferences({
                    ...settings,
                    mode: e.target.value as typeof settings.mode,
                  })
                }
              >
                {[
                  "deep",
                  "quick",
                  "exam",
                  "beginner",
                  "coding",
                  "revision",
                  "viva",
                  "socratic",
                  "documents",
                  "interview",
                ].map((m) => (
                  <option key={m} value={m}>
                    {m[0].toUpperCase() + m.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Response language
              <select
                value={settings.language}
                onChange={(e) =>
                  preferences({
                    ...settings,
                    language: e.target.value as typeof settings.language,
                  })
                }
              >
                {[
                  "English",
                  "Telugu",
                  "Hindi",
                  "Tamil",
                  "Spanish",
                  "French",
                ].map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            <label className="doc">
              <input
                type="checkbox"
                checked={settings.voice}
                onChange={(e) =>
                  preferences({ ...settings, voice: e.target.checked })
                }
              />
              Read responses aloud
            </label>
            <label>
              Subject
              <input
                maxLength={120}
                placeholder="Any subject"
                value={session.subject}
                onChange={(e) =>
                  update({ ...session, subject: e.target.value })
                }
              />
            </label>
            <label>
              Explanation level
              <select
                value={session.level}
                onChange={(e) =>
                  update({ ...session, level: e.target.value as Chat["level"] })
                }
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </label>
            <button className="primary" onClick={() => modal.current?.close()}>
              Done
            </button>
          </>
        )}
        {panel === "quiz" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              generate();
            }}
          >
            <label>
              What would you like to practice?
              <input
                required
                minLength={2}
                maxLength={200}
                placeholder="e.g. Network protocols"
                value={quiz.topic}
                onChange={(e) => setQuiz({ ...quiz, topic: e.target.value })}
              />
            </label>
            <div className="fields">
              <label>
                Questions
                <input
                  type="number"
                  min={1}
                  max={20}
                  required
                  value={quiz.num_questions || ""}
                  onChange={(e) =>
                    setQuiz({ ...quiz, num_questions: Number(e.target.value) })
                  }
                />
              </label>
              <label>
                Difficulty
                <select
                  value={quiz.difficulty}
                  onChange={(e) =>
                    setQuiz({
                      ...quiz,
                      difficulty: e.target
                        .value as QuizGenerateRequest["difficulty"],
                    })
                  }
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </label>
            </div>
            <button
              disabled={!!busy || quiz.topic.trim().length < 2}
              className="primary"
            >
              <GraduationCap size={18} />
              {busy || "Create quiz"}
            </button>
          </form>
        )}
        {panel === "documents" && (
          <>
            <input
              type="file"
              ref={file}
              hidden
              accept={studyTypes}
              aria-label="Upload file"
              onChange={(e) => {
                const pdf = e.target.files?.[0];
                if (pdf) upload(pdf);
                e.target.value = "";
              }}
            />
            <button
              className="drop"
              disabled={!!busy}
              onClick={() => file.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files[0]) upload(e.dataTransfer.files[0]);
              }}
            >
              <UploadCloud />
              <small>{fileHelp}</small>
              {busy || "Drop a file or browse files"}
            </button>
            <label className="doc">
              <input
                type="checkbox"
                disabled={!!busy}
                checked={session.all}
                onChange={(e) =>
                  update({ ...session, docs: [], all: e.target.checked })
                }
              />
              <BookOpen size={18} /> Search all indexed materials
            </label>
            <p>
              Uploads also appear in Smart notes. Removing a file here removes
              its tutor index. Delete the file in Smart notes to remove the
              stored copy.
            </p>
            {documents.length > 0 && (
              <p>Select up to ten files for this conversation.</p>
            )}
            {documents.map((d) => (
              <div className="doc" key={d.id}>
                <label>
                  <input
                    type="checkbox"
                    disabled={
                      !!busy ||
                      (!session.docs.includes(d.id) &&
                        session.docs.length >= 10)
                    }
                    checked={session.docs.includes(d.id)}
                    onChange={(e) =>
                      update({
                        ...session,
                        all: false,
                        docs: e.target.checked
                          ? [...session.docs, d.id]
                          : session.docs.filter((x) => x !== d.id),
                      })
                    }
                  />
                  {d.name}
                  {d.pages ? " · " + d.pages + " pp." : ""}
                </label>
                {remove === d.id ? (
                  <button disabled={!!busy} onClick={() => erase(d.id)}>
                    Confirm removal
                  </button>
                ) : (
                  <button
                    className="quiet"
                    aria-label={"Remove " + d.name}
                    disabled={!!busy}
                    onClick={() => confirm(d.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            ))}
            <button
              className="primary"
              disabled={!!busy}
              onClick={() => modal.current?.close()}
            >
              Done
            </button>
          </>
        )}
        {modalError && <p role="alert">{modalError}</p>}
      </dialog>
    </div>
  );
}
