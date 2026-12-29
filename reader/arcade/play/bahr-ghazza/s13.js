
// Bahr Ghazza: the town map. One small texture over the whole city says where the ground is a paved yard (round every
// building, mapped or reconstructed) and where it is a pavement (along every mapped road). The ground shader reads it
// and lays cement tiles and interlocking pavers there, so sand is left only on empty lots, gardens and the beach.
// No geometry: 2048 x 1280 texels over 3.2 x 2 km, about 1.6 m each, softened and wobbled in the shader.
(function () {
'use strict';
var TM = window.TOWNMAP = { x0:-1600, z0:-400, w:3200, d:2000, W:2048, H:1280 };
TM.build = function () {
  var D = window.BAHR_MAP, sx = TM.W / TM.w, sz = TM.H / TM.d;
  function layer() { var k = document.createElement('canvas'); k.width = TM.W; k.height = TM.H; var g = k.getContext('2d'); g.lineJoin = 'round'; return { c:k, g:g }; }
  function X(x) { return (x - TM.x0) * sx; } function Z(z) { return (z - TM.z0) * sz; }
  function path(g, part) {
    var p = part[0], o = 0; g.beginPath();
    part[2].forEach(function (n) { for (var i = 0; i < n; i++) { var x = X(p[o + i * 2]), z = Z(p[o + i * 2 + 1]); if (i) g.lineTo(x, z); else g.moveTo(x, z); } g.closePath(); o += n * 2; });
  }
  // red: yards. Each footprint filled and stroked about 4 m out; drawn sharp, softened once as a whole.
  var A = layer(), a = A.g; a.fillStyle = '#ff0000'; a.strokeStyle = '#ff0000'; a.lineWidth = 18 * sx;
  D.buildings.forEach(function (b) { path(a, b[1]); a.fill(); a.stroke(); });
  var R = (window.HISTORIC_PORT && HISTORIC_PORT.farCity && HISTORIC_PORT.farCity.rects) || [];
  for (var i = 0; i < R.length; i += 5) {
    a.setTransform(1, 0, 0, 1, X(R[i]), Z(R[i + 1])); a.rotate(R[i + 4]);
    a.fillRect(-(R[i + 2] / 2 + 7) * sx, -(R[i + 3] / 2 + 7) * sz, (R[i + 2] + 14) * sx, (R[i + 3] + 14) * sz);
  }
  a.setTransform(1, 0, 0, 1, 0, 0);
  // green: pavements, a band about 2.5 m each side of every mapped road's edge
  var P = layer(), q = P.g; q.strokeStyle = '#00ff00'; q.lineWidth = 5 * sx;
  D.major.concat(D.minor).forEach(function (part) { path(q, part); q.stroke(); });
  // blue: the camp (far-city.js), whose alleys are poured concrete gone to cracks and blown sand, not tiled yards
  var K = layer(), kg = K.g, SC = (window.HISTORIC_PORT && HISTORIC_PORT.shati && HISTORIC_PORT.shati.cells) || [], ang = 4 * Math.PI / 180; kg.fillStyle = '#0000ff';
  for (i = 0; i < SC.length; i += 2) { kg.setTransform(1, 0, 0, 1, X(SC[i]), Z(SC[i + 1])); kg.rotate(ang); kg.fillRect(-17 * sx, -17 * sz, 34 * sx, 34 * sz); }
  kg.setTransform(1, 0, 0, 1, 0, 0);
  var C = layer(), c = C.c, g = C.g;
  g.fillStyle = '#000'; g.fillRect(0, 0, TM.W, TM.H); g.globalCompositeOperation = 'lighter';
  g.filter = 'blur(1.5px)'; g.drawImage(A.c, 0, 0);
  g.filter = 'blur(0.8px)'; g.drawImage(P.c, 0, 0);
  g.filter = 'blur(1.5px)'; g.drawImage(K.c, 0, 0);
  g.filter = 'none';
  TM.canvas = c;
  ENG.setTownMap(c);
  return c;
};
// the empty lots (streetlife.js) are bare sand inside their walls: take the yard and the pavement out from under each
// ([x, z, half, turn]), then upload the map once more
TM.sand = function (lots) {
  var c = TM.canvas; if (!c || !lots || !lots.length) return;
  var g = c.getContext('2d'), sx = TM.W / TM.w; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000';
  lots.forEach(function (L) { g.setTransform(1, 0, 0, 1, (L[0] - TM.x0) * sx, (L[1] - TM.z0) * sx); g.rotate(L[3]); g.fillRect(-L[2] * sx, -L[2] * sx, 2 * L[2] * sx, 2 * L[2] * sx); });
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (ENG.townTex) ENG.gl.deleteTexture(ENG.townTex);
  ENG.setTownMap(c);
};
})();

