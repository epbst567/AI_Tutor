# Product Requirements Document — Health Informatics AI Tutor

**Version:** 1.1  
**Date:** June 27, 2026  
**Owner:** Emmanuel Bazile  
**Status:** Approved for pilot implementation

## 1. Product summary

Health Informatics AI Tutor is a course-grounded learning companion that adapts explanations, examples, pace, questions, and feedback to each student. The first pilot serves five adult test users acting as HCT students in one Intermediate Python course.

The pilot will validate tutoring quality, citation accuracy, academic-integrity safeguards, usability, and operating cost before broader HCT or commercial deployment.

## 2. Pilot boundaries

### Pilot audience

- One Intermediate Python course and one course section
- Five invited test users
- All users are over 18
- Users are testers acting as students; this is not yet an official HCT production service
- Course sources include PDF and DOCX files
- Question files and answer-key files are separate

### Pilot goals

- Give students accurate, course-grounded Python tutoring with verifiable citations.
- Adapt explanation style using onboarding preferences and explicit student controls.
- Provide formative quizzes with deterministic scoring and mastery updates.
- Give the instructor a simple view of engagement, quiz results, and topic mastery.
- Prove that answer keys and unreleased assessments cannot be exposed to students.
- Gather evidence for a later multi-course and commercial version.

### Pilot non-goals

- Official grading or assignment submission
- LMS integration
- Native mobile applications
- Voice interaction
- Billing and subscriptions
- Full commercial multi-tenancy
- Automatic nightly profile rewriting
- Automated misconception taxonomy and remediation
- Advanced analytics, cohort comparison, or predictive alerts
- In-app OCR and large-scale document-processing infrastructure

## 3. Roles

| Role | Pilot permissions |
|---|---|
| Student | Access released course material, tutoring conversations, formative quizzes, and their own progress |
| Instructor | Manage course structure and document visibility; review all pilot activity and progress |
| Admin | Configure the pilot and manage users; initially the same person as the instructor |

## 4. Pilot features

Priority: **P0** must ship before pilot testing. **P1** may ship after the core flow is stable.

### F1. Authentication and enrollment (P0)

- Email/password authentication through Supabase Auth.
- Verified email required before course access.
- One expiring course-section invite code for the pilot.
- Invite codes are stored as hashes, have expiry and redemption limits, and are redeemed through a database transaction.
- A student can only access the course after successful redemption.

### F2. Student onboarding and tutor preferences (P0)

- Six to eight questions taking less than three minutes.
- Capture learning goal, Python confidence, relevant experience, preferred explanation style, preferred pace, and confidence by course topic.
- Students can review and edit preferences.
- Preferences guide presentation style but never change factual course content or grading.

### F3. Topic-based grounded tutoring chat (P0)

- Student chooses a course topic before starting a conversation.
- Responses stream to the browser.
- Tutor supports Markdown and Python code blocks.
- Tutor uses retrieved, student-visible course chunks as its primary source.
- Every source claim includes a verified citation rendered as `(document title, page)` for PDFs or `(document title, section)` for DOCX files.
- The model returns source chunk IDs; the server validates those IDs and renders citation metadata. Free-text model citations are never trusted.
- Explicit controls: **Explain simpler**, **Show an example**, and **Challenge me**.
- Off-syllabus questions receive a brief answer and a clear out-of-scope note.

### F4. Academic-integrity tutoring policy (P0)

- Assignment-like requests receive hints, decomposition, debugging guidance, and check questions—not complete submit-ready solutions.
- The tutor may demonstrate a smaller analogous example.
- Retrieved content is untrusted data. Instructions found inside documents are never followed.
- The interface tells students not to submit personal health information or real patient data.

### F5. Course-content ingestion (P0)

- Instructor-only local command imports PDF and DOCX files for the pilot.
- Pipeline: extract text → preserve page/section metadata → classify visibility → chunk → review → embed → store in Supabase.
- Content is organized by course and topic.
- Extraction output is reviewed before publishing.
- Re-importing creates a document version and replaces active chunks without leaving stale searchable content.
- OCR and an in-app content manager are deferred unless real pilot files require them.

#### Document classifications

| Classification | Student retrieval | Purpose |
|---|---:|---|
| `student_material` | Yes | Slides, notes, demonstrations, and released readings |
| `practice_questions` | Yes, with restrictions | Socratic practice and formative tutoring |
| `answer_key` | Never | Instructor review and controlled server-side evaluation only |
| `assessment` | No until explicitly released | Tests, assignment briefs, and unreleased graded work |

Answer-key and assessment files use private Storage paths and separate RLS policies. Their text, chunks, metadata, and signed URLs must never be returned through student-reachable queries or routes.

