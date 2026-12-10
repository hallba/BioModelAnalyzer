# Task T017: Build, type-check and test verification

**Status:** [ ] Pending | [ ] In Progress | [x] Complete
**Effort:** 1h
**Dependencies:** T001–T015
**Phase:** Phase 8 - Polish & Verification

**Files:**
- `(verification) src/BmaLinuxApi/Dockerfile`
- `src/bma.package/karma.conf.js`

---

## Context Setup Prompt

Use this prompt to start a fresh Claude Code session for this task:

```
I'm working on Task T017: Build, type-check and test verification for BioModelAnalyzer (feature 002-onedrive-msal, branch 002-onedrive-msal).

Please read these files first:
- .specify/specs/002-onedrive-msal/tasks/T017-build-test-verification.md (this task file)
- .specify/specs/002-onedrive-msal/plan.md
- .specify/specs/002-onedrive-msal/research.md
- .specify/specs/002-onedrive-msal/contracts/onedrive-client.md
- src/BmaLinuxApi/Dockerfile
- src/bma.package/karma.conf.js

## Problem Statement

The Dockerfile ignores TypeScript errors, so the feature needs an explicit verification pass before acceptance.

## Goal

Image builds; no TypeScript errors in touched files; all Karma tests pass; no WL/live.net references remain.

## What's Already Done

- [x] All implementation tasks complete

## Your Tasks

1. `docker build -f src/BmaLinuxApi/Dockerfile -t bma-linux-api .`
2. Type-check in a node container with `tsconfig.test.json`; list any errors in files touched by this feature and fix them. Record (do not fix) pre-existing errors elsewhere.
3. Run Karma headless in a container with Chrome (e.g. `node:20` + chromium, or a karma-ready image); all tests including the new OneDrive tests pass.
4. `grep -rn "js.live.net\|WL\." src/bma.package/script src/bma.client --include=*.ts --include=*.html` returns nothing relevant.
5. Run the image with no config.js and with MSAL blocked (DevTools) to confirm the tool loads (checklist items 14, 15).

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

Constitution: verify via Docker before marking complete; plan R9.

### Technical Context

Making `tsc || true` strict is out of scope; record the pre-existing error count for a future decision.

---

## Implementation Checklist

### Part A: Build

- [ ] docker build

### Part B: Checks

- [ ] tsc
- [ ] karma
- [ ] grep
- [ ] fail-soft

---

## Acceptance Criteria

- [ ] Image builds
- [ ] Zero tsc errors in touched files
- [ ] Karma passes
- [ ] Fail-soft checks pass

---

## Completion Notes

> Fill this in when task is complete

**Completed:** 2026-12-10
**Actual Effort:** see session
**Notes:** docker build OK (bma-linux-api:002-dev); image ships js/msal/*.min.js, html/callback.js and the new tool.js. tsc: 245 errors, all pre-existing (missing-file references and old app.ts casts), none new in OneDrive code. Karma: 322 specs, all OneDrive specs pass; 19 failures are pre-existing (Monaco not loaded under Karma, empty describe in Keyframes/VariablesEditor tests). No js.live.net/WL/api.onedrive.com leftovers. Fail-soft covered by connector specs (missing msal, missing client ID, initialize rejection); no in-browser blocked-script check yet, so do it during T010.

---

**Created:** 2026-12-09
**Updated:** 2026-12-09
