(function () {
  "use strict";
  // Contact Us photo: the one photo ticked "Use on Contact Us page" in admin (Photos > All photos)
  var S = window.WHSite, box = document.getElementById("contact-photo");
  if (!S || !box) return;
  S.loadPhotos().then(function (res) {
    var pick = null;
    res.rows.forEach(function (p) { if (!pick && p.show_contact) pick = p; });
    if (!pick) return;
    var im = document.createElement("img");
    im.src = S.photoUrl(pick.path);
    im.alt = pick.caption || "Wagging Hearts Club";
    im.width = 300; im.height = 375;
    box.appendChild(im);
    box.hidden = false;
  }).catch(function () {});
})();
