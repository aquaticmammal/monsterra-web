
// Bahr Ghazza: the harbour world. The coast runs along x; the sea lies to the west, toward -z; the city
// rises inland toward +z. Sea level is y = 0. One unit is about a metre.
(function () {
'use strict';
var E = ENG, M = E.math, B = E.MeshBuilder, rng = M.rng, clamp = M.clamp, smooth = M.smooth, mix = M.mix;
var H = window.HARBOUR = {};

var S = HISTORIC_PORT;
var QUAY_TOP = 1.7;
var groundY = S.groundY;
H.groundY = groundY;
H.armDist = S.armDist;
H.MOUTH = S.mouth;
H.mouthLights = S.lights;
H.JETTIES = [];
H.squareLights = [];
H.minaretLights = [];

// ---------- the sea floor and the beach ----------
function buildGround() {
  var b = new B(), NX = 150, NZ = 130, ids = [];
  // finer near the port, coarser far out
  function gx(i) { var t = i / NX * 2 - 1; return Math.sign(t) * Math.pow(Math.abs(t), 1.32) * 1080; }
  function gz(j) { var t = j / NZ; return -920 + Math.pow(t, 0.83) * 1235; }
  for (var j = 0; j <= NZ; j++) { ids[j] = []; for (var i = 0; i <= NX; i++) { var x = gx(i), z = gz(j); ids[j][i] = b.add([x, Math.min(-1.2, groundY(x, z)), z], [x * 0.1, z * 0.1]); } }
  for (j = 0; j < NZ; j++) for (i = 0; i < NX; i++) b.quad(ids[j][i], ids[j + 1][i], ids[j + 1][i + 1], ids[j][i + 1]);
  return b.finish();
}

// ---------- the sea surface ----------
// uv.x = how much open swell reaches here, uv.y = how deep the water is (0 at the shore, 1 well out)
var seaGrid;
function swellRaw(x, z) { return S.swell(x, z, -groundY(x, z)); }
// how much swell reaches a point never changes, so it's kept on a 4 m grid, filled in as the boats and the eye visit
var SW_C = 4, SW_X0 = -904, SW_Z0 = -904, SW_NX = 454, SW_NZ = 284, SWG = new Float32Array(SW_NX * SW_NZ).fill(NaN);
function swellCell(i, j) { var k = j * SW_NX + i, v = SWG[k]; if (v !== v) v = SWG[k] = swellRaw(SW_X0 + i * SW_C, SW_Z0 + j * SW_C); return v; }
function swellAt(x, z) {
  var fx = (x - SW_X0) / SW_C, fz = (z - SW_Z0) / SW_C;
  if (fx < 0 || fz < 0 || fx >= SW_NX - 1 || fz >= SW_NZ - 1) return swellRaw(x, z);
  var i = fx | 0, j = fz | 0, u = fx - i, v = fz - j;
  return (swellCell(i, j) * (1 - u) + swellCell(i + 1, j) * u) * (1 - v) + (swellCell(i, j + 1) * (1 - u) + swellCell(i + 1, j + 1) * u) * v;
}
H.swellAt = swellAt;
// the fine sea: the same water on a denser grid, built only when someone picks it
H.buildSeaHQ = function () { return buildSea(E.SEA_HQ.nx, E.SEA_HQ.nz, true); };
function buildSea(NXq, NZq, fine) {
  var b = new B(), NX = NXq || 170, NZ = NZq || 120, ids = [];
  function gx(i) { var t = i / NX * 2 - 1; return Math.sign(t) * Math.pow(Math.abs(t), 1.7) * 900; }
  function gz(j) { var t = j / NZ; return -900 + Math.pow(t, 0.76) * 1120; }
  var xs = Array.from({length:NX+1},function (_,i) {return gx(i);});
  var zs = Array.from({length:NZ+1},function (_,j) {return gz(j);});
  var swells = new Float32Array((NX+1)*(NZ+1));
  for (var j = 0; j <= NZ; j++) { ids[j] = []; for (var i = 0; i <= NX; i++) {
    var x = xs[i], z = zs[j], gy = groundY(x, z);
    var swell = swellAt(x, z);
    swells[j*(NX+1)+i] = swell;
    ids[j][i] = b.add([x, 0, z], [swell, clamp(-gy / 9, 0, 1)]);
  } }
  for (j = 0; j < NZ; j++) for (i = 0; i < NX; i++) b.quad(ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], ids[j + 1][i]);
  if (!fine) seaGrid = {xs:xs,zs:zs,nx:NX,nz:NZ,swells:swells};
  return b.finish();
}
H.waterQ = 0;
H.waterHeight = function (x,z,t) {
  if (H.waterQ) return E.waveHeightHQ(clamp(x,-900,900), clamp(z,-900,220), t, swellAt);
  var g=seaGrid;
  if (!g) return 0;
  x=clamp(x,-900,900); z=clamp(z,-900,220);
  var ix=Math.min(g.nx-1,Math.floor((Math.sign(x)*Math.pow(Math.abs(x)/900,1/1.7)+1)*g.nx/2));
  var iz=Math.min(g.nz-1,Math.floor(Math.pow((z+900)/1120,1/.76)*g.nz));
  var xx=g.xs[ix], zz=g.zs[iz], xx1=g.xs[ix+1], zz1=g.zs[iz+1];
  var fx=(x-xx)/(xx1-xx), fz=(z-zz)/(zz1-zz), a=iz*(g.nx+1)+ix, d=a+g.nx+1;
  var lo=E.waveHeight(xx,zz,t,g.swells[a]);
  var hi=E.waveHeight(xx1,zz1,t,g.swells[d+1]);
  // Match the mesh's diagonal so the boat plane samples the rendered surface.
  if (fx>fz) return lo*(1-fx)+E.waveHeight(xx1,zz,t,g.swells[a+1])*(fx-fz)+hi*fz;
  return lo*(1-fz)+E.waveHeight(xx,zz1,t,g.swells[d])*(fz-fx)+hi*fx;
};

// ---------- the working quay of the 2021 map ----------
// The quay strip runs on the diagonal from the south-west and flattens out east of the market: water's edge and the
// back of the paved apron, sampled from the mapped apron every 10 m.
var QX = [-40, -30, -20, -10, 0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190];
var QW = [153, 157, 162, 166, 171, 174, 178, 182, 184, 187, 189, 192, 191, 191, 190, 190, 189, 189, 189, 188, 188, 187, 187, 185];
var QB = [179, 183, 188, 193, 196, 200, 204, 206, 209, 212, 214, 216, 215, 215, 214, 214, 213, 213, 213, 212, 212, 211, 211, 210];
function quaySample(T, x) { var f = clamp((x - QX[0]) / 10, 0, QX.length - 1.0001), i = Math.floor(f); return mix(T[i], T[i + 1], f - i); }
function quayEdge(x) { return quaySample(QW, x); }
function quayBack(x) { return quaySample(QB, x); }
H.quayEdge = quayEdge; H.quayBack = quayBack;

// The historic working quay. The ICSF (2000) described open auctions and about twelve shops;
 // neither the exact 2020 frontage count nor an absence of indoor facilities is established.
 // See the World Bank 2020 fisheries study (Table 1), 2019 FAO fish-market photograph,
 // and Garry Walsh/Trócaire's 2019 port portrait. All moveable details below are representative.
function buildMarket(r, shed, roof) {
  var K = {}, Z = S.marketZ;
  ['mkWall', 'mkDark', 'mkTile', 'mkAwnR', 'mkAwnB', 'mkAwnG', 'mkSign', 'mkBandG', 'mkBandT', 'mkBandB', 'mkConc', 'mkRubble', 'mkCrateR', 'mkIce', 'mkFish', 'mkDoorS', 'mkDoorR', 'mkDoorW', 'mkBack', 'mkSheet']
    .forEach(function (k) { K[k] = new B(); });
  function bx(k, x, y, z, w, h, d, rot, seed) { E.addRotBox(K[k], x, y, z - Z, w, h, d, rot || 0, seed || 0); }
  function slope(k, x0, z0, x1, z1, y0, y1, w) {   // a sloped sheet from (x0,z0,y0) to (x1,z1,y1), w wide across
    var dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), px = -dz / l * w / 2, pz = dx / l * w / 2, m = K[k];
    m.quad(m.add([x0 - px, y0, z0 - pz - Z]), m.add([x0 + px, y0, z0 + pz - Z]), m.add([x1 + px, y1, z1 + pz - Z]), m.add([x1 - px, y1, z1 - pz - Z]));
  }
  var G0 = QUAY_TOP + .02;
  // twelve fish shops along the back of the flat quay, facing the water
  var sx0 = 78, unit = 4.0, front = 215.2, depth = 6, sh = 3.6;
  for (var i = 0; i < 12; i++) {
    var cx = sx0 + (i + .5) * unit, cz = front + depth / 2, ht = sh + (i % 3 === 1 ? .35 : 0);
    bx('mkWall', cx, G0 + ht / 2, cz, unit, ht, depth, 0, 30 + i);
    bx('mkWall', cx - unit / 2 + .15, G0 + ht / 2, front - .12, .3, ht, .3, 0, 40 + i);          // the pier between shops
    bx('mkDark', cx, G0 + 1.35, front - .03, unit - .5, 2.7, .06, 0);                              // the open shopfront
    E.addRotBox(shed, cx, G0 + 2.55 + (r() * .25), front - .1 - Z, unit - .45, .55 + r() * .3, .14, 0, 50 + i);   // the shutter rolled up into its box
    bx('mkSign', cx, G0 + ht - .45, front - .09, unit - .4, .7, .08, 0, 60 + i);                    // a painted name board
    bx('mkTile', cx, G0 + .45, front - .9, unit - 1.0, .9, .9, 0, 70 + i);                         // the tiled counter
    bx('mkIce', cx, G0 + .93, front - .9, unit - 1.2, .07, .75, 0);                                // crushed ice on it
    for (var f = 0; f < 9; f++) E.quayCounterFish(K.mkFish,cx-1.2+f*.3,G0+.969,front-.9+(r()-.5)*.4-Z,.27,.092,r()*.6-.3+(f%2)*Math.PI);
    // Two joints on the vertical counter face; wet white ceramic, rather than unbroken slabs.
    for(var jt=-1;jt<=1;jt++) bx('mkConc',cx+jt*.7,G0+.447,front-1.355,.018,.88,.008,0);
    slope(['mkAwnR', 'mkAwnB', 'mkAwnG'][i % 3], cx, front - .05, cx, front - 2.2, G0 + 2.95, G0 + 2.45, unit - .2);
    bx('mkConc', cx, G0 + ht + .12, cz, unit + .05, .24, depth + .1, 0);                           // roof slab
    bx('mkWall', cx, G0 + ht + .45, front + .06, unit, .45, .14, 0);                                // parapet
  }
  // the auction street in front: boxes laid in rows on the quay, white ice chests, a scale on its tripod
  for (var row = 0; row < 3; row++) for (var c = 0; c < 18; c++) {
    if (r() < .18) continue;
    var px = 82 + c * 2.3 + (r() - .5) * .3, pz = 206 - row * 3.2 + (r() - .5) * .3, red = r() < .3;
    var tilt=(r()-.5)*.12;
    E.quayHandledBin(K.mkCrateR,px,G0,pz-Z,tilt,.68,.195,.46);
    bx('mkIce',px,G0+.117,pz,.61,.035,.38,tilt,c);
    for(var k=0;k<7;k++) E.quayCounterFish(K.mkFish,px-.225+(k%4)*.148,G0+.140,pz-.086+Math.floor(k/4)*.165-Z,.14,.071,r()*.64+(k%2)*Math.PI);
  }
  for (var q = 0; q < 8; q++) bx('mkIce', 84 + q * 5.4 + r() * 2, G0 + .3, 197.5 + r() * 2, 1.0, .6, .6, r() * .4, q);
  [[96, 201], [118, 203]].forEach(function (sc) {
    for (var l = 0; l < 3; l++) { var a = l * 2.09; bx('mkConc', sc[0] + Math.cos(a) * .45, G0 + .9, sc[1] + Math.sin(a) * .45, .06, 1.8, .06, 0); }
    bx('mkTile', sc[0], G0 + 1.55, sc[1], .45, .06, .45, 0);
  });
  // the fishermen's stores along the diagonal quay
  for (var x = -34; x < 60; x += 3.3) {
    var b0 = quayBack(x), b1 = quayBack(x + 3.3), ang = Math.atan2(b1 - b0, 3.3);
    var cxs = x + 1.65, czs = (b0 + b1) / 2 + .2, nx = Math.sin(ang), nz = -Math.cos(ang), rot = ang;
    var bands = [['mkBandG', 'mkBandT', 'mkBandB'], ['mkBandB', 'mkBandG', 'mkBandT'], ['mkBandT', 'mkBandB', 'mkBandG']][Math.floor(r() * 3)];
    var hh = 2.5 + r() * .3, layer = hh / 3;
    // the block body, rendered and stained; the painted bands only on the face to the water
    bx('mkBack', cxs - nx * 2, G0 + hh / 2, czs - nz * 2, 3.3, hh, 4, rot, 90);
    for (var bnd = 0; bnd < 3; bnd++) bx(bands[bnd], cxs + nx * .02, G0 + layer * (bnd + .5), czs + nz * .02, 3.3, layer, .06, rot, 90 + bnd);
    if (r() < .6) bx('mkDark', cxs - nx * 4.03, G0 + hh - .55, czs - nz * 4.03, .6, .35, .06, rot, 91);        // a vent high on the back
    // the steel door: a dark frame, the roll-up shutter, its ribs and the box it rolls into
    var dk = ['mkDoorS', 'mkDoorR', 'mkDoorW'][Math.floor(r() * 3)], dw = 2.1, dh = 2.15;
    bx('mkDark', cxs + nx * .06, G0 + dh / 2 + .05, czs + nz * .06, dw + .3, dh + .2, .08, rot, 97);
    bx(dk, cxs + nx * .12, G0 + dh / 2, czs + nz * .12, dw, dh, .06, rot, 98);
    for (var rib = 1; rib < 9; rib++) bx(rib%3===0?'mkSheet':dk, cxs + nx * .16, G0 + rib * dh / 9, czs + nz * .16, dw - .04, .025, .03, rot, 99);
    bx(dk, cxs + nx * .22, G0 + dh + .2, czs + nz * .22, dw + .2, .3, .3, rot, 100);
    // Selected lock-ups have a small mesh panel drying on the exposed shoulder beside
    // the door. Stretched diagonal twine, drooping scalloped footrope and three floats:
    // these are portable gear, not extra structures or an assertion of an exact address.
    var bay=Math.round((x+34)/3.3);
    if(bay%6===1){
      var side=Math.floor(bay/6)%2===0?1:-1,scroll=bay%3*.04,net=K[bay%4===1?'mkBandT':'mkBandG'];
      function tip(u,v,shift){
        var lateral=side*1.29+u*.55, sag=.09*(1-4*u*u)*(.3+.7*v);
        return net.add([cxs+Math.cos(rot)*lateral+nx*.19,G0+1.86-v*(.91+scroll)-sag+shift,czs+Math.sin(rot)*lateral+nz*.19-Z],[u+.5,v]);
      }
      function thread(u,v,p,q){net.quad(tip(u,v,-.012),tip(p,q,-.012),tip(p,q,.012),tip(u,v,.012));}
      for(var ny=0;ny<5;ny++)for(var xx=0;xx<2;xx++){
        var zero=-.5+xx*.5,v=ny/5;
        thread(zero,v,zero+.25,v+.1);thread(zero+.25,v+.1,zero+.5,v);
        thread(zero+.25,v+.1,zero,v+.2);thread(zero+.25,v+.1,zero+.5,v+.2);
      }
      for(var fk=-1;fk<=1;fk++){var lat=side*1.29+fk*.22;
        bx('mkTile',cxs+Math.cos(rot)*lat+nx*.205,G0+1.86-.023*(1-fk*fk),czs+Math.sin(rot)*lat+nz*.205,.068,.086,.054,rot);}
    }
    // flat roof: a thin slab, a corrugated sheet laid on it, held down with blocks and the odd tyre
    bx('mkConc', cxs - nx * 2, G0 + hh + .06, czs - nz * 2, 3.4, .12, 4.15, rot, 96);
    bx('mkSheet', cxs - nx * 2, G0 + hh + .15, czs - nz * 2, 3.2, .05, 3.9, rot, 101);
    for (var cr = 0; cr < 7; cr++) {                                                                        // the corrugation
      var co = -1.5 + cr * .5;
      bx('mkSheet', cxs - nx * 2 + Math.cos(rot) * co, G0 + hh + .2, czs - nz * 2 + Math.sin(rot) * co, .07, .05, 3.9, rot, 102);
    }
    for (var rb = 0; rb < 2 + r() * 3; rb++) {                                                              // the weights
      var ox = (r() - .5) * 2.6, oz = (r() - .5) * 3.2;
      bx('mkRubble', cxs - nx * 2 + Math.cos(rot) * ox - nx * oz, G0 + hh + .3, czs - nz * 2 + Math.sin(rot) * ox - nz * oz, .4, .2, .2, rot + (r() - .5) * .6, rb);
    }
    if (r() < .35) { var tx = (r() - .5) * 2; bx('mkDark', cxs - nx * 2 + Math.cos(rot) * tx, G0 + hh + .3, czs - nz * 2 + Math.sin(rot) * tx, .7, .2, .7, r() * 3, 103); }
  }
  return K;
}

