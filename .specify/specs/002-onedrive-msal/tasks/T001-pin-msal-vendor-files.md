# Task T001: Pin MSAL and copy its browser files at build time

**Status:** [ ] Pending | [ ] In Progress | [x] Complete
**Effort:** 1h
**Dependencies:** None
**Phase:** Phase 1 - Setup

**Files:**
- `src/bma.package/package.json`
- `src/bma.package/package-lock.json`
- `src/bma.package/Gruntfile.js`
- `src/bma.client/tool.html`

---

## Context Setup Prompt

Use this prompt to start a fresh Claude Code session for this task:

```
I'm working on Task T001: Pin MSAL and copy its browser files at build time for BioModelAnalyzer (feature 002-onedrive-msal, branch 002-onedrive-msal).

Please read these files first:
- .specify/specs/002-onedrive-msal/tasks/T001-pin-msal-vendor-files.md (this task file)
- .specify/specs/002-onedrive-msal/plan.md
- .specify/specs/002-onedrive-msal/contracts/onedrive-client.md
- .specify/specs/002-onedrive-msal/research.md (R1)
- src/bma.package/package.json
- src/bma.package/Gruntfile.js
- src/BmaLinuxApi/Dockerfile
- src/bma.client/tool.html

## Problem Statement

The new OneDrive sign-in uses @azure/msal-browser, loaded as a plain script (no bundler). The library must be pinned and its UMD build and redirect bridge copied into the served web root at build time, the same way Monaco is copied from node_modules.

## Goal

`window.msal` is defined on tool.html and `js/msal/msal-redirect-bridge.min.js` is served, from a reproducible pinned version.

## What's Already Done

- [x] Interim loading fix committed (eac2473): wl.js removed, OneDrive init fails soft
- [x] Spec and plan committed (593e90a, 20a2dff)

## Your Tasks

1. Add `"@azure/msal-browser": "5.31.1"` (exact, no caret) to devDependencies in src/bma.package/package.json.
2. Regenerate package-lock.json inside a node:20 container (`npm install --legacy-peer-deps --package-lock-only`), not on the host.
3. In Gruntfile.js `copy.prebuild.files`, add copies of `node_modules/@azure/msal-browser/lib/msal-browser.min.js` and `node_modules/@azure/msal-browser/lib/redirect-bridge/msal-redirect-bridge.min.js` to `../bma.client/js/msal/`. Confirm the prebuild task runs after `npm install` in src/BmaLinuxApi/Dockerfile (it does: `npx grunt prebuild`).
4. In src/bma.client/tool.html add `<script src="js/msal/msal-browser.min.js"></script>` after config.js and before tool.js.
5. Build the image and confirm both files exist under /app/wwwroot/js/msal/ in the image and that `typeof msal` is not 'undefined' on tool.html.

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

Microsoft retired the Live SDK; MSAL v5 is the supported library. Microsoft no longer hosts MSAL on a CDN and says to serve the files yourself (research R1).

### Technical Context

MSAL 5.31.1 ships `lib/msal-browser.min.js` (UMD, sets `window.msal`) and `lib/redirect-bridge/msal-redirect-bridge.min.js` (UMD, sets `window.msalRedirectBridge`). `src/bma.client/js/` is untracked in git; vendor files are produced at build time.

---

## Implementation Checklist

### Part A: Pin the dependency

- [ ] Edit package.json
- [ ] Regenerate lock file in a node container

### Part B: Copy files in grunt prebuild

- [ ] Add two copy entries
- [ ] Check paths against the installed package

### Part C: Load on the tool page

- [ ] Add script tag to tool.html
- [ ] docker build and verify files and `window.msal`

---

## Acceptance Criteria

- [ ] package.json pins `@azure/msal-browser` to exactly 5.31.1 and the lock file agrees
- [ ] Built image contains `wwwroot/js/msal/msal-browser.min.js` and `wwwroot/js/msal/msal-redirect-bridge.min.js`
- [ ] tool.html loads MSAL before tool.js; the page still loads (OneDrive remains hidden until later tasks)
- [ ] No file is fetched from a third-party CDN at runtime

---

## Troubleshooting

### Grunt copy fails: file not found
- Check the path in node_modules/@azure/msal-browser/lib/ for the installed version; the redirect bridge is in `lib/redirect-bridge/`.

---

## Completion Notes

> Fill this in when task is complete

**Completed:** 2026-12-09
**Actual Effort:** see session
**Notes:** Pinned @azure/msal-browser 5.31.1; lock regenerated in node:20-slim (also synced Karma deps that were missing from the old lock). Grunt prebuild copies both files to bma.client/js/msal/. Verified in image bma-linux-api:002-dev.

---

**Created:** 2026-12-09
**Updated:** 2026-12-09
