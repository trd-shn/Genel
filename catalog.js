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

/* Bir oyun klasörünün içindeki VARYANTLAR (her varyant = ayrı oyun).
   id + name listedeki her satır ana menüde ayrı bir oyun gibi açılır;
   mode anahtarı oyunun kendi URL'ine eklenir (?m=<mode>). */
window.MODES = {
  "nexusboxlab": [
    { id: "trdasmr",  name: "TrdAsmr Lab",        tag: "14 makine · 19 arena", hint: ["nexus","trdasmr"] },
    { id: "kit",      name: "TrdAsmr Kit",        tag: "8 makine · seed", hint: ["kit","split"] },
    { id: "studio",   name: "TrdAsmr Studio",     tag: "10 mod · color takeover", hint: ["studio","color-takeover"] },
    { id: "marble",   name: "TrdAsmr Mermer",     tag: "1.600 mermer", hint: ["marble","mermer"] },
    { id: "mekanik",  name: "TrdAsmr Mekanik",    tag: "gerçek deneyler", hint: ["mekanik","lab"] }
  ],
  "nexusboxlab-plus": [
    { id: "arena",  name: "Arena Plus",   tag: "20 platform", hint: ["arena"] },
    { id: "squeeze",name: "Sıkıştırma",   tag: "sıkış · çoğal", hint: ["squeeze","sikis"] },
    { id: "burst",  name: "Patlama",      tag: "platform patlaması", hint: ["burst","patla"] },
    { id: "split",  name: "İkiye Bölme",  tag: "top ikiye bölünür", hint: ["split","bolun"] }
  ],
  "nexusboxlab-studio": [
    { id: "studio", name: "Sanayi Stüdyo", tag: "107 ad", hint: ["studio"] },
    { id: "hook",   name: "Kanca Modu",    tag: "viral kanca", hint: ["hook","kanca"] },
    { id: "color",  name: "Renk Ele Geçir",tag: "duvar boyama", hint: ["color","renk"] },
    { id: "loop",   name: "Döngü",         tag: "sonsuz", hint: ["loop","dongu"] }
  ],
  "nexusboxlab-pro": [
    { id: "marble", name: "Mermer Motoru", tag: "133 ad", hint: ["marble","mermer"] },
    { id: "pixel",  name: "Piksel Mermer", tag: "1.024 mermer", hint: ["pixel","piksel"] },
    { id: "tide",   name: "Tide Cone",     tag: "şekil çizen mermer", hint: ["tide"] }
  ],
  "nexusboxlab-max": [
    { id: "mech",   name: "Mekanik Motor", tag: "129 ad", hint: ["mech","mekanik"] },
    { id: "inflate",name: "Şişme",         tag: "basınç", hint: ["inflate","sisme"] },
    { id: "crush",  name: "Ezme",          tag: "pres", hint: ["crush","ez"] }
  ],
  "forge-lab": [
    { id: "hydraulic", name: "Hidrolik Pres", tag: "ezme", hint: ["hydraulic","press","hidrolik"] },
    { id: "gear",      name: "Dişli Kırıcı",  tag: "dişli", hint: ["gear","disli"] },
    { id: "vtwin",     name: "V-Twin Motor", tag: "motor", hint: ["v-twin","vtwin"] },
    { id: "stamp",     name: "Damga Değirmeni", tag: "darbe", hint: ["stamp","damga"] },
    { id: "scissors",  name: "Dev Makas",     tag: "kesme", hint: ["scissors","makas"] },
    { id: "trip",      name: "Dev Tokmak",    tag: "darbe", hint: ["trip","tokmak"] },
    { id: "metronome", name: "Dev Metronom",  tag: "tempo", hint: ["metronome","metronom"] },
    { id: "guillotine",name: "Giyotin",       tag: "kesme", hint: ["guillotine","giyotin"] }
  ],
  "forge-lab-nexus": [
    { id: "triple",   name: "Üçlü Forge",   tag: "3'lü lab", hint: ["triple","uclu"] },
    { id: "timed",    name: "Timli Forge",  tag: "zamana karşı", hint: ["timed","tim"] },
    { id: "industrial",name: "Endüstriyel", tag: "ağır", hint: ["industrial","endustri"] }
  ],
  "forge-lab-triple": [
    { id: "three",  name: "Üçlü Lab",    tag: "3 platform", hint: ["three","triple"] },
    { id: "chain",  name: "Zincir",      tag: "zincirleme", hint: ["chain","zincir"] },
    { id: "relay",  name: "Bayrak",      tag: "sıralı", hint: ["relay","bayrak"] }
  ],
  "nexus-industrial": [
    { id: "console", name: "Konsol",      tag: "5'i 1 arada", hint: ["console","konsol"] },
    { id: "hook",    name: "Kanca Crush", tag: "viral kanca", hint: ["hook","kanca"] },
    { id: "takeover",name: "Color Takeover", tag: "duvar boyama", hint: ["takeover"] },
    { id: "growing", name: "Büyüyen Top", tag: "dev top", hint: ["growing","buyu"] },
    { id: "loop",    name: "Döngü",       tag: "sonsuz", hint: ["loop","dongu"] }
  ],
  "nexus-industrial-2": [
    { id: "console", name: "Konsol 2",    tag: "5'i 1 arada", hint: ["console","konsol"] },
    { id: "hook",    name: "Kanca Crush", tag: "viral kanca", hint: ["hook","kanca"] },
    { id: "takeover",name: "Color Takeover", tag: "duvar boyama", hint: ["takeover"] },
    { id: "growing", name: "Büyüyen Top", tag: "dev top", hint: ["growing","buyu"] },
    { id: "loop",    name: "Döngü",       tag: "sonsuz", hint: ["loop","dongu"] }
  ],
  "makine-lab": [
    { id: "trdasmr",  name: "Fizik Makine",   tag: "14 makine", hint: ["trdasmr"] },
    { id: "myai",     name: "Pixel Lab",      tag: "1.600 bilye", hint: ["pixel"] },
    { id: "split",    name: "Viral Take",     tag: "seed bulucu", hint: ["split"] },
    { id: "bim",      name: "Hook Studio",    tag: "hook crush", hint: ["bim"] },
    { id: "sim",      name: "Deney Lab",      tag: "4 deney", hint: ["sim"] }
  ],
  "physics-machine-lab": [
    { id: "machine", name: "Makine Fiziği", tag: "PBD v2", hint: ["machine"] },
    { id: "deney",   name: "Deneyler",      tag: "4 deney", hint: ["deney"] },
    { id: "palanga", name: "Palanga",       tag: "makara", hint: ["palanga"] },
    { id: "sekme",   name: "1001 Sekme",    tag: "sekme", hint: ["sekme"] }
  ],
  "crush-lab": [
    { id: "ezme",   name: "Ezme Presi",  tag: "52 ad", hint: ["ez"] },
    { id: "arena",  name: "Arena",       tag: "platform", hint: ["arena"] },
    { id: "patlat", name: "Patlat",      tag: "patlama", hint: ["patla","burst"] },
    { id: "şekil",  name: "Şekil Ezme",  tag: "12 şekil", hint: ["sekil","shape"] }
  ],
  "physics-lab-suite": [
    { id: "studio", name: "Stüdyo",     tag: "169 ad", hint: ["studio"] },
    { id: "split",  name: "Splitworks", tag: "iki motor", hint: ["split"] },
    { id: "arena",  name: "Arena",      tag: "20 şekil", hint: ["arena"] },
    { id: "seed",   name: "Seed Run",   tag: "deterministik", hint: ["seed"] }
  ],
  "simforge": [
    { id: "trdasmr", name: "Sim Forge", tag: "8 makine", hint: ["trdasmr"] },
    { id: "pixel",   name: "Pixel Me",  tag: "1.024", hint: ["pixel"] },
    { id: "viral",   name: "Viral Take",tag: "seed tarayıcı", hint: ["viral"] },
    { id: "loop",    name: "Döngü",     tag: "sonsuz", hint: ["loop"] }
  ]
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
