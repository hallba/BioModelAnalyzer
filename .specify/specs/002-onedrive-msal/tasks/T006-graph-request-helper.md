# Task T006: Implement the Graph request helper and error mapping

**Status:** [ ] Pending | [ ] In Progress | [x] Complete
**Effort:** 1.5h
**Dependencies:** T005 (token provider)
**Phase:** Phase 2 - Foundational

**Files:**
- `src/bma.package/script/onedrive/OneDrive.ts`
- `src/bma.package/test/OneDriveGraphClientTest.ts`

---

## Context Setup Prompt

Use this prompt to start a fresh Claude Code session for this task:

```
I'm working on Task T006: Implement the Graph request helper and error mapping for BioModelAnalyzer (feature 002-onedrive-msal, branch 002-onedrive-msal).

Please read these files first:
- .specify/specs/002-onedrive-msal/tasks/T006-graph-request-helper.md (this task file)
- .specify/specs/002-onedrive-msal/plan.md
- .specify/specs/002-onedrive-msal/research.md
- .specify/specs/002-onedrive-msal/contracts/onedrive-client.md (§2.2, §2.5)
- src/bma.package/script/onedrive/OneDrive.ts

## Problem Statement

Every OneDrive operation needs the same plumbing: get a token, call Graph with a Bearer header, follow absolute nextLink URLs, retry a 401 once, map HTTP failures to plain-language messages, and hand 'interaction required' to the reconnect flow.

## Goal

A private `graph(method, pathOrUrl, body?, opts?)` helper on the `OneDrive` class, built on the token provider, with unit tests.

## What's Already Done

- [x] T005: MsalTokenProvider

## Your Tasks

1. Change the `OneDrive` class constructor to take `(tokens: MsalTokenProvider, onInteractionRequired: (retry: () => JQueryPromise<any>) => JQueryPromise<any>)` instead of a fixed session token. Remove `accessToken` and the old `oneDriveApi` (keep method bodies compiling until T009 ports them, or port trivially).
2. `graph(method, pathOrUrl, body?, opts?)`: base `https://graph.microsoft.com/v1.0/me` unless pathOrUrl starts with `https://`; JSON body sets `contentType: 'application/json'`; header `Authorization: Bearer <token>`; never put the token in the URL.
3. 401 → `GetToken(true)` and retry once. 429/503 → wait `Retry-After` (cap 10 s) and retry once. interaction_required from the provider → return `onInteractionRequired(() => graph(...same args))`.
4. Reject with `{status, code, message}` using contract §2.5 wording; allow callers to pass an operation-specific network message (e.g. 'your model has not been saved').
5. Add `getAllPages(firstUrl)` that follows `@odata.nextLink` and concatenates `value` arrays.
6. Write test/OneDriveGraphClientTest.ts using a fake token provider and `spyOn($, 'ajax')` returning resolved/rejected jqXHR-like Deferreds: Bearer header present and no access_token query; absolute nextLink used as-is; 401 retry with forceRefresh; 429 retry; 403/404/network messages; interaction_required delegates to the callback.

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

Replaces `api.onedrive.com` + `?access_token=` (old consumer API) with Graph; fixes the latent nextLink bug in the old FindFolder (research R5).

### Technical Context

Use `$.ajax` (jQuery 2.1.4) to match the codebase. Keep timings injectable (e.g. a `delay(ms)` function) so tests don't wait.

---

## Implementation Checklist

### Part A: Helper

- [ ] Constructor change
- [ ] graph()
- [ ] retries
- [ ] error mapping
- [ ] getAllPages

### Part B: Tests

- [ ] spy $.ajax
- [ ] cover each branch

---

## Acceptance Criteria

- [ ] No request puts the token in the query string
- [ ] 401 is retried exactly once with a forced refresh
- [ ] Paging follows absolute nextLink URLs
- [ ] Errors carry the contract's plain-language messages
- [ ] Unit tests pass; tsc clean for touched files

---

## Completion Notes

> Fill this in when task is complete

**Completed:** 2026-12-10
**Actual Effort:** see session
**Notes:** OneDrive.Request: Bearer header, absolute nextLink passthrough, 401 retry once with forceRefresh, 429/503 retry once after Retry-After (cap 10 s), allowNotFound, interaction_required delegated to connector. MapHttpError gives plain messages for 0/403/404/429. Karma: all OneDrive specs pass (322 run; the 19 failures are pre-existing Monaco/Keyframes suites).

---

**Created:** 2026-12-09
**Updated:** 2026-12-09
