# Task T014: Plain-language OneDrive error messages in presenters

**Status:** [ ] Pending | [ ] In Progress | [x] Complete
**Effort:** 1h
**Dependencies:** T006 (error objects carry message)
**Phase:** Phase 6 - US3 Reconnect without losing work (P2)

**Files:**
- `src/bma.package/script/presenters/onedrivestoragepresenter.ts`
- `src/bma.package/script/presenters/storagepresenter.ts`

---

## Context Setup Prompt

Use this prompt to start a fresh Claude Code session for this task:

```
I'm working on Task T014: Plain-language OneDrive error messages in presenters for BioModelAnalyzer (feature 002-onedrive-msal, branch 002-onedrive-msal).

Please read these files first:
- .specify/specs/002-onedrive-msal/tasks/T014-onedrive-error-messages.md (this task file)
- .specify/specs/002-onedrive-msal/plan.md
- .specify/specs/002-onedrive-msal/research.md
- src/bma.package/script/presenters/onedrivestoragepresenter.ts
- src/bma.package/script/presenters/storagepresenter.ts
- .specify/specs/002-onedrive-msal/contracts/onedrive-client.md (§2.5)

## Problem Statement

OneDrive failures are currently silent: most `messagebox.Show` calls in onedrivestoragepresenter.ts are commented out.

## Goal

Users see a clear message stating whether a save/load/delete happened, using the `message` from Graph-client rejections.

## What's Already Done

- [x] T006: rejections carry `{message}`

## Your Tasks

1. In onedrivestoragepresenter.ts, replace commented-out `messagebox.Show(res.statusText)` calls with `messagebox.Show(err && err.message ? err.message : '<operation> failed on OneDrive.')`, keeping existing control flow.
2. Do not show a message for `reconnect_required` while the reconnect prompt is visible (avoid double messaging): show it only after the user dismisses the prompt.
3. In storagepresenter.ts `onLoginFailed`, show a brief message for consent/admin-approval errors (e.g. errorCode containing `consent_required` or AADSTS65001/90094) explaining that their organisation may need to approve BioModelAnalyzer.
4. Add or extend a presenter unit test if a harness exists (see test/LocalStoragePresenterTest.ts for pattern).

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

FR-018 and spec edge cases (consent declined / admin approval).

### Technical Context

Keep wording consistent with contract §2.5.

---

## Implementation Checklist

### Part A: Presenter messages

- [ ] onedrivestoragepresenter
- [ ] storagepresenter onLoginFailed

### Part B: Tests

- [ ] extend if harness exists

---

## Acceptance Criteria

- [ ] Failed save/load/delete each show a message that says the action did not happen
- [ ] No duplicate messages alongside the reconnect prompt
- [ ] Admin-approval failure explained
- [ ] tsc clean; existing tests pass

---

## Completion Notes

> Fill this in when task is complete

**Completed:** 2026-12-10
**Actual Effort:** see session
**Notes:** OneDriveStoragePresenter.ErrorText used for remove and new SaveModel failure handler; onLoginFailed explains organisation consent errors (AADSTS65001/90094/90008). Type-checks clean.

---

**Created:** 2026-12-09
**Updated:** 2026-12-09
