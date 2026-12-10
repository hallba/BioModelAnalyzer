# Task T015: Disconnect and a visible Connect/Disconnect control

**Status:** [ ] Pending | [ ] In Progress | [x] Complete
**Effort:** 2h
**Dependencies:** T008 (connect flow)
**Phase:** Phase 7 - US4 Disconnect OneDrive (P2)

**Files:**
- `src/bma.package/script/onedrive/OneDrive.ts`
- `src/bma.package/app.ts`
- `src/bma.package/css/StyleSheet.less`
- `src/bma.package/test/OneDriveConnectorTest.ts`

---

## Context Setup Prompt

Use this prompt to start a fresh Claude Code session for this task:

```
I'm working on Task T015: Disconnect and a visible Connect/Disconnect control for BioModelAnalyzer (feature 002-onedrive-msal, branch 002-onedrive-msal).

Please read these files first:
- .specify/specs/002-onedrive-msal/tasks/T015-disconnect-visible-control.md (this task file)
- .specify/specs/002-onedrive-msal/plan.md
- .specify/specs/002-onedrive-msal/research.md
- .specify/specs/002-onedrive-msal/contracts/onedrive-client.md
- .specify/specs/002-onedrive-msal/spec.md (US4)
- src/bma.package/app.ts (lines ~815-1010)
- src/bma.client/tool.html (lines ~300-310)

## Problem Statement

Users (especially on shared computers) need a discoverable way to disconnect; today sign-out depends on right-clicking the switcher, and WL's sign-out no longer exists.

## Goal

A visible Connect/Disconnect control in the storage panel; Disconnect clears BMA's MSAL cache only and returns to local storage.

## What's Already Done

- [x] T008

## Your Tasks

1. Connector: `Disconnect()` → `tokens.Disconnect()` (clearCache), state Disconnected, `onLogout({})`. Wire the `#signin` button's Connected-state click to it so the existing right-click TurnRepository path still works.
2. app.ts: add a small text control next to `#btn-onedrive-switcher` (markup in src/bma.client/tool.html if needed — keep to 5 files by putting markup creation in app.ts) labelled 'Connect OneDrive' / 'Disconnect OneDrive' / hidden in Unavailable, updated on `OneDriveStateChanged`.
3. StyleSheet.less: style the control to match the storage panel.
4. Tests: Disconnect calls clearCache (not logout*), emits Disconnected, calls onLogout; reload after disconnect → Disconnected (no account).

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

Delivers US4 (FR-014, FR-015).

### Technical Context

MSAL v5 removed `logout()`; `logoutPopup` would end the Microsoft session, which the spec forbids.

---

## Implementation Checklist

### Part A: Connector

- [ ] Disconnect

### Part B: UI

- [ ] visible control
- [ ] styles

### Part C: Tests

- [ ] disconnect cases

---

## Acceptance Criteria

- [ ] Disconnect clears only BMA's cache; other Microsoft sites stay signed in (manual item 12)
- [ ] Visible control label follows state
- [ ] Right-click path still toggles
- [ ] Tests pass; tsc clean

---

## Completion Notes

> Fill this in when task is complete

**Completed:** 2026-12-10
**Actual Effort:** see session
**Notes:** Disconnect clears the MSAL cache only (no Microsoft sign-out); visible Connect/Disconnect link in #onedrive-status. Karma: all OneDrive specs pass (322 run; the 19 failures are pre-existing Monaco/Keyframes suites). Revised after owner testing (2026-12-10): the Connect/Disconnect text links were removed as clutter. The switcher keeps its original behaviour (left-click connects or switches OneDrive/local view; right-click connects, reconnects or disconnects) and now carries a state-dependent tooltip that names these actions, so disconnect stays discoverable.

---

**Created:** 2026-12-09
**Updated:** 2026-12-09
