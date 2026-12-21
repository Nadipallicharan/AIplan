import type { Page } from "../../app/router";
export default {
  id: "portfolio",
  title: "Portfolio",
  url: "/portfolio",
  actions: {
    "Edit portfolio": "put /portfolio",
    "Add project": "post /portfolio/projects",
    "Add certificate": "post /portfolio/certificates",
    "Export PDF": "get /portfolio/export",
  },
} satisfies Page;
