(function () {
  "use strict";
  var cfg = window.WH || {};
  var configured = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);
  var page = document.body.getAttribute("data-page") || "";
  var EMAIL = "wagginghearts@fairclouds.com";
  var FACEBOOK = "https://www.facebook.com/groups/1118408871083963/";

  // ---------- helpers ----------
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") n.textContent = attrs[k];
      else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function $(id) { return document.getElementById(id); }
  function num(v, def, lo, hi) {
    var n = parseInt(v, 10);
    if (isNaN(n)) n = def;
    return Math.min(hi, Math.max(lo, n));
  }

  // ---------- header / footer ----------
  // [href, label, page id, optional submenu of [href, label, page id]]
  var menu = [
    ["index.html", "Home", "home"],
    ["about.html", "About Us", "about"],
    ["teams.html", "Our Teams", "teams", [
      ["teams.html", "Meet the Teams", "teams"],
      ["in-memory.html", "Forever in Our Hearts", "in-memory"]
    ]],
    ["visits.html", "Event Photos", "visits"],
    ["contact.html", "Contact Us", "contact"]
  ];
  var hdr = $("site-header");
  if (hdr) {
    var nav = el("nav", { "class": "main", id: "main-nav", "aria-label": "Main" });
    menu.forEach(function (m) {
      var a = el("a", { href: m[0], text: m[1] });
      if (m[2] === page) a.setAttribute("aria-current", "page");
      if (!m[3]) { nav.appendChild(a); return; }
      var sub = el("div", { "class": "sub" });
      var here = false;
      m[3].forEach(function (k) {
        var ka = el("a", { href: k[0], text: k[1] });
        if (k[2] === page) { ka.setAttribute("aria-current", "page"); here = true; }
        sub.appendChild(ka);
      });
      var dd = el("div", { "class": "dd" + (here ? " here" : "") }, [a, sub]);
      nav.appendChild(dd);
    });
    var brand = el("a", { "class": "brand", href: "index.html" });
    brand.setAttribute("aria-label", "Wagging Hearts Club, home");
    brand.appendChild(el("img", { src: "images/logo.jpg", alt: "Wagging Hearts Club Therapy Dogs logo", width: "92", height: "92" }));
    var toggle = el("button", { "class": "nav-toggle", type: "button", "aria-expanded": "false", "aria-controls": "main-nav", text: "Menu" });
    toggle.addEventListener("click", function () {
      var open = hdr.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    hdr.appendChild(el("div", { "class": "wrap" }, [brand, toggle, nav]));
  }
  var ftr = $("site-footer");
  if (ftr) {
    var flinks = el("div", { "class": "flinks" });
    [["about.html", "About Us"], ["teams.html", "Our Teams"], ["visits.html", "Event Photos"], ["contact.html", "Contact Us"]].forEach(function (l) {
      flinks.appendChild(el("a", { href: l[0], text: l[1] }));
    });
    // Facebook "F" logo link (icon only)
    var fb = el("a", { href: FACEBOOK, target: "_blank", rel: "noopener noreferrer", "aria-label": "Wagging Hearts Club on Facebook", title: "Find us on Facebook", style: "display:inline-block;line-height:0" });
    fb.innerHTML = '<svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true" focusable="false"><path fill="#1877f2" d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z"/></svg>';
    ftr.appendChild(el("div", { "class": "wrap" }, [
      flinks,
      el("div", { text: "Wagging Hearts Club • A Bright and Beautiful Therapy Dogs chapter" }),
      el("div", {}, [document.createTextNode("Contact us: "), el("a", { href: "mailto:" + EMAIL, text: EMAIL, style: "color:inherit;text-decoration:underline" })]),
      el("div", { text: "Bringing smiles, one wag at a time." }),
      el("div", { style: "margin-top:12px" }, [fb])
    ]));
  }

  // ---------- GoatCounter ----------
  if (cfg.GOATCOUNTER_CODE) {
    var gc = document.createElement("script");
    gc.async = true;
    gc.src = "//gc.zgo.at/count.js";
    gc.setAttribute("data-goatcounter", "https://" + cfg.GOATCOUNTER_CODE + ".goatcounter.com/count");
    document.head.appendChild(gc);
  }

  // ---------- data ----------
  var sb = null;
  function client() {
    if (sb || !configured || !window.supabase) return sb;
    sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    return sb;
  }
  function photoUrl(path) {
    return client().storage.from("photos").getPublicUrl(path).data.publicUrl;
  }

  var SAMPLE_TEAMS = [
    { handler_name: "Sample Handler", dog_name: "Sample Dog", breed: "Brittany" },
    { handler_name: "Sample Handler", dog_name: "Sample Dog", breed: "Golden Retriever" }
  ];

  function loadTeams() {
    if (!client()) return Promise.resolve({ rows: SAMPLE_TEAMS, sample: true });
    return client().from("teams").select("*").order("sort_order").order("dog_name")
      .then(function (r) { if (r.error) throw r.error; return { rows: r.data, sample: false }; });
  }
  function loadPhotos(limit) {
    if (!client()) return Promise.resolve({ rows: [], sample: true });
    var q = client().from("photos").select("*").order("created_at", { ascending: false });
    if (limit) q = q.limit(limit);
    return q.then(function (r) { if (r.error) throw r.error; return { rows: r.data, sample: false }; });
  }
  function loadVisits(limit) {
    if (!client()) return Promise.resolve({ rows: [], sample: true });
    var q = client().from("visits").select("*").order("visit_date", { ascending: false }).order("created_at", { ascending: false });
    if (limit) q = q.limit(limit);
    return q.then(function (r) { if (r.error) throw r.error; return { rows: r.data, sample: false }; });
  }
  function loadMemorials() {
    if (!client()) return Promise.resolve({ rows: [], sample: true });
    return client().from("memorials").select("*").order("sort_order").order("dog_name")
      .then(function (r) { if (r.error) throw r.error; return { rows: r.data, sample: false }; });
  }

  // ---------- teams ----------
  function teamCard(t) {
    var ph = el("div", { "class": "ph" });
    if (t.photo_path) {
      var x = num(t.photo_x, 50, 0, 100);
      var y = num(t.photo_pos, 20, 0, 100);
      var z = num(t.photo_zoom, 100, 100, 300);
      var st = "object-position:" + x + "% " + y + "%;transform-origin:" + x + "% " + y + "%;transform:scale(" + (z / 100) + ")";
      ph.appendChild(el("img", { src: photoUrl(t.photo_path), alt: t.dog_name + (t.handler_name ? ", handled by " + t.handler_name : ""), loading: "lazy", style: st }));
    } else ph.textContent = "🐕";
    // dog's name, then Breed and Handler each on their own line
    var sub = el("p", { "class": "sub" });
    if (t.breed) sub.appendChild(document.createTextNode("Breed: " + t.breed));
    if (t.breed && t.handler_name) sub.appendChild(document.createElement("br"));
    if (t.handler_name) sub.appendChild(document.createTextNode("Handler: " + t.handler_name));
    var body = el("div", { "class": "body" }, [
      el("h3", { text: t.dog_name }),
      sub.firstChild ? sub : null
    ]);
    return el("article", { "class": "card" }, [ph, body]);
  }
  var teamsEl = $("teams-grid");
  if (teamsEl) {
    loadTeams().then(function (res) {
      teamsEl.textContent = "";
      if (res.sample) teamsEl.parentNode.insertBefore(el("p", { "class": "notice", text: "Preview mode: showing sample teams." }), teamsEl);
      if (!res.rows.length) { teamsEl.appendChild(el("p", { "class": "empty", text: "Teams will appear here soon." })); return; }
      res.rows.forEach(function (t) { teamsEl.appendChild(teamCard(t)); });
    }).catch(function () { teamsEl.textContent = "Could not load teams right now."; });
  }

  // ---------- gallery + lightbox ----------
  var lb = $("lightbox");
  function openLightbox(url, cap) {
    if (!lb) return;
    lb.querySelector("img").src = url;
    lb.querySelector("img").alt = cap || "Wagging Hearts photo";
    lb.querySelector("p").textContent = cap || "";
    lb.classList.add("open");
  }
  if (lb) {
    lb.addEventListener("click", function () { lb.classList.remove("open"); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") lb.classList.remove("open"); });
  }
  var galEl = $("gallery-grid");
  if (galEl) {
    loadPhotos().then(function (res) {
      galEl.textContent = "";
      if (res.sample) galEl.parentNode.insertBefore(el("p", { "class": "notice", text: "Preview mode: photos will appear once the site is connected to its database." }), galEl);
      if (!res.rows.length) { galEl.appendChild(el("p", { "class": "empty", text: "Photos from our visits will appear here soon." })); return; }
      res.rows.forEach(function (p) {
        var url = photoUrl(p.path);
        var b = el("button", { type: "button", "aria-label": "View photo" + (p.caption ? ": " + p.caption : "") }, [
          el("img", { src: url, alt: p.caption || "Wagging Hearts photo", loading: "lazy" })
        ]);
        b.addEventListener("click", function () { openLightbox(url, p.caption); });
        galEl.appendChild(b);
      });
    }).catch(function () { galEl.textContent = "Could not load photos right now."; });
  }

  // ---------- rolling strip on home ----------
  var stripEl = $("strip");
  if (stripEl) {
    loadPhotos(24).then(function (res) {
      if (!res.rows.length) { stripEl.closest("section").hidden = true; return; }
      var track = el("div", { "class": "strip-track" });
      var imgs = res.rows.map(function (p) { return photoUrl(p.path); });
      var all = imgs.length < 6 ? imgs.concat(imgs, imgs) : imgs; // keep the loop full
      all.concat(all).forEach(function (u) {
        track.appendChild(el("img", { src: u, alt: "", loading: "lazy" }));
      });
      stripEl.appendChild(track);
    }).catch(function () { stripEl.closest("section").hidden = true; });
  }

  // shared with page scripts (home.js, visits.js, memorial.js)
  window.WHSite = { loadTeams: loadTeams, loadPhotos: loadPhotos, loadVisits: loadVisits, loadMemorials: loadMemorials, photoUrl: photoUrl, teamCard: teamCard };
})();
