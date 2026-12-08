/* ============================================================================
   TrdAsmr Foundry — motor (kendi başına, bağımlılık yok)
   Bilye fiziği (uzamsal hash + impulse), metal rende, koloni uzaması,
   yoğunluk haritası, parçacık ve ses sentezi.
   ============================================================================ */
(function (G) {
  "use strict";

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const rndi = (a, b) => Math.floor(rnd(a, b + 1));

  /* ---------------------------------------------------------------- palet */
  const PALETTES = {
    foundry: {
      name: "Foundry",
      bg0: "#070a0e", bg1: "#0d1319", grid: "rgba(90,200,255,.075)",
      rail: "#16303c", railHi: "#2b6b82", railLo: "#0b1a22",
      ball0: "#7ef0ff", ball1: "#2f8fb0", ballEdge: "#c9fbff",
      hot: "#ff8a3d", hot2: "#ffd166", dust: "#5f8fa3",
      metal: "#9fbccb", glow: "rgba(126,240,255,.55)"
    },
    obsidian: {
      name: "Obsidian",
      bg0: "#0a0a0f", bg1: "#141420", grid: "rgba(255,138,61,.07)",
      rail: "#2a2233", railHi: "#6b3f7a", railLo: "#16111d",
      ball0: "#ffb26b", ball1: "#a34c1c", ballEdge: "#ffe3c2",
      hot: "#ff5a5a", hot2: "#ffd166", dust: "#8a6f9a",
      metal: "#c9a9d6", glow: "rgba(255,138,61,.5)"
    },
    jade: {
      name: "Jade",
      bg0: "#06100c", bg1: "#0b1a14", grid: "rgba(110,255,190,.07)",
      rail: "#123328", railHi: "#2f7a5c", railLo: "#08170f",
      ball0: "#9dffc9", ball1: "#1f7a55", ballEdge: "#dcfff0",
      hot: "#ffd166", hot2: "#ff8a3d", dust: "#5f9a86",
      metal: "#a8d6c4", glow: "rgba(110,255,190,.5)"
    }
  };

  /* ---------------------------------------------------------------- parçacık */
  class Particles {
    constructor(max) { this.max = max; this.a = []; this.budget = 0; }
    emit(x, y, n, o) {
      o = o || {};
      // aşırı yükte parçacık üretimini kıs (kasmanın ana sebebi)
      var cap = this.max * (this.a.length > this.max * 0.7 ? 0.25 : 1);
      for (let i = 0; i < n && this.a.length < cap; i++) {
        const ang = rnd(0, TAU), sp = rnd(o.s0 || 20, o.s1 || 160);
        this.a.push({
          x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - (o.up || 0),
          life: rnd(o.l0 || .3, o.l1 || 1.1), t: 0,
          r: rnd(o.r0 || 1, o.r1 || 3.4), c: o.c || "#7ef0ff", g: o.g == null ? 320 : o.g
        });
      }
    }
    step(dt) {
      const a = this.a;
      for (let i = a.length - 1; i >= 0; i--) {
        const p = a[i];
        p.t += dt;
        if (p.t >= p.life) { a.splice(i, 1); continue; }
        p.vy += p.g * dt;
        p.vx *= .985; p.vy *= .985;
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
    }
    draw(ctx) {
      const a = this.a;
      for (let i = 0; i < a.length; i++) {
        const p = a[i], k = 1 - p.t / p.life;
        ctx.globalAlpha = k * .9;
        ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.4 + k * 0.9), 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  /* ---------------------------------------------------------------- bilye */
  class Ball {
    constructor(x, y, r, opts) {
      opts = opts || {};
      this.x = x; this.y = y; this.r = r;
      this.vx = opts.vx || 0; this.vy = opts.vy || 0;
      this.mass = opts.mass != null ? opts.mass : r * r * 0.01;
      this.hue = opts.hue != null ? opts.hue : 190;
      this.hit = 0;          // vurulma parlaması
      this.alive = true;
      this.spin = rnd(0, TAU);
      this.glow = opts.glow || 0;
    }
  }

  /* ---------------------------------------------------------------- dünya */
  class World {
    constructor(o) {
      this.w = o.w; this.h = o.h;
      this.gravity = o.gravity == null ? 1500 : o.gravity;
      this.balls = [];
      this.cell = 34;
      this.grid = new Map();
      this.time = 0;
      this.pal = PALETTES[o.palette || "foundry"];
      this.parts = new Particles(o.maxParts || 1200);
      this.onImpact = null;
    }

    key(x, y) { return ((x / this.cell) | 0) + ":" + ((y / this.cell) | 0); }

    rebuild() {
      this.grid.clear();
      const b = this.balls;
      for (let i = 0; i < b.length; i++) {
        const p = b[i];
        if (!p.alive) continue;
        const k = this.key(p.x, p.y);
        let arr = this.grid.get(k);
        if (!arr) { arr = []; this.grid.set(k, arr); }
        arr.push(p);
      }
    }

    near(x, y, r, out) {
      out.length = 0;
      const c = this.cell;
      const x0 = ((x - r) / c) | 0, x1 = ((x + r) / c) | 0;
      const y0 = ((y - r) / c) | 0, y1 = ((y + r) / c) | 0;
      for (let gx = x0; gx <= x1; gx++) for (let gy = y0; gy <= y1; gy++) {
        const arr = this.grid.get(gx + ":" + gy);
        if (arr) for (let i = 0; i < arr.length; i++) out.push(arr[i]);
      }
      return out;
    }

    /* sabit adım: düşük fps'de bile fizik bozulmaz, sadece daha az adım işlenir */
    stepFixed(h) { this.step(h); }

    step(dt) {
      this.time += dt;
      const b = this.balls, g = this.gravity;
      for (let i = 0; i < b.length; i++) {
        const p = b[i];
        if (!p.alive) continue;
        p.vy += g * dt;
        p.vx *= 0.9992;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.spin += p.vx * dt * 0.02;
        if (p.hit > 0) p.hit = Math.max(0, p.hit - dt * 3.2);
      }
      this.rebuild();
      // bilye arttıkça iterasyon azalt (kalite/akıcılık dengesi)
      var n = this.balls.length;
      var it = n > 1400 ? 1 : n > 700 ? 1 : 2;
      this.solve(it);
      this.walls();
    }

    /* uzamsal hash ile çift bazlı çözüm */
    solve(iterations) {
      const b = this.balls, tmp = [];
      for (let it = 0; it < iterations; it++) {
        this.rebuild();
        for (let i = 0; i < b.length; i++) {
          const a = b[i];
          if (!a.alive) continue;
          const list = this.near(a.x, a.y, a.r + 40, tmp);
          for (let j = 0; j < list.length; j++) {
            const c = list[j];
            if (c === a || !c.alive) continue;
            const dx = c.x - a.x, dy = c.y - a.y;
            const rr = a.r + c.r;
            const d2 = dx * dx + dy * dy;
            if (d2 >= rr * rr || d2 < 1e-6) continue;
            const d = Math.sqrt(d2);
            const nx = dx / d, ny = dy / d;
            const overlap = rr - d;
            const ma = a.mass, mc = c.mass, sum = ma + mc;
            const pushA = (mc / sum) * overlap * 0.86;
            const pushC = (ma / sum) * overlap * 0.86;
            a.x -= nx * pushA; a.y -= ny * pushA;
            c.x += nx * pushC; c.y += ny * pushC;
            // impulse (enerji koruyan, sönümlü)
            const rvx = c.vx - a.vx, rvy = c.vy - a.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const e = 0.18;
              const jImp = -(1 + e) * vn / (1 / ma + 1 / mc);
              a.vx -= (jImp / ma) * nx; a.vy -= (jImp / ma) * ny;
              c.vx += (jImp / mc) * nx; c.vy += (jImp / mc) * ny;
              const power = Math.min(1, Math.abs(vn) / 900);
              if (power > 0.12) {
                a.hit = c.hit = Math.max(a.hit, power);
                if (this.onImpact) this.onImpact(a, c, power, nx, ny);
              }
            }
          }
        }
      }
    }

    walls() {
      const b = this.balls, W = this.w, H = this.h;
      for (let i = 0; i < b.length; i++) {
        const p = b[i];
        if (!p.alive) continue;
        if (p.x - p.r < 0) { p.x = p.r; p.vx = Math.abs(p.vx) * 0.5; }
        if (p.x + p.r > W) { p.x = W - p.r; p.vx = -Math.abs(p.vx) * 0.5; }
        if (p.y + p.r > H) {
          p.y = H - p.r;
          if (Math.abs(p.vy) > 40 && this.onImpact) this.onImpact(p, null, Math.min(1, p.vy / 900), 0, -1);
          p.vy = -Math.abs(p.vy) * 0.22;
          p.vx *= 0.94;
        }
        if (p.y - p.r < 0) { p.y = p.r; p.vy = Math.abs(p.vy) * 0.3; }
      }
    }

    add(x, y, r, opts) {
      const p = new Ball(x, y, r, opts);
      this.balls.push(p);
      return p;
    }

    count() {
      let n = 0;
      for (let i = 0; i < this.balls.length; i++) if (this.balls[i].alive) n++;
      return n;
    }

    /* ekranın altındaki bilyeleri sıkıştır: koloni/çoğaltma için */
    bottom(n, maxY) {
      const b = this.balls, out = [];
      for (let i = 0; i < b.length; i++) {
        const p = b[i];
        if (!p.alive) continue;
        if (maxY != null && p.y < maxY) continue;
        out.push(p);
      }
      out.sort((a, b2) => b2.y - a.y);
      return out.slice(0, n);
    }
  }

  /* ---------------------------------------------------------------- render */
  class Renderer {
    constructor(canvas, world, pal) {
      this.cv = canvas;
      this.ctx = canvas.getContext("2d", { alpha: false });
      this.world = world;
      this.pal = pal;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this._cache = {};
      this.scale = 1;
      this.resize();
    }
    resize() {
      const cv = this.cv;
      const w = cv.clientWidth || 390, h = cv.clientHeight || 780;
      cv.width = Math.round(w * this.dpr);
      cv.height = Math.round(h * this.dpr);
      this.w = w; this.h = h;
      this.world.w = w; this.world.h = h;
    }
    grid(ctx, w, h) {
      const p = this.pal, s = 26;
      ctx.strokeStyle = p.grid; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x < w; x += s) { ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, h); }
      for (let y = 0; y < h; y += s) { ctx.moveTo(0, y + .5); ctx.lineTo(w, y + .5); }
      ctx.stroke();
      // vinyet
      const gr = ctx.createRadialGradient(w / 2, h * .42, h * .12, w / 2, h * .5, h * .72);
      gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,.62)");
      ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
    }
    /* bilye görünümü bir kez sprite'a çizilir → her karede gradient yok (FPS kazancı) */
    sprite(pal, hot) {
      this._cache = this._cache || {};
      const k = (pal.ball0 || "") + (hot ? "|h" : "|n") + Math.round(this._spriteR || 16);
      if (this._cache[k]) return this._cache[k];
      const R = Math.round(this._spriteR || 16), S = R * 2 + 4;
      const c = document.createElement("canvas");
      c.width = S; c.height = S;
      const x = c.getContext("2d");
      const g = x.createRadialGradient(S / 2 - R * .35, S / 2 - R * .4, R * .12, S / 2, S / 2, R * 1.02);
      if (hot) { g.addColorStop(0, "#ffffff"); g.addColorStop(.42, pal.hot2); g.addColorStop(1, pal.hot); }
      else { g.addColorStop(0, pal.ballEdge); g.addColorStop(.5, pal.ball0); g.addColorStop(1, pal.ball1); }
      x.fillStyle = g; x.beginPath(); x.arc(S / 2, S / 2, R, 0, TAU); x.fill();
      x.globalAlpha = .55; x.fillStyle = "#fff";
      x.beginPath(); x.arc(S / 2 - R * .34, S / 2 - R * .38, R * .17, 0, TAU); x.fill();
      this._cache[k] = c;
      return c;
    }
    drawBalls(ctx) {
      const p = this.pal, b = this.world.balls;
      // ortalama yarıçap sprite boyunu belirler
      let sum = 0, cnt = 0;
      for (let i = 0; i < b.length; i += 7) { if (b[i].alive) { sum += b[i].r; cnt++; } }
      this._spriteR = cnt ? Math.max(6, Math.min(30, sum / cnt)) : 12;
      const normal = this.sprite(p, false), burning = this.sprite(p, true);
      const R = this._spriteR;
      for (let i = 0; i < b.length; i++) {
        const o = b[i];
        if (!o.alive) continue;
        const sc = o.r / R;
        const img = o.hit > .05 ? burning : normal;
        const d = img.width * sc;
        ctx.drawImage(img, o.x - d / 2, o.y - d / 2, d, d);
        if (o.hit > .45) {
          ctx.strokeStyle = p.glow; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(o.x, o.y, o.r + 2, 0, TAU); ctx.stroke();
        }
      }
    }
  }

  /* ---------------------------------------------------------------- ses */
  class Sound {
    constructor() { this.ctx = null; this.master = null; this.on = true; }
    boot() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.22;
      this.master.connect(this.ctx.destination);
      // hafif yankı: endüstriyel boşluk hissi
      this.delay = this.ctx.createDelay(0.4);
      this.delay.delayTime.value = 0.13;
      this.fb = this.ctx.createGain(); this.fb.gain.value = 0.22;
      this.delay.connect(this.fb); this.fb.connect(this.delay);
      this.delay.connect(this.master);
    }
    resume() { if (this.ctx && this.ctx.state === "suspended") this.ctx.resume(); }
    /* metalik ping: çarpışma gücüne göre ton */
    ping(power, hue) {
      if (!this.ctx || !this.on) return;
      const c = this.ctx, t = c.currentTime;
      const o = c.createOscillator(), g = c.createGain();
      o.type = "triangle";
      const base = 240 + hue * 1.2 + rnd(-18, 18);
      o.frequency.setValueAtTime(base * (1 + power * .9), t);
      o.frequency.exponentialRampToValueAtTime(base * .55, t + .16);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05 + power * 0.16, t + .008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + .22);
      o.connect(g); g.connect(this.master); g.connect(this.delay);
      o.start(t); o.stop(t + .26);
    }
    /* pres/ezme: gürültü patlaması */
    crush() {
      if (!this.ctx || !this.on) return;
      const c = this.ctx, t = c.currentTime;
      const len = Math.floor(c.sampleRate * 0.3);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
      const src = c.createBufferSource(); src.buffer = buf;
      const f = c.createBiquadFilter(); f.type = "bandpass";
      f.frequency.value = 520; f.Q.value = .9;
      const g = c.createGain(); g.gain.value = .5;
      src.connect(f); f.connect(g); g.connect(this.master); g.connect(this.delay);
      src.start(t);
    }
  }

  /* ---------------------------------------------------------------- dışa */
  G.TRD = { World, Ball, Renderer, Sound, Particles, PALETTES, clamp, lerp, rnd, rndi, TAU };
})(window);
