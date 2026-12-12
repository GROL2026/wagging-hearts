(function () {
  "use strict";
  var A = window.WHAdmin;
  if (!A || !A.sb) return;
  var sb = A.sb;
  var MIN = 10;
  function $(id) { return document.getElementById(id); }
  function say(msg, ok) {
    var o = $("out");
    o.className = "msg " + (ok ? "ok" : "err");
    o.textContent = msg;
    if (ok) setTimeout(function () { if (o.textContent === msg) { o.className = ""; o.textContent = ""; } }, 6000);
  }
  function note(id, msg, ok) {
    var o = $(id);
    o.className = "msg " + (ok ? "ok" : "err");
    o.textContent = msg;
  }
  function checkNew(pw, pw2) {
    if (pw.length < MIN) return "Use at least " + MIN + " characters.";
    if (pw !== pw2) return "The two new passwords do not match.";
    return null;
  }

  // ---------- Account tab (works alongside the other tabs) ----------
  var others = ["teams", "visits", "memorial", "photos", "stats"];
  function showAccount() {
    others.forEach(function (t) {
      if ($("pane-" + t)) $("pane-" + t).hidden = true;
      if ($("tab-" + t)) $("tab-" + t).setAttribute("aria-selected", "false");
    });
    $("pane-account").hidden = false;
    $("tab-account").setAttribute("aria-selected", "true");
    sb.auth.getSession().then(function (r) {
      var s = r.data && r.data.session;
      $("acct-email").textContent = s ? "Signed in as " + s.user.email : "";
    });
  }
  $("tab-account").addEventListener("click", showAccount);
  others.forEach(function (t) {
    if (!$("tab-" + t)) return;
    $("tab-" + t).addEventListener("click", function () {
      $("pane-account").hidden = true;
      $("tab-account").setAttribute("aria-selected", "false");
    });
  });

  // ---------- change password (signed in) ----------
  $("pw-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target, btn = $("pw-save");
    var cur = f.cur.value, pw = f.pw.value, pw2 = f.pw2.value;
    var bad = checkNew(pw, pw2);
    if (bad) return say(bad, false);
    if (pw === cur) return say("Choose a new password that is different from the current one.", false);
    btn.disabled = true;
    sb.auth.getSession().then(function (r) {
      var s = r.data && r.data.session;
      if (!s) throw new Error("Please sign in again.");
      return sb.auth.signInWithPassword({ email: s.user.email, password: cur });
    }).then(function (r) {
      if (r.error) throw new Error("Your current password is not right.");
      return sb.auth.updateUser({ password: pw });
    }).then(function (r) {
      if (r.error) throw r.error;
      // sign out any other browsers or devices that are still signed in
      return sb.auth.signOut({ scope: "others" }).catch(function () {});
    }).then(function () {
      f.reset();
      say("Password changed. Any other devices signed in to this account were signed out.", true);
    }).catch(function (err) {
      say(err.message || "Could not change the password.", false);
    }).then(function () { btn.disabled = false; });
  });

  // ---------- forgot password (signed out) ----------
  $("forgot-link").addEventListener("click", function () {
    var f = $("forgot-form");
    f.hidden = !f.hidden;
    if (!f.hidden) {
      f.email.value = $("login-form").email.value;
      f.email.focus();
    }
  });
  $("forgot-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target, btn = f.querySelector("button[type=submit]");
    btn.disabled = true;
    sb.auth.resetPasswordForEmail(f.email.value.trim(), { redirectTo: location.origin + "/admin/" }).then(function (r) {
      btn.disabled = false;
      if (r.error) {
        note("forgot-out", r.error.status === 429
          ? "Too many requests. Wait a few minutes and try again."
          : "Could not send the reset email. Try again in a few minutes.", false);
      } else {
        note("forgot-out", "If that email belongs to an admin, a reset link is on its way. Check your spam folder too.", true);
      }
    });
  });

  // ---------- set a new password after clicking the emailed link ----------
  function showRecover() {
    document.documentElement.className = "rec";
    $("recover").hidden = false;
    $("login").hidden = true;
    $("app").hidden = true;
  }
  var recovering = document.documentElement.className.indexOf("rec") >= 0;
  sb.auth.onAuthStateChange(function (ev) { if (ev === "PASSWORD_RECOVERY") { recovering = true; showRecover(); } });
  if (recovering) {
    // runs after the sign-in check in admin.js, so the recovery form stays on top
    sb.auth.getSession().then(showRecover);
  }
  if (/error_code=otp_expired|error=access_denied/.test(location.hash)) {
    $("login").hidden = false;
    note("login-out", "That reset link has expired or was already used. Use \"Forgot your password?\" to get a new one.", false);
    history.replaceState(null, "", location.pathname);
  }
  $("recover-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target, btn = f.querySelector("button[type=submit]");
    var bad = checkNew(f.pw.value, f.pw2.value);
    if (bad) return note("recover-out", bad, false);
    btn.disabled = true;
    sb.auth.updateUser({ password: f.pw.value }).then(function (r) {
      if (r.error) {
        btn.disabled = false;
        var m = r.error.message || "";
        return note("recover-out", /session/i.test(m)
          ? "This reset link is not valid any more. Go back and request a new one."
          : m || "Could not save the password.", false);
      }
      return sb.auth.signOut({ scope: "others" }).catch(function () {}).then(function () {
        note("recover-out", "Password saved. Taking you to the admin page...", true);
        history.replaceState(null, "", location.pathname);
        setTimeout(function () { location.replace(location.pathname); }, 900);
      });
    });
  });
})();
