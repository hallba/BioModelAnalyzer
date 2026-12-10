// Copyright (c) Microsoft Research 2016
// License: MIT. See LICENSE
/// <reference path="..\..\Scripts\typings\jquery\jquery.d.ts"/>

// OneDrive storage for BMA.
//
// Sign-in uses MSAL.js v5 (js/msal/msal-browser.min.js, global `msal`) with the auth code flow + PKCE
// against an Azure app registered as a Single-page application. Files are accessed through
// Microsoft Graph (https://graph.microsoft.com/v1.0/me/drive). The redirect URI is html/callback.html,
// which hosts MSAL's redirect bridge.
//
// Design: .specify/specs/002-onedrive-msal/ (plan.md, data-model.md, contracts/onedrive-client.md).
//
// The TypeScript target is ES5 without a Promise library: MSAL's native Promises are converted to
// jQuery Deferreds, and async/await is not used.

module BMA.OneDrive {

    export class OneDriveSettings {
        private clientId: string;
        private redirectUri: string;
        private signinElementId: string;

        constructor(clientId: string, redirectUri: string, signinElementId: string) {
            this.clientId = clientId;
            this.redirectUri = redirectUri;
            this.signinElementId = signinElementId;
        }

        public get ClientId(): string {
            return this.clientId;
        }

        public get RedirectUri(): string {
            return this.redirectUri;
        }

        public get SignInElementId(): string {
            return this.signinElementId;
        }
    }

    // ------------------------------------------------------------------------------------------
    // Errors
    // ------------------------------------------------------------------------------------------

    /// Outcome of a failed sign-in or token request, independent of MSAL's error classes.
    /// kind: "unavailable" | "interaction_required" | "cancelled" | "blocked" | "network" | "error"
    export interface OneDriveAuthFailure {
        kind: string;
        code?: string;
        reason?: string;
    }

    /// Rejection value of every IOneDrive operation. statusText mirrors message because the
    /// storage presenters display `statusText` of failed requests.
    export interface OneDriveError {
        status: number;
        code: string;
        message: string;
        statusText: string;
    }

    export var GraphScopes = ["Files.ReadWrite", "User.Read"];
    export var GraphBaseUrl = "https://graph.microsoft.com/v1.0/me";

    var InteractionRequiredCodes = ["interaction_required", "consent_required", "login_required", "no_tokens_found",
        "refresh_token_expired", "bad_token", "native_account_unavailable", "interrupted_user", "no_account_error",
        "monitor_window_timeout", "block_iframe_reload", "redirect_bridge_empty_response", "timed_out"];
    var CancelledCodes = ["user_cancelled", "timed_out", "interaction_in_progress_cancelled", "redirect_bridge_empty_response"];
    var BlockedCodes = ["popup_window_error", "empty_window_error", "block_nested_popups"];
    var NetworkCodes = ["no_network_connectivity", "post_request_failed", "get_request_failed"];

    /// Maps an MSAL error to an OneDriveAuthFailure. `interactive` is true for popup calls,
    /// where a timeout or closed window means the user cancelled.
    export function ClassifyMsalError(e: any, interactive: boolean): OneDriveAuthFailure {
        var code = e && (e.errorCode || e.code) ? String(e.errorCode || e.code) : "unknown";
        if (NetworkCodes.indexOf(code) >= 0) return { kind: "network", code: code };
        if (interactive) {
            if (CancelledCodes.indexOf(code) >= 0) return { kind: "cancelled", code: code };
            if (BlockedCodes.indexOf(code) >= 0) return { kind: "blocked", code: code };
            return { kind: "error", code: code };
        }
        var lib = (<any>window).msal;
        var isInteractionError = lib && typeof lib.InteractionRequiredAuthError === "function" && e instanceof lib.InteractionRequiredAuthError;
        if (isInteractionError || InteractionRequiredCodes.indexOf(code) >= 0) return { kind: "interaction_required", code: code };
        return { kind: "error", code: code };
    }

    export function MakeOneDriveError(status: number, code: string, message: string): OneDriveError {
        return { status: status, code: code, message: message, statusText: message };
    }

    function rejected<T>(value: any): JQueryPromise<T> {
        return $.Deferred<T>().reject(value).promise();
    }

