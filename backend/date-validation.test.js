import test from "node:test";
import assert from "node:assert/strict";
import { isValidIsoDate, isValidIsoMonth } from "./date-validation.js";

test("accepts valid ISO calendar months", () => {
  assert.equal(isValidIsoMonth("2026-01"), true);
  assert.equal(isValidIsoMonth("2026-12"), true);
});

test("rejects invalid ISO calendar months", () => {
  for (const value of ["2026-00", "2026-13", "2026-1", "", null, 202612]) {
    assert.equal(isValidIsoMonth(value), false);
  }
});

test("accepts real ISO calendar dates, including leap days", () => {
  assert.equal(isValidIsoDate("2026-12-28"), true);
  assert.equal(isValidIsoDate("2024-02-29"), true);
});

test("rejects malformed and impossible ISO calendar dates", () => {
  for (const value of ["2025-02-29", "2026-02-30", "2026-13-01", "2026-1-01", "", null, 20261228]) {
    assert.equal(isValidIsoDate(value), false);
  }
});
