// Copyright (c) Microsoft Research 2016
// License: MIT. See LICENSE

describe("BMA.OneDrive.OneDrive (Graph client)", () => {
    var base = "https://graph.microsoft.com/v1.0/me";

    // Fake token source: hands out "token-N" or the configured failure.
    var tokenSource = function (failure?: any) {
        var source = {
            calls: <boolean[]>[],
            failure: failure,
            GetToken: function (forceRefresh?: boolean) {
                source.calls.push(!!forceRefresh);
                if (source.failure) return $.Deferred<string>().reject(source.failure).promise();
                return $.Deferred<string>().resolve("token-" + source.calls.length).promise();
            }
        };
        return source;
    };

    // Queue of responses for $.ajax; each request takes the next one.
    var requests: any[];
    var responses: any[];
    var respond = function (status: number, data?: any, headers?: any) {
        responses.push({ status: status, data: data, headers: headers || {} });
    };
    var installAjax = function () {
        requests = [];
        responses = [];
        spyOn($, "ajax").and.callFake(function (settings: any) {
            requests.push(settings);
            var r = responses.shift() || { status: 500, headers: {} };
            var xhr: any = {
                status: r.status,
                responseJSON: r.data,
                getResponseHeader: function (name: string) { return r.headers[name] === undefined ? null : r.headers[name]; }
            };
            var d = $.Deferred();
            if (r.status >= 200 && r.status < 300) d.resolve(r.data, "success", xhr);
            else d.reject(xhr, "error", "");
            return d.promise();
        });
    };
    var noDelay = function (ms: number, fn: () => void) { fn(); };

    beforeEach(() => {
        installAjax();
    });

    it("sends the token as a Bearer header and never in the URL", (done) => {
        respond(200, { id: "1" });
        var client = new BMA.OneDrive.OneDrive(tokenSource(), undefined, noDelay);
        client.Request("GET", "/drive/root").done(() => {
            expect(requests[0].url).toEqual(base + "/drive/root");
            expect(requests[0].headers["Authorization"]).toEqual("Bearer token-1");
            expect(requests[0].url).not.toContain("access_token");
            done();
        });
    });

    it("uses absolute nextLink URLs as they are and collects all pages", (done) => {
        respond(200, { value: [{ id: "a" }], "@odata.nextLink": "https://graph.microsoft.com/v1.0/me/drive/items/x/children?$skiptoken=2" });
        respond(200, { value: [{ id: "b" }] });
        var client = new BMA.OneDrive.OneDrive(tokenSource(), undefined, noDelay);
        client.EnumerateFiles("x").done((files) => {
            expect(files.map((f: any) => f.id)).toEqual(["a", "b"]);
            expect(requests[0].url).toEqual(base + "/drive/items/x/children?$select=id,name");
            expect(requests[1].url).toEqual("https://graph.microsoft.com/v1.0/me/drive/items/x/children?$skiptoken=2");
            done();
        });
    });

    it("retries a 401 once with a forced token refresh", (done) => {
        respond(401);
        respond(200, { ok: true });
        var tokens = tokenSource();
        var client = new BMA.OneDrive.OneDrive(tokens, undefined, noDelay);
        client.Request("GET", "/drive/root").done((data) => {
            expect(data.ok).toBe(true);
            expect(tokens.calls).toEqual([false, true]);
            expect(requests[1].headers["Authorization"]).toEqual("Bearer token-2");
            done();
        });
    });

    it("does not retry a second 401", (done) => {
        respond(401);
        respond(401);
        respond(200, {});
        var client = new BMA.OneDrive.OneDrive(tokenSource(), undefined, noDelay);
        client.Request("GET", "/drive/root").fail((err) => {
            expect(err.status).toEqual(401);
            expect(requests.length).toEqual(2);
            done();
        });
    });

    it("waits Retry-After (capped at 10 s) and retries a 429 once", (done) => {
        respond(429, null, { "Retry-After": "30" });
        respond(200, { ok: true });
        var waited: number[] = [];
        var client = new BMA.OneDrive.OneDrive(tokenSource(), undefined, (ms, fn) => { waited.push(ms); fn(); });
        client.Request("GET", "/drive/root").done(() => {
            expect(waited).toEqual([10000]);
            expect(requests.length).toEqual(2);
            done();
        });
    });

    it("maps HTTP failures to plain-language messages with statusText", (done) => {
        respond(403);
        respond(404);
        respond(0);
        var client = new BMA.OneDrive.OneDrive(tokenSource(), undefined, noDelay);
        client.Request("GET", "/a").fail((e403) => {
            expect(e403.message).toEqual("OneDrive refused access to this item.");
            expect(e403.statusText).toEqual(e403.message);
            client.Request("GET", "/b").fail((e404) => {
                expect(e404.message).toEqual("The model was not found in OneDrive.");
                client.Request("GET", "/c", null, { networkMessage: "Could not reach OneDrive; your model has not been saved." }).fail((e0) => {
                    expect(e0.message).toEqual("Could not reach OneDrive; your model has not been saved.");
                    done();
                });
            });
        });
    });

    it("hands interaction_required to the reconnect handler and retries after it", (done) => {
        var tokens = tokenSource({ kind: "interaction_required", code: "login_required" });
        respond(200, { ok: true });
        var handled = 0;
        var client = new BMA.OneDrive.OneDrive(tokens, (retry) => {
            handled++;
            tokens.failure = null; // user reconnected
            return retry();
        }, noDelay);
        client.Request("GET", "/drive/root").done((data) => {
            expect(handled).toEqual(1);
            expect(data.ok).toBe(true);
            done();
        });
    });

    it("maps the profile from Graph /me", (done) => {
        respond(200, { id: "u1", givenName: "Ada", surname: "Lovelace" });
        var client = new BMA.OneDrive.OneDrive(tokenSource(), undefined, noDelay);
        client.GetUserProfile().done((p) => {
            expect(requests[0].url).toEqual(base + "?$select=id,givenName,surname");
            expect(p.first_name).toEqual("Ada");
            expect(p.last_name).toEqual("Lovelace");
            expect(p.imageUri).toEqual("");
            done();
        });
    });

    it("finds a folder by name across pages", (done) => {
        respond(200, { value: [{ id: "f1", name: "Other", folder: {} }], "@odata.nextLink": base + "/drive/root/children?$skiptoken=2" });
        respond(200, { value: [{ id: "x", name: "BioModelAnalyzer" }, { id: "f2", name: "BioModelAnalyzer", folder: {} }] });
        var client = new BMA.OneDrive.OneDrive(tokenSource(), undefined, noDelay);
        client.FindFolder("BioModelAnalyzer").done((id) => {
            expect(id).toEqual("f2");
            done();
        });
    });

    it("returns null when the folder does not exist", (done) => {
        respond(200, { value: [] });
        var client = new BMA.OneDrive.OneDrive(tokenSource(), undefined, noDelay);
        client.FindFolder("BioModelAnalyzer").done((id) => {
            expect(id).toBeNull();
            done();
        });
    });

    it("creates a folder, falling back to the existing one on conflict", (done) => {
        respond(409, { error: { code: "nameAlreadyExists" } });
        respond(200, { value: [{ id: "f9", name: "BioModelAnalyzer", folder: {} }] });
        var client = new BMA.OneDrive.OneDrive(tokenSource(), undefined, noDelay);
        client.CreateFolder("BioModelAnalyzer").done((id) => {
            expect(requests[0].method).toEqual("POST");
            expect(JSON.parse(requests[0].data)["@microsoft.graph.conflictBehavior"]).toEqual("fail");
            expect(id).toEqual("f9");
            done();
        });
    });

    it("never calls the deprecated sharedWithMe API", (done) => {
        var client = new BMA.OneDrive.OneDrive(tokenSource(), undefined, noDelay);
        client.EnumerateSharedWithMeFiles().done((files) => {
            expect(files).toEqual([]);
            expect(requests.length).toEqual(0);
            done();
        });
    });

    it("uploads a model by folder and name with a JSON body", (done) => {
        respond(201, { id: "m1", name: "My model.json" });
        var client = new BMA.OneDrive.OneDrive(tokenSource(), undefined, noDelay);
        client.SaveFile("folder!1", "My model.json", <any>{ Model: { Name: "My model" } }).done((file) => {
            expect(requests[0].method).toEqual("PUT");
            expect(requests[0].url).toEqual(base + "/drive/items/folder!1:/My%20model.json:/content");
            expect(requests[0].contentType).toEqual("application/json");
            expect(JSON.parse(requests[0].data).Model.Name).toEqual("My model");
            expect(file.id).toEqual("m1");
            done();
        });
    });

    it("reports a save that could not reach OneDrive as not saved", (done) => {
        respond(0);
        var client = new BMA.OneDrive.OneDrive(tokenSource(), undefined, noDelay);
        client.SaveFile("f", "m.json", <any>{}).fail((err) => {
            expect(err.message).toEqual("Could not reach OneDrive; your model has not been saved.");
            done();
        });
    });

    it("downloads through the pre-authenticated URL without an Authorization header", (done) => {
        respond(200, { id: "m1", "@microsoft.graph.downloadUrl": "https://example.1drv.com/download/m1" });
        respond(200, { Model: { Name: "Loaded" } });
        var client = new BMA.OneDrive.OneDrive(tokenSource(), undefined, noDelay);
        client.LoadFile("m1").done((model: any) => {
            expect(requests[0].url).toEqual(base + "/drive/items/m1?$select=id,@microsoft.graph.downloadUrl");
            expect(requests[1].url).toEqual("https://example.1drv.com/download/m1");
            expect(requests[1].headers).toBeUndefined();
            expect(model.Model.Name).toEqual("Loaded");
            done();
        });
    });

    it("falls back to select= when $select omits the download URL", (done) => {
        respond(200, { id: "m1" });
        respond(200, { id: "m1", "@microsoft.graph.downloadUrl": "https://example.1drv.com/d" });
        respond(200, { ok: 1 });
        var client = new BMA.OneDrive.OneDrive(tokenSource(), undefined, noDelay);
        client.LoadFile("m1").done(() => {
            expect(requests[1].url).toEqual(base + "/drive/items/m1?select=id,@microsoft.graph.downloadUrl");
            expect(requests[2].url).toEqual("https://example.1drv.com/d");
            done();
        });
    });

    it("treats a missing file as not existing", (done) => {
        respond(404);
        respond(200, { id: "m1", file: {} });
        var client = new BMA.OneDrive.OneDrive(tokenSource(), undefined, noDelay);
        client.FileExists("gone").done((exists) => {
            expect(exists).toBe(false);
            client.FileExists("m1").done((exists2) => {
                expect(exists2).toBe(true);
                done();
            });
        });
    });

    it("reports a delete as successful on 204", (done) => {
        respond(204);
        var client = new BMA.OneDrive.OneDrive(tokenSource(), undefined, noDelay);
        client.RemoveFile("m1").done((removed) => {
            expect(requests[0].method).toEqual("DELETE");
            expect(removed).toBe(true);
            done();
        });
    });
});
