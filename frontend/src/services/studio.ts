// Generated from FastAPI OpenAPI
export default {
  "get /studio": {
    method: "get",
    route: "/studio",
    multipart: false,
  },
  "patch /studio": {
    method: "patch",
    route: "/studio",
    body: "Preferences",
    multipart: false,
  },
  "get /studio/materials": {
    method: "get",
    route: "/studio/materials",
    multipart: false,
  },
  "get /studio/materials/{kind}/{item_id}": {
    method: "get",
    route: "/studio/materials/{kind}/{item_id}",
    multipart: false,
  },
  "get /studio/search": {
    method: "get",
    route: "/studio/search",
    multipart: false,
  },
  "post /studio/plan": {
    method: "post",
    route: "/studio/plan",
    body: "Plan",
    multipart: false,
  },
  "post /studio/cards": {
    method: "post",
    route: "/studio/cards",
    body: "AddCards",
    multipart: false,
  },
  "post /studio/generate-cards": {
    method: "post",
    route: "/studio/generate-cards",
    body: "Source",
    multipart: false,
  },
  "post /studio/cards/{card_id}": {
    method: "post",
    route: "/studio/cards/{card_id}",
    body: "Review",
    multipart: false,
  },
  "post /studio/exams": {
    method: "post",
    route: "/studio/exams",
    body: "ExamRequest",
    multipart: false,
  },
  "put /studio/exams/{exam_id}/draft": {
    method: "put",
    route: "/studio/exams/{exam_id}/draft",
    body: "Answers",
    multipart: false,
  },
  "post /studio/exams/{exam_id}": {
    method: "post",
    route: "/studio/exams/{exam_id}",
    body: "Answers",
    multipart: false,
  },
  "post /studio/run": {
    method: "post",
    route: "/studio/run",
    body: "Run",
    multipart: false,
  },
  "post /studio/workshop": {
    method: "post",
    route: "/studio/workshop",
    body: "Workshop",
    multipart: false,
  },
  "post /studio/index/{item_id}": {
    method: "post",
    route: "/studio/index/{item_id}",
    multipart: false,
  },
  "post /studio/daily": {
    method: "post",
    route: "/studio/daily",
    body: "Daily",
    multipart: false,
  },
  "get /studio/connections": {
    method: "get",
    route: "/studio/connections",
    multipart: false,
  },
  "get /studio/connections/{match}": {
    method: "get",
    route: "/studio/connections/{match}",
    multipart: false,
  },
  "post /studio/connections/{match}": {
    method: "post",
    route: "/studio/connections/{match}",
    body: "Post",
    multipart: false,
  },
  "delete /studio/connections/{match}": {
    method: "delete",
    route: "/studio/connections/{match}",
    multipart: false,
  },
} as const;
