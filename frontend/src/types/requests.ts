export type AddCards = { cards: Array<Card>; topic: string };
export type Answers = { answers: Array<number> };
export type Body_add_certificate_api_v1_portfolio_certificates_post = {
  title: string;
  issuer: string;
  issue_date?: string | null;
  file?: File | null;
};
export type Body_index_document_for_rag_api_v1_tutor_index_document_post = {
  file: File;
};
export type Body_upload_notes_pdf_api_v1_notes_upload_post = {
  file: File;
  subject?: string;
  title?: string | null;
};
export type Body_upload_question_paper_api_v1_question_papers_upload_post = {
  file: File;
  subject?: string;
  exam_year?: number | null;
};
export type Body_upload_syllabus_api_v1_syllabus_upload_post = {
  file: File;
  title?: string | null;
  subject_hint?: string | null;
};
export type Card = { front: string; back: string };
export type CodeFile = { name: string; content: string };
export type CodingExplainRequest = {
  language: "python" | "java" | "c" | "cpp";
  source_code: string;
  compiler_output?: string | null;
  question?: string | null;
};
export type CodingGenerateRequest = {
  topic: string;
  language?: "python" | "java" | "c" | "cpp";
  difficulty?: "beginner" | "intermediate" | "advanced";
};
export type CodingSubmitRequest = {
  provider?: "judge0" | "wandbox";
  challenge_id: string;
  language: "python" | "java" | "c" | "cpp";
  source_code: string;
};
export type ConceptMapGenerateRequest = {
  subject: string;
  chapter?: string | null;
  topics?: Array<string>;
  depth?: "overview" | "detailed";
};
export type ConversationEdit = {
  title?: string | null;
  pinned?: boolean | null;
};
export type Daily = {
  day: string;
  track?: "placement" | "college";
  goal?: string | null;
};
export type DailyAvailability = {
  monday?: number;
  tuesday?: number;
  wednesday?: number;
  thursday?: number;
  friday?: number;
  saturday?: number;
  sunday?: number;
};
export type ExamDateEntry = { subject: string; exam_date: string };
export type ExamRequest = {
  topic: string;
  text?: string;
  kind?: "note" | "syllabus" | "paper";
  item_id?: string | null;
  count: number;
  minutes: number;
  difficulty?: "easy" | "medium" | "hard";
};
export type ExtractedSubject = {
  name: string;
  code?: string | null;
  units?: Array<ExtractedUnit>;
};
export type ExtractedTopic = {
  name: string;
  difficulty?: number;
  estimated_hours?: number;
  prerequisites?: Array<string>;
};
export type ExtractedUnit = {
  unit_number: number;
  title: string;
  topics?: Array<ExtractedTopic>;
};
export type GuardrailCheckRequest = {
  message: string;
  conversation_history?: Array<string>;
  module?: string;
};
export type GuardrailLabel =
  | "EDUCATIONAL"
  | "NON_EDUCATIONAL"
  | "AMBIGUOUS"
  | "UNSAFE"
  | "PROMPT_INJECTION";
