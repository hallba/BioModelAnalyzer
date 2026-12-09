# Research: Restore OneDrive Storage with Long-Lived Sessions

**Feature**: 002-onedrive-msal | **Date**: 2026-12-09

Facts checked on 2026-12-09 against Microsoft Learn, the MSAL.js repository docs and the npm tarball of
`@azure/msal-browser` 5.31.1. Items marked *unconfirmed* must be verified during implementation.

## R1. Loading MSAL in a frontend with no bundler

- **Decision**: Add `@azure/msal-browser` **5.31.1** (exact pin) to `src/bma.package/package.json`
  devDependencies. In the Gruntfile's `copy:prebuild` task, copy two files out of `node_modules` into
  `src/bma.client/js/msal/`:
  - `lib/msal-browser.min.js` (exposes `window.msal`)
  - `lib/redirect-bridge/msal-redirect-bridge.min.js` (exposes `window.msalRedirectBridge`)

  `tool.html` loads `js/msal/msal-browser.min.js` with a plain `<script>` tag before `tool.js`.
- **Rationale**: Every major version (2.x–5.x) still ships a UMD build in `lib/`. Only Microsoft's CDN
  hosting was withdrawn (in v3). MSAL's own docs say to copy the file out of the package and serve it
  yourself, and its VanillaJS sample does exactly that. `msal-common` is already inlined. This matches
  how the Gruntfile already copies Monaco out of `node_modules`.
- **Alternatives considered**:
  - esbuild IIFE bundle: unnecessary now that the UMD build exists.
  - Committing the file to git: `src/bma.client/js/` is untracked and every vendor file is fetched at
    build time, so committing would break that convention.
  - v4 (`lts` tag, 4.30.0): its popup flow depends on the opener polling the popup's URL, which Entra's
    COOP headers now break. v5 is the supported path.
- **Typings**: declare `msal` as `any` in `OneDrive.ts` (matching the existing `declare var WL: any`).
  Importing MSAL's `.d.ts` into a `module`-less TypeScript 4.9/ES5 build is not worth the friction.

## R2. Popup redirect page (`callback.html`)

- **Decision**: Replace `src/bma.client/html/callback.html` with MSAL v5's redirect bridge page:

  ```html
  <!DOCTYPE html>
  <html lang="en"><head><meta charset="utf-8"><title>Signing in to OneDrive</title></head>
  <body><p>Completing sign-in…</p>
  <script src="../js/msal/msal-redirect-bridge.min.js"></script>
  <script src="../js/msal/callback.js"></script>
  </body></html>
  ```

  `js/msal/callback.js` (a new 1-line file under `src/bma.client/js/msal/`, committed, not vendor) runs
  `msalRedirectBridge.broadcastResponseToMainFrame();`. Using an external file keeps the page's
  Content-Security-Policy at `script-src 'self'` with no inline script.
- **Rationale**: In v5, every interactive and iframe flow requires `redirectUri` to point to a dedicated
  bridge page. The bridge sends the response to the main window over BroadcastChannel. This is because
  Entra sends `Cross-Origin-Opener-Policy` on `/authorize`, which stops the opener reading the popup.
  Without the bridge, popup sign-in and the silent-iframe fallback both fail.
- **Requirements carried into nginx config**:
  - no `Cross-Origin-Opener-Policy` header on this page;
  - `Cache-Control: no-store`;
  - scripts from our own origin only;
  - the exact URL registered as an SPA redirect URI.
- **Not on this page**: `PublicClientApplication`, `handleRedirectPromise()`, app code, or any token
  parsing.
- **Alternatives considered**: `system.enableLegacyPolling` with a passive callback page. Rejected:
  opt-in legacy behaviour that Microsoft does not recommend.

## R3. MSAL v5 API usage

- **Decision**:
  - **Start-up**: `pca = new msal.PublicClientApplication(config)`, then `pca.initialize()` (a
    promise). Make no other calls until it resolves.
  - **Config**:

    ```js
    {
      auth: { clientId, authority: "https://login.microsoftonline.com/common", redirectUri },
      cache: { cacheLocation: "localStorage" },
      system: { popupBridgeTimeout: 60000 }   // default; documented, not changed
    }
    ```
  - **Per call**: `acquireTokenSilent({ scopes, account })`. On `msal.InteractionRequiredAuthError`, or
    on a `BrowserAuthError` whose `errorCode` is one of a known set (e.g. `monitor_window_timeout`), go to
    `NeedsReconnect`.
  - **Interactive**: `loginPopup({ scopes, prompt: "select_account" })` and
    `acquireTokenPopup({ scopes, account })`, only from click handlers.
  - **Disconnect**: `pca.clearCache({ account })`, which removes BMA's cached account and tokens locally
    without a Microsoft logout. v5 removed `logout()`, and `logoutPopup` would end the user's Microsoft
    session, which FR-015 forbids.
  - **Errors**: branch on `error.errorCode`. In v5 `error.message` is only a docs link.
- **ES5 target**: `tsconfig.json` targets ES5 with no `Promise`/`async` lib. Wrap MSAL's native Promises
  in jQuery Deferreds (`.then(resolve, reject)`) and avoid `async/await` in our TypeScript. MSAL itself
  requires a modern browser, as do the tool's other dependencies.
- **Unconfirmed**: the exact list of `BrowserAuthError` codes to treat as "needs reconnect" versus "user
  cancelled". Settle it from MSAL's `BrowserAuthErrorCodes` export during implementation.

