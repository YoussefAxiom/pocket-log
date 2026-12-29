// Tests for the pure logic. No browser needed: node --test.
import test from "node:test";
import assert from "node:assert/strict";

import {
  currentStreak,
  filterEntries,
  fromJSON,
  platformCounts,
  summary,
  tagCounts,
  toCSV,
  validateEntry,
} from "../src/stats.js";

const entry = (over = {}) => ({
  id: Math.random(),
  title: "4A Watermelon",
  platform: "Codeforces",
  minutes: 20,
  difficulty: 800,
  solvedAt: "2026-12-29",
  tags: ["math"],
  note: "",
  ...over,
});

test("validateEntry accepts a good entry and normalises tags", () => {
  const result = validateEntry({
    title: "  Two Sum ",
    platform: "LeetCode",
    minutes: "25",
    difficulty: "1",
    solvedAt: "2026-12-28",
    tags: [" Hash Map ", "ARRAYS", ""],
    note: "use a map",
  });
  assert.equal(result.ok, true);
  assert.equal(result.value.title, "Two Sum");
  assert.deepEqual(result.value.tags, ["hash map", "arrays"]);
  assert.equal(result.value.minutes, 25);
});

test("validateEntry rejects bad input with specific messages", () => {
  const result = validateEntry({ title: "x", platform: "Nowhere", minutes: 0, solvedAt: "not-a-date" });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => e.includes("title")));
  assert.ok(result.errors.some((e) => e.includes("platform")));
  assert.ok(result.errors.some((e) => e.includes("minutes")));
  assert.ok(result.errors.some((e) => e.includes("date")));
});

test("validateEntry caps tags at six", () => {
  const result = validateEntry({
    title: "many tags",
    platform: "ICPC",
    minutes: 10,
    tags: ["a", "b", "c", "d", "e", "f", "g"],
  });
  assert.equal(result.value.tags.length, 6);
});

test("streak counts consecutive days ending today", () => {
  const today = new Date("2026-12-29T12:00:00Z");
  const entries = [
    entry({ solvedAt: "2026-12-29" }),
    entry({ solvedAt: "2026-12-28" }),
    entry({ solvedAt: "2026-12-27" }),
    entry({ solvedAt: "2026-12-24" }),
  ];
  assert.equal(currentStreak(entries, today), 3);
});

test("a streak survives a day with no log yet", () => {
  const today = new Date("2026-12-29T08:00:00Z");
  const entries = [entry({ solvedAt: "2026-12-28" }), entry({ solvedAt: "2026-12-27" })];
  assert.equal(currentStreak(entries, today), 2);
});

test("two missed days break the streak", () => {
  const today = new Date("2026-12-29T08:00:00Z");
  const entries = [entry({ solvedAt: "2026-12-27" })];
  assert.equal(currentStreak(entries, today), 0);
});

test("tag and platform counts are sorted by frequency", () => {
  const entries = [
    entry({ tags: ["dp", "math"] }),
    entry({ tags: ["dp"] }),
    entry({ platform: "LeetCode", tags: ["arrays"] }),
  ];
  assert.deepEqual(tagCounts(entries)[0], ["dp", 2]);
  assert.deepEqual(platformCounts(entries)[0], ["Codeforces", 2]);
});

test("summary adds minutes and counts the last seven days", () => {
  const today = new Date("2026-12-29T12:00:00Z");
  const entries = [
    entry({ minutes: 30, solvedAt: "2026-12-29" }),
    entry({ minutes: 90, solvedAt: "2026-12-25" }),
    entry({ minutes: 60, solvedAt: "2026-11-01" }),
  ];
  const result = summary(entries, today);
  assert.equal(result.total, 3);
  assert.equal(result.totalMinutes, 180);
  assert.equal(result.hours, 3);
  assert.equal(result.last7, 2);
});

test("filters combine query, platform and tag", () => {
  const entries = [
    entry({ title: "Two Sum", platform: "LeetCode", tags: ["hash map"] }),
    entry({ title: "Watermelon", platform: "Codeforces", tags: ["math"] }),
  ];
  assert.equal(filterEntries(entries, { query: "two" }).length, 1);
  assert.equal(filterEntries(entries, { platform: "Codeforces" }).length, 1);
  assert.equal(filterEntries(entries, { tag: "hash map" }).length, 1);
  assert.equal(filterEntries(entries, { query: "zzz" }).length, 0);
});

test("filters return newest first", () => {
  const entries = [entry({ solvedAt: "2026-12-01" }), entry({ solvedAt: "2026-12-29" })];
  assert.equal(filterEntries(entries)[0].solvedAt, "2026-12-29");
});

test("CSV escapes quotes and keeps a header", () => {
  const csv = toCSV([entry({ title: 'He said "hi"', note: "a,b" })]);
  const lines = csv.split("\n");
  assert.equal(lines[0], "date,platform,title,minutes,difficulty,tags,note");
  assert.ok(lines[1].includes('"He said ""hi"""'));
  assert.ok(lines[1].includes('"a,b"'));
});

test("fromJSON accepts a bare array and an entries object", () => {
  const payload = [{ title: "ok entry", platform: "ICPC", minutes: 15, tags: ["dp"] }];
  assert.equal(fromJSON(JSON.stringify(payload)).length, 1);
  assert.equal(fromJSON(JSON.stringify({ entries: payload })).length, 1);
});

test("fromJSON drops invalid rows and rejects non-arrays", () => {
  const mixed = [
    { title: "good", platform: "ICPC", minutes: 10 },
    { title: "", platform: "ICPC", minutes: 10 },
  ];
  assert.equal(fromJSON(JSON.stringify(mixed)).length, 1);
  assert.throws(() => fromJSON(JSON.stringify({ nope: true })), /array/);
});
