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
  nexus:      { name: "NexusBoxLab",     desc: "5 varyant · en zengini Pro (133 ad)" },
  forge:      { name: "Forge Lab",       desc: "3 varyant · sanayi stüdyosu" },
  industrial: { name: "Nexus Industrial",desc: "2 varyant · 5'i 1 arada konsol" },
  pmlab:      { name: "Physics Machine Lab", desc: "2 varyant · 5 modül (TR/EN)" }
};

window.GAMES = [
  { id: "crush-lab", name: "Crush Lab", cat: "ezme", tag: "hidrolik ezme · ayar paneli · 52 ad",
    color: "#3a2418", icon: "🔨", new: true },
  { id: "physics-lab-suite", name: "Physics Lab Suite", cat: "fizik", tag: "169 ad · geniş stüdyo · Splitworks",
    color: "#1d2a3a", icon: "⚙️", new: true },
  { id: "nexusboxlab", name: "NexusBoxLab", cat: "fizik", tag: "107 ad · katalog + arenalar",
    color: "#1d2a3a", icon: "🧪", group: "nexus", new: true },
  { id: "nexusboxlab-plus", name: "NexusBoxLab Plus", cat: "fizik", tag: "88 ad · 20 arena şekli",
    color: "#1d2a3a", icon: "🔷", group: "nexus", new: true },
  { id: "nexusboxlab-studio", name: "NexusBoxLab Studio", cat: "fizik", tag: "107 ad · sanayi stüdyo",
    color: "#1d2a3a", icon: "🏗️", group: "nexus", new: true },
  { id: "nexusboxlab-pro", name: "NexusBoxLab Pro", cat: "fizik", tag: "133 ad · mermer motoru",
    color: "#1d2a3a", icon: "⚫", group: "nexus", new: true },
  { id: "nexusboxlab-max", name: "NexusBoxLab Max", cat: "fizik", tag: "129 ad · mekanik motor",
    color: "#1d2a3a", icon: "🌀", group: "nexus", new: true },
  { id: "forge-lab", name: "Forge Lab", cat: "fizik", tag: "50 ad · 3'ü 1 arada",
    color: "#1d2a3a", icon: "🛠️", group: "forge", new: true },
  { id: "forge-lab-nexus", name: "Forge Lab Nexus", cat: "fizik", tag: "22 ad · 3'lü + timl",
    color: "#1d2a3a", icon: "🔧", group: "forge", new: true },
  { id: "forge-lab-triple", name: "Forge Lab Triple", cat: "fizik", tag: "33 ad · üçlü lab",
    color: "#1d2a3a", icon: "🧰", group: "forge", new: true },
  { id: "nexus-industrial", name: "Nexus Industrial", cat: "fizik", tag: "48 ad · 5'i 1 arada konsol",
    color: "#1d2a3a", icon: "🏭", group: "industrial", new: true },
  { id: "nexus-industrial-2", name: "Nexus Industrial 2", cat: "fizik", tag: "48 ad · 5'i 1 arada konsol",
    color: "#1d2a3a", icon: "🏭", group: "industrial", new: true },
  { id: "makine-lab", name: "Makine Lab", cat: "fizik", tag: "16 ad · 5'i 1 arada TR",
    color: "#1d2a3a", icon: "🎛️", group: "pmlab", new: true },
  { id: "simforge", name: "SimForge", cat: "fizik", tag: "41 ad · 5'i 1 arada panel",
    color: "#1d2a3a", icon: "🔥", new: true },
  { id: "physics-machine-lab", name: "Physics Machine Lab", cat: "fizik", tag: "5 modül · 7 stil",
    color: "#1d2a3a", icon: "🧫", group: "pmlab", new: true }
];
