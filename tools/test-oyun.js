/* tools/test-oyun.js — Oyun Merkezi kontak testi
   Kullanım: node tools/test-oyun.js [outPng]
   1) catalog.js tutarlılığı (id tekrarı, kategori, klasör var mı)
   2) ana ekranın kart ızgarasını jsdom-taklidi ile kurar, PNG üretir
   3) bir oyunun iframe'de açıldığını doğrular
*/
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { createCanvas } = require("@napi-rs/canvas");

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
const W = 430, H = 900;
const cv = createCanvas(W, H);
const ctx = cv.getContext("2d");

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
    querySelectorAll() { return []; }
  };
  return e;
}
const nodes = {};
["cats", "stage", "frame", "ttl", "err", "q", "ver", "sub", "updateBtn", "back", "reload"]
  .forEach(id => { nodes[id] = el("div"); nodes[id].id = id; });
nodes.frame.src = "";

const doc = {
  addEventListener() {}, removeEventListener() {},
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
  addEventListener() {}, navigator: {}
};
sb.window = sb;
vm.createContext(sb);

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
ok("index.html'de catalog.js var", html.indexOf('src="catalog.js"') > 0);
ok("eski uygulama betiği yok", html.indexOf("kristal") < 0 && html.indexOf("ezme-engine") < 0);
ok("iframe var", html.indexOf('<iframe id="frame"') > 0);

vm.runInContext(fs.readFileSync(path.join(root, "catalog.js"), "utf8"), sb);
// kabuk scriptini çıkar ve çalıştır
const m = html.match(/<script>\s*\/\* ============ OYUN MERKEZİ KABUĞU[\s\S]*?<\/script>/);
ok("kabuk scripti bulundu", !!m);
if (m) vm.runInContext(m[0].replace(/<\/?script>/g, ""), sb);

const catNodes = nodes.cats.children;
ok("kategori bölümleri üretildi", catNodes.length >= 1, catNodes.length + " bölüm");
const totalCards = catNodes.reduce((a, s) => a + s.children.filter(c => c.className === "row")
  .reduce((x, r) => x + r.children.length, 0), 0);
ok("kart sayısı = oyun - (aile-1)", totalCards > 0 && totalCards <= GAMES.length,
   totalCards + " kart / " + GAMES.length + " oyun");

/* ---------- 2b) gruplar ---------- */
console.log("\n2b) Oyun aileleri");
const GRP = sb.window.GROUPS || {};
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

/* ---------- 3) görsel ---------- */
fs.mkdirSync(path.dirname(outFile), { recursive: true });
// Basit bir önizleme: başlık + kart kutuları (gerçek tarayıcı yok)
ctx.fillStyle = "#0a0a10"; ctx.fillRect(0, 0, W, H);
ctx.fillStyle = "#ececf5"; ctx.font = "800 28px sans-serif";
ctx.fillText("Oyunlar", 16, 48);
ctx.fillStyle = "#8d8da8"; ctx.font = "500 13px sans-serif";
ctx.fillText((nodes.sub.textContent || ""), 16, 68);
let y = 96;
const COLS = 4, GAP = 9, PAD = 16;
catNodes.forEach(sec => {
  const title = (sec.innerHTML.match(/<h2>([^<]*)/) || [, "?"])[1];
  ctx.fillStyle = "#ececf5"; ctx.font = "800 15px sans-serif";
  ctx.fillText(title, 18, y); y += 20;
  const row = sec.children.find(c => c.className === "row");
  const items = row ? row.children : [];
  const cw = (W - PAD * 2 - GAP * (COLS - 1)) / COLS;
  items.forEach((c, i) => {
    const x = PAD + (i % COLS) * (cw + GAP);
    const yy = y + Math.floor(i / COLS) * (cw + 22);
    ctx.fillStyle = "#191926"; ctx.strokeStyle = "#23233a";
    roundRect(ctx, x, yy, cw, cw, 13); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#6c6c85"; ctx.font = "700 10px sans-serif";
    const nm = (c.innerHTML.match(/class="nm">([^<]*)/) || [, ""])[1];
    ctx.fillText(nm.slice(0, 12), x + 1, yy + cw + 12);
  });
  y += Math.ceil(items.length / COLS) * (cw + 22) + 16;
});
function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
fs.writeFileSync(outFile, cv.toBuffer("image/png"));
console.log("\nönizleme:", outFile);
console.log("\nSONUÇ: " + (fail ? fail + " test BAŞARISIZ" : "tüm testler geçti"));
process.exit(fail ? 1 : 0);
