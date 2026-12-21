// Generated from FastAPI OpenAPI
export default {
  "post /semester/sessions/{session_id}/complete": {
    method: "post",
    route: "/semester/sessions/{session_id}/complete",
    multipart: false,
  },
  "post /semester/generate": {
    method: "post",
    route: "/semester/generate",
    body: "SemesterGenerateRequest",
    multipart: false,
  },
  "get /semester/current": {
    method: "get",
    route: "/semester/current",
    multipart: false,
  },
  "post /semester/reschedule": {
    method: "post",
    route: "/semester/reschedule",
    body: "RescheduleRequest",
    multipart: false,
  },
} as const;
