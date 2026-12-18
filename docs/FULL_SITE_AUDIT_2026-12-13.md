# Painter Plus Website — Full-Site Bug Audit

**Audit date:** 2026-12-13  
**Repository:** `gahonsh-blip/painter-plus-website`  
**Audited branch:** `main`  
**Baseline commit:** `f3e91f4e68e6d3e2c0b59eea68ab03978602889b`  
**Status:** Phase 1 source findings recorded; full runtime verification and remediation remain open.

> This register distinguishes verified source/configuration facts from runtime checks that have not yet been executed. A source-level limitation is not automatically described as a software defect. No item is marked fixed until a regression test and the relevant verification pass.

## 1. Scope and inventory

The repository tree at the baseline commit contains 16 HTML pages, 19 application JavaScript modules, one main stylesheet, a service worker, a web app manifest, deployment configuration, 10 Node test files and 15 shell test runners.

Pages in scope:

- `index.html`, `about.html`, `services.html`, `portfolio.html`
- `contact.html`, `team.html`, `gallery.html`, `painter-profile.html`
- `login.html`, `admin.html`, `worklog.html`, `erp.html`
- `color-studio.html`, `privacy.html`, `terms.html`, `offline.html`

Application modules in scope:

- `accounts-page.js`, `auth-config.js`, `auth.js`, `color-studio.js`
- `erp-page.js`, `erp.js`, `gallery-page.js`, `gallery.js`
- `login-page.js`, `measure.js`, `photo-studio.js`, `profile-page.js`
- `reviews-page.js`, `reviews.js`, `script.js`, `smart-bot.js`
- `team-page.js`, `team.js`, `worklog.js`

Additional scope: `css/style.css`, `sw.js`, `manifest.json`, `_headers`, `robots.txt`, `sitemap.xml`, contact and privacy integrations, test harnesses and GitHub Pages workflow.

## 2. Per-page live verification

All 16 routes returned HTTP 200 in the live fetch. The status below describes what was actually visible in the deployed page content, not a claim that every external integration works.

| Page | Live result / page-specific note |
|---|---|
| `index.html` | Homepage rendered. Contains Unsplash-hosted portfolio imagery, 10+ years / hundreds of clients / 100% satisfaction claims and named testimonials that need owner verification (PPW-010). |
| `about.html` | About, mission, vision and values content rendered; no runtime failure surfaced in the full browser sweep. |
| `services.html` | Interior, exterior, putty/primer, texture, waterproofing and warranty service content rendered. Warranty claim needs owner confirmation (PPW-010). |
| `portfolio.html` | Eight project cards rendered with named locations, years and finishes; images are Unsplash stock images, not verified original job photos (PPW-010). |
| `contact.html` | Form and phone/email/WhatsApp contact details rendered. Formspree delivery was not submitted or verified (PPW-005). |
| `team.html` | Only one Head member appears; Owner, Supervisor, Painter and Helper counts are zero (PPW-011). |
| `gallery.html` | Empty gallery state: no work photos visible (PPW-011). |
| `painter-profile.html` | Gahonsh Head profile rendered; rating currently shows no reviews. Verify profile and experience claims with the owner. |
| `login.html` | HTTP 200, `noindex,nofollow`; account interface is served publicly and depends on the configured local provider (PPW-001, PPW-009). |
| `admin.html` | HTTP 200, `noindex,nofollow`; page explicitly says data is saved in this browser and shows a client-side passcode gate (PPW-002, PPW-003, PPW-009). |
| `worklog.html` | HTTP 200, `noindex,nofollow`; crew passcode gate is client-side and work entries use browser-local storage (PPW-002, PPW-003, PPW-009). |
| `erp.html` | HTTP 200, `noindex,nofollow`; local Owner/Head gate, project approvals and invoice UI rendered; customer receipts/advance tracking is absent (PPW-009, PPW-012). |
| `color-studio.html` | Live demo room and paint estimate rendered; browser self-tests cover scene switching, surface selection, colour scheme and quote parameter generation. |
| `privacy.html` | Live text says no third-party sharing, which conflicts with the Formspree form processor (PPW-006). |
| `terms.html` | Live terms state 50% advance and 50% on completion; the ERP has no customer payment ledger (PPW-012). |
| `offline.html` | HTTP 200 and fallback text rendered; actual disconnected-device behavior still needs a real offline test. |

