# Task T011: Restore the connection at page load and across tabs

**Status:** [ ] Pending | [ ] In Progress | [x] Complete
**Effort:** 1.5h
**Dependencies:** T008 (connect flow)
**Phase:** Phase 5 - US2 Stay connected for a long session (P1)

**Files:**
- `src/bma.package/script/onedrive/OneDrive.ts`
- `src/bma.package/test/OneDriveConnectorTest.ts`

---

## Context Setup Prompt

Use this prompt to start a fresh Claude Code session for this task:

```
I'm working on Task T011: Restore the connection at page load and across tabs for BioModelAnalyzer (feature 002-onedrive-msal, branch 002-onedrive-msal).

Please read these files first:
- .specify/specs/002-onedrive-msal/tasks/T011-restore-session.md (this task file)
- .specify/specs/002-onedrive-msal/plan.md
- .specify/specs/002-onedrive-msal/contracts/onedrive-client.md
- .specify/specs/002-onedrive-msal/data-model.md (§2)
- .specify/specs/002-onedrive-msal/research.md (R4)

## Problem Statement

Users must not sign in again after a reload or in a new tab within a browser session.

## Goal

On Enable, a cached account leads to a silent token attempt: success → Connected + onLogin with no UI; interaction required → NeedsReconnect (no popup).

## What's Already Done

- [x] T008

## Your Tasks

1. In Enable after Initialize: if `GetAccount()` returns an account, set Connecting (silent; app.ts should show a subtle busy state, not the waiting/cancel UI) and call `GetToken()`.
2. Success → Connected, `onLogin(new OneDrive(...))`. interaction_required or network → state NeedsReconnect (emit `OneDriveStateChanged`; do not call onLogout or open a popup).
3. Listen for `storage` events (another tab disconnecting removes MSAL entries): if the active account disappears, move to Disconnected and call onLogout (spec edge case 'two tabs').
4. Tests: cached account + silent success → onLogin without loginPopup; cached account + interaction_required → NeedsReconnect, no popup, no onLogout; no account → Disconnected.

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

Delivers US2 (FR-005, FR-006).

### Technical Context

MSAL encrypts its localStorage cache with a session-cookie key, so after a browser restart the silent call fails → NeedsReconnect (accepted, research R4).

---

## Implementation Checklist

### Part A: Restore

- [ ] silent attempt
- [ ] state outcomes

### Part B: Multi-tab

- [ ] storage listener

### Part C: Tests

- [ ] three paths

---

## Acceptance Criteria

- [ ] Reload with a valid session reconnects with no prompt (manual)
- [ ] No popup is ever opened at page load (tests)
- [ ] Disconnect in one tab is reflected in another on next action
- [ ] Tests pass; tsc clean

---

## Completion Notes

> Fill this in when task is complete

**Completed:** 2026-12-10
**Actual Effort:** see session
**Notes:** Silent restore on Enable when an account is cached; storage-event listener reacts to connect/disconnect in other tabs (needs confirmation in T012, MSAL keeps an in-memory cache). Karma: all OneDrive specs pass (322 run; the 19 failures are pre-existing Monaco/Keyframes suites).

---

**Created:** 2026-12-09
**Updated:** 2026-12-09
