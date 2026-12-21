import type { Page } from "../../app/router";
export default {
  id: "coding",
  title: "Coding lab",
  url: "/coding/history",
  actions: {
    "New challenge": "post /coding/generate",
    "Run tests": "post /coding/submit",
    "Explain code": "post /coding/explain",
  },
} satisfies Page;
