import type { Page } from "../../app/router";
export default {
  id: "partners",
  title: "Study partners",
  url: "/partners/recommendations",
  actions: {
    "Learning profile": "post /partners/profile",
    "Send request": "post /partners/request",
    Accept: "post /partners/accept",
  },
} satisfies Page;
