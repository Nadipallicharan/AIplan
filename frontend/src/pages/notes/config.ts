import type { Page } from "../../app/router";
export default {
  id: "notes",
  title: "Smart notes",
  url: "/notes",
  actions: {
    "Upload file": "post /notes/upload",
    "Generate notes": "post /notes/generate",
    Read: "get /notes/{note_id}",
    "Export PDF": "get /notes/{note_id}/export",
    Delete: "delete /notes/{note_id}",
  },
} satisfies Page;
