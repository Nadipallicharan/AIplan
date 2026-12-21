import { useEffect, useRef, useState } from "react";
import { Mic, Square, Volume2 } from "lucide-react";
import { Reading } from "../../components/ui/Reading";
import { request } from "../../services/api";
import { languages, speak, useTask } from "./shared";

type Recognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
};
type Engine = new () => Recognition;

export default function VoiceCoach({
  topic = "",
  conversation,
}: {
  topic?: string;
  conversation?: string;
}) {
  const [draft, write] = useState(""),
    [reply, show] = useState(""),
    [lang, language] = useState("English");
  const [listening, listen] = useState(false),
    [audio, enable] = useState(true),
    [notice, notify] = useState("");
  const mic = useRef<Recognition | null>(null),
    alive = useRef(true),
    playing = useRef(false);
  const task = useTask();
  const thread = useRef(conversation);
  function stopAudio() {
    if (playing.current) window.speechSynthesis?.cancel();
    playing.current = false;
  }
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      const active = mic.current;
      mic.current = null;
      active?.abort();
      stopAudio();
    };
  }, []);
  function play(text: string) {
    try {
      playing.current = true;
      speak(text, lang);
    } catch {
      notify("Voice playback is unavailable. Your feedback is below.");
    }
  }
  function assess(text: string, aloud: boolean) {
    if (!text.trim() || text.length > 3000 || task.busy) return;
    stopAudio();
    show("");
    notify("");
    void task.run(async () => {
      const r = await request("/tutor/chat", "post", {
        conversation_id: thread.current,
        mode: "deep",
        language: lang,
        use_rag: false,
        message:
          "Assess my understanding of " +
          (topic.slice(0, 300) || "the academic topic I explain below") +
          ". Give brief spoken feedback in " +
          lang +
          " in under 130 words. Identify one point I explained correctly, the most important gap or error, and how to improve it with a concrete example. End with one question for my next attempt. If my explanation is already correct, suggest a deeper connection. If unclear, ask for clarification. Evaluate the transcript only. My explanation follows.\n" +
          text.trim(),
      });
      if (!alive.current) return;
      if (!r?.answer || r.allowed === false)
        throw Error(r?.answer || "No feedback arrived. Try again.");
      thread.current = r.conversation_id || thread.current;
      show(r.answer);
      if (aloud) play(r.answer);
    }, "Checking your explanation…");
  }
  const ending = useRef(false);
  function record() {
    if (mic.current || task.busy) return;
    const w = window as Window & {
      SpeechRecognition?: Engine;
      webkitSpeechRecognition?: Engine;
    };
    const Speech = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Speech) {
      notify(
        "Speech recognition is unavailable here. Try Chrome or Edge, or type below.",
      );
      return;
    }
    stopAudio();
    notify("");
    task.fail("");
    ending.current = false;
    const base = draft.trim();
    let text = base,
      failed = false;
    try {
      const current = new Speech();
      mic.current = current;
      current.lang = languages[lang];
      current.interimResults = true;
      current.continuous = true;
      current.onresult = (e) => {
        if (mic.current !== current) return;
        const words = Array.from(e.results, (r) => r[0].transcript.trim()).join(
          " ",
        );
        text = [base, words].filter(Boolean).join(" ");
        write(text.slice(0, 3000));
        show("");
        if (text.length > 3000) {
          failed = true;
          notify(
            "Transcript reached 3,000 characters. Review it before sending.",
          );
          current.stop();
        }
      };
      current.onerror = (e) => {
        if (mic.current !== current) return;
        failed = true;
        notify(
          e.error === "not-allowed"
            ? "Allow microphone access in your browser, then try again."
            : e.error === "network"
              ? "Speech recognition lost its connection. You can edit the transcript and submit it."
              : "Could not hear your explanation. Check the microphone or type below.",
        );
      };
      current.onend = () => {
        if (mic.current !== current) return;
        mic.current = null;
        listen(false);
        if (failed) return;
        if (text === base) {
          notify("No new speech detected. Try again or type below.");
          return;
        }
        if (ending.current) assess(text, audio);
      };
      current.start();
      listen(true);
    } catch {
      mic.current = null;
      listen(false);
      notify("Unable to start your microphone. Check browser permissions.");
    }
  }
  return (
    <form
      className="voice-coach"
      onSubmit={(e) => {
        e.preventDefault();
        if (!listening) assess(draft, audio);
      }}
    >
      {!topic && (
        <div>
          <h3>Voice coach</h3>
          <p>
            Name a topic and explain it aloud. I’ll point out what you got
            right, what to improve and how to explain it more clearly.
          </p>
        </div>
      )}
      <div className="row-actions">
        {!listening ? (
          <button
            type="button"
            className="primary"
            disabled={!!task.busy || draft.length >= 3000}
            onClick={record}
          >
            <Mic size={17} />
            {draft ? "Continue speaking" : "Start speaking"}
          </button>
        ) : (
          <>
            <button
              type="button"
              className="primary"
              onClick={() => {
                ending.current = true;
                mic.current?.stop();
              }}
            >
              <Square size={15} />
              Stop & get feedback
            </button>
            <button
              type="button"
              onClick={() => {
                ending.current = false;
                mic.current?.stop();
              }}
            >
              Stop & edit
            </button>
          </>
        )}
        <select
          aria-label="Speaking language"
          disabled={listening || !!task.busy}
          value={lang}
          onChange={(e) => {
            stopAudio();
            language(e.target.value);
          }}
        >
          {Object.keys(languages).map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </div>
      {listening ? (
        <b role="status" className="listening">
          ● Listening…
        </b>
      ) : (
        <small>
          Your browser may process speech online. Only the transcript goes to
          the tutor when you request feedback.
        </small>
      )}
      {notice && <p role="status">{notice}</p>}
      <label>
        {topic
          ? "How would you explain " + topic + " to a classmate?"
          : "Your explanation"}
        <textarea
          rows={topic || draft ? 5 : 2}
          value={draft}
          disabled={!!task.busy || listening}
          maxLength={3000}
          onChange={(e) => {
            stopAudio();
            write(e.target.value);
            show("");
          }}
          placeholder="Speak or type your explanation here…"
        />
      </label>
      <div className="row-actions">
        <button
          className="primary"
          disabled={!!task.busy || listening || !draft.trim()}
        >
          Check my understanding
        </button>
        <label className="audio-toggle">
          <input
            type="checkbox"
            checked={audio}
            disabled={listening || !!task.busy}
            onChange={(e) => {
              enable(e.target.checked);
              stopAudio();
            }}
          />
          Read feedback aloud
        </label>
      </div>
      {task.feedback}
      {reply && (
        <div className="voice-reply">
          <h3>Coach feedback</h3>
          <Reading text={reply} />
          <div className="row-actions">
            <button type="button" onClick={() => play(reply)}>
              <Volume2 size={16} />
              Listen again
            </button>
            <button type="button" onClick={stopAudio}>
              Stop audio
            </button>
            <button
              type="button"
              disabled={listening}
              onClick={() => {
                stopAudio();
                write("");
                show("");
                notify("");
              }}
            >
              Try again
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