### Module-by-module review matrix

| JavaScript module | Main responsibility inspected | Test/evidence and current outcome |
|---|---|---|
| `auth-config.js` | Provider selection, Supabase URL/key and password policy | Default is local; Supabase URL/key are empty (PPW-001). |
| `auth.js` | Registration, login, PBKDF2 password hashing, sessions, roles, permissions and recovery | Passwords use salted PBKDF2-SHA256; 47 auth tests and 10 Supabase-auth tests are present and passed. Local accounts/roles still live in browser storage; roles are admin/head/painter only (PPW-001, PPW-013). |
| `accounts-page.js` | Admin account list, approvals, suspension, roles, edit rights, password reset and recovery codes | Covered by auth/admin browser tests. UI authorization is not a substitute for backend enforcement in local mode (PPW-001). |
| `login-page.js` | Login, registration, recovery and password-change forms | Registration creates a pending painter account; no client account selection exists (PPW-013). |
| `team.js` | Roster roles, team session and Owner/Head passcode gate | Passcode digest and unlock methods are shipped client-side; 14 passcode tests are present and passed (PPW-002). |
| `team-page.js` | Public roster cards, role filters, profile links and work/rating summaries | Browser team self-test passed. Live roster currently shows one Head and no other crew members (PPW-011). |
| `worklog.js` | Daily work entries, photos, measurement rows, day submission and storage | Browser worklog self-tests passed; data is localStorage-backed and not centrally synchronized (PPW-003). |
| `measure.js` | Photo scale calibration, geometry and square-foot calculation | 18 measurement unit checks passed; live real-device calibration still requires field testing. |
| `erp.js` | Project data, approval buckets, bill totals, invoice IDs and billed-date tracking | 87 ERP unit checks passed. Approval-only billing and duplicate invoice protections are covered; storage is local and there is no customer payment/advance ledger (PPW-003, PPW-012). |
| `erp-page.js` | ERP dashboard, project editor, approval, billing and reports UI | Browser ERP/worklog-to-ERP tests passed; Owner/Head gate remains client-side (PPW-002, PPW-009). |
| `photo-studio.js` | Photo recolouring, finish/texture controls and material estimates | 50 photo-studio unit checks passed; browser paint/photo checks passed. |
| `color-studio.js` | Room scenes, surfaces, colours, lighting, area totals and quote parameters | Color Studio browser self-test passed; live demo and estimate rendered. |
| `gallery.js` | Work-photo records, storage normalization and worklog-derived painter stats | 34 gallery unit checks passed; records remain browser-local. |
| `gallery-page.js` | Public gallery filters, project selector and lightbox | Browser gallery self-test passed; live gallery is empty (PPW-011). |
| `profile-page.js` | Painter profile, skills, projects, visibility and reviews display | Browser profile self-test passed; live default profile shows no ratings yet. |
| `reviews.js` | Rating/review CRUD, moderation and eligibility checks | 17 review unit checks passed. Engine requires an active signed-in account; there is no client role in the auth system (PPW-013). |
| `reviews-page.js` | Review widgets, summaries, forms, subject anchors and hash navigation | Browser review self-test passed; public page currently has no submitted ratings. |
| `script.js` | Shared navigation, common UI, portfolio rendering, service-worker registration and page interactions | Portfolio injection and full-page browser sweeps passed; live marketing/portfolio claims still need owner authenticity verification (PPW-010). |
| `smart-bot.js` | Rule-based FAQ/intent matching, bilingual prompts and links | Smart Bot Node test passed; this is a local rule-based assistant, not a server-connected conversational AI service. |

