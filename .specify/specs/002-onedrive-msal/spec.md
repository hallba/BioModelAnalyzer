# Feature Specification: Restore OneDrive Storage with Long-Lived Sessions

**Feature Branch**: `002-onedrive-msal`
**Created**: 2026-12-09
**Status**: Draft
**Input**: User description: "Restore OneDrive storage in the BMA web tool by replacing the retired Microsoft Live SDK (js.live.net wl.js, WL.*) with MSAL.js (@azure/msal-browser) using auth code + PKCE against an Azure app registered as a Single-page application, and Microsoft Graph (/me/drive) in place of api.onedrive.com. Users connect once and stay connected for a long session: silent token renewal, MSAL cache in localStorage so reloads/new tabs reconnect automatically for up to the 24h SPA refresh-token lifetime, and a click-triggered "Reconnect to OneDrive" prompt (no lost work) when interaction is required. Sign-out is BMA-only. OneDrive init must fail soft so storage failures never block app start-up. Keep IOneDrive/IOneDriveConnector interfaces; changes centred on src/bma.package/script/onedrive/OneDrive.ts, html/callback.html, tool.html, nginx callback CSP; delete dead sample pages. Existing personal-account models must remain visible."

## Background

BMA lets users keep models in their own OneDrive as well as in browser-local storage. The sign-in
library BMA relied on was retired by Microsoft and its download host no longer exists. An interim fix
(branch `fix/onedrive-loading`) stops this from blocking the tool, but OneDrive is currently
unavailable to every user. This feature restores OneDrive storage on a supported Microsoft sign-in
platform, and makes a connection last for a typical working session rather than an hour.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Connect OneDrive and use my models (Priority: P1)

A researcher opens the BMA tool, chooses OneDrive in the model storage panel, signs in with their
Microsoft account (personal, or work/school), and sees the BMA models stored in their OneDrive. They
can open a model, save the current model, overwrite an existing model, delete a model, and copy
models between OneDrive and local storage.

**Why this priority**: This is the feature. Without it OneDrive storage does not exist at all.

**Independent Test**: With a test Microsoft account, connect from a fresh browser profile, save a new
model, reload the list, open the model, delete it. Delivers working cloud storage on its own.

**Acceptance Scenarios**:

1. **Given** a user who has never connected, **When** they choose to connect OneDrive and complete
   Microsoft sign-in and consent, **Then** the storage panel shows OneDrive as connected and lists
   their BMA models within 5 seconds of the sign-in window closing.
2. **Given** a connected user with a model open, **When** they save it to OneDrive, **Then** the model
   appears in their OneDrive model list and in their BMA folder when viewed on the OneDrive website.
3. **Given** a connected user, **When** they open a model from the OneDrive list, **Then** the model
   loads in the editor exactly as saved.
4. **Given** a user with a personal Microsoft account who saved models with BMA's previous OneDrive
   integration, **When** they connect, **Then** those models are listed and open correctly.
5. **Given** a connected user, **When** they copy a model from local storage to OneDrive, or from
   OneDrive to local storage, **Then** it appears in the destination list.

---

### User Story 2 - Stay connected for a long session (Priority: P1)

Once connected, the researcher works for hours, reloads the page, and opens BMA in a second tab,
without being asked to sign in again.

**Why this priority**: An hourly re-sign-in was explicitly rejected as unacceptable; a connection that
does not last makes OneDrive impractical for real work.

**Independent Test**: Connect, then keep using OneDrive actions periodically over at least 8 hours,
including page reloads and a new tab, and count sign-in prompts (expected: none).

**Acceptance Scenarios**:

1. **Given** a user who connected less than 24 hours ago, **When** they perform any OneDrive action,
   **Then** it succeeds without any sign-in window or prompt, even if more than an hour has passed.
2. **Given** a user who connected less than 24 hours ago, **When** they reload the page or open BMA in
   a new tab in the same browser, **Then** OneDrive reconnects automatically on page load with no
   user action.
3. **Given** a connected user, **When** their access is renewed in the background, **Then** nothing
   about the renewal is visible to them.

---

### User Story 3 - Reconnect without losing work (Priority: P2)

When Microsoft requires the user to sign in again (roughly 24 hours after connecting, or after a
password change or revoked session), the next OneDrive action tells the user that OneDrive needs
reconnecting. One click reconnects them, and the action they were attempting then completes. The model
in the editor is never lost.

**Why this priority**: Re-authentication is unavoidable on this platform; how it is handled decides
whether users lose work or trust.

**Independent Test**: Connect, then invalidate the stored sign-in (clear it, or revoke the app's access
from the Microsoft account page), edit a model and save to OneDrive; verify the prompt, reconnect, and
that the save completes with the edited model intact.

