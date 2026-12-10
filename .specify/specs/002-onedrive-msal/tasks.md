---
description: "Task list for 002-onedrive-msal"
---

# Tasks: Restore OneDrive Storage with Long-Lived Sessions

**Input**: Design documents from `.specify/specs/002-onedrive-msal/`
**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/onedrive-client.md](contracts/onedrive-client.md), [quickstart.md](quickstart.md)

**Tests**: Included. The constitution requires unit tests for new services, so the token provider, Graph client and connector tasks each include Jasmine/Karma tests. Owner-run manual verification tasks cover real Microsoft sign-in.

**Organization**: Grouped by user story. Story phases are ordered by spec priority, with US5 (fail-soft, P1) first because the connector state machine it introduces is the base for US1/US2.

## Format: `[ID] [P?] [Story] Description — files`

- **[P]**: Can run in parallel (different files, no dependency on incomplete tasks)
- **[Story]**: US1–US5 from spec.md
- Each task links to a self-contained task file with a Context Setup Prompt for a fresh session; every task touches ≤ 5 files.

---

## Phase 1 - Setup

Vendor MSAL, replace the callback page, fix callback headers, ease local config.

- [X] T001 [Pin MSAL and copy its browser files at build time](tasks/T001-pin-msal-vendor-files.md) — `src/bma.package/package.json`, `src/bma.package/package-lock.json`, `src/bma.package/Gruntfile.js`, `src/bma.client/tool.html`
- [X] T002 [P] [Replace callback.html with the MSAL redirect bridge and delete dead sample pages](tasks/T002-callback-redirect-bridge.md) — `src/bma.client/html/callback.html`, `src/bma.client/html/callback.js`, `src/bma.client/html/OneDriveRepository.html`, `src/bma.client/html/OneDriveSample.html`
- [X] T003 [P] [Harden nginx headers for the callback page](tasks/T003-nginx-callback-headers.md) — `config/nginx/bma.conf.template`
- [X] T004 [P] [Let `build.sh run` mount a local config.js for OneDrive testing](tasks/T004-build-sh-mount-config.md) — `build.sh`

---

## Phase 2 - Foundational

Token provider and Graph helper that every story builds on. **No user story work starts before this phase is done.**

- [X] T005 [Implement MsalTokenProvider](tasks/T005-msal-token-provider.md) — `src/bma.package/script/onedrive/OneDrive.ts`, `src/bma.package/test/TestComponents/MsalStub.ts`, `src/bma.package/test/OneDriveTokenProviderTest.ts`
- [X] T006 [Implement the Graph request helper and error mapping](tasks/T006-graph-request-helper.md) — `src/bma.package/script/onedrive/OneDrive.ts`, `src/bma.package/test/OneDriveGraphClientTest.ts`

**Checkpoint**: foundation ready; story phases can begin.

---

## Phase 3 - US5 The tool always starts (P1)

Goal: whatever happens to OneDrive, the tool loads and local storage works (FR-016, FR-017).

**Independent test**: Block `login.microsoftonline.com` or empty the client ID → tool loads, OneDrive control disabled with reason (quickstart items 14–15).

- [X] T007 [US5] [Connector state machine with fail-soft start-up and Unavailable UI](tasks/T007-connector-fail-soft.md) — `src/bma.package/script/onedrive/OneDrive.ts`, `src/bma.package/app.ts`, `src/bma.package/css/StyleSheet.less`, `src/bma.package/test/OneDriveConnectorTest.ts`

---

## Phase 4 - US1 Connect OneDrive and use my models (P1)

Goal: connect with a personal or work/school account and list/open/save/delete/copy models (FR-001–FR-004, FR-009–FR-013). **MVP.**

**Independent test**: Fresh profile → Connect → list shows BioModelAnalyzer models; save/open/delete/copy work; legacy personal-account models open (items 1–6).

- [X] T008 [US1] [Connect flow: sign-in button, popup, waiting state](tasks/T008-connect-flow.md) — `src/bma.package/script/onedrive/OneDrive.ts`, `src/bma.package/app.ts`, `src/bma.package/css/StyleSheet.less`, `src/bma.package/test/OneDriveConnectorTest.ts`
- [X] T009 [US1] [Port IOneDrive operations to Microsoft Graph (parent)](tasks/T009-port-ionedrive-graph.md) — `src/bma.package/script/onedrive/OneDrive.ts`, `src/bma.package/test/OneDriveGraphClientTest.ts`
  - [X] T009a [US1] [Graph: profile, folders and listing with paging](tasks/T009a-graph-folders-listing.md) — `src/bma.package/script/onedrive/OneDrive.ts`, `src/bma.package/test/OneDriveGraphClientTest.ts`
  - [X] T009b [US1] [Graph: save, load, exists, remove](tasks/T009b-graph-file-operations.md) — `src/bma.package/script/onedrive/OneDrive.ts`, `src/bma.package/test/OneDriveGraphClientTest.ts`
- [ ] T010 [US1] [Manual US1 verification with real accounts](tasks/T010-verify-us1-manual.md) — `(no code) .specify/specs/002-onedrive-msal/quickstart.md`

**Checkpoint (MVP)**: with US5 + US1 done, OneDrive works again. MSAL renews tokens silently while the page stays open (up to 24 h), but a reload or new tab needs Connect again until US2 (T011) adds restore-on-load.

---

## Phase 5 - US2 Stay connected for a long session (P1)