**Coverage note:** The table records module responsibilities, key source findings and existing test coverage. A passing suite does not prove live third-party delivery, Supabase RLS, offline behavior on a disconnected physical device or exhaustive correctness of every possible input combination.

### PPW-016 — Team job roles and login account roles are separate, inconsistent catalogs

**Severity:** P1 — role/permission design and production access-control gap  
**Evidence:** `js/team.js` defines roster roles `owner`, `head`, `supervisor`, `painter`, `helper`; `js/auth.js` defines account roles `admin`, `head`, `painter`. `admin.html` exposes separate Team & Roles and Accounts & Access tabs. New team members and new login registrations both default to Painter. The profile role-save path partially maps Owner→Admin and Supervisor/Helper→Painter for linked accounts, but the Team & Roles path does not apply that mapping; it is not universal or server-enforced. The live roster audit showed one Head and zero actual Painter/Supervisor/Helper/Owner records.  
**Impact:** A person can have a job title in the roster and a different security role in the account system. The UI descriptions for Supervisor/Helper do not establish working permissions. This can lead to incorrect expectations about who can approve attendance, sign off quality, see wages, edit rates or manage projects.  
**Current capability:** Team dropdown options are Owner, Head, Supervisor, Painter and Helper. Account dropdown options are Admin, Head and Painter. Painter is present in both; registration creates a pending Painter account. Admin/Head/Painter account permissions are implemented in the local auth engine, while job-role capabilities for Supervisor/Painter/Helper are not yet granularly enforced.  
**Required action:** Approve one unified role/capability matrix; map each login to exactly one team member; define Owner/Admin, Head, Supervisor, Painter and Helper capabilities; then enforce all sensitive actions through a dedicated backend and RLS. Populate and verify real Painter records.  
**Verification:** Source inspection of `js/auth.js`, `js/team.js`, `js/accounts-page.js`, `js/login-page.js`, `login.html` and `admin.html`. Role dropdowns are confirmed in source; physical-device interaction and production backend enforcement remain unverified. See [ROLE_AND_CAPABILITY_CHECKLIST.md](./ROLE_AND_CAPABILITY_CHECKLIST.md).

## 3. Confirmed findings

### PPW-001 — Production authentication is not configured

**Severity:** P1 — production-readiness/security limitation  
**Evidence:** `js/auth-config.js` selects `provider: 'local'`; Supabase URL and publishable key are empty.  
**Impact:** Accounts are device/browser-local. This does not provide server-backed identity, cross-device sessions or server-enforced authorization.  
**Important qualification:** The source comments and `docs/AUTH.md` explicitly describe local mode as Demo / small-crew only. This is a documented deployment configuration limitation, not evidence that the provider silently misrepresents itself.  
**Required action:** Decide whether this site is intended for real multi-user business use. If yes, configure the Supabase provider and verify the deployed schema, RLS policies, recovery flow and negative authorization cases. Never put a service-role key in browser code. The connected Supabase account currently exposes a project named `freelancing` only; no dedicated Painter Plus project was identified. Do not reuse the Freelancing database for Painter Plus. A separate project must be selected/provisioned before production auth work.  
**Verification:** Configuration inspected; live Supabase connectivity and RLS verification not performed in this phase.

### PPW-002 — Team passcode gate is client-side, not server authorization

**Severity:** P1 — security limitation for real business data  
**Evidence:** `js/team.js` contains a shipped salted SHA-256 passcode digest and exposes browser-side team/session methods. Its own comments say a browser user can bypass the gate and brute-force a weak passcode.  
**Impact:** A user controlling their browser can alter JavaScript or local storage. A client-side gate cannot protect shared business records or enforce trusted roles.  
**Required action:** Move authorization for sensitive reads/writes to a trusted backend; enforce role checks server-side/RLS. Treat the current gate only as a casual UI barrier.  
**Verification:** Source inspected. A live hostile-browser bypass test remains pending.

