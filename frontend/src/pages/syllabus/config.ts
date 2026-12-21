import type { Page } from "../../app/router";
export default {
  id: "syllabus",
  title: "Syllabus",
  url: "",
  actions: {
    "Upload file": "post /syllabus/upload",
    Analyze: "post /syllabus/analyze",
    "Open syllabus": "get /syllabus/{syllabus_id}",
    "Edit topics": "put /syllabus/{syllabus_id}",
  },
} satisfies Page;
