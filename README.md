# Health Informatics AI Tutor

Five-user pilot of a course-grounded AI tutor for an Intermediate Python course.

## Current status

Stage 1 foundation is implemented: Next.js application shell, Supabase schema, verified-email authentication, invite redemption, role-protected routes, RLS policies, and baseline tests. Tutoring remains a later stage described in `BUILD_PLAN.md`.

Stage 2 content tooling is implemented: PDF page extraction, DOCX section extraction, review artifacts, Voyage embeddings, versioned private Storage/database commit, and typed student retrieval. Live commit and retrieval require connected Supabase and Voyage credentials.

## Local setup

### Requirements

- Node.js 20.9 or newer
- A Supabase project, or Docker Desktop for the local Supabase stack
- Anthropic and Voyage API keys are not needed until the tutoring and ingestion stages

### Application

1. Copy `.env.example` to `.env.local`.
2. Add the public Supabase URL and anon key.
3. Add the service-role key only for trusted server jobs and integration-test setup.
4. Install and run:

```bash
npm install
npm run dev
```

### Local Supabase

With Docker Desktop running:

```bash
npm run supabase:start
npm run supabase:reset
```

The local-only seed invite code is `PYTHON-PILOT-LOCAL`. Never use this code in a hosted environment.

### Hosted Supabase

Apply files from `supabase/migrations/` through the Supabase CLI or a reviewed deployment pipeline. Do not paste schema changes into production ad hoc. Create hosted invite codes with unique random values and store only their SHA-256 hashes.

## Checks

```bash
npm run lint
npm run typecheck
npm run test
```

Live RLS integration tests require a disposable Supabase environment:

```powershell
$env:RUN_RLS_INTEGRATION="true"
npm run test
```

Do not run destructive integration tests against a production project.

## Course-content ingestion

Place representative pilot PDF/DOCX files in the local `pilot-materials/` directory. Its contents are ignored by Git.

Prepare a local review file without uploading anything:

```bash
npm run ingest -- prepare \
  --file "C:/course/week-1.docx" \
  --course-id "COURSE_UUID" \
  --topic-id "TOPIC_UUID" \
  --title "Week 1: Functions" \
  --classification student_material \
  --publish
```

Valid classifications are `student_material`, `practice_questions`, `answer_key`, and `assessment`.

Open generated JSON under `ingestion-reviews/`. Inspect every chunk, correct extracted text when needed, and set each chunk's `approved` field to `true`. Review files are ignored by Git because they contain course content and local file paths.

Finalize edited hashes and global approval:

```bash
npm run ingest -- approve --review "ingestion-reviews/week-1.review.json"
```

Finalization fails unless every chunk is approved. It recalculates hashes after instructor edits.

Commit an approved review to the connected Supabase project:

```bash
npm run ingest -- commit --review "ingestion-reviews/week-1.review.json"
```

`answer_key` and `assessment` documents are forced to instructor-only reviewed status even if a publish flag is present. Never commit review JSON files or production invite codes.

Successful re-import creates a new document version. Activation archives old versions and removes old chunks from search only after new embedded chunks exist. Failed new versions do not replace working content.

Student retrieval uses `src/lib/retrieval/student.ts`. It embeds queries as `query`, calls the RLS-enforced `match_student_document_chunks` function, records embedding usage, and returns an explicit unsupported result when no released source meets the relevance threshold.

## Security notes

- Students can never retrieve `answer_key` or unreleased `assessment` documents.
- Browser clients cannot update roles, enrollment, scores, mastery, usage, or citations.
- The Supabase service-role key must never enter client code.
- Do not enter PHI, patient identifiers, or real clinical records.

See `PRD.md` and `AGENTS.md` for complete requirements.
