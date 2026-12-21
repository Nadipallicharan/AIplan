// Generated from FastAPI OpenAPI
export default {
  "get /users/profile": {
    method: "get",
    route: "/users/profile",
    multipart: false,
  },
  "put /users/profile": {
    method: "put",
    route: "/users/profile",
    body: "UserProfileUpdate",
    multipart: false,
  },
  "get /users/subjects": {
    method: "get",
    route: "/users/subjects",
    multipart: false,
  },
  "post /users/subjects": {
    method: "post",
    route: "/users/subjects",
    body: "SubjectCreate",
    multipart: false,
  },
  "get /users/recommendations": {
    method: "get",
    route: "/users/recommendations",
    multipart: false,
  },
  "post /users/predict-performance": {
    method: "post",
    route: "/users/predict-performance",
    body: "PerformancePredictRequest",
    multipart: false,
  },
} as const;
