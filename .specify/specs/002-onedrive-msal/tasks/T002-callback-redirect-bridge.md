# Task T002: Replace callback.html with the MSAL redirect bridge and delete dead sample pages

**Status:** [ ] Pending | [ ] In Progress | [x] Complete
**Effort:** 45m
**Dependencies:** None to edit; T001's build output is needed to test the page in a running image
**Phase:** Phase 1 - Setup

**Files:**
- `src/bma.client/html/callback.html`
- `src/bma.client/html/callback.js`
- `src/bma.client/html/OneDriveRepository.html`
- `src/bma.client/html/OneDriveSample.html`

---

## Context Setup Prompt

Use this prompt to start a fresh Claude Code session for this task:

```
I'm working on Task T002: Replace callback.html with the MSAL redirect bridge and delete dead sample pages for BioModelAnalyzer (feature 002-onedrive-msal, branch 002-onedrive-msal).

Please read these files first:
- .specify/specs/002-onedrive-msal/tasks/T002-callback-redirect-bridge.md (this task file)
- .specify/specs/002-onedrive-msal/plan.md
- .specify/specs/002-onedrive-msal/contracts/onedrive-client.md
- .specify/specs/002-onedrive-msal/research.md (R2)
- src/bma.client/html/callback.html

## Problem Statement

MSAL v5 requires the redirect URI to be a dedicated bridge page that calls `broadcastResponseToMainFrame()`. The current callback.html hand-parses implicit-flow tokens, which is now wrong. Two sample pages still load the dead wl.js.

## Goal

callback.html is a minimal bridge page with no inline script; sample pages are gone.

## What's Already Done

- [x] T001: build copies `msal-redirect-bridge.min.js` to `js/msal/`

## Your Tasks

1. Replace src/bma.client/html/callback.html with: doctype, `<meta charset="utf-8">`, static `<title>Signing in to OneDrive</title>`, a short 'Completing sign-in…' paragraph, `<script src="../js/msal/msal-redirect-bridge.min.js"></script>` and `<script src="callback.js"></script>`.
2. Create src/bma.client/html/callback.js (committed) containing only `msalRedirectBridge.broadcastResponseToMainFrame();` wrapped in a try/catch that writes a generic message to the page on failure (no token or URL logging).
3. Delete src/bma.client/html/OneDriveRepository.html and src/bma.client/html/OneDriveSample.html with `git rm`.
4. grep the repo (excluding node_modules, defunct/) for `js.live.net`, `wl.js`, `OneDriveSample`, `OneDriveRepository.html` and fix any remaining references.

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

Entra sends Cross-Origin-Opener-Policy on /authorize, so MSAL v5 can no longer read the popup URL; the bridge broadcasts the response back over BroadcastChannel (research R2).

### Technical Context

Keeping script external lets nginx serve the page with `script-src 'self'` (T003). Do not create a PublicClientApplication or call handleRedirectPromise on this page.

---

## Implementation Checklist

### Part A: Bridge page

- [ ] Rewrite callback.html
- [ ] Add callback.js

### Part B: Clean-up

- [ ] git rm the two sample pages
- [ ] grep for leftovers

---

## Acceptance Criteria

- [ ] callback.html contains no inline script and no token parsing
- [ ] callback.js only calls the bridge
- [ ] No `js.live.net` / `wl.js` references remain outside defunct/ and comments explaining history
- [ ] Sample pages deleted

---

## Completion Notes

> Fill this in when task is complete

**Completed:** 2026-12-09
**Actual Effort:** see session
**Notes:** callback.html is the bridge page; callback.js lives at src/bma.client/html/callback.js (tracked, no force-add needed). Sample pages deleted and their entries removed from the defunct bma.client.csproj and both selfhost.wxs files.

---

**Created:** 2026-12-09
**Updated:** 2026-12-09
