// Generated from FastAPI OpenAPI
export default {
  "get /reports/weekly": {
    method: "get",
    route: "/reports/weekly",
    multipart: false,
  },
  "get /reports/monthly": {
    method: "get",
    route: "/reports/monthly",
    multipart: false,
  },
  "post /reports/generate": {
    method: "post",
    route: "/reports/generate",
    body: "ReportGenerateRequest",
    multipart: false,
  },
  "get /reports/{report_id}/download": {
    method: "get",
    route: "/reports/{report_id}/download",
    multipart: false,
  },
} as const;
