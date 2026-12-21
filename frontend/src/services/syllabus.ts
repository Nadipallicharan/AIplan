// Generated from FastAPI OpenAPI
export default {
  "post /syllabus/upload": {
    method: "post",
    route: "/syllabus/upload",
    body: "Body_upload_syllabus_api_v1_syllabus_upload_post",
    multipart: true,
  },
  "post /syllabus/analyze": {
    method: "post",
    route: "/syllabus/analyze",
    body: "SyllabusAnalyzeRequest",
    multipart: false,
  },
  "get /syllabus/{syllabus_id}": {
    method: "get",
    route: "/syllabus/{syllabus_id}",
    multipart: false,
  },
  "put /syllabus/{syllabus_id}": {
    method: "put",
    route: "/syllabus/{syllabus_id}",
    body: "SyllabusUpdateRequest",
    multipart: false,
  },
} as const;
