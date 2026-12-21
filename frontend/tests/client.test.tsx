import { describe, it, expect, vi, afterEach } from "vitest";
import { renderToStaticMarkup as render } from "react-dom/server";
import { api, request } from "../src/services/api";
import { resolveJob } from "../src/hooks/useJob";
import { contracts } from "../src/services/contracts";
import { pages } from "../src/app/router";
import { Fields, defaults } from "../src/components/forms/Fields";
import { Result } from "../src/components/ui/Result";
import MapView from "../src/pages/concept-maps";
import Login from "../src/pages/auth";
import schema from "../openapi.json";
const auth = vi.hoisted(() => ({
  currentUser: { getIdToken: vi.fn(async () => "test-token") },
}));
vi.mock("../src/services/auth", () => ({ auth }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
describe("OpenAPI bindings", () => {
  for (const page of pages)
    it(page.id, () => {
      for (const key of Object.values(page.actions)) {
        const op = contracts[key];
        expect(schema.paths["/api/v1" + op.route]).toHaveProperty(op.method);
        if (op.body)
          expect(
            render(
              <Fields
                name={op.body}
                data={defaults(op.body)}
                update={() => {}}
              />,
            ),
          ).toContain("fields");
      }
    });
});
it("shows login controls", () =>
  expect(render(<Login />)).toContain("Continue with Google"));
it("rejects unauthenticated requests before transport", async () => {
  const user = auth.currentUser;
  try {
    auth.currentUser = null;
    await expect(request("/users/profile")).rejects.toThrow("Sign in");
  } finally {
    auth.currentUser = user;
  }
});
it("retries one 401 with forced token refresh", async () => {
  let n = 0;
  api.defaults.adapter = async (config) => {
    expect(config.headers.Authorization).toBe("Bearer test-token");
    if (!n++) throw { config, response: { status: 401 } };
    return { data: { success: true, data: { uid: "test" } } };
  };
  expect(await request("/auth/me")).toEqual({ uid: "test" });
  expect(auth.currentUser.getIdToken).toHaveBeenCalledWith(true);
});
it("preserves file data", async () => {
  const form = new FormData();
  form.append(
    "file",
    new Blob(["%PDF-"], { type: "application/pdf" }),
    "test.pdf",
  );
  api.defaults.adapter = async (c) => {
    expect(c.data.get("file").name).toBe("test.pdf");
    return { data: { success: true, data: null } };
  };
  await request("/notes/upload", "post", form);
});
it("downloads a PDF blob", async () => {
  vi.useFakeTimers();
  const click = vi.fn();
  vi.stubGlobal("document", { createElement: () => ({ click }) });
  api.defaults.adapter = async () => ({
    data: new Blob(["%PDF-"], { type: "application/pdf" }),
  });
  await request("/portfolio/export");
  expect(click).toHaveBeenCalledOnce();
  await vi.runAllTimersAsync();
});
it.each(["completed", "failed"])("polls only until %s", async (status) => {
  vi.useFakeTimers();
  const states = ["pending", "running", status];
  api.defaults.adapter = async () => ({
    data: {
      success: true,
      data: { status: states.shift(), error: "failed", result: 42 },
    },
  });
  const result = resolveJob(
    { job_id: "id" },
    new AbortController().signal,
    () => {},
  ).catch((e) => e.message);
  await vi.advanceTimersByTimeAsync(7000);
  expect(await result).toBe(status === "completed" ? 42 : "failed");
  expect(states).toHaveLength(0);
});
it("keeps synchronous results", async () =>
  expect(
    await resolveJob({ id: "x" }, new AbortController().signal, vi.fn()),
  ).toEqual({ id: "x" }));
it("renders tutor decisions", () =>
  expect(
    render(<Result value={{ allowed: false, category: "AMBIGUOUS" }} />),
  ).toContain("More context needed"));
it("renders the concept canvas", () =>
  expect(render(<MapView nodes={[]} edges={[]} />)).toContain("react-flow"));
it("builds weekly availability", () =>
  expect(defaults("SemesterGenerateRequest").daily_availability).toHaveProperty(
    "sunday",
  ));
it("uses the supported coding languages", () =>
  expect(
    render(<Fields name="CodingSubmitRequest" data={{}} update={() => {}} />),
  ).toContain("cpp"));

import { Answer, validQuiz } from "../src/pages/tutor/Answer";
it("only shows the study message for an unrelated question", () => {
  const html = render(
    <Result
      value={{
        allowed: false,
        category: "NON_EDUCATIONAL",
        status: "BLOCK",
        answer: "Please ask me something related to your studies.",
        sources: [],
        found_in_documents: false,
        conversation_id: "private-ref",
      }}
    />,
  );
  expect(html).toContain("Please ask me something related to your studies.");
  expect(html).not.toMatch(
    /BLOCK|NON_EDUCATIONAL|Allowed|false|private-ref|Sources|Nothing here|Conversation id/,
  );
});
it("uses file names for citations and formats math", () => {
  const html = render(
    <Answer
      documents={[{ id: "docKey", name: "Algebra.pdf" }]}
      value={{
        allowed: true,
        category: "EDUCATIONAL",
        answer: "$x^2$",
        sources: [{ document_id: "docKey", page_number: 2, excerpt: "Sample" }],
      }}
    />,
  );
  expect(html).toContain("katex");
  expect(html).toContain("Algebra.pdf · Page 2");
  expect(html).not.toMatch(/docKey|EDUCATIONAL/);
});
it("rejects incomplete quizzes", () => {
  expect(
    validQuiz({
      topic: "Algebra",
      questions: [
        {
          question: "2+2?",
          options: ["A) 3", "B) 4"],
          correct_answer: "C",
          explanation: "",
        },
      ],
    }),
  ).toBe(false);
});
it("hides private storage and model fields", () => {
  for (const value of [
    {
      title: "Reading",
      status: "uploaded",
      filename: "Reading.pdf",
      storage_path: "private-path",
      sha256: "private-hash",
      injections_removed: 1,
    },
    { predicted_score: 82, selected_model: "private-model" },
    {
      display_name: "Sam",
      owner_id: "private-user",
      uid: "private-uid",
      unrecognized: "private-field",
    },
  ]) {
    expect(render(<Result value={value} />)).not.toMatch(
      /private-|injections|Sha256/,
    );
  }
});
it("keeps raw response details out of error messages", async () => {
  api.defaults.adapter = async () => {
    throw {
      response: {
        status: 422,
        data: {
          message: "Request validation failed",
          error: {
            details: [
              { field: "start_date", issue: "Enter a date", input: "hidden" },
            ],
          },
        },
      },
    };
  };
  await expect(request("/semester/generate", "post", {})).rejects.toThrow(
    /^Start date — Enter a date$/,
  );
});
