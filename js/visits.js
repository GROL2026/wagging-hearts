(function () {
  "use strict";
  var S = window.WHSite;
  var box = document.getElementById("timeline");
  if (!S || !box) return;

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") n.textContent = attrs[k]; else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function fmt(iso) {
    var p = String(iso).split("-");
    var d = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
    return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  }
  var PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C8.1 2 5 5.1 5 9c0 5.3 7 13 7 13s7-7.7 7-13c0-3.9-3.1-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>';

  var lb = document.getElementById("lightbox");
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

  function card(v) {
    var loc = el("p", { "class": "tl-loc" });
    loc.innerHTML = PIN;
    loc.appendChild(el("span", { text: v.location }));
    var kids = [
      el("div", { "class": "tl-date", text: fmt(v.visit_date) }),
      el("h3", { text: v.title }),
      loc
    ];
    if (v.description) kids.push(el("p", { "class": "tl-desc", text: v.description }));
    var paths = v.photo_paths || [];
    if (paths.length) {
      var pics = el("div", { "class": "tl-pics" });
      paths.forEach(function (p) {
        var url = S.photoUrl(p);
        var b = el("button", { type: "button", "aria-label": "View photo from " + v.title }, [
          el("img", { src: url, alt: v.title + " at " + v.location, loading: "lazy" })
        ]);
        b.addEventListener("click", function () { openLightbox(url, v.title + " • " + v.location); });
        pics.appendChild(b);
      });
      kids.push(pics);
    }
    return el("article", { "class": "tl-item" }, [el("div", { "class": "tl-card" }, kids)]);
  }

  S.loadVisits().then(function (res) {
    box.textContent = "";
    if (!res.rows.length) {
      box.className = "";
      box.appendChild(el("p", { "class": "empty", text: "Our timeline is just getting started. Check back soon!" }));
      return;
    }
    var year = null;
    res.rows.forEach(function (v) {
      var y = String(v.visit_date).slice(0, 4);
      if (y !== year) { year = y; box.appendChild(el("div", { "class": "tl-year", text: y })); }
      box.appendChild(card(v));
    });
  }).catch(function () {
    box.className = "";
    box.textContent = "Could not load our timeline right now.";
  });
})();
