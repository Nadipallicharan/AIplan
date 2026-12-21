import { createServer } from "vite";
import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5192 },
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({
    viewport: { width: 800, height: 480 },
    reducedMotion: "reduce",
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.evaluate(async () => {
    const { studio } = await import("/src/components/scene/studio.ts");
    const mount = document.createElement("div");
    document.body.replaceChildren(mount);
    mount.style.cssText = "width:800px;height:480px";
    studio(mount);
    mount.querySelector("canvas").style.cssText = "width:100%;height:100%";
  });
  await mkdir("public", { recursive: true });
  await page.screenshot({ path: "public/companion.png", omitBackground: true });
} finally {
  await browser?.close();
  await server.close();
}
