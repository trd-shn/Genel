/* tools/build-map.js — her oyunun oynanabilir parçalarını (modül/makine/şekil/malzeme…) envanterler.
   Çıktı: MAP.md (okunur) + map.json (uygulama kullanır) */
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
const sb = { console, Math, JSON }; sb.window = sb; vm.createContext(sb);
vm.runInContext(fs.readFileSync(path.join(root, "catalog.js"), "utf8"), sb);
const GAMES = sb.window.GAMES;

function arraysIn(code) {
  const out = [];
  let i = 0;
  while ((i = code.indexOf("[{", i)) >= 0) {
    // parantez dengesi
    let d = 0, j = i, inS = null, esc = false;
    for (; j < code.length; j++) {
      const c = code[j];
      if (inS) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === inS) inS = null; continue; }
      if (c === '"' || c === "'" || c === "`") { inS = c; continue; }
      if (c === "[") d++;
      else if (c === "]") { d--; if (d === 0) break; }
    }
    const txt = code.slice(i, j + 1);
    if (txt.length < 40 || txt.length > 40000) { i = j + 1; continue; }
    const items = parseItems(txt);
    if (items && items.length >= 2) out.push({ start: i, end: j + 1, len: items.length, items });
    i = j + 1;
  }
  return out;
}
function parseItems(txt) {
  try {
    const arr = new Function("return " + txt)();
    if (!Array.isArray(arr)) return null;
    if (!arr.every(x => x && typeof x === "object")) return null;
    const named = arr.filter(x => typeof x.name === "string" || typeof x.label === "string" || typeof x.title === "string");
    if (named.length < Math.max(2, arr.length * 0.7)) return null;
    return arr.map((x, i) => ({
      id: x.id || x.key || null,
      name: x.name || x.label || x.title || x.trName || ("#" + (i + 1))
    }));
  } catch (e) { return null; }
}

const map = [];
GAMES.forEach((g, gi) => {
  const file = path.join(root, "games", g.id, "index.html");
  const code = fs.readFileSync(file, "utf8");
  const arrs = arraysIn(code).sort((a, b) => a.start - b.start);
  // aynı içerik tekrarını at
  const seen = new Set();
  const lists = [];
  arrs.forEach(a => {
    const sig = a.items.map(x => x.name).join("|").slice(0, 200);
    if (seen.has(sig)) return; seen.add(sig);
    lists.push({ n: a.items.length, items: a.items });
  });
  map.push({ no: gi + 1, id: g.id, ad: g.name, listeler: lists });
});

const md = ["# TrdAsmr — Oyun Haritası (MAP)", "",
  "Her oyunun içindeki oynanabilir parçalar (modül, makine, şekil, malzeme, desen…).",
  "Bir şeyi tarif ederken **oyun no + liste no + öğe no** yeterli:",
  "`2 / B / 4` = 2 numaralı oyun, B listesi, 4. öğe.", ""];

map.forEach(o => {
  md.push("## " + o.no + ". " + o.ad + "  (`" + o.id + "`)", "");
  if (!o.listeler.length) { md.push("_liste bulunamadı_", ""); return; }
  o.listeler.forEach((l, i) => {
    const L = String.fromCharCode(65 + i);
    md.push("**" + L + " · " + l.n + " öğe:** " + l.items.map((x, j) => (j + 1) + ") " + x.name).join(" · "));
    md.push("");
  });
});

fs.writeFileSync(path.join(root, "MAP.md"), md.join("\n"));
fs.writeFileSync(path.join(root, "map.json"), JSON.stringify(map, null, 1));
console.log("MAP.md + map.json yazıldı · " + map.length + " oyun · toplam " +
  map.reduce((a, o) => a + o.listeler.reduce((b, l) => b + l.n, 0), 0) + " öğe");
