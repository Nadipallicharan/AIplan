# StudyMind web inventory

Web screen | Components and workflows | API operations under /api/v1 | Flutter route
---|---|---|---
Authentication | Register, Google, email, reset, session | POST /auth/verify, GET /auth/me | /login
Coding lab | Daily practice, placement and exam filters, editor, tests, hints, compiler, history | get /coding/practice, post /coding/generate, post /coding/submit, get /coding/history, post /coding/explain | /coding
Concept maps | Generate map, Explore | post /concept-maps/generate, get /concept-maps, get /concept-maps/{map_id} | /concept-maps
Overview | Greeting, study metrics, sessions, subject charts, tips, prediction | get /reports/weekly, get /reports/monthly, post /reports/generate, get /reports/{report_id}/download | /dashboard
Smart notes | Upload file, Generate notes, Read, Export PDF, Delete | post /notes/upload, post /notes/generate, get /notes, get /notes/{note_id}, delete /notes/{note_id}, get /notes/{note_id}/export | /notes
Study partners | Learning profile, Send request, Accept | post /partners/profile, get /partners/recommendations, post /partners/request, post /partners/accept | /partners
Portfolio | Edit portfolio, Add project, Add certificate, Export PDF | get /portfolio, put /portfolio, post /portfolio/projects, post /portfolio/certificates, get /portfolio/export | /portfolio
Question papers | Multiple scans, analysis, comparison and priorities | post /question-papers/upload, post /question-papers/analyze, get /question-papers/{paper_id}/analysis | /question-papers
Reports | Generate report, Download PDF | get /reports/weekly, get /reports/monthly, post /reports/generate, get /reports/{report_id}/download | /reports
Resources | Find resources, Save favorite | post /resources/recommend, get /resources, post /resources/save | /resources
Study rooms | Membership, invites, goals, progress, WebRTC, chat, whiteboard, polls | get /rooms, post /rooms, post /rooms/join, post /rooms/invite, get /rooms/{room_id}, post /rooms/{room_id}/goals, get /rooms/{room_id}/progress | /rooms
Semester planner | Syllabus selection, schedule, agenda, calendar, reschedule, focus | post /semester/sessions/{session_id}/complete, post /semester/generate, get /semester/current, post /semester/reschedule | /semester
Settings | Edit profile, Add subject | get /users/profile, put /users/profile, get /users/subjects, post /users/subjects, get /users/recommendations, post /users/predict-performance | /settings
Syllabus | Upload file, Analyze, Open syllabus, Edit topics | post /syllabus/upload, post /syllabus/analyze, get /syllabus/{syllabus_id}, put /syllabus/{syllabus_id} | /syllabus
AI tutor | Conversation history, tutor, document indexing, quiz, speech and notes | post /tutor/chat, post /tutor/stream, get /tutor/conversations, get /tutor/conversations/{cid}, patch /tutor/conversations/{cid}, delete /tutor/conversations/{cid}, post /tutor/quiz, post /tutor/index-document, delete /tutor/documents/{document_id} | /tutor
Study Studio | Learn, voice coach, agent, cards, exams, documents, insights, focus, code, rooms, career, drawing | get /studio, patch /studio, get /studio/materials, get /studio/materials/{kind}/{item_id}, get /studio/search, post /studio/plan, post /studio/cards, post /studio/generate-cards, post /studio/cards/{card_id}, post /studio/exams, put /studio/exams/{exam_id}/draft, post /studio/exams/{exam_id}, post /studio/run, post /studio/workshop, post /studio/index/{item_id}, post /studio/daily, get /studio/connections, get /studio/connections/{match}, post /studio/connections/{match}, delete /studio/connections/{match} | /studio

## Source index and components

