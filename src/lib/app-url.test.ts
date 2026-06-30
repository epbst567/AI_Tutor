import { afterEach, describe, expect, it } from "vitest";
import { getAppUrl } from "./app-url";

const original = process.env.NEXT_PUBLIC_APP_URL;

afterEach(() => {
  process.env.NEXT_PUBLIC_APP_URL = original;
});

describe("getAppUrl", () => {
  it("uses local development URL by default", () => {
    delete process.env.NEXT_PUBLIC_APP_URL;
    expect(getAppUrl()).toBe("http://localhost:3000");
  });

  it("accepts HTTPS deployment URLs", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://tutor.example.test/";
    expect(getAppUrl()).toBe("https://tutor.example.test");
  });

  it("rejects insecure remote URLs", () => {
    process.env.NEXT_PUBLIC_APP_URL = "http://tutor.example.test";
    expect(() => getAppUrl()).toThrow("must use HTTPS");
  });
});

