# Task T004: Let `build.sh run` mount a local config.js for OneDrive testing

**Status:** [ ] Pending | [ ] In Progress | [x] Complete
**Effort:** 20m
**Dependencies:** None
**Phase:** Phase 1 - Setup

**Files:**
- `build.sh`

---

## Context Setup Prompt

Use this prompt to start a fresh Claude Code session for this task:

```
I'm working on Task T004: Let `build.sh run` mount a local config.js for OneDrive testing for BioModelAnalyzer (feature 002-onedrive-msal, branch 002-onedrive-msal).

Please read these files first:
- .specify/specs/002-onedrive-msal/tasks/T004-build-sh-mount-config.md (this task file)
- .specify/specs/002-onedrive-msal/plan.md
- .specify/specs/002-onedrive-msal/research.md
- .specify/specs/002-onedrive-msal/contracts/onedrive-client.md
- build.sh
- scripts/generate-config.sh
- docker-compose.production.yml
- .specify/specs/002-onedrive-msal/quickstart.md

## Problem Statement

OneDrive configuration lives in `config.js`, which production generates and mounts. `./build.sh run` mounts nothing, so local OneDrive testing needs a manual `docker run -v`.

## Goal

`./build.sh run` (and `test`) mounts `./config/config.js` read-only at `/app/wwwroot/config.js` when that file exists, and behaves as today when it does not.

## What's Already Done

- [x] Nothing required

## Your Tasks

1. In build.sh, build an optional `CONFIG_MOUNT` array: if `config/config.js` exists, `-v "$(pwd)/config/config.js:/app/wwwroot/config.js:ro"`; print a line saying it is mounted.
2. Use it in both `docker run` commands (handle the empty-array case under `set -u`).
3. Confirm `config/config.js` is git-ignored (check .gitignore); if not, add it, since it may hold a deployment's client ID.
4. Update quickstart §2 in .specify/specs/002-onedrive-msal/quickstart.md to use `scripts/generate-config.sh`-style `config/config.js` + `./build.sh run` instead of the manual docker command.

## Important Notes

- Do not start containers on remote machines; local Docker only.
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

Makes local testing with a real client ID one command.

### Technical Context

build.sh uses `set -euo pipefail`; empty arrays need `${CONFIG_MOUNT[@]+"${CONFIG_MOUNT[@]}"}`.

---

## Implementation Checklist

### Part A: Edit build.sh

- [ ] Optional mount array
- [ ] Use in run and test

### Part B: Docs

- [ ] gitignore check
- [ ] quickstart §2

---

## Acceptance Criteria

- [ ] With config/config.js present, `./build.sh run` serves it at /config.js
- [ ] Without it, behaviour is unchanged
- [ ] config/config.js is not tracked by git
- [ ] quickstart.md §2 updated

---

## Completion Notes

> Fill this in when task is complete

**Completed:** 2026-12-09
**Actual Effort:** see session
**Notes:** build.sh run/test mount config/config.js when present. Added .gitignore entries for config/config.js, config/production.env, config/nginx/bma.conf, config/ssl/, .env*. quickstart §2 updated.

---

**Created:** 2026-12-09
**Updated:** 2026-12-09
