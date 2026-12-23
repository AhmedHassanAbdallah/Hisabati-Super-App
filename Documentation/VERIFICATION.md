# Verification report — 2026-11-17/18

## 1. Baseline (taken before copying)
For every original repository: HEAD commit, clean working tree, and SHA-256 of every file
(`.provenance/*.sha256`, `.provenance/HEADS.txt`, `.provenance/SOURCES.json`).
330 files across 6 apps; `Hesabaty-plaster` has no commits (empty on GitHub too).

## 2. Copies vs. originals
`tools/verify-integrity.sh /home/user` — run after copying **and again after all testing**:

| Module | Files | Result |
|---|---|---|
| Electrical ← Ezaza | 46 | identical |
| Plumbing ← Hesabaty-plumbing | 57 | identical |
| HVAC ← Hesabaty-HAVC | 57 | identical |
| Painting ← Hesabaty-painting | 48 | identical |
| Flooring ← Hesabaty-Flooring | 63 | identical |
| Gypsum ← Hesabaty-Gebsum | 59 | identical |

A `git archive` export of each original commit was also compared with `diff -r` → identical.

## 3. Originals unchanged
Same HEAD commits, clean working trees, no stashes, no new branches, every file checksum
identical, nothing pushed. The originals were only read (`ls`, `grep`, `git archive`, `tar` reading).
Tests never ran inside the originals or inside `Trade-Modules/` — always on throwaway duplicates.

## 4. Each app's OWN test suite: original vs. copy
Run sequentially on a fresh export of the original commit and on a duplicate of the copy
(`tools/run-trade-suites.sh`). Checks passed per suite:

| Suite (written by the app) | Original | Copy |
|---|---|---|
| Flooring — calculation engine (unit) | 13 ✔ | 13 ✔ |
| Flooring — full UI e2e | 15 ✔ | 15 ✔ |
| Flooring — modules (stock, invoices, statements, receipts, backup) | 15 ✔ | 15 ✔ |
| Gypsum — calculation engine (unit) | 19 ✔ | 19 ✔ |
| Gypsum — UI smoke (calc → project → payment → invoice → reload) | 38 ✔ | 38 ✔ |
| HVAC — calculations + all browser functions | 142 ✔ | 142 ✔ |
| HVAC — mobile layout audit | 0 problems | 0 problems |
| Plumbing — calculations + all browser functions (incl. PDF A4) | 215 ✔ | 215 ✔ |
| Plumbing — mobile layout audit | 0 problems | 0 problems |
| Painting — calculations, PDF, backup, currencies, offline | 98 ✔ (4 of 6 runs) | 98 ✔ (5 of 6 runs) |

**Painting note:** across 6 runs per side, the *original* also failed 2 times. Every failure
was the same 4 checks of one live calculator step ("الحاسبة المباشرة بتعرض 454.4"). The
suite is timing-sensitive: it is flaky identically on original and copy, not a copy difference.

**Runner notes:** `node --test tests/` (as written in the Flooring/Gypsum READMEs) does not
run on Node 22 because it treats the folder as a file. The explicit files
(`tests/calc.test.js`, `tests/engine.test.js`) were used. Several suites start their own
server on fixed ports (8790/8791/8795), so suites must run one at a time.

Electrical (Ezaza) ships no automated test suite. It is covered by the launcher tests below,
including an invoice comparison.

## 5. Launcher tests
`node tests/launcher.e2e.js` — **133 / 133 passed** (launcher 1.1.0):
* 6 trades + Plastering shown as "قريباً"; no version numbers and no mention of separate apps on screen.
* Menu (☰): opens, introduces all 6 sections with features and an open button; closes with
  Back / ✕ / Esc; opening a section from it, then Back, returns straight to the home screen.
* For every trade: opens from its copy folder; same document title and page structure as
  standalone; **writes exactly the same storage keys as when run standalone**; no JS errors.
* Back button: first closes the app's own window, then returns to the trade list;
  "كل المهن" returns directly; deep links `#trade` work, including when already open.
* Data persistence via each app's own UI (theme setting): kept after reloading the
  launcher, identical when the copy is opened standalone, and no business data changed
  (timestamps that apps refresh on every boot, e.g. Flooring `updatedAt`, are ignored — same standalone).
* Launcher uses only `hisabati_super_last_v1` / `hisabati_super_theme_v1`.
* Electrical points invoice: the preview text is identical inside the launcher and standalone.
  Pressing "طباعة / PDF" fires printing **in the app document only** (not the launcher).
  A real A4 PDF was generated.

`node tests/launcher.offline.js` — **18 / 18 passed**:
* Launcher service worker scope is `Main-App/` only.
* Each of the 6 apps inside the launcher is controlled by **its own original service worker**.
* 7 separate registrations, so cache names never overlap.
* Offline: the launcher and all 6 apps open and run.

`node tests/cloud-backup.e2e.js` — **35 / 35 passed** (launcher 1.2.0). Google itself can't be
used in automated tests, so the test serves a stand-in for Google Identity Services and an
in-memory Google Drive v3 (same requests/responses, CORS, bearer tokens). Everything else is real:
* Without a Client ID the sign-in button explains the service is coming — no errors.
* Device 1: settings made through each section's own UI + business data + HVAC photos →
  sign in (consent asked) → backup creates the folder and a JSON file containing **every section
  key with identical values** and the photos; no foreign keys, no launcher/account keys, no token stored.
* Device 2 (empty): sign in → offered to restore the latest backup → all section data identical
  byte-for-byte, photos restored, unrelated keys untouched, all 6 sections open with restored settings.
* Undo of the last restore, restore from the list, delete from Drive, sign-out (local data kept).
* Restore rejects files that are not Hisabati backups or contain foreign keys/databases.

Screenshots: `Documentation/screenshots/`.

## 6. Plastering section added (2026-11-20)
* Source: `Hesabaty-plaster` GitHub `main` @ `ac46676` (v1.0.0). The local clone from the first
  session was still empty and was not touched. Copied with `git archive` → 44 files, byte-identical
  (`.provenance/Hesabaty-plaster@main.sha256`, `tools/verify-integrity.sh`).
* Integration checks: unique storage prefix `hplaster_`, cache prefix `hplaster-`, no IndexedDB,
  no frame-busting, hash-based navigation (`#/home`) — works inside the launcher unchanged.
* The app's own suites, original vs. copy: engine **16/16 = 16/16**, browser e2e **PASSED = PASSED**
  (including "clear all data clears only plastering data").
* Launcher suites with 7 sections: `launcher.e2e.js` **151/151**, `cloud-backup.e2e.js` **36/36**
  (backup/restore include `hplaster_*`), `launcher.offline.js` **20/20** (8 separate service workers).

## 7. Android apps for Google Play (2026-11-20)
**حساباتي (TWA, `android/`) 1.1.0** — GitHub Actions build: APK + AAB, targetSdk 36, signed → release `v1.1.0`.

**حساباتي أوفلاين (standalone, `android-standalone/`) 1.1.0** — GitHub Actions run 44815570414:
* Build: APK + AAB compiled; check step confirmed the web files inside the app are byte-identical to
  `Main-App/`, `Shared-Assets/`, `Trade-Modules/*` index files and that no section android/tests files were bundled.
* Android emulator (API 34, google_apis): installed and cold-started; home + all 7 sections loaded from inside
  the APK with their own titles, all 5 native bridges present, no JavaScript errors, no crash, back key OK.
* Release `offline-v1.1.0` (SHA-1 `F3:67:70:A9:02:F5:A1:CF:2D:A7:86:49:0A:AA:76:38:A6:34:81:1D`).
* Browser simulation of the native bridge (`tests/native-mode.e2e.js`) **14/14**: sections open full page,
  back returns home, Google sign-in and Drive backup go through the native path, no web Google library loaded.
* Web suites after the change: launcher **151/151**, cloud backup **36/36**.
* Not testable automatically: native Google sign-in on a device (needs the Android OAuth client —
  `ANDROID-STANDALONE.md`), and the Android print dialog (needs a person).


## 8. Arzaqi 2.0.0 — new identity + unified invoice (2026-11-21)
Only the copies in `Trade-Modules/` were changed; every changed file is pinned in
`.provenance/changes/<Section>.sha256` with a readable diff in `.patch`
(regenerate with `tools/update-change-pins.sh`).

