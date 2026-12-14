(function () {
  "use strict";
  // Help pane: a Help button (top right), searchable step-by-step help, and the PDF guide.
  var pane = document.getElementById("pane-help"), btn = document.getElementById("tab-help");
  if (!pane || !btn) return;
  function $(id) { return document.getElementById(id); }
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  var secs = pane.querySelectorAll(".hsec");
  var search = $("help-search"), none = $("help-none");

  function resetSearch() {
    if (!search.value) return;
    search.value = "";
    filter();
  }
  function filter() {
    var q = search.value.trim().toLowerCase(), shown = 0;
    each(secs, function (s) {
      var ok = !q || s.textContent.toLowerCase().indexOf(q) >= 0;
      s.hidden = !ok;
      if (ok) shown++;
      if (q) s.open = ok;
      else s.open = s.id === "help-start";
    });
    none.hidden = !q || shown > 0;
  }
  function openSection(id) {
    var el = $(id);
    if (!el) return;
    resetSearch();
    if (el.tagName === "DETAILS") el.open = true;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function showHelp(id) {
    each(document.querySelectorAll('[id^="pane-"]'), function (p) { p.hidden = true; });
    each(document.querySelectorAll('.tabs [role="tab"]'), function (t) { t.setAttribute("aria-selected", "false"); });
    pane.hidden = false;
    btn.setAttribute("aria-selected", "true");
    if (id) openSection(id); else window.scrollTo({ top: 0 });
  }

  btn.addEventListener("click", function () { showHelp(); });
  // any real tab: put Help away (the tab shows its own pane)
  each(document.querySelectorAll('.tabs [role="tab"]'), function (t) {
    t.addEventListener("click", function () {
      pane.hidden = true;
      btn.setAttribute("aria-selected", "false");
    });
  });
  search.addEventListener("input", filter);
  each(pane.querySelectorAll("[data-go]"), function (b) {
    b.addEventListener("click", function (e) { e.preventDefault(); openSection(b.getAttribute("data-go")); });
  });

  // "Not sure what to do here?" link at the top of each tab
  var map = { teams: "help-teams", visits: "help-visits", memorial: "help-memorial", photos: "help-photos", qr: "help-qr", stats: "help-stats", account: "help-account" };
  Object.keys(map).forEach(function (k) {
    var p = $("pane-" + k);
    if (!p) return;
    var line = document.createElement("p");
    line.className = "helplink";
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = "Not sure what to do here? Open the help for this tab";
    b.addEventListener("click", function () { showHelp(map[k]); });
    line.appendChild(b);
    p.insertBefore(line, p.firstChild);
  });
})();
