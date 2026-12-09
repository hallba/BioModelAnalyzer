# Task T003: Harden nginx headers for the callback page

**Status:** [ ] Pending | [ ] In Progress | [x] Complete
**Effort:** 30m
**Dependencies:** None
**Phase:** Phase 1 - Setup

**Files:**
- `config/nginx/bma.conf.template`

---

## Context Setup Prompt

Use this prompt to start a fresh Claude Code session for this task:

```
I'm working on Task T003: Harden nginx headers for the callback page for BioModelAnalyzer (feature 002-onedrive-msal, branch 002-onedrive-msal).

Please read these files first:
- .specify/specs/002-onedrive-msal/tasks/T003-nginx-callback-headers.md (this task file)
- .specify/specs/002-onedrive-msal/plan.md
- .specify/specs/002-onedrive-msal/research.md
- .specify/specs/002-onedrive-msal/contracts/onedrive-client.md
- config/nginx/bma.conf.template
- scripts/generate-config.sh

## Problem Statement

The `location = /html/callback.html` block lets any site frame the page (`X-Frame-Options: ALLOWALL`, `frame-ancestors *`), allows js.live.net, and—because it sets its own add_header—drops the server-level security headers (HSTS etc.). MSAL v5's bridge also must not be served with COOP and should be `no-store`.

## Goal

callback.html is served with a tight CSP, no-store, the standard security headers, and no COOP/ALLOWALL.

## What's Already Done

- [x] Spec FR-021 and contract §4 define the headers

## Your Tasks

1. In config/nginx/bma.conf.template, in `location = /html/callback.html`, remove `X-Frame-Options "ALLOWALL"` and the js.live.net CSP.
2. Add: `add_header Content-Security-Policy "default-src 'self'; script-src 'self'; frame-ancestors 'self'" always;`, `add_header Cache-Control "no-store" always;`, `add_header X-Frame-Options "SAMEORIGIN" always;`, and re-declare `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy` exactly as at server level.
3. Do not add any Cross-Origin-Opener-Policy header. Update the comments to describe MSAL's redirect bridge instead of the WL SDK.
4. Validate syntax: render the template with sample values (`DOMAIN=example.org SSL_CERT_PATH=/x SSL_KEY_PATH=/y envsubst '${DOMAIN} ${SSL_CERT_PATH} ${SSL_KEY_PATH}'`) and run `nginx -t` in an `nginx:alpine` container with dummy cert files, or at minimum check braces/semicolons.

## Important Notes

- Production rollout of nginx config is done by the owner in T018; this task only changes the template.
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

nginx does not inherit `add_header` directives into a location that declares its own, so the callback page currently lacks HSTS (research R8).

### Technical Context

`frame-ancestors 'self'` still allows MSAL's silent-renewal iframe, which is same-origin with the tool page.

---

## Implementation Checklist

### Part A: Edit location block

- [ ] Remove permissive headers
- [ ] Add tight headers

### Part B: Validate

- [ ] Render template
- [ ] nginx -t in a container

---

## Acceptance Criteria

- [ ] Rendered config passes `nginx -t` (or the reason it could not be run is recorded)
- [ ] callback location sets CSP `script-src 'self'`, `frame-ancestors 'self'`, `Cache-Control: no-store`, HSTS, nosniff, Referrer-Policy
- [ ] No `ALLOWALL`, no `js.live.net`, no COOP

---

## Completion Notes

> Fill this in when task is complete

**Completed:** 2026-12-09
**Actual Effort:** see session
**Notes:** Rendered template passes nginx -t in nginx:alpine (ssl_stapling warning expected with self-signed cert).

---

**Created:** 2026-12-09
**Updated:** 2026-12-09