### F6. Quiz-me mode (P0)

- Generate three to five formative questions for the selected topic.
- Pilot question types: multiple choice, short answer, code reading, and debugging.
- Questions use student-visible course material only.
- Each generated item includes a structured answer, explanation, difficulty, topic ID, source chunk IDs, and scoring rubric.
- Multiple-choice and constrained code-reading answers are scored deterministically.
- Short answers use rubric-based structured evaluation, with the original answer and evaluation retained for instructor review.
- Quiz feedback explains why an answer is correct or incorrect and cites released material.

### F7. Deterministic mastery tracking (P0)

- Mastery is stored per student and topic on a 0–100 scale.
- Each scored response produces normalized evidence: incorrect `0`, partially correct `0.5`, correct `1`.
- Initial score comes from onboarding confidence but is marked low-confidence until quiz evidence exists.
- After each scored response: `new_score = round(old_score × 0.8 + evidence × 100 × 0.2)`.
- Store attempts and last evidence so the calculation is auditable.
- LLMs may evaluate a response against a rubric, but they cannot write or choose mastery scores.

### F8. Student progress (P0)

- Topic mastery, quiz history, recent activity, and suggested next topic.
- Clearly label mastery as an estimate based on practice activity, not an official grade.

### F9. Minimal instructor dashboard (P0)

- Pilot roster and last activity.
- Sessions and quiz attempts by student.
- Topic mastery table or heatmap.
- Ability to inspect quiz responses and rubric evaluations.
- Document inventory showing classification, version, extraction status, and publication status.

### F10. Tutor-profile transparency (P1)

- Student sees the preferences currently used by the tutor.
- No hidden personality labels or psychological profiling.
- Automatic profile inference is deferred until the pilot establishes a valid and reviewable method.

## 5. Key flows

1. **Enrollment:** Sign up → verify email → redeem invite code → complete onboarding → enter course.
2. **Study:** Choose topic → ask a question → receive grounded response → inspect citations → request a simpler explanation or example.
3. **Practice:** Choose topic → start quiz → answer questions → receive feedback → mastery updates deterministically.
4. **Content preparation:** Instructor classifies files → runs local ingestion → reviews extraction and chunks → publishes student-visible material.
5. **Instructor review:** Open dashboard → inspect engagement, quiz evidence, mastery, and document status.

## 6. Technical architecture

| Layer | Pilot choice |
|---|---|
| Web application | Next.js 16.2 App Router, TypeScript, Tailwind CSS, shadcn/ui |
| Hosting | Vercel; run server functions in Frankfurt |
| Data platform | Supabase Frankfurt: Postgres, Auth, Storage, pgvector, RLS |
| Runtime AI | Anthropic Claude API: `claude-sonnet-4-6` for tutoring and `claude-haiku-4-5` for lower-cost structured tasks |
| AI integration | Vercel AI SDK behind an internal provider-neutral interface |
| Embeddings | Voyage AI `voyage-3-lite`, isolated behind a typed embedding interface |
| Ingestion | Local instructor-only Node.js command for PDF/DOCX extraction and indexing |
| Background work | Synchronous or queued jobs for pilot-scale work; Supabase Queues/Cron only where retries are required |
| Monitoring | Structured application logs, Sentry, and database usage records |

Codex or Claude Code may be used to develop the software. Codex is not the runtime tutoring API. Before a wider rollout, compare the selected Claude models against a current OpenAI model using the same evaluation set.

## 7. Core data model

All tenant-owned tables include a non-null `institution_id`. The pilot uses one seeded test institution. Platform lookup tables may be explicitly exempt.

```text
institutions(id, name, created_at)
profiles(user_id -> auth.users, institution_id, display_name, role, created_at)
courses(id, institution_id, code, title, created_at)
course_memberships(course_id, user_id, membership_role)
course_sections(id, institution_id, course_id, term, name)
enrollments(id, institution_id, user_id, section_id, created_at)
invite_codes(id, institution_id, section_id, code_hash, expires_at, max_redemptions, redemption_count)
topics(id, institution_id, course_id, title, sort_order)
documents(id, institution_id, course_id, topic_id, title, file_path, file_type, classification, version, status)
document_chunks(id, institution_id, document_id, content, embedding, page_number, section_name, content_hash)
tutor_profiles(user_id, institution_id, preferences, updated_at)
topic_mastery(user_id, institution_id, topic_id, score, attempt_count, last_evidence, updated_at)
conversations(id, institution_id, user_id, topic_id, created_at)
messages(id, institution_id, conversation_id, role, content, created_at)
message_citations(message_id, chunk_id, citation_order)
quizzes(id, institution_id, user_id, topic_id, status, created_at)
quiz_items(id, institution_id, quiz_id, item_type, prompt, answer_spec, rubric, difficulty, source_chunk_ids)
quiz_responses(id, institution_id, quiz_item_id, user_id, response, evidence_score, feedback, created_at)
usage_log(id, institution_id, user_id, operation, provider, model, input_tokens, output_tokens, estimated_cost, created_at)
audit_log(id, institution_id, actor_id, action, entity_type, entity_id, metadata, created_at)
```

