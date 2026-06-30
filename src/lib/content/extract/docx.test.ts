import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { extractDocx, parseMammothHtml } from "./docx";

describe("DOCX section extraction", () => {
  it("uses headings as trusted section metadata", () => {
    const units = parseMammothHtml([
      "<h1>Functions &amp; Modules</h1>",
      "<p>Functions can return values.</p>",
      "<h2>Error Handling</h2>",
      "<p>Use <strong>try</strong> for risky work.</p>"
    ].join(""));

    expect(units).toEqual([
      { text: "Functions can return values.", pageNumber: null, sectionName: "Functions & Modules" },
      { text: "Use try for risky work.", pageNumber: null, sectionName: "Error Handling" }
    ]);
  });

  it("uses a stable fallback section when headings are absent", () => {
    expect(parseMammothHtml("<p>Course introduction</p>")[0]).toMatchObject({ sectionName: "Document" });
  });

  it("extracts text from a real DOCX package", async () => {
    const fixture = join(process.cwd(), "node_modules/mammoth/test/test-data/single-paragraph.docx");
    const result = await extractDocx(fixture);
    expect(result.units.length).toBeGreaterThan(0);
    expect(result.units[0].sectionName).toBe("Document");
    expect(result.units[0].text.length).toBeGreaterThan(0);
  });
});
