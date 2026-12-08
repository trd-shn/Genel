/* tools/test-oyun.js — saf durum kontrolü
   Tek kural: oyunlar el değmemiş, kabuk sadece 15 klasörü listeler. */
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
let fail = 0;
const ok = (n, c, x) => { console.log((c ? "  ✓ " : "  ✗ ") + n + (x ? "  (" + x + ")" : "")); if (!c) fail++; };

const sb = { console, Math, JSON }; sb.window = sb; vm.createContext(sb);
vm.runInContext(fs.readFileSync(path.join(root, "catalog.js"), "utf8"), sb);
const GAMES = sb.window.GAMES || [];
const dirs = fs.readdirSync(path.join(root, "games")).filter(d => fs.existsSync(path.join(root, "games", d, "index.html")));

console.log("\n1) Oyunlar saf");
ok("16 klasör (15 + Foundry)", dirs.length === 16, dirs.length);
const BAD = /mods\.js|bridge\.js|arena-fit|trdasmr-bridge|trdasmr-capture|trdasmr-mods/;
ok("oyunlarda bizim kodumuz yok", dirs.every(d => !BAD.test(fs.readFileSync(path.join(root, "games", d, "index.html"), "utf8"))));
ok("enjekte edilen dosya yok", !fs.existsSync(path.join(root, "mods.js")) && !fs.existsSync(path.join(root, "bridge.js")));
ok("harita dosyaları yok", !fs.existsSync(path.join(root, "map.json")) && !fs.existsSync(path.join(root, "MAP.md")));

console.log("\n2) Foundry");
const F = "games/trdasmr-foundry";
ok("motor + makineler + modlar var", ["engine.js","machines.js","modes.js"].every(f => fs.existsSync(path.join(root,F,f))));
["engine.js","machines.js","modes.js"].forEach(f => { try { new Function(fs.readFileSync(path.join(root,F,f),"utf8")); } catch(e) { ok(f + " sözdizimi", false, e.message); } });
const fh = fs.readFileSync(path.join(root,F,"index.html"),"utf8");
ok("kendi görsel dili (paletler)", /PALETTES/.test(fh + fs.readFileSync(path.join(root,F,"engine.js"),"utf8"))
   && fs.readFileSync(path.join(root,F,"engine.js"),"utf8").indexOf("obsidian") > 0);
ok("üç mod: çoğalt / koloni / mozaik", /id:\s*"multiply"/.test(fs.readFileSync(path.join(root,F,"modes.js"),"utf8"))
   && /id:\s*"colony"/.test(fs.readFileSync(path.join(root,F,"modes.js"),"utf8"))
   && /id:\s*"mosaic"/.test(fs.readFileSync(path.join(root,F,"modes.js"),"utf8")));
ok("8 makine", (fs.readFileSync(path.join(root,F,"machines.js"),"utf8").match(/class \w+ extends Machine/g)||[]).length === 8);
ok("ses sentezi (dosyasız)", fs.readFileSync(path.join(root,F,"engine.js"),"utf8").indexOf("createBuffer") > 0);

console.log("\n3) Kabuk sade");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
ok("satırda 4 sütun", /repeat\(4,1fr\)/.test(html));
ok("2 sütun yok", !/repeat\(2,1fr\)/.test(html));
ok("klasörler numaralı", html.indexOf('class="no"') > 0);
ok("panel/kayıt/harita yok", !/modsPanel|mapPanel|MediaRecorder|Sahne Ayarları/.test(html));
ok("16 kart", GAMES.length === 16, GAMES.length);

console.log("\nSONUÇ: " + (fail ? fail + " test BAŞARISIZ" : "tüm testler geçti"));
process.exit(fail ? 1 : 0);
