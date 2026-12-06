/* EZME MOTORU — v2 (neon / sıfır yerçekimi / merkez makine)
   Referans davranış: toplar arena halkasının her yerine dağılır, makine merkezde
   çalışır, ezilen top yassılıp patlar ve kopyaları dışarı fırlar.
   Kural: motor deterministik + çizimden bağımsız + tarayıcısız test edilebilir.
   API: create({w,h,seed,machine}) -> {step,stats,reset,arena,machineState,events,balls,parts} */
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
      gravity: 0,            // sıfır yerçekimi: toplar halkaya dağılır
      restitution: 0.92,
      wallRestitution: 0.94,
      friction: 0.9992,      // çok hafif sönüm
      ballR: 0,              // arena yarıçapından hesaplanır
      ballRFactor: 0.042,
      startBalls: 28,
      spawnPerCrush: 2,
      maxBalls: 60,
      arenaR: 0,
      pressSpeed: 0.34,      // yavaş, ağır, tatmin edici ritim
      growRate: 2.2,
      vmin: 60,
      vmax: 330,
      crushPen: 0.20         // top yarıçapının bu kadarını geçen girinti = ezilme
    };

    var balls = [];
    var targetBalls = P.startBalls;
    var machineId = opts.machine || "c-press";
    var machine = (window.EzmeMachines ? window.EzmeMachines.get(machineId) : null);
    var mInst = null;
    var crushed = 0;
    var t = 0;
    var events = [];     // dışarıya verilen olaylar (ses/efekt): {type:'crush',x,y,hue,n}

    function arena() {
      var R = P.arenaR || Math.min(W * 0.455, H * 0.315);
      return { cx: W / 2, cy: H * 0.5, r: R };
    }
    function ballRadius() {
      if (!P.ballR) P.ballR = Math.max(3.6, arena().r * P.ballRFactor);
      return P.ballR;
    }

    function machineState() {
      if (!machine) return { parts: [], down: false, k: 0, cycle: 0 };
      var A = arena();
      if (!mInst || mInst._forR !== A.r) { mInst = machine.build(A); mInst._forR = A.r; }
      var st = mInst.parts(t, P);
      st.cycle = Math.floor(t * P.pressSpeed);
      return st;
    }

    function addBall(x, y, vx, vy, hue) {
      if (balls.length >= P.maxBalls) return null;
      var b = { x: x, y: y, vx: vx, vy: vy, r: ballRadius(), hue: hue, alive: true,
                born: t, squash: 0, sqx: 1, sqy: 0, phase: rand() * 6.2832 };
      balls.push(b);
      return b;
    }

    function reset(seed) {
      rand = mulberry32(seed == null ? 12345 : seed);
      balls.length = 0; crushed = 0; t = 0; events.length = 0;
      P.ballR = 0;
      var A = arena(), R = ballRadius();
      for (var i = 0; i < P.startBalls; i++) {
        var a = rand() * 6.2832;
        var d = Math.sqrt(rand()) * (A.r - R * 2.5);
        var sp = P.vmin + rand() * (P.vmax - P.vmin) * 0.5;
        var va = rand() * 6.2832;
        addBall(A.cx + Math.cos(a) * d, A.cy + Math.sin(a) * d,
                Math.cos(va) * sp, Math.sin(va) * sp, (rand() * 360) | 0);
      }
    }

    /* ezilme: top kısa süre yassılır, sonra patlar ve kopyaları fırlar */
    function startCrush(b, nx, ny) {
      b.squash = 0.10;           // yassılma süresi
      b.sqx = Math.abs(nx) > Math.abs(ny) ? 0.55 : 1.35;   // baskı ekseni
      b.sqy = Math.abs(nx) > Math.abs(ny) ? 1.35 : 0.55;
      b.crushDir = [nx, ny];
    }

    function finishCrush(b) {
      b.alive = false;
      crushed++;
      events.push({ type: "crush", x: b.x, y: b.y, hue: b.hue });
      // kopyalar: hedefe göre
      var deficit = targetBalls - (balls.length - 1);
      var n = deficit <= 0 ? 0 : Math.min(P.spawnPerCrush, deficit);
      var A = arena();
      for (var i = 0; i < n; i++) {
        var a = Math.atan2(b.y - A.cy, b.x - A.cx) + (rand() - 0.5) * 1.5;
        var s = P.vmin * 1.4 + rand() * 120;
        addBall(b.x + Math.cos(a) * b.r * 0.6, b.y + Math.sin(a) * b.r * 0.6,
                Math.cos(a) * s, Math.sin(a) * s, (b.hue + 26 + ((rand() * 40) | 0)) % 360);
      }
    }

    /* sınırlar: makine parçaları (ezme) + arena duvarı */
    function collideWorld(b, dt) {
      var A = arena();
      var st = machineState();
      var pl = st.parts || [];
      // merkezdeki makine: uzaktaki toplar makine SDF'sini hiç hesaplamasın
      var bx = b.x - A.cx, by = b.y - A.cy;
      var nearMachine = (bx * bx + by * by) < Math.pow(A.r * 0.78, 2);
      for (var i = 0; nearMachine && i < pl.length; i++) {
        var pt = pl[i];
        if (!pt.sdf) continue;
        var sdf = pt.sdf(b.x, b.y);
        var pen = b.r - sdf;
        if (pen <= 0) continue;
        var d = pt.dir ? pt.dir(b.x, b.y) : null;
        if (!d) continue;
        var nx = d[0], ny = d[1];
        b.x += nx * (pen + 0.02);
        b.y += ny * (pen + 0.02);
        var vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          b.vx -= (1 + P.restitution) * vn * nx;
          b.vy -= (1 + P.restitution) * vn * ny;
        }
        // ezilme: kapanan parçaya yeterince gömüldüyse
        if (pt.closing && st.down && pen > b.r * P.crushPen && b.squash <= 0 && b.born < t - 0.12) {
          startCrush(b, nx, ny);
        }
      }
      // arena duvarı
      var ax = b.x - A.cx, ay = b.y - A.cy;
      var dist = Math.sqrt(ax * ax + ay * ay) || 0.001;
      var lim = A.r - b.r;
      if (dist > lim) {
        var ux = ax / dist, uy = ay / dist;
        b.x = A.cx + ux * lim;
        b.y = A.cy + uy * lim;
        var avn = b.vx * ux + b.vy * uy;
        if (avn > 0) {
          b.vx -= (1 + P.wallRestitution) * avn * ux;
          b.vy -= (1 + P.wallRestitution) * avn * uy;
        }
      }
    }

    function step(dt) {
      if (dt == null) dt = 1 / 60;
      dt = Math.min(dt, 1 / 30);
      t += dt;
      targetBalls = Math.min(P.maxBalls, P.startBalls + Math.floor(t * P.growRate));

      var i, b, A = arena(), R = ballRadius();

      // 1) hareket
      for (i = 0; i < balls.length; i++) {
        b = balls[i];
        if (!b.alive) continue;
        if (b.squash > 0) {
          b.squash -= dt;
          if (b.squash <= 0) { finishCrush(b); continue; }
        }
        b.phase += dt * 1.7;
        // hafif dolaşım (organik, yerçekimsiz akışkan hissi)
        b.vx += Math.cos(b.phase) * 26 * dt;
        b.vy += Math.sin(b.phase * 0.83) * 26 * dt;
        b.vx *= P.friction; b.vy *= P.friction;
        var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        if (sp > P.vmax) { b.vx *= P.vmax / sp; b.vy *= P.vmax / sp; }
        else if (sp < P.vmin && sp > 0.0001) { b.vx *= P.vmin / sp; b.vy *= P.vmin / sp; }
        b.x += b.vx * dt; b.y += b.vy * dt;
        collideWorld(b, dt);
      }

      // 2) ölüleri temizle (çarpışmadan ÖNCE — kritik)
      if (balls.length) {
        var keep = [];
        for (i = 0; i < balls.length; i++) if (balls[i].alive) keep.push(balls[i]);
        if (keep.length !== balls.length) {
          balls.length = 0;
          for (i = 0; i < keep.length; i++) balls.push(keep[i]);
        }
      }

      // 3) top-top çarpışması: sort-and-sweep, 2 geçiş
      var order = balls.slice(0);
      order.sort(function (a, c) { return a.x - c.x; });
      for (var it = 0; it < 2; it++) {
        for (i = 0; i < order.length; i++) {
          b = order[i];
          for (var j = i + 1; j < order.length; j++) {
            var q = order[j];
            var dx = q.x - b.x;
            if (dx > 2 * R) break;
            var dy = q.y - b.y;
            if (dy > 2 * R || dy < -2 * R) continue;
            var d2 = dx * dx + dy * dy, rr = b.r + q.r;
            if (d2 >= rr * rr) continue;
            var dd = Math.sqrt(d2), nx2, ny2;
            if (dd < 0.4) {
              var ang = (i * 2.399963 + j * 0.717) % 6.2832;
              nx2 = Math.cos(ang); ny2 = Math.sin(ang); dd = 0.4;
            } else { nx2 = dx / dd; ny2 = dy / dd; }
            var push = (rr - dd) * 0.5 + 0.01;
            b.x -= nx2 * push; b.y -= ny2 * push;
            q.x += nx2 * push; q.y += ny2 * push;
            var rvx = q.vx - b.vx, rvy = q.vy - b.vy;
            var vn2 = rvx * nx2 + rvy * ny2;
            if (vn2 < 0) {
              var imp = -(1 + P.restitution) * vn2 * 0.5;
              b.vx -= imp * nx2; b.vy -= imp * ny2;
              q.vx += imp * nx2; q.vy += imp * ny2;
            }
          }
        }
      }

      // duvarı tekrar uygula (itilme sonrası taşma olmasın)
      for (i = 0; i < balls.length; i++) {
        b = balls[i];
        var ax = b.x - A.cx, ay = b.y - A.cy;
        var dist = Math.sqrt(ax * ax + ay * ay) || 0.001;
        var lim = A.r - b.r;
        if (dist > lim) {
          b.x = A.cx + ax / dist * lim;
          b.y = A.cy + ay / dist * lim;
        }
      }
    }

    reset(opts.seed);

    return {
      P: P, balls: balls, events: events,
      step: step, reset: reset, arena: arena, machineState: machineState,
      ballRadius: ballRadius,
      setMachine: function (id) {
        if (!window.EzmeMachines) return;
        machineId = id; machine = window.EzmeMachines.get(id);
        var A = arena(); mInst = machine.build(A); mInst._forR = A.r;
      },
      machineId: function () { return machineId; },
      stats: function () {
        var alive = 0;
        for (var i = 0; i < balls.length; i++) if (balls[i].alive) alive++;
        return { balls: alive, crushed: crushed, t: t };
      },
      resize: function (w, h) { W = w; H = h; P.ballR = 0; },
      setParam: function (k, v) { if (k in P) P[k] = v; }
    };
  }

  window.EzmeEngine = { create: create };
})();
