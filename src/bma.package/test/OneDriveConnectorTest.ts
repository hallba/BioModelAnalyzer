// Copyright (c) Microsoft Research 2016
// License: MIT. See LICENSE

describe("BMA.OneDrive.OneDriveConnector", () => {
    var states = BMA.OneDrive.ConnectionStates;
    var emitted: any[];
    var savedCommands: any;
    var logins: any[];
    var failures: any[];
    var logouts: number;

    var settings = function (clientId?: string) {
        return new BMA.OneDrive.OneDriveSettings(clientId === undefined ? "client-id" : clientId, "http://localhost:8020/html/callback.html", "signin-test");
    };
    var enable = function (connector: BMA.OneDrive.OneDriveConnector) {
        connector.Enable((od) => { logins.push(od); }, (f) => { failures.push(f); }, () => { logouts++; });
    };
    var stateNames = function () { return emitted.filter((e) => e.command === "OneDriveStateChanged").map((e) => e.args.state); };

    beforeEach(() => {
        emitted = [];
        logins = [];
        failures = [];
        logouts = 0;
        savedCommands = (<any>window).Commands;
        (<any>window).Commands = { Execute: (command: string, args: any) => { emitted.push({ command: command, args: args }); }, On: () => { } };
        $("<div id=\"signin-test\" style=\"display:none\"></div>").appendTo("body");
    });

    afterEach(() => {
        (<any>window).Commands = savedCommands;
        $("#signin-test").remove();
        MsalStub.Uninstall();
    });

    // --- US5: the tool always starts ---

    it("is Unavailable and does not throw when MSAL is not loaded", (done) => {
        MsalStub.Uninstall();
        var connector = new BMA.OneDrive.OneDriveConnector(settings());
        expect(() => enable(connector)).not.toThrow();
        MsalStub.Settle(() => {
            expect(connector.State).toEqual(states.Unavailable);
            expect(connector.Reason).toEqual("OneDrive sign-in could not be loaded.");
            expect(logins.length).toEqual(0);
            done();
        });
    });

    it("is Unavailable when no client ID is configured", (done) => {
        MsalStub.Install();
        var connector = new BMA.OneDrive.OneDriveConnector(settings(""));
        enable(connector);
        MsalStub.Settle(() => {
            expect(connector.State).toEqual(states.Unavailable);
            expect(connector.Reason).toEqual("OneDrive is not configured.");
            done();
        });
    });

    it("is Unavailable when MSAL cannot initialise", (done) => {
        MsalStub.Install({ initialize: () => MsalStub.Reject("no_network_connectivity") });
        var connector = new BMA.OneDrive.OneDriveConnector(settings());
        enable(connector);
        MsalStub.Settle(() => {
            expect(connector.State).toEqual(states.Unavailable);
            expect(stateNames()).toEqual([states.Starting, states.Unavailable]);
            done();
        });
    });

    it("ignores sign-in clicks while Unavailable", (done) => {
        MsalStub.Install();
        var connector = new BMA.OneDrive.OneDriveConnector(settings(""));
        enable(connector);
        MsalStub.Settle(() => {
            $("#signin-test :button").click();
            expect(MsalStub.calls["loginPopup"].length).toEqual(0);
            done();
        });
    });

    it("is Disconnected when MSAL is healthy and no account is cached", (done) => {
        MsalStub.Install({ accounts: [] });
        var connector = new BMA.OneDrive.OneDriveConnector(settings());
        enable(connector);
        MsalStub.Settle(() => {
            expect(connector.State).toEqual(states.Disconnected);
            expect($("#signin-test :button").length).toEqual(1);
            done();
        });
    });

    // --- US1: connect ---

    it("connects from the hidden sign-in button and calls onLogin once", (done) => {
        MsalStub.Install({ accounts: [] });
        var connector = new BMA.OneDrive.OneDriveConnector(settings());
        enable(connector);
        MsalStub.Settle(() => {
            $("#signin-test :button").click();
            expect(connector.State).toEqual(states.Connecting);
            expect(MsalStub.calls["loginPopup"].length).toEqual(1); // opened synchronously within the click
            MsalStub.Settle(() => {
                expect(connector.State).toEqual(states.Connected);
                expect(logins.length).toEqual(1);
                done();
            });
        });
    });

    it("returns to Disconnected with a notice when the popup is cancelled", (done) => {
        MsalStub.Install({ accounts: [], loginPopup: () => MsalStub.Reject("user_cancelled") });
        var connector = new BMA.OneDrive.OneDriveConnector(settings());
        enable(connector);
        MsalStub.Settle(() => {
            connector.Connect();
            MsalStub.Settle(() => {
                expect(connector.State).toEqual(states.Disconnected);
                expect(logins.length).toEqual(0);
                expect(failures.length).toEqual(0);
                var notices = emitted.filter((e) => e.command === "OneDriveNotice");
                expect(notices[0].args.message).toEqual("OneDrive sign-in was cancelled.");
                done();
            });
        });
    });

    it("tells the user to allow pop-ups when the popup is blocked", (done) => {
        MsalStub.Install({ accounts: [], loginPopup: () => MsalStub.Reject("popup_window_error") });
        var connector = new BMA.OneDrive.OneDriveConnector(settings());
        enable(connector);
        MsalStub.Settle(() => {
            connector.Connect();
            MsalStub.Settle(() => {
                var notices = emitted.filter((e) => e.command === "OneDriveNotice");
                expect(notices[0].args.message).toEqual("Allow pop-ups for this site to connect OneDrive.");
                done();
            });
        });
    });

    it("reports other sign-in errors through onLoginFailed", (done) => {
        MsalStub.Install({ accounts: [], loginPopup: () => MsalStub.Reject("consent_required") });
        var connector = new BMA.OneDrive.OneDriveConnector(settings());
        enable(connector);
        MsalStub.Settle(() => {
            connector.Connect();
            MsalStub.Settle(() => {
                expect(failures.length).toEqual(1);
                expect(failures[0].error).toEqual("consent_required");
                done();
            });
        });
    });

    it("ignores a late sign-in result after Cancel", (done) => {
        MsalStub.Install({ accounts: [] });
        var connector = new BMA.OneDrive.OneDriveConnector(settings());
        enable(connector);
        MsalStub.Settle(() => {
            connector.Connect();
            connector.CancelConnect();
            expect(connector.State).toEqual(states.Disconnected);
            MsalStub.Settle(() => {
                expect(logins.length).toEqual(0);
                expect(connector.State).toEqual(states.Disconnected);
                done();
            });
        });
    });

    // --- US2: restore on page load ---

    it("restores a cached session silently, without any popup", (done) => {
        MsalStub.Install({ accounts: [{ username: "a" }] });
        var connector = new BMA.OneDrive.OneDriveConnector(settings());
        enable(connector);
        MsalStub.Settle(() => {
            expect(connector.State).toEqual(states.Connected);
            expect(stateNames()).toEqual([states.Starting, states.Restoring, states.Connected]);
            expect(logins.length).toEqual(1);
            expect(MsalStub.calls["loginPopup"].length + MsalStub.calls["acquireTokenPopup"].length).toEqual(0);
            done();
        });
    });

    it("needs reconnect (not a popup, not a logout) when the cached session cannot be renewed", (done) => {
        MsalStub.Install({ accounts: [{ username: "a" }], acquireTokenSilent: () => MsalStub.Reject("login_required", true) });
        var connector = new BMA.OneDrive.OneDriveConnector(settings());
        enable(connector);
        MsalStub.Settle(() => {
            expect(connector.State).toEqual(states.NeedsReconnect);
            expect(logins.length).toEqual(0);
            expect(logouts).toEqual(0);
            expect(MsalStub.calls["loginPopup"].length + MsalStub.calls["acquireTokenPopup"].length).toEqual(0);
            done();
        });
    });

    // --- US3: reconnect without losing work ---

    var connectedWithExpiringToken = function (then: (connector: BMA.OneDrive.OneDriveConnector, oneDrive: BMA.OneDrive.OneDrive, control: any) => void) {
        var control = { expired: false };
        MsalStub.Install({
            accounts: [{ username: "a" }],
            acquireTokenSilent: () => control.expired ? MsalStub.Reject("login_required", true) : MsalStub.Resolve({ accessToken: "t" })
        });
        var connector = new BMA.OneDrive.OneDriveConnector(settings());
        enable(connector);
        MsalStub.Settle(() => { then(connector, logins[0], control); });
    };

    it("holds a OneDrive action while reconnect is needed and resumes it after Reconnect", (done) => {
        spyOn($, "ajax").and.callFake(() => $.Deferred().resolve({ id: "saved" }, "success", { status: 200 }).promise());
        connectedWithExpiringToken((connector, oneDrive, control) => {
            control.expired = true;
            var result: any = null;
            oneDrive.SaveFile("f", "m.json", <any>{}).done((r) => { result = r; });
            MsalStub.Settle(() => {
                expect(connector.State).toEqual(states.NeedsReconnect);
                expect(connector.PendingCount).toEqual(1);
                expect(result).toBeNull();
                control.expired = false;
                connector.Reconnect();
                expect(MsalStub.calls["acquireTokenPopup"].length).toEqual(1);
                MsalStub.Settle(() => {
                    expect(connector.State).toEqual(states.Connected);
                    expect(result.id).toEqual("saved");
                    expect(logins.length).toEqual(1); // presenter is not rebuilt
                    done();
                });
            });
        });
    });

    it("fails a held action with a clear message when the user chooses Not now", (done) => {
        connectedWithExpiringToken((connector, oneDrive, control) => {
            control.expired = true;
            var error: any = null;
            oneDrive.SaveFile("f", "m.json", <any>{}).fail((e) => { error = e; });
            MsalStub.Settle(() => {
                connector.DismissReconnect();
                expect(error.code).toEqual("reconnect_required");
                expect(error.statusText).toEqual("OneDrive needs you to sign in again, so the action did not complete.");
                expect(connector.State).toEqual(states.NeedsReconnect);
                expect(connector.PendingCount).toEqual(0);
                done();
            });
        });
    });

    it("fails held actions if reconnecting fails", (done) => {
        connectedWithExpiringToken((connector, oneDrive, control) => {
            control.expired = true;
            var error: any = null;
            oneDrive.FileExists("x").fail((e) => { error = e; });
            MsalStub.Settle(() => {
                MsalStub.instance.acquireTokenPopup = () => MsalStub.Reject("user_cancelled");
                connector.Reconnect();
                MsalStub.Settle(() => {
                    expect(connector.State).toEqual(states.NeedsReconnect);
                    expect(error.code).toEqual("reconnect_required");
                    done();
                });
            });
        });
    });

    // --- US4: disconnect ---

    it("disconnects by clearing BMA's cache only and calls onLogout", (done) => {
        MsalStub.Install({ accounts: [{ username: "a" }] });
        var connector = new BMA.OneDrive.OneDriveConnector(settings());
        enable(connector);
        MsalStub.Settle(() => {
            expect(connector.State).toEqual(states.Connected);
            $("#signin-test :button").click(); // existing right-click path toggles sign-out
            MsalStub.Settle(() => {
                expect(connector.State).toEqual(states.Disconnected);
                expect(MsalStub.calls["clearCache"].length).toEqual(1);
                expect(MsalStub.calls["logoutPopup"].length + MsalStub.calls["logoutRedirect"].length).toEqual(0);
                expect(logouts).toEqual(1);
                done();
            });
        });
    });
});