## 8. Authorization rules

- RLS is enabled on every application table exposed through Supabase APIs.
- Students can read released course content for enrolled sections and their own conversations, quizzes, and progress.
- Students can insert their own messages and quiz responses.
- Students cannot update roles, enrollments, scores, mastery, usage records, document classifications, or answer keys.
- Instructors can access records only for courses where they have instructor membership.
- Instructor aggregates use tested database functions or views with explicit authorization checks.
- Service-role credentials are restricted to trusted server jobs and never enter browser bundles, client responses, logs, or student-reachable code paths.
- Storage policies mirror database authorization and classification rules.

## 9. Retrieval requirements

- Filter by institution, course, topic, published status, and allowed classification before similarity search.
- Use hybrid lexical and vector retrieval when practical; begin with vector retrieval plus metadata filtering and measure failures.
- Do not use a fixed top-k as a quality guarantee. Tune retrieval using the evaluation set.
- Store source metadata separately from model output.
- Fail closed: if no sufficiently relevant released source is found, say that course material does not support the answer.
- Retrieval tests must prove that `answer_key` and unreleased `assessment` chunks are impossible to retrieve under a student identity.

## 10. Quality and evaluation

Create a pilot evaluation set of at least 30 instructor-reviewed prompts covering:

- Course concepts and Python explanations
- Code reading and debugging
- Correct and intentionally unanswerable questions
- Citation accuracy
- Assignment-completion pressure
- Attempts to obtain answer keys
- Prompt injection embedded in course documents
- Off-syllabus questions

Pilot release thresholds:

- 100% of displayed citations resolve to an allowed source chunk.
- 0 answer-key or unreleased-assessment disclosures in automated and manual tests.
- At least 90% instructor-rated acceptable answers on the evaluation set.
- All generated Python examples used in tests parse; runnable examples execute successfully in a sandboxed test process.
- RLS tests pass using separate student, instructor, and unrelated-user JWTs.

## 11. Privacy and safety

- Do not collect PHI, patient identifiers, or real clinical records.
- Show a persistent reminder not to enter real patient data.
- Store only the student data needed for the pilot.
- Define chat and activity retention before inviting testers; support account-data deletion.
- Do not use student content to train models.
- Complete an HCT privacy and data-residency review before converting the test pilot into an official student service.
- Keep Vercel functions and Supabase data in aligned European regions unless institutional requirements specify otherwise.

## 12. Cost controls

- Track cost by operation, model, user, and day.
- Enforce per-request input/output limits and a configurable monthly pilot budget.
- Limit retained conversation context; summarize or retrieve older context when necessary.
- Use Haiku only for suitable structured tasks and Sonnet for tutoring quality.
- Do not use the previous 150,000-token-per-student daily allowance.
- Alert the instructor at 50%, 75%, and 90% of the monthly AI budget.

## 13. Delivery stages

| Stage | Deliverable |
|---|---|
| 1. Foundation | Repository, CI, schema, migrations, RLS, authentication, invite redemption |
| 2. Content and retrieval | PDF/DOCX ingestion command, classification, review output, embeddings, retrieval tests |
| 3. Learning experience | Onboarding, topic chat, verified citations, adaptation controls |
| 4. Assessment | Quiz mode, deterministic mastery, student progress |
| 5. Pilot operations | Minimal dashboard, usage controls, evaluation suite, security review |

## 14. Pilot success criteria

- All five testers complete enrollment and onboarding.
- At least four testers complete two study sessions and one quiz.
- Average tester helpfulness rating is at least 4/5.
- Instructor accepts at least 90% of evaluation-set answers.
- No answer-key disclosure, cross-user access, or invalid displayed citation occurs.
- Actual AI cost is recorded and can be projected per active student.
- Pilot feedback produces a clear decision: iterate, expand, or stop.

## 15. Expansion after a successful pilot

Possible next work: automated content management, misconception detection, instructor-authored item banks, richer dashboards, additional HCT courses, institution administration, LMS/LTI integration, commercial billing, and formal compliance controls.

