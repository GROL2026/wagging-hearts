(function () {
  "use strict";
  var S = window.WHSite;
  if (!S) return;
  function $(id) { return document.getElementById(id); }
  function pct(v, def) {
    var n = parseInt(v, 10);
    if (isNaN(n)) n = def;
    return Math.min(100, Math.max(0, n));
  }
  function zoomOf(v) {
    var n = parseInt(v, 10);
    if (isNaN(n)) n = 100;
    return Math.min(300, Math.max(100, n));
  }

  // ---- rotating photo hero: photos ticked "Show on home page" in admin; newest 8 if none are ticked ----
  S.loadPhotos().then(function (res) {
    var box = $("hero-slides");
    if (!box || !res.rows.length) return;
    var picked = res.rows.filter(function (p) { return p.show_home; });
    var rows = (picked.length ? picked : res.rows).slice(0, 8);
    var imgs = rows.map(function (p, i) {
      var im = document.createElement("img");
      var x = pct(p.hero_x, 50), y = pct(p.hero_pos, 15);
      im.src = S.photoUrl(p.path);
      im.alt = "";
      im.style.objectPosition = x + "% " + y + "%"; // framing and zoom set per photo in admin
      im.style.transformOrigin = x + "% " + y + "%";
      im.style.transform = "scale(" + (zoomOf(p.hero_zoom) / 100) + ")";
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

  // ---- team count bar: appears only once there are at least 3 teams ----
  S.loadTeams().then(function (res) {
    var count = $("stat-teams"), bar = $("stats");
    if (res.sample || res.rows.length < 3 || !count || !bar) return;
    count.textContent = String(res.rows.length);
    bar.hidden = false;
  }).catch(function () {});
})();
