# Quickstart: Restore OneDrive Storage with Long-Lived Sessions

**Feature**: 002-onedrive-msal | **Date**: 2026-12-09

## 1. Register the Azure app (once, by the project owner)

Microsoft Entra admin centre → App registrations → **New registration**:

1. **Name**: `BioModelAnalyzer` (shown on the consent screen).
2. **Supported account types**: *Accounts in any organizational directory and personal Microsoft
   accounts*.
3. **Redirect URI**: platform **Single-page application**:
   - `https://biomodelanalyzer.org/html/callback.html`
   - `http://localhost:8020/html/callback.html` (local development)
4. **Authentication** blade:
   - leave *Access tokens* and *ID tokens* (implicit grant) **unticked**;
   - leave *Allow public client flows* **No**.
5. **API permissions** → Microsoft Graph → Delegated: `Files.ReadWrite`, `User.Read`,
   `offline_access`. No admin consent needed for these.
6. **Optional**: Branding → publisher domain and logo; start **publisher verification** (needs an
   MPN ID) so users at other organisations aren't blocked by "admin approval required".
7. Copy the **Application (client) ID**. It is public, not a secret.

## 2. Run locally

`config.js` is not baked into the image. In production, `scripts/generate-config.sh` writes
`config/config.js` from `ONEDRIVE_CLIENT_ID`/`ONEDRIVE_REDIRECT_URI`, and
`docker-compose.production.yml` mounts it at `/app/wwwroot/config.js`. `./build.sh run` does neither,
so for local OneDrive testing, write the file and mount it yourself:

```bash
# from repo root
./build.sh                # or: docker build -f src/BmaLinuxApi/Dockerfile -t bma-linux-api .
mkdir -p /tmp/bma-dev && cat > /tmp/bma-dev/config.js <<'JS'
window.BMA_CONFIG = {
    onedriveappid: "<application-client-id>",
    onedriveredirecturl: "http://localhost:8020/html/callback.html"
};
JS
docker run --rm -p 8020:8020 -v /tmp/bma-dev/config.js:/app/wwwroot/config.js:ro bma-linux-api
```

Open `http://localhost:8020/tool.html`. (Optionally, extend `build.sh run` to mount a local
`config.js` when one exists; tracked as a task.)

Quick checks in the browser console on the tool page:

```js
typeof msal                 // "function"/"object": library loaded
window.BMA_CONFIG           // shows onedriveappid and onedriveredirecturl
```

## 3. Manual test checklist (maps to spec)

Use a fresh browser profile per account type: **personal MSA with models saved by the old
integration**, **UCL account**, and if possible **another organisation's account**.

| # | Scenario | Expected | Spec |
|---|---|---|---|
| 1 | Click Connect, sign in, consent | Popup closes; list shows BioModelAnalyzer models within 5 s | US1-1, SC-001 |
| 2 | Save a new model; check onedrive.live.com / OneDrive for Business | File in `BioModelAnalyzer/` | US1-2 |
| 3 | Open, overwrite, delete a model; save a motif | All succeed | FR-009 |
| 4 | Copy local → OneDrive and OneDrive → local | Appears in destination | US1-5 |
| 5 | Personal account: old models listed and open | Yes | US1-4, SC-005 |
| 6 | Folder with > 200 models (or test paging with a small `$top` in dev) | All listed | FR-012 |
| 7 | Leave tab idle > 1 h, then save | No prompt | US2-1 |
| 8 | Reload page; open a second tab | Reconnects with no prompt | US2-2 |
| 9 | DevTools → Application → Local Storage: delete MSAL refresh-token entries; edit model; save to OneDrive | Reconnect prompt; after reconnect the save completes; editor model unchanged | US3, SC-003 |
| 10 | Revoke app at account.microsoft.com/privacy/app-access (personal) or myapps (work); save | As 9 | US3 |
| 11 | Reconnect prompt → dismiss | Model unchanged; message says not saved; local storage works | US3-3 |
| 12 | Click Disconnect; reload | Not connected; other Microsoft sites still signed in | US4 |
| 13 | Start Connect, close popup manually | "Waiting…" then back to local within 60 s, or on Cancel | Edge case |
| 14 | Block `login.microsoftonline.com` (DevTools request blocking) and reload | Tool loads; OneDrive control disabled with reason | US5-1, SC-004 |
| 15 | Run with empty `ONEDRIVE_CLIENT_ID` | Tool loads; OneDrive shows "not configured" | US5-2 |
| 16 | Safari with default tracking prevention | Connect works; after restart, Reconnect prompt | Edge case |
| 17 | `curl -sI https://<host>/html/callback.html` | CSP `script-src 'self'`, `Cache-Control: no-store`, HSTS; no `Cross-Origin-Opener-Policy`, no `ALLOWALL` | FR-021 |

## 4. Deploy to production

1. On the production host, set `ONEDRIVE_CLIENT_ID` and
   `ONEDRIVE_REDIRECT_URI=https://biomodelanalyzer.org/html/callback.html` in the environment used by
   `deploy-production.sh`, which runs `scripts/generate-config.sh` to write `config/config.js` (mounted
   into the container by `docker-compose.production.yml`). Check the generated file contains the new ID.
2. Rebuild the image (static files are baked in) and redeploy with `deploy-production.sh`.
3. Make sure the nginx template change is deployed (the callback headers).
4. Run checklist items 1, 5, 8 and 17 against production.
