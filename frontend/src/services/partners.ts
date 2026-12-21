// Generated from FastAPI OpenAPI
export default {
  "post /partners/profile": {
    method: "post",
    route: "/partners/profile",
    body: "PartnerProfileRequest",
    multipart: false,
  },
  "get /partners/recommendations": {
    method: "get",
    route: "/partners/recommendations",
    multipart: false,
  },
  "post /partners/request": {
    method: "post",
    route: "/partners/request",
    body: "PartnerActionRequest",
    multipart: false,
  },
  "post /partners/accept": {
    method: "post",
    route: "/partners/accept",
    body: "PartnerActionRequest",
    multipart: false,
  },
} as const;