    /// Converts a native Promise (or a synchronous throw from `start`) into a jQuery promise.
    function fromPromise<T>(start: () => any, mapError: (e: any) => any): JQueryPromise<T> {
        var d = $.Deferred<T>();
        try {
            start().then(function (v) { d.resolve(v); }, function (e) { d.reject(mapError(e)); });
        } catch (e) {
            d.reject(mapError(e));
        }
        return d.promise();
    }

    // ------------------------------------------------------------------------------------------
    // Token provider (owns MSAL)
    // ------------------------------------------------------------------------------------------

    export interface ITokenSource {
        GetToken(forceRefresh?: boolean): JQueryPromise<string>;
    }

    export class MsalTokenProvider implements ITokenSource {
        private settings: OneDriveSettings;
        private pca: any = null;
        private interactive: JQueryPromise<any> = null;

        constructor(settings: OneDriveSettings) {
            this.settings = settings;
        }

        public get IsInitialized(): boolean {
            return this.pca !== null;
        }

        public get RedirectUri(): string {
            return this.settings.RedirectUri || (window.location.origin + "/html/callback.html");
        }

        /// Creates and initialises MSAL. Never throws; rejects with kind "unavailable" and a
        /// user-facing reason when OneDrive cannot be used on this page.
        public Initialize(): JQueryPromise<void> {
            var that = this;
            var lib = (<any>window).msal;
            if (!lib || typeof lib.PublicClientApplication !== "function") {
                return rejected<void>({ kind: "unavailable", code: "msal_not_loaded", reason: "OneDrive sign-in could not be loaded." });
            }
            if (!this.settings.ClientId) {
                return rejected<void>({ kind: "unavailable", code: "not_configured", reason: "OneDrive is not configured." });
            }
            var pca: any;
            return fromPromise<void>(function () {
                pca = new lib.PublicClientApplication({
                    auth: {
                        clientId: that.settings.ClientId,
                        authority: "https://login.microsoftonline.com/common",
                        redirectUri: that.RedirectUri
                    },
                    cache: { cacheLocation: "localStorage" }
                });
                return pca.initialize();
            }, function (e) {
                var f = ClassifyMsalError(e, false);
                return { kind: "unavailable", code: f.code, reason: "OneDrive sign-in could not be reached." };
            }).then(function () {
                that.pca = pca;
            });
        }

        /// The signed-in account cached by MSAL (shared across tabs), or null.
        public GetAccount(): any {
            if (!this.pca) return null;
            var account = typeof this.pca.getActiveAccount === "function" ? this.pca.getActiveAccount() : null;
            if (!account) {
                var all = this.pca.getAllAccounts() || [];
                account = all.length > 0 ? all[0] : null;
                if (account && typeof this.pca.setActiveAccount === "function") this.pca.setActiveAccount(account);
            }
            return account;
        }

        /// Silent token for Graph. Rejects with kind "interaction_required" when Microsoft needs the user.
        public GetToken(forceRefresh?: boolean): JQueryPromise<string> {
            var that = this;
            var account = this.GetAccount();
            if (!this.pca || !account) {
                return rejected<string>({ kind: "interaction_required", code: "no_account_error" });
            }
            return fromPromise<any>(function () {
                return that.pca.acquireTokenSilent({ scopes: GraphScopes, account: account, forceRefresh: !!forceRefresh });
            }, function (e) {
                return ClassifyMsalError(e, false);
            }).then(function (result) {
                return <string>result.accessToken;
            });
        }

        /// Interactive sign-in. Must be called directly from a user-gesture handler.
        public LoginInteractive(): JQueryPromise<any> {
            var that = this;
            return this.RunInteractive(function () {
                return that.pca.loginPopup({ scopes: GraphScopes, prompt: "select_account" });
            });
        }

        /// Interactive re-authentication of the cached account (or a fresh sign-in if none).
        /// Must be called directly from a user-gesture handler.
        public ReconnectInteractive(): JQueryPromise<any> {
            var that = this;
            var account = this.GetAccount();
            return this.RunInteractive(function () {
                return account
                    ? that.pca.acquireTokenPopup({ scopes: GraphScopes, account: account })
                    : that.pca.loginPopup({ scopes: GraphScopes, prompt: "select_account" });
            });
        }

