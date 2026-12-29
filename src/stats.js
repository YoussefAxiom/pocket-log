// Pure logic for the practice log: no DOM, no IndexedDB, so it can be tested
// with plain node and reused by the UI.

export const PLATFORMS = ["Codeforces", "LeetCode", "ICPC", "HackerRank", "Other"];

export function validateEntry(input) {
  const errors = [];
  const title = (input.title || "").trim();
  if (title.length < 2) errors.push("title needs at least 2 characters");
  if (title.length > 120) errors.push("title is too long");
  if (!PLATFORMS.includes(input.platform)) errors.push("pick a platform");
  const minutes = Number(input.minutes);
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 600) {
    errors.push("minutes must be between 1 and 600");
  }
  const solvedAt = input.solvedAt ? new Date(input.solvedAt) : new Date();
  const badDate = Number.isNaN(solvedAt.getTime());
  if (badDate) errors.push("solvedAt is not a date");
  const tags = (input.tags || [])
    .map((tag) => String(tag).trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 6);
  return {
    ok: errors.length === 0,
    errors,
    value: {
      title,
      platform: input.platform,
      minutes,
      solvedAt: badDate ? "" : solvedAt.toISOString().slice(0, 10),
      tags,
      note: (input.note || "").slice(0, 280),
      difficulty: Number.isFinite(Number(input.difficulty)) ? Number(input.difficulty) : null,
    },
  };
}

export function dayKey(isoDate) {
  return String(isoDate).slice(0, 10);
}

// A streak counts consecutive days ending today or yesterday: a log that is
// one day stale is still alive, a two-day gap breaks it.
export function currentStreak(entries, today = new Date()) {
  const days = new Set(entries.map((entry) => dayKey(entry.solvedAt)));
  const cursor = new Date(today);
  const iso = (date) => date.toISOString().slice(0, 10);
  if (!days.has(iso(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!days.has(iso(cursor))) return 0;
  }
  let streak = 0;
  while (days.has(iso(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function tagCounts(entries) {
  const counts = new Map();
  for (const entry of entries) {
    for (const tag of entry.tags || []) {
      counts.set(tag, (counts.get(tag) || 0) + 1);
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export function platformCounts(entries) {
  const counts = new Map();
  for (const entry of entries) {
    counts.set(entry.platform, (counts.get(entry.platform) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

export function summary(entries, today = new Date()) {
  const totalMinutes = entries.reduce((sum, entry) => sum + (Number(entry.minutes) || 0), 0);
  const last7 = entries.filter((entry) => {
    const when = new Date(entry.solvedAt);
    const days = (today - when) / 86400000;
    return days >= 0 && days < 7;
  }).length;
  return {
    total: entries.length,
    totalMinutes,
    hours: Math.round((totalMinutes / 60) * 10) / 10,
    last7,
    streak: currentStreak(entries, today),
    topTags: tagCounts(entries).slice(0, 5),
    byPlatform: platformCounts(entries),
  };
}

export function filterEntries(entries, { query = "", platform = "all", tag = "all" } = {}) {
  const needle = query.trim().toLowerCase();
  return entries
    .filter((entry) => (platform === "all" ? true : entry.platform === platform))
    .filter((entry) => (tag === "all" ? true : (entry.tags || []).includes(tag)))
    .filter((entry) =>
      needle === ""
        ? true
        : entry.title.toLowerCase().includes(needle) ||
          (entry.note || "").toLowerCase().includes(needle) ||
          (entry.tags || []).some((t) => t.includes(needle)))
    .sort((a, b) => (a.solvedAt < b.solvedAt ? 1 : a.solvedAt > b.solvedAt ? -1 : 0));
}

export function toCSV(entries) {
  const header = "date,platform,title,minutes,difficulty,tags,note";
  const rows = entries.map((entry) =>
    [
      entry.solvedAt,
      entry.platform,
      entry.title,
      entry.minutes,
      entry.difficulty ?? "",
      (entry.tags || []).join(" "),
      entry.note || "",
    ]
      .map((cell) => `"${String(cell).replaceAll('"', '""')}"`)
      .join(",")
  );
  return [header, ...rows].join("\n");
}

export function fromJSON(text) {
  const parsed = JSON.parse(text);
  const list = Array.isArray(parsed) ? parsed : parsed.entries;
  if (!Array.isArray(list)) throw new Error("expected an array of entries");
  return list.map((item) => validateEntry(item)).filter((result) => result.ok).map((result) => result.value);
}
