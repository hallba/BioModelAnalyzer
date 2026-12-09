# Task T018: Full acceptance and production rollout (owner)

**Status:** [x] Pending | [ ] In Progress | [ ] Complete
**Effort:** 2h
**Dependencies:** T010, T012, T017
**Phase:** Phase 8 - Polish & Verification

**Files:**
- `(no code) .specify/specs/002-onedrive-msal/quickstart.md`

---

## Context Setup Prompt

Use this prompt to start a fresh Claude Code session for this task:

```
I'm working on Task T018: Full acceptance and production rollout (owner) for BioModelAnalyzer (feature 002-onedrive-msal, branch 002-onedrive-msal).

Please read these files first:
- .specify/specs/002-onedrive-msal/tasks/T018-acceptance-production-rollout.md (this task file)
- .specify/specs/002-onedrive-msal/plan.md
- .specify/specs/002-onedrive-msal/research.md
- .specify/specs/002-onedrive-msal/contracts/onedrive-client.md
- .specify/specs/002-onedrive-msal/quickstart.md
- deploy-production.sh
- docker-compose.production.yml

## Problem Statement

Final acceptance across account types and deployment to biomodelanalyzer.org.

## Goal

All quickstart checklist items pass; production runs the new build with correct config and callback headers.

## What's Already Done

- [x] T017 verification green
- [x] Azure app has the production SPA redirect URI

## Your Tasks

1. Owner runs the remaining checklist items (9–15, 17) locally, including an account from another organisation if available.
2. Owner sets ONEDRIVE_CLIENT_ID / ONEDRIVE_REDIRECT_URI on the production host, regenerates config (`scripts/generate-config.sh`), deploys the rebuilt image and nginx config with `deploy-production.sh`.
3. Owner runs checklist items 1, 5, 8 and 17 against production and records results here.

## Important Notes

- Owner-run task. Agents must not deploy or touch the production host without explicit agreement.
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

Closes the feature.

### Technical Context

Production actions are performed by the owner; agents must ask before any remote action.

---

## Implementation Checklist

### Part A: Acceptance

- [ ] remaining checklist items

### Part B: Rollout

- [ ] config
- [ ] deploy
- [ ] production checks

---

## Acceptance Criteria

- [ ] All checklist items pass or have recorded follow-ups
- [ ] Production callback headers verified with curl
- [ ] OneDrive connect/list/save works on biomodelanalyzer.org

---

## Completion Notes

> Fill this in when task is complete

**Completed:**
**Actual Effort:**
**Notes:**

---

**Created:** 2026-12-09
**Updated:** 2026-12-09
