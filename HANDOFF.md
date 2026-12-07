# HANDOFF — Oyun Merkezi (eski: Kodla Render)

> **Son güncelleme:** 2026-12-06 · **Durum:** v13 — eski oyun silindi, oyun kataloğu altyapısı kuruldu, oyunlar bekleniyor.

---

## 0. YÖN (en güncel — BUILD v13)

**Karar:** Eski "Uygulama Merkezi" ve içindeki tek oyun (Kristal / ezme simülasyonu) **tamamen silindi**.
Yerine **Oyun Merkezi** kuruldu: kategori başlıkları + kart ızgarası + menü içinde tam ekran oynatıcı.

Kullanıcının elinde **5–15 oyun** var (karışık kategoriler). Drive'dan ZIP'ler gelecek; aynı kategoridekiler bir araya toplanacak.

### Yapı
```
index.html          menü kabuğu (kategori başlıkları, arama, iframe oynatıcı)
catalog.js          OYUN KATALOĞU — tek kaynak (CATS + GAMES)
games/<id>/index.html   her oyun kendi klasöründe, tek dosya, harici bağımlılık yok
games/_sablon/      yeni oyun şablonu (kopyala, düzenle)
tools/test-oyun.js  katalog + menü kontak testi
sw.js               çevrimdışı önbellek (oyun-v1)
```

### Yeni oyun ekleme (2 adım)
1. `games/<id>/index.html` oluştur (şablonu kopyala).
2. `catalog.js` içindeki `GAMES`'e bir satır ekle:
   `{ id:"<id>", name:"Ad", cat:"ezme", tag:"kısa etiket", color:"#2a2a44", icon:"🎮" }`

### Kabuk kuralları (oyun yazarken uyulacak)
- Oyun **tek dosya** olmalı: `games/<id>/index.html`, dış CDN/harici dosya yok (çevrimdışı çalışsın).
- Tam ekran canvas; `viewport-fit=cover`; alt/üst güvenli alan `env(safe-area-inset-*)` ile korunur.
- Oyun, kabuğun üst barına **girmemeli** (üstte ~56 px boşluk bırak).
- İsteğe bağlı: `parent.postMessage({type:"gameover", score:N}, "*")`.
- `localStorage` anahtarları `oyun:<id>:` önekiyle.

### Kategoriler (CATS)
`ezme` (Ezme & Kırma) · `fizik` (Fizik & Denge) · `kule` (Kule & Yığma) · `dikkat` (Dikkat & Refleks) · `bulmaca` (Bulmaca & Zekâ) · `diger`

### Test / yayın
- `node tools/test-oyun.js` → 11 kontrol + `output/oyun-merkezi.png` önizleme
- Yayın: `https://trd-shn.github.io/Genel/` · BUILD **v13** · sw cache **oyun-v1**
- Tarayıcıda eski sürüm takılıysa: sağ üst **⟳** (önbellek + sw temizler, sayfayı tazeler)

---

## 1. Geçmiş (arşiv notu — kod silindi)
- v1–v10: uygulama merkezi + 10 makineli ezme motoru (kullanıcı "çöp" buldu).
- v11: Kristal (diamond-roller-mill) sıfırdan motor + çizim — ölçüm: 2 → 516 taş, 3.9 sn'de halka kırılıyor.
- v12: service worker önbellek düzeltmesi.
- **v13: hepsi silindi** (kullanıcı talebi). Git geçmişinde duruyor.
