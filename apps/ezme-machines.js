/* MAKİNE KATMANI — her makine kendi SDF'sini (imzalı mesafe) döndürür.
   Motor, topun bu yüzeyle temasını ölçer; temas + pres hareketi = ezilme.
   Sözleşme: build(arena) -> { parts:[{sdf(x,y), dir(x,y)->[nx,ny]|null, active:bool, tag}], guide():[{x,y}] }
   Not: sdf negatif = şeklin içinde. Ezme, topun merkezi yüzeye çok yakınsa ve makine "kapanıyorken" olur. */
(function () {
  "use strict";

  function hyp(x, y) { return Math.sqrt(x * x + y * y); }

  // ---- yardımcı SDF'ler -------------------------------------------------
  function circle(cx, cy, r) {
    return {
      sdf: function (x, y) { return hyp(x - cx, y - cy) - r; },
      dir: function (x, y) { var dx = x - cx, dy = y - cy, d = hyp(dx, dy) || 1; return [dx / d, dy / d]; },
      center: [cx, cy], r: r
    };
  }
  function roundRect(cx, cy, hw, hh, r) {
    return {
      sdf: function (x, y) {
        var qx = Math.abs(x - cx) - hw + r, qy = Math.abs(y - cy) - hh + r;
        var ox = Math.max(qx, 0), oy = Math.max(qy, 0);
        return hyp(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
      },
      dir: function (x, y) {
        var cx2 = cx, cy2 = cy;
        // yüzeye en yakın noktaya doğru
        var qx = Math.max(-hw, Math.min(hw, x - cx2)), qy = Math.max(-hh, Math.min(hh, y - cy2));
        var nx = x - (cx2 + qx), ny = y - (cy2 + qy), d = hyp(nx, ny);
        if (d < 1e-4) { var dx = x - cx2, dy = y - cy2; d = hyp(dx, dy) || 1; return [dx / d, dy / d]; }
        return [nx / d, ny / d];
      },
      center: [cx, cy], hw: hw, hh: hh
    };
  }

  // ---- MAKİNELER --------------------------------------------------------
  var MACHINES = {};

  /* 1) C-PRESS — iki C kollu hidrolik ram, ortada birleşir */
  MACHINES["c-press"] = {
    id: "c-press", name: "C-Press", desc: "İki hidrolik ram ortada birleşir",
    build: function (A) {
      var parts = [];
      return {
        parts: function (t, P) {
          var ph = t * P.pressSpeed * Math.PI * 2;
          var k = 0.5 - 0.5 * Math.cos(ph);           // 0 → 1 → 0
          var close = 0.02 + 0.86 * k;                // kapanma oranı (tam kapanır)
          var half = A.r * close;
          var w = A.r * 0.075, h = A.r * 0.30;
          var down = Math.sin(ph) > 0;
          return {
            down: down, k: k,
            parts: [
              Object.assign(roundRect(A.cx - half, A.cy + A.r * 0.52, w, h, w * 0.35), { tag: "ramL", geom: { kind: "rr", cx: A.cx - half, cy: A.cy + A.r * 0.22, hw: w, hh: h, r: w * 0.35 }, closing: true }),
              Object.assign(roundRect(A.cx + half, A.cy + A.r * 0.52, w, h, w * 0.35), { tag: "ramR", geom: { kind: "rr", cx: A.cx + half, cy: A.cy + A.r * 0.22, hw: w, hh: h, r: w * 0.35 }, closing: true })
            ]
          };
        }
      };
    }
  };

  /* 2) QUAD SMASH — dört plaka köşelerden içeri kapanır */
  MACHINES["quad-smash"] = {
    id: "quad-smash", name: "Quad Smash", desc: "Köşelerden dört plaka kapanır",
    build: function (A) {
      return {
        parts: function (t, P) {
          var ph = t * P.pressSpeed * Math.PI * 2;
          var k = 0.5 - 0.5 * Math.cos(ph);
          var off = A.r * (0.92 - 0.62 * k);
          var s = A.r * 0.20, th = A.r * 0.10;
          var d = A.r * 0.40;
          return {
            down: Math.sin(ph) > 0, k: k,
            parts: [
              Object.assign(circle(A.cx - off, A.cy - off, s), { tag: "q1", geom: { kind: "c", cx: A.cx - off, cy: A.cy - off, r: s }, closing: true }),
              Object.assign(circle(A.cx + off, A.cy - off, s), { tag: "q2", geom: { kind: "c", cx: A.cx + off, cy: A.cy - off, r: s }, closing: true }),
              Object.assign(circle(A.cx - off, A.cy + off, s), { tag: "q3", geom: { kind: "c", cx: A.cx - off, cy: A.cy + off, r: s }, closing: true }),
              Object.assign(circle(A.cx + off, A.cy + off, s), { tag: "q4", geom: { kind: "c", cx: A.cx + off, cy: A.cy + off, r: s }, closing: true })
            ]
          };
        }
      };
    }
  };

  /* 3) BIG PRESS — tek dev pres kafası yukarıdan iner */
  MACHINES["big-press"] = {
    id: "big-press", name: "Big Press", desc: "Dev pres kafası iner",
    build: function (A) {
      return {
        parts: function (t, P) {
          var ph = t * P.pressSpeed * Math.PI * 2;
          var k = 0.5 - 0.5 * Math.cos(ph);
          var top = A.cy - A.r * 0.80;
          var y = top + A.r * 1.45 * k;
          var half = Math.sqrt(Math.max(0.02, 1 - Math.pow((y - A.cy) / A.r, 2))) * A.r * 0.78;
          var hh = A.r * 0.12;
          return {
            down: Math.sin(ph) > 0, k: k, bar: { y: y, x0: A.cx - half, x1: A.cx + half, hh: hh },
            parts: [Object.assign(roundRect(A.cx, y, half, hh, A.r * 0.06), { tag: "head", geom: { kind: "rr", cx: A.cx, cy: y, hw: half, hh: hh, r: A.r * 0.06 }, closing: true })]
          };
        }
      };
    }
  };

  /* 4) TWIN STICKS — iki çubuk yatay hareket eder, aralarında sıkıştırır */
  MACHINES["twin-sticks"] = {
    id: "twin-sticks", name: "Twin Sticks", desc: "İki çubuk topları ortada sıkıştırır",
    build: function (A) {
      return {
        parts: function (t, P) {
          var ph = t * P.pressSpeed * Math.PI * 2;
          var k = 0.5 - 0.5 * Math.cos(ph);
          var gap = A.r * (0.62 - 0.44 * k);
          var hh = A.r * 0.30, w = A.r * 0.085;
          return {
            down: Math.sin(ph) > 0, k: k,
            parts: [
              Object.assign(roundRect(A.cx - gap - w, A.cy + A.r * 0.52, w, hh, w), { tag: "stickL", geom: { kind: "rr", cx: A.cx - gap - w, cy: A.cy, hw: w, hh: hh, r: w }, closing: true }),
              Object.assign(roundRect(A.cx + gap + w, A.cy + A.r * 0.52, w, hh, w), { tag: "stickR", geom: { kind: "rr", cx: A.cx + gap + w, cy: A.cy, hw: w, hh: hh, r: w }, closing: true })
            ]
          };
        }
      };
    }
  };

  /* 5) REVOLVER — dönen kol, sabit çubuklara topları sıkıştırır */
  MACHINES["revolver"] = {
    id: "revolver", name: "Revolver", desc: "Dönen kol sabit çubuklara sıkıştırır",
    build: function (A) {
      var spokes = 3;
      return {
        parts: function (t, P) {
          var ang = t * P.pressSpeed * Math.PI * 2 * 1.6;
          var parts = [];
          // merkezden uzanan dönen kol (ince kapsül)
          for (var i = 0; i < spokes; i++) {
            var a = ang + (i * Math.PI * 2) / spokes;
            var len = A.r * 0.78;
            parts.push({
              tag: "spoke" + i, closing: true,
              geom: { kind: "line", x0: A.cx, y0: A.cy, x1: A.cx + Math.cos(a) * len, y1: A.cy + Math.sin(a) * len, w: A.r * 0.055 },
              sdf: function (x, y) {
                // kapsül SDF (merkez → uç)
                var ex = Math.cos(a) * len, ey = Math.sin(a) * len;
                var px = x - A.cx, py = y - A.cy;
                var bx = ex, by = ey;
                var t2 = Math.max(0, Math.min(1, (px * bx + py * by) / (bx * bx + by * by)));
                var dx = px - bx * t2, dy = py - by * t2;
                return hyp(dx, dy) - (A.r * 0.055);
              },
              dir: function (x, y) {
                var ex = Math.cos(a) * len, ey = Math.sin(a) * len;
                var px = x - A.cx, py = y - A.cy;
                var t2 = Math.max(0, Math.min(1, (px * ex + py * ey) / (ex * ex + ey * ey)));
                var dx = px - ex * t2, dy = py - ey * t2, d = hyp(dx, dy) || 1;
                return [dx / d, dy / d];
              }
            });
          }
          return { down: true, k: 0.5, parts: parts, spin: ang };
        }
      };
    }
  };

  /* 6) HOOK CRUSH — iki S kanca birbirine doğru döner */
  MACHINES["hook-crush"] = {
    id: "hook-crush", name: "Hook Crush", desc: "İki kanca birbirine döner",
    build: function (A) {
      return {
        parts: function (t, P) {
          var ph = t * P.pressSpeed * Math.PI * 2;
          var k = 0.5 - 0.5 * Math.cos(ph);
          var parts = [];
          for (var s = 0; s < 2; s++) {
            (function (s) {
              var side = s === 0 ? -1 : 1;
              var baseX = A.cx + side * A.r * 0.95;
              var y = A.cy;
              var reach = A.r * (0.30 + 0.52 * k);
              var hook = {
                tag: "hook" + s, side: side, closing: true,
                geom: { kind: "hook", x0: baseX, y0: y, x1: A.cx + side * (A.r - reach), y1: y, tip: A.r * 0.16, w: A.r * 0.075, side: side },
                sdf: function (x, y2) {
                  // yatay kapsül + uçta daire
                  var x1 = baseX, x2 = A.cx + side * (A.r - reach);
                  var t2 = Math.max(0, Math.min(1, (x - x1) / (x2 - x1)));
                  var cx2 = x1 + (x2 - x1) * t2, cy2 = y;
                  var d = hyp(x - cx2, y2 - cy2) - A.r * 0.075;
                  // uç kanca
                  var dd = hyp(x - x2, y2 - (y + side * A.r * 0.16)) - A.r * 0.13;
                  return Math.min(d, dd);
                },
                dir: function (x, y2) {
                  var x2 = A.cx + side * (A.r - reach);
                  var nx = x - x2, ny = y2 - (y + side * A.r * 0.16), d2 = hyp(nx, ny);
                  if (d2 < A.r * 0.2) return [nx / (d2 || 1), ny / (d2 || 1)];
                  var cy2 = y, dy = y2 - cy2, d = Math.abs(dy) || 1;
                  return [0, dy / d];
                }
              };
              parts.push(hook);
            })(s);
          }
          return { down: Math.sin(ph) > 0, k: k, parts: parts };
        }
      };
    }
  };

  window.EzmeMachines = {
    all: MACHINES,
    ids: Object.keys(MACHINES),
    get: function (id) { return MACHINES[id] || MACHINES["c-press"]; }
  };
})();
