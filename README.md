# Kodla Render · 10 Viral Konsept (canlı örnekler)

Her konseptin **çalışan** örneği: [GitHub Pages →](./)

| # | Sahne | Süre | Tür |
|---|---|---|---|
| 1 | Kaçış Simülasyonu | 18 sn | canlı kod |
| 2 | Sonsuz Fraktal Zoom | 30 sn | canlı kod + shader |
| 3 | Ritmik Çarpışma | 22 sn | canlı kod |
| 4 | Veri Yarışı | 24 sn | canlı kod |
| 5 | Kaos / Çift Sarkaç | 20 sn | canlı kod |
| 6 | Doğanın Matematiği | 16 sn | canlı kod |
| 7 | Yıkım | 15 sn | canlı kod |
| 8 | Ölçek Şoku | 22 sn | canlı kod |
| 9 | Akış Alanı | 20 sn | canlı kod |
| 10 | SDF | 14 sn | canlı kod + shader |

## Durum / devam
- **Devir teslim:** [HANDOFF.md](HANDOFF.md) — tüm kararlar, kronoloji, bekleyen işler, yeni oturum şablonu
- **PWA:** manifest + sw + kurulum düğmesi (Chrome/Edge "Uygulamayı indir", iOS "Ana Ekrana Ekle")

## Dosya yapısı
- `index.html` — galeri (giriş noktası)
- `assets/engine.js` — ortak yardımcılar (seed, ease, etiket)
- `assets/scenes-a.js` — 1–5 · `assets/scenes-b.js` — 6–10 (izole modüller)
- `render.html` — tek sahne, tam ekran veya kare-kare render modu
- `test.html` — tarayıcıda kendi kendini test etme
- `tools/render.py` — sahnelerin mp4 örnekleri (1080×1920)
- `tools/check-scenes.js` — `node tools/check-scenes.js` ile duman testi
- `manifest.json`, `sw.js`, `icons/` — PWA
- `arastirma-viral-kod-icerik-2026.md` — sıralamanın dayandığı ölçümler

## Doğrulama (3 katman)
1. `node tools/check-scenes.js` → 10/10 sahne (mock canvas)
2. `test.html` → tarayıcıda gerçek canvas
3. `python3 tools/render.py` → mp4 üretimi, her sahne kendi hata bloğunda

Sahneler birincil kaynaktır: video üretimi başarısız olsa bile galeri çalışır.
