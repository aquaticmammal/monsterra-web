
// Bahr Ghazza: the corniche. The beaches either side of the port as people used them on a summer evening:
// café terraces raised on posts over the sand with reed shades, plastic chairs and strings of bulbs; clusters of
// striped umbrellas down at the waterline; lifeguard towers on stilts. Built once, cut into 150 m strips along the
// shore, and drawn only where the eye can see them.
(function () {
'use strict';
var E = ENG, M = E.math, H = HISTORIC_PORT, D = window.BAHR_MAP;
var C = window.CORNICHE = {};
var FAR = 750, STRIP = 150;
// colour key: [base, accent, material]
var LOOK = C.look = {
  deck:[[.42,.30,.20],[.56,.42,.28],0], post:[[.70,.68,.64],[.80,.78,.74],3], reed:[[.66,.56,.36],[.80,.70,.48],0],
  cloth:[[.86,.84,.78],[.96,.94,.88],0], plasW:[[.88,.88,.86],[.96,.96,.94],0], plasR:[[.74,.16,.14],[.86,.26,.20],0],
  plasB:[[.16,.38,.66],[.24,.50,.78],0], plasG:[[.20,.52,.30],[.30,.64,.40],0], plasY:[[.90,.72,.16],[.98,.84,.28],0],
  rail:[[.30,.30,.30],[.42,.42,.40],0], sign:[[.10,.42,.46],[.16,.56,.58],0], guard:[[.80,.16,.12],[.92,.26,.18],0],
  wire:[[.08,.08,.08],[.14,.14,.14],0], bulb:[[.42,.40,.36],[.52,.50,.44],0], glow:null,
  // the sellers' carts and the argilehs
  cartY:[[.95,.74,.10],[.99,.86,.26],7], cartB:[[.10,.40,.70],[.20,.52,.82],7], cartR:[[.74,.12,.10],[.88,.22,.16],7],
  steel:[[.62,.63,.64],[.80,.81,.82],7], brass:[[.66,.50,.20],[.84,.66,.30],7], glassG:[[.22,.56,.48],[.44,.76,.66],7],
  tyre:[[.05,.05,.05],[.10,.10,.10],0], corn:[[.96,.78,.18],[.99,.88,.36],0], hose:[[.10,.24,.40],[.16,.34,.52],0]
};
var NIGHT_BULB = [[1.0,.80,.46],[1.0,.88,.60],9];
var CART_LIT = { cartY:1, cartB:1, cartR:1, corn:1, steel:1, brass:1, glassG:1 };   // after dark these are seen by their own bulbs
var UMB = [['plasR','plasW'], ['plasB','plasY'], ['plasG','plasW'], ['plasR','plasY'], ['plasB','plasW'], ['plasY','plasG'], ['plasR','plasB']];

C.build = function () {
  var r = M.rng(4417), strips = {}; C.cafePts = []; C.kioskMouths = []; C.walkSolids=[];
  // what the evening fills in (main.js and streetlife.js read these): the café seats and argilehs, the bulbs, the carts
  var r2 = M.rng(5521); C.seats = []; C.hooks = []; C.bulbPts = []; C.carts = [];
  var inBuilding = TREES.index(D.buildings.map(function (b) { return b[1]; }));
  var inRoad = TREES.index(D.major.concat(D.minor));
  function strip(x) {
    var k = Math.floor(x / STRIP);
    if (!strips[k]) { var s = strips[k] = { x:(k + .5) * STRIP, z:0, nz:0, b:{} }; Object.keys(LOOK).forEach(function (n) { s.b[n] = new E.MeshBuilder(); }); }
    return strips[k];
  }
  function free(x, z, pad) { return H.groundY(x, z) > 1 && !inBuilding(x, z, pad) && !inRoad(x, z, pad * .5); }
  function box(s, n, x, y, z, w, h, d, yaw) {
    // Kept only until the Corniche footpaths are solved. Real solids, not light pools or canopies.
    if(y-h*.5 < H.elevation(z)+1.65 && y+h*.5 > H.elevation(z)+.08)
      C.walkSolids.push([x,z,w*.5,d*.5,Math.cos(yaw||0),Math.sin(yaw||0)]);
    E.addRotBox(s.b[n], x, y, z, w, h, d, yaw || 0, 1);
  }
  function rot(cx, cz, yaw, u, v) { var c = Math.cos(yaw), sn = Math.sin(yaw); return [cx + u * c - v * sn, cz + u * sn + v * c]; }
  function chair(s, x, y, z, yaw, col) {   // a white or coloured stacking chair: seat, back, four legs read as one
    var p = rot(x, z, yaw, 0, .22);
    box(s, col, x, y + .44, z, .44, .05, .44, yaw);
    box(s, col, p[0], y + .70, p[1], .44, .46, .05, yaw);
    box(s, col, x, y + .21, z, .40, .42, .40, yaw);
  }
  function table(s, x, y, z, col) { box(s, col, x, y + .70, z, .80, .05, .80, 0); box(s, col, x, y + .36, z, .10, .70, .10, 0); }
  function umbrella(s, x, y, z, cols, tilt) {
    var top = y + 2.25 + r() * .2, R = 1.15 + r() * .25, N = 8, rim = y + 1.75, tx = tilt * .5;
    box(s, 'plasW', x, y + 1.15, z, .05, 2.3, .05, 0);
    for (var i = 0; i < N; i++) {
      var m = s.b[cols[i & 1]], a0 = i / N * 6.2832, a1 = (i + 1) / N * 6.2832;
      var pa = [x + tx, top, z], pp = [x + Math.cos(a0) * R, rim + Math.cos(a0) * tilt, z + Math.sin(a0) * R], pq = [x + Math.cos(a1) * R, rim + Math.cos(a1) * tilt, z + Math.sin(a1) * R];
      m.tri(m.add(pa), m.add(pq), m.add(pp));                                // the top, lit by the sun
      m.tri(m.add([pa[0], pa[1] - .03, pa[2]]), m.add([pp[0], pp[1] - .03, pp[2]]), m.add([pq[0], pq[1] - .03, pq[2]]));   // the underside, its own vertices so it shades on its own
    }
  }
  function bulbs(s, pts) {   // a string of bulbs between posts, sagging a little between each
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], c = pts[i], L = Math.hypot(c[0] - a[0], c[2] - a[2]), n = Math.max(2, Math.round(L / .9));
      for (var j = 0; j <= n; j++) {
        var t = j / n, sag = Math.sin(t * Math.PI) * Math.min(.45, L * .05);
        var x = M.mix(a[0], c[0], t), y = M.mix(a[1], c[1], t) - sag, z = M.mix(a[2], c[2], t);
        if (j < n) { var t2 = (j + 1) / n, y2 = M.mix(a[1], c[1], t2) - Math.sin(t2 * Math.PI) * Math.min(.45, L * .05);
          E.appendMesh(s.b.wire, E.tube(function (u) { return [x + (M.mix(a[0], c[0], t2) - x) * u, y + (y2 - y) * u, z + (M.mix(a[2], c[2], t2) - z) * u]; }, function () { return .012; }, 3, 1, [0, 1, 0])); }
        box(s, 'bulb', x, y - .07, z, .09, .12, .09, 0); C.bulbPts.push([x, y - .07, z]);
      }
    }
  }
  // a café terrace: a deck on posts at the top of the sand, a reed shade over half of it, tables and chairs, a
  // kiosk at the back with its painted sign, and bulbs strung round the shade
  function cafe(x, bz) {
    var s = strip(x), yaw = (r() - .5) * .12, W = 13 + r() * 5, Dp = 8 + r() * 3, cz = bz + 4 + Dp / 2, g = H.elevation(cz), y = g + .85;
    var cx = x; C.cafePts.push([x, cz, y]);
    function P(u, v) { return rot(cx, cz, yaw, u, v); }
    for (var u = -W / 2 + .3; u <= W / 2; u += W / 4) for (var v = -Dp / 2 + .3; v <= Dp / 2; v += Dp / 2 - .3) { var p = P(u, v); box(s, 'post', p[0], g + .4, p[1], .22, 1.1, .22, yaw); }
    box(s, 'deck', cx, y, cz, W, .14, Dp, yaw);
    var rp = P(0, -Dp / 2 + .05); box(s, 'rail', rp[0], y + .5, rp[1], W, .05, .05, yaw); box(s, 'rail', rp[0], y + .25, rp[1], W, .04, .04, yaw);
    [-1, 1].forEach(function (sd) { var q = P(sd * (W / 2 - .05), 0); box(s, 'rail', q[0], y + .5, q[1], .05, .05, Dp, yaw); });
    for (u = -W / 2 + .4; u < W / 2; u += 1.2) { var q = P(u, -Dp / 2 + .05); box(s, 'rail', q[0], y + .25, q[1], .04, .5, .04, yaw); }
    // the shade: four tall posts and a flat roof of reed mats, its edge a strip of white cloth
    var sw = W * .62, sd = Dp * .7, sh = y + 2.7, corners = [];
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) { var q = P(c[0] * sw / 2, c[1] * sd / 2 - Dp * .1); box(s, 'post', q[0], (y + sh) / 2, q[1], .14, sh - y, .14, yaw); corners.push([q[0], sh - .05, q[1]]); });
    var sc = P(0, -Dp * .1); box(s, 'reed', sc[0], sh + .05, sc[1], sw + .4, .10, sd + .4, yaw);
    var fr = P(0, -Dp * .1 - sd / 2 - .2); box(s, 'cloth', fr[0], sh - .12, fr[1], sw + .4, .3, .03, yaw);
    corners.push(corners[0]); bulbs(s, corners);
    // the bulbs' light after dark: a warm pool on the deck under the shade and on the reed above it, a fainter one on the sand
    function pool(y0, u0, v0, hu, hv, down) { var g = s.b.glow, q = [[-hu, -hv], [hu, -hv], [hu, hv], [-hu, hv]].map(function (c) { var p = P(u0 + c[0], v0 + c[1]); return g.add([p[0], y0, p[1]], [c[0] > 0 ? 1 : 0, c[1] > 0 ? 1 : 0]); }); if (down) g.quad(q[3], q[2], q[1], q[0]); else g.quad(q[0], q[1], q[2], q[3]); }
    pool(y + .09, 0, -Dp * .1, sw / 2 + 2.2, sd / 2 + 2.2, false); pool(sh - .02, 0, -Dp * .1, sw / 2 + .6, sd / 2 + .6, true); pool(g + .05, 0, -Dp / 2 - 3, sw / 2 + 4, 4.5, false);
    // tables in two rows, three or four chairs round each, all one colour per café as the owner bought them
    var col = ['plasW', 'plasW', 'plasR', 'plasB', 'plasG', 'plasY'][Math.floor(r() * 6)];
    for (var tu = -sw / 2 + 1.1; tu < sw / 2 - .5; tu += 2.2) for (var tv = -1; tv <= 1; tv += 2) {
      var t = P(tu + (r() - .5) * .4, -Dp * .1 + tv * sd * .22); table(s, t[0], y + .07, t[1], 'plasW');
      for (var k = 0; k < 4; k++) { if (r() < .2) continue; var a = k * 1.571 + yaw + (r() - .5) * .5, ch = [t[0] + Math.cos(a) * .7, t[1] + Math.sin(a) * .7]; chair(s, ch[0], y + .07, ch[1], a + 1.571, col);
        C.seats.push([ch[0], y + .07, ch[1], Math.atan2(t[0] - ch[0], t[1] - ch[1]), C.cafePts.length - 1]); }
      if (r2() < .5) argileh(s, t[0] + (r2() < .5 ? -1 : 1) * .5, y + .07, t[1] + .45, C.cafePts.length - 1);   // the argileh on the deck by the table
    }
    // the kiosk at the back: a block with a counter, a fridge-white side, a painted sign over it
    var kq = P(W / 2 - 1.8, Dp / 2 - 1.3); box(s, 'plasW', kq[0], y + 1.15, kq[1], 3.0, 2.2, 2.2, yaw);
    var ks = P(W / 2 - 1.8, Dp / 2 - 2.45); box(s, 'sign', ks[0], y + 2.45, ks[1], 3.2, .55, .08, yaw);
    box(s, 'plasR', ks[0], y + 1.0, ks[1], 2.6, .12, .3, yaw);
    C.kioskMouths.push([ks[0],ks[1],y+.075,yaw]); // front of the actual existing counter, not the centre of its deck
    // steps down to the sand on the sea side
    var st = P(-W / 2 + 1.5, -Dp / 2 - .6); box(s, 'post', st[0], g + .3, st[1], 1.4, .35, .9, yaw);
    return W;
  }
  // an argileh: the glass base, the brass stem and tray, the clay bowl with its coal, the hose looped up to a chair
  function argileh(s, x, y, z, cafe) {
    E.appendMesh(s.b.glassG, E.createOrb([x, y + .17, z], .16, 1.05));
    E.appendMesh(s.b.brass, E.tube(function (u) { return [x, y + .30 + u * .42, z]; }, function () { return .022; }, 5, 1, [1, 0, 0]));
    box(s, 'brass', x, y + .60, z, .20, .02, .20, 0); box(s, 'deck', x, y + .78, z, .08, .09, .08, 0);
    E.appendMesh(s.b.hose, E.tube(function (u) { return [x + u * .55, y + .45 + Math.sin(u * 3.1) * .25 - u * .1, z - u * .2]; }, function () { return .016; }, 4, 5, [0, 1, 0]));
    C.hooks.push([x, y + .85, z, cafe]);
  }
  // a light's warm pool on the ground, drawn after dark with the cafés' own (the strip's glow look)
  function pool2(s, cx, y0, cz, hu, hv) { var g = s.b.glow, q = [[-hu, -hv], [hu, -hv], [hu, hv], [-hu, hv]].map(function (c) { return g.add([cx + c[0], y0, cz + c[1]], [c[0] > 0 ? 1 : 0, c[1] > 0 ? 1 : 0]); }); g.quad(q[0], q[1], q[2], q[3]); }
  // a seller's cart at the top of the sand, as along the corniche every evening: boiled corn on the cob from a steaming
  // pot under a yellow cart, termis (lupin beans) from a blue one, coffee and tea from a red one with a brass dallah. A
  // canopy on four poles with a bulb under it and a string of small bulbs round its edge; the seller behind, facing the sea
  function cart(x, z, kind) {
    var s = strip(x), g = H.elevation(z), body = ['cartY', 'cartB', 'cartR'][kind], roof = kind === 2 ? 'plasW' : ['plasR', 'plasW', 'plasW'][kind];
    [-.62, .62].forEach(function (sx) { E.appendMesh(s.b.tyre, E.tube(function (u) { return [x - .2, g + .30, z + sx * (.94 + u * .14)]; }, function () { return .30; }, 10, 1, [0, 1, 0])); box(s, 'rail', x - .2, g + .30, z + sx, .40, .40, .10, 0); });   // two car tyres on an axle
    box(s, body, x, g + .80, z, 1.70, .90, 1.05, 0);                       // the body
    box(s, 'plasW', x, g + 1.27, z, 1.80, .05, 1.15, 0);                    // the counter top
    box(s, 'post', x + 1.05, g + .55, z, .5, .05, .05, 0);                 // the handle
    [[-.82, -.5], [.82, -.5], [.82, .5], [-.82, .5]].forEach(function (c) { box(s, 'rail', x + c[0], g + 1.80, z + c[1], .04, 1.05, .04, 0); });
    box(s, roof, x, g + 2.34, z, 2.0, .05, 1.3, 0); box(s, body, x, g + 2.24, z - .66, 2.0, .18, .03, 0); box(s, body, x, g + 2.24, z + .66, 2.0, .18, .03, 0);
    var steam;
    if (kind < 2) {   // the big pot, steaming: the corn in its water, or the beans
      E.appendMesh(s.b.steel, E.tube(function (u) { return [x - .45, g + 1.30 + u * .42, z]; }, function () { return .30; }, 10, 1, [1, 0, 0]));
      box(s, 'steel', x - .45, g + 1.73, z, .50, .03, .50, 0); box(s, 'steel', x - .45, g + 1.78, z, .10, .06, .10, 0);
      steam = [x - .45, g + 1.80, z];
      if (kind === 0) for (var k = 0; k < 9; k++) box(s, 'corn', x + .15 + (k % 3) * .2, g + 1.33 + Math.floor(k / 3) * .07, z - .2 + (k % 2) * .1, .07, .07, .26, .2 * (k % 3));   // cobs heaped on the counter
      else { box(s, 'glassG', x + .35, g + 1.48, z, .70, .38, .55, 0); box(s, 'corn', x + .35, g + 1.34, z, .62, .08, .48, 0); }   // the glass case, the yellow beans in it
    } else {   // coffee: a big brass dallah on a burner, thermoses and cups
      E.appendMesh(s.b.brass, E.createOrb([x - .4, g + 1.45, z], .17, 1.2));
      E.appendMesh(s.b.brass, E.tube(function (u) { return [x - .4 + u * .22, g + 1.48 + u * .18, z]; }, function (u) { return .025 * (1 - u * .5); }, 5, 1, [0, 0, 1]));
      box(s, 'tyre', x - .4, g + 1.32, z, .26, .06, .26, 0);
      for (var q = 0; q < 3; q++) { E.appendMesh(s.b[q === 1 ? 'cartR' : 'plasW'], E.tube(function (u) { return [x + .1 + q * .2, g + 1.30 + u * .34, z + .25]; }, function () { return .07; }, 6, 1, [1, 0, 0])); }
      for (q = 0; q < 6; q++) box(s, 'plasW', x + .15 + (q % 3) * .12, g + 1.33, z - .2 + Math.floor(q / 3) * .12, .05, .07, .05, 0);
      steam = [x - .32, g + 1.68, z];
    }
    box(s, 'bulb', x, g + 2.20, z, .10, .14, .10, 0);
    bulbs(s, [[x - .98, g + 2.30, z - .64], [x + .98, g + 2.30, z - .64], [x + .98, g + 2.30, z + .64]]);
    pool2(s, x, g + .05, z, 3.4, 3.0);
    C.carts.push({ x:x, z:z, g:g, kind:kind, lamp:[x, g + 2.15, z], steam:steam });
  }
  function umbrellas(x, bz) {
    var s = strip(x), n = 3 + Math.floor(r() * 5);
    for (var i = 0; i < n; i++) {
      var ux = x + (r() - .5) * 26, uz = bz + 5 + r() * 12; if (!free(ux, uz, 1.5)) continue;
      var y = H.elevation(uz) - .02, cols = UMB[Math.floor(r() * UMB.length)];
      umbrella(s, ux, y, uz, cols, (r() - .5) * .3);
      var nc = Math.floor(r() * 4), ccol = r() < .6 ? 'plasW' : cols[0];
      for (var k = 0; k < nc; k++) { var a = r() * 6.28; chair(s, ux + Math.cos(a) * .9, y, uz + Math.sin(a) * .9, a + 1.571 + (r() - .5), ccol); }
    }
  }
  function lifeguard(x, bz) {
    var s = strip(x), z = bz + 7, g = H.elevation(z), y = g + 2.6;
    [[-.8, -.8], [.8, -.8], [.8, .8], [-.8, .8]].forEach(function (c) { box(s, 'post', x + c[0], g + 1.3, z + c[1], .14, 2.6, .14, 0); });
    box(s, 'deck', x, y, z, 2.2, .12, 2.2, 0);
    box(s, 'guard', x, y + .8, z + .35, 1.8, 1.5, 1.4, 0);
    box(s, 'plasW', x, y + .9, z - .34, 1.82, .5, .04, 0);
    box(s, 'guard', x, y + 1.7, z, 2.4, .1, 2.4, 0);
    box(s, 'rail', x, y + .4, z - 1.05, 2.1, .05, .05, 0);
    for (var k = 0; k < 6; k++) box(s, 'deck', x - 1.4, g + .25 + k * .43, z + .9 - k * .3, .8, .06, .28, 0);   // the ladder
  }
  // walk both beaches; the port and its breakwaters sit between them
  var cafes = 0, nextCafe = -1460, nextGuard = -1400, nextUmb = -1480;
  for (var x = -1480; x <= 1480; x += 4) {
    if (x > -330 && x < 250) continue;
    var bz = H.beach(x); if (bz < -150) continue;
    var room = 0; for (var z = bz + 3; z < bz + 60; z += 3) { if (!free(x, z, 3)) break; room = z - bz; }
    if (x >= nextCafe && room >= 18 && free(x - 9, bz + 8, 2) && free(x + 9, bz + 8, 2)) { var cw = cafe(x, bz); cafes++;
      // one or two sellers' carts beside each café, up where the families come down onto the sand
      [-1, 1].forEach(function (sd, i) { if (i && r2() < .45) return;
        for (var tr = 0; tr < 6; tr++) { var kx = x + sd * (cw / 2 + 3 + r2() * 5), kz = bz + 15 + r2() * 4;
          if (free(kx, kz, 2.2)) { cart(kx, kz, Math.floor(r2() * 3)); break; } } }); nextCafe = x + 70 + r() * 70; nextUmb = Math.max(nextUmb, x + 16); continue; }
    if (x >= nextGuard && room >= 12) { lifeguard(x, bz); nextGuard = x + 260 + r() * 80; continue; }
    if (x >= nextUmb && room >= 14) { umbrellas(x, bz); nextUmb = x + 22 + r() * 30; }
  }
  var out = [];
  Object.keys(strips).forEach(function (k) {
    var s = strips[k], g = {}, tris = 0, zs = [];
    Object.keys(s.b).forEach(function (n) { var b = s.b[n]; if (!b.idx.length) return; for (var i = 2; i < b.p.length; i += 3) zs.push(b.p[i]); tris += b.idx.length / 3; g[n] = E.upload(b.finish()); });
    if (!zs.length) return;
    var z0 = Math.min.apply(null, zs), z1 = Math.max.apply(null, zs);
    out.push({ x:s.x, z:(z0 + z1) / 2, r:Math.hypot(STRIP / 2, (z1 - z0) / 2) + 4, g:g, tris:tris });
  });
  C.strips = out; C.cafes = cafes;
  return out;
};
C.draw = function (eye, FR, night) {
  if (!C.strips) return;
  C.strips.forEach(function (s) {
    if (Math.hypot(s.x - eye[0], s.z - eye[2]) - s.r > FAR * (window.LOADK || 1) || !E.sphereIn(FR, s.x, 2, s.z, s.r)) return;
    Object.keys(s.g).forEach(function (n) {
      if (n === 'glow') return;
      var L = n === 'bulb' && night > .25 ? NIGHT_BULB : LOOK[n];
      if (night > .5 && CART_LIT[n]) { var lk = .34 + .26 * Math.min(1, (night - .5) * 3); E.draw(s.g[n], M.mixVec([0, 0, 0], [L[0][0], L[0][1] * .86, L[0][2] * .68], lk), M.mixVec([0, 0, 0], [L[1][0], L[1][1] * .86, L[1][2] * .68], lk), 9); return; }   // under the cart's own bulb
      E.draw(s.g[n], L[0], L[1], L[2]);
    });
    if (s.g.glow && night > .2) { E.gl.depthMask(false); E.draw(s.g.glow, [1.0, .74, .42], [1.0, .80, .50], 9, { seed:81, alpha:.42 * Math.min(1, (night - .2) * 2.5) }); E.gl.depthMask(true); }
  });
};
C.shadow = function (eye) {
  if (!C.strips) return;
  C.strips.forEach(function (s) {
    if (Math.hypot(s.x - eye[0], s.z - eye[2]) - s.r > 220) return;
    if (E.cullInst && E.cullP && !E.sphereIn(E.cullP, s.x, 2, s.z, s.r + 2)) return;   // outside the sun's box
    ['deck', 'reed', 'plasW', 'plasR', 'plasB', 'plasG', 'plasY', 'guard', 'post'].forEach(function (n) { if (s.g[n]) E.draw(s.g[n], [0, 0, 0]); });
  });
};
})();

