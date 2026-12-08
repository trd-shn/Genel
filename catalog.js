/* catalog.js — OYUN KATALOĞU (tek kaynak)

   Yeni oyun eklemek:  games/<id>/index.html  oluştur, buraya bir satır ekle.
   Kategori adları CATS'te tanımlı; sıra buradaki sırayı izler.

   Alanlar:
     id       klasör adı (games/<id>/)
     name     kartta görünen ad
     cat      kategori anahtarı (CATS)
     tag      tek satır açıklama ("kategori" yerine kısa etiket)
     color    kart tonu (hex)
     icon     kart ikonu (emoji veya küçük HTML)
     fit      "cover" | "contain"  → iframe ölçekleme (varsayılan cover)
*/
/* TrdAsmr — tüm içerik tek çatı altında */
window.CATS = [
  { key: "ezme",     name: "Ezme & Kırma",        desc: "Silindir, pres, bıçak — parçalanma simülasyonları" },
  { key: "fizik",    name: "Fizik & Denge",       desc: "Sarkaç, yığma, çarpışma, yerçekimi" },
  { key: "kule",     name: "Kule & Yığma",        desc: "Üst üste diz, devirme, dengeyi koru" },
  { key: "dikkat",   name: "Dikkat & Refleks",    desc: "Zamanlama, hız, tek dokunuş oyunları" },
  { key: "bulmaca",  name: "Bulmaca & Zekâ",      desc: "Eşleştirme, sıralama, mantık" },
  { key: "diger",    name: "Diğer",               desc: "Sınıflandırılmamış denemeler" }
];


/* Oyun aileleri — aynı aileden 2+ oyun varsa menüde TEK "klasör" kartı olur,
   içine girince varyantlar listelenir. Tek oyunlu aileler doğrudan kart olur. */
window.GROUPS = {
  nexus:      { name: "TrdAsmr Lab",      desc: "5 sürüm" },
  forge:      { name: "TrdAsmr Forge",     desc: "3 sürüm" },
  industrial: { name: "TrdAsmr Press",     desc: "2 sürüm" },
  pmlab:      { name: "TrdAsmr Mashine",   desc: "2 sürüm" }
};

window.GAMES = [
  { id: "crush-lab", name: "TrdAsmr Crush", cat: "ezme", tag: "hidrolik ezme · ayar paneli · 52 ad",
    color: "#3a2418", icon: "🔨", new: true },
  { id: "physics-lab-suite", name: "TrdAsmr Physics", cat: "fizik", tag: "169 ad · geniş stüdyo · Splitworks",
    color: "#1d2a3a", icon: "⚙️", new: true },
  { id: "nexusboxlab", name: "TrdAsmr Lab", cat: "fizik", tag: "107 ad · katalog + arenalar",
    color: "#1d2a3a", icon: "🧪", group: "nexus", new: true },
  { id: "nexusboxlab-plus", name: "TrdAsmr Lab P", cat: "fizik", tag: "88 ad · 20 arena şekli",
    color: "#1d2a3a", icon: "🔷", group: "nexus", new: true },
  { id: "nexusboxlab-studio", name: "TrdAsmr Lab S", cat: "fizik", tag: "107 ad · sanayi stüdyo",
    color: "#1d2a3a", icon: "🏗️", group: "nexus", new: true },
  { id: "nexusboxlab-pro", name: "TrdAsmr Lab Pro", cat: "fizik", tag: "133 ad · mermer motoru",
    color: "#1d2a3a", icon: "⚫", group: "nexus", new: true },
  { id: "nexusboxlab-max", name: "TrdAsmr Lab Max", cat: "fizik", tag: "129 ad · mekanik motor",
    color: "#1d2a3a", icon: "🌀", group: "nexus", new: true },
  { id: "forge-lab", name: "TrdAsmr Forge", cat: "fizik", tag: "50 ad · 3'ü 1 arada",
    color: "#1d2a3a", icon: "🛠️", group: "forge", new: true },
  { id: "forge-lab-nexus", name: "TrdAsmr Forge N", cat: "fizik", tag: "22 ad · 3'lü + timl",
    color: "#1d2a3a", icon: "🔧", group: "forge", new: true },
  { id: "forge-lab-triple", name: "TrdAsmr Forge T", cat: "fizik", tag: "33 ad · üçlü lab",
    color: "#1d2a3a", icon: "🧰", group: "forge", new: true },
  { id: "nexus-industrial", name: "TrdAsmr Press", cat: "fizik", tag: "48 ad · 5'i 1 arada konsol",
    color: "#1d2a3a", icon: "🏭", group: "industrial", new: true },
  { id: "nexus-industrial-2", name: "TrdAsmr Press 2", cat: "fizik", tag: "48 ad · 5'i 1 arada konsol",
    color: "#1d2a3a", icon: "🏭", group: "industrial", new: true },
  { id: "makine-lab", name: "TrdAsmr Mashine", cat: "fizik", tag: "16 ad · 5'i 1 arada TR",
    color: "#1d2a3a", icon: "🎛️", group: "pmlab", new: true },
  { id: "simforge", name: "TrdAsmr Forge X", cat: "fizik", tag: "41 ad · 5'i 1 arada panel",
    color: "#1d2a3a", icon: "🔥", new: true },
  { id: "physics-machine-lab", name: "TrdAsmr Mashine X", cat: "fizik", tag: "5 modül · 7 stil",
    color: "#1d2a3a", icon: "🧫", group: "pmlab", new: true },
  { id: "trdasmr-foundry", name: "TrdAsmr Foundry", cat: "fizik", tag: "Yeni nesil motor: çoğalt · koloni · mozaik", color: "#7ef0ff", icon: "⚙", new: true },
];
