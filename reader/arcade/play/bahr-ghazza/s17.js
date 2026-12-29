
// Bahr Ghazza: the big sea life recorded off Gaza's coast (Abd Rabou et al. 2023 and others): turtles, dolphins,
// rays, nomad jellyfish, the ocean sunfish, the silver-cheeked toadfish. Each is one animal on its own path.
// uv.x carries the part (floor) and runs along it (fract); the shader (mat 24) moves and paints by uKind.
(function () {
'use strict';
var E = ENG, M = E.math, B = E.MeshBuilder, clamp = M.clamp, mix = M.mix;
var CR = window.CREATURES = {};

// a body lofted along z from tail (z0) to snout (z1); prof(t) -> [halfWidth, halfHeight, yOffset]
function loft(b, part, z0, z1, NZ, NA, prof, flatBelly) {
  var ids = [];
  for (var i = 0; i <= NZ; i++) {
    var t = i / NZ, z = mix(z0, z1, t), p = prof(t), ring = [];
    for (var j = 0; j <= NA; j++) {
      var a = j / NA * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), y = -c * p[1];
      if (flatBelly && c > 0) y *= flatBelly;
      ring.push(b.add([s * p[0], y + p[2], z], [part + t * 0.999, 0.5 - 0.5 * c]));
    }
    ids.push(ring);
  }
  for (i = 0; i < NZ; i++) for (j = 0; j < NA; j++) b.quad(ids[i][j], ids[i + 1][j], ids[i + 1][j + 1], ids[i][j + 1]);
}
function fin(b, part, pts, v) { // a flat fin, both faces, from a fan of points (first is the root)
  function face() { return pts.map(function (p, k) { return b.add(p, [part + (k === 0 ? 0 : 0.5 + 0.49 * k / pts.length), v == null ? 0.5 : v]); }); }
  var A = face(), Bf = face();
  for (var k = 1; k < A.length - 1; k++) { b.tri(A[0], A[k], A[k + 1]); b.tri(Bf[0], Bf[k + 1], Bf[k]); }
}
function flipper(b, part, pts) { // a fin whose uv runs root to tip (u) and leading edge to trailing edge (v), for its scales
  var r0 = pts[0], md = 0; pts.forEach(function (p) { md = Math.max(md, Math.hypot(p[0] - r0[0], p[2] - r0[2])); });
  function face() { return pts.map(function (p, k) { return b.add(p, [part + Math.min(0.999, Math.hypot(p[0] - r0[0], p[2] - r0[2]) / md), k / (pts.length - 1)]); }); }
  var A = face(), Bf = face();
  for (var k = 1; k < A.length - 1; k++) { b.tri(A[0], A[k], A[k + 1]); b.tri(Bf[0], Bf[k + 1], Bf[k]); }
}
var sinp = function (t, e) { return Math.pow(Math.sin(Math.PI * clamp(t, 0, 1)), e); };

// ---------- the animals ----------
function turtle() { // shell part 0, skin part 1, front flippers part 2, rear flippers part 3; 1 m long
  var b = new B();
  loft(b, 0, -0.48, 0.42, 14, 18, function (t) { var w = sinp(0.04 + t * 0.92, 0.45) * (0.82 + 0.22 * t); return [w * 0.42, w * 0.13, 0.06]; }, 0.30);
  loft(b, 1, 0.30, 0.66, 8, 10, function (t) { var w = (t < 0.35 ? 0.075 : 0.075 + Math.sin((t - 0.35) / 0.65 * Math.PI) * 0.045) * (t > 0.9 ? Math.sqrt(Math.max(0.02, 1 - (t - 0.9) / 0.1)) : 1); return [w * 1.05, w * 0.85, 0.05 + t * 0.03]; });
  [-1, 1].forEach(function (s) {
    flipper(b, 2, [[s * 0.30, 0.02, 0.22], [s * 0.42, 0.03, 0.30], [s * 0.62, 0.02, 0.18], [s * 0.78, 0.0, 0.02], [s * 0.86, -0.01, -0.10], [s * 0.60, 0.0, 0.00], [s * 0.36, 0.0, 0.08]]);
    flipper(b, 3, [[s * 0.24, 0.0, -0.34], [s * 0.34, 0.0, -0.32], [s * 0.46, -0.01, -0.50], [s * 0.30, -0.01, -0.52], [s * 0.20, 0.0, -0.42]]);
  });
  return b.finish();
}
function dolphin() { // body 0, flukes and fins 1; 2.5 m
  var b = new B();
  loft(b, 0, -1.15, 1.25, 20, 14, function (t) {
    var w = t < 0.2 ? 0.04 + t * 0.55 : t > 0.86 ? 0.15 * (1 - (t - 0.86) / 0.14 * 0.55) : 0.15 + 0.10 * Math.sin(Math.PI * (t - 0.2) / 0.66);
    if (t > 0.93) w *= 0.55; return [w * 1.0, w * 1.15, 0];
  });
  fin(b, 1, [[0, 0.20, 0.05], [0, 0.48, -0.25], [0, 0.42, -0.30], [0, 0.20, -0.30]]);
  [-1, 1].forEach(function (s) {
    fin(b, 1, [[0, 0, -1.10], [s * 0.36, 0, -1.40], [s * 0.30, 0, -1.30], [s * 0.04, 0, -1.22]]);
    fin(b, 1, [[s * 0.14, -0.12, 0.55], [s * 0.42, -0.24, 0.30], [s * 0.36, -0.22, 0.22], [s * 0.14, -0.14, 0.38]]);
  });
  return b.finish();
}
function ray(span, tail) { // a flat diamond: disc 0, tail 1; span in metres across
  var b = new B(), N = 10, A = 14, ids = [];
  for (var i = 0; i <= N; i++) { var t = i / N, row = []; // t from back to front
    var half = span * 0.5 * Math.pow(Math.sin(Math.PI * t), 0.8) * (t > 0.6 ? 1 - (t - 0.6) * 0.6 : 1);
    for (var j = 0; j <= A; j++) { var u = j / A * 2 - 1, x = u * half, th = (1 - u * u) * (span > 2 ? 0.07 : 0.03) * span * Math.sin(Math.PI * t);
      row.push([b.add([x, th, mix(-span * 0.32, span * 0.40, t)], [t * 0.999, 0.75]), b.add([x, -th * 0.4, mix(-span * 0.32, span * 0.40, t)], [t * 0.999, 0.25])]); }
    ids.push(row); }
  for (i = 0; i < N; i++) for (j = 0; j < A; j++) { b.quad(ids[i][j][0], ids[i + 1][j][0], ids[i + 1][j + 1][0], ids[i][j + 1][0]); b.quad(ids[i][j][1], ids[i][j + 1][1], ids[i + 1][j + 1][1], ids[i + 1][j][1]); }
  loft(b, 1, -span * 0.32 - tail, -span * 0.30, 6, 6, function (t) { var w = 0.006 + t * 0.03 * span; return [w, w, 0]; });
  return b.finish();
}
function guitarfish() { // a shark-like body with a flat, shovel-shaped head; 1 m
  var b = new B();
  loft(b, 0, -0.55, 0.45, 14, 12, function (t) { var w = t > 0.45 ? 0.08 + (t - 0.45) * 0.42 * (t > 0.85 ? (1 - t) / 0.15 : 1) : 0.03 + t * 0.12; return [w * 1.5, Math.min(w, 0.07) * 0.7, 0]; }, 0.4);
  fin(b, 1, [[0, 0.05, -0.15], [0, 0.16, -0.24], [0, 0.05, -0.28]]);
  fin(b, 1, [[0, 0.04, -0.36], [0, 0.13, -0.44], [0, 0.04, -0.46]]);
  fin(b, 1, [[0, 0.0, -0.52], [0, 0.10, -0.64], [0, -0.04, -0.62]]);
  return b.finish();
}
function jelly(lite) { // a heavy domed bell (part 0); under it eight frilled oral arms with long filaments (part 1).
  // Rhopilema is a rhizostome: no tentacles round the bell's rim, the trailing threads hang from the mouth arms.
  // lite: the same shape with fewer rings, for the swarm drawn many at a time
  var b = new B(), R = lite ? 4 : 6, A = lite ? 12 : 16, ids = [];
  for (var r = 0; r <= R; r++) { var t = r / R, ring = [];
    for (var j = 0; j <= A; j++) { var a = j / A * 6.283, rad = Math.sin(t * 1.45) * 0.24 + 0.01, y = Math.cos(t * 1.45) * 0.23;   // a heavy, nearly hemispherical bell
      if (r === R) rad *= 1.0 + 0.06 * Math.sin(a * 16.0);   // the scalloped margin
      ring.push(b.add([Math.cos(a) * rad, y, Math.sin(a) * rad], [t * 0.999, j / A])); }   // v: round the bell
    ids.push(ring); }
  for (r = 0; r < R; r++) for (j = 0; j < A; j++) b.quad(ids[r][j], ids[r + 1][j], ids[r + 1][j + 1], ids[r][j + 1]);
  // the underside of the bell, so a swimmer below sees a bell and not an empty rim
  var inn = ids.map(function (ring) { return ring.map(function (q) { var P = b.p; return b.add([P[q * 3] * 0.965, P[q * 3 + 1] * 0.95 - 0.006, P[q * 3 + 2] * 0.965], [b.uv[q * 2], b.uv[q * 2 + 1] + 2.0]); }); });   // v + 2 marks the inside
  for (r = 1; r < R; r++) for (j = 0; j < A; j++) b.quad(inn[r][j], inn[r][j + 1], inn[r + 1][j + 1], inn[r + 1][j]);
  // a mouth arm is a frilled cluster: its cross-section a star of thin wings (crossed ribbons), ruffled along its length
  function hang(cx, cz, ang, len, rad0, frill, NZ, NA) {
    loft(b, 1, 0, 1, NZ, NA, function (t) { var w = rad0 * (1 - t * 0.7) * (1 + frill * Math.sin(t * 30.0)); return [w, w, 0]; });
    var P = b.p, n = (NZ + 1) * (NA + 1), st = P.length / 3 - n;
    for (var q = st; q < st + n; q++) { var x = P[q * 3], y = P[q * 3 + 1], z = P[q * 3 + 2];
      if (frill && ((q - st) % (NA + 1)) % 2) { x *= 0.28; y *= 0.28; }
      P[q * 3] = cx + x + Math.cos(ang) * z * 0.10; P[q * 3 + 1] = -0.02 - z * len; P[q * 3 + 2] = cz + y + Math.sin(ang) * z * 0.10; }
  }
  for (var k = 0; k < 8; k++) { var a2 = k / 8 * 6.283 + 0.2; hang(Math.cos(a2) * 0.075, Math.sin(a2) * 0.075, a2, 0.42 + (k % 2) * 0.08, 0.06, 0.45, lite ? 6 : 10, lite ? 6 : 8); }
  for (k = 0; k < (lite ? 4 : 8); k++) { var a3 = (k + 0.5) / (lite ? 4 : 8) * 6.283; hang(Math.cos(a3) * 0.09, Math.sin(a3) * 0.09, a3, 0.85 + (k % 3) * 0.2, 0.008, 0, lite ? 5 : 8, 3); }
  return b.finish();
}
function sunfish() { // a tall disc with no tail: a frilly clavus, tall dorsal and anal fins; 1.8 m
  var b = new B();
  loft(b, 0, -0.55, 0.60, 12, 14, function (t) { var h = Math.pow(Math.sin(Math.PI * (0.12 + t * 0.82)), 0.7); return [h * 0.14, h * 0.62, 0]; });
  fin(b, 1, [[0, 0.40, -0.25], [0, 1.25, -0.55], [0, 1.15, -0.75], [0, 0.45, -0.45]]);
  fin(b, 1, [[0, -0.40, -0.25], [0, -1.25, -0.55], [0, -1.15, -0.75], [0, -0.45, -0.45]]);
  fin(b, 1, [[0, 0.0, -0.50], [0, 0.55, -0.62], [0, 0.0, -0.72], [0, -0.55, -0.62]]);
  return b.finish();
}
function toadfish() { // a puffer's tube with a blunt head and a big rounded tail; 0.5 m
  var b = new B();
  loft(b, 0, -0.42, 0.48, 14, 12, function (t) { var w = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.7)), 0.8) * (t > 0.9 ? 0.85 : 1); return [w * 0.10, w * 0.10, 0]; });
  fin(b, 1, [[0, 0.0, -0.40], [0, 0.10, -0.55], [0, 0.0, -0.58], [0, -0.10, -0.55]]);
  fin(b, 1, [[0, 0.08, -0.20], [0, 0.16, -0.28], [0, 0.07, -0.30]]);
  return b.finish();
}

