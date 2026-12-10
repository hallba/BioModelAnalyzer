# Implementation Plan: Restore OneDrive Storage with Long-Lived Sessions

**Branch**: `002-onedrive-msal` | **Date**: 2026-12-09 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `.specify/specs/002-onedrive-msal/spec.md`

## Summary

Replace the retired Live SDK in BMA's OneDrive integration with MSAL.js v5, using the auth code flow
with PKCE against an Azure app registered as a single-page application, and replace `api.onedrive.com`
with Microsoft Graph.

- **Sessions**: silent token renewal and an MSAL cache in `localStorage` keep users connected through a
  working session, including reloads and new tabs. When Microsoft needs the user again, a click-triggered
  Reconnect prompt resumes the pending action without touching the editor model.
- **Containment**: the change sits in `script/onedrive/OneDrive.ts`, behind the unchanged `IOneDrive`
  and `IOneDriveConnector` interfaces.
- **Supporting changes**: a small storage-panel UI change (Connect/Disconnect label, Reconnect prompt),
  a new MSAL redirect-bridge `callback.html`, two vendor files copied from npm at build time, and
  corrected nginx headers for the callback page.

## Technical Context

**Language/Version**: TypeScript 4.9 (`target: ES5`, namespace modules, no bundler), HTML; nginx config.
**Primary Dependencies**:
- `@azure/msal-browser` 5.31.1, exact pin; UMD build plus redirect bridge copied by grunt.
- Microsoft Graph v1.0, called via jQuery `$.ajax`.
- jQuery 2.1.4 and jQuery UI (existing).

**Storage**: user's OneDrive (folders `BioModelAnalyzer`, `BioModelAnalyzerMotifs`); MSAL token cache
in browser `localStorage` (encrypted by MSAL with a session-cookie key).
**Testing**:
- Jasmine via Karma (`src/bma.package/karma.conf.js`), with new unit tests for the Graph client and the
  connection state machine, MSAL and `$.ajax` stubbed.
- Existing `test/OneDriveRepositoryTest.ts` stays green.
- Manual end-to-end checklist with real accounts (quickstart.md).

**Target Platform**: current evergreen browsers (Chrome, Edge, Firefox, Safari). The server is the
existing BmaLinuxApi container behind nginx; no server code changes.
**Project Type**: web frontend change within an existing web application.
**Performance Goals**: OneDrive list shown within 5 s of sign-in completing (spec US1); per-call token
lookup served from MSAL cache with no network in the common case.
**Constraints**:
- Interactive sign-in only from user gestures.
- Must not block app start-up.
- No server-side token storage.
- `callback.html` must be served without COOP.
- TypeScript output is ES5, so no `async/await`; MSAL Promises are bridged to jQuery Deferreds.

**Scale/Scope**: about 250–400 hand-written lines across about 8 files; no BMA API changes.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / rule | Assessment | Status |
|---|---|---|
| 1. Cross-Platform First | Browser-only change; MSAL and Graph are platform-neutral | PASS |
| 2. Self-Contained Deployment | MSAL files are served from our own origin (no CDN); configuration via existing env vars `ONEDRIVE_CLIENT_ID` / `ONEDRIVE_REDIRECT_URI` | PASS |
| 3. API Compatibility | BMA REST API unchanged; internal `IOneDrive`/`IOneDriveConnector` signatures frozen | PASS |
| 4. Leverage Existing Work / "Preserve the TypeScript frontend as-is" | Minimal, contained edits to one module plus small UI hooks; all other frontend code untouched. The constitution's "as-is" targets platform porting; repairing a broken third-party integration is in its spirit | PASS (noted) |
| Prohibited: Azure-specific storage for core functionality; must work offline | OneDrive stays optional; local storage remains the core path and works with no network to Microsoft (FR-016) | PASS |
| Optional: Azure SDK only for optional cloud features | MSAL/Graph used only for the optional OneDrive feature | PASS |
| Testing: new services have unit tests | New Graph client and connection state machine get Jasmine unit tests | PASS |
| Security: no hardcoded credentials | Client ID is public configuration from env; no secrets (public client) | PASS |
| Security: log errors without internals | MSAL v5 hashes logs; we log error codes only, never tokens | PASS |
| Build environment: verify via Docker | Build verified with `docker build`; TypeScript checked separately because the Dockerfile ignores `tsc` failures (R9) | PASS (with explicit tsc check) |
| Port configuration | No new ports (8020 unchanged) | PASS |

**Post-design re-check (after Phase 1)**: unchanged; all PASS. Research found a constitution
inaccuracy unrelated to this feature (runtime image name, R10), to be corrected separately.

## Project Structure

### Documentation (this feature)

```text
.specify/specs/002-onedrive-msal/
├── spec.md               # Feature specification
├── plan.md               # This file
├── research.md           # Phase 0: decisions R1–R10
├── data-model.md         # Phase 1: config, connection state machine, OneDrive layout
├── quickstart.md         # Phase 1: Azure registration, local run, manual test checklist
├── contracts/
│   └── onedrive-client.md  # Frozen TS interfaces + Graph/MSAL call mapping + headers
├── checklists/
│   └── requirements.md   # Spec quality checklist
└── tasks.md              # Phase 2 (/local.tasks, not created here)
```

### Source Code (repository root)

