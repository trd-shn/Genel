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
  function scan() {
    rows = [];
    var seen = new Set();
    var cands = document.querySelectorAll("div,nav,ul,[role='tablist']");
    for (var i = 0; i < cands.length; i++) {
      var el = cands[i];
      if (el.closest && el.closest("#trdasmr-mods")) continue;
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
      // en az 2 farklı etiket olmalı (anlamsız satırları at)
      var uniq = new Set(items.map(function (x) { return x.label; }));
      if (uniq.size < 2) continue;
      var sig = sigOf(items.map(function (x) { return x.label; }));
      if (seen.has(sig)) continue;
      seen.add(sig);
      rows.push({ sig: sig, el: el, items: items });
    }
    return rows;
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
          items: r.items.map(function (it) {
            return {
              label: it.label,
              hidden: ((c.hidden) || []).indexOf(it.label) >= 0,
              rawHidden: it.el.style.display === "none" && ((c.hidden) || []).indexOf(it.label) < 0
            };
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
    if (d.trdasmr === "modsConfig") {
      cfg = d.cfg || {};
      refresh();
    } else if (d.trdasmr === "modsRefresh") {
      refresh();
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
