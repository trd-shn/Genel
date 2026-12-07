/* TrdAsmr — modül denetimi (v26)
   Oyunun kendi içindeki modül/makine/sekme satırlarını bulur.
   Kabuktan gelen ayara göre bir modülü GİZLER veya SIRASINI değiştirir.
   Oyun dosyasına dokunmaz, sadece görünür satırı düzenler. */
(function () {
  if (window.__trdMods) return;
  window.__trdMods = 1;

  var POST = function (m) { try { parent.postMessage(m, "*"); } catch (e) {} };
  var cfg = {};                 // { "satır-imzası": { order: [etiket...], hidden: [etiket...] } }
  var rows = [];                // { sig, el, items:[{label, el}] }

  function txt(el) { return (el.textContent || "").replace(/\s+/g, " ").trim(); }
  function box(el) { try { return el.getBoundingClientRect(); } catch (e) { return { width: 0, height: 0, top: 0 }; } }
  function sigOf(labels) { return labels.join("|").slice(0, 160); }

  /* ---- modül satırlarını bul ---- */
  function scanTextOnly() {
    var best = null, bestN = 0;
    var cands = document.querySelectorAll("div,nav,ul");
    for (var i = 0; i < cands.length; i++) {
      var el = cands[i];
      if (el.closest && el.closest("#trdasmr-sayac")) continue;
      var kids = el.children;
      if (!kids || kids.length < 2 || kids.length > 26) continue;
      var items = [], ok = true;
      for (var j = 0; j < kids.length; j++) {
        var k = kids[j];
        var t = txt(k);
        if (!t || t.length > 24) { ok = false; break; }
        if (k.children.length > 4) { ok = false; break; }
        var b = box(k);
        if (b.width < 14 || b.height < 10) { ok = false; break; }
        items.push({ label: t, el: k });
      }
      if (!ok || items.length < 3) continue;
      var uniq = new Set(items.map(function (x) { return x.label; }));
      if (uniq.size < 3) continue;
      if (items.length > bestN) { bestN = items.length; best = { el: el, items: items }; }
    }
    return best;
  }

  function scan() {
    rows = [];
    var seen = new Set();

    // 1) buton satırları (sekme/makine şeritleri)
    var cands = document.querySelectorAll("div,nav,ul,[role='tablist']");
    for (var i = 0; i < cands.length; i++) {
      var el = cands[i];
      if (el.closest && el.closest("#trdasmr-sayac")) continue;
      var kids = el.children;
      if (!kids || kids.length < 2 || kids.length > 24) continue;
      var items = [], ok = true;
      for (var j = 0; j < kids.length; j++) {
        var k = kids[j];
        var isBtn = k.tagName === "BUTTON" || (k.querySelector && k.querySelector("button,span"));
        if (!isBtn) { ok = false; break; }
        var t = txt(k);
        if (!t || t.length > 22) { ok = false; break; }
        var b = box(k);
        if (b.width < 12 || b.height < 10) { ok = false; break; }
        items.push({ label: t, el: k });
      }
      if (!ok || items.length < 2) continue;
      var uniq = new Set(items.map(function (x) { return x.label; }));
      if (uniq.size < 2) continue;
      var sig = sigOf(items.map(function (x) { return x.label; }));
      if (seen.has(sig)) continue;
      seen.add(sig);
      rows.push({ sig: sig, el: el, items: items });
    }

    // 2) metin satırı (ürün listesi: SPLIT / HAMMER / PRESS ...)
    var t2 = scanTextOnly();
    if (t2) {
      var sig2 = sigOf(t2.items.map(function (x) { return x.label; }));
      if (!seen.has(sig2)) rows.unshift({ sig: sig2, el: t2.el, items: t2.items });
    }
    numberize(rows);
    return rows;
  }

  /* satırın üstüne küçük grup başlığı koy (Kalıcı: kabuktan gelen adlar) */
  var ROWLABELS = {};
  function paintRowLabel(r, idx) {
    if (!r.el) return;
    var lab = ROWLABELS[String(idx)];
    var old = r.el.querySelector(':scope > [data-trdasmr-rowlab]');
    if (!lab) { if (old) old.remove(); return; }
    if (old) { if (old.textContent === lab) return; old.remove(); }
    var d = document.createElement("div");
    d.setAttribute("data-trdasmr-rowlab", "1");
    d.textContent = lab;
    d.style.cssText = "width:100%;flex-basis:100%;font:800 9px ui-sans-serif;letter-spacing:.06em;" +
      "text-transform:uppercase;color:#7ef0ff;opacity:.85;margin:2px 0 -2px 2px;pointer-events:none";
    try { r.el.style.flexWrap = "wrap"; r.el.insertBefore(d, r.el.firstChild); } catch (e) {}
  }

  /* her öğenin sol üstüne numara bas */
  function numberize(list) {
    list.forEach(function (r, ri) {
      paintRowLabel(r, ri);
      r.items.forEach(function (it, idx) {
        var host = it.el;
        if (!host) return;
        var old = host.querySelector(':scope > [data-trdasmr-no]');
        if (old && old.parentElement === host) return;
        var n = document.createElement("span");
        n.setAttribute("data-trdasmr-no", "1");
        n.textContent = String(idx + 1);
        n.style.cssText = "position:absolute;top:-4px;left:-4px;z-index:9;min-width:13px;height:13px;" +
          "border-radius:4px;background:#ff8a3d;color:#150a02;font:800 8.5px/13px ui-monospace,monospace;" +
          "text-align:center;pointer-events:none";
        try {
          var pos = getComputedStyle(host).position;
          if (pos === "static") host.style.position = "relative";
        } catch (e) {}
        host.appendChild(n);
      });
    });
  }

  function clearNumbers() {
    var all = document.querySelectorAll("[data-trdasmr-no]");
    for (var i = 0; i < all.length; i++) if (all[i].parentElement) all[i].parentElement.removeChild(all[i]);
  }

  /* ---- ayarı uygula: gizle + sırala ---- */
  function apply() {
    rows.forEach(function (r) {
      var c = cfg[r.sig];
      var hidden = (c && c.hidden) || [];
      var order = (c && c.order) || [];
      // gizle / göster
      r.items.forEach(function (it) {
        it.el.style.display = hidden.indexOf(it.label) >= 0 ? "none" : "";
      });
      // sırala
      if (order.length) {
        var map = {};
        r.items.forEach(function (it) { map[it.label] = it.el; });
        order.forEach(function (lbl) { if (map[lbl]) r.el.appendChild(map[lbl]); });
        r.items.forEach(function (it) { if (order.indexOf(it.label) < 0) r.el.appendChild(it.el); });
      }
    });
    clearNumbers();
    numberize(rows);
    onResize();
  }
  function onResize() { try { window.dispatchEvent(new Event("resize")); } catch (e) {} }

  function publish() {
    POST({
      trdasmr: "modules",
      rows: rows.map(function (r, i) {
        var c = cfg[r.sig] || {};
        return {
          i: i,
          sig: r.sig,
          items: r.items.map(function (it, idx) {
            return { no: idx + 1, label: it.label, hidden: ((c.hidden) || []).indexOf(it.label) >= 0 };
          })
        };
      })
    });
  }

  function refresh() { scan(); apply(); publish(); }

  /* ---- mesajlar ---- */
  window.addEventListener("message", function (ev) {
    var d = ev.data || {};
    if (!d || !d.trdasmr) return;
    if (d.trdasmr === "rowLabels") {
      ROWLABELS = d.labels || {};
      rows.forEach(function (r, i) { paintRowLabel(r, i); });
      return;
    }
    if (d.trdasmr === "modsConfig") {
      cfg = d.cfg || {};
      refresh();
    } else if (d.trdasmr === "modsRefresh") {
      refresh();
    } else if (d.trdasmr === "clickLabel") {
      // HARİTA'dan gelen tıklama: etiketi birebir eşleşen öğeyi bul ve tıkla
      var want = String(d.label || "").trim().toLowerCase();
      if (!want) return;
      var found = null;
      // 1) bilinen satırlar
      for (var a = 0; a < rows.length && !found; a++) {
        for (var b = 0; b < rows[a].items.length; b++) {
          if (rows[a].items[b].label.toLowerCase() === want) { found = rows[a].items[b].el; break; }
        }
      }
      // 2) tüm doküman
      if (!found) {
        var all = document.querySelectorAll("button,[role='tab'],li,div");
        for (var c = 0; c < all.length; c++) {
          var el = all[c];
          if (el.children.length > 3) continue;
          if (txt(el).toLowerCase() === want) { found = el; break; }
        }
      }
      if (found) {
        try { found.click(); } catch (e) {}
        var par = found;
        for (var k = 0; k < 3 && par; k++) { try { par.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true })); } catch (e) {} par = par.parentElement; }
        POST({ trdasmr: "clicked", label: d.label });
        setTimeout(refresh, 500);
      } else {
        POST({ trdasmr: "clickMiss", label: d.label });
      }
    } else if (d.trdasmr === "modsToggle") {
      var rr = rows[d.row]; if (!rr) return;
      var ii = rr.items[d.item]; if (!ii) return;
      var cur = cfg[rr.sig] || (cfg[rr.sig] = { hidden: [], order: [] });
      cur.hidden = cur.hidden || [];
      var hh = cur.hidden.indexOf(ii.label);
      if (hh >= 0) cur.hidden.splice(hh, 1); else cur.hidden.push(ii.label);
      apply(); publish(); POST({ trdasmr: "modsCfg", cfg: cfg });
    } else if (d.trdasmr === "modsTest") {
      // tek bir modülü aç: gizliyse göster, tıkla, tekrar gizle
      var r = rows[d.row]; if (!r) return;
      var it = r.items[d.item]; if (!it) return;
      it.el.style.display = "";
      try { it.el.click(); } catch (e) {}
      setTimeout(function () { apply(); }, 400);
    }
  });

  function ready() {
    scan(); publish();
    setTimeout(refresh, 500);
    setTimeout(refresh, 1600);
    setTimeout(refresh, 3200);
    POST({ trdasmr: "modsReady" });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(ready, 120); });
  else setTimeout(ready, 120);
})();
