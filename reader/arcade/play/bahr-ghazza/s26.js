
// Bahr Ghazza: donkey and horse carts on the fishing quay, the driver standing with the reins, fish crates stacked
// high behind (red and blue, as in the 2021 Al Jazeera photograph of a white horse cart by the mural wall) or
// vegetables. They plod up and down the quay, following its edge.
(function () {
'use strict';
var E = ENG, M = E.math;
var CARTS = window.CARTS = {};
function legs(sw) {
  var b = new E.MeshBuilder();
  [[-0.13, 0.36, 1], [0.13, 0.36, -1], [-0.13, -0.42, -1], [0.13, -0.42, 1]].forEach(function (L) {
    E.appendMesh(b, E.tube(function (s) { return [L[0], 0.66 - s * 0.66, L[1] + s * sw * L[2]]; }, function (s) { return 0.055 - s * 0.02; }, 5, 2, [1, 0, 0]));
  });
  return E.upload(b.finish());
}
CARTS.build = function (PY, zAt, spans) {   // spans: one stretch of quay per cart [[x0, x1, lane], ...], not overlapping, clear of the net heaps
  var d = new E.MeshBuilder(), c = new E.MeshBuilder(), w = new E.MeshBuilder(), lf = new E.MeshBuilder(), lfR = new E.MeshBuilder(), lv = new E.MeshBuilder();
  // the donkey
  E.appendMesh(d, E.tube(function (s) { return [0, 0.86 + Math.sin(s * Math.PI) * 0.03, -0.58 + s * 1.06]; }, function (s) { return 0.17 + Math.sin(s * Math.PI) * 0.08; }, 8, 6, [1, 0, 0]));
  E.appendMesh(d, E.tube(function (s) { return [0, 0.92 + s * 0.34, 0.40 + s * 0.26]; }, function (s) { return 0.11 - s * 0.02; }, 6, 2, [1, 0, 0]));
  E.appendMesh(d, E.tube(function (s) { return [0, 1.28 - s * 0.24, 0.64 + s * 0.30]; }, function (s) { return 0.10 - s * 0.035; }, 6, 3, [1, 0, 0]));
  [-1, 1].forEach(function (sd) { E.addRotBox(d, sd * 0.06, 1.42, 0.62, 0.05, 0.24, 0.07, 0, 4); });
  E.appendMesh(d, E.tube(function (s) { return [0, 0.92 - s * 0.45, -0.60 - s * 0.08]; }, function () { return 0.025; }, 4, 2, [1, 0, 0]));
  // the cart: a flat bed with low sides, two shafts to the harness
  E.addRotBox(c, 0, 0.78, -1.75, 1.3, 0.08, 1.7, 0, 1);
  [-1, 1].forEach(function (sd) { E.addRotBox(c, sd * 0.64, 0.92, -1.75, 0.05, 0.22, 1.7, 0, 2);
    E.appendMesh(c, E.tube(function (s) { return [sd * (0.46 - s * 0.24), 0.80, -0.9 + s * 1.0]; }, function () { return 0.03; }, 4, 1, [0, 1, 0])); });
  E.addRotBox(c, 0, 0.92, -2.6, 1.3, 0.22, 0.05, 0, 3);
  // wheels: car tyres on an axle, as most carts here have
  [-1, 1].forEach(function (sd) {
    E.appendMesh(w, E.tube(function (s) { return [sd * (0.70 + s * 0.14), 0.36, -1.75]; }, function () { return 0.36; }, 14, 1, [0, 1, 0]));
    var ring = [], ring2 = [], cx = sd * 0.84;
    for (var i = 0; i <= 14; i++) { var a = i / 14 * 6.283; ring.push(w.add([cx, 0.36 + Math.cos(a) * 0.36, -1.75 + Math.sin(a) * 0.36], [0, 0])); }
    var hub = w.add([cx + sd * 0.01, 0.36, -1.75], [0, 0]);
    for (i = 0; i < 14; i++) { if (sd > 0) w.tri(hub, ring[i], ring[i + 1]); else w.tri(hub, ring[i + 1], ring[i]); }
  });
  // loads: blue fish crates, or a heap of vegetables
  // four stacks of crates, three high, two stacks red and two blue
  for (var k = 0; k < 12; k++) { var st = k % 4; E.addRotBox(st === 1 || st === 2 ? lfR : lf, (st % 2 - 0.5) * 0.56, 0.98 + Math.floor(k / 4) * 0.3, -1.25 - Math.floor(st / 2) * 0.62, 0.52, 0.28, 0.56, 0, k); }
  for (k = 0; k < 14; k++) E.appendMesh(lv, E.createOrb([Math.sin(k * 2.1) * 0.4, 0.92 + (k % 3) * 0.08, -1.3 - (k % 5) * 0.2], 0.16, 0.85));
  var r = M.rng(73), list = [];
  for (var n = 0; n < 4; n++) {
    var sp = spans[n % spans.length], a0 = sp[0], a1 = sp[1], lane = sp[2] || 0;   // each cart keeps to its own stretch, so none drives through another
    var wo = PEOPLE.outfit(r, 1); wo.kind = 1;
    var horse = n === 0;
    list.push({ a:a0, b:a1, zAt:(function (l) { return function (x) { return zAt(x) + l; }; })(lane), y:PY, sp:(horse ? 1.5 : 1.1) + r() * 0.3, ph:r() * 50, load:n !== 3, w:wo, horse:horse,
      col:horse ? [0.86, 0.84, 0.80] : [[0.46, 0.42, 0.38], [0.36, 0.31, 0.27], [0.55, 0.52, 0.48]][n % 3],
      tk:[[[0.78, 0.10, 0.10], [0.96, 0.78, 0.16], [0.96, 0.94, 0.88]], [[0.12, 0.28, 0.66], [0.96, 0.78, 0.16], [0.86, 0.14, 0.12]], [[0.10, 0.46, 0.26], [0.92, 0.20, 0.16], [0.97, 0.90, 0.30]]][n % 3] });
  }
  // the beach's own animals (streetlife.js), jointed and walking, when they are there
  var an = window.STREETLIFE && STREETLIFE.animal ? { donkey:STREETLIFE.animal('donkey'), horse:STREETLIFE.animal('horse') } : null;
  return { list:list, an:an, donkey:E.upload(d.finish()), cart:E.upload(c.finish()), wheels:E.upload(w.finish()), fish:E.upload(lf.finish()), fishR:E.upload(lfR.finish()), veg:E.upload(lv.finish()), legs:[legs(0.16), legs(0), legs(-0.16)] };
};
CARTS.draw = function (C, t, eye, FR, meshes) {
  C.list.forEach(function (k) {
    var L = Math.abs(k.b - k.a), per = L / k.sp, u = ((t + k.ph) / per) % 2, back = u > 1, f = back ? 2 - u : u;
    var x = k.a + (k.b - k.a) * f, goingB = (k.b > k.a) !== back, yaw = goingB ? Math.PI / 2 : -Math.PI / 2;
    var z = k.zAt(x) + (goingB ? 0 : 2.6);  // keep to the right
    var dir = goingB ? 1 : -1, slope = (k.zAt(x + 1) - k.zAt(x - 1)) / 2; yaw = Math.atan2(dir, dir * slope);   // face along the quay where it bends
    var gy = Math.max(k.y, HARBOUR.groundY(x, z)); k.x = x; k.cz = z;
    var dx = x - eye[0], dz = z - eye[2]; if (dx * dx + dz * dz > 200 * 200 || !E.sphereIn(FR, x, k.y + 1, z, 3)) return;
    var big = k.horse ? 1.5 : 1.15, bob = Math.abs(Math.sin(t * 3.2 + k.ph)) * 0.03, o = { off:[x, gy + bob, z, big], yaw:yaw }, o0 = { off:[x, gy, z, 1], yaw:yaw }, o1 = { off:[x, gy, z, big], yaw:yaw };
    var A = C.an && (k.horse ? C.an.horse : C.an.donkey);
    if (A) { var sc = k.horse ? 0.95 : 1.1, cyc = ((t + k.ph) * k.sp / (A.stride * sc)) % 1, NL = STREETLIFE.NL;
      STREETLIFE.animalDraw(A, k.col, k.tk, [x, gy + (0.5 - 0.5 * Math.cos(cyc * 4 * Math.PI)) * 0.03, z, sc], [x, gy, z, sc], yaw, Math.floor(cyc * NL) % NL, false); }
    else { E.draw(C.donkey, k.col, [0.82, 0.80, 0.76], 0, o);
      var ph = Math.sin(t * 3.2 + k.ph); E.draw(C.legs[ph > 0.4 ? 0 : ph < -0.4 ? 2 : 1], k.col, k.col, 0, o1); }
    E.draw(C.cart, [0.46, 0.34, 0.22], [0.55, 0.42, 0.28], 0, o0);
    E.draw(C.wheels, [0.12, 0.12, 0.13], [0.2, 0.2, 0.2], 0, o0);
    if (k.load) { E.draw(C.fish, [0.12, 0.34, 0.66], [0.20, 0.44, 0.78], 0, o0); E.draw(C.fishR, [0.72, 0.12, 0.10], [0.84, 0.20, 0.16], 0, o0); } else E.draw(C.veg, [0.30, 0.55, 0.22], [0.85, 0.30, 0.18], 0, o0);
    var s = Math.sin(yaw), cy = Math.cos(yaw);
    PEOPLE.drawPerson(meshes, k.w, [x + s * -2.25, gy + 0.82, z + cy * -2.25, 1], yaw, 'hold', null);
  });
};
})();