// ---------- life on the quay: the fish market, piles of nets, stacked crates ----------
function buildQuayLife() {
  var shed = new B(), roof = new B(), nets = { green:new B(), blue:new B(), orange:new B() }, crates = new B(), hut = new B(), r = rng(606);
  var i, mx = 34, mz = -2;   // the crate stacks below still gather round the old market point
  var MK = buildMarket(r, shed, roof);
  // nets heaped on the quay and along the jetties, in fishermen's green, blue and orange
  var NC = ['green', 'blue', 'orange'];
  H.NETS = [];
  // a heap of net is never a smooth mound: lumps folded over each other, slumped sides, a line of floats run across the top
  var floats = new B();
  function lump(m, cx, cy, cz, rad, sq, seed) {
    var LAT = 6, LON = 14, ids = [], j, i;
    for (j = 0; j <= LAT; j++) { var v = j / LAT, ph = -0.25 + v * (Math.PI / 2 + 0.25), ring = [];
      for (i = 0; i < LON; i++) { var th = i / LON * 6.283, fold = 1 + 0.16 * Math.sin(th * 3 + seed) + 0.10 * Math.sin(th * 7 + seed * 2 + v * 4) + 0.08 * Math.sin(v * 9 + th * 2 + seed);
        var rr = Math.cos(ph) * rad * fold, yy = Math.max(0, Math.sin(ph)) * rad * sq * (0.85 + 0.25 * Math.sin(th * 2 + seed * 3)) * (1 - 0.15 * Math.sin(v * 7 + th * 5));
        ring.push(m.add([cx + Math.cos(th) * rr, cy + yy, cz + Math.sin(th) * rr], [th / 6.283, v])); }
      ids.push(ring); }
    for (j = 0; j < LAT; j++) for (i = 0; i < LON; i++) m.quad(ids[j][i], ids[j + 1][i], ids[j + 1][(i + 1) % LON], ids[j][(i + 1) % LON]);
    var top = m.add([cx, cy + rad * sq * 0.95, cz], [0.5, 1]); for (i = 0; i < LON; i++) m.tri(ids[LAT][i], top, ids[LAT][(i + 1) % LON]);
  }
  function heap(x, z) {
    var c = NC[Math.floor(r() * 3)], s = 0.9 + r() * 0.9, n = 3 + Math.floor(r() * 3), y0 = QUAY_TOP - 0.02; H.NETS.push([x, z, s]);
    var L = [];
    for (var q = 0; q < n; q++) { var a = r() * 6.283, d = q ? s * (0.3 + r() * 0.45) : 0, lx = x + Math.cos(a) * d, lz = z + Math.sin(a) * d, lr = s * (q ? 0.55 + r() * 0.3 : 0.9), lq = 0.48 + r() * 0.2;
      lump(nets[c], lx, y0, lz, lr, lq, r() * 9); L.push([lx, lz, lr, lq]); }
    // the float line: corks or plastic floats laid over the heap, each resting on the net under it, the ends on the quay
    var fa = r() * 6.283, nf = 5 + Math.floor(r() * 5);
    for (var f = 0; f < nf; f++) { var t = f / (nf - 1) - 0.5, px = x + Math.cos(fa) * t * s * 1.4 + Math.sin(t * 3) * 0.15, pz = z + Math.sin(fa) * t * s * 1.4, fr = 0.055 + r() * 0.025, top = 0;
      L.forEach(function (l) { var u = Math.hypot(px - l[0], pz - l[1]) / (l[2] * 0.92); if (u < 1) top = Math.max(top, l[2] * l[3] * 1.0 * Math.sqrt(1 - u * u)); });
      E.appendMesh(floats, E.createOrb([px, y0 + top + fr * 0.8, pz], fr, 0.8)); }
  }
  for (i = 0; i < 26; i++) { var hx = -36 + r() * 96; heap(hx, M.mix(quayEdge(hx) + 3, quayBack(hx) - 5.5, r()) - S.marketZ); }
  H.JETTIES.forEach(function (jt) { for (var k = 0; k < 4; k++) heap(jt[0] + (r() - 0.5) * 1.6, QUAY_Z - 4 - r() * 30); });
  // fish crates, stacked: red and blue plastic, as in every photograph of the quay (Al Jazeera 2021, ICRC), a stack all one colour
  var cratesR = new B();
  for (i = 0; i < 46; i++) { var cx = mx - 16 + r() * 32, cz = mz - (r(), 1) * (2.5 + r() * 2.6), st = 1 + Math.floor(r() * 5), cb = r() < 0.55 ? cratesR : crates; for (var k2 = 0; k2 < st; k2++) E.addRotBox(cb, cx, QUAY_TOP + 0.17 + k2 * 0.34, cz, 0.9, 0.32, 0.6, r() * 0.3, k2); }
  // old tyres hung on the jetty sides and along the quay front as fenders, each at its own tilt
  var tires = new B();
  var life = { shed:shed.finish(), roof:roof.finish(), netG:nets.green.finish(), netB:nets.blue.finish(), netO:nets.orange.finish(), netF:floats.finish(), crates:crates.finish(), cratesR:cratesR.finish(), tires:tires.finish() };
  Object.keys(MK).forEach(function (k) { life[k] = MK[k].finish(); });
  Object.keys(life).forEach(function (key) {
    var positions = life[key].positions;
    for (var k = 2; k < positions.length; k += 3) positions[k] += S.marketZ;
  });
  return life;
}