        /// Forgets BMA's cached account and tokens in this browser. Does not sign the user out of Microsoft.
        public Disconnect(): JQueryPromise<void> {
            var that = this;
            if (!this.pca) return $.Deferred<void>().resolve().promise();
            var account = this.GetAccount();
            return fromPromise<void>(function () {
                return that.pca.clearCache(account ? { account: account } : undefined);
            }, function (e) {
                return ClassifyMsalError(e, false);
            });
        }

        private RunInteractive(start: () => any): JQueryPromise<any> {
            var that = this;
            if (this.interactive) return this.interactive;
            if (!this.pca) return rejected<any>({ kind: "unavailable", code: "not_initialized", reason: "OneDrive sign-in is not ready." });
            var p = fromPromise<any>(start, function (e) {
                return ClassifyMsalError(e, true);
            }).then(function (result) {
                if (result && result.account && typeof that.pca.setActiveAccount === "function") {
                    that.pca.setActiveAccount(result.account);
                }
                return result;
            });
            this.interactive = p;
            p.always(function () { that.interactive = null; });
            return p;
        }
    }

    // ------------------------------------------------------------------------------------------
    // Graph client (IOneDrive)
    // ------------------------------------------------------------------------------------------

    export interface GraphRequestOptions {
        /// Message used when OneDrive cannot be reached, e.g. "...; your model has not been saved."
        networkMessage?: string;
        /// Message used for other failures.
        failureMessage?: string;
        /// Treat 404 as success with a null result.
        allowNotFound?: boolean;
    }

    export class OneDrive implements IOneDrive {
        private tokens: ITokenSource;
        private onInteractionRequired: (retry: () => JQueryPromise<any>) => JQueryPromise<any>;
        private delay: (ms: number, fn: () => void) => void;

        constructor(tokens: ITokenSource,
            onInteractionRequired?: (retry: () => JQueryPromise<any>) => JQueryPromise<any>,
            delay?: (ms: number, fn: () => void) => void) {
            this.tokens = tokens;
            this.onInteractionRequired = onInteractionRequired || function (retry) {
                return rejected<any>(MakeOneDriveError(0, "reconnect_required", "OneDrive needs you to sign in again."));
            };
            this.delay = delay || function (ms, fn) { window.setTimeout(fn, ms); };
        }

        /// Calls Graph with a fresh token. `pathOrUrl` is relative to /me unless it is an absolute
        /// https URL (e.g. @odata.nextLink). Resolves with (data, xhr).
        public Request(method: string, pathOrUrl: string, body?: any, options?: GraphRequestOptions): JQueryPromise<any> {
            var that = this;
            var opts: GraphRequestOptions = options || {};
            var url = /^https:\/\//i.test(pathOrUrl) ? pathOrUrl : GraphBaseUrl + pathOrUrl;

            var attempt = function (forceRefresh: boolean, retried401: boolean, retriedBusy: boolean): JQueryPromise<any> {
                return that.tokens.GetToken(forceRefresh).then(
                    function (token: string) {
                        var d = $.Deferred();
                        var settings: any = {
                            url: url,
                            method: method,
                            type: method,
                            headers: { "Authorization": "Bearer " + token },
                            dataType: "json"
                        };
                        if (body !== undefined && body !== null) {
                            settings.data = typeof body === "string" ? body : JSON.stringify(body);
                            settings.contentType = "application/json";
                            settings.processData = false;
                        }
                        $.ajax(settings).then(
                            function (data, textStatus, xhr) { d.resolve(data, xhr); },
                            function (xhr: JQueryXHR) {
                                var status = xhr ? xhr.status : 0;
                                if (status === 401 && !retried401) {
                                    attempt(true, true, retriedBusy).then(<any>d.resolve, <any>d.reject);
                                } else if ((status === 429 || status === 503) && !retriedBusy) {
                                    var header = xhr && typeof xhr.getResponseHeader === "function" ? xhr.getResponseHeader("Retry-After") : null;
                                    var seconds = Math.min(10, Math.max(1, parseInt(header, 10) || 1));
                                    that.delay(seconds * 1000, function () {
                                        attempt(false, retried401, true).then(<any>d.resolve, <any>d.reject);
                                    });
                                } else if (status === 404 && opts.allowNotFound) {
                                    d.resolve(null, xhr);
                                } else {
                                    d.reject(that.MapHttpError(status, xhr, opts));
                                }
                            });
                        return d.promise();
                    },
                    function (failure: OneDriveAuthFailure) {
                        if (failure && failure.kind === "interaction_required") {
                            return that.onInteractionRequired(function () { return attempt(false, false, false); });
                        }
                        if (failure && failure.kind === "network") {
                            return rejected<any>(MakeOneDriveError(0, "network", opts.networkMessage || "Could not reach OneDrive."));
                        }
                        return rejected<any>(MakeOneDriveError(0, (failure && failure.code) || "auth_failed", "OneDrive sign-in failed."));
                    });
            };
            return attempt(false, false, false);
        }

