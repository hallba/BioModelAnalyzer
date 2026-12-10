# Task T007: Connector state machine with fail-soft start-up and Unavailable UI

**Status:** [ ] Pending | [ ] In Progress | [x] Complete
**Effort:** 2h
**Dependencies:** T005 (token provider)
**Phase:** Phase 3 - US5 The tool always starts (P1)

**Files:**
- `src/bma.package/script/onedrive/OneDrive.ts`
- `src/bma.package/app.ts`
- `src/bma.package/css/StyleSheet.less`
- `src/bma.package/test/OneDriveConnectorTest.ts`

---

## Context Setup Prompt

Use this prompt to start a fresh Claude Code session for this task:

```
I'm working on Task T007: Connector state machine with fail-soft start-up and Unavailable UI for BioModelAnalyzer (feature 002-onedrive-msal, branch 002-onedrive-msal).

Please read these files first:
- .specify/specs/002-onedrive-msal/tasks/T007-connector-fail-soft.md (this task file)
- .specify/specs/002-onedrive-msal/plan.md
- .specify/specs/002-onedrive-msal/research.md
- .specify/specs/002-onedrive-msal/contracts/onedrive-client.md
- .specify/specs/002-onedrive-msal/data-model.md (§2)
- .specify/specs/002-onedrive-msal/spec.md (US5)
- src/bma.package/app.ts (lines ~815-1010, 1130-1145)
- src/bma.package/script/presenters/storagepresenter.ts

## Problem Statement

The outage that started this feature was OneDrive init aborting app start-up. The new connector must model states explicitly and land in `Unavailable` (never throw) when MSAL is missing, unconfigured, or unreachable, and the UI must show that state.

## Goal

`OneDriveConnector.Enable` drives a state machine (Unavailable/Disconnected for now), contains no WL code, never throws, and the OneDrive switcher shows a disabled state with a reason tooltip.

## What's Already Done

- [x] T005: MsalTokenProvider.Initialize reports unavailable reasons

## Your Tasks

1. Rewrite `OneDriveConnector` in OneDrive.ts: constructor builds a `MsalTokenProvider`; `Enable(onLogin, onLoginFailed, onLogout)` wraps everything in try/catch, calls `Initialize()`, and sets state `Unavailable(reason)` or `Disconnected`. Delete all `WL.*` code, the `declare var WL`, the wl_auth cookie clearing, and the old BroadcastChannel/postMessage token listeners (MSAL's bridge replaces them).
2. Expose state changes via a new command, e.g. `window.Commands.Execute('OneDriveStateChanged', {state, reason})`.
3. In app.ts, handle `OneDriveStateChanged`: for Unavailable add class `unavailable` to `#btn-onedrive-switcher` and `.onedrive-refresh-btn`, set `title` to the reason, and make the switcher mousedown handler a no-op in that state.
4. In css/StyleSheet.less add a dimmed, not-allowed-cursor style for `.onedrive-switch-btn.unavailable` consistent with existing `turned-off` styles.
5. Write test/OneDriveConnectorTest.ts: Enable with no msal → Unavailable, no throw, onLogin never called; empty client ID → Unavailable('OneDrive is not configured'); initialize rejects → Unavailable; healthy stub with no accounts → Disconnected.
6. Keep the try/catch around `connector.Enable` in storagepresenter.ts as defence in depth.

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

Delivers US5 / FR-016–017 and makes the interim fix permanent (spec SC-004).

### Technical Context

State machine per data-model.md §2. Only Unavailable and Disconnected are reachable after this task; later tasks add Connecting, Connected, NeedsReconnect.

---

## Implementation Checklist

### Part A: Connector

- [ ] Rewrite Enable
- [ ] Remove WL code
- [ ] State command

### Part B: UI

- [ ] app.ts handler
- [ ] LESS style

### Part C: Tests

- [ ] Connector tests
- [ ] Manual blocked-MSAL check

---

## Acceptance Criteria

- [ ] No reference to `WL` remains in src/bma.package/script
- [ ] Enable never throws for any MSAL/config failure (tests)
- [ ] Switcher shows disabled with a reason in Unavailable
- [ ] Tool loads with MSAL script blocked (manual check in the built image)
- [ ] Unit tests pass; tsc clean

---

## Completion Notes

> Fill this in when task is complete

**Completed:** 2026-12-10
**Actual Effort:** see session
**Notes:** Enable never throws; Unavailable state greys the switcher with a tooltip; OneDriveStateChanged/OneDriveNotice commands drive #onedrive-status in app.ts. Karma: all OneDrive specs pass (322 run; the 19 failures are pre-existing Monaco/Keyframes suites).

---

**Created:** 2026-12-09
**Updated:** 2026-12-09
