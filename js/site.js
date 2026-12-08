(function () {
  "use strict";
  var cfg = window.WH || {};
  var configured = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);
  var page = document.body.getAttribute("data-page") || "";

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

  // ---------- header / footer ----------
  var links = [
    ["index.html", "Home", "home"],
    ["teams.html", "Our Teams", "teams"],
    ["gallery.html", "Gallery", "gallery"],
    ["about.html", "About", "about"],
    ["contact.html", "Contact", "contact"]
  ];
  var hdr = $("site-header");
  if (hdr) {
    var nav = el("nav", { "class": "main", "aria-label": "Main" });
    links.forEach(function (l) {
      var a = el("a", { href: l[0], text: l[1] });
      if (l[2] === page) a.setAttribute("aria-current", "page");
      nav.appendChild(a);
    });
    var brand = el("a", { "class": "brand", href: "index.html" });
    brand.innerHTML = 'Wagging Hearts <span>Club</span>';
    hdr.appendChild(el("div", { "class": "wrap" }, [brand, nav]));
  }
  var ftr = $("site-footer");
  if (ftr) {
    ftr.appendChild(el("div", { "class": "wrap" }, [
      el("div", { text: "Wagging Hearts Club • A Bright and Beautiful Therapy Dogs chapter" }),
      el("div", { text: "Bringing smiles, one wag at a time." })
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
    { handler_name: "Sample Handler", dog_name: "Sample Dog", breed: "Brittany", bio: "Sample team shown until the site is connected to its database." },
    { handler_name: "Sample Handler", dog_name: "Sample Dog", breed: "Golden Retriever", bio: "Teams you add on the admin page replace these." }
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

  // ---------- teams ----------
  function teamCard(t) {
    var ph = el("div", { "class": "ph" });
    if (t.photo_path) ph.appendChild(el("img", { src: photoUrl(t.photo_path), alt: t.dog_name + (t.handler_name ? ", handled by " + t.handler_name : ""), loading: "lazy" }));
    else ph.textContent = "🐕";
    var sub = [t.breed, t.handler_name ? "Handler: " + t.handler_name : ""].filter(Boolean).join(" • ");
    var body = el("div", { "class": "body" }, [
      el("h3", { text: t.dog_name }),
      el("p", { "class": "sub", text: sub }),
      t.bio ? el("p", { text: t.bio }) : null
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

  // ---------- contact form ----------
  var form = $("contact-form");
  if (form) {
    var out = $("contact-out");
    if (cfg.CONTACT_EMAIL) {
      var fb = $("contact-fallback");
      if (fb) { fb.textContent = ""; fb.appendChild(document.createTextNode("Prefer email? ")); fb.appendChild(el("a", { href: "mailto:" + cfg.CONTACT_EMAIL, text: cfg.CONTACT_EMAIL })); }
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      out.className = ""; out.textContent = "";
      if (form.website && form.website.value) return; // honeypot
      if (!cfg.WEB3FORMS_KEY) {
        out.className = "msg err";
        out.textContent = "The contact form isn't switched on yet." + (cfg.CONTACT_EMAIL ? " Please email " + cfg.CONTACT_EMAIL + "." : "");
        return;
      }
      var data = {
        access_key: cfg.WEB3FORMS_KEY,
        subject: "Wagging Hearts Club website inquiry",
        name: form.name.value, email: form.email.value, message: form.message.value
      };
      var btn = form.querySelector("button[type=submit]");
      btn.disabled = true;
      fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(data)
      }).then(function (r) { return r.json(); }).then(function (j) {
        if (j.success) { out.className = "msg ok"; out.textContent = "Thank you! We'll be in touch soon."; form.reset(); }
        else throw new Error(j.message || "failed");
      }).catch(function () {
        out.className = "msg err"; out.textContent = "Sorry, that didn't send. Please try again later.";
      }).then(function () { btn.disabled = false; });
    });
  }
})();
