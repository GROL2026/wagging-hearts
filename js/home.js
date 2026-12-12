(function () {
  "use strict";
  var S = window.WHSite;
  if (!S) return;
  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") n.textContent = attrs[k]; else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function pct(v, def) {
    var n = parseInt(v, 10);
    if (isNaN(n)) n = def;
    return Math.min(100, Math.max(0, n));
  }

  // ---- rotating photo hero: photos ticked "Show on home page" in admin; newest 8 if none are ticked ----
  S.loadPhotos().then(function (res) {
    var box = $("hero-slides");
    if (!box || !res.rows.length) return;
    var picked = res.rows.filter(function (p) { return p.show_home; });
    var rows = (picked.length ? picked : res.rows).slice(0, 8);
    var imgs = rows.map(function (p, i) {
      var im = document.createElement("img");
      im.src = S.photoUrl(p.path);
      im.alt = "";
      im.style.objectPosition = pct(p.hero_x, 50) + "% " + pct(p.hero_pos, 15) + "%"; // framing set per photo in admin
      if (i === 0) im.className = "on";
      box.appendChild(im);
      return im;
    });
    if (imgs.length < 2) return;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    var cur = 0;
    setInterval(function () {
      imgs[cur].className = "";
      cur = (cur + 1) % imgs.length;
      imgs[cur].className = "on";
    }, 6000);
  }).catch(function () {});

  // ---- team count (shown once there are at least 3 teams) and a preview of the first teams ----
  function hideCount() {
    var count = $("stat-teams");
    if (count) count.parentNode.hidden = true;
  }
  S.loadTeams().then(function (res) {
    if (res.sample || !res.rows.length) { hideCount(); return; }
    var count = $("stat-teams");
    if (res.rows.length >= 3 && count) count.textContent = String(res.rows.length);
    else hideCount();
    var grid = $("home-teams");
    res.rows.slice(0, 3).forEach(function (t) { grid.appendChild(S.teamCard(t)); });
    $("home-teams-section").hidden = false;
  }).catch(hideCount);

  // ---- latest 3 Paw Prints ----
  function fmt(iso) {
    var p = String(iso).split("-");
    var d = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
    return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  }
  var PIN = '<svg viewBox="0 0 24 24" aria-hidden="true" width="14" height="14" fill="currentColor" style="vertical-align:-2px;margin-right:5px"><path d="M12 2C8.1 2 5 5.1 5 9c0 5.3 7 13 7 13s7-7.7 7-13c0-3.9-3.1-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>';
  S.loadVisits(3).then(function (res) {
    var grid = $("home-visits");
    if (res.sample || !res.rows.length || !grid) return;
    res.rows.forEach(function (v) {
      var kids = [];
      var cover = (v.photo_paths || [])[0];
      if (cover) kids.push(el("img", { src: S.photoUrl(cover), alt: v.title + " at " + v.location, loading: "lazy" }));
      var loc = el("p", { "class": "hv-loc" });
      loc.innerHTML = PIN;
      loc.appendChild(document.createTextNode(v.location));
      kids.push(el("div", { "class": "hv-body" }, [
        el("div", { "class": "hv-date", text: fmt(v.visit_date) }),
        el("h3", { text: v.title }),
        loc
      ]));
      grid.appendChild(el("a", { "class": "hv-card", href: "visits.html" }, kids));
    });
    $("home-visits-section").hidden = false;
  }).catch(function () {});
})();
