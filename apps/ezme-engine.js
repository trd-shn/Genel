/* EZME MOTORU — v1.1
   Kapsam: pres + toplar + arena + ezilince çoğalma + parçacık.
   Tasarım kuralı: motor deterministik, çizimden bağımsız, tarayıcısız test edilebilir.
   API: EzmeEngine.create({w,h,seed}) -> {step, stats, reset, arena, pads, P, balls, parts} */
(function () {
  "use strict";

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function create(opts) {
    opts = opts || {};
    var W = opts.w || 400, H = opts.h || 700;
    var rand = mulberry32(opts.seed || 12345);

    var P = {
      gravity: 1500,
      restitution: 0.58,
      friction: 0.995,
      ballR: 9,
      startBalls: 26,
      spawnPerCrush: 2,
      maxBalls: 620,
      arenaR: 0,
      pressSpeed: 0.5,
      crushChance: 0.045,
      growRate: 1.2
    };

    var balls = [];
    var targetBalls = P.startBalls;   // zamanla büyür: 26 → maxBalls
    var machineId = opts.machine || "c-press";
    var machine = (window.EzmeMachines ? window.EzmeMachines.get(machineId) : null);
    var mInst = machine ? machine.build({ cx: 0, cy: 0, r: 1 }) : null;
    var machState = null;
    var parts = [];
    var crushed = 0;
    var t = 0;
    var grid = new Map();

    function arena() {
      var R = P.arenaR || Math.min(W * 0.46, H * 0.40);
      return { cx: W / 2, cy: H * 0.55, r: R };
    }
    function machineState() {
      if (!machine) return { parts: [], down: false, k: 0 };
      var _ph = t * P.pressSpeed * Math.PI * 2;
      if (!mInst || mInst._forR !== arena().r) { mInst = machine.build(arena()); mInst._forR = arena().r; }
      machState = mInst.parts(t, P);
      machState.cycle = Math.floor(t * P.pressSpeed);
      return machState;
    }

    // pres/makine durumu (çizim ve test için dışa açık)
    function ram() {
      var st = machineState();
      var first = st.parts && st.parts[0];
      if (first && first.geom) { var g = first.geom; return { x: g.cx != null ? g.cx : (g.x1 != null ? g.x1 : arena().cx), y: g.cy != null ? g.cy : (g.y1 != null ? g.y1 : arena().cy), r: g.r || g.w || 20, down: !!st.down, k: st.k || 0 }; }
      return { x: arena().cx, y: arena().cy, r: 0, down: !!st.down, k: st.k || 0 };
    }
    function pads() { return [ram()]; }

    function reset(seed) {
      rand = mulberry32(seed == null ? 12345 : seed);
      balls.length = 0; parts.length = 0; crushed = 0; t = 0;
      var A = arena();
      for (var i = 0; i < P.startBalls; i++) {
        var a = rand() * Math.PI * 2;
        var d = Math.sqrt(rand()) * (A.r - P.ballR - 6);
        addBall(A.cx + Math.cos(a) * d, A.cy + Math.sin(a) * d,
                (rand() - 0.5) * 220, (rand() - 0.5) * 220,
                P.ballR | 0, (rand() * 360) | 0);
      }
    }

    function addBall(x, y, vx, vy, r, hue) {
      if (balls.length >= P.maxBalls) return null;
      var b = { x: x, y: y, vx: vx, vy: vy, r: r, hue: hue, alive: true, born: t };
      balls.push(b);
      return b;
    }

    function burst(x, y, hue, n) {
      for (var i = 0; i < n; i++) {
        var a = rand() * 6.2832, s = 80 + rand() * 260;
        parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 50,
                     life: 0.4 + rand() * 0.3, max: 0.7, hue: hue });
      }
      if (parts.length > 260) parts.splice(0, parts.length - 260);
    }

    function crush(b) {
      b.alive = false;
      crushed++;
      burst(b.x, b.y, b.hue, 4);
      // hedefe göre doğur: hedefin üstündeyken doğurma (arena taşmaz)
      var deficit = targetBalls - (balls.length - 1);
      var n = deficit <= 0 ? 0 : Math.min(P.spawnPerCrush, deficit);
      for (var i = 0; i < n; i++) {
        var a = rand() * 6.2832, s = 40 + rand() * 180;
        addBall(b.x + Math.cos(a) * (6 + rand() * 10), b.y + Math.sin(a) * (6 + rand() * 10),
                b.vx * 0.35 + Math.cos(a) * s, b.vy * 0.35 + Math.sin(a) * s - 30,
                P.ballR, (b.hue + 30 + ((rand() * 50) | 0)) % 360);
      }
    }

    // sınırlar: makine parçaları + arena. dönen değer: ezilme
    function bounds(b) {
      var A = arena(), hit = false;
      var st = machineState();
      var parts = st.parts || [];
      for (var i = 0; i < parts.length; i++) {
        var pt = parts[i];
        var sdf = pt.sdf(b.x, b.y);
        if (sdf < b.r) {
          var d = pt.dir ? pt.dir(b.x, b.y) : null;
          if (!d) continue;
          var nx = d[0], ny = d[1];
          var pushOut = (b.r - sdf) + 0.01;
          b.x += nx * pushOut; b.y += ny * pushOut;
          var vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            b.vx -= (1 + P.restitution) * vn * nx;
            b.vy -= (1 + P.restitution) * vn * ny;
          }
          // makine kapanıyorsa temas eden top ezilir (top başına vuruş başına 1 kez)
          var key = pt.tag + ":" + (st.cycle || 0);
          if (st.down && b.lastHit !== key && pt.closing) {
            b.lastHit = key;
            hit = true;
          }
        }
      }
      var ax = b.x - A.cx, ay = b.y - A.cy;
      var dist = Math.sqrt(ax * ax + ay * ay);
      var lim = A.r - b.r;
      if (dist > lim) {
        var k2 = 1 / (dist || 1), ux = ax * k2, uy = ay * k2;
        b.x = A.cx + ux * lim;
        b.y = A.cy + uy * lim;
        var avn = b.vx * ux + b.vy * uy;
        if (avn > 0) {
          b.vx -= (1 + P.restitution) * avn * ux;
          b.vy -= (1 + P.restitution) * avn * uy;
          if (avn > 560) burst(b.x, b.y, b.hue, 2);
        }
      }
      return hit;
    }

    function step(dt) {
      if (dt == null) dt = 1 / 60;
      dt = Math.min(dt, 1 / 30);
      t += dt;
      targetBalls = Math.min(P.maxBalls, P.startBalls + Math.floor(t * P.growRate));

      var i, b;
      var n = balls.length;

      // 1) hareket + sınır + ezilme
      for (i = 0; i < n; i++) {
        b = balls[i];
        if (!b.alive) continue;
        b.vy += P.gravity * dt;
        b.vx *= P.friction;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (bounds(b)) crush(b);
      }

      // 1.5) ölü topları kaldır
      if (balls.length) {
        var keep0 = [];
        for (i = 0; i < balls.length; i++) if (balls[i].alive) keep0.push(balls[i]);
        if (keep0.length !== balls.length) { balls.length = 0; for (i = 0; i < keep0.length; i++) balls.push(keep0[i]); }
      }

      // 2) top-top çarpışması: sort-and-sweep (x'e göre sıralı, yakın komşular)
      var D = P.ballR * 2;              // maksimum etkileşim mesafesi (eşit yarıçaplar)
      var order = [];
      for (i = 0; i < balls.length; i++) if (balls[i].alive) order.push(balls[i]);
      order.sort(function (a, b) { return a.x - b.x; });
      for (var it = 0; it < 2; it++) {
        for (i = 0; i < order.length; i++) {
          b = order[i];
          for (var j = i + 1; j < order.length; j++) {
            var q = order[j];
            var dx = q.x - b.x;
            if (dx > D) break;                 // x sıralı: gerisi çok uzak
            var dy = q.y - b.y;
            if (dy > D || dy < -D) continue;
            var d2 = dx * dx + dy * dy;
            var rr = b.r + q.r;
            if (d2 >= rr * rr) continue;
            var d = Math.sqrt(d2);
            var nx, ny;
            if (d < 0.5) { var ang = (i * 2.399963 + j * 0.7) % 6.2832; nx = Math.cos(ang); ny = Math.sin(ang); d = 0.5; }
            else { nx = dx / d; ny = dy / d; }
            var push = (rr - d) * 0.5 + 0.01;
            b.x -= nx * push; b.y -= ny * push;
            q.x += nx * push; q.y += ny * push;
            var rvx = q.vx - b.vx, rvy = q.vy - b.vy;
            var vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              var imp = -(1 + P.restitution) * vn * 0.5;
              b.vx -= imp * nx; b.vy -= imp * ny;
              q.vx += imp * nx; q.vy += imp * ny;
            }
          }
        }
      }

      // 3) parçacıklar
      for (i = parts.length - 1; i >= 0; i--) {
        var p = parts[i];
        p.life -= dt;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        p.vy += 1100 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
      }

    }

    reset(opts.seed);

    return {
      P: P, balls: balls, parts: parts,
      step: step, reset: reset, arena: arena, pads: pads, machineState: machineState,
      setMachine: function (id) {
        if (!window.EzmeMachines) return;
        machineId = id; machine = window.EzmeMachines.get(id);
        mInst = machine.build(arena()); mInst._forR = arena().r;
      },
      machineId: function () { return machineId; },
      stats: function () {
        var alive = 0;
        for (var i = 0; i < balls.length; i++) if (balls[i].alive) alive++;
        return { balls: alive, crushed: crushed, parts: parts.length, t: t };
      },
      resize: function (w, h) { W = w; H = h; },
      setParam: function (k, v) { if (k in P) P[k] = v; }
    };
  }

  window.EzmeEngine = { create: create };
})();