// rewrite the points of the last loft (n points) through fn(x, y, z) -> [x, y, z]
function bendLast(b, n, fn) { var P = b.p, st = P.length / 3 - n; for (var q = st; q < st + n; q++) { var p = fn(P[q * 3], P[q * 3 + 1], P[q * 3 + 2]); P[q * 3] = p[0]; P[q * 3 + 1] = p[1]; P[q * 3 + 2] = p[2]; } }
function octopus() { // a mantle (part 0) raised behind the head, eight arms (part 1) spread and curling on the rock; 0.9 m across
  var b = new B();
  loft(b, 0, -0.30, 0.07, 10, 12, function (t) { var w = Math.pow(Math.sin(Math.PI * (0.06 + t * 0.9)), 0.55) * (t > 0.75 ? 0.82 : 1); return [w * 0.11, w * 0.10, 0]; });
  bendLast(b, 11 * 13, function (x, y, z) { var u = clamp(-z / 0.3, 0, 1); return [x, y + 0.09 + u * 0.16, z * 0.62]; });
  // eight thick arms, tapering from a webbed root to a thread, lying out over the rock; the last quarter of each
  // turns up and over on itself in a curl, showing the pale suckered underside
  for (var k = 0; k < 8; k++) {
    var a0 = (k + 0.5) / 8 * Math.PI * 2 + (k % 2 ? 0.12 : -0.12), curl = (k % 3 === 0 ? 1 : -1) * (0.9 + (k % 4) * 0.3), len = 0.40 + (k % 3) * 0.07, NZ = 22, NA = 6;
    var C = [], H = [], hx = 0.04 * Math.cos(a0), hz = 0.04 * Math.sin(a0) + 0.04, hd = a0, zc = 0.74 + (k % 2) * 0.06, tip = 0.8 + (k % 3) * 0.2;
    for (var q = 0; q <= NZ; q++) { var z = q / NZ; C.push([hx, hz]); H.push(hd); var st = len / NZ; hd += curl * 0.9 * z * st * 3.0; hx += Math.cos(hd) * st; hz += Math.sin(hd) * st; }
    loft(b, 1, 0, 1, NZ, NA, function (t) { var w = 0.036 * Math.pow(1 - t, 0.95) + 0.005; if (t < 0.12) w *= 1 + (0.12 - t) * 6.0; return [w, w * 0.78, 0]; });
    bendLast(b, (NZ + 1) * (NA + 1), function (x, y, z) {
      var q = Math.round(z * NZ), c = C[q], h = H[q], fx = Math.cos(h), fz = Math.sin(h), sx = -fz, sz = fx;
      var lift = 0.07 * (1 - z) + Math.sin(z * Math.PI) * 0.025, th = 0, rc = 0.032, fwd = 0, up = 0;
      if (z > zc) { var s2 = (z - zc) / (1 - zc); th = s2 * Math.PI * 1.15 * tip; var c0 = C[Math.round(zc * NZ)];
        fwd = Math.sin(th) * rc; up = (1 - Math.cos(th)) * rc; var h0 = H[Math.round(zc * NZ)]; c = [c0[0] + Math.cos(h0) * fwd, c0[1] + Math.sin(h0) * fwd]; fx = Math.cos(h0); fz = Math.sin(h0); sx = -fz; sz = fx;
        lift = 0.07 * (1 - zc) + Math.sin(zc * Math.PI) * 0.025 + up; }
      var ny = Math.cos(th), nf = -Math.sin(th);   // the arm's up turns over with the curl
      return [c[0] + sx * x + fx * nf * y, lift + ny * y, c[1] + sz * x + fz * nf * y];
    });
  }
  return b.finish();
}
function cuttlefish() { // an oval body (part 0) skirted by a rippling fin (part 1), a short bunch of arms (part 2); 0.3 m
  var b = new B(), N = 14, i;
  loft(b, 0, -0.16, 0.13, 12, 12, function (t) { var w = Math.pow(Math.sin(Math.PI * (0.05 + t * 0.9)), 0.5); return [w * 0.075, w * 0.042, 0]; }, 0.7);
  [-1, 1].forEach(function (s) {
    var row = [];
    for (i = 0; i <= N; i++) { var t = i / N, z = mix(-0.155, 0.11, t), w = Math.pow(Math.sin(Math.PI * (0.05 + t * 0.9)), 0.5) * 0.075;
      row.push([b.add([s * w * 0.96, -0.004, z], [1 + t * 0.999, 0.4]), b.add([s * (w + 0.024 * Math.sin(Math.PI * t) + 0.004), -0.008, z], [1 + t * 0.999, 0.6])]); }
    for (i = 0; i < N; i++) { b.quad(row[i][0], row[i + 1][0], row[i + 1][1], row[i][1]); b.quad(row[i][0], row[i][1], row[i + 1][1], row[i + 1][0]); }
  });
  loft(b, 2, 0.11, 0.19, 4, 8, function (t) { var w = 0.034 * (1 - t * 0.55); return [w * 1.2, w * 0.7, -0.012 - t * 0.008]; });
  return b.finish();
}
function crab() { // a broad carapace (part 0), walking legs and paddles (part 1), long claws (part 2); 0.25 m across
  var b = new B();
  loft(b, 0, -0.06, 0.06, 6, 12, function (t) { var w = Math.pow(Math.sin(Math.PI * (0.08 + t * 0.84)), 0.5); return [w * 0.12, w * 0.028, 0.03]; }, 0.4);
  bendLast(b, 7 * 13, function (x, y, z) { var ax = Math.abs(x); return [x * (1 + (ax > 0.09 ? (ax - 0.09) * 4 : 0)), y, z + (ax > 0.08 ? (ax - 0.08) * 0.5 : 0)]; });   // the spines at the corners
  [-1, 1].forEach(function (s) {
    for (var l = 0; l < 4; l++) { var z0 = 0.02 - l * 0.026, out = 0.20 - l * 0.012, paddle = l === 3;
      fin(b, 1, [[s * 0.07, 0.02, z0], [s * (out * 0.62), 0.045, z0 - 0.01], [s * out, paddle ? 0.03 : 0.0, z0 - 0.03 - l * 0.01], [s * (out * 0.62), 0.035, z0 - 0.025]], 0.5);
      if (paddle) fin(b, 1, [[s * out, 0.03, z0 - 0.06], [s * (out + 0.04), 0.035, z0 - 0.09], [s * (out + 0.02), 0.03, z0 - 0.11], [s * (out - 0.02), 0.03, z0 - 0.08]], 0.9);
    }
    loft(b, 2, 0, 1, 6, 6, function (t) { var w = 0.014 + Math.sin(Math.PI * t) * 0.01 + (t > 0.7 ? 0.006 : 0); return [w, w * 0.8, 0]; });
    bendLast(b, 7 * 7, function (x, y, z) { var a = s > 0 ? 0.5 : Math.PI - 0.5, d = 0.07 + z * 0.24, bend = z > 0.55 ? (z - 0.55) * 1.6 : 0;
      return [Math.cos(a - s * bend) * d * 0.9 + x, 0.035 + y + Math.sin(z * Math.PI) * 0.03, 0.05 + Math.sin(a - s * bend) * d * 0.55 + (z > 0.5 ? (z - 0.5) * 0.12 : 0)]; });
  });
  return b.finish();
}

