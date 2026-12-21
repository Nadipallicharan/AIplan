import type { Page } from "../../app/router";
export default {
  id: "rooms",
  title: "Study rooms",
  url: "/rooms",
  actions: {
    "Create room": "post /rooms",
    Join: "post /rooms/join",
    Invite: "post /rooms/invite",
    Open: "get /rooms/{room_id}",
    "Add goal": "post /rooms/{room_id}/goals",
    Progress: "get /rooms/{room_id}/progress",
  },
} satisfies Page;