| Check | Result |
|---|---|
| `tools/verify-integrity.sh /home/user` | **ALL CHECKS PASSED** — originals: same HEAD, clean tree, every file identical; copies = original + listed changes only (Electrical 8, Plumbing 18, HVAC 16, Painting 8, Flooring 17, Gypsum 22, Plastering 15 files) |
| `tools/run-trade-suites.sh` (each app's own tests on the copies) | **12/12 suites PASS** |
| `tests/launcher.e2e.js` | 151 passed · 0 failed |
| `tests/launcher.offline.js` | 20 passed · 0 failed |
| `tests/native-mode.e2e.js` | 14 passed · 0 failed |
| `tests/cloud-backup.e2e.js` | 36 passed · 0 failed |
| Offline: each section opened, network cut, reloaded | 7/7 load with Arzaqi theme + unified invoice + logo |

Intended differences that the original suites see (handled, not hidden):
* App name حساباتي → أرزقي. One Plumbing check asserts the old name; the copy's test now expects
  `أرزقي السباكة` (pinned change in `Plumbing/tests/run-tests.js`). Every other check is unchanged.
* The shared Arzaqi files (`Shared-Assets/brand/section-theme.css`, `invoice.js`, `invoice.css`, logo) live
  outside each section's folder, so each section's service worker caches them too — under the section's own
  cache prefix (the sections' cache-isolation checks still pass).
* Invoices: the document type is the page's `<h1>` as before; the craftsman's name is above it with logo and phone.

## 9. أرزقي | Arzoqi 2.1.0 — bilingual brand, teal identity, new fonts (2026-11-21)
| Check | Result |
|---|---|
| `tools/verify-integrity.sh /home/user` | **ALL CHECKS PASSED** — originals untouched; copies = original + pinned changes only |
| `tools/run-trade-suites.sh` (each app's own tests, incl. the two layout audits with the new fonts) | **12/12 PASS** |
| `tests/launcher.e2e.js` / `launcher.offline.js` / `native-mode.e2e.js` / `cloud-backup.e2e.js` | 151 / 20 / 14 / 36 passed · 0 failed |
| Offline: each section reloaded with the network cut | 7/7: theme, fonts (IBM Plex Sans Arabic + Inter), unified invoice, wordmark |

Intended differences seen by the original suites: the Plumbing title check now expects `أرزقي | Arzoqi — السباكة`
(pinned in `Plumbing/tests/run-tests.js`); the Drive folder is `أرزقي | Arzoqi — نسخ احتياطية` (launcher cloud test).

## 10. 2.2.0 — workers' daily log, all printables unified, Painting door lump-sum deduction (2026-11-22)
* `tests/crew.e2e.js` (19 passed · 0 failed): card on the customer page in all 7 sections; daily entries for several workers, payouts,
  expenses, who is owed, manual job value, net profit, printable sheet, shared workers across sections — see run below.
* Painting's own suite has 4 new checks for the lump-sum door deduction (pinned in `Painting/tools/test-calcs.js`).
* Converted printables spot-checked: Plumbing receipt + statement, Electrical material list, Painting / Gypsum /
  Flooring / Plastering statements — header, client row, tables, totals and footer all in the unified style.
* Full run: launcher 151 / offline 20 / native 14 / cloud 36 passed · 0 failed; `tools/run-trade-suites.sh` 12/12 PASS;
  `tools/verify-integrity.sh /home/user` ALL CHECKS PASSED.

## 11. 2.2.1 — no black frame around printed pages in dark mode (2026-11-22)
Cause: with the phone in dark mode the page kept `color-scheme: dark`, and Chrome/WebView paints the area around the
A4 sheet dark when printing — a black frame in every exported PDF. Fix (print-only, `section-theme.css`): light
color-scheme and white page/backdrops in `@media print`. `tests/print-white.e2e.js`: 0/7 before the fix, 7/7 after;
PDF exports of all 7 sections rendered with white corners. All suites pass (launcher 151, offline 20, native 14,
cloud 36, crew 19; 12/12 section suites).

## 12. 2.2.2 — the frame around printed pages in the Android app (2026-11-22)
The user still saw a frame in the app's print preview. Its color sampled from the screenshot is exactly `#002624` —
the native WebView background (`webView.setBackgroundColor(NAVY)`), not any page color: the Android WebView print
adapter fills whatever the document does not cover (page margins) with the view's own background, so the CSS fix of
2.2.1 could not reach it. Fix (`android-standalone` MainActivity `doPrint`): the WebView background is white while
the print job runs and goes back to navy in the adapter's `onFinish`. New emulator check: the smoke test opens
`Shared-Assets/brand/print-check.html` (dark page that prints through the same bridge as the sections' invoices),
screenshots the system print preview, and `tools/print-frame-check.py` requires the page's magenta marker to be
visible and no navy frame pixels (the user's screenshot gives 39,114 navy pixels; the limit is 150).

## 13. 2.3.0 — new section: الحدادة وتصنيع الحديد (Metalwork) + print margins (2026-11-22)
* `Trade-Modules/Metalwork` is an original Arzoqi section (no source repository); `tools/verify-integrity.sh` lists it as
  NEW and still verifies the seven copies against their originals (ALL CHECKS PASSED — no copy file changed).
* `tests/calc.test.js` 19/19 — every spec example: laser 2×3×500 = 6 m² / 3,000; handmade 120 kg × 35 = 4,200;
  sheet door 2×1×2×300 = 1,200; iron chair 5×250 = 1,250; lump sum 3,500; plus cm input, Arabic digits, "2,000" vs "2,5",
  no NaN/Infinity/negatives, empty count = 1, discounts (amount/percent, capped), materials and consumables.
* `tests/e2e.js` 123/123 — the same examples typed through the real UI, six work types in one job, consumables with and
  without price, materials on the customer or on the smith, discount, payments, invoice / quote / statement (real A4 PDF),
  edit / duplicate / delete with confirmation, reload persistence, search and filters, Back button, dark/light, currencies.
* Print margins: `crew.css` had `@page { margin: 8mm }` inside `@media print`, which applies to every print on the page —
  after a customer page loaded the workers' notebook, invoices printed smaller than the preview with an 8 mm margin (painted
  with the app background on Android). Moved inside the notebook sheet. `tests/print-white.e2e.js` now also loads
  `crew.css` and requires all @page margins to be 0: 0/8 with the old file, 8/8 after.
* Suites: launcher 169, offline 22, native 14, cloud 37, crew 20, print-white 8; `run-trade-suites` 14/14.

## 14. 2.3.1 — automatic daily Drive backup (2026-11-22)
* `tests/auto-backup.e2e.js` 35/35 (mock Google/Drive, simulated Android bridge): nothing happens or is stored when signed
  out; first open after sign-in uploads one backup in the background with a non-interactive token and no message; once per
  day; skipped when data is unchanged (card says «مفيش تغيير من بعدها»); a manual backup today counts; keeps the last 10
  automatic backups of this device while manual backups and another phone's backups stay; «تلقائية» badge; the switch turns
  it off/on; consent-required and offline do nothing until the next open; in the browser without a token no Google window opens.
* The Drive mock in `tests/cloud-backup.e2e.js` now honours every `appProperties has {…}` filter like real Drive.
* Suites: cloud 37, launcher 169, offline 22, native 14.

## 15. 2.4.0 — new section: النجارة والأثاث (Carpentry) (2026-11-22)
* `Trade-Modules/Carpentry` is an original Arzoqi section; `tools/verify-integrity.sh` lists it as NEW (ALL CHECKS PASSED).
* `tests/calc.test.js` 26/26: the spec's 7 examples (wardrobe 3 m × 1,500 = 4,500 in m/cm/mm; 3 doors × 1,200 = 3,600;
  kitchen base 4 × 1,000 + wall 3 × 800 = 6,400; 5 tables × 700 = 3,500; 10 boards × 500 = 5,000; 5% waste = 250 per
  material or as % of materials, never automatic; costs 10,500 vs price 15,000 → profit 4,500, margin 30%), every
  pricing method, billed vs internal costs, discount, natural wood (m³, ft³, piece, m.run), and the panel nesting:
  parts inside the trimmed sheet, no overlap with kerf, grain lock prevents rotation, oversize parts flagged,
  several board types, shortage vs stock, sheets ≥ theoretical minimum.
* Spec example 7 lists 8,000 + 1,500 + 5,000 + 1,000 = 15,500 as a cost of 10,500. Implemented as stated by the spec's
  own rule ("المصنعية ليست الربح"): the carpenter's own labour price is not a cost; paid workers ("عمالة") are.
* `tests/e2e.js` 106/106 through the real UI: the 6-step item sheet, the examples typed in, bedroom piece by piece,
  doors with separate install and "شامل الحلق", kitchen zones, linked materials/accessories, costs/waste/profit,
  discount, payments, invoice/quote/internal cost sheet (A4 PDF), edit/duplicate/delete, cutting tool with drawn
  layouts added to the project and printed, natural wood, materials library, custom work type reused, other methods
  (m², parts, daily, hour, lump, board), reload persistence, search/filters, Back button, dark/light, currencies.
* Suites: launcher 187, offline 24, native 14, cloud 38, crew 21, print-white 9, auto-backup 35; `run-trade-suites` 16/16.

## 16. 2.5.0 — new section: البناء وأعمال المباني وحساب الطوب (Masonry) (2026-11-22)
* `Trade-Modules/Masonry` is an original Arzoqi section; `tools/verify-integrity.sh` lists it as NEW (ALL CHECKS PASSED).
* `tests/calc.test.js` 25/25: the spec's 10 tests — wall 10 × 3 = 30 m²; door 1 × 2.1 → 27.9; door + 2 windows 1.2 × 1.2 →
  openings 4.98, net 25.02; brick 25 × 12 × 6.5 with 1 cm joints per bond (half 51.282/m², one 102.564/m², 1½, 2, edge);
  1,000 + 5% = 1,050; block 40 × 20 with 1 cm joints on 8 × 3 → 11.61/m² → 279; three walls with two brick types grouped
  separately; mortar 1 m³ + 10% with 1:4 and dry factor 1.3 → 9 bags + 1.144 m³ sand; labour by every method; and a full
  project (bricks + blocks + mortar + labour + workers + transport + waste + discount + payments + profit). Also: identical
  walls, oversize openings, mm/cm/m, count by volume (estimate), packs rounded up, wall mortar = wall − brick volume
  (hollow voids not counted as mortar), missing mix inputs reported instead of invented, sand by load, plaster, floor
  layers, stone, demolition, workers with advances, and no NaN/Infinity/negatives.
* `tests/e2e.js` 115/115 through the real UI: the 10 spec tests typed in, waste none/%/qty, brick price per piece/thousand/
  pack, block calculator, multi-wall + room (4 walls), quick calculation without a customer, “+ إضافة نوع طوب” from the
  library and from inside the calculator, plaster/floor/stone/demolition, workers tool → project labour cost, costs
  (qty × price, amount, % of materials), discount, payments, profit; invoice/quote/materials/internal costs (internal
  costs and profit never on the invoice), edit/duplicate/delete, reload persistence, search by brick name, dark/light,
  currency, storage limited to `hmas_*`.
* Suites: launcher 205, offline 26, native 14, cloud 39, crew 22, print-white 10, auto-backup 35; `run-trade-suites` 18/18.

## 17. 2.6.0 — new section: التيار الخفيف وأنظمة الدش (Low Current & Satellite) (2026-11-22)
* `Trade-Modules/LowCurrent` is an original Arzoqi section; `tools/verify-integrity.sh` lists it as NEW (ALL CHECKS PASSED).
* `tests/calc.test.js` 40/40 — the spec's mandatory tests (section 31): one camera, several cameras, more cameras than
  recorder channels, storage for different retention days, continuous vs motion recording; one network point, several
  points, different cable lengths, waste, reels and leftover, point accessories; PoE with mixed consumption, port counts,
  exceeded budget, reserve and standard mismatch; fiber routes, cores, spare cores, ends, splices, accessories; fire
  alarm conventional and addressable with the "not an approved design" warning; access control one door / many doors
  with different components and per-door cost; intercom villa and buildings with different apartment counts; PA with
  different speakers/taps/zones and amplifier load (and low-impedance check); PBX gateways; dish single/Twin/Quad/Octo,
  several receivers, motorized, multi-satellite DiSEqC, central dish for different floors/apartments, cable lengths,
  waste, multiswitch, amplifiers, MATV/SMATV with signal-level estimate, dish cables, TV point cost; alarm, gates,
  smart home (Zigbee/KNX), BMS, attendance, nurse call, IPTV; item lines with waste, supply vs install-only, auto
  labour quantities; multi-system project with costs, discount, tax, payments and profit; warranty/contract/visit;
  empty/negative/zero/text inputs never give NaN/Infinity.
* `tests/e2e.js` 121/121 through the real UI: all 16 systems and the calculators, apply suggested quantities and manual
  overrides, library add/search/copy/delete and pick into a line, saved labour prices and custom labour methods,
  routes, notes and sharing, a project with 5 systems + workers/transport/expenses + discount + 14% tax + payments,
  invoice/quote/materials list/internal costs (no internal costs on the invoice), quote → invoice, site and late due
  date, maintenance/warranty records and contracts, reports, quick calculation without customer, reload persistence,
  search by device, custom units and systems, dark/light, currency, storage limited to `hlow_*`.
* Suites: launcher 223, offline 28, native 14, cloud 40, crew 23, print-white 11, auto-backup 35; `run-trade-suites` 20/20.

## 18. 2.7.0 — new section: الألوميتال وUPVC (Aluminium & UPVC) (2026-11-23)
* `Trade-Modules/Aluminium` is an original Arzoqi section; `tools/verify-integrity.sh` lists it as NEW (ALL CHECKS PASSED).
* `tests/calc.test.js` 29/29 — section 39 of the spec: the safe formula evaluator; small/large windows, 1/2/3 sashes, divisions,
  fixed + moving, different glass (minimum billable area) and different systems giving different lengths; m/cm/mm equivalence;
  bad formulas/negative lengths reported; estimate templates flagged; doors (hinged, double with bolt, sliding, folding, full glass,
  with transoms); UPVC sliding/casement/tilt & turn/fixed with reinforcement steel; glass calculator with mixed pieces;
  Cut List (multiple lengths/counts, kerf, trim, remnants kept vs waste, best fit uses fewer bars, stock bars of different lengths
  and remnants used first, oversize pieces, spare %, inventory remnants); bars, waste, sashes; facade with uneven divisions + ACP;
  shutter with motor weight check; mosquito screens; shower cabins; per-item cost/price/profit/per-piece profit with internal costs
  and waste; install-only scope; the full accounting chain (discount %, additions, returns, tax, multiple payments, worker logs);
  project cut plan with remnants; workers due; price/margin/payment plan/manufacturing/installation; no NaN/Infinity.
* `tests/e2e.js` 95/95 through the real UI: library prices and bar lengths, a new system with catalogue formulas and live test,
  formula errors, role mapping; a survey (مقايسة) with sliding/casement/double door/UPVC tilt & turn openings and fixed/folding
  checks; apply quantities with library prices; per-piece profit; survey → quote (terms, duration, validity) → invoice; payments
  with method/type/reference; additions/returns/transport/install costs/tax; stages; work order with cut list and bars; measurements
  sheet; materials list; internal costs (never on customer documents); late delivery; remnants into stock; Cut Optimizer with
  stock remnants; glass/shutter/mosquito/shower/facade/sashes/price/payment plan/waste/area/installation calculators; workers with
  job-linked work and advances; customer file and history; reports; delivery at the last stage; edit/delete; reload persistence;
  dark/light; no horizontal scroll on a phone; storage limited to `halu_*`.
* Suites: launcher 241, offline 30, native 14, cloud 41, crew 24, print-white 12, auto-backup 35; `run-trade-suites` 22/22.

## 19. 2.8.0 — new section: الرخام والجرانيت (Marble & Granite Works) (2026-11-23)
* `Trade-Modules/Marble` is an original Arzoqi section; `tools/verify-integrity.sh` lists it as NEW (ALL CHECKS PASSED).
* `tests/calc.test.js` 29/29 — section 36 of the spec: shapes (rect, square, triangle, trapezoid, circle, semicircle, corner cut, L, U,
  manual area; curved without an area is refused, not estimated) in mm/cm/m; straight kitchen with back, edge and slab basis (estimate
  labelled); L and U kitchens (each corner counted once); island/bar/ends; multi-corner kitchen by segments with different depths;
  sink/hob/mixer cut-outs priced from settings and special cuts (corner, chamfer, drain, groove); backsplash with sockets/mixers;
  stairs with equal steps (treads, risers, landing, skirting on the rake, nosing edge) and with different step sizes, risers off;
  entrance with several shapes and materials, edges and holes; walls minus openings and weight from density (no assumed density);
  square and round columns; facade with zones per material, openings, projections, fixing chosen by the user, scaffolding; floors
  minus exclusions with tiles and border; linear metre and edges; slabs by area (waste, usable %, a second thickness size); pieces per
  slab with kerf; waste by %, area, per piece, per slab (reusable remnants excluded) and manual; slab nesting (all pieces inside the
  margin, no overlap with kerf, used + remnants + waste = slab area, grain-locked pieces never rotated, remnants used before a new slab,
  large leftovers kept as remnants); nesting from stored remnants of the same material; Bookmatch/Waterfall numbering; finish, price,
  margin, transport, payment plan; a full kitchen item (library prices, edges, cut-outs, auto labour, internal costs, install-only);
  the project (multiple payments, remaining, discount, additions, returns, tax, worker logs, profit); a project slab plan per material;
  workers.
* `tests/e2e.js` 103/103 through the real UI: 9 work types on the home screen and the 35 calculators of section 31; library prices,
  slab sizes, density, a new material with its family, finish, a second-thickness size and a photo (IndexedDB); edge/cut-out/finish
  price tables, kerf/margin/remnant settings and a custom edge type; a site survey (MRB-0001) with straight, L, U, island and
  multi-corner kitchens, sink and hob cut-outs, applying quantities with library and settings prices, auto labour, internal costs and
  profit; stairs equal and step-by-step; an entrance with several shapes/materials, shape drawings, curved piece needing a manual area
  and a piece photo; facade, floor and walls; items grouped by place; project slab plan; site photo; survey grouped by place,
  measurements sheet, work order with slab drawings, quote with terms/duration/validity, % discount, invoice, deposit and
  after-materials payments with method and reference, additions/returns, transport cost, profit card, internal costs sheet, materials
  list; slab nesting with grain lock, remnants saved to stock and used first; slabs, waste (% and per slab), linear metre, vein
  matching, note; manual remnant with original slab no. and location; workers (m² rate, job-linked work, advance); customer file;
  reports with customer and work-type filters; delivery at the last of the 16 stages; edit/delete; reload persistence including
  photos; dark/light; no horizontal scroll on a phone; storage limited to `hmar_*`; no console errors.
* Wiring: launcher card (13 sections), backup prefix `hmar_` + IndexedDB `hmar_media`, launcher service worker, Android standalone
  bundle/MainActivity/emulator smoke, CI file check, `run-trade-suites` (24 suites), `verify-integrity` NATIVE list.
* Suites: launcher 259, offline 32, native 14, cloud 42, crew 25, print-white 13, auto-backup 35; `run-trade-suites` 24/24.

## 20. 2.8.1 — Cairo font, smaller bundle, privacy pages (2026-11-24)
Requested fixes; app behaviour unchanged (backup/Drive/allowBackup/export, package name, signing, OAuth client and section icons untouched).
* **Font:** Cairo is the first `font-family` everywhere (launcher + 13 sections + all privacy pages + invoice + workers' note).
  `Shared-Assets/fonts/arzoqi-fonts.css` declares the bundled Cairo variable font (weights 200–1000; arabic / latin / latin-ext);
  IBM Plex Sans Arabic and Inter remain only as last fallbacks. All `fonts.googleapis.com` / `fonts.gstatic.com` links and
  service-worker branches were removed from the app (also the standalone app's dead font-host shim). Verified in Chromium with every
  external request blocked: 28/28 pages have Cairo as the computed first family and load `cairo-*.woff2` from local files.
  Remaining mentions exist only outside the APK: the original sections' legacy `android/` + `tools/android-assets.sh` folders
  (excluded from the bundle) and the `.provenance` diff records.
* **Size:** PNGs optimised with `optipng -o5` (lossless; each file verified pixel-identical with the same dimensions before replacing,
  every section keeps its own icon) — 5.62 MB → 3.75 MB. Exact duplicates removed: the identical `css/app.css` of 5 sections →
  `Shared-Assets/brand/section-app.css`; 5 copies of `developer.jpg` → `Shared-Assets/images/developer.jpg`; Flooring's Cairo copy →
  `Shared-Assets/fonts`. References and service-worker cache lists updated.
* **Privacy:** `privacy.html` added to Metalwork, Carpentry, Masonry, LowCurrent, Aluminium, Marble (same template as Plumbing, with each
  section's own data description) + footer link + service-worker cache entry. The old "uses the internet to download fonts" sentence
  in the existing privacy pages was corrected (fonts are bundled now).
* **WRITE_EXTERNAL_STORAGE (maxSdk 28) kept:** `doSaveFile` (saving the backup JSON to Downloads/Arzoqi) uses MediaStore on Android 10+,
  but on Android 7–9 (minSdk 24–28; minSdk was 23 before 3.0.1) writes to the public Downloads folder, which needs this permission. Removing it would break backup
  export on older phones.
* **Versions:** app 2.8.1 (versionCode 20801); launcher SW 2.8.1; every section's `version.json`, service-worker version and
  `APP_VERSION` constant bumped one patch level.
* **Checks:** every file in every service-worker cache list exists (465 entries / 14 SWs); `node --check` on all 85 bundled JS files;
  `tools/update-change-pins.sh` + `tools/verify-integrity.sh` (which now record and accept intentional deletions of duplicated files
  as `-` entries) → ALL CHECKS PASSED.
* **Layout:** Cairo's digits are wider than Inter's, so an extreme stress total (18,289,612,574.55 ج.م at 360 px) no longer fit on one
  line in the Plumbing calculator. One shared rule in `section-theme.css` lets `.sum-total strong` wrap inside its card (normal amounts
  stay on one line). The Plumbing/HVAC test servers did not send `text/css` / `font/woff2` content types (so Chromium ignored the shared
  stylesheet in those audits); they now do, so the audits see the page exactly as the app renders it.
* Suites: `run-trade-suites` 24/24 (plumbing-layout 0 issues, hvac-all 141/141 after the fix); launcher 259, offline 32, native 14,
  cloud 42, crew 25, print-white 13, auto-backup 35. The APK itself is built and emulator-tested by CI (no Android SDK here).

## 21. 2.8.2 — section-name badge in the header (2026-11-24)
* Every section now shows its name in a small pill next to «أرزقي | Arzoqi» in the top header, the same style as the HVAC badge
  (HVAC and Plumbing already had theirs and are unchanged). One CSS rule in `section-theme.css` draws it (`#tabTitle::after` /
  Plastering's `#appHeader .brand-ic + .titles h1::after`) from `style="--az-sec-tag:'…'"` on each header — no JavaScript changed, and
  the badge stays when a section changes the tab title. Checked at 360 px on every tab of the 11 sections: badge present, no overflow, no
  JS errors; light and dark screenshots reviewed.
* Versions: app 2.8.2; the 11 changed sections bumped one patch level (SW + version.json + APP_VERSION). Integrity: ALL CHECKS PASSED;
  465/465 cached files present.
* Suites: `run-trade-suites` 24/24; launcher 259, offline 32, native 14, cloud 42, crew 25, print-white 13, auto-backup 35.

## 22. 2.8.3 — «طريقة الاستخدام» in every section + section business data on invoices (2026-11-24)
* **Usage guide:** `Shared-Assets/brand/guide.js` + `guide.css` (engine) and one `guide-steps.js` per section (13). On-screen
  spotlight on the real buttons/fields with a step card (n of N, next/previous/skip). Part 1 walks a full example from opening the
  section to the PDF invoice, then offers «ابدأ استخدام التطبيق» or «كمّل شرح باقي الأجزاء». Shown automatically on the first open
  only; always available from «المزيد». Steps marked `since` + a higher `version` show a one-time «الجديد في القسم» tour.
* **No effect on user data:** the section's own storage keys (same prefixes as `backup.js`) + `arzaqi_inv_extra_v1` are snapshotted
  before the example and restored exactly afterwards; if the app is closed mid-way they are restored on the next open before the
  section's scripts read storage. Large data (>1.5 MB) keeps its temporary copy in sessionStorage so the section's own saves never run
  out of room (checked with 1.6 MB: copy in sessionStorage, data identical afterwards). No section storage or backup code changed.
* **Engine fixes found by the tests:** the step card is always clamped inside the screen; elements are scrolled into view even where
  `scrollIntoView` does not move the page (Painting); visibility ignores closed off-screen sheets; each section declares its own
  history layering (`ovDepth` / `hfDepth` / `hg` / hash navigation) so «back» never leaves the section.
* **`tests/guide.e2e.js`** (all 13 sections, 11 checks each): auto-start on first open; walks every step like a user; every step finds
  its element; card and highlight on screen at every step; part 1 ends at the PDF; no warnings/errors; data identical afterwards;
  no second auto-start; «طريقة الاستخدام» in المزيد; app closed mid-guide → data restored on the next open.
* **Business data precedence:** `ArzaqiInvoice.bizInfo` — name/phone/logo (and address) from the section's «المزيد» win on that
  section's invoices and documents; anything left empty (or the old shipped defaults) falls back to «بياناتي». Logo field added to the
  six native sections. `tests/biz-precedence.e2e.js`: 26/26 (13 sections × with/without section data).
* Versions: app 2.8.3; all 13 sections bumped one patch level (SW + version.json + APP_VERSION). Every section SW caches
  `guide.js`, `guide.css` and its `guide-steps.js` (504/504 cached files exist; every local file each page loads is cached).
  `tools/update-change-pins.sh` + `tools/verify-integrity.sh` → ALL CHECKS PASSED (originals untouched).
* Suites: `run-trade-suites` 24/24; launcher 259, offline 32, native 14, cloud 42, crew 25, print-white 13, auto-backup 35,
  biz-precedence 26, guide 143.

## 23. 2.8.4 — smooth usage-guide motion (2026-11-24)
* **Report:** screen recording from a phone (Electrical, dark mode): lag, stutter and dropped frames while moving between steps.
* **Cause (engine, so every section):** the dimming was a `box-shadow: 0 0 0 9999px` on the highlight and its `top/left/width/height`
  were transitioned, so every animation frame re-rasterised a ~20 000 px shadow layer; the card was moved with `top` (layout + paint
  each frame); a fixed 260 ms pause before each step.
* **Fix (`guide.js` / `guide.css` only):** dimming = two viewport-sized layers with a rounded cut-out (`clip-path: path(evenodd …)`,
  polygon fallback) that cross-fade when the highlight moves; ring and card move with `transform`; text cross-fades; first appearance
  fades in place (nothing flies in from a corner); scroll/resize repositioning throttled to one per frame; the «المزيد» observer
  throttled to one per frame; shorter waits between actions. Only `opacity` and `transform` animate. `prefers-reduced-motion` disables
  the motion.
* **Measured (Chromium trace, 10 steps, mobile viewport @2.75x):** raster time Electrical 792 → 178 ms, Marble 778 → 176 ms.
  25 fps recording: each step change is now a gradual 6–10 frame glide instead of jumps.
* `tests/guide.e2e.js` (checks now taken after the 0.34 s glide): 143/143. Versions: app 2.8.4; all 13 sections bumped (they cache
  `guide.js`/`guide.css`); 504/504 cached files present.

## 24. 2.9.0 — new section: Automotive workshop (cars, motorcycles, tricycles) (2026-11-25)
* **Built as a native Arzoqi section** (`Trade-Modules/Automotive`, storage prefix `hauto_`) on the same architecture as Marble /
  Aluminium: shared design system, unified invoice (`ArzaqiInvoice`), workers' log (`ArzoqiCrew`), usage guide, currencies,
  light/dark, RTL, offline service worker. No other section's files changed.
* **Linked into existing systems (no duplicates):** launcher card (`trades.js`), one data line in `backup.js` `SECTIONS`
  (`hauto_`, so its data is in local and Drive backups like every section — backup logic unchanged), launcher SW icon cache,
  Android section list + smoke test + CI bundled-file check, `verify-integrity.sh` (NATIVE) and `run-trade-suites.sh`.
* **Engine** `AutoCalc` — `tests/calc.test.js` 14/14 (job order totals with hours/fixed labor, stock/bought/customer parts, outside
  work, billed/internal costs, discount amount/percent capped, tax, payments, cost & profit incl. worker log and technician %;
  stock = opening + purchases ± adjustments − issued on non-cancelled jobs; supplier balances; dashboard; next service and
  reminders; tire / fuel / cc / compression / 2T mix / coolant / speed / Ohm / units / labor & parts pricing / OBD-II decoding).
  Hand-computed expectations; two wrong hand calculations in the first draft were corrected, not the engine.
* **UI e2e** `tests/e2e.js` 58/58: full workshop scenario by clicking like a user — settings, purchase invoice (new parts enter
  stock, supplier balance, supplier payment), car reception with check-in, OBD code auto-description, symptom → inspection item,
  labor (catalog + remembered price), parts from stock (balance 10 → 9), bought and customer-supplied, outside work, cost, discount,
  stages, payment, delivery with next service (85,020 + 5,000 = 90,020 km), all six documents + customer statement, dashboard
  figures, second job on the same vehicle then cancel (stock 7 → 9), motorcycle (2T/4T field, helmet in check-in, chain service),
  expenses, technician daily log, every tool and all 13 calculators, persistence after reload, dark/light, no horizontal scroll,
  storage `hauto_`/`arzaqi_` only, no console errors.
* **Bugs found while testing and fixed:** a job opened from a vehicle file appeared under it (page stacking — now the last opened
  page is on top, bounded to 150–153 below sheets/preview); preview document tabs overflowed on phones (scrollable, active tab
  centred); the job status bar now centres the current status.
* Shared suites (14 sections): `run-trade-suites` 26/26 (hvac-layout / plumbing-layout failed once under parallel load and pass
  alone with 0 issues — their files are unchanged), launcher 277, offline 34, native 14 (count updated 13 → 14), cloud 43, crew 26,
  print-white 14, auto-backup 35, biz-precedence 28, guide 154. 538/538 cached files present; every local file each page loads is
  cached. Integrity: ALL CHECKS PASSED. App 2.9.0.

## 25. 2.9.1 — light / dark follows the phone in the Android app (2026-11-25)
* **Report:** in the Android app the light/dark mode did not follow the phone.
* **Cause:** the app theme was `Theme.Material.Light` only. With targetSdk ≥ 33 the WebView reports `prefers-color-scheme` from the
  app theme (`isLightTheme`), not from the phone — so every page always saw «light» and «تلقائي» could never become dark.
  The web side was fine: the launcher and all 14 sections, with no saved choice, follow `prefers-color-scheme` and switch live
  (audited in Chromium: background luminance dark 14 → light 245 → dark 14 on every page).
* **Fix (Android only, no permission/signing/package changes):** `values-night/styles.xml` and `values-night-v31/styles.xml`
  (same colours and splash, parent `Theme.Material.NoActionBar`), so the theme — and therefore the WebView — follows the phone.
  The activity keeps handling `uiMode` itself (no reload when the phone switches); on a switch it checks that the page sees the new
  mode and, only if it does not, rebuilds the screen with the page restored via `saveState`/`restoreState`.
* **Emulator check added to CI** (`tools/android-standalone-smoke.sh`): app opened with the phone in dark → page dark; phone switched
  to light while open → page light; back to dark while open → page dark (`HISABATI_THEME` log lines, screenshots theme-dark/light).
* A section where the user explicitly picked «فاتح» or «ليلي» (header button or المزيد) keeps that choice; «تلقائي» follows the phone.

## 26. 2.9.3 / 2.9.4 — Google Play readiness: no GitHub inside the app

* **Privacy page always fresh (2.9.3):** `Main-App/service-worker.js` serves `privacy.html` network-first (like `version.json`), so a
  phone that visited the web app before sees the latest published policy, not a cached copy.
* **Updates only from Google Play (2.9.4):** the 7 copied sections still contain their original «check for updates» code that asks
  GitHub for a newer APK. Inside the Android app (`MainActivity`) every request to `github.com` / `*.github.io` /
  `*githubusercontent.com` is answered locally with `{"tag_name":"0","assets":[]}` (= «you are on the latest version»), so nothing
  leaves the phone and no GitHub update or download prompt can appear (Play policy: apps update only through Google Play).
  Any GitHub link a user could still open (old APK links, `downloadUpdate`) opens the app's Google Play page instead.
  Section web code is unchanged.
* Emulator check added to CI: on the Electrical page a GitHub fetch must return `tag=0 assets=0` (`HISABATI_GH` log line).
* Privacy policy text for publishing outside GitHub (Google Sites): `Documentation/play-store/privacy-policy.txt`.

## 27. 2.9.5 — «حفظ PDF» next to «طباعة» on every printable document

* **What the user sees:** in the preview of every printable document in the 14 sections (invoices, quotes, estimates, statements,
  receipts, reports, contracts, material lists…) the print button is now labelled «طباعة» only, and a new «حفظ PDF» button sits right
  next to it. Same in the workers' log (نوتة العمال) header, the Flooring preview page, and the «فوري» menus (Electrical, Painting,
  HVAC, Plumbing: «طباعة فورية» + «حفظ PDF فوري»). On narrow phones the preview toolbar wraps so both buttons stay on the first row.
* **Documents are untouched:** «حفظ PDF» calls `HisabatiNative.armPdf()` and then clicks the very same print button / print function,
  so the document HTML, print CSS, paper size (A4) and margins are exactly those of «طباعة». In the app, `MainActivity.doPrint` sees the
  armed flag (valid 8 s) and, instead of opening the print dialog, writes the **same** `WebView.createPrintDocumentAdapter` output to a
  file (`android.print.ArzoqiPdfWriter`), copies it to **Downloads/Arzoqi** (MediaStore on Android 10+, no permission; on 9 and older
  the existing storage permission), and shows «✔ اتحفظ ملف PDF» with **مشاركة** (Android share sheet → WhatsApp, Messenger, Gmail…),
  **فتح** and **تمام**. Sharing uses a non-exported `PdfShareProvider` with a one-time read grant — no new permission.
  If a device refuses the direct write, it falls back to the normal print dialog («حفظ كـ PDF»).
  In a browser (web version) «حفظ PDF» opens the print dialog with a hint to choose «حفظ كـ PDF».
* **Tests:** `tests/pdf-button.e2e.js` (128 checks, all 14 sections + workers' log): label «طباعة», «حفظ PDF» beside it in the same row
  and inside a 360 px screen, no «طباعة / PDF» left, «حفظ PDF» → `arm` then `print`, «طباعة» → `print` only, document HTML identical
  before/after, button hidden in print media, no JS errors. Emulator (CI): `Shared-Assets/brand/pdf-check.html` saves a 1-page PDF to
  `/sdcard/Download/Arzoqi/` (pulled and checked for `%PDF-`), screenshot `shots/pdf-saved.png`.
* Guide («طريقة الاستخدام»): the last step is now two steps — «طباعة» and «حفظ PDF».

## 28. 2.9.6 — «الإعدادات» on the home screen

* **Entry points:** gear button in the home header (`#settingsBtn`) and «الإعدادات» at the top of the side menu. Opens
  `#settingsSheet` (tall bottom sheet, back button closes it; pages opened from it — «عن المطوّر», «بياناتي», Drive list — stack on
  top and back returns to settings).
* **Sections:** اللغة (Arabic only for now, with a note that more languages come in a later update — the user's choice);
  الحساب (Google sign-in / account + sign-out, «بياناتي في الفاتورة»); النسخ الاحتياطي — جوجل درايف (last backup, daily auto
  toggle, «نسخة دلوقتي», list/restore/delete via the existing account sheet) and الموبايل («احفظ نسخة» = the same
  `HisabatiBackup.collect()` snapshot saved as one JSON file: Android → `saveFile` bridge → Downloads/Arzoqi; browser → download
  `Arzoqi-backup <date>.json`; «رجّع من ملف» → validate → confirm → `HisabatiBackup.restore` (keeps the undo copy) → reload);
  منطقة الخطر (factory reset); عن التطبيق («عن المطوّر», privacy, version).
* **Factory reset:** red warning dialog listing exactly what is erased and what is kept (Drive backups, files in Downloads/Arzoqi),
  «احفظ نسخة على الموبايل الأول» checked by default, and the button stays disabled until the user types «مسح». Then: optional phone
  backup (aborts without erasing if it fails) → Google sign-out → delete every IndexedDB database (section photos + the launcher's
  undo store) → `localStorage.clear()` → reload. After reload a one-time message explains how to restore (settings → backups).
* **Developer page:** photo/name/role, WhatsApp 1 (old, +20 101 542 1255) and WhatsApp 2 (+20 101 745 2196 — `config.js`
  `whatsapp2`), official Facebook page, and the message asking users to pray for the developer and his family «فضلاً لا أمراً».
* `backup.js` and `cloud.js` are **unchanged** (only their public APIs are used). No new Android permissions.
* **Tests:** `tests/settings.e2e.js` (32): open from header/menu, language, back behaviour, developer page (both numbers, Facebook,
  message), phone backup file contents (sections + photos + profile), warning text, typed confirmation, cancel keeps data, reset with
  pre-backup wipes all section keys/profile/theme/guide state and IndexedDB, post-reset message, invalid file rejected, restore from the
  file brings everything back, Android bridge receives the file.

## 29. 2.9.7 — «بيانات الصنايعي» + «مهنتي» + «أسعاري»

* **بيانات الصنايعي (first group in settings):** the shared profile (`arzaqi_profile_v1`) now has name, **المسمى الوظيفي**
  (stored as `trade`), phone, **address** (new) and logo. `invoice.js` `bizInfo` takes the address field by field like name/phone
  (section's own address first, else the profile's), so every printable/PDF document in all 14 sections shows it. The home greeting
  uses the profile name («مساء الخير يا …»), falling back to the Google first name.
* **مهنتي:** `arzaqi_my_trade_v1` (part of backups, cleared by factory reset). Picker in settings and a «مهنتك» card on the home screen
  («افتح القسم» / «أسعاري» / change). On each app start (once per session — `sessionStorage` guard, so going back to «كل الأقسام»
  stays home) the launcher opens that trade directly. «من غير مهنة محددة» restores the normal home.
* **أسعاري:** `Main-App/prices.js` defines each trade's prices.
  - Sections that already have their own default price list open it directly (`arzaqi_goto` in sessionStorage →
    `invoice.js` runs the section's opener after load, with the usage guide suppressed once): Plumbing/HVAC «قوائم الأسعار»,
    Painting «قوائم الأسعار», Flooring «أنواع الأرضيات والأعمال», LowCurrent/Aluminium/Marble «المصنعية», Automotive
    «الأسعار والإعدادات».
  - The others get a price page in settings saved to `arzaqi_prices_v1` (backed up), read in the sections through
    `ArzoqiPrices.get(trade, key)`: Electrical (new invoice: point / profile meter / plaster profile), Metalwork (new item per kind),
    Carpentry (new item per method + wardrobe parts + kitchen zones; switching method swaps an untouched default), Masonry (labor
    price per kind+method, daily), Gypsum (manual item and calculator work lines per section+method, daily), Plastering (per work
    type, read from the section's own catalog). Prices are only starting values — editable inside every invoice; empty = old
    behaviour.
* **Tests:** `tests/prices.e2e.js` (57) — profile fields + greeting + invoice header (name/title/phone/address), trade picker, auto-open on
  a new session and not again after going home, clearing the trade, price page saving (Arabic digits, empty removes), Plastering catalog
  fields, each of the 6 hooked sections starting new invoices/items with the saved prices, and each of the 8 linked sections opening its
  own price screen without the guide on top.

## 30. 2.9.8 — Modern UI refresh (home + all 14 sections)

* **Home (Main-App):** no trade grid and no side drawer any more — the trades are only reachable from «حدد مهنتك», an in-place
  dropdown (`#tradeDrop`) listing the 14 trades with their own icons and a search field. Choosing one saves it as «مهنتي»
  (`arzaqi_my_trade_v1`) and opens it immediately; from then on the app opens on that trade each launch. When the user comes back
  home: a «مهنتك» card (open / «تغيير المهنة» → same dropdown), four shortcuts (أسعاري، بيانات الصنايعي، النسخ الاحتياطي،
  الإعدادات) and a lighter backup card. Light glass top bar with account / theme / settings. Developer card moved to settings
  («عن المطوّر»); resume card and profile card replaced by the trade card and shortcuts.
* **Palette:** brighter teal (#0d9488 / #0f766e / #134e4a) + the logo's orange (#f97316), neutral backgrounds (#f4f7f6 light,
  #0b1213 dark), softer shadows and rounder corners — in `launcher.css` and `Shared-Assets/brand/section-theme.css`.
* **Sections (CSS only, `section-theme.css`, loaded last in all 14):** light glass `.app-header` with surface icon buttons, brighter
  teal summary card (`.hero`), rounder cards/buttons, translucent bottom navigation with a teal active pill, teal focus ring. Same
  screens, same behaviour; every trade keeps its own icon; Cairo font unchanged; print/PDF stays white.
* **Android:** the native strip above a section is now «⌂ الرئيسية» (was «كل المهن») and follows light/dark like the pages; status
  and navigation bars use the page background (dark icons in light mode).
* **Tests updated:** launcher.e2e (dropdown with the 14 trades in order, search, shortcuts, choosing opens the trade and saves it, trade
  card opens it), launcher.offline / native-mode (open via the launcher API, no grid), settings.e2e (settings from the shortcuts),
  prices.e2e (dropdown instead of the old picker card).

## 31. 2.9.9 → 3.0.0 — Home every time + splash every open

* **Home every time:** the automatic jump into «مهنتي» on launch is removed. Every open shows the home screen (trade card +
  shortcuts); one tap on the trade card opens the section. Texts updated accordingly (no «بيفتح على قسمها على طول»).
* **Splash on every open:** `splash.js` no longer uses a per-session flag (Android WebView kept sessionStorage alive across app
  exits, so it showed only once). In the Android app the page asks `HisabatiNative.takeSplash()`, which is true once per *open*:
  a fresh start, or returning after the app stayed in the background more than 3 minutes (`onRestart` → home + splash). Coming back
  home from a section, or returning from a share / print / file picker / WhatsApp / Google sign-in started from the app, does not
  count as a new open (`awayForTask`). In the browser the splash shows on every load of the home page.
* Emulator check: the first home load must report `splash:true` in `HISABATI_CHECK`. `tests/prices.e2e.js` now expects the home
  screen (not the section) on a new launch, and the trade card to open the section.
* The emulator check reads `HISABATI_SPLASH shown`, logged by `splash.js` the moment it appears (with Android's animations off the
  page is in reduced-motion mode and the splash is already gone when `onPageFinished` runs, so the DOM check alone was unreliable).
  Released as **3.0.0** (first build of the new UI series).

## 32. 3.0.0 → 3.0.1 — minSdk 24 for Play «Automatic protection»

* Play Console refused the 3.0.0 bundle: Google Play's «Automatic protection» needs **minSdk 24** or higher, and the bundle had 23.
  `android-standalone/app/build.gradle` now has `minSdk 24` (Android 7.0+). Nothing else changed: same package
  `com.ahmedhassan.arzaqi`, same signing, same permissions (the storage permission is still capped at Android 9), same web files.
* `version.json` and the service worker are at **3.0.1** (versionCode 30001).

## 33. 3.0.1 → 3.0.2 — real Google sign-in error codes on Android

* On a Play install, picking an account in Google's chooser came back as «اتلغى تسجيل الدخول» with no reason: the activity result
  was RESULT_CANCELED and the app reported `access_denied` without reading the Intent. `onActivityResult` now always reads
  `getAuthorizationResultFromIntent(data)`, so Google's real status reaches the page: 10 (DEVELOPER_ERROR — package/SHA-1 not
  registered for this signing key) shows «… (كود 10)», any other code shows «ما قدرناش نسجّل الدخول بجوجل (كود N)», and a real
  cancel still shows «اتلغى». Each status is also logged (`google auth status N …`). Sign-in itself and the scopes are unchanged.

## 34. 3.0.2 → 3.0.3 — Google sign-in code 8 on Android

* 3.0.2 showed the real status on a Play install: **8 (INTERNAL_ERROR)** right after picking the account, with the Android
  clients (Play key `5B:EA…`, upload key `F3:67…`), the scopes and the audience all correct in Google Cloud.
* The native `authorize()` passed the page's scope string as is: `openid email profile …/drive.file`. `AuthorizationClient` is
  for OAuth access scopes; `openid` is not one, and `email`/`profile` are short aliases. It now drops `openid` and asks for
  `…/auth/userinfo.email`, `…/auth/userinfo.profile` and `…/auth/drive.file` — exactly the four scopes listed under
  Data access (the userinfo call still gets the name and email). `cloud.js` is unchanged; it only checks that drive.file was granted.

## 35. 3.0.3 → 3.0.4 — proprietary licence + obfuscated web code inside the Android app

* `LICENSE` (Arabic + English): proprietary, all rights reserved; README carries the notice.
* `tools/obfuscator/obfuscate-web.js` (javascript-obfuscator **4.1.1**, pinned with `package-lock.json`) obfuscates the web code
  **only in the copy Gradle bundles into the APK/AAB** (`build/generated/hisabati-web/www`). The project files, the original
  repositories and GitHub Pages are untouched. Gradle runs it after `syncWebAssets` when `ARZOQI_OBFUSCATE=1` (set in CI).
* What is obfuscated: every `.js` file except the service workers and `*.min.js`, plus the large inline `<script>` blocks of
  Electrical, Painting and Flooring `index.html` (≥ 1500 characters). Safe settings: global names kept (the HTML calls functions
  by name), object properties kept (data keys, backups), no self-defending / debug protection / control-flow flattening.
  Each file gets its own prefix for the helper names the obfuscator adds, so files on the same page never clash.
* CI: «Check bundled web files» now checks each listed `.js` changed (obfuscated) and still parses (`node --check`), that the
  service workers are byte-identical, and that `launcher.js` no longer contains readable function names; the emulator smoke
  test runs on the obfuscated APK.
* Local proof before release: the whole web app was obfuscated in a scratch copy and the main e2e suites were run against it.
* Results on the obfuscated copy: the 12 main suites — 775/775 in 11 suites, and cloud-backup 42/43; the 26 section suites —
  23 pass. The 4 misses are test-side, none in the app: cloud-backup [0] and HVAC/Plumbing «فقاعة التحديث» rewrite the served
  `config.js` / `core.js` text (client id, `APP_VERSION`) with a regex, which cannot match encoded strings — the app itself never
  does that, and the Android app gets updates from Play only; painting-calcs is the known load flake (102/102 on rerun).
  All of them pass on the plain sources. The emulator smoke test in CI passed on the obfuscated 3.0.4 APK.
* Metalwork e2e «الوضع الليلي خلفيته غامقة» still expected the pre-3.0 dark colour `rgb(0, 18, 16)`; it now accepts any dark
  background (3.0 uses `#0b1213`) — 123/123.

## 36. 3.0.4 → 3.0.5 — delete customers the Electrical way in every section

Electrical: red «حذف العميل» button at the bottom of the customer page → confirm with the name → customer gone, invoices kept, toast.

| Section | Before | 3.0.5 |
|---|---|---|
| Flooring | delete only inside the edit sheet, and **blocked** when the customer had projects/docs/payments | button on the customer page (and still in the edit sheet); never blocked; projects, docs and project payments stay with `customerId = null`; the customer's direct payments (no project) go with the customer like Electrical's ledger entries; toast |
| Gypsum | delete only inside the edit sheet | same `deleteCustomer` also from a button on the customer page (+ toast) |
| Plastering | delete only inside the edit sheet | button on the customer page with a confirm showing the name and project count (+ toast); projects stay without a client |
| Painting, HVAC, Plumbing, the 7 native sections | already had the button on the customer page | unchanged |

Browser check (scratch script): Flooring button/confirm/delete/unlink/direct-payment removal/page closes; Gypsum and Plastering
button → confirm → customer removed; no page errors — all passed.

* Flooring `tests/e2e-modules.js` used to assert the old block («مربوط»); it now deletes «م. سامي» (who has projects) from the
  customer page and checks the projects stay with `customerId = null`.
* `tools/run-trade-suites.sh`: 26/26 PASS (flooring-modules after the test update). launcher.e2e 275/275, launcher.offline 34/34, guide 154/154.

## 37. 3.0.5 → 3.0.6 — trash button on every customer card + sign-in diagnostics

**Direct delete from the customer list (all 14 sections).** Every customer card in the list now has a red trash button
(`.az-cust-del`, styled once in `Shared-Assets/brand/section-theme.css`, same size/colours as Electrical's `.card-del` on invoices).
It calls the section's existing delete (same confirm text, same data rules) without opening the customer page:

| Section | Where | Handler |
|---|---|---|
| Electrical, Painting | ledger list (next to the pay button) | `deleteCustomer(id)` |
| HVAC, Plumbing | ledger list (next to the pay button) | `deleteCustomer(id)` |
| Flooring | customers page + home cards | `deleteCustomer(c, 0)` — stays on the list (`refreshPages` + `refreshView`) |
| Gypsum | customers page | `deleteCustomer(id, true)` — stays on the list (`refreshPages`) |
| Plastering | clients list (card is now a `div role=button`, a button cannot contain a button) | `delClient` |
| 7 native sections | `custCard` (customers tab; Automotive: «العملاء» sub-tab of المركبات) | `delCust(b)` — `data-cid` from the list, `openCustId` from the page |

Browser check (scratch script, 390 px): in each of the 14 sections a seeded customer shows exactly one trash button inside the
viewport; click → the section's confirm → customer gone from the screen, no page errors — 14/14.

**Google sign-in diagnostics.** `getAuthorizationResultFromIntent(null)` throws status 8 (internal error), so the «كود 8» seen in
3.0.2 meant «Google's screen closed without returning anything» — the classic sign of an installed build whose signing SHA-1
isn't registered as an Android OAuth client. Errors are now `auth-failed-<code>@<first 3 bytes of the installed SHA-1>`
(`auth-failed-nodata-<resultCode>@…` when the screen returned nothing) and the launcher shows e.g.
«ما قدرناش نسجّل الدخول بجوجل (كود 8/0 · 5B:EA:9F)». 5B:EA:9F = Play signing key, F3:67:70 = upload key (direct APK);
anything else (e.g. Internal app sharing) needs its own Android client.

Tests: `tools/run-trade-suites.sh` 26/26 (Metalwork e2e now clicks the customer page's own delete — `#custPage [data-act=delCust]` —
because the list card behind the page has a `delCust` button too; 123/123). launcher.e2e 275/275, launcher.offline 34/34,
native-mode 14/14, cloud-backup 43/43, settings 32/32, guide 154/154. The Java change compiles in CI (no Android SDK locally).

## 38. 3.0.6 → 3.0.7 — full signing fingerprint with a copy button

3.0.6 on the phone reported «كود 8 · C6:23:67» — a signing key that is neither the Play app signing key on the App signing page
(which itself has been upgraded to a new «quantum-ready» key, the old `5B:EA:9F` is now listed under previous keys) nor the upload
key `F3:67:70`. To register it without hunting through Play Console, the app now shows the whole SHA-1:

* `NativeBridge.appSigningSha1()` (same `appSha1()` used by the diagnostics) and `NativeBridge.copyText()` (ClipboardManager,
  no permission).
* Sign-in failure (`auth-failed…@…`): after the toast, a dialog «بصمة توقيع التطبيق» with the full SHA-1 (LTR-isolated) and
  «نسخ البصمة».
* Settings ← عن التطبيق: a row «بصمة توقيع التطبيق (SHA-1)» with «نسخ» (Android app only; the web build shows nothing).

Browser check with a stubbed bridge: toast, dialog with the full value inside the 390 px viewport, copy from the dialog and from
settings, no row on the web build, no page errors — 11/11. launcher.e2e 275/275, launcher.offline 34/34, native-mode 14/14,
cloud-backup 43/43, settings 32/32, guide 154/154.

**Result (8 Dec 2026):** the full SHA-1 read from 3.0.7 on the phone was `C6:23:67:ED:1C:99:B0:98:B1:19:DE:63:AE:E3:19:89:1C:EE:70:37`.
After it was added as an Android OAuth client («Arzoqi - Play 2», package `com.ahmedhassan.arzaqi`) Google sign-in works on the
Play-installed app. Cause of the whole «اتلغى» / «كود 8» saga: Play signed the app with a key whose SHA-1 was not registered.

## 39. 3.0.7 → 3.0.8 — fingerprint removed from the UI

Sign-in works, so the diagnostic UI is gone at the owner's request: no settings row, no dialog, no `appSigningSha1`/`copyText`
bridge methods, and errors no longer carry `@<sha>` (the message keeps the code, e.g. «كود 8/0»). The installed SHA-1 is still
written to logcat on a failed sign-in (`google auth failed, app sha1 …`), never shown to the user. Browser check: toast without a
fingerprint, no dialog, no row in settings — 4/4. launcher.e2e 275/275, launcher.offline 34/34, native-mode 14/14,
cloud-backup 43/43, settings 32/32.

## 40. 3.0.8 → 3.0.9 — optional agreement clause («بند اتفاق») on final invoices

One change in the shared `Shared-Assets/brand/invoice.js` `render()` (plus styles in `invoice.css`), so it applies to every
section that renders the unified invoice. Each section's calculation code stays the same.

* **Where it shows:** only on billable invoices with a total above zero. It is not shown on quotes or estimates (`billable:false`), on customer
  statements (`docKey` starting with `statement:`), or on any document that passes `agreement:false`.
* **Default state:** OFF. A screen-only bar (`.az-noprint`) under the totals has a checkbox «بند اتفاق بين الطرفين — اختياري».
  When ticked, it shows inputs for the payment date (defaults to the invoice date) and for the last due date of the remainder (blank → «……» to fill
  by hand). It also shows a «رجّع النص الأصلي» button.
* **Clause text:** generated from the invoice: the craftsman's name, the client's name, and the total, paid and remaining amounts. Each amount is
  written in figures and in correct Arabic words («فقط … لا غير»), using the invoice currency (23 currencies, with subunits such as قرش,
  هللة, فلس and بيسة). Dates are written as «١٦ نوفمبر سنة ٢٠٢٧». There are three wordings: partly paid, nothing paid, and fully paid (the fully paid wording
  has no due date). Under the clause are signature lines for both parties. While the clause is on, they replace the small signature row next to the totals.
* **Editable:** the clause is `contenteditable`, and every edit is saved per invoice in `arzaqi_inv_extra_v1` (the same store as
  the warranty field). If the amounts change after a manual edit, an amber notice suggests pressing «رجّع النص الأصلي».
* **Print / PDF:** the controls are hidden by `@media print`. The clause is printed only when it is ON.
* **Tests:** `tests/agreement.e2e.js` runs 21 generic checks: words, dates, persistence, custom text, stale notice, reset,
  print media, the paid, full and none variants, currency from the `money()` symbol, and no toggle on quotes or statements.
  It also covers the clause inside the real preview of all 14 sections (toggle, text, due date, print). All pass.

## 41. 3.0.9 → 3.0.10 — agreement clause on every invoice + signature layout

* **Eligibility widened.** 3.0.9 showed the toggle only on billable invoices with a total above zero, so an empty invoice and Plastering's
  «فاتورة مصنعية» / «فاتورة توريد» (not billable) had no toggle. The toggle now appears when either condition holds:
  * the document is billable;
  * its label contains «فاتورة» or «مستخلص».

  Any document matching `كشف|تقرير|إيصال|عرض سعر|مقايسة|أمر شغل|أمر تشغيل|تقدير`, or with a `statement:` key, is still excluded. An invoice
  with no payment tracking gets a neutral wording («يلتزم العميل بسداد المبلغ المستحق عليه كاملًا في موعد أقصاه …») that says nothing
  about what was paid.
* **Signatures:** each party block is two columns. The right column holds the party label, with the name under it. The left column holds the
  word «التوقيع» on the same row as the label, then 40 px of writing space, then the signature line.
* **Live names:** a name typed by hand into the invoice header or client line updates the clause text and the signature name at once.
* **Dates:** `arDate` also accepts `yyyy/mm/dd` and `dd/mm/yyyy`, so the default payment date (the invoice date) is written in Arabic in
  every section.
* **Tests:** `tests/agreement.e2e.js` adds checks for estimates, internal reports, the non-billable wording, empty invoices,
  header-name sync, and the signature geometry (same row, left of the label, ≥ 36 px gap). A real-data pass opens each section's
  invoice with no forced totals and confirms exactly one toggle. It also opens Plastering, Metalwork and Plumbing quotes and confirms none. All pass.

## 42. 3.0.10 → 3.0.11 — direct delete on every list card + signature spacing

* **Delete from the list.** A red trash button (`.az-cust-del`, the same one customer cards got in 3.0.6) sits on each card. Tapping it asks for
  confirmation, then deletes the item while staying on the same page. The delete logic is the section's own (same cascade or unlinking as its
  in-page delete):

  | Section | Cards |
  |---|---|
  | Painting | Projects (`deleteProject(id)`); material lists (`deleteMatListById`, which also pulls the list's amount out of the ledger like before); notes |
  | HVAC, Plumbing | Every document card (`deleteDoc(id, fromList)`; `deleteCurrentDoc` now calls it) |
  | Plumbing | Project cards (existing `deleteProject`) |
  | Flooring | Project cards (`confirmDeleteProject`) |
  | Gypsum | Project cards (`deleteProject(id, stay)`) |
  | Plastering | Project rows (now a `div role=button` holding the button; `removeProject` is shared with the edit sheet) |
  | Metalwork, Carpentry, Masonry, LowCurrent, Aluminium, Marble, Automotive | Job / project cards (`delJob(b)` with `data-jid`; hidden in "pick a job" sheets) |
  | Automotive | Vehicle cards (`delVeh(b)` with `data-vid`) |

  Electrical (invoices, material lists) and all customer lists already had the button.
* **Agreement signatures:** each party block is a flex row: label and name, then «التوقيع» right next to it (≤ 20 px), with 40 px of
  writing space above the line. A thin vertical divider (`border-inline-start`) separates the two parties.
* **Tests:**
  * New `tests/list-delete.e2e.js` passes 17/17. It covers every card type above, all inside a 390 px viewport, and checks that the item is gone, the button count drops, and there are no errors.
  * `tests/agreement.e2e.js` now also checks the signature distance and the divider.

## 43. 3.0.11 → 3.0.12 — disclaimer before enabling the agreement clause

* **Warning popup.** Ticking «بند اتفاق بين الطرفين» no longer enables the clause right away. The checkbox stays unticked and a popup
  (`.az-agree-warn`, appended to `body`, `az-noprint`) shows: «النص ده نموذج جاهز بيساعد يثبّت الاتفاق، مش استشارة قانونية. لو مبلغ كبير
  أو اتفاق حساس، الأفضل تراجع الصيغة مع محامي، وتقدر تعدّلها براحتك في كل فاتورة.»
  * «فهمت، فعّل البند» enables and saves the clause.
  * «إلغاء», Esc, or a tap outside closes the popup and leaves the clause off. Nothing is saved.
  * Turning the clause off asks nothing.
  * The popup lives in `Shared-Assets/brand/invoice.js` and `invoice.css`, so it is the same in all 14 sections. Its events stop at the document capture phase so section listeners (close-on-outside-tap, autosave) never see them.
* **Tests:** `tests/agreement.e2e.js` checks the popup text, that the clause stays off while the popup is open, the three cancel paths with nothing saved, that the popup is never printed, accept → on, and that turning off asks nothing. The 14-section loop now goes through the popup and checks that the invoice preview stays open.

## 44. 3.0.12 → 3.1.0 — every section looks and works like Electrical

Request: tour the app, fix what is missing, give all sections one identity like Electrical, and keep the inside of each section on the same idea
with only names and calculation methods differing — without replacing the project until it has been tried. It was built and tried on
`preview/unified-sections`, and moved to `main` on 2026-12-23 after the owner approved it.

* **What the tour found and what was fixed**

  | Found | Fixed |
  |---|---|
  | Bottom bar, (+) sheet, documents page, ledger and «المزيد» were different in almost every section | One engine (`Shared-Assets/section/`) draws the Electrical screens in all 13 sections; each has only its own `trade.js` |
  | English tags in the header (“PLUMBING”, “❄ HVAC”) and English type names in Aluminium | Arabic names everywhere |
  | «أسعاري» did not match what each section really asks for | Built from the section's own price fields, in all 14 sections |
  | GitHub APK links still visible in the browser version of five sections | Removed |
  | Electrical: an empty invoice created on its own and counted; developer's name shown to a new user; logo switch had no effect; WhatsApp ignored the customer's number; an extra item without a quantity was lost; wrong plurals («3 صنف») | Fixed, and the same behaviour in every section |
  | Electrical's «البحث عن تحديثات» did nothing inside the Google Play app | Inside the app it now shows the version and says updates come from Google Play, like the other sections |
  | An invoice without a craftsman name put the invoice title in the agreement as if it were the person's name | The agreement uses its general wording; the header is identical in all sections |
  | Every trade had its own accent colour on the main screen | One brand colour, like Electrical. The icons are unchanged |
  | Counts read badly («3 نقطة», «3 جهاز», «منذ 3 يوم»); a price could be cut from its «ج.م» at the end of a line | One function writes a number with its unit («3 نقاط», «3 أجهزة», «36.5 نقطة»); quantity × price moves to the next line as one piece |
  | Small phones (320–360 px): labels in the green card, shortcut texts, the guide's «تخطي» and the Automotive title were cut; a long customer name hid the invoice type | Texts wrap; the name gets the whole line and the type moves under it. The Android title bar shows long names on two lines (layout only) |
  | Printed invoice: «الضمان» was centred when empty; «22.52 م²» could split over two lines in the account box | The label sits above its text; the number stays with its unit |
  | Android recreating the screen while the app is still opening (font size changed, SIM ready) could show no opening screen, or an empty page | The app opens the home page again with its opening screen. The phone test changes the font size 0.4, 0.8 and 1.3 s after opening |
  | White glow in dark mode on phones with an old WebView (no `color-mix()`) | Fixed shadow colours and solid fallbacks |

* **Old work.** Customers, invoices/projects, payments, material lists and typed prices are copied into the unified section on first open, with
  totals computed by the old section's own code. Old keys are read only. The old page stays available from «المزيد».
* **Not touched:** package name, signing, Google sign-in, permissions, backup/restore code, section icons.
* **Tests**
  * New `tests/sections-same.e2e.js`: every section against Electrical — same bars, pages, (+) sheet, headings and computed styles in light and dark,
    then a full click-through (prices → two places → edit/cancel → board → account → preview → WhatsApp → ledger, payment, materials → reopen → delete).
    It also compares the invoice header and the agreement name with Electrical in six states, the quick-start tiles at 390 and 360 px, the invoice
    card with a long name at 320/360/390 px, and the plural of every unit a section uses.
  * New `tests/sections-calc.e2e.js`: hand-computed invoices for all 13 trades.
  * New `tests/sections-import.e2e.js` (data in `tests/fixtures/old-sections.json`, all fictional): totals and balances before and after the move,
    damaged records, full storage, and backup files between the old and the new look.
  * `agreement`, `biz-precedence`, `crew`, `guide`, `launcher`, `list-delete`, `native-mode`, `pdf-button`, `prices` and `print-white` now also cover the unified pages.
  * The unified pages were also run from an obfuscated copy (the way the Android build ships them) with the same results.
* **Trial build:** `.github/workflows/android-preview.yml` builds «أرزقي تجريبي» (`com.ahmedhassan.arzaqi.preview`) next to the real app — see `ANDROID-STANDALONE.md`.
* `tools/verify-integrity.sh`: the plastering original is now compared with the exact commit that was copied (`ac46676`); its local clone was empty when the first snapshot was taken.

## 45. 3.1.0 — saved materials list («قايمة خاماتي») and units per trade (tried and moved to `main` with §44)

Request: in every section, keep a list of all the materials the craftsman uses, with their description and size; while writing a materials
list, typing a name should offer the saved materials with that name, and choosing one should fill every field; and each trade should have its
own counting and quantity units.

* **New shared file** `Shared-Assets/brand/materials.js` + `.css`, used by Electrical's own page and by the engine of the other 13 sections. Each
  section keeps its own list inside its settings (`settings.matLib`).
  * Card «قايمة خاماتي» in the materials tab → list with search, add, edit, delete. Several sizes can be saved in one go (ready sizes, or typed with commas).
  * While typing a name in a materials list: matching saved materials appear under the field; choosing one fills name, size, brand, unit, note and
    (only when the craftsman is the buyer) the last price, then moves to the quantity.
  * «اختار من قايمة خاماتي» inside a list: tick several materials, set quantities, add them all. An item already in the list gets its quantity increased.
  * A new material typed in a list is saved to the list too (a switch turns this off). Older lists can be added once with one tap.
* **Units:** each trade's `matUnits` were reviewed and are shown in two groups, «وحدات العدّ» and «وحدات الكمية», plus «+ وحدة تانية» for any other unit.
  A ready material name sets its usual unit (cement → bag, tiles → m²). Electrical got ready sizes for breakers, panels and spots; Painting for sandpaper and brushes.
* **Found and fixed on the way**
  * The number on the «كشوفات الخامات» tab dropped to a second line on 320 px phones (both in Electrical and in the engine).
  * The units row in the engine's forms sat 8 px higher than Electrical's.
  * If the new file failed to load, the whole section would have stopped; now invoices and lists keep working without it.
* **Not touched:** package name, signing, Google sign-in, permissions, `backup.js` / `cloud.js` / `config.js`, section icons.
* **Tests**
  * New `tests/materials.e2e.js`: 52 checks in each of the 14 sections (728), all by tapping and typing — saving, several sizes, no duplicates whatever
    the spelling (أ/ا، ة/ه، Arabic digits), suggestions, filled fields, picking with quantities, prices and totals, units, reopening, the section's
    copy, the whole-app backup, 320/360 px, dark mode, and the screen shrinking to 400 px while typing (keyboard opening), with touch.
  * `tests/sections-same.e2e.js` now also compares the new screens and the margins with Electrical, and reports where a section stopped instead of ending the run.
  * Every other end-to-end test was run again, and the new tests also passed on an obfuscated copy like the one in the Android build.
* **Updating a phone that already has 3.0.12** (checked before moving to `main`): the web files were taken from the published `arzoqi-v3.0.12` APK
  and served under the app's own address with the Android bridge imitated; the craftsman's details, a trade and fictional work were entered in it,
  then the files were replaced by 3.1.0's on the same storage. In all 14 sections (193 checks): the trade and the name are still on the main screen,
  the section opens in the new look with the same invoices, totals, payments and balances, the old page still shows its own figures,
  no stored key is lost, other sections' data is unchanged, and there are no script errors.

## 46. 3.1.0 → 3.1.1 — several brands at once in «قايمة خاماتي», two plumbing units, 1 mm wire

Request: add «ماسورة» and «شبك» to the plumbing material units; in every section, allow more than one brand while adding to the materials list;
add the 1 mm wire size in Electrical.

* **Several brands** (`Shared-Assets/brand/materials.js` + `.css`, so the same in all 14 sections). While adding to the list, the brands the craftsman
  already used appear under the brand field (the ones used with the same material first) and are switched on and off by tapping; «+ ماركة تانية» adds a new
  one, and typing them with a comma between works too.
  * Each brand is saved as its own material, and with several sizes every size is saved with every brand, so a materials list still offers them one by one.
  * The form says how many will be saved, hides the price when there is more than one, skips what is already in the list, and treats the same brand
    written differently (أ/ا، ة/ه) as one.
  * Editing a saved material and writing a materials list keep a single brand. When the list was opened to pick for a customer, several brands of one
    material are saved without being ticked, so the craftsman picks the one they want.
* **Plumbing:** «ماسورة» (plural «مواسير») and «شبك» come right after «عدد» in the counting units. The ready pipe names still start with «عود».
* **Electrical:** 1 mm is the first ready size for wires and cables.
* **Not touched:** package name, signing, Google sign-in, permissions, `backup.js` / `cloud.js` / `config.js`, section icons.
* **Tests:** `tests/materials.e2e.js` now has 60 checks per section (8 new), plus one for Plumbing and one for Electrical.
* **Published build** (`arzoqi-v3.1.1`): versionCode 30101, same package, permissions and signing certificate as 3.1.0, and its web files are identical to the
  copy that was tested. Updating was simulated with the published files on the same storage in all 14 sections: from 3.1.0 (128 checks — the materials
  list, lists and invoices are unchanged, the old brands appear as choices, the guide does not start again) and from 3.0.12 (the same 193 checks as §45).

## 47. 3.1.1 → 3.1.2 — the ready pipes start with «ماسورة»

Request: in Plumbing, the ready PPR and PVC pipes should start with «ماسورة» instead of «عود».

* `Trade-Modules/Plumbing/trade.js`: «مواسير تغذية PPR» and «مواسير صرف PVC» now start with «ماسورة», both when tapped and when typed. «عود» is still one tap away.
* `Shared-Assets/brand/materials.js`: a name that is already in the list started with the unit it was **first** saved with, so someone who had saved pipes
  as «عود» would have kept getting «عود» even after choosing «ماسورة». It now starts with the **last** unit chosen for that name (all 14 sections).
  Saved materials and lists are not changed.
* **Tests:** `tests/materials.e2e.js` has 61 checks per section, plus two for Plumbing and one for Electrical.
* **Published build** (`arzoqi-v3.1.2`): versionCode 30102, same package, permissions and signing certificate as 3.1.1, and its web files are identical to the
  copy that was tested. Updating was simulated with the published files in all 14 sections: from 3.1.1 (115 checks — pipes saved as «عود» stay as they are,
  and the name starts with «ماسورة» once it has been chosen), from 3.1.0 (128) and from 3.0.12 (193).

## 48. 3.1.2 → 3.1.3 — sizes and descriptions work like brands, cables have cores

Request: in every section, sizes and descriptions should work the way brands do (pick several, add your own when it is not there); and in Electrical, a cable
should first ask for its number of cores and then for the size of each core, and be printed as «3 طرف × 2.5 ملم».

* **Size, description and brand share one mechanism** (`Shared-Assets/brand/materials.js`): choices under each field, several at once when adding to
  «قايمة خاماتي», «+ مقاس تاني» / «+ وصف تاني» / «+ ماركة تانية» for anything missing, and what was typed is offered again next time (sizes and descriptions
  for the same material or its kind, brands for everything). Every size × description × brand is saved as its own material; a line above the buttons says how many
  will be added, not counting the ones already there. More than 60 at once asks first. In a list, and when editing, one of each.
* **«التوصيف» is a new field** (`desc`) on library materials and list items. Existing data is not converted: what was written in the size field stays there.
  It shows on the list, the printed sheet, WhatsApp, the ledger entry and in search.
* **Ready descriptions** for the common materials of each trade: `matDescs` in `trade.js`, `MAT_DESCS` in Electrical. Material rules now also match names typed without
  a hamza or with «ه» («اسمنت», «صنفره»).
* **With the keyboard open** the field being typed in moves to the top of the form, so its choices and «+ مقاس تاني» stay visible; Enter goes on to the next one.
* **A whole cable typed in the size field** («3×2.5») is split as soon as a core count or another size is tapped, and «+ عدد تاني» stays open until a number is typed.
* **From a saved material,** «ضيف مقاس أو وصف تاني» keeps everything chosen and adds only the new ones.
* **Cables** (Electrical and HVAC; `cores` in the size rule): number of cores first, with «+ عدد تاني», then the core size. Stored in the size field as `3×2.5` and shown as
  «3 طرف × 2.5 ملم» everywhere. Cables written earlier in any form (`3×6`, `3*2.5 مم`, `٣×٢.٥`, `3×35+16`) are read the same way. Network, TV and phone cables have no cores.
* The Electrical sheet's column header is now «المقاس / المواصفات», as in the other sections.
* No change to backup code, permissions, signing, package name, sign-in or icons.
* **Speed,** with 1,500 materials and 60 lists on a 6× slowed processor: opening the form 81 ms, each letter 12–86 ms, and saving several sizes, descriptions and brands at once went from 2.8 s to 0.2 s.
* **Tests:** `tests/materials.e2e.js` has 86 checks per section, plus the cable checks in Electrical and HVAC and two for Plumbing (1,237 in all).
* **Published build** (`arzoqi-v3.1.3`): versionCode 30103, same package, permissions and signing certificate as 3.1.2, and its web files are identical to the
  copy that was tested. Updating was simulated in all 14 sections: from 3.1.2 with the published files (130 checks — old lists, saved materials and invoices stay
  exactly as they are, and old cables show their cores), and with the identical tested copy from 3.1.1 (115), 3.1.0 (128) and 3.0.12 (193).
* The old Gypsum page's own test (`tests/ui.smoke.js`) can fail on a busy machine: that page reloads itself once after its offline files are first saved, in the middle
  of the test. It passes on its own (38 of 38). Users open the unified section, which has no such reload.