**Acceptance Scenarios**:

1. **Given** a user whose sign-in requires renewal, **When** they attempt a OneDrive action, **Then**
   BMA shows a "Reconnect to OneDrive" prompt and does not open a sign-in window unprompted.
2. **Given** the reconnect prompt, **When** the user clicks to reconnect and completes Microsoft
   sign-in (or Microsoft signs them in without asking), **Then** the original action completes without
   being repeated by the user.
3. **Given** the reconnect prompt, **When** the user dismisses it or sign-in fails, **Then** the model
   in the editor is unchanged, local storage remains usable, and the user is told the OneDrive action
   did not happen.

---

### User Story 4 - Disconnect OneDrive (Priority: P2)

A user, perhaps on a shared computer, disconnects OneDrive from BMA. BMA forgets the connection, clears
the OneDrive list and returns to local storage. Their other Microsoft services in that browser are
unaffected.

**Why this priority**: Required for shared machines, given that connections persist across reloads.

**Independent Test**: Connect, disconnect, reload the page; verify OneDrive is not connected and that
signing in to another Microsoft site in the same browser was not affected.

**Acceptance Scenarios**:

1. **Given** a connected user, **When** they choose to disconnect, **Then** the OneDrive list is
   cleared, local storage becomes active, and a page reload does not reconnect OneDrive.
2. **Given** a user who disconnected, **When** they visit another Microsoft service in the same
   browser, **Then** they are still signed in there.
3. **Given** the storage panel, **When** a user looks for how to connect or disconnect, **Then** a
   visible control labelled for that purpose is available (not only a right-click action).

---

### User Story 5 - The tool always starts (Priority: P1)

Whatever happens to OneDrive sign-in (the sign-in service unreachable, the sign-in component failing
to load, misconfiguration, a browser that blocks pop-ups or third-party cookies), the BMA tool loads
and local storage works.

**Why this priority**: The outage that prompted this feature was OneDrive failure blocking the whole
tool. This must never recur.

**Independent Test**: Block the Microsoft sign-in domains in the browser (or remove the OneDrive
configuration) and load the tool.

**Acceptance Scenarios**:

1. **Given** Microsoft sign-in cannot be reached, **When** a user opens the tool, **Then** the tool
   finishes loading, local storage works, and the OneDrive control is shown as unavailable with an
   explanation.
2. **Given** no OneDrive configuration is deployed, **When** a user opens the tool, **Then** the tool
   loads normally and the OneDrive control is shown as unavailable.

---

### Edge Cases

- The browser blocks the sign-in window: sign-in is only ever started by a user click; if the window is
  still blocked, the user is told to allow pop-ups for the site.
- The user closes the sign-in window without finishing: BMA cannot detect this immediately; while
  waiting it shows "Waiting for Microsoft sign-in…" with a Cancel option, and after at most 60 seconds
  (or on Cancel) returns to local storage with a brief notice, without an error dialog.
- The user restarts the browser: the stored connection cannot be reused (unless they chose Microsoft's
  "Keep me signed in"), so the next OneDrive action shows the Reconnect prompt.
- The user's organisation requires administrator approval for BMA: the user sees Microsoft's approval
  message; BMA remains usable with local storage.
- The user declines consent: same as above.
- The browser blocks third-party cookies: connected sessions still last up to 24 hours; only fully
  silent reconnection after that point is unavailable, so the reconnect prompt is shown instead.
- Two BMA tabs are open and the user disconnects in one: the other tab treats OneDrive as disconnected
  on its next OneDrive action.
- A save fails partway (network loss): the user is told the save failed; the model in the editor is
  kept.
- The user's OneDrive has no BMA folder yet: it is created on first save, as today.
- More than one page of models exists in the BMA folder: all models are listed.
- "Shared with me" models: listed if the Microsoft service still offers this for the account type;
  otherwise the section is hidden rather than showing an error.

## Requirements *(mandatory)*

### Functional Requirements

**Connection**

- **FR-001**: Users MUST be able to connect BMA to OneDrive with a personal Microsoft account or a
  work/school account.
- **FR-002**: Sign-in MUST use Microsoft's currently supported sign-in method for browser applications
  (authorisation code with proof key), and MUST NOT use the retired Live SDK or the implicit flow.
- **FR-003**: BMA MUST request only the access it needs: read and write the user's files, and basic
  sign-in profile.
- **FR-004**: Sign-in windows MUST only be opened as the direct result of a user click.

**Session lifetime**

- **FR-005**: While a connection is valid, BMA MUST renew access in the background without user
  interaction, so that no prompt appears during the first 24 hours after connecting.
- **FR-006**: The connection MUST persist across page reloads and new tabs within the same browser
  session until it expires or the user disconnects. After a full browser restart, the next OneDrive
  action MAY require reconnecting (FR-007).
