#!/usr/bin/env node
/* FİLM ŞERİDİ — tek görüntüde 6 kare (hareketi görmek için).
   Kullanım: node tools/filmstrip.js [makine] [başlangıç_sn] [çıktı.png] */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { createCanvas } = require("@napi-rs/canvas");

const machine = process.argv[2] || "c-press";
const from = parseFloat(process.argv[3] || "6");
const out = process.argv[4] || path.join(__dirname, "..", "output", "serit-" + machine + ".png");

const W = 270, H = 480, COLS = 6;
const panel = createCanvas(W * COLS, H + 22);
const pctx = panel.getContext("2d");

const cv = createCanvas(W, H);
const ctx = cv.getContext("2d");

const sandbox = {
  console, Math, Map, Date, performance: { now: () => Date.now() },
  requestAnimationFrame: () => 0,
  cancelAnimationFrame: () => {},
  document: {
    getElementById(id) {
      if (id === "cv") return { getContext: () => ctx, clientWidth: W, clientHeight: H, width: W, height: H, style: {} };
      if (id === "app") return { appendChild() {} };
      return null;
    },
    createElement() {
      return { style: {}, dataset: {}, appendChild() {}, addEventListener() {}, remove() {} };
    }
  },
  addEventListener() {}, removeEventListener() {}, devicePixelRatio: 1
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext("window.__startMachine = " + JSON.stringify(machine), sandbox);
for (const f of ["../apps/ezme-machines.js", "../apps/ezme-engine.js", "../apps/ezme.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, f), "utf8"), sandbox, { filename: f });
}
const app = sandbox.window.APPS.find(a => a.id === "ezme");
const handle = app.init(sandbox.document.getElementById("app"));

let ts = 0;
const step = (n) => { for (let i = 0; i < n; i++) { ts += 1000 / 60; handle.loop(ts); } };

step(Math.round(from * 60));
pctx.fillStyle = "#05050a"; pctx.fillRect(0, 0, W * COLS, H + 22);
for (let i = 0; i < COLS; i++) {
  step(9);                                  // kareler arası ~0.15 sn
  pctx.drawImage(cv, i * W, 0, W, H);
  pctx.fillStyle = "rgba(255,255,255,.55)";
  pctx.font = "600 12px monospace";
  pctx.fillText(((from + (i * 9) / 60)).toFixed(1) + "s", i * W + 8, H + 15);
  if (i) { pctx.fillStyle = "rgba(255,255,255,.10)"; pctx.fillRect(i * W, 0, 1, H); }
}
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, panel.toBuffer("image/png"));
console.log("şerit:", out, "makine=" + machine);
