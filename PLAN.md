# PLAN — 10 konseptin çalışan örnekleri (GitHub Pages)

Durum: **FAZ 5 tamamlandı** (aşağıdaki tablo canlı).

## Fazlar ve hata önleme
| Faz | İş | Hata önleme kuralı |
|---|---|---|
| 0 | Keşif | Ortam/araç kontrolü: node 22, python 3.11+numpy+pillow+ffmpeg, gh admin erişimi |
| 1 | İskelet | Tek `index.html`, bağımlılık yok, CDN yok → ağ hatası imkânsız |
| 2 | Render motoru | Tüm videolar aynı ortak çekirdekten (`assets/render.js`): tek seed, deterministik; `render.html` parametreleri kod içinden okur → elle hata yok |
| 3 | 10 örnek | Her örnek aynı `ctx` sözleşmesini uygular; bir tanesi bozulsa diğerleri ve menü çalışmaya devam eder (izole hata) |
| 4 | Video üretimi | Her sahne önce 60 karelik testte doğrulanır (null/NaN/boş kare kontrolü), sonra kayda girer. Tek video hatası diğerlerini etkilemez |
| 5 | Yayın | gh-pages'e push + Pages API; her adım doğrulanır (HTTP 200 + boş olmayan gövde) |

## Kabul kriterleri
- 10 sahne hatasız çalışır, her biri tam ekran büyütülebilir.
- Her sahnede etiketli "hook karesi", süre rozeti ve ölçüm notu görünür.
- Video üretimi başarısız olursa sahneler etkilenmez (sahneler birincil kaynak).
- Pages URL'i HTTP 200 döner; tek giriş noktası `index.html`.
