import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(join(process.cwd(), "supabase/migrations/202606270001_foundation.sql"), "utf8");

const applicationTables = [
  "institutions", "profiles", "courses", "course_memberships", "course_sections", "enrollments",
  "invite_codes", "topics", "documents", "document_chunks", "tutor_profiles", "topic_mastery",
  "conversations", "messages", "message_citations", "quizzes", "quiz_items", "quiz_responses",
  "usage_log", "audit_log"
];

describe("foundation migration contract", () => {
  it.each(applicationTables)("enables RLS on %s", (table) => {
    expect(migration).toContain(`alter table public.${table} enable row level security;`);
  });

  it("keeps student answer-key access behind classification filters", () => {
    expect(migration).toContain("classification in ('student_material', 'practice_questions')");
    expect(migration).toContain("create policy course_content_select on storage.objects");
  });

  it("does not grant student update access to protected learning records", () => {
    expect(migration).not.toMatch(/create policy .* on public\.topic_mastery for update to authenticated/i);
    expect(migration).not.toMatch(/create policy .* on public\.quiz_responses for update to authenticated/i);
    expect(migration).not.toMatch(/create policy .* on public\.usage_log for insert to authenticated/i);
  });

  it("locks invite redemption and increments only for a new enrollment", () => {
    expect(migration).toContain("for update;");
    expect(migration).toContain("if v_enrollment_rows > 0 then");
    expect(migration).toContain("redemption_count = redemption_count + 1");
  });
});
