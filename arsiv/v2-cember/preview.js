#!/usr/bin/env node
/* GÖRSEL DOĞRULAMA — uygulamayı tarayıcısız çalıştırıp kare üretir.
   Ekran görüntüsü alamasak da "gerçekten ne çiziliyor" sorusunun cevabı burada.
   Kullanım: node tools/preview.js [makine] [sn] [çıktı.png] */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { createCanvas } = require("@napi-rs/canvas");

const machine = process.argv[2] || "c-press";
const seconds = parseFloat(process.argv[3] || "12");
const out = process.argv[4] || path.join(__dirname, "..", "output", `onizleme-${machine}.png`);

const W = 405, H = 720;

// --- tarayıcı taklidi ------------------------------------------------------
const canvas = createCanvas(W, H);
const ctx = canvas.getContext("2d");
const listeners = {};

const appEl = { appendChild() {}, };
const bar = null;

const sandbox = {
  console, Math, Map, Date, performance: { now: () => Date.now() },
  requestAnimationFrame: () => 0,
  cancelAnimationFrame: () => {},
  document: {
    getElementById(id) {
      if (id === "cv") return { getContext: () => ctx, clientWidth: W, clientHeight: H, width: W, height: H, style: {} };
      if (id === "app") return appEl;
      return null;
    },
    createElement(tag) {
      return {
        tag, style: { cssText: "", setProperty() {} }, dataset: {}, children: [],
        appendChild(c) { this.children.push(c); }, addEventListener() {},
        remove() {}, textContent: "", removeChild() {}, set textContent(v) { this._t = v; }
      };
    }
  },
  addEventListener(t, f) { (listeners[t] = listeners[t] || []).push(f); },
  removeEventListener() {},
  devicePixelRatio: 1
};
sandbox.window = sandbox;
vm.createContext(sandbox);

vm.runInContext("window.__startMachine = " + JSON.stringify(machine), sandbox);
for (const f of ["../apps/ezme-machines.js", "../apps/ezme-engine.js", "../apps/ezme.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, f), "utf8"), sandbox, { filename: f });
}

// uygulamanın başlangıç makinesini argümandan al
const app = sandbox.window.APPS.find(a => a.id === "ezme");
if (!app) { console.error("Ezme kaydı yok!"); process.exit(1); }

// --- çalıştır --------------------------------------------------------------
const handle = app.init(sandbox.document.getElementById("app"));
vm.runInContext("", sandbox);

// makineyi seç (picker yerine doğrudan)
const engHolder = sandbox.window; // motor uygulama içinde kapalı; picker'ı taklit etmek için
// uygulamanın kendi engine'ine erişim yok → çizimi sürmek için loop'u ts ile çağır
let ts = 0;
const frames = Math.round(seconds * 60);
// ilk karede makineyi değiştirmek için picker butonu üretilmedi (document.createElement taklidi);
// bu yüzden makine seçimi için engine'i yeniden kur: ezme.js currentMachine'i "c-press" sabit.
for (let i = 0; i < frames; i++) {
  ts += 1000 / 60;
  handle.loop(ts);
}

// teşhis
const e = sandbox.window.__eng;
const A = e.arena();
const outside = e.balls.filter(b => Math.hypot(b.x - A.cx, b.y - A.cy) > A.r - b.r + 1);
console.log("teşhis: arena", JSON.stringify(A), "top", e.balls.length, "dışarıda", outside.length);

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, canvas.toBuffer("image/png"));
console.log("kare yazıldı:", out, `${W}x${H}`, `makine=${machine}`, `süre=${seconds}s`);
