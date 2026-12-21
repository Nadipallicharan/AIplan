import type { Page } from "../../app/router";
export default {
  id: "resources",
  title: "Resources",
  url: "/resources",
  actions: {
    "Find resources": "post /resources/recommend",
    "Save favorite": "post /resources/save",
  },
} satisfies Page;