        /// GETs a collection and follows @odata.nextLink until all items are collected.
        public GetAllPages(pathOrUrl: string, options?: GraphRequestOptions): JQueryPromise<any[]> {
            var that = this;
            var d = $.Deferred<any[]>();
            var items: any[] = [];
            var next = function (url: string) {
                that.Request("GET", url, null, options).then(function (page) {
                    if (page && page.value) items = items.concat(page.value);
                    var link = page ? page["@odata.nextLink"] : undefined;
                    if (typeof link === "string" && link.length > 0) next(link);
                    else d.resolve(items);
                }, function (err) { d.reject(err); });
            };
            next(pathOrUrl);
            return d.promise();
        }

        private MapHttpError(status: number, xhr: JQueryXHR, opts: GraphRequestOptions): OneDriveError {
            var code = "http_" + status;
            try {
                var body = xhr && (<any>xhr).responseJSON;
                if (body && body.error && body.error.code) code = String(body.error.code);
            } catch (e) { }
            var message: string;
            if (status === 0) message = opts.networkMessage || "Could not reach OneDrive.";
            else if (status === 403) message = "OneDrive refused access to this item.";
            else if (status === 404) message = "The model was not found in OneDrive.";
            else if (status === 429 || status === 503) message = "OneDrive is busy, try again shortly.";
            else message = opts.failureMessage || ("OneDrive request failed (" + status + ").");
            return MakeOneDriveError(status, code, message);
        }

        public GetUserProfile(): JQueryPromise<OneDriveUserProfile> {
            return this.Request("GET", GraphBaseUrl + "?$select=id,givenName,surname").then(function (me) {
                var profile = new OneDriveUserProfile();
                profile.id = me ? me.id : undefined;
                profile.first_name = me ? me.givenName : undefined;
                profile.last_name = me ? me.surname : undefined;
                profile.imageUri = "";
                return profile;
            });
        }

        public CreateFolder(name: string): JQueryPromise<string> {
            var that = this;
            var d = $.Deferred<string>();
            this.Request("POST", "/drive/root/children", {
                "name": name,
                "folder": {},
                "@microsoft.graph.conflictBehavior": "fail"
            }).then(function (item) {
                d.resolve(item.id);
            }, function (err: OneDriveError) {
                if (err && err.status === 409) {
                    // Created concurrently (e.g. in another tab): use the existing folder.
                    that.FindFolder(name).then(<any>d.resolve, <any>d.reject);
                } else {
                    d.reject(err);
                }
            });
            return d.promise();
        }

        public FindFolder(name: string): JQueryPromise<string> {
            return this.GetAllPages("/drive/root/children?$select=id,name,folder").then(function (items: any[]) {
                for (var i = 0; i < items.length; i++) {
                    if (items[i].folder && items[i].name == name) return <string>items[i].id;
                }
                return <string>null;
            });
        }

        public EnumerateFiles(folderId: string): JQueryPromise<OneDriveFile[]> {
            return this.GetAllPages("/drive/items/" + encodeURIComponent(folderId) + "/children?$select=id,name");
        }

        /// Graph's sharedWithMe API is deprecated and stopped returning data after November 2026,
        /// and BMA no longer lists shared models (see OneDriveRepository). Always empty.
        public EnumerateSharedWithMeFiles(): JQueryPromise<SharedOneDriveFile[]> {
            return $.Deferred<SharedOneDriveFile[]>().resolve([]).promise();
        }