## R4. Session lifetime: what "long session" really delivers

- **Facts**:
  - Refresh tokens issued to an SPA redirect URI expire **24 hours** after interactive sign-in. The
    limit is fixed and does not slide (Microsoft Learn, refresh-tokens page, updated 2026-12-08).
  - After 24 hours `acquireTokenSilent` tries a hidden iframe. Where third-party cookies are blocked
    (Safari ITP, Brave, Firefox strict mode, private windows) that fails, and interaction is required.
  - **Since MSAL v4, the `localStorage` cache is encrypted with a key held in a session cookie**
    (`msal.cache.encryption`), unless the user ticks Microsoft's "Keep me signed in". So the connection
    survives reloads and new tabs **within a browser session**, but after a full browser restart the
    cache can't be decrypted and the user gets the Reconnect prompt.
  - Safari may also clear `localStorage` after about 7 days without a visit.
- **Decision**: Accept these limits. The Reconnect prompt (FR-007) covers every expiry path, and is
  usually a popup that closes by itself while the Microsoft session is alive. The spec is updated
  (FR-006, Assumptions) to say "within a browser session".
- **Alternative considered**: server-side sign-in (refresh tokens of about 90 days). Out of scope per
  the spec.

## R5. Microsoft Graph mapping

- **Upload**: `PUT /me/drive/items/{parent-id}:/{filename}:/content` (confirmed, v1.0; limit 250 MB;
  default conflict behaviour replace). `Files.ReadWrite` covers personal and work/school accounts.
- **Download**: `GET /me/drive/items/{id}?$select=id,@microsoft.graph.downloadUrl`, then
  `GET {downloadUrl}` **without** an Authorization header. `/content` can't be used from browser JS: its
  302 redirect fails CORS when an Authorization header is sent. The URL expires within about an hour,
  so always fetch it just before downloading.
  - *Unconfirmed*: whether the annotation is returned under `$select` as well as plain `select`.
    Implementation falls back to `select=` if the annotation is missing.
- **Query options**: always use the `$` prefix (`$select`). Graph documents `$` as optional on only a
  subset of APIs.
- **Paging**: follow `@odata.nextLink`, which is an absolute URL, in `FindFolder` and `EnumerateFiles`.
  The current `FindFolder` prepends the base URL to nextLink, which is a latent bug.
- **Decision**: map operations as in `contracts/onedrive-client.md` §2.3.

## R6. Shared with me

- **Facts**:
  - Microsoft Learn marks `GET /me/drive/sharedWithMe` **deprecated**: "will operate in a degraded
    state until November, 2026, after which it will stop returning data". No replacement exists for
    personal accounts.
  - In BMA the call is already commented out in `OneDriveRepository.GetModelList`/`GetMotifList`.
- **Decision**: `EnumerateSharedWithMeFiles()` resolves to `[]` and is not called. This satisfies FR-013
  ("hide without error"); no Graph call is made.

## R7. Existing models and item IDs

- **Facts**:
  - Microsoft has published no official ID-format change. There are community reports of a changed
    personal root ID (2024) and inconsistent driveId casing (from mid-2025).
  - BMA locates its folders by name (`BioModelAnalyzer`, `BioModelAnalyzerMotifs`) on every session and
    never persists IDs across sessions.
- **Decision**: no migration needed. Old models in personal accounts are found by folder name (FR-011).
  If IDs are ever compared, compare them case-insensitively.

## R8. HTTP headers and Content-Security-Policy

- **Tool page**: has no CSP today; none is added. If one is added later it needs:
  - `connect-src`: `https://login.microsoftonline.com`, `https://graph.microsoft.com`,
    `https://*.1drv.com`, `https://*.sharepoint.com`;
  - `frame-src`: `https://login.microsoftonline.com`, `https://login.live.com`.

  This list is inferred; Microsoft publishes none.
- **`callback.html`**: replace its current nginx block, which sets `X-Frame-Options: ALLOWALL` and a CSP
  allowing `js.live.net` and `frame-ancestors *`, with:
  - `Content-Security-Policy "default-src 'self'; script-src 'self'; frame-ancestors 'self'"`
  - `Cache-Control "no-store"`
  - re-declare `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, which nginx
    drops when a location sets its own `add_header`
  - **no** `Cross-Origin-Opener-Policy`
- `frame-ancestors 'self'` still lets MSAL's silent-renewal iframe load the bridge page in the tool page
  (same origin).

## R9. Build verification

- `src/BmaLinuxApi/Dockerfile` runs `npx tsc || true`, so TypeScript errors don't fail the image build.
- **Decision**: verify with a separate `npx tsc --noEmit -p .` check in the frontend stage (or locally
  in a node container), and look at the output for the touched files. Making the build fail on
  TypeScript errors is a separate decision (it may surface pre-existing errors) and is not part of this
  feature.
- The npm install is `--legacy-peer-deps`; pinning MSAL exactly (no caret) means a rebuild can't pull a
  different auth library.

## R10. Runtime image note (unrelated finding)

The constitution states that the runtime image is `runtime-deps:8.0-noble-chiseled-extra`, but the
Dockerfile uses `runtime-deps:8.0` (Debian, with curl installed for the healthcheck by the
`fix/onedrive-loading` commit). This doesn't affect this feature. The constitution should be corrected
separately.
