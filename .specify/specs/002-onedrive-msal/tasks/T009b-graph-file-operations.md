# Task T009b: Graph: save, load, exists, remove

**Status:** [ ] Pending | [ ] In Progress | [x] Complete
**Effort:** 1.5h
**Dependencies:** T006
**Phase:** Phase 4 - US1 Connect OneDrive and use my models (P1)
**Parent:** [T009](./T009-port-ionedrive-graph.md)

**Files:**
- `src/bma.package/script/onedrive/OneDrive.ts`
- `src/bma.package/test/OneDriveGraphClientTest.ts`

---

## Context Setup Prompt

Use this prompt to start a fresh Claude Code session for this task:

```
I'm working on Task T009b: Graph: save, load, exists, remove for BioModelAnalyzer (feature 002-onedrive-msal, branch 002-onedrive-msal).

Please read these files first:
- .specify/specs/002-onedrive-msal/tasks/T009b-graph-file-operations.md (this task file)
- .specify/specs/002-onedrive-msal/plan.md
- .specify/specs/002-onedrive-msal/contracts/onedrive-client.md (§2.3, §2.5)
- .specify/specs/002-onedrive-msal/research.md (R5)

## Problem Statement

File operations must use Graph. Upload syntax and the download annotation differ from the old API, and `/content` cannot be fetched from browser JS with an auth header.

## Goal

SaveFile, LoadFile, FileExists, RemoveFile implemented on Graph with tests.

## What's Already Done

- [x] T006

## Your Tasks

1. SaveFile(folderId, name, content): `PUT /drive/items/{folderId}:/{encodeURIComponent(name)}:/content`, body `JSON.stringify(content)`, contentType `application/json`; resolve the returned driveItem; network message 'Could not reach OneDrive; your model has not been saved.'
2. LoadFile(fileId): `GET /drive/items/{id}?$select=id,@microsoft.graph.downloadUrl`; if the annotation is missing retry with `?select=id,@microsoft.graph.downloadUrl`; then `$.ajax({url: downloadUrl, method:'GET', dataType:'json'})` with NO Authorization header; resolve parsed JSON.
3. FileExists(fileId): `GET /drive/items/{id}?$select=id,name,file` → `typeof file === 'object'`; 404 → resolve false.
4. RemoveFile(fileId): `DELETE /drive/items/{id}` → resolve `status === 204`.
5. Tests: upload URL/headers/body; download uses downloadUrl without auth header; fallback to `select=`; FileExists 404 → false; delete 204 → true; save network failure message.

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

Part of US1 (FR-009, FR-010, FR-011).

### Technical Context

Download URLs expire in about an hour — always fetch immediately after obtaining (research R5).

---

## Implementation Checklist

### Part A: Implement

- [ ] SaveFile
- [ ] LoadFile
- [ ] FileExists
- [ ] RemoveFile

### Part B: Test

- [ ] each method

---

## Acceptance Criteria

- [ ] Methods match contract §2.3
- [ ] Download request has no Authorization header (test)
- [ ] Tests pass; tsc clean

---

## Completion Notes

> Fill this in when task is complete

**Completed:** 2026-12-10
**Actual Effort:** see session
**Notes:** SaveFile (PUT :/name:/content), LoadFile via @microsoft.graph.downloadUrl without auth header (falls back to select= if $select omits the annotation), FileExists (404 -> false), RemoveFile (204 -> true). Unverified against live Graph until T010. Karma: all OneDrive specs pass (322 run; the 19 failures are pre-existing Monaco/Keyframes suites).

---

**Created:** 2026-12-09
**Updated:** 2026-12-09
