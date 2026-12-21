import type { Page } from "../../app/router";
export default {
  id: "semester",
  title: "Semester planner",
  url: "/semester/current",
  actions: {
    "Generate plan": "post /semester/generate",
    Reschedule: "post /semester/reschedule",
  },
} satisfies Page;
