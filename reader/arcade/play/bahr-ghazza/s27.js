
// Bahr Ghazza: the painted wall along the back of the west quay. In the 2021 Al Jazeera photograph of the port a
// horse cart passes a long rendered wall covered in murals: faces, flags, the sea, writing. Here it is a 2.3 m wall
// following the back of the quay, divided into panels, most of them painted: the flag, a sun over waves, a boat,
// fish, bands of colour; a few left bare and faded. One mesh per paint colour, so a handful of draws.
(function () {
'use strict';
var E = ENG, M = E.math, B = E.MeshBuilder;
var MURALS = window.MURALS = {};
var PAINT = {
  white:[[0.90, 0.89, 0.85], [0.95, 0.94, 0.90]], black:[[0.10, 0.10, 0.11], [0.16, 0.16, 0.17]],
  green:[[0.10, 0.48, 0.26], [0.16, 0.56, 0.32]], red:[[0.76, 0.14, 0.12], [0.86, 0.22, 0.17]],
  blue:[[0.14, 0.38, 0.70], [0.22, 0.48, 0.80]], sky:[[0.48, 0.74, 0.88], [0.58, 0.82, 0.94]],
  yellow:[[0.94, 0.76, 0.18], [0.98, 0.84, 0.30]], sea:[[0.10, 0.56, 0.60], [0.16, 0.64, 0.66]]
};
MURALS.build = function (H, x0, x1) {
  var wall = new B(), paint = {}, r = M.rng(9021), TOP = 2.3, BASE = 1.6;
  Object.keys(PAINT).forEach(function (k) { paint[k] = new B(); });
  function zAt(x) { return H.quayBack(x) + 0.35; }
  // the wall itself: segments every 2 m along the back of the quay, faces and a coping
  for (var x = x0; x < x1; x += 2) {
    var xa = x, xb = Math.min(x1, x + 2), za = zAt(xa), zb = zAt(xb);
    var q = [[xa, za], [xb, zb], [xb, zb + 0.4], [xa, za + 0.4]];
    for (var k = 0; k < 4; k++) {
      var a = q[k], c = q[(k + 1) % 4];
      wall.quad(wall.add([a[0], BASE + TOP, a[1]], [0, 1]), wall.add([a[0], BASE - 0.3, a[1]], [0, 0]), wall.add([c[0], BASE - 0.3, c[1]], [1, 0]), wall.add([c[0], BASE + TOP, c[1]], [1, 1]));
    }
    var top = q.map(function (p) { return wall.add([p[0], BASE + TOP, p[1]], [p[0] * .2, p[1] * .2]); });
    wall.quad(top[3], top[2], top[1], top[0]);
  }
  // a painted rectangle on the seaward face, u along the wall (metres from x), v up from the foot (metres)
  function rect(col, xs, v0, w, h, inset) {
    var b = paint[col], xe = xs + w, d = 0.02 + (inset || 0) * 0.004;
    var p = [[xs, v0], [xe, v0], [xe, v0 + h], [xs, v0 + h]].map(function (t) { return b.add([t[0], BASE + t[1], zAt(t[0]) - d], [0, 0]); });
    b.quad(p[0], p[3], p[2], p[1]);
  }
  function disc(col, cx, cv, rad, inset) {
    var b = paint[col], d = 0.02 + (inset || 0) * 0.004, n = 14, c = b.add([cx, BASE + cv, zAt(cx) - d], [0, 0]), ring = [];
    for (var i = 0; i <= n; i++) { var a = i / n * 6.283, px = cx + Math.cos(a) * rad; ring.push(b.add([px, BASE + cv + Math.sin(a) * rad, zAt(px) - d], [0, 0])); }
    for (i = 0; i < n; i++) b.tri(c, ring[i + 1], ring[i]);
  }
  function tri(col, pts, inset) {
    var b = paint[col], d = 0.02 + (inset || 0) * 0.004;
    var ids = pts.map(function (t) { return b.add([t[0], BASE + t[1], zAt(t[0]) - d], [0, 0]); });
    // wind it so the face looks out to sea (-z), whichever way the points were given
    var cz = (pts[1][0] - pts[0][0]) * (pts[2][1] - pts[0][1]) - (pts[1][1] - pts[0][1]) * (pts[2][0] - pts[0][0]);
    if (cz > 0) b.tri(ids[0], ids[2], ids[1]); else b.tri(ids[0], ids[1], ids[2]);
  }
  var kinds = ['flag', 'sun', 'boat', 'fish', 'bands', 'flag', 'sun', 'bare', 'bands', 'boat'];
  for (x = x0 + 1; x < x1 - 4; ) {
    var w = 3.5 + r() * 3.5, kind = kinds[Math.floor(r() * kinds.length)], v0 = 0.15, h = TOP - 0.4;
    if (x + w > x1 - 1) break;
    if (kind === 'flag') {                  // the Palestinian flag, painted across a panel
      rect('black', x, v0 + h * 2 / 3, w, h / 3); rect('white', x, v0 + h / 3, w, h / 3); rect('green', x, v0, w, h / 3);
      tri('red', [[x + w, v0], [x + w * 0.62, v0 + h / 2], [x + w, v0 + h]], 1);   // the hoist on the left as you face the wall from the sea (x runs right to left)
    } else if (kind === 'sun') {            // a sun over the sea
      rect('sky', x, v0 + h * 0.4, w, h * 0.6); rect('sea', x, v0, w, h * 0.4);
      disc('yellow', x + w * (0.3 + r() * 0.4), v0 + h * 0.62, Math.min(w, h) * 0.18, 1);
      for (var k2 = 0; k2 < 3; k2++) rect('white', x + w * 0.1, v0 + h * (0.08 + k2 * 0.1), w * 0.8, 0.05, 1);
    } else if (kind === 'boat') {           // a hasaka on the water, yellow with a blue rail
      rect('sky', x, v0 + h * 0.35, w, h * 0.65); rect('blue', x, v0, w, h * 0.35);
      var bx = x + w * 0.2, bw = w * 0.6, by = v0 + h * 0.3;
      tri('yellow', [[bx, by + 0.35], [bx + bw, by + 0.55], [bx + bw * 0.15, by]], 1); tri('yellow', [[bx + bw * 0.15, by], [bx + bw, by + 0.55], [bx + bw * 0.85, by]], 1);
      rect('blue', bx + bw * 0.1, by + 0.38, bw * 0.85, 0.07, 2);
      disc('white', x + w * 0.8, v0 + h * 0.8, 0.22, 1);
    } else if (kind === 'fish') {           // fish swimming on turquoise
      rect('sea', x, v0, w, h);
      for (k2 = 0; k2 < 4; k2++) { var fx = x + 0.5 + r() * (w - 1.4), fv = v0 + 0.3 + r() * (h - 0.6), fc = ['yellow', 'red', 'white', 'blue'][k2];
        disc(fc, fx, fv, 0.22, 1); tri(fc, [[fx + 0.18, fv], [fx + 0.5, fv + 0.2], [fx + 0.5, fv - 0.2]], 1); }
    } else if (kind === 'bands') {          // bands of colour with writing-like dashes
      var cols = ['red', 'yellow', 'green', 'blue', 'sea'];
      for (k2 = 0; k2 < 4; k2++) rect(cols[Math.floor(r() * cols.length)], x, v0 + k2 * h / 4, w, h / 4);
      for (k2 = 0; k2 < 6; k2++) rect(r() < 0.5 ? 'black' : 'white', x + 0.3 + k2 * (w - 0.6) / 6, v0 + h * 0.42, (w - 0.6) / 8, 0.12, 1);
    }                                       // 'bare': the render left plain
    x += w + 0.4 + r() * 1.2;
  }
  var out = { wall:E.upload(wall.finish()), paint:[] };
  Object.keys(PAINT).forEach(function (k) { if (paint[k].idx.length) out.paint.push({ mesh:E.upload(paint[k].finish()), col:PAINT[k] }); });
  out.x = (x0 + x1) / 2; out.z = zAt(out.x); out.r = (x1 - x0) / 2 + 10;
  return out;
};
MURALS.draw = function (W, eye, FR) {
  if (Math.hypot(W.x - eye[0], W.z - eye[2]) > W.r + 450 || !E.sphereIn(FR, W.x, 2.8, W.z, W.r)) return;
  E.draw(W.wall, [0.78, 0.75, 0.68], [0.88, 0.85, 0.78], 3, { seed:61 });
  W.paint.forEach(function (p) { E.draw(p.mesh, p.col[0], p.col[1], 0); });
};
})();

