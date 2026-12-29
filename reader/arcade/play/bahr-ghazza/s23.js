
// Bahr Ghazza: kites over the beach. Children and their parents stand on the sand with their backs to the sea and the
// onshore wind carries the kites up over the beach: diamonds and deltas in printed plastic, the hexagonal paper kites
// with their fringes of cut tassels, and every one trailing a long striped tail (the summer beach in Al Jazeera's
// 2020 gallery; The National's Khan Younis kites, 2021). Each kite, tail and string is one mesh turning about the hand,
// all the kites of one shape a single instanced draw; each kite takes its own colours from its id.
(function () {
'use strict';
var E = ENG, M = E.math, mix = M.mix;
var KITES = window.KITES = {};
var P = WILDLIFE.paint, H0 = 32, D0 = 20, TILT = 0.45, KS = 1.6;   // kites a little over life size, so they read against the sky
// the kite's own plane, centred at (0, H0, D0): x across, y up the face (the top leaning downwind), a little toward the flyer in front
function K(x, y, f) { var c = Math.cos(TILT), s = Math.sin(TILT); x *= KS; y *= KS; return [x, H0 + y * c, D0 + y * s - (f || 0)]; }
// a tail: a twisting ribbon streaming downwind and down from p, each length its own colour
function tail(b, p, n, len, w, wave, k0) {
  var prev = null; len *= KS; w *= KS * 1.2;
  for (var i = 0; i <= n; i++) { var u = i / n, c = [p[0] + Math.sin(u * wave + k0) * 0.5 * u * len * 0.12, p[1] - u * len * 0.55 - Math.sin(u * 3) * 0.3, p[2] + u * len * 0.8];
    var tw = i * 0.8 + k0, sx = Math.cos(tw) * w, sz = Math.sin(tw) * w * 0.6, sy = Math.sin(tw) * w * 0.3;
    var a = [c[0] - sx, c[1] - sy, c[2] - sz], d = [c[0] + sx, c[1] + sy, c[2] + sz];
    if (prev) P.quad(b, prev[0], prev[1], d, a, 5 + (i + k0) % 3);
    prev = [a, d]; }
}
// the paper tassels cut along a fringe, hanging off an edge from a to c
function fringe(b, a, c, n, len) {
  len *= KS;
  for (var i = 0; i < n; i++) { var u0 = (i + 0.1) / n, u1 = (i + 0.9) / n, um = (u0 + u1) / 2;
    var p0 = [mix(a[0], c[0], u0), mix(a[1], c[1], u0), mix(a[2], c[2], u0)], p1 = [mix(a[0], c[0], u1), mix(a[1], c[1], u1), mix(a[2], c[2], u1)];
    var m = [mix(a[0], c[0], um), mix(a[1], c[1], um), mix(a[2], c[2], um)], dl = Math.hypot(m[0], m[1] - H0) || 1;
    var out = [m[0] + m[0] / dl * len * 0.6, m[1] - len * 0.8, m[2] + len * 0.5];
    P.tri(b, p0, p1, out, i % 2 ? 3 : 7); }
}
function string(b, at) {
  P.curve(b, function (u) { return [at[0] * u, at[1] * u - Math.sin(u * Math.PI) * H0 * 0.07, at[2] * u]; }, 0.016, 3, 10, 3);
}
function diamond() {
  var b = new E.MeshBuilder(), c = K(0, 0.12, 0.02), q = [K(0, 0.85), K(0.62, 0.18), K(0, -0.85), K(-0.62, 0.18)];
  for (var i = 0; i < 4; i++) P.tri(b, c, q[i], q[(i + 1) % 4], 5 + i % 3);
  P.limb(b, q[0], q[2], 0.018, 0.018, 2, 3); P.limb(b, q[1], q[3], 0.018, 0.018, 2, 3);
  tail(b, q[2], 16, 7.5, 0.12, 9, 0);
  string(b, c); return b.finish();
}
function hexagon() {   // the six-sided paper kite of Gaza's beaches, a smaller hexagon in the middle, fringed all round
  var b = new E.MeshBuilder(), R = 0.78, c = K(0, 0, 0.03), O = [], I = [];
  for (var i = 0; i < 6; i++) { var a = i / 6 * 6.2832; O.push(K(Math.sin(a) * R, Math.cos(a) * R)); I.push(K(Math.sin(a) * R * 0.42, Math.cos(a) * R * 0.42, 0.02)); }
  for (i = 0; i < 6; i++) { var n = (i + 1) % 6; P.quad(b, I[i], O[i], O[n], I[n], 5 + i % 2); P.tri(b, c, I[i], I[n], 7); }
  for (i = 0; i < 3; i++) P.limb(b, O[i], O[i + 3], 0.016, 0.016, 2, 3);
  for (i = 0; i < 6; i++) fringe(b, O[i], O[(i + 1) % 6], 5, 0.22);
  tail(b, O[2], 14, 6.5, 0.09, 8, 1); tail(b, O[4], 14, 6.5, 0.09, 8, 2);
  string(b, c); return b.finish();
}
function delta() {
  var b = new E.MeshBuilder(), t = K(0, 0.7), l = K(-0.95, -0.45), r = K(0.95, -0.45), m = K(0, -0.32, 0.05), c = K(0, 0, 0.06);
  P.tri(b, t, l, m, 5); P.tri(b, t, m, r, 6); P.tri(b, t, K(-0.2, 0.25, 0.01), K(0.2, 0.25, 0.01), 7);
  P.limb(b, t, m, 0.02, 0.02, 2, 3); P.limb(b, K(-0.6, -0.15), K(0.6, -0.15), 0.014, 0.014, 2, 3);
  tail(b, l, 16, 8.0, 0.10, 10, 0); tail(b, r, 16, 8.0, 0.10, 10, 2);
  string(b, c); return b.finish();
}
function star() {   // eight points, fringed tips
  var b = new E.MeshBuilder(), c = K(0, 0, 0.03), O = [];
  for (var i = 0; i < 16; i++) { var a = i / 16 * 6.2832, rr = i % 2 ? 0.48 : 0.80; O.push(K(Math.sin(a) * rr, Math.cos(a) * rr)); }
  for (i = 0; i < 16; i++) P.tri(b, c, O[i], O[(i + 1) % 16], 5 + Math.floor(i / 2) % 3);
  for (i = 0; i < 16; i += 2) fringe(b, O[(i + 15) % 16], O[i], 2, 0.2);
  tail(b, O[8], 18, 8.5, 0.12, 7, 1);
  string(b, c); return b.finish();
}
KITES.build = function (shoreAt) {
  var r = M.rng(2011), list = [];
  KITES.meshes = [diamond(), hexagon(), delta(), star()].map(E.upload);
  KITES.pools = KITES.meshes.map(function (m) { return { mesh:m, d:new Float32Array(32 * 8), n:0, buf:null }; });
  function at(x0, x1, n) { for (var i = 0; i < n; i++) {
    var x = mix(x0, x1, (i + 0.2 + r() * 0.6) / n), z = shoreAt(x) + 2 + r() * 12;
    var kind = r() < 0.6 ? 2 : r() < 0.5 ? 3 : 1, w = PEOPLE.outfit(r, kind); w.kind = kind;
    list.push({ x:x, y:HARBOUR.groundY(x, z), z:z, w:w, shape:Math.floor(r() * 4), s:0.8 + r() * 0.45, id:list.length * 3 + 1, ph:r() * 6.283 }); } }
  at(335, 560, 15); at(-480, -405, 5); at(-700, -650, 4);
  return { list:list };
};
KITES.draw = function (Kt, t, eye, FR, meshes, night) {
  if (night > 0.45) return;
  var pools = KITES.pools;
  Kt.list.forEach(function (k) {
    var dx = k.x - eye[0], dz = k.z - eye[2], d2 = dx * dx + dz * dz; if (d2 > 460 * 460 || !E.sphereIn(FR, k.x, k.y + 20 * k.s, k.z + 14 * k.s, 26 * k.s)) return;
    var yaw = Math.sin(t * 0.35 + k.ph) * 0.22 + Math.sin(t * 1.1 + k.ph * 2) * 0.05, lean = Math.sin(t * 0.5 + k.ph * 3) * 0.035;
    if (d2 < 210 * 210) PEOPLE.drawPerson(meshes, k.w, [k.x, k.y, k.z, 1], yaw * 0.5, 'kite', null);
    var p = pools[k.shape]; if (p.n >= 32) return;
    var o = p.n++ * 8, D = p.d; D[o] = k.x; D[o + 1] = k.y + (k.w.kind === 1 ? 1.25 : 1.0); D[o + 2] = k.z + 0.3;
    D[o + 3] = k.s * (1 + Math.sin(t * 0.7 + k.ph) * 0.03); D[o + 4] = yaw; D[o + 5] = k.id; D[o + 6] = 1; D[o + 7] = lean;
  });
  pools.forEach(function (p) { if (!p.n) return; if (!p.buf) p.buf = E.makeInst(p.d); E.fillInst(p.buf, p.d, p.n);
    E.drawInst(p.mesh, p.buf, p.n, [0.9, 0.9, 0.9], [0.9, 0.9, 0.9], 0, { seed:91 }); p.n = 0; });
};
})();

