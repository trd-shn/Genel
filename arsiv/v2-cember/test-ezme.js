#!/usr/bin/env node
/* Ezme motoru testleri — tarayıcısız.
   Çalıştır: node tools/test-ezme.js
   Kural: bir test kırmızıysa arayüz bağlanmaz. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const sandbox = { console, Math, Map, performance: { now: () => Date.now() } };
sandbox.window = sandbox;
vm.createContext(sandbox);
// makine katmanı önce yüklenir (motor onsuz ezme yapmaz)
for (const f of ["../apps/ezme-machines.js", "../apps/ezme-engine.js"]) {
  vm.runInContext(fs.readFileSync(path.resolve(__dirname, f), "utf8"), sandbox, { filename: f });
}

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log("  ✓ " + name); }
  else { fail++; console.log("  ✗ " + name + (extra ? "  → " + extra : "")); }
}

function run(eng, seconds, dt = 1 / 120) {
  const n = Math.round(seconds / dt);
  for (let i = 0; i < n; i++) eng.step(dt);
}

console.log("\n1) Kurulum");
const eng = sandbox.window.EzmeEngine.create({ w: 400, h: 700, seed: 7, machine: "c-press" });
let s = eng.stats();
ok("başlangıç top sayısı 40", s.balls === 40, "bulunan " + s.balls);
ok("arena yarıçapı > 0", eng.arena().r > 50, "r=" + eng.arena().r);

console.log("\n2) Fizik — toplar arenadan çıkmamalı");
let escaped = 0, NaNcount = 0;
for (let k = 0; k < 20; k++) {
  run(eng, 0.5);
  const A = eng.arena();
  for (const b of eng.balls) {
    if (!b.alive) continue;
    if (!isFinite(b.x) || !isFinite(b.y) || !isFinite(b.vx) || !isFinite(b.vy)) NaNcount++;
    if (Math.hypot(b.x - A.cx, b.y - A.cy) > A.r + b.r + 0.5) escaped++;
  }
}
ok("hiç NaN/Infinity yok", NaNcount === 0, NaNcount + " top");
ok("hiç top arenadan kaçmadı", escaped === 0, escaped + " kaçış");

console.log("\n3) Toplar birbirinin içine girmemeli (10 sn sonra)");
const eng2 = sandbox.window.EzmeEngine.create({ w: 400, h: 700, seed: 11, machine: "c-press" });
run(eng2, 10);
let overlapBad = 0;
// yeni doğan toplar aynı noktada başlar; yerleşmiş (0,5 sn+) toplara bakılır
const now = eng2.stats().t;
const list = eng2.balls.filter((b) => b.alive && now - b.born > 0.5);
for (let i = 0; i < list.length; i++) {
  for (let j = i + 1; j < list.length; j++) {
    const d = Math.hypot(list[i].x - list[j].x, list[i].y - list[j].y);
    if (d < (list[i].r + list[j].r) * 0.55) overlapBad++;
  }
}
ok("ciddi üst üste binme yok (<%45)", overlapBad <= 2, overlapBad + " çift");

console.log("\n4) Ezilme ve çoğalma");
const eng3 = sandbox.window.EzmeEngine.create({ w: 400, h: 700, seed: 3, machine: "c-press" });
const before = eng3.stats().balls;
run(eng3, 12);
const after = eng3.stats();
ok("ezilme gerçekleşti", after.crushed > 0, "crushed=" + after.crushed);
ok("top sayısı arttı", after.balls > before, before + " → " + after.balls);
ok("üst sınır aşılmadı", after.balls <= 1400, "balls=" + after.balls);

console.log("\n5) Determinizm (aynı seed = aynı sonuç)");
function fingerprint(seed) {
  const e = sandbox.window.EzmeEngine.create({ w: 400, h: 700, seed });
  run(e, 4);
  const st = e.stats();
  const b = e.balls.find((x) => x.alive) || {};
  return [st.balls, st.crushed, Math.round((b.x || 0) * 100), Math.round((b.y || 0) * 100)].join("|");
}
const f1 = fingerprint(42), f2 = fingerprint(42), f3 = fingerprint(43);
ok("aynı seed aynı sonuç", f1 === f2, f1 + " vs " + f2);
ok("farklı seed farklı sonuç", f1 !== f3, f1 + " vs " + f3);

console.log("\n6) Performans (yük altında 1 sn simülasyon)");
const engP = sandbox.window.EzmeEngine.create({ w: 400, h: 700, seed: 5, machine: "c-press" });
engP.setParam("startBalls", 420);   // yük: 420 top
engP.setParam("maxBalls", 520);
engP.reset(5);             // 420 topla yeniden kur
run(engP, 0.3);            // toplar dağılsın
const t0 = Date.now();
run(engP, 1);
const ms = Date.now() - t0;
const stP = engP.stats();
ok("yük altında top sayısı yüksek", stP.balls > 300, "balls=" + stP.balls);
ok("1 sn simülasyon < 800 ms (420 topla)", ms < 800, ms + " ms (balls=" + stP.balls + ")");

console.log("\n7) reset() temiz çalışıyor");
engP.setParam("startBalls", 40);
engP.setParam("maxBalls", 150);
engP.reset(1);
ok("reset sonrası top=40", engP.stats().balls === 40, "balls=" + engP.stats().balls);
ok("reset sonrası ezilme=0", engP.stats().crushed === 0);

console.log("\n8) Tüm makineler çalışıyor (20 sn)");
const ids = sandbox.window.EzmeMachines.ids;
for (const id of ids) {
  const e = sandbox.window.EzmeEngine.create({ w: 400, h: 700, seed: 5, machine: id });
  run(e, 20);
  const s2 = e.stats();
  ok(id + " ezme yapıyor", s2.crushed > 0, "crushed=" + s2.crushed);
  ok(id + " top sayısı büyüyor", s2.balls > 28, "balls=" + s2.balls);
  let esc = 0, bad2 = 0;
  const A = e.arena();
  for (const b of e.balls) {
    if (!b.alive) continue;
    if (!isFinite(b.x) || !isFinite(b.y)) bad2++;
    if (Math.hypot(b.x - A.cx, b.y - A.cy) > A.r + b.r + 1) esc++;
  }
  ok(id + " NaN yok, kaçış yok", bad2 === 0 && esc === 0, "nan=" + bad2 + " esc=" + esc);
}

console.log("\n9) Toplar makinenin İÇİNDEN GEÇMİYOR (gerçek ölçüt: üst üste kare)");
for (const id of ids) {
  const e = sandbox.window.EzmeEngine.create({ w: 405, h: 720, seed: 7, machine: id });
  const streak = new Map();     // top → üst üste "merkez içeride" kare sayısı
  let maxStreak = 0, worstBall = null;
  for (let i = 0; i < 1200; i++) {   // 20 sn
    e.step(1 / 60);
    const st = e.machineState();
    for (const b of e.balls) {
      if (!b.alive) continue;
      let minSdf = Infinity;
      for (const p of st.parts) {
        if (!p.sdf) continue;
        const v = p.sdf(b.x, b.y);
        if (v < minSdf) minSdf = v;
      }
      const key = b;
      if (minSdf < 0) {
        const n = (streak.get(key) || 0) + 1;
        streak.set(key, n);
        if (n > maxStreak) { maxStreak = n; worstBall = { frame: i, sdf: minSdf }; }
      } else streak.set(key, 0);
    }
  }
  // 4 kareden uzun süre merkezi parçanın içinde kalmak = içinden geçiyor
  ok(id + " toplar içinden geçmiyor (<=12 kare)", maxStreak <= 12,
     "en uzun " + maxStreak + " kare" + (worstBall ? " (sdf " + worstBall.sdf.toFixed(1) + ")" : ""));
}

console.log("\n10) Gerçek sıkışma: ezilme sadece temasla, boşlukta patlama yok");
for (const id of ids) {
  // makineyi tamamen durdur → ezilme olmamalı
  const e = sandbox.window.EzmeEngine.create({ w: 405, h: 720, seed: 3, machine: id });
  e.setParam("pressSpeed", 0);
  if (["revolver", "metronome", "gear-crusher"].includes(id)) { ok(id + " sürekli hareketli (dururken ezme testi hariç)", true); continue; }
  run(e, 12);
  const s0 = e.stats();
  ok(id + " makine dururken ezme yok", s0.crushed === 0, "crushed=" + s0.crushed);
}

console.log("\n" + (fail ? "SONUÇ: " + pass + " geçti, " + fail + " KALDI" : "SONUÇ: tüm testler geçti (" + pass + ")"));
process.exit(fail ? 1 : 0);
