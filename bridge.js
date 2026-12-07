/* TrdAsmr — sahne köprüsü (v22)
   Tek dosya, 15 oyunun hepsine <script src="../../bridge.js"> ile bağlanır.

   Görevleri
   1) KAYIT: sahnenin KENDİ canvas'ından captureStream ile kayıt (canlı ekran DEĞİL).
      - Ekran izni yok, kalite kaybı yok (yeniden sıkıştırma yok, native çözünürlük).
      - Makine patlarsa kayıt o anda kendiliğinden kesilir.
   2) MENÜ: oyunun kendi üst şeridi + ayar paneli OKUNUR, gerçek kontroller
      (slider / seçim / düğme) ana panelde yeniden kurulur. Oyun içindeki
      şerit ve panel gizlenir. Değer değişimi oyuna olduğu gibi iletilir.
   3) Tema / sessize alma / yeniden boyut.
*/
(function () {
  if (window.__trdAsmrBridge) return;
  window.__trdAsmrBridge = 1;

  var POST = function (m) { try { parent.postMessage(m, "*"); } catch (e) {} };
  var HIDE_STYLE = "data-trdasmr-hidden";

  /* ---------------- yardımcı ---------------- */
  function box(el) { try { return el.getBoundingClientRect(); } catch (e) { return { width: 0, height: 0, top: 0, left: 0 }; } }
  function vis(el) { var r = box(el); return r.width > 2 && r.height > 2; }
  function txt(el) { return (el.textContent || "").replace(/\s+/g, " ").trim(); }
  function pickCanvas() {
    var cs = document.querySelectorAll("canvas"), best = null, area = 0;
    for (var i = 0; i < cs.length; i++) {
      var c = cs[i], a = (c.width || 0) * (c.height || 0);
      if (!a) continue;
      if (area === 0 || (a > area && vis(c)) || (best && !vis(best) && vis(c))) { area = a; best = c; }
    }
    return best;
  }

  /* ---------------- ses yakalama (WebAudio grafiği) ---------------- */
  var ctxs = [], dests = new Map();
  function mediaDest(ctx) {
    if (dests.has(ctx)) return dests.get(ctx);
    var d = null;
    try { d = ctx.createMediaStreamDestination(); ctxs.push(ctx); } catch (e) { d = null; }
    dests.set(ctx, d);
    return d;
  }
  function patchAudio() {
    if (window.__trdAudioPatched) return;
    var proto = window.AudioNode && window.AudioNode.prototype;
    if (!proto || !proto.connect) return;
    var orig = proto.connect;
    proto.connect = function (dest) {
      try {
        if (dest && this.context && dest === this.context.destination) {
          var md = mediaDest(this.context);
          if (md) orig.call(this, md);
        }
      } catch (e) {}
      return orig.apply(this, arguments);
    };
    window.__trdAudioPatched = 1;
  }

  /* ---------------- kayıt ---------------- */
  var rec = null;      // { mr, chunks, canvas, t0, stopOnBreach, timer }
  var breachWatch = null;

  function pickMime(preferAudio) {
    var list = preferAudio
      ? ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm;codecs=vp9", "video/webm"]
      : ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
    for (var i = 0; i < list.length; i++) {
      try { if (window.MediaRecorder && MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) {}
    }
    return "";
  }

  function startRec(opt) {
    opt = opt || {};
    if (rec && rec.mr && rec.mr.state !== "inactive") return;
    var c = pickCanvas();
    if (!c) { POST({ trdasmr: "recFail", why: "canvas" }); return; }

    var fps = opt.fps || 30;
    var audio = !!opt.audio;
    var stream = null;
    try { stream = c.captureStream ? c.captureStream(fps) : null; } catch (e) { stream = null; }
    if (!stream) { POST({ trdasmr: "recFail", why: "captureStream" }); return; }

    if (audio) {
      patchAudio();
      // var olan ses bağlamlarına da dokun
      try {
        for (var i = 0; i < ctxs.length; i++) {
          var md = mediaDest(ctxs[i]);
          if (md) md.stream.getAudioTracks().forEach(function (t) { stream.addTrack(t); });
        }
      } catch (e) {}
    }
    // yeni bağlam açılırsa da yakala
    if (audio && !window.__trdAudioWatch) {
      window.__trdAudioWatch = setInterval(function () {
        if (!rec) return;
        for (var i = 0; i < ctxs.length; i++) {
          try {
            var st = dests.get(ctxs[i]);
            if (!st) continue;
            st.stream.getAudioTracks().forEach(function (t) {
              if (rec && rec.stream && rec.stream.getAudioTracks().indexOf(t) < 0) rec.stream.addTrack(t);
            });
          } catch (e) {}
        }
      }, 700);
    }

    var mime = pickMime(audio);
    var mr;
    try {
      mr = new MediaRecorder(stream, {
        mimeType: mime || undefined,
        videoBitsPerSecond: opt.bps || 12000000,
        audioBitsPerSecond: 128000
      });
    } catch (e) {
      try { mr = new MediaRecorder(stream); } catch (e2) { POST({ trdasmr: "recFail", why: "recorder" }); return; }
    }

    var chunks = [];
    mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    mr.onstop = function () {
      var ms = rec ? Date.now() - rec.t0 : 0;
      var blob = new Blob(chunks, { type: (mr.mimeType || "video/webm").split(";")[0] });
      var finalMs = rec && rec.stoppedByBreach ? rec.breachMs || ms : ms;
      POST({ trdasmr: "recDone", blob: blob, ms: finalMs, w: c.width, h: c.height,
             breach: !!(rec && rec.stoppedByBreach), mime: mr.mimeType || "video/webm" });
      stopWatch();
      rec = null;
    };

    rec = { mr: mr, chunks: chunks, canvas: c, t0: Date.now(), stream: stream,
            stopOnBreach: opt.stopOnBreach !== false, stoppedByBreach: false, breachMs: 0 };

    try { mr.start(400); } catch (e) { POST({ trdasmr: "recFail", why: "start" }); rec = null; return; }

    rec.tick = setInterval(function () {
      if (!rec) return;
      POST({ trdasmr: "recTick", ms: Date.now() - rec.t0 });
    }, 250);

    if (rec.stopOnBreach) startBreachWatch();
    POST({ trdasmr: "recStarted", w: c.width, h: c.height });
  }

  function stopRec() {
    if (!rec) return;
    clearInterval(rec.tick);
    try { if (rec.mr.state !== "inactive") rec.mr.stop(); } catch (e) {}
  }

  /* ---- patlama algılama: sahne metninde BOOM / PATLADI / ÇÖKTÜ ---- */
  var BREACH_RE = /(^|\s)(BOOM|PATLADI|PATLAMA|ÇÖKTÜ|SHATTER|BREACH|KRİTİK)(\s|$|[!:.])/i;
  function sceneText() {
    var t = "";
    try {
      var els = document.querySelectorAll(".pointer-events-none, [class*='absolute']");
      for (var i = 0; i < els.length && t.length < 900; i++) t += " " + txt(els[i]);
    } catch (e) {}
    if (!t.trim()) t = document.body ? document.body.innerText.slice(0, 900) : "";
    return t;
  }
  var lastCheck = 0;
  function checkBreach() {
    var now = Date.now();
    if (now - lastCheck < 180) return;
    lastCheck = now;
    if (!rec || !rec.stopOnBreach || rec.stoppedByBreach) return;
    if (BREACH_RE.test(sceneText())) {
      rec.stoppedByBreach = true;
      rec.breachMs = now - rec.t0;
      POST({ trdasmr: "breach", ms: rec.breachMs });
      // patlama anını kaçırmamak için 350 ms daha al, sonra kes
      setTimeout(stopRec, 350);
      stopWatch();
    }
  }
  function startBreachWatch() {
    if (breachWatch || !window.MutationObserver) return;
    breachWatch = new MutationObserver(checkBreach);
    try { breachWatch.observe(document.body, { childList: true, subtree: true, characterData: true }); } catch (e) {}
  }
  function stopWatch() {
    if (breachWatch) { try { breachWatch.disconnect(); } catch (e) {} breachWatch = null; }
  }

  /* ---------------- menü okuma ---------------- */
  function findHeader() {
    var cands = document.querySelectorAll("header,nav,div,section");
    var best = null, score = 0;
    for (var i = 0; i < cands.length; i++) {
      var el = cands[i];
      var r = box(el);
      if (r.top > 130 || r.height < 24 || r.height > 110 || r.width < 160) continue;
      var b = el.querySelectorAll("button").length;
      if (b < 2 || b > 14) continue;
      // içinde input olan şerit menü değil
      if (el.querySelector("input[type=range],select")) continue;
      if (b > score) { score = b; best = el; }
    }
    return best;
  }

  function findPanel() {
    // en çok kontrol içeren kutu = ayar paneli
    var all = document.querySelectorAll("input,select");
    if (all.length < 3) return null;
    var counts = new Map();
    for (var i = 0; i < all.length; i++) {
      var p = all[i].parentElement, depth = 0;
      while (p && depth < 6) {
        if (p === document.body) break;
        counts.set(p, (counts.get(p) || 0) + 1);
        p = p.parentElement; depth++;
      }
    }
    var best = null, bestN = 0;
    counts.forEach(function (n, el) {
      var r = box(el);
      if (r.width < 180) return;
      if (n > bestN) { bestN = n; best = el; }
    });
    return best;
  }

  function labelOf(el) {
    var l = el.getAttribute && (el.getAttribute("aria-label") || el.getAttribute("title") || el.getAttribute("placeholder"));
    if (l && l.trim()) return l.trim().slice(0, 26);
    var p = el.parentElement, d = 0;
    while (p && d < 4) {
      var t = txt(p);
      if (t && t.length <= 34) return t;
      p = p.parentElement; d++;
    }
    return el.type || "ayar";
  }

  var panelRef = null, headerRef = null;
  var controls = [];   // { el, kind }

  function collect() {
    controls = [];
    headerRef = findHeader();
    panelRef = findPanel();
    if (panelRef) {
      var els = panelRef.querySelectorAll("input[type=range],input[type=number],input[type=text],select,button");
      for (var i = 0; i < els.length; i++) {
        var el = els[i], r = box(el);
        if (!r.width && el.tagName !== "SELECT") continue;
        controls.push(el);
        if (controls.length >= 60) break;
      }
    }
  }

  function headerItems() {
    if (!headerRef) return [];
    var bs = headerRef.querySelectorAll("button"), out = [];
    for (var i = 0; i < bs.length && out.length < 12; i++) {
      var b = bs[i], t = txt(b);
      if (!t) continue;
      out.push({ i: i, label: t.slice(0, 20), on: /active|selected|\bon\b/.test(b.className) });
    }
    return out;
  }

  function snapshot() {
    collect();
    var hdr = headerItems();
    var ctrls = [];
    for (var i = 0; i < controls.length; i++) {
      var el = controls[i], tag = el.tagName, type = (el.type || "").toLowerCase();
      if (tag === "BUTTON") {
        var t = txt(el);
        if (!t || t.length > 24) continue;
        ctrls.push({ k: "btn", i: i, l: t, on: /active|selected|on\b/.test(el.className) });
      } else if (tag === "SELECT") {
        var opts = [];
        for (var j = 0; j < el.options.length && opts.length < 40; j++) opts.push({ v: el.options[j].value, l: (el.options[j].text || "").slice(0, 22) });
        ctrls.push({ k: "sel", i: i, l: labelOf(el), v: el.value, o: opts });
      } else if (type === "range") {
        ctrls.push({ k: "rng", i: i, l: labelOf(el), v: +el.value,
                     min: +el.min || 0, max: +el.max || 100, step: +el.step || 1 });
      } else if (type === "checkbox") {
        ctrls.push({ k: "chk", i: i, l: labelOf(el), v: !!el.checked });
      } else {
        ctrls.push({ k: "txt", i: i, l: labelOf(el), v: el.value });
      }
    }
    POST({ trdasmr: "panel", header: hdr, controls: ctrls, hidden: hiddenState() });
  }

  var hiddenState = function () { return { h: !!(headerRef && headerRef.style.display === "none"),
                                            p: !!(panelRef && panelRef.style.display === "none") }; };

  function hideChrome() {
    if (headerRef) { headerRef.style.display = "none"; }
    if (panelRef) { panelRef.style.display = "none"; }
  }
  function showChrome() {
    if (headerRef) headerRef.style.display = "";
    if (panelRef) panelRef.style.display = "";
  }

  function setNative(el, v) {
    if (el.tagName === "SELECT") {
      el.value = v;
    } else if (el.type === "checkbox") {
      if (!!v !== el.checked) el.click();
      return;
    } else {
      var d = Object.getOwnPropertyDescriptor(el.constructor.prototype, "value");
      if (d && d.set) d.set.call(el, v); else el.value = v;
    }
    try { el.dispatchEvent(new Event("input", { bubbles: true })); } catch (e) {}
    try { el.dispatchEvent(new Event("change", { bubbles: true })); } catch (e) {}
  }

  /* ---------------- mesajlar ---------------- */
  window.addEventListener("message", function (ev) {
    var d = ev.data || {};
    if (!d || !d.trdasmr) return;
    switch (d.trdasmr) {
      case "recStart": startRec(d); break;
      case "recStop": stopRec(); break;
      case "panelRefresh": snapshot(); break;
      case "set":
        if (controls[d.i]) {
          var el = controls[d.i];
          if (el.tagName === "BUTTON") { try { el.click(); } catch (e) {} }
          else setNative(el, d.v);
          setTimeout(snapshot, 260);
        }
        break;
      case "headerClick":
        if (headerRef) { var bs = headerRef.querySelectorAll("button"); if (bs[d.i]) { try { bs[d.i].click(); } catch (e) {} } }
        setTimeout(function () { snapshot(); }, 420);
        break;
      case "hide": hideChrome(); snapshot(); break;
      case "show": showChrome(); break;
      case "theme": {
        var light = d.theme === "light";
        try {
          document.documentElement.classList.toggle("light", light);
          document.documentElement.classList.toggle("dark", !light);
          if (document.body) {
            document.body.style.background = light ? "#f2f3f9" : "#000";
            document.body.classList.toggle("trd-light", light);
          }
        } catch (e) {}
        break;
      }
      case "mute": {
        try {
          if (d.muted) {
            document.querySelectorAll("audio,video").forEach(function (m) { m.muted = true; });
            if (window.__trdAC) window.__trdAC.suspend();
          } else {
            document.querySelectorAll("audio,video").forEach(function (m) { m.muted = false; });
            if (window.__trdAC) window.__trdAC.resume();
          }
        } catch (e) {}
        break;
      }
      case "resize": {
        try { window.dispatchEvent(new Event("resize")); } catch (e) {}
        break;
      }
    }
  });

  /* ---------------- açılış ---------------- */
  function ready() {
    POST({ trdasmr: "ready" });
    collect();
    hideChrome();
    setTimeout(snapshot, 350);
    setTimeout(snapshot, 1400);
    setTimeout(snapshot, 2600);
  }
  if (document.readyState === "complete" || document.readyState === "interactive") setTimeout(ready, 60);
  else document.addEventListener("DOMContentLoaded", function () { setTimeout(ready, 60); });

  // sahne içi öğeler değiştikçe menüyü tazele (seyrek)
  setInterval(function () { if (!rec) { try { snapshot(); } catch (e) {} } }, 4000);
})();
