import type { Page } from "../../app/router";
export default {
  id: "question-papers",
  title: "Question papers",
  url: "",
  actions: {
    "Upload paper": "post /question-papers/upload",
    Analyze: "post /question-papers/analyze",
    "View analysis": "get /question-papers/{paper_id}/analysis",
  },
} satisfies Page;
