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
  /* 5) MOBİL UYUM — tüm oyunlarda tek motor                                    */
  /* ======================================================================== */
  (function mobile() {
    var MW = ls("trdasmr:mobil", "1") !== "0";   // mobil uyum açık/kapalı

    function injectCSS() {
      if (document.getElementById("trdasmr-mobile-css")) return;
      var st = document.createElement("style");
      st.id = "trdasmr-mobile-css";
      st.textContent = [
        /* sahne tam yükseklik, kaydırma yok */
        "html,body{height:100%!important;max-width:100vw;overflow-x:hidden!important}",
        "body{padding-bottom:calc(64px + env(safe-area-inset-bottom))!important}",
        /* dokunma hedefleri */
        "button,[role=button]{min-height:32px;touch-action:manipulation}",
        "input[type=range]{height:28px}",
        /* sabit genişlikler ekrana sığsın */
        "*{max-width:100vw}",
        "canvas{max-width:100%!important}",
        /* Telefonda görünür alanda yalnız makine başlığı/ilk panel kalsın; kalan ayarlar menü sekmelerinden erişilir. */
        "@media(max-width:700px){aside> :nth-child(n+3){display:none!important}aside p{display:none!important}}",
        /* uzun metin taşmasın */
        "body *{overflow-wrap:anywhere}",
        /* yatay kaydırmalı panellerde tek satır */
        ".overflow-x-auto,[class*=overflow-x]{-webkit-overflow-scrolling:touch}"
      ].join("\n");
      (document.head || document.documentElement).appendChild(st);
    }

    /* sabit yükseklikli taşan panelleri düzelt */
    function fixLayout() {
      var de = document.documentElement;
      de.style.setProperty("--vh", window.innerHeight * .01 + "px");
      // ekrandan geniş blokları ölçekle
      var vw = de.clientWidth;
      var els = document.querySelectorAll("div,section,header,footer,main");
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        if (el.closest("[data-trdasmr-nav]")) continue;
        var w = el.scrollWidth;
        if (w > vw + 2 && !el.dataset.trdFit) {
          el.dataset.trdFit = "1";
          el.style.maxWidth = "100vw";
          el.style.overflowX = "auto";
        }
      }
    }

    /* ---- alt mobil menü (oyunun kendi düğmeleriyle) ---- */
    var nav = null, navBody = null;

    function smallButtons() {
      // sayfadaki kısa etiketli düğmeleri topla (oyunun kendi kontrolleri)
      var out = [], seen = {};
      var bs = document.querySelectorAll("button");
      for (var i = 0; i < bs.length && out.length < 24; i++) {
        var b = bs[i];
        if (b.closest("[data-trdasmr-nav]")) continue;
        var t = (b.textContent || "").replace(/\s+/g, " ").trim();
        if (!t || t.length > 22) continue;
        if (b.disabled) continue;
        var r;
        try { r = b.getBoundingClientRect(); } catch (e) { continue; }
        if (r.width < 10 || r.height < 10) continue;
        if (seen[t]) continue;
        seen[t] = 1;
        out.push({ el: b, label: t });
      }
      return out;
    }

    function buildNav() {
      if (!nav) {
        nav = document.createElement("nav");
        nav.setAttribute("data-trdasmr-nav", "1");
        nav.style.cssText = [
          "position:fixed", "left:0", "right:0", "bottom:0", "z-index:2147483400",
        "transform:translateZ(0)", "will-change:transform", "contain:layout paint",
          "display:flex", "align-items:center", "gap:6px",
          "padding:6px 8px calc(6px + env(safe-area-inset-bottom))",
          "background:rgba(10,12,17,.97)", "border-top:1px solid rgba(255,255,255,.1)",
          "overflow-x:auto", "-webkit-overflow-scrolling:touch",
          "font-family:ui-sans-serif,-apple-system,'Segoe UI',Roboto,Arial,sans-serif"
        ].join(";");

        var menuBtn = document.createElement("button");
        menuBtn.textContent = "☰";
        menuBtn.style.cssText = "flex:0 0 auto;width:44px;height:38px;border-radius:10px;" +
          "border:1px solid rgba(255,255,255,.14);background:#151a22;color:#cfe6f2;font-size:16px;cursor:pointer";
        menuBtn.onclick = function () { openSheet(); };

        var home = document.createElement("button");
        home.textContent = "⌂";
        home.style.cssText = menuBtn.style.cssText;
        home.onclick = function () {
          try { parent.postMessage({ trdasmr: "home" }, "*"); } catch (e) {}
          try { history.back(); } catch (e) {}
        };

        var reset = document.createElement("button");
        reset.textContent = "↺";
        reset.style.cssText = menuBtn.style.cssText;
        reset.title = "Ayarları varsayılana döndür";
        reset.onclick = function () { restoreDefaults(false); };

        navBody = document.createElement("div");
        navBody.style.cssText = "display:flex;gap:6px;align-items:center;flex:1 1 auto;min-width:0;overflow-x:auto";

        nav.appendChild(menuBtn);
        nav.appendChild(home);
        nav.appendChild(reset);
        nav.appendChild(navBody);
        (document.body || document.documentElement).appendChild(nav);
      }
      // oyunun düğmelerini alta koy
      navBody.innerHTML = "";
      // 1) oyunun KENDİ kayıt düğmesi (varsa) en başta, kırmızı
      var rb = null;
      try { rb = window.__TRD_REC && window.__TRD_REC.find(); } catch (e) {}
      if (rb) {
        var rbtn = document.createElement("button");
        var rt = (rb.textContent || "Kayıt").replace(/\s+/g, " ").trim().slice(0, 14) || "Kayıt";
        rbtn.textContent = "● " + rt;
        rbtn.title = "Oyunun kendi kayıt düğmesi";
        rbtn.style.cssText = "flex:0 0 auto;border:1px solid rgba(255,90,90,.5);background:rgba(255,90,90,.14);" +
          "color:#ffb3b3;border-radius:9px;padding:9px 11px;font:800 10.5px ui-sans-serif;cursor:pointer";
        rbtn.onclick = function () { try { rb.click(); } catch (e) {} setTimeout(buildNav, 120); };
        navBody.appendChild(rbtn);
      }
      var list = smallButtons();
      list.forEach(function (o) {
        var b = document.createElement("button");
        b.textContent = o.label.slice(0, 12);
        b.style.cssText = "flex:0 0 auto;border:1px solid rgba(255,255,255,.14);background:#151a22;" +
          "color:#d5e4ee;border-radius:9px;padding:9px 11px;font:700 10.5px ui-sans-serif;cursor:pointer";
        b.onclick = function () { try { o.el.click(); } catch (e) {} };
        navBody.appendChild(b);
      });
      if (!list.length) {
        var s = document.createElement("span");
        s.textContent = "bu oyunda menü düğmesi yok";
        s.style.cssText = "font:600 10px ui-sans-serif;color:#5a6675;padding:0 4px";
        navBody.appendChild(s);
      }
    }

    /* tüm ayar panelini alt sayfada göster */
    function openSheet() {
      var sh = document.getElementById("trdasmr-sheet");
      if (!sh) {
        sh = document.createElement("div");
        sh.id = "trdasmr-sheet";
        sh.setAttribute("data-trdasmr-nav", "1");
        sh.style.cssText = [
          "position:fixed", "left:0", "right:0", "bottom:0", "z-index:2147483500",
          "display:flex", "flex-direction:column", "max-height:70vh",
          "background:#0d1117", "border-top:1px solid rgba(255,255,255,.12)",
          "border-radius:16px 16px 0 0", "color:#e6eef6", "transform:translateY(101%)",
          "transition:transform .22s cubic-bezier(.4,0,.2,1)",
          "box-shadow:0 -14px 40px rgba(0,0,0,.6)",
          "font-family:ui-sans-serif,-apple-system,'Segoe UI',Roboto,Arial,sans-serif"
        ].join(";");
        var head = document.createElement("div");
        head.style.cssText = "display:flex;align-items:center;gap:8px;padding:11px 13px 8px;" +
          "border-bottom:1px solid rgba(255,255,255,.08);font:800 11.5px ui-sans-serif;color:#93a4b5";
        head.textContent = "Kontroller";
        var close = document.createElement("button");
        close.textContent = "kapat";
        close.style.cssText = "margin-left:auto;border:1px solid rgba(255,255,255,.15);background:#161d26;" +
          "color:#cfe6f2;border-radius:8px;padding:6px 11px;font:700 10.5px ui-sans-serif;cursor:pointer";
        close.onclick = function () { sh.style.transform = "translateY(101%)"; };
        head.appendChild(close);
        var body = document.createElement("div");
        body.style.cssText = "overflow:auto;padding:6px 13px 18px;-webkit-overflow-scrolling:touch";
        body.id = "trdasmr-sheet-body";
        sh.appendChild(head); sh.appendChild(body);
        (document.body || document.documentElement).appendChild(sh);
      }
      var body = document.getElementById("trdasmr-sheet-body");
      body.innerHTML = "";

      // 1) oyunun düğmeleri
      var h1 = document.createElement("div");
      h1.textContent = "MENÜ";
      h1.style.cssText = "font:800 9.5px ui-sans-serif;letter-spacing:.1em;color:#5a6675;margin:8px 0 6px";
      body.appendChild(h1);
      var wrap = document.createElement("div");
      wrap.style.cssText = "display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px";
      smallButtons().forEach(function (o) {
        var b = document.createElement("button");
        b.textContent = o.label;
        b.style.cssText = "border:1px solid rgba(255,255,255,.13);background:#141a23;color:#d5e4ee;" +
          "border-radius:9px;padding:11px 6px;font:700 11px ui-sans-serif;cursor:pointer;min-height:40px";
        b.onclick = function () { try { o.el.click(); } catch (e) {} ; sh.style.transform = "translateY(101%)"; };
        wrap.appendChild(b);
      });
      body.appendChild(wrap);

      // 2) ayarlar sekmeli: kısa etiketlerle gruplandır, sahne dışı açıklamaları taşımadan
      var ctrls = [].slice.call(document.querySelectorAll("input,select")).filter(function (el) {
        return el.type !== "hidden" && el.type !== "file" && !el.disabled;
      }).slice(0, 30);

      var categories = ["Makine", "Görünüm", "Fizik", "Ses", "Diğer"];
      var tabs = document.createElement("div");
      tabs.style.cssText = "display:flex;gap:5px;overflow-x:auto;padding:9px 0 6px;position:sticky;top:0;background:#0d1117;z-index:2";
      var panels = {};
      categories.forEach(function (name, i) {
        var tab = document.createElement("button");
        tab.textContent = name;
        tab.style.cssText = "flex:0 0 auto;border:1px solid rgba(255,255,255,.12);background:" + (i ? "#141a23" : "#17313a") + ";color:#d5e4ee;border-radius:8px;padding:8px 11px;font:700 11px ui-sans-serif";
        tab.onclick = function () {
          categories.forEach(function (n) { panels[n].style.display = n === name ? "block" : "none"; });
          [].slice.call(tabs.children).forEach(function (b) { b.style.background = b === tab ? "#17313a" : "#141a23"; });
        };
        tabs.appendChild(tab);
        var panel = document.createElement("div");
        panel.style.display = i ? "none" : "block";
        panels[name] = panel;
      });
      if (ctrls.length) body.appendChild(tabs);
      var settingsWrap = document.createElement("div");
      categories.forEach(function (n) { settingsWrap.appendChild(panels[n]); });
      if (ctrls.length) body.appendChild(settingsWrap);

      function categoryOf(el) {
        var t = (labelOf(el) + " " + (el.parentElement && el.parentElement.parentElement ? el.parentElement.parentElement.textContent : "")).toLowerCase();
        if (/sound|audio|ses|volume|ses seviyesi|müzik/.test(t)) return "Ses";
        if (/physics|fizik|gravity|yerçek|hız|speed|top|ball|çarp|sıkış|patla|ezme/.test(t)) return "Fizik";
        if (/color|colour|renk|tema|theme|arka plan|background|görün|kamera|camera|stil|style|efekt/.test(t)) return "Görünüm";
        if (/machine|makine|pres|platform|arena|hazne|kol|kanca|piston/.test(t)) return "Makine";
        return "Diğer";
      }

      ctrls.forEach(function (el) {
        var row = document.createElement("div");
        row.setAttribute("data-setting-category", categoryOf(el));
        row.style.cssText = "display:flex;align-items:center;gap:9px;padding:6px 0;" +
          "border-bottom:1px solid rgba(255,255,255,.05)";
        var lab = document.createElement("label");
        lab.textContent = labelOf(el).slice(0, 26);
        lab.style.cssText = "flex:0 0 92px;font-size:11px;color:#93a4b5";
        row.appendChild(lab);

        if (el.type === "range") {
          var r = document.createElement("input");
          r.type = "range"; r.min = el.min; r.max = el.max; r.step = el.step; r.value = el.value;
          r.style.cssText = "flex:1;accent-color:#7ef0ff;height:26px";
          var v = document.createElement("span");
          v.textContent = el.value;
          v.style.cssText = "flex:0 0 40px;text-align:right;font:700 10.5px ui-monospace,monospace;color:#7ef0ff";
          r.oninput = function () {
            v.textContent = r.value;
            el.value = r.value;
            fire(el, "input"); fire(el, "change");
          };
          row.appendChild(r); row.appendChild(v);
        } else if (el.tagName === "SELECT") {
          var s2 = document.createElement("select");
          s2.style.cssText = "flex:1;background:#141a23;color:#dfe9f2;border:1px solid rgba(255,255,255,.13);" +
            "border-radius:8px;padding:7px;font:600 11px ui-sans-serif;min-height:34px";
          [].slice.call(el.options).forEach(function (op) {
            var o2 = document.createElement("option");
            o2.value = op.value; o2.textContent = op.text;
            if (op.value === el.value) o2.selected = true;
            s2.appendChild(o2);
          });
          s2.onchange = function () { el.value = s2.value; fire(el, "change"); fire(el, "input"); };
          row.appendChild(s2);
        } else if (el.type === "checkbox") {
          var c = document.createElement("input");
          c.type = "checkbox"; c.checked = el.checked;
          c.style.cssText = "width:22px;height:22px;accent-color:#7ef0ff";
          c.onchange = function () { el.checked = c.checked; fire(el, "change"); };
          var spacer = document.createElement("div");
          spacer.style.flex = "1";
          row.appendChild(spacer); row.appendChild(c);
        } else {
          return;
        }
        panels[row.getAttribute("data-setting-category")].appendChild(row);
      });

      // 3) varsayılana dön
      var rb = document.createElement("button");
      rb.textContent = "↺ Bu oyunu varsayılana döndür";
      rb.style.cssText = "width:100%;margin-top:14px;border:1px solid rgba(255,138,61,.5);" +
        "background:rgba(255,138,61,.12);color:#ff8a3d;border-radius:10px;padding:13px;" +
        "font:800 11.5px ui-sans-serif;cursor:pointer";
      rb.onclick = function () { restoreDefaults(false); };
      body.appendChild(rb);

      sh.style.transform = "translateY(0)";
    }

    function start() {
      if (!MW) return;
      injectCSS();
      try { buildNav(); } catch (e) {}
      fixLayout();
      [300, 900, 1800, 3200, 5000].forEach(function (ms) {
        setTimeout(function () { try { buildNav(); fixLayout(); } catch (e) {} }, ms);
      });
      document.addEventListener("click", function () {
        setTimeout(function () { try { buildNav(); fixLayout(); } catch (e) {} }, 600);
      }, true);
      window.addEventListener("resize", function () { try { fixLayout(); } catch (e) {} });
      window.addEventListener("orientationchange", function () {
        setTimeout(function () { try { fixLayout(); buildNav(); } catch (e) {} }, 350);
      });
    }
    window.TRD.core.mobile = {
      nav: buildNav, sheet: openSheet, fix: fixLayout,
      set: function (on) { lsSet("trdasmr:mobil", on ? "1" : "0"); location.reload(); }
    };
    start();
  })();


  /* ======================================================================== */
  /* 6) AKICILIK — tüm oyunlarda tek yerden                                    */
  /* ======================================================================== */
  (function perf() {
    /* a) arka planda çalışmayı durdur: sekme/oyun görünmezken rAF boşa dönmesin */
    var hidden = false;
    function setHidden(v) {
      hidden = v;
      try { window.__TRD_HIDDEN = v; } catch (e) {}
      try { document.documentElement.style.setProperty("--trd-hidden", v ? "1" : "0"); } catch (e) {}
    }
    document.addEventListener("visibilitychange", function () { setHidden(document.hidden); });

    /* b) iframe içinde değilsek (kabuk) oyun iframe'i görünmüyorsa durdur */
    try {
      if (window.parent && window.parent !== window) {
        // kabuk bize "gizle" derse
        window.addEventListener("message", function (ev) {
          var d = ev.data || {};
          if (d && d.trdasmr === "visible") setHidden(!d.value);
        });
      }
    } catch (e) {}

    /* c) rAF'yi sar: gizliyken iş yapma, ayrıca FPS ölçümü yayınla */
    var raf = window.requestAnimationFrame.bind(window);
    var frames = 0, t0 = performance.now(), lowStreak = 0, dprLowered = false;
    window.requestAnimationFrame = function (cb) {
      return raf(function (t) {
        if (hidden) { return; }   // görünmezken hiç iş yapma
        frames++;
        var now = performance.now();
        if (now - t0 > 1000) {
          var fps = Math.round(frames * 1000 / (now - t0));
          frames = 0; t0 = now;
          if (fps < 40) lowStreak++; else lowStreak = 0;
          try { parent.postMessage({ trdasmr: "fps", fps: fps, game: GAME }, "*"); } catch (e) {}
          // 3 saniye üst üste düşükse çözünürlüğü düşür (tek sefer)
          if (lowStreak >= 3 && !dprLowered) {
            dprLowered = true;
            var st = document.getElementById("trdasmr-perf-css");
            if (!st) {
              st = document.createElement("style");
              st.id = "trdasmr-perf-css";
              st.textContent = "canvas{image-rendering:auto}";
              document.head.appendChild(st);
            }
            var cvs = document.querySelectorAll("canvas");
            for (var i = 0; i < cvs.length; i++) {
              var c = cvs[i];
              if (c.width > 900) { c.width = Math.round(c.width * 0.75); c.height = Math.round(c.height * 0.75); }
            }
          }
        }
        return cb(t);
      });
    };

    /* d) pahalı CSS'i kaldır: backdrop-filter, büyük blur, sürekli animasyon */
    function cheapCSS() {
      if (document.getElementById("trdasmr-perf-style")) return;
      var st = document.createElement("style");
      st.id = "trdasmr-perf-style";
      st.textContent = [
        "*,*::before,*::after{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}",
        "canvas{will-change:auto!important}",
        /* çok pahalı gölgeler */
        "*{text-shadow:none!important}",
        /* sürekli animasyonları yavaşlat (CPU yakmasın) */
        "@media (prefers-reduced-motion:reduce){*{animation-duration:.01ms!important;transition-duration:.01ms!important}}"
      ].join("\n");
      (document.head || document.documentElement).appendChild(st);
    }
    try { cheapCSS(); } catch (e) {}

    /* e) uzun görevleri böl: 50ms'den uzun işleri parçala */
    window.TRD.core.perf = {
      hidden: function () { return hidden; },
      cheap: cheapCSS
    };
  })();


  /* ======================================================================== */
  /* ======================================================================== */
  /* 7) AYAR MODU — oyunu panel olarak göster (?ayar=1)                          */
  /* ======================================================================== */
  (function settingsMode() {
    if (!/[?&]ayar=1/.test(location.search)) return;
    var st = document.createElement("style");
    st.id = "trdasmr-ayar-css";
    st.textContent = [
      "html,body{overflow-y:auto!important;overflow-x:hidden!important;height:auto!important}",
      "canvas{display:none!important}",
      "body{background:#0d0d15!important;padding:8px 2px 40px!important}",
      "header,footer,[class*=sticky]{position:static!important}",
      /* kayıt/kalite kontrollerini en üste çek */
      "body{padding-bottom:120px!important}"
    ].join("\n");
    document.documentElement.appendChild(st);
    addResetButton();
    function fit() {
      try {
        var vw = document.documentElement.clientWidth;
        var wide = document.querySelectorAll("div,section,main,aside");
        for (var i = 0; i < wide.length; i++) {
          var el = wide[i];
          if (el.closest && el.closest("[data-trdasmr-nav]")) continue;
          if (el.scrollWidth > vw + 2) { el.style.maxWidth = "100%"; el.style.overflowX = "auto"; }
        }
      } catch (e) {}
    }
    setTimeout(fit, 600); setTimeout(fit, 1800);
    try { parent.postMessage({ trdasmr: "ayarHazir", game: GAME }, "*"); } catch (e) {}
  })();

  /* ======================================================================== */
  /* 8) KAYIT — oyunun KENDİ kayıt düğmesi kullanılır                           */
  /*    Yeni bir kayıt motoru yok; alt menüdeki bir düğme oyunun kendi          */
  /*    kayıt düğmesine basar. Kalite (48 Mbps) 2. bölümde zaten zorlanıyor.   */
  /* ======================================================================== */
  (function recButton() {
    var REC = /(kaydet|kayıt|kaydi|record|rec\b|durdur|indir)/i;
    function score(b) {
      var t = (b.textContent || "") + " " + (b.getAttribute("title") || "") + " " + (b.getAttribute("aria-label") || "");
      if (!REC.test(t)) return 0;
      var s2 = 1;
      if (/video/i.test(t)) s2 += 2;
      if (/1080|kaydet/i.test(t)) s2 += 1;
      if (b.closest("[data-trdasmr-nav]")) return 0;
      var r; try { r = b.getBoundingClientRect(); } catch (e) { return 0; }
      if (r.width < 8 || r.height < 8) return 0;
      return s2;
    }
    function findRec() {
      var bs = document.querySelectorAll("button,[role=button]"), best = null, bs2 = 0;
      for (var i = 0; i < bs.length; i++) {
        var v = score(bs[i]);
        if (v > bs2) { bs2 = v; best = bs[i]; }
      }
      return best;
    }
    /* alt menü ve kabuk için: oyunun kendi kayıt düğmesi */
    function press() {
      var b = findRec();
      if (b) { try { b.click(); return true; } catch (e) {} }
      return fallback();          // düğme yoksa yedek motor
    }

    /* ---- yedek motor: sahnenin canvas'ından kaydet, patlamada kes, indir ---- */
    var fb = null, fbChunks = [], fbT0 = 0, fbMo = null, BREACH = /(BOOM|PATLADI|PATLAMA|ÇÖKTÜ|YIKILDI|CRASH|KRİTİK|BREACH)/i;
    function bigCanvas() {
      var cs = document.querySelectorAll("canvas"), best = null, a2 = -1;
      for (var i = 0; i < cs.length; i++) {
        var a = (cs[i].width || 0) * (cs[i].height || 0);
        if (a > a2) { a2 = a; best = cs[i]; }
      }
      return best;
    }
    function fallback() {
      if (fb) { try { fb.stop(); } catch (e) {} return true; }
      var c = bigCanvas();
      if (!c || !c.captureStream) { toast("Bu oyunda kayıt düğmesi yok"); return false; }
      var stream;
      try { stream = c.captureStream(60); } catch (e) { toast("Kayıt başlatılamadı"); return false; }
      var mime = "";
      ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp9", "video/webm"].forEach(function (m) {
        try { if (!mime && MediaRecorder.isTypeSupported(m)) mime = m; } catch (e) {}
      });
      var mr;
      try { mr = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: 48000000 }); }
      catch (e) { try { mr = new MediaRecorder(stream); } catch (e2) { toast("Kayıt desteklenmiyor"); return false; } }
      fbChunks = []; fbT0 = Date.now();
      mr.ondataavailable = function (e) { if (e.data && e.data.size) fbChunks.push(e.data); };
      mr.onstop = function () {
        var blob = new Blob(fbChunks, { type: (mr.mimeType || "video/webm").split(";")[0] });
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "trdasmr-" + GAME + "-" + Date.now() + ".webm";
        (document.body || document.documentElement).appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 8000);
        toast("Video indi · " + ((Date.now() - fbT0) / 1000).toFixed(1) + " sn");
        try { parent.postMessage({ trdasmr: "recStopped", game: GAME }, "*"); } catch (e) {}
        fb = null;
      };
      try { mr.start(500); } catch (e) { return false; }
      fb = { stop: function () { try { if (mr.state !== "inactive") mr.stop(); } catch (e) {} } };
      toast("Kayıt başladı · " + c.width + "×" + c.height + " · 48 Mbps");
      try { parent.postMessage({ trdasmr: "recStarted", game: GAME, fallback: true }, "*"); } catch (e) {}
      // patlamada kendiliğinden kes
      if (window.MutationObserver && !fbMo) {
        var last = 0;
        fbMo = new MutationObserver(function () {
          if (!fb) return;
          var now = Date.now();
          if (now - last < 250) return;
          last = now;
          var t = (document.body ? document.body.innerText : "").slice(0, 1600);
          if (BREACH.test(t)) { try { fbMo.disconnect(); } catch (e) {} fbMo = null; setTimeout(function () { if (fb) fb.stop(); }, 350); }
        });
        try { fbMo.observe(document.body, { childList: true, subtree: true, characterData: true }); } catch (e) {}
      }
      return true;
    }
    function token() {
      var b = findRec();
      if (!b) return "";
      return ((b.textContent || "").replace(/\s+/g, " ").trim()).slice(0, 22);
    }
    function recState() {
      // oyunun kendi kaydı çalışıyor mu? (düğme metni / kırmızı nokta)
      try {
        var b = findRec();
        if (!b) return "";
        return ((b.textContent || "").replace(/\s+/g, " ").trim()).slice(0, 24);
      } catch (e) { return ""; }
    }
    window.__TRD_REC = { find: findRec, press: press, token: token, state: recState };
    setInterval(function () {
      try { parent.postMessage({ trdasmr: "recState", game: GAME, label: recState(), live: !!(fb) }, "*"); } catch (e) {}
    }, 1500);
    /* geç render eden React oyunlarında düğme sonradan gelir */
    [800, 2000, 4000].forEach(function (t) {
      setTimeout(function () {
        try { parent.postMessage({ trdasmr: "recReady", game: GAME, label: token(), has: !!findRec() }, "*"); } catch (e) {}
      }, t);
    });
    window.addEventListener("message", function (ev) {
      var d = ev.data || {};
      if (d && d.trdasmr === "recPress") press();
    });
  })();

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
    recBtn: function () { return window.__TRD_REC ? window.__TRD_REC.find() : null; },
    recToken: function () { return window.__TRD_REC ? window.__TRD_REC.token() : ""; },
    pressRec: function () { return window.__TRD_REC ? window.__TRD_REC.press() : false; },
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
    else if (d.trdasmr === "mobile") { try { window.TRD.core.mobile.fix(); window.TRD.core.mobile.nav(); } catch (e) {} }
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
