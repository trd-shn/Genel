/* ============================================================================
   TrdAsmr Foundry — modlar
   çoğalt · koloni · mozaik        (üç oyun da aynı motoru farklı oynuyor)
   ============================================================================ */
(function (G) {
  "use strict";
  const T = G.TRD, M = G.MACHINES, { clamp, lerp, rnd, rndi, TAU } = T;

  /* renk yardımcıları */
  const hsl = (h, s, l) => "hsl(" + h + "," + s + "%," + l + "%)";

  /* ---------------------------------------------------------------- ÇOĞALT */
  const multiply = {
    id: "multiply",
    title: "Çoğalt",
    tag: "delgeç · her ezme bir yeni bilye",
    init(g) {
      const w = g.world;
      g.machines = [
        new M.Duplicator({ x: 195, y: 250, power: 1.5 }),
        new M.Press({ x: 195, y: 470, power: 1.15, w: 220 }),
        new M.Grinder({ x: 195, y: 660, power: 1.3, w: 260 }),
        new M.Splitter({ x: 70, y: 380 }),
        new M.Splitter({ x: 320, y: 380 })
      ];
      for (let i = 0; i < 60; i++) {
        w.add(rnd(40, 350), rnd(80, 400), rnd(6, 12), { hue: rndi(180, 220) });
      }
      g.machines[0].onCopy = () => g.fx(1);
    },
    target: () => 1200,
    progress(g) { return clamp(g.world.count() / 1200, 0, 1); },
    hud(g) { return g.world.count() + " bilye"; }
  };

  /* ---------------------------------------------------------------- KOLONİ */
  const colony = {
    id: "colony",
    title: "Koloni",
    tag: "çekirdekten büyüyen bilye ağı",
    init(g) {
      const w = g.world;
      w.gravity = 620;
      g.core = new M.Colonizer({ x: 195, y: 300 });
      g.machines = [g.core, new M.Launcher({ x: 195, y: 730 }), new M.Vortex({ x: 195, y: 320, power: .5 })];
      g.nodes = [];
      g.links = [];
      g.grow = 0;
      // ilk 3 düğüm
      for (let i = 0; i < 3; i++) colony.spawnNode(g);
      for (let i = 0; i < 40; i++) w.add(rnd(60, 330), rnd(120, 260), rnd(5, 9));
    },
    spawnNode(g) {
      const w = g.world, cx = g.core.x, cy = g.core.y;
      const ang = rnd(0, TAU), dist = rnd(70, 150);
      const x = clamp(cx + Math.cos(ang) * dist, 26, w.w - 26);
      const y = clamp(cy + Math.sin(ang) * dist, 90, w.h - 120);
      const b = w.add(x, y, rnd(9, 15), { hue: 165, glow: 1, mass: 3 });
      g.nodes.push(b);
      g.links.push({ a: b, t: 0 });
      w.parts.emit(x, y, 10, { c: "#9dffc9", s0: 40, s1: 120, l0: .3, l1: .8 });
    },
    update(g, dt) {
      const w = g.world;
      g.grow += dt;
      // bağ dokusu: çekirdek ↔ düğüm yay kuvveti
      for (let i = 0; i < g.nodes.length; i++) {
        const n = g.nodes[i];
        if (!n.alive) continue;
        const dx = g.core.x - n.x, dy = g.core.y - n.y;
        const d = Math.hypot(dx, dy) || 1;
        const rest = 120;
        const f = (d - rest) * 2.6;
        n.vx += (dx / d) * f * dt;
        n.vy += (dy / d) * f * dt;
        n.vy -= 22 * dt;
      }
      // büyüme: her 1.6 sn yeni düğüm
      if (g.grow > 1.5 && g.nodes.length < 14) { g.grow = 0; colony.spawnNode(g); }
      // çekirdek bilyeleri yutar → düğüm büyür
      for (let i = 0; i < w.balls.length; i++) {
        const b = w.balls[i];
        if (!b.alive || b.glow) continue;
        if (Math.hypot(b.x - g.core.x, b.y - g.core.y) < 30) {
          b.alive = false;
          w.parts.emit(b.x, b.y, 5, { c: "#9dffc9", s0: 20, s1: 80, l0: .2, l1: .6 });
          const n = g.nodes[rndi(0, Math.max(0, g.nodes.length - 1))];
          if (n) n.r = Math.min(26, n.r + .7);
        }
      }
    },
    render(g, ctx, pal) {
      const w = g.world;
      // bağlar
      for (let i = 0; i < g.nodes.length; i++) {
        const n = g.nodes[i];
        if (!n.alive) continue;
        const d = Math.hypot(n.x - g.core.x, n.y - g.core.y);
        ctx.strokeStyle = "rgba(110,255,190," + clamp(1 - d / 320, .06, .5) + ")";
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(g.core.x, g.core.y);
        const mx = (g.core.x + n.x) / 2 + Math.sin(w.time * .8 + i) * 12;
        const my = (g.core.y + n.y) / 2 + Math.cos(w.time * .7 + i) * 12;
        ctx.quadraticCurveTo(mx, my, n.x, n.y);
        ctx.stroke();
      }
      // düğüm halkaları
      for (let i = 0; i < g.nodes.length; i++) {
        const n = g.nodes[i];
        if (!n.alive) continue;
        ctx.strokeStyle = "rgba(157,255,201,.45)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(n.x, n.y, n.r + 6 + Math.sin(w.time * 2 + i) * 2, 0, TAU); ctx.stroke();
      }
    },
    progress(g) { return clamp(g.nodes.length / 14, 0, 1); },
    hud(g) { return g.nodes.length + " düğüm"; }
  };

  /* ---------------------------------------------------------------- MOZAİK */
  const mosaic = {
    id: "mosaic",
    title: "Mozaik",
    tag: "bilyelerle görsel oluştur",
    init(g) {
      const w = g.world;
      g.gridN = 15;
      g.canvas2 = new M.Mosaic({ x: 195, y: 250, w: 300, h: 300 });
      g.canvas2.grid = g.gridN;
      g.machines = [g.canvas2, new M.Splitter({ x: 60, y: 520 }), new M.Splitter({ x: 330, y: 520 }),
                    new M.Launcher({ x: 195, y: 740, power: 1.2 })];
      g.cells = new Array(g.gridN * g.gridN).fill(null);
      g.done = 0;
      g.sprite = null;
      // hedef pikseller: harf "T" kabaca + gradient
      for (let y = 0; y < g.gridN; y++) for (let x = 0; x < g.gridN; x++) {
        const cx = x / (g.gridN - 1), cy = y / (g.gridN - 1);
        const letter = (y < 3 && Math.abs(cx - .5) < .38) || (Math.abs(cx - .5) < .09 && y < 12);
        const ring = Math.hypot(cx - .5, cy - .55) > .33 && Math.hypot(cx - .5, cy - .55) < .40;
        if (letter || ring) g.cells[y * g.gridN + x] = { hue: 165 + y * 2, on: false };
      }
      for (let i = 0; i < 90; i++) w.add(rnd(30, 360), rnd(340, 700), rnd(5, 9), { hue: rndi(150, 190) });
    },
    update(g, dt) {
      const w = g.world, n = g.gridN;
      const c = g.canvas2, s = Math.min(c.w / n, c.h / n);
      const ox = c.x - s * n / 2, oy = c.y - s * n / 2;
      // tuvalin içine giren bilye → hücreyi doldurur
      for (let i = 0; i < w.balls.length; i++) {
        const b = w.balls[i];
        if (!b.alive) continue;
        const gx = Math.floor((b.x - ox) / s), gy = Math.floor((b.y - oy) / s);
        if (gx < 0 || gy < 0 || gx >= n || gy >= n) continue;
        const idx = gy * n + gx;
        const cell = g.cells[idx];
        if (!cell || cell.on) continue;
        cell.on = true; g.done++;
        b.alive = false;
        w.parts.emit(b.x, b.y, 7, { c: "#9dffc9", s0: 30, s1: 110, l0: .2, l1: .6 });
        g.fx(.7);
      }
      c.fill = g.done / Math.max(1, g.cells.filter(Boolean).length);
    },
    render(g, ctx, pal) {
      const n = g.gridN, c = g.canvas2;
      const s = Math.min(c.w / n, c.h / n);
      const ox = c.x - s * n / 2, oy = c.y - s * n / 2;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const cell = g.cells[y * n + x];
        if (!cell) continue;
        ctx.fillStyle = cell.on ? hsl(cell.hue, 70, 62) : "rgba(255,255,255,.05)";
        ctx.globalAlpha = cell.on ? .95 : 1;
        ctx.fillRect(ox + x * s + 1.5, oy + y * s + 1.5, s - 3, s - 3);
        if (cell.on) {
          ctx.globalAlpha = .35; ctx.fillStyle = "#fff";
          ctx.fillRect(ox + x * s + 1.5, oy + y * s + 1.5, s - 3, 3);
        }
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = pal.railHi; ctx.lineWidth = 2;
      ctx.strokeRect(ox - 3, oy - 3, s * n + 6, s * n + 6);
    },
    progress(g) {
      const tot = g.cells.filter(Boolean).length || 1;
      return clamp(g.done / tot, 0, 1);
    },
    hud(g) { return "mozaik %" + Math.round(mosaic.progress(g) * 100); }
  };

  G.MODES = { multiply, colony, mosaic };
})(window);
