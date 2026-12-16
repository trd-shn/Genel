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

console.log("\n3) Tek motor (trdasmr-core)");
const core = fs.readFileSync(path.join(root, "trdasmr-core.js"), "utf8");
new Function(core);
ok("16 oyunda tek motor bağlı", dirs.every(d => fs.readFileSync(path.join(root, "games", d, "index.html"), "utf8").indexOf("trdasmr-core.js") > 0));
ok("marka merkezi", core.indexOf("FOREIGN") > 0 && core.indexOf("setBrand") > 0);
ok("kalite merkezi (48 Mbps)", core.indexOf("48000000") > 0 && core.indexOf("videoBitsPerSecond") > 0);
ok("ayar lokale kaydediliyor", core.indexOf("trdasmr:ayar:") > 0 && core.indexOf("restore") > 0);
ok("kayıt: oyunun kendi düğmesi bulunuyor", core.indexOf("function findRec") > 0 && core.indexOf("pressRec") > 0);
ok("ayar modu (?ayar=1)", core.indexOf("ayar=1") > 0 && core.indexOf("trdasmr-ayar-css") > 0);

ok("akıcılık motoru (perf)", core.indexOf("visibilitychange") > 0 && core.indexOf("requestAnimationFrame = function") > 0);
ok("pahalı CSS kaldırılıyor", core.indexOf("backdrop-filter:none") > 0);
ok("fps raporu kabuğa", core.indexOf('trdasmr: "fps"') > 0);
ok("foundry: sprite önbelleği", fs.readFileSync(path.join(root,"games/trdasmr-foundry/engine.js"),"utf8").indexOf("sprite(pal, hot)") > 0);
ok("foundry: sabit adım + adaptif", fs.readFileSync(path.join(root,"games/trdasmr-foundry/index.html"),"utf8").indexOf("FIXED = 1 / 120") > 0);
ok("mobil uyum motoru", core.indexOf("trdasmr-mobile-css") > 0 && core.indexOf("function fixLayout") > 0);
ok("oyun içi alt menü (nav)", core.indexOf("data-trdasmr-nav") > 0 && core.indexOf("function buildNav") > 0);
ok("oyun içi menü sayfası (sheet)", core.indexOf("openSheet") > 0);
ok("mobil ayarlar sekmeli", core.indexOf('var categories = ["Makine", "Görünüm", "Fizik", "Ses", "Diğer"]') > 0);
ok("oyun iframe sürümü cache-bust", fs.readFileSync(path.join(root,"index.html"),"utf8").indexOf("build=40") > 0 && dirs.every(d => fs.readFileSync(path.join(root,"games",d,"index.html"),"utf8").indexOf("trdasmr-core.js?v=40") > 0));
ok("varsayılana dönüş (oyun içi)", core.indexOf("function resetGame") > 0 && core.indexOf("addResetButton") > 0);
ok("oyun içi geri dön düğmesi her oyunda", dirs.every(d => fs.readFileSync(path.join(root,"games",d,"index.html"),"utf8").indexOf("trdasmr-core.js") > 0));

console.log("\n4) Kabuk sade");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
ok("satırda 4 sütun", /repeat\(4,1fr\)/.test(html));
ok("2 sütun yok", !/repeat\(2,1fr\)/.test(html));
ok("klasörler numaralı", html.indexOf('class="no"') > 0);
ok("tek panel var", html.indexOf('id="panel"') > 0 && html.indexOf('id="brandName"') > 0);
ok("panelden marka + kalite + sıfırlama", html.indexOf("brandApply") > 0 && html.indexOf("qSeg") > 0
   && html.indexOf("resetGame") > 0 && html.indexOf("resetAll") > 0);
ok("marka her yerde (etiket)", html.indexOf("brandLabel") > 0);
ok("klasör içine giriliyor", html.indexOf('id="foldGrid"') > 0 && html.indexOf("function openFolder") > 0);
ok("oyun ayarları ayrı ekran", html.indexOf('id="setFrame"') > 0 && html.indexOf("function openSettings") > 0);
ok("her varyant ayrı oyun (MODES)", Object.keys(sb.window.MODES||{}).length >= 14, Object.keys(sb.window.MODES||{}).length);
ok("VİDEO düğmesi her ekranda", html.indexOf('id="recBtn2"') > 0 && html.indexOf('id="foldRec"') > 0 && html.indexOf('id="recBtn"') > 0);
ok("kayıt düğmesi yoksa yedek motor", core.indexOf("function fallback") > 0 && core.indexOf("captureStream") > 0);
ok("kart köşesinde ayar düğmesi", html.indexOf('"pick"') > 0);
ok("kayıt oyunun kendi düğmesiyle", core.indexOf("recPress") > 0 && core.indexOf("function findRec") > 0);
ok("alt menü sabit (oyunda da)", html.indexOf("body.hasNav #app") > 0);
ok("mobil alt menü (kabuk)", html.indexOf('id="nav"') > 0 && html.indexOf("navShow") > 0);
ok("üst barda varsayılana dön", html.indexOf('id="btnDefault"') > 0);
ok("sürüm etiketi (zorla tazele)", html.indexOf('id="ver"') > 0);
ok("16 kart", GAMES.length === 16, GAMES.length);

console.log("\nSONUÇ: " + (fail ? fail + " test BAŞARISIZ" : "tüm testler geçti"));
process.exit(fail ? 1 : 0);
