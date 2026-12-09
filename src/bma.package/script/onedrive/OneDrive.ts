// Copyright (c) Microsoft Research 2016
// License: MIT. See LICENSE
/// <reference path="..\..\Scripts\typings\jquery\jquery.d.ts"/>

// <script src="//js.live.net/v5.0/wl.js"></script>

module BMA.OneDrive {
    declare var WL: any;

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

    // todo: enable pages when getting file list
    class OneDrive implements IOneDrive {
        private static selectFields = "select=id,name";
        private static selectDownloadFields = OneDrive.selectFields + ",@content.downloadUrl";
        private accessToken: string;

        constructor(session: any) {
            this.accessToken = <string>session.access_token;
        }

        private oneDriveApi(method, uri, body?, queryParams?): JQueryXHR {
            var settings = {
                method: method,
                headers: { "Authorization": "bearer " + this.accessToken },
                data: undefined,
                contentType: undefined
            };
            if (body) {
                settings.data = JSON.stringify(body);
                settings.contentType = "application/json; charset=utf-8";
            }
            var reqUri = "https://api.onedrive.com/v1.0" + uri + "?access_token=" + this.accessToken;
            if (queryParams) {
                reqUri += "&" + queryParams;
            }
            return $.ajax(reqUri, settings);
        }

        private get(uri): JQueryXHR {
            var settings: any = {
                method: "GET",
            };
            return $.ajax(uri, settings);
        }


        public GetUserProfile(): JQueryPromise<OneDriveUserProfile> {
            var d = $.Deferred();
            WL.api({
                path: "me",
                method: "GET"
            }).then(
                function (response) {
                    var userProfile: OneDriveUserProfile = $.extend({}, response);
                    userProfile.imageUri = "https://apis.live.net/v5.0/" + response.id + "/picture";
                    d.resolve(userProfile);
                },
                function (responseFailed) {
                    d.fail(responseFailed);
                }
            );
            return <JQueryPromise<OneDriveUserProfile>>d.promise();
        }

        public CreateFolder(name: string): JQueryPromise<string> {
            var body = {
                "name": name,
                "folder": {}
            };
            return this.oneDriveApi("POST", "/drive/root/children", body)
                .then(function (r) {
                    return r.id;
                });
        }

        public FindFolder(name: string): JQueryPromise<string> {
            // https://dev.onedrive.com/items/list.htm
            var d = $.Deferred<string>();
            var that = this;
            var find = function (uri) {
                that.oneDriveApi("GET", uri)
                    .done(function (r) {
                        for (var i = 0; i < r.value.length; i++)
                            if (r.value[i].folder && r.value[i].name == name) {
                                d.resolve(r.value[i].id); // folder found
                                return;
                            }
                        // Check for @odata.nextLink if there are more than 200 items (default page size):
                        if (typeof (r["@odata.nextLink"]) === "string") {
                            find(r["@odata.nextLink"]); // continue search on the next page
                        } else {
                            d.resolve(null); // folder not found
                        }
                    })
                    .fail(function (err) {
                        d.reject(err);
                    });
            };

            find("/drive/root/children");
            return d.promise();
        }

        public EnumerateFiles(folderId: string): JQueryPromise<OneDriveFile[]> {
            return this.oneDriveApi("GET", "/drive/items/" + folderId + "/children", null, OneDrive.selectFields)
                .then(function (r) {
                    // TODO: Check for @odata.next if there are more than 200 items!!!
                    return r.value;
                });
        }

        public EnumerateSharedWithMeFiles(): JQueryPromise<SharedOneDriveFile[]> {
            return this.oneDriveApi("GET", "/drive/view.sharedWithMe")
                .then(function (r) {
                    // TODO: Check for @odata.next if there are more than 200 items!!!
                    var files = r.value;
                    var selection = [];
                    for (var i = 0, j = 0; i < files.length; i++) {
                        if (files[i].remoteItem.file) {
                            selection[j++] = files[i]["remoteItem"];
                        }
                    }
                    return selection;
                });
        }

        public SaveFile(folderId: string, name: string, content: JSON): JQueryPromise<OneDriveFile> {
            // Replaces if exists
            return this.oneDriveApi("PUT", "/drive/items/" + folderId + "/children/" + name + "/content", content);
        }

