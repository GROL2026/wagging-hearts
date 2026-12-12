(function () {
  "use strict";
  var S = window.WHSite;
  if (!S) return;
  function $(id) { return document.getElementById(id); }

  // ---- rotating photo hero (uses the newest gallery photos; plain teal if none) ----
  S.loadPhotos(8).then(function (res) {
    var box = $("hero-slides");
    if (!box || !res.rows.length) return;
    var imgs = res.rows.map(function (p, i) {
      var im = document.createElement("img");
      im.src = S.photoUrl(p.path);
      im.alt = "";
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
})();
