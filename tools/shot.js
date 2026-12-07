/* tools/shot.js — derlenmiş oyunları GERÇEK tarayıcıda açar, kare alır, konsol hatalarını toplar.
   Kullanım: node tools/shot.js <html-yolu> <çıktı.png> [bekleme_ms] [tıkla]
   Örnek:    node tools/shot.js /tmp/games/z8/dist/index.html /tmp/s8.png 2500
*/
const puppeteer = require("puppeteer-core");
const CHROME = "/tmp/chromium";
const fs = require("fs");
const path = require("path");

(async () => {
  const file = process.argv[2];
  const out = process.argv[3] || "output/shot.png";
  const wait = parseInt(process.argv[4] || "2500", 10);
  const doClick = process.argv[5] === "tikla";

  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage",
           "--allow-file-access-from-files", "--autoplay-policy=no-user-gesture-required"]
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });

  const logs = [], errs = [];
  page.on("console", m => { if (m.type() === "error") errs.push(m.text().slice(0, 200)); else logs.push(m.text().slice(0, 120)); });
  page.on("pageerror", e => errs.push("PAGEERROR: " + String(e).slice(0, 220)));

  await page.goto("file://" + path.resolve(file), { waitUntil: "networkidle2", timeout: 30000 })
    .catch(e => errs.push("GOTO: " + e.message.slice(0, 120)));
  await new Promise(r => setTimeout(r, wait));

  if (doClick) {
    await page.mouse.click(195, 500).catch(() => {});
    await new Promise(r => setTimeout(r, 1200));
  }

  // ekranda ne var: metin + canvas
  const info = await page.evaluate(() => {
    const txt = (document.body.innerText || "").replace(/\s+/g, " ").trim().slice(0, 400);
    const canv = Array.from(document.querySelectorAll("canvas")).map(c => c.width + "x" + c.height);
    const btns = Array.from(document.querySelectorAll("button")).map(b => (b.innerText || "").trim()).filter(Boolean).slice(0, 20);
    return { txt, canv, btns, h: document.body.scrollHeight };
  }).catch(() => ({ txt: "", canv: [], btns: [], h: 0 }));

  fs.mkdirSync(path.dirname(out), { recursive: true });
  await page.screenshot({ path: out });
  await browser.close();

  console.log("KARE:", out);
  console.log("METİN:", info.txt || "(boş)");
  console.log("CANVAS:", info.canv.join(",") || "yok", "| yükseklik:", info.h);
  console.log("DÜĞMELER:", info.btns.join(" · ") || "yok");
  console.log("HATA:", errs.length ? "\n  - " + errs.slice(0, 5).join("\n  - ") : "yok");
})();
