
// Bahr Ghazza: the fish of Gaza's sea. Each kind is lofted from its own body profile (head to +z, tail to -z,
// one unit long), and the shader paints its own marks. Schools wander round their home waters.
(function () {
'use strict';
var E = ENG, M = E.math, B = E.MeshBuilder, clamp = M.clamp, smooth = M.smooth, mix = M.mix;
var SEA = window.SEA = {};

// kind: shader pattern id; h, w: body depth and width as a share of length; head: how blunt; fork: tail shape
// (0 round, 1 forked); dorsal: fin height; len: metres; back/belly: colours; ar/en: names
SEA.SPECIES = [
  { id:'sardine', kind:1, h:0.20, w:0.12, head:0.35, fork:1.0, dorsal:0.08, len:0.18, back:[0.10, 0.30, 0.36], belly:[0.84, 0.88, 0.90], ar:'سردين', en:'Sardine' },
  { id:'bouri', kind:2, h:0.22, w:0.17, head:0.70, fork:0.7, dorsal:0.10, len:0.45, back:[0.28, 0.34, 0.36], belly:[0.82, 0.84, 0.82], ar:'بوري', en:'Grey mullet' },
  { id:'ajaj', kind:3, h:0.42, w:0.13, head:0.55, fork:0.8, dorsal:0.16, len:0.32, back:[0.54, 0.58, 0.60], belly:[0.88, 0.88, 0.86], ar:'عجاج', en:'Sea bream' },
  { id:'sultan', kind:4, h:0.25, w:0.16, head:0.80, fork:0.6, dorsal:0.12, len:0.22, back:[0.86, 0.38, 0.34], belly:[0.98, 0.80, 0.72], ar:'سلطان إبراهيم', en:'Red mullet' },
  { id:'askumri', kind:5, h:0.20, w:0.14, head:0.40, fork:1.0, dorsal:0.09, len:0.34, back:[0.10, 0.38, 0.40], belly:[0.88, 0.90, 0.88], ar:'إسقمري', en:'Mackerel' },
  { id:'lokos', kind:6, h:0.33, w:0.22, head:0.95, fork:0.0, dorsal:0.12, len:0.90, back:[0.38, 0.26, 0.17], belly:[0.64, 0.48, 0.32], ar:'لقز', en:'Grouper' },
  { id:'balamida', kind:7, h:0.27, w:0.21, head:0.45, fork:1.2, dorsal:0.10, len:0.80, back:[0.10, 0.20, 0.32], belly:[0.86, 0.88, 0.90], ar:'بلاميدا', en:'Little tunny' },
  // the reef fish: rabbitfish, come up the Suez Canal, grazing the kurkar in loose groups; and Mediterranean chromis,
  // small and dark, hanging in clouds over the reef tops. Arabic names still to be checked with Gaza fishers.
  { id:'siganus', kind:8, h:0.44, w:0.11, head:0.60, fork:0.35, dorsal:0.15, len:0.24, back:[0.42, 0.42, 0.32], belly:[0.82, 0.80, 0.68], ar:'سيجان', en:'Marbled spinefoot', reef:true },
  { id:'chromis', kind:9, h:0.40, w:0.13, head:0.55, fork:1.1, dorsal:0.13, len:0.11, back:[0.16, 0.13, 0.11], belly:[0.34, 0.30, 0.26], ar:'', en:'Mediterranean chromis', reef:true }
];
SEA.byId = {}; SEA.SPECIES.forEach(function (s, i) { s.index = i; SEA.byId[s.id] = s; });

// ---------- a fish body ----------
function fishMesh(sp) {
  var b = new B(), NZ = 18, NA = 12, ids = [], i, j;
  // the body profile along its length, t = 0 at the tail stalk, 1 at the snout
  function prof(t) {
    var body = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.85)), 0.75 + 0.3 * (1 - sp.head));
    var snout = 1 - Math.pow(smooth((t - 0.86) / 0.14), 1.6 - sp.head);
    return Math.max(0.05, body * snout);
  }
  for (i = 0; i <= NZ; i++) {
    var t = i / NZ, z = -0.42 + t * 0.92, pr = prof(t), hh = sp.h * 0.5 * pr, ww = sp.w * 0.5 * pr;
    ids[i] = [];
    for (j = 0; j <= NA; j++) {
      var a = j / NA * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      // a little flatter belly, a rounder back
      var y = -c * hh * (c > 0 ? 0.9 : 1.05), x = s * ww;
      ids[i].push(b.add([x, y + hh * 0.05, z], [Math.min(0.999, (z + 0.62) / 1.12), 0.5 - 0.5 * c]));
    }
  }
  for (i = 0; i < NZ; i++) for (j = 0; j < NA; j++) b.quad(ids[i][j], ids[i + 1][j], ids[i + 1][j + 1], ids[i][j + 1]);
  // the tail fin: forked or rounded, a thin double-sided fan behind the stalk
  var stalk = -0.42, th = sp.h * (0.55 + sp.fork * 0.25), tl = 0.16 + sp.fork * 0.04;
  var fan = [[0, 0.0, 0], [0, th * 0.5, -tl], [0, th * 0.12 * (1 - sp.fork) , -tl * (1 - 0.35 * sp.fork)], [0, -th * 0.5, -tl]];
  var f0 = b.add([0, th * 0.06, stalk], [0.18, 0.55]), f1 = b.add([0, -th * 0.06, stalk], [0.18, 0.45]);
  var p1 = b.add([0, fan[1][1], stalk + fan[1][2]], [0.01, 0.9]), p2 = b.add([0, fan[2][1], stalk + fan[2][2]], [0.06, 0.5]), p3 = b.add([0, fan[3][1], stalk + fan[3][2]], [0.01, 0.1]);
  b.tri(f0, p1, p2); b.tri(f0, p2, f1); b.tri(f1, p2, p3);
  // the dorsal fin along the back
  var d0 = b.add([0, sp.h * 0.48, 0.12], [0.62, 0.98]), d1 = b.add([0, sp.h * 0.48 + sp.dorsal, -0.02], [0.52, 1.0]), d2 = b.add([0, sp.h * 0.40, -0.20], [0.40, 0.98]);
  b.tri(d0, d1, d2);
  // pectoral fins behind the gills
  [-1, 1].forEach(function (s) { var q0 = b.add([s * sp.w * 0.45, -sp.h * 0.12, 0.26], [0.78, 0.4]), q1 = b.add([s * (sp.w * 0.45 + 0.07), -sp.h * 0.22, 0.14], [0.70, 0.35]), q2 = b.add([s * sp.w * 0.45, -sp.h * 0.20, 0.20], [0.74, 0.3]); b.tri(q0, q1, q2); });
  return b.finish();
}

