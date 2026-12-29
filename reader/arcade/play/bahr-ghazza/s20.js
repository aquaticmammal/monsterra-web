
// Bahr Ghazza: things the sea keeps. Wine jars from Gaza's old trade, stone anchors, the weights of a net,
// lying half in the sand off Anthedon, by the columns and on the reef. Swim close to find them.
(function () {
'use strict';
var E = ENG, M = E.math;
var FINDS = window.FINDS = {};
FINDS.LORE = {
  jar:     { en:'A Gaza jar', ar:'جرّة غزّية',
             t_en:'Gaza’s wine went out across the Mediterranean in tall, narrow jars like this one, from about the 4th to the 7th century.',
             t_ar:'كان نبيذ غزة يُشحن عبر المتوسط في جرار طويلة ضيّقة كهذه، من القرن الرابع إلى السابع تقريباً.' },
  jar2:    { en:'Gaza wine', ar:'نبيذ غزة',
             t_en:'Writers of the time praised the wine of Gaza. It was drunk as far away as Gaul and Italy.',
             t_ar:'امتدح كتّاب ذلك العصر نبيذ غزة، وكان يُشرب في بلاد الغال وإيطاليا.' },
  anchor:  { en:'A stone anchor', ar:'مرساة حجرية',
             t_en:'Before iron, an anchor was a heavy stone with a hole for the rope. Stone anchors lie all along the coasts of the eastern Mediterranean.',
             t_ar:'قبل الحديد كانت المرساة حجراً ثقيلاً فيه ثقب للحبل. وتنتشر المراسي الحجرية على سواحل شرق المتوسط.' },
  weights: { en:'Net weights', ar:'أثقال الشبكة',
             t_en:'Weights of lead and stone hold the bottom edge of a net down. Gaza’s fishers still weight their nets the same way.',
             t_ar:'أثقال من الرصاص والحجر تشدّ طرف الشبكة السفلي. وما زال صيادو غزة يثقّلون شباكهم بالطريقة نفسها.' }
};
// the jar: long and slim, a small toe, a rounded shoulder, a short neck; laid on its side along +x
function jarMesh() {
  var b = new E.MeshBuilder();
  function prof(s) {
    if (s < 0.08) return 0.035 + s / 0.08 * 0.09;
    if (s < 0.74) return 0.125 + Math.sin((s - 0.08) / 0.66 * Math.PI) * 0.025 + (s - 0.08) * 0.03;
    if (s < 0.88) return 0.15 - (s - 0.74) / 0.14 * 0.09;
    return s > 0.97 ? 0.07 : 0.055;
  }
  E.appendMesh(b, E.tube(function (s) { return [s * 1.05 - 0.52, 0, 0]; }, prof, 10, 16, [0, 1, 0]));
  [-1, 1].forEach(function (sd) { E.addRotBox(b, 0.34, sd * 0.13, 0, 0.12, 0.03, 0.05, 0, 3); });
  return b.finish();
}
// a stone anchor: a thick rounded slab with a hole near the top
function anchorMesh() {
  var b = new E.MeshBuilder(), n = 14, rIn = 0.09, ids = [];
  for (var k = 0; k < 2; k++) { ids.push([]); for (var i = 0; i <= n; i++) { var a = i / n * 6.283, ex = 0.42 + 0.05 * Math.cos(a * 3), ez = 0.36;
    var y = k ? 0.10 : -0.10; ids[k].push([b.add([Math.cos(a) * ex, y, Math.sin(a) * ez], [i / n, k]), b.add([Math.cos(a) * rIn, y, Math.sin(a) * rIn + 0.14], [i / n, k + 0.2])]); } }
  for (i = 0; i < n; i++) {
    var o0 = ids[0][i], o1 = ids[0][i + 1], t0 = ids[1][i], t1 = ids[1][i + 1];
    b.quad(t0[0], t1[0], t1[1], t0[1]);           // top face, ring between rim and hole
    b.quad(o0[1], o1[1], o1[0], o0[0]);           // bottom face
    b.quad(o0[0], o1[0], t1[0], t0[0]);           // outer rim
    b.quad(t0[1], t1[1], o1[1], o0[1]);           // the hole
  }
  return b.finish();
}
// net weights: a scatter of small lead tubes and pierced pebbles
function weightsMesh() {
  var b = new E.MeshBuilder(), r = M.rng(9);
  for (var i = 0; i < 9; i++) { var x = (r() - 0.5) * 1.4, z = (r() - 0.5) * 1.0;
    if (i % 3) E.appendMesh(b, E.tube(function (x, z, a) { return function (s) { return [x + Math.cos(a) * (s - 0.5) * 0.14, 0.03, z + Math.sin(a) * (s - 0.5) * 0.14]; }; }(x, z, r() * 6.28), function () { return 0.028; }, 6, 1, [0, 1, 0]));
    else E.appendMesh(b, E.createOrb([x, 0.03, z], 0.06, 0.55)); }
  return b.finish();
}
FINDS.build = function (TW) {
  var gy = function (x, z) { return HARBOUR.groundY(x, z); };
  function deep(x, z0, d) { for (var z = z0; z > -500; z -= 3) if (gy(x, z) < (d || -3) && HARBOUR.armDist(x, z) > 18) return z; return z0; }
  var C = TOUR.columns, list = [];
  function put(id, lore, kind, x, z, yaw) { list.push({ id:id, lore:lore, kind:kind, x:x, y:gy(x, z) + (kind === 'jar' ? 0.07 : 0.02), z:z, yaw:yaw }); }
  var jz = deep(238, -30, -3.2);
  put('jarA', 'jar', 'jar', 238, jz, 0.7); put('jarB', 'jar2', 'jar', 241.5, jz - 2.2, 2.1);
  put('jarC', 'jar', 'jar', C[0] + 7, C[2] + 6, -0.4);
  put('anchorA', 'anchor', 'anchor', C[0] - 10, C[2] - 7, 0.3);
  var wz = gy(262, -178) < -2 ? -178 : deep(262, -150, -2.5);
  put('weights', 'weights', 'weights', 262, wz, 0.9);
  var az = deep(-70, -100, -4);
  put('anchorB', 'anchor', 'anchor', -70, az, 1.9);
  return { list:list, meshes:{ jar:jarMesh(), anchor:anchorMesh(), weights:weightsMesh() } };
};
})();

