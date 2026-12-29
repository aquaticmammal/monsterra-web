
// Bahr Ghazza: the seabed. Low kurkar (sandstone) reefs furred with sea lettuce and pink coralline turf,
// meadows of seagrass on the sand, Padina fans and urchins in the rock. Plants are instanced and only the
// ones near the eye are drawn.
(function () {
'use strict';
var E = ENG, M = E.math, B = E.MeshBuilder, clamp = M.clamp, mix = M.mix, smooth = M.smooth;
var BED = window.SEABED = {};
function hash2(x, z) { var s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function vn(x, z) {
  var xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return mix(mix(hash2(xi, zi), hash2(xi + 1, zi), u), mix(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), u), v);
}

// ---------- shapes ----------
// a kurkar boulder: a squat lumpy dome, flat-ish on top, undercut at the foot
function rockInto(b, cx, cy, cz, rx, ry, rz, seed) {
  var LAT = 6, LON = 12, ids = [], r, i;
  for (r = 0; r <= LAT; r++) {
    var v = r / LAT, phi = -0.35 + v * (Math.PI * 0.5 + 0.35), ring = [];
    for (i = 0; i < LON; i++) {
      var th = i / LON * Math.PI * 2, ct = Math.cos(th), st = Math.sin(th);
      var n = vn(ct * 1.7 + seed, st * 1.7 + v * 2.1) * 0.55 + vn(ct * 4.1 + seed * 2, st * 4.1 + v * 5) * 0.25;
      var k = 0.72 + n * 0.55, top = Math.pow(Math.sin(Math.max(phi, 0)), 1.0);
      var rr = Math.cos(phi) * k * (phi < 0 ? 0.88 : 1), yy = Math.sin(phi) * (0.7 + n * 0.5) * (1 - top * 0.25);
      var shelf = Math.floor(yy * 3) / 3; yy = mix(yy, shelf + 0.08, 0.55); if (yy > 0.62) yy = 0.62 + (yy - 0.62) * 0.15; rr *= 1 + (hash2(i * 1.7 + seed, r) - 0.5) * 0.18;
      ring.push(b.add([cx + ct * rr * rx, cy + yy * ry, cz + st * rr * rz], [th / 6.283, v]));
    }
    ids.push(ring);
  }
  var cap = b.add([cx, cy + ry * 0.92, cz], [0.5, 1]);
  for (r = 0; r < LAT; r++) for (i = 0; i < LON; i++) { var nx = (i + 1) % LON; b.quad(ids[r][i], ids[r][nx], ids[r + 1][nx], ids[r + 1][i]); }
  for (i = 0; i < LON; i++) b.tri(ids[LAT][i], ids[LAT][(i + 1) % LON], cap);
}
// a seagrass clump: long flat ribbons (Cymodocea) rising from one point, leaning out a little
function grassClump(n, len, wid, spread) {
  var b = new B(), r = M.rng(7 + n);
  for (var k = 0; k < n; k++) {
    var a = r() * 6.283, lean = 0.12 + r() * spread, L = len * (0.6 + r() * 0.6), seg = 4;
    var ox = Math.cos(a) * 0.06, oz = Math.sin(a) * 0.06, px = -Math.sin(a), pz = Math.cos(a), prev = null;
    for (var s = 0; s <= seg; s++) {
      var t = s / seg, w = wid * (1 - t * 0.35), y = L * t, x = ox + Math.cos(a) * lean * L * t * t, z = oz + Math.sin(a) * lean * L * t * t;
      var i0 = b.add([x - px * w, y, z - pz * w], [k + 0.0, t]), i1 = b.add([x + px * w, y, z + pz * w], [k + 0.5, t]);
      if (prev) b.quad(prev[0], prev[1], i1, i0);
      prev = [i0, i1];
    }
  }
  return b.finish();
}
// Halophila: tiny paddle leaves in pairs along a creeping runner
function halophila() {
  var b = new B(), r = M.rng(19);
  for (var k = 0; k < 14; k++) {
    var x = (r() - 0.5) * 0.9, z = (r() - 0.5) * 0.9, h = 0.04 + r() * 0.05;
    [-1, 1].forEach(function (s) {
      var a = r() * 6.283, dx = Math.cos(a) * 0.05 * s, dz = Math.sin(a) * 0.05 * s, L = 0.07;
      var c0 = b.add([x, h * 0.4, z], [0, 0]), c1 = b.add([x + dx * 2 - dz, h, z + dz * 2 + dx], [0.5, 0.5]), c2 = b.add([x + dx * 2 * (1 + L * 9), h * 1.2, z + dz * 2 * (1 + L * 9)], [1, 1]), c3 = b.add([x + dx * 2 + dz, h, z + dz * 2 - dx], [0.5, 0.5]);
      b.quad(c0, c1, c2, c3);
    });
  }
  return b.finish();
}
// Padina: a little brown fan, banded, curled into a funnel
function padina() {
  var b = new B(), ids = [], R = 4, A = 9;
  for (var r = 0; r <= R; r++) { ids[r] = [];
    for (var i = 0; i <= A; i++) {
      var t = r / R, a = -1.3 + 2.6 * i / A, rad = 0.02 + t * 0.10;
      ids[r].push(b.add([Math.sin(a) * rad, 0.02 + t * 0.10 + Math.cos(a * 1.6) * t * 0.03, Math.cos(a) * rad * 0.45 - t * t * 0.03], [i / A, t]));
    } }
  for (r = 0; r < R; r++) for (var j = 0; j < A; j++) b.quad(ids[r][j], ids[r][j + 1], ids[r + 1][j + 1], ids[r + 1][j]);
  return b.finish();
}
// Cystoseira (Ericaria): the bushy brown weed of the Levant's rocky shallows, branched fronds rising from a holdfast,
// knobbly with little side shoots, the tips catching the light blue-green
function cysto() {
  var b = new B(), r = M.rng(31);
  for (var k = 0; k < 8; k++) {
    var a = k / 8 * 6.283 + r() * 0.5, lean = 0.18 + r() * 0.35, L = 0.32 + r() * 0.30, seg = 4, w = 0.035;
    var px = -Math.sin(a), pz = Math.cos(a), prev = null, pts = [];
    for (var s = 0; s <= seg; s++) {
      var t = s / seg, x = Math.cos(a) * lean * L * t, z = Math.sin(a) * lean * L * t, y = L * t, ww = w * (1 - t * 0.5);
      var i0 = b.add([x - px * ww, y, z - pz * ww], [k, t]), i1 = b.add([x + px * ww, y, z + pz * ww], [k + 0.5, t]);
      if (prev) b.quad(prev[0], prev[1], i1, i0);
      prev = [i0, i1]; pts.push([x, y, z, t]);
    }
    for (var q = 1; q < pts.length; q++) {               // side shoots: a small leaf off each joint
      var P = pts[q], sd = q % 2 ? 1 : -1, ln = 0.07 + r() * 0.05, tx = P[0] + px * sd * ln, tz = P[2] + pz * sd * ln, ty = P[1] + ln * 0.8;
      var c0 = b.add([P[0], P[1], P[2]], [k, P[3]]), c1 = b.add([P[0], P[1] + 0.04, P[2]], [k, P[3]]), c2 = b.add([tx, ty, tz], [k, Math.min(1, P[3] + 0.2)]);
      b.tri(c0, c1, c2);
    }
  }
  return b.finish();
}
// a sea urchin: a dark ball bristling with spines
function urchin() {
  var b = new B(); E.appendMesh(b, E.createOrb([0, 0.035, 0], 0.045, 0.8));
  var r = M.rng(3);
  for (var k = 0; k < 26; k++) {
    var u = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - u * u), d = [s * Math.cos(a), Math.abs(u) * 0.9 + 0.1, s * Math.sin(a)];
    var c = [d[0] * 0.04, 0.035 + d[1] * 0.03, d[2] * 0.04], tip = [c[0] + d[0] * 0.07, c[1] + d[1] * 0.07, c[2] + d[2] * 0.07];
    var p0 = b.add([c[0] + 0.006, c[1], c[2]], [0, 0]), p1 = b.add([c[0] - 0.006, c[1], c[2] + 0.004], [0, 0]), p2 = b.add(tip, [0, 1]);
    b.tri(p0, p1, p2); var q0 = b.add([c[0] + 0.006, c[1], c[2]], [0, 0]), q1 = b.add([c[0] - 0.006, c[1], c[2] + 0.004], [0, 0]), q2 = b.add(tip, [0, 1]); b.tri(q1, q0, q2);
  }
  return b.finish();
}

// a low lump of kurkar rubble, broken off the ridges and half sunk in the sand; a smaller one leaning on it
function lump(b, cx, cz, rx, ry, rz, seed) {
  var LAT = 3, LON = 6, ids = [], r, i;
  for (r = 0; r <= LAT; r++) {
    var v = r / LAT, phi = -0.25 + v * (Math.PI * 0.5 + 0.25), ring = [];
    for (i = 0; i < LON; i++) {
      var th = i / LON * Math.PI * 2 + seed, n = 0.70 + hash2(i * 3.1 + seed, r * 1.7) * 0.6;
      ring.push(b.add([cx + Math.cos(th) * Math.cos(phi) * rx * n, Math.max(-0.1, Math.sin(phi)) * ry * (0.75 + 0.35 * n) * (r === LAT ? 0.85 : 1), cz + Math.sin(th) * Math.cos(phi) * rz * n], [i / LON, v]));
    }
    ids.push(ring);
  }
  var cap = b.add([cx, ry * 0.9, cz], [0.5, 1]);
  for (r = 0; r < LAT; r++) for (i = 0; i < LON; i++) { var nx = (i + 1) % LON; b.quad(ids[r][i], ids[r][nx], ids[r + 1][nx], ids[r + 1][i]); }
  for (i = 0; i < LON; i++) b.tri(ids[LAT][i], ids[LAT][(i + 1) % LON], cap);
}
function rubble() { var b = new B(); lump(b, 0, 0, 0.5, 0.32, 0.42, 1.3); lump(b, 0.48, 0.18, 0.24, 0.18, 0.2, 4.1); return b.finish(); }
// a sand star (Astropecten): five flat arms edged with pale spines, lying flat on the sand; 1 unit across
function sandStar() {
  var b = new B(), c = b.add([0, 0.05, 0], [0.5, 1]);
  for (var k = 0; k < 5; k++) {
    var a = k / 5 * 6.283, a1 = a - 0.42, a2 = a + 0.42, ca = Math.cos(a), sa = Math.sin(a);
    var l = b.add([Math.cos(a1) * 0.13, 0.035, Math.sin(a1) * 0.13], [0.0, 0.7]), m = b.add([ca * 0.28, 0.045, sa * 0.28], [0.5, 0.55]);
    var rr = b.add([Math.cos(a2) * 0.13, 0.035, Math.sin(a2) * 0.13], [1.0, 0.7]), tip = b.add([ca * 0.5, 0.012, sa * 0.5], [0.5, 0.0]);
    var el = b.add([ca * 0.28 - sa * 0.085, 0.012, sa * 0.28 + ca * 0.085], [0.0, 0.35]), er = b.add([ca * 0.28 + sa * 0.085, 0.012, sa * 0.28 - ca * 0.085], [1.0, 0.35]);
    b.tri(c, l, m); b.tri(c, m, rr); b.tri(l, el, m); b.tri(m, er, rr); b.tri(el, tip, m); b.tri(m, tip, er);
  }
  return b.finish();
}
// a sea cucumber (Holothuria polii): a soft black sausage, warty with white-tipped papillae, lying in a gentle S; 1 unit long
function cucumber() {
  var b = new B(), NZ = 9, NA = 7, ids = [];
  for (var i = 0; i <= NZ; i++) {
    var t = i / NZ, z = -0.5 + t, w = Math.pow(Math.sin(Math.PI * (0.06 + t * 0.88)), 0.45) * (0.10 + 0.02 * Math.sin(t * 9.0)), bx = Math.sin(t * 5.0) * 0.06, ring = [];
    for (var j = 0; j <= NA; j++) { var a = j / NA * 6.283, c = Math.cos(a), sn = Math.sin(a);
      ring.push(b.add([bx + sn * w * 1.15, w * 0.85 + c * w * (c > 0 ? 0.85 : 0.55), z], [j / NA, t])); }
    ids.push(ring);
  }
  for (i = 0; i < NZ; i++) for (var q = 0; q < NA; q++) b.quad(ids[i][q], ids[i + 1][q], ids[i + 1][q + 1], ids[i][q + 1]);
  return b.finish();
}
// a scatter of empty shells, the bittersweets and cockles that wash about the bed: a pale patch a hand or two across
function shells() {
  var b = new B(), r = M.rng(77);
  for (var k = 0; k < 9; k++) {
    var x = (r() - 0.5) * 0.7, z = (r() - 0.5) * 0.7, R = 0.025 + r() * 0.03, a0 = r() * 6.283, up = r() < 0.5 ? 1 : 0.3;
    var c = b.add([x, R * 0.55 * up + 0.004, z], [0.5, 1]), ring = [];
    for (var i = 0; i <= 5; i++) { var a = a0 + i / 5 * 5.0 - 2.5; ring.push(b.add([x + Math.cos(a) * R, 0.004, z + Math.sin(a) * R * 0.85], [i / 5, 0])); }
    for (i = 0; i < 5; i++) b.tri(c, ring[i], ring[i + 1]);
  }
  return b.finish();
}

// ---------- where things grow ----------
var CELL = 30;
BED.rock = rockInto;
BED.build = function () {
  var H = HARBOUR, r = M.rng(9091), rocks = new B(), out = { kinds:{}, rocks:null };
  var KINDS = ['cymo', 'halo', 'padina', 'urchin', 'ulva', 'cysto', 'stone', 'star', 'cucumber', 'shells'];
  KINDS.forEach(function (k) { out.kinds[k] = { cells:{}, total:0 }; });
  function put(k, x, y, z, s, turn, tint) {
    var key = Math.floor(x / CELL) + ',' + Math.floor(z / CELL), K = out.kinds[k], c = K.cells[key] || (K.cells[key] = []);
    c.push(x, y, z, s, turn, (K.total * 13) % 997, tint, 0); K.total++;
  }
  var reefs = [];
  // kurkar ridges run along the coast, a little offshore: chains of boulders
  for (var ri = 0; ri < 26; ri++) {
    var x0 = (r() - 0.5) * 760, z0 = -150 - r() * 260, along = r() * 0.6 - 0.3, n = 3 + Math.floor(r() * 7);
    for (var q = 0; q < n; q++) {
      var x = x0 + q * 5.5 * Math.cos(along) + (r() - 0.5) * 3, z = z0 + q * 5.5 * Math.sin(along) + (r() - 0.5) * 3;
      var gy = H.groundY(x, z);
      if (gy > -1.6 || gy < -11 || H.armDist(x, z) < 9) continue;
      var rx = 1.6 + r() * 3.2, ry = 0.7 + r() * 1.4, rz = 1.4 + r() * 2.6;
      rockInto(rocks, x, gy - 0.3, z, rx, ry, rz, r() * 50);
      reefs.push([x, gy, z, Math.max(rx, rz), gy - 0.3 + ry * 0.92, rx, rz]);
    }
  }
  // a few rocks near the arms' feet and the jetties inside the basin
  for (var k2 = 0; k2 < 40; k2++) {
    var bx = (r() - 0.5) * 120, bz = -20 - r() * 140, by = H.groundY(bx, bz);
    if (by > -1.2 || H.armDist(bx, bz) < 6 || H.armDist(bx, bz) > 16) continue;
    var s2 = 0.8 + r() * 1.4; rockInto(rocks, bx, by - 0.2, bz, s2 * 1.3, s2 * 0.8, s2, r() * 50); reefs.push([bx, by, bz, s2 * 1.3, by - 0.2 + s2 * 0.8 * 0.92, s2 * 1.3, s2]);
  }
  // grouper holes: at the foot of every sixth ridge boulder a squashed block of kurkar has broken away and settled
  // tilted, its inner edge sunk in the sand against the boulder, its outer lip lifted: an undercut cavity in deep
  // shade facing the open sand, with a little rubble at its back (its own random, so nothing else moves)
  var rd = M.rng(6161), dens = [], denRocks = [];
  function tilted(cx, cy, cz, r0, ry, dx, dz, along, th, seed) {   // a rock tipped up about the line through its inner edge
    var n0 = rocks.p.length / 3; rockInto(rocks, cx, cy, cz, r0, ry, r0, seed);
    var P = rocks.p, pvx = cx - dx * r0, pvz = cz - dz * r0, c = Math.cos(th), sn = Math.sin(th);
    for (var q = n0; q < P.length / 3; q++) { var x = P[q * 3] - pvx, y = P[q * 3 + 1] - cy, z = P[q * 3 + 2] - pvz, sd = x * dx + z * dz, lx = x - dx * sd, lz = z - dz * sd;
      var s2 = sd * c - y * sn, y2 = sd * sn + y * c; P[q * 3] = pvx + dx * s2 + lx * along; P[q * 3 + 1] = cy + y2; P[q * 3 + 2] = pvz + dz * s2 + lz * along; }
  }
  reefs.forEach(function (rf, ri) { if (ri % 6 !== 1 || rf[1] > -3.5) return;
    var R = Math.max(rf[5] || rf[3], rf[6] || rf[3]), a = rd() * 6.283, dx = Math.cos(a), dz = Math.sin(a), out0 = R * 1.42 + 0.7;
    var hx = rf[0] + dx * out0, hz = rf[2] + dz * out0;
    if (H.armDist(hx, hz) < 8 || H.groundY(hx, hz) > -3.2) return;
    var g = H.groundY(hx, hz), rr = 1.40 + rd() * 0.25;
    tilted(hx + dx * (rr - 1.5), g + 0.18, hz + dz * (rr - 1.5), rr, 0.72, dx, dz, 1.25, 0.55, rd() * 50);
    rockInto(rocks, hx - dx * 0.95, g - 0.15, hz - dz * 0.95, 0.55, 0.55, 0.55, rd() * 50);   // rubble at the back of the hole
    denRocks.push([hx, g, hz, rr * 1.2, g + 1.4, rr * 1.2, rr * 1.2]);
    dens.push([hx - dx * 0.1, g, hz - dz * 0.1, Math.atan2(dx, dz)]);
  });
  BED.denRocks = denRocks;
  BED.dens = dens;
  out.rocks = rocks.finish(); out.reefs = reefs; BED.reefs = reefs;
  // life on the reefs: urchins in the cracks, Padina and sea lettuce on the tops
  reefs.forEach(function (rf) {
    for (var u = 0; u < 6; u++) { var a = r() * 6.283, d = rf[3] * (0.85 + r() * 0.3), ux = rf[0] + Math.cos(a) * d, uz = rf[2] + Math.sin(a) * d; put('urchin', ux, H.groundY(ux, uz), uz, 1.4 + r() * 0.8, r() * 6, 0.85 + r() * 0.3); }
    for (u = 0; u < 7; u++) { a = r() * 6.283; d = rf[3] * (0.75 + r() * 0.5); var cxx = rf[0] + Math.cos(a) * d, czz = rf[2] + Math.sin(a) * d; put('cysto', cxx, H.groundY(cxx, czz) - 0.03, czz, 1.0 + r() * 1.0, r() * 6.283, 0.8 + r() * 0.4); }
    for (u = 0; u < 2; u++) put('cysto', rf[0] + (r() - 0.5) * rf[3] * 0.3, rf[4] - 0.12, rf[2] + (r() - 0.5) * rf[3] * 0.3, 0.9 + r() * 0.8, r() * 6.283, 0.8 + r() * 0.4);
    for (u = 0; u < 9; u++) { a = r() * 6.283; d = rf[3] * (0.6 + r() * 0.8); var px = rf[0] + Math.cos(a) * d, pz = rf[2] + Math.sin(a) * d; put(r() < 0.6 ? 'padina' : 'ulva', px, H.groundY(px, pz), pz, 1.4 + r() * 1.6, r() * 6, 0.8 + r() * 0.4); }
  });
  // seagrass meadows: patchy, on sand between 2 and 12 m
  for (var m = 0; m < 60000; m++) {
    var gx = (r() - 0.5) * 820, gz = -40 - r() * 400, g = H.groundY(gx, gz);
    if (g > -2.5 || g < -12 || H.armDist(gx, gz) < 7) continue;
    var patch = vn(gx * 0.035, gz * 0.035) * 0.7 + vn(gx * 0.11, gz * 0.11) * 0.3;
    if (patch < 0.45 + 0.12 * smooth((g + 4) / 1.5)) continue;   // thin at its shallow edge, from 2.5 m; full by 4 m
    var deep = g < -6;
    var kind = deep && r() < 0.35 ? 'halo' : (patch > 0.58 ? 'cymo' : 'halo');
    for (var cl = 0; cl < 5; cl++) { var cx2 = gx + (r() - 0.5) * 1.6, cz2 = gz + (r() - 0.5) * 1.6; put(kind, cx2, H.groundY(cx2, cz2) - 0.02, cz2, 0.8 + r() * 0.7, r() * 6.283, 0.82 + r() * 0.36); }
  }
  // the open sand is not bare: rubble fallen from the ridges lying in drifts, shell patches, sand stars and sea cucumbers
  reefs.forEach(function (rf) { for (var u = 0; u < 4; u++) { var a = r() * 6.283, d = rf[3] * (1.1 + r() * 0.9), sx = rf[0] + Math.cos(a) * d, sz = rf[2] + Math.sin(a) * d; put('stone', sx, H.groundY(sx, sz) - 0.06, sz, 0.35 + r() * 0.7, r() * 6.283, 0.8 + r() * 0.4); } });
  for (var sc = 0; sc < 40000; sc++) {
    var ox = (r() - 0.5) * 960, oz = -30 - r() * 420, og = H.groundY(ox, oz);
    if (og > -1.4 || og < -12 || H.armDist(ox, oz) < 6) continue;
    var gp = vn(ox * 0.035, oz * 0.035) * 0.7 + vn(ox * 0.11, oz * 0.11) * 0.3, open = gp < 0.5, rub = vn(ox * 0.05 + 40, oz * 0.05);
    if (rub > 0.78 || r() < 0.02) { for (var st = 0; st < (rub > 0.78 ? 2 + Math.floor((rub - 0.78) * 20) : 1); st++) { var sx2 = ox + (r() - 0.5) * 6, sz2 = oz + (r() - 0.5) * 6; put('stone', sx2, H.groundY(sx2, sz2) - 0.06, sz2, 0.25 + r() * r() * 1.1, r() * 6.283, 0.8 + r() * 0.4); } }
    var sh = vn(ox * 0.08 + 9, oz * 0.08 - 3);
    if (sh > 0.6 || r() < 0.1) for (st = 0; st < (sh > 0.6 ? 3 : 1); st++) { sx2 = ox + (r() - 0.5) * 4; sz2 = oz + (r() - 0.5) * 4; put('shells', sx2, H.groundY(sx2, sz2) + 0.015, sz2, 0.8 + r() * 0.8, r() * 6.283, 0.8 + r() * 0.4); }
    if (open && r() < 0.05) put('star', ox, og + 0.04, oz, 0.24 + r() * 0.12, r() * 6.283, 0.8 + r() * 0.4);
    if (r() < (open ? 0.03 : 0.05)) put('cucumber', ox, og + 0.01, oz, 0.26 + r() * 0.14, r() * 6.283, 0.8 + r() * 0.4);
  }
  // more sand stars (Astropecten aranciacus, the big orange one, to half a metre across): out on the open sand,
  // often a few together; their own random so everything else stays where it was
  var rs = M.rng(4417);
  for (var sp = 0; sp < 16000; sp++) {
    var tx = (rs() - 0.5) * 960, tz = -30 - rs() * 420;
    if (vn(tx * 0.035, tz * 0.035) * 0.7 + vn(tx * 0.11, tz * 0.11) * 0.3 >= 0.47) continue;   // bare sand only, a little in from the meadows' edge
    var tg = H.groundY(tx, tz); if (tg > -1.4 || tg < -12 || H.armDist(tx, tz) < 6) continue;
    for (var sn = 0, sN = 1 + Math.floor(rs() * rs() * 4); sn < sN; sn++) { var qx = tx + (rs() - 0.5) * 2.5, qz = tz + (rs() - 0.5) * 2.5;
      put('star', qx, H.groundY(qx, qz) + 0.04, qz, 0.30 + rs() * 0.20, rs() * 6.283, 0.85 + rs() * 0.3); }
  }
  // each cell's instances packed into one typed array: a fifth of the memory of the plain arrays they grew in
  KINDS.forEach(function (k) { var C = out.kinds[k].cells; for (var key in C) C[key] = new Float32Array(C[key]); });
  out.meshes = { cymo:grassClump(10, 0.85, 0.028, 0.30), halo:halophila(), padina:padina(), urchin:urchin(), ulva:grassClump(6, 0.18, 0.06, 0.9), cysto:cysto(), stone:rubble(), star:sandStar(), cucumber:cucumber(), shells:shells() };
  return out;
};
// a map of the bed for the sea's colour from above: seagrass density in r, reef rock in g
BED.bedMap = function (reefs) {
  var H = HARBOUR, W = 256, Hh = 128, d = new Uint8Array(W * Hh * 4);
  for (var j = 0; j < Hh; j++) for (var i = 0; i < W; i++) {
    var x = -512 + (i + 0.5) * 4, z = -512 + (j + 0.5) * 4, g = H.groundY(x, z), o = (j * W + i) * 4, grass = 0;
    if (g <= -2.5 && g >= -12 && H.armDist(x, z) >= 7) { var patch = vn(x * 0.035, z * 0.035) * 0.7 + vn(x * 0.11, z * 0.11) * 0.3; grass = smooth((patch - 0.42 - 0.12 * smooth((g + 4) / 1.5)) / 0.14) * smooth((-2.5 - g) / 1.5); }
    var rock = 0; for (var k = 0; k < reefs.length; k++) { var q = reefs[k], ex = (x - q[0]) / ((q[5] || q[3]) * 1.15 + 1), ez = (z - q[2]) / ((q[6] || q[3]) * 1.15 + 1), e = ex * ex + ez * ez; if (e < 1) rock = Math.max(rock, 1 - e * e); }
    d[o] = Math.round(grass * 255); d[o + 1] = Math.round(rock * 255); d[o + 3] = 255;
  }
  BED.map = { data:d, w:W, h:Hh };
  return BED.map;
};
// what lies under a point: {grass, rock}, 0..1, smoothed from the map
BED.bedAt = function (x, z) {
  var m = BED.map; if (!m) return { grass:0, rock:0 };
  var fx = clamp((x + 512) / 4 - 0.5, 0, m.w - 1.001), fz = clamp((z + 512) / 4 - 0.5, 0, m.h - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, D = m.data;
  function at(c) { var a = (j * m.w + i) * 4 + c, b = a + 4, e = a + m.w * 4, f = e + 4; return ((D[a] * (1 - u) + D[b] * u) * (1 - v) + (D[e] * (1 - u) + D[f] * u) * v) / 255; }
  return { grass:at(0), rock:at(1) };
};
// gather the plants of the cells round the eye into each kind's instance array
var SMALL = { shells:0.55, star:0.9, cucumber:0.7, stone:0.85 };   // the little things of the sand only need gathering nearer the eye
BED.gather = function (S, eye, range0, out) {
  for (var k in S.kinds) {
    var range = range0 * (SMALL[k] ? SMALL[k] * (window.LOADK || 1) : 1);
    var c0x = Math.floor((eye[0] - range) / CELL), c1x = Math.floor((eye[0] + range) / CELL), c0z = Math.floor((eye[2] - range) / CELL), c1z = Math.floor((eye[2] + range) / CELL);
    var K = S.kinds[k], O = out[k], n = 0, d = O.data, max = d.length / 8;
    for (var cx = c0x; cx <= c1x; cx++) for (var cz = c0z; cz <= c1z; cz++) {
      var c = K.cells[cx + ',' + cz]; if (!c) continue;
      var m = Math.min(c.length / 8, max - n); if (m <= 0) continue;
      d.set(c.length / 8 > m ? c.subarray(0, m * 8) : c, n * 8); n += m;
    }
    O.n = n;
  }
};
})();

