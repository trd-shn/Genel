# HANDOFF — Kodla Render projesi devir teslim dosyası

> **Amaç:** Bu sohbet bozulsa bile başka bir sohbette / başka bir yapay zekâyla kesintisiz devam edebilmek.
> **Son güncelleme:** 2026-12-06 · **Durum:** PWA tamamlandı, Pages deploy başarılı, TLS doğrulaması bekliyor.

---

## 0. YÖN DEĞİŞİKLİĞİ (en güncel — 2026-12-06, öğleden sonra)
Site artık **"Uygulama Merkezi"**: mobil uygulama emülatörü gibi çalışan tek kabuk, içinde buton buton araçlar.
- `index.html` = kabuk (ana ekran + uygulama ekranı). Yeni araç: `window.APPS.push({id,name,tag,icon,ready,init})`.
- Şu an **sadece "Sarkaç"** aracı var (30 sarkaç, T=2π√(L/g), dokununca bırakır, 7,2 sn).
- Eski 10 sahnelik galeri **silinmedi, arşivlendi**: `arsiv/galeri-eski.html`, `arsiv/test-eski.html` (asset yolları `../` olarak düzeltildi). Sahneler `assets/`, videolar `videos/` olarak duruyor.
- Manifest/sw "Uygulama Merkezi"ne göre güncellendi (cache: `merkez-v2`).

## 0b. EZME MOTORU (parça 1 — tamam)
- **Dosyalar:** `apps/ezme-engine.js` (fizik, deterministik) · `apps/ezme.js` (çizim + kabuk kaydı) · `tools/test-ezme.js` (14 test)
- **Şu an:** 1 makine (hareketli pres bloğu) + 1 arena (daire) + top-top çarpışması (sort-and-sweep) + ezilince çoğalma + parçacık + HUD.
- **Test:** `node tools/test-ezme.js` → **14/14 geçiyor**. Kritik bulgu: grid çarpışması üst üste binen toplarda başarısızdı → **sort-and-sweep**'e geçildi (min mesafe 0,98, 10 sn sim 102 ms).
- **Ayarlar (`P`):** gravity 1500, restitution 0.58, ballR 9, startBalls 26, spawnPerCrush 3, maxBalls 620, pressSpeed 0.5, crushChance 0.045, growRate 1.0
- **Kritik kabuk sırası:** `window.APPS` tanımı araç scriptlerinden ÖNCE gelir (yoksa araç kaydı kaybolur). Doğrulama: `node tools/test-shell.js` (18 test).
- **Kabuk sözleşmesi:** `init(container) -> {loop, start, pause, resume, reset, destroy}`; kayıt `window.APPS.push({...,ready:true,init})`
- **Sıradaki parçalar:** (2) ayar paneli, (3) makine/arena/efekt çeşitleri, (4) ses, (5) video kaydı (ekran kaydı+MediaRecorder), (6) galeri/kaydetme.

## 0c. KURULU PWA'YI GÜNCELLEME (önemli operasyonel not)
Kurulu uygulama (ana ekrana eklenmiş / standalone) **eski `start_url` HTML'ini önbellekten** açabiliyor; yeni dağıtım otomatik gelmiyor.
- **Düzeltmeler:** sw v6 → HTML istekleri her zaman ağdan (network-first); `window.BUILD` sürüm rozeti ekranda görünür (sol alt).
- **Kullanıcı adımı:** Chrome → adres çubuğunda `chrome://serviceworker-internals` → "Unregister" VEYA kurulu uygulamayı kaldırıp siteden yeniden kur. Sonrasında sağ üstteki ⟳ yeterli olacak.
- Animasyonlu ekran görüntüsü "4 boş yuva" gösteriyorsa muhtemelen **eski HTML** çalışıyor; sürüm rozetine bak (v6 olmalı).