// what each animal is, how it looks and moves; colours back/belly; anim kind for the shader
CR.KINDS = {
  loggerhead: { mesh:turtle, kind:0, scale:0.95, back:[0.52, 0.30, 0.14], belly:[0.86, 0.72, 0.46], en:'Loggerhead turtle', sci:'Caretta caretta' },
  green:      { mesh:turtle, kind:0, scale:1.05, back:[0.36, 0.30, 0.18], belly:[0.80, 0.76, 0.58], en:'Green turtle', sci:'Chelonia mydas' },
  dolphin:    { mesh:dolphin, kind:1, scale:1.0, back:[0.32, 0.36, 0.40], belly:[0.86, 0.86, 0.88], en:'Bottlenose dolphin', sci:'Tursiops truncatus' },
  devilray:   { mesh:function () { return ray(2.6, 0.9); }, kind:2, scale:1.0, back:[0.10, 0.13, 0.18], belly:[0.90, 0.90, 0.88], en:'Giant devil ray', sci:'Mobula mobular' },
  stingray:   { mesh:function () { return ray(0.9, 0.6); }, kind:9, scale:1.0, back:[0.36, 0.33, 0.28], belly:[0.88, 0.86, 0.82], en:'Round fantail stingray', sci:'Taeniura grabata' },
  guitarfish: { mesh:guitarfish, kind:5, scale:1.0, back:[0.62, 0.52, 0.38], belly:[0.90, 0.86, 0.78], en:'Common guitarfish', sci:'Rhinobatos rhinobatos' },
  jelly:      { mesh:jelly, kind:3, scale:1.4, back:[0.78, 0.84, 0.96], belly:[0.55, 0.62, 0.86], en:'Nomad jellyfish', sci:'Rhopilema nomadica' },
  sunfish:    { mesh:sunfish, kind:4, scale:1.0, back:[0.52, 0.56, 0.60], belly:[0.84, 0.86, 0.86], en:'Ocean sunfish', sci:'Mola mola' },
  toadfish:   { mesh:toadfish, kind:5, scale:1.0, back:[0.46, 0.48, 0.40], belly:[0.92, 0.90, 0.86], en:'Silver-cheeked toadfish', sci:'Lagocephalus sceleratus' },
  octopus:    { mesh:octopus, kind:6, scale:1.0, back:[0.58, 0.32, 0.22], belly:[0.86, 0.74, 0.62], en:'Common octopus', sci:'Octopus vulgaris' },
  cuttle:     { mesh:cuttlefish, kind:7, scale:1.0, back:[0.62, 0.52, 0.40], belly:[0.90, 0.86, 0.78], en:'Common cuttlefish', sci:'Sepia officinalis' },
  crab:       { mesh:crab, kind:8, scale:1.0, back:[0.30, 0.42, 0.46], belly:[0.84, 0.82, 0.74], en:'Blue swimming crab', sci:'Portunus segnis' }
};

