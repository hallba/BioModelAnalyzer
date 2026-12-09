// Copyright (c) Microsoft Research 2016
// License: MIT. See LICENSE
// Relays the Microsoft sign-in response from this popup/iframe to the BMA tool page (MSAL.js v5).
(function () {
    try {
        msalRedirectBridge.broadcastResponseToMainFrame();
    } catch (e) {
        var status = document.getElementById("status");
        if (status) {
            status.textContent = "Sign-in could not be completed. Please close this window and try again.";
        }
    }
})();