// ---------- schools ----------
// home waters: x, y (depth), z, roam radius, how many, kind
var HOMES = [
  ['sardine', -20, -2.0, -260, 30, 140], ['sardine', 120, -2.5, -330, 26, 120],
  ['sardine', -200, -3.0, -470, 40, 90], ['sardine', 60, -3.0, -520, 40, 90], ['sardine', 260, -3.0, -450, 40, 90], ['sardine', -60, -3.0, -600, 40, 90], ['sardine', 180, -3.0, -620, 40, 90], ['sardine', -280, -3.0, -580, 40, 90],
  ['bouri', -10, -1.6, -90, 22, 26], ['bouri', 30, -1.4, -40, 12, 16],
  ['ajaj', -84, -3.0, -110, 14, 18], ['ajaj', 86, -3.2, -80, 14, 16],
  ['sultan', -40, -5.4, -195, 18, 24], ['sultan', 50, -5.0, -180, 16, 18],
  ['askumri', 160, -3.5, -260, 30, 60],
  ['lokos', 23.6, -2.9, -305.6, 6, 3], ['lokos', 82, -4.0, -120, 6, 2],
  ['balamida', -120, -4.0, -380, 40, 14],
  // over the meadow off the harbour: a shoal of sardines just under the top, mullet and bream cruising the grass
  ['sardine', -40, -1.6, -228, 16, 110], ['bouri', -55, -2.2, -238, 12, 18], ['ajaj', -25, -3.6, -222, 10, 12],
  // where a dive comes down: something swimming in front of the mask straight away
  ['sardine', 420, -2.0, -190, 12, 120], ['bouri', 436, -1.6, -160, 9, 14], ['ajaj', 412, -2.8, -158, 7, 10],
  ['sardine', -14, -2.0, -268, 12, 100], ['sultan', -24, -3.8, -246, 7, 12], ['bouri', 150, -2.0, -250, 10, 12]
];
SEA.build = function () {
  var r = M.rng(4242), out = { meshes:{}, schools:[], inst:{} };
  SEA.SPECIES.forEach(function (sp) { out.meshes[sp.id] = fishMesh(sp); out.inst[sp.id] = { n:0 }; });
  var homes = HOMES.slice(), reefs = (window.SEABED && SEABED.reefs) || [];
  // a cloud of chromis over every third reef top, a grazing group of rabbitfish on every fifth
  reefs.forEach(function (rf, ri) {
    if (ri % 3 === 0) homes.push(['chromis', rf[0], Math.min(-1.0, rf[4] + 0.85), rf[2], 0.8 + r() * 0.6, 14 + Math.floor(r() * 16), rf[4]]);
    if (ri % 5 === 2) homes.push(['siganus', rf[0], Math.min(-0.9, rf[4] + 0.5), rf[2], rf[3] * 0.9 + 2, 5 + Math.floor(r() * 7), rf[4]]);
  });
  // a dusky grouper (lokos) in each hole under a fallen kurkar slab (SEABED.dens): head out, hanging just off the sand
  ((window.SEABED && SEABED.dens) || []).forEach(function (d) { homes.push(['lokos', d[0], d[1] + 0.34, d[2], 0.12, 1, undefined, 0.08, d[3]]); });
  homes.forEach(function (h, hi) {
    var sp = SEA.byId[h[0]], fish = [];
    // keep each school's whole loop clear of the breakwater rocks
    var hx = h[1], hz = h[3], R = h[4], A = window.HARBOUR && HARBOUR.armDist;
    if (A && !sp.reef && h[4] >= 8) for (var tries = 0; tries < 60; tries++) {
      var worst = 1e9; for (var q = 0; q < 16; q++) { var aa = q / 16 * 6.283; worst = Math.min(worst, A(hx + Math.cos(aa) * R, hz + Math.sin(aa * 2) * R * 0.5)); }
      if (worst > 11) break;
      hx += hx < 0 ? 2 : -2; hz -= 1;
    }
    h = [h[0], hx, h[2], hz, R, h[5], h[6], h[7], h[8]];
    for (var i = 0; i < h[5]; i++) fish.push({ ox:(r() - 0.5) * 2, oy:(r() - 0.5) * 2, oz:(r() - 0.5) * 2, ph:r() * 6.28, sz:0.8 + r() * 0.4, id:hi * 200 + i });
        out.schools.push({ sp:sp, x:h[1], y:h[2], z:h[3], R:h[4], fish:fish, ph:r() * 6.28, speed:(sp.id === 'balamida' || sp.id === 'askumri' ? 0.09 : sp.id === 'lokos' ? 0.015 : sp.id === 'chromis' ? 0.05 : sp.id === 'siganus' ? 0.03 : 0.04) * (0.7 + r() * 0.6), tight:h[7] != null ? h[7] : sp.id === 'sardine' ? 2.2 : sp.id === 'lokos' ? 1.5 : sp.id === 'chromis' ? 0.85 : sp.id === 'siganus' ? 1.8 : 3.5, top:h[6], face:h[8], shy:h[8] != null ? 0.5 : sp.id === 'chromis' ? 1.6 : sp.id === 'siganus' ? 3.0 : sp.id === 'lokos' ? 2.0 : 4.0 });
  });
  return out;
};
// where every fish is now: the school's centre traces a slow loop of its home waters, the fish keep their
// places in it, each wavering on its own. Schools out of sight are skipped. out[id] = { data, n }
SEA.centre = function (sc, t) { var a = t * sc.speed + sc.ph; return [sc.x + Math.cos(a) * sc.R, sc.y, sc.z + Math.sin(a * 2) * sc.R * 0.5]; };
SEA.step = function (S, t, groundY, eye, range, out, lures, elapsed) {
  elapsed = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 1 / 60;
  for (var k in out) out[k].n = 0;
  // each lit boat takes the nearest sardine shoal that is still free
  S.schools.forEach(function (sc) { sc.lure = null; });
  (lures || []).forEach(function (L) {
    var best = null, bd = 1e9;
    S.schools.forEach(function (sc) { if (sc.sp.id !== 'sardine' || sc.lure) return; var d = Math.hypot(L[0] - sc.x, L[1] - sc.z); if (d < bd) { bd = d; best = sc; } });
    if (best) best.lure = L;
  });
  // now and then the little tunny hunt: they run at the nearest sardine shoal, which balls up tight and spins
  S.schools.forEach(function (sc) { sc.fear = Math.max(0, (sc.fear || 0) - 0.24 * elapsed); });
  S.schools.forEach(function (sc) {
    if (sc.sp.id !== 'balamida') return;
    if (!sc.prey) { var bd = 1e9; S.schools.forEach(function (o) { if (o.sp.id !== 'sardine') return; var d = Math.hypot(o.x - sc.x, o.z - sc.z); if (d < bd) { bd = d; sc.prey = o; } }); }
    var ph = (t * 0.02 + sc.ph * 0.159) % 1; sc.hunt = ph < 0.22 && sc.prey && !sc.prey.lure ? Math.sin(ph / 0.22 * Math.PI) : 0;
    if (sc.hunt > 0) sc.prey.fear = Math.max(sc.prey.fear || 0, Math.min(1, sc.hunt * 1.6));
  });
  S.schools.forEach(function (sc) {
    var a = t * sc.speed + sc.ph, cx = sc.x + Math.cos(a) * sc.R, cz = sc.z + Math.sin(a * 2) * sc.R * 0.5;
    if (sc.hunt > 0 && sc.prey.cx != null) { var hk = Math.min(1, sc.hunt * 1.8); cx = mix(cx, sc.prey.cx + Math.cos(t * 0.9 + sc.ph) * 5, hk); cz = mix(cz, sc.prey.cz + Math.sin(t * 0.9 + sc.ph) * 5, hk); }
    // at night the sardines rise to the lamp boats' light and wheel round under it
    var lure = sc.lure || null, lk = lure ? lure[2] : 0, sy0 = sc.y;
    if (lure) { cx = mix(cx, lure[0] + Math.cos(t * 0.21) * 2, lk); cz = mix(cz, lure[1] + Math.sin(t * 0.21) * 2, lk); sy0 = mix(sc.y, -2.3, lk); }
    var hl = sc.haul || 0; if (hl > 0) sy0 = mix(sy0, -0.45, hl);   // the net closing draws them up to the surface
    sc.cx = cx; sc.cz = cz;
    if (Math.hypot(cx - eye[0], cz - eye[2]) > range + sc.R * 0.2 + 12) return;
    var hx = -Math.sin(a) * sc.R, hz = Math.cos(a * 2) * sc.R, yaw = sc.face != null ? sc.face + Math.sin(t * 0.13 + sc.ph) * 0.3 : Math.atan2(hx, hz);
    var tg = lure && lure[3] && lure[3].tight != null ? lure[3].tight * lk : 0;
    var fear = sc.fear || 0;
    if (fear > 0 && !lure) { tg = Math.max(tg, fear * 0.8); sy0 = mix(sy0, -1.5, fear * 0.6); }
    var swirl = lure ? lk : fear * 0.85, keepN = Math.ceil(sc.fish.length * (sc.keep == null ? 1 : sc.keep));
    var O = out[sc.sp.id], d = O.data;
    var L = sc.sp.len * 1.6, cyw = Math.cos(yaw), syw = Math.sin(yaw);
    sc.fish.forEach(function (f, fi) {
      if (fi >= keepN) return;
      var w = Math.sin(t * 0.7 + f.ph) * 0.4, ox = f.ox * sc.tight + w, oz = f.oz * sc.tight * 1.6 + Math.sin(t * 0.37 + f.ph * 1.7) * sc.tight * 0.35, fyaw = yaw + Math.sin(t * 0.29 + f.ph * 2.3) * 0.22 + Math.sin(t * 1.1 + f.ph * 5.0) * 0.06;
      var x = cx + ox * cyw + oz * syw, z = cz - ox * syw + oz * cyw;
      var ballY = 0, rr = 0, an = 0;
      if (swirl > 0) { // a ball wheeling round under the light: each fish on its own tilted ring, the inner ones quickest
        var ru = f.ox * 0.5 + 0.5; rr = (0.7 + Math.pow(ru, 0.6) * (lure ? 2.6 : 5.0)) * (1 - hl * 0.5) * (1 - tg * 0.35); an = t * (lure ? 1.25 - rr * 0.16 : 0.55 - rr * 0.03) + f.ph * 3.0;
        ballY = f.oy * rr * 0.62 * Math.sin(an * 0.5 + f.ph);
        x = mix(x, cx + Math.cos(an) * rr, swirl); z = mix(z, cz + Math.sin(an) * rr, swirl);
        fyaw = mix(yaw, Math.atan2(-Math.sin(an), Math.cos(an)), swirl);
      }
      if (eye[1] < 0) { var ex = x - eye[0], ez = z - eye[2], ed = Math.hypot(ex, ez, (sy0 - eye[1]) * 0.6), sh = sc.shy; // a swimmer close by: they slip aside, then drift back
        if (ed < sh * 2 && ed > 0.01) { var push = (1 - ed / (sh * 2)) * sh * (1 - smooth((sy0 - eye[1] - 0.5) / 1.2)); x += ex / ed * push; z += ez / ed * push; var da = Math.atan2(ex, ez) - fyaw; da = Math.atan2(Math.sin(da), Math.cos(da)); fyaw += da * Math.min(1, push / sh) * 0.6; } }
      var floor = groundY(x, z); if (sc.top != null) floor = Math.max(floor, sc.top + 0.15);
      var y = clamp(mix(sy0 + f.oy * sc.tight * 0.45, sy0 + ballY, lure ? swirl : 0) + Math.sin(t * 0.5 + f.ph * 2) * (sc.face != null ? 0.03 : 0.15), floor + (sc.face != null ? 0.30 : L * 0.6 + 0.15), -0.25);
      if (floor > -0.3) return;
      var o = O.n * 8; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = L * f.sz; d[o + 4] = fyaw + Math.sin(t * 0.9 + f.ph) * 0.18; d[o + 5] = f.id % 997; d[o + 6] = 0.92 + 0.16 * Math.sin(f.ph * 3); d[o + 7] = 0; O.n++;
      if (lure && swirl > 0.3 && (O.n + 1) * 8 <= d.length) { // under a lamp the ball is twice as thick: a second fish across the ring from this one
        var a2 = an + 2.6 + f.oz * 0.5, r2 = rr * (0.55 + 0.3 * (f.oz * 0.5 + 0.5)), y2 = clamp(sy0 - ballY * 0.8 + f.oz * 0.35, floor + L * 0.6 + 0.15, -0.25);
        o = O.n * 8; d[o] = cx + Math.cos(a2) * r2; d[o + 1] = y2; d[o + 2] = cz + Math.sin(a2) * r2; d[o + 3] = L * (1.8 - f.sz); d[o + 4] = Math.atan2(-Math.sin(a2), Math.cos(a2)) + Math.sin(t * 1.1 + f.ph) * 0.2; d[o + 5] = (f.id + 500) % 997; d[o + 6] = 0.92 + 0.16 * Math.cos(f.ph * 3); d[o + 7] = 0; O.n++;
      }
    });
  });
};
})();

