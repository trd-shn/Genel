/* EZME — uygulama görünümü (motor: apps/ezme-engine.js)
   Görsel hedef: siyah zemin + ince beyaz arena halkası + gri kavisli makine +
   küçük canlı neon toplar + ezilme anında yassılma/patlama kıvılcımları.
   Kabuk sözleşmesi: init(container) -> {loop,start,pause,resume,reset,destroy} */
(function () {
  "use strict";

  var cv, ctx, W, H, dpr;
  var eng = null;
  var raf = 0, lastTs = 0, acc = 0;
  var RUN = 1 / 60;
  var playing = true;
  var sparks = [];          // görünüme ait kıvılcımlar
  var flashes = [];         // ezilme anı halkaları
  var ghosts = [];          // arka plandaki bulanık dev toplar

  function init(container) {
    cv = document.getElementById("cv");
    ctx = cv.getContext("2d");
    buildPicker();
    resize();
    window.addEventListener("resize", resize);
    newEngine();
    buildPanel();          // motor hazır OLMADAN kurulmaz (eng null hatası)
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
        var pb = document.getElementById("paneBtn"); if (pb) pb.remove();
        var pn = document.getElementById("pane"); if (pn) pn.remove();
        eng = null; sparks.length = 0; flashes.length = 0;
      }
    };
  }

  var currentMachine = (window && window.__startMachine) || "c-press";

  function newEngine() {
    eng = window.EzmeEngine.create({ w: W, h: H, seed: (Math.random() * 1e9) | 0, machine: currentMachine });
    window.__eng = eng;
    sparks.length = 0; flashes.length = 0;
    makeGhosts();
  }

  /* arka planda çok bulanık dev toplar — derinlik hissi */
  function makeGhosts() {
    ghosts.length = 0;
    var hues = [190, 285, 330, 45];
    for (var i = 0; i < 4; i++) {
      ghosts.push({
        x: Math.random() * W, y: Math.random() * H,
        r: Math.min(W, H) * (0.22 + Math.random() * 0.28),
        hue: hues[i], a: 0.10 + Math.random() * 0.06
      });
    }
  }

  /* ------------------- AYAR PANELİ ------------------- */
  function buildPanel() {
    var old = document.getElementById("pane"); if (old) old.remove();
    var btn = document.createElement("button");
    btn.id = "paneBtn";
    btn.textContent = "⚙";
    btn.style.cssText = "position:absolute;right:14px;bottom:calc(env(safe-area-inset-bottom) + 14px);z-index:8;" +
      "width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.18);" +
      "background:rgba(14,13,16,.9);color:#eee;font-size:18px;line-height:1;backdrop-filter:blur(10px)";

    var pane = document.createElement("div");
    pane.id = "pane";
    pane.style.cssText = "position:absolute;left:0;right:0;bottom:0;z-index:9;display:none;" +
      "background:rgba(10,10,13,.96);backdrop-filter:blur(16px);border-top:1px solid rgba(255,255,255,.12);" +
      "border-radius:18px 18px 0 0;padding:14px 16px calc(env(safe-area-inset-bottom) + 18px);" +
      "max-height:72%;overflow-y:auto;font-family:inherit";

    function row(label, control) {
      var r = document.createElement("div");
      r.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 0;" +
        "border-bottom:1px solid rgba(255,255,255,.06)";
      var l = document.createElement("div");
      l.textContent = label;
      l.style.cssText = "font-size:13px;color:#b9b6bf;flex:0 0 auto";
      r.appendChild(l); r.appendChild(control());
      pane.appendChild(r);
      return r;
    }

    function slider(key, min, max, step, fmt) {
      return function () {
        var wrap = document.createElement("div");
        wrap.style.cssText = "display:flex;align-items:center;gap:9px;flex:1;justify-content:flex-end";
        var val = document.createElement("span");
        val.textContent = fmt(eng.P[key]);
        val.style.cssText = "font:600 12px ui-monospace,monospace;color:#f0d9a8;min-width:46px;text-align:right";
        var inp = document.createElement("input");
        inp.type = "range"; inp.min = min; inp.max = max; inp.step = step; inp.value = eng.P[key];
        inp.style.cssText = "width:118px;accent-color:#e8b464";
        inp.addEventListener("input", function () {
          var v = parseFloat(inp.value);
          if (key === "ballR") { eng.P.ballR = v; val.textContent = fmt(v); }
          else if (key === "gravity") { eng.P.gravityY = v; val.textContent = fmt(v); }
          else { eng.P[key] = v; val.textContent = fmt(v); }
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
          b.style.cssText = "border:1px solid rgba(255,255,255,.15);background:transparent;color:#9d9aa6;" +
            "border-radius:99px;padding:6px 11px;font-family:inherit;font-size:11.5px;font-weight:600;line-height:1";
          if (eng.P[key] === o.v) { b.style.borderColor = "#e8b464"; b.style.color = "#f0d9a8"; b.style.background = "rgba(232,180,100,.12)"; }
          b.addEventListener("click", function () {
            if (key === "ballR") eng.P.ballR = o.v;
            else if (key === "gravity") eng.P.gravityY = o.v;
            else if (key === "startBalls") { eng.P.startBalls = o.v; eng.reset((Math.random() * 1e9) | 0); }
            else eng.P[key] = o.v;
            buildPanel(); openPane(true);
          });
          wrap.appendChild(b);
        });
        return wrap;
      };
    }

    var h = document.createElement("div");
    h.textContent = "AYARLAR";
    h.style.cssText = "font:800 12px ui-monospace,monospace;letter-spacing:.14em;color:#6f6c78;margin-bottom:6px";
    pane.appendChild(h);

    row("Her ezilmede", chips("spawnPerCrush", [{ v: 2, label: "2 top" }, { v: 3, label: "3 top" }, { v: 4, label: "4 top" }]));
    row("Top boyutu", slider("ballR", 3, 14, 0.5, function (v) { return Math.round(v) + "px"; }));
    row("Yerçekimi", slider("gravityY", 0, 1250, 50, function (v) { return Math.round(v); }));
    row("Zıplama", slider("restitution", 0.1, 0.95, 0.05, function (v) { return v.toFixed(2); }));
    row("Makine hızı", slider("pressSpeed", 0.06, 0.6, 0.02, function (v) { return (v / 0.22).toFixed(2) + "x"; }));
    row("Top stili", chips("ballStyle", [{ v: "glossy", label: "Parlak" }, { v: "flat", label: "Düz" }, { v: "neon", label: "Neon" }]));
    row("Top sayısı", chips("startBalls", [{ v: 24, label: "24" }, { v: 40, label: "40" }, { v: 70, label: "70" }]));

    // kapat / sıfırla
    var foot = document.createElement("div");
    foot.style.cssText = "display:flex;gap:8px;margin-top:14px";
    var rst = document.createElement("button");
    rst.textContent = "Sıfırla";
    rst.style.cssText = "flex:1;border:1px solid rgba(255,255,255,.15);background:transparent;color:#ccc;" +
      "border-radius:11px;padding:11px;font-family:inherit;font-size:13px;font-weight:600";
    rst.addEventListener("click", function () { newEngine(); openPane(false); });
    var close = document.createElement("button");
    close.textContent = "Kapat";
    close.style.cssText = "flex:1;border:1px solid rgba(232,180,100,.4);background:rgba(232,180,100,.14);color:#f0d9a8;" +
      "border-radius:11px;padding:11px;font-family:inherit;font-size:13px;font-weight:700";
    close.addEventListener("click", function () { openPane(false); });
    foot.appendChild(rst); foot.appendChild(close);
    pane.appendChild(foot);

    function openPane(on) {
      pane.style.display = on ? "block" : "none";
      btn.style.display = on ? "none" : "flex";
      btn.style.alignItems = "center"; btn.style.justifyContent = "center";
    }
    btn.addEventListener("click", function () { openPane(true); });

    var host = document.getElementById("app");
    host.appendChild(btn); host.appendChild(pane);
  }

  function buildPicker() {
    if (!window.EzmeMachines) return;
    var old = document.getElementById("mch");
    if (old) old.remove();
    var bar = document.createElement("div");
    bar.id = "mch";
    bar.style.cssText = "position:absolute;left:0;right:0;bottom:calc(env(safe-area-inset-bottom) + 14px);z-index:6;" +
      "display:flex;gap:7px;overflow-x:auto;padding:6px 14px;scrollbar-width:none";
    window.EzmeMachines.ids.forEach(function (id) {
      var m = window.EzmeMachines.get(id);
      var b = document.createElement("button");
      b.textContent = m.name;
      b.dataset.id = id;
      b.style.cssText = "flex:0 0 auto;border:1px solid rgba(255,255,255,.14);background:rgba(10,10,16,.82);" +
        "backdrop-filter:blur(12px);color:#9a9ab0;border-radius:99px;padding:8px 13px;" +
        "font-family:inherit;font-size:12px;font-weight:600;line-height:1;white-space:nowrap;transition:.16s";
      if (id === currentMachine) { b.style.borderColor = "rgba(255,255,255,.6)"; b.style.color = "#fff"; }
      b.addEventListener("click", function () {
        currentMachine = id;
        newEngine();
        Array.prototype.forEach.call(bar.children, function (c) {
          var on = c.dataset.id === id;
          c.style.borderColor = on ? "rgba(255,255,255,.6)" : "rgba(255,255,255,.14)";
          c.style.color = on ? "#fff" : "#9a9ab0";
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
    if (eng) { eng.resize(W, H); makeGhosts(); }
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
    drainEvents();
    updateFx(dt);
    draw();
  }

  /* motordan gelen ezilme olayları → kıvılcım + parlama halkası */
  function drainEvents() {
    var ev = eng.events;
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i];
      if (e.type !== "crush") continue;
      var n = 5 + ((Math.random() * 3) | 0);
      for (var j = 0; j < n; j++) {
        var a = Math.random() * 6.2832, s = 70 + Math.random() * 210;
        sparks.push({ x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
                      life: 0.30 + Math.random() * 0.22, max: 0.52,
                      hue: (e.hue + (Math.random() * 50 - 25) + 360) % 360, r: 1.2 + Math.random() * 1.5 });
      }
      flashes.push({ x: e.x, y: e.y, r: eng.ballRadius() * 0.8, life: 0.34, max: 0.34, hue: e.hue });
    }
    ev.length = 0;
    if (sparks.length > 260) sparks.splice(0, sparks.length - 260);
    if (flashes.length > 60) flashes.splice(0, flashes.length - 60);
  }

  function updateFx(dt) {
    var i;
    for (i = sparks.length - 1; i >= 0; i--) {
      var s = sparks[i];
      s.life -= dt;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      s.x += s.vx * dt; s.y += s.vy * dt;
      s.vx *= 0.965; s.vy *= 0.965;
    }
    for (i = flashes.length - 1; i >= 0; i--) {
      flashes[i].life -= dt;
      if (flashes[i].life <= 0) flashes.splice(i, 1);
    }
    for (i = 0; i < ghosts.length; i++) {
      ghosts[i].x += Math.sin(performance.now() / 9000 + i) * 0.12;
      ghosts[i].y += Math.cos(performance.now() / 11000 + i * 2) * 0.12;
    }
  }

  function roundRectPath(g) {
    var x = g.cx - g.hw, y = g.cy - g.hh, w2 = g.hw * 2, h2 = g.hh * 2;
    var rad = Math.min(g.r || 0, g.hw, g.hh);
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w2, y, x + w2, y + h2, rad);
    ctx.arcTo(x + w2, y + h2, x, y + h2, rad);
    ctx.arcTo(x, y + h2, x, y, rad);
    ctx.arcTo(x, y, x + w2, y, rad);
    ctx.closePath();
  }

  function draw() {
    var A = eng.arena(), st = eng.stats(), i;

    // 1) zemin: derin siyah + sıcak vinyet
    ctx.fillStyle = "#07070a";
    ctx.fillRect(0, 0, W, H);
    var vg = ctx.createRadialGradient(W / 2, H * 0.48, A.r * 0.2, W / 2, H * 0.48, A.r * 2.1);
    vg.addColorStop(0, "rgba(60,38,14,.30)");
    vg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

    // 2) arka plandaki bulanık dev toplar
    for (i = 0; i < ghosts.length; i++) {
      var gh = ghosts[i];
      var rg = ctx.createRadialGradient(gh.x, gh.y, gh.r * 0.1, gh.x, gh.y, gh.r);
      rg.addColorStop(0, "hsla(" + gh.hue + ",70%,42%," + gh.a + ")");
      rg.addColorStop(1, "hsla(" + gh.hue + ",70%,30%,0)");
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(gh.x, gh.y, gh.r, 0, 6.2832); ctx.fill();
    }

    // 3) arena: metalik çember (dış halka + iç gölge + perçinler)
    var ringW = A.r * 0.085;
    // iç zemin
    var ag = ctx.createRadialGradient(A.cx, A.cy - A.r * 0.35, A.r * 0.05, A.cx, A.cy, A.r);
    ag.addColorStop(0, "rgba(28,26,28,.97)");
    ag.addColorStop(0.72, "rgba(14,13,15,.98)");
    ag.addColorStop(1, "rgba(6,6,8,1)");
    ctx.beginPath(); ctx.arc(A.cx, A.cy, A.r - ringW * 0.4, 0, 6.2832);
    ctx.fillStyle = ag; ctx.fill();

    // metal çember: açısal gradyan (fırçalanmış çelik)
    var metal = ctx.createConicGradient ? ctx.createConicGradient(0.4, A.cx, A.cy) : null;
    if (metal) {
      metal.addColorStop(0.00, "#6b6a6d");
      metal.addColorStop(0.12, "#d7d5d0");
      metal.addColorStop(0.25, "#8a888c");
      metal.addColorStop(0.38, "#e6e3dc");
      metal.addColorStop(0.50, "#77767a");
      metal.addColorStop(0.63, "#cfcdc8");
      metal.addColorStop(0.75, "#7f7d81");
      metal.addColorStop(0.88, "#ddd9d2");
      metal.addColorStop(1.00, "#6b6a6d");
      ctx.beginPath(); ctx.arc(A.cx, A.cy, A.r - ringW * 0.5, 0, 6.2832);
      ctx.lineWidth = ringW; ctx.strokeStyle = metal; ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(A.cx, A.cy, A.r - ringW * 0.5, 0, 6.2832);
      ctx.lineWidth = ringW; ctx.strokeStyle = "#b9b6b0"; ctx.stroke();
    }
    // çember kenarı: dış koyu çizgi + iç açık çizgi
    ctx.beginPath(); ctx.arc(A.cx, A.cy, A.r, 0, 6.2832);
    ctx.lineWidth = Math.max(1, A.r * 0.008); ctx.strokeStyle = "rgba(0,0,0,.9)"; ctx.stroke();
    ctx.beginPath(); ctx.arc(A.cx, A.cy, A.r - ringW, 0, 6.2832);
    ctx.lineWidth = Math.max(1, A.r * 0.006); ctx.strokeStyle = "rgba(255,250,240,.25)"; ctx.stroke();
    // iç gölge (toplar çemberin içinde dursun)
    var inner = ctx.createRadialGradient(A.cx, A.cy, A.r * 0.72, A.cx, A.cy, A.r - ringW);
    inner.addColorStop(0, "rgba(0,0,0,0)");
    inner.addColorStop(1, "rgba(0,0,0,.55)");
    ctx.beginPath(); ctx.arc(A.cx, A.cy, A.r - ringW, 0, 6.2832);
    ctx.fillStyle = inner; ctx.fill();

    // perçinler
    var rivets = Math.max(16, Math.round(A.r / 9));
    for (var ri = 0; ri < rivets; ri++) {
      var ra = (ri / rivets) * 6.2832;
      var rx = A.cx + Math.cos(ra) * (A.r - ringW * 0.5);
      var ry = A.cy + Math.sin(ra) * (A.r - ringW * 0.5);
      var rr2 = Math.max(2.2, ringW * 0.20);
      ctx.beginPath(); ctx.arc(rx, ry, rr2, 0, 6.2832);
      ctx.fillStyle = "#f2eee6"; ctx.fill();
      ctx.beginPath(); ctx.arc(rx, ry, rr2 * 0.62, 0, 6.2832);
      ctx.fillStyle = "rgba(120,116,110,.55)"; ctx.fill();
      ctx.beginPath(); ctx.arc(rx - rr2 * 0.22, ry - rr2 * 0.26, rr2 * 0.24, 0, 6.2832);
      ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.fill();
    }

    // 4) ezilme anı halkaları (kıvılcımdan önce, arkada)
    for (i = 0; i < flashes.length; i++) {
      var f = flashes[i];
      var p = 1 - f.life / f.max;                 // 0 → 1
      var rr = f.r + p * eng.ballRadius() * 4.2;
      ctx.beginPath(); ctx.arc(f.x, f.y, rr, 0, 6.2832);
      ctx.strokeStyle = "hsla(" + f.hue + ",100%,70%," + (1 - p) * 0.55 + ")";
      ctx.lineWidth = Math.max(1, 2.4 * (1 - p));
      ctx.stroke();
    }

    // 5) toplar
    for (i = 0; i < eng.balls.length; i++) {
      var b = eng.balls[i];
      if (!b.alive) continue;
      var cr = b.crushDir || [0, 1];
      var ang = Math.atan2(cr[1], cr[0]);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(ang);
      var sx = b.squash > 0 ? b.sqx : 1, sy = b.squash > 0 ? b.sqy : 1;
      ctx.scale(sx, sy);
      var style = eng.P.ballStyle || "glossy";
      if (style === "glossy") {
        ctx.shadowColor = "hsla(" + b.hue + ",100%,60%,.7)";
        ctx.shadowBlur = b.r * 1.6;
        var bg = ctx.createRadialGradient(-b.r * 0.34, -b.r * 0.36, b.r * 0.08, 0, 0, b.r);
        bg.addColorStop(0, "hsl(" + b.hue + ",100%,88%)");
        bg.addColorStop(0.5, "hsl(" + b.hue + ",98%,64%)");
        bg.addColorStop(1, "hsl(" + b.hue + ",95%,44%)");
        ctx.fillStyle = bg;
      } else if (style === "flat") {
        ctx.fillStyle = "hsl(" + b.hue + ",92%,58%)";
      } else { // neon
        ctx.shadowColor = "hsla(" + b.hue + ",100%,62%,.95)";
        ctx.shadowBlur = b.r * 2.6;
        ctx.fillStyle = "hsl(" + b.hue + ",100%,60%)";
      }
      ctx.beginPath(); ctx.arc(0, 0, b.r, 0, 6.2832); ctx.fill();
      ctx.shadowBlur = 0;
      // dış çizgi: neon his
      ctx.beginPath(); ctx.arc(0, 0, b.r - 0.4, 0, 6.2832);
      ctx.strokeStyle = "hsla(" + b.hue + ",100%,86%,.35)"; ctx.lineWidth = 0.9; ctx.stroke();
      // parlama (sadece glossy)
      if (style === "glossy") {
        ctx.beginPath();
        ctx.fillStyle = "rgba(255,255,255,.62)";
        ctx.arc(-b.r * 0.34, -b.r * 0.38, b.r * 0.28, 0, 6.2832); ctx.fill();
      }
      ctx.restore();
    }

    // 6) makine — açık gri, kapanınca parlak beyaz
    var mst = eng.machineState();
    var light = mst.k != null ? mst.k : 0;
    var bodyCol = "hsl(220,8%," + Math.round(56 + light * 22) + "%)";
    ctx.save();
    (mst.parts || []).forEach(function (pt) {
      var g = pt.geom; if (!g) return;
      ctx.beginPath();
      if (g.kind === "c") {
        ctx.arc(g.cx, g.cy, g.r, 0, 6.2832);
      } else if (g.kind === "rr") {
        roundRectPath(g);
      } else if (g.kind === "arc") {
        ctx.lineWidth = g.t * 2; ctx.lineCap = "round";
        ctx.strokeStyle = bodyCol;
        ctx.beginPath(); ctx.arc(g.cx, g.cy, g.R, g.a0, g.a1); ctx.stroke();
        // iç kenar ışığı
        ctx.lineWidth = 1; ctx.strokeStyle = "rgba(255,255,255,.30)";
        ctx.beginPath(); ctx.arc(g.cx, g.cy, g.R - g.t * 0.75, g.a0, g.a1); ctx.stroke();
        return;
      } else if (g.kind === "line") {
        ctx.lineWidth = g.w * 2; ctx.lineCap = "round";
        ctx.strokeStyle = bodyCol;
        ctx.moveTo(g.x0, g.y0); ctx.lineTo(g.x1, g.y1); ctx.stroke();
        return;
      } else if (g.kind === "hook") {
        ctx.lineWidth = g.w * 2; ctx.lineCap = "round";
        ctx.strokeStyle = bodyCol;
        ctx.moveTo(g.x0, g.y0); ctx.lineTo(g.x1, g.y1);
        ctx.lineTo(g.x1, g.y1 + (g.side || 1) * g.tip);
        ctx.stroke();
        return;
      }
      ctx.fillStyle = bodyCol;
      ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.stroke();
    });
    ctx.restore();

    // 6.5) ezilme anı: yassılan top MAKİNENİN ÜSTÜNDE görünür
    for (i = 0; i < eng.fx.length; i++) {
      var q = eng.fx[i];
      var t01 = 1 - q.life / q.max;              // 0 → 1
      var sc = q.r * (1 + t01 * 0.55);
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.rotate(q.ang);
      ctx.scale(q.sqx * (1 + t01 * 0.7), q.sqy * (1 - t01 * 0.35));
      ctx.beginPath();
      ctx.fillStyle = "hsla(" + q.hue + ",100%," + (72 + t01 * 20) + "%," + (1 - t01 * 0.75) + ")";
      ctx.arc(0, 0, sc, 0, 6.2832); ctx.fill();
      ctx.restore();
    }

    // 7) kıvılcımlar
    for (i = 0; i < sparks.length; i++) {
      var s = sparks[i];
      var al = Math.max(0, s.life / s.max);
      ctx.fillStyle = "hsla(" + s.hue + ",100%," + (68 + al * 18) + "%," + al + ")";
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (0.5 + al), 0, 6.2832); ctx.fill();
    }

    // 8) HUD — sade
    ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillStyle = "rgba(255,255,255,.9)";
    ctx.font = "700 " + Math.round(W * 0.036) + "px ui-monospace,Menlo,monospace";
    ctx.fillText(st.balls + " TOP", W * 0.06, H * 0.055);
    ctx.fillStyle = "rgba(255,255,255,.34)";
    ctx.font = "600 " + Math.round(W * 0.028) + "px ui-monospace,Menlo,monospace";
    ctx.fillText("EZİLEN " + st.crushed, W * 0.06, H * 0.055 + W * 0.05);
  }

  (window.APPS = window.APPS || []).push({
    id: "ezme", name: "Ezme", tag: "fizik simülasyonu", ready: true,
    icon: '<div style="position:relative;width:56%;height:56%">' +
          '<span style="position:absolute;inset:0;border-radius:50%;border:1.5px solid rgba(255,255,255,.7)"></span>' +
          '<span style="position:absolute;left:50%;top:50%;width:38%;height:6%;margin:-3% 0 0 -19%;border-radius:3px;background:#c9c9d6"></span>' +
          '<span style="position:absolute;left:26%;top:28%;width:10px;height:10px;border-radius:50%;background:#3dff8b;box-shadow:0 0 10px #3dff8b"></span>' +
          '<span style="position:absolute;right:24%;top:36%;width:9px;height:9px;border-radius:50%;background:#4aa8ff;box-shadow:0 0 10px #4aa8ff"></span>' +
          '<span style="position:absolute;left:38%;bottom:24%;width:8px;height:8px;border-radius:50%;background:#b57bff;box-shadow:0 0 10px #b57bff"></span>' +
          '</div>',
    init: init
  });
})();
