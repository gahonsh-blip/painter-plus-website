# Bug Audit — Painter Plus Website

Full-site scan of every page, stylesheet, script and PWA asset. Each entry lists
the symptom, the root cause, the fix, and how the fix was verified.

Date of audit: 2026-10-16 (third pass 2026-10-18, fourth pass 2026-10-18, sixth pass 2026-10-18)
Scope: all 15 HTML pages, 12 JS files, `css/style.css`, `manifest.json`, `sw.js`,
`robots.txt`, `sitemap.xml`, `_headers`.

Six passes. The first fixed 9 bugs; the second targeted bug *types* the first
did not (storage failures, CSP, data consistency, HTML validity, links, a11y) and
found 5 more — including a second instance of the same "one unguarded call kills
the whole file" failure shape. The third pass reviewed the ERP/work-log data flow
and found 4 more, the worst being an approval that outlived the work it signed off.
The fourth pass hardened the ERP costing model (a project-rate change must
withdraw an approval), closed an injection hole in the portfolio merge, made a
failed storage write report itself instead of claiming success, and added a
headless runner so every browser self-test can be re-run automatically. The sixth
pass reviewed the ERP billing/reporting path and the Color Studio picker and found
9 more — the crew **id** leaking into every report (and splitting one person into
two rows), "awaiting approval" money that included days still being edited, an
invoice that quoted ₹0 next to a real total, one day billed under two projects,
and a colour swatch that never highlighted.

## Summary

| # | Severity | Area | Status |
|---|----------|------|--------|
| 1 | Critical | `js/color-studio.js` crash on the homepage | Fixed |
| 2 | Medium | 7 pages had no `<h1>` | Fixed |
| 3 | Medium | `--shadow-sm` never defined (broken dark mode) | Fixed |
| 4 | Low | `apple-touch-icon` missing on every page | Fixed |
| 5 | Low | `admin.html` missing Open Graph / Twitter meta | Fixed |
| 6 | Low | `offline.html` had no real document head | Fixed |
| 7 | Low | Un-typed `<button>` elements | Fixed |
| 8 | Low | Duplicated heading in `docs/NEXT_STEPS.md` | Fixed |
| 9 | Low | Service-worker cache never invalidated | Fixed |
| 10 | **High** | Blocked storage aborts the whole `script.js` handler | Fixed |
| 11 | Medium | CSP would block the contact form's POST to Formspree | Fixed |
| 12 | Low | `color-studio.html` meta description too long | Fixed |
| 13 | Low | `painter-profile.html` missing from the sitemap | Fixed |
| 14 | Low | Honeypot input not hidden from assistive tech | Fixed |
| 15 | **High** | Photo URL could break out of an HTML attribute (injection) | Fixed |
| 16 | Low | Empty day appeared in the work-log history as a phantom 0 sq ft day | Fixed |
| 17 | **High** | An approved day could be edited and still billed at the new amount | Fixed |
| 18 | Medium | Two invoices raised together shared an id — deleting one deleted both | Fixed |
| 19 | Low | A deleted invoice number was reused by the next invoice | Fixed |
| 20 | Low | Rejected work counted as "awaiting approval" on the dashboard | Fixed |
| 21 | **High** | A blank project rate silently zeroed the day's labour (₹1,200 → ₹0) | Fixed |
| 22 | Medium | The ERP and the work log could quote different paint quantities | Fixed |
| 23 | Low | Bug 7's `<button type>` fix missed JS-generated buttons | Fixed |
| 24 | Low | Profile self-test failed on a shared tab (test-isolation, not a site bug) | Fixed |
| 25 | **High** | A project rate change silently re-billed an already-approved day | Fixed |
| 26 | **High** | Admin project fields could inject markup/handlers into the portfolio | Fixed |
| 27 | Medium | A failed localStorage write reported `ok:true` ("ok:true is a LIE") | Fixed |
| 28 | Low | No headless way to run the browser self-tests | Fixed |
| 29 | **High** | Reports printed the crew **id** and split one person into two rows | Fixed |
| 30 | **High** | "Awaiting approval" counted days that were never submitted | Fixed |
| 31 | Medium | Invoice printed "Labour rate: ₹0" next to a real total | Fixed |
| 32 | Medium | A day was billed under two projects at once | Fixed |
| 33 | Medium | Color Studio never highlighted the active swatch | Fixed |
| 34 | Low | Two same-name projects in the same millisecond collided | Fixed |
| 35 | Low | `billTotal()` dropped the paint cost | Fixed |
| 36 | Low | A decorative social image was on the critical PWA-install path | Fixed |
| 37 | Low | The work-log copyable summary printed the crew id | Fixed |
| 38–44 | — | Nav wrapping, Color Studio store/overflow, mascot/WhatsApp overlap, a11y (`aria-expanded`, `aria-current`) | Fixed |
| 45 | **High** | A corrupt `localStorage` store crashed 7 of 15 pages | Fixed |
| 46 | **High** | The same approved work could be invoiced twice (double billing) | Fixed |
| 47 | **High** | Deleting a project left its approvals behind, billable under another project | Fixed |
| 48 | Medium | The daily report and the invoice disagreed about a day's project | Fixed |
| 49 | Medium | Invoice numbers were unique per project, not per business (two `PP-001`s) | Fixed |
| 50 | Low | An invoice stored an un-rounded amount (`95.89999999999999`) | Fixed |
| 51 | Low | An empty bill claimed a "(day rate)" label | Fixed |
| 52 | **High** | The staff login gate stayed on screen after unlocking (`[hidden]` lost to `.adm-gate{display:flex}`) | Fixed |
| 53 | Medium | Hidden work-log controls (`#wlMeasurePanel`, `#wlCancelEdit`, `#wlReopen`) rendered anyway | Fixed |
| 60 | **High** | A bad `?id=` kept the founder's profile on screen | Fixed |
| 61 | **High** | The profile privacy toggle crashed on a member with no account | Fixed |
| 62 | **High** | An Admin could not save an account-less member's profile | Fixed |
| 63 | **High** | `admin.html` boot TDZ left the tabs dead for a signed-in Admin | Fixed |
| 64 | Medium | A cleared/absent photo kept a stale avatar image | Fixed |
| 65 | **High** | A non-string member field (`phone`/`email`) crashed the profile render | Fixed |

---



## 1. Critical — `color-studio.js` crashed on the homepage

**Symptom.** The hero "painter at work" animation on `index.html` never played.
It stayed frozen on the first frame for every visitor.

**Root cause.** `index.html` loads `js/color-studio.js` (for the painter scene in
its second IIFE) but does **not** contain any of the Color Studio widget markup
(`#stage`, `#palette`, `#surfaceTabs`, `#presetTabs`, `#finishNote`, `#harmony`,
`#coverage`, …). Those widgets live only on `color-studio.html`.

`init()` ran unconditionally and called `buildPalette()`, which did
`paletteEl.appendChild(...)` on a `null` element. That threw a `TypeError`.

Because the studio code and the painter-scene code share **one file**, the throw
aborted the whole script before the painter IIFE could run. So one missing
element on the wrong page killed an unrelated feature.

**Fix.**
- Added an early return at the top of `init()` that bails out unless every studio
  widget it needs is present.
- Added a matching guard in `playScene()` so the hero scene exits cleanly when
  its markup is absent (e.g. if the script is ever loaded elsewhere).

**Verification.** Executed the real file against a DOM built from `index.html`'s
actual element ids:

- Before: `TypeError: Cannot read properties of null (reading 'appendChild')`,
  0 timers scheduled → scene dead.
- After: 11 timers scheduled, caption advances from
  `"Our painter arrives with his brush and paint…"` to
  `"Watch our painter transform a home…"` → scene alive.

---

## 2. Medium — seven pages had no `<h1>`

**Symptom.** `about.html`, `services.html`, `portfolio.html`, `contact.html`,
`privacy.html`, `terms.html` and `admin.html` used
`<h2 class="section-title">` as their top-level heading and contained no `<h1>`.
This hurts SEO and screen-reader navigation (a page must have exactly one `<h1>`).

**Root cause.** The heading level was chosen for visual size, but the styling is
driven by the `.section-title` **class**, not the tag.

**Fix.** Promoted each page's top heading from `<h2 class="section-title">` to
`<h1 class="section-title">`. The remaining section headings stay `<h2>`/`<h3>`,
so the outline is now correct.

**Verification.** Every page now reports exactly one `<h1>`. Because the CSS is
class-based (no bare `h1`/`h2` rule exists except `.hero h1`), rendering is
unchanged.

---

## 3. Medium — `--shadow-sm` used but never defined

**Symptom.** The `.stat` cards fell back to a hard-coded light-mode shadow, so in
dark mode they kept a shadow designed for a white background.

**Root cause.** `css/style.css` referenced `var(--shadow-sm, 0 6px 18px rgba(0,0,0,.06))`
but never declared `--shadow-sm` in either the light or dark theme block.

**Fix.** Defined `--shadow-sm` in both theme blocks with values that suit each
theme, and dropped the now-redundant inline fallback.

**Verification.** The CSS audit now reports no undefined custom properties other
than `--pf-img` (see note below). Brace count stays balanced (585/585).

---

## 4. Low — `apple-touch-icon` missing on every page

**Symptom.** When the site was added to an iOS home screen, iOS fell back to a
screenshot instead of the app icon.

**Root cause.** No page declared `rel="apple-touch-icon"`, even though
`images/icon-192.png` exists and is a valid 192×192 PNG.

**Fix.** Added
`<link rel="apple-touch-icon" href="./images/icon-192.png" />` to all 12 pages,
placed next to the manifest link.

**Verification.** Meta audit reports the tag present on every page.

---

## 5. Low — `admin.html` missing Open Graph / Twitter meta

**Symptom.** Sharing the admin URL produced a bare, unbranded link preview.

**Root cause.** `admin.html` had `title`/`description`/`canonical` but none of the
`og:*` or `twitter:card` tags that every other page has.

**Fix.** Added `og:title`, `og:description`, `og:type`, `og:url`, `og:image` and
`twitter:card`, matching the pattern used site-wide. `noindex, nofollow` is kept.

**Verification.** Meta audit reports `admin.html` complete.

---

## 6. Low — `offline.html` had no real document head