// ---------- boats ----------
// A hull lofted from stations stern to bow. uv.y climbs from keel (0) to gunwale (1), so the shader can paint
// the rust-red bottom, the boat's colour and the stripe at the rail.
function hull(L, Bm, D, o) {
  o = o || {};
  var b = new B(), NS = o.lo ? 9 : 16, NV = o.lo ? 4 : 7, ids = [], s, v;
  for (s = 0; s <= NS; s++) {
    var t = s / NS, z = (t - 0.5) * L;
    var bow = smooth((t - 0.55) / 0.45), stern = 1 - smooth(t / 0.18);
    var half = Bm * 0.5 * (1 - Math.pow(bow, 1.6)) * (1 - stern * (o.transom ? 0.12 : 0.55));
    var gun = D * 0.62 + Math.pow(bow, 2.2) * D * (o.sheer || 0.45) + stern * D * 0.08;
    var keel = -D * 0.38 * (1 - bow * 0.25) - (o.flat ? 0 : D * 0.08);
    ids[s] = [];
    for (v = -NV; v <= NV; v++) {
      var a = v / NV, side = a < 0 ? -1 : 1, k = Math.abs(a);
      var shape = o.flat ? Math.min(1, k * 1.6) : Math.sin(k * Math.PI / 2);
      var y = mix(keel, gun, o.flat ? Math.pow(k, 1.7) : Math.pow(k, 1.25));
      ids[s].push(b.add([side * half * shape, y, z], [t, k]));
    }
  }
  for (s = 0; s < NS; s++) for (v = 0; v < NV * 2; v++) b.quad(ids[s][v], ids[s + 1][v], ids[s + 1][v + 1], ids[s][v + 1]);
  // the transom: close the stern
  if (o.transom) { var c = b.add([0, D * 0.2, -L / 2], [0, 0.5]); for (v = 0; v < NV * 2; v++) b.tri(c, ids[0][v + 1], ids[0][v]); b.tri(c, ids[0][0], ids[0][NV * 2]); }
  // a lid over the open hull along the gunwale, drawn into depth only: the sea can't show inside the boat
  var cap = new B(), rim = [];
  for (s = 0; s <= NS; s++) { rim.push([cap.add(posOf(s, 0), [0, 0]), cap.add(posOf(s, NV * 2), [0, 0])]); }
  for (s = 0; s < NS; s++) { cap.quad(rim[s][0], rim[s][1], rim[s + 1][1], rim[s + 1][0]); cap.quad(rim[s + 1][0], rim[s + 1][1], rim[s][1], rim[s][0]); }
  var mesh = b.finish(); mesh.cap = cap.finish();
  // the hull's half-width and gunwale height at z, for fittings hung on its side
  mesh.sideAt = function (z) { var tt = clamp(z / L + 0.5, 0, 1), bw = smooth((tt - 0.55) / 0.45), st = 1 - smooth(tt / 0.18);
    return [Bm * 0.5 * (1 - Math.pow(bw, 1.6)) * (1 - st * (o.transom ? 0.12 : 0.55)), D * 0.62 + Math.pow(bw, 2.2) * D * (o.sheer || 0.45) + st * D * 0.08]; };
  // a deck that follows the hull: planks laid between the sides at height y, narrowing to the bow and stern
  mesh.deck = function (tgt, y, inset) {
    var row = [];
    for (var si = 0; si <= NS; si++) { var tt = si / NS, zz = (tt - 0.5) * L, bw = smooth((tt - 0.55) / 0.45), st = 1 - smooth(tt / 0.18);
      var hf = Bm * 0.5 * (1 - Math.pow(bw, 1.6)) * (1 - st * (o.transom ? 0.12 : 0.55)) * (inset || 0.9);
      row.push([tgt.add([-hf, y, zz], [0, zz * 1.4]), tgt.add([0, y + 0.03, zz], [0.5, zz * 1.4]), tgt.add([hf, y, zz], [1, zz * 1.4])]); }
    for (si = 0; si < NS; si++) { if (si === NS - 1 && !o.transom) continue;
      tgt.quad(row[si][0], row[si][1], row[si + 1][1], row[si + 1][0]); tgt.quad(row[si][1], row[si][2], row[si + 1][2], row[si + 1][1]); }
  };
  return mesh;
  function posOf(si, vi) { var tt = si / NS, zz = (tt - 0.5) * L, bw = smooth((tt - 0.55) / 0.45), st = 1 - smooth(tt / 0.18);
    var hf = Bm * 0.5 * (1 - Math.pow(bw, 1.6)) * (1 - st * (o.transom ? 0.12 : 0.55)), g = D * 0.62 + Math.pow(bw, 2.2) * D * (o.sheer || 0.45) + st * D * 0.08;
    return [(vi < NV ? -1 : 1) * hf * 0.97, g - 0.03, zz]; }
}
// an old car tyre hung on the hull's side as a fender: a ring standing in the plane of the side, facing out (s = -1 or 1)
function tyre(m, x, y, z, s, R, r) {
  var A = 9, Bq = 4, ids = [], a, q;
  for (a = 0; a <= A; a++) { ids[a] = []; var ca = Math.cos(a / A * 6.283), sa = Math.sin(a / A * 6.283);
    for (q = 0; q <= Bq; q++) { var cb = Math.cos(q / Bq * 6.283), sb = Math.sin(q / Bq * 6.283), rr = R + r * cb;
      ids[a][q] = m.add([x + s * r * sb * 1.3, y + ca * rr, z + sa * rr], [a / A, q / Bq]); } }
  for (a = 0; a < A; a++) for (q = 0; q < Bq; q++) m.quad(ids[a][q], ids[a + 1][q], ids[a + 1][q + 1], ids[a][q + 1]);
}
// the flag flown from a mast or a post: black, white and green, the red triangle at the hoist; both faces
function flag(F, x, yTop, z0, len) {
  var h = len * 0.6, row = h / 3;
  function quad2(m, a, b, c, d) { var ia = m.add(a, [0, 0]), ib = m.add(b, [1, 0]), ic = m.add(c, [1, 1]), id = m.add(d, [0, 1]); m.quad(ia, ib, ic, id); m.quad(id, ic, ib, ia); }
  [['k', 0], ['w', 1], ['g', 2]].forEach(function (st) { var y1 = yTop - st[1] * row, y0 = y1 - row; quad2(F[st[0]], [x, y0, z0], [x, y0, z0 - len], [x, y1, z0 - len], [x, y1, z0]); });
  [-0.012, 0.012].forEach(function (dx) { var a = F.r.add([x + dx, yTop, z0], [0, 1]), b = F.r.add([x + dx, yTop - h, z0], [0, 0]), c = F.r.add([x + dx, yTop - h / 2, z0 - len * 0.38], [1, 0.5]);
    if (dx > 0) F.r.tri(a, b, c); else F.r.tri(a, c, b); });
}
// a heap of net lying in the bottom of an open boat: a low lumpy mound, folds running round it, poking above the rail
function netMound(m, cx, cy, cz, rx, rz, h, seed) {
  var LAT = 3, LON = 9, ids = [], j, i;
  for (j = 0; j <= LAT; j++) { var v = j / LAT, ph = v * Math.PI / 2, ring = [];
    for (i = 0; i < LON; i++) { var th = i / LON * 6.283, fold = 1 + 0.18 * Math.sin(th * 3 + seed) + 0.10 * Math.sin(th * 5 + seed * 2 + v * 3);
      ring.push(m.add([cx + Math.cos(th) * Math.cos(ph) * rx * fold, cy + Math.sin(ph) * h * (0.8 + 0.3 * Math.sin(th * 2 + seed * 3)), cz + Math.sin(th) * Math.cos(ph) * rz * fold], [th / 6.283, v])); }
    ids.push(ring); }
  for (j = 0; j < LAT; j++) for (i = 0; i < LON; i++) m.quad(ids[j][i], ids[j + 1][i], ids[j + 1][(i + 1) % LON], ids[j][(i + 1) % LON]);
}
// the outboard on a hasaka's transom, tilted up out of the water as they are in port: the black cowling, the leg
// lying back level behind the boat, the propeller at its end
function outboard(m, L, D) {
  var zt = -L / 2 - 0.04, yt = D * 0.62;
  E.addRotBox(m, 0, yt - 0.04, zt - 0.05, 0.16, 0.14, 0.10, 0, 1);              // the clamp bracket on the transom
  E.addRotBox(m, 0, yt + 0.12, zt - 0.20, 0.26, 0.22, 0.34, 0, 2);              // the cowling: a lower case
  E.addRotBox(m, 0, yt + 0.27, zt - 0.22, 0.22, 0.10, 0.28, 0, 3);              // and its rounded cap
  E.addRotBox(m, 0, yt + 0.02, zt - 0.62, 0.09, 0.11, 0.62, 0, 4);              // the leg, tilted up, lying back
  E.addRotBox(m, 0, yt + 0.02, zt - 0.84, 0.22, 0.04, 0.14, 0, 5);              // the cavitation plate
  E.addRotBox(m, 0, yt + 0.02, zt - 0.95, 0.04, 0.30, 0.06, 0, 6);              // the propeller
}
// a boat type: hull plus painted parts (cabin, rails), wood (thwarts, mast, deck) and its lamps
function boatType(kind, lo) {
  var paint = new B(), wood = new B(), lamps = new B(), h, pts = [];
  function lamp(c, r, sq) { pts.push([c[0], c[1], c[2], r]); E.appendMesh(lamps, E.createOrb(c, r, sq)); }
  if (kind === 'hasaka') {        // the small open boat: paddled once, an outboard now
    var L = 5.2, Bm = 1.5, D = 0.8;
    h = hull(L, Bm, D, { flat:true, transom:true, sheer:0.95, lo:lo });   // the bow sweeps up, as in the 2011 photographs
    for (var i = 0; i < 3; i++) E.addRotBox(wood, 0, D * 0.42, -1.4 + i * 1.3, Bm * 0.8, 0.07, 0.28, 0, i);
    outboard(paint, L, D);
    // a heap of green net and one of dark red, with a line of floats over them (the fleet's boats; the moored ones get their own)
    var netA = new B(), netB = new B(), fl = new B();
    netMound(netA, 0.04, 0.0, -0.6, 0.44, 0.85, 0.58, 1.3); netMound(netB, -0.06, 0.0, 0.75, 0.40, 0.6, 0.48, 4.1);
    for (i = 0; i < 6; i++) E.addRotBox(fl, Math.sin(i * 1.7) * 0.25, 0.50 - Math.abs(i - 2.5) * 0.04, -1.1 + i * 0.42, 0.09, 0.08, 0.09, i * 0.7, i);
    return { hull:h, paint:paint.finish(), wood:wood.finish(), lamps:null, lampPts:[], len:L, beam:Bm, netA:netA.finish(), netB:netB.finish(), floats:fl.finish() };
  }
  if (kind === 'launch') {        // the launch, the working boat: a wheelhouse aft, a mast, a long line of lamps
    L = 13; Bm = 4; D = 1.9;
    h = hull(L, Bm, D, { transom:true, sheer:0.55 });
    h.deck(wood, D * 0.55, 0.9);                                                    // deck, shaped to the hull
    E.addRotBox(paint, 0, D * 0.55 + 1.15, -L * 0.22, 2.3, 2.2, 2.8, 0, 2);          // wheelhouse
    E.addRotBox(paint, 0, D * 0.55 + 2.35, -L * 0.22, 2.7, 0.18, 3.2, 0, 3);         // its roof
    E.appendMesh(wood, E.tube(function (u) { return [0, D * 0.55 + u * 7.5, L * 0.18]; }, function (u) { return 0.11 * (1 - u * 0.5); }, 6, 2, [1, 0, 0]));
    E.appendMesh(wood, E.tube(function (u) { return [0, D * 0.55 + 4.2 + u * 0.02, L * 0.18 - 2 + u * 4]; }, function () { return 0.06; }, 5, 1, [1, 0, 0]));
    // lamps strung from the mast to the bow and the wheelhouse, and two big lamp heads on poles
    for (i = 1; i < 9; i++) { var t = i / 8; lamp([0, mix(D * 0.55 + 7.3, D * 1.1 + 0.08, t) - 0.13, mix(L * 0.18, L * 0.46, t)], 0.10, 1); }
    for (i = 1; i < 6; i++) { t = i / 5; lamp([0, mix(D * 0.55 + 7.3, D * 0.55 + 2.48, t) - 0.13, mix(L * 0.18, -L * 0.22, t)], 0.10, 1); }
    [-1, 1].forEach(function (s) {
      E.appendMesh(wood, E.tube(function (u) { return [s * Bm * 0.42, D * 0.55 + u * 2.6, L * 0.02]; }, function () { return 0.05; }, 5, 1, [0, 0, 1]));
      lamp([s * Bm * 0.42, D * 0.55 + 2.7, L * 0.02], 0.34, 0.8);
    });
    // The blue steel of a Gaza trawler (Al Jazeera, the port, 2021): a portal gantry over the stern, two booms
    // angled out from the foot of the mast, the net drum behind the wheelhouse, otter boards hung on the gantry.
    var steel = new B(), dk = D * 0.55, gz = -L * 0.45;
    [-1, 1].forEach(function (s) {
      E.addRotBox(steel, s * Bm * 0.40, dk + 2.1, gz, 0.18, 4.2, 0.18, 0, 7);
      E.addRotBox(steel, s * Bm * 0.40, dk + 1.4, gz + 0.55, 0.12, 0.12, 1.1, 0, 8);            // knee brace
      E.appendMesh(steel, E.tube(function (u) { return [s * mix(0.35, Bm * 0.78, u), dk + 0.4 + u * 5.6, mix(L * 0.16, L * 0.08, u)]; }, function () { return 0.075; }, 5, 1, [0, 0, 1]));
      E.addRotBox(wood, s * (Bm * 0.40 + 0.16), dk + 1.6, gz, 0.08, 1.0, 1.5, 0, 9);            // otter board
    });
    E.addRotBox(steel, 0, dk + 4.2, gz, Bm * 0.80 + 0.18, 0.2, 0.2, 0, 10);                    // the gantry's top beam
    // the lamp rig over the foredeck: a pole each side on three posts, a row of big bare bulbs hung under it
    [-1, 1].forEach(function (s) {
      var px = s * Bm * 0.36, py = dk + 2.9, z0 = -L * 0.06, z1 = L * 0.36;
      E.addRotBox(steel, px, py, (z0 + z1) / 2, 0.09, 0.09, z1 - z0, 0, 11);
      for (var q = 0; q < 3; q++) E.addRotBox(steel, px, (dk + py) / 2, mix(z0, z1, q / 2), 0.07, py - dk, 0.07, 0, 12);
      for (q = 0; q < 7; q++) { var bz = mix(z0 + 0.3, z1 - 0.3, q / 6);
        E.addRotBox(steel, px, py - 0.12, bz, 0.02, 0.2, 0.02, 0, 13);
        lamp([px, py - 0.34, bz], 0.15, 1.1); }
    });
    E.appendMesh(steel, E.tube(function (u) { return [mix(-1.05, 1.05, u), dk + 0.85, -L * 0.36]; }, function () { return 0.62; }, 10, 1, [0, 1, 0]));
    var F = { k:new B(), w:new B(), g:new B(), r:new B() };
    flag(F, 0, D * 0.55 + 7.4, L * 0.18 - 0.12, 1.0);
    // old tyres along both sides as fenders, hung just under the rail
    var dark = new B();
    [-1, 1].forEach(function (s) { for (var q = 0; q < 5; q++) { var tz = -L * 0.32 + q * L * 0.16, sd = h.sideAt(tz); tyre(dark, s * (sd[0] + 0.12), sd[1] - 0.45, tz, s, 0.30, 0.11); } });
    // the stays the strings of bulbs hang from, mast top to bow and to the wheelhouse roof (without them the bulbs floated)
    [[D * 0.55 + 7.3, L * 0.18, D * 1.1 + 0.08, L * 0.46], [D * 0.55 + 7.3, L * 0.18, D * 0.55 + 2.48, -L * 0.22]].forEach(function (w) {
      E.appendMesh(dark, E.tube(function (u) { return [0, mix(w[0], w[2], u), mix(w[1], w[3], u)]; }, function () { return 0.025; }, 4, 1, [1, 0, 0]));
    });
    return { hull:h, paint:paint.finish(), wood:wood.finish(), steel:steel.finish(), lamps:lamps.finish(), lampPts:pts, len:L, beam:Bm, dark:dark.finish(),
      flagK:F.k.finish(), flagW:F.w.finish(), flagG:F.g.finish(), flagR:F.r.finish() };
  }
  // the lamp boat: a small boat that carries the big lights out to draw the sardines up at night
  L = 7.5; Bm = 2.3; D = 1.1;
  h = hull(L, Bm, D, { transom:true, sheer:0.6 });
  for (i = 0; i < 2; i++) E.addRotBox(wood, 0, D * 0.5, -1.2 + i * 2.2, Bm * 0.8, 0.08, 0.3, 0, i);
  // As the ICRC photographs of the port show it (2019): a flat steel canopy on four posts over the middle of
  // the boat, and round its edge a rack of flat rectangular floodlights, tilted out and down at the water.
  var HC = D * 0.5 + 2.2, Z0 = -1.6, Z1 = 2.0;
  [[-1, Z0 + .15], [1, Z0 + .15], [-1, Z1 - .15], [1, Z1 - .15]].forEach(function (q) {
    E.addRotBox(paint, q[0] * Bm * 0.42, (D * 0.5 + HC) / 2, q[1], 0.09, HC - D * 0.5, 0.09, 0, 4);
  });
  E.addRotBox(paint, 0, HC, (Z0 + Z1) / 2, Bm * 1.02, 0.07, Z1 - Z0, 0, 5);                 // the canopy
  [-1, 1].forEach(function (s) { E.addRotBox(paint, s * Bm * 0.53, HC + 0.12, (Z0 + Z1) / 2, 0.07, 0.07, Z1 - Z0, 0, 6); });
  // one floodlight: a shallow box hung off the canopy edge, its face turned out (yaw) and down (tilt)
  function flood(x, y, z, yaw, tilt) {
    var w = 0.5, hgt = 0.36, d = 0.24, cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
    function P(a, b, c) { var b2 = b * ct - c * st, c2 = b * st + c * ct; return [x + a * cy + c2 * sy, y + b2, z - a * sy + c2 * cy]; }
    var c8 = [[-w/2,-hgt/2,-d/2],[w/2,-hgt/2,-d/2],[w/2,hgt/2,-d/2],[-w/2,hgt/2,-d/2],[-w/2,-hgt/2,d/2],[w/2,-hgt/2,d/2],[w/2,hgt/2,d/2],[-w/2,hgt/2,d/2]].map(function (v) { return P(v[0], v[1], v[2]); });
    [[0,3,2,1],[4,5,6,7],[0,1,5,4],[2,3,7,6],[1,2,6,5],[0,4,7,3]].forEach(function (f) {
      var ids = f.map(function (k) { return lamps.add(c8[k], [0, 0]); }); lamps.quad(ids[0], ids[1], ids[2], ids[3]);
    });
    var f = P(0, 0, d / 2 + 0.05); pts.push([f[0], f[1], f[2], 0.22]);
  }
  for (i = 0; i < 5; i++) { var fz = mix(Z0 + .2, Z1 - .2, i / 4); [-1, 1].forEach(function (s) { flood(s * (Bm * 0.53 + 0.2), HC + 0.05, fz, s * Math.PI / 2, 0.55); }); }
  for (i = 0; i < 3; i++) flood((i - 1) * 0.72, HC + 0.05, Z1 + 0.2, 0, 0.55);
  var F = { k:new B(), w:new B(), g:new B(), r:new B() };
  E.addRotBox(paint, Bm * 0.42, HC + 0.6, Z1 - 0.15, 0.04, 1.2, 0.04, 0, 7);   // a staff on the canopy's corner
  flag(F, Bm * 0.42, HC + 1.18, Z1 - 0.17, 0.7);
  var dark = new B();
  [-1, 1].forEach(function (s) { for (var q = 0; q < 3; q++) { var tz = -L * 0.28 + q * L * 0.24, sd = h.sideAt(tz); tyre(dark, s * (sd[0] + 0.10), sd[1] - 0.34, tz, s, 0.24, 0.09); } });
  return { hull:h, paint:paint.finish(), wood:wood.finish(), lamps:lamps.finish(), lampPts:pts, len:L, beam:Bm, dark:dark.finish(),
    flagK:F.k.finish(), flagW:F.w.finish(), flagG:F.g.finish(), flagR:F.r.finish() };
}

