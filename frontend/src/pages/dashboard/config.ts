import type { Page } from "../../app/router";
export default {
  id: "dashboard",
  title: "Overview",
  url: "",
  actions: { "Predict performance": "post /users/predict-performance" },
} satisfies Page;
