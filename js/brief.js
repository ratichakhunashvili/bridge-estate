/* Bridge Estate — Home brief
   Five optional questions build a card the visitor can add to a request, copy or print as a
   one-page viewing sheet. Explains Tbilisi frame conditions, keeps the price basis attached to
   every figure and writes the questions worth asking at a viewing.
   Answers stay in localStorage on this device; they reach a request only when the visitor adds them.

   Layout: all five steps and the finished state share one grid cell, so the panel is always as
   tall as its tallest step and Back / Next never jump (B5). Only the current layer is visible
   and reachable (the others are inert). */

(function () {
  "use strict";

  // works even if main.js failed: falls back to the dictionary and the boot language
  var BE = window.BE || {
    t: function (k) { var d = (window.BE_I18N || {})[document.documentElement.lang] || {}; return Object.prototype.hasOwnProperty.call(d, k) ? d[k] : null; },
    lang: function () { return document.documentElement.lang || "ka"; }
  };
  var wizard = document.getElementById("brief-wizard");
  var cardEl = document.getElementById("brief-card");
  var actionsEl = document.getElementById("card-actions");
  var noteEl = document.getElementById("card-note");
  var gridEl = wizard ? wizard.closest(".brief-grid") : null;
  if (!wizard || !cardEl || !window.BE_I18N) return;

  var t = function (k, vars) {
    var s = BE.t(k) || "";
    if (vars) Object.keys(vars).forEach(function (v) { s = s.split("{" + v + "}").join(vars[v]); });
    return s;
  };

  var KEY = "be-brief";
  var STEPS = 5;
  var DONE = 6;
  var MAX_PRIO = 3;
  var MAX_Q = 10;
  var SHOWN_Q = 4;
  var UNDO_MS = 8000;

  var OPTIONS = {
    purpose: ["me", "couple", "family", "rent", "unsure"],
    beds: ["studio", "1", "2", "3", "4+"],
    prio: ["light", "quiet", "park", "school", "transport", "parking", "view", "yard", "balcony"],
    cond: ["black", "white", "green", "ready"],
    timing: ["now", "soon", "year", "exploring"],
    payment: ["full", "instalments", "mortgage", "unsure"]
  };
  var SINGLE = { purpose: 1, beds: 1, timing: 1, payment: 1 };   // answers that can be cleared (B9)

  var blank = function () {
    return { step: 1, purpose: "", beds: "", area: "", prio: [], cond: [], budget: "", currency: "USD", basis: "total", timing: "", payment: "" };
  };

  var state = blank();
  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (saved && typeof saved === "object") state = Object.assign(blank(), saved);
  } catch (e) { /* ignore */ }
  if (!(state.step >= 1 && state.step <= DONE)) state.step = 1;
  var showAll = false;
  var undo = null;

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
  }

  /* ---------------- helpers ---------------- */

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function num(v) {
    var n = parseFloat(String(v).replace(/[^\d.]/g, ""));
    return isFinite(n) && n > 0 ? n : 0;
  }
  function fmt(n) {
    var s = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(n));
    // Georgian groups thousands with a (non-breaking) space: 86 400
    return BE.lang() === "ka" ? s.replace(/,/g, "\u00a0") : s;
  }
  function money(n, cur) {
    return (cur || state.currency) === "GEL" ? fmt(n) + "\u00a0₾" : "$" + fmt(n);
  }
  function areaOk() {
    var a = num(state.area);
    return a >= 15 && a <= 1000 ? a : 0;
  }
  function hasAnswers() {
    return !!(state.purpose || state.beds || areaOk() || state.prio.length || state.cond.length ||
      num(state.budget) || state.timing || state.payment);
  }
  function smooth() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  }

  // figures with their basis always attached
  function budgetFigures() {
    var b = num(state.budget);
    if (!b) return null;
    var a = areaOk();
    var main = money(b) + " " + t(state.basis === "perm2" ? "card.perm2" : "card.total");
    var other = null;
    if (a) {
      other = state.basis === "perm2"
        ? t("brief.decoderTotal", { v: money(b * a), a: fmt(a) })
        : t("brief.decoderPerm2", { v: money(b / a), a: fmt(a) });
    }
    return { main: main, other: other };
  }

  /* B3: a gentle hint when the figure is implausible for its basis; never changes the amount */
  function basisHint() {
    var b = num(state.budget);
    if (!b) return null;
    var gel = state.currency === "GEL";
    if (state.basis === "total" && areaOk() && b < (gel ? 40000 : 15000)) return { to: "perm2", key: "brief.hintPerm2", v: money(b) };
    if (state.basis === "perm2" && b > (gel ? 27000 : 10000)) return { to: "total", key: "brief.hintTotal", v: money(b) };
    return null;
  }

  /* ---------------- questions to ask (B4) ----------------
     2 basics → one per chosen priority (family → school) → condition / payment / timing →
     monthly costs last. Chosen priorities and the fees question are never dropped; max 10. */

  var PRIO_Q = { light: "q.light", quiet: "q.quiet", park: "q.park", school: "q.school", transport: "q.transport",
    parking: "q.parking", view: "q.view", yard: "q.yard", balcony: "q.balcony" };

  function questions() {
    var head = ["q.include", "q.basis"];
    var mine = [];
    var add = function (list, k) { if (head.indexOf(k) === -1 && mine.indexOf(k) === -1 && list.indexOf(k) === -1) list.push(k); };
    state.prio.forEach(function (p) { if (PRIO_Q[p]) add(mine, PRIO_Q[p]); });
    if (state.purpose === "family") add(mine, "q.school");
    if (state.purpose === "rent") add(mine, "q.rent");
    var rest = [];
    if (state.cond.some(function (x) { return x !== "ready"; })) { add(rest, "q.spec"); add(rest, "q.utilities"); }
    if (state.payment === "instalments") { add(rest, "q.deposit"); add(rest, "q.delay"); }
    if (state.payment === "mortgage") add(rest, "q.mortgage");
    if (state.timing === "now" || state.timing === "soon") add(rest, "q.handover");
    var room = MAX_Q - head.length - mine.length - 1;
    return head.concat(mine, rest.slice(0, Math.max(0, room)), ["q.fees"]);
  }

  /* ---------------- wizard ---------------- */

  function chip(name, value, label, type, checked) {
    return '<label class="choice"><input type="' + type + '" name="' + name + '" value="' + esc(value) + '"' +
      (checked ? " checked" : "") + '><span>' + esc(label) + "</span></label>";
  }
  function legend(key) {
    return '<legend class="q-title be-heading" tabindex="-1">' + esc(t(key)) + "</legend>";
  }

  function stepHTML(n, focus) {
    var h = "";
    if (n === 1) {
      h += '<fieldset class="fieldset">' + legend("brief.s1") + '<div class="choices">';
      OPTIONS.purpose.forEach(function (v) { h += chip("purpose", v, t("brief.purpose." + v), "radio", state.purpose === v); });
      h += '</div><p class="q-hint q-hint--clear">' + esc(t("brief.clearHint")) + "</p></fieldset>";
    }
    if (n === 2) {
      h += '<fieldset class="fieldset">' + legend("brief.s2") + '<div class="choices">';
      OPTIONS.beds.forEach(function (v) { h += chip("beds", v, v === "studio" ? t("brief.beds.studio") : v, "radio", state.beds === v); });
      h += "</div></fieldset>";
      var bad = state.area !== "" && !areaOk();
      h += '<div class="field brief-area' + (bad ? " has-error" : "") + '"><label for="b-area">' + esc(t("brief.areaLabel")) + '</label>' +
        '<div class="input-unit"><input class="input" id="b-area" name="area" type="text" inputmode="numeric" autocomplete="off" value="' + esc(state.area) + '" aria-describedby="b-area-err"' + (bad ? ' aria-invalid="true"' : "") + '>' +
        '<span aria-hidden="true">' + esc(t("brief.areaUnit")) + "</span></div>" +
        '<p class="error" id="b-area-err">' + esc(t("brief.areaError")) + "</p></div>";
    }
    if (n === 3) {
      var full = state.prio.length >= MAX_PRIO;
      h += '<fieldset class="fieldset prio-set' + (full ? " is-full" : "") + '" aria-describedby="b-limit">' + legend("brief.s3") +
        '<p class="q-hint">' + esc(t("brief.s3hint")) + ' <span class="pick-count">' + esc(t("brief.pick", { n: state.prio.length })) + '</span></p><div class="choices">';
      OPTIONS.prio.forEach(function (v) { h += chip("prio", v, t("brief.prio." + v), "checkbox", state.prio.indexOf(v) > -1); });
      h += '</div><p class="limit-msg" id="b-limit">' + (full ? esc(t("brief.limit")) : "") + "</p></fieldset>";
    }
    if (n === 4) {
      h += '<fieldset class="fieldset">' + legend("brief.s4") +
        '<p class="q-hint">' + esc(t("brief.s4hint")) + '</p><div class="cond-grid">';
      OPTIONS.cond.forEach(function (v) {
        h += '<label class="cond cond--' + v + '"><input type="checkbox" name="cond" value="' + v + '"' + (state.cond.indexOf(v) > -1 ? " checked" : "") + '>' +
          '<span class="cond-body"><span class="cond-meter" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="cond-name">' + esc(t("brief.cond." + v)) + '</span>' +
          '<span class="cond-desc">' + esc(t("brief.cond." + v + "D")) + "</span></span></label>";
      });
      h += '</div><p class="q-note">' + esc(t("brief.condNote")) + "</p></fieldset>";
    }
    if (n === 5) {
      var raw = focus && focus.name === "budget";
      h += '<fieldset class="fieldset">' + legend("brief.s5");
      h += '<div class="budget-row"><div class="field"><label for="b-budget">' + esc(t("brief.budgetLabel")) + '</label>' +
        '<input class="input" id="b-budget" name="budget" type="text" inputmode="numeric" autocomplete="off" value="' +
        esc(state.budget ? (raw ? state.budget : fmt(num(state.budget))) : "") + '" aria-describedby="b-decoder"></div>' +
        '<fieldset class="fieldset"><legend>' + esc(t("brief.currency")) + '</legend><div class="choices choices--tight">' +
        chip("currency", "USD", "USD $", "radio", state.currency === "USD") + chip("currency", "GEL", "GEL ₾", "radio", state.currency === "GEL") +
        "</div></fieldset></div>";
      h += '<fieldset class="fieldset"><legend>' + esc(t("brief.basis")) + '</legend><div class="choices">' +
        chip("basis", "total", t("brief.basis.total"), "radio", state.basis === "total") +
        chip("basis", "perm2", t("brief.basis.perm2"), "radio", state.basis === "perm2") + "</div></fieldset>";
      h += '<div class="decoder" id="b-decoder">' + decoderHTML() + "</div>";
      h += '<div class="budget-pair"><fieldset class="fieldset"><legend>' + esc(t("brief.timing")) + '</legend><div class="choices">';
      OPTIONS.timing.forEach(function (v) { h += chip("timing", v, t("brief.timing." + v), "radio", state.timing === v); });
      h += '</div></fieldset><fieldset class="fieldset"><legend>' + esc(t("brief.payment")) + '</legend><div class="choices">';
      OPTIONS.payment.forEach(function (v) { h += chip("payment", v, t("brief.payment." + v), "radio", state.payment === v); });
      h += "</div></fieldset></div></fieldset>";
    }
    if (n === DONE) {
      h += '<h3 class="q-title be-heading" tabindex="-1">' + esc(t("brief.doneTitle")) + "</h3>" +
        '<p class="done-sum" id="b-done-sum"></p>' +
        '<div class="done-actions">' +
        '<button type="button" class="btn btn--navy" data-act="send">' + esc(t("card.send")) + "</button>" +
        '<button type="button" class="btn btn--line-navy" data-act="copy">' + esc(t("card.copy")) + "</button>" +
        '<button type="button" class="btn btn--line-navy" data-act="print">' + esc(t("card.print")) + "</button>" +
        "</div>" +
        '<p class="q-note">' + esc(t("brief.doneNote")) + "</p>";
    }
    return h;
  }

  function decoderHTML() {
    var f = budgetFigures();
    if (!f) return '<p>' + esc(t("brief.decoderHint")) + "</p>";
    var hint = basisHint();
    return '<p class="decoder-main">' + esc(f.main) + "</p>" +
      '<p class="decoder-other">' + esc(f.other || t("brief.decoderNeedArea")) + "</p>" +
      (hint ? '<p class="basis-hint">' + esc(t(hint.key, { v: hint.v })) +
        ' <button type="button" class="link-btn" data-basis="' + hint.to + '">' + esc(t(hint.to === "perm2" ? "brief.toPerm2" : "brief.toTotal")) + "</button></p>" : "");
  }

  var STEP_NAMES = ["brief.n1", "brief.n2", "brief.n3", "brief.n4", "brief.n5"];

  function navHTML(n) {
    var back = n > 1
      ? '<button type="button" class="btn btn--line-navy" data-nav="back"><span class="arrow" aria-hidden="true">←</span> ' + esc(t(n === DONE ? "brief.edit" : "brief.back")) + "</button>"
      : "<span></span>";
    var next = n < DONE
      ? '<button type="button" class="btn btn--navy" data-nav="next">' + esc(t(n < STEPS ? "brief.next" : "brief.finish")) + ' <span class="arrow" aria-hidden="true">→</span></button>'
      : '<button type="button" class="btn-reset" data-act="reset"' + (hasAnswers() ? "" : " disabled") + ">" + esc(t("card.reset")) + "</button>";
    return back + next;
  }

  function stopsHTML(n) {
    var s = "";
    for (var i = 1; i <= STEPS; i++) {
      s += '<button type="button" class="stop' + (i < n ? " is-done" : "") + (i === n ? " is-current" : "") + '" data-go="' + i + '"' +
        (i === n ? ' aria-current="step"' : "") + '><span class="stop-name">' + esc(t(STEP_NAMES[i - 1])) + '</span>' +
        '<span class="visually-hidden"> · ' + esc(t("brief.stepOf", { n: i })) + "</span></button>";
    }
    return s;
  }

  function stepCount(n) {
    return n === DONE ? t("brief.doneCount") : t("brief.stepOf", { n: n }) + " · " + t("brief.optional");
  }

  function renderWizard(focus) {
    var n = state.step;
    var layers = "";
    for (var i = 1; i <= DONE; i++) {
      layers += '<div class="wstep' + (i === n ? " is-current" : "") + (i === DONE ? " wstep--done" : "") + '" data-layer="' + i + '"' +
        (i === n ? "" : ' inert aria-hidden="true"') + ">" + stepHTML(i, focus) + "</div>";
    }
    wizard.innerHTML =
      '<div class="journey"><span class="journey-end">' + esc(t("brief.you")) + '</span>' +
      '<div class="journey-track" data-step="' + Math.min(n, STEPS + 1) + '"><span class="journey-fill"></span>' + stopsHTML(n) + "</div>" +
      '<span class="journey-end">' + esc(t("brief.home")) + "</span></div>" +
      '<p class="step-count" id="b-step-count">' + esc(stepCount(n)) + "</p>" +
      '<form class="step-panel" novalidate aria-describedby="b-step-count">' + layers + "</form>" +
      '<div class="wizard-nav">' + navHTML(n) + "</div>";
    if (gridEl) gridEl.setAttribute("data-done", String(n === DONE));
    renderDoneSum();
  }

  function goStep(n) {
    state.step = Math.max(1, Math.min(DONE, n));
    save();
    var layers = wizard.querySelectorAll(".wstep");
    Array.prototype.forEach.call(layers, function (el) {
      var on = parseInt(el.getAttribute("data-layer"), 10) === state.step;
      el.classList.toggle("is-current", on);
      if (on) { el.removeAttribute("inert"); el.removeAttribute("aria-hidden"); }
      else { el.setAttribute("inert", ""); el.setAttribute("aria-hidden", "true"); }
    });
    var track = wizard.querySelector(".journey-track");
    track.setAttribute("data-step", String(Math.min(state.step, STEPS + 1)));
    Array.prototype.forEach.call(track.querySelectorAll(".stop"), function (b, i) {
      var k = i + 1;
      b.classList.toggle("is-done", k < state.step);
      b.classList.toggle("is-current", k === state.step);
      if (k === state.step) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
    });
    wizard.querySelector(".step-count").textContent = stepCount(state.step);
    wizard.querySelector(".wizard-nav").innerHTML = navHTML(state.step);
    if (gridEl) gridEl.setAttribute("data-done", String(state.step === DONE));
    renderCard();                       // finish rendering the step and the card first, then decide whether to scroll
    var title = wizard.querySelector('.wstep.is-current .q-title');
    if (title) title.focus({ preventScroll: true });
    revealStep();
  }

  /* Move the page only when the new step needs it: its question must sit below the header, and when the question,
     its options and Next fit on the screen together, Next must be on it. A long step simply scrolls on its own.
     Positions are read after rendering and applied once; there are no timers. */
  function revealStep() {
    var q = wizard.querySelector(".wstep.is-current .q-title");
    var next = wizard.querySelector(".wizard-nav .btn--navy, .wizard-nav [data-act]");
    if (!q) return;
    var hb = (window.BE_LAND ? window.BE_LAND.stickyTop() : 65) + 12;
    var vh = window.innerHeight;
    var qTop = q.getBoundingClientRect().top;
    var dy = 0;
    if (qTop < hb) {
      dy = qTop - hb;                                              // the question is hidden behind the header
    } else if (next && next.getBoundingClientRect().height) {
      var over = next.getBoundingClientRect().bottom - (vh - 12);  // Next is below the fold
      if (over > 0) dy = Math.min(over, qTop - hb);                // never push the question itself under the header
    }
    if (Math.abs(dy) > 1) window.scrollBy({ top: dy, left: 0, behavior: smooth() });
  }

  function renderDoneSum() {
    var el = document.getElementById("b-done-sum");
    if (el) el.textContent = hasAnswers() ? t(rows().length === 1 ? "brief.doneSum.one" : "brief.doneSum", { n: rows().length, q: questions().length }) : t("brief.doneEmpty");
    var send = wizard.querySelector('.wstep--done [data-act="send"]');
    if (send) send.disabled = !hasAnswers();
  }

  /* ---------------- card ---------------- */

  function rows() {
    var r = [];
    if (state.purpose) r.push(["card.for", t("brief.purpose." + state.purpose)]);
    if (state.beds) r.push(["card.beds", state.beds === "studio" ? t("brief.beds.studio") : state.beds]);
    if (areaOk()) r.push(["card.area", fmt(areaOk()) + " " + t("brief.areaUnit")]);
    if (state.prio.length) r.push(["card.matters", state.prio.map(function (v) { return t("brief.prio." + v); }).join(", ")]);
    if (state.cond.length) r.push(["card.condition", state.cond.map(function (v) { return t("brief.cond." + v); }).join(", ")]);
    var f = budgetFigures();
    if (f) r.push(["card.budget", f.main + (f.other ? "\n" + f.other : "")]);
    if (state.timing) r.push(["card.timing", t("brief.timing." + state.timing)]);
    if (state.payment) r.push(["card.payment", t("brief.payment." + state.payment)]);
    return r;
  }

  function rowsHTML(r) {
    var html = '<dl class="card-rows">';
    r.forEach(function (row) {
      var parts = row[1].split("\n");
      html += "<div><dt>" + esc(t(row[0])) + "</dt><dd>" + esc(parts[0]) +
        (parts[1] ? '<span class="card-sub">' + esc(parts[1]) + "</span>" : "") + "</dd></div>";
    });
    return html + "</dl>";
  }

  function renderCard() {
    var r = rows();
    var qs = questions();
    var html = '<p class="card-label be-label" id="card-label">' + esc(t("card.label")) + "</p>";
    html += r.length ? rowsHTML(r) : '<p class="card-empty">' + esc(t("card.empty")) + "</p>";
    html += '<p class="card-qtitle be-label">' + esc(t("card.questions")) + '</p><ol class="card-questions" id="card-questions">';
    qs.forEach(function (k, i) { html += "<li" + (!showAll && i >= SHOWN_Q ? " hidden" : "") + ">" + esc(t(k)) + "</li>"; });
    html += "</ol>";
    if (qs.length > SHOWN_Q) {
      html += '<button type="button" class="link-btn card-more" data-more aria-controls="card-questions" aria-expanded="' + showAll + '">' +
        esc(showAll ? t("card.fewer") : t("card.all", { n: qs.length })) + "</button>";
    }
    cardEl.innerHTML = html;
    cardEl.classList.toggle("is-empty", !r.length);
    renderToggle(r.length);
    renderDoneSum();
    if (BE.refreshAttachment) BE.refreshAttachment();

    actionsEl.innerHTML =
      '<button type="button" class="btn btn--navy" data-act="send"' + (hasAnswers() ? "" : " disabled") + '>' + esc(t("card.send")) + "</button>" +
      '<div class="card-actions-row">' +
      '<button type="button" class="btn btn--line-navy" data-act="copy">' + esc(t("card.copy")) + "</button>" +
      '<button type="button" class="btn btn--line-navy" data-act="print">' + esc(t("card.print")) + "</button>" +
      '<button type="button" class="btn-reset" data-act="reset"' + (hasAnswers() ? "" : " disabled") + '>' + esc(t("card.reset")) + "</button></div>";
  }

  function plainText() {
    var lines = [t("card.textTitle")];
    rows().forEach(function (row) { lines.push(t(row[0]) + ": " + row[1].replace("\n", " (") + (row[1].indexOf("\n") > -1 ? ")" : "")); });
    lines.push("", t("card.questions") + ":");
    questions().forEach(function (k, i) { lines.push((i + 1) + ". " + t(k)); });
    return lines.join("\n");
  }

  function note(key, vars, undoable) {
    clearTimeout(note._t);
    noteEl.innerHTML = "";
    if (!key) return;
    var span = document.createElement("span");
    span.textContent = t(key, vars);
    noteEl.appendChild(span);
    if (undoable) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "link-btn";
      b.setAttribute("data-undo", "");
      b.textContent = t("card.undo");
      noteEl.appendChild(document.createTextNode(" · "));
      noteEl.appendChild(b);
    }
    note._t = setTimeout(function () { noteEl.innerHTML = ""; undo = null; }, undoable ? UNDO_MS : 6000);
  }

  /* phone summary bar: the card opens on demand below 1024 px (CSS shows it always above) */
  var toggleEl = document.getElementById("card-toggle");
  var panelEl = document.getElementById("card-panel");
  if (toggleEl && panelEl) {
    toggleEl.hidden = false;
    panelEl.setAttribute("data-collapsed", "true");
    toggleEl.addEventListener("click", function () {
      setCardOpen(toggleEl.getAttribute("aria-expanded") !== "true");
    });
  }
  function setCardOpen(open) {
    if (!toggleEl || !panelEl) return;
    toggleEl.setAttribute("aria-expanded", String(open));
    panelEl.setAttribute("data-collapsed", String(!open));
  }
  function renderToggle(n) {
    if (!toggleEl) return;
    toggleEl.innerHTML = "";
    var a = document.createElement("span");
    a.className = "card-toggle-label";
    a.textContent = t(n === 1 ? "card.toggle.one" : "card.toggle", { n: n });
    var b = document.createElement("span");
    b.className = "card-toggle-action";
    b.setAttribute("data-open", t("card.toggleOpen"));
    b.setAttribute("data-close", t("card.toggleClose"));
    toggleEl.appendChild(a);
    toggleEl.appendChild(b);
  }

  /* one polite status line for short changes (B12) */
  var LABEL_FOR = { purpose: "card.for", beds: "card.beds", timing: "card.timing", payment: "card.payment", currency: "brief.currency", basis: "brief.basis" };
  function valueLabel(name, v) {
    if (name === "purpose") return t("brief.purpose." + v);
    if (name === "beds") return v === "studio" ? t("brief.beds.studio") : v;
    if (name === "timing") return t("brief.timing." + v);
    if (name === "payment") return t("brief.payment." + v);
    if (name === "basis") return t("brief.basis." + v);
    if (name === "prio") return t("brief.prio." + v);
    if (name === "cond") return t("brief.cond." + v);
    return v;
  }

  /* B14: the focused control and caret survive a re-render (language switch) */
  function focusInfo() {
    var a = document.activeElement;
    if (!a || !wizard.contains(a)) return null;
    var info = { name: a.name || null, value: a.type === "radio" || a.type === "checkbox" ? a.value : null, id: a.id || null,
      go: a.getAttribute("data-go"), nav: a.getAttribute("data-nav"), act: a.getAttribute("data-act"), title: a.classList.contains("q-title") };
    if (a.type === "text") { info.start = a.selectionStart; info.end = a.selectionEnd; }
    return info;
  }
  function restoreFocus(info) {
    if (!info) return;
    var el = null;
    if (info.id) el = document.getElementById(info.id);
    if (!el && info.name && info.value !== null) el = wizard.querySelector('input[name="' + info.name + '"][value="' + info.value + '"]');
    if (!el && info.go) el = wizard.querySelector('[data-go="' + info.go + '"]');
    if (!el && info.nav) el = wizard.querySelector('[data-nav="' + info.nav + '"]');
    if (!el && info.act) el = wizard.querySelector('.wstep.is-current [data-act="' + info.act + '"], .wizard-nav [data-act="' + info.act + '"]');
    if (!el && info.title) el = wizard.querySelector(".wstep.is-current .q-title");
    if (!el) return;
    el.focus({ preventScroll: true });
    if (info.start !== undefined && el.setSelectionRange) {
      var len = el.value.length;
      el.setSelectionRange(Math.min(info.start, len), Math.min(info.end, len));
    }
  }

  function renderAll(focusTitle, keep) {
    renderWizard(keep);
    renderCard();
    if (keep) restoreFocus(keep);
    else if (focusTitle) {
      var title = wizard.querySelector(".wstep.is-current .q-title");
      if (title) title.focus({ preventScroll: true });
    }
  }

  /* ---------------- events ---------------- */

  function syncPrio() {
    var set = wizard.querySelector(".prio-set");
    var full = state.prio.length >= MAX_PRIO;
    set.classList.toggle("is-full", full);
    wizard.querySelector(".pick-count").textContent = t("brief.pick", { n: state.prio.length });
    wizard.querySelector(".limit-msg").textContent = full ? t("brief.limit") : "";
  }

  wizard.addEventListener("change", function (e) {
    var el = e.target;
    if (!el.name) return;
    if (el.name === "prio") {
      if (el.checked && state.prio.length >= MAX_PRIO) {
        el.checked = false;
        note("brief.limit");
        return;
      }
      state.prio = Array.prototype.map.call(wizard.querySelectorAll('input[name="prio"]:checked'), function (i) { return i.value; });
      syncPrio();
      note(el.checked ? "brief.added" : "brief.removed", { k: t("card.matters"), v: valueLabel("prio", el.value) });
    } else if (el.name === "cond") {
      state.cond = Array.prototype.map.call(wizard.querySelectorAll('input[name="cond"]:checked'), function (i) { return i.value; });
      note(el.checked ? "brief.added" : "brief.removed", { k: t("card.condition"), v: valueLabel("cond", el.value) });
    } else if (el.type === "radio") {
      state[el.name] = el.value;
      if (el.name === "currency" || el.name === "basis") updateDecoder();
      if (LABEL_FOR[el.name]) note("brief.added", { k: t(LABEL_FOR[el.name]), v: valueLabel(el.name, el.value) });
    }
    save();
    renderCard();
  });

  /* B9: pressing a chosen single-choice chip again clears it (pointer, Space or Enter) */
  var wasChecked = null;
  function clearAnswer(input) {
    input.checked = false;
    state[input.name] = "";
    save();
    renderCard();
    note("brief.cleared", { k: t(LABEL_FOR[input.name]) });
  }
  wizard.addEventListener("pointerdown", function (e) {
    var input = e.target.closest ? e.target.closest('input[type="radio"]') : null;
    wasChecked = input && SINGLE[input.name] && input.checked ? input : null;
  });
  var suppress = null;
  wizard.addEventListener("click", function (e) {
    var input = e.target;
    if (input.type !== "radio") return;
    if (suppress === input) { suppress = null; e.preventDefault(); return; }   // key activation after a keyboard clear
    if (wasChecked === input) {
      wasChecked = null;
      e.preventDefault();
      setTimeout(function () { clearAnswer(input); }, 0);   // after the browser's own (cancelled) toggle
    }
  }, true);
  wizard.addEventListener("keydown", function (e) {
    var input = e.target;
    if (input.type !== "radio" || !SINGLE[input.name] || !input.checked) return;
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      clearAnswer(input);
      suppress = input;
      setTimeout(function () { suppress = null; }, 400);
    }
  });

  /* B10: digits only, caret kept where the person is typing; grouping on blur */
  function cleanDigits(el, max) {
    var v = el.value;
    var caret = el.selectionStart == null ? v.length : el.selectionStart;
    var before = v.slice(0, caret).replace(/[^\d]/g, "").length;
    var clean = v.replace(/[^\d]/g, "").slice(0, max);
    if (clean !== v) {
      el.value = clean;
      var pos = Math.min(before, clean.length);
      try { el.setSelectionRange(pos, pos); } catch (e) { /* type without selection */ }
    }
    return clean;
  }

  wizard.addEventListener("input", function (e) {
    var el = e.target;
    if (el.name === "area") {
      state.area = cleanDigits(el, 4);
      var bad = state.area !== "" && !areaOk();
      el.closest(".field").classList.toggle("has-error", bad);
      el.setAttribute("aria-invalid", String(bad));
      updateDecoder();
    }
    if (el.name === "budget") {
      state.budget = cleanDigits(el, 10);
      updateDecoder();
    }
    save();
    renderCard();
  });

  // group the budget figure when the person leaves the field (the next keystroke cleans it again, caret kept)
  wizard.addEventListener("focusout", function (e) {
    if (e.target.name === "budget" && state.budget) e.target.value = fmt(num(state.budget));
  });

  function updateDecoder() {
    var d = document.getElementById("b-decoder");
    if (d) d.innerHTML = decoderHTML();
  }

  wizard.addEventListener("click", function (e) {
    var nav = e.target.closest("[data-nav]");
    var go = e.target.closest("[data-go]");
    var basis = e.target.closest("[data-basis]");
    if (nav) {
      if (nav.getAttribute("data-nav") === "next") goStep(state.step + 1);
      else goStep(state.step === DONE ? STEPS : state.step - 1);
    } else if (go) {
      goStep(parseInt(go.getAttribute("data-go"), 10));
    } else if (basis) {
      state.basis = basis.getAttribute("data-basis");
      var r = wizard.querySelector('input[name="basis"][value="' + state.basis + '"]');
      if (r) { r.checked = true; r.focus(); }
      updateDecoder();
      save();
      renderCard();
      note("brief.added", { k: t("brief.basis"), v: valueLabel("basis", state.basis) });
    }
  });

  // Enter in a text field moves on instead of submitting
  wizard.addEventListener("submit", function (e) { e.preventDefault(); });

  /* actions: the finished state, the side card and the undo line share one handler */
  function act(e) {
    var more = e.target.closest("[data-more]");
    if (more) { showAll = !showAll; renderCard(); var m = cardEl.querySelector("[data-more]"); if (m) m.focus(); return; }
    if (e.target.closest("[data-undo]")) {
      if (!undo) return;
      state = undo;
      undo = null;
      save();
      renderAll(false);
      note("card.restored");
      var title = wizard.querySelector(".wstep.is-current .q-title");
      if (title) title.focus({ preventScroll: true });
      return;
    }
    var b = e.target.closest("[data-act]");
    if (!b || b.disabled) return;
    var kind = b.getAttribute("data-act");

    if (kind === "send") {
      // attach, never paste: the person's own words and a chosen Lisi topic stay as they are (A5, B1)
      if (BE.attachBrief) BE.attachBrief(true);
      else note("card.sent");
    }
    if (kind === "copy") {
      var text = plainText();
      var done = function () { b.textContent = t("card.copied"); note("card.copiedNote"); setTimeout(function () { b.textContent = t("card.copy"); }, 2000); };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text) ? done() : note("card.copyFail"); });
      } else {
        fallbackCopy(text) ? done() : note("card.copyFail");
      }
    }
    if (kind === "print") printSheet();
    if (kind === "reset") {
      undo = JSON.parse(JSON.stringify(state));
      state = blank();
      showAll = false;
      try { localStorage.removeItem(KEY); } catch (err) { /* ignore */ }
      renderAll(true);
      note("card.resetDone", null, true);
    }
  }
  actionsEl.addEventListener("click", act);
  wizard.addEventListener("click", act);
  cardEl.addEventListener("click", act);
  noteEl.addEventListener("click", act);

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.setAttribute("aria-hidden", "true");
    ta.className = "copy-buffer";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  /* ---------------- B13: one-page A4 viewing sheet ---------------- */

  var sheet = null;
  function buildSheet() {
    if (!sheet) {
      sheet = document.createElement("section");
      sheet.className = "print-sheet";
      sheet.id = "print-sheet";
      sheet.setAttribute("aria-hidden", "true");
      document.body.appendChild(sheet);
    }
    var r = rows();
    var qs = questions();
    var cols = '<th scope="col">' + esc(t("sheet.v1")) + '</th><th scope="col">' + esc(t("sheet.v2")) + '</th><th scope="col">' + esc(t("sheet.v3")) + "</th>";
    var blankCells = "<td></td><td></td><td></td>";
    var body = '<tr class="sheet-where"><th scope="row">' + esc(t("sheet.where")) + "</th>" + blankCells + "</tr>";
    qs.forEach(function (k, i) { body += '<tr><th scope="row"><span class="sheet-n">' + (i + 1) + "</span>" + esc(t(k)) + "</th>" + blankCells + "</tr>"; });
    body += '<tr class="sheet-notes"><th scope="row">' + esc(t("sheet.notes")) + "</th>" + blankCells + "</tr>";
    sheet.setAttribute("lang", BE.lang());
    sheet.innerHTML =
      '<header class="sheet-head"><img src="assets/logos/stacked-navy-440.png" alt="Bridge Estate" width="440" height="284">' +
      '<div><p class="sheet-title be-heading">' + esc(t("sheet.title")) + '</p><p class="sheet-sub">' + esc(t("sheet.sub")) + "</p></div></header>" +
      (r.length ? rowsHTML(r).replace('class="card-rows"', 'class="sheet-rows"') : '<p class="sheet-sub">' + esc(t("card.empty")) + "</p>") +
      '<table class="sheet-table"><thead><tr><th scope="col">' + esc(t("card.questions")) + "</th>" + cols + "</tr></thead><tbody>" + body + "</tbody></table>" +
      '<p class="sheet-foot">Bridge Estate · ' + esc((window.BE_DATA && window.BE_DATA.contact && window.BE_DATA.contact.phoneDisplay) || "+995 501 500 020") + " · " + esc(t("sheet.foot")) + "</p>";
  }
  function printSheet() {
    buildSheet();
    document.body.classList.add("printing-brief");
    window.print();
  }
  window.addEventListener("beforeprint", function () {
    if (document.body.classList.contains("printing-brief")) buildSheet();
  });
  window.addEventListener("afterprint", function () { document.body.classList.remove("printing-brief"); });

  document.addEventListener("be:lang", function () {
    renderAll(false, focusInfo());
    if (sheet) buildSheet();
  });

  // structured answers for the enquiry payload (the person's own choices)
  window.BE_BRIEF = {
    count: function () { return rows().length; },
    text: function () { return plainText(); },
    open: function () { setCardOpen(true); },
    questions: function () { return questions().slice(); },
    sheet: function () { buildSheet(); return sheet; },
    data: function () {
      if (!hasAnswers()) return null;
      var f = budgetFigures();
      return {
        purpose: state.purpose || null,
        bedrooms: state.beds || null,
        area_m2: areaOk() || null,
        priorities: state.prio.slice(),
        conditions: state.cond.slice(),
        budget: num(state.budget) ? { amount: num(state.budget), currency: state.currency, basis: state.basis } : null,
        budget_note: f && f.other ? "derived estimate, not a quote" : null,
        timing: state.timing || null,
        payment: state.payment || null
      };
    }
  };

  renderAll(false);
})();