// the boat colours: the hull's own colour and its rail stripe
var LIVERY = [
  [[0.16, 0.36, 0.62], [0.95, 0.94, 0.90]], [[0.94, 0.93, 0.88], [0.15, 0.40, 0.66]], [[0.10, 0.42, 0.30], [0.95, 0.93, 0.86]],
  [[0.70, 0.18, 0.14], [0.95, 0.92, 0.84]], [[0.94, 0.92, 0.86], [0.70, 0.18, 0.14]], [[0.22, 0.56, 0.70], [0.96, 0.80, 0.24]],
  [[0.95, 0.78, 0.22], [0.16, 0.36, 0.62]], [[0.92, 0.91, 0.86], [0.12, 0.44, 0.28]],
  [[0.96, 0.80, 0.18], [0.14, 0.36, 0.66]], [[0.96, 0.80, 0.18], [0.72, 0.16, 0.12]]   // yellow, the port's commonest colour
];
function placeBoats() {
  var r = rng(1994), list = [];
  function add(kind, x, z, yaw) { var lv = LIVERY[Math.floor(r() * LIVERY.length)]; list.push({ kind:kind, x:x, z:z, yaw:yaw, col:lv[0], stripe:lv[1], seed:r() * 10, cabin:r() < 0.5 ? [0.95, 0.94, 0.90] : lv[1] }); }
  for (var i = 0; i < 12; i++) {
    add(i % 3 === 0 ? 'launch' : 'lamp', -174 + i * 25, 60 + Math.sin(i * .46) * 18, Math.PI - .13);
    list[list.length - 1].fishing = true;
  }
  for (i = 0; i < 5; i++) {
    add('hasaka', -152 + i * 57 + (i === 4 ? 13 : 0), 37 + Math.sin(i * .73) * 4, Math.PI + .17);
    list[list.length - 1].fishing = true;
  }
  // Anchored launches and hasakas, and the line of boats sheltered by the long wall.
  for (i = 0; i < 55; i++) {
    var x = -220 + r() * 402, z = -258 + r() * 9;
    if (list.some(function (bo) { return Math.hypot(bo.x-x, bo.z-z) < 6.8; })) continue;
    if (groundY(x, z) < -2.6) add(i % 3 === 0 ? 'launch' : 'lamp', x, z, Math.PI + (r() - .5) * .1);
  }
  for (i = 0; i < 22; i++) {
    var bx = (i % 2 ? 1 : -1) * (335 + r() * 256);
    add('hasaka', bx, S.beach(bx) + 3 + r() * 8, Math.PI * .5 + (r() - .5) * .45);
    list[list.length - 1].beached = true;
  }
  // how each is painted (see MOOR_LIVERY), from a stream of its own so the places above stay put; hasaka outboards are black
  var r2 = rng(1517);
  list.forEach(function (bo) { var v = r2(); bo.sty = v < 0.5 ? 2 : v < 0.8 ? 1 : 0; if (bo.kind === 'hasaka') bo.cabin = [0.13, 0.13, 0.14]; });
  return list;
}

