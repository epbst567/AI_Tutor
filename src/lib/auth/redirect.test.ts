import { describe, expect, it } from "vitest";
import { safeNextPath } from "./redirect";

describe("safeNextPath", () => {
  it("accepts internal paths", () => {
    expect(safeNextPath("/enroll?from=login")).toBe("/enroll?from=login");
  });

  it.each([null, "", "https://evil.test", "//evil.test", "/\\evil.test", "/student\nSet-Cookie: bad"])(
    "rejects unsafe redirect value %s",
    (value) => {
      expect(safeNextPath(value)).toBe("/student");
    }
  );
});
