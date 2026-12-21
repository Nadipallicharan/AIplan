import type { Page } from "../../app/router";
export default {
  id: "tutor",
  title: "AI tutor",
  url: "",
  actions: {
    "Ask tutor": "post /tutor/chat",
    "Create quiz": "post /tutor/quiz",
    "Index PDF": "post /tutor/index-document",
    "Remove document": "delete /tutor/documents/{document_id}",
  },
} satisfies Page;
