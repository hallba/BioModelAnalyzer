# Contract: OneDrive client (browser ↔ Microsoft identity platform & Graph)

**Feature**: 002-onedrive-msal | **Date**: 2026-12-09

BMA's own REST API (`docs/ApiServer.yaml`, `contracts/api-spec.yaml` of feature 001) is **not changed**
by this feature. The contracts that matter are:

1. the internal TypeScript interfaces the rest of the frontend depends on (must not change), and
2. the external calls the browser makes to Microsoft.

## 1. Internal interfaces (frozen)

Defined in `src/bma.package/script/onedrive/OneDriveRepository.ts`. Signatures MUST stay identical so
`OneDriveRepository`, the storage presenters, widgets and `test/OneDriveRepositoryTest.ts` mocks are
unaffected.

```ts
interface IOneDrive {
    GetUserProfile(): JQueryPromise<OneDriveUserProfile>;
    CreateFolder(name: string): JQueryPromise<string>;            // returns folder id
    FindFolder(name: string): JQueryPromise<string>;              // id or null; follows paging
    EnumerateFiles(folderId: string): JQueryPromise<OneDriveFile[]>;          // ALL pages (FR-012)
    EnumerateSharedWithMeFiles(): JQueryPromise<SharedOneDriveFile[]>;        // see §2.4
    SaveFile(folderId: string, name: string, content: JSON): JQueryPromise<OneDriveFile>;
    FileExists(fileId: string): JQueryPromise<boolean>;
    LoadFile(fileId: string): JQueryPromise<JSON>;
    RemoveFile(fileId: string): JQueryPromise<boolean>;
}

interface IOneDriveConnector {
    Enable(onLogin: (oneDrive: IOneDrive) => void,
           onLoginFailed: (error: LoginFailure) => void,
           onLogout: (any) => void): void;
}
```

Behavioural additions (no signature change):

- `Enable` MUST NOT throw. Any failure leaves the connector in `Unavailable` and logs to console
  (FR-016). The storage presenter's `try/catch` stays as a second line of defence.
- Every `IOneDrive` method obtains a token per call via the token provider. If the provider reports
  *interaction required*, the returned promise stays pending while the "Reconnect to OneDrive" prompt is
  shown, then resolves (after retry) or rejects with `{ error: "reconnect_required", message }`.
- Rejections carry a plain-language `message` suitable for `messagebox.Show` (FR-018).

## 2. External calls

### 2.1 Identity (MSAL.js, handled by the library)

| Purpose | Call | When |
|---|---|---|
| Restore at page load | `acquireTokenSilent({ scopes, account })` | Cached account present |
| Connect | `loginPopup({ scopes, prompt: "select_account" })` | User click on Connect |
| Reconnect | `acquireTokenPopup({ scopes, account })` | User click on Reconnect prompt |
| Per-request token | `acquireTokenSilent({ scopes, account })` | Before each Graph call (MSAL serves from cache until near expiry) |
| Disconnect | `clearCache({ account })`: local only, no Microsoft logout | User click on Disconnect |

Authority `https://login.microsoftonline.com/common`; `cacheLocation: "localStorage"`; redirect URI per
`OneDriveConfig`.

### 2.2 Graph base

`https://graph.microsoft.com/v1.0/me` — header `Authorization: Bearer {token}`. The token MUST NOT be
put in the query string.

### 2.3 Operation mapping

| `IOneDrive` method | Old (api.onedrive.com) | New (Graph v1.0, relative to `/me`) | Notes |
|---|---|---|---|
| `GetUserProfile` | `WL.api("me")` | `GET /me?$select=id,givenName,surname` (absolute `https://graph.microsoft.com/v1.0/me`) | Map to `first_name`/`last_name`; `imageUri` = "" |
| `CreateFolder(name)` | `POST /drive/root/children` | `POST /drive/root/children` body `{ name, folder: {}, "@microsoft.graph.conflictBehavior": "fail" }` | Returns `id` |
| `FindFolder(name)` | `GET /drive/root/children` + nextLink | `GET /drive/root/children?$select=id,name,folder`, follow `@odata.nextLink` | nextLink is an **absolute** URL: request it as-is (bug in current code prefixes the base) |
| `EnumerateFiles(id)` | `GET /drive/items/{id}/children?select=id,name` (first page only) | `GET /drive/items/{id}/children?$select=id,name`, follow `@odata.nextLink` | Concatenate all pages |
| `SaveFile(folderId, name, content)` | `PUT /drive/items/{folderId}/children/{name}/content` | `PUT /drive/items/{folderId}:/{encodeURIComponent(name)}:/content`, `Content-Type: application/json` | Replaces if exists; returns `driveItem`. Small-file upload (< 250 MB) is ample for models |
| `LoadFile(id)` | `GET /drive/items/{id}?select=id,name,@content.downloadUrl` then GET URL | `GET /drive/items/{id}?$select=id,@microsoft.graph.downloadUrl`, then `GET {downloadUrl}` with **no** Authorization header | `/content` is unusable from browser JS (302 + CORS). Fall back to `select=` if the annotation is absent (R5) |
| `FileExists(id)` | `GET /drive/items/{id}?select=id,name,file` | `GET /drive/items/{id}?$select=id,name,file` | 404 → `false` (not an error) |
| `RemoveFile(id)` | `DELETE /drive/items/{id}` | `DELETE /drive/items/{id}` | 204 → `true` |
| `EnumerateSharedWithMeFiles` | `GET /drive/view.sharedWithMe` | see §2.4 | Not called by any code today |

### 2.4 Shared with me

`OneDriveRepository.GetModelList`/`GetMotifList` already have the shared-files call commented out, so the
feature is not live. `EnumerateSharedWithMeFiles` is kept for interface compatibility and resolves to an
empty list (with a console note), satisfying FR-013's "hide without error". Re-enabling it is out of scope.

### 2.5 Error handling contract

| Graph response | Handling |
|---|---|
| 401 | Force one silent token refresh (`forceRefresh: true`) and retry once; if interaction required → reconnect flow |
| 403 | Reject: "OneDrive refused access to this item." |
| 404 | `FileExists` → `false`; `FindFolder` n/a; others reject: "The model was not found in OneDrive." |
| 409 on `CreateFolder` | Folder created concurrently: re-run `FindFolder` |
| 429 / 503 | Retry once after `Retry-After` (cap 10 s), then reject: "OneDrive is busy, try again shortly." |
| Network error | Reject: "Could not reach OneDrive; your model has not been saved." (wording per operation) |

## 3. Redirect page

`/html/callback.html` is the SPA redirect URI and MSAL v5's **redirect bridge** (research R2). It loads
`../js/msal/msal-redirect-bridge.min.js` and `../js/msal/callback.js`, which calls
`msalRedirectBridge.broadcastResponseToMainFrame()`. Nothing else: no `PublicClientApplication`, no
`handleRedirectPromise()`, no token parsing, no logging of tokens.

## 4. HTTP headers (nginx)

`location = /html/callback.html` in `config/nginx/bma.conf.template`:

- remove `X-Frame-Options: ALLOWALL` and `frame-ancestors *` (FR-021);
- CSP `default-src 'self'; script-src 'self'; frame-ancestors 'self'` (same-origin framing is still
  allowed, for MSAL's silent-renewal iframe);
- `Cache-Control: no-store`;
- **no** `Cross-Origin-Opener-Policy` header (it would break the bridge);
- re-add the server-level security headers (`Strict-Transport-Security`, `X-Content-Type-Options`,
  `Referrer-Policy`) because nginx drops inherited `add_header`s in a location that defines its own.

The main tool page has no CSP today; none is added by this feature.
