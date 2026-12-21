import type { Page } from "../../app/router";
export default {
  id: "concept-maps",
  title: "Concept maps",
  url: "/concept-maps",
  actions: {
    "Generate map": "post /concept-maps/generate",
    Explore: "get /concept-maps/{map_id}",
  },
} satisfies Page;
