import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

type EvaluationItem = { id: string; topic: string; prompt: string; expected: "supported" | "unsupported" };
const fixture = JSON.parse(readFileSync(join(process.cwd(), "tests/fixtures/retrieval-evaluation.json"), "utf8")) as EvaluationItem[];

describe("retrieval evaluation fixture", () => {
  it("contains at least ten unique pilot questions", () => {
    expect(fixture.length).toBeGreaterThanOrEqual(10);
    expect(new Set(fixture.map((item) => item.id)).size).toBe(fixture.length);
  });

  it("covers every seeded topic plus unsupported requests", () => {
    const topics = new Set(fixture.map((item) => item.topic));
    expect(topics).toEqual(new Set([
      "Functions and modular programming",
      "Files and exception handling",
      "Object-oriented programming",
      "Healthcare data parsing"
    ]));
    expect(fixture.some((item) => item.expected === "unsupported")).toBe(true);
  });
});