        public SaveFile(folderId: string, name: string, content: JSON): JQueryPromise<OneDriveFile> {
            // Small-file upload; replaces the file if it exists.
            return this.Request("PUT",
                "/drive/items/" + encodeURIComponent(folderId) + ":/" + encodeURIComponent(name) + ":/content",
                content,
                { networkMessage: "Could not reach OneDrive; your model has not been saved.", failureMessage: "The model could not be saved to OneDrive." }
            ).then(function (item) {
                return <OneDriveFile>item;
            });
        }

        public LoadFile(fileId: string): JQueryPromise<JSON> {
            var that = this;
            var opts: GraphRequestOptions = { networkMessage: "Could not reach OneDrive; the model was not loaded.", failureMessage: "The model could not be loaded from OneDrive." };
            var itemPath = "/drive/items/" + encodeURIComponent(fileId);
            var annotation = "@microsoft.graph.downloadUrl";
            return this.Request("GET", itemPath + "?$select=id," + annotation, null, opts)
                .then(function (item) {
                    if (item && item[annotation]) return item;
                    // Fallback: some endpoints only return the annotation with select (no $).
                    return that.Request("GET", itemPath + "?select=id," + annotation, null, opts);
                })
                .then(function (item) {
                    var url = item ? item[annotation] : undefined;
                    if (!url) return rejected<JSON>(MakeOneDriveError(0, "no_download_url", opts.failureMessage));
                    // Pre-authenticated, short-lived URL: fetch immediately and WITHOUT an Authorization header.
                    var d = $.Deferred<JSON>();
                    $.ajax({ url: url, method: "GET", type: "GET", dataType: "json" }).then(
                        function (data) { d.resolve(data); },
                        function (xhr: JQueryXHR) { d.reject(that.MapHttpError(xhr ? xhr.status : 0, xhr, opts)); });
                    return d.promise();
                });
        }

        public FileExists(fileId: string): JQueryPromise<boolean> {
            return this.Request("GET", "/drive/items/" + encodeURIComponent(fileId) + "?$select=id,name,file", null, { allowNotFound: true })
                .then(function (file) {
                    return file !== null && typeof (file) === "object" && typeof (file["file"]) === "object";
                });
        }

        public RemoveFile(fileId: string): JQueryPromise<boolean> {
            return this.Request("DELETE", "/drive/items/" + encodeURIComponent(fileId), null, { failureMessage: "The model could not be removed from OneDrive." })
                .then(function (data, xhr) {
                    // Graph returns 204 No Content when the item was deleted.
                    return !!xhr && xhr.status === 204;
                });
        }
    }

    // ------------------------------------------------------------------------------------------
    // Connector (connection state machine)
    // ------------------------------------------------------------------------------------------

    /// Connection states (data-model.md §2). "Starting" and "Restoring" are transient.
    export var ConnectionStates = {
        Starting: "Starting",
        Unavailable: "Unavailable",
        Disconnected: "Disconnected",
        Restoring: "Restoring",
        Connecting: "Connecting",
        Connected: "Connected",
        NeedsReconnect: "NeedsReconnect"
    };

    interface PendingAction {
        retry: () => JQueryPromise<any>;
        deferred: JQueryDeferred<any>;
    }

    /// Emits window.Commands "OneDriveStateChanged" { state, reason, pending } on every state change
    /// and "OneDriveNotice" { kind: cancelled|blocked|network, message } after a failed sign-in.
    export class OneDriveConnector implements IOneDriveConnector {
        private settings: OneDriveSettings;
        private tokens: MsalTokenProvider;
        private state: string = ConnectionStates.Starting;
        private reason: string = "";
        private loggedIn: boolean = false;
        private attempt: number = 0;
        private pending: PendingAction[] = [];
        private onLogin: (oneDrive: IOneDrive) => void = function () { };
        private onLoginFailed: (error: LoginFailure) => void = function () { };
        private onLogout: (any) => void = function () { };

        constructor(settings: OneDriveSettings, tokens?: MsalTokenProvider) {
            this.settings = settings;
            this.tokens = tokens || new MsalTokenProvider(settings);
        }

        public get State(): string {
            return this.state;
        }

        public get Reason(): string {
            return this.reason;
        }

        public get PendingCount(): number {
            return this.pending.length;
        }

