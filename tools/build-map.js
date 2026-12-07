/* tools/build-map.js — her oyunun oynanabilir parçalarını, OYUN İÇİNDE GÖRÜNDÜĞÜ SIRAYLA
   ve hangi gruba ait olduğu belli olacak şekilde envanterler.
   Çıktı: map.json (uygulama) + MAP.md (okunur) */
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
const sb = { console, Math, JSON }; sb.window = sb; vm.createContext(sb);
vm.runInContext(fs.readFileSync(path.join(root, "catalog.js"), "utf8"), sb);
const GAMES = sb.window.GAMES;

/* dizi gövdesini dengeli parantezle kes */
function sliceArray(code, i) {
  let d = 0, j = i, inS = null, esc = false;
  for (; j < code.length; j++) {
    const c = code[j];
    if (inS) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === inS) inS = null; continue; }
    if (c === '"' || c === "'" || c === "`") { inS = c; continue; }
    if (c === "[") d++;
    else if (c === "]") { d--; if (d === 0) break; }
  }
  return code.slice(i, j + 1);
}
/* değişken referansı içeren diziler (C:t2 gibi) için gevşek ayrıştırma */
function looseParse(txt) {
  const objs = [];
  let i = 0, d = 0, start = -1, inS = null, esc = false;
  for (; i < txt.length; i++) {
    const c = txt[i];
    if (inS) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === inS) inS = null; continue; }
    if (c === '"' || c === "'" || c === "`") { inS = c; continue; }
    if (c === "{") { if (d === 0) start = i; d++; }
    else if (c === "}") { d--; if (d === 0 && start >= 0) { objs.push(txt.slice(start, i + 1)); start = -1; } }
  }
  const out = [];
  objs.forEach(o => {
    const id = (o.match(/id\s*:\s*"([^"]+)"/) || [])[1];
    const name = (o.match(/(?:name|label|title|tag)\s*:\s*"([^"]+)"/) || [])[1];
    if (name) out.push({ id: id || null, name: name });
  });
  return out.length >= 2 ? out : null;
}

function parse(txt) {
  try {
    let arr;
    try { arr = new Function("return " + txt)(); }
    catch (e) { arr = looseParse(txt); }
    if (!Array.isArray(arr) || arr.length < 2) return null;
    if (!arr.every(x => x && typeof x === "object")) return null;
    const named = arr.filter(x => typeof x.name === "string" || typeof x.label === "string" || typeof x.title === "string");
    // isim yerine tag/açıklama da sayılır (TrdAsmr kartları gibi)
    const described = arr.filter(x => typeof (x.name || x.label || x.title || x.tag || x.desc) === "string");
    if (described.length < Math.max(2, arr.length * 0.6)) return null;
    return arr.map((x, i) => ({ id: x.id || x.key || null,
      name: x.name || x.label || x.title || x.trName || x.tag || ("#" + (i + 1)) }));
  } catch (e) { return null; }
}

/* isimden grup çıkar */
const RULES = [
  [/halka|kare|dikdörtgen|sekizgen|altıgen|beşgen|elmas|üçgen|kapsül|stadyum|yıldız|kalp|artı|kalkan|yonca|kemer|paralel|içbükey|dişli|^ring$|^square$/i, "Şekil"],
  [/^canlı|^erimiş|^siber|^sanayi amber|^kobalt mavi|^zümrüt|^şekerleme|^yakut|^çelik alaşım|^gün batımı|^pastel|^beyaz & gümüş/i, "Renk paleti"],
  [/kıvılcım|konfeti|şok|baloncuk|buhar|duman|lazer|kristal|alev|elektrik|halkalar|toz|^yok$|sıçrama/i, "Efekt"],
  [/press|kasa|pres|hydraulic|stamp|jaw|crusher|shredder/i, "Pres & kırıcı"],
  [/engine|motor|turbine|türbin|gearbox|radial|wankel|v-twin|boxer/i, "Motor & türbin"],
  [/hammer|çekiç|trip|metronome|guillotine|scissors|makas|iris|jack|peacock/i, "Vurucu & mekanizma"],
  [/steel|çelik|iron|demir|chrome|krom|titan|bronz|bronze|karbon|carbon|haki|kobalt|granit|obsidyen|meşe|buz|klasik|sanayi|iş makinesi|şantiye|kızıl|neon siyan|neon amber/i, "Malzeme"],
  [/parlak|glossy|cam|glass|neon|mermer|altın|gold|plazma|mat|piksel|ahşap|wood|çelik bilye|özel resim/i, "Bilye yüzeyi"],
  [/halka|kare|kasa|sekizgen|altıgen|beşgen|elmas|üçgen|kapsül|stadyum|yıldız|kalp|artı|kalkan|yonca|kemer|paralel|içbükey|dişli|ring|square|star|heart/i, "Şekil"],
  [/kıvılcım|konfeti|şok|baloncuk|buhar|duman|lazer|kristal|alev|elektrik|halkalar|toz|yok|spektrum|metal|siber|zümrüt|şekerleme|yakut|gün batımı|pastel|beyaz|amber|kobalt/i, "Efekt & renk"],
  [/pop|mantar|balon|çınlama|kırığı|çıtırtı|valf|marimba|blok|ark|zil|damla|bas vuruş|klik|su baloncuğu/i, "Ses"],
  [/smash|fork|revolver|hook|arm|stick|hawk|chevron|wing|blade|twin|wall|beat|spinning|duvar|kol|çengel|bıçak|kanat/i, "Makine"],
  [/gökkuşağı|şeker|okyanus|ateş|gri|altın|mavi|kırmızı|yeşil|mor|turuncu|pembe|renk/i, "Renk paleti"]
];
function groupOf(name) {
  for (const [re, g] of RULES) if (re.test(name)) return g;
  return null;
}

