// Generated from FastAPI OpenAPI
export default {
  "post /tutor/chat": {
    method: "post",
    route: "/tutor/chat",
    body: "TutorChatRequest",
    multipart: false,
  },
  "post /tutor/stream": {
    method: "post",
    route: "/tutor/stream",
    body: "TutorChatRequest",
    multipart: false,
  },
  "get /tutor/conversations": {
    method: "get",
    route: "/tutor/conversations",
    multipart: false,
  },
  "get /tutor/conversations/{cid}": {
    method: "get",
    route: "/tutor/conversations/{cid}",
    multipart: false,
  },
  "patch /tutor/conversations/{cid}": {
    method: "patch",
    route: "/tutor/conversations/{cid}",
    body: "ConversationEdit",
    multipart: false,
  },
  "delete /tutor/conversations/{cid}": {
    method: "delete",
    route: "/tutor/conversations/{cid}",
    multipart: false,
  },
  "post /tutor/quiz": {
    method: "post",
    route: "/tutor/quiz",
    body: "QuizGenerateRequest",
    multipart: false,
  },
  "post /tutor/index-document": {
    method: "post",
    route: "/tutor/index-document",
    body: "Body_index_document_for_rag_api_v1_tutor_index_document_post",
    multipart: true,
  },
  "delete /tutor/documents/{document_id}": {
    method: "delete",
    route: "/tutor/documents/{document_id}",
    multipart: false,
  },
} as const;