- app/App.tsx — Protected, App
- app/extras.css — app, focus-lock, today-plan, tagline, map-info, folio, network, today-tally, mini-tags, map-canvas, call-stage, messages, meeting-grid, meeting-panel, meeting-controls
- app/personal.css — app, customize, widget-controls, answer-tools, saved-thread, widget-grid, offline, extra-nav, reply-menu
- app/Personal.tsx — Reminders, check, Offline, Offline study, Widgets, move
- app/providers.tsx — useData, State
- app/router.tsx — 
- app/service-worker.js — 
- app/style.css — app, dark, brand, mobile, identity, brand-line, doc, row-actions, tile, composer-tools, tutor-head, pending, attached, notice, intro, response, practice, citations, primary, new-chat, send, link, quiet, theme, companion, login, hero, page-hero, content, result, search-btn, account, user, palette, option, stats, fields, wide, drop, toast, skeleton, fc, tone0, tone1, tone2, tone3, reading, code
- components/FocusLock.tsx — stored, focusFor, FocusLock, end
- hooks/useJob.ts — resolveJob, useJob
- services/api.ts — request
- services/auth.ts — 
- services/coding.ts — 
- services/conceptMaps.ts — 
- services/contracts.ts — 
- services/notes.ts — 
- services/partners.ts — 
- services/portfolio.ts — 
- services/questionPapers.ts — 
- services/reports.ts — 
- services/resources.ts — 
- services/rooms.ts — 
- services/semester.ts — 
- services/studio.ts — 
- services/studyFiles.ts — prepareFile
- services/syllabus.ts — 
- services/tutor.ts — 
- services/users.ts — 
- types/requests.ts — 
- components/charts/Visuals.tsx — Chart
- components/forms/Fields.tsx — defaults, Upload, Fields, change, Assignment
- components/forms/LocalEditor.tsx — 
- components/layout/Community.tsx — Contact, Discussion, Study discussion · , Network, act, Portfolio, Projects · , Credentials
- components/layout/workspace.css — page-title, content, page-hero, hero, sculpture, row-actions, empty, output, record, record-body, library-search, line, toast, linkout, result, metrics, inset, note, points, details, stats, session, dashboard-actions, focus, session-list, assignment
- components/layout/Workspace.tsx — recents, Workspace, open, submit, button, row, Account, Practice challenges, Recent documents, Your timetable is missing study sessions
- components/navigation/index.tsx — Navigation, search, go, link
- components/scene/Companion.tsx — Companion
- components/scene/studio.ts — studio, light, place, squircle, oval, tube, star, track, draw, resize, play
- components/ui/Reading.tsx — CopyButton, Code, Reading
- components/ui/Result.tsx — Stat, LinkOut, List, Report, Study report, Hours by subject, Note, Definitions, Roadmap, Still to schedule, Paper, Recurring concepts, Submission, Guides, Room, Shared goals, Profile, Result
- pages/auth/index.tsx — Brand, Login, run
- pages/coding/config.ts — 
- pages/coding/practice.css — practice, solution, practice-nav, practice-goal, practice-filters, practice-hero, problem-row, daily-pair, solve-layout, problem-name, difficulty, statement, case-results, sheet-unit
- pages/coding/Practice.tsx — Practice, Track, choose, star, begin, update, Input, Output, Example 
- pages/concept-maps/config.ts — 
- pages/concept-maps/index.tsx — MapView, teach, focus
- pages/dashboard/config.ts — 
- pages/dashboard/index.tsx — FocusTimer, reset, Focus timer, Dashboard, Today’s sessions, Weekly hours by subject, Study recommendations, Monthly subject progress
- pages/notes/config.ts — 
- pages/partners/config.ts — 
- pages/portfolio/config.ts — 
- pages/question-papers/Compare.tsx — Compare, Compare past papers
- pages/question-papers/config.ts — 
- pages/question-papers/paper.css — paper-pages, paper-page, paper-priority
- pages/question-papers/PaperPages.tsx — preparePaper, Preview, PaperPages, add, move
- pages/question-papers/Priorities.tsx — priorities, Priorities, What to study first
- pages/reports/config.ts — 
- pages/resources/config.ts — 
- pages/rooms/config.ts — 
- pages/semester/config.ts — 
- pages/semester/index.tsx — TodayPlan, describe, Schedule, plus, No sessions this week
- pages/semester/schedule.css — planner-bar, weekly-summary, agenda-row, switcher, week-plan, day-block
- pages/settings/config.ts — 
- pages/studio/Documents.tsx — Page, Documents, task, Reading desk, Saved answers
- pages/studio/index.tsx — Sketch, Sketch pad, Diagram tutor, Studio
- pages/studio/Insights.tsx — Universe, Knowledge universe, Insights, Daily mission · Review five cards, Readiness by topic, Retention estimate, Tutor activity, Prediction journal, Focus
- pages/studio/Learning.tsx — Agent, accept, How it works, Planner, exportCal, Calendar & reminders, Cards, Make a deck, Exam, finish, Timed mock exam, Submission could not be confirmed
- pages/studio/lesson.css — lesson-home, guided, lesson-steps, studio, lesson-start, voice-coach, voice-reply
- pages/studio/Lesson.tsx — ask, Lesson, Learn, start, Can you teach it back?, Revisit a topic
- pages/studio/Room.tsx — Board, redraw, point, Video, Live, stopTest, previewDevice, send, drop, end, connect, incoming, join, stopSharing, Ready to join?, Group chat, Participants, Shared notes, Collaborative whiteboard, Live question, Shared reading, Room leaderboard, Room
- pages/studio/shared.tsx — useSaved, useTask, run, sync, patch, addItem, MaterialPicker, source, download, word, stream, speak, dictate, ocr, readPhotos
- pages/studio/Skills.tsx — Career, generate, Placement preparation, Application tracker, Visualizer, Algorithm player, Code, Sandbox, coach
- pages/studio/studio.css — studio, lab-grid, row-actions, customize, lab-tabs, relations, agent-hero, source-text, bars, universe, focus-space, orbiting, sun-core, board, pdf-page, exam-recovery
- pages/studio/VoiceCoach.tsx — VoiceCoach, stopAudio, play, assess, record, Voice coach, Coach feedback
- pages/syllabus/config.ts — 
- pages/tutor/Answer.tsx — decision, Answer, validQuiz, correctIndex, Practice
- pages/tutor/config.ts — 
- pages/tutor/index.tsx — Tutor, open, change, storeDocs, run, call, send, generate, upload, erase
- pages/tutor/Tools.tsx — Capture, AnswerTools, SavedChats, Saved conversations
- pages/tutor/tutor.css — content, tutor, tutor-head, new-chat, tutor-stage, welcome, intro, composer-wrap, feed, composer, composer-tools, send, attached, suggestions, footnote, doc, chat-row, conversation, turn, question, response, answer, notice, copy, pending, spin, citations, practice, followups