- **FR-007**: When Microsoft requires the user to sign in again, BMA MUST show a "Reconnect to
  OneDrive" prompt at the user's next OneDrive action and, after successful reconnection, complete that
  action.
- **FR-008**: No reconnection or failure path may discard or alter the model open in the editor.

**Storage operations** (parity with the previous integration)

- **FR-009**: Connected users MUST be able to list, open, save (create and overwrite), and delete
  models in their BMA OneDrive folder, and save motifs.
- **FR-010**: Users MUST be able to copy models between local storage and OneDrive in both directions.
- **FR-011**: Models saved by the previous OneDrive integration in personal accounts MUST be listed and
  open correctly.
- **FR-012**: Listing MUST include all models in the BMA folder regardless of count.
- **FR-013**: BMA SHOULD list models shared with the user where the Microsoft service supports it, and
  MUST hide that section without error where it does not.

**Disconnection**

- **FR-014**: Users MUST be able to disconnect OneDrive from a visible control in the storage panel.
- **FR-015**: Disconnecting MUST remove BMA's stored connection from the browser and MUST NOT sign the
  user out of other Microsoft services.

**Resilience**

- **FR-016**: Failure of any part of OneDrive sign-in or storage, including at start-up, MUST NOT
  prevent the tool from loading or local storage from working.
- **FR-017**: When OneDrive is unavailable, the OneDrive control MUST show that it is unavailable and
  why (e.g. "OneDrive sign-in could not be reached").
- **FR-018**: All OneDrive errors shown to users MUST be in plain language and state whether the action
  happened.

**Configuration and clean-up**

- **FR-019**: The Microsoft application identity and return address MUST be configurable per
  deployment without code changes, using the existing deployment configuration mechanism.
- **FR-020**: The retired Live SDK MUST be removed from all pages, including the obsolete OneDrive
  sample pages, which MUST be deleted.
- **FR-021**: The sign-in return page MUST NOT be embeddable by other websites and MUST keep the site's
  standard security headers.

### Key Entities

- **OneDrive connection**: a user's authorisation for BMA to use their OneDrive in one browser profile;
  has an account (name/identifier), a state (connected, needs reconnect, disconnected, unavailable) and
  an expiry (about 24 hours after interactive sign-in).
- **BMA OneDrive folder**: the folder in the user's OneDrive holding their BMA models; created on first
  save.
- **Model file**: a saved BMA model (and motifs) in that folder; has a name, identifier and content.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A first-time user can connect OneDrive and see their model list in under 1 minute,
  including Microsoft sign-in and consent.
- **SC-002**: A user working for 8 hours with periodic OneDrive use, including page reloads and a
  second tab, is asked to sign in 0 times after the initial connection.
- **SC-003**: In 100% of tested reconnection and failure scenarios (expired connection, revoked access,
  declined consent, closed sign-in window, network loss during save), the model in the editor is
  unchanged.
- **SC-004**: In 100% of tested OneDrive failure conditions (sign-in unreachable, component not loaded,
  missing configuration), the tool finishes loading and local save/load works.
- **SC-005**: 100% of models saved by the previous integration in a test personal account are listed
  and open correctly after migration.
- **SC-006**: All storage actions available before the Live SDK retirement (list, open, save,
  overwrite, delete, copy both ways, save motif) work for both a personal and a work/school account.

## Assumptions

- The project owner registers and administers the Microsoft application (single-page application
  platform, personal plus work/school accounts, return address on biomodelanalyzer.org and a local
  development address) and supplies its identifier.
- Users at organisations that restrict consent to unverified apps may need administrator approval;
  publisher verification is pursued separately and is not a blocker for this feature.
- The 24-hour limit on silent renewal is set by Microsoft for browser applications and is accepted;
  sessions longer than a day without any prompt are out of scope.
- Keeping the connection in browser storage (so it survives reloads) is accepted, with the visible
  disconnect control as the mitigation for shared computers. The sign-in platform protects this stored
  connection with a key that lasts for the browser session, so a browser restart normally means
  reconnecting; this is accepted.
- Disconnect affects BMA only.
- The existing storage panel layout is kept; changes are limited to connection status, the
  connect/disconnect control and the reconnect prompt.

## Dependencies

- Microsoft application registration and its identifier (owner-provided).
- Deployment configuration (`ONEDRIVE_CLIENT_ID`, `ONEDRIVE_REDIRECT_URI`) set on production.
- Interim fail-soft fix from `fix/onedrive-loading` (this branch is based on it).

## Out of Scope

- Server-side sign-in or token storage (multi-day sessions).
- Other cloud storage providers.
- Microsoft's hosted file picker.
- Redesign of the model storage panel beyond the controls listed above.