// where they live: kind, x, z, depth (y), roam radius, speed, count
var LIVES = [
  ['green', -50, -230, -5.0, 18, 0.020, 2], ['green', 230, -200, -5.0, 16, 0.018, 1],
  ['loggerhead', 265, -175, -4.0, 14, 0.025, 1], ['loggerhead', -255, -190, -4.5, 16, 0.022, 1], ['loggerhead', -60, -290, -3.0, 24, 0.015, 1],
  ['dolphin', 0, -440, 0, 120, 0.010, 5],
  ['dolphin', 30, -215, 0, 75, 0.014, 4],   // a second pod that works the water just off the harbour mouth and the beach
  ['devilray', -150, -430, -4.0, 60, 0.012, 3],
  ['stingray', 30, -210, -7.0, 10, 0.03, 2], ['stingray', -120, -260, -8.5, 10, 0.03, 1],
  ['guitarfish', -20, -190, -7.4, 12, 0.025, 2], ['guitarfish', 120, -230, -7.0, 12, 0.025, 1],
  ['jelly', 40, -260, -2.2, 25, 0.004, 9], ['jelly', -90, -150, -2.0, 15, 0.004, 4],
  ['sunfish', 90, -560, -1.0, 40, 0.006, 1],
  ['toadfish', -30, -170, -5.5, 10, 0.03, 3], ['toadfish', 100, -140, -4.0, 10, 0.03, 2]
];
CR.build = function () {
  var r = M.rng(777), out = { meshes:{}, list:[] };
  for (var k in CR.KINDS) out.meshes[k] = CR.KINDS[k].mesh();
  out.meshes.jswarm = jelly(true);
  var lives = LIVES.slice(), H = window.HARBOUR, reefs = (window.SEABED && SEABED.reefs) || [];
  // an octopus at the foot of every seventh reef, in its den
  // the den is just clear of the rock: no boulder of the chain may reach over it (a rock bulges to ~1.4x its radii)
  function inRock(x, z) { return reefs.some(function (q) { var ex = (x - q[0]) / ((q[5] || q[3]) * 1.42 + 0.45), ez = (z - q[2]) / ((q[6] || q[3]) * 1.42 + 0.45); return ex * ex + ez * ez < 1; }); }
  reefs.forEach(function (rf, ri) { if (ri % 7 === 3) { var a0 = r() * 6.283, den = null;
    for (var dd = 0; dd < 6 && !den; dd++) for (var qa = 0; qa < 12; qa++) { var a = a0 + qa * 0.524, d = rf[3] * (1.3 + dd * 0.25) + 0.5, x = rf[0] + Math.cos(a) * d, z = rf[2] + Math.sin(a) * d;
      if (!inRock(x, z)) { den = [x, z]; break; } }
    if (den) lives.push(['octopus', den[0], den[1], rf[1], 0.5, 0.01, 1]); } });
  // cuttlefish over the sand and seagrass, blue crabs on the shallow sand
  [[-30, -205], [70, -250], [-110, -255], [45, -225]].forEach(function (p) { if (!H || (H.groundY(p[0], p[1]) < -3 && H.armDist(p[0], p[1]) > 14)) lives.push(['cuttle', p[0], p[1], -5, 9, 0.02, 2]); });
  if (H) for (var tries = 0, nc = 0; tries < 400 && nc < 26; tries++) {
    var cx = (r() - 0.5) * 520, cz = -30 - r() * 300, g = H.groundY(cx, cz);
    if (g > -1.2 || g < -7 || (H.armDist && H.armDist(cx, cz) < 4)) continue;
    lives.push(['crab', cx, cz, g, 2.5, 0.06, 1 + Math.floor(r() * 2)]); nc++;
  }
  // every roaming animal's whole loop must stay in open water deep enough for it: if any point of the loop
  // touches the breakwater or the shallows, walk the loop's centre outward in a widening spiral, then shrink it
  var FREE = { dolphin:[16, -4.0], devilray:[8, -5.0], sunfish:[10, -4.0], jelly:[6, -3.5], loggerhead:[7, -3.0], green:[7, -3.0], stingray:[5, -3.0], guitarfish:[5, -3.0], toadfish:[4, -2.5] };
  function loopClear(k, x0, z0, R, pad) {
    var f = FREE[k]; if (!H || !f) return true;
    for (var q = 0; q < 40; q++) { var a = q / 40 * 6.283, m = k === 'dolphin' ? 1 : 2, sq = k === 'dolphin' ? 0.55 : 0.5;
      var x = x0 + Math.cos(a) * R, z = z0 + Math.sin(a * m) * R * sq;
      for (var e = 0; e < (pad ? 5 : 1); e++) { var ex = x + (e ? Math.cos(e * 1.57) * pad : 0), ez = z + (e ? Math.sin(e * 1.57) * pad : 0);
        if (H.armDist(ex, ez) < f[0] || H.groundY(ex, ez) > f[1]) return false; } }
    return true;
  }
  function settle(L) {
    var k = L[0], pad = k === 'dolphin' ? 9 : k === 'devilray' ? 6 : k === 'jelly' ? 10 : 0, x0 = L[1], z0 = L[2], R = L[4] * 1.2;
    if (!FREE[k] || loopClear(k, x0, z0, R, pad)) return L;
    for (var shrink = 0; shrink < 4; shrink++, R *= 0.8)
      for (var ring = 1; ring <= 14; ring++) for (var s = 0; s < 8; s++) { var an = s / 8 * 6.283 + ring, nx = L[1] + Math.cos(an) * ring * 8, nz = L[2] - Math.abs(Math.sin(an)) * ring * 8;
        if (loopClear(k, nx, nz, R, pad)) return [L[0], nx, nz, L[3], R / 1.2, L[5], L[6]]; }
    return L;
  }
  CR.moved = [];
  lives = lives.map(function (L) { var S2 = settle(L); if (S2 !== L) CR.moved.push([L[0], L[1], L[2], '->', Math.round(S2[1]), Math.round(S2[2]), +S2[4].toFixed(1)]); return S2; });
  lives.forEach(function (L) {
    for (var i = 0; i < L[6]; i++) out.list.push({ k:L[0], K:CR.KINDS[L[0]], x0:L[1], z0:L[2], y0:L[3], R:L[4] * (0.8 + r() * 0.4), sp:L[5] * (0.8 + r() * 0.4) * (r() < 0.5 ? -1 : 1), ph:r() * 6.283, i:i, seed:r() * 10, x:0, y:0, z:0, yaw:0, pitch:0 });
  });
  return out;
};
// move everyone along their loops. Dolphins travel as a pod and arc up to breathe; rays glide; jellies drift.
// how tall the seagrass stands here: the meadow's density from the bed map, its blades up to about a metre
function grassH(x, z) { var S = window.SEABED; if (!S || !S.bedAt) return 0; var g = S.bedAt(x, z).grass; return 1.1 * clamp((g - 0.1) / 0.5, 0, 1); }
CR.step = function (C, t, groundY, eye) {
  if (eye) near(C, eye);
  C.list.forEach(function (c) {
    var a = t * c.sp + c.ph, s = c.sp > 0 ? 1 : -1;
    if (c.k === 'dolphin') a = t * Math.abs(c.sp) + c.ph * 0 + 0.0;
    var cx = c.x0 + Math.cos(a) * c.R, cz = c.z0 + Math.sin(a * (c.k === 'dolphin' ? 1 : 2)) * c.R * (c.k === 'dolphin' ? 0.55 : 0.5);
    var hx = -Math.sin(a) * c.R, hz = Math.cos(a * (c.k === 'dolphin' ? 1 : 2)) * c.R * (c.k === 'dolphin' ? 0.55 : 1.0);
    var yaw = Math.atan2(hx * s, hz * s), y = c.y0, pitch = 0;
    if (c.k === 'dolphin') { // the pod: side by side, each breathing on its own beat
      var off = (c.i - 2) * 3.2, cyw = Math.cos(yaw), syw = Math.sin(yaw);
      cx += off * cyw - (c.i % 2) * 2.5 * syw; cz -= off * syw + (c.i % 2) * 2.5 * cyw;
      var bp = t * 0.55 + c.i * 1.3, arc = Math.sin(bp);
      y = -1.6 + Math.max(0, arc) * 1.9; pitch = Math.cos(bp) * (arc > -0.2 ? 0.45 : 0.08);
      // now and then one leaps clear: up out of the water, a long arc, nose down back in
      var lc = (t * 0.075 + c.seed * 0.37 + c.i * 0.23) % 1; c.leapU = 0;
      if (lc < 0.09) { var u = lc / 0.09; c.leapU = u; y = -0.6 + Math.sin(u * Math.PI) * 3.0; pitch = Math.cos(u * Math.PI) * 0.95; }
    } else if (c.k === 'octopus') { // keeps to its den: shifts a hand's breadth now and then, colour and arms always moving
      cx = c.x0 + Math.cos(t * 0.05 + c.ph) * 0.3; cz = c.z0 + Math.sin(t * 0.04 + c.ph) * 0.3; y = groundY(cx, cz) + 0.06; yaw = c.ph + Math.sin(t * 0.07) * 0.6;
      // a diver within a few metres: it darkens and draws its arms in, and slowly settles again once left alone
      var al = eye ? clamp((3.2 - Math.hypot(cx - eye[0], y - eye[1], cz - eye[2])) / 1.8, 0, 1) : 0; c.alarm = (c.alarm || 0) + (al - (c.alarm || 0)) * (al > (c.alarm || 0) ? 0.08 : 0.015);
    } else if (c.k === 'cuttle') { // hovers just over the bottom, drifting forward, stopping, drifting on
      var go = t * 0.02 * Math.abs(c.sp) / 0.02 + c.ph, step = go + 0.35 * Math.sin(go * 6.283 * 0.6);
      var a3 = step * 0.9, pr = (c.i - 0.5) * 1.6;
      cx = c.x0 + Math.cos(a3) * c.R + pr; cz = c.z0 + Math.sin(a3 * 2) * c.R * 0.5; yaw = Math.atan2(-Math.sin(a3), Math.cos(a3 * 2)) ;
      y = groundY(cx, cz) + 0.45 + grassH(cx, cz) + Math.sin(t * 0.6 + c.ph) * 0.08;
    } else if (c.k === 'crab') { // scuttles sideways in short dashes, then sits
      var dash = (t * 0.12 + c.seed) % 1, mv = dash < 0.25 ? Math.sin(dash / 0.25 * Math.PI * 0.5) : 1, seg = Math.floor(t * 0.12 + c.seed);
      var sa = c.ph + seg * 2.1, sr = c.R * (0.4 + 0.6 * ((seg * 0.618 + c.seed) % 1));
      var pax = c.x0 + Math.cos(sa) * sr, paz = c.z0 + Math.sin(sa) * sr, pbx = c.x0 + Math.cos(sa + 2.1) * c.R * 0.6, pbz = c.z0 + Math.sin(sa + 2.1) * c.R * 0.6;
      cx = mix(pax, pbx, mv); cz = mix(paz, pbz, mv); yaw = Math.atan2(pbx - pax, pbz - paz) + Math.PI / 2; c.walk = dash < 0.25 ? 1 : 0;
      y = groundY(cx, cz) + 0.01;
    } else if (c.k === 'jelly') {
      y = c.y0 + Math.sin(t * 0.3 + c.ph) * 0.6 + (c.i % 3) * -0.8; yaw = t * 0.05 + c.ph;
      cx += (c.i % 3) * 7 - 7; cz += Math.floor(c.i / 3) * 6 - 6;
    } else if (c.k === 'stingray' || c.k === 'guitarfish') {
      var g = groundY(cx, cz), gh = grassH(cx, cz); y = g + (c.k === 'stingray' ? 0.02 : 0.22) + gh * 1.05 + (gh > 0 ? Math.sin(t * 0.8 + c.ph) * 0.05 : 0);   // over a meadow they glide on its top
    } else if (c.k === 'devilray') {
      var cyw2 = Math.cos(yaw), syw2 = Math.sin(yaw), o2 = (c.i - 1) * 5; cx += o2 * cyw2; cz -= o2 * syw2; y = Math.max(groundY(cx, cz) + 1.0, c.y0 + Math.sin(t * 0.2 + c.i) * 0.8);
    } else {
      y = Math.max(groundY(cx, cz) + 0.9 + grassH(cx, cz), c.y0 + Math.sin(t * 0.25 + c.ph) * 0.8);
      if (c.k === 'loggerhead' || c.k === 'green') { // up to breathe every so often, a few seconds at the top, then down again
        var br = (t * 0.022 + c.ph * 0.159) % 1, up = br < 0.16 ? Math.sin(br / 0.16 * Math.PI) : 0;
        if (up > 0) { y = y + (-0.12 - y) * Math.min(1, up * 1.6); pitch = (br < 0.08 ? 0.35 : -0.35) * Math.min(1, up * 2); c.breath = up; } else c.breath = 0;
        // green turtles graze the seagrass: down to the meadow, head low, cropping, then up again
        if (c.k === 'green' && !(up > 0)) { var gz = (t * 0.017 + c.ph * 0.31) % 1, gk = gz > 0.3 && gz < 0.75 ? Math.sin((gz - 0.3) / 0.45 * Math.PI) : 0;
          if (gk > 0) { var gy = groundY(cx, cz); if (gy < -1.8) { y = mix(y, gy + 0.32 + grassH(cx, cz) * 0.55, Math.min(1, gk * 1.8)); pitch = -0.32 * Math.min(1, gk * 2) + Math.sin(t * 2.2 + c.ph) * 0.06 * gk; } } }
      }
    }
    c.x = cx; c.y = Math.min(y, c.k === 'dolphin' ? (c.leapU > 0 ? 3.0 : 0.3) : c.k === 'jelly' ? -1.1 : c.breath > 0 ? -0.12 : -0.4); c.z = cz; c.yaw = yaw; c.pitch = pitch;
  });
};
// Round a diver the sea is never empty: each 28 m patch of bottom may keep a resident or two, chosen by what is
// there. A common octopus in a den at the foot of a kurkar boulder; over the sand a round fantail stingray, a
// guitarfish or a cuttlefish; in the open water a loggerhead or a green turtle on its rounds. Patches fill as the
// diver comes near and empty again behind; the same patch always keeps the same animals.
var NEAR = { cell:28, ex:1e9, ez:1e9 };
var ROAM = { stingray:[5, -2.6, 3.5, 0.06, 1], guitarfish:[5, -2.6, 4.0, 0.05, 1], cuttle:[4, -2.6, 3.5, 0.02, 1], loggerhead:[7, -3.2, 8.0, 0.032], green:[7, -3.2, 7.0, 0.03] };
function loopOk(k, x0, z0, R, rocks) { // armDist, depth and boulders all clear round the whole loop
  var H = window.HARBOUR, f = ROAM[k];
  for (var q = 0; q < 16; q++) { var a = q / 16 * 6.283, x = x0 + Math.cos(a) * R, z = z0 + Math.sin(a * 2) * R * 0.5;
    if (H.armDist(x, z) < f[0] || H.groundY(x, z) > f[1]) return false;
    if (f[4] && grassH(x, z) > 0.25) return false;   // the bottom-dwellers keep to the open sand
    for (var i = 0; i < rocks.length; i++) { var rf = rocks[i], ex = (x - rf[0]) / ((rf[5] || rf[3]) * 1.42 + 0.8), ez = (z - rf[2]) / ((rf[6] || rf[3]) * 1.42 + 0.8); if (ex * ex + ez * ez < 1) return false; } }
  return true;
}
function residents(gx, gz, key) {
  var H = window.HARBOUR, cs = NEAR.cell, r = M.rng(((gx * 73856093) ^ (gz * 19349663)) >>> 0 || 7), out = [];
  r(); var x0 = gx * cs, z0 = gz * cs, mx = x0 + cs / 2, mz = z0 + cs / 2;
  var rocks = ((window.SEABED && SEABED.reefs) || []).concat((window.SEABED && SEABED.denRocks) || []).filter(function (q) { return Math.abs(q[0] - mx) < cs && Math.abs(q[2] - mz) < cs; });
  function add(k, x, z, y0, R, sp) { out.push({ k:k, K:CR.KINDS[k], x0:x, z0:z, y0:y0, R:R, sp:sp * (r() < 0.5 ? -1 : 1), ph:r() * 6.283, i:0, seed:r() * 10, x:x, y:y0, z:z, yaw:0, pitch:0, cell:key }); }
  var mine = rocks.filter(function (q) { return q[0] >= x0 && q[0] < x0 + cs && q[2] >= z0 && q[2] < z0 + cs; });
  if (mine.length && r() < 0.55) { var rf = mine[Math.floor(r() * mine.length)], a0 = r() * 6.283;
    for (var qa = 0; qa < 12; qa++) { var a = a0 + qa * 0.524, d = Math.max(rf[5] || rf[3], rf[6] || rf[3]) * 1.45 + 0.55, x = rf[0] + Math.cos(a) * d, z = rf[2] + Math.sin(a) * d;
      if (!rocks.some(function (q) { var ex = (x - q[0]) / ((q[5] || q[3]) * 1.42 + 0.45), ez = (z - q[2]) / ((q[6] || q[3]) * 1.42 + 0.45); return ex * ex + ez * ez < 1; }) && H.groundY(x, z) < -1.5) { add('octopus', x, z, rf[1], 0.5, 0.01); break; } } }
  for (var slot = 0; slot < 2; slot++) { var roll = r(), k = roll < 0.28 ? 'stingray' : roll < 0.50 ? 'loggerhead' : roll < 0.63 ? 'guitarfish' : roll < 0.78 ? 'cuttle' : roll < 0.88 ? 'green' : null;
  if (k) for (var tr = 0; tr < 6; tr++) { var f = ROAM[k], R = f[2] * (0.8 + r() * 0.5), lx = x0 + r() * cs, lz = z0 + r() * cs;
    if (loopOk(k, lx, lz, R, rocks)) { add(k, lx, lz, k === 'loggerhead' || k === 'green' ? -3.2 - r() * 1.5 : -5, R, f[3] * (0.8 + r() * 0.4)); break; } } }
  return out;
}
function near(C, eye) {
  if (Math.hypot(eye[0] - NEAR.ex, eye[2] - NEAR.ez) < 5 || !window.HARBOUR) return;
  NEAR.ex = eye[0]; NEAR.ez = eye[2];
  var cs = NEAR.cell, cx = Math.floor(eye[0] / cs), cz = Math.floor(eye[2] / cs), have = {};
  for (var i = C.list.length - 1; i >= 0; i--) { var c = C.list[i]; if (!c.cell) continue;
    if (Math.abs(c.gx - cx) > 3 || Math.abs(c.gz - cz) > 3) { C.list[i] = C.list[C.list.length - 1]; C.list.pop(); } else have[c.cell] = 1; }
  for (var gx = cx - 2; gx <= cx + 2; gx++) for (var gz = cz - 2; gz <= cz + 2; gz++) { var key = gx + ',' + gz;
    if (have[key]) continue; have[key] = 1;
    residents(gx, gz, key).forEach(function (c) { c.gx = gx; c.gz = gz; C.list.push(c); }); }
}
// Nomad jellyfish come up the coast in swarms in summer (Edelist et al. 2020, J. Plankton Res. 42:211; Galil 2007).
// The swarm is drawn round the diver as one instanced batch: loose patches of a few dozen bells that ride the
// northward current (+x) along the coast, most near the top, a few lower. out: 8 floats a bell; returns how many.
CR.swarm = function (eye, t, out, max, FR) {
  var H = window.HARBOUR, n = 0, cell = 34, sx = t * 0.12, cx0 = Math.floor((eye[0] - sx) / cell), cz0 = Math.floor(eye[2] / cell);
  for (var i = -2; i <= 2; i++) for (var j = -2; j <= 2; j++) {
    var gx = cx0 + i, gz = cz0 + j, h = Math.sin(gx * 127.1 + gz * 311.7) * 43758.5453; h -= Math.floor(h);
    if (h > 0.55) continue;   // between the patches the water is clear
    var px = (gx + 0.5) * cell + sx + Math.sin(h * 30) * 8, pz = (gz + 0.5) * cell + Math.cos(h * 50) * 8;
    if (Math.hypot(px - eye[0], pz - eye[2]) > 70) continue;
    var cnt = 10 + Math.floor(h * 44), rad = 6 + h * 12;
    for (var q = 0; q < cnt && n < max; q++) {
      var u = Math.sin((gx * 31 + gz * 17 + q * 1.37) * 12.9898) * 43758.5453; u -= Math.floor(u); var v = (u * 7.31) % 1, w = (u * 13.7) % 1;
      var a = q * 2.399 + h * 6, rr = Math.sqrt((q + 0.5) / cnt) * rad;
      var x = px + Math.cos(a) * rr + Math.sin(t * 0.07 + u * 9) * 0.8, z = pz + Math.sin(a) * rr + Math.cos(t * 0.06 + v * 9) * 0.8;
      if (Math.hypot(x - eye[0], z - eye[2]) > 55) continue;
      var g = H.groundY(x, z); if (g > -2.4 || H.armDist(x, z) < 5) continue;
      var y = -1.25 - w * w * Math.min(6, -g - 2.2) + Math.sin(t * 0.3 + u * 20) * 0.3;
      if (Math.hypot(x - eye[0], y - eye[1], z - eye[2]) < 1.6) continue;
      if (FR && !E.sphereIn(FR, x, y, z, 1.4)) continue;
      var o = n * 8; out[o] = x; out[o + 1] = y; out[o + 2] = z; out[o + 3] = 1.4 * (0.65 + 0.5 * v); out[o + 4] = t * 0.05 + u * 6.283; out[o + 5] = 0; out[o + 6] = 0.92 + 0.16 * w; out[o + 7] = 0; n++;
    }
  }
  return n;
};
})();

