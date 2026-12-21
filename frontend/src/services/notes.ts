// Generated from FastAPI OpenAPI
export default {
  "post /notes/upload": {
    method: "post",
    route: "/notes/upload",
    body: "Body_upload_notes_pdf_api_v1_notes_upload_post",
    multipart: true,
  },
  "post /notes/generate": {
    method: "post",
    route: "/notes/generate",
    body: "NotesGenerateRequest",
    multipart: false,
  },
  "get /notes": {
    method: "get",
    route: "/notes",
    multipart: false,
  },
  "get /notes/{note_id}": {
    method: "get",
    route: "/notes/{note_id}",
    multipart: false,
  },
  "delete /notes/{note_id}": {
    method: "delete",
    route: "/notes/{note_id}",
    multipart: false,
  },
  "get /notes/{note_id}/export": {
    method: "get",
    route: "/notes/{note_id}/export",
    multipart: false,
  },
} as const;
