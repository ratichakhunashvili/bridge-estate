/* Bridge Estate — boot (runs in <head>, before the stylesheets)
   1. Language before first paint: ?lang= wins, then the remembered choice, then Georgian.
      For English the Georgian fallback text is hidden until i18n is applied; a CSS-only
      fail-safe reveals the page after 1.2 s even if the later scripts never run.
   2. Preloads only the two faces the active language's opening uses.
   3. First-touch campaign attribution for this session (api payload only, never WhatsApp). */
(function () {
  "use strict";
  var d = document.documentElement;
  var lang = "ka";
  var q = null;
  try {
    q = new URLSearchParams(location.search).get("lang");
    var saved = localStorage.getItem("be-lang");
    if (q === "ka" || q === "en") lang = q;
    else if (saved === "ka" || saved === "en") lang = saved;
  } catch (e) { /* storage blocked: Georgian */ }

  d.lang = lang;
  d.classList.add("js");
  if (lang !== "ka") d.classList.add("i18n-wait");
  window.BE_BOOT = { lang: lang, fromQuery: q === lang };

  var faces = lang === "ka"
    ? ["noto-serif-georgian-500", "firago-400-georgian"]
    : ["cormorant-600", "montserrat-400-500"];
  faces.forEach(function (f) {
    var l = document.createElement("link");
    l.rel = "preload";
    l.as = "font";
    l.type = "font/woff2";
    l.crossOrigin = "anonymous";
    l.href = "assets/fonts/" + f + ".woff2";
    document.head.appendChild(l);
  });

  /* Attribution: campaign parameters, click ids, referrer origin and landing path.
     Values are trimmed; nothing personal is read or stored. */
  try {
    if (!sessionStorage.getItem("be-attr")) {
      var p = new URLSearchParams(location.search);
      var a = { landing_page: location.pathname, captured_at: new Date().toISOString() };
      ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "fbclid", "gclid"].forEach(function (k) {
        var v = p.get(k);
        if (v) a[k] = v.slice(0, 200);
      });
      var ref = null;
      if (document.referrer) {
        try { ref = new URL(document.referrer).origin; } catch (e2) { ref = null; }
      }
      if (ref && ref !== location.origin) a.referrer = ref;
      sessionStorage.setItem("be-attr", JSON.stringify(a));
    }
  } catch (e3) { /* storage blocked */ }
})();
