import { spawn } from "node:child_process";
import { createServer } from "vite";
import { chromium } from "playwright-core";
const backend = spawn(
  ".venv/Scripts/python.exe",
  [
    "-c",
    `
from app.tests.conftest import FakeFirebaseAuthManager,FakeSupabaseManager,get_supabase_manager,get_firebase_manager
from app.api.v1.live import router,StudyRoomRepository,RoomMemberRepository
from fastapi import FastAPI
import uvicorn
db=FakeSupabaseManager()
StudyRoomRepository(db).create({"owner_id":"alice"},doc_id="meeting")
for uid in ("alice","bob"): RoomMemberRepository(db).upsert_membership("meeting",uid,{})
from app.core.config import get_settings
get_settings().cors_origins="http://127.0.0.1:5196"
app=FastAPI()
app.dependency_overrides[get_supabase_manager]=lambda:db
app.dependency_overrides[get_firebase_manager]=FakeFirebaseAuthManager
app.include_router(router,prefix="/api/v1")
uvicorn.run(app,host="127.0.0.1",port=8317,log_level="warning")
`,
  ],
  {
    cwd: "../backend",
    windowsHide: true,
    env: { ...process.env, CORS_ORIGINS: "http://127.0.0.1:5196" },
    stdio: "inherit",
  },
);
let browser, server;
try {
  server = await createServer({
    cacheDir: "node_modules/.vite-meeting",
    server: { host: "127.0.0.1", port: 5196, strictPort: true },
    plugins: [
      {
        name: "test-auth",
        configureServer(server) {
          server.middlewares.use("/meeting.html", (req, res) => {
            res.setHeader("Content-Type", "text/html");
            res.end(
              '<!doctype html><div id="root" class="app"></div><script type="module" src="/tests/studio.tsx"></script>',
            );
          });
        },
        enforce: "pre",
        load(id) {
          if (
            id
              .replaceAll(String.fromCharCode(92), "/")
              .endsWith("/services/auth.ts")
          )
            return 'export const auth={currentUser:{uid:location.search.slice(1),getIdToken:async()=>"token-"+location.search.slice(1)}}';
        },
      },
    ],
  });
  await server.listen();
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch("http://127.0.0.1:8317/openapi.json")).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  browser = await chromium.launch({
    channel: "chrome",
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      "--autoplay-policy=no-user-gesture-required",
    ],
  });
  async function join(name) {
    const p = await browser.newPage();
    p.on("pageerror", (e) => console.error(e.message));
    p.setDefaultTimeout(10000);
    await p.goto("http://127.0.0.1:5196/meeting.html?" + name);
    await p.evaluate(async () => {
      const { api } = await import("/src/services/api.ts");
      api.defaults.baseURL = "http://127.0.0.1:8317/api/v1";
      const { client } = await import("/src/app/providers.tsx");
      client.setQueryData(["/rooms"], {
        items: [{ id: "meeting", name: "Lab" }],
      });
      client.setQueryData(["/studio"], {});
      client.setQueryData(["/studio/materials"], { items: [] });
    });
    await p.getByRole("link", { name: "Study Studio", exact: true }).click();
    await p.locator(".lab-tabs summary").click();
    await p.locator(".lab-tabs").getByText("Rooms", { exact: true }).click();
    await p.locator("select").first().selectOption("meeting");
    await p
      .getByText(/Connected ·/)
      .waitFor()
      .catch(async (e) => {
        console.log((await p.locator(".call-stage").innerText()).slice(0, 160));
        throw e;
      });
    await p.getByText("Preview camera", { exact: true }).click();
    await p.locator(".lobby video").waitFor();
    await p.getByText("Join with video", { exact: true }).click();
    await p
      .getByText("Unmute", { exact: true })
      .click()
      .catch(async (e) => {
        console.log(await p.locator(".call-stage").innerText());
        throw e;
      });
    return p;
  }
  const a = await join("alice"),
    b = await join("bob");
  for (const p of [a, b])
    await p.waitForFunction(() =>
      [...document.querySelectorAll("figure video")].some(
        (v) =>
          !v.muted &&
          v.videoWidth > 0 &&
          v.srcObject.getAudioTracks()[0]?.readyState === "live",
      ),
    );
  await b.getByText("Raise hand", { exact: true }).click();
  await a.locator("figcaption").filter({ hasText: "✋" }).waitFor();
  await a.getByText("People (2)").click();
  await a.getByText("Mute participant").click();
  await b.getByText("Unmute", { exact: true }).waitFor();
  for (const p of [a, b])
    await p.getByText("Leave call", { exact: true }).click();
  console.log(
    "Two-way WebRTC media, participant hand, host mute and leave passed",
  );
} finally {
  await browser?.close();
  await server?.close();
  backend.kill();
}
