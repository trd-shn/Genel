/* KRİSTAL MOTOR — sıfırdan, referans videodan (diamond-roller-mill)
   Referans: iki büyük dişli silindir, çokgen kristal taşlar, sayaç, halka kırılması.
   Tasarım: sabit zaman adımı + alt adımlı çözücü + tek ezilme kuralı.
   API: KristalEngine.create({w,h,seed,machine}) -> {step,stats,...} */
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

  var TAU = Math.PI * 2;

  function create(opts) {
    opts = opts || {};
    var W = opts.w || 400, H = opts.h || 700;
    var rand = mulberry32(opts.seed || 1);

    /* ---------------- AYARLAR (referanstan ölçülmüş) ---------------- */
    var P = {
      // arena
      ringW: 0.075,          // çember kalınlığı (arena yarıçapına oran)
      // taş
      stoneR: 0.0360,        // taş yarıçapı (arena r oranı) — 1100 taş halkayı doldurur
      startStones: 2,
      maxStones: 1500,
      splitInto: 2,          // her ezilmede kaç parça
      // fizik
      gravity: 2400,         // px/s²  (halka dolunca dışarı taşar)
      restitution: 0.28,
      friction: 0.999,
      vmax: 1500,
      // makine: iki dişli silindir
      rollerR: 0.295,        // silindir yarıçapı (arena r oranı)
      rollerGap: 0.02,
      rollerX: 0.300,        // merkezden yatay uzaklık
      rollerY: 0.400,         // merkezden aşağı (halka içinde)
      teeth: 9,
      toothR: 0.040,
      spin: 1.15,            // rad/sn
      // ezilme
      crushGap: 1.72,        // temas mesafesi: (r1+r2) * bu → ezilir
      crushHold: 0.006,
      // akış
      feed: 620,             // boğaza çekim
      swirl: 190,            // merkeze dönme akışı (kasırga)
      // halka
      ringBurst: true,       // dolunca halka kırılır
      ringBurstAt: 0.72,     // iç alanın bu oranı dolunca
      // görsel
      palette: "warm"        // warm | gem
    };

    /* ---------------- ÖLÇÜLER ---------------- */
    function arena() {
      var R = Math.min(W * 0.455, H * 0.315);
      return { cx: W / 2, cy: H * 0.47, r: R };
    }
    function playR() { return arena().r * (1 - P.ringW); }

    var stones = [];
    var fx = [];
    var shards = [];       // halka kırılınca etrafa saçılan cam parçaları
    var particles = [];
    var t = 0;
    var crushed = 0;
    var ringBroken = false;
    var ringBreakT = 0;
    var burstT = -1;
    var seedNow = 39162;
    function seedNext() { seedNow = (seedNow * 1664525 + 1013904223) >>> 0; return seedNow; }
    var events = [];

    function stoneR() { return playR() * P.stoneR; }

    /* kristal paleti: kırmızı / sarı / turuncu / pembe (referans) */
    var GEM = [
      { h: 348, s: 82, l: 56 },   // kırmızı-pembe
      { h: 14, s: 92, l: 56 },    // kırmızı
      { h: 38, s: 96, l: 58 },    // turuncu
      { h: 50, s: 96, l: 60 },    // sarı
      { h: 28, s: 94, l: 60 }     // amber
    ];

    function makeStone(x, y, vx, vy, family, r) {
      if (stones.length >= P.maxStones) return null;
      var g = GEM[family == null ? (rand() * GEM.length) | 0 : family];
      var s = {
        x: x, y: y, vx: vx, vy: vy,
        r: r || stoneR(),
        hue: g.h + (rand() - 0.5) * 10,
        sat: g.s, lit: g.l,
        rot: rand() * TAU,
        spin: (rand() - 0.5) * 7,
        shape: 0.80 + rand() * 0.24,     // çokgen "köşelilik"
        corners: 5 + ((rand() * 2) | 0), // 5-6 kenar
        alive: true,
        born: t,
        squash: 0,
        sqx: 1, sqy: 1,
        contact: 0,     // sıkışma süresi
        family: family == null ? 0 : family
      };
      stones.push(s);
      return s;
    }

    function reset(seed) {
      rand = mulberry32(seed == null ? 1 : seed);
      stones.length = 0; fx.length = 0; particles.length = 0; shards.length = 0;
      crushed = 0; t = 0; ringBroken = false; ringBreakT = 0; events.length = 0;
      var A = arena();
      for (var i = 0; i < P.startStones; i++) {
        var a = rand() * TAU, d = rand() * A.r * 0.35;
        makeStone(A.cx + Math.cos(a) * d, A.cy - A.r * 0.55 + Math.sin(a) * d * 0.4,
          (rand() - 0.5) * 120, (rand() - 0.5) * 120);
      }
    }

    /* ---------------- MAKİNE: İKİ DİŞLİ SİLİNDİR ---------------- */
    function machineState() {
      var A = arena(), R = A.r;
      var rr = R * P.rollerR;
      var gap = R * P.rollerGap;
      var cxOff = R * P.rollerX;
      var cy = A.cy + R * P.rollerY;
      var ang = t * P.spin;
      var rollers = [
        { x: A.cx - cxOff, y: cy, r: rr, a: ang, dir: 1 },
        { x: A.cx + cxOff, y: cy, r: rr, a: -ang, dir: -1 }
      ];
      // dişler
      var teeth = [];
      var tr = R * P.toothR;
      for (var i = 0; i < 2; i++) {
        var ro = rollers[i];
        for (var k = 0; k < P.teeth; k++) {
          var a2 = ro.a + (k * TAU) / P.teeth;
          teeth.push({
            x: ro.x + Math.cos(a2) * (ro.r + tr * 0.55),
            y: ro.y + Math.sin(a2) * (ro.r + tr * 0.55),
            r: tr, a: a2, roller: i
          });
        }
      }
      return { rollers: rollers, teeth: teeth, rr: rr, tr: tr, cy: cy };
    }

    /* silindir gövdesi ve dişleri: SDF-benzeri temas, ezme buradan gelir */
    function collideMachine(s, dt) {
      var ms = machineState();
      var touched = false;
      var r0 = ms.rollers[0], r1 = ms.rollers[1];
      var midX = (r0.x + r1.x) * 0.5;
      var halfSep = (r1.x - r0.x) * 0.5;
      var inThroatX = Math.abs(s.x - midX) < halfSep * 0.75 + s.r * 0.2;
      var inThroatY = Math.abs(s.y - r0.y) < r0.r * 0.55 + s.r * 0.2;

      // BOĞAZDA: gövdeler itmez → taş dişlilerin arasına girer (fizik: dişli kapar)
      if (inThroatX && inThroatY) return true;

      // gövdeler
      for (var i = 0; i < 2; i++) {
        var ro = ms.rollers[i];
        var dx = s.x - ro.x, dy = s.y - ro.y;
        var d = Math.sqrt(dx * dx + dy * dy) || 0.001;
        var gap = d - (ro.r + s.r);
        if (gap < 0) {
          // içeri it
          var nx = dx / d, ny = dy / d;
          s.x += nx * (-gap + 0.05);
          s.y += ny * (-gap + 0.05);
          var vn = s.vx * nx + s.vy * ny;
          if (vn < 0) {
            s.vx -= (1 + P.restitution) * vn * nx;
            s.vy -= (1 + P.restitution) * vn * ny;
          }
          // teğetsel sürüklenme (dönen silindir taşı çeker)
          var tx = -ny, ty = nx;
          var vt = s.vx * tx + s.vy * ty;
          var surf = ro.dir * P.spin * ro.r;
          s.vx += tx * (surf - vt) * 0.10;
          s.vy += ty * (surf - vt) * 0.10;
          touched = true;
        }
      }
      /* SADECE BOĞAZ: iki silindirin birbirine en yakın olduğu dar bölge.
         Bu, ezme hızını fiziksel olarak sınırlar (sonsuz patlama olmaz). */
      var r0 = ms.rollers[0], r1 = ms.rollers[1];
      var midX = (r0.x + r1.x) * 0.5;
      var gapHalf = (r1.x - r0.x) * 0.5;          // silindir merkezleri arası yarı
      var inThroatX = Math.abs(s.x - midX) < gapHalf * 0.55 + s.r * 0.4;
      var inThroatY = Math.abs(s.y - r0.y) < r0.r * 0.42 + s.r;
      if (inThroatX && inThroatY) touched = true;
      return touched;
    }

    /* ---------------- EZİLME ---------------- */
    function startCrush(s, nx, ny) {
      s.alive = false;
      crushed++;
      fx.push({
        x: s.x, y: s.y, r: s.r, hue: s.hue, sat: s.sat, lit: s.lit,
        life: 0.16, max: 0.16, rot: s.rot,
        sqx: Math.abs(nx) > Math.abs(ny) ? 0.42 : 1.5,
        sqy: Math.abs(nx) > Math.abs(ny) ? 1.5 : 0.42,
        ang: Math.atan2(ny, nx)
      });
      if (fx.length > 90) fx.splice(0, fx.length - 90);
      events.push({ type: "crush", x: s.x, y: s.y, hue: s.hue, family: s.family });

      // parçala: çocuklar boğazdan UZAĞA, yukarı doğru fırlar
      var n = P.splitInto;
      var A = arena();
      var updir = -1;   // yukarı (boğazdan çıkar)
      for (var i = 0; i < n; i++) {
        var a = -Math.PI / 2 + (rand() - 0.5) * 1.9;    // yukarıya doğru koni
        var speed = 220 + rand() * 260;
        var ch = makeStone(
          s.x + Math.cos(a) * s.r * 1.6,
          s.y + Math.sin(a) * s.r * 1.6,
          Math.cos(a) * speed,
          Math.sin(a) * speed * updir * -1,
          (s.family + 1 + ((rand() * 3) | 0)) % GEM.length
        );
        if (ch) ch.born = t + 0.30;   // koruma: hemen tekrar ezilmesin
      }
      // küçük kıvılcım
      for (var k = 0; k < 6; k++) {
        var pa = rand() * TAU, ps = 90 + rand() * 220;
        particles.push({
          x: s.x, y: s.y, vx: Math.cos(pa) * ps, vy: Math.sin(pa) * ps,
          life: 0.30 + rand() * 0.22, max: 0.52, hue: s.hue, r: 1.2 + rand() * 1.6
        });
      }
      if (particles.length > 400) particles.splice(0, particles.length - 400);
    }

    /* ---------------- HALKA KIRILMASI ---------------- */
    /* doluluk: taşların kapladığı alan / iç alan (packing payı ile) */
    var PACK = 1.0;      // gerçekçi paketleme verimi
    function ringFill() {
      var pr = playR();
      var inner = Math.max(pr - stoneR() * 1.2, 1);
      var area = Math.PI * inner * inner * PACK;
      var used = 0;
      for (var i = 0; i < stones.length; i++) {
        if (!stones[i].alive) continue;
        used += Math.PI * stones[i].r * stones[i].r;
      }
      return Math.min(1, used / Math.max(area, 1));
    }

    function breakRing() {
      if (ringBroken || !P.ringBurst) return;
      ringBroken = true;
      ringBreakT = t;
      events.push({ type: "ringbreak", x: arena().cx, y: arena().cy });

      // taşlara dışa patlama hızı (ekrana saçılma)
      var A = arena();
      for (var si = 0; si < stones.length; si++) {
        var st = stones[si];
        if (!st.alive) continue;
        var sdx = st.x - A.cx, sdy = st.y - A.cy;
        var sd = Math.sqrt(sdx * sdx + sdy * sdy) || 1;
        var sp = 620 + rand() * 900;
        st.vx += (sdx / sd) * sp;
        st.vy += (sdy / sd) * sp - 220;
        st.spin += (rand() - 0.5) * 22;
        st.frozen = false;
      }
      burstT = t;

      // cam parçaları: çember boyunca kırılan dilimler
      var n = 46;
      for (var i = 0; i < n; i++) {
        var a = (i / n) * TAU + rand() * 0.05;
        var rr = A.r * (1 - P.ringW * 0.5);
        shards.push({
          x: A.cx + Math.cos(a) * rr,
          y: A.cy + Math.sin(a) * rr,
          vx: Math.cos(a) * (320 + rand() * 520),
          vy: Math.sin(a) * (320 + rand() * 520) - 60,
          w: A.r * (0.10 + rand() * 0.10),
          h: A.r * (0.035 + rand() * 0.04),
          rot: a + Math.PI / 2,
          spin: (rand() - 0.5) * 14,
          life: 1.6, max: 1.6
        });
      }
    }

    /* ---------------- FİZİK ---------------- */
    function collideStones() {
      // sort-and-sweep, x sıralı
      var order = stones.filter(function (s) { return s.alive; });
      order.sort(function (a, b) { return a.x - b.x; });
      var passes = 2;
      for (var pass = 0; pass < passes; pass++) {
        for (var i = 0; i < order.length; i++) {
          var a = order[i];
          if (!a.alive) continue;
          for (var j = i + 1; j < order.length; j++) {
            var b = order[j];
            if (!b.alive) continue;
            var dx = b.x - a.x;
            if (dx > a.r + b.r) break;
            var dy = b.y - a.y;
            if (dy > a.r + b.r || dy < -(a.r + b.r)) continue;
            var d2 = dx * dx + dy * dy;
            var rr = a.r + b.r;
            if (d2 >= rr * rr) continue;
            var d = Math.sqrt(d2);
            var nx, ny;
            if (d < 0.001) { nx = 1; ny = 0; d = 0.001; }
            else { nx = dx / d; ny = dy / d; }
            var overlap = rr - d;
            a.x -= nx * overlap * 0.5; a.y -= ny * overlap * 0.5;
            b.x += nx * overlap * 0.5; b.y += ny * overlap * 0.5;
            var rvx = b.vx - a.vx, rvy = b.vy - a.vy;
            var vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              var imp = -(1 + P.restitution) * vn * 0.5;
              a.vx -= imp * nx; a.vy -= imp * ny;
              b.vx += imp * nx; b.vy += imp * ny;
            }
          }
        }
      }
    }

    function step(dt) {
      if (dt == null) dt = 1 / 60;
      dt = Math.min(dt, 1 / 30);
      var sub = 2, h = dt / sub;
      for (var k = 0; k < sub; k++) substep(h);
      t += dt;

      // fx yaşlandırma
      for (var i = fx.length - 1; i >= 0; i--) { fx[i].life -= dt; if (fx[i].life <= 0) fx.splice(i, 1); }
      for (i = particles.length - 1; i >= 0; i--) {
        var p = particles[i];
        p.life -= dt;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.98; p.vy *= 0.98;
      }
      for (i = shards.length - 1; i >= 0; i--) {
        var sh = shards[i];
        sh.life -= dt;
        if (sh.life <= 0) { shards.splice(i, 1); continue; }
        sh.vy += 1100 * dt;
        sh.x += sh.vx * dt; sh.y += sh.vy * dt;
        sh.rot += sh.spin * dt;
        sh.vx *= 0.995;
      }
      if (!ringBroken && ringFill() >= P.ringBurstAt) breakRing();

      // döngü: kırılmadan ~3.2 sn sonra yeni tur (referans tekrar ediyor)
      if (ringBroken && burstT > 0 && t - burstT > 3.2) {
        var keep = P.ringBurst;
        reset(seedNext());
        P.ringBurst = keep;
      }
    }

    function substep(h) {
      var A = arena(), pr = playR();
      var alive = stones.filter(function (s) { return s.alive; });

      for (var i = 0; i < alive.length; i++) {
        var s = alive[i];

        // kasırga: merkeze doğru yukarı akış (taşlar silindire düşer)
        var rx = A.cx - s.x, ry = A.cy - s.y;
        var rl = Math.sqrt(rx * rx + ry * ry) || 1;
        var ux = rx / rl, uy = ry / rl;

        s.vy += P.gravity * h;
        if (!ringBroken) {
          // huni akışı: taşları iki silindirin arasına doğru çek
          var throatX = A.cx, throatY = A.cy + A.r * P.rollerY - A.r * 0.10;
          var tx2 = throatX - s.x, ty2 = throatY - s.y;
          var tl2 = Math.sqrt(tx2 * tx2 + ty2 * ty2) || 1;
          var pull = (tl2 < A.r * 0.95) ? P.feed : P.feed * 0.35;
          s.vx += (tx2 / tl2) * pull * h;
          s.vy += (ty2 / tl2) * pull * h;
          s.vx += ux * P.swirl * h;
          s.vy += uy * P.swirl * h;
          s.vx *= P.friction; s.vy *= P.friction;
        } else {
          s.vx *= 0.999; s.vy *= 0.999;
        }
        var sp = Math.sqrt(s.vx * s.vx + s.vy * s.vy);
        if (sp > P.vmax) { s.vx *= P.vmax / sp; s.vy *= P.vmax / sp; }

        s.x += s.vx * h;
        s.y += s.vy * h;
        s.rot += s.spin * h;

        // makine teması
        var touched = collideMachine(s, h);

        // ezilme kuralı: boğaza YUKARIDAN giren taş, temasta kalırsa ezilir
        var canCrush = !ringBroken && t > s.born;
        if (touched && canCrush) {
          s.contact += h;
          if (s.contact > P.crushHold) {
            var ms = machineState();
            var nx2 = s.x - ms.rollers[0].x, ny2 = s.y - ms.rollers[0].y;
            var nl = Math.sqrt(nx2 * nx2 + ny2 * ny2) || 1;
            startCrush(s, nx2 / nl, ny2 / nl);
            continue;
          }
        } else {
          s.contact = Math.max(0, s.contact - h * 2);
        }

        // ekran kenarı (halka kırıldıysa taşlar ekrana yayılır)
        if (ringBroken) {
          var mg = s.r * 0.5;
          if (s.x < mg) { s.x = mg; s.vx = Math.abs(s.vx) * 0.5; }
          if (s.x > W - mg) { s.x = W - mg; s.vx = -Math.abs(s.vx) * 0.5; }
          if (s.y < mg) { s.y = mg; s.vy = Math.abs(s.vy) * 0.5; }
          if (s.y > H - mg) { s.y = H - mg; s.vy = -Math.abs(s.vy) * 0.5; }
          continue;
        }

        // çember
        var dx = s.x - A.cx, dy = s.y - A.cy;
        var d = Math.sqrt(dx * dx + dy * dy) || 0.001;
        var lim = pr - s.r;
        if (d > lim) {
          var wx = dx / d, wy = dy / d;
          s.x = A.cx + wx * lim;
          s.y = A.cy + wy * lim;
          var vn = s.vx * wx + s.vy * wy;
          if (vn > 0) {
            s.vx -= (1 + P.restitution * 2) * vn * wx;
            s.vy -= (1 + P.restitution * 2) * vn * wy;
          }
        }
      }

      collideStones();

      // çarpışmadan sonra tekrar çembere sabitle
      for (i = 0; i < stones.length; i++) {
        var st = stones[i];
        if (!st.alive) continue;
        if (!ringBroken) {
          var ddx = st.x - A.cx, ddy = st.y - A.cy;
          var dd = Math.sqrt(ddx * ddx + ddy * ddy) || 0.001;
          var lm = pr - st.r;
          if (dd > lm) { st.x = A.cx + ddx / dd * lm; st.y = A.cy + ddy / dd * lm; }
        } else {
          var mg2 = st.r * 0.5;
          if (st.x < mg2) { st.x = mg2; st.vx = Math.abs(st.vx) * 0.4; }
          if (st.x > W - mg2) { st.x = W - mg2; st.vx = -Math.abs(st.vx) * 0.4; }
          if (st.y < mg2) { st.y = mg2; st.vy = Math.abs(st.vy) * 0.4; }
          if (st.y > H - mg2) { st.y = H - mg2; st.vy = -Math.abs(st.vy) * 0.4; }
        }
      }

      // ölüleri temizle
      if (stones.length) {
        var keep = [];
        for (i = 0; i < stones.length; i++) if (stones[i].alive) keep.push(stones[i]);
        if (keep.length !== stones.length) { stones.length = 0; for (i = 0; i < keep.length; i++) stones.push(keep[i]); }
      }
    }

    reset(opts.seed);

    return {
      P: P, stones: stones, events: events, fx: fx, particles: particles, shards: shards,
      step: step, reset: reset, arena: arena, playR: playR, machineState: machineState,
      stoneR: stoneR, ringFill: ringFill,
      ringBroken: function () { return ringBroken; },
      ringBreakT: function () { return ringBreakT; },
      stats: function () {
        var n = 0;
        for (var i = 0; i < stones.length; i++) if (stones[i].alive) n++;
        return { stones: n, crushed: crushed, t: t, fill: ringFill() };
      },
      resize: function (w, h) { W = w; H = h; },
      setParam: function (k, v) { if (k in P) P[k] = v; }
    };
  }

  window.KristalEngine = { create: create };
})();
