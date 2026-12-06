/* tools/test-kristal.js — yeni motor (kristal-engine) + çizim (kristal.js) kontak sayfası
   Kullanım: node tools/test-kristal.js [outPng]
   Amaç: motoru koştur, ölç, kritik anlardan kare üret. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { createCanvas, GlobalFonts } = require("@napi-rs/canvas");

const W = 405, H = 720;
const outFile = process.argv[2] || "output/kristal-kontak.png";
const T = 16; // saniye

// --- tarayıcı taklidi ---
const canvas = createCanvas(W, H);
const ctx = canvas.getContext("2d");
let elMap = {};
function fakeEl(id) {
  if (!elMap[id]) {
    elMap[id] = {
      id, style: { cssText: "", display: "" }, dataset: {}, children: [],
      textContent: "", appendChild(c) { this.children.push(c); },
      addEventListener() {}, removeEventListener() {}, remove() {},
      getContext: () => ctx, clientWidth: W, clientHeight: H, width: W, height: H
    };
  }
  return elMap[id];
}
const sandbox = {
  console, Math, Date, JSON, parseInt, parseFloat, String, Number, Array, Object,
  requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
  devicePixelRatio: 1,
  document: {
    getElementById: fakeEl,
    createElement: (tag) => ({ tagName: tag, style: { cssText: "" }, dataset: {}, children: [], appendChild(c) { this.children.push(c); }, addEventListener() {}, remove() {}, textContent: "", set innerHTML(v) {}, type: "", min: 0, max: 0, step: 0, value: 0 }),
    body: { appendChild() {} }
  },
  addEventListener: () => {}, removeEventListener: () => {}
};
sandbox.window = sandbox;
sandbox.window.devicePixelRatio = 1;
vm.createContext(sandbox);

const root = path.join(__dirname, "..");
vm.runInContext(fs.readFileSync(path.join(root, "apps/kristal-engine.js"), "utf8"), sandbox);
vm.runInContext(fs.readFileSync(path.join(root, "apps/kristal.js"), "utf8"), sandbox);

const app = sandbox.window.APPS.find(a => a.id === "ezme");
if (!app) { console.error("FAIL: app kaydı yok"); process.exit(1); }
const inst = app.init(fakeEl("app"));
const eng = sandbox.window.__eng;
if (!eng) { console.error("FAIL: motor yok"); process.exit(1); }

// çizim fonksiyonunu çağırmak için loop'u kullan (raf yok, elle)
console.log("init ok:", Object.keys(inst).join(","));

const shots = [];
const marks = [0.5, 1, 2, 3, 4, 6, 8, 10, 13, 16];
let si = 0, t = 0;
const dt = 1 / 60;
const COLS = 5, ROWS = 2;
const sheet = createCanvas(W * COLS / 2, H * ROWS / 2);
const sctx = sheet.getContext("2d");

// motoru elle adımla, çizimi elle çağır
const drawFn = () => { inst.loop(-1); }; // loop raf ister ama güvenli
// daha güvenli: motoru adımla + çizim için kristal.js'in draw'ını dolaylı tetikle
for (let i = 0; i <= T * 60; i++) {
  const now = i / 60;
  if (si < marks.length && now >= marks[si]) {
    // çiz: loop(ts) çağır ama lastTs sıfırla → tek adım atar, sonra draw
    sandbox.window.__drawFrame && sandbox.window.__drawFrame();
    inst.loop(i * 1000 / 60);
    // loop bir adım daha attı; sayacı kaydet
    const st = eng.stats();
    const tmp = createCanvas(W, H);
    const tctx = tmp.getContext("2d");
    tctx.drawImage(canvas, 0, 0);
    shots.push({ t: now, st, img: tmp });
    sctx.drawImage(tmp, (si % COLS) * W / 2, Math.floor(si / COLS) * H / 2, W / 2, H / 2);
    console.log(`t=${now.toFixed(1)}s  taş=${st.stones}  ezilen=${st.crushed}  doluluk=${(st.fill * 100).toFixed(0)}%  kırıldı=${eng.ringBroken()}`);
    si++;
  }
  eng.step(dt);
}

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, sheet.toBuffer("image/png"));
console.log("kontak:", outFile);
fs.writeFileSync("output/kristal-son.jpg", shots[shots.length - 1].img.toBuffer("image/jpeg"));
console.log("son kare: output/kristal-son.jpg");
