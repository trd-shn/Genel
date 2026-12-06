/* Sahne 1–5 · Ortak bounce simülasyonu yardımcısı burada */
(function () {
  "use strict";
  const H = window.H, add = window.addExample;
  const DARK = "#07070d";

  // ---- genel amaçlı sekme simülatörü (önceden hesaplanır, deterministik) --
  // opt: {w,h,steps, start:{x,y}, v:{x,y}, bounds(t)->{x0,x1,y0,y1}, onHit(hitCount, x, y)}
  function bounce(opts) {
    const N = opts.steps || 900;
    const pos = new Float32Array(N * 2);
    let x = opts.start.x, y = opts.start.y, vx = opts.v.x, vy = opts.v.y;
    let hits = 0;
    const events = [];
    const speedUp = opts.speedUp || 1;
    for (let i = 0; i < N; i++) {
      const b = opts.bounds(i / N);
      x += vx; y += vy;
      let hit = false, hx = x, hy = y;
      if (x < b.x0) { x = b.x0; vx = Math.abs(vx); hit = true; hx = b.x0; }
      if (x > b.x1) { x = b.x1; vx = -Math.abs(vx); hit = true; hx = b.x1; }
      if (y < b.y0) { y = b.y0; vy = Math.abs(vy); hit = true; hy = b.y0; }
      if (y > b.y1) { y = b.y1; vy = -Math.abs(vy); hit = true; hy = b.y1; }
      if (hit) {
        hits++;
        if (speedUp !== 1) { vx *= speedUp; vy *= speedUp; }
        if (opts.onHit) opts.onHit(hits, hx, hy, events, i / N);
        if (Math.abs(vx) > 40 || Math.abs(vy) > 40) { vx *= 0.55; vy *= 0.55; }
      }
      pos[i * 2] = x; pos[i * 2 + 1] = y;
    }
    return { pos: pos, N: N, events: events };
  }

  // ======================================================================
  // 1 · KAÇIŞ SİMÜLASYONU
  // ======================================================================
  add({
    id: "kacis", no: 1, title: "Kaçış Simülasyonu",
    subtitle: "“Bu top dışarı çıkacak. Ne zaman?”",
    hook: "Top küçük çemberde hapsolmuş; her çarpışma bir duvar parçasını kırıyor. Kaçacak ama ne zaman?",
    dur: 18, loop: true, priority: "① 1. sıra · en yüksek potansiyel",
    proof: "Üç sinyali birden vuruyor: açık döngü + döngülenebilirlik + konuşmasız. Format anatomisi sektör analizlerinde belgelenmiş [B].",
    tech: "Çarpışma simülasyonu · three.js / Canvas2D",
    build(ctx, w, h) {
      const cx = w / 2, cy = h * 0.46;
      const ringN = 4;
      const rMax = Math.min(w, h) * 0.42;
      const rings = [];
      for (let i = 0; i < ringN; i++) rings.push(rMax * (0.36 + i * 0.21));
      const segs = 14;
      const broken = new Array(ringN).fill(0).map(() => new Array(segs).fill(-1));
      const sim = bounce({
        steps: 1400,
        start: { x: cx, y: cy - rings[0] * 0.5 },
        v: { x: 3.1, y: 2.2 },
        speedUp: 1.012,
        bounds(t) {
          let r = rings[0];
          for (let i = 0; i < ringN; i++) if (t > 0.62 * (i + 1) / ringN) r = rings[Math.min(ringN - 1, i + 1)];
          return { x0: cx - r, x1: cx + r, y0: cy - r, y1: cy + r };
        },
        onHit(n, x, y, ev, tt) {
          // en yakın halkayı bul, o halkada en yakın segmenti kır
          const dx = x - cx, dy = y - cy;
          const rr = Math.hypot(dx, dy);
          let k = 0; for (let i = 0; i < ringN; i++) if (Math.abs(rr - rings[i]) < Math.abs(rr - rings[k])) k = i;
          const ang = Math.atan2(dy, dx);
          const si = ((Math.round((ang / (Math.PI * 2)) * segs) % segs) + segs) % segs;
          if (broken[k][si] < 0) { broken[k][si] = tt; ev.push({ t: tt, k: k, s: si }); }
        }
      });
      return { sim: sim, rings: rings, segs: segs, broken: broken, cx: cx, cy: cy };
    },
    draw(ctx, w, h, t, st) {
      ctx.fillStyle = DARK; ctx.fillRect(0, 0, w, h);
      const cx = st.cx, cy = st.cy, segs = st.segs;
      // halkalar
      for (let k = 0; k < st.rings.length; k++) {
        const r = st.rings[k];
        const brokenCount = st.broken[k].filter((v) => v >= 0 && v <= t).length;
        const alive = brokenCount < segs * 0.72;
        for (let s = 0; s < segs; s++) {
          const isBroken = st.broken[k][s] >= 0 && st.broken[k][s] <= t;
          if (isBroken) continue;
          const a0 = (s / segs) * Math.PI * 2 + 0.02, a1 = ((s + 1) / segs) * Math.PI * 2 - 0.02;
          ctx.beginPath();
          ctx.arc(cx, cy, r, a0, a1);
          const hue = 190 + k * 34;
          ctx.strokeStyle = "hsla(" + hue + ",90%," + (alive ? 62 : 40) + "%," + (alive ? 0.95 : 0.4) + ")";
          ctx.lineWidth = Math.max(3, w * 0.012);
          ctx.lineCap = "round";
          if (k === st.rings.length - 1) H.glow(ctx, "hsla(" + hue + ",95%,60%,.8)", w * 0.04);
          ctx.stroke();
          H.noGlow(ctx);
        }
      }
      // top izi
      const N = st.sim.N, idx = Math.min(N - 1, Math.floor(t * (N - 1)));
      const px = st.sim.pos;
      ctx.beginPath();
      const trail = 90;
      for (let i = Math.max(0, idx - trail); i <= idx; i++) {
        const x = px[i * 2], y = px[i * 2 + 1];
        if (i === Math.max(0, idx - trail)) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(120,230,255,.28)"; ctx.lineWidth = 2; ctx.stroke();
      const bx = px[idx * 2], by = px[idx * 2 + 1];
      H.glow(ctx, "#7ef0ff", w * 0.05);
      ctx.fillStyle = "#eafcff";
      ctx.beginPath(); ctx.arc(bx, by, w * 0.026, 0, Math.PI * 2); ctx.fill();
      H.noGlow(ctx);
      // HUD
      const brokenTotal = st.broken.reduce((a, b) => a + b.filter((v) => v >= 0 && v <= t).length, 0);
      H.mono(ctx, "WALLS BROKEN " + String(brokenTotal).padStart(3, "0"), w * 0.07, h * 0.9, w * 0.032, "rgba(160,220,255,.75)");
      const barW = w * 0.86;
      ctx.fillStyle = "rgba(255,255,255,.1)"; ctx.fillRect(w * 0.07, h * 0.925, barW, 5);
      ctx.fillStyle = "#7ef0ff"; ctx.fillRect(w * 0.07, h * 0.925, barW * H.clamp(brokenTotal / 34, 0, 1), 5);
      H.label(ctx, "KAÇIŞ", w * 0.07, h * 0.06, w * 0.038, "rgba(255,255,255,.5)", 700);
    }
  });

  // ======================================================================
  // 2 · FRAKTAL ZOOM (Mandelbrot)
  // ======================================================================
  add({
    id: "fraktal", no: 2, title: "Sonsuz Fraktal Zoom",
    subtitle: "“60 saniye yakınlaşacağız. Sonunda hiçbir şey değişmeyecek.”",
    hook: "Mandelbrot kümesi boyunca kesintisiz yakınlaşma.",
    dur: 30, loop: true, priority: "② 2. sıra · en net vaka kanıtı",
    proof: "Aynı format TikTok'ta 10,1M / 2,5M / 473K beğeni seviyelerinde dolaşımda ve “pt. 21, pt. 23” gibi serilere dönüşmüş [C].",
    tech: "GLSL shader · Mandelbrot + yumuşak renklendirme",
    build(ctx, w, h) {
      return { pal: null, cw: 0, ch: 0 };
    },
    draw(ctx, w, h, t, st, q) {
      const cxr = -0.743643887037151, cyi = 0.131825904205330;
      const zoom = Math.pow(2100, t);          // ~2100x, double hassasiyet için güvenli
      const span = 3.0 / zoom;
      // düşük çözünürlükte raymarch, sonra ölçekle (performans güvenliği)
      const scale = Math.max(0.16, (q || 0.5) * 0.5);
      const cw = Math.max(60, Math.round(w * scale)), ch = Math.max(60, Math.round(h * scale));
      if (!st.buf || st.cw !== cw || st.ch !== ch) {
        st.buf = document.createElement("canvas");
        st.buf.width = cw; st.buf.height = ch; st.cw = cw; st.ch = ch;
        st.img = st.buf.getContext("2d").createImageData(cw, ch);
      }
      const img = st.img, d = img.data;
      const aspect = cw / ch;
      const maxIt = 140;
      for (let y = 0; y < ch; y++) {
        const im = cyi + (y / ch - 0.5) * span;
        for (let x = 0; x < cw; x++) {
          const re = cxr + (x / cw - 0.5) * span * aspect;
          let zr = 0, zi = 0, i = 0;
          while (i < maxIt) {
            const nzr = zr * zr - zi * zi + re;
            zi = 2 * zr * zi + im; zr = nzr;
            if (zr * zr + zi * zi > 4) break;
            i++;
          }
          const p = (y * cw + x) * 4;
          if (i >= maxIt) { d[p] = 6; d[p + 1] = 5; d[p + 2] = 14; d[p + 3] = 255; }
          else {
            const sm = i + 1 - Math.log2(Math.max(1e-9, Math.log(zr * zr + zi * zi)));
            const v = Math.pow(Math.min(1, sm / maxIt), 0.55);
            // palet: turkuaz → mor → sıcak
            const r = Math.round(255 * Math.pow(v, 0.9) * (0.5 + 0.5 * Math.sin(t * 6.28 + v * 6)));
            const g = Math.round(90 + 120 * Math.pow(v, 0.7));
            const b = Math.round(255 * Math.pow(v, 0.45));
            d[p] = r; d[p + 1] = g; d[p + 2] = b; d[p + 3] = 255;
          }
        }
      }
      st.buf.getContext("2d").putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(st.buf, 0, 0, w, h);
      H.vignette(ctx, w, h, 0.35);
      H.mono(ctx, "z ← z² + c   ·   " + (zoom).toFixed(0) + "×", w * 0.07, h * 0.93, w * 0.032, "rgba(230,235,255,.7)");
      H.label(ctx, "MANDELBROT", w * 0.07, h * 0.06, w * 0.038, "rgba(255,255,255,.45)", 700);
    }
  });

  // ======================================================================
  // 3 · RİTMİK ÇARPIŞMA
  // ======================================================================
  add({
    id: "ritim", no: 3, title: "Ritmik Çarpışma",
    subtitle: "“Bu şarkıyı bitmeden tanıyacaksın.”",
    hook: "Her çarpışma bir nota; melodi çarpışmalardan oluşuyor.",
    dur: 22, loop: true, priority: "③ 3. sıra · yorum ve duet motoru",
    proof: "Tanıdık melodiyi yarıda bırakmak izlemeyi bırakmayı engelleyen en güçlü bilişsel kanca; kategoride en nadir ve en paylaşılabilir kalite [B].",
    tech: "Fizik + notaya eşlenmiş çarpışma · MIDI benzeri dizi",
    build() {
      // pentatonik yükselen bir dizi — tanıdık hissi verecek şekilde
      const notes = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 21, 19, 16, 14, 12, 9, 7, 4, 2];
      return { notes: notes };
    },
    draw(ctx, w, h, t, st) {
      ctx.fillStyle = "#08060f"; ctx.fillRect(0, 0, w, h);
      const notes = st.notes;
      const n = 12;
      const barW = (w * 0.8) / n;
      const baseY = h * 0.72;
      // piyano çubukları
      for (let i = 0; i < n; i++) {
        const phase = (t * 2.2 + i / n) % 1;
        const hit = Math.max(0, 1 - phase * 4);
        const bh = h * (0.1 + 0.22 * hit);
        const x = w * 0.1 + i * barW;
        ctx.fillStyle = "hsla(" + (180 + i * 12) + ",85%," + (30 + 45 * hit) + "%," + (0.55 + 0.45 * hit) + ")";
        ctx.fillRect(x + 3, baseY - bh, barW - 6, bh);
        if (hit > 0.35) {
          H.glow(ctx, "hsla(" + (180 + i * 12) + ",95%,65%,.9)", w * 0.05);
          ctx.fillRect(x + 3, baseY - bh, barW - 6, bh);
          H.noGlow(ctx);
        }
      }
      // çarpışan top: zikzak yol
      const bx = w * 0.1 + (0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 2.2)) * w * 0.8;
      const bounceY = baseY - Math.abs(Math.sin(t * Math.PI * 2 * 2.2 * 1)) * h * 0.1;
      ctx.beginPath();
      for (let i = 0; i <= 60; i++) {
        const tt = t - (i / 60) * 0.12;
        const x = w * 0.1 + (0.5 + 0.5 * Math.sin(tt * Math.PI * 2 * 2.2)) * w * 0.8;
        const y = baseY - Math.abs(Math.sin(tt * Math.PI * 2 * 2.2)) * h * 0.1;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(140,255,230,.3)"; ctx.lineWidth = 2; ctx.stroke();
      H.glow(ctx, "#9dffe8", w * 0.05);
      ctx.fillStyle = "#e8fffb";
      ctx.beginPath(); ctx.arc(bx, bounceY, w * 0.028, 0, Math.PI * 2); ctx.fill();
      H.noGlow(ctx);
      // nota adları
      const names = ["C", "D", "E", "G", "A", "C", "D", "E", "G", "A", "C", "A"];
      const cur = notes[Math.floor(t * notes.length * 2) % notes.length];
      H.label(ctx, "♪ " + names[Math.floor(t * 12) % names.length] + "   ·   " + (cur >= 12 ? "ince" : "kalın") + " oktav", w * 0.1, h * 0.86, w * 0.036, "rgba(160,255,235,.8)", 600);
      H.label(ctx, "G U E S S   T H E   S O N G", w * 0.1, h * 0.06, w * 0.036, "rgba(255,255,255,.4)", 700);
    }
  });

  // ======================================================================
  // 4 · VERİ YARIŞI
  // ======================================================================
  add({
    id: "veri", no: 4, title: "Veri Yarışı (Bar Chart Race)",
    subtitle: "“1990'da kimse bu şehri bilmiyordu.”",
    hook: "Sıralama on yıllar boyunca değişiyor; son saniyelerde liderlik el değiştiriyor.",
    dur: 24, loop: true, priority: "④ 4. sıra · kaydetme oranı yüksek",
    proof: "Reels'te %3–5 kaydetme iyi, %5 üzeri dağıtımı genişletiyor; kaydetmeyi tetikleyen tip: liste/karşılaştırma/referans [B].",
    tech: "D3 benzeri ranking animasyonu · Canvas",
    build() {
      // temsili (yaklaşık) nüfus serisi — örnek amaçlı, gerçek veri değil
      const years = [1960, 1980, 1990, 2000, 2010, 2020, 2025];
      const data = {
        "İstanbul": [1.9, 4.7, 7.3, 10.0, 13.3, 15.5, 16.0],
        "Ankara": [0.65, 1.9, 2.6, 4.0, 4.8, 5.7, 5.9],
        "İzmir": [0.45, 1.0, 1.8, 2.9, 3.9, 4.4, 4.5],
        "Bursa": [0.15, 0.4, 0.8, 1.6, 2.6, 3.1, 3.2],
        "Antalya": [0.1, 0.3, 0.6, 1.2, 2.0, 2.6, 2.7],
        "Konya": [0.4, 0.8, 1.0, 1.5, 2.0, 2.3, 2.4]
      };
      return { years: years, data: data };
    },
    draw(ctx, w, h, t, st) {
      ctx.fillStyle = "#0a0710"; ctx.fillRect(0, 0, w, h);
      const years = st.years, data = st.data, keys = Object.keys(data);
      const fi = H.clamp(t, 0, 1) * (years.length - 1);
      const i0 = Math.min(years.length - 2, Math.floor(fi));
      const f = H.ease(fi - i0);
      const yearShown = Math.round(H.lerp(years[i0], years[i0 + 1], f));
      const vals = keys.map((k) => ({ k: k, v: H.lerp(data[k][i0], data[k][i0 + 1], f) }));
      vals.sort((a, b) => b.v - a.v);
      const max = vals[0].v;
      const rowH = h * 0.105;
      const top = h * 0.24;
      for (let i = 0; i < vals.length; i++) {
        const y = top + i * rowH;
        const bw = (vals[i].v / max) * w * 0.66;
        const hue = 200 + i * 22;
        ctx.fillStyle = "hsla(" + hue + ",70%,55%,.16)";
        ctx.fillRect(w * 0.1, y, w * 0.78, rowH * 0.66);
        ctx.fillStyle = "hsla(" + hue + ",85%,58%,.92)";
        ctx.fillRect(w * 0.1, y, bw, rowH * 0.66);
        H.label(ctx, vals[i].k, w * 0.115, y + rowH * 0.33, w * 0.042, "#fff", 700);
        H.mono(ctx, vals[i].v.toFixed(1) + "M", w * 0.9, y + rowH * 0.33, w * 0.036, "rgba(255,255,255,.75)", "right");
      }
      H.label(ctx, String(yearShown), w * 0.1, h * 0.13, w * 0.15, "rgba(255,255,255,.92)", 800);
      H.mono(ctx, "temsili veri · 6 il · milyon kişi", w * 0.1, h * 0.9, w * 0.026, "rgba(255,255,255,.4)");
    }
  });

  // ======================================================================
  // 5 · KAOS (100 sarkaç)
  // ======================================================================
  add({
    id: "kaos", no: 5, title: "Kaos / Çift Sarkaç",
    subtitle: "“Aynı anda bırakıldılar. Tek fark virgülden sonra üçüncü basamak.”",
    hook: "Küçük farklılıklarla başlayan sarkaçlar önce düzenli, sonra tamamen dağınık.",
    dur: 20, loop: false, priority: "⑤ 5. sıra · paylaşım tetikleyicisi",
    proof: "Fizik içeriğinde sezgisel sonuçlar en yüksek paylaşım oranını alıyor; 'beklenti ihlali' belgelenmiş format [B].",
    tech: "Çift sarkaç fizik integrasyonu · Python/JS",
    build(ctx, w, h) {
      const count = 90, steps = 2601;
      const posA = new Float32Array(count * steps * 2);
      const posB = new Float32Array(count * steps * 2);
      const g = 9.81, dt = 0.005;
      for (let c = 0; c < count; c++) {
        const eps = (c - count / 2) * 1e-4;
        let a1 = Math.PI / 2 + eps, a2 = Math.PI / 2 + 0.001, av1 = 0, av2 = 0;
        for (let s = 0; s < steps; s++) {
          // çift sarkaç denklemleri (eşit kütle, eşit uzunluk)
          const d = a1 - a2;
          const den = 2 - Math.cos(2 * d);
          const num1 = -g * 2 * Math.sin(a1) - g * Math.sin(a1 - 2 * d) - 2 * Math.sin(d) * (av2 * av2 + av1 * av1 * Math.cos(d));
          const num2 = 2 * Math.sin(d) * (av1 * av1 * 2 + g * 2 * Math.cos(a1) + av2 * av2 * Math.cos(d));
          const aa1 = num1 / (2 * 0.5 * 1 * den), aa2 = num2 / (0.5 * 1 * den);
          av1 += aa1 * dt; av2 += aa2 * dt; a1 += av1 * dt; a2 += av2 * dt;
          const x1 = Math.sin(a1), y1 = Math.cos(a1);
          const x2 = x1 + Math.sin(a2), y2 = y1 + Math.cos(a2);
          posA[(c * steps + s) * 2] = x1; posA[(c * steps + s) * 2 + 1] = y1;
          posB[(c * steps + s) * 2] = x2; posB[(c * steps + s) * 2 + 1] = y2;
        }
      }
      return { posA: posA, posB: posB, count: count, steps: steps };
    },
    draw(ctx, w, h, t, st) {
      ctx.fillStyle = "#050509"; ctx.fillRect(0, 0, w, h);
      const cx = w / 2, cy = h * 0.36, L = Math.min(w, h) * 0.19;
      const idx = Math.min(st.steps - 1, Math.floor(Math.pow(t, 1.6) * (st.steps - 1)));
      const spread = H.clamp((t - 0.35) / 0.5, 0, 1);
      ctx.lineCap = "round";
      for (let c = 0; c < st.count; c++) {
        const i = (c * st.steps + idx) * 2;
        const x1 = cx + st.posA[i] * L, y1 = cy + st.posA[i + 1] * L;
        const x2 = cx + st.posB[i] * L, y2 = cy + st.posB[i + 1] * L;
        const hue = 190 + (c / st.count) * 140;
        ctx.strokeStyle = "hsla(" + hue + ",90%,65%," + (0.28 + 0.5 * (1 - spread)) + ")";
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(cx, cy, w * 0.012, 0, Math.PI * 2); ctx.fill();
      H.vignette(ctx, w, h, 0.6);
      H.mono(ctx, "ε = 0.0000005 fark", w * 0.07, h * 0.9, w * 0.03, "rgba(200,220,255,.6)");
      H.label(ctx, spread < 0.5 ? "DÜZEN" : "KAOS", w * 0.5, h * 0.83, w * 0.09, "rgba(255,255,255," + (0.25 + 0.65 * spread) + ")", 800, "center");
      H.label(ctx, "90 SARKAÇ", w * 0.07, h * 0.06, w * 0.038, "rgba(255,255,255,.4)", 700);
    }
  });
})();
