# Task T005: Implement MsalTokenProvider

**Status:** [ ] Pending | [ ] In Progress | [x] Complete
**Effort:** 2h
**Dependencies:** T001 (MSAL loaded on the page)
**Phase:** Phase 2 - Foundational

**Files:**
- `src/bma.package/script/onedrive/OneDrive.ts`
- `src/bma.package/test/TestComponents/MsalStub.ts`
- `src/bma.package/test/OneDriveTokenProviderTest.ts`

---

## Context Setup Prompt

Use this prompt to start a fresh Claude Code session for this task:

```
I'm working on Task T005: Implement MsalTokenProvider for BioModelAnalyzer (feature 002-onedrive-msal, branch 002-onedrive-msal).

Please read these files first:
- .specify/specs/002-onedrive-msal/tasks/T005-msal-token-provider.md (this task file)
- .specify/specs/002-onedrive-msal/plan.md
- .specify/specs/002-onedrive-msal/contracts/onedrive-client.md
- .specify/specs/002-onedrive-msal/data-model.md (§1, §2)
- .specify/specs/002-onedrive-msal/research.md (R3, R4)
- src/bma.package/script/onedrive/OneDrive.ts
- src/bma.package/test/OneDriveRepositoryTest.ts
- src/bma.package/karma.conf.js

## Problem Statement

All OneDrive features need one component that owns MSAL: initialisation, silent tokens, interactive login/reconnect, local disconnect, and translating MSAL errors into a few outcomes the rest of BMA understands.

## Goal

A `BMA.OneDrive.MsalTokenProvider` class with a jQuery-Deferred API and unit tests against a stub of `window.msal`.

## What's Already Done

- [x] T001: `window.msal` available on tool.html

## Your Tasks

1. In OneDrive.ts add `declare var msal: any;` and class `MsalTokenProvider` with constructor(settings: OneDriveSettings).
2. `Initialize(): JQueryPromise<void>`: rejects with `{kind:'unavailable', reason}` if `typeof msal === 'undefined'`, if ClientId is empty ('OneDrive is not configured'), or if `new msal.PublicClientApplication(config).initialize()` rejects ('OneDrive sign-in could not be reached'). Config: authority `https://login.microsoftonline.com/common`, `redirectUri` = settings.RedirectUri || `location.origin + '/html/callback.html'`, `cache.cacheLocation = 'localStorage'`.
3. `GetAccount()`: returns the first account from `getAllAccounts()` (or the active account) and calls `setActiveAccount`.
4. `GetToken(forceRefresh?: boolean): JQueryPromise<string>`: `acquireTokenSilent({scopes:['Files.ReadWrite','User.Read'], account, forceRefresh})` → access token; on error, reject with `{kind:'interaction_required'}` for `msal.InteractionRequiredAuthError` (instanceof or errorCode in the interaction-required set), `{kind:'network'}` for network errors, else `{kind:'error', code}`.
5. `LoginInteractive()` → `loginPopup({scopes, prompt:'select_account'})`; `ReconnectInteractive()` → `acquireTokenPopup({scopes, account})`. Both reject with `{kind:'cancelled'}` for user_cancelled / popup closed / timed_out codes and `{kind:'blocked'}` for popup_window_error (check names against `msal.BrowserAuthErrorCodes` in the pinned build and record the list in research.md R3).
6. `Disconnect(): JQueryPromise<void>` → `clearCache({account})` (local only; never logoutPopup/logoutRedirect).
7. Guard: at most one interactive call in flight; a second call returns the same promise.
8. Write test/TestComponents/MsalStub.ts: a configurable fake `window.msal` (PublicClientApplication with initialize/getAllAccounts/acquireTokenSilent/loginPopup/acquireTokenPopup/clearCache returning native Promises; InteractionRequiredAuthError class). Write test/OneDriveTokenProviderTest.ts covering each outcome above. Restore `window.msal` after each test.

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

Central piece for US1–US5. Keeping MSAL behind one class lets the Graph client and connector be tested without the real library.

### Technical Context

MSAL v5: `new PublicClientApplication(cfg)` then `await initialize()`; removed `logout()`; `error.message` is a doc link. TypeScript target is ES5 with no Promise lib: wrap with `var d = $.Deferred(); p.then(v => d.resolve(v), e => d.reject(map(e)));` — declare Promise-returning MSAL values as `any`.

---

## Implementation Checklist

### Part A: Provider class

- [ ] Initialize + config
- [ ] GetAccount/GetToken
- [ ] Interactive + single-flight
- [ ] Disconnect

### Part B: Tests

- [ ] MsalStub
- [ ] Provider tests
- [ ] Run Karma

---

## Acceptance Criteria

- [ ] Initialize rejects with 'unavailable' for: no msal, empty client ID, initialize() failure — and never throws synchronously
- [ ] GetToken maps silent success, interaction-required, network and other errors as specified
- [ ] Interactive calls are single-flight and map cancelled/blocked
- [ ] Disconnect uses clearCache only
- [ ] Unit tests pass; `tsc --noEmit` clean for touched files

---

## Troubleshooting

### Karma cannot find the stub
- Karma loads `test/TestComponents/*.js` before `test/*.js`; make sure tsconfig.test.json compiles the stub (it includes test/**/*.ts).

---

## Completion Notes

> Fill this in when task is complete

**Completed:** 2026-12-10
**Actual Effort:** see session
**Notes:** MsalTokenProvider in OneDrive.ts: Initialize rejects {kind:'unavailable'} for missing library/config/initialize failure; GetToken (silent, forceRefresh), LoginInteractive (loginPopup, select_account), ReconnectInteractive (acquireTokenPopup), Disconnect (clearCache); one interactive call at a time; errors classified by errorCode. MsalStub + 15 specs. Karma: all OneDrive specs pass (322 run; the 19 failures are pre-existing Monaco/Keyframes suites).

---

**Created:** 2026-12-09
**Updated:** 2026-12-09
