/* KRİSTAL — uygulama görünümü (motor: apps/kristal-engine.js)
   Referans görünüm: siyah zemin, metal perçinli halka, iki büyük dişli silindir
   (turuncu dişler), çokgen kristal taşlar, üstte soru + ortada dev sayaç.
   Kabuk sözleşmesi: init(container) -> {loop,start,pause,resume,reset,destroy} */
(function () {
  "use strict";

  var cv, ctx, W, H, dpr;
  var eng = null;
  var raf = 0, lastTs = 0, acc = 0;
  var RUN = 1 / 60;
  var playing = true;
  var frame = 0;

  var question = "Silindir <b>1.100</b> taşı parçalayabilir mi?";
  var tag = "@RainbowASMR001";

  function init(container) {
    cv = document.getElementById("cv");
    ctx = cv.getContext("2d");
    resize();
    window.addEventListener("resize", resize);
    newEngine();
    buildPanel();
    return {
      loop: loop,
      start: function () { playing = true; lastTs = 0; },
      pause: function () { playing = false; },
      resume: function () { playing = true; lastTs = 0; },
      reset: function () { newEngine(); },
      destroy: function () {
        cancelAnimationFrame(raf); raf = 0;
        window.removeEventListener("resize", resize);
        ["paneBtn", "pane"].forEach(function (id) {
          var el = document.getElementById(id); if (el) el.remove();
        });
        eng = null;
      }
    };
  }

  function newEngine() {
    eng = window.KristalEngine.create({ w: W, h: H, seed: 39162 });
    window.__eng = eng;
    frame = 0;
  }

  function resize() {
    if (!cv) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.clientWidth || 360; H = cv.clientHeight || 640;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (eng) eng.resize(W, H);
  }

  function loop(ts) {
    raf = requestAnimationFrame(loop);
    if (!eng) return;
    if (!lastTs) lastTs = ts;
    var dt = Math.min((ts - lastTs) / 1000, 0.1);
    lastTs = ts;
    if (playing) {
      acc += dt;
      var guard = 0;
      while (acc >= RUN && guard < 8) { eng.step(RUN); acc -= RUN; guard++; }
      if (guard === 8) acc = 0;
    }
    frame++;
    draw();
  }

  /* ---------------- ÇİZİM ---------------- */

  function polyPath(x, y, r, corners, rot, squashX, squashY) {
    ctx.beginPath();
    for (var i = 0; i < corners; i++) {
      var a = rot + (i / corners) * Math.PI * 2;
      var rad = r * (i % 2 === 0 ? 1 : 0.92);
      var px = x + Math.cos(a) * rad * squashX;
      var py = y + Math.sin(a) * rad * squashY;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawStone(s) {
    ctx.save();
    var sqx = 1, sqy = 1;
    var lit = s.lit;
    // gövde: çokgen, üst yüzey parlak (3B his)
    polyPath(s.x, s.y, s.r, s.corners, s.rot, sqx, sqy);
    var g = ctx.createLinearGradient(s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r);
    g.addColorStop(0, "hsl(" + s.hue + "," + s.sat + "%," + Math.min(92, lit + 26) + "%)");
    g.addColorStop(0.45, "hsl(" + s.hue + "," + s.sat + "%," + lit + "%)");
    g.addColorStop(1, "hsl(" + s.hue + "," + s.sat + "%," + Math.max(20, lit - 24) + "%)");
    ctx.fillStyle = g;
    ctx.shadowColor = "hsla(" + s.hue + ",95%,55%,.45)";
    ctx.shadowBlur = s.r * 1.1;
    ctx.fill();
    ctx.shadowBlur = 0;
    // üst parlaklık (kristal yüz)
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(s.x - s.r, s.y - s.r);
    ctx.lineTo(s.x + s.r * 0.2, s.y - s.r);
    ctx.lineTo(s.x - s.r * 0.3, s.y + s.r * 0.15);
    ctx.closePath();
    ctx.fillStyle = "rgba(255,255,255,.34)";
    ctx.fill();
    ctx.restore();
    // kenar
    polyPath(s.x, s.y, s.r, s.corners, s.rot, sqx, sqy);
    ctx.strokeStyle = "hsla(" + s.hue + ",100%,86%,.55)";
    ctx.lineWidth = Math.max(0.6, s.r * 0.10);
    ctx.stroke();
    ctx.restore();
  }

  function drawRoller(ro, tr, toothR) {
    // gövde: metal disk
    var g = ctx.createRadialGradient(ro.x - ro.r * 0.35, ro.y - ro.r * 0.4, ro.r * 0.08, ro.x, ro.y, ro.r);
    g.addColorStop(0, "#9aa3ad");
    g.addColorStop(0.55, "#6d747c");
    g.addColorStop(1, "#3a4046");
    ctx.beginPath(); ctx.arc(ro.x, ro.y, ro.r, 0, 6.2832);
    ctx.fillStyle = g; ctx.fill();
    ctx.beginPath(); ctx.arc(ro.x, ro.y, ro.r, 0, 6.2832);
    ctx.strokeStyle = "rgba(20,22,26,.9)"; ctx.lineWidth = Math.max(1, ro.r * 0.06); ctx.stroke();

    // dişler: turuncu çubuklar
    var nT = eng.P.teeth;
    for (var k = 0; k < nT; k++) {
      var a = ro.a + (k * Math.PI * 2) / nT;
      var x0 = ro.x + Math.cos(a) * ro.r * 0.94;
      var y0 = ro.y + Math.sin(a) * ro.r * 0.94;
      var x1 = ro.x + Math.cos(a) * (ro.r + toothR * 1.5);
      var y1 = ro.y + Math.sin(a) * (ro.r + toothR * 1.5);
      ctx.beginPath();
      ctx.lineWidth = toothR * 1.15;
      ctx.lineCap = "round";
      ctx.strokeStyle = "#e8863c";
      ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.beginPath();
      ctx.lineWidth = toothR * 0.5;
      ctx.strokeStyle = "rgba(255,205,140,.75)";
      ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }

    // iç halkalar + göbek
    ctx.beginPath(); ctx.arc(ro.x, ro.y, ro.r * 0.70, 0, 6.2832);
    ctx.strokeStyle = "rgba(255,140,60,.85)"; ctx.lineWidth = Math.max(1.2, ro.r * 0.10); ctx.stroke();
    ctx.beginPath(); ctx.arc(ro.x, ro.y, ro.r * 0.52, 0, 6.2832);
    ctx.fillStyle = "rgba(25,28,32,.55)"; ctx.fill();
    ctx.beginPath(); ctx.arc(ro.x, ro.y, ro.r * 0.30, 0, 6.2832);
    var hg = ctx.createRadialGradient(ro.x - ro.r * 0.1, ro.y - ro.r * 0.1, 1, ro.x, ro.y, ro.r * 0.30);
    hg.addColorStop(0, "#ffb066"); hg.addColorStop(1, "#c25c1e");
    ctx.fillStyle = hg; ctx.fill();
    ctx.beginPath(); ctx.arc(ro.x, ro.y, ro.r * 0.12, 0, 6.2832);
    ctx.fillStyle = "#2a1a10"; ctx.fill();
    // perçinler
    for (var p = 0; p < 8; p++) {
      var pa = ro.a * 0.5 + (p * Math.PI * 2) / 8;
      var px = ro.x + Math.cos(pa) * ro.r * 0.80;
      var py = ro.y + Math.sin(pa) * ro.r * 0.80;
      ctx.beginPath(); ctx.arc(px, py, Math.max(1, ro.r * 0.045), 0, 6.2832);
      ctx.fillStyle = "rgba(230,235,240,.55)"; ctx.fill();
    }
  }

  /* Λ huni: iki silindirin üstünde ters V */
  function drawFunnel(ms, A) {
    var r0 = ms.rollers[0], r1 = ms.rollers[1];
    var topY = A.cy - A.r * 0.66;
    var botY = r0.y - r0.r * 0.62;
    var halfTop = A.r * 0.60;
    var halfBot = (r1.x - r0.x) * 0.5;
    var wall = Math.max(6, A.r * 0.075);

    for (var side = -1; side <= 1; side += 2) {
      var x0 = A.cx + side * halfTop, y0 = topY;
      var x1 = A.cx + side * halfBot, y1 = botY;
      var ang = Math.atan2(y1 - y0, x1 - x0);
      var len = Math.hypot(x1 - x0, y1 - y0);
      ctx.save();
      ctx.translate(x0, y0);
      ctx.rotate(ang);
      // gövde
      var fg = ctx.createLinearGradient(0, -wall / 2, 0, wall / 2);
      fg.addColorStop(0, "#555c64");
      fg.addColorStop(0.45, "#2c3238");
      fg.addColorStop(1, "#14181c");
      ctx.fillStyle = fg;
      ctx.fillRect(0, -wall / 2, len, wall);
      // tehlike şeritleri (turuncu-siyah çapraz)
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, -wall / 2, len, wall);
      ctx.clip();
      var step = wall * 1.35;
      for (var xx = -step; xx < len + step; xx += step) {
        ctx.beginPath();
        ctx.moveTo(xx, wall / 2);
        ctx.lineTo(xx + wall * 0.55, -wall / 2);
        ctx.lineTo(xx + wall * 1.05, -wall / 2);
        ctx.lineTo(xx + wall * 0.5, wall / 2);
        ctx.closePath();
        ctx.fillStyle = (side > 0) ? "rgba(232,134,60,.95)" : "rgba(232,134,60,.85)";
        ctx.fill();
      }
      ctx.restore();
      // kenar çizgileri
      ctx.strokeStyle = "rgba(0,0,0,.75)";
      ctx.lineWidth = Math.max(1, wall * 0.09);
      ctx.beginPath(); ctx.moveTo(0, -wall / 2); ctx.lineTo(len, -wall / 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, wall / 2); ctx.lineTo(len, wall / 2); ctx.stroke();
      ctx.restore();
    }
  }

  function drawRing(A, pr) {
    var ringW = A.r - pr;
    var broken = eng.ringBroken();
    // zemin
    var ag = ctx.createRadialGradient(A.cx, A.cy - A.r * 0.3, A.r * 0.05, A.cx, A.cy, pr);
    ag.addColorStop(0, "rgba(40,28,20,.92)");
    ag.addColorStop(0.6, "rgba(20,14,10,.95)");
    ag.addColorStop(1, "rgba(8,6,5,1)");
    ctx.beginPath(); ctx.arc(A.cx, A.cy, pr, 0, 6.2832);
    ctx.fillStyle = ag; ctx.fill();

    if (broken) return;   // halka kırıldı → çizilmez

    // metal çember
    var mid = pr + ringW * 0.5;
    var metal = ctx.createConicGradient ? ctx.createConicGradient(0.6, A.cx, A.cy) : null;
    if (metal) {
      metal.addColorStop(0.00, "#575d64");
      metal.addColorStop(0.15, "#aeb5bd");
      metal.addColorStop(0.30, "#646b72");
      metal.addColorStop(0.45, "#c2c9d1");
      metal.addColorStop(0.60, "#525860");
      metal.addColorStop(0.75, "#9ba2aa");
      metal.addColorStop(0.90, "#6a7178");
      metal.addColorStop(1.00, "#575d64");
      ctx.beginPath(); ctx.arc(A.cx, A.cy, mid, 0, 6.2832);
      ctx.lineWidth = ringW; ctx.strokeStyle = metal; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(A.cx, A.cy, A.r, 0, 6.2832);
    ctx.lineWidth = Math.max(1, A.r * 0.010); ctx.strokeStyle = "rgba(0,0,0,.85)"; ctx.stroke();
    ctx.beginPath(); ctx.arc(A.cx, A.cy, pr, 0, 6.2832);
    ctx.lineWidth = Math.max(1, A.r * 0.006); ctx.strokeStyle = "rgba(255,246,232,.22)"; ctx.stroke();

    // perçinler
    var n = Math.max(20, Math.round(A.r / 8));
    for (var i = 0; i < n; i++) {
      var a = (i / n) * 6.2832;
      var rx = A.cx + Math.cos(a) * mid;
      var ry = A.cy + Math.sin(a) * mid;
      var rr = Math.max(1.6, ringW * 0.17);
      ctx.beginPath(); ctx.arc(rx, ry, rr, 0, 6.2832);
      ctx.fillStyle = "#f0f3f6"; ctx.fill();
      ctx.beginPath(); ctx.arc(rx, ry, rr * 0.55, 0, 6.2832);
      ctx.fillStyle = "rgba(110,118,126,.75)"; ctx.fill();
    }

    // doluluk göstergesi: çemberin ÜZERİNDE dolan turuncu enerji yayı
    var fill = eng.ringFill();
    if (fill > 0.02) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(A.cx, A.cy, mid, -Math.PI / 2, -Math.PI / 2 + fill * 6.2832);
      ctx.lineWidth = ringW * 0.42;
      ctx.lineCap = "butt";
      ctx.strokeStyle = "rgba(255,132,44," + (0.30 + fill * 0.45) + ")";
      ctx.shadowColor = "rgba(255,132,44,.9)";
      ctx.shadowBlur = 16 * fill + 4;
      ctx.stroke();
      ctx.restore();
    }
  }

  function draw() {
    var A = eng.arena(), pr = eng.playR(), st = eng.stats();
    var ms = eng.machineState();
    var i;

    // zemin
    ctx.fillStyle = "#0a0806";
    ctx.fillRect(0, 0, W, H);
    var vg = ctx.createRadialGradient(W / 2, H * 0.45, A.r * 0.2, W / 2, H * 0.45, A.r * 2.2);
    vg.addColorStop(0, "rgba(70,42,16,.34)");
    vg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

    drawRing(A, pr);

    // halka kırıldıysa: cam parçaları
    for (i = 0; i < eng.shards.length; i++) {
      var sh = eng.shards[i];
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.rot);
      var al = Math.min(1, sh.life / 0.5);
      ctx.fillStyle = "rgba(196,214,232," + (al * 0.75) + ")";
      ctx.fillRect(-sh.w / 2, -sh.h / 2, sh.w, sh.h);
      ctx.strokeStyle = "rgba(255,255,255," + (al * 0.8) + ")";
      ctx.lineWidth = 1;
      ctx.strokeRect(-sh.w / 2, -sh.h / 2, sh.w, sh.h);
      ctx.restore();
    }

    // taşlar
    for (i = 0; i < eng.stones.length; i++) {
      var s = eng.stones[i];
      if (!s.alive) continue;
      drawStone(s);
    }

    // Λ huni + tehlike şeritleri
    if (!eng.ringBroken()) drawFunnel(ms, A);

    // silindirler (taşların üstünde: taşlar dişlilerin altından geçiyor gibi)
    for (i = 0; i < ms.rollers.length; i++) drawRoller(ms.rollers[i], ms.tr, ms.tr);

    // ezme parlaması (beyaz çarpma halkası)
    for (i = 0; i < eng.fx.length; i++) {
      var f = eng.fx[i];
      var fa = Math.max(0, f.life / f.max);
      ctx.save();
      ctx.globalAlpha = fa * 0.9;
      ctx.strokeStyle = "rgba(255,255,255,.95)";
      ctx.lineWidth = Math.max(1.5, f.r * 0.28 * fa);
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r * (1.5 + (1 - fa) * 2.6), 0, 6.2832);
      ctx.stroke();
      ctx.restore();
    }

    // kıvılcımlar
    for (i = 0; i < eng.particles.length; i++) {
      var p = eng.particles[i];
      var a2 = Math.max(0, p.life / p.max);
      ctx.beginPath();
      ctx.fillStyle = "hsla(" + p.hue + ",100%," + (72 + a2 * 16) + "%," + a2 + ")";
      ctx.arc(p.x, p.y, p.r * (0.5 + a2), 0, 6.2832); ctx.fill();
    }

    // ÜST: soru
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    // iki renkli metin: gövde beyaz, sayı turuncu — ekrana sığdır
    var parts = question.split("<b>");
    var segL = parts[0];
    var segM = parts[1] ? parts[1].split("</b>")[0] : "";
    var segR = parts[1] ? parts[1].split("</b>")[1] : "";
    var maxW = W * 0.92;
    var fs = Math.round(W * 0.052);
    var fontOf = function (f) { return "800 " + f + "px ui-sans-serif,system-ui,-apple-system,sans-serif"; };
    ctx.font = fontOf(fs);
    var total = ctx.measureText(segL).width + ctx.measureText(segM).width + ctx.measureText(segR).width;
    if (total > maxW) { fs = Math.max(10, Math.floor(fs * maxW / total)); ctx.font = fontOf(fs); }
    var wL = ctx.measureText(segL).width, wM = ctx.measureText(segM).width, wR = ctx.measureText(segR).width;
    var qx = (W - (wL + wM + wR)) / 2;
    var qy = H * 0.062;
    ctx.textAlign = "left";
    ctx.fillStyle = "#f2ece4"; ctx.fillText(segL, qx, qy);
    ctx.fillStyle = "#ff8a3d"; ctx.fillText(segM, qx + wL, qy);
    ctx.fillStyle = "#f2ece4"; ctx.fillText(segR, qx + wL + wM, qy);
    ctx.textAlign = "center";

    // ORTA-ALT: dev sayaç (halkanın gövdesinin üstünde, taşların altında durur)
    var count = st.stones;
    var cfs = Math.round(W * 0.175);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 " + cfs + "px ui-sans-serif,system-ui,-apple-system,sans-serif";
    var cy2 = H * 0.755;
    var warm = Math.min(1, count / 600);
    ctx.save();
    // okunurluk için koyu disk
    var dg = ctx.createRadialGradient(W / 2, cy2, cfs * 0.1, W / 2, cy2, cfs * 1.15);
    dg.addColorStop(0, "rgba(4,3,2,.82)");
    dg.addColorStop(1, "rgba(4,3,2,0)");
    ctx.fillStyle = dg;
    ctx.beginPath(); ctx.ellipse(W / 2, cy2, cfs * 1.25, cfs * 0.85, 0, 0, 6.2832); ctx.fill();
    var cg = ctx.createLinearGradient(0, cy2 - cfs * 0.5, 0, cy2 + cfs * 0.5);
    cg.addColorStop(0, "hsl(" + (34 + warm * 12) + ",100%,90%)");
    cg.addColorStop(1, "hsl(" + (26 + warm * 8) + ",96%," + (58 + warm * 8) + "%)");
    ctx.fillStyle = cg;
    ctx.shadowColor = "rgba(255,140,60," + (0.30 + warm * 0.45) + ")";
    ctx.shadowBlur = 22 * warm + 6;
    ctx.fillText(String(count), W / 2, cy2);
    ctx.restore();
    ctx.textBaseline = "top";

    // alt: etiket
    ctx.textAlign = "center";
    ctx.font = "600 " + Math.round(W * 0.030) + "px ui-sans-serif,system-ui,sans-serif";
    ctx.fillStyle = "rgba(255,255,255,.42)";
    ctx.fillText(tag, W / 2, H * 0.90);
  }

  /* ---------------- AYAR PANELİ ---------------- */
  function buildPanel() {
    var old = document.getElementById("pane"); if (old) old.remove();
    var oldBtn = document.getElementById("paneBtn"); if (oldBtn) oldBtn.remove();

    var btn = document.createElement("button");
    btn.id = "paneBtn";
    btn.textContent = "⚙";
    btn.style.cssText = "position:absolute;right:14px;bottom:calc(env(safe-area-inset-bottom) + 66px);z-index:8;" +
      "width:42px;height:42px;border:1px solid rgba(255,150,60,.35);border-radius:50%;" +
      "background:rgba(20,14,10,.9);color:#ffb066;font-size:17px;backdrop-filter:blur(10px)";

    var pane = document.createElement("div");
    pane.id = "pane";
    pane.style.cssText = "position:absolute;left:0;right:0;bottom:0;z-index:9;display:none;" +
      "background:rgba(12,10,8,.97);backdrop-filter:blur(16px);border-top:1px solid rgba(255,150,60,.22);" +
      "border-radius:18px 18px 0 0;padding:14px 16px calc(env(safe-area-inset-bottom) + 18px);" +
      "max-height:70%;overflow-y:auto;font-family:inherit";

    function row(label, control) {
      var r = document.createElement("div");
      r.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 0;" +
        "border-bottom:1px solid rgba(255,255,255,.06)";
      var l = document.createElement("div");
      l.textContent = label;
      l.style.cssText = "font-size:13px;color:#a8a29a;flex:0 0 auto";
      r.appendChild(l); r.appendChild(control());
      pane.appendChild(r);
    }
    function slider(key, min, max, step, fmt) {
      return function () {
        var wrap = document.createElement("div");
        wrap.style.cssText = "display:flex;align-items:center;gap:9px;flex:1;justify-content:flex-end";
        var val = document.createElement("span");
        val.textContent = fmt(eng.P[key]);
        val.style.cssText = "font:600 12px ui-monospace,monospace;color:#ffb066;min-width:48px;text-align:right";
        var inp = document.createElement("input");
        inp.type = "range"; inp.min = min; inp.max = max; inp.step = step; inp.value = eng.P[key];
        inp.style.cssText = "width:116px;accent-color:#ff8a3d";
        inp.addEventListener("input", function () {
          var v = parseFloat(inp.value); eng.P[key] = v; val.textContent = fmt(v);
        });
        wrap.appendChild(inp); wrap.appendChild(val);
        return wrap;
      };
    }
    function chips(key, opts) {
      return function () {
        var wrap = document.createElement("div");
        wrap.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end";
        opts.forEach(function (o) {
          var b = document.createElement("button");
          b.textContent = o.label;
          b.style.cssText = "border:1px solid " + (eng.P[key] === o.v ? "rgba(255,150,60,.7)" : "rgba(255,255,255,.14)") + ";" +
            "background:" + (eng.P[key] === o.v ? "rgba(255,140,60,.16)" : "transparent") + ";" +
            "color:" + (eng.P[key] === o.v ? "#ffb066" : "#8f8b86") + ";" +
            "border-radius:99px;padding:6px 11px;font-family:inherit;font-size:11.5px;font-weight:600;line-height:1";
          b.addEventListener("click", function () { eng.P[key] = o.v; buildPanel(); openPane(true); });
          wrap.appendChild(b);
        });
        return wrap;
      };
    }

    var h = document.createElement("div");
    h.textContent = "AYARLAR";
    h.style.cssText = "font:800 12px ui-monospace,monospace;letter-spacing:.14em;color:#6b655e;margin-bottom:6px";
    pane.appendChild(h);

    row("Her ezilmede", chips("splitInto", [{ v: 2, label: "2 taş" }, { v: 3, label: "3 taş" }, { v: 4, label: "4 taş" }]));
    row("Taş boyutu", slider("stoneR", 0.014, 0.045, 0.001, function (v) { return Math.round(v * 1000) / 10 + ""; }));
    row("Yerçekimi", slider("gravity", 0, 3200, 100, function (v) { return Math.round(v); }));
    row("Silindir hızı", slider("spin", 0.2, 3.0, 0.05, function (v) { return v.toFixed(2) + "x"; }));
    row("Zıplama", slider("restitution", 0.05, 0.8, 0.05, function (v) { return v.toFixed(2); }));

    var foot = document.createElement("div");
    foot.style.cssText = "display:flex;gap:8px;margin-top:14px";
    var rst = document.createElement("button");
    rst.textContent = "Sıfırla";
    rst.style.cssText = "flex:1;border:1px solid rgba(255,255,255,.15);background:transparent;color:#ccc;" +
      "border-radius:11px;padding:11px;font-family:inherit;font-size:13px;font-weight:600";
    rst.addEventListener("click", function () { newEngine(); openPane(false); });
    var close = document.createElement("button");
    close.textContent = "Kapat";
    close.style.cssText = "flex:1;border:1px solid rgba(255,150,60,.45);background:rgba(255,140,60,.16);color:#ffb066;" +
      "border-radius:11px;padding:11px;font-family:inherit;font-size:13px;font-weight:700";
    close.addEventListener("click", function () { openPane(false); });
    foot.appendChild(rst); foot.appendChild(close);
    pane.appendChild(foot);

    function openPane(on) {
      pane.style.display = on ? "block" : "none";
      btn.style.display = on ? "none" : "block";
    }
    btn.addEventListener("click", function () { openPane(true); });

    var host = document.getElementById("app");
    host.appendChild(btn); host.appendChild(pane);
  }

  (window.APPS = window.APPS || []).push({
    id: "ezme", name: "Kristal", tag: "ezme simülasyonu", ready: true,
    icon: '<div style="position:relative;width:60%;height:60%">' +
          '<span style="position:absolute;inset:0;border-radius:50%;border:2px solid rgba(210,220,232,.75)"></span>' +
          '<span style="position:absolute;left:14%;top:52%;width:32%;height:32%;border-radius:50%;background:radial-gradient(circle at 35% 35%,#9aa6b0,#3c434a)"></span>' +
          '<span style="position:absolute;right:14%;top:52%;width:32%;height:32%;border-radius:50%;background:radial-gradient(circle at 35% 35%,#9aa6b0,#3c434a)"></span>' +
          '<span style="position:absolute;left:44%;top:22%;width:11%;height:11%;background:#ffd166;transform:rotate(20deg)"></span>' +
          '<span style="position:absolute;left:58%;top:12%;width:9%;height:9%;background:#ff6b6b;transform:rotate(-15deg)"></span>' +
          '</div>',
    init: init
  });
})();
