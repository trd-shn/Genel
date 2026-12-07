/* TrdAsmr — sahne köprüsü (v23)
   Tek dosya; 15 oyunun hepsine <script src="../../bridge.js"> ile bağlanır.

   Yaptıkları
   1) ALT MENÜ: oyunun KENDİ menü şeridini ve KENDİ ayar panelini taşır.
      Kopyalamıyor, gerçek düğümleri taşıyor → düğmeler/kaydırıcılar gerçekten çalışır.
      Tek bir alttan açılan panelde üç sekme: Ayarlar · Menü · Kayıt.
      Oyunun içinde ayrı menü kalmaz (şerit panele taşındığı için sahnede görünmez).
   2) KAYIT: sahnenin kendi canvas'ından captureStream + MediaRecorder.
      Ekran izni yok, yeniden sıkıştırma yok (kalite kaybı yok).
      Makine patlarsa (BOOM / PATLADI / ÇÖKTÜ) kayıt o anda kesilir → kısa video iner.
   3) Sessize alma, tema, resize.
*/
(function () {
  if (window.__trdAsmrBridge) return;
  window.__trdAsmrBridge = 1;

  var POST = function (m) { try { parent.postMessage(m, "*"); } catch (e) {} };
  var $ = function (id) { return document.getElementById(id); };

  function box(el) { try { return el.getBoundingClientRect(); } catch (e) { return { width: 0, height: 0, top: 0, left: 0 }; } }
  function vis(el) { var r = box(el); return r.width > 2 && r.height > 2; }
  function txt(el) { return (el.textContent || "").replace(/\s+/g, " ").trim(); }
  function onResize() { try { window.dispatchEvent(new Event("resize")); } catch (e) {} }

  /* ================= ALT MENÜ ================= */
  var sheet = null, sheetBody = null, paneAyarlar = null, paneMenu = null, paneRec = null;
  var headerRef = null, panelSrc = null;
  var activeTab = "ayar";

  var CSS = [
    "#trdasmr-sheet{position:fixed;left:0;right:0;bottom:0;z-index:2147483200;display:flex;flex-direction:column;",
    "background:#0e0e15;border-top:1px solid #1d1d29;border-radius:14px 14px 0 0;",
    "box-shadow:0 -16px 44px rgba(0,0,0,.66);color:#ececf5;",
    "font-family:ui-sans-serif,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;max-height:58vh}",
    "#trdasmr-sheet .th{display:flex;align-items:center;gap:6px;padding:6px 9px 5px;flex:0 0 auto}",
    "#trdasmr-sheet .th .hd{width:34px;height:3px;border-radius:9px;background:#2a2a3c;margin:0 auto}",
    "#trdasmr-sheet .tt{display:flex;gap:5px;padding:0 9px 7px;flex:0 0 auto}",
    "#trdasmr-sheet .tt button{flex:1;border:1px solid #1d1d29;background:#12121a;color:#8f8fa8;",
    "border-radius:9px;padding:9px 3px;font:700 10.5px/1 inherit;font-family:inherit;cursor:pointer}",
    "#trdasmr-sheet .tt button.on{border-color:rgba(255,138,61,.6);background:rgba(255,138,61,.14);color:#ff8a3d}",
    "#trdasmr-sheet .bd{overflow:auto;-webkit-overflow-scrolling:touch;padding:2px 11px 16px;min-height:0;flex:1 1 auto}",
    "#trdasmr-sheet .pane{display:none}",
    "#trdasmr-sheet .pane.on{display:block}",
    /* oyunun taşınan paneli: kutuyu düzleştir, kontrolleri dikey diz */
    "#trdasmr-moved, #trdasmr-moved *{box-sizing:border-box}",
    "#trdasmr-moved{display:block!important}",
    "#trdasmr-moved input[type=range]{width:100%!important;accent-color:#ff8a3d;height:22px}",
    "#trdasmr-moved select, #trdasmr-moved input[type=text], #trdasmr-moved input[type=number]{",
    "width:100%!important;background:#12121a!important;color:#ececf5!important;border:1px solid #26263a!important;",
    "border-radius:8px!important;padding:7px!important;font:600 12px/1.2 inherit;font-family:inherit!important;min-height:34px}",
    "#trdasmr-moved button{min-height:32px;border-radius:8px!important}",
    "#trdasmr-moved label, #trdasmr-moved span, #trdasmr-moved b, #trdasmr-moved div{font-family:inherit!important}",
    "#trdasmr-menu{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;width:100%}",
    "#trdasmr-menu button{width:100%!important;min-height:38px!important;border-radius:9px!important;",
    "border:1px solid #26263a!important;background:#15151f!important;color:#d8d8e6!important;",
    "font:700 11px/1.15 inherit!important;padding:6px!important;white-space:normal!important;overflow:hidden}",
    "#trdasmr-menu button.trd-on{border-color:rgba(255,138,61,.75)!important;",
    "background:rgba(255,138,61,.16)!important;color:#ff8a3d!important}",
    /* kayıt sekmesi */
    "#trdasmr-rec .ctl{display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid #15151e}",
    "#trdasmr-rec .ctl>label{flex:0 0 62px;font-size:11.5px;color:#9a9ab2}",
    "#trdasmr-rec .seg{display:flex;gap:5px;flex-wrap:wrap;flex:1}",
    "#trdasmr-rec .seg button{flex:1;border:1px solid #26263a;background:transparent;color:#8f8fa8;",
    "border-radius:8px;padding:7px 4px;font:700 10.5px/1 inherit;font-family:inherit;cursor:pointer}",
    "#trdasmr-rec .seg button.on{border-color:rgba(255,138,61,.6);background:rgba(255,138,61,.14);color:#ff8a3d}",
    "#trdasmr-rec .row{display:flex;gap:6px;margin-top:8px}",
    "#trdasmr-rec .row button{flex:1;border:1px solid #2a2a3a;background:#15151f;color:#d8d8e6;",
    "border-radius:9px;padding:11px 5px;font:700 11.5px/1 inherit;font-family:inherit;cursor:pointer}",
    "#trdasmr-rec .row button.rec{border-color:rgba(255,90,90,.6);background:rgba(255,90,90,.14);color:#ff9b9b}",
    "#trdasmr-rec .row button.pri{border-color:rgba(126,240,255,.5);background:rgba(126,240,255,.12);color:#7ef0ff}",
    "#trdasmr-rec .row button:disabled{opacity:.38}",
    "#trdasmr-rec .info{display:none;align-items:center;gap:7px;margin-top:7px;",
    "font:700 11.5px ui-monospace,monospace;color:#7ef0ff}",
    "#trdasmr-rec .info i{width:8px;height:8px;border-radius:50%;background:#ff5a5a;animation:trdblink 1s infinite}",
    "@keyframes trdblink{50%{opacity:.25}}",
    "#trdasmr-rec .hint{margin:7px 0 0;font-size:10.4px;color:#6a6a85;line-height:1.5}"
  ].join("");

  function injectCSS() {
    if ($("trdasmr-css")) return;
    var st = document.createElement("style");
    st.id = "trdasmr-css";
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  function button(label, cls) {
    var b = document.createElement("button");
    b.textContent = label;
    if (cls) b.className = cls;
    return b;
  }

  function ensureSheet() {
    if (sheet && document.documentElement.contains(sheet)) return sheet;
    injectCSS();
    sheet = document.createElement("div");
    sheet.id = "trdasmr-sheet";
    sheet.innerHTML =
      '<div class="th"><div class="hd"></div></div>' +
      '<div class="tt">' +
        '<button data-t="ayar" class="on">Sahne Ayarları</button>' +
        '<button data-t="menu">Menü</button>' +
        '<button data-t="rec">Kayıt</button>' +
      '</div>' +
      '<div class="bd">' +
        '<div class="pane on" id="trdasmr-pane-ayar"><div id="trdasmr-moved"></div>' +
          '<p class="hint" id="trdasmr-movedhint" style="margin:7px 0 0;font-size:10.4px;color:#6a6a85">Sahnenin kendi ayar paneli burada.</p></div>' +
        '<div class="pane" id="trdasmr-pane-menu"><div id="trdasmr-menu"></div>' +
          '<p class="hint" id="trdasmr-menuhint" style="margin:7px 0 0;font-size:10.4px;color:#6a6a85">Sahnenin kendi menüsü burada.</p></div>' +
        '<div class="pane" id="trdasmr-pane-rec"></div>' +
      '</div>';
    document.body.appendChild(sheet);

    sheet.querySelectorAll(".tt button").forEach(function (b) {
      b.onclick = function () { setTab(b.getAttribute("data-t"), true); };
    });
    paneAyarlar = $("trdasmr-pane-ayar");
    paneMenu = $("trdasmr-pane-menu");
    paneRec = $("trdasmr-pane-rec");

    buildRecUI();
    setTab(activeTab, false);
    return sheet;
  }

  function setTab(t, announce) {
    activeTab = t;
    if (!sheet) return;
    sheet.querySelectorAll(".tt button").forEach(function (b) {
      b.classList.toggle("on", b.getAttribute("data-t") === t);
    });
    if (paneAyarlar) paneAyarlar.classList.toggle("on", t === "ayar");
    if (paneMenu) paneMenu.classList.toggle("on", t === "menu");
    if (paneRec) paneRec.classList.toggle("on", t === "rec");
    if (t === "menu") buildMenu();
    if (t === "ayar") movePanel();
    if (announce) POST({ trdasmr: "tab", t: t });
  }

  /* ---- oyunun üst şeridini bul ---- */
  function findHeader() {
    var cands = document.querySelectorAll("header,nav,div,section");
    var best = null, score = 0;
    for (var i = 0; i < cands.length; i++) {
      var el = cands[i];
      if (el.closest && el.closest("#trdasmr-sheet")) continue;
      var r = box(el);
      if (r.top > 150 || r.height < 24 || r.height > 120 || r.width < 160) continue;
      var n = el.querySelectorAll("button").length;
      if (n < 2 || n > 16) continue;
      if (el.querySelector("input[type=range],select,canvas")) continue;
      if (n > score) { score = n; best = el; }
    }
    return best;
  }

  /* ---- oyunun ayar panelini bul ---- */
  function findPanelBox() {
    var ins = document.querySelectorAll("input,select,button");
    var counts = new Map();
    for (var i = 0; i < ins.length; i++) {
      var el = ins[i];
      if (el.closest && (el.closest("#trdasmr-sheet") || el.closest("#trdasmr-menu"))) continue;
      var q = el.parentElement, d = 0;
      while (q && d < 8 && q !== document.body) {
        counts.set(q, (counts.get(q) || 0) + 1);
        q = q.parentElement; d++;
      }
    }
    var best = null, bestN = 0;
    counts.forEach(function (n, el) {
      if (n < 4) return;
      var r = box(el);
      if (r.width < 150 || r.height < 40) return;
      if (el.querySelector("canvas")) return;
      if (n > bestN) { bestN = n; best = el; }
    });
    return best;
  }

  function movePanel() {
    ensureSheet();
    var host = $("trdasmr-moved");
    if (!host) return;
    if (panelSrc && host.contains(panelSrc)) return;   // zaten taşınmış
    var src = findPanelBox();
    if (!src) {
      var h = $("trdasmr-movedhint");
      if (h) h.textContent = "Bu sahnede ayar paneli bulunamadı; menü sekmesini kullan.";
      return;
    }
    panelSrc = src;
    src.setAttribute("data-trdasmr-moved", "1");
    src.style.cssText += ";position:static!important;display:flex!important;flex-direction:column;" +
      "gap:8px;width:100%!important;max-width:none!important;height:auto!important;max-height:none!important;" +
      "overflow:visible!important;background:transparent!important;border:0!important;box-shadow:none!important;" +
      "padding:0!important;margin:0!important;transform:none!important";
    host.innerHTML = "";
    host.appendChild(src);
    var hint = $("trdasmr-movedhint");
    if (hint) hint.textContent = "Bu panel sahnenin kendi ayar paneli — buradan değiştirdiğin ayar oyuna anında uygulanır.";
  }

  function buildMenu() {
    ensureSheet();
    var host = $("trdasmr-menu");
    if (!host) return;
    headerRef = findHeader();
    host.innerHTML = "";
    if (!headerRef) {
      var h = $("trdasmr-menuhint");
      if (h) h.textContent = "Bu sahnede menü şeridi bulunamadı.";
      return;
    }
    headerRef.setAttribute("data-trdasmr-hidden", "1");
    headerRef.style.display = "none";         // oyunun içinde kalmasın
    var bs = headerRef.querySelectorAll("button");
    for (var i = 0; i < bs.length && i < 16; i++) {
      (function (src) {
        var t = txt(src);
        if (!t) return;
        var b = button(t.slice(0, 24));
        if (/active|selected|\bon\b/.test(src.className)) b.className = "trd-on";
        b.onclick = function () {
          try { src.click(); } catch (e) {}
          setTimeout(function () { buildMenu(); movePanel(); }, 260);
        };
        host.appendChild(b);
      })(bs[i]);
    }
    var hint = $("trdasmr-menuhint");
    if (hint) hint.textContent = bs.length + " menü öğesi buraya taşındı. Sahnenin kendi şeridi gizlendi.";
  }

  /* ================= KAYIT ================= */
  var rec = null, breachWatch = null, dests = new Map(), ctxs = [];

  function pickCanvas() {
    var cs = document.querySelectorAll("canvas"), best = null, area = -1;
    for (var i = 0; i < cs.length; i++) {
      var c = cs[i], a = (c.width || 0) * (c.height || 0);
      if (!a) continue;
      var score = a + (vis(c) ? 1e9 : 0);
      if (score > area) { area = score; best = c; }
    }
    return best;
  }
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
  function pickMime(audio) {
    var list = audio
      ? ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm;codecs=vp9", "video/webm"]
      : ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
    for (var i = 0; i < list.length; i++) {
      try { if (window.MediaRecorder && MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) {}
    }
    return "";
  }

  function startRec(opt) {
    opt = opt || {};
    if (rec) return;
    var c = pickCanvas();
    if (!c) return fail("sahne canvas'ı bulunamadı");
    var stream = null;
    try { stream = c.captureStream(opt.fps || 30); } catch (e) { stream = null; }
    if (!stream) return fail("bu tarayıcı canvas kaydını desteklemiyor");

    if (opt.audio) {
      patchAudio();
      ctxs.forEach(function (ctx) {
        var md = mediaDest(ctx);
        if (md) md.stream.getAudioTracks().forEach(function (t) { try { stream.addTrack(t); } catch (e) {} });
      });
    }

    var mime = pickMime(!!opt.audio), mr;
    try {
      mr = new MediaRecorder(stream, { mimeType: mime || undefined,
        videoBitsPerSecond: opt.bps || 14000000, audioBitsPerSecond: 128000 });
    } catch (e) {
      try { mr = new MediaRecorder(stream); } catch (e2) { return fail("MediaRecorder başlatılamadı"); }
    }

    var chunks = [];
    mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    mr.onstop = function () {
      var ms = rec ? Date.now() - rec.t0 : 0;
      var breach = !!(rec && rec.breachMs);
      if (breach && rec.breachMs) ms = rec.breachMs;
      var blob = new Blob(chunks, { type: (mr.mimeType || "video/webm").split(";")[0] });
      recDone(blob, ms, c.width, c.height, breach);
      rec = null;
    };

    rec = { mr: mr, t0: Date.now(), breachMs: 0, c: c, stream: stream, audio: !!opt.audio };
    try { mr.start(400); } catch (e) { rec = null; return fail("kayıt başlatılamadı"); }
    rec.tick = setInterval(function () {
      if (rec) recTick(Date.now() - rec.t0);
    }, 200);

    if (opt.audio) {
      rec.audioWatch = setInterval(function () {
        if (!rec) return;
        ctxs.forEach(function (ctx) {
          var md = dests.get(ctx);
          if (!md) return;
          md.stream.getAudioTracks().forEach(function (t) {
            try {
              if (rec && rec.stream.getAudioTracks().indexOf(t) < 0) rec.stream.addTrack(t);
            } catch (e) {}
          });
        });
      }, 800);
    }

    if (opt.stopOnBreach !== false) startBreachWatch();
    recStartedUI(c.width, c.height);
  }

  function stopRec() {
    if (!rec) return;
    clearInterval(rec.tick);
    if (rec.audioWatch) clearInterval(rec.audioWatch);
    try { if (rec.mr.state !== "inactive") rec.mr.stop(); } catch (e) {}
    stopWatch();
  }

  /* patlama: sahnede BOOM/PATLADI/ÇÖKTÜ belirirse kayıt kesilir */
  var BREACH_RE = /(^|[\s"'(:])(BOOM|PATLADI|PATLAMA|ÇÖKTÜ|SHATTER|BREACH|KRİTİK)([\s"'!:.）)]|$)/i;
  var lastCheck = 0;
  function sceneText() {
    var t = "";
    try {
      var els = document.querySelectorAll("[class*='absolute'],[class*='fixed'],header,footer");
      for (var i = 0; i < els.length && t.length < 1200; i++) {
        if (els[i].id === "trdasmr-sheet") continue;
        t += " " + txt(els[i]);
      }
    } catch (e) {}
    if (!t.trim() && document.body) t = (document.body.innerText || "").slice(0, 1200);
    return t;
  }
  function checkBreach() {
    var now = Date.now();
    if (now - lastCheck < 160) return;
    lastCheck = now;
    if (!rec || rec.breachMs) return;
    if (BREACH_RE.test(sceneText())) {
      rec.breachMs = now - rec.t0;
      POST({ trdasmr: "breach", ms: rec.breachMs });
      recBreachUI(rec.breachMs);
      setTimeout(stopRec, 380);      // patlama anını kaçırma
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

  /* ---- kayıt arayüzü (alt menünün Kayıt sekmesi) ---- */
  var cfg = { len: 0, bps: 14, fps: 30, audio: true };
  var lastBlob = null;

  function seg(host, key, items, onPick) {
    var box = document.createElement("div");
    box.className = "seg";
    items.forEach(function (it) {
      var b = button(it[1]);
      if (String(it[0]) === String(cfg[key])) b.className = "on";
      b.onclick = function () {
        cfg[key] = it[0];
        box.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
        onPick && onPick(it[0]);
      };
      box.appendChild(b);
    });
    host.appendChild(box);
    return box;
  }
  function row(host, label, content) {
    var d = document.createElement("div");
    d.className = "ctl";
    var l = document.createElement("label");
    l.textContent = label;
    d.appendChild(l);
    d.appendChild(content);
    host.appendChild(d);
    return d;
  }

  function buildRecUI() {
    var host = paneRec;
    if (!host || host.getAttribute("data-built") === "1") return;
    host.id = "trdasmr-rec";
    host.setAttribute("data-built", "1");
    host.innerHTML = "";

    row(host, "Kayıt", seg(host, "len", [[0, "Patlayana kadar"], [10, "10 sn"], [20, "20 sn"], [30, "30 sn"]]));
    row(host, "Kalite", seg(host, "bps", [[8, "İyi"], [14, "Yüksek"], [24, "Ultra"]]));
    row(host, "FPS", seg(host, "fps", [[30, "30"], [60, "60"]]));
    row(host, "Ses", seg(host, "audio", [[true, "Sesli"], [false, "Sessiz"]]));

    var r = document.createElement("div");
    r.className = "row";
    var go = button("● Kaydet", "rec");
    var st = button("■ Durdur");
    var dl = button("⬇ İndir", "pri");
    st.disabled = true; dl.disabled = true;
    go.onclick = function () {
      lastBlob = null; dl.disabled = true; dl.textContent = "⬇ İndir";
      go.disabled = true; st.disabled = false;
      startRec({ fps: cfg.fps, audio: !!cfg.audio, bps: cfg.bps * 1000000, stopOnBreach: true });
      // süre seçildiyse o süre sonunda kes
      if (cfg.len > 0) {
        clearTimeout(rec.__autoStop);
        rec.__autoStop = setTimeout(function () { if (rec) stopRec(); }, cfg.len * 1000);
      }
    };
    st.onclick = function () { stopRec(); };
    dl.onclick = function () { download(); };
    r.appendChild(go); r.appendChild(st); r.appendChild(dl);
    host.appendChild(r);

    var info = document.createElement("div");
    info.className = "info";
    info.id = "trdasmr-rec-info";
    info.innerHTML = '<i></i><span id="trdasmr-rec-time">0.0 sn</span><span id="trdasmr-rec-size"></span>';
    host.appendChild(info);

    var hint = document.createElement("p");
    hint.className = "hint";
    hint.id = "trdasmr-rec-hint";
    hint.textContent = "Sahnenin kendi görüntüsünden kayıt alınır (ekran izni istemez, kalite kaybı yok). " +
      "Makine patlarsa kayıt o anda kesilir: kaç saniye sürdüyse o kadar video iner.";
    host.appendChild(hint);

    host.__go = go; host.__st = st; host.__dl = dl;
  }

  function recStartedUI(w, h) {
    ensureSheet();
    var host = paneRec; if (!host) return;
    if (host.__go) { host.__go.disabled = true; host.__st.disabled = false; }
    var info = $("trdasmr-rec-info");
    if (info) { info.style.display = "flex"; var sz = $("trdasmr-rec-size"); if (sz) sz.textContent = w + "×" + h; }
    var hint = $("trdasmr-rec-hint");
    if (hint) hint.textContent = "Kayıt sürüyor… Patlama algılanırsa kendiliğinden durur.";
  }
  function recTick(ms) {
    var t = $("trdasmr-rec-time");
    if (t) t.textContent = (ms / 1000).toFixed(1) + " sn";
    if (cfg.len > 0 && ms > cfg.len * 1000 + 300) stopRec();
  }
  function recBreachUI(ms) {
    var hint = $("trdasmr-rec-hint");
    if (hint) hint.textContent = "Patlama algılandı — kayıt " + (ms / 1000).toFixed(1) + " saniyede kesildi.";
  }
  function fail(why) {
    POST({ trdasmr: "recFail", why: why });
    var host = paneRec;
    if (host && host.__go) { host.__go.disabled = false; host.__st.disabled = true; }
    var hint = $("trdasmr-rec-hint");
    if (hint) hint.textContent = "Kayıt başlatılamadı: " + why + ".";
  }
  function recDone(blob, ms, w, h, breach) {
    lastBlob = blob;
    POST({ trdasmr: "recDone", ms: ms, size: blob.size, w: w, h: h, breach: breach });
    var host = paneRec; if (!host) return;
    if (host.__go) { host.__go.disabled = false; host.__st.disabled = true; }
    var info = $("trdasmr-rec-info"); if (info) info.style.display = "none";
    var dl = host.__dl;
    if (dl) { dl.disabled = false; dl.textContent = "⬇ İndir " + (ms / 1000).toFixed(1) + " sn · " + (blob.size / 1048576).toFixed(1) + " MB"; }
    var hint = $("trdasmr-rec-hint");
    if (hint) hint.textContent = "Hazır: " + (ms / 1000).toFixed(1) + " sn, " + w + "×" + h + ", " +
      (blob.size / 1048576).toFixed(1) + " MB" + (breach ? " — patlama anında kesildi." : ".");
  }
  function download() {
    if (!lastBlob) return;
    var a = document.createElement("a");
    a.href = URL.createObjectURL(lastBlob);
    a.download = "trdasmr-" + Date.now() + ".webm";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 8000);
  }

  /* ================= mesajlar (kabuk) ================= */
  window.addEventListener("message", function (ev) {
    var d = ev.data || {};
    if (!d || !d.trdasmr) return;
    switch (d.trdasmr) {
      case "recStart": startRec(d); break;
      case "recStop": stopRec(); break;
      case "refresh": ensureSheet(); movePanel(); buildMenu(); break;
      case "tab": setTab(d.t, false); break;
      case "mute":
        try {
          document.querySelectorAll("audio,video").forEach(function (m) { m.muted = !!d.muted; });
          if (window.__trdAC) d.muted ? window.__trdAC.suspend() : window.__trdAC.resume();
        } catch (e) {}
        break;
      case "theme":
        try {
          var light = d.theme === "light";
          document.documentElement.classList.toggle("light", light);
          document.documentElement.classList.toggle("dark", !light);
          if (document.body) document.body.style.background = light ? "#f2f3f9" : "";
        } catch (e) {}
        break;
      case "resize": onResize(); break;
    }
  });

  /* ================= açılış ================= */
  function ready() {
    injectCSS();
    ensureSheet();
    // sahnenin kendi şeridini ve panelini hemen al
    setTimeout(function () { buildMenu(); movePanel(); }, 200);
    setTimeout(function () { buildMenu(); movePanel(); }, 900);
    setTimeout(function () { buildMenu(); movePanel(); }, 2200);
    POST({ trdasmr: "ready" });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(ready, 80); });
  else setTimeout(ready, 80);

  // sekmeler arası gezinirken sürekli DOM taraması yok (kasmanın sebebiydi)
  setInterval(function () {
    if (rec) return;
    if (activeTab === "menu" && !headerRef) buildMenu();
  }, 5000);
})();