        /// Starts OneDrive support. Never throws: any failure leaves the connector Unavailable.
        public Enable(onLogin: (oneDrive: IOneDrive) => void, onLoginFailed: (error: LoginFailure) => void, onLogout: (any) => void): void {
            var that = this;
            this.onLogin = onLogin || this.onLogin;
            this.onLoginFailed = onLoginFailed || this.onLoginFailed;
            this.onLogout = onLogout || this.onLogout;
            try {
                this.RenderSignInButton();
                this.SetState(ConnectionStates.Starting);
                this.tokens.Initialize().then(function () {
                    that.ListenForOtherTabs();
                    if (that.tokens.GetAccount()) {
                        that.Restore();
                    } else {
                        that.SetState(ConnectionStates.Disconnected);
                    }
                }, function (failure: OneDriveAuthFailure) {
                    that.SetUnavailable(failure && failure.reason ? failure.reason : "OneDrive is unavailable.");
                });
            } catch (e) {
                console.error("OneDrive could not be started; continuing with local storage only.", e);
                this.SetUnavailable("OneDrive could not be started.");
            }
        }

        /// Starts interactive sign-in. Call directly from a click handler.
        public Connect(): void {
            var that = this;
            if (this.state !== ConnectionStates.Disconnected) return;
            var attempt = ++this.attempt;
            this.SetState(ConnectionStates.Connecting);
            this.tokens.LoginInteractive().then(function () {
                if (attempt !== that.attempt) return;
                that.EnterConnected();
            }, function (failure: OneDriveAuthFailure) {
                if (attempt !== that.attempt) return;
                that.SetState(ConnectionStates.Disconnected);
                that.ReportInteractiveFailure(failure);
            });
        }

        /// Re-authenticates after Microsoft asked for interaction, then resumes pending actions.
        /// Call directly from a click handler.
        public Reconnect(): void {
            var that = this;
            if (this.state !== ConnectionStates.NeedsReconnect) return;
            var attempt = ++this.attempt;
            this.SetState(ConnectionStates.Connecting);
            this.tokens.ReconnectInteractive().then(function () {
                if (attempt !== that.attempt) return;
                that.EnterConnected();
                that.ResumePending();
            }, function (failure: OneDriveAuthFailure) {
                if (attempt !== that.attempt) return;
                that.SetState(ConnectionStates.NeedsReconnect);
                that.RejectPending();
                that.ReportInteractiveFailure(failure);
            });
        }

        /// Abandons a sign-in in progress (MSAL cannot detect a manually closed popup for up to 60 s).
        public CancelConnect(): void {
            if (this.state !== ConnectionStates.Connecting) return;
            this.attempt++;
            if (this.loggedIn) {
                this.SetState(ConnectionStates.NeedsReconnect);
                this.RejectPending();
            } else {
                this.SetState(ConnectionStates.Disconnected);
            }
        }

        /// User declined to reconnect now: pending actions fail with a clear message.
        public DismissReconnect(): void {
            this.RejectPending();
            this.EmitState();
        }

        /// Forgets BMA's OneDrive connection in this browser (not a Microsoft-wide sign-out).
        public Disconnect(): void {
            var that = this;
            if (this.state !== ConnectionStates.Connected && this.state !== ConnectionStates.NeedsReconnect) return;
            this.attempt++;
            this.RejectPending();
            this.tokens.Disconnect().always(function () {
                that.EnterDisconnected();
            });
        }

        private Restore(): void {
            var that = this;
            this.SetState(ConnectionStates.Restoring);
            this.tokens.GetToken().then(function () {
                that.EnterConnected();
            }, function () {
                // Includes browser restarts (MSAL's cache key is per browser session): never open a popup here.
                that.SetState(ConnectionStates.NeedsReconnect);
            });
        }

        private EnterConnected(): void {
            var that = this;
            this.SetState(ConnectionStates.Connected);
            if (!this.loggedIn) {
                this.loggedIn = true;
                this.onLogin(new OneDrive(this.tokens, function (retry) { return that.RequireReconnect(retry); }));
            }
        }

        private EnterDisconnected(): void {
            var wasLoggedIn = this.loggedIn;
            this.loggedIn = false;
            this.SetState(ConnectionStates.Disconnected);
            if (wasLoggedIn) this.onLogout({});
        }