**Symptom.** The offline fallback page had no `lang` attribute, no `theme-color`,
no description, no favicon, and used an inline `<style>` that bypassed the shared
theme (so it ignored dark mode and the site's design tokens).

**Root cause.** The file was a minimal stub that was never brought up to the
standard of the other pages.

**Fix.** Rebuilt the head with `lang`, viewport, title, description,
`theme-color`, `noindex`, favicon and a link to `./css/style.css`, then styled the
card with the site's own classes and custom properties.

**Verification.** Page returns 200, has exactly one `<h1>`, and inherits the theme.

---

## 7. Low — un-typed `<button>` elements

**Symptom.** Interactive buttons relied on the default `type="submit"`. Any button
that ever ends up inside a `<form>` would submit the form and reload the page.

**Root cause.** `type="button"` was omitted.

**Fix.** Added `type="button"` to every `<button>` that lacked a type, across all
pages. Verified no element ended up with a duplicate `type` attribute.

**Verification.** A scan of all pages reports zero un-typed buttons and no
duplicated `type` attributes.

---

## 8. Low — duplicated heading in `docs/NEXT_STEPS.md`

**Symptom.** Line 81 read
`## 4. Key decisions (resolved)## 4. Key decisions to make (ask the owner)` —
two headings fused into one line.

**Root cause.** A leftover artifact from the earlier merge-conflict recovery.

**Fix.** Collapsed it to the single, correct heading
`## 4. Key decisions (resolved)`.

---

## 9. Low — service-worker cache never invalidated

**Symptom.** Returning visitors could keep serving the pre-fix files from cache,
so the bug fixes would not reach them.

**Root cause.** `CACHE_NAME` was still `painter-plus-v9`; the install handler only
deletes caches whose name differs from the current one, so an unchanged name keeps
the stale cache alive.

**Fix.** Bumped `CACHE_NAME` to `painter-plus-v10`. The activate handler now drops
`v9` on the next visit.

---

---

## 10. High — blocked storage aborts the entire `script.js` handler

**Symptom.** On a browser where `localStorage` throws — Safari/Firefox private
mode, "block all cookies", or a hardened profile — the whole site went dead:
theme toggle, mobile menu, scroll progress bar, reveal animations, FAQ accordion
and service-worker registration all stopped. The page rendered but did nothing.

**Root cause.** The very first statement inside `DOMContentLoaded` read
`localStorage.getItem('theme')` with no guard. `localStorage` throws
`SecurityError` when storage is unavailable, and because the call sits at the top
of the handler, the throw aborted **everything below it** — the same
failure shape as bug 1: one unguarded access killing unrelated features.

**Fix.** Added a small `store` helper (`get`/`set`/`del`) that wraps every storage
call in `try/catch`, and routed all `localStorage` reads/writes in `script.js`
through it. Also wrapped the `matchMedia` call, which can be absent on old
browsers.

**Verification.** A probe runs `js/script.js` against a DOM and fires
`DOMContentLoaded` twice — once with working storage, once with storage that
throws:

- Before: `storage BLOCKED -> THREW: SecurityError: storage blocked`.
- After: `storage BLOCKED -> handler completed`.

In the browser, the theme toggle still flips light↔dark and persists to
`localStorage` under the key `theme`.

---

## 11. Medium — CSP would block the contact form

**Symptom.** `contact.html` posts to `https://formspree.io/f/xeebvvko`. The
Content-Security-Policy in `_headers` had no `form-action` directive, so form
submissions fell back to `default-src 'self'` and the POST to Formspree would be
**blocked**. Contact messages would silently fail.

**Root cause.** The CSP was written for a fully self-contained site and never
accounted for the one external endpoint the site actually uses.

**Fix.** Added `form-action 'self' https://formspree.io` and
`connect-src ... https://formspree.io`, plus `base-uri 'self'` and
`frame-ancestors 'none'` for defence in depth.

**Note.** GitHub Pages does not serve `_headers` (that is a Netlify/Cloudflare
feature). The file is kept for platforms that do honour it and as documentation
of intent. The fix matters the moment the site is hosted somewhere that reads it
— and the current CSP, if ever honoured as written, would have broken the form.

---

## 12. Low — `color-studio.html` meta description too long

**Symptom.** The description was 251 characters. Search engines truncate around
160, so the tail was cut mid-sentence in results.

**Fix.** Rewrote it to 137 characters, keeping the key terms (live colour
preview, wall/accent colours, finishes, lighting, free quote).

---

## 13. Low — `painter-profile.html` missing from the sitemap

**Symptom.** The per-member profile page was reachable and linked from the roster
but absent from `sitemap.xml`, so it was not submitted for indexing.

**Fix.** Added its `<loc>` entry. `admin.html` and `offline.html` stay out on
purpose — they are `noindex` utility pages.

---

## 14. Low — honeypot input not hidden from assistive tech

**Symptom.** The Formspree spam honeypot (`name="_gotcha"`) is hidden with
`display:none`, but a screen reader could still announce it in some browsing
modes.

**Fix.** Added `aria-hidden="true"`. It is already `tabindex="-1"`, so it stays
unreachable by keyboard.

---

## 15. High — photo URL could break out of an HTML attribute (injection)

**Symptom.** The work log renders each entry's photo as
`<img src="…" alt="…">`. The shared `esc()` helper escapes `&`, `<` and `>` but
**not** the quote characters — correct for text nodes, unsafe inside a quoted
attribute. A photo URL such as
`x" onerror="window.__pwned=1` closed the `src` attribute early and injected a
live `onerror` handler onto the element. A URL typed into the work log (or a
member's photo URL on the team/admin pages) could therefore run script when the
entry was rendered.

**Fix.** Added a dedicated `escAttr()` in `js/worklog.js` that also escapes `"`
and `'`, and used it for every attribute-context value (photo `src`, `alt`,
`data-id`, option `value`). The same quote-escaping was added to the shared
`esc()` in `js/team.js` and `js/script.js`, so the team, profile, admin and
portfolio lists are covered too. The fix is verified in both directions: the
injected `onerror` attribute no longer appears, and the raw URL still round-trips
unchanged through `src`.

---

## 16. Low — empty day showed up in the work-log history

**Symptom.** Typing a project name and then clearing it on a date with no photo
entries still wrote a day record. It then appeared in *Logged days* as a phantom
`0 sq ft` day with no photos.

**Fix.** `persistDayMeta()` in `js/worklog.js` now skips the write when the day
has no entries and no project/crew, and removes the stored day if such a shell
already exists. A real day (with entries) is never dropped. Added `hasDay()` and
`removeDay()` to the `PPWorkLog` API to support this.

---

## 17. High — an approved day could be edited and still billed

**Symptom.** The ERP deliberately bills **approved work only**. But a day was
approved *as a snapshot*: the sign-off was stored as a plain
`{status, by, at}` with no record of *what* it covered. Reopening the day in the
work log, adding or changing measurements, and submitting again left the old
approval in place — so the bill silently counted the **new** figures under the
**old** sign-off.

```
approved 80 sq ft  ->  bill ₹960
reopen, add 120 sq ft, resubmit
                        bill ₹2,400   <-- never re-approved
```

Worse, `reopenDay()` did not touch the approval at all, so the day could sit
"approved" while openly being edited.

**Fix (two layers).**
1. `js/erp.js` — an approval now stores a **signature** of the day it signed
   (`daySignature()`: total sq ft, entry count, ids, per-entry sq ft, rate,
   coverage, coats, project). `approvalOf()` compares the stored signature with
   the day's current one and reports `pending` (with `stale: true`) when they
   differ. An edited-after-approval day therefore reverts to *pending* on its
   own and cannot reach a bill until it is reviewed again.
2. `js/worklog.js` — `reopenDay()` calls the new `PPERP.clearApproval(date)`, so
   reopening a day also deletes the stored decision instead of leaving it to
   rot. Approvals written before signatures existed have no `sig` and are
   honoured as-is, so old data keeps working.

---

## 18. Medium — deleting one invoice deleted two

**Symptom.** `addBill()` built the invoice id as `'b' + Date.now().toString(36)`
— **millisecond** precision and nothing else. Two invoices raised in the same
millisecond (double-clicking *Record this bill*, or a scripted raise) shared an
id. `removeBill()` filters by id, so deleting one deleted **both**.

**Fix.** The id now appends `Math.random().toString(36).slice(2, 6)`, the same
collision-proofing `worklog.js` already used for entry ids.

---

## 19. Low — a deleted invoice number was reused

**Symptom.** The invoice number came from the list length:
`'PP-' + (list.length + 1)`. Delete `PP-001` and the next invoice was numbered
`PP-002` again — two live invoices sharing a number.

**Fix.** `nextBillNo()` now scans the existing invoices and returns one past the
**highest** `PP-nnn` ever used, so a number is never handed out twice.

---

## 20. Low — rejected work was counted as "awaiting approval"

**Symptom.** The dashboard's *Awaiting approval* KPI is
`labour − approvedLabour`. A **rejected** day is neither approved nor waiting,
but it was not subtracted, so rejected money was advertised as pending money —
and its day count landed in "day(s) submitted".

**Fix.** `overview()` now reports `rejectedSqft` / `rejectedLabour` separately
and excludes them from `unbilledLabour`; the dashboard renders a distinct red
*Rejected* KPI (new `.erp-kpi-bad` style) only when there is rejected work.

---

## 21. High — a blank project rate silently zeroed the day's labour

**Symptom.** `dayCosting()` read `project ? num(project.rate) : num(day.rate)`.
A project whose *Labour rate* was left blank normalises to `rate: 0`, and `0`
is a real value — so the ternary picked the project's `0` and **discarded the
rate the crew had entered on the day**. A day worth 80 sq ft × ₹15 = ₹1,200
billed as **₹0**, with no warning, the moment it was linked to a project that
had no rate yet. (Reproduced in Node: `bill labour = 0`, expected 1200.)

**Fix.** `dayCosting()` now uses `(project && num(project.rate)) || num(day && day.rate)`,
so a project rate of `0` means *"not set yet"* and falls back to the day's own
rate. The same fallback already protected `coverage` and `coats`; the rate was
the one figure that was not protected.

---

## 22. Medium — the ERP and the work log quoted different paint quantities

**Symptom.** The work log computes litres through `PPMeasure.paintLitres()`
(the single source of the coverage/wastage maths), but the ERP's `dayCosting()`
hardcoded its own `(sqft × coats / coverage) × 1.1`. The two happened to agree
*only while the wastage factor stayed 0.1*; any change to the shared default
would make the same day show one figure in the work log and another in the
bill. It was a latent divergence, not yet a visible wrong number.

**Fix.** The ERP now delegates to `PPMeasure.paintLitres()` when it is present
and falls back to the identical formula in Node, so the two can never disagree.
A regression test loads `erp.js` in a browser-like VM with `window.PPMeasure`
present and asserts the ERP's litres equal the measure module's.

---

## 23. Low — bug 7's `<button type>` fix missed JS-generated buttons

**Symptom.** Bug 7 added `type="button"` to every button in the static HTML, but
the buttons the scripts *build* were overlooked: the admin roster's Edit/Delete
buttons (`js/script.js`), and the ERP page's project Edit/Delete, Approve/Reject,
Undo and invoice Delete buttons (`js/erp-page.js`). They relied on the default
`type="submit"`.

**Root cause.** The bug-7 scan only walked the `.html` files; the buttons are
interpolated from JS template strings, so they never appeared in that scan.

**Fix.** Added `type="button"` to all ten JS-generated buttons (4 in
`js/script.js`, 6 in `js/erp-page.js`). The other `createElement('button')`
call sites (`js/color-studio.js`, `js/worklog.js`) already set `.type`.

**Verification.** A browser probe loads `admin.html` signed in, seeds a roster
and counts every `<button>` in the rendered document: **21 buttons, 0 untyped**
(before the fix the roster's four per-row buttons were untyped). The ERP and
work-log browser self-tests still pass (32/32 and all checks).

---

## 24. Low — profile self-test failed on a shared tab (test-isolation)

**Symptom.** `tests/run-profile-selftest.sh` reported
`FAIL an unclaimed visitor sees a "This is me" button` when its page was opened
in a tab where the ERP self-test had already run.

**Root cause.** Not a site bug — a test-isolation bug. The ERP self-test signs
in as Owner/Head, which sets the `ppAdminUnlocked` session flag. On the same
tab the profile page then read `PPTeam.isManager()` as true and, correctly,
rendered the Owner/Head editor instead of the "This is me" button. The profile
harness cleared `ppClaimedMember` but not the head-session flag.

**Fix.** The profile harness now also clears `ppAdminUnlocked` before seeding,
so it always starts as an unclaimed visitor regardless of what ran before in
the tab. Re-running it in the same (previously contaminated) tab now reports
**RESULT: ALL OK**.

---

## 25. High — a project rate change silently re-billed an already-approved day

**Symptom.** Approve a day, then raise the linked **project's** labour rate. The
day stayed `approved` and the bill immediately re-costed at the *new* rate, with
no fresh approval. Reproduced against the real module: *"after approve bill
labour 1200 → after project rate change to 50, bill labour 5000, approval still
'approved'"*.

**Root cause.** An approval carries a `sig` fingerprint of the day's cost
(bug 17), compared at read time so an edited day reverts to pending. But
`daySignature()` only fingerprinted the **day's own** rates. When the ERP costs
a day it uses the **project's** rate when set (else the day's own), so changing
the project rate changed the money while leaving the fingerprint — and therefore
the approval — intact.

**Fix.** Added `effectiveRates(day, project)` — the single source of truth for
"which rate applies" (project rate if set, else the day's) — and used it in both
`dayCosting()` and `daySignature()`. The signature now covers the *effective*
rate, coverage, coats and paint rate, plus the linked project id, so any change
to the project's costing withdraws the sign-off. `setApproval` computes the
signature with the project in hand.

**Verification.** Four new node regressions: changing the project rate (or paint
rate) flips an approved day back to `pending` and drops it from the bill, and
re-approving bills the new rate. The ERP browser self-test now asserts the same
in a real page (`a project paint-rate change withdraws the approval (bug 25)`).

---

## 26. High — admin project fields could inject markup into the portfolio

**Symptom.** `admin.html` stores projects in `localStorage`; `portfolio.html`
merges them into the grid on load. A photo URL like `x" onerror="…` broke out of
the `<img src="…">` attribute and ran a live handler. Free-text fields
(`challenge` / `solution` / `result`) were interpolated as raw HTML, and the
hover image was written straight into a `style="--pf-img:url('…')"` attribute, so
a quote could escape the `url()`.

**Root cause.** The merge in `js/script.js` escaped only the title and tag with
`esc()` and left `src`, the description fields and the CSS `url()` unescaped.
`esc()` (shared, line 546) does escape quotes, but it was not applied to every
value, and a CSS custom property must not be built by string-concatenating an
untrusted URL into an attribute at all.

**Fix.** Every field in the card now goes through `esc()` — including `src`,
the `challenge`/`solution`/`result` text and the meta line. The `--pf-img` value
is set through the CSSOM (`media.style.setProperty('--pf-img', 'url("…")')`)
with quotes, parens, backslashes and newlines stripped from the URL, so it can
never close the `url()` early.

**Verification.** New `tests/portfolio-selftest.js` (+ `run-portfolio-selftest.sh`)
seeds a hostile project *before* `script.js` runs and drives the real page:
12/12 checks pass — the payload does not execute, no element or handler is
injected, the typed `<img>` shows as text, and the `--pf-img` token has exactly
its two wrapping quotes with an inert inner value. Reverting the fix makes the
same test report 9 FAILs, proving it catches the bug.

---

## 27. Medium — a failed save reported success ("ok:true is a LIE")

**Symptom.** When the localStorage write failed (quota full, or storage
blocked), the module still returned `{ ok: true }`. The UI showed "saved" while
nothing was stored. Reproduced: *"ok:true is a LIE: nothing was written;
projects after save: 0"*.

**Root cause.** `write()` / `writeAll()` / `writeRaw()` already swallowed the
exception (correct — a blocked store must not crash), but the mutators ignored
the boolean they returned and reported success unconditionally.

**Fix.** The storage helpers now **return** whether the write reached storage,
and every mutator that performs a real save returns
`{ ok: false, error: STORAGE_ERROR }` when it did not: `saveProject`,
`removeProject`, `setApproval`, `clearApproval`, `addBill`, `removeBill`
(`js/erp.js`); `addEntry`, `removeEntry`, `submitDay`, `reopenDay`, `removeDay`,
`saveDay` (`js/worklog.js`); `save`, `remove` (`js/team.js`); `add`, `remove`,
`clear` (`js/gallery.js`). The page scripts surface the error
(`alert` / `flashEditor` / `hint`), and the ERP "Undo" button now calls
`clearApproval()` instead of writing storage by hand.

**Verification.** New node regressions assert `ok:false` with a storage message
when the store throws, and the previous "blocked store" tests (which asserted
the old `ok:true` behaviour) were corrected. All node suites green
(`erp` 58, `gallery` 24, `measure` 16, `photo-studio` 50).

---

## 28. Low — no headless way to run the browser self-tests

**Symptom.** Every browser self-test (`run-wl-selftest.sh`, `run-erp-selftest.sh`,
the sweep, …) only printed a URL for a human to open. CI and an agent had no way
to run them, so "verified in a browser" could not be reproduced automatically.

**Fix.** Added `tests/run-all-headless.sh`: it builds every throwaway page the
same way the interactive runners do, serves the repo root once, drives headless
Chromium (`--dump-dom`), extracts each `ok` / `FAIL` block and exits non-zero if
any page fails. Added `tests/portfolio-selftest.js` and
`tests/run-portfolio-selftest.sh` for bug 26.

**Verification.** `bash tests/run-all-headless.sh` →
**ALL BROWSER CHECKS PASSED** (work log, ERP, work-log→ERP, team, gallery,
profile, paint-my-photo, portfolio injection, full-site sweep 15/15 clean).

---

## Sixth pass (2026-10-18) — ERP data-consistency and reporting

A focused review of the ERP billing/reporting path and the Color Studio colour
picker. Nine bugs, all reproduced against the real modules or a real headless
page before being fixed. The two most consequential are the crew **id** shown in
reports (bug 29) and "awaiting approval" money that included days still being
edited (bug 30).

## 29. High — reports printed the crew's member **id**, and split one person in two

**Symptom.** The Painter report and the Daily report showed `ramesh-kumar`
instead of `Ramesh Kumar`. Reproduced in a real headless `erp.html`:
*"Painter report crew column: ramesh-kumar days=2 sqft=140"*. A day that stored
a legacy typed name (`"Ramesh Kumar"`) and one that stored the modern id
(`"ramesh-kumar"`) for the **same person** appeared as two separate rows
(`[{crew:"ramesh-kumar",days:1},{crew:"Ramesh Kumar",days:1}]`).

**Root cause.** `js/worklog.js` stores `crew` as the team member's **id** (the
`#wlCrew` option value), but `reportByPainter` / `reportDaily` / `bucketDays`
printed the raw stored value and never resolved it through `PPTeam`.

**Fix.** Added `crewIdentity(value)` / `crewName(value)` to `js/erp.js`: resolve
by id first, then by exact name, through `window.PPTeam` when it is loaded, and
group the painter report by that identity. All report and invoice call sites
(`reportByPainter`, `reportDaily`, `bucketDays`, `invoiceText`), the ERP
Approvals row and the work-log copyable summary now show the name. Falls back to
the raw value if the roster is unavailable, so nothing disappears.

**Verification.** New node regression loads `erp.js` in a `vm` with a stub
`PPTeam` and proves an id day and a name day collapse into **one** row named
`Ramesh Kumar`; the ERP browser self-test now asserts the report shows
`Gahonsh` and does **not** contain `gahonsh`.

## 30. High — "Awaiting approval" counted days that were never submitted

**Symptom.** With one submitted day (100 sq ft) and one **open** day (40 sq ft),
the dashboard advertised `₹1,680` of "awaiting approval" money while its own
subtitle read "1 day(s) submitted", and the bill callout said "2 day(s)
awaiting approval, 140 sq ft". The dashboard and the bill disagreed.

**Root cause.** `overview().unbilledLabour` was `labour − approved − rejected`,
so it swept in **open** days (still being edited). `bucketDays` pushed every
non-approved, non-rejected day into `pending`, mixing open and submitted work.

**Fix.** Split the buckets: only **submitted** days go to `pending`; open days
go to a new `open` bucket (exposed as `billFor().open` and
`overview().openDays/openSqft/openLabour`). `unbilledLabour` is now the sum of
the pending bucket, so it agrees with `pendingDays`. The ERP dashboard gained an
"Open (in progress)" KPI and the billing page an open-days callout.

**Verification.** New node regression asserts `unbilledLabour === 1400` (the two
submitted days only), `openLabour === 300`, and that the bill's `pending.count`
(1) and `open.count` (1) are separate. The ERP browser self-test now expects
"1 day(s) awaiting approval" + "1 day(s) still open".

## 31. Medium — the invoice printed "Labour rate: ₹0 per sq ft" next to a real total

**Symptom.** A project with an unset (₹0) rate but a day rate of ₹12 produced an
invoice reading *"Labour rate: ₹0 per sq ft"* / *"Labour total: ₹1,200"*, and the
coat count came from the project, not the day. Reproduced against the module.

**Root cause.** The costing correctly falls back to the day rate
(`effectiveRates`), but `invoiceText` printed `project.rate` and `project.coats`
unconditionally.

**Fix.** Added `billedRateInfo(project, rows)` to `js/erp.js` — the single
rate/coverage/coats the approved work was costed at, flagging `fromDay` and
`mixed` — and used it in `invoiceText` and the ERP billing summary (new
`rateLabel()` helper). An unset project rate now quotes the day rate with a
"(day rate)" note; genuinely mixed day rates say "per day (see lines)".

**Verification.** New node regression with a ₹0 project rate and a ₹12 day rate:
the invoice contains `Labour rate: ₹12` and "day rate", never `₹0`, and quotes
the day's `(3 coats)`.

## 32. Medium — a day was billed under **two** projects at once

**Symptom.** A day whose `projectId` pointed at Site A but whose free-text
`project` name equalled Site B's name matched **both**: *"day matches A? true /
day matches B? true"*, and each project's bill showed the same 100 sq ft / ₹1,200.

**Root cause.** `dayMatchesProject` returned `true` on an id match, then **fell
through** to the name match instead of stopping — so a name-twin also matched.

**Fix.** When a day carries a `projectId`, that id is now authoritative: the
function returns `day.projectId === project.id` and never falls through to a
name match. The legacy name path still applies to days with no id.

**Verification.** New node regression: a day with `projectId:'a'` and
`project:'Site B'` matches A (`true`) and **not** B (`false`); billing A shows
100 sq ft and billing B shows 0.

## 33. Medium — the Color Studio never highlighted the active swatch

**Symptom.** In a real headless `color-studio.html`, after restoring a saved
scheme whose surface colour was the palette red `#c0392b`, `customHex=#C0392B`
but `activeSwatches=0` — no swatch was highlighted.

**Root cause.** `hexToRgb` parsed only `#rrggbb`, but `markActiveSwatch` feeds it
the browser's computed `el.style.backgroundColor`, which is always
`"rgb(232, 227, 216)"`. The regex failed, so `hexToRgb` returned its hard-coded
fallback `[230,227,216]` → `#e6e3d8`, which can never equal a palette colour, so
`markActiveSwatch(null)` never matched anything.

**Fix.** `hexToRgb` now parses `rgb()` / `rgba()` as well as `#rgb` / `#rrggbb`.

**Verification.** The same headless probe now reports `activeSwatches=1`.

## 34. Low — two same-name projects saved in the same millisecond collided

**Symptom.** Saving `Test Site` twice within one millisecond produced the same
id (`test-site-mvf1bo7i`); the second `saveProject` overwrote the first, leaving
only one project.

**Root cause.** `slugId` is `name + '-' + Date.now().toString(36)` with no
uniqueness check.

**Fix.** Added `uniqueProjectId(name, projects)`: it loops until the id is not
already in use, appending a short random suffix if needed.

**Verification.** New node regression saves two `Twin Site` projects and asserts
distinct ids and that both survive.

## 35. Low — `billTotal()` dropped the paint cost

**Symptom.** `billTotal()` returned `totals.labour` only, ignoring the material
cost, while the module's rule is that a bill is labour **+** paint.

**Fix.** `billTotal()` now returns `totals.total`.

**Verification.** New node regression with a paint rate: `billTotal ===
totals.total` and `> totals.labour`.

## 36. Low — a decorative social image was on the critical PWA-install path

**Symptom.** `sw.js` precached with `cache.addAll(ASSETS)`, which is
all-or-nothing. `images/og-image.svg` (a social-sharing meta image, not part of
the app shell) was in the list, so if it were ever missing or renamed the whole
install would reject and the site would silently lose offline support.

**Root cause.** An all-or-nothing precache that included a non-essential asset.

**Fix.** Replaced `cache.addAll` with a per-asset `precache()` that swallows a
single failure (`cache.add(url).catch(() => null)`), and dropped the decorative
`og-image.svg` from the shell list. Bumped the cache name to `painter-plus-v24`.

**Verification.** `node --check sw.js`; the full-site sweep and the headless
runner still pass, and every remaining cached asset exists.

## 37. Low — the work-log copyable summary printed the crew id

**Symptom.** **Copy summary** on `worklog.html` wrote `Crew: gahonsh` (the id)
rather than the person's name.

**Fix.** `PPWorkLog.summary()` now resolves the crew through `PPTeam.get` and
prints the name, falling back to the stored value.

**Verification.** Covered by the work-log and work-log→ERP headless self-tests
(which drive the real page and assert on the rendered text).

---

## Second-pass audit — categories checked and clean

The follow-up pass covered bug *types* the first pass did not:

| Category | Result |
|----------|--------|
| Duplicate `id` within a page | clean |
| Broken internal `href` (file targets) | all resolve |
| Broken anchor links (`#id`) | all resolve |
| XSS — dynamic `innerHTML` without `esc()` | clean (one static SVG literal, false positive) |
| Accessibility — `<img>` alt, `aria-hidden` conflicts, unlabelled inputs | fixed the honeypot; rest clean |
| Data consistency — phone, email, account name | consistent (the "variants" reported were the canonical number with/without `+91`) |
| Forms — action/method | contact form OK; admin forms are JS-only and `preventDefault()` |
| Meta/SEO — title & description length, duplicates | fixed the one long description |
| Sitemap coverage | fixed the missing profile page |
| Manifest ↔ real files | all 3 icons exist |
| Service-worker asset list | all 24 cached files exist |
| HTML tag balance | balanced on all pages |
| Duplicate/nested meta tags | clean |
| `<html lang>`, charset, viewport | present on every page |
| `target="_blank"` without `rel` | none |
| JSON-LD validity | valid `LocalBusiness` |
| Local asset references | all resolve |
| External origins vs CSP | fixed the form-action gap |


## Investigated and confirmed NOT bugs

- **`#texture` anchor** — the link target exists in `services.html`; the audit's
  naive matcher simply missed it.
- **`--pf-img`** — set inline by JavaScript per portfolio card, so it is
  legitimately absent from the stylesheet.
- **`target="_blank"` links** — every one already carries `rel="noreferrer"`.
- **`js/script.js` null-ID references** — each admin/team lookup is guarded before
  use; the runtime probe confirms no page throws.
- **Garbled emoji / encoding** — every file is valid UTF-8 and no `??` placeholders
  remain.
- **Missing PWA icons** — `images/icon-192.png`, `icon-512.png` and
  `icon-maskable-512.png` all exist and are valid PNGs of the right size.
- **Pages deploy failure** — caused by a GitHub **account billing lock**, not by
  site code. Verified 2026-10-19: the deploy job for the merge commit
  `1c92b32` failed in 3s with 0 steps, and GitHub's own annotation reads *"The job
  was not started because your account is locked due to a billing issue."* The
  live site is frozen at its 2026-08-15 build and `erp.html` / `gallery.html` 404
  live though they exist in the repo. The lock comes from a failed payment
  authorization hold, so it persists even on the Free plan with $0 usage; only the
  account owner (via Billing settings or GitHub Support) can clear it. Nothing in
  this repository can fix it. See `AGENTS.md` → *Deploy* for the full fix path.

## How the fixes were verified

1. `node --check` on every JS file — all parse.
2. A runtime probe that runs each page's real script bundle against a DOM built
   from that page's own element ids, then fires `DOMContentLoaded` — **12/12 pages
   clean** (up from 11/12; `offline.html` is now covered too).
3. A scene probe proving the homepage painter animation schedules and advances.
4. A storage probe running `script.js` with `localStorage` that throws — the
   handler now completes instead of aborting.
5. A functional test of the `PPTeam` role API — 14/14 pass (defaults, promote,
   demote, last-lead guard, lock).
6. A studio probe proving `color-studio.html` still builds all 18 swatches and 6
   surface tabs (the bug-1 guard does not trip there).
7. Meta, heading, structure, JSON-LD, CSS custom-property, link, anchor,
   duplicate-id, HTML-balance, manifest, sitemap and CSP audits.
8. Every page and every referenced asset requested over HTTP — all return 200.
9. Browser check: theme toggle flips light↔dark and persists to `localStorage`.
10. Work-log functional test — 17/17 pass (unlock, live square feet, per-entry
    square feet, running day total, delete/re-add, breakdown, submit locks the
    day, reopen, summary).
11. Work-log bug probes — the attribute-injection payload no longer injects an
    `onerror`, and browsing dates / clearing a project leaves no phantom day.
12. Site-wide re-run after the `esc()` hardening — 13/13 pages clean and no page
    double-escapes visible text.

### Third pass (2026-10-18)

13. `node tests/erp.test.js` — **54/54 pass**, including six regression tests
    covering bugs 17–20 (edit-after-approval withdraws the sign-off, re-approval
    bills the new amount, distinct invoice ids, no reused invoice number, a
    rejected day is not pending) and seven covering bugs 21–22 and the paint
    quantity / material cost feature (a blank project rate keeps the day rate,
    a paint rate adds a material cost, no paint rate means labour only, the ERP
    matches `PPMeasure`, the invoice shows the paint line and grand total, the
    painter report carries litres, a paint-rate change withdraws a stale
    approval).
14. `node tests/measure.test.js` 16/16, `node tests/photo-studio.test.js` 50/50 —
    unchanged by the ERP fixes.
15. Real-browser run of `tests/run-wl-erp-selftest.sh` — **16/16 checks pass**,
    including *reopen withdraws the ERP approval* and *an edited day is not
    billed on the old approval*.
16. Real-browser run of `tests/run-erp-selftest.sh` — **32/32 checks pass**;
    the dashboard still shows the correct billable / pending split, now with a
    separate Rejected KPI and a Paint KPI, and the bill shows the paint quantity,
    material cost and grand total.
17. A page-load probe of all 14 pages — every page loads with no JS errors and
    no missing element ids.
18. `node --check` on every JS file — all parse.

### Fourth pass (2026-10-18)

19. `node tests/erp.test.js` 54/54, `gallery.test.js` 24/24, `measure.test.js`
    16/16, `photo-studio.test.js` 50/50 — all green.
20. Real-browser full-site runtime sweep (`tests/run-page-sweep.sh`) — **15/15
    pages load with zero uncaught JS errors** (about, admin, color-studio,
    contact, erp, gallery, index, offline, painter-profile, portfolio, privacy,
    services, team, terms, worklog).
21. Real-browser ERP self-test — **32/32 checks pass** (project CRUD, the
    approval rule, invoice numbering, the three reports, paint line + grand
    total).
22. Real-browser work-log self-test — all checks pass (scale calibration,
    draw-area, measured badge, labour + paint in the totals and the summary,
    submit locks / reopen, no phantom day).
23. Real-browser profile self-test — **RESULT: ALL OK** (derived record 8+ yrs /
    1 project / 120 sq ft / 1 co-worker, the claim flow, a profile save, a
    gallery add with sq-ft caption, the lightbox, removal). Verified to pass even
    on a tab previously used by the ERP self-test (bug 24 fix).
24. Real-browser gallery self-test — **RESULT: ALL OK** (cards, attribution to
    painter and project, both filters, newest-first, empty state).
25. Real-browser team self-test — **RESULT: ALL OK** (derived stats match
    `PPGallery.workRecord`; a member with no data shows no invented figures).
26. Real-browser paint-my-photo self-test — **30/30 checks pass** (demo scenes,
    repaint, gloss/stucco, corner selection, tap-to-fill, area readout, material
    table, the quote link carrying the area).
27. Button-type probe on the live `admin.html` — **21 buttons, 0 untyped**
    (bug 23 fix).
28. Service-worker cache bumped `painter-plus-v20` → `v21` so returning
    visitors get the corrected scripts.


### Fifth pass (2026-10-18)

29. `node tests/erp.test.js` — **58/58 pass**, including four new regressions for
    bug 25 (a project rate or paint-rate change withdraws an approved day; the
    withdrawn day is not billed; re-approving bills the new rate) and one for
    bug 27 (a failed write reports `ok:false`, not a false `ok:true`).
30. `node tests/gallery.test.js` **24/24**, `measure.test.js` **16/16**,
    `photo-studio.test.js` **50/50** — green after the storage-error change.
31. `node --check` on every JS file — all parse.
32. `bash tests/run-all-headless.sh` — **ALL BROWSER CHECKS PASSED**: work log,
    ERP (**34/34**, now including *a project paint-rate change withdraws the
    approval*), work-log→ERP, team, gallery, profile, paint-my-photo, portfolio
    injection (**12/12**) and the full-site sweep (**15/15 pages clean**).
33. The new portfolio injection test was run against the *pre-fix* `js/script.js`
    and reported **9 FAILs** (the payload executed, handlers and elements were
    injected, the `url()` token broke out) — proving the test catches bug 26, not
    just that the fixed code happens to pass.
34. Service-worker cache bumped `painter-plus-v21` → `v22` so returning visitors
    get the corrected scripts.

### Sixth pass (2026-10-18)

35. `node tests/erp.test.js` — **64/64 pass**. Seven existing tests were updated
    to the corrected bucket model (open days are no longer "pending"), and six
    new regressions were added for bugs 29–35: the crew id collapses to a name
    and merges the legacy form (loaded in a `vm` with a stub `PPTeam`), awaiting
    approval excludes open days, the invoice quotes the billed rate, a day with a
    `projectId` matches only that project, same-name projects get distinct ids,
    and `billTotal` includes paint.
36. `node tests/gallery.test.js` **24/24**, `measure.test.js` **16/16**,
    `photo-studio.test.js` **50/50** — green.
37. `node --check` on every JS file and `sw.js` — all parse.
38. `bash tests/run-all-headless.sh` — **ALL BROWSER CHECKS PASSED**: work log,
    ERP (now asserting *the report shows `Gahonsh`, not `gahonsh`* and *the open
    day is called out, not counted as pending*), work-log→ERP, team, gallery,
    profile, paint-my-photo (**30/30**), portfolio injection (**12/12**) and the
    full-site sweep (**15/15 pages clean**).
39. The Color Studio swatch fix was verified in real headless Chromium: the probe
    went from `activeSwatches=0` (pre-fix) to `activeSwatches=1` (post-fix) for a
    palette colour restored from storage.
40. The ERP fixes were verified in real headless Chromium: the KPI now reads
    *"Awaiting approval money = 1200, sub = 1 day(s) submitted"* with the bill
    callout agreeing (*"1 day(s) awaiting approval, 100 sq ft, ₹1,200"*), and the
    Painter report shows *"Ramesh Kumar days=2 sqft=140"* with no id leak.
41. Service-worker cache bumped `painter-plus-v23` → `v24` (the precache also
    moved to per-asset, bug 36).

---

## Seventh pass — 2026-10-22 (development-only review)

Focused on layout/responsive behaviour, UI consistency and accessibility, with a
green baseline first and every fix re-verified against the existing suites.

### 38. High — the nav header wrapped and clipped at intermediate widths

**Symptom.** With 11 nav links the header needed two rows between roughly 769px
and 1100px. `.nav-links` had a fixed `gap: 28px` and no `flex-wrap`, so the links
overflowed the header box and the last ones (`Contact`, `Admin`, the theme
toggle) were clipped or pushed off-screen. Header height jumped from 78px to
121px to 166px as the viewport narrowed.

**Root cause.** `.flex-header` and `.nav-links` were both unwrapped flex rows
with generous gaps; nothing told them they could wrap, and the nav never shrank.

**Fix.** `.nav-links` gained `flex-wrap: wrap; justify-content: center` and its
gap dropped 28px → 18px; `.flex-header` gained `gap: 12px; flex-wrap: wrap`. A
new `@media (max-width: 1100px) and (min-width: 769px)` block tightens the gap to
12px and the type to 0.9rem so all 11 links stay on one row from 800px up, and
wrap cleanly (never clip) below that.

**Verification.** Measured header height and nav row count at 769/800/850/900/
950/1000/1024/1100/1280/1440px in headless Chromium: one row from 800px up,
header 78px on desktop, nothing clipped at any width.

### 39. High — a corrupt Color Studio store crashed the scene render

**Symptom.** A hand-edited or corrupted `pp_studio` in `localStorage` (a colour
stored as a number, `null`, an object, or a non-hex string) made
`js/color-studio.js` throw `TypeError: …toUpperCase is not a function` during
`selectSurface`, aborting the rest of the file — the stage stopped repainting and
every control after that point stopped responding.

**Root cause.** `colours[scene][key]` was treated as a hex string everywhere and
handed straight to `.toUpperCase()` / `.replace()`, with no validation of what
`loadPersisted()` had read.

**Fix.** A `safeHex(value, fallback)` helper coerces any stored value to a real
3/6-digit hex (falling back to the scene default), and every read/write of a
colour now goes through it — `applyColour`, `paintStage`, `selectSurface`,
`applyPreset`, `updateHarmony`, `renderSummary`, the swatch highlighting, the
quote link and `loadPersisted()`. A separate guard in `selectSurface` also
handles a surface tab captured from a *previous* scene, whose key no longer
exists in the current one.

**Verification.** New `tests/color-studio-selftest.js` (+ `tests/cs-seed.js`)
seeds a corrupt store from `<head>` before any page script runs and asserts that
nothing throws, that no raw stored value reaches the DOM or the quote link, and
that the stage still paints. Against the *original* `color-studio.js` it reports
4 FAILs (`cur.toUpperCase is not a function`); against the fix it is all-green.

### 40. Medium — the Color Studio stage and controls overflowed a phone

**Symptom.** At 320–560px the studio's right-hand column was pushed off-screen;
the page scrolled horizontally and the "Request quote" button was partly
unreachable.

**Root cause.** `.studio-advanced` used `grid-template-columns: 1.15fr 0.85fr`.
A bare `fr` track refuses to shrink below its content's min-content width, so the
stage (a wide `aspect-ratio` box) forced the grid wider than its container.

**Fix.** `grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr)` plus
`min-width: 0` on the tracks, `flex-wrap` on `.coverage` with a shrinkable range
input, and tighter `padding` on `.stage-wrap` / `.controls` below 560px.

**Verification.** A per-width sweep of `color-studio.html` at 320/360/375/414/
480/560/768/900px: zero elements past the right edge and `scrollWidth ==
clientWidth` at every width (previously 30+ overflowing elements at 320px).

### 41. Medium — the painter mascot sat on top of the WhatsApp button

**Symptom.** The fixed `.painter-mascot` and the fixed `.whatsapp-float` both
pinned to the bottom-right corner, so the mascot covered the WhatsApp pill at
every width (320–1440px).

**Fix.** The mascot's `bottom` is now `calc(24px + 55px + 14px)` — the float's
own 24px offset plus its 55px height plus a 14px gap — so it sits above the pill.

**Verification.** An overlap probe at 320/375/480/700/1024/1280/1440px reports
`OVERLAP=false` and the mascot fully on-screen at every width (previously
`OVERLAP=true` everywhere).

### 42. Medium — the FAQ was not keyboard-operable

**Symptom.** Each FAQ question was a `<div>` with a click handler on an inner
`+` span, so it could not be reached or toggled with the keyboard and had no
accessible open/closed state.

**Fix.** The question is now a real `<button type="button" class="question"
aria-expanded="…">`, the handler moved to it, and `aria-expanded` tracks the
visual state. CSS neutralises the button chrome and adds a `:focus-visible`
ring; the `+`→`×` rotation is unchanged.

### 43. Low — the mobile menu did not report its state

**Fix.** `.mobile-toggle` now carries `aria-controls="primary-nav"` and an
`aria-expanded` that flips with the menu; every page's `<nav>` gained
`id="primary-nav"` and `aria-label="Main navigation"`.

### 44. Low — the current page was not marked in the nav

**Fix.** Each page's own link now has `class="active" aria-current="page"`, with
a CSS rule that colours it and underlines it, so the visitor can see where they
are. (`erp.html` already had this; it is now consistent site-wide.)

**Verification (38–44).** New `tests/ui-selftest.js` drives the real
`index.html` and asserts the FAQ button semantics and toggle, the mobile-menu
`aria-expanded` round-trip, and the active-link marking. Wired into
`tests/run-all-headless.sh` as *PAGE UI selftest*. All-green at 375/768/1024/
1440px.

### Seventh-pass verification summary

- `node tests/erp.test.js` **64/64**, `gallery.test.js` **24/24**,
  `measure.test.js` **16/16**, `photo-studio.test.js` **50/50** — green.
- `bash tests/run-all-headless.sh` — **ALL BROWSER CHECKS PASSED**: work log, ERP,
  work-log→ERP, team, gallery, profile, paint-my-photo (**30/30**), Color Studio
  (new), Page UI (new), portfolio injection, and the full-site sweep (**15/15
  pages clean**).
- Full-page horizontal-scroll sweep across all 15 pages × 11 widths
  (320→1440px), with entry animations settled: **0 pages can scroll
  horizontally**. (An earlier raw `getBoundingClientRect` pass flagged
  `.reveal-right` / `.bg-glow`; both are transient animation/decoration state,
  not real overflow — `body { overflow-x: hidden }` and the settled layout
  measure clean.)
- Service-worker cache bumped `painter-plus-v24` → `v25` (this pass changed
  `css/style.css`, `js/script.js`, `js/color-studio.js` and the pages, all
  precached).

---

## Eighth pass — 2026-10-22 (untrusted-storage hardening)

**Theme.** Every previous pass hardened the *values* the site stores (a colour
must be a hex, an id must resolve to a name). This pass hardens the *shape* of
the store itself. `localStorage` is untrusted input: it can be hand-edited in
DevTools, truncated by a failed save, or left behind by an older build. The site
loads page scripts site-wide, so one unguarded access on a malformed store
aborts the whole file and silently kills unrelated features.

**How it was found.** A throwaway harness seeded *every* storage key the site
reads (`painterPlusTeam`, `painterPlusWorkLog`, `painterPlusERP`,
`painterPlusGallery`, `painterPlusProjects`, `pp_studio`, `painterPlusProfile`,
plus the two `sessionStorage` flags) with hostile data — `null`s and scalars
where arrays and objects belong, a non-array `entries`, a `null` work-log day, a
`null` project, a non-array member gallery — and loaded all 15 pages. **7 pages
threw.** After the fixes, all 15 are clean; the harness is now a permanent test
(§45).

### 45. High — a corrupt store crashed 7 of 15 pages

**Symptom.** With malformed data in `localStorage`, the page scripts threw an
uncaught `TypeError` and aborted mid-render:

| Page | Error |
|------|-------|
| `admin.html` | `Cannot read properties of null (reading 'image')` |
| `erp.html` | `Cannot read properties of null (reading 'name')` |
| `worklog.html` | `Cannot read properties of null (reading 'name')` |
| `gallery.html` | `(d[memberId] \|\| []).forEach is not a function` |
| `team.html`, `painter-profile.html` | `Cannot read properties of null (reading 'at')` |
| `portfolio.html` | `img.replace is not a function` |

**Root cause.** Each module's store reader trusted the *shape* of the parsed
JSON. `read()`/`readRaw()`/`getDay()`/`readAll()` checked that the top level was
an object but not that the members of the stored arrays were objects, or that a
per-member value was an array at all:

- `js/erp.js` `read()` returned `data.projects` as-is, so a `null` in the array
  reached `listProjects()`'s `a.name.localeCompare(...)`; `readWorkLog()`
  returned a `null` day, which `reportDaily()` read `day.status` off.
- `js/gallery.js` `readRaw()` returned the raw object, so a member whose value
  was a string (`"nope"`) reached `(d[memberId] || []).forEach` in `feed()`; a
  `null` inside a member's array reached `sortItems()`'s `b.at`.
- `js/script.js` `ppRead()` returned `JSON.parse(...) || []` — an array of
  anything — so a `null` project reached `renderList()`'s `p.image`, and a
  non-string `image` reached `img.replace(...)` in the portfolio merge.
- `js/worklog.js` `getDay()` only guarded the top level, so a `null` inside
  `entries` reached `totals()`'s `e.sqft`.
- `js/team.js` `read()` mapped the raw roster, so a `null` member reached
  `Object.assign(blankMember(m.role), m)`.

**Fix.** Each reader now normalises its data *once*, at the boundary, and drops
anything that is not a plain object (or, for a per-member map, anything that is
not an array):

- `js/erp.js` — `read()` filters `projects` to plain objects and coerces
  `approvals`/`bills` to objects, filtering each project's bill list; `readWorkLog()`
  keeps only object days; `dayTotals()`/`daySignature()` treat `entries` as a real
  array of objects.
- `js/gallery.js` — `readRaw()` keeps only array-of-object member entries;
  `sortItems()`, `count()`, `feed()` and the new `entryList()` drop malformed
  members/items/entries; the `worklogDays`/`erpProjects`/`roster` fallbacks go
  through a new `objectList()`.
- `js/script.js` — `ppRead()` returns a filtered array of objects; the portfolio
  merge coerces `p.image` to a string.
- `js/worklog.js` — `getDay()` filters `entries`; `totals()`/`breakdown()` guard
  each entry.
- `js/team.js` — `read()` filters non-object roster members.

**Why "drop", not "repair":** a `null` project has no id, name or rate, so there
is nothing to repair it from; showing it would print `undefined` in the UI. The
readers keep every well-formed row and discard only the impossible ones, so a
half-corrupt store still shows all the real data.

**Verification.** New `tests/corrupt-seed.js` holds the hostile seed and
`tests/run-corrupt-sweep.sh` (plus a `CORRUPT STORE sweep` step in
`tests/run-all-headless.sh`) loads all 15 pages with it in place, failing on any
uncaught error. Against the *original* modules the sweep reports **7 pages with
errors**; against the fix it is **all pages clean**. Node-level regression tests
were added to `tests/erp.test.js` (3) and `tests/gallery.test.js` (3), which fail
if any reader starts trusting the stored shape again.

### Eighth-pass verification summary

- `node tests/erp.test.js` **67/67**, `gallery.test.js` **27/27**,
  `measure.test.js` **16/16**, `photo-studio.test.js` **50/50**,
  `passcode.test.js` **13/13**, `exposure.test.js` **10/10** — green.
- `bash tests/run-all-headless.sh` — **ALL BROWSER CHECKS PASSED**, including the
  new *CORRUPT STORE sweep* (**15/15 pages clean**) and the unchanged full-site
  sweep (**15/15 pages clean**).
- Service-worker cache bumped `painter-plus-v26` → `v27` (this pass changed
  `js/erp.js`, `js/gallery.js`, `js/script.js`, `js/team.js`, `js/worklog.js`,
  all precached).

## Ninth pass — 2026-10-22 (deep ERP audit)

**Theme.** A full, line-by-line audit of the ERP subsystem — `js/erp.js` (the
pure engine), `js/erp-page.js` (the page controller), `erp.html`, and the
work-log → ERP hand-off. Where earlier passes hardened the store's *shape* and
the costing model's *values*, this pass followed the **money path** end to end:
measurement → approval → invoice → report, asking at each step whether the
figures could be wrong, duplicated, or attributed to the wrong project.

**How it was found.** A probe script drove the real engine through the whole
lifecycle (create project, seed days, approve, bill, re-bill, delete, report)
and asserted invariants a business would care about: *an invoice must not be
raised twice for the same work; total invoiced must never exceed approved work;
a sign-off must die with the project it covered; the report and the invoice must
agree on which project a day belongs to*. Two of those invariants failed
outright, and five smaller inconsistencies fell out of the same reading.

### 46. High — the same work could be invoiced twice (double billing)

**Symptom.** `billFor()` returned **all** of a project's approved days every
time it was called, and `addBill()` recorded only an amount — never *which*
days that amount covered. So "Record this bill" could be clicked again (or a
second invoice raised later) and the client was billed the same measurements
twice:

```
[A] after 1st bill: approved total = ₹2,515.38 | bills: PP-001:2515.38
[A] after 2nd bill: invoices total = ₹5,030.76 vs work actually done = ₹2,515.38
```

Nothing in the store remembered that the work had been billed, and the dashboard
KPI "Approved & billable" kept advertising the full amount as still owed.

**Root cause.** Two gaps, one on each side of the ledger:
1. The engine had no notion of "already invoiced". `bucketDays()` split days
   into approved / pending / open / rejected, but *approved* meant "billable
   forever", and `billFor().totals` was that whole set.
2. A bill record carried `amount`, `sqft`, `labour`… but not the work-log
   **dates** it covered, so even a caller that wanted to avoid a double bill had
   nothing to compare against.

**Fix.** An invoice now records the `dates` it covers, and the engine treats a
billed date as no longer billable:
- `bucketDays()` reads the set of billed dates for the project
  (`billedDateSet()`) and splits the approved days into `unbilled` and `billed`.
- `billFor().totals` is the **unbilled** set — what a *new* invoice would cover
  — with the already-invoiced work exposed separately as `billedTotals` /
  `billedLines`. A new day approved after a bill is genuinely new work and is
  billable; an old one is not.
- `addBill()` derives the covered dates itself (`bucketDays(project).unbilled`)
  rather than trusting the caller, so the hole cannot be re-opened by a caller
  that forgets to pass them. An explicit `dates` list still wins (a back-dated
  invoice).
- The Billing tab disables **Record this bill** when nothing is unbilled, shows
  a green "N day(s) already invoiced — not billed again" callout, and
  `invoiceText()` names the already-invoiced work instead of quietly folding it
  into the total. The dashboard gained an **Invoiced** KPI (invoiced total, and
  the amount approved-but-not-yet-invoiced).

**Verified:** `tests/erp.test.js` now asserts that after one bill `totals.total
=== 0`, that `billedTotals.sqft` holds the invoiced work, that total invoiced
never exceeds approved work, that a *new* approval becomes billable again, and
that deleting an invoice releases its days. `tests/erp-selftest.js` drives the
real page through approve → bill → change rate → bill-again and confirms the
second attempt has nothing to bill.

### 47. High — a deleted project left its sign-offs behind (orphaned approvals)

**Symptom.** `removeProject()` dropped the project and its invoices but left
every approval keyed by date in `approvals`. Because `dayMatchesProject()` falls
back to a **name** match when a day has no project id, those days — and their
stale sign-offs — were re-attributed to *any other* project that happened to
share the name, and billed there:

```
[D] approvals surviving removeProject: {"2026-10-10":{...sig:"…|p1|p1|e1|100|0|0"}}
```

The audit also confirmed that creating a fresh project named "Sharma House"
inherited the old approval and billed the old day.

**Root cause.** An approval is stored in a flat `{ date: {…} }` map with no link
back to the project it was granted for. Deleting the project (and its bills)
never touched that map.

**Fix.** `removeProject()` now walks the project's days (`daysForProject`) and
deletes each one's approval before dropping the project, so a sign-off dies with
the site it covered. Re-creating a project with the same name starts from a clean
slate.

**Verified:** `tests/erp.test.js` "an orphaned approval cannot bill under another
project" — approve a day, delete its project, assert the approval reads
`pending`, re-create the project and assert the bill is ₹0.

### 48. Medium — the daily report and the invoice disagreed about a day's project

**Symptom.** A day whose `projectId` pointed at a project that no longer existed
(but whose free-text `project` name matched a real one) showed that project in
the **daily report** while billing it under **no** project:

```
[J] daily report project = P2 | bill for P2 sqft = 0
```

**Root cause.** Two different resolution rules. `projectForDay()` did
`projectId` lookup *then* a name fallback, but `dayMatchesProject()` — used by
`daysForProject()` and therefore by billing — treats an explicit `projectId` as
**authoritative** (a deliberate rule from bug #32, so one day can never match two
projects). `reportDaily()`/`reportByPainter()` used their own ad-hoc lookup
(`getProject(day.projectId) || d.projects.find(p => dayMatchesProject(...))`),
which fell through to the name match when the id was stale — the opposite of the
billing rule.

**Fix.** `projectForDay()` now delegates to `dayMatchesProject()`, so there is
exactly one rule. `reportDaily()` and `reportByPainter()` call `projectForDay()`
instead of rolling their own. A stale id now matches nothing in both places, and
the day's free-text name is shown as a plain label with no project id.

**Verified:** `tests/erp.test.js` "the reports and billing agree on a day's
project" pins `reportDaily()[0].projectId === ''` and `billFor().totals.sqft === 0`
for the same stale-id day.

### 49. Medium — invoice numbers were unique per project, not per business

**Symptom.** `nextBillNo()` scanned only the *current* project's bill list, so
two different projects each issued a `PP-001`:

```
[H] invoice numbers: PP-001 / PP-001
```

**Root cause.** The number counter was scoped to the list passed in, and
`addBill()` passed the current project's list.

**Fix.** `nextBillNo()` now scans **every** project's bills and returns one past
the highest `PP-nnn` ever used. `addBill()` passes the whole store.

**Verified:** `tests/erp.test.js` "invoice numbers are unique across the whole
business" — bill project A then project B, assert `PP-001` / `PP-002`.

### 50. Low — an invoice stored an un-rounded amount

**Symptom.** `money()` rounded to paise **for display only**, so an invoice
amount was stored at full float precision and every later sum drifted:

```
[K] stored amount = 95.89999999999999 display = ₹95.9
```

**Root cause.** No round-at-storage step; `addBill()` kept whatever the caller
passed.

**Fix.** A `round2()` helper rounds a value to two decimals and is applied to
every stored money/quantity field in `addBill()` (`amount`, `sqft`, `litres`,
`paintCost`, `labour`); `money()` uses it too. `round2` is exported and the
dashboard's `invoicedTotal` is rounded with it.

**Verified:** `tests/erp.test.js` "a stored invoice amount is a real money value"
and `round2(95.89999999999999) === 95.9`.

### 51. Low — an empty bill claimed a "(day rate)"

**Symptom.** A project with no approved days at all rendered "Labour rate: ₹0 /
sq ft **(day rate)**" — a rate label for work that does not exist.

**Root cause.** `billedRateInfo()` hard-coded `fromDay: true` on the
project-rate-unset branch, even when `rows` was empty.

**Fix.** `fromDay` is now `rates.length > 0` — the "(day rate)" qualifier only
appears when there is day-rate work to quote.

**Verified:** `tests/erp.test.js` "an empty bill does not claim a day rate".

### Ninth-pass verification summary

- `node tests/erp.test.js` **78/78** (11 new), `gallery.test.js` **27/27**,
  `measure.test.js` **16/16**, `photo-studio.test.js` **50/50**,
  `passcode.test.js` **13/13**, `exposure.test.js` **10/10** — green.
- The 10 new double-billing / orphan-approval / numbering / rounding
  regressions were proved to have teeth: stashing `js/erp.js` and re-running
  yields **10 failures**, restoring it yields **78/78**.
- A corrupt-store stress probe (nulls, scalars, arrays-where-objects, `null`
  bill dates, `null` days) drives every read *and* write path with **0 crashes**.
- `bash tests/run-all-headless.sh` — **ALL BROWSER CHECKS PASSED**, including the
  updated ERP selftest and the corrupt-store and full-site sweeps.
- Service-worker cache bumped `painter-plus-v27` → `v28` (this pass changed
  `js/erp.js`, `js/erp-page.js`, `css/style.css`, all precached).

## Tenth pass — 2026-10-22 (access-gating & hidden-attribute audit)

**Theme.** The request was narrow and specific: *verify that file/profile edit
access is properly gated, so an anonymous visitor can never reach a staff-only
control.* The first two tasks (below) confirmed the **gate logic** is sound. But
while probing *rendered* visibility — not just the `hidden` attribute — a new
bug class surfaced: an element marked `hidden` that still renders, because the
UA stylesheet's `[hidden]{display:none}` loses to any author `display` rule.

**How it was found.** A probe (`tests/visitor-probe.js`) measured the
*computed* visibility of every staff control on all 15 pages as a cold,
anonymous visitor. Separately, `tests/hidden-audit.js` reported every element
carrying the `hidden` attribute whose own computed `display` is not `none`. The
visitor probe was clean; the hidden audit was not — and, crucially, the defect
was invisible to the visitor probe because the leaked elements sit inside a
panel that is itself hidden on a cold visit.

### 52. High — the staff login gate stayed on screen after unlocking

**Symptom.** On `worklog.html` and `erp.html`, entering the correct passcode
opened the staff panel **and left the login card visible above it**:

```
WORKLOG VISIBILITY (unlocked)
wlGate:         attr-hidden / display:flex   <- still on screen
wlPanel:        shown      / display:block
```

The gate's `hidden` attribute was set (`gate.hidden = true`) but had no effect:
the element is `<div class="adm-gate" id="wlGate" hidden>` and
`.adm-gate{display:flex}` is an author rule that overrides the UA default. So
the crew saw "🔒 Crew login / Enter the Owner/Head passcode" *on top of* the
day book they had just unlocked. `admin.html` was unaffected only because its
gate is `<div class="adm-gate" id="admGate">` with **no** `hidden` attribute —
it is hidden by a different mechanism, which masked the bug there.

**Root cause.** `[hidden]{display:none}` is a **user-agent** rule. Author styles
always beat the UA sheet, so *any* author rule that sets `display` on the
element wins — regardless of specificity. `js/worklog.js` (`openPanel`) and
`js/erp-page.js` (`openPanel`) both do `gate.hidden = true`, which is correct
JavaScript that simply cannot take effect against `.adm-gate{display:flex}`.

### 53. Medium — hidden work-log controls rendered inside the panel

**Symptom.** Three controls that the markup marks `hidden` still occupied space
inside the (now-visible) work-log panel:

```
wlMeasurePanel: attr-hidden / display:flex    (.wl-measure)
wlCancelEdit:   attr-hidden / display:block   (.btn-ghost)
wlReopen:       attr-hidden / display:block   (.btn-ghost)
```

`#wlMeasurePanel` is the photo-measurement editor — it should appear only once a
photo is chosen (`measurePanel.hidden = false` in the change handler). Instead
it was always on screen. `#wlCancelEdit` and `#wlReopen` are action buttons
toggled by day state; both were always visible, so **Reopen day** showed on a
day that had never been submitted and **Cancel edit** showed with no edit in
progress. Clicking the phantom **Reopen day** ran `PPWorkLog.reopenDay()` on the
current date, writing a day and (via `PPERP.clearApproval`) withdrawing any
approval — from a button that should not have been clickable.

**Root cause.** The same one: `.wl-measure{display:flex}` and
`.btn-ghost{display:inline-block}` are author rules that beat the UA `[hidden]`
default. The codebase already knew this shape — `.pmp-empty[hidden]{display:none}`
was added in an earlier pass — but the fix was applied to one class instead of
globally, so every other hidden element with a `display` class regressed.

**Fix (both 52 and 53).** One global rule in `css/style.css`, placed with the
reset so it governs every page:

```css
[hidden] { display: none !important; }
```

`!important` is the minimal correct weight here: it must beat a single class
rule such as `.wl-measure{display:flex}` or `.btn-ghost{display:inline-block}`,
and there is no legitimate case in this codebase where an element should carry
`hidden` and still be displayed — the JS toggles visibility by adding/removing
the attribute, never by fighting it with an inline `display`. The now-redundant
`.pmp-empty[hidden]{display:none}` special case is left in place (harmless, and
documented history) rather than churned.

**Verified.**
- `tests/hidden-audit.js` (new, wired into `tests/run-all-headless.sh` as the
  **HIDDEN-ATTRIBUTE audit**) loads all 15 pages and asserts no `[hidden]`
  element has a computed `display` other than `none`. Before the fix it reported
  `FAIL worklog.html`; after, every page is clean.
- The same audit run against a **seeded unlocked session** shows the three
  work-log elements and the two gate cards, which is how the defect was caught
  despite the panel being closed on a cold visit.
- `tests/exposure.test.js` gained two static checks: the
  `[hidden]{display:none !important}` rule must exist, and the audit harness +
  runner wiring must exist. Weakening the rule (negative test) makes both the
  static check and the browser audit fail; restoring it returns them to green.
- `bash tests/run-all-headless.sh` — **ALL BROWSER CHECKS PASSED**, including
  the new **VISITOR EXPOSURE sweep** and **HIDDEN-ATTRIBUTE audit**.

### Access-gating verification (the original request) — confirmed sound

The narrow question — *is file/profile edit access gated?* — was answered yes,
by measurement rather than by reading:

- **Profile edit form.** `js/profile-page.js` keeps `#ppEditBody` hidden until
  `PPTeam.isMe(member.id)`, which is true only for the self-claimed member in an
  active session, or for anyone while an Owner/Head is signed in.
  `tests/visitor-probe.js` confirms that a **cold anonymous visitor** sees zero
  editable fields, and that submitting a **wrong passcode** reveals nothing.
  `tests/profile-selftest.js` asserts the form stays hidden, and that the real
  passcode is what reveals it.
- **No anonymous write path.** Every mutator (`PPTeam.claim`, role changes,
  gallery add/remove, work-log/ERP writes) sits behind the Owner/Head gate; the
  public page scripts (`team-page.js`, `gallery-page.js`, `script.js`,
  `color-studio.js`, `photo-studio.js`) contain **no** write calls.
- **No staff-tool leak.** No public page links to `admin.html` / `worklog.html`
  / `erp.html`, prints the passcode, or ships a reachable `input[type=file]`.
  `tests/exposure.test.js` locks all of this in.
- **Known, accepted limitation.** The gate is **client-side only** — a visitor
  who opens devtools can set `sessionStorage.ppAdminUnlocked` and see the staff
  UI. This is documented in `AGENTS.md` and is inherent to a backend-less static
  site; it is not a regression, and the passcode digest in `js/team.js` is a
  gate, not a security boundary. Not fixed here, by design.

### Tenth-pass verification summary

- `node tests/exposure.test.js` **12/12** (2 new), `erp.test.js` **78/78**,
  `gallery.test.js` **27/27**, `measure.test.js` **16/16**,
  `photo-studio.test.js` **50/50**, `passcode.test.js` **13/13** — green.
- `bash tests/run-all-headless.sh` — **ALL BROWSER CHECKS PASSED**: every
  self-test, the **VISITOR EXPOSURE sweep** (new), the **HIDDEN-ATTRIBUTE audit**
  (new), the corrupt-store sweep and the full-site sweep.
- Both new checks were proved to have teeth: deleting the `[hidden]` rule makes
  the static test report 1 failure and the browser audit report
  `FAIL worklog.html`; restoring it returns both to green.
- Service-worker cache bumped `painter-plus-v28` → `v29` (this pass changed
  `css/style.css`, which is precached).


---

## Eleventh pass — 2026-10-27 (auth, accounts & RBAC audit)

The crew accounts / login / RBAC layer (`js/auth.js`, `js/auth-config.js`,
`js/login-page.js`, `js/accounts-page.js`, `login.html`) was audited against its
own threat model: **a painter must never be able to read or change what is not
theirs, and no one may escalate a role.** Four real defects were found and fixed.

### 54. Critical — a pending account could bootstrap itself to Admin

`promoteBootstrapAdmin(actor, id)` trusted the caller's `actor` object: it never
verified the actor existed in the store, and it treated "no Admin yet" as the
only gate. So an attacker could register (an account lands `pending`), then call
`PPAuth.promoteBootstrapAdmin({ id: 'forged' }, myId)` from the console and be
made an **active Admin** — a total authentication bypass that needed no password.

**Fix.** The bootstrap path is now gated by an **operator passcode**:
`PP_AUTH_CONFIG.bootstrapPasscodeSha256` holds the salted SHA-256 digest of
`pp-auth-bootstrap-v1:<passcode>` (generate with
`node tests/hash-passcode.js --bootstrap "<passcode>"`; blank = closed, the safe
default). `localPromoteBootstrapAdmin()` requires the passcode to match, refuses
a `suspended`/`rejected` target, and is refused outright the moment any Admin
exists. The forged-actor path is dead: a `null`/foreign actor cannot satisfy it.
See `docs/AUTH.md` §3.

### 55. High — password recovery let anyone take over any account

`requestRecovery(email)` **returned the reset code to the caller** and
`resetWithCode` accepted it. Typing a victim's email into the "forgot password"
form therefore yielded a code that reset the victim's password — account
takeover with no privileges at all.

**Fix.** `requestRecovery()` is now inert to the caller: it always answers
`{ ok: true, sent: true }` and **returns no code**, so it also cannot enumerate
accounts. A code can only be minted by `issueRecoveryCode(actor, targetId)` — a
lead who outranks the target — and it is stored **hashed** (`SALT_RECOVERY`),
expires in 30 minutes, is **single-use**, is **burnt after `RECOVERY_MAX_TRIES`
(5) wrong attempts**, and only works on an `active` account. `resetWithCode()`
consumes it and bumps `pwAt`. See `docs/AUTH.md` §6.

### 56. High — a Head could escalate to Admin and touch peer Heads

`can()` blocked only "a non-admin managing an **admin** target". It never looked
at *which* role was being granted, so a Head could:

- promote themselves or a painter to **Admin** (`role.assign` ignored the role);
- demote, suspend, edit or password-reset a **peer Head** (only an Admin target
  was protected);
- re-role a peer Head in the **roster**, which is what the public team page
  shows — and the profile page wrote the roster *before* checking permission,
  so a refused change was half-applied to the display layer.

**Fix.** `can(actor, action, target, extra)` gained an `extra` argument that
carries the role being granted; `role.assign` now requires both
`outranks(target)` **and** `canGrantRole(role)` (strictly below the actor's own
role, or an Admin). `account.manage`/`profile.edit`/`roster.manage` all use
`outranks()`, so a peer or superior is never manageable. `localUpdateAccount()`
re-checks `can(me, 'role.assign', target, p.role)` before applying a role. The
profile page authorises the roster write **before** mutating it, disables
ungrantable roles in the picker, and the Accounts pane only renders controls for
accounts the actor actually outranks. See `docs/AUTH.md` §4.

### 57. Medium — no login throttling and no session invalidation

A script could grind passwords with no lockout, and a password change/reset left
the victim's existing sessions valid — so a stolen session survived the very
action meant to revoke it.

**Fix.** `localLogin()` counts failures and locks an account for a cool-off
window (`ERR.THROTTLED`, "too many attempts"), refusing even the correct password
while the lock stands; a successful login clears the counter. Every account now
carries `pwAt` (password change time) which the session copies; `currentUser()`
refuses a session whose `pwAt` no longer matches, so a change/reset **invalidates
every older session at once**. See `docs/AUTH.md` §6.

### Supabase RLS documentation hardening

The sample `own profile update` policy in `docs/AUTH.md` allowed a user to update
their own row with **no column restriction** — the server-side equivalent of the
Head→Admin bug. It now pins `role`, `status` and `edit_rights` to their previous
values in the `with check`, so a member cannot escalate through a direct API
call even if the client is bypassed.

### Eleventh-pass verification summary

- `node tests/auth.test.js` — **45/45** (was 33; +12 regression checks: the Head
  escalation boundary, the passcode-gated bootstrap, single-use/burnt recovery,
  session invalidation, login throttling).
- `node tests/supabase-auth.test.js` — **9/9** (+1: a refused Head→Admin
  escalation never reaches the network).
- `bash tests/run-all-headless.sh` — **ALL BROWSER CHECKS PASSED**, including
  the extended `AUTH + RBAC selftest` (now covering the Head privilege boundary,
  the bootstrap gate and lead-issued recovery).
- Service-worker cache bumped `painter-plus-v29` → `v32` (this pass changed
  `js/*.js` and `css/style.css`, all precached).

**Known, accepted limitation (unchanged).** The `local` provider keeps hashed
accounts in the browser's `localStorage`; it is a demo / small-crew mode, not
production security, and the client gate can be bypassed by anyone editing their
own browser. Real, server-enforced authentication requires `provider: 'supabase'`
(Supabase Auth + row-level security), which `js/auth.js` supports today.

### Twelfth pass — the member profile page (2026-10-31)

**Theme.** The request was narrow: *the painter profile page is not built
properly — find and fix the bugs.* Three real defects were found by probing the
**rendered** page, not by reading the source.

### 58. High — every painter inherited the founder's bio, tagline and quote

**Symptom.** Opening any crew member's profile showed **Gahonsh's** personal
copy under that member's name:

```
id=ramesh-kumar  #ppTagline = "Master painter crafting premium finishes…"
                 #ppBio     = "A hands-on painting specialist with a decade…"
                 #ppQuoteText = "“Paint is the first thing a room says about itself…”
id=ajay-munda    (same founder text)
```

`painter-profile.html` ships Gahonsh's tagline, bio and quote as **static HTML
defaults** (so the page is never blank before a script runs). The profile script
then filled them in through a `set(id, text)` helper that was written as
`if (el && text) el.textContent = text;` — it **skipped empty values**, so a
member whose `tagline`/`bio`/`quote` was `''` (every default crew member except
Gahonsh, and anyone added from the Admin page without those fields) kept the
markup's founder text. The profile of a brand-new painter read as though they
had a decade of experience and the founder's personal motto.

**Root cause.** A truthiness guard meant to "avoid clobbering a good value with
an empty one" — but here the empty value is the *correct* one, and the static
default is the wrong one. The same shape also hid nothing: `renderPrivacy`
toggled `tagline.hidden`/`bio.hidden` by the privacy flag alone, so a private
profile's empty bio and a public profile's empty bio were both handled wrongly.

**Fix.** `set()` now **clears and hides** the element when the value is empty
(`el.textContent = ''; el.hidden = !val`), so a member with no tagline/bio/quote
shows none. Empty contact rows (`ppPhone`/`ppEmail`/`ppAddressItem`/`ppWhatsapp`)
and the quote block (`ppQuote`) are hidden when their value is missing, and
`renderPrivacy` hides tagline/bio when they are empty *or* private.

### 59. Medium — the work record advertised zeroes for a member with no logged days

**Symptom.** A member with a gallery photo but no day-book entries saw a row of
empty figures instead of the honest empty state:

```
RECORD TEXT: 🏗️ 0 Projects logged · 📐 0 sq ft Area painted · 📅 0 Days on site
```

`recordCards()` unconditionally pushed the projects / area / days cards. The
documented design (`docs/PROFILE_GALLERY.md`: *"the site never states a number a
member did not earn… a zero-figure boast"*) is that the record is **evidence**,
so it must stay silent about work that has not happened.

**Fix.** The project/area/day cards are emitted only when `r.daysOnSite > 0`.
The **Work photos** card now uses the member's curated `galleryCount` (the
documented meaning of that figure) rather than the per-entry photo count, so a
painter who has only added gallery photos still shows real evidence instead of a
zero row. The empty-state message returns when there is neither logged work nor
any photo.

**Verified.**
- `tests/profile-selftest.js` gained **20 checks** (40 total, was 20): empty
  tagline/bio/quote do not leak the founder's text and are hidden; no zero-figure
  cards without logged work; the empty-state message appears; the record returns
  once the day book is restored.
- `bash tests/run-all-headless.sh` — **ALL BROWSER CHECKS PASSED** (all Node
  suites, every page self-test, the visitor-exposure sweep, the hidden-attribute
  audit and the corrupt-store sweep).
- Service-worker cache bumped `painter-plus-v32` → `v33` (`js/profile-page.js` is
  precached).

### 60. High — a bad `?id=` kept the founder's profile on screen

**Symptom.** Opening `painter-profile.html?id=<unknown>` (a removed member, or a
mistyped link) left the page's **static markup** — the founder's name, tagline,
bio and quote — on screen under the visitor's URL, and `renderAll()` returned
early. A link to a deleted painter therefore showed Gahonsh's profile, silently.

**Fix.** `renderAll()` now calls `renderNotFound()` when the URL names a member
that does not exist, replacing `<main>` with an honest "Painter not found" card
and setting the document title. No founder text is left on screen.

## Thirteenth pass — 2026-10-31 (account-aware profile & admin boot)

A follow-up sweep after the twelfth pass, driven by clicking every control on
every staff page under a seeded session. Three real defects were found; two are
crashes in the account-aware profile paths, one is a boot-time crash that left
`admin.html`'s tabs dead for a signed-in Admin.

### 61. High — the profile privacy toggle crashed on a member with no account

**Symptom.** A signed-in Admin/Head opening a roster member that has **no linked
account** (e.g. a worker who never registered) and pressing the privacy toggle
threw and aborted the page:

```
Uncaught TypeError: Cannot read properties of null (reading 'id')
```

`canSetPrivacy(member)` returned `true` for an Admin even when
`accountFor(member)` was `null` — `A.can(me, 'account.manage', null)` is true for
an Admin. The section was therefore shown, and its toggle handler did
`A.setPrivacy(me, acct.id, …)` on the `null` account.

**Fix.** `canSetPrivacy()` now returns `false` when the member has no linked
account: there is no privacy flag to change (a roster-only entry is company data
and always public — see `isPrivateProfile`), so the control must not be offered.
The toggle handler is also defensive (`if (!me || !acct) return;`), so it can
never dereference a missing account again.

### 62. High — an Admin could not save an account-less member's profile

**Symptom.** The same Admin was offered the edit form (the page shows it for
exactly this case), filled it in and pressed **Save profile**, but got:

```
You are not allowed to edit this profile.
```

and nothing was written. The submit handler branched on a linked account only:
`if (acct && A.can(me, 'profile.edit', acct))` — with no account it fell straight
through to the "not allowed" message, so the visible, editable form could never
be submitted.

**Fix.** When there is no linked account but the signed-in lead outranks the
member (`A.can(me, 'profile.edit', { id: null, role: member.role })`), the handler
now saves the **roster** entry (the site's display layer), mirroring the same
fields the account path writes. The account path is unchanged when an account
exists.

### 63. High — admin.html boot crashed for a signed-in Admin (dead tabs)

**Symptom.** A signed-in Admin/Head opening `admin.html` landed on a panel whose
tabs did nothing. The console showed:

```
Uncaught ReferenceError: Cannot access 'pfGet' before initialization
```

The auto-open block ran near the top of the admin handler, calling
`openPanel()` → `renderTeamList()`/`initProfileEditor()`/`renderList()`. Those
close over `pfGet`/`form`/`fields`, which are `const`s declared **later** in the
same block. Reaching them during the temporal dead zone threw, and the throw
aborted the rest of the `DOMContentLoaded` handler — so the tab listeners (wired
after that point) were never attached.

**Fix.** The authed-manager auto-open is now deferred into `openForAuthedManager`
and invoked from the **boot block at the end** of the admin handler (after every
`const`/function is initialised), alongside the existing `isActingHead()` open.
The `ppauth:change` listener calls the same function, so a sign-in while the page
is open still opens the panel.

**Verified.**
- `tests/profile-selftest.js` gained an **account-aware block** (6 checks): a
  signed-in Admin is offered the edit form for an account-less member, no privacy
  switch is shown, the save writes the roster entry, and nothing throws.
- `tests/admin-selftest.js` gained a **boot check** (4 checks): signing in as an
  Admin opens the panel with no window error, and clicking the Projects tab shows
  its pane (proving the tab wiring ran).
- `tests/exposure.test.js` gained **3 static guards** (17 checks total): the
  admin auto-open is deferred past the profile consts, the profile guards a
  member with no linked account, and `renderNotFound()` is wired in.
- `bash tests/run-all-headless.sh` — **ALL BROWSER CHECKS PASSED** (all Node
  suites, every page self-test, the visitor-exposure sweep, the hidden-attribute
  audit and the corrupt-store sweep).
- Service-worker cache bumped `painter-plus-v33` → `v34` (`js/script.js`,
  `js/profile-page.js` are precached).

## Fourteenth pass — 2026-11-03 (profile render: stale avatar & untrusted field shapes)

Two more defects on the painter profile page, both in the header render path
(`js/profile-page.js`). They were found by loading the real page in headless
Chromium against a seeded roster and asserting on the rendered DOM, rather than
by reading the code.

### 64. Medium — a cleared or absent photo kept a stale avatar image

**Symptom.** `painter-profile.html` renders the member's photo into `#ppAvatar`,
whose static markup is the line-art painter SVG. The avatar was only rewritten
when a photo was present:

```js
const avatar = $('ppAvatar');
if (avatar && member.photo) {
  avatar.innerHTML = '<img class="pp-photo" src="' + esc(member.photo) + '" … />';
}
```

So when a member's photo was **cleared** — or a member who never had one was
shown after one who did — the previous `<img>` stayed on screen. A removed photo
kept displaying the old picture under the member's name.

A second cause sat in `renderAll()`: it cached the member object it first read
(`let member = T.memberFromQuery()`) and never re-read it, so a change made
elsewhere — the admin page, another tab, a cleared photo — never reached the
page at all.

**Fix.**
- `renderProfile()` now always re-renders `#ppAvatar`, falling back to the
  captured placeholder (`avatarPlaceholder`) when there is no photo. The
  placeholder is captured once at module load, before the first render, so the
  static SVG is preserved.
- `renderAll()` re-reads the member from the store on every render
  (`member = T.get(member.id) || member`), so the page stays in step with the
  roster instead of holding a stale copy.

### 65. High — a non-string member field crashed the whole profile render

**Symptom.** `renderProfile()` called string methods directly on member fields:

```js
phoneLink.href = 'tel:' + member.phone.replace(/[^+\d]/g, '');
waLink.href = 'https://wa.me/' + member.phone.replace(/[^\d]/g, '');
```

The roster lives in `localStorage`, which is untrusted input — a hand-edited or
half-written store can hold a **number** or an **object** where a phone string
belongs. `.replace` then throws:

```
Uncaught TypeError: member.phone.replace is not a function
```

The throw aborts `renderProfile()` part-way, so the phone/email links keep the
static founder defaults in the markup, and every later section that `renderAll()`
would have refreshed is left stale. It is the same failure shape recorded in
§45 — an unguarded access on untrusted stored data aborting the page script.

**Fix.** `renderProfile()` coerces every member field through a local
`str(v)` helper (`v == null ? '' : String(v)`) before any string method, and
uses the coerced values for the text nodes and the `tel:`/`mailto:`/`wa.me`
hrefs. A hostile-shaped field now degrades to an empty value (which hides its
contact row) instead of throwing.

**Verified.**
- `tests/profile-selftest.js` gained **5 checks** (53 total, was 48): a member
  with a photo shows the avatar image; clearing the photo removes it and
  restores the placeholder SVG; a non-string phone/email renders without a
  window error; the profile still renders after the hostile-shaped field.
- Loaded the real page in headless Chromium against a roster holding
  `phone: 9999, email: {}, photo: 555` — before the fix it recorded
  `Uncaught TypeError: member.phone.replace is not a function` and left the
  founder's contact defaults on screen; after the fix there are no window errors
  and the profile renders from the member's own data.
- `bash tests/run-all-headless.sh` — **ALL BROWSER CHECKS PASSED** (all Node
  suites, every page self-test, the visitor-exposure sweep, the hidden-attribute
  audit and the corrupt-store sweep).
- Service-worker cache bumped `painter-plus-v34` → `v35` (`js/profile-page.js` is
  precached).

## Fifteenth pass — 2026-11-03 (`[object Object]` leaked from hostile stores)

The earlier corrupt-store sweep only failed a page when it **threw**. It did not
notice when a page *rendered* a hostile value: a stored object or array where
text belongs stringifies to the literal **`"[object Object]"`**, which is not an
error but is plainly wrong on screen — a bogus project name, a bogus crew, a
blank-looking field that actually reads `[object Object]`.

The seed (`tests/corrupt-seed.js`) now gives the **founder** (`gahonsh`, the
default member `painter-profile.html` renders) object/array values in
`tagline`, `bio`, `quote`, `note`, `title` and `startYear`, and the sweeps
(`tests/run-all-headless.sh`, `tests/run-corrupt-sweep.sh`) now **also fail on
`"[object Object]"` appearing in a page's visible text**, not only on a thrown
error. That turned a latent, silent class of bug into a failing test.

### 66. High — object/array stored where text belongs rendered as `[object Object]`

**Symptom.** With the stricter check, four pages failed on a hostile store:

- `erp.html` — a project whose `name` was an object showed `[object Object]` in
  the project picker, the reports and the invoice.
- `worklog.html` — an object project name appeared in the day bar's project
  picker as `[object Object]`.
- `painter-profile.html` — the work-record "Projects on record" list and the
  gallery meta line showed `[object Object]`.
- `portfolio.html` — an admin-added project's `challenge`/`solution`/`result`
  showed `[object Object]`.

The root cause was the shared escapers: `esc()` did
`String(s == null ? '' : s)`, so a stored object became the literal string
`[object Object]` and was then trusted as display text. The same shape reached
non-escaped interpolations (`p.name` in a `<select>`, `it.label` in a joined
meta line).

**Fix — normalise at the boundary *and* make the escapers refuse objects.**

- **Boundary normalisation** (the pattern from §45, extended to text fields):
  - `js/erp.js` — `read()` now maps every project through a new
    `cleanProjectText()` (drops object/array `id`, `name`, `client`, `phone`,
    `address`, `startDate`, `status`, `note`); `crewIdentity()` and
    `dayMatchesProject()` treat a non-primitive crew/project as "none" instead of
    stringifying it; `listProjects()` sorts through an object-safe `nameOf()`.
  - `js/gallery.js` — `list()` normalises every item through `normaliseItem()`
    (not only `add()`); `projectLabels` falls back to the project key, never an
    object.
  - `js/worklog.js` — `getDay()` filters `entries` to plain objects and runs a
    new `cleanEntry()` over each; `areaLabel()` ignores an object id;
    `escAttr()` refuses objects.
  - `js/script.js` — the admin-added portfolio reader (`ppRead()`) coerces every
    text field before the cards are built.
- **Object-safe escapers** — every `esc`/`escAttr`/`escHtml`/`capital` helper
  now returns `''` for a non-primitive instead of `String(s)`:
  `js/team.js` (`textOf` + `esc`), `js/script.js`, `js/erp-page.js`,
  `js/accounts-page.js`, `js/login-page.js`, `js/gallery.js` (`escHtml`),
  `js/worklog.js` (`escAttr`). A hostile value now degrades to an empty string,
  so nothing that is not real text can ever reach the DOM as `[object Object]`.

**Verified.**
- The corrupt-store sweep now fails on a leaked `[object Object]` as well as on
  a thrown error: **all 16 pages clean**.
- `tests/gallery.test.js` gained 2 checks (29 total): `normaliseItem` drops
  object/array text fields; `projectKey`/`dayMembers` ignore an object.
- `tests/erp.test.js` gained 1 check (79 total): object project/crew fields are
  dropped, not stringified — and `listProjects()` does not throw on an object
  name.
- `bash tests/run-all-headless.sh` — **ALL BROWSER CHECKS PASSED** (Node suites,
  every page self-test, the visitor-exposure sweep, the hidden-attribute audit
  and the corrupt-store sweep, now including the `[object Object]` check).
- Service-worker cache bumped `painter-plus-v35` → `v36` (`js/*.js` are
  precached).

## Sixteenth pass — 2026-11-03 (ratings & reviews: new layer, and two bugs it exposed)

The rating system (`js/reviews.js` + `js/reviews-page.js`) is new work, but it
went through the same audit and two real defects surfaced before it shipped.

**§64 — a hidden review was invisible to the moderator.** `listHtml()` rendered
only `visibleFor()` (hidden reviews removed), so when a lead hid a review it
vanished from the page — including from the lead's own view — and there was no
way to unhide it. The renderer now shows the full list (`listFor()`) to an
Admin/Head, with hidden rows badged, and the visible set to everyone else. The
browser self-test asserts a hidden review leaves the *average* but stays on the
lead's screen.

**§65 — `stars(0)` drew one filled star.** `stars()` ran its input through
`clampScore()`, which floors at 1, so "no rating" (`average = 0`) rendered
`★☆☆☆☆` — a rating that does not exist. `stars()` now treats 0 / non-numeric as
all-hollow (`☆☆☆☆☆`); only a real 1–5 fills. Pinned by `tests/reviews.test.js`.

**New engine.** `painterPlusReviews`, keyed `<type>:<key>` for `painter`,
`project` and `company`. Rules: signed-in + active only, one review per account
per subject (a second submit edits), no self-review, score clamped to a whole
1–5, Admin/Head moderation (hide / unhide / delete), a hidden review excluded
from the average. Widgets: a company panel on `index.html`, a compact project
badge + hash-driven panel on `portfolio.html`, a painter badge + panel on
`painter-profile.html`, and a rating chip per card on `team.html`.

**Untrusted storage.** `painterPlusReviews` is normalised at the boundary and
anything that is not a review object is dropped; object/array text becomes `''`.
`tests/corrupt-seed.js` now seeds a hostile reviews store, and the corrupt-store
sweep still reports **all pages clean**.

**Verified.** `tests/reviews.test.js` (17 checks) and
`bash tests/run-reviews-selftest.sh` (23 browser checks) pass, and
`bash tests/run-all-headless.sh` reports **ALL BROWSER CHECKS PASSED**.
Service-worker cache bumped `painter-plus-v36` → `v37` (two new `js` files
precached).

## Seventeenth pass — 2026-11-22 (profile system completed + 12 defects)

The request was "make the profile system work properly — a painter's name,
address, project detail and everything a painter needs" plus a full-site bug
hunt. The profile was the largest gap: it could show a photo and a bio, but a
painter had no way to upload the photo, describe their skills or record the
sites they had worked on. The audit found 12 defects and the profile layer was
completed.

### §67 — The favicon was a malformed data URL

Every page shipped:

```html
<link rel="icon" href=data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E…%3C/svg%3E" />
```

The opening quote is missing, a 1×1 transparent GIF is glued to an SVG payload,
and the result is not a valid URL. Browsers fell back to a blank tab icon.
Replaced in every page with a valid inline SVG favicon (the 🎨 mark):

```html
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E%F0%9F%8E%A8%3C/text%3E%3C/svg%3E" />
```

### §68 — `og:image` pointed at an SVG, so shared links had no preview

All 16 pages declared `og:image` / `twitter:image` as `images/og-image.svg`,
with `og:image:type` `image/svg+xml`. Facebook, WhatsApp, LinkedIn and X do not
render SVG previews, so every shared link was a bare text card. Rendered the
existing artwork to a real **1200×630 PNG** (`images/og-image.png`) with
headless Chromium and pointed every `og:image`, `twitter:image` and JSON-LD
`image` at it.

### §69 — The Organization JSON-LD address was unparseable

`index.html` put the whole address in `addressLocality` and supplied no
`streetAddress`, `addressRegion`, `postalCode` or `addressCountry`, so a search
engine could not resolve the business location. The schema now uses a proper
`PostalAddress`, an E.164 `telephone`, `areaServed`, `openingHours` and
`foundingDate`.

### §70 — The assistant button sat on top of the WhatsApp pill

`js/smart-bot.js` pinned both `.ppb-btn` and `.ppb-panel` to `right: 18px`,
the same bottom-right corner as `.whatsapp-float` and the painter mascot. The
assistant covered the WhatsApp button at every width, so a visitor could not
tap it. The button and panel now live bottom-left (`left: 18px; right: auto`),
and the UI self-test asserts the two rectangles do not overlap.

### §71 — A painter's "my earnings" always said "nothing recorded"

`painterReport()` in `js/smart-bot.js` matched the painter's row against
`r.key`, `r.id`, `r.memberId`, `r.painter` and `r.crew`. But
`PPERP.reportByPainter()` exposes the crew as **`crewId`** (the member id) and
**`crew`** (the display name) — neither of which was in that list. Every
painter was therefore told no work was recorded, however much they had. The
lookup now checks `crewId` first (then the legacy keys), case-insensitively.
`tests/smart-bot.test.mjs` loads the bot in a VM and pins the real row shape. Two further defects surfaced while fixing it: (a) the bot read `approvedTotal`/`pendingLabour`/`invoicedTotal`, which `reportByPainter()` never returned — it now sums `approvedLabour + approvedPaintCost` (and the same for pending/invoiced), and the ERP row gained `pendingTotal`/`invoicedTotal`; (b) `kwHit()` required an exact word, so the chip **"My earnings"** (plural) matched no intent and fell through to the generic summary. English keywords now accept a plural `s`/`es`.

### §72 — The hero rating badge linked nowhere

`js/reviews-page.js` rendered the compact painter badge as
`<a href="#rv-painter-<id>">`, but the detailed panel never carried that id —
clicking the badge did nothing. The panel now sets `id="rv-<type>-<key>"`, so
the anchor resolves; the reviews self-test asserts both the href and the
target element.

### §73 — A bill raised before 05:30 IST was dated yesterday

`js/erp.js` derived the default bill date from
`new Date().toISOString().slice(0, 10)`, which is **UTC**. In India (UTC+05:30)
every bill raised between 00:00 and 05:30 local was dated the previous day. A
new `dateKey()` formats the local Y-M-D and is used for bill dates. Unit-tested
with `new Date(2026, 0, 1, 0, 30)`.

### §74 — The studio's quote parameters were thrown away

`color-studio.html` and the photo studio both link to
`contact.html?colors=…&sqft=…&coats=…&litres=…`. `js/script.js` never read
those parameters, so the visitor arrived at an empty form and had to retype the
room, the colours and the area. It now prefills `#message` with the room,
finish, per-surface colours, area, coats and litres — and only when the field is
still empty, so a typed message is never overwritten. New
`tests/contact-selftest.js` drives the real page with a studio query string.

### §75 — A day stored with a display name was not credited to the painter

The work log stores `crew` as the roster **id**, but older/imported days can
hold a display name ("Ramesh Kumar"). `js/gallery.js` compared the raw value to
the member id, so those days fell into a separate `Ramesh Kumar` bucket: the
painter's derived record lost the days, square feet and projects, and the
gallery feed showed a duplicate person. `crewAliases()` / `resolveCrew()` now
map both the id and the case-insensitive name, and `workRecord`, `creditFor` and
`feed` use them. Two new tests in `tests/gallery.test.js`.

### §76 — The gallery's Project field offered no projects

The profile editor's "Project (optional)" input was free text, and the page
never filled the datalist, so a photo could not be reliably attributed to an ERP
project. The field is now backed by a datalist built from
`PPERP.listProjects()`, and `G.add()` receives both `project` (the name) and
`projectId` (resolved by exact name). The profile self-test asserts the stored
id is `profile-test-site` for the seeded project.

### §77 — A painter could not upload a profile photo

`member.photo` was rendered (hero avatar and team cards), but the edit form had
no control for it — the only way to set one was to hand-edit `localStorage`.
The form now offers a photo URL, a file upload (downscaled to ≤1024 px JPEG with
the gallery's own `downscaleFile`), a live preview and **Remove photo**. The
save writes `photo` through the account whitelist and mirrors it into the
roster, so a cleared photo clears the avatar.

### §78 — A profile had no professional details or project history

The only editable fields were name, title, tagline, bio, quote and start year.
That is not enough for a painter to present themselves or for a client to
choose one. Added:

- **Roster fields** — `skills`, `languages`, `serviceAreas`, `availability`,
  `certifications`, `tools`, `experience` and a structured `projects` array.
  `js/team.js` normalises them at the boundary: the text keys coerce objects to
  `''`, and `cleanProjects()` drops anything that is not a plain object (and
  caps the list at 80 entries), so a hand-edited store cannot crash the page.
- **Public "Professional details"** — chips for specialisations, languages,
  service areas and tools, plus availability, certifications and experience
  lists. The whole section hides itself when the painter has filled in nothing,
  so no empty boxes appear.
- **Public "Project experience"** — a card per site with name, role, year,
  client, area, location, finish and note.
- **Editor** — repeatable project rows (add, edit, remove) and all the detail
  fields, saved with the same authorisation path as the rest of the profile.
- **Team page** — the painter's top three specialisations on each roster card.

Every rendered value goes through `T.esc`, which is object-safe, and the new
fields are roster-only (the account whitelist stays text-only, so no Supabase
schema change is required).

**Verified.**
- `node tests/smart-bot.test.mjs` — the existing bot suite, extended with the real `crewId` row shape, pending/invoiced money, labour+paint summing and the plural "my earnings" chip.
- `tests/gallery.test.js` — 31 checks (2 new: legacy crew name, alias map).
- `tests/erp.test.js` — 81 checks (2 new: local `dateKey`, and the painter report's approved/pending/invoiced split).
- `tests/profile-selftest.js` — now drives the photo, all detail fields and a
  project row through the real form, and asserts the public sections and the
  stored roster values.
- `tests/reviews-selftest.js` — asserts the badge anchor exists and resolves.
- `tests/contact-selftest.js` — new; asserts the studio query prefill.
- `tests/ui-selftest.js` — asserts the assistant button and WhatsApp float do
  not overlap.
- `bash tests/run-all-headless.sh` — **ALL BROWSER CHECKS PASSED** (all Node
  suites, every page self-test, the visitor-exposure sweep, the
  hidden-attribute audit and the corrupt-store sweep).
- Service-worker cache bumped `painter-plus-v37` → `v38`.

## Eighteenth pass — 2026-11-22 (profile QA + 25 defects)

The painter profile itself was completed in the seventeenth pass (§77–§78):
photo upload, skills, languages, service areas, availability, certifications,
tools, experience and a structured project history. This pass exercised that
system and the layers around it, and fixes 25 further defects. The headline is
still the same: a value read from storage is untrusted, an id must be resolved
to a human name, and money must never be billed on an unapproved or already
invoiced day.

### §79 — A stale account session outlived the sign-out

`js/team.js` treated the staff session as a bare flag (`ppAdminUnlocked ===
'1'`), and `unlockSession()` wrote that same value. `js/script.js` opened the
admin panel whenever the flag was truthy, and `openForAuthedManager()` only
ever opened — it never closed. So after a signed-in Admin logged out, the flag
survived for the rest of the tab and the next person walked into the panel
without a passcode. Separately, `worklog.html` and `erp.html` checked only
`isActingHead()`, so a signed-in Admin was asked for the passcode again even
though `admin.html` had already accepted the account.

The session now records **how** it was opened: `unlockSession()` stores
`'account'`, `unlockHead()` stores `'1'`, and `sessionKind()` reports
`account` / `passcode` / `''`. The admin boot only opens a passcode session on
its own; `openForAuthedManager()` clears an `account` session when nobody is
signed in; and the work-log/ERP boot accepts an active Admin/Head account
directly (calling `unlockSession()` after the account check). Pinned by a new
`tests/passcode.test.js` case.

### §80 — Color Studio accepted an invalid saved scene/finish/light, and forgot the view

`js/color-studio.js` wrote `scene`, `surface`, `finish`, `light` and `coverage`
to `pp_studio` but never read them back, so every returning visit snapped to
living room / flat matte / daylight. A hand-edited store could also carry a
scene key that is not in `DEFAULTS`, a finish that is not in `FINISH_NOTES`, or
an arbitrary `light`, and `selectScene`/`setFinish`/`setLight` would then index
a missing object (`DEFAULTS[scene][surface]`, `FINISH_NOTES[f]`) and throw,
aborting the render.

`loadPersisted()` now returns the validated view, restores scene/surface/
finish/light/coverage, and `init()` applies it. `selectScene`, `setFinish` and
`setLight` fall back to the first/default value when handed an unknown key.
The `pp_studio` coverage slider is restored too (it was saved but ignored).

### §81 — The photo studio dropped the colour/finish from the quote, and left the material summary stale

`js/photo-studio.js` only refreshed the paint/putty/primer summary when the
wall size changed. Picking a colour, finish or texture did not re-render it, so
the visible estimate could describe the previous finish. `updateQuote()` also
returned `./contact.html` unchanged until a size was entered, throwing away the
colour, finish and texture the client had already chosen.

Colour/finish/texture handlers now call `renderMaterial()`, and
`updateQuote()` always builds a `URLSearchParams` link with the colour, finish,
texture and area; `sqft`, `coats` and `litres` are added only when a positive
size exists. The empty-size branch calls `updateQuote(null)` so the choice
still reaches `contact.html`.

### §82 — A work-log day could be saved under the wrong date, and removing its last entry left a phantom day

`PPWorkLog.getDay(date)` merged the stored object over `blankDay(date)` with
`Object.assign(blankDay(date), d, …)`, so a stored `date` field won over the
store key. A hand-edited or copied day could therefore be loaded from one key
and then saved under another, leaving a second copy behind. `getDay()` now
forces `date` to the requested key.

`removeEntry()` filtered the entry out but kept the day even when nothing was
left, so the history showed a `0 sq ft` row and an approval could still be
attached to an empty day. Removing the last entry now removes the day (through
`removeDay`, which also clears the approval), and reports `{ removed: true }`.

### §83 — The work-log crew picker reset the stored attribution

`fillCrew()` rebuilt the `<select>` from `PPTeam.list()` and then let the
browser default to the first option. The day's stored crew — including a
legacy id that is no longer on the roster — was silently cleared the next time
the picker was refreshed, and a day logged with that crew lost its painter.
The picker now keeps the current/stored value, adds an explicit
`(not in roster)` option for an unknown id, and re-selects it. It is also
refreshed on window `focus`, so a member added in another tab appears without a
reload.

### §84 — Switching to a rate-less project kept the previous project's rate

`onPickProject()` copied a project's rates only when they were truthy
(`if (p.rate) rateEl.value = p.rate`). Switching from a ₹20/sq ft site to a
project whose labour rate was blank left `20` in the field, and the day was
saved and billed at the old rate. The same applied to coverage and coats. The
copy now writes the project's value even when unset, so a blank project rate
correctly falls back to the day/default. The history row also resolves a
project stored only as `projectId` through `PPERP.getProject()` instead of
printing `—` (and never prints the raw id).

### §85 — The gallery said "3 photos" while rendering two

`PPGallery.count()` counted the raw stored array, but `list()` normalises the
array and drops `null`/scalar slots. A hand-edited or older store therefore
inflated the count on the profile and team cards. `count()` now delegates to
`list()`, so the number and the visible photos are always the same set. New
test in `tests/gallery.test.js`.

### §86 — Gallery add/remove threw on a null or scalar slot

`add()` called `d[memberId].findIndex(...)` and `remove()` called
`d[memberId].filter(...)` without checking the slot's shape. A store holding
`{ "member": [null] }` — exactly what the corrupt-store seed produces — threw
`Cannot read properties of null`, aborting the save. A `slot()` helper now
replaces a non-array slot with `[]`, filters out non-object elements, and is
used by both mutators. New test in `tests/gallery.test.js`.

### §87 — Restoring a saved measurement threw on a corrupt point

`js/measure.js` `setInitial()` mapped `data.calib.corners` and `data.points`
straight through `p[0]`/`p[1]`. A half-written day with `points: [null]` threw
inside the work-log edit form, so the painter could not reopen the entry.
`pointList()` now keeps only finite `[x, y]` pairs (and treats a non-array as
empty), so a corrupt overlay restores what it can and never aborts the form.

### §88 — The first-run team seed skipped normalisation

`js/team.js` seeds the roster from `DEFAULT_MEMBERS` (plus a legacy single
profile) and wrote it back without `cleanMember()`. A legacy profile with an
object/number where text belongs therefore reached the page on the very first
visit, rendering `[object Object]` or throwing on a string method. The seed is
now normalised once before it is written and returned.

### §89 — Removing a painter left their gallery photos orphaned

Gallery photos are keyed by member id, but `PPTeam.remove()` only removed the
roster entry. The photos stayed in `painterPlusGallery` with no UI path to
show or delete them. `remove()` now calls `PPGallery.removeAll(id)` after the
roster write lands (guarded, because the gallery module or storage may be
absent).

### §90 — A removed painter's profile stayed on screen

`renderAll()` in `js/profile-page.js` refreshed the member with
`T.get(member.id) || member`, falling back to the cached object. After the
member was removed on `admin.html` (or in another tab), the old profile — name,
tagline, bio, photo — kept rendering under the dead URL. A missing record now
sets `member = null` and calls `renderNotFound()`.

### §91 — A failed roster write was reported as a successful profile save

The profile editor wrote the account first, then the public roster, but only
updated `member` when `T.save()` succeeded. A blocked/full `localStorage` made
the roster write fail while the UI still flashed “✅ Profile saved”, leaving the
old details on screen. The handler now flashes the roster error and returns
without claiming success.

### §92 — The Accounts edit-rights checkboxes were no-ops

`js/accounts-page.js` rendered a checkbox for every `SELF_FIELD` and
`COMPANY_FIELD`, but `PPAuth.can('profile.editContact')` only read
`editRights.contact`. Ticking `phone`, `email` or `note` stored keys the
engine never consulted, so the Admin saw a “granted” right that did nothing;
unticking the block also left the old per-field keys in place. The pane now
offers one **company contact details** checkbox (`data-right="contact"`), and
`setEditRights` clears the legacy per-field keys when it is unticked.
`editableFields()` exposes only the granted company fields, while `can()` still
honours a legacy per-field grant for that one field. Covered by a new
`tests/auth.test.js` case and the updated `tests/admin-selftest.js`.

### §93 — The ERP accepted an invoice for a project that does not exist

`addBill(projectId, …)` created `d.bills[projectId]` even when
`getProject(projectId)` returned `null`. The invoice appeared in no project
list, its days were never released, and its money was invisible to every
report. It now refuses with “Project not found.” before touching the store.
New test in `tests/erp.test.js`.

### §94 — The project report printed ₹0/sq ft beside real money

`reportByProject()` exposed `project.rate`, and `erp-page.js` printed it. A
project whose own rate is blank (`0`) is costed from the day's rate, so the row
read `₹0` while its approved total was correct. The report now carries
`rateInfo: billedRateInfo(project, approved, worklog)` — the same helper the
invoice uses — and the table prints `rateLabel(row)` (“₹15 / sq ft (day
rate)”). New test in `tests/erp.test.js`.

### §95 — The dashboard counted already-invoiced work as billable and dropped paint from “awaiting approval”

`overview()` labelled `approvedTotal` as “Approved & billable”, but
`approvedTotal` is a lifetime figure: once a bill was raised, the dashboard
still advertised that money as available to invoice. It now reports
`unbilledApprovedTotal = approvedTotal − invoicedTotal` and the KPI reads
“Approved, not yet invoiced”. The pending bucket also summed only `labour`,
while the project rows beside it included paint; `pendingPaintCost` and
`pendingTotal` now carry both, and the KPI uses `pendingTotal`. New test in
`tests/erp.test.js`.

### §96 — The assistant always said there were no reviews

`js/smart-bot.js` `reviewsData()` read `painterPlusReviews` as an array (or
`{items}`/`{reviews}`). The real store is an **object keyed by subject key**,
so the bot found nothing and answered “no reviews yet” on a site with ratings.
It now uses `PPReviews.feed()` (filtering hidden reviews), falling back to a
shape-tolerant read of the object map. Moderated reviews stay out of the
summary.

### §97 — The assistant could not find a painter logged under a display name

`daysFor()` compared `day.crew` to the member id exactly. Older days store the
display name (“Ramesh Kumar”), so “my earnings” and “my work” were empty for
that painter. `crewIdOf()` resolves either an id or a case-insensitive name
through `PPTeam` before comparing.

### §98 — The service worker deleted other apps' caches and served HTML for missing scripts

`sw.js` `activate` deleted **every** cache whose name was not its own.
`caches` is shared by all service workers on the origin, so activating Painter
Plus wiped unrelated apps' caches. It now deletes only `painter-plus-*`
entries. The fetch fallback also returned `offline.html` for any failed
request, including a missing `.js` or `.png`; the browser then parsed HTML as
JavaScript and reported a syntax error. Only a navigation (`request.mode ===
'navigate'`) gets the offline page; other failures return a clean `503`.
`CACHE_NAME` is bumped to `painter-plus-v40`.

### §99 — The maskable icon was not maskable

`images/icon-maskable-512.png` was a plain square icon with content in the
safe-zone corners, so Android's mask cropped the logo. It was regenerated with
the artwork inside the central 80% safe zone and a full-bleed background, as
`manifest.json` already declared `"purpose": "maskable"`.

### §100 — The login-id prefill was dead code

`js/login-page.js` filled `#loginId` only after the `if (!me) return` guard,
so the field was populated while the signed-in dashboard was shown and was
empty exactly when the signed-out login form appeared. The prefill now runs
before the guard.

### §101 — A locked account still paid the full PBKDF2 cost

`localLogin()` verified the password (150,000 PBKDF2 iterations) and only then
checked `lockedUntil`. A script could therefore burn the full work factor on
every attempt even after the account was locked, defeating the throttle's
purpose. The lock is now checked first; a locked account is refused without
hashing. The dummy verification for unknown users is unchanged, so a missing
account still costs the same as a wrong password.

### §102 — The gallery filter printed the raw project id

`js/gallery-page.js` `projectOf()` returned `it.project || it.projectId`, so a
photo tagged only with an ERP id showed `sharma-house` in the filter and the
card, and the same project split into two buckets when other photos carried the
name. The id is now resolved through `PPERP.getProject()` to its name; an
unknown/stale id falls back to the stored name (or “no project”), never the raw
slug.

### §103 — A painter could not maintain their own address

`address` lived in `COMPANY_FIELDS` (`phone,email,address,note`), so a painter
could see the Address field in the profile editor but the account write silently
dropped it unless an Admin had granted the `contact` right. The profile's
contact section is company-authoritative for the company phone/email, but a
painter's own base address is personal profile information. `address` moved to
`SELF_FIELDS`, the profile save always includes it, and `COMPANY_FIELDS` is now
`phone,email,note`. A painter can therefore fill in name, address, bio, photo,
skills, languages, service areas, availability, certifications, tools,
experience and project history themselves; phone/email/note still require the
`contact` grant. Covered by two `tests/auth.test.js` checks.

**Verified.**
- `node tests/erp.test.js` — **84 checks** (3 new: orphan invoice refused, day
  rate quoted for a blank project, dashboard unbilled/pending paint).
- `node tests/gallery.test.js` — **33 checks** (2 new: count/list agreement,
  null-slot add/remove).
- `node tests/auth.test.js` — **47 checks** (2 new: legacy per-field contact
  grant; a painter can edit their own address but not the company phone).
- `node tests/passcode.test.js` — **14 checks** (1 new: account vs passcode
  session, and sign-out ends it).
- `node tests/smart-bot.test.mjs` — all pass.
- `bash tests/run-all-headless.sh` — **ALL BROWSER CHECKS PASSED** (all Node
  suites, every page self-test, the visitor-exposure sweep, the
  hidden-attribute audit and the corrupt-store sweep).

### §104 — `currentUser()` handed the password hash to every page script

`localCurrentUser()` returned the raw stored account object, including the
PBKDF2 `pw` record and any live `recovery` record. Every caller of
`PPAuth.currentUser()` — the profile page, the admin pane, the assistant — could
read credential material it never needs. It now returns `publicView(acc)`, the
same redacted shape the account list uses. The session checks still run against
the raw record first.

### §105 — Reactivating an account, or resetting its password, left it locked out

The login throttle stores `fails` and `lockedUntil` on the account. Approving a
suspended account (`setStatus(..., 'active')`), a lead's `resetPassword()` and a
recovery-code reset all changed the password but left the old lock in place, so
the *new* password was refused with “too many attempts” until the cool-off
expired. All three paths now clear `fails` and `lockedUntil` when they make the
account usable again.

### §106 — Stored edit rights could pollute `Object.prototype`

`editRights` was copied from the store with `Object.assign`, so a hand-edited
account carrying `{"__proto__": {"contact": true}}` could mutate the prototype
chain, and arbitrary keys were preserved forever. `cleanRights()` now rebuilds
the object from a fixed allow-list (`contact`, `phone`, `email`, `note`) at
normalise time and on every local/Supabase write. A `__proto__` key is just
dropped.

### §107 — Supabase saved “working since” into a column that does not exist

`updateProfile()` wrote the camel-case field `startYear`, but the table column
is `start_year`. PostgREST rejected the row, so in Supabase mode a painter's
working-since year silently never saved. The update now maps `startYear →
start_year`, and `sbRow()` carries the profile's `address` and `note` columns as
well (they were in the local account but missing from the row).

### §108 — The invoice understated work awaiting approval

`invoiceText()` printed the “NOT INCLUDED (awaiting approval)” line from
`b.pending.labour`, while the approved total and the dashboard include paint.
On a paint-rated project the excluded figure was lower than the money the
client still owed. The line now prints `b.pending.total`.

### §109 — A day's crew could not be cleared

The work-log crew picker fell back to the stored crew whenever its current
value was blank: `const current = crewEl.value || stored`. Choosing the blank
“— select crew —” option therefore re-selected the old painter on the next
render, so a day could never be unassigned. Once the picker has options, its
value is now authoritative even when it is empty.

### §110 — A stored object in a day's measurements rendered `NaN sq ft`

`cleanEntry()` only coerced text fields. A hand-edited `w`, `h` or `sqft` that
was an object/array reached `num()` and then the day total as `NaN` (or
`[object Object] × … ft`). The three numeric fields are now parsed and clamped
to a finite non-negative number at the boundary, and `saveDay()`/`addEntry()`
refuse a missing date or a non-object entry instead of writing it.

### §111 — A malformed measurement point produced `NaN sq ft`

`polygonArea()` multiplied whatever the stored/drawn point array contained, so
a `null`, `"oops"` or object coordinate turned the shoelace sum into `NaN`,
which the work log then displayed. A `validPoint()` guard now rejects anything
that is not two finite numbers (numeric strings accepted), the area returns `0`
instead of `NaN`, and `homographyFromQuad()`/`applyH()` refuse malformed
corners rather than building a singular transform. Two new checks in
`tests/measure.test.js` pin this.

### §112 — A gallery upload could hang forever when the canvas had no 2D context

`gallery.js` `downscaleFile()` called `c.getContext('2d').drawImage(...)` inside
the image's async `onload`. The surrounding `try/catch` could not catch that
callback, so if the browser refused a 2D context the callback was never invoked
and the upload spinner never finished. It now checks the context and calls back
with `''` so the UI shows its normal “could not read that image” message.

### §113 — A missing 2D context crashed the measurement/photo editors

`PPMeasure.createEditor()` and `PPPhoto.createEditor()` assumed
`canvas.getContext('2d')` returned an object. A tainted or unsupported canvas
returned `null`, and the first draw threw, aborting the page script. Both now
return `null` from `createEditor()`, which their callers already treat as
“fall back to manual entry” / “hide the studio”.

### §114 — Removing a member left their gallery photos orphaned

`Team.remove()` deletes the member's gallery photos through
`window.PPGallery.removeAll()`, but `admin.html` never loaded `js/gallery.js`.
The guard silently skipped the cleanup, leaving photos keyed to an id that no
longer exists — invisible and undeletable. The admin page now loads the gallery
module before the admin script.

### §115 — Removing a member left their login active

The profile page removed the roster entry but did not touch the linked account.
The person disappeared from the public team page yet could still sign in, and
their account remained `active`. Removal now suspends the linked account first
when the signed-in lead may manage it; if that fails the member is kept rather
than orphaned, and if the roster write then fails the account is restored to its
previous status.

### §116 — A refused account role change left the roster advertising it

The profile role control wrote the roster role first, then asked the account
engine to match it. When the account engine refused (for example, the last
active Admin cannot be demoted), the page showed an error but the public roster
kept the new role — the display layer and the authorisation layer disagreed.
The roster write is now rolled back to the previous role when the account write
fails.

### §117 — Admin portfolio saves reported success when storage was blocked

`js/script.js` `store.set()`/`store.del()` swallowed every exception and the
portfolio handlers re-rendered regardless, so a full or blocked `localStorage`
looked like a successful save until reload. The helpers now return whether the
write landed, and add/edit/delete/clear-all show a storage error instead of
resetting the form and redrawing a list that was never persisted.

### §118 — Team/profile reset buttons ignored a failed write

“Restore the default roster” deleted the roster key and “Reset the Head
profile” saved the defaults without checking the result. On a blocked store the
page showed the old data as if the reset had happened. Both now check the
storage result and alert instead of redrawing.

### §119 — A roster member with no usable id linked to the founder's profile

`Team.read()` kept a member whose `id` was an object or an empty string.
Profile links built from that id resolved to `painter-profile.html?id=` (or
`?id=[object Object]`), which the profile page treats as “no id” and renders
the founder's static profile. Such members are now dropped at the store
boundary; numeric ids are normalised to strings, and `Team.save()` refuses a
non-object member or a non-string id instead of writing one.

### §120 — The assistant crashed on a stored object role

`roleOf()` called `.charAt()` on `m.role`. A hand-edited roster with
`role: {}` threw inside the bot's answer builder and killed the reply. It now
coerces the role through `txt()` and falls back to “Painter”.

### §121 — The assistant printed `[object Object]` for a stored contact field

The fallback contact block used `head.phone || …`; an object phone/email/address
is truthy, so the bot printed `[object Object]` in a reply. Those four fields
now go through `txt()` before the default is chosen, and the bot's member,
portfolio, project and day lists drop non-object rows rather than reading
properties off a scalar.

### §122 — Clearing the Color Studio coverage input produced `rgb(NaN, …)`

An empty `<input type="number">` gives `NaN`; `setCoverage()` assigned it
directly, so the blend maths painted invalid CSS colours and the label read
`NaN%`. The value is now parsed, clamped to 0–100, written back to the input and
the label. A corrupt persisted `areas` entry is also coerced (finite sizes,
real boolean include flag), so a hand-edited `pp_studio` cannot render
`[object Object] × … ft`.

### §123 — A gallery/review write with no storage backend claimed success

`gallery.js` and `reviews.js` `writeRaw()` started with `let ok = true` and
only set it false if `setItem` threw. When no storage backend was available at
all (`backing()` returned `null`) nothing was written yet the caller saw
success. Both now start from `!!s`, so the existing “could not save” paths
surface the failure.

**Verified.**
- `node tests/measure.test.js` — **18 checks** (2 new: malformed point is 0,
  malformed calibration corner is refused).
- `node tests/auth.test.js` — 47 checks; `node tests/gallery.test.js` — 33;
  `node tests/erp.test.js` — 84; `node tests/reviews.test.js` — 17;
  `node tests/passcode.test.js` — 14; `node tests/smart-bot.test.mjs` — all
  pass.
- `bash tests/run-all-headless.sh 8170` — **ALL BROWSER CHECKS PASSED**
  (profile, admin, auth, ERP, work log, gallery, Color Studio, portfolio,
  reviews, contact, page sweep, visitor exposure, hidden-attribute audit and
  corrupt-store sweep).

## Nineteenth pass — 2026-11-22 (money invariants, hostile keys & stale photo)

The user asked for another full pass: the profile system must expose the
details a painter actually needs, every remaining bug class must be fixed, and
the work must be documented and merged to `main`. This pass re-audited the
storage boundaries and the money path, then fixed the twelve concrete defects
below.

### §124 — An invoice could name a day the caller chose, not the day it billed

`addBill()` derived the unbilled dates, then let `entry.dates` override them:

```js
const derived = bucketDays(project, d).unbilled.map((r) => String(r.date));
const dates = (entry && Array.isArray(entry.dates)) ? entry.dates.map(String) : derived;
```

A caller could pass `dates: ['1999-01-01']`. The real approved measurement then
stayed in `unbilled` forever while the invoice marked a nonexistent day as paid.
That breaks the "approved work is billed once" invariant from the outside, even
though the Billing button happens to pass the right list. `addBill()` now uses
only the derived list. The UI may still pass its lines; the engine ignores them.
A regression test pins the old wrong-list input.

### §125 — Rejected and open dashboard money dropped the paint

`overview()` added paint to `pendingTotal` but only labour to `rejectedLabour`
and `openLabour`; the dashboard then printed those labour-only figures next to
paint-inclusive project rows. Rejected and open work now carry
`rejectedPaintCost` / `rejectedTotal` and `openPaintCost` / `openTotal`, and the
dashboard uses the totals. A test checks both figures against the same
litres × paint-rate maths as the invoice.

### §126 — The "awaiting approval" note quoted labour only

The Billing tab printed `E.money(b.pending.labour)` while the total beside it
included paint. It now prints `b.pending.total`, so the warning and the invoice
agree about what is waiting for approval.

### §127 — A `__proto__` key could walk the prototype chain

Stored maps are keyed by dates and project/member ids. `JSON.parse` can produce
an own `"__proto__"` key, and `map['__proto__'] = value` on a plain object
mutates the prototype instead of adding a row. `erp.js` now uses null-prototype
maps for `approvals` and `bills`, skips `__proto__`/`constructor`/`prototype`
keys in `read()` and `readWorkLog()`, and refuses to create an invoice under an
unsafe project id. `gallery.js` does the same for its per-member map and
`slot()` defines an own property rather than assigning. Regression tests prove
`Object.prototype` stays clean and that a hostile stored date is dropped.

### §128 — Reopening a day could leave a stale ERP approval behind

`PPWorkLog.reopenDay()` saved the day as open, then called
`PPERP.clearApproval()` and ignored its result. If the ERP write failed (storage
full/blocked), the day was open while the old sign-off survived; resubmitting it
unchanged made the old approval bill again. The approval is now withdrawn
**before** the open day is saved, and a failed withdrawal aborts the reopen. A
day with no approval does not touch the ERP store, so an ordinary reopen still
works when only the ERP store is unavailable.

### §129 — A failed phantom-day cleanup was silent

When the crew typed then cleared a project, `persistDayMeta()` called
`PPWorkLog.removeDay()` but never checked the result. A blocked/full store left
the `0 sq ft` phantom day in history while the UI implied it was gone. The
failure is now surfaced through the page's hint line.

### §130 — Clearing a photo URL left the old photo pending

On the profile editor, the gallery form and the work-log entry form, the URL
input only acted when non-empty. Selecting a photo, then clearing the URL,
still left the old data-URL in `pendingProfilePhoto` / `pendingPhoto` /
`photoData`, so the next Save or Add attached a photo the user had removed. All
three inputs now clear the pending photo when the URL is emptied and no file is
selected.

### §131 — A rating badge could crash the whole reviews widget

`renderWidget()` built a CSS selector from an encoded subject key:
`el.querySelector('#rv-project-a%20b')`. A key with spaces or punctuation makes
that an invalid selector and `querySelector` throws, aborting the render of the
entire widget (and every later widget on the page). The anchor check now uses
`document.getElementById(anchorId)`, which is literal.

### §132 — An all-invalid roster rendered an empty site

`PPTeam.read()` dropped malformed members and members with no usable id, but
returned `[]` when every stored row was invalid. The team page, every profile
link and the admin roster then had no data at all. `read()` now seeds the
default roster (and re-writes it) when the filtered list is empty, exactly as a
first visit does.

### §133 — Admin profile save/reset crashed with no Head

The Head profile form and Reset button did `const head = ...; head.id` without a
null check. A corrupt/empty roster made that throw inside the submit handler.
Both paths now show an honest "restore the default roster" message instead.

### §134 — The assistant printed `[object Object]` for a stored contact field

`smart-bot.js` `contact()` trusted `PPTeam.ownerDefaults()` / the first member
verbatim. An object phone/email/address/note is truthy, so the reply printed
`[object Object]`. Every field is now coerced through `txt()` with the company
defaults as a fallback.

### §135 — A refused Supabase password change reported success

`sbChangePassword()` awaited the `/auth/v1/user` PUT but never checked
`res.ok`. `fetch()` resolves on HTTP 4xx/5xx, so a refused password update
returned `{ ok: true }` while the old password stayed in force. The response is
now checked and a failure returns the normal wrong-password error path.

**Verified.**
- `node tests/erp.test.js` — **87 checks** (new: derived invoice dates;
  paint-inclusive rejected/open totals; hostile `__proto__` keys).
- `node tests/gallery.test.js` — **34 checks** (new: `__proto__` member slot).
- `node tests/auth.test.js` — 47; `node tests/supabase-auth.test.js` — 10
  (new: a refused Supabase password change is not success);
  `node tests/reviews.test.js` — 17; `node tests/measure.test.js` — 18;
  `node tests/photo-studio.test.js` — 50; `node tests/passcode.test.js` — 14;
  `node tests/exposure.test.js` — 17; `node tests/smart-bot.test.mjs` — all
  pass.
- `bash tests/run-all-headless.sh 8170` — **ALL BROWSER CHECKS PASSED**
  (profile, admin, auth, ERP, work log, gallery, Color Studio, portfolio,
  reviews, contact, page sweep, visitor exposure, hidden-attribute audit and
  corrupt-store sweep).
- `sw.js` cache bumped to `painter-plus-v42` so returning visitors get the
  changed modules.


### §136 — Color Studio browser self-test can exit without publishing its result

The full browser suite repeatedly reached the Color Studio self-test but did not find its expected `<pre id="cs-selftest">` output. This is a test-harness completion/diagnostic failure; it does **not** by itself prove that the Color Studio UI or all its features are broken. The earlier mitigation removed the live room-intelligence module from the deterministic test fixture and raised Chromium's virtual-time budget from 15 to 60 seconds, but CI Run #158 reproduced the missing-output symptom. A fallback diagnostic was added to the fixture: if the test has not emitted its result after the page load, it records captured JavaScript errors and loaded script URLs in the same result element. This should expose whether the test script failed to load, threw during initialization, or failed to complete.

**Status at this commit:** investigation in progress; do not merge PR #43 until the new CI run reports the diagnostic and the full browser suite passes. The six-brand starter catalogue currently contains 118 curated entries: Asian Paints 12, Berger 25, Dulux 12, Indigo 35, Nerolac 26 and Birla Opus 8. This is not a complete manufacturer catalogue import.