### PPW-003 — Worklog and ERP records are stored in browser localStorage

**Severity:** P1 — data integrity/availability limitation  
**Evidence:** `js/worklog.js` and `js/erp.js` use browser storage for worklog, project, approval and bill data.  
**Impact:** Data is not centrally synchronized between devices/users; browser data can be cleared or edited by the user; there is no central authoritative ledger in this configuration.  
**Required action:** For multi-user/production use, persist records in a backend with authenticated ownership, RLS, audit history, backup/restore and conflict-safe updates. Add export/recovery safeguards for the current local mode.  
**Verification:** Storage implementation inspected; multi-device and storage-quota behavior not exercised in this phase.

### PPW-004 — Repository security headers are not proven active on GitHub Pages

**Severity:** P2 — deployment hardening  
**Evidence:** The repository contains a Cloudflare-style `_headers` file, while the checked-in workflow deploys to GitHub Pages.  
**Impact:** The presence of this file in the repository does not establish that GitHub Pages sends these response headers. The configured CSP also includes broad `https:` sources and `unsafe-inline`.  
**Required action:** Verify actual production response headers. Configure supported headers through a hosting layer that applies them, or document the GitHub Pages limitation. Tighten CSP only after enumerating required scripts, styles, images and API endpoints.  
**Verification:** Configuration/hosting mismatch identified from source. Live response-header inspection remains pending.

### PPW-005 — Contact form sends personal data to an external Formspree endpoint

**Severity:** P2 — integration/privacy verification  
**Evidence:** `contact.html` posts name, phone, email and message to `https://formspree.io/f/xeebvvko`.  
**Impact:** Contact submissions are processed by a third-party service. The source does not prove that the endpoint belongs to the current operator or that delivery reaches the intended inbox.  
**Required action:** Confirm endpoint ownership and destination in the Formspree account; perform a controlled submission and verify delivery, spam handling and failure behavior. Do not claim successful delivery until verified.  
**Verification:** Form action inspected; no live submission sent.

### PPW-006 — Privacy Policy does not adequately describe the observed third-party form processing