        /// Called by the Graph client when a token needs user interaction. The returned promise
        /// stays pending until the user reconnects (then the request is retried) or declines.
        private RequireReconnect(retry: () => JQueryPromise<any>): JQueryPromise<any> {
            var d = $.Deferred<any>();
            if (this.state === ConnectionStates.Disconnected || this.state === ConnectionStates.Unavailable) {
                d.reject(this.ReconnectError());
                return d.promise();
            }
            this.pending.push({ retry: retry, deferred: d });
            if (this.state === ConnectionStates.NeedsReconnect || this.state === ConnectionStates.Connecting) {
                this.EmitState();
            } else {
                this.SetState(ConnectionStates.NeedsReconnect);
            }
            return d.promise();
        }

        private ResumePending(): void {
            var list = this.pending;
            this.pending = [];
            for (var i = 0; i < list.length; i++) {
                (function (p: PendingAction) {
                    p.retry().then(<any>p.deferred.resolve, <any>p.deferred.reject);
                })(list[i]);
            }
        }

        private RejectPending(): void {
            var list = this.pending;
            this.pending = [];
            for (var i = 0; i < list.length; i++) list[i].deferred.reject(this.ReconnectError());
        }

        private ReconnectError(): OneDriveError {
            return MakeOneDriveError(0, "reconnect_required", "OneDrive needs you to sign in again, so the action did not complete.");
        }

        private ReportInteractiveFailure(failure: OneDriveAuthFailure): void {
            var kind = failure ? failure.kind : "error";
            if (kind === "cancelled") {
                this.Notice("cancelled", "OneDrive sign-in was cancelled.");
            } else if (kind === "blocked") {
                this.Notice("blocked", "Your browser blocked the Microsoft sign-in window. Allow pop-ups for this site, then try connecting OneDrive again.");
            } else if (kind === "network") {
                this.Notice("network", "Could not reach Microsoft sign-in. Check your connection and try again.");
            } else {
                var code = failure && failure.code ? failure.code : "unknown";
                console.error("OneDrive sign-in failed: " + code);
                this.onLoginFailed(<any>{ error: code, error_description: "OneDrive sign-in failed (" + code + ")." });
            }
        }

        /// The hidden #signin button is clicked by app.ts (switcher mousedown); it acts on the current state.
        private RenderSignInButton(): void {
            var that = this;
            var host = $("#" + this.settings.SignInElementId);
            if (host.length === 0) return;
            host.empty();
            $("<button type=\"button\"></button>").text("OneDrive").appendTo(host).on("click", function () {
                that.OnSignInButton();
            });
        }

        private OnSignInButton(): void {
            switch (this.state) {
                case ConnectionStates.Disconnected: this.Connect(); break;
                case ConnectionStates.NeedsReconnect: this.Reconnect(); break;
                case ConnectionStates.Connected: this.Disconnect(); break;
                default: break; // Starting, Restoring, Connecting, Unavailable: ignore
            }
        }

        /// Another tab disconnecting clears MSAL's shared cache; follow it on the next storage event.
        private ListenForOtherTabs(): void {
            var that = this;
            try {
                window.addEventListener("storage", function () {
                    if ((that.state === ConnectionStates.Connected || that.state === ConnectionStates.NeedsReconnect) && !that.tokens.GetAccount()) {
                        that.attempt++;
                        that.RejectPending();
                        that.EnterDisconnected();
                    }
                });
            } catch (e) { }
        }

        private SetUnavailable(reason: string): void {
            console.warn("OneDrive is unavailable: " + reason);
            this.SetState(ConnectionStates.Unavailable, reason);
        }

        private SetState(state: string, reason?: string): void {
            this.state = state;
            this.reason = reason || "";
            this.EmitState();
        }

        private EmitState(): void {
            this.Execute("OneDriveStateChanged", { state: this.state, reason: this.reason, pending: this.pending.length });
        }

        private Notice(kind: string, message: string): void {
            this.Execute("OneDriveNotice", { kind: kind, message: message });
        }

        private Execute(command: string, args: any): void {
            try {
                var commands = (<any>window).Commands;
                if (commands && typeof commands.Execute === "function") commands.Execute(command, args);
            } catch (e) {
                console.error("OneDrive UI update failed", e);
            }
        }
    }
}
