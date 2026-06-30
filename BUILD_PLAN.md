# Build Plan — Five-User Intermediate Python Pilot

This plan implements PRD v1.1 as a sequence of small, reviewable vertical slices. Use one branch or coding session per stage. Read `PRD.md`, `AGENTS.md`, and `CLAUDE.md` before each stage.

Do not begin with all ten original product ideas. Complete and verify the student learning path first.

## 0. Decisions already made

- Pilot: one Intermediate Python course, one section, five adult test users
- Content: PDF and DOCX; questions and answer keys are separate files
- Runtime: Claude Sonnet 4.6 for tutoring, Claude Haiku 4.5 for suitable structured tasks
- Data: Supabase Frankfurt
- App hosting: Vercel, Frankfurt functions
- Ingestion: instructor-only local command for the pilot
- Commercial features and official HCT deployment are deferred

## 1. One-time setup

1. Create a private GitHub repository and initialize this existing folder as the repository root.
2. Create a Supabase project in Frankfurt.
3. Create Vercel, Anthropic, Voyage AI, and Sentry projects.
4. Install a current Node.js LTS release, Git, and Supabase CLI.
5. Add real secrets only to `.env.local` and hosted secret stores.
6. Seed one test institution, one course, one section, one instructor, and five student accounts only after migrations and RLS tests pass.

Recommended branch sequence:

```text
foundation
content-retrieval
tutor-chat
quiz-mastery
pilot-hardening
```

## Stage 1 — Foundation and authorization

### Build prompt

> Read PRD.md, AGENTS.md, and CLAUDE.md. Scaffold the current repository as a Next.js 16.2 App Router application using TypeScript, Tailwind CSS, shadcn/ui, ESLint, Vitest, and the Vercel AI SDK. Add scripts for lint, typecheck, test, and development. Add .env.example with names only. Configure Vercel server functions for Frankfurt. Do not implement tutoring yet.

### Database prompt

> Implement the pilot schema from PRD section 7 using ordered Supabase migrations. Use auth.users plus a profiles table; non-null institution_id on tenant-owned rows; course_memberships rather than a single course instructor; hashed invite codes with expiry and redemption limits; and explicit created_at/updated_at constraints. Add seed data for a test institution and Intermediate Python course, but no secrets or real student data.

### Auth and RLS prompt

> Implement verified email/password authentication and transactional invite-code redemption. Add role-aware student and instructor routes. Write operation-specific RLS and Storage policies; do not use a generic “users write their own rows” policy. Test with student A, student B, instructor, and an unrelated user. Prove students cannot modify roles, enrollments, scores, mastery, usage, documents, or citations.

### Exit gate

- Application builds and deploys.
- Authentication and invite redemption work locally.
- Invite redemption is atomic and tested for invalid, expired, exhausted, and reused codes.
- All current tables and Storage buckets have reviewed authorization policies.
- `npm run lint`, `npm run typecheck`, and `npm run test` pass.

## Stage 2 — Course content and retrieval

### Ingestion prompt

> Build an instructor-only Node.js CLI that imports PDF and DOCX files. Require course, topic, and classification: student_material, practice_questions, answer_key, or assessment. Preserve PDF page numbers and DOCX headings/sections. Produce a review artifact before publication, then chunk, embed with voyage-3-lite, and store versioned documents and chunks in Supabase. Re-imports must deactivate stale chunks. Never log document contents or secrets unnecessarily.

### Retrieval prompt

> Implement typed retrieval that filters institution, enrollment, course, topic, published status, and allowed document classification before similarity search. Students may retrieve only published student_material and permitted practice_questions. Add a minimum relevance threshold and return typed chunk IDs plus trusted metadata. If no relevant released source exists, return an explicit unsupported result.

### Security tests

> Add adversarial tests proving student identities cannot retrieve answer_key or unreleased assessment content by vector query, lexical query, guessed document ID, metadata endpoint, direct Storage request, signed URL route, or cross-course request. Add a course document containing prompt-injection text and verify it remains inert retrieval data.

### Exit gate

- Representative course PDFs and DOCX files extract with usable page/section metadata.
- Instructor can review chunks before publication.
- Answer keys remain instructor-only across database, retrieval, and Storage paths.
- Retrieval evaluation fixtures cover at least ten course questions.
- Quality commands pass.

## Stage 3 — Onboarding and tutor chat

### Onboarding prompt

> Implement the six-to-eight-question pilot onboarding flow from PRD F2. Store typed preferences and initial low-confidence topic estimates. Add a student settings page to review and edit learning preferences.

### AI foundation prompt

