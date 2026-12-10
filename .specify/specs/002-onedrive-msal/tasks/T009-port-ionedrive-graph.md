# Task T009: Port IOneDrive operations to Microsoft Graph (parent)

**Status:** [ ] Pending | [ ] In Progress | [x] Complete
**Effort:** 3h (total)
**Dependencies:** T006 (graph helper)
**Phase:** Phase 4 - US1 Connect OneDrive and use my models (P1)

**Files:**
- `src/bma.package/script/onedrive/OneDrive.ts`
- `src/bma.package/test/OneDriveGraphClientTest.ts`

---

## Context Setup Prompt

Use this prompt to start a fresh Claude Code session for this task:

```
I'm working on Task T009: Port IOneDrive operations to Microsoft Graph (parent) for BioModelAnalyzer (feature 002-onedrive-msal, branch 002-onedrive-msal).

Please read these files first:
- .specify/specs/002-onedrive-msal/tasks/T009-port-ionedrive-graph.md (this task file)
- .specify/specs/002-onedrive-msal/plan.md
- .specify/specs/002-onedrive-msal/research.md
- .specify/specs/002-onedrive-msal/contracts/onedrive-client.md (§2.3)

## Problem Statement

All nine `IOneDrive` methods still target api.onedrive.com semantics. They must use Graph per contract §2.3.

## Goal

All `IOneDrive` methods work against Graph with unit tests; interface unchanged.

## What's Already Done

- [x] T006: graph() helper and getAllPages()

## Your Tasks

1. Complete T009a, then T009b.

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

Split in two to keep each session small.

### Technical Context

See subtasks.

---

## Implementation Checklist

### Part A: Subtasks

- [ ] T009a
- [ ] T009b

---

## Acceptance Criteria

- [ ] All rows of contract §2.3 implemented
- [ ] OneDriveRepositoryTest.ts still passes unchanged
- [ ] Unit tests for every method pass

---

## Subtasks

This task has been divided into subtasks:

- [ ] **T009a** - [Graph: profile, folders and listing with paging](./T009a-graph-folders-listing.md)
- [ ] **T009b** - [Graph: save, load, exists, remove](./T009b-graph-file-operations.md)

Complete subtasks in order. Each subtask file follows this same template.

---

## Completion Notes

> Fill this in when task is complete

**Completed:** 2026-12-10
**Actual Effort:** see session
**Notes:** See T009a/T009b. Karma: all OneDrive specs pass (322 run; the 19 failures are pre-existing Monaco/Keyframes suites).

---

**Created:** 2026-12-09
**Updated:** 2026-12-09
