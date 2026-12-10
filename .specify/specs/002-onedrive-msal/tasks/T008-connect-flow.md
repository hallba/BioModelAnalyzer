# Task T008: Connect flow: sign-in button, popup, waiting state

**Status:** [ ] Pending | [ ] In Progress | [x] Complete
**Effort:** 2h
**Dependencies:** T007 (connector state machine)
**Phase:** Phase 4 - US1 Connect OneDrive and use my models (P1)

**Files:**
- `src/bma.package/script/onedrive/OneDrive.ts`
- `src/bma.package/app.ts`
- `src/bma.package/css/StyleSheet.less`
- `src/bma.package/test/OneDriveConnectorTest.ts`

---

## Context Setup Prompt

Use this prompt to start a fresh Claude Code session for this task:

```
I'm working on Task T008: Connect flow: sign-in button, popup, waiting state for BioModelAnalyzer (feature 002-onedrive-msal, branch 002-onedrive-msal).

Please read these files first:
- .specify/specs/002-onedrive-msal/tasks/T008-connect-flow.md (this task file)
- .specify/specs/002-onedrive-msal/plan.md
- .specify/specs/002-onedrive-msal/research.md
- .specify/specs/002-onedrive-msal/contracts/onedrive-client.md
- .specify/specs/002-onedrive-msal/data-model.md (§2)
- src/bma.package/app.ts (lines ~815-1010)
- src/bma.package/script/presenters/storagepresenter.ts (onLogin/onLoginFailed)

## Problem Statement

Users need to connect OneDrive by clicking. app.ts triggers sign-in by clicking `#signin :button`, which WL.ui used to render; the connector must now render that button itself and run MSAL's popup.

## Goal

Clicking Connect opens Microsoft sign-in; success moves to Connected and calls onLogin with a Graph-backed `OneDrive`; failure/cancel returns to Disconnected with a brief notice.

## What's Already Done

- [x] T005, T006, T007

## Your Tasks

1. In Enable (Disconnected state), render `<button type="button">` inside `#` + settings.SignInElementId (the element stays hidden; app.ts clicks it). Its click handler: if Disconnected → `LoginInteractive()`; if Connected → reserved for disconnect (T015, leave a TODO no-op).
2. On click set state Connecting and execute `OneDriveStateChanged`; app.ts shows a 'Waiting for Microsoft sign-in…' indicator with a Cancel link near the switcher (Cancel returns UI to Disconnected and ignores a late result).
3. On success: `setActiveAccount`, state Connected, `onLogin(new OneDrive(tokens, reconnectHandler))` exactly once per transition. Use a placeholder reconnectHandler that rejects with `{error:'reconnect_required'}` until T013.
4. On `cancelled` → Disconnected + console info + brief non-modal notice; on `blocked` → notice 'Allow pop-ups for this site to connect OneDrive'; on other errors → `onLoginFailed({error: code, error_description: message})`.
5. Extend OneDriveConnectorTest.ts: click → Connecting → Connected → onLogin called once; cancelled → Disconnected, onLogin not called; double click → single loginPopup.

## Important Notes

- Frontend is TypeScript 4.9, `target: ES5`, namespace modules (`module BMA.OneDrive { ... }`), no bundler: no `import`, no `async/await`; bridge MSAL Promises to jQuery Deferreds.
- `IOneDrive` / `IOneDriveConnector` signatures in `src/bma.package/script/onedrive/OneDriveRepository.ts` are frozen.
- No .NET SDK or node_modules on the host. Build with `docker build -f src/BmaLinuxApi/Dockerfile -t bma-linux-api .` (or `./build.sh`). The Dockerfile runs `npx tsc || true`, so ALSO type-check explicitly, e.g. `docker run --rm -v "$PWD/src/bma.package":/w:ro node:20-slim sh -c 'cp -r /w /t && cd /t && npm ci --legacy-peer-deps --silent && npx tsc --noEmit -p tsconfig.test.json'` and check there are no errors in files you touched.
- Unit tests are Jasmine via Karma (`src/bma.package/karma.conf.js`, loads `test/TestComponents/*.js` then `test/*.js`). Always write unit tests and run them (in a node container with Chrome, or note clearly if they could not be run).
- Never log access tokens. Branch on MSAL `error.errorCode`, not `error.message` (v5 messages are doc links).
- Do not touch `artifacts/console/*` or other unrelated working-tree changes. Commit only files for this task.
```

---

## Background

### Why This Task?

Delivers the entry point of US1 (FR-001, FR-002, FR-004).

### Technical Context

Interactive MSAL calls must run synchronously inside the click handler (no awaiting before `loginPopup`) or browsers block the popup. `app.ts` lines ~824-829 call `$("#signin :button").click()` from a mousedown handler — keep that path working.

---

## Implementation Checklist

### Part A: Button and click

- [ ] Render button
- [ ] Connecting state + waiting UI

### Part B: Outcomes

- [ ] Success → onLogin
- [ ] Cancel/blocked/error

### Part C: Tests

- [ ] Extend connector tests
- [ ] Manual popup check with dev client ID (quickstart §2)

---

## Acceptance Criteria

- [ ] Clicking the OneDrive switcher when disconnected opens a sign-in popup (manual, with dev client ID)
- [ ] onLogin fires once with an IOneDrive
- [ ] Cancel / closed popup returns to local storage within 60 s or on Cancel
- [ ] Popup-blocked case shows the pop-up notice
- [ ] Unit tests pass; tsc clean

---

## Completion Notes

> Fill this in when task is complete

**Completed:** 2026-12-10
**Actual Effort:** see session
**Notes:** Connect via loginPopup; Connecting/waiting state with Cancel; cancelled/blocked/network become short notices, other failures go to onLoginFailed. Manual 60 s popup timeout is MSAL's. Karma: all OneDrive specs pass (322 run; the 19 failures are pre-existing Monaco/Keyframes suites).

---

**Created:** 2026-12-09
**Updated:** 2026-12-09
