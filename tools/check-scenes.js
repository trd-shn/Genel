#!/usr/bin/env node
/* Sahneleri tarayıcı olmadan doğrular: her sahne için build + 6 farklı t'de draw.
   Sahte 2D context kullanır. Hata varsa sahne adıyla birlikte yazar, çıkış kodu 1 olur. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

function makeCtx() {
  const noop = () => {};
  const grad = { addColorStop: noop };
  return {
    canvas: { width: 1080, height: 1920 },
    save: noop, restore: noop, beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop,
    arc: noop, ellipse: noop, rect: noop, fill: noop, stroke: noop, fillRect: noop, strokeRect: noop,
    clearRect: noop, translate: noop, rotate: noop, scale: noop, setTransform: noop, clip: noop,
    createRadialGradient: () => grad, createLinearGradient: () => grad, createPattern: () => null,
    fillText: noop, strokeText: noop, measureText: () => ({ width: 10 }),
    drawImage: noop, putImageData: noop, getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    set fillStyle(v) {}, set strokeStyle(v) {}, set lineWidth(v) {}, set font(v) {},
    set textAlign(v) {}, set textBaseline(v) {}, set globalAlpha(v) {}, set globalCompositeOperation(v) {},
    set shadowColor(v) {}, set shadowBlur(v) {}, set lineCap(v) {}, set imageSmoothingEnabled(v) {},
    set filter(v) {},
  };
}

const sandbox = {
  console: console,
  Math: Math,
  Date: Date,
  setTimeout: setTimeout,
  Uint8ClampedArray: Uint8ClampedArray,
  Float32Array: Float32Array,
};
sandbox.window = sandbox;
sandbox.self = sandbox;
sandbox.document = {
  createElement(tag) {
    if (tag === "canvas") {
      const c = { width: 300, height: 150, getContext: () => makeCtx() };
      return c;
    }
    return {};
  },
};
vm.createContext(sandbox);

const root = path.resolve(__dirname, "..");
for (const f of ["assets/engine.js", "assets/scenes-a.js", "assets/scenes-b.js"]) {
  vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), sandbox, { filename: f });
}

const list = sandbox.window.EXAMPLES || [];
if (!list.length) { console.error("HATA: hiç sahne yüklenmedi"); process.exit(1); }

let fail = 0;
const TS = [0, 0.17, 0.34, 0.5, 0.73, 0.99];
for (const ex of list.slice().sort((a, b) => a.no - b.no)) {
  const missing = ["id", "no", "title", "subtitle", "hook", "dur", "proof", "tech", "build", "draw"]
    .filter((k) => ex[k] === undefined);
  if (missing.length) { console.log("FAIL " + ex.no + " " + ex.id + " eksik alan: " + missing.join(",")); fail++; continue; }
  try {
    const ctx = makeCtx();
    const st = ex.build(ctx, 1080, 1920);
    let bad = 0;
    for (const t of TS) {
      try { ex.draw(ctx, 1080, 1920, t, st, 0.4); }
      catch (e) { bad++; console.log("  t=" + t + " çizim hatası: " + e.message); }
    }
    // düşük çözünürlük kart modu
    try { ex.draw(ctx, 360, 640, 0.4, st, 0.42); } catch (e) { bad++; console.log("  kart modu hatası: " + e.message); }
    if (bad) { console.log("FAIL " + ex.no + " " + ex.id + " (" + bad + " hata)"); fail++; }
    else console.log("OK   " + ex.no + " " + ex.id.padEnd(8) + " " + ex.dur + "sn  " + (ex.loop ? "döngü" : "tek akış"));
  } catch (e) {
    console.log("FAIL " + ex.no + " " + ex.id + " kurulum: " + e.message);
    fail++;
  }
}
console.log("\n" + (list.length - fail) + "/" + list.length + " sahne geçti");
process.exit(fail ? 1 : 0);
