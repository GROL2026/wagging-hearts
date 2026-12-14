(function () {
  "use strict";
  // About Us photo: the one photo ticked "Use on About Us page" in admin (Photos > All photos)
  var S = window.WHSite, box = document.getElementById("about-photo");
  if (!S || !box) return;
  S.loadPhotos().then(function (res) {
    var pick = null;
    res.rows.forEach(function (p) { if (!pick && p.show_about) pick = p; });
    if (!pick) return;
    var im = document.createElement("img");
    im.src = S.photoUrl(pick.path);
    im.alt = pick.caption || "Wagging Hearts Club";
    im.width = 300; im.height = 375;
    box.appendChild(im);
    box.hidden = false;
  }).catch(function () {});
})();
