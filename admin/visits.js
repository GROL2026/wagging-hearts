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
  function fmt(iso) {
    var p = String(iso).split("-");
    var d = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  // ---------- image upload (same approach as the other tabs) ----------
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
      var path = "visits/" + uid() + ".jpg";
      return sb.storage.from("photos").upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" })
        .then(function (r) { if (r.error) throw r.error; return path; });
    });
  }
  function removeFiles(paths) {
    return paths && paths.length ? sb.storage.from("photos").remove(paths) : Promise.resolve();
  }

  // ---------- tab wiring (works alongside the existing tabs) ----------
  var others = ["teams", "photos", "stats"];
  function showVisits() {
    others.forEach(function (t) {
      $("pane-" + t).hidden = true;
      $("tab-" + t).setAttribute("aria-selected", "false");
    });
    $("pane-visits").hidden = false;
    $("tab-visits").setAttribute("aria-selected", "true");
    loadVisits();
  }
  $("tab-visits").addEventListener("click", showVisits);
  others.forEach(function (t) {
    $("tab-" + t).addEventListener("click", function () {
      $("pane-visits").hidden = true;
      $("tab-visits").setAttribute("aria-selected", "false");
    });
  });

  // ---------- form ----------
  var form = $("visit-form");
  var visits = [];
  var keep = [];      // photo paths kept on the visit being edited
  var removed = [];   // photo paths to delete from storage after saving

  function renderKept() {
    var box = $("visit-photos");
    box.textContent = "";
    keep.forEach(function (p, i) {
      var rm = el("button", { "class": "btn danger small", type: "button", text: "Remove" });
      rm.addEventListener("click", function () {
        removed.push(keep[i]); keep.splice(i, 1); renderKept();
      });
      box.appendChild(el("div", { "class": "pitem" }, [
        el("img", { src: pubUrl(p), alt: "" }),
        el("div", {}, [el("span", { text: i === 0 ? "First photo (cover)" : "Photo " + (i + 1) }), rm])
      ]));
    });
    $("visit-photos-wrap").hidden = !keep.length;
  }
  function resetForm() {
    form.reset(); form.id.value = "";
    keep = []; removed = []; renderKept();
    $("visit-form-title").textContent = "Add a visit or event";
    $("visit-cancel").hidden = true;
  }
  $("visit-cancel").addEventListener("click", resetForm);

  function loadVisits() {
    sb.from("visits").select("*").order("visit_date", { ascending: false }).order("created_at", { ascending: false }).then(function (r) {
      if (r.error) return say("Could not load visits: " + r.error.message, false);
      visits = r.data;
      var list = $("visit-list"); list.textContent = "";
      if (!visits.length) list.appendChild(el("p", { "class": "empty", text: "No visits yet." }));
      visits.forEach(function (v) {
        var first = (v.photo_paths || [])[0];
        var thumb = first ? el("img", { src: pubUrl(first), alt: "" }) : el("div", { "class": "noimg", text: "🐾" });
        var edit = el("button", { "class": "btn alt small", type: "button", text: "Edit" });
        var del = el("button", { "class": "btn danger small", type: "button", text: "Delete" });
        edit.addEventListener("click", function () { editVisit(v); });
        del.addEventListener("click", function () { deleteVisit(v); });
        list.appendChild(el("div", { "class": "row" }, [
          thumb,
          el("div", { "class": "grow" }, [el("b", { text: v.title }), el("span", { text: fmt(v.visit_date) })]),
          el("div", { "class": "acts" }, [edit, del])
        ]));
      });
    });
  }
  function editVisit(v) {
    form.id.value = v.id; form.visit_date.value = v.visit_date;
    form.title.value = v.title; form.description.value = v.description || "";
    form.photos.value = "";
    keep = (v.photo_paths || []).slice(); removed = []; renderKept();
    $("visit-form-title").textContent = "Edit " + v.title + " (new photos are added to the existing ones)";
    $("visit-cancel").hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function deleteVisit(v) {
    if (!window.confirm("Delete \"" + v.title + "\" and its photos? This cannot be undone.")) return;
    sb.from("visits").delete().eq("id", v.id).then(function (r) {
      if (r.error) return say("Delete failed: " + r.error.message, false);
      return removeFiles(v.photo_paths || []).then(function () { say("Visit deleted.", true); loadVisits(); });
    });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var btn = $("visit-save"); btn.disabled = true;
    var id = form.id.value;
    var files = Array.prototype.slice.call(form.photos.files);
    var uploaded = [];
    var prog = $("visit-prog");
    if (files.length) { prog.hidden = false; prog.max = files.length; prog.value = 0; }
    var chain = files.reduce(function (c, file) {
      return c.then(function () {
        return uploadImage(file).then(function (p) { uploaded.push(p); prog.value = uploaded.length; });
      });
    }, Promise.resolve());
    chain.then(function () {
      var row = {
        visit_date: form.visit_date.value,
        title: form.title.value.trim(),
        description: form.description.value.trim() || null,
        photo_paths: keep.concat(uploaded)
      };
      // the database column is no longer used; an empty value keeps older NOT NULL setups working
      if (!id) row.location = "";
      return id ? sb.from("visits").update(row).eq("id", id) : sb.from("visits").insert(row);
    }).then(function (r) {
      if (r.error) throw r.error;
      return removeFiles(removed);
    }).then(function () {
      say("Visit saved.", true); resetForm(); loadVisits();
    }).catch(function (err) {
      removeFiles(uploaded);
      say("Save failed: " + (err.message || err), false);
    }).then(function () { btn.disabled = false; prog.hidden = true; });
  });
})();
