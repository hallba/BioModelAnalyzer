# Task T016: Update deployment documentation for the new OneDrive setup

**Status:** [ ] Pending | [ ] In Progress | [x] Complete
**Effort:** 45m
**Dependencies:** T003, T004
**Phase:** Phase 8 - Polish & Verification

**Files:**
- `docs/deployment/PRODUCTION.md`
- `docs/deployment/IMPLEMENTATION_SUMMARY.md`
- `docs/LinuxDeployment.md`

---

## Context Setup Prompt

Use this prompt to start a fresh Claude Code session for this task:

```
I'm working on Task T016: Update deployment documentation for the new OneDrive setup for BioModelAnalyzer (feature 002-onedrive-msal, branch 002-onedrive-msal).

Please read these files first:
- .specify/specs/002-onedrive-msal/tasks/T016-update-deployment-docs.md (this task file)
- .specify/specs/002-onedrive-msal/plan.md
- .specify/specs/002-onedrive-msal/research.md
- .specify/specs/002-onedrive-msal/contracts/onedrive-client.md
- docs/deployment/PRODUCTION.md
- docs/deployment/IMPLEMENTATION_SUMMARY.md
- docs/LinuxDeployment.md
- .specify/specs/002-onedrive-msal/quickstart.md

## Problem Statement

Deployment docs describe the old Live SDK app registration and callback behaviour.

## Goal

Docs describe the SPA registration, ONEDRIVE_* variables, config.js generation, and callback headers, pointing to quickstart.md.

## What's Already Done

- [x] T003 nginx change
- [x] T004 build.sh change

## Your Tasks

1. grep the three docs for OneDrive/Live/wl.js/callback and replace outdated instructions.
2. Document: Azure SPA registration (summary + link to .specify/specs/002-onedrive-msal/quickstart.md §1), `ONEDRIVE_CLIENT_ID`/`ONEDRIVE_REDIRECT_URI`, `scripts/generate-config.sh` → `config/config.js` mount, callback header requirements (no COOP).
3. Do not include any real client ID.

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

Keeps operators' docs accurate.

### Technical Context

Docs only.

---

## Implementation Checklist

### Part A: Docs

- [ ] find outdated sections
- [ ] rewrite

---

## Acceptance Criteria

- [ ] No doc instructs Live SDK / implicit-flow setup
- [ ] SPA registration and env vars documented

---

## Completion Notes

> Fill this in when task is complete

**Completed:** 2026-12-10
**Actual Effort:** see session
**Notes:** PRODUCTION.md: SPA platform, Files.ReadWrite + User.Read (no admin consent), callback header pitfalls and curl check. IMPLEMENTATION_SUMMARY.md updated. LinuxDeployment.md has no OneDrive content; unchanged.

---

**Created:** 2026-12-09
**Updated:** 2026-12-09
