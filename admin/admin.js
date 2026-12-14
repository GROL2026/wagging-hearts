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
  window.WHAdmin = { sb: sb }; // shared with the Paw Prints tab (visits.js)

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
    $("pane-stats").hidden = which !== "stats";
    $("tab-teams").setAttribute("aria-selected", which === "teams");
    $("tab-photos").setAttribute("aria-selected", which === "photos");
    $("tab-stats").setAttribute("aria-selected", which === "stats");
    if (which === "photos") previews.forEach(layoutPreview); // previews can't be measured while the pane is hidden
    if (which === "stats") initStats();
  }
  $("tab-teams").addEventListener("click", function () { tab("teams"); });
  $("tab-photos").addEventListener("click", function () { tab("photos"); });
  $("tab-stats").addEventListener("click", function () { tab("stats"); });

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

  // photo framing preview (same CSS the public team cards use)
  var previewUrl = null, previewIsObject = false, existingUrl = null;
  function num(v, def, lo, hi) {
    var n = parseInt(v, 10);
    if (isNaN(n)) n = def;
    return Math.min(hi, Math.max(lo, n));
  }
  function renderPreview() {
    var wrap = $("pos-wrap");
    if (!previewUrl) { wrap.hidden = true; return; }
    wrap.hidden = false;
    var img = $("pos-preview").querySelector("img");
    if (img.getAttribute("src") !== previewUrl) img.src = previewUrl;
    var x = num(form.photo_x.value, 50, 0, 100);
    var y = num(form.photo_pos.value, 20, 0, 100);
    var z = num(form.photo_zoom.value, 100, 100, 300);
    img.style.objectPosition = x + "% " + y + "%";
    img.style.transformOrigin = x + "% " + y + "%";
    img.style.transform = "scale(" + (z / 100) + ")";
  }
  function setPreview(url, isObject) {
    if (previewIsObject && previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = url; previewIsObject = !!isObject;
    renderPreview();
  }
  form.photo.addEventListener("change", function () {
    var f = form.photo.files[0];
    if (f) setPreview(URL.createObjectURL(f), true);
    else setPreview(existingUrl, false);
  });
  form.photo_pos.addEventListener("input", renderPreview);
  form.photo_x.addEventListener("input", renderPreview);
  form.photo_zoom.addEventListener("input", renderPreview);
  $("pos-reset").addEventListener("click", function () {
    form.photo_zoom.value = 100; form.photo_x.value = 50; form.photo_pos.value = 20;
    renderPreview();
  });

  function resetTeamForm() {
    form.reset(); form.id.value = "";
    existingUrl = null; setPreview(null, false);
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
    form.breed.value = t.breed || ""; form.sort_order.value = t.sort_order || 0;
    form.photo.value = "";
    form.photo_pos.value = num(t.photo_pos, 20, 0, 100);
    form.photo_x.value = num(t.photo_x, 50, 0, 100);
    form.photo_zoom.value = num(t.photo_zoom, 100, 100, 300);
    existingUrl = t.photo_path ? pubUrl(t.photo_path) : null;
    setPreview(existingUrl, false);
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
      breed: form.breed.value.trim(),
      sort_order: parseInt(form.sort_order.value, 10) || 0,
      photo_pos: num(form.photo_pos.value, 20, 0, 100),
      photo_x: num(form.photo_x.value, 50, 0, 100),
      photo_zoom: num(form.photo_zoom.value, 100, 100, 300)
    };
    var file = form.photo.files[0];
    var newPath = null;
    var step = file ? uploadImage(file, "teams").then(function (p) { newPath = p; row.photo_path = p; }) : Promise.resolve();
    step.then(function () {
      // no "About this team" any more; new rows send an empty bio in case the column is NOT NULL
      return id ? sb.from("teams").update(row).eq("id", id) : sb.from("teams").insert(Object.assign({ bio: "" }, row));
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
  var previews = [];
  // The home banner is 16:9, at least 440px tall, at most 90% of the window height (see .hero2 in css/nav.css).
  // This draws the preview in that same shape for the window you are looking at, with the same dark shade and title on top.
  function layoutPreview(o) {
    var w = window.innerWidth, h = window.innerHeight;
    var bh = Math.max(440, Math.min(w * 9 / 16, h * 0.9));
    o.prev.style.aspectRatio = w + " / " + bh;
    var pw = o.prev.clientWidth;
    if (!pw) return;
    var k = pw / w;
    o.t2.style.fontSize = ((Math.min(27.2, Math.max(20, w * 0.03)) + 2.667) * k) + "px";
  }
  window.addEventListener("resize", function () { previews.forEach(layoutPreview); });

  function loadPhotos() {
    sb.from("photos").select("*").order("created_at", { ascending: false }).then(function (r) {
      if (r.error) return say("Could not load photos: " + r.error.message, false);
      var list = $("photo-list"); list.textContent = "";
      previews = [];
      list.style.gridTemplateColumns = "repeat(auto-fill,minmax(320px,1fr))";
      if (!$("photo-hint")) {
        list.parentNode.insertBefore(el("p", { id: "photo-hint", "class": "hint", text: "Tick “Show on home page” to put a photo in the rotating banner at the top of the home page (up to 8). The preview is the shape of the real banner on this screen. Use the sliders to choose which part of the photo shows. If none are ticked, the newest photos are used. Tick “Use on About Us page” on one photo to show it in the upper right of the About Us page, or “Use on Contact Us page” for the upper left of the Contact Us page (one photo per page)." }), list);
      }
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

        // banner framing (only shown when the photo is ticked for the home page)
        var posY = num(p.hero_pos, 15, 0, 100);
        var posX = num(p.hero_x, 50, 0, 100);
        var zoom = num(p.hero_zoom, 100, 100, 300);
        var pimg = el("img", { src: pubUrl(p.path), alt: "", style: "width:100%;height:100%;aspect-ratio:auto;object-fit:cover;object-position:" + posX + "% " + posY + "%;transform-origin:" + posX + "% " + posY + "%;transform:scale(" + (zoom / 100) + ")" });
        var shade = el("div", { style: "position:absolute;inset:0;padding:0;display:block;background:linear-gradient(180deg,rgba(8,38,43,.45),rgba(8,38,43,.7));pointer-events:none" });
        var t2 = el("div", { style: "padding:0;font-family:Georgia,serif;font-style:italic;line-height:1.3;color:#fff", text: "Bringing smiles, one wag at a time." });
        var words = el("div", { style: "position:absolute;inset:0;padding:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;text-align:center;pointer-events:none" }, [t2]);
        var prev = el("div", { style: "position:relative;display:block;padding:0;width:100%;aspect-ratio:16/9;overflow:hidden;border-radius:8px;background:#154f56;margin:4px 0 10px" }, [pimg, shade, words]);
        var pv = { prev: prev, t2: t2 };
        previews.push(pv);
        var slY = el("input", { type: "range", min: "0", max: "100", value: String(posY), "aria-label": "Banner framing, top to bottom" });
        var slX = el("input", { type: "range", min: "0", max: "100", value: String(posX), "aria-label": "Banner framing, left to right" });
        var slZ = el("input", { type: "range", min: "100", max: "300", value: String(zoom), "aria-label": "Banner zoom, whole photo to closer" });
        function paint() {
          pimg.style.objectPosition = slX.value + "% " + slY.value + "%";
          pimg.style.transformOrigin = slX.value + "% " + slY.value + "%";
          pimg.style.transform = "scale(" + (num(slZ.value, 100, 100, 300) / 100) + ")";
        }
        function save() {
          sb.from("photos").update({ hero_pos: num(slY.value, 15, 0, 100), hero_x: num(slX.value, 50, 0, 100), hero_zoom: num(slZ.value, 100, 100, 300) }).eq("id", p.id).then(function (x) {
            if (x.error) return say("Could not save framing: " + x.error.message, false);
            say("Banner framing saved.", true);
          });
        }
        slY.addEventListener("input", paint); slX.addEventListener("input", paint); slZ.addEventListener("input", paint);
        slY.addEventListener("change", save); slX.addEventListener("change", save); slZ.addEventListener("change", save);
        var lblStyle = "display:block;margin-top:6px;padding:0";
        var frame = el("div", { style: "margin:6px 0;padding:0;max-width:960px" }, [
          el("span", { "class": "hint", text: "Banner preview (same shape as the real banner on this screen)", style: lblStyle }), prev,
          el("span", { "class": "hint", text: "Up / down:", style: lblStyle }), slY,
          el("span", { "class": "hint", text: "Left / right:", style: lblStyle }), slX,
          el("span", { "class": "hint", text: "Zoom (left = whole photo, right = closer):", style: lblStyle }), slZ
        ]);
        frame.hidden = !p.show_home;

        var thumb = el("img", { src: pubUrl(p.path), alt: p.caption || "", loading: "lazy" });
        var card = el("div", { "class": "pitem" });
        // a ticked photo takes the full row and shows only the banner preview, so the preview can be big
        function layoutCard(on) {
          card.style.gridColumn = on ? "1 / -1" : "";
          thumb.style.display = on ? "none" : "";
          if (on) layoutPreview(pv);
        }

        var cb = el("input", { type: "checkbox", style: "width:auto;flex:none" });
        cb.checked = !!p.show_home;
        cb.addEventListener("change", function () {
          var want = cb.checked;
          cb.disabled = true;
          sb.from("photos").update({ show_home: want }).eq("id", p.id).then(function (x) {
            cb.disabled = false;
            if (x.error) { cb.checked = !want; return say("Could not update: " + x.error.message, false); }
            frame.hidden = !want;
            layoutCard(want);
            say(want ? "Added to the home page banner." : "Removed from the home page banner.", true);
          });
        });
        var lab = el("label", { style: "display:flex;gap:8px;align-items:center;font-size:.9rem;margin:4px 0" }, [cb, document.createTextNode("Show on home page")]);
        // only one photo can be the photo for each of these pages: ticking one clears the others
        function pageBox(col, label, pageName) {
          var box = el("input", { type: "checkbox", style: "width:auto;flex:none" });
          box.checked = !!p[col];
          box.addEventListener("change", function () {
            var want = box.checked;
            box.disabled = true;
            var clear = {}; clear[col] = false;
            var set = {}; set[col] = want;
            var step = want ? sb.from("photos").update(clear).neq("id", p.id).eq(col, true) : Promise.resolve({});
            step.then(function (y) {
              if (y.error) { box.disabled = false; box.checked = !want; return say("Could not update: " + y.error.message, false); }
              return sb.from("photos").update(set).eq("id", p.id).then(function (x) {
                box.disabled = false;
                if (x.error) { box.checked = !want; return say("Could not update: " + x.error.message, false); }
                say(want ? "This is now the " + pageName + " photo." : pageName + " photo removed.", true);
                loadPhotos();
              });
            });
          });
          return el("label", { style: "display:flex;gap:8px;align-items:center;font-size:.9rem;margin:4px 0" }, [box, document.createTextNode(label)]);
        }
        var labA = pageBox("show_about", "Use on About Us page", "About Us");
        var labC = pageBox("show_contact", "Use on Contact Us page", "Contact Us");
        card.appendChild(thumb);
        card.appendChild(el("div", {}, [el("span", { text: p.caption || "(no caption)" }), lab, labA, labC, frame, del]));
        list.appendChild(card);
        layoutCard(!!p.show_home);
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

  // ---------- visitor stats (GoatCounter) ----------
  var GC_HOST = "https://" + (cfg.GOATCOUNTER_CODE || "") + ".goatcounter.com";
  var statsToken = null;
  var statsLoaded = false;

  function getToken() {
    return sb.from("site_settings").select("value").eq("key", "goatcounter_token").maybeSingle().then(function (r) {
      if (r.error) throw r.error;
      return r.data ? r.data.value : null;
    });
  }
  function gc(path) {
    return sb.functions.invoke("gc-stats", { body: { path: path } }).then(function (r) {
      if (r.error) {
        var st = r.error.context && r.error.context.status;
        if (st === 401 || st === 403) throw new Error("auth");
        var ctx = r.error.context;
        if (ctx && ctx.text) return ctx.text().then(function (t) { throw new Error((st || "") + " " + String(t).slice(0, 160)); });
        throw new Error(r.error.message || "relay error");
      }
      return r.data;
    });
  }
  function pause(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }
  function setStatsMsg(text, isErr) {
    var m = $("stats-msg");
    m.className = text ? "msg " + (isErr ? "err" : "ok") : "";
    m.textContent = text || "";
  }
  function showStatsSetup(show) {
    $("stats-setup").hidden = !show;
    $("stats-view").hidden = show;
  }
  function initStats() {
    if (!cfg.GOATCOUNTER_CODE) {
      showStatsSetup(false);
      $("stats-view").hidden = true;
      $("stats-setup").hidden = false;
      $("stats-setup").innerHTML = "<h2>Stats not set up</h2><p>Add the GoatCounter code to js/config.js.</p>";
      return;
    }
    $("stats-open").href = GC_HOST + "/";
    if (statsToken && statsLoaded) return;
    getToken().then(function (t) {
      if (!t) { statsToken = null; showStatsSetup(true); return; }
      statsToken = t; showStatsSetup(false); loadStats();
    }).catch(function (err) {
      showStatsSetup(false);
      setStatsMsg("Could not read the saved token: " + (err.message || err), true);
    });
  }
  function fillList(id, items) {
    var ol = $(id); ol.textContent = "";
    if (!items.length) { ol.appendChild(el("li", {}, [el("span", { text: "No data yet" })])); return; }
    var max = Math.max.apply(null, items.map(function (i) { return i.count; })) || 1;
    items.forEach(function (i) {
      var bar = el("i", { style: "width:" + Math.max(3, Math.round(i.count / max * 100)) + "%" });
      ol.appendChild(el("li", {}, [bar, el("span", { text: i.label }), el("b", { text: String(i.count) })]));
    });
  }
  function rowsOf(res, key) {
    var arr = (res && res[key]) || [];
    return arr.map(function (s) {
      return { label: s.name || s.path || s.id || "(unknown)", count: s.count || 0 };
    }).filter(function (x) { return x.count > 0; });
  }
  function loadStats() {
    var days = parseInt($("stats-range").value, 10) || 30;
    var end = new Date();
    var start = new Date(end.getTime() - days * 86400000);
    function iso(d) { return d.toISOString().replace(/\.\d+Z$/, "Z"); }
    var q = "start=" + encodeURIComponent(iso(start)) + "&end=" + encodeURIComponent(iso(end));
    setStatsMsg("Loading stats…", false);
    var failed = [];
    function safe(name, path, fn) {
      return gc(path).then(fn).catch(function (err) {
        if (err.message === "auth") throw err;
        failed.push(name + " (" + (err.message || err) + ")");
      }).then(function () { return pause(300); });
    }
    safe("totals", "stats/total?" + q, function (res) {
      var total = 0;
      var series = res.stats || [];
      var sum = 0, days_with = 0;
      series.forEach(function (s) {
        var d = s.daily != null ? s.daily : (s.hourly || []).reduce(function (a, b) { return a + b; }, 0);
        sum += d; if (d > 0) days_with++;
      });
      total = sum;
      var cards = $("stats-cards"); cards.textContent = "";
      [[String(total), "visits in this period"], [String(days_with ? Math.round(total / Math.max(1, series.length) * 10) / 10 : 0), "average per day"]].forEach(function (c) {
        cards.appendChild(el("div", { "class": "statcard" }, [el("b", { text: c[0] }), el("span", { text: c[1] })]));
      });
      var bars = $("stats-days"); bars.textContent = "";
      var vals = series.map(function (s) { return s.daily != null ? s.daily : (s.hourly || []).reduce(function (a, b) { return a + b; }, 0); });
      var max = Math.max.apply(null, vals.concat([1]));
      series.forEach(function (s, i) {
        bars.appendChild(el("div", { style: "height:" + Math.max(2, Math.round(vals[i] / max * 100)) + "%", title: s.day + ": " + vals[i] }));
      });
    }).then(function () {
      return safe("pages", "stats/hits?limit=10&" + q, function (res) {
        fillList("stats-pages", (res.hits || []).map(function (h) { return { label: h.path, count: h.count || 0 }; }));
      });
    }).then(function () {
      return safe("referrers", "stats/toprefs?limit=10&" + q, function (res) { fillList("stats-refs", rowsOf(res, "stats")); });
    }).then(function () {
      return safe("countries", "stats/locations?limit=10&" + q, function (res) { fillList("stats-locations", rowsOf(res, "stats")); });
    }).then(function () {
      return safe("browsers", "stats/browsers?limit=10&" + q, function (res) { fillList("stats-browsers", rowsOf(res, "stats")); });
    }).then(function () {
      return safe("systems", "stats/systems?limit=10&" + q, function (res) { fillList("stats-systems", rowsOf(res, "stats")); });
    }).then(function () {
      statsLoaded = true;
      setStatsMsg(failed.length ? "Some sections could not load: " + failed.join(", ") + "." : "", !!failed.length);
    }).catch(function (err) {
      statsLoaded = false;
      setStatsMsg(err.message === "auth" ? "GoatCounter rejected the token. Click Disconnect, then paste a new one." : "Could not load stats: " + (err.message || err), true);
    });
  }
  $("stats-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var t = e.target.token.value.trim();
    if (!t) return;
    sb.from("site_settings").upsert({ key: "goatcounter_token", value: t }).then(function (r) {
      if (r.error) return say("Could not save the token: " + r.error.message, false);
      e.target.reset(); statsToken = t; statsLoaded = false; showStatsSetup(false); loadStats();
    });
  });
  $("stats-refresh").addEventListener("click", loadStats);
  $("stats-range").addEventListener("change", loadStats);
  $("stats-disconnect").addEventListener("click", function () {
    if (!window.confirm("Remove the saved GoatCounter token?")) return;
    sb.from("site_settings").delete().eq("key", "goatcounter_token").then(function (r) {
      if (r.error) return say("Could not remove the token: " + r.error.message, false);
      statsToken = null; statsLoaded = false; setStatsMsg("", false); showStatsSetup(true);
    });
  });
})();
