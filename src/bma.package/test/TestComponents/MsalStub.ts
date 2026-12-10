// Copyright (c) Microsoft Research 2016
// License: MIT. See LICENSE

// Configurable fake of MSAL.js v5's global `msal`, for OneDrive unit tests.
// Install with MsalStub.Install(behaviour) in beforeEach and remove with MsalStub.Uninstall() in afterEach.
// Behaviour functions return native Promises, like MSAL.

class MsalStubInteractionRequiredAuthError {
    public errorCode: string;
    constructor(code: string) { this.errorCode = code; }
}

interface MsalStubBehaviour {
    initialize?: () => any;
    accounts?: any[];
    acquireTokenSilent?: (request: any) => any;
    loginPopup?: (request: any) => any;
    acquireTokenPopup?: (request: any) => any;
    clearCache?: (request: any) => any;
}

class MsalStub {
    public static instance: any = null;
    public static calls: { [name: string]: any[] } = {};
    private static saved: any = undefined;

    public static P(): any {
        return (<any>window).Promise;
    }

    public static Resolve(value?: any): any {
        return MsalStub.P().resolve(value);
    }

    public static Reject(code: string, interaction?: boolean): any {
        var err: any = interaction ? new MsalStubInteractionRequiredAuthError(code) : { errorCode: code };
        return MsalStub.P().reject(err);
    }

    public static Install(behaviour?: MsalStubBehaviour): void {
        var b: MsalStubBehaviour = behaviour || {};
        MsalStub.saved = (<any>window).msal;
        MsalStub.calls = { initialize: [], acquireTokenSilent: [], loginPopup: [], acquireTokenPopup: [], clearCache: [], logoutPopup: [], logoutRedirect: [] };
        MsalStub.instance = null;
        var record = function (name: string, arg: any) { MsalStub.calls[name].push(arg); };
        var Pca: any = function (config: any) {
            var self = this;
            self.config = config;
            self.accounts = (b.accounts || []).slice(0);
            self.active = null;
            MsalStub.instance = self;
            self.initialize = function () { record("initialize", null); return b.initialize ? b.initialize() : MsalStub.Resolve(); };
            self.getAllAccounts = function () { return self.accounts; };
            self.getActiveAccount = function () { return self.active; };
            self.setActiveAccount = function (a) { self.active = a; };
            self.acquireTokenSilent = function (r) { record("acquireTokenSilent", r); return b.acquireTokenSilent ? b.acquireTokenSilent(r) : MsalStub.Resolve({ accessToken: "token-1" }); };
            self.loginPopup = function (r) {
                record("loginPopup", r);
                return b.loginPopup ? b.loginPopup(r) : MsalStub.Resolve({ account: { username: "user@example.org" } });
            };
            self.acquireTokenPopup = function (r) { record("acquireTokenPopup", r); return b.acquireTokenPopup ? b.acquireTokenPopup(r) : MsalStub.Resolve({ account: r.account, accessToken: "token-2" }); };
            self.clearCache = function (r) {
                record("clearCache", r);
                self.accounts = [];
                self.active = null;
                return b.clearCache ? b.clearCache(r) : MsalStub.Resolve();
            };
            self.logoutPopup = function (r) { record("logoutPopup", r); return MsalStub.Resolve(); };
            self.logoutRedirect = function (r) { record("logoutRedirect", r); return MsalStub.Resolve(); };
        };
        (<any>window).msal = {
            PublicClientApplication: Pca,
            InteractionRequiredAuthError: MsalStubInteractionRequiredAuthError
        };
    }

    public static Uninstall(): void {
        if (MsalStub.saved === undefined) {
            try { delete (<any>window).msal; } catch (e) { (<any>window).msal = undefined; }
        } else {
            (<any>window).msal = MsalStub.saved;
        }
        MsalStub.saved = undefined;
        MsalStub.instance = null;
    }

    /// Calls `check` after pending Promise and jQuery callbacks have run.
    public static Settle(check: () => void): void {
        window.setTimeout(check, 20);
    }
}
