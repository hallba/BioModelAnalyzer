# Task T010: Manual US1 verification with real accounts

**Status:** [x] Pending | [ ] In Progress | [ ] Complete
**Effort:** 1h
**Dependencies:** T002, T008, T009
**Phase:** Phase 4 - US1 Connect OneDrive and use my models (P1)

**Files:**
- `(no code) .specify/specs/002-onedrive-msal/quickstart.md`

---

## Context Setup Prompt

Use this prompt to start a fresh Claude Code session for this task:

```
I'm working on Task T010: Manual US1 verification with real accounts for BioModelAnalyzer (feature 002-onedrive-msal, branch 002-onedrive-msal).

Please read these files first:
- .specify/specs/002-onedrive-msal/tasks/T010-verify-us1-manual.md (this task file)
- .specify/specs/002-onedrive-msal/plan.md
- .specify/specs/002-onedrive-msal/research.md
- .specify/specs/002-onedrive-msal/contracts/onedrive-client.md
- .specify/specs/002-onedrive-msal/quickstart.md

## Problem Statement

US1 can only be proven with real Microsoft accounts against the registered app.

## Goal

Quickstart checklist items 1–6 pass locally for a personal account (with legacy models) and a UCL account; results recorded.

## What's Already Done

- [x] T002 bridge page, T008 connect, T009 Graph operations
- [x] Owner has registered the Azure app with SPA redirect `http://localhost:8020/html/callback.html`

## Your Tasks

1. Owner: create `config/config.js` with the client ID (quickstart §2) and run `./build.sh run`.
2. Run checklist items 1–6 with a personal Microsoft account that has models saved by the old integration, then with a UCL account.
3. Record pass/fail and any console errors in this task's Completion Notes; open follow-up tasks for failures.

## Important Notes

- This task needs the project owner to sign in; do not attempt to automate Microsoft sign-in.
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

Acceptance of the MVP (spec US1, SC-001, SC-005, SC-006).

### Technical Context

Requires a human to sign in; an agent can prepare the build and read console output.

---

## Implementation Checklist

### Part A: Prepare

- [ ] config.js
- [ ] build and run

### Part B: Test

- [ ] personal account
- [ ] UCL account
- [ ] record results

---

## Acceptance Criteria

- [ ] Items 1–6 pass for both account types, or failures are recorded with follow-up tasks

---

## Completion Notes

> Fill this in when task is complete

**Completed:**
**Actual Effort:**
**Notes:**

---

**Created:** 2026-12-09
**Updated:** 2026-12-09
