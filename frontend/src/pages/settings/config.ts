import type { Page } from "../../app/router";
export default {
  id: "settings",
  title: "Settings",
  url: "/users/profile",
  actions: {
    "Edit profile": "put /users/profile",
    "Add subject": "post /users/subjects",
  },
} satisfies Page;
