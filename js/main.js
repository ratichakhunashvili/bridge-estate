/* Bridge Estate landing page — behaviour
   - language (set before paint by boot.js; applied here from i18n.js + the shared record)
   - sticky header, current section, phone menu, header contact panel
   - project routes and "add a question" actions
   - request form with two delivery modes:
       whatsapp (now): audience, topic, message, optional attached brief, exact preview, wa.me link
       api (later):    contact fields, validation, consent, spam signals, submitEnquiry()
   Nothing here logs request data, and no draft is ever written to the URL or to storage. */

(function () {
  "use strict";

  var DATA = window.BE_DATA || { contact: {}, project: { facts: {}, source: {}, films: {} } };
  var I18N = window.BE_I18N || {};
  var root = document.documentElement;
  var current = (window.BE_BOOT && window.BE_BOOT.lang) || root.lang || "ka";
  var STORAGE_KEY = "be-lang";

  /* ------------------------------------------------------------------
     Backend hook (api mode only). Resolve on success, reject on failure.
     ------------------------------------------------------------------ */
  // relative by default so a sub-path host (GitHub Pages project page) never posts to the host root
  var API_ENDPOINT = DATA.apiEndpoint || "api/enquiries";
  function submitEnquiry(payload) {
    return fetch(API_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      credentials: "same-origin"
    }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r;
    });
  }

  function t(key, vars) {
    var dict = I18N[current] || {};
    if (!Object.prototype.hasOwnProperty.call(dict, key)) return null;
    var s = dict[key];
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split("{" + k + "}").join(vars[k]); });
    return s;
  }
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function reduced() { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; }

  /* ================= Language ================= */

  function setMeta(selector, value) {
    var el = document.querySelector(selector);
    if (el && value) el.setAttribute("content", value);
  }

  function applyRecord(lang) {
    var p = DATA.project || {};
    var facts = (p.facts || {})[lang] || [];
    $$("[data-fact]").forEach(function (el) {
      var v = facts[parseInt(el.getAttribute("data-fact"), 10)];
      if (v) el.textContent = v;
    });
    var src = (p.source || {})[lang];
    $$("[data-source]").forEach(function (el) { if (src) el.textContent = src; });

    var film = (p.films || {})[lang];
    if (film) {
      $$("[data-film]").forEach(function (a) { a.setAttribute("href", film.src720); a.setAttribute("data-film-lang", lang); });
      $$("[data-film-duration]").forEach(function (el) { el.textContent = film.label; });
      $$("picture[data-poster]").forEach(function (pic) {
        $$("source, img", pic).forEach(function (s) {
          ["srcset", "src"].forEach(function (attr) {
            var v = s.getAttribute(attr);
            if (v) s.setAttribute(attr, v.replace(/poster-(ka|en)-/g, "poster-" + lang + "-"));
          });
        });
      });
    }

    var c = DATA.contact || {};
    $$('[data-contact="tel"]').forEach(function (a) { if (c.tel) a.setAttribute("href", c.tel); });
    $$('[data-contact="wa"], [data-contact="wa-clean"]').forEach(function (a) { if (c.whatsapp) a.setAttribute("href", c.whatsapp); });
    $$("[data-contact-display]").forEach(function (el) { if (c.phoneDisplay) el.textContent = c.phoneDisplay; });
  }

  function applyLanguage(lang, fromUser) {
    if (!I18N[lang]) lang = "ka";
    current = lang;
    root.lang = lang;

    if (t("meta.title")) document.title = t("meta.title");
    setMeta('meta[name="description"]', t("meta.description"));
    setMeta('meta[property="og:title"]', t("meta.title"));
    setMeta('meta[name="twitter:title"]', t("meta.title"));
    setMeta('meta[property="og:description"]', t("meta.ogDescription"));
    setMeta('meta[name="twitter:description"]', t("meta.ogDescription"));
    setMeta('meta[property="og:image:alt"]', t("meta.title"));
    setMeta('meta[property="og:image"]', ogImage(lang));
    setMeta('meta[name="twitter:image"]', ogImage(lang));
    setMeta('meta[property="og:locale"]', lang === "ka" ? "ka_GE" : "en_US");
    setMeta('meta[property="og:locale:alternate"]', lang === "ka" ? "en_US" : "ka_GE");

    $$("[data-i18n]").forEach(function (el) {
      var v = t(el.getAttribute("data-i18n"));
      if (v !== null) el.textContent = v;
    });
    // trusted strings only
    $$("[data-i18n-html]").forEach(function (el) {
      var v = t(el.getAttribute("data-i18n-html"));
      if (v !== null) el.innerHTML = v;
    });
    $$("[data-i18n-attr]").forEach(function (el) {
      el.getAttribute("data-i18n-attr").split(";").forEach(function (pair) {
        var parts = pair.split(":");
        var v = t((parts[1] || "").trim());
        if (parts[0] && v !== null) el.setAttribute(parts[0].trim(), v);
      });
    });
    $$(".lang-switch [data-lang]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-lang") === lang));
    });

    applyRecord(lang);
    domainTags(lang);
    root.classList.remove("i18n-wait");

    try { localStorage.setItem(STORAGE_KEY, lang); } catch (e) { /* private mode */ }
    if (fromUser && window.history && history.replaceState) {
      try {
        var u = new URL(location.href);
        u.searchParams.set("lang", lang);
        history.replaceState(history.state, "", u.pathname + u.search + u.hash);
      } catch (e2) { /* ignore */ }
    }
    document.dispatchEvent(new CustomEvent("be:lang", { detail: { lang: lang } }));
  }

  function absolute(path) {
    return DATA.siteUrl ? DATA.siteUrl.replace(/\/$/, "") + "/" + path : path;
  }
  function ogImage(lang) { return absolute("assets/og/og-" + lang + ".jpg"); }

  /* Address tags are static in the HTML (written by site-tools/set_site_url.py from DATA.siteUrl);
     here only the language-dependent ones follow the page language. Never adds a second set. */
  function pageUrl(lang) {
    if (!DATA.siteUrl) return null;
    var base = DATA.siteUrl.replace(/\/$/, "") + "/";
    return lang === "en" ? base + "?lang=en" : base;
  }
  function domainTags(lang) {
    var url = pageUrl(lang);
    if (!url) return;
    var canon = document.querySelector('link[rel="canonical"]');
    if (canon) canon.setAttribute("href", url);
    setMeta('meta[property="og:url"]', url);
  }

  /* Structured data from the shared record (no prices, no project terms). */
  function structuredData() {
    var c = DATA.contact || {};
    var ld = {
      "@context": "https://schema.org",
      "@type": "RealEstateAgent",
      name: "Bridge Estate",
      slogan: "ხიდი შენს ახალ სახლამდე",
      telephone: c.phoneE164,
      areaServed: { "@type": "City", name: "Tbilisi" },
      availableLanguage: ["ka", "en"],
      logo: absolute("assets/logos/stacked-navy-440.png"),
      image: absolute("assets/og/og-ka.jpg")
    };
    if (DATA.siteUrl) ld.url = DATA.siteUrl;
    var s = document.createElement("script");
    s.type = "application/ld+json";
    s.textContent = JSON.stringify(ld);
    document.head.appendChild(s);
  }

  window.BE = {
    t: function (key, vars) { return t(key, vars); },
    lang: function () { return current; },
    data: DATA
  };

  applyLanguage(current, false);
  structuredData();

  $$(".lang-switch [data-lang]").forEach(function (b) {
    b.addEventListener("click", function () {
      var lang = b.getAttribute("data-lang");
      if (lang === current) return;
      applyLanguage(lang, true);
      // keep focus on the switch after the pressed button changes
      var other = $('.lang-switch [data-lang="' + lang + '"]', b.parentNode);
      if (other && getComputedStyle(b).display === "none") {
        var vis = $$("[data-lang]", b.parentNode).filter(function (x) { return getComputedStyle(x).display !== "none"; })[0];
        if (vis) vis.focus();
      }
    });
  });

  /* ================= Header ================= */

  var header = $(".site-header");
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      root.classList.toggle("is-scrolled", window.scrollY > 8);
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ================= Same-page navigation: one system =================
     Where a link lands is decided in CSS (html scroll-padding-top = the settled header; scroll-margin-top on a
     section cancels its own top padding and leaves --anchor-gap). The script reads those same numbers, so native
     fragment navigation, a direct hash and a click all agree. Nothing is re-aligned after the scroll starts:
     there are no positioning timers, and a visitor who scrolls away is never pulled back.
       #top      -> a real element at the start of the document (the header is sticky and cannot be a target)
       #brief    -> the wizard (step one, its options and Next), the intro stays one scroll above
       form links (data-topic / data-audience / data-land="form") -> the request card, message field in view */

  var HEADER = $(".site-header");
  var ANCHOR_SEL = "a[href^='#']";
  var navLinks = $$(".nav-list a[href^='#']");
  var targets = navLinks.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); }).filter(Boolean);
  var selected = null;           // {id, y}: the card the visitor chose when two cards share a row
  var userMoved = false;         // wheel / touch / keys seen: the page is theirs, nothing may reposition it

  function px(v) { var n = parseFloat(v); return isNaN(n) ? 0 : n; }
  function stickyTop() { return px(getComputedStyle(root).scrollPaddingTop); }          // settled header
  function viewH() { return window.innerHeight || root.clientHeight; }
  function docY(el) { return el.getBoundingClientRect().top + window.pageYOffset; }
  function maxY() { return Math.max(0, root.scrollHeight - viewH()); }

  /* final scrollTop for an element, plus optional controls that must stay in view (never at the cost of the element's own top) */
  function finalTop(el, ensure) {
    // the header is taller while the page is at its very top and shrinks to its settled height as soon as it scrolls:
    // everything below it then moves up by the difference, so aim for the position the page will have after that
    var shrink = HEADER && !root.classList.contains("is-scrolled") ? Math.max(0, HEADER.getBoundingClientRect().height - stickyTop()) : 0;
    var top = docY(el) - shrink - stickyTop() - px(getComputedStyle(el).scrollMarginTop);
    var pad = 12;
    (ensure || []).forEach(function (c) {
      if (!c || !c.getBoundingClientRect().height) return;
      var r = c.getBoundingClientRect();
      var need = r.bottom + window.pageYOffset - shrink - (viewH() - pad);
      var ownTop = r.top + window.pageYOffset - shrink - stickyTop() - pad;   // that control's own top must stay visible
      if (need > top) top = Math.min(need, Math.max(top, ownTop));
    });
    return Math.max(0, Math.min(top, maxY()));
  }
  function scrollToY(y, instant) {
    window.scrollTo({ top: y, left: 0, behavior: instant || reduced() ? "auto" : "smooth" });
  }

  function targetFor(link, el) {
    if (link && (link.matches("[data-topic], [data-audience]") || link.getAttribute("data-land") === "form")) {
      var card = $(".form-card");
      if (card) return { el: card, ensure: function () { return [msg0(), $("#brief-attachment")]; }, focus: $("#f-audience") };
    }
    if (el.id === "brief") {
      var wiz = $("#brief-wizard");
      if (wiz && wiz.children.length) {
        return { el: wiz, ensure: function () { return [$('.wizard [data-nav="next"]')]; },
                 focus: $(".wstep.is-current .q-title", wiz) || wiz.querySelector("[tabindex]") };
      }
    }
    if (el.id === "top") return { el: el, top: true, focus: null };
    var head = el.matches("h1, h2, h3") ? el : $("h2[id$='-title'], .q-title", el);
    return { el: el, ensure: function () { return []; }, focus: head };
  }
  function msg0() { return document.getElementById("f-msg"); }

  function land(link, id, instant) {
    var el = document.getElementById(id);
    if (!el) return false;
    var tg = targetFor(link, el);
    var y = tg.top ? 0 : finalTop(tg.el, tg.ensure ? tg.ensure() : []);
    scrollToY(y, instant);
    if (tg.focus) {
      if (!tg.focus.hasAttribute("tabindex")) tg.focus.setAttribute("tabindex", "-1");
      tg.focus.focus({ preventScroll: true });          // a heading or a group: never a text field, so no phone keyboard
    }
    // remember the card that was chosen and where the page is meant to rest; it stays chosen until the visitor scrolls away
    selected = nav_targets_has(id) ? { id: id, y: y, moving: true } : null;
    track();
    return true;
  }
  function nav_targets_has(id) { return targets.some(function (t) { return t.id === id; }); }

  // expose to the rest of the page (brief + form flows)
  window.BE_LAND = { toEl: function (el, ensure, instant) { scrollToY(finalTop(el, ensure), instant); }, finalTop: finalTop, stickyTop: stickyTop };

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest(ANCHOR_SEL);
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var raw = a.getAttribute("href");
    if (raw.length < 2) return;
    var id;
    try { id = decodeURIComponent(raw.slice(1)); } catch (x) { return; }
    if (!document.getElementById(id)) return;
    e.preventDefault();
    if (menuOpen && menuOpen()) setMenu(false, false);
    if (pop && !pop.hidden) setPop(false, false);
    if (location.hash !== raw && window.history && history.pushState) {
      try { history.pushState(null, "", location.pathname + location.search + raw); } catch (x2) { location.hash = raw; }
    }
    land(a, id, false);
  });
  ["wheel", "touchstart", "keydown", "mousedown"].forEach(function (ev) {
    window.addEventListener(ev, function (e) {
      if (ev === "keydown" && !/^(Page|Arrow|Home|End| )/.test(e.key)) return;
      userMoved = true;
      if (selected) selected.moving = false;           // the visitor took over: distance from the landing now counts
    }, { passive: true });
  });

  /* current link: the card or section under a line just below the header; a chosen card wins a shared row */
  var cards = $$("#buyers, #developers");
  var tracking = false;
  function sharedRow() {
    var vis = cards.filter(function (c) { return c.offsetParent !== null; });
    if (vis.length < 2) return false;
    return Math.abs(vis[0].getBoundingClientRect().top - vis[1].getBoundingClientRect().top) < 40;
  }
  function paint() {
    tracking = false;
    var hb = HEADER ? HEADER.getBoundingClientRect().bottom : 0;
    var line = hb + Math.min(180, (viewH() - hb) * 0.3);
    var cands = targets.filter(function (el) { var r = el.getBoundingClientRect(); return r.height && r.top <= line && r.bottom > line; });
    var pick = null;
    if (cands.length) pick = (selected && cands.filter(function (c) { return c.id === selected.id; })[0]) || cands[0];
    var id = pick ? pick.id : null;
    navLinks.forEach(function (a) {
      if (id && a.getAttribute("href") === "#" + id) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
    var shared = sharedRow();
    cards.forEach(function (c) {
      if (shared && selected && selected.id === c.id) c.setAttribute("data-selected", ""); else c.removeAttribute("data-selected");
    });
    if (selected) {
      if (selected.moving && selected.y !== null && Math.abs(window.pageYOffset - selected.y) <= 2) selected.moving = false;
      if (!selected.moving && selected.y !== null && Math.abs(window.pageYOffset - selected.y) > viewH() * 0.4) {
        selected = null;                              // the visitor scrolled away: normal tracking resumes
      }
    }
  }
  function settled() {                                // a scroll (ours or the browser's) has come to rest
    if (!selected) return;
    if (selected.y === null) selected.y = window.pageYOffset;
    selected.moving = false;
  }
  if ("onscrollend" in window) window.addEventListener("scrollend", settled);
  else {                                              // older engines: rest = no scroll event for a moment
    var restT = 0;
    window.addEventListener("scroll", function () { clearTimeout(restT); restT = setTimeout(settled, 180); }, { passive: true });
  }
  function track() { if (!tracking) { tracking = true; requestAnimationFrame(paint); } }
  window.addEventListener("scroll", track, { passive: true });
  window.addEventListener("resize", track);
  window.addEventListener("hashchange", function () {
    var id = location.hash.slice(1);
    selected = id && nav_targets_has(id) ? { id: id, y: null, moving: true } : null;
    track();
  });
  window.addEventListener("popstate", track);
  var initial = decodeURIComponent((location.hash || "").slice(1));
  if (initial && nav_targets_has(initial)) selected = { id: initial, y: null, moving: true };
  track();
  // a direct hash: once fonts and images have settled, put it where a click would (only if the visitor has not moved yet)
  window.addEventListener("load", function () {
    var done = function () {
      if (userMoved || !initial || !document.getElementById(initial)) return;
      land($("a[href='#" + initial + "']"), initial, true);
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(done); else done();
  });

  /* a side panel taller than the usable screen must scroll with the page instead of sticking */
  function stickyGuard() {
    var hb = stickyTop();
    $$(".brief-side, .contact-copy").forEach(function (el) {
      var inner = el.firstElementChild ? el.scrollHeight : el.offsetHeight;
      el.classList.toggle("is-tall", Math.max(inner, el.offsetHeight) > viewH() - hb - 32);
    });
  }
  window.addEventListener("resize", stickyGuard);
  window.addEventListener("load", stickyGuard);
  if ("ResizeObserver" in window) {
    var ro = new ResizeObserver(stickyGuard);
    $$(".brief-side, .contact-copy").forEach(function (el) { ro.observe(el); });
  }
  stickyGuard();

  // phone and tablet menu
  var toggle = $(".menu-toggle");
  var nav = $("#site-nav");
  var outside = [$("main"), $(".site-footer"), $(".skip-link")].filter(Boolean);
  function menuOpen() { return toggle && toggle.getAttribute("aria-expanded") === "true"; }
  function setMenu(open, restoreFocus) {
    if (!toggle || !nav) return;
    toggle.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("is-open", open);
    root.classList.toggle("menu-open", open);
    outside.forEach(function (el) { if (open) el.setAttribute("inert", ""); else el.removeAttribute("inert"); });
    if (open) {
      var first = $("a", nav);
      if (first) first.focus();
    } else if (restoreFocus) {
      toggle.focus();
    }
  }
  if (toggle && nav) {
    toggle.addEventListener("click", function () { setMenu(!menuOpen(), true); });
    nav.addEventListener("click", function (e) { if (e.target.closest("a") && menuOpen()) setMenu(false, false); });
    document.addEventListener("click", function (e) {
      if (menuOpen() && !nav.contains(e.target) && !toggle.contains(e.target) && !e.target.closest(".lang-switch")) setMenu(false, false);
    });
    header.addEventListener("keydown", function (e) {
      if (!menuOpen()) return;
      if (e.key === "Escape") { e.preventDefault(); setMenu(false, true); return; }
      if (e.key !== "Tab") return;
      var items = $$("a, button", header).filter(function (el) { return el.offsetParent !== null && !el.disabled; });
      var i = items.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); items[items.length - 1].focus(); }
      else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0].focus(); }
    });
    window.matchMedia("(min-width: 1024px)").addEventListener("change", function (m) { if (m.matches && menuOpen()) setMenu(false, false); });
  }

  // header contact panel (from 1200 px)
  var popBtn = $('.header-contact [aria-controls="contact-pop"]');
  var pop = $("#contact-pop");
  function setPop(open, restore) {
    if (!popBtn || !pop) return;
    popBtn.setAttribute("aria-expanded", String(open));
    pop.hidden = !open;
    if (open) { var a = $("a", pop); if (a) a.focus(); }
    else if (restore) popBtn.focus();
  }
  if (popBtn && pop) {
    popBtn.addEventListener("click", function () { setPop(pop.hidden, true); });
    pop.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.preventDefault(); setPop(false, true); } });
    popBtn.addEventListener("keydown", function (e) { if (e.key === "Escape" && !pop.hidden) { e.preventDefault(); setPop(false, true); } });
    document.addEventListener("click", function (e) { if (!pop.hidden && !e.target.closest(".header-contact")) setPop(false, false); });
    pop.addEventListener("focusout", function (e) { if (!pop.hidden && e.relatedTarget && !e.relatedTarget.closest(".header-contact")) setPop(false, false); });
    pop.addEventListener("click", function (e) { if (e.target.closest("a")) setPop(false, false); });
  }

  /* ================= Film player (F3–F5) =================
     One native dialog for every [data-film] trigger. Nothing loads until the visitor presses
     play; the page language picks the cut; the other edition is one press away; closing stops
     the stream and returns focus to the exact trigger. */

  var dlg = $("#film-dialog");
  var video = $("#film-video");
  if (dlg && video && typeof dlg.showModal === "function") {
    var filmErr = $("#film-error");
    var filmDirect = $("#film-direct");
    var filmDur = $("#film-duration");
    var editionBtn = $("#film-edition");
    var filmTrigger = null;
    var filmLang = current;

    var filmSrc = function (lang) {
      var f = ((DATA.project || {}).films || {})[lang] || {};
      var small = window.matchMedia("(max-width: 767px)").matches ||
        !!(navigator.connection && navigator.connection.saveData);
      return small ? f.src720 : (f.src1080 || f.src720);
    };
    var stopFilm = function () {
      try { video.pause(); } catch (e) { /* ignore */ }
      video.removeAttribute("src");
      video.load();                       // aborts the running request
    };
    var loadFilm = function (lang, autoplay) {
      var f = ((DATA.project || {}).films || {})[lang] || {};
      filmLang = lang;
      filmErr.hidden = true;
      video.setAttribute("poster", (f.poster || "").replace(/poster-(ka|en)-720/, "poster-" + lang + "-720"));
      video.setAttribute("lang", lang);
      video.src = filmSrc(lang);
      if (filmDirect) filmDirect.setAttribute("href", f.src720 || video.src);
      if (filmDur) filmDur.textContent = f.label || "";
      var other = lang === "ka" ? "en" : "ka";
      editionBtn.setAttribute("lang", other);
      editionBtn.textContent = other === "en" ? "English version" : "ქართული ვერსია";
      editionBtn.setAttribute("data-edition", other);
      if (autoplay) {
        var p = video.play();               // sound started by the visitor's own press
        if (p && p.catch) p.catch(function () { /* controls stay; the visitor presses play */ });
      }
    };
    var openFilm = function (trigger) {
      filmTrigger = trigger;
      dlg.showModal();
      root.classList.add("film-open");
      loadFilm(current, true);
      var close = $("[data-film-close]", dlg);
      video.focus({ preventScroll: true });
      if (document.activeElement !== video && close) close.focus();
    };

    $$("a[data-film]").forEach(function (a) {
      a.addEventListener("click", function (e) {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        openFilm(a);
      });
    });
    video.addEventListener("error", function () {
      if (!video.getAttribute("src")) return;         // the deliberate unload on close
      filmErr.hidden = false;
      var retry = $("[data-film-retry]", dlg);
      if (retry) retry.focus();
    });
    dlg.addEventListener("click", function (e) {
      if (e.target === dlg) { dlg.close(); return; }   // backdrop
      if (e.target.closest("[data-film-close]")) { dlg.close(); return; }
      if (e.target.closest("[data-film-retry]")) { stopFilm(); loadFilm(filmLang, true); video.focus(); return; }
      var ed = e.target.closest("#film-edition");
      if (ed) { stopFilm(); loadFilm(ed.getAttribute("data-edition"), true); }
    });
    dlg.addEventListener("close", function () {
      stopFilm();
      root.classList.remove("film-open");
      var t0 = filmTrigger;
      filmTrigger = null;
      if (t0) t0.focus({ preventScroll: true });
    });
    window.BE_FILM = {
      state: function () {
        return { open: dlg.open, lang: filmLang, src: video.getAttribute("src"), error: !filmErr.hidden };
      }
    };
  }

  /* ================= Request form ================= */

  var form = $("#enquiry");
  if (!form) return;
  var mode = DATA.delivery === "api" ? "api" : "whatsapp";
  var startedAt = Date.now();
  var titleEl = $("#contact-title");
  var ledeEl = $("#contact-lede");
  var msg = form.elements.message;
  var topicEl = form.elements.topic;
  var counter = $("#f-msg-count");
  var preview = $("#wa-preview");
  var waLink = $("#wa-continue");
  var copyBox = $("#wa-copy");
  var copyWhy = $("#wa-copy-why");
  var copyText = $("#wa-copy-text");
  var statusEl = $("#form-status");
  var summary = $("#form-errors");
  var attachEl = $("#brief-attachment");
  var submitBtn = $('button[type="submit"]', form);
  var noteText = $("#form-note-text");

  // separate drafts per audience, in memory only
  var drafts = { buyer: { topic: "general", message: "" }, developer: { topic: "developer", message: "" } };
  var audience = "buyer";
  var attached = false;
  // developers are addressed with თქვენ (buyers with შენ): these keys have a ".dev" twin used while "developer" is chosen
  var REG_KEYS = ["contact.call", "contact.waValue", "form.dataTitle", "form.dataWhatsapp", "err.summary", "err.name", "err.contact",
    "err.consent", "result.okText", "result.failText", "wa.copied", "wa.copyFail", "wa.whyLong", "wa.whyPersonal"];
  function regKey(k) { return audience === "developer" && REG_KEYS.indexOf(k) > -1 ? k + ".dev" : k; }

  function setMode(m) {
    mode = m;
    form.setAttribute("data-delivery", m);
    $$("[data-mode]", form.closest(".contact") || form).forEach(function (el) {
      var on = el.getAttribute("data-mode") === m;
      el.hidden = !on;
      $$("input, select, textarea, button", el).forEach(function (c) { c.disabled = !on; });
      if (el.matches("button, a")) { if (el.tagName === "BUTTON") el.disabled = !on; }
    });
    if (noteText) noteText.setAttribute("data-i18n", regKey(m === "api" ? "form.dataApi" : "form.dataWhatsapp"));
    if (noteText) noteText.textContent = t(noteText.getAttribute("data-i18n")) || noteText.textContent;
  }

  function setAudience(a, keepFocus) {
    if (a !== "buyer" && a !== "developer") a = "buyer";
    if (a !== audience) {
      drafts[audience] = { topic: topicEl.value, message: msg.value };
      audience = a;
      msg.value = drafts[a].message;
      topicEl.value = drafts[a].topic;
    }
    var radio = $('input[name="audience"][value="' + a + '"]', form);
    if (radio) radio.checked = true;
    $$("option[data-audience-only]", topicEl).forEach(function (o) {
      var ok = o.getAttribute("data-audience-only") === a;
      o.hidden = !ok;
      o.disabled = !ok;
    });
    if (topicEl.selectedOptions[0] && topicEl.selectedOptions[0].disabled) topicEl.value = drafts[a].topic;
    if (titleEl) titleEl.setAttribute("data-i18n", "contact.title." + a);
    if (ledeEl) ledeEl.setAttribute("data-i18n", "contact.lede." + a);
    $("#f-msg-label").setAttribute("data-i18n", "form.message." + a);
    $("#f-msg-hint").setAttribute("data-i18n", "form.messageHint." + a);
    $$("[data-i18n-aud]").forEach(function (el) { el.setAttribute("data-i18n", el.getAttribute("data-i18n-aud") + "." + a); });
    $$("[data-i18n-reg]").forEach(function (el) { el.setAttribute("data-i18n", regKey(el.getAttribute("data-i18n-reg"))); });
    if (noteText) noteText.setAttribute("data-i18n", regKey(mode === "api" ? "form.dataApi" : "form.dataWhatsapp"));
    [titleEl, ledeEl, $("#f-msg-label"), $("#f-msg-hint"), noteText].concat($$("[data-i18n-aud], [data-i18n-reg]")).forEach(function (el) {
      if (el) el.textContent = t(el.getAttribute("data-i18n")) || el.textContent;
    });
    form.closest(".contact").setAttribute("data-audience", a);
    renderAttachment();
    update();
  }

  form.addEventListener("change", function (e) {
    if (e.target.name === "audience") setAudience(e.target.value);
    else update();
    if (form.dataset.tried === "1") validate();
  });
  form.addEventListener("input", function () {
    update();
    if (form.dataset.tried === "1") validate();
  });

  /* ---------- attachment (buyer requests only; never in a developer request) ---------- */

  function briefCount() { return window.BE_BRIEF && window.BE_BRIEF.count ? window.BE_BRIEF.count() : 0; }
  var attachStatus = $("#attach-status");
  function renderAttachment() {
    if (!attachEl) return;
    var show = attached && audience === "buyer" && briefCount() > 0;
    attachEl.hidden = !show;
    if (!show) { attachEl.innerHTML = ""; if (attachStatus) attachStatus.textContent = ""; return; }
    attachEl.innerHTML = "";
    var label = document.createElement("span");
    label.className = "attachment-label";
    label.textContent = t(briefCount() === 1 ? "attach.label.one" : "attach.label", { n: briefCount() });
    var view = document.createElement("button");
    view.type = "button";
    view.setAttribute("data-attach", "view");
    view.textContent = t("attach.view");
    var remove = document.createElement("button");
    remove.type = "button";
    remove.setAttribute("data-attach", "remove");
    remove.textContent = t("attach.remove");
    attachEl.appendChild(label);
    attachEl.appendChild(view);
    attachEl.appendChild(remove);
  }
  if (attachEl) {
    attachEl.addEventListener("click", function (e) {
      var b = e.target.closest("[data-attach]");
      if (!b) return;
      if (b.getAttribute("data-attach") === "remove") {
        attached = false;
        renderAttachment();
        update();
        if (attachStatus) attachStatus.textContent = t("attach.removed");
        msg.focus();
      } else {
        var card = document.getElementById("brief-card");
        if (window.BE_BRIEF && window.BE_BRIEF.open) window.BE_BRIEF.open();
        if (card) {
          // bring the card to the top of the page's usable area (a tall card is aligned at its start, never centred)
          if (window.BE_LAND) window.BE_LAND.toEl(card, []);
          card.setAttribute("tabindex", "-1");
          card.focus({ preventScroll: true });
        }
      }
    });
  }

  /* ---------- the hand-off text ---------- */

  function optionLabel(v) {
    var o = $('option[value="' + v + '"]', topicEl);
    return o ? o.textContent.trim() : v;
  }
  function handoffText() {
    var lines = [t("wa.greeting"), "", t("wa.intent." + audience), t("wa.topic") + ": " + optionLabel(topicEl.value)];
    var own = msg.value.replace(/\s+$/, "");
    if (own.trim()) lines.push("", own);
    if (attached && audience === "buyer" && window.BE_BRIEF && briefCount() > 0) lines.push("", window.BE_BRIEF.text());
    return lines.join("\n");
  }
  var PHONE_IN_TEXT = /(\+?\d[\d\s().\-]{5,}\d)/;
  var EMAIL_IN_TEXT = /[^\s@]+@[^\s@]+\.[^\s@]{2,}/;
  function waState() {
    var text = handoffText();
    var href = (DATA.contact.whatsapp || "https://wa.me/995501500020") + "?text=" + encodeURIComponent(text);
    var own = msg.value;
    var personal = EMAIL_IN_TEXT.test(own) || (PHONE_IN_TEXT.test(own) && own.replace(/\D/g, "").length >= 7 && /\d[\d\s().\-]{5,}\d/.test(own) && hasPhoneLike(own));
    var why = href.length > 1800 ? "long" : (personal ? "personal" : null);
    return { text: text, href: href, why: why };
  }
  function hasPhoneLike(s) {
    var m = s.match(/\+?\d[\d\s().\-]{5,}\d/g) || [];
    return m.some(function (x) { return x.replace(/\D/g, "").length >= 7; });
  }

  function update() {
    var n = msg.value.length;
    if (counter) counter.textContent = n > 1600 ? t("form.counter", { n: n }) : "";
    if (mode !== "whatsapp") return;
    var s = waState();
    if (preview) preview.textContent = s.text;
    var to = $("#wa-to");
    if (to) to.textContent = t("wa.to", { p: DATA.contact.phoneDisplay || "+995 501 500 020" });
    if (s.why) {
      waLink.hidden = true;
      waLink.setAttribute("href", DATA.contact.whatsapp);
      copyBox.hidden = false;
      copyWhy.textContent = t(regKey(s.why === "long" ? "wa.whyLong" : "wa.whyPersonal"));
      if (copyText) copyText.value = s.text;
    } else {
      waLink.hidden = false;
      waLink.setAttribute("href", s.href);
      copyBox.hidden = true;
      if (copyText) { copyText.value = ""; copyText.hidden = true; }
    }
  }
  window.BE.handoff = function () { return mode === "whatsapp" ? waState() : null; };

  if (copyBox) {
    copyBox.addEventListener("click", function (e) {
      if (!e.target.closest("[data-copy-message]")) return;
      var text = waState().text;
      var shown = function () { copyText.hidden = false; copyText.value = text; copyText.focus(); copyText.select(); };
      var ok = function () {
        say(regKey("wa.copied"));
        var open = $('[data-contact="wa-clean"]', copyBox);
        if (open) open.focus();                 // copy, then open: the next step is one press away
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(ok, function () { shown(); say(regKey("wa.copyFail")); });
      } else {
        shown();
        say(regKey("wa.copyFail"));
      }
    });
  }

  function say(key) {
    statusEl.textContent = key ? (t(key) || "") : "";
    statusEl.setAttribute("data-key", key || "");
  }

  /* ---------- api mode validation (C1–C5) ---------- */

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var PHONE_CHARS = /^\+?[0-9\s().\-]+$/;
  function setError(container, input, msgKey, errEl) {
    var on = !!msgKey;
    if (container) container.classList.toggle("has-error", on);
    if (input) input.setAttribute("aria-invalid", String(on));
    if (errEl && on) { errEl.setAttribute("data-i18n", regKey(msgKey)); errEl.textContent = t(regKey(msgKey)); }
    return on ? { input: input, key: msgKey } : null;
  }
  function validate() {
    if (mode !== "api") return [];
    var f = form.elements;
    var errs = [];
    var name = f.name.value.trim();
    var phone = f.phone.value.trim();
    var email = f.email.value.trim();
    var channel = (form.querySelector('input[name="channel"]:checked') || {}).value;
    var digits = phone.replace(/\D/g, "");
    var phoneBad = phone !== "" && (!PHONE_CHARS.test(phone) || digits.length < 6);
    var emailBad = email !== "" && !EMAIL_RE.test(email);

    errs.push(setError($('[data-field="name"]', form), f.name, name.length < 2 ? "err.name" : null, $("#f-name-err")));
    var phoneKey = phoneBad ? "err.phone" : (phone === "" && (channel === "call" || channel === "whatsapp") ? (email === "" ? "err.contact" : "err.phoneNeeded") : null);
    var emailKey = emailBad ? "err.email" : (email === "" && channel === "email" ? "err.emailNeeded" : null);
    errs.push(setError($('[data-field="phone"]', form), f.phone, phoneKey, $("#f-phone-err")));
    errs.push(setError($('[data-field="email"]', form), f.email, emailKey, $("#f-email-err")));
    errs.push(setError($('[data-field="consent"]', form), f.consent, f.consent.checked ? null : "err.consent", $("#f-consent-err")));
    return errs.filter(Boolean);
  }
  function showSummary(errs) {
    var ul = $("ul", summary);
    ul.innerHTML = "";
    errs.forEach(function (er) {
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.href = "#" + er.input.id;
      a.textContent = t(er.key);
      a.addEventListener("click", function (e) { e.preventDefault(); er.input.focus(); });
      li.appendChild(a);
      ul.appendChild(li);
    });
    summary.hidden = errs.length === 0;
    if (errs.length) summary.focus();
  }

  function attribution() {
    try { return JSON.parse(sessionStorage.getItem("be-attr") || "null"); } catch (e) { return null; }
  }
  function buildPayload() {
    var f = form.elements;
    var get = function (n) { return f[n] ? String(f[n].value || "").trim() : ""; };
    return {
      audience: audience,
      topic: topicEl.value,
      property: /^lisi/.test(topicEl.value) ? DATA.project.id : null,
      name: get("name"),
      phone: get("phone") || null,
      email: get("email") || null,
      channel: (form.querySelector('input[name="channel"]:checked') || {}).value || null,
      message: get("message") || null,                                    // the person's own words
      brief: attached && audience === "buyer" && window.BE_BRIEF ? window.BE_BRIEF.data() : null, // derived from their choices
      consent: !!f.consent.checked,
      language: current,
      source: attribution(),
      spam: { honeypot: get("company"), elapsed_ms: Date.now() - startedAt },
      submitted_at: new Date().toISOString()
    };
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (mode === "whatsapp") {
      var s = waState();
      if (s.why) { var cb = $("[data-copy-message]", copyBox); if (cb) cb.focus(); return; }
      window.open(s.href, "_blank", "noopener");
      return;
    }
    form.dataset.tried = "1";
    var errs = validate();
    showSummary(errs);
    if (errs.length) return;
    $("#result-ok").hidden = true;
    $("#result-fail").hidden = true;
    submitBtn.disabled = true;
    say("status.sending");
    submitEnquiry(buildPayload()).then(function () {
      say("");
      $("#result-ok").hidden = false;
      $("#result-ok").focus();
      form.reset();
      form.dataset.tried = "";
      drafts = { buyer: { topic: "general", message: "" }, developer: { topic: "developer", message: "" } };
      attached = false;
      setAudience("buyer");
    }).catch(function () {
      say("");
      $("#result-fail").hidden = false;
      $("#result-fail").focus();
    }).then(function () { submitBtn.disabled = false; });
  });

  /* ---------- routes into the form ---------- */

  // The page links already scroll to the request card (BE_LAND); focus goes to the visible audience group, never to the
  // text field, so no phone keyboard opens over the form. Used by callers that arrive without a link click.
  function focusForm() {
    var g = $("#f-audience");
    if (g) g.focus({ preventScroll: true });
  }
  function setTopic(tp) {
    setAudience(tp === "developer" ? "developer" : "buyer");
    if ($('option[value="' + tp + '"]', topicEl)) topicEl.value = tp;
    update();
  }
  $$("a[data-topic], a[data-audience]").forEach(function (a) {
    a.addEventListener("click", function () {
      var tp = a.getAttribute("data-topic");
      var au = a.getAttribute("data-audience");
      if (au) setAudience(au);
      if (tp) setTopic(tp);
      // landing and focus are handled by the shared navigation handler once the new context is rendered
    });
  });

  // "add a question": an editable line in the buyer's request, own notes kept
  var askStatus = $("#ask-status");
  $$("[data-add-question]").forEach(function (b) {
    b.addEventListener("click", function () {
      var q = t(b.getAttribute("data-add-question"));
      if (audience !== "buyer") setAudience("buyer");
      if (topicEl.value === "general") topicEl.value = "lisi-question";
      if (msg.value.indexOf(q) === -1) msg.value = (msg.value.replace(/\s+$/, "") ? msg.value.replace(/\s+$/, "") + "\n" : "") + q;
      b.setAttribute("aria-pressed", "true");
      if (askStatus) askStatus.textContent = t("project.qAdded");
      update();
    });
  });

  window.BE.focusForm = focusForm;
  window.BE.setTopic = setTopic;
  window.BE.attachBrief = function (fromCard) {
    if (audience !== "buyer") setAudience("buyer");   // a developer request never carries the brief
    attached = true;
    renderAttachment();
    update();
    if (!fromCard) return;
    if (attachStatus) attachStatus.textContent = t("card.sent");
    // the request card, with the message field and the attachment confirmation both in view
    var card = $(".form-card") || form;
    if (window.BE_LAND) window.BE_LAND.toEl(card, [msg, attachEl && !attachEl.hidden ? attachEl : null]);
    var g = $("#f-audience");
    if (g) g.focus({ preventScroll: true });
  };
  window.BE.isAttached = function () { return attached; };
  window.BE.refreshAttachment = function () { renderAttachment(); update(); };

  document.addEventListener("be:lang", function () {
    if (attachStatus) attachStatus.textContent = "";
    setAudience(audience);
    if (statusEl.getAttribute("data-key")) say(statusEl.getAttribute("data-key"));
  });

  setMode(mode);
  setAudience("buyer");
  if (submitBtn && mode === "api") submitBtn.disabled = false;   // ready only once scripts run (A2)
  form.setAttribute("data-ready", "true");

  var year = $("#year");
  if (year) year.textContent = String(new Date().getFullYear());
})();
