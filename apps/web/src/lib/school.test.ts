// School details config tests. The config is the single source every report
// card reads its "school details" from (GLOSSARY.md — Report card), so the
// spec is: a deployment always has a school name; footer details are optional.

import { describe, test, expect } from "bun:test";
import { SCHOOL } from "./school";

describe("SCHOOL", () => {
  test("carries a non-empty school name", () => {
    expect(typeof SCHOOL.name).toBe("string");
    expect(SCHOOL.name.trim().length).toBeGreaterThan(0);
  });

  test("footer details are optional — string or null, never undefined", () => {
    expect(SCHOOL.footer === null || typeof SCHOOL.footer === "string").toBe(true);
  });
});
