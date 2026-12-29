# Pocket Log

A practice log that runs entirely on your phone: log the problems you solve, see your streak, hours and weak tags. No account, no server, no network after the first load.

![Pocket Log screenshot](docs/screenshot.png)

**Live demo:** open `index.html?demo=1` from any static server to see it with sample data.

---

## العربية

**بوكيت لوج** تطبيق ويب صغير (PWA) بيسجّل كل مسألة بتحلها: المنصة، الوقت اللي خدته، الصعوبة، والتاجات. بيشتغل أوفلاين بالكامل، والبيانات كلها متخزنة على جهازك في IndexedDB، مفيش سيرفر ولا حساب ولا إنترنت بعد أول تحميل.

- بتحسب **streak** (أيام متتالية) بشكل ذكي: لو لسه مسجلتش النهاردة بس سجلت إمبارح، الـstreak لسه شغال.
- إحصائيات: عدد المسائل، الساعات، آخر 7 أيام، أكتر تاجات.
- فلترة بالبحث/المنصة/التاج، وتصدير JSON وCSV واستيراد JSON.
- تثبيت على الشاشة الرئيسية (manifest + service worker) وواجهة دارك موبايل-فيرست.

**طريقة التشغيل:** أي سيرفر ستاتيك بسيط، مثال:

```bash
python3 -m http.server 8000
# افتح http://localhost:8000
```

**الاختبارات:** `npm test` (13 اختبار على المنطق المجرد، من غير متصفح).

**إيه اللي بيشتغل فين:** `src/stats.js` منطق خالص (تحقق من المدخلات، streak، عدّ التاجات، فلترة، CSV) ومفيش فيه أي DOM، عشان كده الاختبارات بتشتغل بـ`node --test` من غير متصفح. `src/store.js` غلاف صغير حول IndexedDB. `app.js` بيربط الاتنين بالواجهة.

---

## What it does

Log a solved problem in one form: title, platform (Codeforces / LeetCode / ICPC / HackerRank / Other), minutes spent, optional rating, date, tags, and a note about what tripped you up. The list below filters instantly and the four tiles on top answer the questions a practice log exists to answer: am I still on a streak, how many problems, how many hours, how many this week.

Everything is local. There is no backend, no analytics, no sync: the app is three small files plus IndexedDB, and the service worker caches the shell so it opens with no connection.

## Features

- **Streak that forgives today.** A streak counts consecutive days ending today *or* yesterday, so a log that is one day stale is still alive and a two-day gap breaks it. This is the rule the tests pin down.
- **Stats without a library.** Total problems, total hours, last seven days, top tags, per-platform counts, computed from the entries each render.
- **Filter and search.** Free text over title, note and tags, plus platform and tag dropdowns that rebuild from the current data (tag options carry their counts).
- **Export and import.** JSON keeps everything (the round-trip format is the store's own shape); CSV is for spreadsheets. Import validates every row with the same rules as the form and drops the ones that fail instead of half-importing a corrupt file.
- **Installable and offline.** `manifest.json` + `sw.js` (cache-first shell, network fallback) make it a home-screen app on Android and iOS Safari.
- **Mobile-first dark UI.** Single column, 44px touch targets, safe-area padding, no CDN, no framework, no build step.

## Architecture

| File | Job |
| --- | --- |
| `src/stats.js` | Pure logic: validation, streak, counts, summary, filtering, CSV/JSON. No DOM, no storage, no globals. |
| `src/store.js` | IndexedDB wrapper: `all`, `add`, `remove`, `replaceAll`. |
| `app.js` | Wires the form, list, filters and export/import to the two modules above. |
| `sw.js` | Cache-first service worker for the app shell. |
| `index.html` / `styles.css` | The whole UI. |

Splitting the logic out of the UI is the point: every rule worth arguing about (what a valid entry is, what breaks a streak, how CSV escaping works) is testable with `node --test`, and the browser code stays a thin adapter.

## Run it

No build step, no dependencies:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
# add ?demo=1 to seed sample entries into an empty log
```

A service worker needs `http://localhost` or HTTPS, so opening `index.html` as a `file://` URL will run the app but not install it.

## Tests

```bash
npm test        # node --test tests/*.test.js
```

13 tests, no browser and no DOM shim. They cover:

- validation: good entries normalise (tags trimmed, lowercased, capped at six), bad ones return specific errors, and an unparseable date returns an error instead of throwing;
- streaks: three consecutive days, a streak that survives a day with no log yet, and a two-day gap that resets it;
- counts and summary: tag/platform ordering by frequency, total minutes, hours rounding, last-seven-days window;
- filtering: query + platform + tag combined, newest-first ordering;
- CSV: header row and quote escaping for `"` and `,`;
- import: bare array and `{entries: [...]}` both accepted, invalid rows dropped, non-array rejected.

One real bug came out of writing these: `validateEntry` used to call `toISOString()` on an invalid date and throw a `RangeError` instead of returning a validation error. The test caught it before the form ever shipped.

## License

MIT

## Interview question

**Why does the streak count today *or* yesterday, and what is the cost of that rule?**

Because the day boundary is a timezone fact, not a user fact: a log written at 00:30 would otherwise show a broken streak for a day the user did log. Counting today or yesterday keeps the streak alive until the second day passes. The cost is the mirror image - a streak that is genuinely broken for one day still displays as alive until that day ends, so the number is generous by up to one day.
