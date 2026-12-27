import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isValidCalendarDate, isValidCalendarMonth, safeStringEquals } from "./security-helpers.js";

test("calendar month validation accepts valid months and rejects impossible months", () => {
  assert.equal(isValidCalendarMonth("2026-12"), true);
  assert.equal(isValidCalendarMonth("2026-01"), true);
  assert.equal(isValidCalendarMonth("2026-00"), false);
  assert.equal(isValidCalendarMonth("2026-13"), false);
  assert.equal(isValidCalendarMonth("26-01"), false);
});

test("calendar date validation checks real dates including leap years", () => {
  assert.equal(isValidCalendarDate("2024-02-29"), true);
  assert.equal(isValidCalendarDate("2025-02-28"), true);
  assert.equal(isValidCalendarDate("2025-02-29"), false);
  assert.equal(isValidCalendarDate("2026-04-31"), false);
  assert.equal(isValidCalendarDate("2026-13-01"), false);
  assert.equal(isValidCalendarDate("2026-2-01"), false);
});

test("password comparison is byte-safe and rejects mismatches", () => {
  assert.equal(safeStringEquals("private pass", "private pass"), true);
  assert.equal(safeStringEquals("private pass", "other pass"), false);
  assert.equal(safeStringEquals("", "not empty"), false);
});

test("server wires security guards into the intended endpoints", async () => {
  const source = await readFile(new URL("./server.js", import.meta.url), "utf8");
  assert.ok(source.includes('app.post("/api/assistant", apiLimiter, auth,'));
  assert.ok(source.includes('requireEnv("CLIENT_CENTER_PASSWORD")'));
  assert.ok(source.includes("express.json({ limit: WORKSTATION_MAX_BYTES })"));
  assert.equal((source.match(/Buffer\.byteLength\(payload, "utf8"\) > WORKSTATION_MAX_BYTES/g) || []).length, 3);
});

test("public portfolio AI client sends the Workstation owner token", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(html.includes("sessionStorage.getItem('rw_owner_token')"));
  assert.ok(html.includes("'Authorization':'Bearer '+ownerToken"));
});

test("inline portfolio scripts remain syntactically valid", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length > 0);
  for (const script of scripts) assert.doesNotThrow(() => new Function(script[1]));
});
