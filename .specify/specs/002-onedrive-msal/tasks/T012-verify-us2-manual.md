# Task T012: Manual long-session verification

**Status:** [x] Pending | [ ] In Progress | [ ] Complete
**Effort:** 8h elapsed / 30m effort
**Dependencies:** T011
**Phase:** Phase 5 - US2 Stay connected for a long session (P1)

**Files:**
- `(no code) .specify/specs/002-onedrive-msal/quickstart.md`

---

## Context Setup Prompt

Use this prompt to start a fresh Claude Code session for this task:

```
I'm working on Task T012: Manual long-session verification for BioModelAnalyzer (feature 002-onedrive-msal, branch 002-onedrive-msal).

Please read these files first:
- .specify/specs/002-onedrive-msal/tasks/T012-verify-us2-manual.md (this task file)
- .specify/specs/002-onedrive-msal/plan.md
- .specify/specs/002-onedrive-msal/research.md
- .specify/specs/002-onedrive-msal/contracts/onedrive-client.md
- .specify/specs/002-onedrive-msal/quickstart.md

## Problem Statement

Session longevity needs elapsed-time testing in real browsers.

## Goal

Checklist items 7, 8 and 16 pass; SC-002 (0 prompts over 8 h with reloads and a second tab) confirmed.

## What's Already Done

- [x] T011

## Your Tasks

1. Owner: connect, then use OneDrive periodically over at least 8 hours with reloads and a second tab; count prompts.
2. Run item 16 in Safari.
3. Record results in Completion Notes.

## Important Notes

- Owner-run task.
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

Acceptance for US2.

### Technical Context

Needs a human and elapsed time.

---

## Implementation Checklist

### Part A: Test

- [ ] 8h session
- [ ] Safari

---

## Acceptance Criteria

- [ ] 0 sign-in prompts over the 8-hour session within one browser session
- [ ] Safari behaviour recorded

---

## Completion Notes

> Fill this in when task is complete

**Completed:**
**Actual Effort:**
**Notes:**

---

**Created:** 2026-12-09
**Updated:** 2026-12-09
