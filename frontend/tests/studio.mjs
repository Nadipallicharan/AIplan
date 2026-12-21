import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5190 },
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => {
    console.log(e);
    errors.push(e);
  });
  await page.route("**/tests/nav.html", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><div id="root" class="app"></div><script type="module" src="/tests/studio.tsx"></script>',
    }),
  );
  const url = server.resolvedUrls.local[0];
  await page.goto(url + "tests/nav.html", { timeout: 60000 });
  await page.locator(".companion canvas").waitFor();
  await page.evaluate(() => document.fonts.ready);
  const shot = async (name) => {
    if (process.env.SHOTS)
      await page.screenshot({ path: "node_modules/" + name + ".png" });
  };
  for (const [width, height] of [
    [1440, 676],
    [390, 844],
    [1280, 840],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    await shot("view" + width);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.getByText("Explain a concept").click();
    assert.match(await page.locator("textarea").inputValue(), /example/);
    await page.getByText("Quiz me").click();
    await page.getByLabel("What would you like to practice?").fill("Algebra");
    await page.keyboard.press("Escape");
    await page.getByLabel("Attach file").click();
    await page.getByText("Search all indexed materials").click();
    await page.getByText("Done").click();
    await page.getByText("New chat").click();
    await page.getByLabel("Switch theme").click();
  }
  await page.keyboard.press("Control+k");
  await page.getByLabel("Search pages and actions").fill("syllabus");
  await page.keyboard.press("Enter");
  await page.getByText("Upload file", { exact: true }).first().waitFor();
  await shot("syllabus");
  await page.evaluate(async () => {
    const { client } = await import("/src/app/providers.tsx");
    client.setQueryData(["tutor-state", ""], {
      history: [],
      session: {
        key: "screenshot",
        docs: [],
        subject: "",
        level: "intermediate",
        all: false,
        turns: [
          {
            prompt: "hiii",
            answer: {
              allowed: false,
              status: "BLOCK",
              category: "NON_EDUCATIONAL",
              answer:
                "I'm StudyMind AI, an educational assistant. I can help with academic subjects, programming, examinations, study planning and learning-related questions. Please ask me something related to your studies.",
              sources: [],
              found_in_documents: false,
              conversation_id: "private-reference",
            },
          },
        ],
      },
    });
  });
  await page.getByRole("link", { name: "AI tutor" }).click();
  await page.getByText("Study questions only").waitFor();
  assert.doesNotMatch(
    await page.locator(".feed").innerText(),
    /BLOCK|NON_EDUCATIONAL|private-reference|false|Sources|Conversation id/,
  );
  await shot("response");
  await page.getByLabel("Tutor preferences").click();
  await page.getByLabel("Explanation level").selectOption("advanced");
  await page.getByText("Done").click();
  await page.getByText("New chat").click();
  await page.getByLabel("Chat history").click();
  await page.getByText("hiii").click();
  await page.getByText("Study questions only").waitFor();
  await page.getByLabel("Switch theme").click();
  await page.setViewportSize({ width: 390, height: 760 });
  await shot("response-mobile");
  await page.getByLabel("Toggle navigation").click();
  await page.getByRole("link", { name: "Smart notes" }).click();
  await page.getByText("Upload file", { exact: true }).first().click();
  await page.locator('dialog[open] input[type="file"]').waitFor();
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole("link", { name: "Overview" }).click();
  await page.getByText("Start focus").click();
  await page.keyboard.press("Escape");
  await page.getByText("Emergency exit").click();
  await page.getByText("End session early").click();
  await page.getByLabel("Reset timer").click();
  await page.getByLabel("Collapse sidebar").click();
  await page.getByLabel("Expand sidebar").click();
  await page.getByText("Customize dashboard").click();
  await page.getByLabel("Move up Focus timer").click();
  assert.match(
    await page.locator(".widget-grid section").first().innerText(),
    /Focus timer/,
  );
  await page.evaluate(async () => {
    const { client } = await import("/src/app/providers.tsx");
    client.setQueryData(["/studio"], {
      today: "2027-01-01",
      cards: [
        {
          id: "a",
          front: "Derivative of x?",
          back: "1",
          topic: "Calculus",
          interval: 2,
          due: "2026-01-01",
        },
      ],
    });
    client.setQueryData(["/studio/materials"], { items: [] });
  });
  await page.getByRole("link", { name: "Study Studio", exact: true }).click();
  await page.evaluate(async () => {
    const { api } = await import("/src/services/api.ts");
    api.interceptors.request.clear();
    api.defaults.baseURL = "/tests/mock-api";
  });
  await page.route("**/tests/mock-api/tutor/chat", (route) =>
    route.fulfill({
      json: {
        success: true,
        data: {
          answer: route.request().postDataJSON().conversation_id
            ? "Nice explanation"
            : "Worked example",
          conversation_id: "lesson1",
        },
      },
    }),
  );
  await page.evaluate(() => {
    window.SpeechRecognition = class {
      start() {
        this.onresult({
          results: [[{ transcript: "Recursion calls itself" }]],
        });
      }
      stop() {
        this.onend();
      }
      abort() {}
    };
    window.spoken = [];
    window.speechSynthesis.speak = (u) => window.spoken.push(u.text);
  });
  const voice = page.locator(".voice-coach");
  await voice.getByText("Start speaking").click();
  await voice.getByText("Stop & edit").click();
  assert.equal(
    await voice.locator("textarea").inputValue(),
    "Recursion calls itself",
  );
  await voice.locator("textarea").fill("");
  await voice.getByText("Start speaking").click();
  const feedbackRequest = page.waitForRequest("**/tests/mock-api/tutor/chat");
  await voice.getByText("Stop & get feedback").click();
  assert.match(
    (await feedbackRequest).postDataJSON().message,
    /Recursion calls itself/,
  );
  await voice.getByText("Coach feedback").waitFor();
  assert.deepEqual(await page.evaluate(() => window.spoken), [
    "Worked example",
  ]);
  await voice.getByText("Listen again").click();
  assert.equal(await page.evaluate(() => window.spoken.length), 2);
  await page.getByText("Binary search", { exact: true }).first().click();
  await page.getByText("Worked example").waitFor();
  await page.getByText("Try without notes").click();
  await page.locator(".guided textarea").fill("Halve the search range");
  await page.getByText("Check my understanding").click();
  await page.getByText("Nice explanation").waitFor();
  await page.evaluate(async () => {
    const { client } = await import("/src/app/providers.tsx");
    client.setQueryData(["/concept-maps"], {
      items: [{ id: "graph", title: "Algorithms" }],
    });
  });
  await page.route("**/tests/mock-api/concept-maps/graph", (r) =>
    r.fulfill({
      json: {
        success: true,
        data: {
          id: "graph",
          nodes: [
            { id: "a", label: "Sorting" },
            { id: "b", label: "Merge sort" },
          ],
          edges: [{ source: "a", target: "b", label: "includes" }],
        },
      },
    }),
  );
  await page.getByRole("link", { name: "Concept maps", exact: true }).click();
  await page
    .getByRole("button", { name: "Explore", exact: true })
    .first()
    .click();
  for (const label of ["Merge sort", "Sorting"]) {
    const sent = page.waitForRequest("**/tests/mock-api/tutor/chat");
    await page
      .locator(".react-flow__node")
      .getByText(label, { exact: true })
      .click();
    const prompt = (await sent).postDataJSON().message;
    assert(prompt.includes("lesson on " + label + "."));
    assert(prompt.includes("Sorting includes Merge sort"));
    await page.locator(".map-info").getByText("Worked example").waitFor();
  }
  await page.getByRole("link", { name: "Study Studio", exact: true }).click();
  await page
    .locator(".lab-tabs")
    .getByText("Study plan", { exact: true })
    .click();
  await page.getByLabel("Classes held").fill("20");
  await page.getByLabel("Attended").fill("12");
  await page.getByText("60% · Attend the next 12 classes").waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("agent");
  await page.route("**/tests/mock-api/coding/practice", (r) =>
    r.fulfill({
      json: {
        success: true,
        data: {
          items: ["placement", "college"].map((track, i) => ({
            id: "lab-" + i,
            track,
            title: i ? "Prime number test" : "Matching badges",
            topic: i ? "Functions" : "Hash maps",
            description: "Code this exercise",
            minutes: 15,
            important: !!i,
            marks: i ? 5 : null,
            difficulty: "Easy",
            examples: [{ input: "1", output: "2" }],
          })),
          progress: { "lab-0": { best: 100, attempts: 1 } },
        },
      },
    }),
  );
  for (const name of [
    "Agent",
    "Flashcards",
    "Exam",
    "Documents",
    "Insights",
    "Focus",
    "Rooms",
    "Career",
    "Whiteboard",
    "Code",
  ]) {
    const label = name === "Agent" ? "Study plan" : name;
    if (["Code", "Career", "Rooms", "Insights", "Whiteboard"].includes(name))
      await page.locator(".lab-tabs summary").click();
    await page
      .locator(".lab-tabs")
      .getByText(label, { exact: true })
      .last()
      .click();
    await page
      .locator(".lab-tabs a[aria-current]")
      .filter({ hasText: label })
      .waitFor();
    if (name === "Flashcards") {
      await page.getByText("Flip card").click();
      await page.getByRole("button", { name: "good", exact: true }).waitFor();
    }
    if (name === "Exam") {
      const question = {
        question: "Two plus two?",
        options: ["Four", "Five", "Six", "Seven"],
      };
      let attempts = 0;
      await page.route("**/tests/mock-api/studio/exams", (r) =>
        r.fulfill({
          json: {
            success: true,
            data: {
              id: "sample",
              end: Date.now() / 1000 + 3,
              questions: [question],
            },
          },
        }),
      );
      await page.route("**/tests/mock-api/studio/exams/sample/draft", (r) =>
        r.fulfill({ json: { success: true, data: { saved: true } } }),
      );
      await page.route("**/tests/mock-api/studio/exams/sample", (r) =>
        ++attempts < 3
          ? r.fulfill({ status: 502, json: { success: false } })
          : r.fulfill({
              json: {
                success: true,
                data: {
                  score: 100,
                  topic: "Math",
                  questions: [
                    {
                      ...question,
                      picked: 0,
                      correct_answer: "A",
                      explanation: "Four",
                      passed: true,
                    },
                  ],
                },
              },
            }),
      );
      await page.getByLabel("Subject or topic").fill("Math");
      await page.getByText("Generate & start").click();
      await page.getByText("Four", { exact: true }).click();
      await page.getByText(/Answers saved/).waitFor();
      await page.getByText("Retry submission").click();
      await page.getByText("100% · Math").waitFor();
      await page.getByText("New exam").click();
    }
    if (name === "Focus") await page.getByText("Forest").click();
    if (name === "Documents") await page.getByText("Saved answers").waitFor();
    if (name === "Whiteboard") {
      const b = await page.locator(".board").boundingBox();
      await page.mouse.move(b.x + 30, b.y + 30);
      await page.mouse.down();
      await page.mouse.move(b.x + 75, b.y + 60);
      await page.mouse.up();
      await page.getByText("Undo stroke").click();
    }
    if (name === "Code") {
      await page
        .locator('.problem-row[data-solved="true"]')
        .getByText("Matching badges")
        .waitFor();
      await page.getByText("Matching badges", { exact: true }).click();
      await page.getByText("Problems", { exact: true }).click();
      await page.getByText("College exams", { exact: true }).click();
      await page.getByText("Prime number test", { exact: true }).waitFor();
      await page.getByLabel("Marks", { exact: true }).selectOption("priority");
      await page.getByLabel("Save Prime number test").click();
      await page.getByLabel("Progress", { exact: true }).selectOption("Saved");
      await page.getByText(/45 min · 1 tasks?/).click();
      await page.getByText("End round").click();
      await page.getByText("Placements", { exact: true }).click();
      await page.getByText("Free compiler", { exact: true }).click();
      await page.getByLabel("Language", { exact: true }).selectOption("cpp");
      await page.locator(".monaco-editor").first().waitFor({ timeout: 18000 });
    }
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 820 });
      await page.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          ),
      );
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      assert(overflow <= 1, name + " overflows " + width + " by " + overflow);
      if (width === 390 && name === "Agent") await shot("agent-mobile");
    }
  }
  await page.evaluate(async () => {
    const { client } = await import("/src/app/providers.tsx");
    const { api } = await import("/src/services/api.ts");
    api.interceptors.request.clear();
    api.defaults.baseURL = "/tests/mock-api";
    const date = new Date().toLocaleDateString("sv-SE");
    const common = {
      scheduled_date: date,
      duration_minutes: 40,
      status: "scheduled",
    };
    client.setQueryData(["/semester/current"], {
      plan: {
        id: "p",
        title: "Computer science",
        start_date: date,
        end_date: date,
      },
      sessions: [
        {
          ...common,
          id: "one",
          subject: "Computer science",
          topic: "Binary search",
          session_type: "study",
          start_time: "14:00",
          end_time: "14:40",
        },
        {
          ...common,
          id: "two",
          subject: "Covered Topics",
          topic: "Weekly Revision & Self-Assessment",
          session_type: "revision",
          start_time: "15:00",
          end_time: "15:40",
        },
      ],
    });
  });
  await page.getByRole("link", { name: "Semester planner" }).click();
  await page.getByText("Recall and self-test · Binary search").waitFor();
  assert.doesNotMatch(
    await page.locator(".week-plan").innerText(),
    /Covered Topics/,
  );
  await shot("planner");
  await page.evaluate(async () => {
    const { client } = await import("/src/app/providers.tsx");
    client.setQueryData(["/semester/current"], {
      plan: {
        id: "old",
        title: "Semester",
        config: {
          start_date: "2026-12-21",
          end_date: "2027-02-20",
          subjects: [{ name: "Physics" }],
        },
      },
      sessions: [],
    });
  });
  await page.getByText("Rebuild from saved settings").click();
  assert.equal(await page.locator(".today-plan").count(), 0);
  const end = page.locator("dialog input[type=date]").nth(1);
  assert.equal(await end.inputValue(), "2027-02-20");
  for (const date of ["2026-02-20", "2027-12-22"]) {
    await end.fill(date);
    assert.equal(await end.evaluate((el) => el.validity.valid), false);
    await page.locator("dialog small[role=alert]").waitFor();
  }
  await end.fill("2027-02-20");
  assert.equal(await end.evaluate((el) => el.validity.valid), true);
  await page.locator("dialog[open] button[aria-label=Close]").click();
  await page.setViewportSize({ width: 390, height: 820 });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.setViewportSize({ width: 1280, height: 820 });
  await page.route("**/tests/mock-api/tutor/stream", (route) =>
    route.fulfill({
      contentType: "application/x-ndjson",
      body:
        JSON.stringify({ delta: "Artificial " }) +
        "\n" +
        JSON.stringify({
          result: {
            answer: "Artificial intelligence studies intelligent systems.",
            allowed: true,
            category: "EDUCATIONAL",
            sources: [],
          },
        }) +
        "\n",
    }),
  );
  await page.getByRole("link", { name: "AI tutor" }).click();
  await page.getByText("New chat").click();
  await page.getByLabel("Ask your tutor").fill("WHAT IS AI");
  await page.getByLabel("Send message").click();
  await page
    .getByText("Artificial intelligence studies intelligent systems.")
    .waitFor();
  assert.doesNotMatch(
    await page.locator(".feed").innerText(),
    /No matching record|EDUCATIONAL|conversation_id/,
  );
  await page.evaluate(async () => {
    const { client } = await import("/src/app/providers.tsx");
    client.setQueryData(["/coding/history"], { items: [] });
    client.setQueryData(["/portfolio"], {
      headline: "Software student",
      projects: [{ id: "1", title: "Study app", technologies: ["React"] }],
      skills: ["Python"],
      certificates: [],
    });
    client.setQueryData(["/partners/recommendations"], {
      items: [
        {
          partner: {
            display_name: "Lin",
            subjects: ["Physics"],
            strengths: ["Algebra"],
            user_id: "lin",
          },
          match_score: 85,
        },
      ],
    });
    client.setQueryData(["/studio/connections"], { items: [] });
  });
  await page.route("**/tests/mock-api/studio/daily", (r) =>
    r.fulfill({
      json: {
        success: true,
        data: {
          day: "2027-01-01",
          goal: "TCS Prime",
          generated: true,
          items: ["Prefix sums", "Distinct values"].map((title, i) => ({
            id: String(i + 1),
            title,
            description: "Read the sequence",
            examples: [{ input: "1 2", output: "3" }],
          })),
        },
      },
    }),
  );
  await page.getByRole("link", { name: "Coding lab" }).click();
  await page.getByText("Prefix sums").click();
  await page.getByText("Read the sequence").waitFor();
  await page.getByRole("button", { name: "AI walkthrough" }).click();
  await page.locator(".coach-answer").getByText("Worked example").waitFor();
  await page.getByText("Insert starter code").click();
  await page.route("**/tests/mock-api/studio/run", (r) =>
    r.fulfill({
      json: {
        success: true,
        data: {
          status: { id: 6, description: "Compilation error" },
          compile_output: "Missing token on line 2",
        },
      },
    }),
  );
  await page.getByRole("button", { name: "Run on Wandbox" }).click();
  const debugging = page.waitForRequest("**/tests/mock-api/tutor/chat");
  await page.getByRole("button", { name: "Explain error with AI" }).click();
  const prompt = (await debugging).postDataJSON().message;
  if (
    !prompt.includes("Missing token on line 2") ||
    !prompt.includes("Read the sequence") ||
    !prompt.includes("Main file")
  )
    throw Error("Missing compiler context");
  await page.locator(".coach-answer").getByText("Worked example").waitFor();
  await page.getByRole("link", { name: "Study partners" }).click();
  await page.getByText("Invite to study").waitFor();
  await page.getByRole("link", { name: "Portfolio" }).click();
  await page.getByText("Study app").waitFor();
  await page.getByPlaceholder("Filter by skill or title").fill("zzz");
  await page.getByText("Study app").waitFor({ state: "hidden" });
  let upload = "";
  await page.route("**/tests/mock-api/question-papers/upload", (r) => {
    upload = r.request().postDataBuffer().toString();
    return r.fulfill({
      json: {
        success: true,
        data: { id: "paper", filename: "test.pdf", status: "uploaded" },
      },
    });
  });
  await page.route("**/tests/mock-api/question-papers/analyze", (r) =>
    r.fulfill({
      json: {
        success: true,
        data: {
          paper_id: "paper",
          unit_distribution: {},
          total_questions: 2,
          subject: "Physics",
          questions: [
            { topic: "Gravity", text: "Define gravity", marks: 3 },
            { topic: "Motion", text: "Explain motion", marks: 7 },
          ],
        },
      },
    }),
  );
  await page.getByRole("link", { name: "Question papers" }).click();
  await page.getByText("Upload & analyze", { exact: true }).first().click();
  const photos = await page.evaluate(() =>
    ["Define gravity", "Explain motion"].map((t) => {
      const c = document.createElement("canvas");
      c.width = 650;
      c.height = 150;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, 650, 150);
      ctx.fillStyle = "black";
      ctx.font = "50px Arial";
      ctx.fillText(t, 30, 85);
      return c.toDataURL().split(",")[1];
    }),
  );
  const files = photos.map((v, i) => ({
    name: i + ".png",
    mimeType: "image/png",
    buffer: Buffer.from(v, "base64"),
  }));
  const picker = page.getByLabel("Select paper pages");
  await picker.setInputFiles(files);
  await page.getByLabel("Remove page 2").click();
  await picker.setInputFiles(files[1]);
  await page.getByLabel("Move page 2 up").click();
  await page
    .locator("dialog[open]")
    .getByText("Upload & analyze", { exact: true })
    .click();
  await page.getByText("What to study first").waitFor();
  assert.match(upload, /Explain motion[\s\S]+Define gravity/i);
  assert.match(
    await page.locator(".paper-priority").first().innerText(),
    /42 min[\s\S]*Motion/i,
  );
  await page.getByLabel("Available study time").selectOption("120");
  assert.match(
    await page.locator(".paper-priority").first().innerText(),
    /84 min/i,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Tutor composer, documents, preferences, quiz and page search OK",
  );
} finally {
  await browser?.close();
  await server.close();
}
