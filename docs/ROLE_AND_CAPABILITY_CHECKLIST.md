# Painter Plus — Roles, Permissions & Capability Checklist

**Repository:** `gahonsh-blip/painter-plus-website`  
**Reviewed:** 13 December 2026  
**Purpose:** Record which Painter Plus role options exist, what the current code lets each role do, what is only a label/description, and what must be completed before real multi-user production use.

## 1. Direct answer: Is Painter included?

**Yes. Painter is present in both role lists.**

- In the Admin page's **Team & Roles** form, the roster role dropdown is populated from `PPTeam.ROLES`. It contains Owner, Head, Supervisor, Painter and Helper.
- In the **Accounts & Access** form, account roles come from `PPAuth.ROLES`. It contains Admin, Head and Painter.
- A new roster member defaults to `painter` in `js/team.js`.
- A new login registration defaults to the `painter` account role and starts in `pending` status, awaiting Admin/Head approval.
- The live roster audit previously found one Head and zero Painter, Helper, Supervisor or Owner members. Therefore **the Painter role option exists, but the live public roster has not yet demonstrated an actual Painter member**.

## 2. Two different role systems currently exist

This is important: the site has a *team/job role* and a separate *login/account role*. They are not the same list. A partial mapping exists in the profile role-save path for linked accounts, but it is not applied by the Team & Roles path and is not a universal or server-enforced mapping.

### A. Team & Roles — roster/job roles

| Role option | Description in source | What current code supports | What is not yet proven/implemented |
|---|---|---|---|
| Owner | Founder-owner; full control; can change roles | Listed as a manager role in the roster; can be selected in Team & Roles | The profile role-save path maps Owner to Admin for linked accounts, but Team & Roles does not apply this mapping; server-side owner permissions do not exist |
| Head | Runs crew day to day; may change roles | Listed as a manager/lead role; the roster preserves at least one Owner/Head | No backend-enforced authority; team data is local to the browser |
| Supervisor | Supervises site work, checks quality, signs off finished jobs | Role option and descriptive label exist | No verified dedicated supervisor workflow, site assignment permission, quality checklist/sign-off record or server-side approval permission |
| Painter | Applies paint, putty and finishes on site | Role option exists; new roster member defaults to Painter; profile supports skills, experience, projects, tools and availability | No verified central job assignment, attendance submission, wage visibility, task acceptance or approval permissions tied securely to this role |
| Helper | Assists with preparation and materials | Role option and descriptive label exist | No verified helper-specific work assignment, material issue/return or restricted data permissions |

### B. Accounts & Access — login/security roles

| Account role | Current source-level capability | Restrictions in current permission engine |
|---|---|---|
| Admin | Full account, role, profile-permission and approval control; can manage accounts, audit, roster and portfolio projects | Still client/local mode today; not trusted server authorization |
| Head | Can view crew, edit profiles of members below their role, approve/manage lower-level accounts, view audit log, manage roster and portfolio projects | Cannot manage a peer Head or Admin; cannot grant Head/Admin role |
| Painter | Can edit their own permitted profile fields and privacy setting | Cannot manage accounts, assign roles, view audit log, manage roster or manage portfolio projects |

### C. Account statuses

The account engine has four statuses:

- `pending` — waiting for approval.
- `active` — can sign in and use allowed account capabilities.
- `suspended` — blocked from active use.
- `rejected` — registration not approved.

Registration currently creates a pending Painter account; Admin/Head approval is required before activation.

## 3. What role options are currently available in the Admin page?

Source inspection confirms two separate tabs:

- **Team & Roles:** add/edit a member, choose Owner/Head/Supervisor/Painter/Helper, enter job title and working-since year, and maintain the team roster.
- **Accounts & Access:** approve/reject crew registrations, change account roles, suspend/reactivate accounts, manage profile edit rights, issue recovery codes and review the account audit log.

The source creates these dropdown options from the two role arrays. This is source verification; it is not a claim that every role has been populated in the live roster or that all controls have been manually exercised on a physical device.

## 4. Role capability checklist

### Already present in source

