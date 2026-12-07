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

window.GAMES = [
  { id: "crush-lab", name: "Crush Lab", cat: "ezme", tag: "hidrolik ezme · ayar paneli",
    color: "#3a2418", icon: "🔨", new: true },
  { id: "physics-lab-suite", name: "Physics Lab Suite", cat: "fizik", tag: "20 makine · geniş stüdyo",
    color: "#1d2a3a", icon: "⚙️", new: true },
  { id: "simforge", name: "SimForge", cat: "fizik", tag: "38 makine · 5'i 1 arada",
    color: "#2a1f3a", icon: "🏭", new: true },
  { id: "forge-lab", name: "Forge Lab", cat: "fizik", tag: "3'ü 1 arada · sanayi",
    color: "#33241a", icon: "🛠️", new: true },
  { id: "forge-lab-pro", name: "Forge Lab Pro", cat: "fizik", tag: "3'lü · geniş görünüm",
    color: "#1f3226", icon: "🧰", new: true }
];
