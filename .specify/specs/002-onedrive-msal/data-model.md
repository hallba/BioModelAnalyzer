# Data Model: Restore OneDrive Storage with Long-Lived Sessions

**Feature**: 002-onedrive-msal | **Date**: 2026-12-09

This feature adds no server-side data. All state lives in the browser (MSAL cache) or in the user's
OneDrive. This document describes the client-side entities, their states and the OneDrive layout.

## 1. OneDriveConfig

Deployment configuration, read once at start-up.

| Field | Source | Rules |
|---|---|---|
| `clientId` | `window.BMA_CONFIG.onedriveappid` (from `ONEDRIVE_CLIENT_ID` via `scripts/generate-config.sh`), else `version.onedriveappid` | Non-empty GUID; if empty, the connection state is `Unavailable` ("OneDrive is not configured") |
| `redirectUri` | `window.BMA_CONFIG.onedriveredirecturl` (from `ONEDRIVE_REDIRECT_URI`), else `version.onedriveredirecturl`, else `{origin}/html/callback.html` | Must be same origin as the tool and registered on the Azure app as an SPA redirect URI |
| `authority` | constant | `https://login.microsoftonline.com/common` (personal + work/school accounts) |
| `scopes` | constant | `Files.ReadWrite`, `User.Read` (MSAL adds `openid profile offline_access`) |

The existing `OneDriveSettings(clientId, redirectUri, signinElementId)` class carries these fields; its
constructor signature is kept.

## 2. OneDriveConnection (state machine)

One per page. Owned by the connector (`OneDriveConnector` in `OneDrive.ts`). Each tab has its own, sharing
the MSAL cache in `localStorage`.

| Field | Meaning |
|---|---|
| `state` | One of the states below |
| `account` | MSAL `AccountInfo` (home account id, username, name) when known |
| `reason` | Plain-language text for `Unavailable` (e.g. "OneDrive sign-in could not be reached") |

### States

| State | Meaning | UI (storage panel OneDrive control) |
|---|---|---|
| `Unavailable` | MSAL not loaded, config missing, or MSAL failed to initialise | Disabled, tooltip shows `reason` |
| `Disconnected` | No cached account | "Connect OneDrive" |
| `Connecting` | Interactive popup open, or silent restore at page load in progress | Busy indicator |
| `Connected` | A token can be obtained silently | "Disconnect"; OneDrive list shown |
| `NeedsReconnect` | Cached account exists but Microsoft requires interaction | "Reconnect to OneDrive" prompt on next OneDrive action |

### Transitions

```text
start ──(MSAL missing / config empty / init throws)──▶ Unavailable   [terminal for this page load]
start ──(init ok, no cached account)─────────────────▶ Disconnected
start ──(init ok, cached account)────────────────────▶ Connecting ──silent ok──▶ Connected
                                                                   └─interaction required──▶ NeedsReconnect
                                                                   └─network error─────────▶ NeedsReconnect (retry on next action)
Disconnected ──user click: connect──▶ Connecting ──popup ok──▶ Connected
                                                  └─popup closed / consent declined / blocked──▶ Disconnected (notice)
Connected ──token call: interaction required──▶ NeedsReconnect   (pending action held, not discarded)
NeedsReconnect ──user click: reconnect──▶ Connecting ──ok──▶ Connected (pending action resumes)
                                                      └─fails / dismissed──▶ NeedsReconnect (pending action rejected with "not saved/loaded" message)
Connected | NeedsReconnect ──user click: disconnect──▶ Disconnected (account removed from MSAL cache)
```

Mapping to existing callbacks (unchanged `IOneDriveConnector.Enable(onLogin, onLoginFailed, onLogout)`):

- entering `Connected` from any other state → `onLogin(oneDrive)` once per transition
- popup failure → `onLoginFailed({ error, error_description })`
- entering `Disconnected` from `Connected`/`NeedsReconnect` → `onLogout(...)`
- `NeedsReconnect` does **not** call `onLogout`: the OneDrive presenter and list stay in place so the
  pending action can resume.

### Validation rules

- Interactive sign-in (`loginPopup` / `acquireTokenPopup`) only from a user-gesture handler (FR-004).
- At most one interactive request at a time; a second click while `Connecting` is ignored.
- Disconnect removes only BMA's account entry from the MSAL cache; no Microsoft-wide logout (FR-015).

## 3. PendingAction

An OneDrive operation (save, load, delete, list) that hit `NeedsReconnect`.

| Field | Meaning |
|---|---|
| `retry` | Function re-issuing the Graph request with a fresh token |
| `deferred` | The jQuery Deferred returned to the caller; resolved after successful retry, rejected if reconnect fails or is dismissed |

Rules: the editor model is never touched by this path (FR-008). Only the most recent pending action per
operation is kept; older ones are rejected when superseded.

## 4. OneDrive layout (unchanged)

| Item | Location in user's OneDrive | Notes |
|---|---|---|
| Model folder | `/BioModelAnalyzer` (root child) | Found by name each session; created on first save |
| Motif folder | `/BioModelAnalyzerMotifs` (root child) | Same |
| Model file | `/BioModelAnalyzer/{name}.json` | BMA JSON model; overwritten on save with same name |
| Motif file | `/BioModelAnalyzerMotifs/{name}.json` | |

Because folders are located by name, not by stored ID, models written by the old Live SDK integration
are found unchanged for personal accounts (FR-011). Work/school accounts get the same folders in their
OneDrive for Business on first save.

## 5. OneDriveFile (existing interface, unchanged)

`BMA.OneDrive.OneDriveFile` (`id`, `name`, plus `ModelInfo` fields) is filled from Graph `driveItem`
(`id`, `name`). `OneDriveUserProfile` (`id`, `first_name`, `last_name`, `imageUri`) is filled from Graph
`/me` (`id`, `givenName`, `surname`); `imageUri` is left empty (not displayed anywhere today).
