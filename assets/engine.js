/* Örnek motoru — her sahne deterministik ve bağımsız çalışır.
   Sözleşme: window.EXAMPLES.push({id, no, title, meta, dur, loop, draw(ctx,w,h,t)})
   t = 0..1 arası normalize zaman. Hata olursa sahne izole edilir, diğerleri devam eder. */
(function () {
  "use strict";
  const E = (window.EXAMPLES = window.EXAMPLES || []);

  // ---- ortak yardımcılar -------------------------------------------------
  const H = (window.H = {
    rnd(seed) {
      let s = seed >>> 0 || 1;
      return function () {
        s ^= s << 13; s >>>= 0;
        s ^= s >> 17;
        s ^= s << 5; s >>>= 0;
        return s / 4294967296;
      };
    },
    lerp: (a, b, t) => a + (b - a) * t,
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
    ease: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    // kesintisiz döngü için üçgen dalga
    tri: (t) => 1 - Math.abs(2 * t - 1),
    // yazı
    label(ctx, txt, x, y, size, color, weight, align) {
      ctx.save();
      ctx.fillStyle = color || "#fff";
      ctx.textAlign = align || "left";
      ctx.textBaseline = "middle";
      ctx.font = (weight || 600) + " " + size + "px ui-sans-serif,-apple-system,Segoe UI,Roboto,Helvetica,Arial";
      ctx.fillText(txt, x, y);
      ctx.restore();
    },
    mono(ctx, txt, x, y, size, color, align) {
      ctx.save();
      ctx.fillStyle = color || "#e8e8f0";
      ctx.textAlign = align || "left";
      ctx.textBaseline = "middle";
      ctx.font = "500 " + size + "px ui-monospace,SFMono-Regular,Menlo,monospace";
      ctx.fillText(txt, x, y);
      ctx.restore();
    },
    vignette(ctx, w, h, strength) {
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.75);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0," + (strength == null ? 0.55 : strength) + ")");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    glow(ctx, color, blur) {
      ctx.shadowColor = color;
      ctx.shadowBlur = blur;
    },
    noGlow(ctx) { ctx.shadowBlur = 0; ctx.shadowColor = "transparent"; }
  });

  window.addExample = function (def) { E.push(def); };
})();
