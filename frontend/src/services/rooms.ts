// Generated from FastAPI OpenAPI
export default {
  "get /rooms": {
    method: "get",
    route: "/rooms",
    multipart: false,
  },
  "post /rooms": {
    method: "post",
    route: "/rooms",
    body: "RoomCreateRequest",
    multipart: false,
  },
  "post /rooms/join": {
    method: "post",
    route: "/rooms/join",
    body: "RoomJoinRequest",
    multipart: false,
  },
  "post /rooms/invite": {
    method: "post",
    route: "/rooms/invite",
    body: "RoomInviteRequest",
    multipart: false,
  },
  "get /rooms/{room_id}": {
    method: "get",
    route: "/rooms/{room_id}",
    multipart: false,
  },
  "post /rooms/{room_id}/goals": {
    method: "post",
    route: "/rooms/{room_id}/goals",
    body: "RoomGoalCreateRequest",
    multipart: false,
  },
  "get /rooms/{room_id}/progress": {
    method: "get",
    route: "/rooms/{room_id}/progress",
    multipart: false,
  },
} as const;