## Live request inventory

- post /auth/verify — Verify Token (id_token)
- get /auth/me — Get Me ()
- get /users/profile — Get Profile ()
- put /users/profile — Update Profile (display_name, institution, degree, semester, preferred_language, daily_study_goal_hours, subjects)
- get /users/subjects — List Subjects ()
- post /users/subjects — Add Subject (name, code, credits, target_grade, difficulty)
- get /users/recommendations — Get Recommendations ()
- post /users/predict-performance — Predict Performance (study_hours_per_week, attendance_rate, avg_quiz_score, topic_completion_rate, revision_sessions_completed, previous_exam_score)
- post /syllabus/upload — Upload Syllabus (file, title, subject_hint)
- post /syllabus/analyze — Analyze Syllabus (syllabus_id, raw_text, subject_hint)
- get /syllabus/{syllabus_id} — Get Syllabus (syllabus_id)
- put /syllabus/{syllabus_id} — Update Syllabus (syllabus_id, subjects, title)
- post /semester/sessions/{session_id}/complete — Complete Session (session_id)
- post /semester/generate — Generate Semester Plan (strategy, title, syllabus_ids, subjects, start_date, end_date, daily_availability, preferred_start_time, break_duration_minutes, daily_max_hours, session_length_minutes, weekly_revision_day, buffer_days_before_exam, exam_dates)
- get /semester/current — Get Current Plan ()
- post /semester/reschedule — Reschedule Plan (plan_id, missed_session_ids, completed_session_ids, from_date, reason)
- post /notes/upload — Upload Notes Pdf (file, subject, title)
- post /notes/generate — Generate Notes (document_id, source_text, title, subject, detail_level, include_revision_sheet)
- get /notes — List Notes (limit, cursor)
- get /notes/{note_id} — Get Note (note_id)
- delete /notes/{note_id} — Delete Note (note_id)
- get /notes/{note_id}/export — Export Note Pdf (note_id)
- get /rooms — List Rooms ()
- post /rooms — Create Room (name, description, subject, max_members)
- post /rooms/join — Join Room (invite_code)
- post /rooms/invite — Invite To Room (room_id, regenerate_code)
- get /rooms/{room_id} — Get Room (room_id)
- post /rooms/{room_id}/goals — Add Room Goal (room_id, title, description, target_date, shared_resource_url)
- get /rooms/{room_id}/progress — Get Room Progress (room_id)
- post /concept-maps/generate — Generate Concept Map (subject, chapter, topics, depth)
- get /concept-maps — List Concept Maps (limit, cursor)
- get /concept-maps/{map_id} — Get Concept Map (map_id)
- get /coding/practice — Practice ()
- post /coding/generate — Generate Challenge (topic, language, difficulty)
- post /coding/submit — Submit Code (provider, challenge_id, language, source_code)
- get /coding/history — Get Coding History (limit, cursor)
- post /coding/explain — Explain Code (language, source_code, compiler_output, question)
- post /resources/recommend — Recommend Resources (subject, topic, difficulty, weak_areas, preferred_types)
- get /resources — List Saved Resources (limit, cursor)
- post /resources/save — Save Resource (title, subject, topic, resource_type, difficulty, url, description)
- get /portfolio — Get Portfolio ()
- put /portfolio — Update Portfolio (headline, bio, achievements, assignments, activities, skills)
- post /portfolio/projects — Add Project (title, description, subject, technologies, repo_url, completed_date)
- post /portfolio/certificates — Add Certificate (title, issuer, issue_date, file)
- get /portfolio/export — Export Portfolio Pdf ()
- post /question-papers/upload — Upload Question Paper (file, subject, exam_year)
- post /question-papers/analyze — Analyze Question Paper (paper_id, subject_hint)
- get /question-papers/{paper_id}/analysis — Get Question Paper Analysis (paper_id)
- post /partners/profile — Save Partner Profile (display_name, subjects, academic_goals, available_time_slots, preferred_language, learning_style, strengths, weaknesses, share_contact_after_accept, bio)
- get /partners/recommendations — Get Partner Recommendations (limit)
- post /partners/request — Request Partner (target_user_id, match_id, message)
- post /partners/accept — Accept Partner (target_user_id, match_id, message)
- get /reports/weekly — Get Weekly Report ()
- get /reports/monthly — Get Monthly Report ()
- post /reports/generate — Generate Report (period, start_date, end_date, include_recommendations)
- get /reports/{report_id}/download — Download Report (report_id)
- post /tutor/chat — Chat With Tutor (message, conversation_id, document_ids, subject, knowledge_level, use_rag, language, mode)
- post /tutor/stream — Stream (message, conversation_id, document_ids, subject, knowledge_level, use_rag, language, mode)
- get /tutor/conversations — Conversations ()
- get /tutor/conversations/{cid} — Thread (cid)
- patch /tutor/conversations/{cid} — Edit Thread (cid, title, pinned)
- delete /tutor/conversations/{cid} — Remove Thread (cid)
- post /tutor/quiz — Generate Quiz (topic, subject, num_questions, difficulty)
- post /tutor/index-document — Index Document For Rag (file)
- delete /tutor/documents/{document_id} — Delete Indexed Document (document_id)
- get /studio — Overview ()
- patch /studio — Preferences (memory, career, applications, annotations, bookmarks)
- get /studio/materials — Materials ()
- get /studio/materials/{kind}/{item_id} — Read Material (kind, item_id, pdf)
- get /studio/search — Search (q)
- post /studio/plan — Preview (topic, text, kind, item_id, strategy, start, exam, hours, preferred, recovery)
- post /studio/cards — Add Cards (cards, topic)
- post /studio/generate-cards — Generate Cards (topic, text, kind, item_id)
- post /studio/cards/{card_id} — Review (card_id, grade)
- post /studio/exams — Exam (topic, text, kind, item_id, count, minutes, difficulty)
- put /studio/exams/{exam_id}/draft — Save Exam Answers (exam_id, answers)
- post /studio/exams/{exam_id} — Grade (exam_id, answers)
- post /studio/run — Run Code (provider, language, source, stdin, files)
- post /studio/workshop — Workshop (topic, text, kind, item_id, task)
- post /studio/index/{item_id} — Index (item_id)
- post /studio/daily — Daily (day, track, goal)
- get /studio/connections — Connections ()
- get /studio/connections/{match} — Messages (match)
- post /studio/connections/{match} — Post (match, text)
- delete /studio/connections/{match} — Dismiss (match)
- post /guardrails/check — Check Message (message, conversation_history, module)
- get /guardrails/policy — Get Policy ()
- post /guardrails/feedback — Submit Reviewed Feedback (text, label, notes)
- get /jobs/{job_id} — Get Job Status (job_id)