        public LoadFile(fileId: string): JQueryPromise<JSON> {
            var that = this;
            return this.oneDriveApi("GET", "/drive/items/" + fileId, null, OneDrive.selectDownloadFields)
                .then(function (file) {
                    return that.get(file["@content.downloadUrl"])
                        .then(function (data, status, xhr: JQueryXHR) {
                            return data;
                        });
                });
        }

        public FileExists(fileId: string): JQueryPromise<boolean> {
            return this.oneDriveApi("GET", "/drive/items/" + fileId, null, OneDrive.selectFields + ",file")
                .then(function (file) {
                    return typeof (file) === "object" && typeof (file["file"]) === "object";
                });
        }

        public RemoveFile(fileId: string): JQueryPromise<boolean> {
            return this.oneDriveApi("DELETE", "/drive/items/" + fileId)
                .then(function (data, status, xhr) {
                    // If successful, this call returns a 204 No Content response to indicate that resource was deleted and there was nothing to return.
                    return xhr.status === 204;
                });
        }
    }

    export class OneDriveConnector implements IOneDriveConnector {
        private settings: OneDriveSettings;

        constructor(settings: OneDriveSettings) {
            this.settings = settings;
        }

        public Enable(onLogin: (oneDrive: IOneDrive) => void, onLoginFailed: (error: LoginFailure) => void, onLogout: (any) => void): void {

            // Guard so only the first successful auth fires onLogin.
            var loginHandled = false;

            var handleToken = function (accessToken: string) {
                if (loginHandled) return;
                loginHandled = true;
                var oneDrive = new OneDrive({ access_token: accessToken });
                onLogin(oneDrive);
            };

            // Primary: BroadcastChannel — works even when window.opener is null
            // (cross-origin redirect chains through login.live.com can null opener).
            // callback.html broadcasts on the 'bma_onedrive_auth' channel.
            try {
                var bc = new (<any>window).BroadcastChannel('bma_onedrive_auth');
                bc.onmessage = function (event) {
                    if (event.data && event.data.type === 'wl_auth_token' && event.data.access_token) {
                        handleToken(event.data.access_token);
                    }
                };
            } catch (e) { /* BroadcastChannel not supported in this browser */ }

            // Secondary: window.message (postMessage fallback from callback.html)
            window.addEventListener("message", function (event) {
                if (event.origin !== window.location.origin) return;
                var data = event.data;
                if (data && data.type === "wl_auth_token" && data.access_token) {
                    handleToken(data.access_token);
                }
            });

            // The retired Live SDK (js.live.net/v5.0/wl.js) no longer loads, so WL is
            // undefined. Fail soft: OneDrive sign-in is unavailable, but app start-up
            // must not be aborted. TODO: migrate to MSAL.js + Microsoft Graph.
            if (typeof WL === "undefined" || !WL || !WL.Event || typeof WL.init !== "function") {
                console.warn("OneDrive is unavailable: the Microsoft Live SDK (WL) is not loaded.");
                $("#" + this.settings.SignInElementId).hide();
                return;
            }

            // Tertiary: WL SDK cookie path — may still fire in some browsers
            WL.Event.subscribe("auth.login", function (response) {
                if (response.error) {
                    onLoginFailed(response);
                } else {
                    handleToken(response.session.access_token);
                }
            });

            WL.Event.subscribe("auth.logout", function (response) {
                loginHandled = false;
                onLogout(response);
            });

            // Clear any stale wl_auth cookies at all known paths to prevent the
            // "[WL] wl_auth cookie has multiple values" warning on WL.init.
            // This warning fires because previous sessions left cookies at both /
            // and /html/ (when wl.js was loaded in callback.html).
            var clearCookie = function (name: string, path: string) {
                document.cookie = name + "=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=" + path + ";";
            };
            clearCookie("wl_auth", "/");
            clearCookie("wl_auth", "/html/");
            clearCookie("wl_auth", "/html");

            WL.init({
                client_id: this.settings.ClientId,
                redirect_uri: this.settings.RedirectUri,
                scope: ["wl.signin", "onedrive.readwrite"],
                response_type: "token"
            });
            WL.ui({
                name: this.settings.SignInElementId,
                element: "signin",
                brand: "none",
                theme: "white",
                type: "custom",
                sign_in_text: "Sign in",
                sign_out_text: "Sign out",
            });
        }
    }
}