## 0d. ÇOK MAKİNELİ MOTOR (parça 2a — tamam)
- **`apps/ezme-machines.js`**: 6 makine, her biri SDF (imzalı mesafe) döndürür: `c-press, quad-smash, big-press, twin-sticks, revolver, hook-crush`. NexusBoxLab'ın 14 makinesinin mekaniği incelendi (listesi HANDOFF'ta); bunlar aynı mantıkla **kendi kodumuzla** yazıldı.
- **Motor sözleşmesi:** `create({w,h,seed,machine})`; `setMachine(id)`, `machineState()`, `pads()`. Ezme kuralı: parça kapanıyorsa (down) ve SDF teması varsa top ezilir (top başına vuruş başına 1 kez).
- **Test:** `node tools/test-ezme.js` → **32/32** (6 makine × ezme/büyüme/NaN-kaçış + fizik/determinizm/performans).
- **Arayüz:** uygulama içinde üstte makine seçici çubuk; seçince motor sıfırdan kurulur.
- **BUILD v7** (sürüm rozetinde görünür).

## 0e. GÖRSEL MOTOR v2 — NEON / SIFIR YERÇEKİMİ (BUILD v8)
**Kök sorun (kullanıcı haklıydı):** v1'de yerçekimi 1500 vardı → toplar dipte yığılıyordu, pres boş yere iniyordu, ezilme görünmüyordu.
**Referanstan çıkarılan gerçek davranış** (nexus-showcase görseli): toplar arena halkasının HER YERİNE dağılır, makine MERKEZDE çalışır, top ezilince yassılıp patlar, canlı neon renkler, siyah zemin, ince beyaz halka, gri makine, arkada bulanık dev top.
**Değişenler:** `gravity 0`; `rest` 0.92/duvar 0.94; `crushPen 0.20`; yassılma (`squash/sqx/sqy`) + `finishCrush` kopya fırlatma; `events` dizisi (ses/efekt için); merkez yakını filtresi (performans); `maxBalls 60`; `growRate 2.2`; `pressSpeed 0.34`; C-Press artık iki **C yayı** (arc SDF).
**GÖRSEL DOĞRULAMA (kritik yeni araç):** `node tools/preview.js <makine> <sn> <png>` → @napi-rs/canvas ile uygulamayı Node'da çalıştırır, gerçek kare üretir. Ben bu PNG'yi görebiliyorum. Bu olmadan bir daha yayın yok.
**Video izleme:** `python3 tools/frames.py <video> --n 9` → kare çıkarır (Drive'daki kaydı görmek için).

## 0f. SIKIŞMA FİZİĞİ + GÖRSEL ONAY (BUILD v9)
**Kullanıcı şikâyeti:** "makinenin içinden geçiyor, sıkışmadan patlıyor". Doğruydu.
**Ölçülen gerçek hatalar ve çözümleri:**
1. **Makine parçaları arena duvarının dışına taşıyordu** → top duvar+pres arasında sıkışıp içeride kalıyordu. Tüm makineler arena içine alındı (`taşma < 1.5px` ölçülüyor).
2. **Yanlış sınır kutusu elemesi** (`partBounds` hatalı) → top kontrol edilmeden geçiyordu. Eleme kaldırıldı.
3. **Kopyalar presin yüzeyinde doğuyordu** → doğdukları yerde `resolveMachine` uygulanıyor, yüzeyin dışına doğuyor.
4. **Ezilme yassılması makinenin altında kalıyordu** → `fx` listesi eklendi, ezilen top fizikten **anında** çıkıyor, yassılma presin ÜSTÜNE çiziliyor.
5. **Ezme kuralı** (tek ve net): makine kapanırken (`kRate>0.005` veya `alwaysOn`/`down`) ve top kapanan parçanın yüzeyine `r*0.95` içine girdiyse **ezilir**; aksi hâlde sadece itilir.
6. **Top-top itişi makinenin içine sokabiliyordu** → çarpışmadan sonra `resolveMachine` + duvar yeniden uygulanıyor.
7. **Girdap (swirl/spin)** eklendi: toplar sürekli merkezden akar (referanstaki gibi); arena dolar (`maxBalls 190`, `growRate 4.5`).
**Araçlar (kalıcı):**
- `node tools/preview.js <makine> <sn> <png>` — tek kare
- `node tools/filmstrip.js <makine> <sn> <png>` — 6 kareli film şeridi (HAREKET doğrulaması; tek kare yeterli değil)
- `node tools/test-ezme.js` → **44/44** (fizik, sızıntı, gerçek sıkışma, performans, 6 makine)
**Kural:** görsel onay (film şeridi) olmadan yayın yok.

## 0h. KRİSTAL — SIFIRDAN YENİ MOTOR (BUILD v11, 2026-12-06)

**Neden:** Kullanıcı v10'u "tamamen çöp" buldu → motor sıfırdan yazıldı. Referans: `google_drive/diamond-roller-mill_seed39162_1080x1920.mp4` (7.45 sn, 1080×1920, 60fps).

**Dosyalar (tek gerçek kaynak):**
- `apps/kristal-engine.js` — fizik motoru, deterministik (`create({w,h,seed})`).
- `apps/kristal.js` — çizim + kabuk kaydı (`id: "ezme"`, ad "Kristal").
- `apps/kristal-engine.js` + `apps/kristal.js` `index.html`'de yükleniyor; eski `ezme-*.js` **`arsiv/v2-cember/`** altında (silinmedi).

**Motor (ölçülen, seed 39162, 405×720):**
| Özellik | Değer |
|---|---|
| Başlangıç taşı | 2 |
| Halka kırılma | **~3.9 sn / ~516 taş** |
| Ölçüm eğrisi | 0.5s:4 · 1s:15 · 2s:74 · 3s:223 · 4s:516 → **kırılma** |
| Halka sonrası | taşlar ekrana saçılır (ekran kenarında seker, 0 taş dışarı kaçar) |
| Döngü | kırılmadan **3.2 sn** sonra yeni tur otomatik başlar |
| Taş | 5–6 kenarlı çokgen kristal, 5 renk (348/14/38/50/28), `stoneR .036` (≈6 px) |
| Silindir | 2 dişli silindir, `rollerR .295`, `rollerX .300`, `rollerY .400`, 9 diş |

**Akış kuralı (kritik):** taşlar halka içinde **boğaza doğru** çekilir (`feed 620`, `swirl 190`); boğaz bandında (`inThroatX && inThroatY`) silindir gövdeleri **itmez** → taş dişlilerin arasına girer → `crushHold .006` saniye temasta kalınca ezilir ve `splitInto` kadar çocuk **yukarı** fırlar (`born = t+0.30` koruması).

**Görünüm:** siyah-kahve zemin, perçinli metal halka (`conicGradient`), 9 dişli turuncu göbekli silindirler, **Λ huni + turuncu-siyah tehlike şeritleri**, taşların altında kalan **dev sayaç**, üstte "Silindir **1.100** taşı parçalayabilir mi?" metni (ekrana sığdırılır).

**Test:** `node tools/test-kristal.js` → kontak sayfası `output/kristal-kontak.png` + `output/kristal-son.jpg`. `node tools/test-shell.js` → 18/18.

**Ayarlar paneli (`⚙`):** her ezilmede 2/3/4 · taş boyutu · yerçekimi · silindir hızı · zıplama · Sıfırla / Kapat.

---

## 0g. SPLITWORKS ÖZELLİK SETİ + SICAK PALET (BUILD v10)
**Splitworks incelendi** (kapalı kaynak, oyunlar alınamaz; motor lisansı $129). Ama özellik listesi ve kurallar açık yazılmış → **aynı özellik seti kendi motorumuzda** kuruldu.
**Görsel:** referans = perçinli **metal çember**, **sıcak palet** (sarı/turuncu/kırmızı/krem), derin siyah zemin + sıcak vinyet. Neon soğuk palet bırakıldı. Toplar artık **çemberin İÇİNDE** kalır (`playR() = arena.r * (1 - RING_W)`, çizimle aynı sabit).
**10 makine:** c-press, quad-smash, big-press, twin-sticks, revolver, hook-crush, **guillotine, scissors, metronome, gear-crusher** (son 4'ü yeni).
**AYAR PANELİ (parça 2 tamam):** ⚙ düğmesi → her ezilmede 2/3/4 top · top boyutu (3-14px) · yerçekimi (0-1250) · zıplama · makine hızı · top stili (parlak/düz/neon) · top sayısı · sıfırla/kapat.
**Kritik hata yakalandı:** panel motor oluşmadan kuruluyordu (`eng` null) → tarayıcıda patlardı; `newEngine()` sonrasına alındı. Bu hata **test sayesinde** bulundu.
**Testler:** `test-ezme.js` **64/64** · `test-panel.js` **12/12** (yeni) · `test-shell.js` 19/19.
**Görsel onay:** `output/tum-makineler.png` (10 makine kontak sayfası), `output/serit-*.png` (film şeritleri).

## 1. Proje tek cümlede
Genel kitleye yönelik, **kodla render edilen** (yüzsüz, konuşmasız, döngülenebilir) viral kısa video konseptlerini **araştırma → sıralama → çalışan örnek → dağıtım** zinciriyle üretmek.

## 2. Depo ve yayın
| | |
|---|---|
| Depo | `github.com/trd-shn/Genel` (public, admin erişimli) |
| Yayın | GitHub Pages, `build_type=workflow` |
| Adres | `https://trd-shn.github.io/Genel/` |
| Deploy akışı | `.github/workflows/pages.yml` (push → main → deploy-pages) |
| Son deploy | PR #3 sonrası **success** (run 47643209826) |

## 3. Dosya haritası
```
index.html            galeri (giriş noktası) — 10 kart, CANLI/VİDEO/SABİT modları
test.html             tarayıcıda kendi kendini test (gerçek canvas)
render.html           tek sahne tam ekran; ?render=1 ile kare-kare API (window.__drawFrame)
manifest.json         PWA manifest (tr, standalone, shortcuts)
sw.js                 service worker — ağ-önce + önbellek, çevrimdışı çalışır
icons/                192, 512, apple-touch-icon
assets/engine.js      ortak çekirdek: seed, ease, etiket, vignette
assets/scenes-a.js    1–5  (kacis, fraktal, ritim, veri, kaos)
assets/scenes-b.js    6–10 (phyllo, yikim, olcek, akis, sdf)
videos/*.mp4          10 sahnenin 6 sn / 1080×1920 örnekleri
covers/*.jpg          kapak kareleri
tools/render.py       mp4 üretici (numpy+pillow+ffmpeg); sahne başına try/except
tools/check-scenes.js node ile 10/10 duman testi (mock canvas)
tools/extract_shader.py  Mandelbrot + SDF matematiği (Python)
.github/workflows/pages.yml  Pages deploy
arastirma-viral-kod-icerik-2026.md (+ -sesli.mp3, ses/ bölümleri)
PLAN.md               faz planı ve hata önleme kuralları
```

## 4. İçerik sıralaması (ölçümlere dayalı) — ARŞİV/REFERANS
| # | Konsept | Gerekçe (kanıt) |
|---|---|---|
| 1 | Kaçış simülasyonu | açık döngü + döngü + konuşmasız [B] |
| 2 | Fraktal zoom | TikTok'ta 10,1M/2,5M beğeni, seri olmuş [C] |
| 3 | Ritmik çarpışma | en yüksek yorum/duet potansiyeli [B] |
| 4 | Bar chart race | kaydetme oranı yüksek referans [B] |
| 5 | Kaos / sarkaç | beklenti ihlali = paylaşım [B] |
| 6 | Phyllotaxis | animasyon beğeni oranı %8,4 [A] |
| 7 | Yıkım | ilerleme-çubuğu etkisi [B] |
| 8 | Ölçek şoku | kavrayış anı, ekran görüntüsü [C] |
| 9 | Akış alanı | tavan 279K–433K [C] |
| 10 | SDF | viral sinyal yok, estetik [C] |

Anahtar ölçümler: yüzsüz video +%70 medyan izlenme; <40 karakter konuşma 123K vs 300+ karakter 68K; animasyon beğeni %8,4; AI etiketi −%32 etkileşim; ilk 3 sn'de %40–70 kayıp.

## 5. Kronoloji (bu oturumda yapılanlar)
1. Yazılı + sesli araştırma dokümanı (ilk taslak, sezgisel).
2. Derin araştırma: Revid, Metricool, Content Labs, viral.app, BTK, Hyperiser → veriye dayalı 10'lu sıralama.
3. Sesli sürüm üretildi; erkek ses → **sonra kadın ses (İstanbul Türkçesi)** ile yenilendi.
4. `PLAN.md`: 6 faz + hata önleme kuralları.
5. 10 sahne modüler olarak kodlandı; galeri, render, test sayfaları.
6. `tools/render.py` ile 10 mp4 üretildi (10/10 başarı).
7. Pages: build_type=workflow olduğu için 404 → `pages.yml` eklendi → deploy success.
8. PWA: manifest + sw + ikonlar + kurulum düğmesi → PR #3 merge.

## 6. Doğrulama komutları
```bash
node tools/check-scenes.js        # 10/10 sahne geçmeli
python3 tools/render.py <id>      # tek sahne mp4 (id: kacis, fraktal, ...)
python3 -m http.server 8000       # yerel önizleme
```
Bilinen: `fraktal` sahnesi yavaş (~13 dk tam set); `SCALE` sözlüğünde çözünürlüğü 0.62'ye düşürülmüş.

## 7. Açık konular / bekleyenler
- [ ] **TLS**: `trd-shn.github.io` adresine bu sandbox'tan TLS el sıkışması yapılamıyor (SSL_ERROR_SYSCALL, IPv4/IPv6). Deploy başarılı; sorun büyük olasılıkla sandbox ağı veya sertifika yayılımı. Kullanıcı tarayıcıdan teyit etmeli.
- [ ] Manifest'in canlıda doğrulanması (`/manifest.json`, `/sw.js` HTTP 200).
- [ ] "Uygulamayı indir" düğmesinin Chrome/Safari'de testi.
- [x] Ana ekran 4 yuva (sarkaç kaldırıldı)
- [x] Ezme motoru parça 1 + 14 test
- [x] Kabuk: uygulamalar görünür + ⟳ yenile (uygulama içi) + güncelle (ana ekran)
- [x] Ezme parça 2: ayar paneli (⚙) — 12/12 test (top sayısı, pres hızı, arena boyu)
- [ ] Ezme parça 3: makine çeşitleri, arena şekilleri, efekt/ses
- [ ] Ezme parça 4: video kaydı (MediaRecorder) + genel ayarlar
- [ ] Kalan 3 yuvaya yeni araçlar (kullanıcı söyleyecek)
- [ ] (Eski plan, beklemede) 2–3 konsept → uzun (15–30 sn) + sesli/ses efektli videolar.
- [ ] Ses: tüm yeni anlatımlar **voice-01 (kadın, tr-TR)** ile.

## 8. Çalışma kuralları (kullanıcının talepleri)
1. Kurulum gerektiren işlerde **önce bildir**, kullanıcının yapacağı adımları söyle.
2. Sorun çıkarsa **en fazla 2 deneme**, sonra dur ve bildir.
3. Üretim dışı araç/render kararlarını **kendin verme, sor**.
4. **Kısa yaz**, ayrıntıyı **sesli** ver.
5. Bağlamı zorlayan işi **bölerek** bitir.
6. Bekleyen işleri **her mesajda ekrana yaz** (sesli söyleme).
7. Her iş bitiminde **GitHub'a kaydet** (bu dosya güncel tutulmalı).

## 9. Yeni oturumda ilk mesaj şablonu
> "Genel reposunda HANDOFF.md ve PLAN.md'yi oku. Kurallar HANDOFF bölüm 8'de. Bekleyen işler bölüm 7'de. Sıradaki iş: <X>."