- [x] Painter exists in the team/job role list.
- [x] Painter exists in the login/account role list.
- [x] New team members default to Painter.
- [x] New registrations default to Painter and Pending approval.
- [x] Owner, Head, Supervisor, Painter and Helper are available as team role options in source.
- [x] Admin, Head and Painter are available as account role options in source.
- [x] Team & Roles and Accounts & Access are separate Admin tabs.
- [x] Account permission logic prevents a Head from managing a peer/superior or granting Head/Admin.
- [x] Account status model includes Pending, Active, Suspended and Rejected.
- [x] A roster guard prevents removal/demotion of the last Owner/Head.

### Not yet verified or not production-ready

- [ ] Add and verify real Painter records in the live roster (name, photo, skill, experience, service area and availability).
- [ ] Make the partial profile-save mapping consistent across all role-edit paths, or explicitly document the intended exception; the current profile role-save path maps Owner→Admin and Supervisor/Helper→Painter for linked accounts, while Team & Roles does not apply that mapping. This is not server-side authorization.
- [ ] Decide whether Supervisor needs a login account role of its own, or remains a job designation under a restricted account.
- [ ] Define the exact Supervisor permissions: assigned sites only, attendance review, work quality checklist, photo evidence, completion sign-off and rejection/rework.
- [ ] Define Painter permissions: own attendance/worklog, assigned projects, own measurements/photos, own wage/earnings visibility and submit-for-approval only.
- [ ] Define Helper permissions: assigned tasks, preparation/material records and no access to other painters' wages, private profiles or admin data.
- [ ] Define Head permissions by assigned crew/projects rather than broad access to all records.
- [ ] Define Owner/Admin financial permissions: rates, advances, expenses, approvals, invoices, receipts and reports.
- [ ] Link each login account to exactly one approved team member record using a stable member/account ID.
- [ ] Move role checks and all sensitive data reads/writes to a dedicated Painter Plus backend with server-side authorization and RLS.
- [ ] Add negative tests proving Painter/Helper/Supervisor cannot access another worker's private data or perform admin actions.
- [ ] Add audit records for role changes, approvals, attendance edits, wage changes, expense changes and invoice actions.
- [ ] Verify role dropdowns and all role workflows in browser tests and on a physical device after backend integration.

## 5. Important security and architecture limitation

The roster role data and team records are currently stored in browser `localStorage`. The role labels and Admin UI controls are not a secure multi-user permission boundary. The team module exposes client-side methods such as `save` and `setRole`; a user controlling their browser can alter their own local copy. This does not grant trusted access to another person's device or a central database, because a central Painter Plus backend is not yet configured.

The login/account permission engine is also running with the local provider. Its role checks are useful application logic and regression-test targets, but they are not server-enforced access control. Do not treat the current role dropdown, passcode or local account role as production security.

## 6. Recommended unified role model

Before backend implementation, approve one role/capability matrix and use it consistently across login, team, worklog and ERP:

1. **Owner/Admin** — company-wide settings, user/role management, rates, finance, approvals, invoices and audit.
2. **Head** — manage assigned crews and projects, review work, approve defined operational items; no unrestricted company-owner actions unless explicitly granted.
3. **Supervisor** — only assigned sites/crews; attendance review, quality checklist, photo evidence and job completion sign-off.
4. **Painter** — own profile, assigned jobs, own attendance/worklog, photos/measurements and submit work for approval; no other worker's private data or company-wide finance.
5. **Helper** — assigned support tasks and permitted material records; no wage, account, approval or admin access by default.
6. **Client** — separate least-privilege account only if client reviews, job updates or customer portal features are intended.

The exact capabilities must be enforced by backend policies, not merely hidden buttons or JavaScript checks.

## 7. Evidence files inspected

- `js/auth.js` — account roles, status and permission engine.
- `js/auth-config.js` — current provider configuration.
- `js/team.js` — roster roles, defaults, local storage and role-management methods.
- `js/accounts-page.js` — Accounts & Access UI.
- `js/team-page.js` — public team/profile role presentation.
- `js/login-page.js` and `login.html` — registration flow and default account role.
- `admin.html` — Team & Roles and Accounts & Access tabs.

**Decision:** Painter is already an available role option, but real Painter roster population, unified role mapping, role-specific workflows and server-side permission enforcement remain required. This checklist records current capability honestly; it does not mark unfinished workflows as complete.
