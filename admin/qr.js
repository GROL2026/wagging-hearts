(function () {
  "use strict";
  // QR Code tab on the admin page: shows the website QR code and offers PNG / SVG downloads.
  var tab = document.getElementById("tab-qr");
  if (!tab) return;
  function $(id) { return document.getElementById(id); }
  var SRC = "../images/qr-code.svg";

  function each(list, fn) { Array.prototype.forEach.call(list, fn); }

  // show this tab; hide every other pane and un-highlight every other tab
  tab.addEventListener("click", function () {
    each(document.querySelectorAll('[id^="pane-"]'), function (p) { p.hidden = true; });
    each(document.querySelectorAll('.tabs [role="tab"]'), function (t) { t.setAttribute("aria-selected", "false"); });
    $("pane-qr").hidden = false;
    tab.setAttribute("aria-selected", "true");
  });
  // any other tab: put this one away (the other tabs show their own pane)
  each(document.querySelectorAll('.tabs [role="tab"]'), function (t) {
    if (t === tab) return;
    t.addEventListener("click", function () {
      $("pane-qr").hidden = true;
      tab.setAttribute("aria-selected", "false");
    });
  });

  function fail() {
    var o = $("out");
    o.className = "msg err";
    o.textContent = "Could not make the PNG in this browser. Use the SVG download instead.";
  }

  // PNG is drawn from the SVG in the browser (1800 px wide, white background)
  $("qr-png").addEventListener("click", function () {
    var img = new Image();
    img.onload = function () {
      var w = 1800, h = Math.round(w * img.naturalHeight / img.naturalWidth);
      var c = document.createElement("canvas");
      c.width = w; c.height = h;
      var g = c.getContext("2d");
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, w, h);
      g.drawImage(img, 0, 0, w, h);
      try {
        c.toBlob(function (b) {
          if (!b) return fail();
          var a = document.createElement("a");
          a.href = URL.createObjectURL(b);
          a.download = "Wagging Hearts Club QR.png";
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
        }, "image/png");
      } catch (e) { fail(); }
    };
    img.onerror = fail;
    img.src = SRC;
  });
})();