```text
src/bma.package/
├── package.json                         # + "@azure/msal-browser": "5.31.1" (exact)
├── Gruntfile.js                         # copy:prebuild: msal-browser.min.js, msal-redirect-bridge.min.js → ../bma.client/js/msal/
├── karma.conf.js                        # + new test files (and a stub for window.msal)
├── app.ts                               # Connect/Disconnect label + Reconnect prompt wiring; Unavailable state in OneDrive switcher
├── script/onedrive/
│   ├── OneDrive.ts                      # REWRITE: MsalTokenProvider, OneDriveConnector (state machine), OneDrive (Graph client)
│   └── OneDriveRepository.ts            # unchanged (interfaces frozen)
├── script/presenters/storagepresenter.ts  # keep try/catch; possibly surface reconnect messages (0–15 lines)
└── test/
    ├── OneDriveGraphClientTest.ts       # NEW: Graph mapping, paging, errors, 401 retry
    └── OneDriveConnectorTest.ts         # NEW: state transitions, fail-soft, disconnect

src/bma.client/
├── tool.html                            # + <script src="js/msal/msal-browser.min.js"> before tool.js
├── html/callback.html                   # REPLACE: MSAL redirect bridge page
├── js/msal/callback.js                  # NEW (committed): msalRedirectBridge.broadcastResponseToMainFrame();
├── html/OneDriveRepository.html         # DELETE (dead Live SDK sample)
└── html/OneDriveSample.html             # DELETE (dead Live SDK sample)

config/nginx/bma.conf.template           # callback.html location: CSP/no-store/security headers, no ALLOWALL, no COOP
build.sh                                 # optional: `run` mounts ./config/config.js into the container when present (local OneDrive testing)
```

Note: `src/bma.client/js/` is not tracked in git; vendor files are copied there at build time. Only
`js/msal/callback.js` is ours. It must be force-added, or placed at `src/bma.client/html/callback.js`
instead (decide at implementation and keep the CSP `script-src 'self'` either way).

**Structure Decision**: existing layout; no new projects. All logic stays in `OneDrive.ts`, organised as
three classes:

1. `MsalTokenProvider`: owns `PublicClientApplication`, `initialize()`, `getToken()`,
   `loginInteractive()`, `reconnectInteractive()`, `disconnect()` (`clearCache`). It converts MSAL
   Promises to jQuery Deferreds and classifies errors into `interaction_required`, `cancelled` and
   `unavailable`.
2. `OneDrive` (implements `IOneDrive`): the Graph client per contract §2.3. A `graph(method, pathOrUrl,
   body?)` helper takes a token from the provider, sets the Bearer header, accepts absolute nextLink
   URLs, retries a 401 once with `forceRefresh`, and on `interaction_required` hands off to the
   connector's reconnect flow and returns a pending Deferred.
3. `OneDriveConnector` (implements `IOneDriveConnector`): the state machine in data-model.md §2. It
   draws the Connect/Disconnect button inside `#signin`, keeping `$("#signin :button").click()` in
   `app.ts` working, and runs the Reconnect prompt and pending-action queue.

## Implementation Phases (for `/local.tasks`)

1. **Vendor and build plumbing**: package.json pin; Gruntfile copy; `tool.html` script tag;
   redirect-bridge `callback.html` plus `callback.js`; delete the sample pages. *Check*: built
   `wwwroot` contains `js/msal/*.min.js`; `window.msal` is defined on the tool page.
2. **Token provider and connector (US5 fail-soft first, then US1 connect, US4 disconnect)**: the
   `Unavailable` paths (no MSAL, empty client ID, `initialize()` rejection) come before the happy path.
   *Check*: tool loads with MSAL blocked or config empty; connect and disconnect work locally against
   the dev redirect URI.
3. **Graph client (US1)**: port all `IOneDrive` methods; paging; download via downloadUrl; error
   mapping; `EnumerateSharedWithMeFiles → []`. *Check*: unit tests; manual save, list, open, delete and
   copy both ways with a personal account, including models saved by the old integration.
4. **Session continuity (US2, US3)**: restore at page load; per-call silent tokens; 401 retry;
   Reconnect prompt with pending-action resume; "Waiting for Microsoft sign-in…" with Cancel.
   *Check*: reload and new-tab reconnect; simulated expiry (clear MSAL refresh token) shows the prompt
   and resumes a save with the editor model intact.
5. **UI polish (US4)**: visible Connect/Disconnect label; Unavailable tooltip; plain-language messages.
6. **nginx headers**: callback location per contract §4. *Check*: `curl -I` on `/html/callback.html`
   shows CSP, `no-store`, HSTS, and no COOP or ALLOWALL.
7. **Verification**: `docker build`, explicit `tsc --noEmit` review of touched files, Karma tests,
   manual checklist in quickstart.md with personal, UCL and external accounts.

## Risks

| Risk | Mitigation |
|---|---|
| Users at other organisations blocked by consent policy (unverified publisher) | Owner pursues publisher verification separately; BMA stays usable locally; message explains |
| Browser restart / Safari storage clearing forces reconnect more often than "24 h" suggests | Accepted (spec Assumptions); Reconnect prompt is one click and often closes by itself |
| `$select` with `@microsoft.graph.downloadUrl` not honoured | Fallback to `select=` (R5) |
| Popup closed by user is undetectable for up to 60 s | "Waiting…" UI with Cancel |
| MSAL minor update changes behaviour | Exact version pin; update deliberately |
| Pre-existing TypeScript errors hide new ones (`tsc || true`) | Explicit `tsc --noEmit` check on touched files during verification |

## Complexity Tracking

No constitution violations requiring justification.
