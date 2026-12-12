(function () {
  "use strict";
  var A = window.WHAdmin;
  if (!A || !A.sb) return;
  var sb = A.sb;
  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") n.textContent = attrs[k]; else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function say(msg, ok) {
    var o = $("out");
    o.className = "msg " + (ok ? "ok" : "err");
    o.textContent = msg;
    if (ok) setTimeout(function () { if (o.textContent === msg) { o.className = ""; o.textContent = ""; } }, 4000);
  }
  function pubUrl(path) { return sb.storage.from("photos").getPublicUrl(path).data.publicUrl; }

  function resize(file, maxSide, quality) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var s = Math.min(1, maxSide / Math.max(img.width, img.height));
        var c = document.createElement("canvas");
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? resolve(b) : reject(new Error("resize failed")); }, "image/jpeg", quality);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("Could not read " + file.name)); };
      img.src = url;
    });
  }
  function uid() {
    return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);
  }
  function uploadImage(file) {
    return resize(file, 1600, 0.82).then(function (blob) {
      var path = "memorial/" + uid() + ".jpg";
      return sb.storage.from("photos").upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" })
        .then(function (r) { if (r.error) throw r.error; return path; });
    });
  }
  function removeFile(path) { return path ? sb.storage.from("photos").remove([path]) : Promise.resolve(); }

  // ---------- tab wiring (works alongside the other tabs) ----------
  var others = ["teams", "visits", "photos", "stats"];
  function showMemorial() {
    others.forEach(function (t) {
      var p = $("pane-" + t); if (p) p.hidden = true;
      var b = $("tab-" + t); if (b) b.setAttribute("aria-selected", "false");
    });
    $("pane-memorial").hidden = false;
    $("tab-memorial").setAttribute("aria-selected", "true");
    loadList();
  }
  $("tab-memorial").addEventListener("click", showMemorial);
  others.forEach(function (t) {
    var b = $("tab-" + t);
    if (!b) return;
    b.addEventListener("click", function () {
      $("pane-memorial").hidden = true;
      $("tab-memorial").setAttribute("aria-selected", "false");
    });
  });

  // ---------- form ----------
  var form = $("mem-form");
  var items = [];
  function resetForm() {
    form.reset(); form.id.value = "";
    $("mem-form-title").textContent = "Add a tribute";
    $("mem-cancel").hidden = true;
  }
  $("mem-cancel").addEventListener("click", resetForm);

  function loadList() {
    sb.from("memorials").select("*").order("sort_order").order("dog_name").then(function (r) {
      if (r.error) return say("Could not load tributes: " + r.error.message, false);
      items = r.data;
      var list = $("mem-list"); list.textContent = "";
      if (!items.length) list.appendChild(el("p", { "class": "empty", text: "No tributes yet." }));
      items.forEach(function (m) {
        var thumb = m.photo_path ? el("img", { src: pubUrl(m.photo_path), alt: "" }) : el("div", { "class": "noimg", text: "🐾" });
        var edit = el("button", { "class": "btn alt small", type: "button", text: "Edit" });
        var del = el("button", { "class": "btn danger small", type: "button", text: "Delete" });
        edit.addEventListener("click", function () { editItem(m); });
        del.addEventListener("click", function () { deleteItem(m); });
        list.appendChild(el("div", { "class": "row" }, [
          thumb,
          el("div", { "class": "grow" }, [el("b", { text: m.dog_name }), el("span", { text: [m.years, m.handler_name].filter(Boolean).join(" • ") })]),
          el("div", { "class": "acts" }, [edit, del])
        ]));
      });
    });
  }
  function editItem(m) {
    form.id.value = m.id; form.dog_name.value = m.dog_name;
    form.handler_name.value = m.handler_name || ""; form.years.value = m.years || "";
    form.tribute.value = m.tribute || ""; form.sort_order.value = m.sort_order || 0;
    form.photo.value = "";
    $("mem-form-title").textContent = "Edit " + m.dog_name + " (choose a new photo only to replace it)";
    $("mem-cancel").hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function deleteItem(m) {
    if (!window.confirm("Delete the tribute for " + m.dog_name + "? This cannot be undone.")) return;
    sb.from("memorials").delete().eq("id", m.id).then(function (r) {
      if (r.error) return say("Delete failed: " + r.error.message, false);
      return removeFile(m.photo_path).then(function () { say("Tribute deleted.", true); loadList(); });
    });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var btn = $("mem-save"); btn.disabled = true;
    var id = form.id.value;
    var existing = items.filter(function (m) { return m.id === id; })[0];
    var row = {
      dog_name: form.dog_name.value.trim(),
      handler_name: form.handler_name.value.trim() || null,
      years: form.years.value.trim() || null,
      tribute: form.tribute.value.trim() || null,
      sort_order: parseInt(form.sort_order.value, 10) || 0
    };
    var file = form.photo.files[0];
    var newPath = null;
    var step = file ? uploadImage(file).then(function (p) { newPath = p; row.photo_path = p; }) : Promise.resolve();
    step.then(function () {
      return id ? sb.from("memorials").update(row).eq("id", id) : sb.from("memorials").insert(row);
    }).then(function (r) {
      if (r.error) throw r.error;
      if (newPath && existing) return removeFile(existing.photo_path);
    }).then(function () {
      say("Tribute saved.", true); resetForm(); loadList();
    }).catch(function (err) {
      if (newPath) removeFile(newPath);
      say("Save failed: " + (err.message || err), false);
    }).then(function () { btn.disabled = false; });
  });
})();