Goal: no prompts during a working session, across reloads and tabs (FR-005, FR-006).

**Independent test**: Connect, reload, open a second tab, idle >1 h → no prompts (items 7, 8).

- [X] T011 [US2] [Restore the connection at page load and across tabs](tasks/T011-restore-session.md) — `src/bma.package/script/onedrive/OneDrive.ts`, `src/bma.package/test/OneDriveConnectorTest.ts`
- [ ] T012 [US2] [Manual long-session verification](tasks/T012-verify-us2-manual.md) — `(no code) .specify/specs/002-onedrive-msal/quickstart.md`

---

## Phase 6 - US3 Reconnect without losing work (P2)

Goal: when Microsoft needs the user, a click reconnects and the action completes; nothing is lost (FR-007, FR-008, FR-018).

**Independent test**: Delete MSAL refresh token, edit, save → prompt → reconnect → save completes, editor intact (items 9–11).

- [X] T013 [US3] [Reconnect prompt with pending-action resume](tasks/T013-reconnect-prompt.md) — `src/bma.package/script/onedrive/OneDrive.ts`, `src/bma.package/app.ts`, `src/bma.package/css/StyleSheet.less`, `src/bma.package/test/OneDriveConnectorTest.ts`
- [X] T014 [P] [US3] [Plain-language OneDrive error messages in presenters](tasks/T014-onedrive-error-messages.md) — `src/bma.package/script/presenters/onedrivestoragepresenter.ts`, `src/bma.package/script/presenters/storagepresenter.ts`

---

## Phase 7 - US4 Disconnect OneDrive (P2)

Goal: a visible control disconnects BMA only (FR-014, FR-015).

**Independent test**: Connect, disconnect, reload → disconnected; other Microsoft sites still signed in (item 12).

- [X] T015 [US4] [Disconnect and a visible Connect/Disconnect control](tasks/T015-disconnect-visible-control.md) — `src/bma.package/script/onedrive/OneDrive.ts`, `src/bma.package/app.ts`, `src/bma.package/css/StyleSheet.less`, `src/bma.package/test/OneDriveConnectorTest.ts`

---

## Phase 8 - Polish & Verification

Docs, build/test verification, acceptance and rollout.

- [X] T016 [P] [Update deployment documentation for the new OneDrive setup](tasks/T016-update-deployment-docs.md) — `docs/deployment/PRODUCTION.md`, `docs/deployment/IMPLEMENTATION_SUMMARY.md`, `docs/LinuxDeployment.md`
- [ ] T017 [Build, type-check and test verification](tasks/T017-build-test-verification.md) — `(verification) src/BmaLinuxApi/Dockerfile`, `src/bma.package/karma.conf.js`
- [ ] T018 [Full acceptance and production rollout (owner)](tasks/T018-acceptance-production-rollout.md) — `(no code) .specify/specs/002-onedrive-msal/quickstart.md`

---

## Dependencies & Execution Order

```text
T001 ──▶ T002
T001 ──▶ T005 ──▶ T006 ──▶ T009a ─┐
           │        │      T009b ─┼──▶ T010 (manual US1)
           │        │             │
           └──▶ T007 ──▶ T008 ────┘
                         │
                         ├──▶ T011 ──▶ T012 (manual US2)
                         │      └────▶ T013 (also needs T006) ──▶ (T014 parallel, needs T006)
                         └──▶ T015
T003, T004 independent (Phase 1) ──▶ T016
T001–T015 ──▶ T017 ──▶ T018 (owner: acceptance + production)
```

**Story order**: US5 → US1 (MVP) → US2 → US3 → US4. US4 depends only on US1's connect flow and can run alongside US2/US3.

**Shared-file note**: `OneDrive.ts`, `app.ts`, `StyleSheet.less` and `OneDriveConnectorTest.ts` are edited by several tasks (T005–T015). Tasks marked [P] avoid conflicting edits only in the combinations listed below; otherwise run them sequentially.

## Parallel Opportunities

- **Phase 1**: T002, T003, T004 in parallel (after T001 for T002's file copy; T003/T004 need nothing).
- **Phase 4 (US1)**: T009a → T009b (same files, run in sequence) can proceed alongside T008 in a separate session: T008 edits the connector section of `OneDrive.ts` and `app.ts`, T009 edits the `OneDrive` class section and the Graph test file.
- **Phase 6 (US3)**: T014 (presenters) in parallel with T013 (connector/app.ts).
- **Phase 8**: T016 (docs) in parallel with T017.

Example:

```text
Session A: T008 Connect flow (OneDrive.ts connector section, app.ts)
Session B: T009a then T009b Graph client (OneDrive.ts OneDrive class section, OneDriveGraphClientTest.ts)
```

## Implementation Strategy

1. **MVP**: Phase 1 → Phase 2 → US5 (T007) → US1 (T008, T009, T010). Users can connect and use OneDrive; failure never blocks the tool.
2. **Long sessions**: US2 (T011, T012).
3. **Robustness**: US3 (T013, T014), then US4 (T015).
4. **Ship**: T016, T017, then T018 (owner-run acceptance and production rollout).

Each increment can be deployed on its own; the interim fail-soft fix (eac2473) already protects production in the meantime.

## Owner Prerequisites

- Azure app registered as a Single-page application with redirect URIs for production and `http://localhost:8020/html/callback.html` (quickstart §1). Needed from T008 onward for manual checks.
- Test accounts: personal Microsoft account with legacy BMA models; UCL account; ideally an external organisation account.
