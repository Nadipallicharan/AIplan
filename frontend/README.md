# StudyMind AI frontend

Run from this directory with Node 24 and pnpm 11. The FastAPI backend stays in ../backend.

## Local setup

1. Start the existing backend on port 8000 following its README. Allow the frontend origin in backend CORS settings.
2. Run `pnpm install --frozen-lockfile` and copy .env.example to .env.local.
3. Add the Firebase web app's API key and app ID for ai-study-planner-9286e. Enable email/password and Google sign-in and authorize localhost. Only use public web config in VITE variables. Never copy service account keys, database credentials or Groq secrets here.
4. Run `pnpm dev`, open the printed URL, sign in and complete the profile in Settings. Without web configuration the login page explains setup and disables submission. Firebase manages persistence and ID token refresh. The application verifies the session via GET /auth/me.
5. Run `pnpm build` for a production dist folder. Serve over HTTPS with an index.html fallback for client routes. Set VITE_API_URL before building. Monaco loads locally. The production build includes an offline shell. Save a read-only copy of your cards explicitly from Flashcards on a trusted device.

## Using the workspace

Upload and analyze a syllabus, review nested subjects and topics, then generate a semester plan. The most recently opened syllabus ID is suggested. Select a calendar session to mark it completed or missed and submit a reschedule. The backend creates a plan version. Regenerate to change times. The agenda opens on the next pending week. Done updates a single session. Reschedule creates a new version. The current timetable includes every page of sessions. Reports use the current plan to avoid double counting archived sessions.

Use the first action on each page to begin. Additional actions accept IDs from prior results or manual entry. Comma-separated inputs accept lists. Portfolio assignments can contain custom field names and values. Room invites return codes to share. The invitations tab handles acceptance and withdrawal. Accepted partners can discuss study plans privately. The latest 100 messages are kept for each connection. The backend saves generated maps. Concept map positions and understood topics are saved on this device.

Recent paper, syllabus and tutor document names and references are scoped to the account on this device. The tutor saves study conversations to your account. The history panel also keeps 20 recent chats in memory. Challenges remain while the coding page is open. Submission history is fetched separately. Notifications use browser permission and only run while the app is open. No background delivery service is configured.

## Study Studio

The main navigation groups tools into Study, Practice and Community. Expand More tools to reach the other workspaces or use Ctrl+K. Studio opens on plan preview. You can approve a timetable, schedule flashcard reviews, take timed exams and read documents alongside questions. Other specialist tools are available through More.

- Restart FastAPI after changing its routes. From the backend directory use `python -m uvicorn app.main:app --port 8000 --reload` for local development with the project virtual environment active. Check /openapi.json for the tutor stream and session completion endpoints.
- Run a single FastAPI process for live rooms and profile operations. A shared coordination service and transactional updates would be needed before multi-worker rollout. Room notes are last-write-wins. Use HTTPS or localhost for audio, video and screen sharing. Optional VITE_STUN_URL enables a STUN server. Direct connections may fail across restrictive networks.
- Google Calendar import uses a downloaded ICS file. Reminder notifications require an open tab. Voice capabilities vary by browser. Photo OCR uses the bundled English model.
- Tutors and generated practice depend on Groq. The daily lab defaults to Wandbox because the configured Judge0 server was unavailable during testing. Run and Submit send code and input to the selected external provider. The backend defaults to Judge0 when no provider is specified. No program is executed by the app server. Documents and account history require the existing Supabase tables and storage. Keep provider secrets on the backend. Review the selected data before sharing a passage in a room.
- Dashboard layout, personal whiteboard, drafts, calculator values and offline cards are stored in this browser under the Firebase user ID. Use a private device for personal data. Disable the offline copy from Flashcards when finished.

## Daily study

- Semester planner highlights the next session, unfinished work and due cards. Use the adaptive plan to preview a replacement schedule. In automatic mode the AI planner uses essentials below 8 total hours, high marks at 8 to under 30 hours, and mastery from 30 hours. The manual planner compares weekly availability with the estimated workload. These are planning heuristics. No score is guaranteed.
- Focus opens a fullscreen in-app timer on the dashboard or from a lesson. The timer restores on reload and includes an emergency exit. Browser and operating system shortcuts are still available.
- Coding lab prepares two original exercises on the first visit each day. Enter a company and role to adapt the set. The selected goal is saved to the account. For an offline AI provider the server offers a clearly labeled practice bank. Code drafts are browser-local. Java users should use class Main. The daily runner adjusts the public Main declaration for Wandbox.
- Use the video gallery inside a live room for calls. A shared screen takes the camera slot. Other participants must join a call to receive media.
- Portfolio displays skills, achievements, credentials and filterable projects. Review for a job opens the career workspace. Import the portfolio there before requesting feedback.

## Verification

- `pnpm test` runs Vitest component and Axios adapter tests. Test fixtures are isolated from the application.
- `pnpm browser` uses installed Chrome and a temporary Vite server for signed-out access, navigation, graph, calendar, tutor rendering, search and focus timer interactions.
- On Windows run `..\\backend\\.venv\\Scripts\\python.exe tests/backend.py` to compare the schema and check access controls using FastAPI TestClient.
- After a backend contract change retrieve /openapi.json from the running backend into openapi.json, review the diff and run `node generate.cjs`. This regenerates operation definitions and request types. Forms read the same schema. FastAPI leaves several success bodies untyped, so view data is handled dynamically.
- For deployment verification sign in with an authorized test account, upload a course PDF, review extracted content, generate a plan and notes, export a PDF, test tutor decisions and citations, generate a map and submit a coding challenge. These flows require configured backend providers and may persist data or consume provider quota.

## Workspace controls

- Use Ctrl+K or Cmd+K to find pages and actions. Collapse the sidebar to make more room on smaller laptops.
- In AI Tutor use Enter to send and Shift+Enter to add a line. Select PDFs under Attach PDF or enable searching all indexed material. With no selection the tutor uses general study chat. Use History to reopen, rename, pin or delete saved chats. Quizzes use the server answer key and show a local practice score only.
- The dashboard timer uses local storage for its deadline. It does not mark sessions complete or add study hours. Update a session on the semester calendar to record progress.
- The Three.js companion uses reduced motion when requested by the device. A local transparent render takes over without WebGL. Regenerate it using node tests/render-companion.mjs after changing the scene.
