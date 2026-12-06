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
    buildPicker();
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
        var bar = document.getElementById("mch"); if (bar) bar.remove();
        eng = null;
      }
    };
  }

  var currentMachine = "c-press";

  function newEngine() {
    eng = window.EzmeEngine.create({ w: W, h: H, seed: (Math.random() * 1e9) | 0, machine: currentMachine });
  }

  function buildPicker() {
    if (!window.EzmeMachines) return;
    var old = document.getElementById("mch");
    if (old) old.remove();
    var bar = document.createElement("div");
    bar.id = "mch";
    bar.style.cssText = "position:absolute;left:0;right:0;top:calc(env(safe-area-inset-top) + 58px);z-index:5;" +
      "display:flex;gap:7px;overflow-x:auto;padding:2px 14px 8px;scrollbar-width:none";
    window.EzmeMachines.ids.forEach(function (id) {
      var m = window.EzmeMachines.get(id);
      var b = document.createElement("button");
      b.textContent = m.name;
      b.dataset.id = id;
      b.style.cssText = "flex:0 0 auto;border:1px solid rgba(255,255,255,.16);background:rgba(12,12,20,.72);" +
        "backdrop-filter:blur(10px);color:#cfcfe2;border-radius:99px;padding:7px 12px;font:600 12px/1 inherit;" +
        "font-family:inherit;white-space:nowrap";
      if (id === currentMachine) { b.style.borderColor = "rgba(126,240,255,.6)"; b.style.color = "#7ef0ff"; }
      b.addEventListener("click", function () {
        currentMachine = id;
        newEngine();
        Array.prototype.forEach.call(bar.children, function (c) {
          var on = c.dataset.id === id;
          c.style.borderColor = on ? "rgba(126,240,255,.6)" : "rgba(255,255,255,.16)";
          c.style.color = on ? "#7ef0ff" : "#cfcfe2";
        });
      });
      bar.appendChild(b);
    });
    document.getElementById("app").appendChild(bar);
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

    // makine
    var mst = eng.machineState();
    ctx.save();
    ctx.shadowColor = "rgba(255,120,180,.45)"; ctx.shadowBlur = 18;
    (mst.parts || []).forEach(function (pt) {
      var g = pt.geom; if (!g) return;
      ctx.beginPath();
      if (g.kind === "c") ctx.arc(g.cx, g.cy, g.r, 0, 6.2832);
      else if (g.kind === "rr") {
        var x = g.cx - g.hw, y = g.cy - g.hh, w2 = g.hw * 2, h2 = g.hh * 2, rad = Math.min(g.r || 0, g.hw, g.hh);
        ctx.moveTo(x + rad, y);
        ctx.arcTo(x + w2, y, x + w2, y + h2, rad);
        ctx.arcTo(x + w2, y + h2, x, y + h2, rad);
        ctx.arcTo(x, y + h2, x, y, rad);
        ctx.arcTo(x, y, x + w2, y, rad);
        ctx.closePath();
      } else if (g.kind === "line") {
        ctx.lineWidth = g.w * 2; ctx.lineCap = "round";
        ctx.strokeStyle = mst.down ? "#ff5c8a" : "#b8b8d0";
        ctx.moveTo(g.x0, g.y0); ctx.lineTo(g.x1, g.y1); ctx.stroke();
        return;
      } else if (g.kind === "hook") {
        ctx.lineWidth = g.w * 2; ctx.lineCap = "round";
        ctx.strokeStyle = mst.down ? "#ff5c8a" : "#b8b8d0";
        ctx.moveTo(g.x0, g.y0); ctx.lineTo(g.x1, g.y1);
        ctx.lineTo(g.x1, g.y1 + (g.side || 1) * g.tip);
        ctx.stroke();
        return;
      }
      ctx.fillStyle = mst.down ? "#ff5c8a" : "#b8b8d0";
      ctx.fill();
    });
    ctx.restore();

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
