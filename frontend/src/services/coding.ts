// Generated from FastAPI OpenAPI
export default {
  "get /coding/practice": {
    method: "get",
    route: "/coding/practice",
    multipart: false,
  },
  "post /coding/generate": {
    method: "post",
    route: "/coding/generate",
    body: "CodingGenerateRequest",
    multipart: false,
  },
  "post /coding/submit": {
    method: "post",
    route: "/coding/submit",
    body: "CodingSubmitRequest",
    multipart: false,
  },
  "get /coding/history": {
    method: "get",
    route: "/coding/history",
    multipart: false,
  },
  "post /coding/explain": {
    method: "post",
    route: "/coding/explain",
    body: "CodingExplainRequest",
    multipart: false,
  },
} as const;
