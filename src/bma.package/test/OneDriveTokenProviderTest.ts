// Copyright (c) Microsoft Research 2016
// License: MIT. See LICENSE

describe("BMA.OneDrive.MsalTokenProvider", () => {
    var settings = function (clientId?: string) {
        return new BMA.OneDrive.OneDriveSettings(clientId === undefined ? "client-id" : clientId, "http://localhost:8020/html/callback.html", "signin");
    };

    afterEach(() => {
        MsalStub.Uninstall();
    });

    it("rejects as unavailable when MSAL is not loaded", (done) => {
        MsalStub.Uninstall();
        var outcome: any = null;
        var provider = new BMA.OneDrive.MsalTokenProvider(settings());
        expect(() => provider.Initialize().fail((f) => { outcome = f; })).not.toThrow();
        MsalStub.Settle(() => {
            expect(outcome.kind).toEqual("unavailable");
            expect(outcome.reason).toEqual("OneDrive sign-in could not be loaded.");
            done();
        });
    });

    it("rejects as unavailable when no client ID is configured", (done) => {
        MsalStub.Install();
        var outcome: any = null;
        new BMA.OneDrive.MsalTokenProvider(settings("")).Initialize().fail((f) => { outcome = f; });
        MsalStub.Settle(() => {
            expect(outcome.kind).toEqual("unavailable");
            expect(outcome.reason).toEqual("OneDrive is not configured.");
            expect(MsalStub.instance).toBeNull();
            done();
        });
    });

    it("rejects as unavailable when MSAL initialisation fails", (done) => {
        MsalStub.Install({ initialize: () => MsalStub.Reject("no_network_connectivity") });
        var outcome: any = null;
        var provider = new BMA.OneDrive.MsalTokenProvider(settings());
        provider.Initialize().fail((f) => { outcome = f; });
        MsalStub.Settle(() => {
            expect(outcome.kind).toEqual("unavailable");
            expect(outcome.reason).toEqual("OneDrive sign-in could not be reached.");
            expect(provider.IsInitialized).toBe(false);
            done();
        });
    });

    it("configures MSAL for SPA sign-in with a localStorage cache", (done) => {
        MsalStub.Install();
        var provider = new BMA.OneDrive.MsalTokenProvider(settings());
        provider.Initialize().done(() => {
            var config = MsalStub.instance.config;
            expect(config.auth.clientId).toEqual("client-id");
            expect(config.auth.authority).toEqual("https://login.microsoftonline.com/common");
            expect(config.auth.redirectUri).toEqual("http://localhost:8020/html/callback.html");
            expect(config.cache.cacheLocation).toEqual("localStorage");
            expect(provider.IsInitialized).toBe(true);
            done();
        });
    });

    it("returns a silent token for the cached account", (done) => {
        var account = { username: "a@example.org" };
        MsalStub.Install({ accounts: [account] });
        var provider = new BMA.OneDrive.MsalTokenProvider(settings());
        provider.Initialize().then(() => provider.GetToken()).done((token) => {
            expect(token).toEqual("token-1");
            var request = MsalStub.calls["acquireTokenSilent"][0];
            expect(request.account).toBe(account);
            expect(request.scopes).toEqual(["Files.ReadWrite", "User.Read"]);
            expect(request.forceRefresh).toBe(false);
            done();
        });
    });

    it("passes forceRefresh through", (done) => {
        MsalStub.Install({ accounts: [{ username: "a" }] });
        var provider = new BMA.OneDrive.MsalTokenProvider(settings());
        provider.Initialize().then(() => provider.GetToken(true)).done(() => {
            expect(MsalStub.calls["acquireTokenSilent"][0].forceRefresh).toBe(true);
            done();
        });
    });

    it("reports interaction_required when there is no cached account", (done) => {
        MsalStub.Install({ accounts: [] });
        var provider = new BMA.OneDrive.MsalTokenProvider(settings());
        provider.Initialize().then(() => provider.GetToken()).fail((f) => {
            expect(f.kind).toEqual("interaction_required");
            expect(MsalStub.calls["acquireTokenSilent"].length).toEqual(0);
            done();
        });
    });

    it("maps InteractionRequiredAuthError to interaction_required", (done) => {
        MsalStub.Install({ accounts: [{ username: "a" }], acquireTokenSilent: () => MsalStub.Reject("login_required", true) });
        var provider = new BMA.OneDrive.MsalTokenProvider(settings());
        provider.Initialize().then(() => provider.GetToken()).fail((f) => {
            expect(f.kind).toEqual("interaction_required");
            done();
        });
    });

    it("maps a silent-renewal timeout to interaction_required", (done) => {
        MsalStub.Install({ accounts: [{ username: "a" }], acquireTokenSilent: () => MsalStub.Reject("monitor_window_timeout") });
        var provider = new BMA.OneDrive.MsalTokenProvider(settings());
        provider.Initialize().then(() => provider.GetToken()).fail((f) => {
            expect(f.kind).toEqual("interaction_required");
            done();
        });
    });

    it("maps network failures to network", (done) => {
        MsalStub.Install({ accounts: [{ username: "a" }], acquireTokenSilent: () => MsalStub.Reject("no_network_connectivity") });
        var provider = new BMA.OneDrive.MsalTokenProvider(settings());
        provider.Initialize().then(() => provider.GetToken()).fail((f) => {
            expect(f.kind).toEqual("network");
            done();
        });
    });

    it("signs in with a popup, selects the account and makes it active", (done) => {
        MsalStub.Install();
        var provider = new BMA.OneDrive.MsalTokenProvider(settings());
        provider.Initialize().done(() => {
            provider.LoginInteractive().done(() => {
                expect(MsalStub.calls["loginPopup"].length).toEqual(1);
                expect(MsalStub.calls["loginPopup"][0].prompt).toEqual("select_account");
                expect(provider.GetAccount().username).toEqual("user@example.org");
                done();
            });
        });
    });

    it("runs at most one interactive sign-in at a time", (done) => {
        MsalStub.Install();
        var provider = new BMA.OneDrive.MsalTokenProvider(settings());
        provider.Initialize().done(() => {
            var first = provider.LoginInteractive();
            var second = provider.LoginInteractive();
            expect(second).toBe(first);
            first.done(() => {
                expect(MsalStub.calls["loginPopup"].length).toEqual(1);
                done();
            });
        });
    });

    it("maps a closed or timed-out popup to cancelled and a blocked popup to blocked", (done) => {
        var code = "user_cancelled";
        MsalStub.Install({ loginPopup: () => MsalStub.Reject(code) });
        var provider = new BMA.OneDrive.MsalTokenProvider(settings());
        provider.Initialize().done(() => {
            provider.LoginInteractive().fail((f1) => {
                expect(f1.kind).toEqual("cancelled");
                code = "timed_out";
                provider.LoginInteractive().fail((f2) => {
                    expect(f2.kind).toEqual("cancelled");
                    code = "popup_window_error";
                    provider.LoginInteractive().fail((f3) => {
                        expect(f3.kind).toEqual("blocked");
                        done();
                    });
                });
            });
        });
    });

    it("reconnects the cached account with acquireTokenPopup", (done) => {
        var account = { username: "a@example.org" };
        MsalStub.Install({ accounts: [account] });
        var provider = new BMA.OneDrive.MsalTokenProvider(settings());
        provider.Initialize().then(() => provider.ReconnectInteractive()).done(() => {
            expect(MsalStub.calls["acquireTokenPopup"].length).toEqual(1);
            expect(MsalStub.calls["acquireTokenPopup"][0].account).toBe(account);
            expect(MsalStub.calls["loginPopup"].length).toEqual(0);
            done();
        });
    });

    it("disconnects by clearing only the local cache, never logging out of Microsoft", (done) => {
        var account = { username: "a@example.org" };
        MsalStub.Install({ accounts: [account] });
        var provider = new BMA.OneDrive.MsalTokenProvider(settings());
        provider.Initialize().then(() => provider.Disconnect()).done(() => {
            expect(MsalStub.calls["clearCache"].length).toEqual(1);
            expect(MsalStub.calls["clearCache"][0].account).toBe(account);
            expect(MsalStub.calls["logoutPopup"].length).toEqual(0);
            expect(MsalStub.calls["logoutRedirect"].length).toEqual(0);
            expect(provider.GetAccount()).toBeNull();
            done();
        });
    });
});
