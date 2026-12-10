# Task T013: Reconnect prompt with pending-action resume

**Status:** [ ] Pending | [ ] In Progress | [x] Complete
**Effort:** 2.5h
**Dependencies:** T006, T011
**Phase:** Phase 6 - US3 Reconnect without losing work (P2)

**Files:**
- `src/bma.package/script/onedrive/OneDrive.ts`
- `src/bma.package/app.ts`
- `src/bma.package/css/StyleSheet.less`
- `src/bma.package/test/OneDriveConnectorTest.ts`

---

## Context Setup Prompt

Use this prompt to start a fresh Claude Code session for this task:

```
I'm working on Task T013: Reconnect prompt with pending-action resume for BioModelAnalyzer (feature 002-onedrive-msal, branch 002-onedrive-msal).

Please read these files first:
- .specify/specs/002-onedrive-msal/tasks/T013-reconnect-prompt.md (this task file)
- .specify/specs/002-onedrive-msal/plan.md
- .specify/specs/002-onedrive-msal/research.md
- .specify/specs/002-onedrive-msal/contracts/onedrive-client.md
- .specify/specs/002-onedrive-msal/data-model.md (§2, §3)
- .specify/specs/002-onedrive-msal/spec.md (US3)
- src/bma.package/app.ts

## Problem Statement

When Microsoft requires interaction, the user's OneDrive action must pause, a click-triggered 'Reconnect to OneDrive' prompt must appear, and the action must resume after reconnection — without touching the editor model.

## Goal

NeedsReconnect state with a prompt; pending actions resume on success and reject with a clear message on dismissal/failure.

## What's Already Done

- [x] T006 graph helper calls onInteractionRequired(retry)
- [x] T011 NeedsReconnect state

## Your Tasks

1. Implement the connector's `reconnectHandler(retry)`: enter NeedsReconnect, keep a PendingAction `{retry, deferred}` (newest per operation; supersede older with rejection), emit `OneDriveStateChanged` with state NeedsReconnect.
2. In app.ts render a non-modal prompt near the storage panel: text 'OneDrive needs you to sign in again.' with buttons 'Reconnect' and 'Not now'. The Reconnect click must call the connector's `ReconnectInteractive()` synchronously in the handler.
3. On reconnect success → Connected, run all pending retries, resolve their deferreds. On 'Not now' or failure → reject pending with `{error:'reconnect_required', message:'OneDrive is disconnected; your model has not been saved.'}` (wording per operation) and stay NeedsReconnect.
4. Any later OneDrive action in NeedsReconnect shows the prompt again instead of calling Graph.
5. Ensure no code path in this flow touches appModel or the editor (FR-008).
6. Tests: interaction_required during save → prompt state, deferred pending; reconnect success → retry runs, deferred resolves; dismiss → rejects with message; superseded action rejected.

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

Delivers US3 (FR-007, FR-008, SC-003).

### Technical Context

Popup must be opened directly from the click (no await beforehand).

---

## Implementation Checklist

### Part A: Connector

- [ ] reconnectHandler + pending queue
- [ ] resume/reject

### Part B: UI

- [ ] prompt markup + styles

### Part C: Tests

- [ ] four cases
- [ ] manual item 9

---

## Acceptance Criteria

- [ ] Prompt appears only after a OneDrive action, never as an unprompted popup
- [ ] Pending save completes after reconnect (test + manual checklist item 9)
- [ ] Dismiss leaves the editor model unchanged and reports not saved
- [ ] Tests pass; tsc clean

---

## Completion Notes

> Fill this in when task is complete

**Completed:** 2026-12-10
**Actual Effort:** see session
**Notes:** Deviation: all queued actions are resumed after reconnect (not just the newest per operation); Not now rejects them with a plain message. Karma: all OneDrive specs pass (322 run; the 19 failures are pre-existing Monaco/Keyframes suites). Revised after owner testing (2026-12-10): the Reconnect | Not now prompt is now a userdialog box (visible even with the storage panel closed); blocked-popup and network failures also show a dialog with OK; a user-cancelled sign-in shows nothing. Only the 'Waiting for Microsoft sign-in... Cancel' line remains beside the switcher.

---

**Created:** 2026-12-09
**Updated:** 2026-12-09