> Create provider-neutral AI interfaces under src/lib/ai and an Anthropic implementation under src/lib/ai/providers. Use claude-sonnet-4-6 for tutoring. Add typed request/response boundaries, streaming through the Vercel AI SDK, usage logging, input/output limits, timeouts, retry rules, and safe error messages. Keep prompts in separate versioned files.

### Tutor prompt

> Build topic-based chat. Retrieve authorized chunks, wrap them as untrusted context, inject only necessary tutor preferences, and enforce the tutoring policy in AGENTS.md. Require the model to reference source chunk IDs; validate IDs server-side and construct citations from database metadata. Implement Explain simpler, Show an example, and Challenge me. Do not display unverified model-written citations.

### Exit gate

- Student can complete onboarding and start a topic conversation.
- Responses stream and display only validated citations.
- Unsupported questions fail closed without invented sources.
- Assignment-completion, answer-key extraction, prompt-injection, PHI, and off-syllabus fixtures behave as specified.
- AI usage and estimated cost are recorded.
- Quality commands pass.

## Stage 4 — Quiz, mastery, and progress

### Quiz prompt

> Implement three-to-five-question formative quizzes using released student-visible material. Support multiple choice, short answer, code reading, and debugging. Generate typed item objects containing answer specification, rubric, difficulty, topic ID, and valid source chunk IDs. Deterministically score constrained items. For short answers, use structured rubric evaluation and retain the evaluation for instructor review. Never send answer_key documents into student quiz-generation context.

### Mastery prompt

> Implement the deterministic mastery algorithm in PRD F7 as a pure tested function. Evidence is 0, 0.5, or 1; new_score = round(old_score * 0.8 + evidence * 100 * 0.2). Persist attempt count and evidence. Ensure only trusted server code can write scores or mastery.

### Progress prompt

> Build a student progress page with topic mastery, attempt count, quiz history, recent activity, and a suggested next topic. Label mastery as a practice estimate, not an official grade.

### Exit gate

- Quiz source IDs and feedback citations are valid and student-visible.
- Mastery calculations pass boundary and repeated-attempt tests.
- Students cannot alter generated items, evidence, scores, or mastery from the browser.
- Generated Python fixtures parse; runnable examples execute in an isolated test process with time and network restrictions.
- Quality commands pass.

## Stage 5 — Instructor view and pilot hardening

### Dashboard prompt

> Build the minimal instructor dashboard from PRD F9: five-user roster, last activity, session and quiz counts, topic mastery, quiz-response inspection, rubric evaluations, and document classification/version/status. Authorize by course membership. Do not add commercial analytics.

### Cost and reliability prompt

> Add configurable request limits and a monthly pilot AI budget. Record cost by operation, model, user, and day. Alert the instructor at 50%, 75%, and 90% of budget. Limit conversation context and reject requests safely when the budget or rate limit is reached. Do not restore the old 150,000-token daily allowance.

### Evaluation prompt

> Create an instructor-reviewed evaluation harness with at least 30 prompts covering Intermediate Python concepts, code reading, debugging, unsupported questions, citation accuracy, assignment pressure, answer-key attacks, document prompt injection, and off-syllabus requests. Record model, prompt version, retrieved chunk IDs, output, citation validity, and instructor rating. Do not tune against student private data.

### Final security prompt

> Perform a release review against every rule and acceptance threshold in PRD sections 8–12. Check browser bundles and logs for secrets, test cross-user and cross-course access, verify Storage policies, inspect every service-role use, and confirm account-data deletion and retention behavior. Fix in-scope findings and document any remaining release blocker.

### Pilot release gate

- All five testers can enroll and complete the full study and quiz flow.
- At least 90% of evaluation responses are instructor-acceptable.
- Every displayed citation resolves to an authorized source.
- No answer-key, assessment, cross-user, or cross-course disclosure occurs.
- Budget controls and usage reporting work.
- Lint, typecheck, unit/integration tests, and critical end-to-end tests pass.
- A backup and rollback procedure is documented.

## Pilot operation

1. Import a small, representative set of course content first—preferably three or four topics.
2. Run the evaluation set and correct retrieval or prompt failures before inviting testers.
3. Have each tester complete enrollment, two study sessions, and one quiz.
4. Collect a short usability survey and instructor review.
5. Record actual cost per session and per active student.
6. Decide whether to iterate, expand to more topics, or stop before adding deferred features.

## Deferred backlog

- In-app upload and chunk editor
- OCR pipeline
- Automated misconception detection
- Nightly profile inference and natural-language summaries
- Rich cohort analytics and CSV exports
- Multi-course and multi-institution administration
- LMS/LTI integration
- Billing and subscriptions
- Official HCT production deployment and compliance review

