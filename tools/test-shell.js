#!/usr/bin/env node
/* Kabuk testi: index.html'i jsdom'suz doğrular.
   Kontrol: script sırası (APPS tanımı araçlardan ÖNCE), Ezme kaydı, düğmeler, dosya yolları. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log("  ✓ " + name); }
  else { fail++; console.log("  ✗ " + name + (extra ? " → " + extra : "")); }
}

console.log("\n1) Script sırası");
const iApps = html.indexOf('window.APPS = window.APPS || []');
const iEngine = html.indexOf('src="apps/kristal-engine.js"');
const iApp = html.indexOf('src="apps/kristal.js"');
ok("APPS tanımı motor script'inden önce", iApps > -1 && iApps < iEngine, iApps + " vs " + iEngine);
ok("motor, uygulamadan önce", iEngine > -1 && iEngine < iApp);
ok("document.write kullanılmıyor", !html.includes("document.write"));

console.log("\n2) Arayüz öğeleri");
ok("ana ekran grid'i var", html.includes('id="grid"'));
ok("uygulama ekranı var", html.includes('id="app"'));
ok("geri düğmesi", html.includes('id="back"'));
ok("yenile düğmesi (uygulama içi)", html.includes('id="reload"'));
ok("güncelle düğmesi (ana ekran)", html.includes('id="updateBtn"'));
ok("yenile mantığı bağlı", html.includes('getElementById("reload")') && html.includes("closeApp();"));
ok("güncelle: cache temizliği", html.includes("caches.delete"));
ok("güncelle: sw kaydı silme", html.includes("unregister"));

console.log("\n3) Dosya yolları");
const refs = [...html.matchAll(/src="([^"]+\.js)"/g)].map((m) => m[1]).filter((s) => !s.startsWith("http"));
for (const r of refs) {
  ok(r, fs.existsSync(path.join(root, r)));
}
ok("manifest yolu", fs.existsSync(path.join(root, "manifest.json")));

console.log("\n4) Araç kaydı (motor yüklenince)");
const sb = { console, Math, Map, document: { getElementById: () => null } };
sb.window = sb;
vm.createContext(sb);
for (const f of ["apps/kristal-engine.js", "apps/kristal.js"]) {
  vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), sb, { filename: f });
}
const apps = sb.window.APPS || [];
ok("en az 1 araç kayıtlı", apps.length >= 1, "bulunan " + apps.length);
const ezme = apps.find((a) => a.id === "ezme");
ok("Ezme kayıtlı", !!ezme);
ok("Ezme hazır (ready)", ezme && ezme.ready === true);
ok("Ezme init fonksiyonu var", ezme && typeof ezme.init === "function");

console.log("\n" + (fail ? "SONUÇ: " + pass + " geçti, " + fail + " KALDI" : "SONUÇ: tüm testler geçti (" + pass + ")"));
process.exit(fail ? 1 : 0);