const map = [];
GAMES.forEach((g, gi) => {
  const code = fs.readFileSync(path.join(root, "games", g.id, "index.html"), "utf8");
  const found = [];
  // itiraz: ", [{" veya "=[{" ile başlayan diziler
  const re = /(?:\[\{|=\[|,\[)\s*\{/g;
  const re2 = /=\s*\[\{\s*([\"\w])/g;
  let m;
  const hits = [];
  [re, re2].forEach(r => { let mm; r.lastIndex = 0; while ((mm = r.exec(code))) hits.push(r === re2 ? mm.index + mm[0].indexOf("[") : mm.index); });
  hits.sort((a, b) => a - b);
  for (const hit of hits) {
    const open = code.indexOf("[", hit);
    if (open < 0) continue;
    const txt = sliceArray(code, open);
    if (txt.length < 60 || txt.length > 40000) continue;
    const items = parse(txt);
    if (!items) continue;
    const sig = items.map(x => x.name).join("|").slice(0, 180);
    if (found.some(f => f.sig === sig)) continue;
    found.push({ pos: open, sig, items });
  }
  found.sort((a, b) => a.pos - b.pos);

  // grupları isimden çıkar, tekrar edenleri birleştir
  const groups = [];
  found.forEach(f => {
    const names = f.items.map(x => x.name);
    const gs = names.map(groupOf).filter(Boolean);
    const label = gs.length >= names.length * 0.6 ? mode(gs) : null;
    // aynı isim kümesi varsa atla
    if (groups.some(x => x.sig === f.sig)) return;
    groups.push({ label: label, sig: f.sig, items: f.items, n: f.items.length });
  });

  map.push({ no: gi + 1, id: g.id, ad: g.name, gruplar: groups });
});
function mode(a) { const c = {}; a.forEach(x => c[x] = (c[x] || 0) + 1); return Object.entries(c).sort((x, y) => y[1] - x[1])[0][0]; }

const md = ["# TrdAsmr — Oyun Haritası", "",
  "Her oyunun parçaları **oyunun içinde göründüğü sırayla** ve **grubuyla** yazılı.",
  "Tarif: `2 / Pres & kırıcı / 3` veya kısaca `2 P3`.", ""];

map.forEach(o => {
  md.push("## " + o.no + ". " + o.ad + " (`" + o.id + "`)", "");
  if (!o.gruplar.length) { md.push("_parça bulunamadı_", ""); return; }
  o.gruplar.forEach((gr, i) => {
    const L = String.fromCharCode(65 + i);
    md.push("**" + L + " · " + (gr.label || "liste") + " (" + gr.n + ")**", "");
    md.push(gr.items.map((x, j) => (j + 1) + ") " + x.name).join(" · "), "");
  });
});

fs.writeFileSync(path.join(root, "MAP.md"), md.join("\n"));
fs.writeFileSync(path.join(root, "map.json"), JSON.stringify(map, null, 1));
const tot = map.reduce((a, o) => a + o.gruplar.reduce((b, g) => b + g.n, 0), 0);
const unlabeled = map.reduce((a, o) => a + o.gruplar.filter(g => !g.label).length, 0);
console.log("MAP.md + map.json · " + map.length + " oyun · " + tot + " öğe · etiketsiz grup: " + unlabeled);
