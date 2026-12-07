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


## 0d. ⚠️ YAYIN HATASI (açık sorun)

- PR #22'den sonra main'e yapılan push'lar **hiç workflow çalıştırmıyor** (run oluşmuyor; #23–#27 denendi).
- İlk belirti `startup_failure` (run 47900573890, sha 9ecb6fd), sonrasında hiç run yok.
- Denenenler: action sürümleri güncellendi (v5/v6), `environment` + `concurrency` kaldırıldı, workflow yeniden adlandırıldı (`pages.yml`, name: pages).
- **Yapılamayan:** `gh api repos/.../actions/permissions` → 403 (token'da yetki yok), `gh workflow run` → 403.
- **Muhtemel sebep:** depo/hesap düzeyinde Actions kısıtı (Settings → Actions → General) veya Pages kaynak ayarı.
- **Kullanıcı adımı:** GitHub → depo → Settings → Actions → General → "Allow all actions and reusable workflows" + Save; sonra Actions sekmesi → "pages" → Run workflow.

### Bu ortamın kısıtları (tekrar denemeyin)
- Playwright/Chrome indirme: Google CDN kapalı → başarısız.
- `@sparticuz/chromium` npm'den geliyor ama `/tmp/chromium` **libnspr4.so** istiyor, apt kapalı, sudo yok → çalışmıyor.
- jsdom: Vite `type="module"` betiklerini çalıştırmıyor → oyun içi tıklama testi yapılamıyor.
- github.io'ya curl: TLS kapalı → canlı site doğrulanamıyor.

## 0c. OYUN AİLELERİ / KLASÖRLER (BUILD v16, 2026-12-07)

Aynı aileden **2+ oyun** artık menüde **tek klasör kartı** olarak görünüyor; içine girince varyantlar listeleniyor.

| klasör | sürüm | içindekiler |
|---|---|---|
| NexusBoxLab | 5 | nexusboxlab, -studio, -pro, -max, -plus |
| Forge Lab | 3 | forge-lab, -nexus, -triple |
| Nexus Industrial | 2 | nexus-industrial, -2 |
| Physics Machine Lab | 2 | physics-machine-lab, makine-lab |

Tek oyunlu aileler doğrudan kart: `crush-lab`, `physics-lab-suite`, `simforge`.
Menüde **7 kart** (15 oyun). `catalog.js`: `GROUPS` + `GAMES[].group`.

**Ayarlar/modlar hakkında ölçüm:** derlenmiş dosyalarda her oyunda mod/makine listesi + ayar etiketleri var (Crush Lab: 5 ayar etiketi, 52 ad; physics-lab-suite: 169 ad). Yani "hiç değiştirilmiyor" şikayeti büyük olasılıkla **eski önbellek** (v12 uygulama merkezi) veya **iframe içinde tıklama/dokunma** sorunu. Tarayıcı bu ortamda çalıştırılamadığı için tıklama testi yapılamadı.

## 0b. TÜM OYUNLAR YERLEŞTİ (BUILD v15, 2026-12-07)

15 zip Drive'dan indirildi (`ok*.zip`), **vite + vite-plugin-singlefile** ile tek dosyaya derlendi → `games/<id>/index.html`.

| id | ad | makine/desen | KB |
|---|---|---|---|
| crush-lab | Crush Lab | 52 ad · ayar paneli | 280 |
| physics-lab-suite | Physics Lab Suite | 169 ad (en zengin) | 519 |
| nexusboxlab | NexusBoxLab | 107 ad | 399 |
| nexusboxlab-plus | NexusBoxLab Plus | 88 ad · 20 arena | 355 |
| nexusboxlab-studio | NexusBoxLab Studio | 107 ad | 409 |
| nexusboxlab-pro | NexusBoxLab Pro | 133 ad · mermer motoru | 483 |
| nexusboxlab-max | NexusBoxLab Max | 129 ad · mekanik motor | 481 |
| forge-lab | Forge Lab | 50 ad | 436 |
| forge-lab-nexus | Forge Lab Nexus | 22 ad + timl | 441 |
| forge-lab-triple | Forge Lab Triple | 33 ad | 374 |
| nexus-industrial | Nexus Industrial | 48 ad | 391 |
| nexus-industrial-2 | Nexus Industrial 2 | 48 ad (eş) | 393 |
| makine-lab | Makine Lab | 16 ad TR | 420 |
| simforge | SimForge | 41 ad | 464 |
| physics-machine-lab | Physics Machine Lab | 5 modül · 7 stil | 338 |

**Kategoriler:** `ezme` (1) · `fizik` (14). Hepsi aynı aile → yeni tür (kule/bulmaca) sıfırdan yazılmalı.

**Tekrar grupları (silme adayları):**
- nexus-industrial ≡ nexus-industrial-2 (48 ad, aynı konsol)
- nexusboxlab ≈ nexusboxlab-studio (107 ad, aynı taban)
- physics-machine-lab ≈ makine-lab (aynı 5 modül, TR/EN)
- forge-lab / forge-lab-nexus / forge-lab-triple (3 varyant)

### Öğrenilen kısıtlar
- **Tarayıcı yok:** Playwright indirmesi ve `/tmp/chromium` (libnspr4 eksik, apt kapalı) başarısız → oyunlar **görsel olarak doğrulanamıyor**; doğrulama derleme + HTTP 200 + kaynak envanteri ile yapılıyor.
- Chrome/Chromium ikilisi için `npm i @sparticuz/chromium` çalışıyor ama sistem kütüphaneleri eksik.

## 1. Geçmiş (arşiv notu — kod silindi)
- v1–v10: uygulama merkezi + 10 makineli ezme motoru (kullanıcı "çöp" buldu).
- v11: Kristal (diamond-roller-mill) sıfırdan motor + çizim — ölçüm: 2 → 516 taş, 3.9 sn'de halka kırılıyor.
- v12: service worker önbellek düzeltmesi.
- **v13: hepsi silindi** (kullanıcı talebi). Git geçmişinde duruyor.
