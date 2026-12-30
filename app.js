import * as store from "./src/store.js";
import {
  PLATFORMS,
  filterEntries,
  fromJSON,
  summary,
  tagCounts,
  toCSV,
  validateEntry,
} from "./src/stats.js";

const $ = (id) => document.getElementById(id);
const form = $("entry-form");
const list = $("entries");
const empty = $("empty");
const errorBox = $("form-error");

let entries = [];
let installPrompt = null;

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function setFormDefaults() {
  form.solvedAt.value = todayISO();
}

function render() {
  const stats = summary(entries);
  $("stat-streak").textContent = stats.streak;
  $("stat-total").textContent = stats.total;
  $("stat-hours").textContent = stats.hours;
  $("stat-week").textContent = stats.last7;
  $("subtitle").textContent =
    stats.total === 0
      ? "log your first solved problem"
      : `${stats.total} problems · ${stats.byPlatform.map(([p, n]) => `${p} ${n}`).join(" · ")}`;

  const platformFilter = $("filter-platform");
  const tagFilter = $("filter-tag");
  const keepPlatform = platformFilter.value;
  const keepTag = tagFilter.value;
  platformFilter.innerHTML = '<option value="all">All platforms</option>' +
    PLATFORMS.map((p) => `<option value="${p}">${p}</option>`).join("");
  platformFilter.value = keepPlatform || "all";
  tagFilter.innerHTML = '<option value="all">All tags</option>' +
    tagCounts(entries)
      .map(([tag, n]) => `<option value="${escapeHtml(tag)}">${escapeHtml(tag)} (${n})</option>`)
      .join("");
  tagFilter.value = keepTag || "all";

  const visible = filterEntries(entries, {
    query: $("search").value,
    platform: platformFilter.value,
    tag: tagFilter.value,
  });

  list.innerHTML = "";
  empty.hidden = visible.length > 0;
  for (const entry of visible) {
    const li = document.createElement("li");
    const tags = (entry.tags || [])
      .map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`)
      .join("");
    li.innerHTML = `
      <div>
        <div class="title">${escapeHtml(entry.title)}</div>
        <div class="meta">${escapeHtml(entry.platform)} · ${escapeHtml(entry.solvedAt)} · ${escapeHtml(entry.minutes)} min${
          entry.difficulty ? ` · ${escapeHtml(entry.difficulty)}` : ""
        }</div>
        <div class="meta">${tags}${entry.note ? escapeHtml(entry.note) : ""}</div>
      </div>
      <button data-id="${entry.id}" class="remove" aria-label="delete">✕</button>`;
    list.appendChild(li);
  }
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function refresh() {
  entries = await store.all();
  render();
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const result = validateEntry({
    title: data.get("title"),
    platform: data.get("platform"),
    minutes: data.get("minutes"),
    difficulty: data.get("difficulty"),
    solvedAt: data.get("solvedAt"),
    tags: String(data.get("tags") || "").split(","),
    note: data.get("note"),
  });
  if (!result.ok) {
    errorBox.hidden = false;
    errorBox.textContent = result.errors.join(" · ");
    return;
  }
  errorBox.hidden = true;
  await store.add(result.value);
  form.reset();
  setFormDefaults();
  await refresh();
});

list.addEventListener("click", async (event) => {
  const button = event.target.closest("button.remove");
  if (!button) return;
  await store.remove(Number(button.dataset.id));
  await refresh();
});

for (const id of ["search", "filter-platform", "filter-tag"]) {
  $(id).addEventListener("input", render);
}

function download(filename, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

$("export-json").addEventListener("click", () => {
  download("pocket-log.json", JSON.stringify({ entries }, null, 2), "application/json");
});

$("export-csv").addEventListener("click", () => {
  download("pocket-log.csv", toCSV(entries), "text/csv");
});

$("import-file").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const imported = fromJSON(await file.text());
    await store.replaceAll(imported);
    await refresh();
  } catch (error) {
    errorBox.hidden = false;
    errorBox.textContent = `import failed: ${error.message}`;
  }
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  $("install").hidden = false;
});

$("install").addEventListener("click", async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  $("install").hidden = true;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}

// ?demo=1 seeds a handful of entries into an empty log so a visitor can see
// the UI with data. It never overwrites an existing log.
async function seedDemo() {
  if (!new URLSearchParams(location.search).has("demo")) return;
  const existing = await store.all();
  if (existing.length > 0) return;
  const day = (offset) => {
    const date = new Date();
    date.setDate(date.getDate() - offset);
    return date.toISOString().slice(0, 10);
  };
  const samples = [
    { title: "4A Watermelon", platform: "Codeforces", minutes: 8, difficulty: 800, solvedAt: day(0), tags: ["math", "brute force"], note: "parity check was enough" },
    { title: "Two Sum", platform: "LeetCode", minutes: 12, difficulty: 1, solvedAt: day(0), tags: ["hash map", "arrays"], note: "" },
    { title: "158A Next Round", platform: "Codeforces", minutes: 15, difficulty: 800, solvedAt: day(1), tags: ["implementation"], note: "off-by-one on the k-th score" },
    { title: "Valid Parentheses", platform: "LeetCode", minutes: 20, difficulty: 2, solvedAt: day(1), tags: ["stack", "strings"], note: "" },
    { title: "Longest Substring Without Repeating", platform: "LeetCode", minutes: 35, difficulty: 2, solvedAt: day(2), tags: ["sliding window", "strings"], note: "revisit window shrink condition" },
    { title: "Bit Strings", platform: "ICPC", minutes: 25, difficulty: 1100, solvedAt: day(3), tags: ["dp", "combinatorics"], note: "" },
    { title: "Climbing Stairs", platform: "LeetCode", minutes: 10, difficulty: 1, solvedAt: day(4), tags: ["dp"], note: "fibonacci in disguise" },
    { title: "Python Basic certificate warm-up", platform: "HackerRank", minutes: 40, difficulty: null, solvedAt: day(5), tags: ["python"], note: "" },
  ];
  for (const sample of samples) {
    const result = validateEntry(sample);
    if (result.ok) await store.add(result.value);
  }
}

setFormDefaults();
seedDemo().then(refresh);
