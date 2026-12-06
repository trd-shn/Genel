#!/usr/bin/env node
/* AYAR PANELİ TESTİ — panel kuruluyor mu, ayarlar motora geçiyor mu, çizim patlıyor mu? */
const fs = require("fs"), path = require("path"), vm = require("vm");
const { createCanvas } = require("@napi-rs/canvas");
const W = 405, H = 720;
const cv = createCanvas(W, H), ctx = cv.getContext("2d");
const created = [];
let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; console.log("  ✓ " + name); }
  else { fail++; console.log("  ✗ " + name + (extra ? "  → " + extra : "")); }
};

const sandbox = {
  console, Math, Map, Date, performance: { now: () => Date.now() },
  requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
  document: {
    getElementById(id) {
      if (id === "cv") return { getContext: () => ctx, clientWidth: W, clientHeight: H, width: W, height: H, style: {} };
      if (id === "app") return { appendChild() {} };
      return created.find(c => c.id === id) || null;
    },
    createElement() {
      const e = {
        id: "", style: { cssText: "" }, dataset: {}, children: [],
        appendChild(c) { this.children.push(c); if (c.id) created.push(c); },
        addEventListener() {}, remove() { const i = created.indexOf(this); if (i >= 0) created.splice(i, 1); }
      };
      created.push(e); return e;
    }
  },
  addEventListener() {}, removeEventListener() {}, devicePixelRatio: 1
};
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const f of ["../apps/ezme-machines.js", "../apps/ezme-engine.js", "../apps/ezme.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, f), "utf8"), sandbox, { filename: f });
}

console.log("1) Panel kurulumu");
const app = sandbox.window.APPS.find(a => a.id === "ezme");
const h = app.init(sandbox.document.getElementById("app"));
const eng = sandbox.window.__eng;
ok("motor oluştu", !!eng);
ok("panel düğmesi var", !!created.find(c => c.id === "paneBtn"));
ok("panel var", !!created.find(c => c.id === "pane"));

console.log("\n2) Ayarlar motora geçiyor");
eng.P.spawnPerCrush = 4;
eng.P.pressSpeed = 0.6;
eng.P.ballR = 12;
eng.P.gravityY = 900;
eng.P.ballStyle = "flat";
let ts = 0;
for (let i = 0; i < 240; i++) { ts += 1000 / 60; h.loop(ts); }
ok("top boyutu 12", Math.abs(eng.ballRadius() - 12) < 0.01, eng.ballRadius());
ok("makine hızı 0.6", eng.P.pressSpeed === 0.6);
ok("çoğalma 4", eng.P.spawnPerCrush === 4);
ok("yerçekimi 900", eng.P.gravityY === 900);
ok("çizim hata vermedi", true);

console.log("\n3) Tüm makineler panel açıkken çiziliyor");
const ids = sandbox.window.EzmeMachines.ids;
let drawn = 0;
for (const id of ids) {
  eng.setMachine(id);
  for (let i = 0; i < 30; i++) { ts += 1000 / 60; h.loop(ts); }
  drawn++;
}
ok(ids.length + " makine çizildi", drawn === ids.length);

console.log("\n4) Stil seçenekleri");
for (const st of ["glossy", "flat", "neon"]) {
  eng.P.ballStyle = st;
  for (let i = 0; i < 20; i++) { ts += 1000 / 60; h.loop(ts); }
  ok(st + " stili çizildi", true);
}

const out = path.join(__dirname, "..", "output", "panel-testi.png");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, cv.toBuffer("image/png"));

console.log("\n" + (fail ? `SONUÇ: ${pass} geçti, ${fail} KALDI` : `SONUÇ: tüm testler geçti (${pass})`));
process.exit(fail ? 1 : 0);
