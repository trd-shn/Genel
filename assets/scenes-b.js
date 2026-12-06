/* Sahne 6–10 */
(function () {
  "use strict";
  const H = window.H, add = window.addExample;

  // deterministik 3B değer gürültüsü (akış alanı için)
  function hash3(x, y, z) {
    let n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
    return n - Math.floor(n);
  }
  function noise3(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = x - xi, yf = y - yi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w2 = zf * zf * (3 - 2 * zf);
    function lerp(a, b, t) { return a + (b - a) * t; }
    const c000 = hash3(xi, yi, zi), c100 = hash3(xi + 1, yi, zi), c010 = hash3(xi, yi + 1, zi), c110 = hash3(xi + 1, yi + 1, zi);
    const c001 = hash3(xi, yi, zi + 1), c101 = hash3(xi + 1, yi, zi + 1), c011 = hash3(xi, yi + 1, zi + 1), c111 = hash3(xi + 1, yi + 1, zi + 1);
    return lerp(lerp(lerp(c000, c100, u), lerp(c010, c110, u), v), lerp(lerp(c001, c101, u), lerp(c011, c111, u), v), w2);
  }

  // ======================================================================
  // 6 · PHYLLOTAXIS
  // ======================================================================
  add({
    id: "phyllo", no: 6, title: "Doğanın Matematiği",
    subtitle: "“Ayçiçeğinin içinde bir kod var. 137,5°.”",
    hook: "Tek nokta, altın açıyla çoğalarak çiçeğe dönüşüyor.",
    dur: 16, loop: true, priority: "⑥ 6. sıra · en düşük emek",
    proof: "Animasyon/kod görüntüsü en yüksek beğeni oranını (%8,4) tutuyor [A]; 'bin kere gördün, hiç sormadın' kancası belgelenmiş [B].",
    tech: "p5.js benzeri · 30 satır · golden angle",
    build(ctx, w, h) {
      const N = 900, pts = [];
      const ga = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < N; i++) {
        const r = Math.sqrt(i / N);
        const a = i * ga;
        pts.push([Math.cos(a) * r, Math.sin(a) * r, i]);
      }
      return { pts: pts, N: N };
    },
    draw(ctx, w, h, t, st) {
      ctx.fillStyle = "#07060c"; ctx.fillRect(0, 0, w, h);
      const cx = w / 2, cy = h * 0.5, R = Math.min(w, h) * 0.4;
      const reveal = H.ease(Math.min(1, t * 1.25));
      const count = Math.floor(st.N * reveal);
      const pulse = 0.9 + 0.1 * Math.sin(t * Math.PI * 2 * 3);
      for (let i = 0; i < count; i++) {
        const p = st.pts[i];
        const x = cx + p[0] * R * pulse, y = cy + p[1] * R * pulse;
        const hue = 38 + (i / st.N) * 130;
        const size = Math.max(1.2, (w * 0.006) * (0.5 + 0.9 * (i / st.N)));
        ctx.fillStyle = "hsla(" + hue + ",85%," + (58 + 18 * (i / st.N)) + "%," + (0.35 + 0.65 * (1 - i / st.N)) + ")";
        ctx.beginPath(); ctx.arc(x, y, size, 0, Math.PI * 2); ctx.fill();
      }
      // altın açı çizgisi
      if (count > 3) {
        ctx.beginPath();
        for (let i = 0; i < Math.min(count, 90); i++) {
          const p = st.pts[i];
          const x = cx + p[0] * R * pulse, y = cy + p[1] * R * pulse;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = "rgba(255,235,180,.18)"; ctx.lineWidth = 1.5; ctx.stroke();
      }
      H.vignette(ctx, w, h, 0.5);
      H.mono(ctx, "θ = 137.507°", w * 0.07, h * 0.9, w * 0.032, "rgba(255,230,170,.7)");
      H.label(ctx, "PHYLLOTAXIS", w * 0.07, h * 0.06, w * 0.038, "rgba(255,255,255,.42)", 700);
    }
  });

  // ======================================================================
  // 7 · YIKIM / EZİLME
  // ======================================================================
  add({
    id: "yikim", no: 7, title: "Yıkım / Ezilme",
    subtitle: "“Duvar bitene kadar izle.”",
    hook: "Ezici plaka iniyor; tuğlalar tek tek kırılıyor, ilerleme çubuğu doluyor.",
    dur: 15, loop: true, priority: "⑦ 7. sıra · ilerleme etkisi",
    proof: "Kademeli açığa çıkma 'ilerleme çubuğu' etkisi yaratıyor; ezme/parçalama oddly satisfying'in kurucu kategorileri arasında [B].",
    tech: "Parçacık yıkım · prosedürel ses",
    build(ctx, w, h) {
      const cols = 9, rows = 7, bricks = [];
      const r = H.rnd(7);
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        bricks.push({ x: x, y: y, tBreak: 0.12 + (y / rows) * 0.62 + r() * 0.16, rx: (r() - 0.5) * 2, ry: (r() - 0.5) * 2 });
      }
      return { bricks: bricks, cols: cols, rows: rows };
    },
    draw(ctx, w, h, t, st) {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#141018"); g.addColorStop(1, "#0a070c");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      const wallW = w * 0.72, wallH = h * 0.46;
      const ox = (w - wallW) / 2, oy = h * 0.28;
      const bw = wallW / st.cols, bh = wallH / st.rows;
      let brokenCount = 0;
      for (const b of st.bricks) {
        const broken = t > b.tBreak;
        if (broken) { brokenCount++; continue; }
        const px = ox + b.x * bw, py = oy + b.y * bh;
        const hue = 12 + b.y * 3;
        ctx.fillStyle = "hsl(" + hue + ",48%," + (34 + (b.y % 2) * 6) + "%)";
        ctx.fillRect(px + 2, py + 2, bw - 4, bh - 4);
        ctx.fillStyle = "rgba(255,255,255,.05)";
        ctx.fillRect(px + 2, py + 2, bw - 4, 2);
      }
      // kırılan parçacıklar (aktif kırılma anındakiler)
      for (const b of st.bricks) {
        const dt = t - b.tBreak;
        if (dt > 0 && dt < 0.22) {
          const px = ox + b.x * bw + bw / 2, py = oy + b.y * bh + bh / 2;
          for (let k = 0; k < 5; k++) {
            const a = (k / 5) * Math.PI * 2 + b.rx;
            const d = dt * 900;
            ctx.fillStyle = "rgba(255,180,120," + (1 - dt / 0.22) + ")";
            ctx.fillRect(px + Math.cos(a) * d, py + Math.sin(a) * d + dt * dt * 1200, 3, 3);
          }
        }
      }
      // ezici plaka
      const pressY = H.lerp(h * 0.05, oy + wallH * 0.55, H.ease(Math.min(1, t * 1.6)));
      ctx.fillStyle = "#2b2b38";
      ctx.fillRect(ox - w * 0.03, pressY - h * 0.06, wallW + w * 0.06, h * 0.045);
      ctx.fillStyle = "rgba(255,255,255,.14)";
      ctx.fillRect(ox - w * 0.03, pressY - h * 0.06, wallW + w * 0.06, 3);
      if (t % 0.5 < 0.06) { ctx.fillStyle = "rgba(255,255,255,.045)"; ctx.fillRect(0, 0, w, h); }
      // ilerleme
      const p = H.clamp(brokenCount / st.bricks.length, 0, 1);
      ctx.fillStyle = "rgba(255,255,255,.1)"; ctx.fillRect(w * 0.07, h * 0.86, w * 0.86, 6);
      ctx.fillStyle = "#ff9a5a"; ctx.fillRect(w * 0.07, h * 0.86, w * 0.86 * p, 6);
      H.mono(ctx, "YIKIM %" + Math.round(p * 100), w * 0.07, h * 0.91, w * 0.032, "rgba(255,180,140,.85)");
    }
  });

  // ======================================================================
  // 8 · ÖLÇEK ŞOKU
  // ======================================================================
  add({
    id: "olcek", no: 8, title: "Ölçek Şoku",
    subtitle: "“Arayı doldurmak için kaç Dünya gerekir?”",
    hook: "Dünya'dan Ay'a, Güneş'e, sonra yıldızlara kesintisiz uzaklaşma.",
    dur: 22, loop: false, priority: "⑧ 8. sıra · eğitici",
    proof: "Zoom mekaniğinin bilimsel versiyonu; 'kavrayış anı' ekran görüntüsü paylaşımı üretiyor [C].",
    tech: "Logaritmik ölçek · gerçek mesafe oranları",
    build() {
      return {
        stops: [
          { r: 0.0, label: "DÜNYA", dist: "0 km", unit: "1×" },
          { r: 0.35, label: "AY YÖRÜNGESİ", dist: "384.400 km", unit: "30 Dünya çapı" },
          { r: 0.62, label: "GÜNEŞ", dist: "149,6 milyon km", unit: "11.700 Dünya çapı" },
          { r: 0.82, label: "VOYAGER 1", dist: "24,5 milyar km", unit: "0,0026 ışık yılı" },
          { r: 0.95, label: "EN YAKIN YILDIZ", dist: "4,24 ışık yılı", unit: "Proxima Centauri" }
        ]
      };
    },
    draw(ctx, w, h, t, st) {
      ctx.fillStyle = "#02020a"; ctx.fillRect(0, 0, w, h);
      const r = H.rnd(99);
      // yıldız alanı
      for (let i = 0; i < 220; i++) {
        const x = r() * w, y = r() * h, s = 0.4 + r() * 1.6;
        ctx.fillStyle = "rgba(200,220,255," + (0.15 + 0.55 * r()) * (0.5 + 0.5 * Math.sin(t * 20 + i)) + ")";
        ctx.fillRect(x, y, s, s);
      }
      // ölçek: erken aşamada Dünya büyük, sonunda nokta
      const scale = Math.pow(0.0016, H.ease(t));
      const earthR = Math.min(w, h) * 0.34 * Math.max(scale * 700, 0.004);
      const cx = w * 0.5, cy = h * 0.5;
      // Dünya
      const gg = ctx.createRadialGradient(cx - earthR * 0.35, cy - earthR * 0.35, earthR * 0.1, cx, cy, earthR);
      gg.addColorStop(0, "#4aa8ff"); gg.addColorStop(0.6, "#155a99"); gg.addColorStop(1, "#062038");
      H.glow(ctx, "#3f8fe0", earthR * 0.5);
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(cx, cy, Math.max(1, earthR), 0, Math.PI * 2); ctx.fill();
      H.noGlow(ctx);
      // yörünge halkası
      const orb = Math.max(earthR * 8, Math.min(w, h) * 0.06);
      ctx.strokeStyle = "rgba(120,180,255,.16)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(cx, cy, orb, orb * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
      // aktif etiket
      let cur = st.stops[0];
      for (const s of st.stops) if (t >= s.r) cur = s;
      H.label(ctx, cur.label, w * 0.07, h * 0.1, w * 0.075, "rgba(255,255,255,.95)", 800);
      H.mono(ctx, cur.dist, w * 0.07, h * 0.16, w * 0.034, "rgba(140,200,255,.85)");
      H.mono(ctx, cur.unit, w * 0.07, h * 0.875, w * 0.03, "rgba(255,255,255,.45)");
      ctx.fillStyle = "rgba(255,255,255,.1)"; ctx.fillRect(w * 0.07, h * 0.91, w * 0.86, 4);
      ctx.fillStyle = "#5fb2ff"; ctx.fillRect(w * 0.07, h * 0.91, w * 0.86 * t, 4);
    }
  });

  // ======================================================================
  // 9 · AKIŞ ALANI
  // ======================================================================
  add({
    id: "akis", no: 9, title: "Görünmez Rüzgâr",
    subtitle: "Kimsenin görmediği bir alanı parçacıklar çiziyor.",
    hook: "On binlerce parçacık gürültü alanını görünür hale getiriyor.",
    dur: 20, loop: true, priority: "⑨ 9. sıra · atmosferik",
    proof: "Parçacık simülasyonu hesaplarında ölçülen tavan 279K–433K izlenme bandı [C]; kanca zayıf olduğu için 9. sırada.",
    tech: "Perlin/simplex noise akış alanı · parçacık izleri",
    build(ctx, w, h) {
      const count = 700, steps = 260;
      const paths = new Float32Array(count * steps * 2);
      for (let i = 0; i < count; i++) {
        let x = Math.random() * w, y = Math.random() * h;
        for (let s = 0; s < steps; s++) {
          paths[(i * steps + s) * 2] = x;
          paths[(i * steps + s) * 2 + 1] = y;
          const ang = noise3(x * 0.0022, y * 0.0022, i * 0.01) * Math.PI * 4;
          x += Math.cos(ang) * 2.4; y += Math.sin(ang) * 2.4;
          if (x < 0 || x > w || y < 0 || y > h) { x = w * 0.5 + (Math.random() - 0.5) * w * 0.4; y = h * 0.5 + (Math.random() - 0.5) * h * 0.4; }
        }
      }
      return { paths: paths, count: count, steps: steps };
    },
    draw(ctx, w, h, t, st) {
      ctx.fillStyle = "rgba(6,8,16,1)"; ctx.fillRect(0, 0, w, h);
      const head = Math.floor(H.ease(Math.min(1, t * 1.1)) * (st.steps - 1));
      ctx.lineWidth = 1;
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < st.count; i++) {
        const base = i * st.steps;
        const from = Math.max(0, head - 60);
        ctx.beginPath();
        for (let s = from; s <= head; s++) {
          const x = st.paths[(base + s) * 2], y = st.paths[(base + s) * 2 + 1];
          if (s === from) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        const hue = 180 + (i % 60) * 2;
        ctx.strokeStyle = "hsla(" + hue + ",85%,62%," + (0.05 + 0.1 * (head / st.steps)) + ")";
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over";
      H.vignette(ctx, w, h, 0.62);
      H.label(ctx, "AKIŞ ALANI", w * 0.07, h * 0.06, w * 0.038, "rgba(255,255,255,.4)", 700);
      H.mono(ctx, "700 particle · noise field", w * 0.07, h * 0.92, w * 0.028, "rgba(160,230,220,.6)");
    }
  });

  // ======================================================================
  // 10 · SDF RAYMARCHING
  // ======================================================================
  add({
    id: "sdf", no: 10, title: "Ses + Geometri (SDF)",
    subtitle: "Karanlıkta nabız gibi atan bir şekil; ritim kırıyor, sonra birleşiyor.",
    hook: "Raymarching ile katılan ve dağılan yüzey; bas vuruşuyla senkron.",
    dur: 14, loop: true, priority: "⑩ 10. sıra · estetik tavanı yüksek, viral sinyali düşük",
    proof: "Niş topluluk etiketi etrafında dönüyor (#shadertoy, #glsl); veri setlerinde genel feed'e çıkma örneği yok [C] — bu yüzden son sırada.",
    tech: "GLSL signed distance fields · offline render",
    build(ctx, w, h) {
      return { buf: null, cw: 0, ch: 0 };
    },
    draw(ctx, w, h, t, st, q) {
      const scale = Math.max(0.14, (q || 0.5) * 0.42);
      const cw = Math.max(80, Math.round(w * scale)), ch = Math.max(80, Math.round(h * scale));
      if (!st.buf || st.cw !== cw) {
        st.buf = document.createElement("canvas");
        st.buf.width = cw; st.buf.height = ch; st.cw = cw; st.ch = ch;
        st.img = st.buf.getContext("2d").createImageData(cw, ch);
      }
      const d = st.img.data;
      const beat = 1 + 0.16 * Math.sin(t * Math.PI * 2 * 4);
      const shatter = 0.55 + 0.45 * Math.sin(t * Math.PI * 2 * 1.5);
      const steps = 26;
      for (let y = 0; y < ch; y++) {
        const py = (y / ch - 0.5) * 1.5;
        for (let x = 0; x < cw; x++) {
          const px = (x / cw - 0.5) * 1.5 * (cw / ch);
          // basit "displacement sphere" + torus karışımı SDF, döngüye uygun
          const r = Math.hypot(px, py);
          const ang = Math.atan2(py, px);
          const wob = 0.05 * Math.sin(ang * 7 + t * 6.28 * 2) * shatter;
          const sdf = r - (0.34 * beat + wob);
          const band = Math.abs(sdf);
          const glow = Math.max(0, 1 - band * 9);
          const ring = Math.max(0, 1 - Math.abs(r - 0.55 * beat) * 16);
          const v = Math.min(1, glow * 1.1 + ring * 0.5);
          const p = (y * cw + x) * 4;
          d[p] = Math.round(255 * Math.pow(v, 0.8) * 0.55 + 12);
          d[p + 1] = Math.round(255 * Math.pow(v, 1.6) * 0.85 + 8);
          d[p + 2] = Math.round(255 * Math.pow(v, 0.5) * 0.95 + 22);
          d[p + 3] = 255;
        }
      }
      st.buf.getContext("2d").putImageData(st.img, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(st.buf, 0, 0, w, h);
      H.vignette(ctx, w, h, 0.55);
      H.mono(ctx, "SDF · raymarching · 26 step", w * 0.07, h * 0.92, w * 0.028, "rgba(220,190,255,.6)");
      H.label(ctx, "AUDIO R E A C T I V E", w * 0.07, h * 0.06, w * 0.034, "rgba(255,255,255,.35)", 700);
    }
  });
})();
