
(function () {
'use strict';
var data = window.BAHR_MAP, E = ENG, B = E.MeshBuilder, M = E.math;
var S = window.HISTORIC_PORT = {};
var grid = data.grid, samples = Uint8Array.from(atob(grid[5]), function (c) { return c.charCodeAt(0); });
var mouth = S.mouth = [240, -239];
S.gate = [375, -355];
S.lights = [[271, 9.6, -333, 1.3, 'red'], [214, 9.6, -146, 1.3, 'green']];   // the lanterns, on top of the beacon towers
S.marketZ = 207;
S.elevation = function (z) { return 1.7 + Math.max(0, z - 230) * .012; };

function inside(x, z, ring) {
  var result = false;
  for (var i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    var zi = ring[i + 1], zj = ring[j + 1];
    if ((zi > z) !== (zj > z) && x < (ring[j] - ring[i]) * (z - zi) / (zj - zi) + ring[i]) result = !result;
  }
  return result;
}
// each land part's rings, cut out once (they were sliced afresh on every call)
var LAND_RINGS = data.land.map(function (part) {
  var rs = [], offset = 0;
  for (var i = 0; i < part[2].length; i++) { var length = part[2][i] * 2; rs.push(part[0].slice(offset, offset + length)); offset += length; }
  return rs;
});
function landAt(x, z) {
  for (var q = 0; q < LAND_RINGS.length; q++) {
    var rs = LAND_RINGS[q], hit = false;
    for (var i = 0; i < rs.length; i++) if (inside(x, z, rs[i])) hit = !hit;
    if (hit) return true;
  }
  return false;
}
S.armDist = function (x, z) {   // nearest squared distance over the shore's segments, one square root at the end
  var best = Infinity, sh = data.shore;
  for (var q = 0; q < sh.length; q++) { var path = sh[q];
    for (var i = 1; i < path.length; i++) {
      var a = path[i - 1], b = path[i], dx = b[0] - a[0], dz = b[1] - a[1];
      var t = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1); t = t < 0 ? 0 : t > 1 ? 1 : t;
      var ex = x - a[0] - t * dx, ez = z - a[1] - t * dz, e2 = ex * ex + ez * ez; if (e2 < best) best = e2;
    }
  }
  return Math.sqrt(best);
};
function rawGroundY(x, z) {
  var gx = M.clamp((x - grid[0]) / grid[2], 0, grid[3] - 1.0001);
  var gz = M.clamp((z - grid[1]) / grid[2], 0, grid[4] - 1.0001);
  var ix = Math.floor(gx), iz = Math.floor(gz), at = iz * grid[3] + ix;
  var a = samples[at], b = samples[at + 1], c = samples[at + grid[3]], d = samples[at + grid[3] + 1];
  var isDry = (a === 127 && b === 127 && c === 127 && d === 127) ||
    (Math.max(a, b, c, d) === 127 && landAt(x, z));
  if (isDry) return S.elevation(z);
  var depth = function (v) { return v === 127 ? .56 : v / 6; };
  return -M.mix(M.mix(depth(a), depth(b), gx - ix), M.mix(depth(c), depth(d), gx - ix), gz - iz);
}
S.rawGroundY = rawGroundY;
// The open beaches shelve into the sea the way Gaza's sand beach does: from the top of the sand the beach runs
// down about 1 in 13 for BEACH_W metres to the water's edge, then on under the water about 1 in 12 until it meets
// the surveyed sea floor. Toward the port's breakwaters it steepens back to the short built slope.
var BEACH_W = S.beachW = 22, FORE = 12, RAMP_END = BEACH_W + FORE * 4.2;
function onBeach(x, z) { return (x < -300 || x > 220) && z > -330; }
S.onBeach = onBeach;
function beachFade(x) { return M.smooth(x > 0 ? (x - 220) / 60 : (-300 - x) / 60); }
// Sand in section: a low backshore berm, shallow scallops at the run-up, and one submerged sandbar
// with a landward trough. Illustrative beach morphology, not surveyed bathymetry. The surveyed dry
// outline, harbour walls and open floor stay fixed. Sampled by mesh and by waders/boats from one rule.
function shoreRelief(d,along,f){
  if(!f || d<=0 || d>=RAMP_END || !Number.isFinite(along) || along<=320)return 0;
  var edge=Math.min(1,(along-320)/105), crest=Math.sin(along*.046+1.7*Math.sin(along*.011)), long=Math.sin(along*.017-.3);
  function bump(c,w){var t=(d-c)/w;if(Math.abs(t)>=1)return 0;var q=1-t*t;return q*q;}
  return edge*f*( (.24+.08*long)*bump(6.0+1.6*crest,5.5)
     + .115*crest*bump(21.8,7.0)
     - .11*bump(29.5+2.4*crest,6) + (.26+.1*long)*bump(41+3.7*crest,10));
}

S.rampY = function (d, top, f, along) {
  var steep = top - d * (top + 2.2) / 15, shelf = d < BEACH_W ? top * (1 - d / BEACH_W) : -(d - BEACH_W) / FORE;
  return M.mix(steep, shelf, f) + shoreRelief(d,along,f);
};
// the coast's segments, each with its seaward normal, worked out once from the surveyed ground
var COAST = [];
data.coast.forEach(function (path) {
  for (var i = 1; i < path.length; i++) {
    var a = path[i - 1], c = path[i], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
    var mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
    if (rawGroundY(mx + nx * 6, mz + nz * 6) > rawGroundY(mx - nx * 6, mz - nz * 6)) { nx = -nx; nz = -nz; }
    COAST.push({ a:a, c:c, dx:dx, dz:dz, l2:dx * dx + dz * dz || 1, nx:nx, nz:nz, beach:onBeach(mx, mz), shelf:onBeach(mx, mz) && nz < .2 && (nz < -.5 || dx * dx + dz * dz < 35 * 35),   // the beach and the little jetties along it
      x0:Math.min(a[0], c[0]), x1:Math.max(a[0], c[0]), z0:Math.min(a[1], c[1]), z1:Math.max(a[1], c[1]) });
  }
});
S.coastSegs = COAST;
// the segments near each 50 m cell, so a point looks at a handful and not the whole coast
var CBIN = 50, CBINS = {};
COAST.forEach(function (s) {
  for (var bx = Math.floor((s.x0 - RAMP_END) / CBIN); bx <= Math.floor((s.x1 + RAMP_END) / CBIN); bx++)
    for (var bz = Math.floor((s.z0 - RAMP_END) / CBIN); bz <= Math.floor((s.z1 + RAMP_END) / CBIN); bz++) (CBINS[bx + ',' + bz] || (CBINS[bx + ',' + bz] = [])).push(s);
});
// how far out from the top of the sand a point in the water lies, if the nearest coast is open beach
function beachDist(x, z) {
  var best = RAMP_END * RAMP_END, hit = null, ht = 0, L = CBINS[Math.floor(x / CBIN) + ',' + Math.floor(z / CBIN)];
  if (!L) return null;
  for (var q = 0; q < L.length; q++) { var s = L[q];
    var ex = Math.max(s.x0 - x, x - s.x1, 0), ez = Math.max(s.z0 - z, z - s.z1, 0); if (ex * ex + ez * ez >= best) continue;
    var t = ((x - s.a[0]) * s.dx + (z - s.a[1]) * s.dz) / s.l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    var px = x - s.a[0] - t * s.dx, pz = z - s.a[1] - t * s.dz, e2 = px * px + pz * pz;
    if (e2 < best) { best = e2; hit = s; ht = t; }
  }
  if (!hit || !hit.shelf) return null;   // only the long open beach shelves; a groyne's flanks keep their own ground
  var cx = hit.a[0] + ht * hit.dx, cz = hit.a[1] + ht * hit.dz;
  if ((x - cx) * hit.nx + (z - cz) * hit.nz < 0) return null;
  return [Math.sqrt(best), S.elevation(cz), beachFade(cx), cx];
}
S.groundY = function (x, z) {
  var g = rawGroundY(x, z);
  if (g >= 0 || g < -4.4 || !onBeach(x, z)) return g;
  var b = beachDist(x, z);
  return b ? Math.max(g, S.rampY(b[0], b[1], b[2], b[3])) : g;
};
S.beach = function (x) {
  // Scan from inland so that the breakwater is never mistaken for a beach. The top of the sand, not the water's edge.
  for (var z = 360; z > -200; z -= 2) if (rawGroundY(x, z) < 0) return z + 2;
  return -200;
};
// How much open-sea swell reaches a point. The basin's shelter fades out over some tens of metres past its edge
// rather than at a line, and some swell leaks in through the mouth, so wave height, a boat's motion and the sound
// all change gradually as a boat goes out.
S.swell = function (x, z, depth) {
  var ox = Math.max(-281 - x, x - 201, 0), oz = Math.max(-313 - z, z - 193, 0), out = Math.hypot(ox, oz);
  if (!out) out = -Math.min(x + 281, 201 - x, z + 313, 193 - z);
  var sheltered = 1 - M.smooth((out + 25) / 70);
  var mouthLeak = .22 * Math.exp(-Math.hypot(x - mouth[0], z - mouth[1]) / 70);
  var open = .28 + .72 * M.smooth(S.armDist(x, z) / 55);
  return M.smooth(depth / 5) * M.mix(open, .13 + mouthLeak, sheltered);
};
S.route = function (home, ground) {
  var lane = home[0];
  return [home, [M.mix(lane, 65, .24), -104], [132, -206], mouth, [330, -253], S.gate, ground];
};

function surface(b, part, top) {
  var p = part[0], ids = [];
  for (var i = 0; i < p.length; i += 2) ids.push(b.add([p[i], top(p[i + 1]), p[i + 1]], [p[i] * .11, p[i + 1] * .11]));
  var tris = part[1];
  for (var j = 0; j < tris.length; j += 3) {
    var a = tris[j], c = tris[j + 1], d = tris[j + 2];
    var cross = (p[c * 2] - p[a * 2]) * (p[d * 2 + 1] - p[a * 2 + 1]) -
      (p[c * 2 + 1] - p[a * 2 + 1]) * (p[d * 2] - p[a * 2]);
    if (cross > 0) b.tri(ids[a], ids[d], ids[c]);
    else b.tri(ids[a], ids[c], ids[d]);
  }
}
function side(b, a, c, low, high) {
  var u = Math.hypot(a[0] - c[0], a[1] - c[1]) * .19;
  b.quad(b.add([a[0], high(a[1]), a[1]], [0, 1]),
    b.add([a[0], low(a[1]), a[1]], [0, 0]),
    b.add([c[0], low(c[1]), c[1]], [u, 0]),
    b.add([c[0], high(c[1]), c[1]], [u, 1]));
}
function sides(b, part, low, high) {
  var start = 0, p = part[0];
  part[2].forEach(function (n) {
    for (var i = 0; i < n; i++) {
      var a = start + i * 2, c = start + ((i + 1) % n) * 2;
      side(b, [p[c], p[c + 1]], [p[a], p[a + 1]], low, high);
    }
    start += n * 2;
  });
}
S.drawFootprint = function (b, part, low, high) {
  var roof = function () { return high; };
  surface(b, part, roof);
  sides(b, part, function () { return low; }, roof);
};
// A wall's colour id rides in its v coordinate, 2 + a fraction the flats shader turns into a render colour:
// bare grey block, cream, sand, pale ochre, white, and now and then a pale green, blue or rose paint.
S.paint = function (b, from, h) { h = h - Math.floor(h); for (var k = from + 1; k < b.uv.length; k += 2) b.uv[k] = 2 + h * 0.999; };
S.build = function () {
  var layers = {};
  ['land', 'piers', 'apron', 'parks', 'rashidGarden', 'minor', 'major'].forEach(function (layer) {
    var b = new B();
    function top(z) {
      if (layer === 'piers') return 1.62;
      return S.elevation(z) + ({land:0, apron:.018, parks:.024, rashidGarden:.029, minor:.032, major:.044})[layer];
    }
    data[layer].forEach(function (part) {
      surface(b, part, top);
      if (layer === 'piers') sides(b, part, function () { return -1.8; }, top);
    });
    layers[layer] = b.finish();
  });
  var coast = new B();
  var r = M.rng(2071), rubble = new B(), lights = new B();
  // Along the open beaches the land runs down into the sea as a long shelving sand slope (S.rampY) instead of
  // standing in it as a wall; the harbour's own edges stay built and sheer. The rows are spaced closer near the
  // water's edge, where the swash runs.
  var beachFace = new B(), faceTop = new B(), ROWS = [0, 3, 6.5, 10, 13.5, 16.5, 19, 21, 23, 25.5, 29, 34, 40, 48, 57, RAMP_END];
  var segIx = 0, VCACHE = [{}, {}];
  data.coast.forEach(function (path) {
    var segN = [];
    for (var i = 1; i < path.length; i++) { var sg = COAST[segIx + i - 1]; segN.push([sg.nx, sg.nz]); }
    function ptN(i) {
      var a = segN[Math.max(0, i - 1)], c = segN[Math.min(segN.length - 1, i)], x = a[0] + c[0], z = a[1] + c[1], l = Math.hypot(x, z) || 1;
      return [x / l, z / l];
    }
    function rowN(i, k) {   // a vertex's normal, shared with the next segment only where both shelve alike
      var o = i === k ? i - 1 : i;
      if (o < 0 || o >= segN.length || COAST[segIx + o].shelf !== COAST[segIx + k - 1].shelf) return segN[k - 1];
      return ptN(i);
    }
    for (i = 1; i < path.length; i++) {
      var a = path[i - 1], c = path[i];
      if (!COAST[segIx + i - 1].beach) { side(coast, a, c, function () { return -2; }, S.elevation); continue; }
      var sh = COAST[segIx + i - 1].shelf, na = rowN(i - 1, i), nc = rowN(i, i), fa = sh ? beachFade(a[0]) : 0, fc = sh ? beachFade(c[0]) : 0, ta = S.elevation(a[1]), tc = S.elevation(c[1]);
      var a0=a,c0=c,na0=na,nc0=nc, fa0=fa,fc0=fc,ta0=ta,tc0=tc;
      var bands=sh && Math.max(a[0],c[0])>320?Math.max(1,Math.ceil(Math.hypot(c[0]-a[0],c[1]-a[1])/11)):1;
      for(var part=0;part<bands;part++){
        if(bands>1){
          var t0=part/bands,t1=(part+1)/bands;
          function lerpPair(p,q,t){return [p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];}
          a=lerpPair(a0,c0,t0); c=lerpPair(a0,c0,t1); na=lerpPair(na0,nc0,t0); nc=lerpPair(na0,nc0,t1);
          ta=S.elevation(a[1]);tc=S.elevation(c[1]);fa=beachFade(a[0]);fc=beachFade(c[0]);
        }
      [beachFace, faceTop].forEach(function (mb, top) {
        var prev = null;
        for (var r2 = 0; r2 < ROWS.length; r2++) { var d = ROWS[r2]; if ((top && d > 31) || (!sh && d > 16.5)) break;
          var row = [[a[0] + na[0] * d, 0, a[1] + na[1] * d], [c[0] + nc[0] * d, 0, c[1] + nc[1] * d]];
          // the height is the ground's own, so where strips fold round a jetty's corners they lie on the same sand
          row[0][1] = d ? S.groundY(row[0][0], row[0][2]) : ta; row[1][1] = d ? S.groundY(row[1][0], row[1][2]) : tc;
          if (!sh) { row[0][1] = S.rampY(d, ta, fa); row[1][1] = S.rampY(d, tc, fc); }
          if (r2 === ROWS.length - 1) { row[0][1] -= .4; row[1][1] -= .4; }   // the far edge tucked under the sea floor
          if (prev) {
            var P = [prev[0], row[0], row[1], prev[1]];
            var ny = (P[1][2] - P[0][2]) * (P[2][0] - P[0][0]) - (P[1][0] - P[0][0]) * (P[2][2] - P[0][2]);
            if (ny < 0) P.reverse();   // wound so the slope's normal faces the sky
            var ids = P.map(function (q) { var key = Math.round(q[0] * 20) + ',' + Math.round(q[2] * 20), vc = VCACHE[top]; return vc[key] !== undefined ? vc[key] : (vc[key] = mb.add(q, [q[0] * .1, q[2] * .1])); });   // shared corners, so the slope shades smooth across strips
            mb.quad(ids[0], ids[1], ids[2], ids[3]);
          }
          prev = row;
        }
      });
      } // alongshore bands
    }
    segIx += path.length - 1;
  });
  S.beachFaceTop = faceTop.finish();
  layers.beachFace = beachFace.finish();
  // The breakwaters' armour, as every photograph of the port shows it (2008-2021): a grey heap of concrete
  // tetrapods and squared blocks piled against the sea face, standing a metre or two above the walkway, so from
  // inside the basin the arm reads as a jagged wall of concrete, not a strip of sand.
  data.shore.forEach(function (path) {
    for (var i = 1; i < path.length; i++) {
      var a = path[i - 1], b = path[i], len = Math.hypot(b[0]-a[0], b[1]-a[1]);
      var tx = (b[0] - a[0]) / len, tz = (b[1] - a[1]) / len, nx = -tz, nz = tx;
      for (var t = 1; t < len; t += 1.5 + r() * .5) {
        var x = M.mix(a[0], b[0], t / len), z = M.mix(a[1], b[1], t / len);
        // Only dress the outside of the breakwater; keep the fairway and inner quay clear.
        if (z > -305 && x > -264 && x < 226) continue;
        var sx = S.groundY(x + nx * 6, z + nz * 6) < S.groundY(x - nx * 6, z - nz * 6) ? 1 : -1;
        // three courses down the slope: the crest above the walkway, the middle, the toe at the waterline
        [[.6, 3.1], [2.7, 1.9], [4.9, .5]].forEach(function (row) {
          var d = row[0] + (r() - .5) * .9, y = row[1] + (r() - .5) * .7;
          var cx = x + sx * nx * d + tx * (r() - .5) * .8, cz = z + sx * nz * d + tz * (r() - .5) * .8;
          armourUnit(rubble, cx, y, cz, 1.25 + r() * .45, r() < .72);
        });
      }
    }
  });
  // The painted walk (Jan-Feb 2015): the Tamer Institute and local artists painted the hundreds of concrete slabs
  // that line the port walkway, in pinks, purples, yellows, blues and burgundies (MEE, 5 Mar 2015). Upright slabs
  // stand along the walkway's sea edge, in runs of one colour with now and then a two-tone slab between.
  var SLAB = ['slabPink', 'slabPurple', 'slabYellow', 'slabBlue', 'slabBurgundy'], slabs = {};
  SLAB.forEach(function (k) { slabs[k] = new B(); });
  var sr = M.rng(2015), run = 0, col = SLAB[0];
  data.shore.forEach(function (path) {
    for (var i = 1; i < path.length; i++) {
      var a = path[i - 1], b = path[i], len = Math.hypot(b[0]-a[0], b[1]-a[1]);
      var tx = (b[0] - a[0]) / len, tz = (b[1] - a[1]) / len, nx = -tz, nz = tx, yaw = Math.atan2(tz, tx);
      for (var t = .7; t < len - .6; t += 1.32) {
        var x = M.mix(a[0], b[0], t / len), z = M.mix(a[1], b[1], t / len);
        if (z > -305 && x > -264 && x < 226) continue;
        var sx = S.groundY(x + nx * 6, z + nz * 6) < S.groundY(x - nx * 6, z - nz * 6) ? 1 : -1;
        var px = x - sx * nx * .15, pz = z - sx * nz * .15, gy = S.groundY(x - sx * nx * 1.2, z - sx * nz * 1.2);
        if (!(gy > .8)) gy = S.elevation(z);
        if (--run <= 0) { col = SLAB[Math.floor(sr() * SLAB.length)]; run = 2 + Math.floor(sr() * 6); }
        var h = 1.15 + (sr() - .5) * .06;
        if (sr() < .14) {   // a two-tone slab: lower half one colour, upper the next
          var c2 = SLAB[(SLAB.indexOf(col) + 1 + Math.floor(sr() * 4)) % 5];
          E.addRotBox(slabs[col], px, gy + h * .25, pz, 1.24, h * .5, .26, yaw, 1);
          E.addRotBox(slabs[c2], px, gy + h * .75, pz, 1.24, h * .5, .26, yaw, 1);
        } else E.addRotBox(slabs[col], px, gy + h / 2, pz, 1.24, h, .26, yaw, 1);
      }
    }
  });
  SLAB.forEach(function (k) { layers[k] = slabs[k].finish(); });
  // the beacon towers on the two heads, standing clear of the armour: a plinth, a shaft banded white and red
  // (green on the lee arm), a gallery and the lantern housing
  var bandR = new B(), bandG = new B();
  S.lights.forEach(function (p) {
    var band = p[4] === 'red' ? bandR : bandG, base = 1.7;
    E.addRotBox(lights, p[0], base + .6, p[2], 2.6, 1.2, 2.6, .27, 1);
    for (var k = 0; k < 5; k++) E.addRotBox(k % 2 ? lights : band, p[0], base + 1.2 + k * 1.3 + .65, p[2], 1.5, 1.3, 1.5, .27, 1);
    E.addRotBox(band, p[0], base + 7.75, p[2], 2.3, .22, 2.3, .27, 1);
    E.addRotBox(lights, p[0], base + 8.3, p[2], .95, .9, .95, .27, 1);
    E.addRotBox(band, p[0], base + 8.9, p[2], 1.15, .3, 1.15, .27, 1);
  });
  layers.beaconRed = bandR.finish();
  layers.beaconGreen = bandG.finish();
  layers.coast = coast.finish();
  layers.rubble = rubble.finish();
  layers.lights = lights.finish();
  var walls = [new B(), new B(), new B(), new B()], roofs = [new B(), new B(), new B(), new B()];
  data.buildings.forEach(function (entry, i) {
    if (S.detail.customFootprints.has(entry[2])) return;
    var part = entry[1], grade = S.elevation(part[0][1]) - .12;
    var height = entry[0], top = function () { return grade + height; };
    surface(roofs[i % 4], part, top);
    var wb = walls[i % 4], v0 = wb.uv.length;
    sides(wb, part, function (z) { return Math.min(grade, S.elevation(z) - .15); }, top);
    S.paint(wb, v0, i * 0.618034 + height * 0.071);   // each block its own render colour
  });
  walls.forEach(function (b, i) { layers['wall' + i] = b.finish(); layers['roof' + i] = roofs[i].finish(); });
  return Object.assign(layers, S.detail.build(data.buildings));
};
// One breakwater armour unit, tumbled at random: a tetrapod (four tapered legs from a centre, the tetrahedron's
// directions) or a squared concrete block. s is the leg length or the block's side, in metres.
var ARM_RNG = M.rng(4417), TETRA = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(function (v) { var l = Math.sqrt(3); return [v[0] / l, v[1] / l, v[2] / l]; });
function armourUnit(b, cx, cy, cz, s, tetra) {
  var R = ARM_RNG, ax = R() * 6.283, ay = R() * 6.283, az = R() * 6.283;
  var ca = Math.cos(ax), sa = Math.sin(ax), cb = Math.cos(ay), sb = Math.sin(ay), cc = Math.cos(az), sc = Math.sin(az);
  function rot(v) {
    var x = v[0], y = v[1] * ca - v[2] * sa, z = v[1] * sa + v[2] * ca;
    var x2 = x * cb + z * sb, z2 = -x * sb + z * cb;
    return [cx + x2 * cc - y * sc, cy + x2 * sc + y * cc, cz + z2];
  }
  function add(v) { var p = rot(v); return b.add(p, [p[0] * .31, p[2] * .31 + p[1] * .31]); }
  if (!tetra) {
    var h = s * .5, c = [[-h,-h,-h],[h,-h,-h],[h,h,-h],[-h,h,-h],[-h,-h,h],[h,-h,h],[h,h,h],[-h,h,h]];
    [[0,3,2,1],[4,5,6,7],[0,1,5,4],[2,3,7,6],[1,2,6,5],[0,4,7,3]].forEach(function (f) {
      b.quad(add(c[f[0]]), add(c[f[1]]), add(c[f[2]]), add(c[f[3]]));
    });
    return;
  }
  TETRA.forEach(function (d) {
    // a triangular leg, thick at the centre, narrower at the tip
    var up = Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0];
    var e1 = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]];
    var l1 = Math.hypot(e1[0], e1[1], e1[2]); e1 = [e1[0] / l1, e1[1] / l1, e1[2] / l1];
    var e2 = [d[1] * e1[2] - d[2] * e1[1], d[2] * e1[0] - d[0] * e1[2], d[0] * e1[1] - d[1] * e1[0]];
    var base = [], tip = [];
    for (var k = 0; k < 3; k++) {
      var an = k * 2.094, ox = Math.cos(an), oy = Math.sin(an);
      base.push([(e1[0] * ox + e2[0] * oy) * s * .3, (e1[1] * ox + e2[1] * oy) * s * .3, (e1[2] * ox + e2[2] * oy) * s * .3]);
      tip.push([d[0] * s + (e1[0] * ox + e2[0] * oy) * s * .19, d[1] * s + (e1[1] * ox + e2[1] * oy) * s * .19, d[2] * s + (e1[2] * ox + e2[2] * oy) * s * .19]);
    }
    for (k = 0; k < 3; k++) { var n = (k + 1) % 3; b.quad(add(base[k]), add(base[n]), add(tip[n]), add(tip[k])); }
    b.tri(add(tip[0]), add(tip[1]), add(tip[2]));
  });
}
})();

