// Generated from FastAPI OpenAPI
export default {
  "get /portfolio": {
    method: "get",
    route: "/portfolio",
    multipart: false,
  },
  "put /portfolio": {
    method: "put",
    route: "/portfolio",
    body: "PortfolioUpdateRequest",
    multipart: false,
  },
  "post /portfolio/projects": {
    method: "post",
    route: "/portfolio/projects",
    body: "PortfolioProjectRequest",
    multipart: false,
  },
  "post /portfolio/certificates": {
    method: "post",
    route: "/portfolio/certificates",
    body: "Body_add_certificate_api_v1_portfolio_certificates_post",
    multipart: true,
  },
  "get /portfolio/export": {
    method: "get",
    route: "/portfolio/export",
    multipart: false,
  },
} as const;
