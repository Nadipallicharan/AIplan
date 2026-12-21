import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5188 },
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e);
    errors.push(e);
  });
  const url = server.resolvedUrls.local[0];
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 860 });
    await page.goto(url + "semester");
    await page.getByText("Welcome back").waitFor();
    const configured = Boolean(
      server.config.env.VITE_FIREBASE_API_KEY &&
      server.config.env.VITE_FIREBASE_APP_ID,
    );
    for (const name of ["Sign in", "Continue with Google"]) {
      assert.equal(
        await page.getByRole("button", { name, exact: true }).isEnabled(),
        configured,
      );
    }
    assert.equal(await page.locator("aside").count(), 0);
    await page.getByLabel("Switch theme").click();
    await page.getByText("Create account").click();
    await page.getByRole("heading", { name: "Create account" }).waitFor();
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.goto(url + "tests/nav.html");
    const nav = page.locator("aside");
    await nav.waitFor({ state: "attached" });
    assert.equal(await nav.isVisible(), width > 850);
    if (width <= 850) await page.getByLabel("Toggle navigation").click();
    await nav.getByText("Semester planner").click();
    assert.equal(await nav.isVisible(), width > 850);
    await page.locator(".react-flow__node").click();
    await page.locator(".react-flow__controls-zoomout").click();
    await page.locator(".fc-timeGridWeek-button").click();
    await page.locator(".fc-timeGridWeek-view").waitFor();
    console.log("Signed-out route, theme and navigation passed at", width);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
