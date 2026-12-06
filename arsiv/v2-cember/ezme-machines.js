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

  /* C-şekli: a0..a1 açı bandı, t kalınlık. Kapanış yönü = yayın içi. */
  function arc(cx, cy, R, a0, a1, t) {
    function inSpan(a) {
      var x = ((a - a0) % 6.2832 + 6.2832) % 6.2832;
      var span = ((a1 - a0) % 6.2832 + 6.2832) % 6.2832;
      return x <= span;
    }
    function closest(x, y) {
      var px = x - cx, py = y - cy;
      var a = Math.atan2(py, px);
      if (inSpan(a)) {
        var d = hyp(px, py) || 1;
        return [cx + (px / d) * R, cy + (py / d) * R];
      }
      // en yakın uç
      var e0x = cx + Math.cos(a0) * R, e0y = cy + Math.sin(a0) * R;
      var e1x = cx + Math.cos(a1) * R, e1y = cy + Math.sin(a1) * R;
      var d0 = hyp(x - e0x, y - e0y), d1 = hyp(x - e1x, y - e1y);
      return d0 < d1 ? [e0x, e0y] : [e1x, e1y];
    }
    return {
      sdf: function (x, y) { var c = closest(x, y); return hyp(x - c[0], y - c[1]) - t; },
      dir: function (x, y) { var c = closest(x, y), dx = x - c[0], dy = y - c[1], d = hyp(dx, dy) || 1; return [dx / d, dy / d]; },
      geom: { kind: "arc", cx: cx, cy: cy, R: R, a0: a0, a1: a1, t: t }
    };
  }

  // ---- MAKİNELER --------------------------------------------------------
  var MACHINES = {};

  /* 1) C-PRESS — iki C kolu ortada kenetlenir (referans form) */
  MACHINES["c-press"] = {
    id: "c-press", name: "C-Press", desc: "İki C kol ortada kenetlenir",
    build: function (A) {
      var Ra = A.r * 0.30, th = A.r * 0.065;
      return {
        parts: function (t, P) {
          var ph = t * P.pressSpeed * Math.PI * 2;
          var k = 0.5 - 0.5 * Math.cos(ph);
          var gap = A.r * (0.50 - 0.34 * k);        // kollar yaklaşır ama üst üste binmez
          var out = {
            down: Math.sin(ph) > 0,
            k: k,
            angle: Math.sin(ph) * 0.22,
            parts: []
          };
          // sol C: açıklığı sağa bakar (-135°..135° bandı sol tarafı sarar)
          out.parts.push(Object.assign(arc(A.cx - gap, A.cy, Ra, -2.30, 2.30, th), { tag: "cL", closing: true }));
          // sağ C: ayna görüntüsü
          out.parts.push(Object.assign(arc(A.cx + gap, A.cy, Ra, Math.PI - 2.30, Math.PI + 2.30, th), { tag: "cR", closing: true }));
          return out;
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
          var s = A.r * 0.20;
          var off = A.r * (0.66 - 0.44 * k);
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
            parts: [Object.assign(roundRect(A.cx, y, Math.max(A.r * 0.34, Math.min(half, A.r*0.70)), hh, A.r * 0.06), { tag: "head", geom: { kind: "rr", cx: A.cx, cy: y, hw: Math.max(A.r * 0.34, Math.min(half, A.r*0.70)), hh: hh, r: A.r * 0.06 }, closing: true })]
          };
        }
      };
    }
  };

  /* 4) TWIN STICKS — iki yatay çubuk dikeyde kapanır, ortada sıkıştırır */
  MACHINES["twin-sticks"] = {
    id: "twin-sticks", name: "Twin Sticks", desc: "İki çubuk topları ortada sıkıştırır",
    build: function (A) {
      return {
        parts: function (t, P) {
          var ph = t * P.pressSpeed * Math.PI * 2;
          var k = 0.5 - 0.5 * Math.cos(ph);
          var gap = A.r * (0.38 - 0.34 * k);      // çubuklar merkeze yaklaşır
          var hw = A.r * 0.58, th = A.r * 0.085;
          return {
            down: Math.sin(ph) > 0, k: k,
            parts: [
              Object.assign(roundRect(A.cx, A.cy - gap, hw, th, th),
                { tag: "barT", geom: { kind: "rr", cx: A.cx, cy: A.cy - gap, hw: hw, hh: th, r: th }, closing: true }),
              Object.assign(roundRect(A.cx, A.cy + gap, hw, th, th),
                { tag: "barB", geom: { kind: "rr", cx: A.cx, cy: A.cy + gap, hw: hw, hh: th, r: th }, closing: true })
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
          var ang = t * P.pressSpeed * Math.PI * 2 * 0.55;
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
          return { down: true, moving: true, alwaysOn: true, k: 0.5, parts: parts, spin: ang };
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
              var baseX = A.cx + side * A.r * 0.56;
              var y = A.cy;
              var reach = A.r * (0.12 + 0.66 * k);
              var hook = {
                tag: "hook" + s, side: side, closing: true,
                geom: { kind: "hook", x0: baseX, y0: y, x1: A.cx + side * (A.r - reach), y1: y, tip: A.r * 0.12, w: A.r * 0.055, side: side },
                sdf: function (x, y2) {
                  // yatay kapsül + uçta daire
                  var x1 = baseX, x2 = A.cx + side * (A.r - reach);
                  var t2 = Math.max(0, Math.min(1, (x - x1) / (x2 - x1)));
                  var cx2 = x1 + (x2 - x1) * t2, cy2 = y;
                  var d = hyp(x - cx2, y2 - cy2) - A.r * 0.055;
                  // uç kanca
                  var dd = hyp(x - x2, y2 - (y - A.r * 0.12)) - A.r * 0.12;
                  return Math.min(d, dd);
                },
                dir: function (x, y2) {
                  var x2 = A.cx + side * (A.r - reach);
                  var nx = x - x2, ny = y2 - (y - A.r * 0.14), d2 = hyp(nx, ny);
                  if (d2 < A.r * 0.24) return [nx / (d2 || 1), ny / (d2 || 1)];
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


  /* 7) GUILLOTINE — ağır bıçak yukarıdan iner, alt tahta sabit */
  MACHINES["guillotine"] = {
    id: "guillotine", name: "Guillotine", desc: "Ağır bıçak yukarıdan iner",
    build: function (A) {
      return {
        parts: function (t, P) {
          var ph = t * P.pressSpeed * Math.PI * 2;
          var k = 0.5 - 0.5 * Math.cos(ph);
          var yTop = A.cy - A.r * 0.72, yBot = A.cy + A.r * 0.18;
          var y = yTop + (yBot - yTop) * k;
          var hw = A.r * 0.46, th = A.r * 0.045;
          var boardY = A.cy + A.r * 0.40, bhw = A.r * 0.52, bth = A.r * 0.05;
          return {
            down: Math.sin(ph) > 0, k: k,
            parts: [
              Object.assign(roundRect(A.cx, y, hw, th, th),
                { tag: "blade", geom: { kind: "rr", cx: A.cx, cy: y, hw: hw, hh: th, r: th }, closing: true }),
              Object.assign(roundRect(A.cx, boardY, bhw, bth, bth),
                { tag: "board", geom: { kind: "rr", cx: A.cx, cy: boardY, hw: bhw, hh: bth, r: bth }, closing: true })
            ]
          };
        }
      };
    }
  };

  /* 8) SCISSORS — iki makas kolu ortada kapanır */
  MACHINES["scissors"] = {
    id: "scissors", name: "Scissors", desc: "Makas kolları ortada kapanır",
    build: function (A) {
      return {
        parts: function (t, P) {
          var ph = t * P.pressSpeed * Math.PI * 2;
          var k = 0.5 - 0.5 * Math.cos(ph);
          var ang = 0.10 + 0.62 * k;          // kollar arası açı (rad)
          var len = A.r * 0.78, w = A.r * 0.055;
          var parts = [];
          for (var sd = -1; sd <= 1; sd += 2) {
            (function (sd) {
              var a = -Math.PI / 2 + sd * ang;   // yukarı bakar, ortada birleşir
              var x2 = A.cx + Math.cos(a) * len, y2 = A.cy + Math.sin(a) * len;
              parts.push({
                tag: "sc" + sd, closing: true,
                geom: { kind: "line", x0: A.cx, y0: A.cy, x1: x2, y1: y2, w: w },
                sdf: function (x, y) {
                  var px = x - A.cx, py = y - A.cy;
                  var t2 = Math.max(0, Math.min(1, (px * Math.cos(a) + py * Math.sin(a)) / len));
                  var dx = px - Math.cos(a) * len * t2, dy = py - Math.sin(a) * len * t2;
                  return hyp(dx, dy) - w;
                },
                dir: function (x, y) {
                  var px = x - A.cx, py = y - A.cy;
                  var t2 = Math.max(0, Math.min(1, (px * Math.cos(a) + py * Math.sin(a)) / len));
                  var dx = px - Math.cos(a) * len * t2, dy = py - Math.sin(a) * len * t2;
                  var d = hyp(dx, dy) || 1;
                  return [dx / d, dy / d];
                }
              });
            })(sd);
          }
          return { down: Math.sin(ph) > 0, k: k, parts: parts };
        }
      };
    }
  };

  /* 9) METRONOME — ters sarkaç, uçları arenayı tarar */
  MACHINES["metronome"] = {
    id: "metronome", name: "Metronome", desc: "Sarkaç uçları arenayı tarar",
    build: function (A) {
      return {
        parts: function (t, P) {
          var ang = Math.sin(t * P.pressSpeed * Math.PI * 2) * 0.92;
          var len = A.r * 0.86, w = A.r * 0.048;
          var cx0 = A.cx, cy0 = A.cy + A.r * 0.30;
          var x2 = cx0 + Math.sin(ang) * len, y2 = cy0 - Math.cos(ang) * len;
          return {
            down: true, moving: true, alwaysOn: true, k: 0.5,
            parts: [{
              tag: "pend", closing: true,
              geom: { kind: "line", x0: cx0, y0: cy0, x1: x2, y1: y2, w: w },
              sdf: function (x, y) {
                var px = x - cx0, py = y - cy0;
                var ex = x2 - cx0, ey = y2 - cy0;
                var t2 = Math.max(0, Math.min(1, (px * ex + py * ey) / (ex * ex + ey * ey)));
                return hyp(px - ex * t2, py - ey * t2) - w;
              },
              dir: function (x, y) {
                var px = x - cx0, py = y - cy0;
                var ex = x2 - cx0, ey = y2 - cy0;
                var t2 = Math.max(0, Math.min(1, (px * ex + py * ey) / (ex * ex + ey * ey)));
                var dx = px - ex * t2, dy = py - ey * t2, d = hyp(dx, dy) || 1;
                return [dx / d, dy / d];
              }
            }]
          };
        }
      };
    }
  };

  /* 10) GEAR CRUSHER — iki dişli birbirine döner */
  MACHINES["gear-crusher"] = {
    id: "gear-crusher", name: "Gear Crusher", desc: "İki dişli birbirine döner",
    build: function (A) {
      var teeth = 8;
      return {
        parts: function (t, P) {
          var ang = t * P.pressSpeed * Math.PI * 2 * 0.7;
          var gr = A.r * 0.26, gap = A.r * 0.30, tr = A.r * 0.055;
          var parts = [];
          for (var s = 0; s < 2; s++) {
            (function (s) {
              var dirSign = s === 0 ? -1 : 1;
              var gx = A.cx + dirSign * gap, gy = A.cy;
              for (var i = 0; i < teeth; i++) {
                (function (i) {
                  var a = ang * (s === 0 ? 1 : -1) + (i * Math.PI * 2) / teeth;
                  var tx = gx + Math.cos(a) * gr, ty = gy + Math.sin(a) * gr;
                  parts.push({
                    tag: "g" + s + "_" + i, closing: true,
                    geom: { kind: "c", cx: tx, cy: ty, r: tr },
                    sdf: function (x, y) { return hyp(x - tx, y - ty) - tr; },
                    dir: function (x, y) { var dx = x - tx, dy = y - ty, d = hyp(dx, dy) || 1; return [dx / d, dy / d]; }
                  });
                })(i);
              }
              // gövde
              parts.push({
                tag: "gb" + s, closing: false,
                geom: { kind: "c", cx: gx, cy: gy, r: gr * 0.55 },
                sdf: function (x, y) { return hyp(x - gx, y - gy) - gr * 0.55; },
                dir: function (x, y) { var dx = x - gx, dy = y - gy, d = hyp(dx, dy) || 1; return [dx / d, dy / d]; }
              });
            })(s);
          }
          return { down: true, moving: true, alwaysOn: true, k: 0.5, parts: parts };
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
