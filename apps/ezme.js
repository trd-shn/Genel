/* EZME — uygulama görünümü (motor: apps/ezme-engine.js)
   Kabuk sözleşmesi: init(container) -> {loop, start, destroy, pause, resume, reset} */
(function () {
  "use strict";

  var cv, ctx, W, H, dpr;
  var eng = null;
  var raf = 0, lastTs = 0, acc = 0;
  var RUN = 1 / 60;           // simülasyon adımı
  var playing = true;

  function init(container) {
    cv = document.getElementById("cv");
    ctx = cv.getContext("2d");
    resize();
    window.addEventListener("resize", resize);
    newEngine();
    return {
      loop: loop,
      start: function () { playing = true; lastTs = 0; },
      pause: function () { playing = false; },
      resume: function () { playing = true; lastTs = 0; },
      reset: function () { newEngine(); },
      destroy: function () {
        cancelAnimationFrame(raf); raf = 0;
        window.removeEventListener("resize", resize);
        eng = null;
      }
    };
  }

  function newEngine() {
    eng = window.EzmeEngine.create({ w: W, h: H, seed: (Math.random() * 1e9) | 0 });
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
    draw();
  }

  function draw() {
    var A = eng.arena(), P = eng.P, st = eng.stats();
    // arka plan
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#08080f"); g.addColorStop(1, "#05050a");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    // arena
    ctx.beginPath();
    ctx.arc(A.cx, A.cy, A.r, 0, 6.2832);
    ctx.strokeStyle = "rgba(126,240,255,.28)"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "rgba(12,14,26,.85)"; ctx.fill();

    // parçacıklar
    for (var i = 0; i < eng.parts.length; i++) {
      var p = eng.parts[i];
      var a = Math.max(0, p.life / p.max);
      ctx.fillStyle = "hsla(" + p.hue + ",92%,68%," + (a * 0.9) + ")";
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }

    // toplar
    for (i = 0; i < eng.balls.length; i++) {
      var b = eng.balls[i];
      if (!b.alive) continue;
      ctx.beginPath();
      ctx.fillStyle = "hsl(" + b.hue + ",88%,62%)";
      ctx.arc(b.x, b.y, b.r, 0, 6.2832);
      ctx.fill();
      // üst ışık
      ctx.beginPath();
      ctx.fillStyle = "rgba(255,255,255,.22)";
      ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.35, b.r * 0.38, 0, 6.2832);
      ctx.fill();
    }

    // pres bloğu
    var r = eng.pads()[0];
    ctx.save();
    ctx.shadowColor = "rgba(255,120,180,.55)"; ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.fillStyle = r.down ? "#ff5c8a" : "#b8b8d0";
    ctx.arc(r.x, r.y, r.r, 0, 6.2832);
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 2;
    ctx.arc(r.x, r.y, r.r * 0.62, 0, 6.2832); ctx.stroke();

    // HUD
    ctx.fillStyle = "rgba(255,255,255,.92)";
    ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.font = "800 " + Math.round(W * 0.075) + "px ui-sans-serif,system-ui,sans-serif";
    ctx.fillText(String(st.balls), W * 0.07, H * 0.075);
    ctx.font = "600 " + Math.round(W * 0.030) + "px ui-sans-serif,system-ui,sans-serif";
    ctx.fillStyle = "rgba(160,170,200,.8)";
    ctx.fillText("TOP", W * 0.07, H * 0.155);
    ctx.fillStyle = "rgba(255,255,255,.75)";
    ctx.font = "700 " + Math.round(W * 0.032) + "px ui-monospace,Menlo,monospace";
    ctx.fillText("EZİLEN " + st.crushed, W * 0.07, H * 0.195);
  }

  // kabuğa kayıt
  (window.APPS = window.APPS || []).push({
    id: "ezme", name: "Ezme", tag: "fizik simülasyonu", ready: true,
    icon: '<div style="position:relative;width:52%;height:52%">' +
          '<span style="position:absolute;left:0;top:0;width:100%;height:100%;border-radius:50%;border:2px solid rgba(126,240,255,.5)"></span>' +
          '<span style="position:absolute;left:50%;top:8%;width:34%;height:34%;margin-left:-17%;border-radius:50%;background:#ff5c8a;box-shadow:0 0 14px rgba(255,92,138,.8)"></span>' +
          '<span style="position:absolute;left:22%;bottom:12%;width:11px;height:11px;border-radius:50%;background:#7ef0ff"></span>' +
          '<span style="position:absolute;right:24%;bottom:20%;width:9px;height:9px;border-radius:50%;background:#b28cff"></span>' +
          '<span style="position:absolute;left:44%;bottom:14%;width:8px;height:8px;border-radius:50%;background:#8bffd0"></span>' +
          '</div>',
    init: init
  });
})();
