import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(join(process.cwd(), "supabase/migrations/202606270002_content_retrieval.sql"), "utf8");

describe("content retrieval migration", () => {
  it("hard-filters student retrieval to released classifications", () => {
    expect(migration).toContain("d.status = 'published'");
    expect(migration).toContain("d.classification in ('student_material', 'practice_questions')");
    expect(migration).not.toMatch(/match_student_document_chunks[\s\S]*classification in \([^)]*answer_key/);
  });

  it("limits result count and requires active embedded chunks", () => {
    expect(migration).toContain("c.is_active");
    expect(migration).toContain("c.embedding is not null");
    expect(migration).toContain("limit greatest(1, least(p_match_count, 20))");
  });

  it("prevents publishing answer keys through version activation", () => {
    expect(migration).toContain("v_document.classification in ('student_material', 'practice_questions')");
  });
});
