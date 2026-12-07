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
  // ÖRNEK (şablon) — ilk gerçek oyun gelince silinecek
  { id: "_sablon", name: "Örnek Oyun", cat: "diger", tag: "katalog testi",
    color: "#2a2a44", icon: "🧪", fit: "contain" }
];
