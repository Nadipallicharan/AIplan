// Generated from FastAPI OpenAPI
export default {
  "post /concept-maps/generate": {
    method: "post",
    route: "/concept-maps/generate",
    body: "ConceptMapGenerateRequest",
    multipart: false,
  },
  "get /concept-maps": {
    method: "get",
    route: "/concept-maps",
    multipart: false,
  },
  "get /concept-maps/{map_id}": {
    method: "get",
    route: "/concept-maps/{map_id}",
    multipart: false,
  },
} as const;
