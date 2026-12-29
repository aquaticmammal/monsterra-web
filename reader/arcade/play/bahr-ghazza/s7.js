
(function () {
'use strict';
// The lived-in layer over the mapped footprints: what the roofs, walls and kerbs of Gaza City carried.
// Nothing here is mapped data. It is the ordinary furniture of the city, placed by rule on each real footprint:
// black and white water tanks and stair heads on every roof, solar heaters, dishes, washing, columns left
// standing for the next floor; balconies, air conditioners and shop shutters on the walls; cars and trees at the kerb.
var E = ENG, B = E.MeshBuilder, H = HISTORIC_PORT, M = E.math, data = window.BAHR_MAP;
var L = H.life = {};
L.palette = {
  lifeTankB:[[.07,.07,.08],[.20,.20,.21],7.25],
  lifeTankW:[[.84,.84,.80],[.94,.94,.90],7.25],
  lifeTankBF:[[.07,.07,.08],[.20,.20,.21],7.25],
  lifeTankWF:[[.84,.84,.80],[.94,.94,.90],7.25],
  lifeConcrete:[[.66,.63,.57],[.78,.74,.67],3],
  lifeRebar:[[.33,.22,.16],[.45,.30,.20],0],
  lifeMetal:[[.36,.37,.37],[.52,.52,.50],0],
  lifeSolar:[[.08,.12,.20],[.20,.28,.40],7],
  lifeDish:[[.86,.86,.84],[.95,.95,.93],7],
  lifeShutG:[[.22,.36,.30],[.32,.46,.38],3],
  lifeShutB:[[.22,.32,.44],[.32,.42,.54],3],
  lifeShutS:[[.46,.47,.47],[.58,.58,.57],3],
  lifeAwning:[[.62,.20,.16],[.74,.32,.22],0],
  lifeClothR:[[.76,.22,.20],[.86,.32,.26],0],
  lifeClothW:[[.88,.88,.84],[.96,.96,.92],0],
  lifeClothB:[[.22,.36,.62],[.32,.46,.72],0],
  lifeBoug:[[.66,.12,.40],[.82,.26,.54],0],
  lifeLeaf:[[.27,.38,.16],[.44,.53,.22],0],
  lifeTrunk:[[.32,.26,.20],[.40,.32,.24],0],
  lifeCar:[[.80,.80,.78],[.92,.92,.90],7],
  lifeCarD:[[.34,.36,.40],[.48,.50,.54],7],
  lifeTaxi:[[.86,.66,.10],[.95,.78,.20],7],
  lifeTyre:[[.05,.05,.05],[.11,.11,.11],0],
  lifeBumper:[[.62,.62,.60],[.78,.78,.76],7],
  lifeGlassCar:[[.30,.38,.44],[.52,.62,.68],7],
  lifeShrub:[[.18,.32,.14],[.30,.46,.20],0],
  lifeOlive:[[.36,.42,.30],[.50,.56,.42],0],
  lifePot:[[.62,.34,.22],[.74,.44,.30],3],
  lifeWeed:[[.52,.58,.30],[.68,.72,.40],0],
  lifeSabr:[[.30,.44,.30],[.46,.58,.40],0],
  lifeFruit:[[.86,.40,.12],[.96,.56,.20],0],
  lifeFig:[[.28,.44,.14],[.44,.60,.22],0],
  lifeBark:[[.50,.50,.46],[.64,.62,.56],0],
  lifeDune:[[.62,.62,.40],[.78,.76,.52],0],
  lifeLemon:[[.86,.78,.20],[.96,.88,.32],0],
  lifeIce:[[.34,.48,.20],[.50,.60,.28],0],
  lifeIceFlower:[[.84,.16,.52],[.96,.36,.68],0],
  lifeLily:[[.92,.92,.86],[1,1,.96],0],
  lifeOleander:[[.20,.32,.16],[.30,.42,.20],0],
  lifeOleP:[[.90,.42,.58],[.98,.60,.72],0],
  lifeOleW:[[.94,.92,.88],[1,.98,.95],0],
  lifeTamarisk:[[.40,.48,.38],[.56,.62,.50],0]
};
var keys = Object.keys(L.palette), b, r;

function ring(entry) {
  // the outer ring, with any courtyards (inner rings) hung on it as .holes
  var p = entry[1][0], counts = entry[1][2], off = 0, rings = [];
  counts.forEach(function (n) { var one = []; for (var i = 0; i < n; i++) one.push([p[(off + i) * 2], p[(off + i) * 2 + 1]]); rings.push(one); off += n; });
  var out = rings[0]; out.holes = rings.slice(1); return out;
}
function inRing(x, z, R) {
  var hit = false;
  for (var i = 0, j = R.length - 1; i < R.length; j = i++) {
    var a = R[i], c = R[j];
    if ((a[1] > z) !== (c[1] > z) && x < (c[0] - a[0]) * (z - a[1]) / (c[1] - a[1]) + a[0]) hit = !hit;
  }
  return hit;
}
function area(R) { var s = 0; for (var i = 0, j = R.length - 1; i < R.length; j = i++) s += (R[j][0] - R[i][0]) * (R[j][1] + R[i][1]); return Math.abs(s) / 2; }
function clockwise(R) { var s = 0; for (var i = 0, j = R.length - 1; i < R.length; j = i++) s += (R[i][0] - R[j][0]) * (R[i][1] + R[j][1]); return s > 0; }
// a point on the roof at least m metres in from every edge
function roofSpot(R, bb, m) {
  for (var t = 0; t < 14; t++) {
    var x = M.mix(bb[0], bb[2], r()), z = M.mix(bb[1], bb[3], r());
    if (fits(R, x, z, m)) return [x, z];
  }
  return null;
}
// true when a disc of radius m round (x, z) sits wholly on the roof: centre and eight rim points
function onRoof(R, x, z) { return inRing(x, z, R) && !(R.holes || []).some(function (h) { return inRing(x, z, h); }); }
function fits(R, x, z, m) {
  if (!onRoof(R, x, z)) return false;
  for (var k = 0; k < 8; k++) { var a = k * Math.PI / 4; if (!onRoof(R, x + Math.cos(a) * m, z + Math.sin(a) * m)) return false; }
  return true;
}
function tank(x, y, z, big) {
  var rad = big ? .62 : .5, h = big ? 1.15 : .95;
  E.addRotBox(b.lifeMetal, x, y + .14, z, rad * 2.1, .28, rad * 2.1, 0, 1);
  var black = r() < .68, finish=E.roofTankFinish(x,z,black);
  // (one tank of each size is made at the origin; the rest take its normals, see E.uprightTube)
  E.appendMesh(black ? b.lifeTankB : b.lifeTankW, E.roofTankMesh(E.uprightTube(big ? 'tank+' : 'tank', x, z, function (u) { return y + .28 + u * h; }, function (u) { return .28 + u * h; }, function (u) { return u > .9 ? rad * .82 : rad; }, 8, 2),finish));
  // the same tank for the far town: five sides and no shoulder, a fifth of the triangles
  E.appendMesh(black ? b.lifeTankBF : b.lifeTankWF, E.roofTankMesh(E.uprightTube(big ? 'tankF+' : 'tankF', x, z, function (u) { return y + .14 + u * (h + .14); }, function (u) { return .14 + u * (h + .14); }, function () { return rad * 1.03; }, 5, 1),finish));
}
function blob(tgt, x, y, z, rr) {
  var j = function () { return rr * (.75 + r() * .5); };
  var t = tgt.add([x, y + j() * .8, z]), bt = tgt.add([x, y - j() * .8, z]);
  var e = [tgt.add([x + j(), y, z]), tgt.add([x, y, z + j()]), tgt.add([x - j(), y, z]), tgt.add([x, y, z - j()])];
  for (var i = 0; i < 4; i++) { tgt.tri(t, e[i], e[(i + 1) % 4]); tgt.tri(bt, e[(i + 1) % 4], e[i]); }
}
// a flat panel on a wall: centre, outward normal (nx,nz), along (dx,dz)
function panel(tgt, x, y, z, dx, dz, w, h, out) {
  var ox = -dz * out, oz = dx * out, hw = w / 2;
  tgt.quad(tgt.add([x - dx * hw + ox, y - h / 2, z - dz * hw + oz], [0, 0]), tgt.add([x + dx * hw + ox, y - h / 2, z + dz * hw + oz], [1, 0]),
    tgt.add([x + dx * hw + ox, y + h / 2, z + dz * hw + oz], [1, 1]), tgt.add([x - dx * hw + ox, y + h / 2, z - dz * hw + oz], [0, 1]));
}

function dressRoof(entry, R, bb, top, near) {
  var A = area(R), height = entry[0];
  if (A < 14) return;
  // the stair head: the little room the stairs come up into, often with its own tanks on top
  var head = A > 55 && height > 5.5 ? roofSpot(R, bb, 2.0) : null;
  if (head) {
    var yaw = r() * 3.14;
    E.addRotBox(b.lifeConcrete, head[0], top + 1.25, head[1], 2.6, 2.5, 2.4, yaw, 3);
    if (r() < .6) tank(head[0], top + 2.5, head[1], false);
  }
  // water tanks, in clusters of two to four
  var clusters = Math.min(4, Math.max(1, Math.round(A / 90))) + (r() < .4 ? 1 : 0);
  for (var c = 0; c < clusters; c++) {
    var s = roofSpot(R, bb, 1.1); if (!s) continue;
    var n = 1 + Math.floor(r() * (near ? 3.4 : 2));
    for (var k = 0; k < n; k++) {
      var tx = s[0] + (k % 2) * 1.35, tz = s[1] + Math.floor(k / 2) * 1.35;
      if (fits(R, tx, tz, .75)) tank(tx, top, tz, r() < .3);
    }
  }
  if (!near) return;
  // a solar water heater: a dark panel leaning south with its white drum above
  if (r() < .3) { var sp = roofSpot(R, bb, 1.6); if (sp) {
    var px = sp[0], pz = sp[1], y0 = top + .25, ang = .62, len = 2.0, wid = 1.0;
    var x1 = px + Math.cos(ang) * len * .5, y1 = y0 + Math.sin(ang) * len;
    b.lifeSolar.quad(b.lifeSolar.add([px - Math.cos(ang) * len * .5, y0, pz - wid]), b.lifeSolar.add([px - Math.cos(ang) * len * .5, y0, pz + wid]),
      b.lifeSolar.add([x1, y1, pz + wid]), b.lifeSolar.add([x1, y1, pz - wid]));
    E.appendMesh(b.lifeTankW, E.tube(function (u) { return [x1 + .35, y1 + .25, pz - 1.1 + u * 2.2]; }, function () { return .32; }, 8, 1, [1, 0, 0]));
    E.addRotBox(b.lifeMetal, x1 + .2, (y0 + y1) / 2, pz, .08, y1 - y0, wid * 2, 0, 2);
  } }
  // a satellite dish on its pole
  if (r() < .45) { var dp = roofSpot(R, bb, .8); if (dp) {
    E.addRotBox(b.lifeMetal, dp[0], top + .5, dp[1], .07, 1.0, .07, 0, 4);
    E.appendMesh(b.lifeDish, E.createOrb([dp[0], top + 1.15, dp[1]], .48, .3));
  } }
  // washing on a line strung across the roof
  if (r() < .26) { var wp = roofSpot(R, bb, 2.2); if (wp) {
    var wy = top + 1.7, ya = r() * 3.14, dx = Math.cos(ya), dz = Math.sin(ya), Ln = 3.6;
    [-1, 1].forEach(function (e) { E.addRotBox(b.lifeMetal, wp[0] + dx * e * Ln / 2, top + .85, wp[1] + dz * e * Ln / 2, .06, 1.7, .06, 0, 5); });
    E.addRotBox(b.lifeMetal, wp[0], wy, wp[1], Ln, .025, .025, -ya, 6);
    for (var q = -Ln / 2 + .35; q < Ln / 2 - .3; q += .55 + r() * .25) {
      var cw = .38 + r() * .2, ch = .45 + r() * .4, pick = r(), tg = pick < .45 ? b.lifeClothW : pick < .72 ? b.lifeClothR : b.lifeClothB;
      var cx = wp[0] + dx * q, cz = wp[1] + dz * q;
      tg.quad(tg.add([cx - dx * cw / 2, wy - ch, cz - dz * cw / 2]), tg.add([cx + dx * cw / 2, wy - ch, cz + dz * cw / 2]),
        tg.add([cx + dx * cw / 2, wy, cz + dz * cw / 2]), tg.add([cx - dx * cw / 2, wy, cz - dz * cw / 2]));
    }
  } }
  // the next floor waiting: columns poured to waist height with the steel left sticking out of them
  if (height > 5.5 && r() < .16) {
    var cols = 0;
    for (var i = 0; i < R.length && cols < 10; i++) {
      var a = R[i], c2 = R[(i + 1) % R.length], seg = Math.hypot(c2[0] - a[0], c2[1] - a[1]);
      for (var t = 0; t < seg - .5; t += 4.2) {
        var f = t / seg, ix = M.mix(a[0], c2[0], f), iz = M.mix(a[1], c2[1], f);
        var cxm = (bb[0] + bb[2]) / 2 - ix, czm = (bb[1] + bb[3]) / 2 - iz, cl = Math.hypot(cxm, czm) || 1;
        ix += cxm / cl * .4; iz += czm / cl * .4;
        var ch2 = .7 + r() * .9;
        E.addRotBox(b.lifeConcrete, ix, top + ch2 / 2, iz, .32, ch2, .32, 0, 7);
        for (var s2 = 0; s2 < 4; s2++) E.addRotBox(b.lifeRebar, ix + (s2 % 2 - .5) * .18, top + ch2 + .4, iz + (Math.floor(s2 / 2) - .5) * .18, .03, .8 + r() * .4, .03, 0, 8);
        cols++;
      }
    }
  }
}

function dressWalls(entry, R, grade, near) {
  if (!near) return;
  var height = entry[0], floors = Math.max(1, Math.round(height / 3)), fh = height / floors;
  var longest = 0, li = 0;
  for (var i = 0; i < R.length; i++) { var a = R[i], c = R[(i + 1) % R.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l > longest) { longest = l; li = i; } }
  var balconies = floors > 2 && r() < .45, shops = floors <= 7 && r() < .55, boug = floors <= 3 && r() < .2;
  var shutKind = r() < .4 ? b.lifeShutG : r() < .5 ? b.lifeShutB : b.lifeShutS;
  for (i = 0; i < R.length; i++) {
    var p0 = R[i], p1 = R[(i + 1) % R.length], dx = p1[0] - p0[0], dz = p1[1] - p0[1], len = Math.hypot(dx, dz);
    if (len < 4) continue;
    dx /= len; dz /= len;
    var ox = -dz, oz = dx;   // outward: whichever side of the wall is not inside the footprint
    if (inRing((p0[0] + p1[0]) / 2 + ox * .3, (p0[1] + p1[1]) / 2 + oz * .3, R)) { ox = -ox; oz = -oz; }
    var sgn = (ox === -dz) ? 1 : -1;
    // skip walls pressed against a neighbour: if a step outward is still inside some footprint, nobody sees it
    var mx = (p0[0] + p1[0]) / 2 + ox * 1.6, mz = (p0[1] + p1[1]) / 2 + oz * 1.6;
    if (L._covered(mx, mz)) continue;
    var skipAdam = (entry[2]==='way_41255927' && (ox < -.84 || oz < -.84)) || ((entry[2]==='way_41254475'||entry[2]==='way_41254836') && oz<-.70), keepB=b;
    if(entry[2]==='way_280689644' && oz<-.52)skipAdam=true;
    if(skipAdam){b={}; Object.keys(keepB).forEach(function(kk){b[kk]=new B();});}
    var bays = Math.max(1, Math.floor(len / 3.45));
    for (var bay = 0; bay < bays; bay++) {
      var t = (bay + .5) / bays, wx = p0[0] + dx * len * t, wz = p0[1] + dz * len * t;
      // shop shutters at street level, an awning over some
      if (shops && len > 6 && r() < .7) {
        var sw = Math.min(2.8, len / bays - .5);
        panel(shutKind, wx, grade + 1.25, wz, dx * sgn, dz * sgn, sw, 2.3, .09);
        if (r() < .25) E.addRotBox(b.lifeAwning, wx + ox * .7, grade + 2.75, wz + oz * .7, sw + .3, .08, 1.3, -Math.atan2(dz, dx), 9);
      }
      for (var fl = 1; fl < floors; fl++) {
        var wy = grade + fl * fh;
        if (balconies && i === li && (bay % 2 === 0)) {
          E.addRotBox(b.lifeConcrete, wx + ox * .55, wy + .05, wz + oz * .55, Math.min(3.0, len / bays * .9), .16, 1.1, -Math.atan2(dz, dx), 10);
          E.addRotBox(b.lifeMetal, wx + ox * 1.08, wy + .55, wz + oz * 1.08, Math.min(3.0, len / bays * .9), .9, .05, -Math.atan2(dz, dx), 11);
        } else if (r() < .09) {
          E.addRotBox(b.lifeDish, wx + ox * .32 + dx * .9, wy + .7 + fh * .2, wz + oz * .32 + dz * .9, .8, .55, .5, -Math.atan2(dz, dx), 12);   // an air conditioner
        }
      }
    }
    // bougainvillea spilling over the top corner of a low house
    if (boug && i === li) {
      var bx = p0[0] + dx * len * (.2 + r() * .3) + ox * .4, bz = p0[1] + dz * len * (.2 + r() * .3) + oz * .4, by = grade + height;
      for (var k = 0; k < 22; k++) blob(r() < .7 ? b.lifeBoug : b.lifeLeaf, bx + dx * (r() - .5) * 3.4, by - r() * Math.min(height * .7, 4.5), bz + dz * (r() - .5) * 3.4, .3 + r() * .2);
    }
    if(skipAdam)b=keepB;
  }
}

// along the road edges: parked cars nose to tail, yellow taxis among them, and street trees
function dressStreets(addTo) {
  var trees = [], parked = [];
  ['major', 'minor'].forEach(function (layer) {
    (data[layer] || []).forEach(function (part) {
      var p = part[0], n = part[2][0];
      for (var i = 0; i < n; i++) {
        var a = [p[i * 2], p[i * 2 + 1]], c = [p[((i + 1) % n) * 2], p[((i + 1) % n) * 2 + 1]];
        var len = Math.hypot(c[0] - a[0], c[1] - a[1]); if (len < 10) continue;
        var dx = (c[0] - a[0]) / len, dz = (c[1] - a[1]) / len;
        // which side is the road: step both ways and keep the side inside this road polygon
        var mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2, sx = -dz, sz = dx;
        var R0 = []; for (var q = 0; q < n; q++) R0.push([p[q * 2], p[q * 2 + 1]]);
        if (!inRing(mx + sx * 1.5, mz + sz * 1.5, R0)) { sx = -sx; sz = -sz; }
        if (!inRing(mx + sx * 1.5, mz + sz * 1.5, R0)) continue;
        if (Math.abs(mx) > 700 || mz > 600) continue;
        for (var t = 4; t < len - 4; t += 5.4 + r() * 2.5) {
          var x = a[0] + dx * t, z = a[1] + dz * t;
          var cxp = x + sx * 1.15, czp = z + sz * 1.15;   // the car's centre, and both its ends, must be clear of every footprint
          if (L._covered(cxp, czp) || L._covered(cxp + dx * 2.3, czp + dz * 2.3) || L._covered(cxp - dx * 2.3, czp - dz * 2.3) || H.groundY(x, z) < 0) continue;
          // keep cars off the landmark plazas and out of each other
          if (data.places.some(function (pl) { return Math.hypot(pl.x - cxp, pl.z - czp) < 28; })) continue;
          if (parked.some(function (q) { return Math.hypot(q[0] - cxp, q[1] - czp) < 4.8; })) continue;
          var pick = r();
          if (pick < (layer === 'major' ? .34 : .22)) { parked.push([cxp, czp]); addTo.car(cxp, H.elevation(z), czp, Math.atan2(dz, dx)); }
          else if (layer === 'major' && pick > .86) trees.push([x - sx * .4, z - sz * .4]);
        }
      }
    });
  });
  L._parked = parked; L._palms = trees;
  return trees;
}

// Plants, phase 1: green placed by rule, not yet from photographs. Shrubs and small trees in the strips between
// buildings, pots on the roofs and at doors, weeds along the kerbs. A later pass replaces this with what really grew.
function roadTest() {
  var polys = [];
  ['major', 'minor', 'apron'].forEach(function (layer) {
    (data[layer] || []).forEach(function (part) {
      var p = part[0], n = part[2][0], R = [], bb = [Infinity, Infinity, -Infinity, -Infinity];
      for (var q = 0; q < n; q++) { var x = p[q * 2], z = p[q * 2 + 1]; R.push([x, z]); bb[0] = Math.min(bb[0], x); bb[1] = Math.min(bb[1], z); bb[2] = Math.max(bb[2], x); bb[3] = Math.max(bb[3], z); }
      polys.push({ R:R, bb:bb, layer:layer });
    });
  });
  return function (x, z, pad) {
    pad = pad || 0;
    return polys.some(function (o) {
      if (x < o.bb[0] - pad || x > o.bb[2] + pad || z < o.bb[1] - pad || z > o.bb[3] + pad) return false;
      if (inRing(x, z, o.R)) return true;
      return pad > 0 && [[pad, 0], [-pad, 0], [0, pad], [0, -pad]].some(function (d) { return inRing(x + d[0], z + d[1], o.R); });
    });
  };
}
function puff(tgt, x, y, z, rr, sq) {   // a low-poly round clump, jittered so no two read the same
  var lat = 3, lon = 6, ids = [], k = rr * (.85 + r() * .3);
  for (var a = 0; a <= lat; a++) {
    var ph = -Math.PI / 2 + a / lat * Math.PI, row = [];
    for (var o = 0; o < lon; o++) {
      var th = (o + (a % 2) * .5) / lon * Math.PI * 2, j = a === 0 || a === lat ? 1 : .85 + r() * .3;
      row.push(tgt.add([x + Math.cos(ph) * Math.cos(th) * k * j, y + Math.sin(ph) * k * (sq || .8), z + Math.cos(ph) * Math.sin(th) * k * j], [o / lon, a / lat]));
    }
    ids.push(row);
  }
  for (a = 0; a < lat; a++) for (o = 0; o < lon; o++) { var n = (o + 1) % lon; tgt.quad(ids[a][o], ids[a + 1][o], ids[a + 1][n], ids[a][n]); }
}
function shrub(x, y, z, size) {
  var tgt = r() < .18 ? b.lifeBoug : r() < .5 ? b.lifeShrub : b.lifeLeaf, n = 2 + Math.floor(r() * 2);
  for (var k = 0; k < n; k++) E.appendMesh(tgt, E.createOrb([x + (r() - .5) * size, y + size * (.35 + r() * .25), z + (r() - .5) * size], size * (.5 + r() * .25), .7 + r() * .2));
}
// The street trees, figs and citrus below are now grown for real by trees.js at these places. The old builders still
// run, into a throwaway sink, so the random stream (and every tank, car and shutter after them) keeps its place.
// They draw their random numbers and nothing else: every target is one shared builder that keeps no geometry, and the
// tubes and orbs (which draw no random numbers) are not made at all.
var NOB = { p:[], n:[], uv:[], idx:[], add:function () { return 0; }, tri:function () {}, quad:function () {} }, NOSINK = {};
keys.forEach(function (k) { NOSINK[k] = NOB; });
function noMesh() { return null; }
function hushed(kind, fn) { return function (x, y, z) { L.treePts.push([kind, x, z]); var keep = b;
  var tube = E.tube, orb = E.createOrb; b = NOSINK; E.tube = E.createOrb = noMesh;
  try { fn(x, y, z); } finally { b = keep; E.tube = tube; E.createOrb = orb; } }; }
var smallTree = hushed('street', smallTree0), fig = hushed('fig', fig0), citrus = hushed('citrus', citrus0), tamarisk = hushed('tamarisk', tamarisk0);
function smallTree0(x, y, z) {   // a street tree: the trunk forks into a few limbs, and the crown is a loose dome of leaf clumps with sky between them
  var olive = r() < .35, size = olive ? .55 + r() * .25 : .75 + r() * .45, tgt = olive ? b.lifeOlive : b.lifeLeaf;
  var fork = y + 2.0 * size, cy = y + 3.7 * size, R = (olive ? 1.15 : 1.45) * size, limbs = 2 + Math.floor(r() * 2), lean = r() * 6.283;
  E.appendMesh(b.lifeTrunk, E.tube(function (u) { return [x + Math.cos(lean) * u * .15 * size, y + u * (fork - y), z + Math.sin(lean) * u * .15 * size]; }, function (u) { return (.2 - u * .06) * size; }, 6, 2, [1, 0, 0]));
  var fx = x + Math.cos(lean) * .15 * size, fz = z + Math.sin(lean) * .15 * size;
  for (var l = 0; l < limbs; l++) { var la = lean + l / limbs * 6.283 + r() * .6, lr = R * (.45 + r() * .2), ly = cy + (r() - .3) * .5 * size;
    (function (la, lr, ly) { E.appendMesh(b.lifeTrunk, E.tube(function (u) { return [fx + Math.cos(la) * lr * u, fork + (ly - fork) * u - Math.sin(u * 3.1) * .1 * size, fz + Math.sin(la) * lr * u]; }, function (u) { return (.13 - u * .07) * size; }, 5, 3, [1, 0, 0])); })(la, lr, ly); }
  var n = olive ? 8 : 11;
  for (var k = 0; k < n; k++) {
    var a = k * 2.399 + r() * .5, e = k === 0 ? 1.4 : .05 + r() * .95, rr = R * (k === 0 ? 0 : .55 + r() * .45);
    puff(tgt, fx + Math.cos(a) * Math.cos(e) * rr, cy + Math.sin(e) * R * .55 + (r() - .5) * .3 * size, fz + Math.sin(a) * Math.cos(e) * rr, (.55 + r() * .35) * size, .72 + r() * .2);
  }
}
function pot(x, y, z) {
  var s = .22 + r() * .14;
  E.addRotBox(r() < .7 ? b.lifePot : b.lifeConcrete, x, y + s / 2, z, s * 1.4, s, s * 1.4, r() * 1.5, 7);
  puff(r() < .25 ? b.lifeBoug : b.lifeLeaf, x, y + s + s * .7, z, s * (1.1 + r() * .6), .8);
}
function tuft(x, y, z) {
  puff(r() < .7 ? b.lifeWeed : b.lifeShrub, x, y, z, .28 + r() * .2, .45);
}
function ground(x, z) { var g = H.groundY(x, z); return (g > 0 ? Math.min(g, H.elevation(z)) : H.elevation(z)) - .05; }

// plants, phase 2: the low-poly kinds that say this coast. Prickly pear (sabr) in flat pads along field edges and
// waste ground, broad fig trees and small citrus in yards, and marram-like grass on the sand behind the beach.
function sabrPad(x, y, z, w, h, yaw, tilt) {   // one flat pad: a six-sided lens, a hand thick, standing on its edge
  var m = b.lifeSabr, c = Math.cos(yaw), s = Math.sin(yaw), th = .045, f = [], k = [];
  for (var i = 0; i < 6; i++) {
    var a = i / 6 * Math.PI * 2, u = Math.sin(a) * w / 2, v = (1 - Math.cos(a)) * h / 2, lean = v * Math.sin(tilt);
    var px = x + c * (u + lean), pz = z + s * (u + lean), py = y + v * Math.cos(tilt) * (1 + (r() - .5) * .08);
    f.push(m.add([px - s * th, py, pz + c * th], [i / 6, .5])); k.push(m.add([px + s * th, py, pz - c * th], [i / 6, .5]));
  }
  var cf = m.add([x + c * h * .5 * Math.sin(tilt) - s * th * 1.6, y + h * .5 * Math.cos(tilt), z + s * h * .5 * Math.sin(tilt) + c * th * 1.6], [.5, .5]);
  var ck = m.add([x + c * h * .5 * Math.sin(tilt) + s * th * 1.6, y + h * .5 * Math.cos(tilt), z + s * h * .5 * Math.sin(tilt) - c * th * 1.6], [.5, .5]);
  for (i = 0; i < 6; i++) { var j = (i + 1) % 6; m.tri(cf, f[i], f[j]); m.tri(ck, k[j], k[i]); m.quad(f[i], k[i], k[j], f[j]); }
  return [x + c * h * Math.sin(tilt), y + h * Math.cos(tilt), z + s * h * Math.sin(tilt)];
}
function sabr(x, y, z, size) {
  var tiers = [[x, y, z, 0]];
  for (var t = 0; t < 3; t++) {
    var next = [];
    tiers.forEach(function (p) {
      var n = t === 0 ? 3 + Math.floor(r() * 2) : 1 + Math.floor(r() * 2);
      for (var q = 0; q < n; q++) {
        var w = (.32 + r() * .12) * size, h = (.42 + r() * .12) * size, yaw = r() * Math.PI, tilt = (r() - .5) * (t === 0 ? .9 : 1.3);
        var bx = p[0] + (t ? 0 : (r() - .5) * .5 * size), bz = p[2] + (t ? 0 : (r() - .5) * .5 * size);
        var tip = sabrPad(bx, p[1] - (t ? h * .12 : 0), bz, w, h, yaw, tilt);
        if (r() < .35) for (var fq = 0; fq < 2; fq++) E.addRotBox(b.lifeFruit, tip[0] + (fq - 1) * .06 * size, tip[1] - .02, tip[2], .06 * size, .08 * size, .06 * size, yaw, fq);
        if (t < 2 && r() < .8) next.push(tip);
      }
    });
    tiers = next; if (!tiers.length) break;
  }
}
function fig0(x, y, z) {   // a low broad fig: pale grey stems splaying from the ground and showing under a high, flat, open crown of big leaves
  var size = .8 + r() * .5, stems = 3 + Math.floor(r() * 2), top = [];
  for (var k = 0; k < stems; k++) {
    var a = k / stems * 6.283 + r() * .6, sp = (1.2 + r() * .6) * size, h = (2.2 + r() * .6) * size;
    E.appendMesh(b.lifeBark, E.tube(function (u) { return [x + Math.cos(a) * sp * u * u, y + h * u, z + Math.sin(a) * sp * u * u]; }, function (u) { return (.17 - u * .08) * size; }, 5, 3, [1, 0, 0]));
    top.push([x + Math.cos(a) * sp, y + h, z + Math.sin(a) * sp]);
  }
  top.forEach(function (p) { E.appendMesh(b.lifeFig, E.createOrb([p[0], p[1] + .45 * size, p[2]], (.85 + r() * .3) * size, .42)); });
  E.appendMesh(b.lifeFig, E.createOrb([x, y + 3.0 * size, z], 1.2 * size, .42));
}
function citrus0(x, y, z) {   // a lemon or orange tree in a yard: a short trunk, one round crown, fruit showing on it
  var h = .9 + r() * .4, rad = .95 + r() * .35, cy = y + h + rad * .8, orange = r() < .5;
  E.appendMesh(b.lifeTrunk, E.tube(function (u) { return [x, y + u * (h + .3), z]; }, function (u) { return .08 - u * .03; }, 5, 2, [1, 0, 0]));
  E.appendMesh(b.lifeLeaf, E.createOrb([x, cy, z], rad, .88));
  for (var q = 0; q < 9; q++) {
    var a = r() * 6.283, e = (r() - .3) * 1.2, fx = x + Math.cos(a) * Math.cos(e) * rad * .98, fz = z + Math.sin(a) * Math.cos(e) * rad * .98, fy = cy + Math.sin(e) * rad * .86;
    E.addRotBox(orange ? b.lifeFruit : b.lifeLemon, fx, fy, fz, .1, .1, .1, a, q);
  }
}
function blades(x, y, z, h) {   // a clump of dune grass: thin blades in a fan, each two triangles
  var m = b.lifeDune, n = 5 + Math.floor(r() * 4);
  for (var k = 0; k < n; k++) {
    var a = r() * 6.283, lean = .25 + r() * .45, hh = h * (.6 + r() * .5), bx = x + (r() - .5) * .25, bz = z + (r() - .5) * .25;
    var tx = bx + Math.cos(a) * hh * lean, tz = bz + Math.sin(a) * hh * lean, wx = -Math.sin(a) * .035, wz = Math.cos(a) * .035;
    var p0 = m.add([bx - wx, y, bz - wz]), p1 = m.add([bx + wx, y, bz + wz]), p2 = m.add([tx, y + hh, tz]);
    var q0 = m.add([bx - wx, y, bz - wz]), q1 = m.add([bx + wx, y, bz + wz]), q2 = m.add([tx, y + hh, tz]);   // the back face its own points, so the normals don't cancel
    m.tri(p0, p1, p2); m.tri(q1, q0, q2);
  }
}
// plants, phase 3: the seaside's own. Hottentot fig (Carpobrotus) in fleshy mats on the dune slopes, magenta in
// flower; sea daffodils (Pancratium) white on the sand; tamarisks, the coast's grey-green feathery tree, behind
// the beach; oleander, pink and white, along the big roads.
function iceMat(x, y, z, size) {
  var m = b.lifeIce, n = 9 + Math.floor(r() * 5);
  for (var k = 0; k < n; k++) {   // fleshy three-sided fingers lying out from the middle, the tips lifting
    var a = r() * 6.283, L = (.35 + r() * .35) * size, ca = Math.cos(a), sa = Math.sin(a), w = .05 * size;
    var p0 = m.add([x - sa * w, y + .02, z + ca * w]), p1 = m.add([x + sa * w, y + .02, z - ca * w]), p2 = m.add([x + ca * L, y + .06 + r() * .08, z + sa * L]), p3 = m.add([x + ca * L * .5, y + .09, z + sa * L * .5]);
    m.tri(p0, p1, p3); m.tri(p1, p2, p3); m.tri(p2, p0, p3);
  }
  if (r() < .85) for (var f = 0; f < 2 + Math.floor(r() * 4); f++) {   // flowers: flat discs of fine petals
    var fx = x + (r() - .5) * size * .9, fz = z + (r() - .5) * size * .9, fr = .10 + r() * .06, c = b.lifeIceFlower.add([fx, y + .14, fz]), ring = [];
    for (var q = 0; q < 5; q++) ring.push(b.lifeIceFlower.add([fx + Math.cos(q * 1.257) * fr, y + .12, fz + Math.sin(q * 1.257) * fr]));
    for (q = 0; q < 5; q++) b.lifeIceFlower.tri(c, ring[q], ring[(q + 1) % 5]);
  }
}
function seaLily(x, y, z) {
  for (var k = 0; k < 5; k++) { var a = r() * 6.283, L = .3 + r() * .15, ca = Math.cos(a), sa = Math.sin(a);   // strap leaves, grey-green
    var p0 = b.lifeDune.add([x - sa * .03, y, z + ca * .03]), p1 = b.lifeDune.add([x + sa * .03, y, z - ca * .03]), p2 = b.lifeDune.add([x + ca * L, y + .12, z + sa * L]);
    var q0 = b.lifeDune.add([x - sa * .03, y, z + ca * .03]), q1 = b.lifeDune.add([x + sa * .03, y, z - ca * .03]), q2 = b.lifeDune.add([x + ca * L, y + .12, z + sa * L]);
    b.lifeDune.tri(p0, p1, p2); b.lifeDune.tri(q1, q0, q2); }
  for (var f = 0; f < 3 + Math.floor(r() * 4); f++) {   // white six-pointed stars on a short stalk
    var fx = x + (r() - .5) * .25, fz = z + (r() - .5) * .25, fy = y + .28 + r() * .12, c = b.lifeLily.add([fx, fy + .04, fz]);
    for (var q = 0; q < 6; q++) { var an = q * 1.047 + f, tip = b.lifeLily.add([fx + Math.cos(an) * .09, fy, fz + Math.sin(an) * .09]), s1 = b.lifeLily.add([fx + Math.cos(an + .5) * .03, fy + .02, fz + Math.sin(an + .5) * .03]);
      b.lifeLily.tri(c, tip, s1); }
  }
}
function tamarisk0(x, y, z) {
  var h = 3.0 + r() * 2.0, lean = (r() - .5) * .7, twist = r() * 6;
  E.appendMesh(b.lifeBark, E.tube(function (u) { return [x + lean * u + Math.sin(u * 4 + twist) * .15, y + u * h, z + Math.cos(u * 3 + twist) * .12]; }, function (u) { return .2 - u * .1; }, 5, 4, [1, 0, 0]));
  var cx = x + lean, cy = y + h, pinkish = r() < .3;
  for (var k = 0; k < 9; k++) {   // feathery: many small loose puffs, drooping at the edge
    var a = r() * 6.283, d = r() * 1.8, py = cy + .3 + (1 - d / 1.8) * .7 - r() * .5;
    puff(pinkish && r() < .35 ? b.lifeOleP : b.lifeTamarisk, cx + Math.cos(a) * d * 1.4, py, z + Math.sin(a) * d * 1.4, .8 + r() * .5, .6);
  }
}
function oleander(x, y, z) {
  var s = .9 + r() * .5, white = r() < .3, n = 4 + Math.floor(r() * 3);
  for (var k = 0; k < n; k++) puff(b.lifeOleander, x + (r() - .5) * s * 1.6, y + s * (.5 + r() * .9), z + (r() - .5) * s * 1.6, s * (.45 + r() * .25), 1.1);
  for (k = 0; k < 7 + Math.floor(r() * 6); k++) puff(white ? b.lifeOleW : b.lifeOleP, x + (r() - .5) * s * 1.8, y + s * (.7 + r() * 1.0), z + (r() - .5) * s * 1.8, .16 + r() * .08, .8);
}
function dressPlants(buildings, rings, at) {
  var onRoad = roadTest(), placed = new Map(), parked = L._parked || [], count = { shrub:0, tree:0, pot:0, tuft:0, palm:0 }, palms = L.extraPalms = [];
  function put(x, z, m) { var k = Math.floor(x / 8) + ',' + Math.floor(z / 8); if (!placed.has(k)) placed.set(k, []); placed.get(k).push([x, z, m]); }
  function near(x, z, m) {
    for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) {
      var list = placed.get((Math.floor(x / 8) + i) + ',' + (Math.floor(z / 8) + j)); if (!list) continue;
      for (var q = 0; q < list.length; q++) if (Math.hypot(list[q][0] - x, list[q][1] - z) < m + list[q][2]) return true;
    }
    return false;
  }
  function clear(x, z, m) {
    if ((H.rawGroundY || H.groundY)(x, z) < 0 || onRoad(x, z, m * .6)) return false;   // not down on the wet slope of the beach
    var pr = m + .4;
    if (L._covered(x, z) || [[pr, 0], [-pr, 0], [0, pr], [0, -pr], [pr * .7, pr * .7], [-pr * .7, pr * .7], [pr * .7, -pr * .7], [-pr * .7, -pr * .7]].some(function (d) { return L._covered(x + d[0], z + d[1]); })) return false;
    var g0 = H.groundY(x, z); if ([[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].some(function (d) { return Math.abs(H.groundY(x + d[0], z + d[1]) - g0) > 1.2; })) return false;
    if (data.places.some(function (pl) { return Math.hypot(pl.x - x, pl.z - z) < 26; })) return false;
    if (parked.some(function (q) { return Math.hypot(q[0] - x, q[1] - z) < 3.4 + m; })) return false;
    if ((L._palms || []).some(function (q) { return Math.hypot(q[0] - x, q[1] - z) < 2.5; })) return false;
    return !near(x, z, m);
  }
  buildings.forEach(function (entry, i) {
    if (H.detail.customFootprints.has(entry[2])) return;
    var R = rings[i].R, p = entry[1][0];
    if (!(Math.abs(p[0]) < 645 && p[1] < 545)) return;
    var grade = H.elevation(p[1]) - .12, top = grade + entry[0];
    at(p[0], p[1]);
    // green in the strip round the building
    var tries = 3 + Math.floor(r() * 5);
    for (var t = 0; t < tries; t++) {
      var e = Math.floor(r() * R.length), A = R[e], C = R[(e + 1) % R.length], len = Math.hypot(C[0] - A[0], C[1] - A[1]);
      if (len < 3) continue;
      var dx = (C[0] - A[0]) / len, dz = (C[1] - A[1]) / len, u = .15 + r() * .7, mx = A[0] + (C[0] - A[0]) * u, mz = A[1] + (C[1] - A[1]) * u;
      var nx = -dz, nz = dx; if (inRing(mx + nx, mz + nz, R)) { nx = -nx; nz = -nz; }
      var big = r() < .25, d = big ? 2.4 + r() * 1.4 : .9 + r() * 1.4, x = mx + nx * d, z = mz + nz * d, m = big ? 2.2 : 1.0;
      if (!clear(x, z, m)) continue;
      var y = ground(x, z);
      if (big) { smallTree(x, y, z); count.tree++; } else { shrub(x, y, z, .7 + r() * .6); count.shrub++; }
      put(x, z, m);
    }
    // a vine or a climber trained over a frame on some roofs: the green that shows from above
    if (r() < .18 && R.length > 3) {
      var ax = 0, az = 0; R.forEach(function (q) { ax += q[0]; az += q[1]; }); ax /= R.length; az /= R.length;
      ax += (r() - .5) * 3; az += (r() - .5) * 3;
      var sz = 1.4 + r() * 1.2;
      if (fits(R, ax, az, sz + .6)) {
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { E.addRotBox(b.lifeMetal, ax + c[0] * sz * .8, top + 1.05, az + c[1] * sz * .8, .09, 2.1, .09, 0, 6); });
        [-1, 1].forEach(function (c) {
          E.addRotBox(b.lifeMetal, ax, top + 2.1, az + c * sz * .8, sz * 1.7, .09, .09, 0, 6);
          E.addRotBox(b.lifeMetal, ax + c * sz * .8, top + 2.1, az, .09, .09, sz * 1.7, 0, 6);
        });
        var vine = r() < .25 ? b.lifeBoug : b.lifeLeaf;
        for (var vx = -1; vx <= 1; vx++) for (var vz = -1; vz <= 1; vz++) {
          if (r() < .2) continue;
          puff(vine, ax + vx * sz * .55 + (r() - .5) * .4, top + 2.05 - Math.abs(vx * vz) * .1 + r() * .1, az + vz * sz * .55 + (r() - .5) * .4, sz * (.42 + r() * .15), .32);
        }
        [[-1, -1], [1, 1]].forEach(function (c) { E.appendMesh(vine, E.tube(function (u) { return [ax + c[0] * sz * .8 + Math.sin(u * 9) * .05, top + u * 2.1, az + c[1] * sz * .8 + Math.cos(u * 7) * .05]; }, function () { return .07; }, 4, 6, [1, 0, 0])); });   // the vine's stem up two corner posts
        count.arbour = (count.arbour || 0) + 1;
      }
    }
    // pots on about a fifth of the roofs, set along the parapet
    if (r() < .45 && R.length > 3) {
      var np = 2 + Math.floor(r() * 4), e0 = Math.floor(r() * R.length);
      for (var k = 0; k < np; k++) {
        var A2 = R[(e0 + k) % R.length], C2 = R[(e0 + k + 1) % R.length], u2 = .2 + r() * .6;
        var px = A2[0] + (C2[0] - A2[0]) * u2, pz = A2[1] + (C2[1] - A2[1]) * u2, cx = 0, cz = 0;
        R.forEach(function (q) { cx += q[0]; cz += q[1]; }); cx /= R.length; cz /= R.length;
        var l2 = Math.hypot(cx - px, cz - pz) || 1; px += (cx - px) / l2 * .7; pz += (cz - pz) / l2 * .7;
        if (!fits(R, px, pz, .6)) continue;
        pot(px, top, pz); count.pot++;
      }
    }
  });
  // gardens and waste ground: a loose grid over the built area, kept to ground within a few metres of a building
  for (var gx = -640; gx < 640; gx += 7) for (var gz = -300; gz < 540; gz += 7) {
    if (r() < .55) continue;
    var x0 = gx + r() * 6, z0 = gz + r() * 6;
    if (![[6, 0], [-6, 0], [0, 6], [0, -6]].some(function (d) { return L._covered(x0 + d[0], z0 + d[1]); })) continue;
    var pick = r(), m0 = pick < .2 ? 2.4 : 1.0;
    if (!clear(x0, z0, m0)) continue;
    at(x0, z0);
    var y0 = ground(x0, z0);
    if (pick < .1) { palms.push([x0, y0 + .05, z0]); count.palm++; }
    else if (pick < .2) { smallTree(x0, y0, z0); count.tree++; }
    else if (pick < .6) { shrub(x0, y0, z0, .6 + r() * .7); count.shrub++; }
    else { for (var g2 = 0; g2 < 2 + r() * 2; g2++) tuft(x0 + (r() - .5) * 2, y0, z0 + (r() - .5) * 2); count.tuft++; }
    put(x0, z0, m0);
  }
  // weeds in the sand along the kerbs
  ['major', 'minor'].forEach(function (layer) {
    (data[layer] || []).forEach(function (part) {
      var p = part[0], n = part[2][0];
      for (var i = 0; i < n; i++) {
        var a = [p[i * 2], p[i * 2 + 1]], c = [p[((i + 1) % n) * 2], p[((i + 1) % n) * 2 + 1]], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
        if (len < 6 || Math.abs(a[0]) > 645 || a[1] > 545) continue;
        var dx = (c[0] - a[0]) / len, dz = (c[1] - a[1]) / len;
        for (var s = 2; s < len - 2; s += 3 + r() * 6) {
          if (r() < .2) continue;
          var side = r() < .5 ? 1 : -1, off = .6 + r() * 1.2, x = a[0] + dx * s - dz * off * side, z = a[1] + dz * s + dx * off * side;
          if (H.groundY(x, z) < 0 || L._covered(x, z) || onRoad(x, z)) continue;
          at(x, z);
          var y = ground(x, z);
          for (var g = 0; g < 1 + r() * 2; g++) tuft(x + (r() - .5) * .9, y, z + (r() - .5) * .9);
          if (r() < .3 && clear(x, z, .8)) { shrub(x, y, z, .5 + r() * .3); put(x, z, .8); count.shrub++; }
          else if (r() < .14) { var tx2 = a[0] + dx * s - dz * 2.2 * side, tz2 = a[1] + dz * s + dx * 2.2 * side; if (clear(tx2, tz2, 1.8)) { at(tx2, tz2); smallTree(tx2, ground(tx2, tz2), tz2); put(tx2, tz2, 1.8); count.tree++; } }
          count.tuft++;
        }
      }
    });
  });
  // phase 2, on its own stream so phase 1 keeps its places
  r = M.rng(6262); count.sabr = 0; count.fig = 0; count.citrus = 0; count.dune = 0;
  buildings.forEach(function (entry, i) {   // a fig or a citrus in the yard of about one house in six
    if (H.detail.customFootprints.has(entry[2]) || r() > .22) return;
    var R = rings[i].R, p = entry[1][0];
    if (!(Math.abs(p[0]) < 645 && p[1] < 545)) return;
    var isFig = r() < .45, m = isFig ? 2.2 : 1.2, x, z, ok = false;
    for (var tr = 0; tr < 6 && !ok; tr++) {   // try a few walls of the house: most yards are tight against a neighbour
      var e = Math.floor(r() * R.length), A = R[e], C = R[(e + 1) % R.length], len = Math.hypot(C[0] - A[0], C[1] - A[1]);
      if (len < 3) continue;
      var dx = (C[0] - A[0]) / len, dz = (C[1] - A[1]) / len, mx = A[0] + (C[0] - A[0]) * (.3 + r() * .4), mz = A[1] + (C[1] - A[1]) * (.3 + r() * .4);
      var nx = -dz, nz = dx; if (inRing(mx + nx, mz + nz, R)) { nx = -nx; nz = -nz; }
      var d = isFig ? 2.6 + r() * 1.2 : 1.6 + r() * .8; x = mx + nx * d; z = mz + nz * d; ok = clear(x, z, m);
    }
    if (!ok) return;
    at(x, z); var y = ground(x, z);
    if (isFig) { fig(x, y, z); count.fig++; } else { citrus(x, y, z); count.citrus++; }
    put(x, z, m);
  });
  for (var sx = -640; sx < 640; sx += 11) for (var sz = -300; sz < 560; sz += 11) {   // sabr hedges on waste ground and field edges
    if (r() < .80) continue;
    var x1 = sx + r() * 9, z1 = sz + r() * 9;
    if (!clear(x1, z1, 1.6)) continue;
    var nb = [[9, 0], [-9, 0], [0, 9], [0, -9]].filter(function (d) { return L._covered(x1 + d[0], z1 + d[1]); }).length;
    if (nb === 0 && r() < .5) continue;
    at(x1, z1); var y1 = ground(x1, z1), run = 1 + Math.floor(r() * 4), ra = r() * Math.PI;
    for (var q = 0; q < run; q++) sabr(x1 + Math.cos(ra) * q * 1.3, ground(x1 + Math.cos(ra) * q * 1.3, z1 + Math.sin(ra) * q * 1.3), z1 + Math.sin(ra) * q * 1.3, .85 + r() * .5);
    put(x1 + Math.cos(ra) * run * .6, z1 + Math.sin(ra) * run * .6, 1.2 + run * .7); count.sabr++;
  }
  for (var bx2 = -900; bx2 < 900; bx2 += 3.5) {   // grass on the sand behind the beach, thickening away from the sea
    var bz0 = H.beach(bx2); if (bz0 < -150) continue;
    for (var dd = 6; dd < 44; dd += 2.5 + r() * 3) {
      if (r() > .2 + dd / 70) continue;
      var x2 = bx2 + (r() - .5) * 3, z2 = bz0 + dd + (r() - .5) * 2;
      if (H.groundY(x2, z2) < .15 || L._covered(x2, z2) || onRoad(x2, z2, .6) || near(x2, z2, .3)) continue;
      at(x2, z2); var y2 = ground(x2, z2);
      blades(x2, y2, z2, .45 + r() * .35); if (r() < .4) blades(x2 + (r() - .5) * 1.2, y2, z2 + (r() - .5) * 1.2, .3 + r() * .3);
      count.dune++;
    }
  }
  // phase 3, its own stream again
  r = M.rng(7373); count.ice = 0; count.lily = 0; count.tamarisk = 0; count.oleander = 0;
  for (var bx3 = -900; bx3 < 900; bx3 += 4) {
    var bz3 = H.beach(bx3); if (bz3 < -150) continue;
    for (var d3 = 4; d3 < 48; d3 += 3 + r() * 4) {
      var x3 = bx3 + (r() - .5) * 3.5, z3 = bz3 + d3 + (r() - .5) * 2;
      if (H.groundY(x3, z3) < .4 || L._covered(x3, z3) || onRoad(x3, z3, 1) || near(x3, z3, .5)) continue;
      var y3 = ground(x3, z3), roll = r();
      if (d3 > 18 && roll < .14) { if (!clear(x3, z3, 2.4)) continue; at(x3, z3); tamarisk(x3, y3, z3); put(x3, z3, 2.4); count.tamarisk++; }
      else if (roll < .52) { at(x3, z3); var sz3 = 1.6 + r() * 1.4; for (var im = 0; im < 2 + Math.floor(r() * 2); im++) iceMat(x3 + (r() - .5) * 2.6, y3, z3 + (r() - .5) * 2.6, sz3 * (.6 + r() * .5)); put(x3, z3, 1.6); count.ice++; }
      else if (roll < .64) { at(x3, z3); for (var sl = 0; sl < 3 + Math.floor(r() * 4); sl++) seaLily(x3 + (r() - .5) * 2.2, y3, z3 + (r() - .5) * 2.2); count.lily++; }
    }
  }
  (data.major || []).forEach(function (part) {   // oleander in the verges of the big roads
    var p = part[0], n = part[2][0];
    for (var i = 0; i < n; i++) {
      var a = [p[i * 2], p[i * 2 + 1]], c = [p[((i + 1) % n) * 2], p[((i + 1) % n) * 2 + 1]], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (len < 8 || Math.abs(a[0]) > 645 || a[1] > 545) continue;
      var dx = (c[0] - a[0]) / len, dz = (c[1] - a[1]) / len;
      for (var s = 4; s < len - 4; s += 6 + r() * 7) for (var side = -1; side <= 1; side += 2) {
        if (r() < .35) continue;
        var off = 1.4 + r() * 2.2, x = a[0] + dx * s - dz * off * side, z = a[1] + dz * s + dx * off * side;
        if (H.groundY(x, z) < .2 || onRoad(x, z, .4) || !clear(x, z, 1.3)) continue;
        at(x, z); oleander(x, ground(x, z), z); put(x, z, 1.3); count.oleander++;
      }
    }
  });
  L.plants = count;
}

function car(x, y, z, yaw) {
  var pick = r(), body = pick < .18 ? b.lifeTaxi : pick < .62 ? b.lifeCar : b.lifeCarD, c = Math.cos(yaw), s = Math.sin(yaw);
  // an old saloon: the body on its wheels with daylight under the sills, a long bonnet, the glasshouse set back, chrome bumpers.
  // The boxes turn by -yaw, so the car's length runs along (c, -s) and its width along (s, c).
  var lx = c, lz = -s, wx0 = s, wz0 = c;
  function at(u, v) { return [x + lx * u + wx0 * v, z + lz * u + wz0 * v]; }
  E.addRotBox(body, x, y + .64, z, 4.3, .56, 1.72, -yaw, 13);
  var bn = at(1.45, 0); E.addRotBox(body, bn[0], y + .95, bn[1], 1.2, .08, 1.66, -yaw, 13);   // the bonnet's crown
  var gh = at(-.25, 0); E.addRotBox(b.lifeGlassCar, gh[0], y + 1.17, gh[1], 2.05, .48, 1.52, -yaw, 14);
  E.addRotBox(body, gh[0], y + 1.44, gh[1], 1.85, .07, 1.46, -yaw, 15);
  [2.18, -2.18].forEach(function (e) { var q = at(e, 0); E.addRotBox(b.lifeBumper, q[0], y + .46, q[1], .12, .16, 1.78, -yaw, 16); });
  [[1.35, .80], [1.35, -.80], [-1.3, .80], [-1.3, -.80]].forEach(function (w) {   // a wheel: an eight-sided drum, capped
    var q = at(w[0], w[1]), m = b.lifeTyre, R = .32, cy = y + .32, rim = [[], []];
    for (var sd = 0; sd < 2; sd++) { var off = (sd - .5) * .22; for (var k = 0; k < 8; k++) { var a = k / 8 * 6.2832, along = Math.cos(a) * R;
      rim[sd].push(m.add([q[0] + lx * along + wx0 * off, cy + Math.sin(a) * R, q[1] + lz * along + wz0 * off])); } }
    for (k = 0; k < 8; k++) { var j = (k + 1) % 8; m.quad(rim[0][k], rim[0][j], rim[1][j], rim[1][k]); m.quad(rim[0][k], rim[1][k], rim[1][j], rim[0][j]); }
    for (k = 1; k < 7; k++) { m.tri(rim[0][0], rim[0][k], rim[0][k + 1]); m.tri(rim[0][0], rim[0][k + 1], rim[0][k]); m.tri(rim[1][0], rim[1][k], rim[1][k + 1]); m.tri(rim[1][0], rim[1][k + 1], rim[1][k]); }
  });
}

function street(x, z) {
  var y = H.elevation(z);
  E.appendMesh(b.lifeTrunk, E.tube(function (u) { return [x, y + u * 2.6, z]; }, function (u) { return .16 - u * .06; }, 6, 2, [1, 0, 0]));
  for (var k = 0; k < 9; k++) blob(b.lifeLeaf, x + (r() - .5) * 2.4, y + 2.8 + r() * 1.4, z + (r() - .5) * 2.4, .75 + r() * .35);
}

L.build = function (buildings) {
  r = M.rng(1987); L.treePts = [];
  // a coarse grid of every footprint, so walls against a neighbour and cars on a building can be told apart cheaply
  var cell = 24, grid = new Map(), rings = [];
  buildings.forEach(function (entry, i) {
    var R = ring(entry), bb = [Infinity, Infinity, -Infinity, -Infinity];
    R.forEach(function (q) { bb[0] = Math.min(bb[0], q[0]); bb[1] = Math.min(bb[1], q[1]); bb[2] = Math.max(bb[2], q[0]); bb[3] = Math.max(bb[3], q[1]); });
    rings[i] = { R:R, bb:bb };
    for (var gx = Math.floor(bb[0] / cell); gx <= Math.floor(bb[2] / cell); gx++) for (var gz = Math.floor(bb[1] / cell); gz <= Math.floor(bb[3] / cell); gz++) {
      var key = gx + ',' + gz; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(i);
    }
  });
  L._covered = function (x, z) {
    var list = grid.get(Math.floor(x / cell) + ',' + Math.floor(z / cell)); if (!list) return false;
    return list.some(function (i) { var o = rings[i]; return x > o.bb[0] && x < o.bb[2] && z > o.bb[1] && z < o.bb[3] && inRing(x, z, o.R); });
  };
  var blocks = new Map();
  function at(x, z) {
    var key = Math.floor(x / 180) + ',' + Math.floor(z / 180);
    if (!blocks.has(key)) { var o = {}; keys.forEach(function (k) { o[k] = new B(); }); blocks.set(key, o); }
    b = blocks.get(key);
  }
  buildings.forEach(function (entry, i) {
    if (H.detail.customFootprints.has(entry[2])) return;
    var R = rings[i].R, bb = rings[i].bb, p = entry[1][0];
    var grade = H.elevation(p[1]) - .12, top = grade + entry[0];
    var near = Math.abs(p[0]) < 645 && p[1] < 545;
    at(p[0], p[1]);
    dressRoof(entry, R, bb, top, near);
    dressWalls(entry, R, grade, near);
  });
  var trees = dressStreets({ car:function (x, y, z, yaw) { at(x, z); car(x, y, z, yaw); } });
  r = M.rng(5151);   // plants draw from their own stream, so the tanks and cars above keep their places
  dressPlants(buildings, rings, at);
  L.palmPts = trees.map(function (t) { return [t[0], H.elevation(t[1]), t[1]]; });
  L.palmPts = L.palmPts.concat(L.extraPalms);   // street palms, drawn with the corniche palms
  L.blocks = [];
  blocks.forEach(function (builders) {
    var bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], meshes = {};
    keys.forEach(function (k) {
      var bd = builders[k]; if (!bd.idx.length) return;
      for (var i = 0; i < bd.p.length; i += 3) for (var ax = 0; ax < 3; ax++) { bounds[ax] = Math.min(bounds[ax], bd.p[i + ax]); bounds[ax + 3] = Math.max(bounds[ax + 3], bd.p[i + ax]); }
      meshes[k] = bd.finish();
    });
    if (!Number.isFinite(bounds[0])) return;
    L.blocks.push({ x:(bounds[0] + bounds[3]) / 2, y:(bounds[1] + bounds[4]) / 2, z:(bounds[2] + bounds[5]) / 2,
      r:Math.hypot(bounds[3] - bounds[0], bounds[4] - bounds[1], bounds[5] - bounds[2]) / 2, meshes:meshes });
  });
  L.trees = trees.length;
  b = null; blocks.clear();   // L._covered keeps this scope alive: the builders must not stay with it
};
})();

