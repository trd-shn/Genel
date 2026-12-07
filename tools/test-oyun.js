/* tools/test-oyun.js — sade kabuk kontrolleri (v24)
   1) catalog.js ↔ games/ klasörleri birebir mi (15 klasör, 15 kart)
   2) ana ekran ızgarası: 4 sütun, 15 klasör kartı
   3) oyun dosyalarına kabuk tarafından hiçbir şey enjekte edilmemiş mi
*/
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
let fail = 0;
const ok = (n, c, x) => { console.log((c ? "  ✓ " : "  ✗ ") + n + (x ? "  (" + x + ")" : "")); if (!c) fail++; };

/* ---- katalog vs klasörler ---- */
const sb = { console, Math, JSON };
sb.window = sb;
vm.createContext(sb);
vm.runInContext(fs.readFileSync(path.join(root, "catalog.js"), "utf8"), sb);
const GAMES = sb.window.GAMES || [];
const dirs = fs.readdirSync(path.join(root, "games")).filter(d => fs.existsSync(path.join(root, "games", d, "index.html")));

console.log("\n1) Klasörler ve katalog");
ok("15 oyun klasörü", dirs.length === 15, dirs.length + " klasör");
ok("katalogda 15 oyun", GAMES.length === 15, GAMES.length + " kart");
ok("her klasörün kartı var", dirs.every(d => GAMES.some(g => g.id === d)));
ok("her kartın klasörü var", GAMES.every(g => dirs.includes(g.id)));
ok("id tekrarı yok", new Set(GAMES.map(g => g.id)).size === GAMES.length);

/* ---- kabuk ---- */
console.log("\n2) Kabuk");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
ok("satırda 4 sütun", /grid-template-columns:repeat\(4,1fr\)/.test(html));
ok("2 sütun yok", !/repeat\(2,1fr\)/.test(html));
ok("iframe sahne", html.indexOf('<iframe id="frame"') > 0);
ok("alt/üst panel yok", !/id="sheet"|nativeBar|Sahne Ayarları/.test(html));
ok("kayıt kodu yok", !/MediaRecorder|getDisplayMedia|captureStream/.test(html));
ok("marka TrdAsmr", html.indexOf("TrdAsmr") > 0);
ok("sürüm etiketi görünür", html.indexOf('id="ver"') > 0);
ok("zorla güncelleme var", html.indexOf("forceUpdate") > 0);
ok("klasörler numaralı", html.indexOf('class="no"') > 0 || html.indexOf("'no'") > 0);
ok("uygulama içi düzenleme modu", html.indexOf('id="editBtn"') > 0 && html.indexOf('id="editBar"') > 0);
ok("sıra / ad / gizle", html.indexOf('id="eMove"') > 0 && html.indexOf('id="eRename"') > 0 && html.indexOf('id="eHide"') > 0);
ok("ayarları gönder (JSON)", html.indexOf('id="eSend"') > 0 && html.indexOf("trdasmr-duzen.json") > 0);
ok("düzen cihazda saklanıyor", html.indexOf("trdasmr:duzen") > 0);
ok("modül paneli var", html.indexOf('id="modsPanel"') > 0 && html.indexOf("renderMods") > 0);
ok("numaralı modül barı", html.indexOf('id="modsBar"') > 0 && html.indexOf("renderBar") > 0);
ok("dokun-gizle", html.indexOf('trdasmr: "modsToggle"') > 0);
ok("modül gizle / sıra", /toggleMod/.test(html) && /moveMod/.test(html));
ok("modül ayarı cihazda saklanıyor", html.indexOf("trdasmr:modlar") > 0);
const mods = fs.readFileSync(path.join(root, "mods.js"), "utf8");
new Function(mods);
ok("mods.js: modül satırı bulma", mods.indexOf("function scan") > 0);
ok("mods.js: ürün satırı da bulunuyor", mods.indexOf("scanTextOnly") > 0 && mods.indexOf("numberize") > 0);
ok("mods.js: gizleme + sıralama", mods.indexOf("hidden") > 0 && mods.indexOf("appendChild(map[lbl])") > 0);
ok("15 oyunda mods.js bağlı", dirs.every(d => fs.readFileSync(path.join(root, "games", d, "index.html"), "utf8").indexOf("mods.js") > 0));
ok("catalog sürüm parametreli", /catalog\.js\?b=/.test(html));
ok("uygulama içi log", html.indexOf('id="logBtn"') > 0 && html.indexOf('id="logTxt"') > 0
   && html.indexOf("unhandledrejection") > 0);
