import type { Page } from "../../app/router";
export default {
  id: "reports",
  title: "Reports",
  url: "/reports/weekly",
  actions: {
    "Generate report": "post /reports/generate",
    "Download PDF": "get /reports/{report_id}/download",
  },
} satisfies Page;
