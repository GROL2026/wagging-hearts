(function () {
  "use strict";
  var cfg = window.WH || {};
  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") n.textContent = attrs[k]; else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function say(msg, ok) {
    var o = $("out");
    o.className = "msg " + (ok ? "ok" : "err");
    o.textContent = msg;
    if (ok) setTimeout(function () { if (o.textContent === msg) { o.className = ""; o.textContent = ""; } }, 4000);
  }

  if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY || !window.supabase) {
    $("login").hidden = false;
    $("login").innerHTML = "<h2>Not connected yet</h2><p>Add the Supabase URL and key in <code>js/config.js</code> (see SETUP.md).</p>";
    return;
  }
  var sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

  function pubUrl(path) { return sb.storage.from("photos").getPublicUrl(path).data.publicUrl; }

  // ---------- auth ----------
  function show(session) {
    $("login").hidden = !!session;
    $("app").hidden = !session;
    if (session) { loadTeams(); loadPhotos(); }
  }
  sb.auth.getSession().then(function (r) { show(r.data.session); });
  sb.auth.onAuthStateChange(function (_e, session) { show(session); });

  $("login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target, out = $("login-out");
    out.className = ""; out.textContent = "";
    sb.auth.signInWithPassword({ email: f.email.value, password: f.password.value }).then(function (r) {
      if (r.error) { out.className = "msg err"; out.textContent = "Sign in failed. Check your email and password."; }
      else f.password.value = "";
    });
  });
  $("signout").addEventListener("click", function () { sb.auth.signOut(); });

  // ---------- tabs ----------
  function tab(which) {
    $("pane-teams").hidden = which !== "teams";
    $("pane-photos").hidden = which !== "photos";
    $("tab-teams").setAttribute("aria-selected", which === "teams");
    $("tab-photos").setAttribute("aria-selected", which === "photos");
  }
  $("tab-teams").addEventListener("click", function () { tab("teams"); });
  $("tab-photos").addEventListener("click", function () { tab("photos"); });

  // ---------- image resize ----------
  function resize(file, maxSide, quality) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var s = Math.min(1, maxSide / Math.max(img.width, img.height));
        var c = document.createElement("canvas");
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? resolve(b) : reject(new Error("resize failed")); }, "image/jpeg", quality);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("Could not read " + file.name)); };
      img.src = url;
    });
  }
  function uid() {
    return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);
  }
  function uploadImage(file, folder) {
    return resize(file, 1600, 0.82).then(function (blob) {
      var path = folder + "/" + uid() + ".jpg";
      return sb.storage.from("photos").upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" })
        .then(function (r) { if (r.error) throw r.error; return path; });
    });
  }
  function removeFile(path) { return path ? sb.storage.from("photos").remove([path]) : Promise.resolve(); }

  // ---------- teams ----------
  var teams = [];
  var form = $("team-form");
  function resetTeamForm() {
    form.reset(); form.id.value = "";
    $("team-form-title").textContent = "Add a team";
    $("team-cancel").hidden = true;
  }
  $("team-cancel").addEventListener("click", resetTeamForm);

  function loadTeams() {
    sb.from("teams").select("*").order("sort_order").order("dog_name").then(function (r) {
      if (r.error) return say("Could not load teams: " + r.error.message, false);
      teams = r.data;
      var list = $("team-list"); list.textContent = "";
      if (!teams.length) list.appendChild(el("p", { "class": "empty", text: "No teams yet." }));
      teams.forEach(function (t) {
        var thumb = t.photo_path ? el("img", { src: pubUrl(t.photo_path), alt: "" }) : el("div", { "class": "noimg", text: "🐕" });
        var edit = el("button", { "class": "btn alt small", type: "button", text: "Edit" });
        var del = el("button", { "class": "btn danger small", type: "button", text: "Delete" });
        edit.addEventListener("click", function () { editTeam(t); });
        del.addEventListener("click", function () { deleteTeam(t); });
        list.appendChild(el("div", { "class": "row" }, [
          thumb,
          el("div", { "class": "grow" }, [el("b", { text: t.dog_name }), el("span", { text: [t.handler_name, t.breed].filter(Boolean).join(" • ") })]),
          el("div", { "class": "acts" }, [edit, del])
        ]));
      });
    });
  }
  function editTeam(t) {
    form.id.value = t.id; form.dog_name.value = t.dog_name; form.handler_name.value = t.handler_name;
    form.breed.value = t.breed || ""; form.bio.value = t.bio || ""; form.sort_order.value = t.sort_order || 0;
    form.photo.value = "";
    $("team-form-title").textContent = "Edit " + t.dog_name + " (choose a new photo only to replace it)";
    $("team-cancel").hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function deleteTeam(t) {
    if (!window.confirm("Delete " + t.dog_name + " and " + t.handler_name + "? This cannot be undone.")) return;
    sb.from("teams").delete().eq("id", t.id).then(function (r) {
      if (r.error) return say("Delete failed: " + r.error.message, false);
      return removeFile(t.photo_path).then(function () { say("Team deleted.", true); loadTeams(); });
    });
  }
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var btn = $("team-save"); btn.disabled = true;
    var id = form.id.value;
    var existing = teams.filter(function (t) { return t.id === id; })[0];
    var row = {
      dog_name: form.dog_name.value.trim(), handler_name: form.handler_name.value.trim(),
      breed: form.breed.value.trim(), bio: form.bio.value.trim(),
      sort_order: parseInt(form.sort_order.value, 10) || 0
    };
    var file = form.photo.files[0];
    var newPath = null;
    var step = file ? uploadImage(file, "teams").then(function (p) { newPath = p; row.photo_path = p; }) : Promise.resolve();
    step.then(function () {
      return id ? sb.from("teams").update(row).eq("id", id) : sb.from("teams").insert(row);
    }).then(function (r) {
      if (r.error) throw r.error;
      if (newPath && existing) return removeFile(existing.photo_path);
    }).then(function () {
      say("Team saved.", true); resetTeamForm(); loadTeams();
    }).catch(function (err) {
      say("Save failed: " + (err.message || err), false);
    }).then(function () { btn.disabled = false; });
  });

  // ---------- photos ----------
  function loadPhotos() {
    sb.from("photos").select("*").order("created_at", { ascending: false }).then(function (r) {
      if (r.error) return say("Could not load photos: " + r.error.message, false);
      var list = $("photo-list"); list.textContent = "";
      if (!r.data.length) list.appendChild(el("p", { "class": "empty", text: "No photos yet." }));
      r.data.forEach(function (p) {
        var del = el("button", { "class": "btn danger small", type: "button", text: "Delete" });
        del.addEventListener("click", function () {
          if (!window.confirm("Delete this photo?")) return;
          sb.from("photos").delete().eq("id", p.id).then(function (x) {
            if (x.error) return say("Delete failed: " + x.error.message, false);
            return removeFile(p.path).then(function () { say("Photo deleted.", true); loadPhotos(); });
          });
        });
        list.appendChild(el("div", { "class": "pitem" }, [
          el("img", { src: pubUrl(p.path), alt: p.caption || "", loading: "lazy" }),
          el("div", {}, [el("span", { text: p.caption || "(no caption)" }), del])
        ]));
      });
    });
  }
  $("photo-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target, files = Array.prototype.slice.call(f.files.files), caption = f.caption.value.trim();
    var prog = $("prog"), btn = f.querySelector("button[type=submit]");
    if (!files.length) return;
    btn.disabled = true; prog.hidden = false; prog.max = files.length; prog.value = 0;
    var done = 0, failed = 0;
    files.reduce(function (chain, file) {
      return chain.then(function () {
        return uploadImage(file, "gallery").then(function (path) {
          return sb.from("photos").insert({ path: path, caption: caption || null }).then(function (r) {
            if (r.error) { failed++; return removeFile(path); }
          });
        }).catch(function () { failed++; }).then(function () { prog.value = ++done; });
      });
    }, Promise.resolve()).then(function () {
      btn.disabled = false; prog.hidden = true; f.reset();
      say(failed ? (done - failed) + " uploaded, " + failed + " failed." : done + " photo" + (done === 1 ? "" : "s") + " uploaded.", !failed);
      loadPhotos();
    });
  });
})();
