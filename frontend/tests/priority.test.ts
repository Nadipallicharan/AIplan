import { it, expect } from "vitest";
import { priorities } from "../src/pages/question-papers/Priorities";
it("groups topic spelling variants and weights complete marks", () => {
  const { marks, rows } = priorities(
    [
      { topic: "Motion", marks: 2 },
      { topic: " motion ", marks: 3 },
      { topic: "Light", marks: 10 },
    ],
    60,
  );
  expect(marks).toBe(true);
  expect(rows.map((x) => [x.name, x.time])).toEqual([
    ["Light", 40],
    ["Motion", 20],
  ]);
});
it("falls back to question count when marks are incomplete", () => {
  const { marks, rows } = priorities(
    [
      { topic: "A" },
      { topic: "B", marks: 10 },
      { topic: "A" },
      { topic: "C" },
      { topic: "A" },
      { topic: "D" },
      { topic: "B" },
    ],
    30,
  );
  expect(marks).toBe(false);
  expect(rows[0].name).toBe("A");
  expect(rows.reduce((n, r) => n + r.time, 0)).toBe(30);
});