**Severity:** P2 — privacy/compliance content gap  
**Evidence:** `privacy.html` says personal information is not shared with third parties, while the contact form submits data to Formspree. The policy also omits clear detail about local browser account/worklog storage, retention, deletion and user choices.  
**Impact:** Visitors may receive an incomplete or misleading explanation of how form data is processed.  
**Fix merged:** PR [#21](https://github.com/gahonsh-blip/painter-plus-website/pull/21), commit `28276e03ff4454ccd382df788e37886b577d04d3`. The policy now discloses that the contact form sends the submitted name, phone, email and message to Formspree, and explains browser-local account/worklog storage and the access/correction/deletion contact path.  
**Live verification:** Deployment run [49074583670](https://github.com/gahonsh-blip/painter-plus-website/actions/runs/49074583670) succeeded; live `privacy.html` returned HTTP 200 and contained the updated disclosure.  
**Still required:** Owner must confirm the Formspree account and retention period and obtain jurisdiction-specific legal review before treating the policy as final.

### PPW-007 — Existing deployment workflow does not run the test suite as a deployment gate

**Severity:** P1 — release quality gap  
**Evidence:** `.github/workflows/static.yml` checks out files, stages public assets and deploys Pages; it has no test job or `needs` dependency on tests.  
**Impact:** A successful Pages deployment only proves that the deploy action completed; it does not prove that unit tests, browser self-tests or page sweeps passed.  
**Remediation status:** Merged in PR [#20](https://github.com/gahonsh-blip/painter-plus-website/pull/20), commit `cbde9e6a17b151c02c60f3477e6c250fa1ddbbd2`. Pages deployment now depends on the quality job; pull requests run QA without deploying. The job is pinned to Ubuntu 24.04 because the initial ubuntu-latest runner resolved to Ubuntu 26.04, which Playwright 1.57.0 did not support.  
**Verification:** PR runs [49073753768](https://github.com/gahonsh-blip/painter-plus-website/actions/runs/49073753768) and main deployment run [49073838588](https://github.com/gahonsh-blip/painter-plus-website/actions/runs/49073838588) passed. Repository branch protection should still be configured to require this check; the GitHub API did not grant permission to inspect or change that setting.

### PPW-008 — README incorrectly reports that existing PWA icons are missing

**Severity:** P3 — documentation accuracy  
**Evidence:** `manifest.json` references `./images/icon-192.png`, `./images/icon-512.png` and `./images/icon-maskable-512.png`; all three files exist in the repository tree. The README's PWA section still claimed that the first two files did not exist.  
**Impact:** Operators may waste time attempting to add assets that are already present, and the setup guide contradicts the actual project state.  
**Fix merged:** PR [#21](https://github.com/gahonsh-blip/painter-plus-website/pull/21), commit `28276e03ff4454ccd382df788e37886b577d04d3`, corrected the README to list the three existing icon assets.  
**Verification:** Manifest references and repository tree compared; all three paths resolve. Main deployment run [49074583670](https://github.com/gahonsh-blip/painter-plus-website/actions/runs/49074583670) succeeded.

### PPW-009 — Staff routes are publicly served; noindex is not access control

**Severity:** P1 — security boundary limitation  
**Evidence:** Live fetches of `admin.html`, `worklog.html` and `erp.html` all returned HTTP 200. Their metadata includes `robots: noindex, nofollow`, and their visible UI relies on the Owner/Head client-side passcode prompt.  
**Impact:** Search-engine exclusion does not prevent a visitor from requesting these routes or downloading their client-side JavaScript. The passcode prompt is not a trusted authorization boundary. This compounds PPW-002 and PPW-003.  
**Required action:** Keep sensitive business data off static public assets. Enforce all sensitive reads/writes in a backend with authenticated identity and server-side role/RLS checks. `noindex` may remain as an indexing preference but must never be treated as security.  
**Verification:** All three live routes fetched successfully with HTTP 200; server-side authorization was not available to verify.

### PPW-010 — Portfolio and marketing claims require owner authenticity verification

**Severity:** P2 — content/trust risk (owner confirmation required)  
**Evidence:** The live portfolio shows eight named projects with specific locations, years and finish descriptions, but its project images are Unsplash-hosted stock images. The homepage also states `10+ Years`, `hundreds of clients`, `100% Satisfaction` and displays named testimonials.  
**Impact:** If these are illustrative examples rather than documented Painter Plus jobs and verified customer feedback, visitors may reasonably interpret them as real project evidence and customer endorsements.  
**Required action:** Owner to confirm every project, location, year, warranty and testimonial. Replace stock photos with approved real project photos, or clearly label the entries as illustrative examples. Do not silently invent evidence or rewrite claims without owner confirmation.  
**Verification:** Live public content inspected; authenticity cannot be established from repository or public-page source alone.

### PPW-011 — Public Team and Gallery currently show almost no crew/work evidence

**Severity:** P2 — business-content readiness  
**Evidence:** Live `team.html` shows one Head member and zero members for Owner, Supervisor, Painter and Helper roles. Live `gallery.html` states that no work photos have been added yet.  
**Impact:** Public claims about an active in-house crew and painter-submitted work evidence are not currently supported by visible roster/gallery content. This may be expected for an early launch, but it weakens the trust journey for new customers.  
**Required action:** Confirm the actual roster and publish approved profiles/work photos with consent. If the site is intentionally in demo mode, label the sections accordingly rather than implying populated production evidence.  
**Verification:** Live page content fetched; no roster or gallery records were visible in the production browser context.

### PPW-012 — ERP generates invoices but has no customer payment/advance ledger

**Severity:** P2 — financial workflow gap  
**Evidence:** Live `terms.html` specifies 50% advance and 50% on completion. In `js/erp.js`, `addBill()` stores invoice number, date, note, total amount, area, paint/labour amounts and covered work dates; there is no payment/receipt collection, amount-paid, payment-method, payment-date or outstanding-balance field. The ERP page exposes bill generation/recording but no payment-entry workflow.  
**Impact:** The system can record that work was invoiced, but cannot reliably reconcile the promised advance, partial receipts, final settlement or remaining customer balance. An invoice being recorded is not proof it was paid.  
**Required action:** Confirm whether payment tracking is in scope. If yes, add a separate payment ledger with partial receipts, dates, methods/reference, receipt numbers, outstanding balance and audit history; do not conflate invoice total with paid amount. If payment tracking is intentionally out of scope, revise the Terms/ERP description so the boundary is clear.  
**Verification:** Compared live Terms content with ERP data shape and UI source; no payment-ledger fields or payment-entry workflow found.

### PPW-013 — Client reviews are advertised, but registration only creates painter accounts

**Severity:** P2 — customer feedback workflow gap  
**Evidence:** The live homepage invites both team and clients to add ratings. `js/reviews.js` comments that client accounts can rate/review, but `js/auth.js` defines only `admin`, `head` and `painter` roles. The registration form in `login.html` has no account-type choice and says new accounts are pending Admin/Head approval; account creation defaults to `painter`.  
**Impact:** A customer cannot create a distinct client account through the current registration flow. The review engine accepts active signed-in accounts, but the available account journey is a crew/painter journey, not a customer journey.  
**Required action:** Decide whether customers should be able to register and review. If yes, add a least-privilege `client` account type and explicit customer registration/approval rules, with tests proving clients can submit reviews but cannot access crew/admin/worklog/ERP functions. If not, change public copy and module comments so they do not promise client reviews.  
**Verification:** Compared live homepage copy, `auth.js` role whitelist, `login.html` registration form and reviews engine. No client role or client registration path found.

### PPW-014 — Service-worker cache version was not changing with deployed assets

**Severity:** P2 — stale-content/PWA reliability  
**Evidence:** `sw.js` used the fixed cache name `painter-plus-v42` and its fetch handler returned cached responses before attempting the network. The Pages workflow copied `sw.js` unchanged on each deployment. A deploy that changed HTML/JS/CSS but not `sw.js` did not force existing installed clients to install a new worker/cache.  
**Impact:** Existing PWA users could continue seeing old cached pages or scripts after a successful deployment, even though a fresh visitor received the new files. The recent privacy-page update was exposed to this risk.  
**Fix merged:** PR [#23](https://github.com/gahonsh-blip/painter-plus-website/pull/23), commit `e5684e81f327c6475b23ce17ba062a7821686c00`. The source cache marker is v43, the deploy workflow stamps the deployed `_site/sw.js` with the exact main commit SHA on every Pages deployment, and static integrity CI verifies the source marker, precache asset paths and deployment stamping.  
**Verification:** Main run [49075085130](https://github.com/gahonsh-blip/painter-plus-website/actions/runs/49075085130) passed the full quality suite and Pages deployment. The live `sw.js` returned HTTP 200 and contained the deployed commit SHA. After the later PR #24 deployment, run [49075491196](https://github.com/gahonsh-blip/painter-plus-website/actions/runs/49075491196) also passed and the live cache name was `painter-plus-b2be59284bb21bfd5c3df91c4887dae48d6630b4`. A physical-device offline/upgrade test remains required.

### PPW-015 — GitHub Actions still used deprecated Node 20 action runtimes

**Severity:** P3 — CI maintenance/reliability  
**Evidence:** The successful main CI run emitted GitHub runner deprecation warnings for `actions/checkout@v4`, `actions/setup-node@v4` and `actions/setup-python@v5`, which target Node 20 and are being forced to run on Node 24.  
**Impact:** The workflow currently passes, but it relies on a compatibility bridge that may be removed in a future runner update.  
**Fix merged:** PR [#24](https://github.com/gahonsh-blip/painter-plus-website/pull/24) upgraded to `actions/checkout@v5`, `actions/setup-node@v5` and `actions/setup-python@v6`, which use the supported Node 24 runtime.  
**Verification:** PR run [49075394446](https://github.com/gahonsh-blip/painter-plus-website/actions/runs/49075394446) passed; its logs no longer contain the Node 20 deprecation warning. A separate `punycode` dependency deprecation warning remains in runner cleanup and has not been traced to application code.


## 4. Live production and static integrity checks

- Firecrawl fetched all 16 repository HTML routes; all 16 completed with HTTP 200 and no scrape failures.
- The public-site map discovered 11 indexable routes. Staff/application routes are marked `noindex, nofollow`; they are still directly requestable.
- A source-level HTML integrity sweep across all 16 pages and 103 tracked files found zero missing local `href`/`src` references, zero broken local anchors, zero duplicate IDs and zero `img` elements missing `alt`.
- The homepage rendered its expected headline, service sections, portfolio links, reviews panel and assistant shell. This is a content fetch, not a manual visual inspection on multiple physical devices.
- External Formspree delivery, actual response security headers, offline behavior on a disconnected device and live Supabase/RLS behavior remain unverified.

## 5. Existing test coverage discovered

Node test files:

- `tests/auth.test.js`
- `tests/erp.test.js`
- `tests/exposure.test.js`
- `tests/gallery.test.js`
- `tests/measure.test.js`
- `tests/passcode.test.js`
- `tests/photo-studio.test.js`
- `tests/reviews.test.js`
- `tests/smart-bot.test.mjs`
- `tests/supabase-auth.test.js`

Shell runners (15):

- `run-admin-selftest.sh`, `run-all-headless.sh`, `run-auth-selftest.sh`
- `run-corrupt-sweep.sh`, `run-cs-selftest.sh`, `run-erp-selftest.sh`
- `run-gallery-selftest.sh`, `run-page-sweep.sh`, `run-pmp-selftest.sh`
- `run-portfolio-selftest.sh`, `run-profile-selftest.sh`, `run-reviews-selftest.sh`
- `run-team-selftest.sh`, `run-wl-erp-selftest.sh`, `run-wl-selftest.sh`

The combined headless runner includes Node suites plus browser checks for worklog, ERP, worklog-to-ERP, team, gallery, profile, auth/RBAC, admin, paint/photo, color studio, UI, portfolio injection, reviews, contact prefill, corrupt storage, hidden elements, visitor exposure and full-page error sweep.  

**Executed on the PR merge tree:** run [49073636255](https://github.com/gahonsh-blip/painter-plus-website/actions/runs/49073636255) completed successfully. Nine Node suites reported 294 assertions passed and 0 failed; the Smart Bot Node suite also exited successfully. All 18 browser self-test/sweep stages completed, ending with `ALL BROWSER CHECKS PASSED`. This is a CI run on the PR tree, not a production/live-service verification.

## 6. Items requiring runtime/code-path verification

The following areas remain open and must not be reported as clean until executed and inspected:

1. All 16 pages: internal links, script/style/image references, forms, navigation, accessibility basics, responsive layout and browser console errors.
2. All 19 application modules: untrusted input handling, DOM sinks (including every dynamic `innerHTML` path), storage failure paths, async errors and authorization boundaries.
3. ERP financial flow: worklog submission, approval/rejection, project association, labour/material totals, invoice generation, duplicate submissions, repeated approvals and malformed stored records.
4. Measurement and Color Studio: calibration geometry, invalid points, perspective calculations, zero/negative/large inputs and material estimates.
5. Authentication and account management: anonymous access, role escalation, account status, privacy, recovery, session invalidation and Supabase RLS negative tests.
6. PWA: install, cache versioning, missing assets, offline navigation, stale script behavior and service-worker isolation.
7. Production integrations: Formspree delivery and actual HTTP security headers.
8. Current-main test execution and production smoke tests after any merge.

## 7. Release/merge policy

- Reproduce each defect and record a minimal regression test.
- Record exact file/function, root cause, severity and impact.
- Fix only on an audit branch; do not commit directly to `main`.
- Run all affected Node/browser suites and the full headless suite.
- Update this register with fix commit, test evidence and PR link.
- Merge only when the PR is mergeable and all required checks pass.
- Verify the deployed Pages build and critical flows after merge.
- Do not claim a third-party integration, Supabase RLS, real email delivery or production security is verified without access to the relevant live service and a successful test.

## 9. Consolidated current status

**Current Main commit:** `b2be59284bb21bfd5c3df91c4887dae48d6630b4`  
**Latest Main quality + deployment:** [run 49075491196](https://github.com/gahonsh-blip/painter-plus-website/actions/runs/49075491196) — success.  
**Audit register:** 16 tracked findings (PPW-001 through PPW-016).

- **4 code/configuration fixes merged and deployment-verified:** PPW-007 (QA gate before Pages deploy), PPW-008 (stale PWA icon note), PPW-014 (per-deploy service-worker cache stamp), PPW-015 (Node 24-compatible GitHub Actions).
- **1 finding partially remediated:** PPW-006 (Formspree and local storage disclosure added; owner retention confirmation and legal review remain).
- **11 findings remain open or require owner decisions:** PPW-001 through PPW-005, PPW-009 through PPW-013 and PPW-016.

**Verified evidence:** The latest Main CI run passed the static integrity check and complete Node/Chromium suite. Nine Node suites reported 294 assertions passed with zero failures; the Smart Bot suite also passed. All 18 browser self-test/sweep stages ended with `ALL BROWSER CHECKS PASSED`. The 16 live HTML routes were fetched successfully with HTTP 200. The latest live `sw.js` returned HTTP 200 and its cache name contained the current Main commit SHA.

### Remaining production blockers / owner decisions

1. **Dedicated backend:** The connected Supabase account exposes only the `freelancing` project. Do not reuse that database for Painter Plus. A separate Painter Plus project, server-side authentication and RLS policies are required before this can be a secure multi-user ERP.
2. **Authorization/data integrity:** Current team passcode and local roles are browser-side; worklog/ERP data is localStorage-backed. A backend migration and negative RLS/role-escalation tests remain necessary.
3. **Financial workflow:** Decide whether to add customer advance/partial-payment receipts and outstanding balances to ERP (PPW-012).
4. **Customer reviews:** Decide whether to add a least-privilege client account role or remove the promise that clients can submit reviews (PPW-013).\n5. **Role model:** Resolve the separate roster/account role catalogs and define Supervisor/Painter/Helper capabilities (PPW-016).
6. **Business content:** Owner must verify portfolio project claims, testimonials, actual crew roster and approve real project photos (PPW-010, PPW-011).
7. **External/hosting verification:** Confirm Formspree ownership and delivery, set a real data-retention period, and provide an effective response-header strategy for the chosen host (PPW-004, PPW-005, PPW-006).
8. **Device/release controls:** Test PWA offline install/upgrade on a physical Android device. Configure GitHub branch protection to require the QA check; the connected GitHub app lacks administration access to change that setting.

**Release decision:** The static website and repository regression suite are passing and the recent fixes are deployed. The site is still **not Production Verified as a secure, centralized, multi-user painter ERP** until the P1 backend/authorization gaps and owner decisions above are resolved. Do not market local browser storage or the client-side passcode as production security.

## 10. Phase 1 conclusion

The source, live-content and documentation findings above are recorded with their evidence and verification limits. The PR quality gate and full repository test suite have passed, and all 16 live HTML routes returned HTTP 200. However, the site is **not yet Production Verified** as a secure, centralized, multi-user painter ERP. The audit remains open for deeper per-function review, production configuration, external integration checks, remediation of P1/P2 findings, merge and live production smoke testing.
