(function () {
  "use strict";
  var S = window.WHSite;
  var box = document.getElementById("memorials");
  if (!S || !box) return;

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") n.textContent = attrs[k]; else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }

  function card(m) {
    var kids = [];
    if (m.photo_path) {
      kids.push(el("img", { src: S.photoUrl(m.photo_path), alt: m.dog_name, loading: "lazy" }));
    }
    var body = [el("h3", { text: m.dog_name })];
    if (m.years) body.push(el("p", { "class": "years", text: m.years }));
    if (m.handler_name) body.push(el("p", { "class": "handler", text: "Handler: " + m.handler_name }));
    if (m.tribute) body.push(el("p", { "class": "tribute", text: m.tribute }));
    kids.push(el("div", { "class": "body" }, body));
    return el("article", { "class": "mem" }, kids);
  }

  S.loadMemorials().then(function (res) {
    box.textContent = "";
    if (!res.rows.length) {
      box.className = "";
      box.appendChild(el("p", { "class": "empty", text: "This is a place to honor the dogs we have loved and lost." }));
      return;
    }
    res.rows.forEach(function (m) { box.appendChild(card(m)); });
  }).catch(function () {
    box.className = "";
    box.textContent = "Could not load this page right now.";
  });
})();
