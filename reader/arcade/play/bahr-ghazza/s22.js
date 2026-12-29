
// Bahr Ghazza: gulls and pigeons in the air. Gulls wheel over the fish market and the jetties, drift along the beach,
// crowd over the boats coming home and drop on the sardines when the tunny drive them up; gone to roost at night.
// The pigeons are the town's kept flocks (hamam): each flock circles its own loft on a roof (wildlife.js), turning as
// one, then comes down onto the landing board, rests, and goes up again. All of it instanced: a body draw per kind and
// one draw per wing pose.
(function () {
'use strict';
var E = ENG, M = E.math, mix = M.mix, smooth = M.smooth;
var GULLS = window.GULLS = {};
var P = WILDLIFE.paint;
// four wing poses, from raised to swept down: an inner and an outer panel a side, the outer with its dark tip
function pose(lift, tip, inner, outer) {
  var w = new E.MeshBuilder();
  P.mirror(function (s) {
    var ex = 0.30, ey = Math.sin(lift) * 0.30, tx = ex + Math.cos(lift + tip) * 0.36, ty = ey + Math.sin(lift + tip) * 0.36, mx = (ex + tx) / 2, my = (ey + ty) / 2;
    P.quad(w, [s * 0.04, 0, 0.10], [s * ex, ey, 0.06], [s * ex, ey, -0.10], [s * 0.04, 0, -0.06], inner);
    P.quad(w, [s * ex, ey, 0.06], [s * mx, my, 0.02], [s * mx, my, -0.10], [s * ex, ey, -0.10], inner);
    P.quad(w, [s * mx, my, 0.02], [s * tx, ty, -0.02], [s * tx, ty, -0.10], [s * mx, my, -0.10], outer);
  });
  return w.finish();
}
var POSES = [[0.55, 0.25], [0.22, 0.05], [-0.12, -0.10], [-0.38, -0.12]];
function body(neck, bill) {
  var b = new E.MeshBuilder();
  P.ell(b, [0, 0, 0.02], [0.075, 0.072, 0.11], 0);
  P.ell(b, [0, 0.005, -0.12], [0.05, 0.035, 0.12], 0, 0, 0, 2, 5);
  P.ell(b, [0, 0.03, 0.10], [0.05, 0.05, 0.05], neck, 0, 0, 2, 5);
  P.ell(b, [0, 0.04, 0.14], [0.042, 0.042, 0.045], 0, 0, 0, 3, 5);
  P.limb(b, [0, 0.04, 0.18], [0, 0.03, 0.235], 0.014, 0.006, bill, 3);
  P.tri(b, [-0.06, 0.01, -0.20], [0.06, 0.01, -0.20], [0, 0.01, -0.30], 0);
  return b.finish();
}
function kind(bodyMesh, inner, outer, max) {
  return { body:WILDLIFE.Pool(bodyMesh, max), wings:POSES.map(function (q) { return WILDLIFE.Pool(pose(q[0], q[1], inner, outer), max); }) };
}
GULLS.build = function () {
  var r = M.rng(55), list = [];
  function flock(n, cx, cz, R, h, kind) { for (var i = 0; i < n; i++) list.push({ cx:cx, cz:cz, R:R * (0.6 + r() * 0.7), h:h + r() * 5, w:(0.18 + r() * 0.12) * (r() < 0.5 ? -1 : 1), ph:r() * 6.283, kind:kind, s:0.9 + r() * 0.25, fx:cx, fz:cz, tint:0.96 + r() * 0.06 }); }
  flock(9, 34, HISTORIC_PORT.marketZ - 2, 16, 8, 'market');
  flock(6, -30, -40, 30, 10, 'harbour');
  flock(5, 420, HISTORIC_PORT.beach(420), 40, 7, 'beach'); flock(4, -380, HISTORIC_PORT.beach(-380), 40, 7, 'beach');
  flock(14, 0, -60, 10, 6, 'boat');
  flock(9, -20, -260, 9, 13, 'feed');   // gulls that find the sardines when the tunny drive them up, and plunge in after them
  // each kept flock over its own loft: tight, wheeling together, turning as one
  var lofts = (WILDLIFE.lofts || []).slice(0, 6);
  lofts.forEach(function (L, fi) { var n = [22, 16, 18, 14, 12, 16][fi], w = (0.22 + r() * 0.06) * (r() < 0.5 ? -1 : 1), ph0 = r() * 6.283, R = 24 + r() * 10;
    var T = 70 + r() * 40, off = r() * T;
    for (var i = 0; i < n; i++) list.push({ cx:L.x, cz:L.z, R:R + (r() - 0.5) * 7, h:L.y + 12 + (r() - 0.5) * 4 + r() * 6, w:w, ph:ph0 + (r() - 0.5) * 0.5, kind:'pigeon', s:0.95 + r() * 0.15, fx:L.x, fz:L.z,
      loft:L, j:i, T:T, off:off, lag:r() * 0.012, tint:r() < 0.12 ? 1.6 : 0.75 + r() * 0.45, sy:L.yaw + (r() - 0.5) * 1.5 }); });
  return { list:list, gull:kind(body(0, 4), 1, 2, 64), pigeon:kind(body(1, 2), 0, 2, 120),
    sit:{ mesh:WILDLIFE.S.pigeon.mesh, d:new Float32Array(120 * 8), n:0, max:120, buf:null } };
};
// boats: boats under way near the harbour (the gulls follow them in); feed: the sardine shoal; night 0..1
GULLS.step = function (G, t, dt, boats, feed, night) {
  var k = 1 - Math.exp(-dt * 0.6);
  G.list.forEach(function (g, i) {
    if (g.kind === 'boat') {
      var bo = boats.length ? boats[i % boats.length] : null;
      var tx = bo ? bo.x : -30, tz = bo ? bo.z : -40;
      g.fx += (tx - g.fx) * k; g.fz += (tz - g.fz) * k;
    } else if (g.kind === 'feed') {
      if (feed) { g.fx += (feed.x - g.fx) * k * 2.5; g.fz += (feed.z - g.fz) * k * 2.5; }
    } else { g.fx = g.cx; g.fz = g.cz; }
    var a = t * g.w + g.ph, s = g.w > 0 ? 1 : -1, pg = g.kind === 'pigeon';
    var R = pg ? g.R * (0.75 + 0.25 * Math.sin(t * 0.11 + g.cx)) : g.R;   // the flock swings wide and draws in
    g.x = g.fx + Math.cos(a) * R; g.z = g.fz + Math.sin(a) * R; g.y = g.h + Math.sin(t * (pg ? 0.21 : 0.3) + (pg ? g.cx : g.ph)) * (pg ? 6 : 1.5);
    g.yaw = Math.atan2(-Math.sin(a) * s, Math.cos(a) * s); g.dip = 0; g.sit = false;
    if (g.kind === 'feed') { var fk = feed ? feed.k : 0; g.y += 4 * (1 - fk);
      var p = (t * 0.21 + g.ph * 0.159) % 1;
      if (fk > 0.25 && p < 0.14) { var u = p / 0.14, dv = Math.pow(Math.sin(u * Math.PI), 0.55); g.y = g.y - (g.y + 0.25) * dv; g.pose = 3; g.dip = u > 0.42 && u < 0.62 ? 1 : 0; g.x = mix(g.x, g.fx, dv * 0.6); g.z = mix(g.z, g.fz, dv * 0.6); return; } }
    if (pg && g.loft) {   // home to the loft and up again: circling, down onto the board, a rest, away
      var c = (((t + g.off) / g.T) % 1 + 1) % 1 - g.lag, pp = g.loft.perch(g.j), q = 0;
      if (night > 0.5) q = 1; else if (c > 0.62 && c < 0.70) q = smooth((c - 0.62) / 0.08); else if (c >= 0.70 && c < 0.94) q = 1; else if (c >= 0.94) q = 1 - smooth((c - 0.94) / 0.06);
      if (q > 0) { g.x = mix(g.x, pp[0], q); g.y = mix(g.y, pp[1], q); g.z = mix(g.z, pp[2], q);
        if (q > 0.98) { g.sit = true; g.y = pp[1]; g.yaw = g.sy; return; }
        if (q > 0.6) g.yaw = Math.atan2(pp[0] - g.x, pp[2] - g.z); g.pose = Math.min(3, Math.floor((Math.sin(t * 14 + g.ph) * 0.5 + 0.5) * 4)); return; }
    }
    var beat = pg ? Math.sin(t * 0.7 + g.cx) > -0.5 : Math.sin(t * 0.45 + g.ph * 2) > 0.35;
    g.pose = beat ? Math.min(3, Math.floor((Math.sin(t * 9 + g.ph) * 0.5 + 0.5) * 4)) : 1;
  });
};
GULLS.draw = function (G, eye, FR, night) {
  var push = WILDLIFE.pushI;
  G.list.forEach(function (g, i) {
    var pg = g.kind === 'pigeon';
    if (g.x == null || g.pose == null) return;   // not stepped yet (the first frame draws before it steps)
    if (night > 0.75 && !(pg && g.sit)) return;
    var dx = g.x - eye[0], dz = g.z - eye[2], d2 = dx * dx + dz * dz;
    if (d2 > (pg ? (g.sit ? 140 * 140 : 340 * 340) : 220 * 220) || !E.sphereIn(FR, g.x, g.y, g.z, 1)) return;
    if (g.sit) { push(G.sit, g.x, g.y, g.z, 1.3, g.yaw, i, g.tint); return; }
    var K = pg ? G.pigeon : G.gull, sc = g.s * (pg ? 1.1 : 1.5);
    push(K.body, g.x, g.y, g.z, sc, g.yaw, i, g.tint); push(K.wings[g.pose], g.x, g.y, g.z, sc, g.yaw, i, g.tint);
  });
  var gb = [0.95, 0.95, 0.94], ga = [0.70, 0.73, 0.77], pb = [0.47, 0.50, 0.57], pa = [0.30, 0.44, 0.40];
  WILDLIFE.flush(G.gull.body, gb, ga); G.gull.wings.forEach(function (p) { WILDLIFE.flush(p, gb, ga); });
  WILDLIFE.flush(G.pigeon.body, pb, pa); G.pigeon.wings.forEach(function (p) { WILDLIFE.flush(p, [0.58, 0.61, 0.67], pa); });
  WILDLIFE.flush(G.sit, pb, pa);
};
})();

