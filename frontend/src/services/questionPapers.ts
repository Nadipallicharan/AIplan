// Generated from FastAPI OpenAPI
export default {
  "post /question-papers/upload": {
    method: "post",
    route: "/question-papers/upload",
    body: "Body_upload_question_paper_api_v1_question_papers_upload_post",
    multipart: true,
  },
  "post /question-papers/analyze": {
    method: "post",
    route: "/question-papers/analyze",
    body: "QuestionPaperAnalyzeRequest",
    multipart: false,
  },
  "get /question-papers/{paper_id}/analysis": {
    method: "get",
    route: "/question-papers/{paper_id}/analysis",
    multipart: false,
  },
} as const;