export type HTTPValidationError = { detail?: Array<ValidationError> };
export type IntentFeedbackRequest = {
  text: string;
  label: GuardrailLabel;
  notes?: string | null;
};
export type NotesGenerateRequest = {
  document_id?: string | null;
  source_text?: string | null;
  title: string;
  subject: string;
  detail_level?: "concise" | "structured" | "detailed";
  include_revision_sheet?: boolean;
};
export type PartnerActionRequest = {
  target_user_id?: string | null;
  match_id?: string | null;
  message?: string | null;
};
export type PartnerProfileRequest = {
  display_name: string;
  subjects: Array<string>;
  academic_goals?: Array<string>;
  available_time_slots?: Array<string>;
  preferred_language?: string;
  learning_style?: "visual" | "reading" | "practice" | "discussion" | "mixed";
  strengths?: Array<string>;
  weaknesses?: Array<string>;
  share_contact_after_accept?: boolean;
  bio?: string;
};
export type PerformancePredictRequest = {
  study_hours_per_week: number;
  attendance_rate: number;
  avg_quiz_score: number;
  topic_completion_rate: number;
  revision_sessions_completed?: number;
  previous_exam_score?: number | null;
};
export type Plan = {
  topic: string;
  text?: string;
  kind?: "note" | "syllabus" | "paper";
  item_id?: string | null;
  strategy?: "automatic" | "essentials" | "high marks" | "mastery";
  start: string;
  exam: string;
  hours: number;
  preferred: string;
  recovery?: boolean;
};
export type PortfolioProjectRequest = {
  title: string;
  description: string;
  subject?: string | null;
  technologies?: Array<string>;
  repo_url?: string | null;
  completed_date?: string | null;
};
export type PortfolioUpdateRequest = {
  headline?: string | null;
  bio?: string | null;
  achievements?: Array<string> | null;
  assignments?: Array<Record<string, unknown>> | null;
  activities?: Array<string> | null;
  skills?: Array<string> | null;
};
export type Post = { text: string };
export type Preferences = {
  memory?: boolean | null;
  career?: string | null;
  applications?: Array<Record<string, unknown>> | null;
  annotations?: Array<Record<string, unknown>> | null;
  bookmarks?: Array<Record<string, unknown>> | null;
};
export type QuestionPaperAnalyzeRequest = {
  paper_id: string;
  subject_hint?: string | null;
};
export type QuizGenerateRequest = {
  topic: string;
  subject?: string | null;
  num_questions?: number;
  difficulty?: "easy" | "medium" | "hard";
};
export type ReportGenerateRequest = {
  period?: "weekly" | "monthly" | "custom";
  start_date?: string | null;
  end_date?: string | null;
  include_recommendations?: boolean;
};
export type RescheduleRequest = {
  plan_id?: string | null;
  missed_session_ids?: Array<string>;
  completed_session_ids?: Array<string>;
  from_date?: string | null;
  reason?: string | null;
};
export type ResourceRecommendRequest = {
  subject: string;
  topic: string;
  difficulty?: "beginner" | "intermediate" | "advanced";
  weak_areas?: Array<string>;
  preferred_types?: Array<string>;
};
export type ResourceSaveRequest = {
  title: string;
  subject: string;
  topic: string;
  resource_type?: string;
  difficulty?: string;
  url?: string | null;
  description?: string;
};
export type Review = { grade: "again" | "hard" | "good" | "easy" | "delete" };
export type RoomCreateRequest = {
  name: string;
  description?: string;
  subject: string;
  max_members?: number;
};
export type RoomGoalCreateRequest = {
  title: string;
  description?: string;
  target_date?: string | null;
  shared_resource_url?: string | null;
};
export type RoomInviteRequest = { room_id: string; regenerate_code?: boolean };
export type RoomJoinRequest = { invite_code: string };
export type Run = {
  provider?: "judge0" | "wandbox";
  language: "python" | "java" | "c" | "cpp";
  source: string;
  stdin?: string;
  files?: Array<CodeFile>;
};
export type SemesterGenerateRequest = {
  strategy?: "automatic" | "essentials" | "high marks" | "mastery";
  title?: string;
  syllabus_ids?: Array<string>;
  subjects?: Array<ExtractedSubject>;
  start_date: string;
  end_date: string;
  daily_availability?: DailyAvailability;
  preferred_start_time?: string;
  break_duration_minutes?: number;
  daily_max_hours?: number;
  session_length_minutes?: number;
  weekly_revision_day?: number;
  buffer_days_before_exam?: number;
  exam_dates?: Array<ExamDateEntry>;
};
export type Source = {
  topic: string;
  text?: string;
  kind?: "note" | "syllabus" | "paper";
  item_id?: string | null;
};
export type SubjectCreate = {
  name: string;
  code?: string | null;
  credits?: number | null;
  target_grade?: string | null;
  difficulty?: number;
};
export type SyllabusAnalyzeRequest = {
  syllabus_id?: string | null;
  raw_text?: string | null;
  subject_hint?: string | null;
};
export type SyllabusUpdateRequest = {
  subjects: Array<ExtractedSubject>;
  title?: string | null;
};
export type TokenVerifyRequest = { id_token: string };
export type TutorChatRequest = {
  message: string;
  conversation_id?: string | null;
  document_ids?: Array<string>;
  subject?: string | null;
  knowledge_level?: "beginner" | "intermediate" | "advanced";
  use_rag?: boolean;
  language?: "English" | "Telugu" | "Hindi" | "Tamil" | "Spanish" | "French";
  mode?:
    | "deep"
    | "quick"
    | "exam"
    | "beginner"
    | "coding"
    | "revision"
    | "viva"
    | "socratic"
    | "documents"
    | "interview";
};
export type UserProfileUpdate = {
  display_name?: string | null;
  institution?: string | null;
  degree?: string | null;
  semester?: number | null;
  preferred_language?: string | null;
  daily_study_goal_hours?: number | null;
  subjects?: Array<string> | null;
};
export type ValidationError = {
  loc: Array<string | number>;
  msg: string;
  type: string;
  input?: unknown;
  ctx?: Record<string, unknown>;
};
export type Workshop = {
  topic: string;
  text?: string;
  kind?: "note" | "syllabus" | "paper";
  item_id?: string | null;
  task:
    | "resume"
    | "skills"
    | "projects"
    | "roadmap"
    | "aptitude"
    | "interview"
    | "podcast"
    | "formulas"
    | "compare"
    | "revision"
    | "whiteboard"
    | "calendar"
    | "github";
};
