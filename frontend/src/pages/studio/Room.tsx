import {
  Mic,
  MicOff,
  Video as Camera,
  VideoOff,
  MonitorUp,
  Hand,
  PhoneOff,
  Users,
  MessageSquare,
  Smile,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { useData } from "../../app/providers";
import { auth } from "../../services/auth";
import { api, request } from "../../services/api";
import { Link } from "react-router-dom";
import { type Row, useTask } from "./shared";

export function Board({
  lines,
  add,
  clear,
}: {
  lines: number[][][];
  add: (pts: number[][]) => void;
  clear?: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    line = useRef<number[][]>([]);
  function redraw() {
    const ctx = ref.current!.getContext("2d")!;
    ctx.clearRect(0, 0, 900, 450);
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#6441cf";
    for (const stroke of [...lines, line.current]) {
      ctx.beginPath();
      stroke.forEach(([x, y]) => ctx.lineTo(x * 900, y * 450));
      ctx.stroke();
    }
  }
  useEffect(redraw, [lines]);
  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const clamp = (v: number) => Math.min(1, Math.max(0, v));
    return [
      clamp((e.clientX - box.left) / box.width),
      clamp((e.clientY - box.top) / box.height),
    ];
  }
  return (
    <>
      <canvas
        ref={ref}
        width={900}
        height={450}
        className="board"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          line.current = [point(e)];
        }}
        onPointerMove={(e) => {
          if (line.current.length > 0 && line.current.length < 450) {
            line.current.push(point(e));
            redraw();
          }
        }}
        onPointerUp={() => {
          if (line.current.length) add(line.current);
          line.current = [];
        }}
        onPointerCancel={() => {
          line.current = [];
        }}
      />
      <div className="actions">
        <button
          onClick={() => {
            const a = document.createElement("a");
            a.download = "whiteboard.png";
            a.href = ref.current!.toDataURL();
            a.click();
          }}
        >
          Save drawing
        </button>
        {clear && <button onClick={clear}>Clear board</button>}
      </div>
    </>
  );
}
function Video({
  stream,
  local = false,
}: {
  stream: MediaStream;
  local?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    ref.current!.srcObject = stream;
  }, [stream]);
  return <video ref={ref} muted={local} autoPlay playsInline controls />;
}
function Live({ room }: { room: string }) {
  const [status, set] = useState("Connecting…"),
    [state, update] = useState<Row>({}),
    [people, list] = useState<Row>({}),
    [owner, manage] = useState(false),
    [text, write] = useState(""),
    [notes, edit] = useState(""),
    [dirty, mark] = useState(false),
    [time, tick] = useState(Date.now()),
    [prompt, ask] = useState("");
  const [points, rank] = useState<Row[]>([]),
    [sharing, share] = useState(false);
  const library = useData("/studio"),
    materials = useData("/studio/materials");
  const highlights: Row[] = (library.data?.annotations || []).filter(
    (a: Row) => a.text,
  );
  const [selected, choose] = useState("");
  const [panel, openPanel] = useState(""),
    [calls, showCalls] = useState<Row>({}),
    [reaction, react] = useState<Row>({}),
    [start, setStart] = useState(0);
  const [test, setTest] = useState<MediaStream | null>(null),
    testRef = useRef<MediaStream | null>(null);
  const [silent, setSilent] = useState(true),
    [reconnect, retry] = useState(0);
  const chatLog = useRef<HTMLDivElement>(null);
  function stopTest() {
    testRef.current?.getTracks().forEach((t) => t.stop());
    testRef.current = null;
    setTest(null);
  }
  async function previewDevice() {
    const ws = socket.current;
    const stream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: false,
    });
    if (ws !== socket.current || ws?.readyState !== 1) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    stopTest();
    testRef.current = stream;
    setTest(stream);
  }
  useEffect(() => {
    if (chatLog.current)
      chatLog.current.scrollTop = chatLog.current.scrollHeight;
  }, [state.chat, panel]);
  const stage = useRef<HTMLElement>(null);
  const [muted, mute] = useState(false),
    [camera, cam] = useState(false),
    [pinned, pin] = useState(""),
    [mode, change] = useState(""),
    [raised, hand] = useState(false);
  const [mine, preview] = useState<MediaStream | null>(null),
    [videos, receive] = useState<Record<string, MediaStream>>({});
  const socket = useRef<WebSocket | null>(null),
    self = useRef(""),
    peers = useRef<Record<string, RTCPeerConnection>>({}),
    local = useRef<MediaStream | null>(null),
    dirtyRef = useRef(false);
  const { run, feedback } = useTask();
  useEffect(() => {
    if (mine)
      send("media", {
        muted: muted || !mine.getAudioTracks().length,
        camera,
        hand: raised,
        presenting: mode === "screen",
      });
  }, [mine, muted, camera, raised, mode]);
  function send(kind: string, value: unknown, target?: string) {
    if (socket.current?.readyState !== 1) {
      set("Disconnected. Reopen the room to reconnect.");
      return;
    }
    socket.current.send(JSON.stringify({ kind, value, target }));
  }
  function drop(key: string) {
    peers.current[key]?.close();
    delete peers.current[key];
    receive((old) => {
      const updated = { ...old };
      delete updated[key];
      return updated;
    });
  }
  function end() {
    if (socket.current?.readyState === 1) send("call", false);
    hand(false);
    setStart(0);
    stopTest();
    change("");
    mute(false);
    cam(false);
    pin("");
    local.current?.getTracks().forEach((t) => t.stop());
    local.current = null;
    preview(null);
    Object.keys(peers.current).forEach(drop);
  }
  function connect(key: string) {
    if (peers.current[key]) return peers.current[key];
    const pc = new RTCPeerConnection(
      import.meta.env.VITE_STUN_URL
        ? { iceServers: [{ urls: import.meta.env.VITE_STUN_URL }] }
        : {},
    );
    peers.current[key] = pc;
    local.current?.getTracks().forEach((t) => pc.addTrack(t, local.current!));
    if (!local.current?.getVideoTracks().length)
      pc.addTransceiver("video", { direction: "recvonly" });
    if (!local.current?.getAudioTracks().length)
      pc.addTransceiver("audio", { direction: "recvonly" });
    pc.onicecandidate = (e) => {
      if (e.candidate) send("signal", { candidate: e.candidate }, key);
    };
    pc.ontrack = (e) => {
      if (peers.current[key] === pc)
        receive((old) => ({
          ...old,
          [key]: e.streams[0] || new MediaStream([e.track]),
        }));
    };
    return pc;
  }
  async function incoming(msg: Row) {
    if (msg.calls) showCalls(msg.calls);
    if (msg.kind === "reaction")
      react((old) => ({
        ...old,
        [msg.from]: { value: msg.value, until: Date.now() + 4200 },
      }));
    if (msg.kind === "request_mute" && local.current) {
      local.current.getAudioTracks().forEach((t) => (t.enabled = false));
      mute(true);
    }
    if (msg.kind === "welcome") {
      self.current = msg.id;
      manage(msg.owner);
      set("Connected");
    }
    if (msg.state) {
      update(msg.state);
      if (
        !dirtyRef.current ||
        (msg.by === self.current && msg.action === "notes")
      )
        edit(msg.state.notes || "");
    }
    if (msg.kind === "peers") {
      list(msg.list);
      rank(msg.scores || []);
      for (const id in peers.current) if (!msg.list[id]) drop(id);
    }
    if (!local.current || msg.from === self.current) return;
    if (msg.kind === "call") {
      drop(msg.from);
      if (msg.enabled) {
        const pc = connect(msg.from);
        await pc.setLocalDescription(await pc.createOffer());
        send("signal", { description: pc.localDescription }, msg.from);
      }
    }
    if (msg.kind === "signal" && msg.value) {
      const pc = connect(msg.from),
        { description, candidate } = msg.value;
      if (description) {
        if (
          description.type === "offer" &&
          pc.signalingState !== "stable" &&
          self.current < msg.from
        )
          return;
        await pc.setRemoteDescription(description);
        if (description.type === "offer") {
          await pc.setLocalDescription(await pc.createAnswer());
          send("signal", { description: pc.localDescription }, msg.from);
        }
      } else if (candidate) await pc.addIceCandidate(candidate);
    }
  }
  useEffect(() => {
    const url = new URL(
      api.defaults.baseURL + "/rooms/" + encodeURIComponent(room) + "/live",
      location.href,
    );
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(url);
    socket.current = ws;
    ws.onopen = async () => {
      try {
        const token = await auth?.currentUser?.getIdToken();
        if (token && ws.readyState === 1) ws.send(token);
        else ws.close();
      } catch {
        ws.close();
      }
    };
    let pending = Promise.resolve();
    ws.onmessage = (e) => {
      pending = pending
        .then(async () => {
          if (socket.current === ws) await incoming(JSON.parse(e.data));
        })
        .catch(() => set("Peer connection failed. Rejoin the call."));
    };
    ws.onclose = () => {
      end();
      self.current = "";
      list({});
      showCalls({});
      set("Disconnected");
    };
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => {
      clearInterval(timer);
      ws.onclose = null;
      end();
      socket.current = null;
      ws.close();
    };
  }, [room, reconnect]);
  async function join(kind: string) {
    const ws = socket.current;
    const previous = local.current;
    stopTest();
    const media =
      kind === "screen"
        ? await navigator.mediaDevices.getDisplayMedia({ video: true })
        : await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: kind === "video",
          });
    if (
      previous !== local.current ||
      ws !== socket.current ||
      socket.current?.readyState !== 1
    ) {
      media.getTracks().forEach((t) => t.stop());
      return;
    }
    if (kind === "screen" && local.current?.getAudioTracks()[0]) {
      media.addTrack(local.current.getAudioTracks()[0].clone());
    }
    const wasMuted = previous ? !previous.getAudioTracks()[0]?.enabled : silent;
    end();
    media.getAudioTracks().forEach((t) => (t.enabled = !wasMuted));
    setStart(start || Date.now());
    mute(media.getAudioTracks()[0]?.enabled === false);
    change(kind);
    cam(kind !== "audio");
    local.current = media;
    preview(media);
    media
      .getTracks()
      .forEach(
        (t) =>
          (t.onended =
            kind === "screen" && t.kind === "video" ? stopSharing : end),
      );
    send("call", true);
  }
  function stopSharing() {
    const mic = local.current?.getAudioTracks()[0];
    if (!mic || mic.readyState !== "live") {
      end();
      return;
    }
    const audio = new MediaStream([mic.clone()]);
    const keepMuted = !mic.enabled;
    local.current?.getTracks().forEach((t) => t.stop());
    Object.keys(peers.current).forEach(drop);
    send("call", false);
    local.current = audio;
    audio.getTracks()[0].onended = end;
    preview(audio);
    cam(false);
    mute(keepMuted);
    change("audio");
    send("call", true);
  }
  const left = Math.max(0, Math.ceil((state.end || 0) - time / 1000));
  return (
    <>
      <section ref={stage} className="call-stage">
        <header>
          <div>
            <small>
              {owner ? "HOST" : "STUDENT"} ·{" "}
              {mine
                ? "IN CALL " +
                  new Date(Math.max(0, time - start))
                    .toISOString()
                    .slice(11, 19)
                : "STUDY ROOM"}
            </small>
            <h3>
              {status} · {Object.keys(calls).length} in call
            </h3>
          </div>
          <div className="actions">
            <button
              onClick={() =>
                document.fullscreenElement
                  ? document.exitFullscreen()
                  : stage.current?.requestFullscreen()
              }
            >
              Full screen
            </button>
            <button
              onClick={() =>
                run(
                  async () => {
                    await navigator.clipboard.writeText(
                      location.origin +
                        "/studio?tab=Rooms&room=" +
                        encodeURIComponent(room),
                    );
                  },
                  "Copying…",
                  "Member link copied. New members also need an invite code.",
                )
              }
            >
              Copy room link
            </button>
          </div>
        </header>
        {!mine && (
          <div className="lobby">
            <div>
              {test ? (
                <Video stream={test} local />
              ) : (
                <>
                  <Camera size={42} />
                  <p>Camera preview is off</p>
                </>
              )}
            </div>
            <div>
              <h3>Ready to join?</h3>
              <p>
                Preview your camera privately. Room members can see you only
                after you join with video.
              </p>
              <button
                disabled={!self.current}
                onClick={() =>
                  test ? stopTest() : run(previewDevice, "Starting camera…")
                }
              >
                {test ? "Stop preview" : "Preview camera"}
              </button>
              <label>
                <input
                  type="checkbox"
                  checked={silent}
                  onChange={(e) => setSilent(e.target.checked)}
                />{" "}
                Join muted
              </label>
              {status === "Disconnected" && (
                <button
                  onClick={() => {
                    set("Connecting…");
                    retry(reconnect + 1);
                  }}
                >
                  Reconnect
                </button>
              )}
            </div>
          </div>
        )}
        <div className="meeting-grid">
          <div
            className="videos"
            hidden={!mine}
            style={!mine ? { display: "none" } : undefined}
          >
            {Object.entries(people)
              .filter(([id]) => id === self.current || calls[id])
              .map(([id, name]) => {
                const me = id === self.current,
                  stream = me ? mine : videos[id];
                return (
                  <figure
                    key={id}
                    style={{
                      display:
                        pinned && people[pinned] && pinned !== id
                          ? "none"
                          : undefined,
                    }}
                    onDoubleClick={() => pin(pinned ? "" : id)}
                  >
                    {stream && (!me || camera) && (me || calls[id]?.camera) ? (
                      <Video stream={stream} local={me} />
                    ) : (
                      <>
                        <strong>
                          {String(name).slice(0, 2).toUpperCase()}
                        </strong>
                        {!me && stream && <Video stream={stream} />}
                      </>
                    )}
                    <figcaption>
                      {me ? "You" : name} {calls[id]?.muted ? "· Muted" : ""}{" "}
                      {calls[id]?.hand && "✋"}{" "}
                      {calls[id]?.presenting ? "· Presenting" : ""}
                    </figcaption>
                    {reaction[id]?.until > time && (
                      <span className="reaction">{reaction[id].value}</span>
                    )}
                    <button
                      style={{
                        position: "absolute",
                        right: 10,
                        top: 10,
                        padding: "5px 9px",
                      }}
                      onClick={() => pin(pinned ? "" : id)}
                    >
                      {pinned ? "Gallery" : "Pin"}
                    </button>
                  </figure>
                );
              })}
          </div>
          {panel && (
            <div className="meeting-panel">
              <button style={{ float: "right" }} onClick={() => openPanel("")}>
                Close
              </button>
              {panel === "Chat" ? (
                <>
                  {" "}
                  <h3>Group chat</h3>
                  <div ref={chatLog} className="scroll-list">
                    {state.chat?.map((m: Row, i: number) => (
                      <div className="study-row" key={i}>
                        <b>{m.name}</b>
                        <p>{m.text}</p>
                      </div>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      send("chat", text);
                      write("");
                    }}
                  >
                    <input
                      required
                      maxLength={1500}
                      placeholder="Ask classmates a question"
                      value={text}
                      onChange={(e) => write(e.target.value)}
                    />
                    <button>Send</button>
                  </form>
                  {owner && (
                    <button
                      onClick={() => {
                        if (confirm("Clear the room chat for everyone?"))
                          send("moderate", true);
                      }}
                    >
                      Clear chat
                    </button>
                  )}
                </>
              ) : panel === "People" ? (
                <>
                  <h3>Participants</h3>
                  {Object.entries(people).map(([id, name]) => (
                    <div key={id} className="study-row">
                      <b>
                        {name}
                        {id === self.current ? " (you)" : ""}
                      </b>
                      <p>
                        {!calls[id]
                          ? "In room"
                          : calls[id].presenting
                            ? "Sharing screen"
                            : calls[id].camera
                              ? "Video"
                              : "Audio"}{" "}
                        {calls[id]?.muted && "· Muted"}{" "}
                        {calls[id]?.hand && "✋"}
                      </p>
                      {owner &&
                        id !== self.current &&
                        calls[id] &&
                        !calls[id].muted && (
                          <button
                            onClick={() => send("request_mute", true, id)}
                          >
                            Mute participant
                          </button>
                        )}
                    </div>
                  ))}
                </>
              ) : (
                <div className="actions">
                  {["👏", "👍", "💡", "❤️"].map((x) => (
                    <button
                      key={x}
                      onClick={() => {
                        send("reaction", x);
                        openPanel("");
                      }}
                    >
                      {x}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        <div className="actions meeting-controls">
          {mine ? (
            <>
              {mine.getAudioTracks().length > 0 && (
                <button
                  onClick={() => {
                    mine.getAudioTracks().forEach((t) => (t.enabled = muted));
                    mute(!muted);
                  }}
                >
                  {muted ? <MicOff /> : <Mic />}
                  {muted ? "Unmute" : "Mute"}
                </button>
              )}
              {mode === "video" && (
                <button
                  onClick={() => {
                    mine.getVideoTracks().forEach((t) => (t.enabled = !camera));
                    cam(!camera);
                  }}
                >
                  {camera ? <Camera /> : <VideoOff />}
                  {camera ? "Camera off" : "Camera on"}
                </button>
              )}
              {mode !== "video" && (
                <button onClick={() => run(() => join("video"))}>
                  Join with video
                </button>
              )}
              {mode === "screen" && (
                <button onClick={stopSharing}>
                  {mine.getAudioTracks().length
                    ? "Stop sharing"
                    : "Stop sharing & leave"}
                </button>
              )}
              {mode !== "screen" && (
                <button onClick={() => run(() => join("screen"))}>
                  <MonitorUp />
                  Share screen
                </button>
              )}
              <button
                onClick={() => {
                  hand(!raised);
                }}
              >
                <Hand />
                {raised ? "Lower hand" : "Raise hand"}
              </button>
              <button className="leave" onClick={end}>
                <PhoneOff /> Leave call
              </button>
            </>
          ) : (
            <>
              <button
                disabled={!self.current}
                className="primary"
                onClick={() => run(() => join("video"), "Connecting camera…")}
              >
                Join with video
              </button>
              <button
                disabled={!self.current}
                onClick={() => run(() => join("audio"))}
              >
                Audio only
              </button>
              <button
                disabled={!self.current}
                onClick={() => run(() => join("screen"))}
              >
                Share screen
              </button>
            </>
          )}
          <button onClick={() => openPanel(panel === "Chat" ? "" : "Chat")}>
            <MessageSquare />
            Chat
          </button>
          <button onClick={() => openPanel(panel === "People" ? "" : "People")}>
            <Users />
            People ({Object.keys(people).length})
          </button>
          {mine && (
            <button onClick={() => openPanel(panel === "React" ? "" : "React")}>
              <Smile />
              React
            </button>
          )}
        </div>
        <small>
          Preview stays private. Sharing replaces your camera and keeps an
          active microphone. Double-click a tile to pin it.
        </small>
        {feedback}
      </section>
      <section>
        <header>
          <h3>
            Group focus · {Math.floor(left / 60)}:
            {String(left % 60).padStart(2, "0")}
          </h3>
          <div className="actions">
            <button onClick={() => send("timer", 25)}>25 min focus</button>
            <button onClick={() => send("timer", 5)}>5 min break</button>
            <button onClick={() => send("timer", 0)}>Reset timer</button>
          </div>
        </header>
      </section>
      <div className="lab-grid">
        <section>
          <h3>Shared notes</h3>
          <textarea
            maxLength={12000}
            value={notes}
            onChange={(e) => {
              dirtyRef.current = true;
              mark(true);
              edit(e.target.value);
            }}
          />
          <button
            disabled={!dirty}
            onClick={() => {
              send("notes", notes);
              mark(false);
              dirtyRef.current = false;
            }}
          >
            Publish notes
          </button>
          <label>
            Study question
            <input
              placeholder="Ask the tutor about group notes"
              value={prompt}
              onChange={(e) => ask(e.target.value)}
            />
          </label>
          <button
            disabled={!prompt}
            onClick={() =>
              run(async () => {
                const reply = await request("/tutor/chat", "post", {
                  message:
                    prompt.slice(0, 1000) +
                    "\nStudy notes: " +
                    (state.notes || "").slice(0, 2800),
                  use_rag: false,
                });
                if (reply?.answer) send("chat", "Tutor · " + reply.answer);
              })
            }
          >
            Ask AI and share reply
          </button>
        </section>
        <section>
          <h3>Collaborative whiteboard</h3>
          <Board
            lines={state.lines || []}
            add={(v) => send("line", v)}
            clear={owner ? () => send("clear", true) : undefined}
          />
          <h3>Live question</h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget),
                options = String(form.get("options"))
                  .split("|")
                  .map((x) => x.trim())
                  .filter(Boolean),
                correct = Number(form.get("correct") || 0) - 1;
              if (
                options.length < 2 ||
                options.length > 5 ||
                correct >= options.length
              )
                return alert(
                  "Enter 2–5 choices separated by | and a valid answer number.",
                );
              send("poll", {
                question: form.get("question"),
                options,
                correct,
              });
            }}
          >
            <input required name="question" placeholder="Quiz question" />
            <input
              required
              name="options"
              placeholder="Choice A | Choice B | Choice C"
            />
            {owner && (
              <label>
                Correct choice (leave blank for a poll)
                <input type="number" min={1} max={5} name="correct" />
              </label>
            )}
            <button>Launch question</button>
          </form>
          {state.poll && (
            <>
              <h3>{state.poll.question}</h3>
              {state.poll.options.map((o: string, i: number) => (
                <button
                  key={i}
                  disabled={state.poll.answer != null}
                  aria-pressed={state.poll.votes[self.current] === i}
                  onClick={() => send("vote", i)}
                >
                  {o} ·{" "}
                  {
                    Object.values(state.poll.votes).filter((n) => n === i)
                      .length
                  }{" "}
                  votes {state.poll.answer === i ? "✓ Correct" : ""}
                </button>
              ))}
              {owner && state.poll.quiz && state.poll.answer == null && (
                <button onClick={() => send("reveal", true)}>
                  Reveal answer
                </button>
              )}
            </>
          )}
        </section>
        <section>
          <h3>Shared reading</h3>
          <p>
            Share a saved highlight with everyone in this room. The full
            document stays private.
          </p>
          <label>
            Highlight
            <select value={selected} onChange={(e) => choose(e.target.value)}>
              <option value="">Choose a highlight</option>
              {highlights.map((a, i) => (
                <option value={i} key={i}>
                  {a.text.slice(0, 70)}
                </option>
              ))}
            </select>
          </label>
          <div className="actions">
            <Link to="/studio?tab=Documents">Open reading desk</Link>
            <button
              disabled={!highlights[+selected] || !selected}
              onClick={() => {
                const a = highlights[+selected],
                  source =
                    materials.data?.items.find(
                      (m: Row) => a.doc === m.kind + ":" + m.id,
                    )?.name || "Document";
                if (
                  confirm(
                    "Share this document title and highlighted passage with the entire room? This replaces the current discussion.",
                  )
                )
                  send("excerpt", {
                    text: a.text,
                    source: source + " · Page " + a.page,
                  });
              }}
            >
              Share excerpt
            </button>
          </div>
          {state.excerpt && (
            <>
              <small>
                {state.excerpt.by} · {state.excerpt.source}
              </small>
              <div className="source-text">{state.excerpt.text}</div>
              {state.excerpt.comments.map((c: Row, i: number) => (
                <p key={i}>
                  <b>{c.name}</b> · {c.text}
                </p>
              ))}
              <form
                className="actions"
                onSubmit={(e) => {
                  e.preventDefault();
                  send("comment", new FormData(e.currentTarget).get("comment"));
                  e.currentTarget.reset();
                }}
              >
                <input
                  name="comment"
                  maxLength={700}
                  placeholder="Annotate this passage"
                  required
                />
                <button>Discuss</button>
              </form>
              {owner && (
                <button onClick={() => send("unshare", true)}>
                  Remove passage
                </button>
              )}
            </>
          )}
        </section>
        <section>
          <h3>Room leaderboard</h3>
          <p>
            Share your review and exam XP with this room until you disconnect.
          </p>
          <button
            onClick={() => {
              send("leaderboard", !sharing);
              share(!sharing);
            }}
          >
            {sharing ? "Hide my XP" : "Show my XP"}
          </button>
          {points.map((r, i) => (
            <div className="study-row" key={i}>
              <b>
                {i + 1}. {r.name}
              </b>{" "}
              · {r.xp} XP
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
export default function Room({ initial }: { initial: string }) {
  const rooms = useData("/rooms");
  const [room, choose] = useState(initial);
  return (
    <>
      <section>
        <label>
          Study room
          <select value={room} onChange={(e) => choose(e.target.value)}>
            <option value="">Choose a room</option>
            {rooms.data?.items.map((x: Row) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <Link to="/rooms">Create, join or invite classmates →</Link>
      </section>
      {room && <Live key={room} room={room} />}
    </>
  );
}
