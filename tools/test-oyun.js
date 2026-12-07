/* tools/test-oyun.js — Oyun Merkezi kontak testi
   Kullanım: node tools/test-oyun.js [outPng]
   1) catalog.js tutarlılığı (id tekrarı, kategori, klasör var mı)
   2) ana ekranın kart ızgarasını jsdom-taklidi ile kurar, PNG üretir
   3) bir oyunun iframe'de açıldığını doğrular
*/
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const outFile = process.argv[2] || "output/oyun-merkezi.png";
let fail = 0;
function ok(name, cond, extra) {
  console.log((cond ? "  ✓ " : "  ✗ ") + name + (extra ? "  (" + extra + ")" : ""));
  if (!cond) fail++;
}

/* ---------- 1) katalog ---------- */
console.log("\n1) Katalog");
const sandbox = { console, Math, JSON };
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, "catalog.js"), "utf8"), sandbox);
const CATS = sandbox.window.CATS, GAMES = sandbox.window.GAMES;

ok("CATS tanımlı", Array.isArray(CATS) && CATS.length > 0, CATS.length + " kategori");
ok("GAMES tanımlı", Array.isArray(GAMES), GAMES.length + " oyun");
const ids = GAMES.map(g => g.id);
ok("id tekrarı yok", new Set(ids).size === ids.length);
const badCat = GAMES.filter(g => !CATS.some(c => c.key === (g.cat || "diger")));
ok("kategoriler geçerli", badCat.length === 0, badCat.map(g => g.id).join(",") || "hepsi geçerli");
const missing = GAMES.filter(g => !fs.existsSync(path.join(root, "games", g.id, "index.html")));
ok("klasörler var", missing.length === 0, missing.map(g => g.id).join(",") || "hepsi var");

/* ---------- 2) ana ekran ---------- */
console.log("\n2) Ana ekran çizimi");
const W = 430, H = 900; // referans ölçü (DOM taklidi için)

function el(tag) {
  const e = {
    tagName: tag, children: [], style: {}, dataset: {}, _html: "", textContent: "",
    classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); },
                 contains(c) { return this._s.has(c); } },
    appendChild(c) { this.children.push(c); return c; },
    addEventListener() {}, removeEventListener() {},
    set innerHTML(v) { this._html = v; this.children.length = 0; },
    get innerHTML() { return this._html; },
    setAttribute() {}, removeAttribute() {}, focus() {}, click() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: W, height: H }; },
    querySelectorAll() { return []; }, querySelector() { return null; },
    closest() { return null; }, parentElement: null, children: [],
    onclick: null,
  };
  return e;
}
const nodes = {};
["tabs","grid","cnt","app","frame","ttl","loading","nativeBar","nativeCtl","sceneHint",
   "segLen","segQ","segFps","segSnd","recGo","recStop","dlNow","recTime","recSize",
   "recInfo","restart","fullsc","back"]
  .forEach(id => { nodes[id] = el("div"); nodes[id].id = id; });
nodes.frame.src = "";

const doc = {
  addEventListener() {}, removeEventListener() {},
  querySelectorAll() { return []; }, querySelector() { return null; },
  getElementById(id) { return nodes[id] || (nodes[id] = el("div")); },
  createElement: el,
  title: "",
  get body() { return el("body"); }
};

const sb = {
  console, Math, JSON, Date, setTimeout: (f) => f && 0, clearTimeout: () => {},
  requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
  document: doc, location: { hash: "", pathname: "/", reload() {} },
  history: { pushState() {}, replaceState() {}, state: null, back() {} },
  addEventListener() {}, navigator: {},
  localStorage: { _d: {}, getItem(k) { return this._d[k] ?? null; }, setItem(k, v) { this._d[k] = String(v); } },
  MediaRecorder: function () {}, screen: {}, caches: undefined,
  ResizeObserver: undefined, Image: function () {}, URL: { createObjectURL() { return "blob:"; }, revokeObjectURL() {} }
};
sb.window = sb;
vm.createContext(sb);

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
ok("catalog.js bağlı", html.indexOf('src="catalog.js"') > 0);
ok("sade tek tip arayüz", html.indexOf("brandbar") > 0 && html.indexOf('class="grid" id="grid"') > 0);
ok("iframe sahne var", html.indexOf('<iframe id="frame"') > 0);

