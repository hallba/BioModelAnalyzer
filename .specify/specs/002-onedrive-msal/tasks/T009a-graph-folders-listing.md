# Task T009a: Graph: profile, folders and listing with paging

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
I'm working on Task T009a: Graph: profile, folders and listing with paging for BioModelAnalyzer (feature 002-onedrive-msal, branch 002-onedrive-msal).

Please read these files first:
- .specify/specs/002-onedrive-msal/tasks/T009a-graph-folders-listing.md (this task file)
- .specify/specs/002-onedrive-msal/plan.md
- .specify/specs/002-onedrive-msal/research.md
- .specify/specs/002-onedrive-msal/contracts/onedrive-client.md (§2.3, §2.4)
- src/bma.package/script/onedrive/OneDriveRepository.ts

## Problem Statement

Folder lookup, creation, file listing and profile must use Graph; listing must return all pages (the old code returned only the first page).

## Goal

GetUserProfile, FindFolder, CreateFolder, EnumerateFiles, EnumerateSharedWithMeFiles implemented on Graph with tests.

## What's Already Done

- [x] T006

## Your Tasks

1. GetUserProfile: `GET https://graph.microsoft.com/v1.0/me?$select=id,givenName,surname` → `{id, first_name: givenName, last_name: surname, imageUri: ''}`.
2. FindFolder(name): `getAllPages('/drive/root/children?$select=id,name,folder')`, return id of first item with `folder` and `name === name`, else null. (Stop early when found if convenient.)
3. CreateFolder(name): `POST /drive/root/children` body `{name, folder:{}, '@microsoft.graph.conflictBehavior':'fail'}` → id; on 409, call FindFolder(name) and return that id.
4. EnumerateFiles(folderId): `getAllPages('/drive/items/' + encodeURIComponent(folderId) + '/children?$select=id,name')`.
5. EnumerateSharedWithMeFiles(): resolve `[]` with a one-time console note (Graph sharedWithMe is deprecated; research R6).
6. Tests: profile mapping; FindFolder across two pages; CreateFolder 409 fallback; EnumerateFiles concatenates pages; shared returns [].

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

Part of US1 (FR-009, FR-012, FR-013).

### Technical Context

`$select` always with `$` (research R5). Item IDs are opaque; never parse them.

---

## Implementation Checklist

### Part A: Implement

- [ ] profile
- [ ] FindFolder
- [ ] CreateFolder
- [ ] EnumerateFiles
- [ ] shared

### Part B: Test

- [ ] paging and 409 cases

---

## Acceptance Criteria

- [ ] Methods match contract §2.3
- [ ] Paging covered by tests
- [ ] No call to sharedWithMe
- [ ] Tests pass; tsc clean

---

## Completion Notes

> Fill this in when task is complete

**Completed:** 2026-12-10
**Actual Effort:** see session
**Notes:** GetUserProfile, CreateFolder (409 -> FindFolder), FindFolder and EnumerateFiles with @odata.nextLink paging (fixes old base-URL-prefix bug); EnumerateSharedWithMeFiles returns [] (endpoint deprecated). Karma: all OneDrive specs pass (322 run; the 19 failures are pre-existing Monaco/Keyframes suites).

---

**Created:** 2026-12-09
**Updated:** 2026-12-09