// ---------- the moored hasakas ----------
// Every photograph of the port (2008-2021) shows the basin crowded with small open boats: rafted three and four
// deep off the quay, and in loose rows on moorings across the water, all swung the same way to the wind.
// Mostly yellow or white, some turquoise, green or blue, with a rail stripe in blue or red.
// They're baked into one mesh per colour, so a couple of hundred boats cost a handful of draws.
// [colour, second colour, style]. Style 0: the colour with a stripe at the rail; 1: two stripes in the second colour;
// 2 (the commonest in the photographs, 2015-2020): a broad band of the second colour from the water up to half the
// side, a white line over it, the colour above, and the black rubbing strake along the rail.
var MOOR_LIVERY = [
  [[0.96, 0.80, 0.18], [0.12, 0.38, 0.70], 2], [[0.94, 0.93, 0.88], [0.14, 0.42, 0.74], 2], [[0.42, 0.72, 0.88], [0.96, 0.80, 0.18], 2],
  [[0.96, 0.80, 0.18], [0.14, 0.36, 0.66], 1], [[0.94, 0.93, 0.88], [0.72, 0.16, 0.12], 1], [[0.26, 0.62, 0.72], [0.96, 0.94, 0.88], 0],
  [[0.14, 0.48, 0.32], [0.96, 0.80, 0.20], 2], [[0.16, 0.36, 0.64], [0.96, 0.80, 0.18], 1], [[0.94, 0.93, 0.88], [0.12, 0.50, 0.34], 2],
  [[0.93, 0.74, 0.22], [0.70, 0.17, 0.13], 2]
];
var MOOR_WEIGHT = [6, 4, 3, 3, 2, 2, 1, 2, 1, 1];
function placeMoored(boats) {
  var r = rng(2011), out = [], total = MOOR_WEIGHT.reduce(function (a, b) { return a + b; }, 0);
  function livery() { var v = r() * total, acc = 0; for (var i = 0; i < MOOR_WEIGHT.length; i++) { acc += MOOR_WEIGHT[i]; if (v < acc) return i; } return 0; }
  // the fleet's way out: from each berth to the harbour mouth, kept clear
  var lanes = boats.filter(function (bo) { return bo.fishing; }).map(function (bo) { return [bo.x, bo.z, H.MOUTH[0], H.MOUTH[1]]; });
  function laneDist(x, z) { var best = 1e9; lanes.forEach(function (l) { var dx = l[2] - l[0], dz = l[3] - l[1], t = Math.max(0, Math.min(1, ((x - l[0]) * dx + (z - l[1]) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - l[0] - t * dx, z - l[1] - t * dz)); }); return best; }
  function free(x, z, gap) {
    if (groundY(x, z) > -1.4 || laneDist(x, z) < 13) return false;
    for (var i = 0; i < boats.length; i++) if (Math.hypot(boats[i].x - x, boats[i].z - z) < 9) return false;
    for (i = 0; i < out.length; i++) if (Math.hypot(out[i].x - x, out[i].z - z) < gap) return false;
    return true;
  }
  // rafts off the quay: boats side by side, bows to the quay, three or four deep
  for (var x = -205; x < 200; x += 11 + r() * 16) {
    var edge = quayEdge(x), rows = 1 + Math.floor(r() * 3), per = 2 + Math.floor(r() * 4);
    for (var row = 0; row < rows; row++) for (var k = 0; k < per; k++) {
      var bx = x + k * 1.75 + (r() - 0.5) * 0.2, bz = edge - 5.5 - row * 5.8 + (r() - 0.5) * 0.4;
      if (free(bx, bz, 1.6)) out.push({ x:bx, z:bz, yaw:(r() - 0.5) * 0.08, lv:livery() });
    }
  }
  // moorings across the basin, swung to the same breeze
  for (var n = 0, raft = out.length; n < 1500 && out.length < raft + 95; n++) {
    var mx = -235 + r() * 440, mz = -265 + r() * 400;
    if (mz > quayEdge(mx) - 30) continue;
    if (free(mx, mz, 7.5)) out.push({ x:mx, z:mz, yaw:Math.PI - 0.45 + (r() - 0.5) * 0.5, lv:livery() });
  }
  return out;
}
function bakeMoored(type, moored) {
  var groups = MOOR_LIVERY.map(function (lv) { return { col:lv[0], stripe:lv[1], style:lv[2], hull:new B(), paint:new B(), wood:new B(), cap:new B(), n:0 }; });
  // what lies in the boats, shared by all colours: nets in green, dark red and orange, white sacking, a blue tarp, floats
  var NETK = ['netG', 'netR', 'netO', 'netW', 'netB'], NETW = [5, 4, 2, 2, 1], extra = { netG:new B(), netR:new B(), netO:new B(), netW:new B(), netB:new B(), floats:new B() };
  function put(dst, mesh, bo) {
    if (!mesh || !mesh.positions) return;
    var cy = Math.cos(bo.yaw), sy = Math.sin(bo.yaw), P = mesh.positions, N = mesh.normals, base = dst.p.length / 3, i;
    for (i = 0; i < P.length; i += 3) {
      dst.p.push(cy * P[i] + sy * P[i + 2] + bo.x, P[i + 1] + bo.y, -sy * P[i] + cy * P[i + 2] + bo.z);
      dst.n.push(cy * N[i] + sy * N[i + 2], N[i + 1], -sy * N[i] + cy * N[i + 2]);
    }
    for (i = 0; i < mesh.uvs.length; i++) dst.uv.push(mesh.uvs[i]);
    for (i = 0; i < mesh.indices.length; i++) dst.idx.push(mesh.indices[i] + base);
  }
  var r = rng(4242), nw = NETW.reduce(function (a, b) { return a + b; }, 0);
  function netKind() { var v = r() * nw, acc = 0; for (var i = 0; i < NETW.length; i++) { acc += NETW[i]; if (v < acc) return NETK[i]; } return NETK[0]; }
  moored.forEach(function (bo) { var g = groups[bo.lv]; bo.y = 0.16; g.n++;
    put(g.hull, type.hull, bo); put(g.paint, type.paint, bo); put(g.wood, type.wood, bo); put(g.cap, type.hull.cap, bo);
    // most carry their nets: one to three heaps along the bottom, the odd boat empty
    if (r() < 0.12) return;
    var nh = 1 + Math.floor(r() * 2.6), z0 = -1.5 + r() * 0.3, span = 2.8 / nh;
    for (var q = 0; q < nh; q++) {
      var m = new B(), cz = z0 + span * (q + 0.5) + (r() - 0.5) * 0.3, k = netKind(), wide = k === 'netW' || k === 'netB';
      netMound(m, (r() - 0.5) * 0.12, 0.0, cz, 0.36 + r() * 0.1, span * (0.42 + r() * 0.12), (wide ? 0.42 : 0.46) + r() * 0.2, r() * 9);
      put(extra[k], m.finish(), bo);
      if (k !== 'netW' && k !== 'netB' && r() < 0.7) { var fb = new B(), nf = 3 + Math.floor(r() * 4), fx = (r() - 0.5) * 0.3;
        for (var f = 0; f < nf; f++) E.addRotBox(fb, fx + Math.sin(f * 1.9 + cz) * 0.12, 0.42 + r() * 0.1, cz + (f / Math.max(1, nf - 1) - 0.5) * span * 0.7, 0.09, 0.08, 0.09, r() * 3, f);
        put(extra.floats, fb.finish(), bo); }
    }
  });
  var out = groups.filter(function (g) { return g.n; }).map(function (g) {
    return { col:g.col, stripe:g.stripe, style:g.style, n:g.n, hull:g.hull.finish(), paint:g.paint.finish(), wood:g.wood.finish(), cap:g.cap.finish() }; });
  out.extra = {}; Object.keys(extra).forEach(function (k) { out.extra[k] = extra[k].finish(); });
  return out;
}

// ---------- the corniche palms ----------
function placePalms() {
  var r = rng(5), pts = [];
  for (var x = -580; x < 640; x += 21 + r() * 16) {
    if (x > -240 && x < 255) continue;
    var z = S.beach(x) + 38 + r() * 14;
    pts.push([x, groundY(x, z), z]);
  }
  [[-38, 217], [-4, 219], [56, 217], [64, 206], [18, 219]].forEach(function (p) {
    pts.push([p[0], groundY(p[0], p[1]), p[1]]);
  });
  return pts;
}

// ---------- the sky ----------
function buildSky() { return E.createOrb([0, 0, 0], 1300, 1); }

H.build = function () {
  E.setLOD(0);
  var site = S.build(), life = buildQuayLife();
  var types = { hasaka:boatType('hasaka'), launch:boatType('launch'), lamp:boatType('lamp') };
  var palms = [0, 1, 2].map(function (v) { return E.grow.palm({ x:0, y:0, z:0, s:2.3 + v * 0.3, seed:v * 2.7 + 1 }, 2.6); });
  E.setLOD(2); var palmsLo = [0, 1, 2].map(function (v) { return E.grow.palm({ x:0, y:0, z:0, s:2.3 + v * 0.3, seed:v * 2.7 + 1, lod:true }, 2.6); }); E.setLOD(0);
  var boats = placeBoats(), moored = placeMoored(boats);
  return {
    ground:buildGround(), sea:buildSea(), sky:buildSky(),
    site:site, life:life, boatTypes:types, boats:boats, moored:moored, mooredGroups:bakeMoored(boatType('hasaka', true), moored), palms:palms, palmsLo:palmsLo, palmPts:placePalms()
  };
};
})();

