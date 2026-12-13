/* Technology Information — language switch, scroll scenes, reveal on scroll, the coffee dialog.
   No trackers, no cookies. The chosen language is kept in localStorage only (it may be unavailable). */
(function () {
  "use strict";

  var LANGS = ["en", "zh-CN", "zh-TW", "ja", "ko", "es", "fr"];
  /* Screenshots exist in these; the others show the English ones. */
  var IMG_LANGS = ["en", "zh-CN", "zh-TW", "ja"];
  var T = window.TI_STRINGS || {};
  var root = document.body.getAttribute("data-root") || "";
  /* A page can be in fewer languages (data-langs="en,zh-CN,…"): it shows English for the others. */
  var pageLangs = (document.body.getAttribute("data-langs") || LANGS.join(",")).split(",");

  /* A page written in one language (the tutorial episodes: a page per language) stays in that language;
     choosing another one goes to that language's page. */
  var pageLang = document.body.getAttribute("data-page-lang");

  function pickLang() {
    if (pageLang) return pageLang;
    var saved = null;
    try { saved = localStorage.getItem("ti-lang"); } catch (e) {}
    if (saved && LANGS.indexOf(saved) >= 0) return saved;
    var want = (navigator.languages && navigator.languages[0]) || navigator.language || "en";
    want = want.toLowerCase();
    if (want.indexOf("zh") === 0) {
      return /tw|hk|mo|hant/.test(want) ? "zh-TW" : "zh-CN";
    }
    var short = want.slice(0, 2);
    return ["ja", "ko", "es", "fr"].indexOf(short) >= 0 ? short : "en";
  }

  function apply(chosen) {
    var lang = pageLangs.indexOf(chosen) >= 0 ? chosen : "en";
    var dict = T[lang] || T.en || {};
    var en = T.en || {};
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var k = el.getAttribute("data-i18n");
      var v = dict[k] != null ? dict[k] : en[k];
      if (v != null) el.innerHTML = v; // our own strings only
    });
    document.querySelectorAll("[data-i18n-attr]").forEach(function (el) {
      el.getAttribute("data-i18n-attr").split(";").forEach(function (pair) {
        var p = pair.split(":"), v = dict[p[1]] != null ? dict[p[1]] : en[p[1]];
        if (v != null) el.setAttribute(p[0], v);
      });
    });
    document.querySelectorAll("[data-img]").forEach(function (el) {
      /* an image can list the languages it exists in (data-img-langs); the others show English */
      var langs = el.hasAttribute("data-img-langs") ? el.getAttribute("data-img-langs").split(",") : IMG_LANGS;
      var imgLang = langs.indexOf(lang) >= 0 ? lang : "en";
      el.src = root + "assets/img/" + el.getAttribute("data-img") + "-" + imgLang + ".webp";
    });
    /* links to pages that exist per language follow the chosen one */
    document.querySelectorAll("[data-lang-href]").forEach(function (a) {
      a.href = root + a.getAttribute("data-lang-href") + (lang === "en" ? "" : lang.toLowerCase() + "/");
    });
    var tk = document.body.getAttribute("data-title-key");
    var title = tk && (dict[tk] != null ? dict[tk] : en[tk]);
    if (title) document.title = title;
    document.querySelectorAll("select.lang-pick").forEach(function (s) { s.value = lang; });
  }

  var current = pickLang();
  apply(current);
  document.querySelectorAll("select.lang-pick").forEach(function (s) {
    s.addEventListener("change", function () {
      current = s.value;
      try { localStorage.setItem("ti-lang", current); } catch (e) {}
      var other = pageLang && document.querySelector('link[rel="alternate"][data-lang="' + current + '"]');
      if (other) { location.href = other.getAttribute("data-href"); return; }
      apply(current);
    });
  });

  /* gallery tabs */
  document.querySelectorAll(".tabs").forEach(function (tabs) {
    var sec = tabs.closest("section");
    tabs.querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        var i = parseInt(b.getAttribute("data-tab"), 10);
        tabs.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-selected", x === b ? "true" : "false"); });
        sec.querySelectorAll(".g").forEach(function (g, k) { g.classList.toggle("on", k === i); });
        sec.querySelectorAll(".gal-cap .c").forEach(function (c, k) { c.classList.toggle("on", k === i); });
      });
    });
  });

  /* “Buy the Developer a Coffee…”: the codes, one click away */
  document.querySelectorAll("[data-open]").forEach(function (b) {
    var d = document.getElementById(b.getAttribute("data-open"));
    if (!d || typeof d.showModal !== "function") return;
    b.addEventListener("click", function () { d.showModal(); });
    d.addEventListener("click", function (e) { if (e.target === d) d.close(); });
  });

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* reveal on scroll */
  var revealed = document.querySelectorAll(".reveal, .rise, .combo");
  if (reduce || !("IntersectionObserver" in window)) {
    revealed.forEach(function (el) { el.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.18 });
    revealed.forEach(function (el) { io.observe(el); });
  }

  /* scroll scenes: --p goes 0..1 while the scene's sticky stage is pinned.
     data-steps="0.2,0.45,0.7" turns --p into data-step 0..3 for step-by-step scenes:
     [data-step-item] stay on once reached, [data-beat] are on only at their own step (“now”). */
  var scenes = Array.prototype.slice.call(document.querySelectorAll("[data-scene]"));
  function mark(s, step) {
    s.setAttribute("data-step", String(step));
    s.querySelectorAll("[data-step-item]").forEach(function (li) {
      li.classList.toggle("on", reduce || parseInt(li.getAttribute("data-step-item"), 10) <= step);
    });
    s.querySelectorAll("[data-beat]").forEach(function (b) {
      var i = parseInt(b.getAttribute("data-beat"), 10);
      b.classList.toggle("now", reduce || i === step);
      b.classList.toggle("past", !reduce && i < step);
    });
  }
  if (reduce) {
    scenes.forEach(function (s) {
      var th = s.getAttribute("data-steps");
      mark(s, th ? th.split(",").length : 0);
    });
    return;
  }
  var ticking = false;
  function update() {
    ticking = false;
    var vh = window.innerHeight;
    scenes.forEach(function (s) {
      var r = s.getBoundingClientRect();
      var total = s.offsetHeight - vh;
      if (total <= 0) return;
      var p = Math.min(1, Math.max(0, -r.top / total));
      s.style.setProperty("--p", p.toFixed(4));
      var th = s.getAttribute("data-steps");
      if (th) {
        var step = 0;
        th.split(",").forEach(function (t) { if (p >= parseFloat(t)) step++; });
        if (s.getAttribute("data-step") !== String(step)) mark(s, step);
      }
    });
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  update();

  /* Mobile nav drawer: under 560px CSS hides the link row, so build a menu
     button and a drop-down panel holding the same links. Built in JS so every
     page gets it without markup changes, tutorial pages included. The panel
     is re-filled from the live links on every open, so its text always
     matches the current language. */
  (function () {
    var nav = document.querySelector(".nav");
    var links = nav && nav.querySelector(".links");
    var wrap = nav && nav.querySelector(".wrap");
    if (!nav || !links || !wrap) return;
    var btn = document.createElement("button");
    btn.className = "nav-toggle";
    btn.type = "button";
    btn.setAttribute("aria-label", "Menu");
    btn.setAttribute("aria-expanded", "false");
    btn.innerHTML = "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M4 7h16M4 12h16M4 17h16\"/></svg>";
    var panel = document.createElement("nav");
    panel.className = "nav-panel";
    panel.hidden = true;
    function fill() {
      panel.innerHTML = "";
      links.querySelectorAll("a").forEach(function (a) {
        var c = a.cloneNode(true);
        c.removeAttribute("data-i18n");
        panel.appendChild(c);
      });
    }
    function setOpen(open) {
      if (open) fill();
      panel.hidden = !open;
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    }
    btn.addEventListener("click", function () { setOpen(panel.hidden); });
    panel.addEventListener("click", function (e) { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("click", function (e) { if (!panel.hidden && !nav.contains(e.target)) setOpen(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) setOpen(false); });
    var lang = wrap.querySelector(".lang");
    if (lang) wrap.insertBefore(btn, lang); else wrap.appendChild(btn);
    nav.appendChild(panel);
  })();
})();