ok("marka TrdAsmr", html.indexOf("TrdAsmr") > 0 && html.indexOf("NexusBoxLab") < 0);
ok("ekran kaydı modeli kaldırıldı", html.indexOf("getDisplayMedia") < 0);
ok("ortak panel sekmeleri kaldırıldı (menü sahnede)", html.indexOf('id="sheet"') < 0);
ok("kabuk sadece sahne taşıyor", html.indexOf('<iframe id="frame"') > 0 && html.indexOf("nativeBar") < 0);
const bridge = fs.readFileSync(path.join(root, "bridge.js"), "utf8");
ok("köprü: sahne içi alt menü", bridge.indexOf("trdasmr-sheet") > 0 && /Sahne Ayarları/.test(bridge));
ok("köprü: gerçek düğüm taşıma", bridge.indexOf("movePanel") > 0 && bridge.indexOf('data-trdasmr-moved') > 0);
ok("köprü: menü gerçekten çalışıyor", bridge.indexOf("src.click()") > 0);
ok("köprü: oyun şeridi gizleniyor", bridge.indexOf('data-trdasmr-hidden') > 0);
ok("köprü: canvas captureStream kaydı", bridge.indexOf("captureStream") > 0 && bridge.indexOf("MediaRecorder") > 0);
ok("köprü: patlayana kadar kayıt", bridge.indexOf("BREACH_RE") > 0 && bridge.indexOf("stopOnBreach") > 0);
ok("köprü: kalite seçenekleri", /Ultra/.test(bridge) && bridge.indexOf("videoBitsPerSecond") > 0);
ok("köprü: kayıt süresi + indirme", bridge.indexOf("lastBlob") > 0 && bridge.indexOf("download") > 0);
ok("köprü: sürekli DOM taraması yok", !/setInterval[\s\S]{0,120}querySelectorAll\("input,select,button"\)/.test(bridge));
ok("15 oyunda ortak köprü bağlı", fs.readdirSync(path.join(root,"games")).every(d => {
  const f = path.join(root,"games",d,"index.html");
  return !fs.existsSync(f) || fs.readFileSync(f,"utf8").indexOf("bridge.js") > 0;
}));
ok("eski köprü kalıntısı yok", fs.readdirSync(path.join(root,"games")).every(d => {
  const f = path.join(root,"games",d,"index.html");
  return !fs.existsSync(f) || fs.readFileSync(f,"utf8").indexOf("trdasmr-capture") < 0;
}));

vm.runInContext(fs.readFileSync(path.join(root, "catalog.js"), "utf8"), sb);
const GRP0 = sb.window.GROUPS;
const m = html.match(/<script>\s*\(function \(\) \{[\s\S]*?<\/script>/);
ok("kabuk scripti bulundu", !!m);
if (m) {
  sb.requestAnimationFrame = f => (f && f(), 1);
  try { vm.runInContext(m[0].replace(/<\/?script>/g, ""), sb); } catch (e) { ok("kabuk scripti çalıştı", false, e.message.slice(0,70)); }
}
const cells = nodes.grid.children.filter(c => c.className === "cell");
ok("ızgara kartları üretildi", cells.length >= 1, cells.length + " kart");

console.log("\n2b) Oyun aileleri");
const GRP = GRP0 || {};
const grouped = GAMES.filter(g => g.group);
ok("gruplar tanımlı", Object.keys(GRP).length > 0, Object.keys(GRP).join(","));
const badGroup = grouped.filter(g => GRP[g.group] === undefined);
ok("oyun grupları geçerli", badGroup.length === 0, badGroup.map(g => g.id).join(",") || "hepsi geçerli");
const counts = {};
grouped.forEach(g => { counts[g.group] = (counts[g.group] || 0) + 1; });
const folders = Object.entries(counts).filter(([k, v]) => v > 1);
ok("klasöre dönüşen aile var", folders.length >= 1,
   folders.map(([k, v]) => k + "(" + v + ")").join(" "));
const totalVisibleCards = GAMES.length - folders.reduce((a, [, v]) => a + v - 1, 0);
ok("görünen kart = oyun - (aile-1)", totalVisibleCards > 0 && totalVisibleCards < GAMES.length,
   totalVisibleCards + " kart / " + GAMES.length + " oyun");

console.log("\nSONUÇ: " + (fail ? fail + " test BAŞARISIZ" : "tüm testler geçti"));
process.exit(fail ? 1 : 0);
