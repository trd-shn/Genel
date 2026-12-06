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
      gravity: 0,            // eski alan (kullanılmıyor)
      gravityY: 0,           // dikey çekim: 0 = sıfır yerçekimi, 1250 = referans değeri
      restitution: 0.92,
      wallRestitution: 0.94,
      friction: 0.9992,      // çok hafif sönüm
      ballR: 0,              // arena yarıçapından hesaplanır
      ballRFactor: 0.030,
      startBalls: 40,
      spawnPerCrush: 2,
      maxBalls: 190,
      arenaR: 0,
      pressSpeed: 0.22,      // yavaş, ağır ritim: her vuruş hissedilsin      // yavaş, ağır, tatmin edici ritim
      growRate: 4.5,
      vmin: 80,
      vmax: 330,
      crushPen: 0.20,        // top yarıçapının bu kadarını geçen girinti = ezilme
      ballStyle: "glossy",   // glossy | flat | neon
      swirl: 150,            // merkeze doğru çekim (akış yaratır: toplar sürekli presin içinden geçer)
      spin: 0.55             // teğetsel dönme
    };

    var balls = [];
    var targetBalls = P.startBalls;
    var machineId = opts.machine || "c-press";
    var machine = (window.EzmeMachines ? window.EzmeMachines.get(machineId) : null);
    var mInst = null;
    var crushed = 0;
    var t = 0;
    var prevK = null, kRate = 0;   // makine kapanma hızı
    var closingStamp = 0;          // parça "topa doğru hareket etti" zaman damgası
    var events = [];     // dışarıya verilen olaylar (ses/efekt)
    var fx = [];         // ezilme anı yassılma görüntüleri (fizik dışı)

    var RING_W = 0.085;   // çember kalınlığı (çizimle aynı) — toplar bunun İÇİNDE kalır
    function arena() {
      var R = P.arenaR || Math.min(W * 0.455, H * 0.315);
      return { cx: W / 2, cy: H * 0.5, r: R };
    }
    // top sınırı: metal çemberin iç yüzeyi
    function playR() { return arena().r * (1 - RING_W); }
    function ballRadius() {
      if (!P.ballR) P.ballR = Math.max(3.6, arena().r * P.ballRFactor);
      return P.ballR;
    }

    var _partPrev = new Map();   // parça → önceki kare merkezi (parça hızı için)
    function partSpeed(pt) {
      var bb = partBounds(pt);
      var prev = _partPrev.get(pt);
      _partPrev.set(pt, { x: bb.x, y: bb.y });
      if (!prev) return [0, 0];
      var dt = 1 / 60;
      return [(bb.x - prev.x) / dt, (bb.y - prev.y) / dt];
    }

    function machineState() {
      if (!machine) return { parts: [], down: false, k: 0, cycle: 0 };
      var A = arena();
      if (!mInst || mInst._forR !== A.r) { mInst = machine.build(A); mInst._forR = A.r; }
      var st = mInst.parts(t, P);
      st.cycle = Math.floor(t * P.pressSpeed);
      return st;
    }

    /* parçanın kapsayan dairesi — yanlış eleme yapmamak için geom'dan hesaplanır */
    function partBounds(pt) {
      var g = pt.geom;
      if (!g) return { x: 0, y: 0, r: 1e9 };
      if (g.kind === "c") return { x: g.cx, y: g.cy, r: g.r };
      if (g.kind === "rr") return { x: g.cx, y: g.cy, r: Math.sqrt(g.hw * g.hw + g.hh * g.hh) };
      if (g.kind === "arc") return { x: g.cx, y: g.cy, r: g.R + g.t };
      if (g.kind === "line") return { x: (g.x0 + g.x1) / 2, y: (g.y0 + g.y1) / 2,
                                      r: Math.sqrt((g.x1 - g.x0) ** 2 + (g.y1 - g.y0) ** 2) / 2 + g.w * 2 };
      if (g.kind === "hook") {
        var mx = (g.x0 + g.x1) / 2, my = (g.y0 + g.y1) / 2 + (g.side || 1) * g.tip * 0.5;
        return { x: mx, y: my, r: Math.sqrt((g.x1 - g.x0) ** 2 + (g.tip * 2) ** 2) / 2 + g.w * 2 };
      }
      return { x: 0, y: 0, r: 1e9 };
    }

    /* sıcak palet: sarı → turuncu → kırmızı → krem (Splitworks referansı) */
    var hueTable = [48, 44, 40, 36, 32, 28, 22, 14, 8, 52, 42, 50, 30, 18, 46];
    function huePick() {
      var h = hueTable[(rand() * hueTable.length) | 0];
      if (rand() < 0.16) h = 44 + rand() * 12;   // arada krem/beyazımsı
      return h;
    }

    function addBall(x, y, vx, vy, hue) {
      if (balls.length >= P.maxBalls) return null;
      var b = { x: x, y: y, vx: vx, vy: vy, r: ballRadius(), hue: hue, alive: true,
                born: t, hold: 0, holdPen: 0, edge: null, phase: rand() * 6.2832 };
      balls.push(b);
      return b;
    }

    function reset(seed) {
      rand = mulberry32(seed == null ? 12345 : seed);
      balls.length = 0; crushed = 0; t = 0; events.length = 0; fx.length = 0;
      P.ballR = 0;
      var A = arena(), R = ballRadius();
      for (var i = 0; i < P.startBalls; i++) {
        var a = rand() * 6.2832;
        var d = Math.sqrt(rand()) * (playR() - R * 2.5);
        var sp = P.vmin + rand() * (P.vmax - P.vmin) * 0.5;
        var va = rand() * 6.2832;
        addBall(A.cx + Math.cos(a) * d, A.cy + Math.sin(a) * d,
                Math.cos(va) * sp, Math.sin(va) * sp, huePick());
      }
    }

    /* top ezildi: fizikten ANINDA çıkar (presin içinde görünmez),
       geriye sadece yassılma görüntüsü + kıvılcım olayı kalır */
    function startCrush(b, nx, ny) {
      b.alive = false;
      crushed++;
      fx.push({
        x: b.x, y: b.y, r: b.r, hue: b.hue,
        life: 0.30, max: 0.30,
        sqx: Math.abs(nx) > Math.abs(ny) ? 0.40 : 1.55,
        sqy: Math.abs(nx) > Math.abs(ny) ? 1.55 : 0.40,
        ang: Math.atan2(ny, nx)
      });
      if (fx.length > 80) fx.splice(0, fx.length - 80);
      events.push({ type: "crush", x: b.x, y: b.y, hue: b.hue });

      // kopyalar: hedefe göre, hemen doğar
      var deficit = targetBalls - (balls.length - 1);
      var n = deficit <= 0 ? 0 : Math.min(P.spawnPerCrush, deficit);
      var A = arena();
      var _stC = machineState();
      // normal: makine yüzeyinden DIŞARI doğru (kopya presin içinde doğmasın)
      var ox = nx || 0, oy = ny || 0;
      if (!ox && !oy) { ox = b.x - A.cx; oy = b.y - A.cy; }
      var ol = Math.sqrt(ox * ox + oy * oy) || 1; ox /= ol; oy /= ol;
      for (var i = 0; i < n; i++) {
        var spread = (rand() - 0.5) * 1.1;
        var ca = Math.cos(spread), sa = Math.sin(spread);
        var dx2 = ox * ca - oy * sa, dy2 = ox * sa + oy * ca;
        var sp = P.vmin * 1.5 + rand() * 120;
        var off = b.r * 2.6;      // yüzeyin dışında doğ
        var nb = addBall(b.x + dx2 * off, b.y + dy2 * off,
                dx2 * sp, dy2 * sp, huePick());
        if (nb) resolveMachine(nb, _stC);   // doğduğu yerde makinenin içinde kalmasın
      }
    }

    /* sınırlar: makine parçaları (ezme) + arena duvarı.
       Her parça için kapsayan daire ile eleme; tek geçiş yerine kare başına 3 geçiş. */
    var _plCache = null, _plT = -1;
    function partsNow() {
      var st = machineState();
      if (st.parts !== _plCache) { _plCache = st.parts; _plT = t; }
      return st;
    }

    function collideWorld(b, dt, st) {
      var A = arena();
      st = st || partsNow();
      var pl = st.parts || [];
      var touchedClosing = false, deepestPen = 0, touchedPt = null;

      for (var pass = 0; pass < 4; pass++) {
        for (var i = 0; i < pl.length; i++) {
          var pt = pl[i];
          if (!pt.sdf) continue;
          var sdf = pt.sdf(b.x, b.y);
          var pen = b.r - sdf;
          if (pen <= 0) {
            // ISIRMA: kapanan yüzey çok yakınsa topu içine çek (pres topu "yakalar")
            if (pt.closing && pen > -b.r * 0.45 && (machineMoving())) {
              var dgb = pt.dir(b.x, b.y);
              if (dgb) { b.x -= dgb[0] * 1.1; b.y -= dgb[1] * 1.1; }
            }
            continue;
          }
          var d = pt.dir ? pt.dir(b.x, b.y) : null;
          if (!d) continue;
          var nx = d[0], ny = d[1];
          b.x += nx * (pen + 0.08);
          b.y += ny * (pen + 0.08);
          var vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            b.vx -= (1 + P.restitution) * vn * nx;
            b.vy -= (1 + P.restitution) * vn * ny;
          }
          if (pt.closing) {
            touchedClosing = true; touchedPt = pt;
            if (pen > deepestPen) { deepestPen = pen; b.edge = [nx, ny]; }
          }
        }
      }

      // arena duvarı
      var ax = b.x - A.cx, ay = b.y - A.cy;
      var dist = Math.sqrt(ax * ax + ay * ay) || 0.001;
      var lim = playR() - b.r;
      var againstWall = dist > lim - 2.5;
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

      /* EZİLME KURALI (tek ve basit): top, hareket eden bir makine parçasının
         içine girdiyse ezilir. Aksi hâlde sadece itilir. Fizik = kural,
         makine geometrisi = ayar. */
      if (b.alive && b.born < t - 0.08) {
        var stNow = machineState();
        // "kapanıyor" = k artıyor (pres iniyor) ya da makine sürekli hareketli (revolver)
        var closingNow = kRate > 0.005 || stNow.alwaysOn || stNow.down;
        b.minRel = Math.min(b.minRel == null ? 9 : b.minRel, (function(){ var mm=9; for (var qi=0; qi<pl.length; qi++){ if(!pl[qi].sdf||!pl[qi].closing) continue; var vv=pl[qi].sdf(b.x,b.y)/b.r; if(vv<mm) mm=vv; } return mm; })());
        if (closingNow) {
          for (var q = 0; q < pl.length; q++) {
            var pq = pl[q];
            if (!pq.sdf || !pq.closing) continue;
            // temas (±) ya da derin giriş → top presin ağzında
            if (pq.sdf(b.x, b.y) < b.r * 0.95) {
              var dq = pq.dir(b.x, b.y) || [0, 1];
              startCrush(b, dq[0], dq[1]);
              break;
            }
          }
        }
      }
    }

    var _mmCache = { t: -1, v: false };
    function machineMoving() {
      if (_mmCache.t === t) return _mmCache.v;
      var st = machineState();
      _mmCache = { t: t, v: !!(st.moving || st.down || Math.abs(kRate) > 0.01) };
      return _mmCache.v;
    }

    function insideAny(b, pl) {
      for (var i = 0; i < pl.length; i++) {
        if (pl[i].sdf && pl[i].sdf(b.x, b.y) < 0) return true;
      }
      return false;
    }

    /* sadece itme: top-top itişmesi sonrası topları makinenin içinden çıkarır.
       Garanti: sonunda hâlâ içerideyse adım adım dışarı sürüklenir. */
    function resolveMachine(b, st) {
      st = st || machineState();
      var pl = st.parts || [];
      for (var pass = 0; pass < 3; pass++) {
        for (var i = 0; i < pl.length; i++) {
          var pt = pl[i];
          if (!pt.sdf) continue;
          var pen = b.r - pt.sdf(b.x, b.y);
          if (pen <= 0) continue;
          var d = pt.dir(b.x, b.y);
          if (!d) continue;
          b.x += d[0] * (pen + 0.05);
          b.y += d[1] * (pen + 0.05);
          var vn = b.vx * d[0] + b.vy * d[1];
          if (vn < 0) { b.vx -= 1.6 * vn * d[0]; b.vy -= 1.6 * vn * d[1]; }
        }
      }
      // SON ÇARE: hâlâ içeride → gradyan boyunca adım adım dışarı
      var A = arena();
      if (!insideAny(b, pl)) return;
      for (var guard = 0; guard < 40; guard++) {
        var hit = null, worst = 0;
        for (var k = 0; k < pl.length; k++) {
          var pt2 = pl[k];
          if (!pt2.sdf) continue;
          var sd = pt2.sdf(b.x, b.y);
          if (sd < 0 && -sd > worst) { worst = -sd; hit = pt2; }
        }
        if (!hit) break;
        var dd = hit.dir(b.x, b.y);
        var ux = dd && isFinite(dd[0]) ? dd[0] : 0;
        var uy = dd && isFinite(dd[1]) ? dd[1] : 1;
        if (!ux && !uy) { ux = (b.x - A.cx); uy = (b.y - A.cy); var L = Math.hypot(ux, uy) || 1; ux /= L; uy /= L; }
        b.x += ux * (b.r * 1.2);
        b.y += uy * (b.r * 1.2);
        var on = b.vx * ux + b.vy * uy;
        if (on < P.vmin) { b.vx += ux * (P.vmin - on); b.vy += uy * (P.vmin - on); }
      }
    }

    function step(dt) {
      if (dt == null) dt = 1 / 60;
      dt = Math.min(dt, 1 / 30);
      t += dt;
      targetBalls = Math.min(P.maxBalls, P.startBalls + Math.floor(t * P.growRate));

      var i, b, A = arena(), R = ballRadius();
      var _st0 = machineState();
      var kNow = _st0.k || 0;
      if (prevK != null) kRate = (kNow - prevK) / Math.max(dt, 1e-4);
      prevK = kNow;

      // 1) hareket
      var _st = machineState();
      for (i = 0; i < balls.length; i++) {
        b = balls[i];
        if (!b.alive) continue;
        b.phase += dt * 1.7;
        // girdap: merkeze doğru çekim + teğetsel dönme → toplar sürekli presin içinden akar
        var rx = A.cx - b.x, ry = A.cy - b.y;
        var rl = Math.sqrt(rx * rx + ry * ry) || 1;
        var ux0 = rx / rl, uy0 = ry / rl;               // içeri
        var fade = Math.min(1, rl / (A.r * 0.55));      // tam merkezde çekim azalır
        if (P.gravityY) b.vy += P.gravityY * dt;
        b.vx += ux0 * P.swirl * fade * dt;
        b.vy += uy0 * P.swirl * fade * dt;
        // teğetsel: dönme hissi
        b.vx += -uy0 * P.swirl * P.spin * dt;
        b.vy += ux0 * P.swirl * P.spin * dt;
        b.vx += Math.cos(b.phase) * 18 * dt;
        b.vy += Math.sin(b.phase * 0.83) * 18 * dt;
        b.vx *= P.friction; b.vy *= P.friction;
        var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        if (sp > P.vmax) { b.vx *= P.vmax / sp; b.vy *= P.vmax / sp; }
        else if (sp < P.vmin && sp > 0.0001) { b.vx *= P.vmin / sp; b.vy *= P.vmin / sp; }
        b.x += b.vx * dt; b.y += b.vy * dt;
        collideWorld(b, dt, _st);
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

      // 2.5) yassılma FX yaşlandırma
      for (i = fx.length - 1; i >= 0; i--) {
        fx[i].life -= dt;
        if (fx[i].life <= 0) fx.splice(i, 1);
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

      // top-top itişmesinden sonra makine + duvar düzeltmesi
      var _st2 = machineState();
      for (i = 0; i < balls.length; i++) {
        b = balls[i];
        resolveMachine(b, _st2);
        // duvarı SON olarak uygula (itişme dışarı taşırmasın)
        var wx = b.x - A.cx, wy = b.y - A.cy;
        var wd = Math.sqrt(wx * wx + wy * wy);
        var wl = playR() - b.r;
        if (wd > wl) { b.x = A.cx + wx / wd * wl; b.y = A.cy + wy / wd * wl; }
        var ax = b.x - A.cx, ay = b.y - A.cy;
        var dist = Math.sqrt(ax * ax + ay * ay) || 0.001;
        var lim = playR() - b.r;
        if (dist > lim) {
          b.x = A.cx + ax / dist * lim;
          b.y = A.cy + ay / dist * lim;
        }
      }
    }

    reset(opts.seed);

    return {
      P: P, balls: balls, events: events, fx: fx,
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