ok("log kopyala/indir", html.indexOf('id="logCopy"') > 0 && html.indexOf('id="logDl"') > 0);

/* ---- oyunlara enjeksiyon yok ---- */
console.log("\n3) Oyun dosyaları temiz");
const dirty = dirs.filter(d => {
  const h = fs.readFileSync(path.join(root, "games", d, "index.html"), "utf8");
  return /trdasmr-bridge|trdasmr-capture|arena-fit|bridge\.js/.test(h);
});
const injected = dirs.filter(d => /trdasmr-bridge|trdasmr-capture|arena-fit/.test(
  fs.readFileSync(path.join(root, "games", d, "index.html"), "utf8")));
ok("oyunlara eski enjeksiyon kalmadı", injected.length === 0, injected.join(",") || "temiz");
ok("modül denetimi tek dosyada", fs.existsSync(path.join(root, "mods.js")));
ok("bridge.js silindi", !fs.existsSync(path.join(root, "bridge.js")));

console.log("\n4) LOG.md");
const md = fs.readFileSync(path.join(root, "LOG.md"), "utf8");
const rows = md.split("\n").filter(l => /^\|\s*\d+\s*\|/.test(l));
ok("LOG.md 15 satır", rows.length === 15, rows.length + " satır");
ok("LOG.md sırası katalogla aynı", rows.every((r, i) => r.indexOf("`" + GAMES[i].id + "`") > 0));

/* ---- harita ---- */
console.log("\n5) Harita");
const map = JSON.parse(fs.readFileSync(path.join(root, "map.json"), "utf8"));
const md2 = fs.readFileSync(path.join(root, "MAP.md"), "utf8");
ok("map.json 15 oyun", map.length === 15, map.length + " oyun");
ok("her oyunun grubu var", map.every(o => (o.gruplar || []).length >= 1),
   map.filter(o => !(o.gruplar || []).length).map(o => o.id).join(",") || "hepsi dolu");
ok("toplam öğe > 500", map.reduce((a, o) => a + o.gruplar.reduce((b, g) => b + g.n, 0), 0) > 500);
ok("harita sırası katalogla aynı", map.every((o, i) => o.id === GAMES[i].id));
ok("MAP.md üretildi", md2.indexOf("Oyun Haritası") > 0 && md2.length > 5000);
ok("uygulamada harita paneli", html.indexOf('id="mapPanel"') > 0 && html.indexOf("renderMap") > 0);
ok("harita: öğeyi aç", html.indexOf('trdasmr: "clickLabel"') > 0);
ok("harita: gruplu liste", html.indexOf("gName(") > 0 && html.indexOf('trdasmr: "rowLabels"') > 0);
ok("harita: canlı satır eşleşmesi", html.indexOf("liveRowsOf") > 0);
ok("grup adı verilebiliyor", html.indexOf("trdasmr:grup-adlari") > 0);
ok("map.json gruplu", map.every(o => o.gruplar) && map.some(o => o.gruplar.some(g => g.label)));
const mods2 = fs.readFileSync(path.join(root, "mods.js"), "utf8");
ok("oyun içinde satır adı görünüyor", mods2.indexOf("paintRowLabel") > 0 && mods2.indexOf("rowLabels") > 0);

console.log("\nSONUÇ: " + (fail ? fail + " test BAŞARISIZ" : "tüm testler geçti"));
process.exit(fail ? 1 : 0);
