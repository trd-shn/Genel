/* ============================================================================
   TrdAsmr Foundry — makineler
   Her makine kendi çizimine, kendi sesine ve kendi etkisine sahip.
   Ortak arayüz:  update(dt, world, ctx)  ·  render(ctx, pal, t)  ·  label
   ============================================================================ */
(function (G) {
  "use strict";
  const T = G.TRD, { clamp, lerp, rnd, TAU } = T;

  /* ---------------------------------------------------------------- taban */
  class Machine {
    constructor(o) {
      Object.assign(this, {
        x: 195, y: 300, w: 150, h: 90, t: 0, active: true, name: "machine"
      }, o || {});
      this.power = this.power == null ? 1 : this.power;
    }
    base(ctx, pal) {
      // makine gövdesi: koyu metal + üst kenar ışığı
      const { x, y, w, h } = this;
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, pal.railHi); g.addColorStop(.35, pal.rail);
      g.addColorStop(1, pal.railLo);
      ctx.fillStyle = g;
      roundRect(ctx, x - w / 2, y - h / 2, w, h, 9);
      ctx.fill();
      ctx.strokeStyle = pal.railHi; ctx.lineWidth = 1;
      roundRect(ctx, x - w / 2, y - h / 2, w, h, 9);
      ctx.stroke();
      // perçinler
      ctx.fillStyle = pal.metal;
      for (let i = 0; i < 5; i++) {
        const px = x - w / 2 + 9 + i * ((w - 18) / 4);
        ctx.beginPath(); ctx.arc(px, y - h / 2 + 7, 1.7, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(px, y + h / 2 - 7, 1.7, 0, TAU); ctx.fill();
      }
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  /* ---------------------------------------------------------------- 1. PRES */
  class Press extends Machine {
    constructor(o) { super(Object.assign({ name: "Hidrolik Pres", w: 190, h: 34 }, o)); this.phase = 0; }
    update(dt, w) {
      this.t += dt; this.phase += dt * (1.1 * this.power);
      const cyc = this.phase % TAU;
      const down = Math.sin(cyc) > 0;            // iner / çıkar
      const yy = this.y + (down ? this.h * .5 + 8 : -10);
      if (down) {
        // pres altındaki bilyelere baskı
        const targets = w.balls;
        for (let i = 0; i < targets.length; i++) {
          const b = targets[i];
          if (!b.alive) continue;
          if (Math.abs(b.x - this.x) < this.w * .5 && Math.abs(b.y - yy) < 26) {
            b.vy += 900 * dt;
            b.vx += (b.x - this.x) * 1.4 * dt;
            b.r = Math.max(2.4, b.r - dt * 5.5 * this.power);
          }
        }
      }
    }
    render(ctx, pal) {
      this.base(ctx, pal);
      const cyc = this.phase % TAU;
      const down = Math.sin(cyc) > 0;
      const yy = this.y + (down ? this.h * .5 + 8 : -10);
      // ray
      ctx.strokeStyle = pal.railHi; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(this.x - this.w * .42, this.y - 26);
      ctx.lineTo(this.x - this.w * .42, this.y + 60); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(this.x + this.w * .42, this.y - 26);
      ctx.lineTo(this.x + this.w * .42, this.y + 60); ctx.stroke();
      // piston
      const g = ctx.createLinearGradient(this.x - 40, yy, this.x + 40, yy);
      g.addColorStop(0, pal.railLo); g.addColorStop(.5, pal.metal); g.addColorStop(1, pal.railLo);
      ctx.fillStyle = g;
      roundRect(ctx, this.x - 46, yy - 6, 92, 12, 4); ctx.fill();
      // alt baskı plakası
      ctx.fillStyle = pal.rail;
      roundRect(ctx, this.x - 54, yy + 6, 108, 8, 3); ctx.fill();
      // kıvılcım
      if (down) {
        ctx.fillStyle = pal.hot;
        ctx.globalAlpha = .5;
        for (let i = 0; i < 4; i++) ctx.fillRect(this.x - 50 + rnd(0, 100), yy + 12 + rnd(0, 4), 2, 2);
        ctx.globalAlpha = 1;
      }
    }
  }

  /* ---------------------------------------------------------------- 2. RENDE */
  class Grinder extends Machine {
    constructor(o) { super(Object.assign({ name: "Öğütücü Rende", w: 210, h: 26 }, o)); this.spin = 0; }
    update(dt, w) {
      this.spin += dt * 9 * this.power;
      const cy = this.y + this.h * .5;
      for (let i = 0; i < w.balls.length; i++) {
        const b = w.balls[i];
        if (!b.alive) continue;
        if (Math.abs(b.x - this.x) < this.w * .5 && Math.abs(b.y - cy) < 22) {
          const s = Math.sign(b.x - this.x) || 1;
          b.vx += s * 340 * dt * this.power;
          b.vy -= 140 * dt;
          b.r = Math.max(2.2, b.r - dt * 4.2 * this.power);
        }
      }
    }
    render(ctx, pal) {
      this.base(ctx, pal);
      const cy = this.y + this.h * .5;
      // dönen dişler
      ctx.save();
      ctx.translate(this.x, cy);
      const n = 16;
      for (let i = 0; i < n; i++) {
        const a = this.spin + (i / n) * TAU;
        ctx.save(); ctx.rotate(a);
        ctx.fillStyle = i % 2 ? pal.metal : pal.railHi;
        ctx.beginPath();
        ctx.moveTo(0, -3); ctx.lineTo(this.w * .5, 0); ctx.lineTo(0, 3);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = pal.railLo;
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fill();
      ctx.fillStyle = pal.metal;
      ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }

  /* ---------------------------------------------------------------- 3. AYRIŞTIRICI */
  class Splitter extends Machine {
    constructor(o) { super(Object.assign({ name: "Ayrıştırıcı", w: 24, h: 150 }, o)); this.pulse = 0; }
    update(dt, w) {
      this.pulse = Math.max(0, this.pulse - dt * 3);
      for (let i = 0; i < w.balls.length; i++) {
        const b = w.balls[i];
        if (!b.alive) continue;
        if (Math.abs(b.x - this.x) < 16 && Math.abs(b.y - this.y) < this.h * .5) {
          const s = (b.vx >= 0 ? 1 : -1);
          b.vx = s * Math.max(120, Math.abs(b.vx));
        }
      }
    }
    render(ctx, pal) {
      this.base(ctx, pal);
      const g = ctx.createLinearGradient(this.x, this.y - this.h / 2, this.x, this.y + this.h / 2);
      g.addColorStop(0, pal.hot2); g.addColorStop(1, pal.hot);
      ctx.fillStyle = g;
      ctx.fillRect(this.x - 2, this.y - this.h * .42, 4, this.h * .84);
      ctx.globalAlpha = .6 + this.pulse;
      ctx.shadowColor = pal.hot; ctx.shadowBlur = 14;
      ctx.fillStyle = pal.hot;
      ctx.beginPath(); ctx.moveTo(this.x, this.y - this.h * .5);
      ctx.lineTo(this.x + 9, this.y); ctx.lineTo(this.x, this.y + this.h * .5);
      ctx.lineTo(this.x - 9, this.y); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }
  }

  /* ---------------------------------------------------------------- 4. VANTUZ */
  class Vortex extends Machine {
    constructor(o) { super(Object.assign({ name: "Girdap", w: 120, h: 120 }, o)); this.a = 0; }
    update(dt, w) {
      this.t += dt; this.a += dt * 2.4 * this.power;
      const R = this.w * .62;
      for (let i = 0; i < w.balls.length; i++) {
        const b = w.balls[i];
        if (!b.alive) continue;
        const dx = this.x - b.x, dy = this.y - b.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < R * 2.1) {
          const f = (1 - d / (R * 2.1)) * 620 * this.power;
          b.vx += (dx / d) * f * dt;
          b.vy += (dy / d) * f * dt - 180 * dt * (1 - d / (R * 2.1));
          // teğetsel dönme
          b.vx += (-dy / d) * f * .55 * dt;
          b.vy += (dx / d) * f * .55 * dt;
        }
      }
    }
    render(ctx, pal) {
      ctx.save();
      ctx.translate(this.x, this.y);
      for (let k = 0; k < 5; k++) {
        ctx.globalAlpha = .16 + k * .09;
        ctx.strokeStyle = k % 2 ? pal.ball0 : pal.hot;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        const rr = this.w * (.16 + k * .1);
        for (let a = 0; a < TAU * 1.15; a += .16) {
          const r2 = rr * (1 + a * .05);
          const px = Math.cos(a + this.a * (k % 2 ? 1 : -1)) * r2;
          const py = Math.sin(a + this.a * (k % 2 ? 1 : -1)) * r2;
          a === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 26);
      g.addColorStop(0, pal.ballEdge); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }

  /* ---------------------------------------------------------------- 5. DELGEÇ (çoğaltma) */
  class Duplicator extends Machine {
    constructor(o) { super(Object.assign({ name: "Delgeç", w: 110, h: 40 }, o)); this.cool = 0; this.onCopy = null; }
    update(dt, w) {
      this.cool -= dt;
      if (this.cool > 0) return;
      if (w.count() > 900) return;
      this.cool = Math.max(.28, 1.1 / this.power);
      // presin altındaki bilyeyi ikiye kopyala
      const y = this.y + this.h * .5 + 14;
      for (let i = 0; i < w.balls.length; i++) {
        const b = w.balls[i];
        if (!b.alive) continue;
        if (Math.abs(b.x - this.x) < 30 && Math.abs(b.y - y) < 26) {
          const r = Math.max(4, b.r * .74);
          const c = w.add(b.x + rnd(-14, 14), y, r, { vx: rnd(-90, 90), vy: -220, hue: b.hue });
          c.hit = .8;
          if (this.onCopy) this.onCopy(c);
          w.parts.emit(b.x, y, 6, { c: "#7ef0ff", s0: 40, s1: 130, l0: .2, l1: .5 });
          break;
        }
      }
    }
    render(ctx, pal) {
      this.base(ctx, pal);
      ctx.fillStyle = pal.hot2;
      ctx.globalAlpha = .8;
      roundRect(ctx, this.x - 26, this.y + this.h * .5 + 2, 52, 5, 2.5); ctx.fill();
      ctx.globalAlpha = 1;
      // merkez halka
      ctx.strokeStyle = pal.ball0; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(this.x, this.y, 10, 0, TAU); ctx.stroke();
    }
  }

  /* ---------------------------------------------------------------- 6. KOLONİ (uzayan köprü) */
  class Colonizer extends Machine {
    constructor(o) { super(Object.assign({ name: "Koloni Çekirdeği", w: 46, h: 46 }, o)); this.born = 0; }
    update(dt, w) {
      this.t += dt;
    }
    render(ctx, pal) {
      const p = 1 + Math.sin(this.t * 2.2) * .06;
      ctx.save(); ctx.translate(this.x, this.y); ctx.scale(p, p);
      const g = ctx.createRadialGradient(0, -6, 2, 0, 0, 24);
      g.addColorStop(0, pal.ballEdge); g.addColorStop(.55, pal.hot2); g.addColorStop(1, pal.hot);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.fill();
      ctx.strokeStyle = pal.metal; ctx.lineWidth = 2.5;
      for (let i = 0; i < 6; i++) {
        const a = this.t * .8 + i * TAU / 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 16, Math.sin(a) * 16);
        ctx.lineTo(Math.cos(a) * 27, Math.sin(a) * 27);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /* ---------------------------------------------------------------- 7. MOZAİK (görsele çevirme) */
  class Mosaic extends Machine {
    constructor(o) { super(Object.assign({ name: "Mozaik Tuvali", w: 150, h: 110 }, o)); this.grid = 13; this.need = 0; this.fill = 0; }
    update(dt, w) { this.t += dt; }
    render(ctx, pal) {
      const n = this.grid, s = Math.min(this.w / n, this.h / n);
      const ox = this.x - s * n / 2, oy = this.y - s * n / 2;
      ctx.globalAlpha = .22;
      ctx.strokeStyle = pal.ball0; ctx.lineWidth = 1;
      for (let i = 0; i <= n; i++) {
        ctx.beginPath(); ctx.moveTo(ox + i * s, oy); ctx.lineTo(ox + i * s, oy + n * s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ox, oy + i * s); ctx.lineTo(ox + n * s, oy + i * s); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      const filled = Math.floor(this.fill * n * n);
      for (let i = 0; i < filled; i++) {
        const cx = i % n, cy = (i / n) | 0;
        ctx.fillStyle = pal.ball0;
        ctx.globalAlpha = .55;
        ctx.fillRect(ox + cx * s + 1, oy + cy * s + 1, s - 2, s - 2);
      }
      ctx.globalAlpha = 1;
    }
  }

  /* ---------------------------------------------------------------- 8. FIRLATICI */
  class Launcher extends Machine {
    constructor(o) { super(Object.assign({ name: "Fırlatıcı", w: 64, h: 24 }, o)); this.cool = 0; this.dir = -Math.PI / 2; }
    update(dt, w) {
      this.cool -= dt;
      if (this.cool > 0 || w.count() > 950) return;
      this.cool = Math.max(.18, .55 / this.power);
      const s = 780 + Math.random() * 260;
      const b = w.add(this.x, this.y - 12, rnd(4, 7), {
        vx: Math.cos(this.dir) * s * .35 + rnd(-40, 40),
        vy: Math.sin(this.dir) * s, hue: 195
      });
      b.hit = .5;
      w.parts.emit(this.x, this.y - 12, 5, { c: "#7ef0ff", s0: 30, s1: 90, l0: .15, l1: .4 });
    }
    render(ctx, pal) {
      this.base(ctx, pal);
      ctx.save(); ctx.translate(this.x, this.y - 8); ctx.rotate(this.dir + Math.PI / 2);
      ctx.fillStyle = pal.metal;
      roundRect(ctx, -9, -20, 18, 34, 4); ctx.fill();
      ctx.fillStyle = pal.hot;
      roundRect(ctx, -6, -26, 12, 10, 3); ctx.fill();
      ctx.restore();
    }
  }

  G.MACHINES = { Press, Grinder, Splitter, Vortex, Duplicator, Colonizer, Mosaic, Launcher };
})(window);
