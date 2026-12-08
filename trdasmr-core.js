/* ============================================================================
   trdasmr-core.js — TÜM OYUNLARIN TEK MOTORU
   Bir kez bağlanır, 16 oyunda da aynı işleri yapar:

   1) MARKA       : sayfadaki yabancı marka yazılarını tek merkezden değiştirir.
   2) KAYIT       : oyun içi kayıt (MediaRecorder) kalitesini en üste çeker.
   3) AYAR        : oyun içi tüm kontrolleri (kaydırıcı/seçim/kutu) cihaza kaydeder,
                    açılışta geri yükler; varsayılana dönüş tek komutla.
   ============================================================================ */
(function () {
  "use strict";
  if (window.__TRD_CORE) return;
  window.__TRD_CORE = 1;

  var GAME = (location.pathname.match(/games\/([^/]+)\//) || [])[1] || "root";
  var KEY = {
    brand: "trdasmr:marka",
    quality: "trdasmr:kalite",
    state: "trdasmr:ayar:" + GAME + ":",   // + kontrol anahtarı
    opened: "trdasmr:acilan:" + GAME
  };

  function ls(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }

  /* ======================================================================== */
  /* 1) MARKA                                                                 */
  /* ======================================================================== */
  var FOREIGN = [
    "NexusBoxLab", "Nexus Box Lab", "SplitWorks", "Splitworks", "SPLITWORKS",
    "SimLoop", "SIMLOOP", "Simloop", "BimBall", "BIMBALL", "TIML",
    "This is my Labs", "THIS IS MY LABS", "RainbowASMR", "Rainbow ASMR",
    "Nexus Industrial", "Forge Lab", "FORGE LAB", "Crush Lab", "Physics Lab Suite",
    "Physics Machine Lab", "SimForge", "SIMFORGE", "Makine Lab"
  ];

  var BRAND = ls(KEY.brand, "TrdAsmr");

  function brandText(s) {
    if (!s || !BRAND) return s;
    var out = s;
    for (var i = 0; i < FOREIGN.length; i++) {
      var f = FOREIGN[i];
      if (out.indexOf(f) >= 0) out = out.split(f).join(BRAND);
    }
    // büyük harf varyantı (SPLITWORKS gibi) ikinci tur
    for (var j = 0; j < FOREIGN.length; j++) {
      var u = FOREIGN[j].toUpperCase();
      if (out.indexOf(u) >= 0) out = out.split(u).join(BRAND.toUpperCase());
    }
    return out;
  }

  function brandDom() {
    if (!BRAND) return;
    // metin düğümleri (JS koduna/özniteliklere dokunmaz)
    var walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT, null);
    var n, list = [];
    while ((n = walker.nextNode())) {
      if (n.nodeValue && FOREIGN.some(function (f) { return n.nodeValue.indexOf(f) >= 0; })) list.push(n);
    }
    list.forEach(function (t) {
      var v = brandText(t.nodeValue);
      if (v !== t.nodeValue) t.nodeValue = v;
    });
    // başlık + meta
    if (document.title) document.title = brandText(document.title);
    var md = document.querySelector('meta[name="application-name"]');
    if (md) md.setAttribute("content", BRAND);
  }

  function brandLoop() {
    brandDom();
    var t = 0;
    var iv = setInterval(function () {
      brandDom();
      if (++t > 24) clearInterval(iv);
    }, 250);
    // geç gelen içerik için seyrek tarama
    setInterval(brandDom, 3000);
  }

  /* ======================================================================== */
  /* 2) KAYIT KALİTESİ                                                        */
  /* ======================================================================== */
  var QUALITY = {
    max: { bps: 48000000, label: "En üst (48 Mbps)" },
    high: { bps: 24000000, label: "Yüksek (24 Mbps)" },
    mid: { bps: 12000000, label: "Orta (12 Mbps)" },
    auto: { bps: 0, label: "Oyunun kendi ayarı" }
  };
  function quality() { var q = ls(KEY.quality, "max"); return QUALITY[q] ? q : "max"; }

  (function patchRecorder() {
    var MR = window.MediaRecorder;
    if (!MR) return;
    var Orig = MR;
    function Wrapped(stream, opts) {
      opts = opts ? Object.assign({}, opts) : {};
      var q = quality();
      if (q !== "auto") {
        opts.videoBitsPerSecond = QUALITY[q].bps;
        if (opts.audioBitsPerSecond == null) opts.audioBitsPerSecond = 192000;
        // en iyi codec
        var prefs = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp9", "video/webm;codecs=vp8,opus"];
        if (!opts.mimeType || /vp8/.test(opts.mimeType)) {
          for (var i = 0; i < prefs.length; i++) {
            if (Orig.isTypeSupported && Orig.isTypeSupported(prefs[i])) { opts.mimeType = prefs[i]; break; }
          }
        }
      }
      return new Orig(stream, opts);
    }
    Wrapped.prototype = Orig.prototype;
    Wrapped.isTypeSupported = function (t) { return Orig.isTypeSupported ? Orig.isTypeSupported(t) : false; };
    window.MediaRecorder = Wrapped;
  })();

  /* ======================================================================== */
  /* 3) AYAR KAYDI / GERİ YÜKLEME / SIFIRLAMA                                 */
  /* ======================================================================== */
  var CONTROL = "input,select,textarea";

  function labelOf(el) {
    var l = el.getAttribute("aria-label") || el.getAttribute("name") || el.getAttribute("placeholder");
    if (l) return l.slice(0, 40);
    var p = el.closest("label");
    if (p) return (p.textContent || "").trim().slice(0, 40);
    var par = el.parentElement, d = 0;
    while (par && d < 3) {
      var t = (par.textContent || "").replace(/\s+/g, " ").trim();
      if (t && t.length <= 46) return t;
      par = par.parentElement; d++;
    }
    return el.type || el.tagName.toLowerCase();
  }

  function keyOf(el, idx) {
    var base = el.tagName.toLowerCase() + ":" + (el.type || "") + ":" + labelOf(el);
    // aynı etiketten birden fazla varsa sırayla ayır
    return base + ":" + idx;
  }

  function collect() {
    var els = [].slice.call(document.querySelectorAll(CONTROL));
    var seen = {};
    var out = [];
    els.forEach(function (el) {
      if (el.type === "file" || el.type === "hidden" || el.disabled) return;
      var base = el.tagName.toLowerCase() + ":" + (el.type || "") + ":" + labelOf(el);
      seen[base] = (seen[base] || 0);
      out.push({ el: el, key: base + ":" + seen[base] });
      seen[base]++;
    });
    return out;
  }

  function valueOf(el) {
    if (el.type === "checkbox" || el.type === "radio") return el.checked ? "1" : "0";
    return el.value;
  }

  function apply(el, v) {
    if (el.type === "checkbox" || el.type === "radio") {
      var want = v === "1";
      if (el.checked !== want) { el.checked = want; fire(el, "change"); }
      return;
    }
    if (el.value === v) return;
    el.value = v;
    fire(el, "input");
    fire(el, "change");
  }

  function fire(el, type) {
    try { el.dispatchEvent(new Event(type, { bubbles: true })); } catch (e) {}
  }

  var saveTimer = 0;
  function onEdit(e) {
    var el = e.target;
    if (!el || !el.tagName) return;
    if (!el.matches || !el.matches(CONTROL)) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      var list = collect();
      var hit = null;
      for (var i = 0; i < list.length; i++) if (list[i].el === el) { hit = list[i]; break; }
      if (!hit) return;
      lsSet(KEY.state + hit.key, valueOf(el));
      lsSet(KEY.opened, String(Date.now()));
    }, 120);
  }
  document.addEventListener("input", onEdit, true);
  document.addEventListener("change", onEdit, true);

  function restore(pass) {
    var list = collect();
    var n = 0;
    list.forEach(function (o) {
      var v = ls(KEY.state + o.key, null);
      if (v === null) return;
      apply(o.el, v); n++;
    });
    return n;
  }

  function restorePasses() {
    var total = 0;
    [400, 1100, 2000, 3200].forEach(function (ms) {
      setTimeout(function () { total += restore(); }, ms);
    });
    // oyun içi sekmeler değişince de uygula
    document.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest("button")) setTimeout(function () { restore(); }, 500);
    }, true);
  }

  /* varsayılana dön: bu oyunun kayıtlı ayarlarını sil */
  function resetGame() {
    var pre = KEY.state, kill = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(pre) === 0) kill.push(k);
      }
    } catch (e) {}
    kill.forEach(lsDel);
    lsDel(KEY.opened);
    try { sessionStorage.clear(); } catch (e) {}
    return kill.length;
  }


  /* ======================================================================== */
  /* 4) OYUN İÇİ "GERİ AL" — o anki oyunun kendi ayarlarını varsayılana çevir  */
  /* ======================================================================== */
  function toast(msg) {
    var t = document.getElementById("trdasmr-toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "trdasmr-toast";
      t.style.cssText = "position:fixed;left:50%;bottom:18px;transform:translateX(-50%) translateY(8px);" +
        "z-index:2147483600;background:rgba(20,22,30,.97);border:1px solid #2f3444;color:#e8eef5;" +
        "border-radius:11px;padding:10px 14px;font:700 11.5px ui-sans-serif;opacity:0;" +
        "transition:all .2s ease;pointer-events:none;max-width:88vw;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.5)";
      (document.body || document.documentElement).appendChild(t);
    }
    t.textContent = msg;
    requestAnimationFrame(function () { t.style.opacity = "1"; t.style.transform = "translateX(-50%) translateY(0)"; });
    clearTimeout(t.__h);
    t.__h = setTimeout(function () { t.style.opacity = "0"; t.style.transform = "translateX(-50%) translateY(8px)"; }, 1900);
  }

  function restoreDefaults(silent) {
    var n = resetGame();
    if (!silent) toast("Varsayılana döndü · " + n + " ayar silindi");
    // oyunu tazele (iframe içindeysek yalnız kendimizi)
    setTimeout(function () { try { location.reload(); } catch (e) {} }, silent ? 0 : 650);
  }

  function addResetButton() {
    if (document.getElementById("trdasmr-reset")) return;
    var b = document.createElement("button");
    b.id = "trdasmr-reset";
    b.textContent = "↺";
    b.title = "Bu oyunun ayarlarını varsayılana döndür";
    b.style.cssText = "position:fixed;right:10px;bottom:10px;z-index:2147483500;width:38px;height:38px;" +
      "border-radius:11px;border:1px solid rgba(255,255,255,.16);background:rgba(16,18,25,.86);" +
      "color:#cfe6f2;font-size:15px;line-height:1;cursor:pointer;backdrop-filter:blur(6px);" +
      "box-shadow:0 6px 18px rgba(0,0,0,.45)";
    b.addEventListener("click", function (e) {
      e.stopPropagation();
      restoreDefaults(false);
    });
    (document.body || document.documentElement).appendChild(b);
  }

  /* ======================================================================== */
  /* dışa açılan API + kabuk iletişimi                                        */
  /* ======================================================================== */
  window.TRD = window.TRD || {};
  window.TRD.core = {
    game: GAME,
    brand: function () { return BRAND; },
    setBrand: function (v) {
      BRAND = v || "TrdAsmr";
      lsSet(KEY.brand, BRAND);
      brandDom();
      return BRAND;
    },
    quality: quality,
    setQuality: function (q) { lsSet(KEY.quality, q); },
    reset: resetGame,
    restore: restoreDefaults,
    toast: toast,
    saved: function () {
      var n = 0, pre = KEY.state;
      try { for (var i = 0; i < localStorage.length; i++) if ((localStorage.key(i) || "").indexOf(pre) === 0) n++; } catch (e) {}
      return n;
    }
  };

  window.addEventListener("message", function (ev) {
    var d = ev.data || {};
    if (!d || !d.trdasmr) return;
    if (d.trdasmr === "brand") { window.TRD.core.setBrand(d.value); }
    else if (d.trdasmr === "quality") { window.TRD.core.setQuality(d.value); }
    else if (d.trdasmr === "reset") {
      var n = resetGame();
      try { parent.postMessage({ trdasmr: "resetDone", game: GAME, n: n }, "*"); } catch (e) {}
      toast("Varsayılana döndü · " + n + " ayar silindi");
      setTimeout(function () { try { location.reload(); } catch (e) {} }, 600);
    } else if (d.trdasmr === "state") {
      try {
        parent.postMessage({
          trdasmr: "stateInfo", game: GAME, saved: window.TRD.core.saved(),
          quality: quality(), brand: BRAND
        }, "*");
      } catch (e) {}
    }
  });

  /* açılış */
  function start() {
    brandLoop();
    try { addResetButton(); } catch (e) {}
    restorePasses();
    try { parent.postMessage({ trdasmr: "coreReady", game: GAME }, "*"); } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
