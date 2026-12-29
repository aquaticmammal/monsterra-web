
// Bahr Ghazza: the street at eye level. Balconies on the flats, as the Rimal and Shati photographs show them: a slab
// and a parapet in the block's own paint, or an iron railing, with washing hung over the front, pots, a dish, a cloth
// let down against the sun. The ground floors along the roads are shops: roller shutters, painted signboards, some
// open with their crates and chairs out on the pavement and an awning over them. The empty lots between the houses are
// walled in grey block with prickly pear (sabr) grown along the wall and weeds in the sand. And on the beach by the
// cafés: families on their mats, a horse and a camel giving rides, a donkey cart, a man with a cloud of balloons.
// Built once, cut into districts (120 x 100 m), and drawn only near the eye, as streets.js and corniche.js are.
(function () {
'use strict';
var E = ENG, M = E.math, H = HISTORIC_PORT, D = window.BAHR_MAP;
var SL = window.STREETLIFE = { tris:0, spots:{ shops:[], lots:[], balc:[], far:[] } };   // spots: where things were put, for the camera tests
var DW = 120, DD = 100;
// colour key: [base, accent, material, shader seed]
var LOOK = SL.look = {
  par:[[.87,.84,.77],[.93,.90,.83],3,58], parL:[[.87,.84,.77],[.93,.90,.83],3,58], block:[[.60,.59,.56],[.70,.68,.64],3,58], cap:[[.50,.49,.47],[.58,.57,.54],3],
  ironK:[[.09,.09,.10],[.16,.16,.17],0], ironG:[[.13,.30,.24],[.20,.40,.32],0], ironW:[[.84,.84,.82],[.93,.93,.91],0],
  clR:[[.80,.20,.18],[.90,.30,.24],0], clW:[[.92,.92,.88],[.98,.98,.94],0], clB:[[.18,.36,.70],[.28,.46,.80],0],
  clY:[[.94,.76,.20],[.98,.86,.32],0], clP:[[.90,.50,.66],[.96,.62,.76],0], clG:[[.20,.56,.36],[.30,.66,.44],0],
  leaf:[[.20,.36,.14],[.34,.50,.20],0], boug:[[.70,.10,.42],[.86,.24,.56],0], pot:[[.62,.34,.22],[.74,.44,.30],3],
  dish:[[.86,.86,.84],[.95,.95,.93],7], tank:[[.07,.07,.08],[.20,.20,.21],7],
  shutS:[[.52,.53,.53],[.66,.66,.64],0,62], shutG:[[.18,.38,.30],[.26,.48,.38],0,62], shutB:[[.20,.34,.54],[.30,.44,.64],0,62], shutR:[[.52,.22,.16],[.64,.30,.22],0,62],
  dark:[[.05,.05,.05],[.09,.08,.08],0], shopIn:[[.05,.05,.05],[.09,.08,.08],0], shopInC:[[.05,.05,.05],[.09,.08,.08],0], shade:[[.29,.27,.25],[.33,.31,.29],0],
  signW:[[.94,.92,.86],[.72,.10,.10],0,63], signY:[[.95,.80,.22],[.10,.18,.40],0,63], signG:[[.12,.46,.30],[.96,.94,.88],0,63],
  signR:[[.74,.14,.12],[.97,.93,.84],0,63], signB:[[.14,.32,.64],[.97,.95,.90],0,63],
  plasW:[[.88,.88,.86],[.96,.96,.94],0], plasR:[[.76,.16,.14],[.86,.26,.20],0], plasB:[[.14,.38,.68],[.24,.50,.80],0],
  plasY:[[.92,.72,.14],[.98,.84,.28],0], plasG:[[.18,.52,.28],[.30,.64,.40],0],
  fruitO:[[.94,.50,.08],[.99,.64,.18],7], fruitR:[[.80,.12,.08],[.92,.22,.14],7], fruitG:[[.34,.56,.16],[.48,.68,.24],7],
  gas:[[.16,.30,.58],[.26,.40,.66],7],
  sabr:[[.27,.42,.27],[.42,.56,.36],0], sfruit:[[.88,.40,.12],[.97,.56,.20],0], weed:[[.50,.56,.28],[.66,.70,.38],0],
  rugR:[[.62,.10,.12],[.80,.20,.18],0], rugB:[[.12,.20,.44],[.20,.30,.56],0], rugG:[[.16,.40,.30],[.24,.50,.38],0], rugY:[[.86,.62,.22],[.94,.74,.32],0],
  goatK:[[.09,.08,.08],[.16,.14,.13],0], goatB:[[.40,.27,.17],[.52,.36,.24],0], henW:[[.92,.90,.84],[.98,.96,.92],0], henB:[[.60,.34,.16],[.70,.44,.22],0],
  melon:[[.14,.36,.14],[.26,.48,.20],7], glass:[[.28,.58,.46],[.46,.74,.60],7], brass:[[.66,.52,.24],[.80,.66,.32],7],
  shWood:[[.40,.29,.19],[.55,.41,.27],0], shTyre:[[.06,.06,.06],[.12,.12,.12],0], shMetal:[[.42,.44,.45],[.56,.58,.58],0],
  shCabB:[[.16,.34,.62],[.24,.44,.72],7], shCabR:[[.66,.14,.12],[.78,.22,.18],7], shCabG:[[.16,.46,.30],[.24,.56,.38],7], shCabY:[[.90,.70,.14],[.96,.80,.26],7]
};
// how far each look is still drawn, before LOADK: the big painted things from across the town, fruit only close to
var FAR = { par:170, parL:470, block:420, cap:300, ironK:160, ironG:160, ironW:160, clR:300, clW:300, clB:300, clY:300, clP:300, clG:300,
  shade:470, leaf:140, boug:180, pot:160, dish:160, tank:170, shutS:420, shutG:420, shutB:420, shutR:420, dark:420, shopIn:420, shopInC:420, spill:260,
  signW:420, signY:420, signG:420, signR:420, signB:420, plasW:200, plasR:200, plasB:200, plasY:200, plasG:200,
  fruitO:140, fruitR:140, fruitG:140, gas:160, sabr:220, sfruit:110, weed:170, rugR:320, rugB:320, rugG:320, rugY:320,
  melon:140, glass:120, brass:120, goatK:160, goatB:160, henW:90, henB:90, shWood:150, shTyre:140, shMetal:150, shCabB:180, shCabR:180, shCabG:180, shCabY:180 };
var SHADOW_KEYS = ['par', 'block', 'shutS', 'shutG', 'shutB', 'shutR', 'sabr'];
var CL = ['clR', 'clW', 'clB', 'clY', 'clP', 'clG', 'clW', 'clR'];
var SIGN = ['signW', 'signY', 'signG', 'signR', 'signB', 'signW'];
var SHUT = ['shutS', 'shutS', 'shutG', 'shutB', 'shutR'];
var RUG = ['rugR', 'rugB', 'rugG', 'rugY', 'rugR'];
var PLAS = ['plasR', 'plasB', 'plasY', 'plasG', 'plasW'];

// ---- what other builders have already put on the ground: a 1 m occupancy grid ----
var OCC = new Set();
function ok(ix, iz) { return (ix + 8192) * 16384 + (iz + 8192); }
function occDisc(x, z, r) { for (var i = Math.floor(x - r); i <= Math.floor(x + r); i++) for (var j = Math.floor(z - r); j <= Math.floor(z + r); j++) OCC.add(ok(i, j)); }
function occFree(x, z, r) { r = r || 0; for (var i = Math.floor(x - r); i <= Math.floor(x + r); i++) for (var j = Math.floor(z - r); j <= Math.floor(z + r); j++) if (OCC.has(ok(i, j))) return false; return true; }
// mark the ground under a mesh's triangles: only those near the ground (lowY), and not the big flat glow pools (maxSpan)
function occMesh(m, lowY, maxSpan) {
  if (!m || !m.positions || !m.indices) return;
  var p = m.positions, ix = m.indices;
  for (var t = 0; t < ix.length; t += 3) {
    var a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3;
    var y0 = Math.min(p[a + 1], p[b + 1], p[c + 1]);
    if (lowY && y0 > H.elevation(p[a + 2]) + lowY) continue;
    var x0 = Math.min(p[a], p[b], p[c]), x1 = Math.max(p[a], p[b], p[c]), z0 = Math.min(p[a + 2], p[b + 2], p[c + 2]), z1 = Math.max(p[a + 2], p[b + 2], p[c + 2]);
    if (x1 - x0 > maxSpan || z1 - z0 > maxSpan) continue;
    for (var i = Math.floor(x0); i <= Math.floor(x1); i++) for (var j = Math.floor(z0); j <= Math.floor(z1); j++) OCC.add(ok(i, j));
  }
}
// read what the other builders made while they run: the corniche's cafés and umbrellas, the poles, the lived-in
// layer's cars and plants and its own balconies (so ours never sit in the same place)
function watchUploads(obj, name, lowY, maxSpan) {
  var f = obj && obj[name]; if (!f) return;
  obj[name] = function () {
    var up = E.upload;
    E.upload = function (m) { occMesh(m, lowY, maxSpan); return up.apply(this, arguments); };
    try { return f.apply(this, arguments); } finally { E.upload = up; }
  };
}
watchUploads(window.CORNICHE, 'build', 0, 26);
watchUploads(window.STREETS, 'build', 2.5, 1.5);
var lifeBalc = {};
(function () {
  var L = H.life, f = L && L.build; if (!f) return;
  L.build = function () {
    var ab = E.addRotBox;
    E.addRotBox = function (b, cx, cy, cz, sx, sy, sz, rot, seed) {
      if (seed === 10 && sy < .2) { var k = Math.floor(cx / 4) + ',' + Math.floor(cz / 4); (lifeBalc[k] = lifeBalc[k] || []).push([cx, cy, cz]); }
      return ab.apply(this, arguments);
    };
    try { f.apply(this, arguments); } finally { E.addRotBox = ab; }
    ['lifeCar', 'lifeCarD', 'lifeTaxi', 'lifeShrub', 'lifeLeaf', 'lifeBoug', 'lifeTrunk', 'lifeSabr', 'lifeFig', 'lifeBark', 'lifeOlive', 'lifeOleander', 'lifeTamarisk', 'lifePot', 'lifeShutG', 'lifeShutB', 'lifeShutS']
      .forEach(function (k) { (L.blocks || []).forEach(function (bl) { occMesh(bl.meshes[k], 2.5, 6); }); });
  };
})();
function nearLifeBalcony(x, y, z) {
  for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) {
    var L = lifeBalc[(Math.floor(x / 4) + i) + ',' + (Math.floor(z / 4) + j)]; if (!L) continue;
    for (var k = 0; k < L.length; k++) if (Math.abs(L[k][1] - y) < 1.2 && Math.hypot(L[k][0] - x, L[k][2] - z) < 3.2) return true;
  }
  return false;
}
// the reconstructed blocks past the survey (far-city.js) are plain boxes painted through H.paint: catch each one's
// four walls as they are painted, so the towers along the coast road can be given balconies on their sea face too
var farBlocks = [];
(function () {
  var paint = H.paint;
  H.paint = function (b, from, h) {
    var v = from / 2, n = b.p.length / 3 - v;
    if (n === 16) { var q = []; for (var k = 0; k < 16; k++) q.push([b.p[(v + k) * 3], b.p[(v + k) * 3 + 1], b.p[(v + k) * 3 + 2]]); farBlocks.push({ q:q, h:h }); }
    return paint.apply(this, arguments);
  };
})();
function inRing(x, z, R) {
  var hit = false;
  for (var i = 0, j = R.length - 1; i < R.length; j = i++) { var a = R[i], c = R[j]; if ((a[1] > z) !== (c[1] > z) && x < (c[0] - a[0]) * (z - a[1]) / (c[1] - a[1]) + a[0]) hit = !hit; }
  return hit;
}

SL.build = function (TRS, palmPts, beachFace) {
  var r = M.rng(5520), D0 = {}, people = SL.people = [];
  var gCandidates=[],gDoors=[];

  (TRS && TRS.kinds || []).forEach(function (K) { for (var i = 0; i < K.all.length; i += 8) occDisc(K.all[i], K.all[i + 2], 1.1); });
  (palmPts || []).forEach(function (p) { occDisc(p[0], p[2], 1.0); });
  var inBuilding = TREES.index(D.buildings.map(function (b) { return b[1]; }));
  var inRoad = TREES.index(D.major.concat(D.minor));
  var inMajor = TREES.index(D.major);
  var inPark = TREES.index((D.parks || []).concat(D.rashidGarden || []).concat(D.apron || []));
  function nearPlace(x, z, d) { return D.places.some(function (pl) { return Math.hypot(pl.x - x, pl.z - z) < d; }); }
  function dist(x, z) {
    var cx = Math.floor(x / DW), cz = Math.floor(z / DD), k = cx + ',' + cz;
    if (!D0[k]) D0[k] = { cx:cx, cz:cz, b:{}, lo:[1e9, 1e9, 1e9], hi:[-1e9, -1e9, -1e9] };
    return D0[k];
  }
  function mb(d, n) { return d.b[n] || (d.b[n] = new E.MeshBuilder()); }
  function box(d, n, x, y, z, w, h, dp, rot, seed) { E.addRotBox(mb(d, n), x, y, z, w, h, dp, rot || 0, seed == null ? 1 : seed); }
  // a flat quad standing on the wall line: centre (x, y, z), along (ux, uz), w wide, h tall
  function vquad(d, n, x, y, z, ux, uz, w, h, uv) {
    var m = mb(d, n), hw = w / 2, hh = h / 2;
    m.quad(m.add([x - ux * hw, y - hh, z - uz * hw], [0, 0]), m.add([x + ux * hw, y - hh, z + uz * hw], [1, 0]), m.add([x + ux * hw, y + hh, z + uz * hw], [1, 1]), m.add([x - ux * hw, y + hh, z - uz * hw], [0, 1]));
  }
  function hquad(d, n, x, y, z, ux, uz, ox, oz, w, dp) {   // a flat sheet: w along (ux, uz), dp along (ox, oz)
    var m = mb(d, n), hw = w / 2, hd = dp / 2;
    m.quad(m.add([x - ux * hw - ox * hd, y, z - uz * hw - oz * hd], [0, 0]), m.add([x + ux * hw - ox * hd, y, z + uz * hw - oz * hd], [1, 0]),
      m.add([x + ux * hw + ox * hd, y, z + uz * hw + oz * hd], [1, 1]), m.add([x - ux * hw + ox * hd, y, z - uz * hw + oz * hd], [0, 1]));
  }
  function blob(d, n, x, y, z, rr, sq) {   // a low clump: an octahedron, jittered
    var m = mb(d, n), j = function () { return rr * (.75 + r() * .5); }, s = sq || .8;
    var t = m.add([x, y + j() * s, z]), bt = m.add([x, y - j() * s, z]);
    var e = [m.add([x + j(), y, z]), m.add([x, y, z + j()]), m.add([x - j(), y, z]), m.add([x, y, z - j()])];
    for (var i = 0; i < 4; i++) { m.tri(t, e[i], e[(i + 1) % 4]); m.tri(bt, e[(i + 1) % 4], e[i]); }
  }
  function clump(d, n, x, y, z, rr, sq) {   // a leafy clump: a jittered ball of 2 x 5 facets, flattened
    var m = mb(d, n), top = m.add([x + (r() - .5) * rr * .3, y + rr * sq, z + (r() - .5) * rr * .3]), bot = m.add([x, y - rr * sq * .8, z]), mid = [];
    for (var o = 0; o < 4; o++) { var a = o / 4 * 6.2832 + r() * .6, k = rr * (.8 + r() * .4); mid.push(m.add([x + Math.cos(a) * k, y + (r() - .5) * rr * .3, z + Math.sin(a) * k])); }
    for (o = 0; o < 4; o++) { var nn = (o + 1) % 4; m.tri(top, mid[o], mid[nn]); m.tri(bot, mid[nn], mid[o]); }
  }
  function cyl(d, n, x, y0, y1, z, rad, sides) { cylQ(d, n, x, y0, y1, z, rad, sides || 6); }   // built straight in, with a lid: E.tube's frames cost load time
  function orb(d, n, x, y, z, rad, sq) {   // a small low-poly ball: 4 rings of 6
    var m = mb(d, n), ids = [];
    for (var a = 0; a <= 3; a++) { var ph = -Math.PI / 2 + a / 3 * Math.PI, row = [];
      for (var o = 0; o < 6; o++) { var th = (o + (a % 2) * .5) / 6 * 6.2832; row.push(m.add([x + Math.cos(ph) * Math.cos(th) * rad, y + Math.sin(ph) * rad * (sq || 1), z + Math.cos(ph) * Math.sin(th) * rad])); }
      ids.push(row); }
    for (a = 0; a < 3; a++) for (o = 0; o < 6; o++) { var nn = (o + 1) % 6; m.quad(ids[a][o], ids[a + 1][o], ids[a + 1][nn], ids[a][nn]); }
  }

  // ================= A4: balconies and shopfronts on the surveyed flats =================
  var counts = { balconies:0, shops:0, open:0, lots:0, families:0 };
  // These lights describe the simulation only, not any named business's hours or backup equipment.
  var shopLightStats=SL.shopLightCensus={street:0,core:0,backupEligible:0,cafes:0,coreCafes:0};
  function profile(cx,cz){
    var h=Math.sin(cx*12.9898+cz*78.233)*43758.5453;
    return Math.floor((h-Math.floor(h))*32);
  }
  function shopUV(cx,cz,tag,u,v){
    var cell= Math.floor(cx/380)+6+16*(Math.floor(cz/300)+3);
    return [tag*2+.125+u*.75,cell*2+.125+v*.75];
  }
  function shopDoor(d,look,x,y,z,sw,h,dep,rot,tag,cx,cz){
    var m=mb(d,look),j=m.uv.length;box(d,look,x,y,z,sw,h,dep,rot,0);
    var base=shopUV(cx,cz,tag,0,0);for(;j<m.uv.length;j+=2){m.uv[j]=base[0]+.75*m.uv[j];m.uv[j+1]=base[1]+.75*m.uv[j+1];}
  }
  function roadOut(mx, mz, ox, oz) { for (var s = 1.5; s <= 11; s += 1.5) if (inRoad(mx + ox * s, mz + oz * s)) return s; return 0; }
  function openOut(mx, mz, ox, oz, far) { for (var s = 1.2; s <= far; s += 1.2) if (inBuilding(mx + ox * s, mz + oz * s)) return false; return true; }
  D.buildings.forEach(function (entry, i) {
    if (H.detail.customFootprints.has(entry[2])) return;
    var part = entry[1], p = part[0], nOuter = part[2][0], height = entry[0];
    var near = Math.abs(p[0]) < 645 && p[1] < 545;
    var lean = !near && i % 3 !== 0;                              // no windows drawn on this one (historic-details): its balconies stand in for them, on one wall
    var grade = H.elevation(p[1]) - .12, floors = Math.min(16, Math.max(1, Math.round(height / 3))), fh = height / floors;
    var R = []; for (var q = 0; q < nOuter; q++) R.push([p[q * 2], p[q * 2 + 1]]);
    var br = M.rng(i * 7 + 13), paint = i * 0.618034 + height * 0.071;
    var style = br(), kind = style < .14 ? 0 : style < .58 ? 1 : style < .85 ? 2 : 3;   // none, painted parapet, iron railing, low parapet with a rail
    // the parapets: half in the block's own paint, half picked out against it (white on cream and grey, sand on white)
    var hw = paint - Math.floor(paint), ppaint = br() < .5 ? paint : hw < .5 ? .80 + br() * .04 : hw < .76 ? .82 : hw < .85 ? .58 : .80;
    var iron = ['ironK', 'ironK', 'ironG', 'ironW'][Math.floor(br() * 4)], pattern = [0, 0, 0, 1, 3, 2][Math.floor(br() * 6)], phase = br() < .5 ? 0 : 1;
    // rank the walls: those over a road first, then those over open ground; two at most get balconies
    var walls = [];
    for (var a = 0; a < nOuter; a++) {
      var k = a * 2, j = (a + 1) % nOuter * 2, dx = p[j] - p[k], dz = p[j + 1] - p[k + 1], l = Math.hypot(dx, dz);
      if (l < 3.5) continue;
      var ux = dx / l, uz = dz / l, ox = uz, oz = -ux, mx = p[k] + dx / 2, mz = p[k + 1] + dz / 2;
      if (inRing(mx + ox * .3, mz + oz * .3, R)) { ox = -ox; oz = -oz; }
      if (!openOut(mx, mz, ox, oz, 4.8)) continue;                // pressed against a neighbour: nobody sees it
      var rd = roadOut(mx, mz, ox, oz), sea = oz < -.5 && mz < H.beach(mx) + 140;   // facing the sea across the beach: the face everyone sees
      walls.push({ a:a, x0:p[k], z0:p[k + 1], dx:dx, dz:dz, l:l, ux:ux, uz:uz, ox:ox, oz:oz, rd:rd, sea:sea, score:(sea ? 150 : 0) + (rd ? 100 - rd : 0) + l });
    }
    walls.sort(function (u, v) { return v.score - u.score; });
    if (!kind && walls.length && walls[0].sea) kind = 1;           // nobody faces the sea without a balcony to sit out on
    walls.forEach(function (w, wi) {
      if((entry[2]==='way_41255927' && (w.ox < -.84 || w.oz < -.84)) || ((entry[2]==='way_41254475'||entry[2]==='way_41254836') && w.oz<-.70)) return;  // photo-matched wall, not a guessed balcony or shop
      if(entry[2]==='way_280689644' && w.oz<-.52)return;
      var rot = Math.atan2(w.uz, w.ux), shop = w.rd > 0 && w.l > 5 && floors <= 12 && br() < (inMajor(w.x0 + w.dx / 2 + w.ox * w.rd, w.z0 + w.dz / 2 + w.oz * w.rd) ? .95 : .7);
      if (shop) shopfront(w, rot, grade, fh, br, paint);
      if(w.l>5 && w.x0>-305 && w.x0<371 && w.z0>205 && w.z0<470 &&
         !/^(way_41255927|way_41254475|way_41254836|way_280689644)$/.test(entry[2])){
        var gx=w.x0+w.dx/2,gz=w.z0+w.dz/2;
        if(shop){
          var gl=w.l-.6,gn=Math.max(1,Math.floor(gl/3.3));
          for(var gs=0;gs<gn;gs++){var gu=-gl/2+(gs+.5)*gl/gn;
            gDoors.push([gx+w.ux*gu+w.ox*.8,gz+w.uz*gu+w.oz*.8]);}
        }
        if(shop||wi<2){
          var er=(i*17+w.a*31)%2?1:-1,u=er*(w.l/2-.85),clr=shop?1.06:1.35;
          gCandidates.push([gx+w.ux*u+w.ox*clr,gz+w.uz*u+w.oz*clr,w.ux*er,w.uz*er,shop?'shop':'wall',i*113+w.a*13]);
        }
      }

      if (!kind || floors < 2 || (lean && wi > 0 && !w.rd && !w.sea)) return;   // every open wall of a house with windows; the bare blocks only on their best side
      var bays = Math.min(5, Math.max(1, Math.floor(w.l / 3.45))), bw = Math.min(3.1, Math.max(1.6, w.l / bays - .45));
      var pat = floors > 6 && pattern === 0 ? 2 : pattern;   // a tower: two stacks of balconies, not a whole face of them
      if (wi > 0 && !w.rd && !w.sea && pat === 0) pat = 1;                // the side walls: every other bay
      for (var bay = 0; bay < bays; bay++) {
        var on = pat === 0 || (pat === 1 && bay % 2 === phase) || (pat === 2 && (bay === 0 || bay === bays - 1)) || (pat === 3 && bay % 2 !== phase);
        if (!on || (bays > 2 && floors > 9 && pat !== 2 && bay % 2)) continue;
        var t = (bay + .5) / bays, wx = w.x0 + w.dx * t, wz = w.z0 + w.dz * t;
        for (var f = shop ? 2 : 1; f < floors; f++) {
          var fy = grade + .07 + f * fh;
          if (nearLifeBalcony(wx + w.ox * .55, fy, wz + w.oz * .55)) continue;
          balcony(wx, fy, wz, w, rot, bw, kind, iron, br, ppaint, f === floors - 1, fh);
        }
      }
    });
  });
  function balcony(wx, fy, wz, w, rot, bw, kind, iron, br, paint, top, fh) {
    var d = dist(wx, wz), dep = 1.05 + br() * .3, ox = w.ox, oz = w.oz, ux = w.ux, uz = w.uz;
    var rh = Math.min(2.75, fh - .22);   // the recess behind: the wall in the balcony's shade, the window still showing in it
    vquad(d, 'shade', wx + ox * .04, fy + .05 + rh / 2, wz + oz * .04, ux, uz, bw - .08, rh);
    var cx = wx + ox * dep / 2, cz = wz + oz * dep / 2, fx = wx + ox * (dep - .06), fz = wz + oz * (dep - .06);
    var pm = mb(d, 'par'), v0 = pm.uv.length;
    var ph = kind === 1 ? .95 + br() * .2 : kind === 3 ? .5 : 0, ex = wx + ox * dep, ez = wz + oz * dep;
    // single sheets, seen from both sides (nothing is back-face culled here): the floor, the slab's edge and the parapet's
    // face as one, its top, its two ends
    hquad(d, 'par', cx, fy + .05, cz, ux, uz, ox, oz, bw, dep);
    vquad(d, 'par', ex, (fy - .13 + fy + .05 + ph) / 2, ez, ux, uz, bw, ph + .18);
    if (ph) {
      hquad(d, 'par', ex - ox * .06, fy + .05 + ph, ez - oz * .06, ux, uz, ox, oz, bw, .12);
      [-1, 1].forEach(function (s) { vquad(d, 'par', cx + ux * s * bw / 2, fy - .04 + ph / 2, cz + uz * s * bw / 2, ox, oz, dep, ph + .18); });
    }
    H.paint(pm, v0, paint);
    var lm = mb(d, 'parL'), l0 = lm.uv.length;   // from further off: the face alone
    vquad(d, 'parL', ex, (fy - .13 + fy + .05 + ph) / 2, ez, ux, uz, bw, ph + .18); H.paint(lm, l0, paint);
    var railY = fy + 1.02;
    if (kind >= 2) {   // the iron: a top rail round three sides and bars as thin plates
      var fx2 = wx + ox * (dep - .03), fz2 = wz + oz * (dep - .03);
      vquad(d, iron, fx2, railY, fz2, ux, uz, bw, .07);
      [-1, 1].forEach(function (s) { vquad(d, iron, cx + ux * s * (bw / 2 - .03), railY, cz + uz * s * (bw / 2 - .03), ox, oz, dep, .06); });
      var y0 = kind === 3 ? fy + .55 : fy + .05, bh = railY - y0;
      for (var u = -bw / 2 + .2; u < bw / 2 - .05; u += .58) vquad(d, iron, fx2 + ux * u, y0 + bh / 2, fz2 + uz * u, ux, uz, .035, bh);
    }
    counts.balconies++; if (Math.hypot(wx - 60, wz - 300) < 160) SL.spots.balc.push([Math.round(wx), Math.round(fy), Math.round(wz), kind, Math.round(Math.atan2(ox, oz) * 100) / 100]);
    var pick = br(), py = ph ? fy + .05 + ph : railY;   // the top of the front, where things hang
    var hx = wx + ox * (dep + .03), hz = wz + oz * (dep + .03);
    if (pick < .38) {   // washing over the front: sheets, shirts, a rug, in a run of colours
      var n = 3 + Math.floor(br() * 4), span = bw - .3, u0 = -span / 2;
      for (var c = 0; c < n; c++) {
        var cw = span / n * (.7 + br() * .25), ch = .45 + br() * .55, uc = u0 + (c + .5) * span / n;
        vquad(d, CL[Math.floor(br() * CL.length)], hx + ux * uc, py - ch / 2 + .04, hz + uz * uc, ux, uz, cw, ch);
      }
    } else if (pick < .58) {   // plants: pots along the top of the parapet, green spilling down the front
      var np = 2 + Math.floor(br() * 2);
      for (var c2 = 0; c2 < np; c2++) {
        var uu = -bw / 2 + .3 + (c2 + .5) * (bw - .6) / np, px = fx + ux * uu, pz = fz + uz * uu;
        clump(d, 'leaf', px, py + .28, pz, .3 + br() * .12, .75);
        if (br() < .35) clump(d, br() < .5 ? 'boug' : 'leaf', hx + ux * uu, py - .3, hz + uz * uu, .26, 1.1);   // trailing over the front
      }
    } else if (pick < .70) {   // a dish on an arm off the side wall, looking up and out
      var s = br() < .5 ? -1 : 1, dx0 = cx + ux * s * (bw / 2 - .25) + ox * .2, dz0 = cz + uz * s * (bw / 2 - .25) + oz * .2;
      dishAt(d, dx0, fy + 1.45, dz0, ox, oz);
    } else if (pick < .80) {   // a cloth let down from the slab above against the afternoon sun
      if (!top) vquad(d, CL[Math.floor(br() * 6)], hx + ux * (br() - .5) * bw * .3, fy + 1.05 + (2.0 - .9) / 2 + .2, hz + uz * (br() - .5) * bw * .3, ux, uz, bw * (.5 + br() * .35), 1.7);
    } else if (pick < .86 && ph) {   // a water tank kept on the balcony
      cyl(d, 'tank', cx, fy + .05, fy + 1.0, cz, .42, 7);
    }
  }
  function dishAt(d, x, y, z, ox, oz) {
    var m = mb(d, 'dish'), N = 8, R0 = .42, ax = ox * .6, ay = .55, az = oz * .6, al = Math.hypot(ax, ay, az); ax /= al; ay /= al; az /= al;
    // two axes across the dish's face
    var e1 = [-az, 0, ax], l1 = Math.hypot(e1[0], e1[2]) || 1; e1 = [e1[0] / l1, 0, e1[2] / l1];
    var e2 = [ay * e1[2] - az * 0, az * e1[0] - ax * e1[2], ax * 0 - ay * e1[0]];
    var c = m.add([x - ax * .12, y - ay * .12, z - az * .12]), rim = [];
    for (var k = 0; k < N; k++) { var a = k / N * 6.2832, cc = Math.cos(a) * R0, ss = Math.sin(a) * R0; rim.push(m.add([x + e1[0] * cc + e2[0] * ss, y + e1[1] * cc + e2[1] * ss, z + e1[2] * cc + e2[2] * ss])); }
    for (k = 0; k < N; k++) m.tri(c, rim[k], rim[(k + 1) % N]);
    box(d, 'ironK', x - ox * .2, y - .1, z - oz * .2, .05, .05, .5, Math.atan2(-ox, oz));
  }
  // ---- a run of shops along the ground floor of a wall over the road ----
  function shopfront(w, rot, grade, fh, br, paint) {
    var ox = w.ox, oz = w.oz, ux = w.ux, uz = w.uz, L = w.l - .6, n = Math.max(1, Math.floor(L / 3.3)), sw = L / n;
    var mx = w.x0 + w.dx / 2, mz = w.z0 + w.dz / 2, d = dist(mx, mz), g0 = grade + .07, topY = g0 + Math.min(3.05, fh - .05);
    SL.spots.shops.push([Math.round(mx), Math.round(mz), Math.round(Math.atan2(ox, oz) * 100) / 100, n]);
    var pm = mb(d, 'par'), v0 = pm.uv.length;
    box(d, 'par', mx + ox * .08, (g0 - .3 + topY) / 2, mz + oz * .08, w.l, topY - g0 + .3, .16, rot);   // the shopfront's face, over the ground-floor windows
    for (var s = 0; s <= n; s++) { var u = -L / 2 + s * sw, px = mx + ux * u, pz = mz + uz * u; box(d, 'par', px + ox * .2, (g0 + topY) / 2, pz + oz * .2, .34, topY - g0, .26, rot); }
    var gp = paint + .37 * Math.floor(br() * 3), lm = mb(d, 'parL'), l0 = lm.uv.length;
    H.paint(pm, v0, gp);   // the ground floor often painted apart from the rest
    box(d, 'parL', mx + ox * .08, (g0 - .3 + topY) / 2, mz + oz * .08, w.l, topY - g0 + .3, .16, rot); H.paint(lm, l0, gp);
    for (s = 0; s < n; s++) {
      var uc = -L / 2 + (s + .5) * sw, cx = mx + ux * uc, cz = mz + uz * uc, w2 = sw - .38, st = br();
      var shut = SHUT[Math.floor(br() * SHUT.length)], hy = topY - .62;   // the roller box under the sign
      box(d, shut, cx + ox * .24, hy, cz + oz * .24, w2 + .1, .3, .3, rot);
      if (st < .42) {   // shut: the shutter right down
        box(d, shut, cx + ox * .2, (g0 + hy - .15) / 2, cz + oz * .2, w2, hy - .15 - g0, .05, rot);
      } else if (st < .56) {   // half up: a dark gap under it
        var mid = g0 + 1.25;
        box(d, shut, cx + ox * .2, (mid + hy - .15) / 2, cz + oz * .2, w2, hy - .15 - mid, .05, rot);
        shopDoor(d,inside(cx,cz),cx+ox*.19,(g0 + mid) / 2,cz+oz*.19,w2,mid - g0,.04,rot,profile(cx,cz),cx,cz);
        spill(d, cx, cz, g0, w, w2, 2.0);
      } else {   // open: the dark shop, the goods out on the pavement, an awning over some
        shopDoor(d,inside(cx,cz),cx+ox*.19,(g0 + hy - .15) / 2,cz+oz*.19,w2,hy - .15 - g0,.04,rot,profile(cx,cz),cx,cz);
        spill(d, cx, cz, g0, w, w2, 3.6);
        goods(d, cx, cz, g0, w, rot, w2, br);
        if (br() < .45) awning(d, cx, cz, hy - .05, w, w2, br);
        counts.open++;
      }
      // the signboard: painted, with the shop's name across it
      box(d, SIGN[Math.floor(br() * SIGN.length)], cx + ox * .3, topY - .22, cz + oz * .3, sw - .12, .5, .07, rot, 2 + Math.floor(br() * 40));
      counts.shops++;
      // the shopkeeper in his doorway, or a customer at the counter
      if (st >= .42 && br() < .3) { var dq = [cx + ox * .75, cz + oz * .75]; if (!inRoad(dq[0], dq[1], .2) && occFree(dq[0], dq[1], .2)) people.push({ mode:'stand', x:dq[0], y:g0, z:dq[1], yaw:Math.atan2(ox, oz) + (br() - .5) * 1.2, pose:br() < .5 ? 'rest' : 'hold', kind:br() < .75 ? 1 : 0, street:1 }); }
    }
    // people going by along the shops: up the pavement and back, keeping to their right
    for (var wI = 0; wI < (L > 14 ? 2 : 1); wI++) {
      if (br() > .6) continue;
      var off = Math.max(1.0, Math.min(2.2, w.rd - .8)) + br() * .3, wa = [mx - ux * (L / 2 - .4) + ox * off, mz - uz * (L / 2 - .4) + oz * off], wb = [mx + ux * (L / 2 - .4) + ox * off, mz + uz * (L / 2 - .4) + oz * off];
      if (inBuilding(wa[0], wa[1]) || inBuilding(wb[0], wb[1])) continue;
      people.push({ mode:'walk', x:wa[0], z:wa[1], x1:wb[0], z1:wb[1], y:g0 - .02, ox:ox, oz:oz, sp:1.0 + br() * .45, ph:br() * 200, kind:br() < .6 ? 1 : (br() < .7 ? 0 : 3), street:1 });
    }
  }
  // after dark an open shop is a lit box: most under a warm bulb, some under the cold white of a strip light (by place, not
  // by the shared random, so nothing else on the street moves); its light falls out across the pavement in a pool
  function inside(cx, cz) { var h = Math.sin(cx * 12.9898 + cz * 78.233) * 43758.5453; return h - Math.floor(h) < .3 ? 'shopInC' : 'shopIn'; }
  function spill(d, cx, cz, g0, w, w2, reach) {
    var m=mb(d,'spill'), tag=profile(cx,cz), cafe=!!w.kiosk;
    var v0=.22,v1=cafe?reach:Math.min(reach+.7,Math.max(1.15,w.rd+.30)),nearW=w2*.54,farW=nearW+v1*.41;
    function at(u,v,s,t){var x=cx+w.ux*u+w.ox*v,z=cz+w.uz*u+w.oz*v;
      // Current terrain slopes gently inland; its cheap elevation function prevents floating patches.
      return m.add([x,cafe?g0+.014:H.elevation(z)+.058,z],shopUV(cx,cz,tag,s,t));}
    m.quad(at(-nearW,v0,0,0),at(nearW,v0,1,0),at(farW,v1,1,1),at(-farW,v1,0,1));
    var core=Math.abs(cx)<=300&&cz>=180&&cz<=530;
    if(cafe){shopLightStats.cafes++;if(core)shopLightStats.coreCafes++;}else{shopLightStats.street++;if(core)shopLightStats.core++;}
    if(tag%4===0)shopLightStats.backupEligible++;
  }
  function awning(d, cx, cz, y, w, w2, br) {
    var a = CL[Math.floor(br() * 6)], b2 = br() < .6 ? 'clW' : CL[Math.floor(br() * 6)], ox = w.ox, oz = w.oz, ux = w.ux, uz = w.uz, out = 1.3, drop = .45, n = 5;
    for (var k = 0; k < n; k++) {   // stripes: each a sloped quad from the wall out over the pavement
      var m = mb(d, k % 2 ? b2 : a), u0 = -w2 / 2 + k * w2 / n, u1 = u0 + w2 / n;
      m.quad(m.add([cx + ux * u0 + ox * .3, y, cz + uz * u0 + oz * .3]), m.add([cx + ux * u1 + ox * .3, y, cz + uz * u1 + oz * .3]),
        m.add([cx + ux * u1 + ox * out, y - drop, cz + uz * u1 + oz * out]), m.add([cx + ux * u0 + ox * out, y - drop, cz + uz * u0 + oz * out]));
      vquad(d, k % 2 ? b2 : a, cx + ux * (u0 + u1) / 2 + ox * out, y - drop - .12, cz + uz * (u0 + u1) / 2 + oz * out, ux, uz, w2 / n, .24);   // the valance
    }
  }
  function goods(d, cx, cz, g0, w, rot, w2, br) {
    var ox = w.ox, oz = w.oz, ux = w.ux, uz = w.uz, kind = br();
    function at(u, v) { return [cx + ux * u + ox * v, cz + uz * u + oz * v]; }
    function clear(u, v, rr) { var q = at(u, v); return !inRoad(q[0], q[1], .3) && !inBuilding(q[0], q[1]) && occFree(q[0], q[1], rr || .3); }
    if (kind < .4) {   // a greengrocer: crates on a trestle, heaped with oranges, tomatoes, greens
      if (!clear(0, .9, .6)) return;
      var q = at(0, .85); box(d, 'plasW', q[0], g0 + .35, q[1], w2 * .8, .7, .8, rot);
      for (var c = 0; c < 3; c++) {
        var u = (c - 1) * w2 * .27, cr = at(u, .85), fr = ['fruitO', 'fruitR', 'fruitG', 'fruitO'][Math.floor(br() * 4)];
        box(d, br() < .5 ? 'plasG' : 'plasB', cr[0], g0 + .82, cr[1], w2 * .25, .24, .62, rot);
        blob(d, fr, cr[0], g0 + .95, cr[1], w2 * .11, .5);   // the heap
      }
      occDisc(q[0], q[1], .8);
    } else if (kind < .62) {   // plastic chairs stacked high, buckets, a bowl
      for (var s = 0; s < 2; s++) {
        var u2 = (s - .5) * w2 * .55; if (!clear(u2, .7)) continue;
        var p2 = at(u2, .7), col = PLAS[Math.floor(br() * PLAS.length)], hgt = .9 + br() * .7;
        box(d, col, p2[0], g0 + hgt / 2, p2[1], .5, hgt, .5, rot); box(d, col, p2[0] - ox * .2, g0 + hgt + .2, p2[1] - oz * .2, .48, .42, .06, rot);
        occDisc(p2[0], p2[1], .5);
      }
    } else if (kind < .78) {   // gas bottles in a row
      for (var g = 0; g < 4; g++) { var u3 = (g - 1.5) * .45; if (!clear(u3, .6, .2)) continue; var p3 = at(u3, .6); cyl(d, 'gas', p3[0], g0, g0 + .85, p3[1], .16, 6); }
    } else if (kind < .9) {   // a drinks fridge by the door
      if (!clear(w2 * .3, .55, .4)) return;
      var p4 = at(w2 * .3, .55); box(d, 'plasW', p4[0], g0 + .9, p4[1], .7, 1.8, .7, rot); box(d, 'plasR', p4[0], g0 + 1.72, p4[1], .72, .22, .72, rot); occDisc(p4[0], p4[1], .5);
    } else {   // the shopkeeper's chair and a little table, where he sits out the afternoon
      if (!clear(-w2 * .25, 1.0, .5)) return;
      var p5 = at(-w2 * .25, 1.0); box(d, 'plasW', p5[0], g0 + .44, p5[1], .44, .05, .44, rot); box(d, 'plasW', p5[0], g0 + .21, p5[1], .40, .42, .40, rot);
      box(d, 'plasW', p5[0] - ox * .22, g0 + .7, p5[1] - oz * .22, .44, .46, .05, rot);
      var p6 = at(-w2 * .25 + .7, 1.0); box(d, 'plasW', p6[0], g0 + .25, p6[1], .4, .5, .4, rot);
      people.push({ mode:'sit', x:p5[0], y:g0 + .05, z:p5[1], yaw:Math.atan2(ox, oz), pose:br() < .5 ? 'lap' : 'hold', kind:1, sit:.12 });
      occDisc(p5[0], p5[1], .8);
    }
  }

  // the coast-road towers past the survey: stacks of balconies up their sea face
  var fr = M.rng(4404);
  farBlocks.forEach(function (fb, i) {
    var q = fb.q, xs = q.map(function (p) { return p[0]; }), zs = q.map(function (p) { return p[2]; }), ys = q.map(function (p) { return p[1]; });
    var cx = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2, cz = (Math.min.apply(null, zs) + Math.max.apply(null, zs)) / 2;
    if (cx > 1150 || inBuilding(cx, cz) || cz > H.beach(cx) + 330) return;   // the camp, the surveyed town, and inland
    var top = Math.max.apply(null, ys), grade = H.elevation(cz) - .12, floors = Math.round((top - grade - .6) / 3);
    if (floors < 3) return;
    for (var k = 0; k < 4; k++) {   // each wall quad: corners 0 (top) and 3 (top) of its four
      var a = q[k * 4], c = q[k * 4 + 3], dx = c[0] - a[0], dz = c[2] - a[2], l = Math.hypot(dx, dz); if (l < 6) continue;
      var ux = dx / l, uz = dz / l, ox = uz, oz = -ux;
      if (Math.hypot(a[0] + dx / 2 + ox - cx, a[2] + dz / 2 + oz - cz) < Math.hypot(a[0] + dx / 2 - ox - cx, a[2] + dz / 2 - oz - cz)) { ox = -ox; oz = -oz; }
      if (oz > -.6) continue;                                        // the sea face only
      var w = { x0:a[0], z0:a[2], dx:dx, dz:dz, l:l, ux:ux, uz:uz, ox:ox, oz:oz }, rot = Math.atan2(uz, ux);
      var kind = fr() < .6 ? 1 : fr() < .6 ? 2 : 3, iron = ['ironK', 'ironG', 'ironW'][Math.floor(fr() * 3)], hw = fb.h - Math.floor(fb.h);
      var pp = fr() < .5 ? fb.h : hw < .5 ? .81 : .6, cols = 2 + Math.floor(fr() * 2);
      // the shader paints these blocks' windows every 3.3 m along x: hang the balconies under some of those columns
      var n0 = Math.ceil((Math.min(a[0], c[0]) + 1.4) / 3.3 - .5), n1 = Math.floor((Math.max(a[0], c[0]) - 1.4) / 3.3 - .5), nc = n1 - n0 + 1;
      if (nc < 1) continue;
      for (var cI = 0; cI < nc; cI++) {
        if (!(nc <= cols || cI === 0 || cI === nc - 1 || (cI % 2 === 0 && cols > 2))) continue;
        var bx = (n0 + cI + .5) * 3.3, t = (bx - a[0]) / (dx || 1e-6), bz = a[2] + dz * t;
        if (cI === 0) SL.spots.far.push([Math.round(bx), Math.round(bz), floors]);
        for (var f = 1; f < floors; f++) balcony(bx, 1.7 + f * 3 - .05 + (grade + .12 - 1.7), bz, w, rot, 2.4, kind, iron, fr, pp, f === floors - 1, 3);
      }
    }
  });

  // ================= empty lots: block walls, prickly pear, weeds =================
  function sabrPad(d, x, y, z, w, h, yaw, tilt) {
    var m = mb(d, 'sabr'), c = Math.cos(yaw), s = Math.sin(yaw), th = .045, f = [], k = [];
    for (var i = 0; i < 6; i++) {
      var a = i / 6 * 6.2832, u = Math.sin(a) * w / 2, v = (1 - Math.cos(a)) * h / 2, lean = v * Math.sin(tilt);
      var px = x + c * (u + lean), pz = z + s * (u + lean), py = y + v * Math.cos(tilt);
      f.push(m.add([px - s * th, py, pz + c * th])); k.push(m.add([px + s * th, py, pz - c * th]));
    }
    for (i = 1; i < 5; i++) { m.tri(f[0], f[i], f[i + 1]); m.tri(k[0], k[i + 1], k[i]); }
    return [x + c * h * Math.sin(tilt), y + h * Math.cos(tilt), z + s * h * Math.sin(tilt)];
  }
  function sabr(d, x, y, z, size) {
    var tiers = [[x, y, z]];
    for (var t = 0; t < 3; t++) {
      var next = [];
      tiers.forEach(function (p) {
        var n = t === 0 ? 3 + Math.floor(r() * 2) : 1;
        for (var q = 0; q < n; q++) {
          var w = (.36 + r() * .12) * size, h = (.46 + r() * .12) * size, yaw = r() * Math.PI, tilt = (r() - .5) * (t === 0 ? .8 : 1.2);
          var tip = sabrPad(d, p[0] + (t ? 0 : (r() - .5) * .5 * size), p[1] - (t ? h * .12 : 0), p[2] + (t ? 0 : (r() - .5) * .5 * size), w, h, yaw, tilt);
          if (t && r() < .3) blob(d, 'sfruit', tip[0], tip[1] + .03, tip[2], .06 * size, 1.2);   // the fruit along the pad's top edge
          if ((t < 1 && r() < .8) || (t < 2 && r() < .4)) next.push(tip);
        }
      });
      tiers = next; if (!tiers.length) break;
    }
  }
  function tuft(d, x, y, z) {   // a clump of dry grass: thin blades fanned out, both faces their own so they light apart
    var m = mb(d, 'weed'), n = 4 + Math.floor(r() * 3), h = .3 + r() * .35;
    for (var k = 0; k < n; k++) {
      var a = r() * 6.283, lean = .3 + r() * .5, hh = h * (.6 + r() * .5), tx = x + Math.cos(a) * hh * lean, tz = z + Math.sin(a) * hh * lean, wx = -Math.sin(a) * .04, wz = Math.cos(a) * .04;
      m.tri(m.add([x - wx, y, z - wz]), m.add([x + wx, y, z + wz]), m.add([tx, y + hh, tz])); m.tri(m.add([x + wx, y, z + wz]), m.add([x - wx, y, z - wz]), m.add([tx, y + hh, tz]));
    }
  }
  function ground(x, z) { var g = H.groundY(x, z); return (g > 0 ? Math.min(g, H.elevation(z)) : H.elevation(z)) - .04; }
  // a lot is a square of open sand among the houses: nothing built on it, no road over it, no tree or car in it
  r = M.rng(6601);   // each part on its own stream, so a change to one leaves the others where they were
  var LOT = 13, ANG = 4 * Math.PI / 180, GOAT = goatMesh(), HEN = henMesh(); SL.sandLots = [];
  for (var gx = -900; gx < 1250; gx += LOT + 1) for (var gz = 120; gz < 1000; gz += LOT + 1) {
    var lx = gx + (r() - .5) * 3, lz = gz + (r() - .5) * 3, half = LOT / 2 - .5;
    if (H.groundY(lx, lz) < 1 || lz < H.beach(lx) + 40 || nearPlace(lx, lz, 34) || inPark(lx, lz, 2)) continue;
    var free = true, ca = Math.cos(ANG), sa = Math.sin(ANG);
    for (var a1 = -1; a1 <= 1 && free; a1 += .5) for (var b1 = -1; b1 <= 1 && free; b1 += .5) {
      var sx = lx + (a1 * ca - b1 * sa) * half, sz = lz + (a1 * sa + b1 * ca) * half;
      if (inBuilding(sx, sz, 1.0) || inRoad(sx, sz, 1.2) || inPark(sx, sz, .5) || H.groundY(sx, sz) < 1) free = false;
    }
    if (!free) continue;
    var houses = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(function (o) { return inBuilding(lx + o[0] * (half + 7), lz + o[1] * (half + 7)); }).length;
    if (houses < 1 || r() < .12) continue;                         // by the houses, not out in the open
    if (SL.spots.lots.some(function (q) { return Math.hypot(q[0] - lx, q[1] - lz) < 42; })) continue;   // one here and there, not a field of them
    lot(lx, lz, half, ANG + (r() - .5) * .06);
  }
  function lot(lx, lz, half, ang) {
    var d = dist(lx, lz), ca = Math.cos(ang), sa = Math.sin(ang), wallH = 1.1 + r() * .8, gate = Math.floor(r() * 4), painted = r() < .3;
    counts.lots++; SL.spots.lots.push([Math.round(lx), Math.round(lz)]);
    var pv0 = painted ? mb(d, 'par').uv.length : 0, pl0 = painted ? mb(d, 'parL').uv.length : 0;
    function P(u, v) { return [lx + u * ca - v * sa, lz + u * sa + v * ca]; }
    // the four sides; the side nearest a road gets the gate
    var best = 1e9; [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(function (o, k) { var q = P(o[0] * (half + 4), o[1] * (half + 4)); if (inRoad(q[0], q[1], 2) && k < best) { best = k; } });
    if (best < 4) gate = best;
    // Existing yard corners only, not the open middle or the gate.
    var gg=(gate+2)%4,ge=[[0,-1],[1,0],[0,1],[-1,0]][gg],ga=[-ge[1],ge[0]];
    var gCorner=P(ge[0]*(half+1.1)+ga[0]*half*.61,ge[1]*(half+1.1)+ga[1]*half*.61);
    gCandidates.push([gCorner[0],gCorner[1],ga[0]*ca-ga[1]*sa,ga[0]*sa+ga[1]*ca,'yard',Math.abs(Math.round(lx*17+lz*7))]);

    var sides = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    sides.forEach(function (o, k) {
      if (k !== gate && r() < .12) return;                          // one side left open, or fallen in long ago and taken away
      var along = [-o[1], o[0]], segs = Math.max(2, Math.round(half * 2 / 4.0)), seg = half * 2 / segs;
      for (var s = 0; s < segs; s++) {
        var u0 = -half + s * seg, um = u0 + seg / 2;
        if (k === gate && Math.abs(um) < 1.7) {   // the gate: two block posts and a sheet-metal door, painted
          if (Math.abs(um) < 1.4) continue;
        }
        var cx = o[0] * half + along[0] * um, cz = o[1] * half + along[1] * um, q = P(cx, cz), h = wallH * (r() < .15 ? .6 + r() * .3 : 1);
        if (inRoad(q[0], q[1], .3) || inBuilding(q[0], q[1], .2) || !occFree(q[0], q[1], 0)) continue;
        var y = ground(q[0], q[1]), rot = ang + Math.atan2(along[1], along[0]);
        box(d, painted ? 'par' : 'block', q[0], y + h / 2 - .2, q[1], seg + .02, h + .4, .2, rot);
        if (painted) box(d, 'parL', q[0], y + h / 2 - .2, q[1], seg + .02, h + .4, .2, rot);
        box(d, 'cap', q[0], y + h + .03, q[1], seg + .04, .07, .26, rot);
        if (!painted && h > 1.2 && r() < .3) {   // a painted panel on the street face: a white ground in a coloured frame, a line of lettering
          var nx = o[0] * ca - o[1] * sa, nz = o[0] * sa + o[1] * ca, ux = Math.cos(rot), uz = Math.sin(rot), pw = seg * (.6 + r() * .25), phh = h * (.55 + r() * .2), pyy = y + h * .52;
          vquad(d, ['clG', 'clB', 'clR', 'clG'][Math.floor(r() * 4)], q[0] + nx * .105, pyy, q[1] + nz * .105, ux, uz, pw, phh);
          vquad(d, r() < .6 ? 'clW' : 'clY', q[0] + nx * .115, pyy, q[1] + nz * .115, ux, uz, pw - .18, phh - .18);
          var nl = 2 + Math.floor(r() * 2), inkA = ['clR', 'clG', 'dark', 'clB'][Math.floor(r() * 4)], inkB = ['clR', 'clG', 'dark', 'clB'][Math.floor(r() * 4)];
          for (var ln = 0; ln < nl; ln++) { var lw = (pw - .45) * (.55 + r() * .45), ly = pyy + (phh - .3) * (.5 - (ln + .5) / nl);
            vquad(d, ln ? inkB : inkA, q[0] + nx * .13 + ux * (r() - .5) * (pw - .4 - lw), ly, q[1] + nz * .13 + uz * (r() - .5) * (pw - .4 - lw), ux, uz, lw, Math.min(.16, (phh - .3) / nl * .55)); }
        } else if (!painted && r() < .25) {   // a painted band along the foot of the wall, the house colours carried round the lot
          var nx2 = o[0] * ca - o[1] * sa, nz2 = o[0] * sa + o[1] * ca;
          vquad(d, ['clB', 'clG', 'clY', 'clR'][Math.floor(r() * 4)], q[0] + nx2 * .105, y + .35, q[1] + nz2 * .105, Math.cos(rot), Math.sin(rot), seg, .7);
        }
      }
      if (k === gate) {
        [-1.5, 1.5].forEach(function (um) { var q = P(o[0] * half + along[0] * um, o[1] * half + along[1] * um), y = ground(q[0], q[1]); box(d, 'block', q[0], y + (wallH + .3) / 2 - .2, q[1], .4, wallH + .7, .4, 0); });
        var gq = P(o[0] * half + along[0] * -.7, o[1] * half + along[1] * -.7), gy = ground(gq[0], gq[1]);
        box(d, ['shutG', 'shutB', 'shutR'][Math.floor(r() * 3)], gq[0], gy + wallH / 2, gq[1], 1.4, wallH, .04, ang + Math.atan2(along[1], along[0]));
      }
    });
    if (painted) { H.paint(mb(d, 'par'), pv0, lx * .013 + lz * .029); H.paint(mb(d, 'parL'), pl0, lx * .013 + lz * .029); }
    // the prickly pear: a hedge along one or two sides, a little in from the wall
    var hedges = 1 + (r() < .45 ? 1 : 0), first = Math.floor(r() * 4);
    for (var hI = 0; hI < hedges; hI++) {
      var o = sides[(first + hI * 2) % 4], along = [-o[1], o[0]], len = half * 2 * (.5 + r() * .45), start = -half + .8 + r() * (half * 2 - 1.6 - len);
      for (var u = start; u < start + len; u += 1.0 + r() * .3) {
        var q = P(o[0] * (half - .9) + along[0] * u, o[1] * (half - .9) + along[1] * u);
        if (!occFree(q[0], q[1], .3)) continue;
        sabr(d, q[0], ground(q[0], q[1]), q[1], 1.4 + r() * .7); occDisc(q[0], q[1], .5);
      }
    }
    // weeds in the sand, and a few blocks stacked by the wall for the house that will be built here one day
    for (var w = 0; w < 9; w++) { var wq = P((r() - .5) * half * 1.8, (r() - .5) * half * 1.8); if (occFree(wq[0], wq[1], 0)) tuft(d, wq[0], ground(wq[0], wq[1]), wq[1]); }
    if (r() < .35) { var bq = P((r() - .5) * half, (r() - .5) * half), by = ground(bq[0], bq[1]);
      for (var bx = 0; bx < 3; bx++) for (var byy = 0; byy < 2 + Math.floor(r() * 2); byy++) box(d, 'block', bq[0] + (bx - 1) * .42 * ca, by + .1 + byy * .2, bq[1] + (bx - 1) * .42 * sa, .4, .2, .2, ang); }
    lotLife(d, P, half, ang);
    SL.sandLots.push([lx, lz, half + .3, ang]);
    occDisc(lx, lz, half);
  }
  // what a family keeps on its lot: chairs in the wall's shade under a sheet on poles, hens and a coop, a goat or two
  // tethered, the black water tank up on blocks
  function put(d, n, mesh, x, y, z, yaw, sc) {
    var m = mb(d, n), c = Math.cos(yaw), s = Math.sin(yaw), P = mesh.positions, base = m.p.length / 3; sc = sc || 1;
    for (var i = 0; i < P.length; i += 3) m.add([x + (c * P[i] + s * P[i + 2]) * sc, y + P[i + 1] * sc, z + (-s * P[i] + c * P[i + 2]) * sc]);
    for (i = 0; i < mesh.indices.length; i += 3) m.tri(base + mesh.indices[i], base + mesh.indices[i + 1], base + mesh.indices[i + 2]);
  }
  function chair(d, n, x, y, z, yaw) {
    var c = Math.cos(yaw), s = Math.sin(yaw);
    box(d, n, x, y + .44, z, .46, .05, .46, -yaw);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { var u = q[0] * .19, v = q[1] * .19; box(d, n, x + c * u + s * v, y + .22, z - s * u + c * v, .045, .44, .045, -yaw); });
    box(d, n, x - s * .21, y + .72, z - c * .21, .46, .5, .05, -yaw);
  }
  function lotLife(d, P, half, ang) {
    function spot(u, v, rr) { var q = P(u, v); return occFree(q[0], q[1], rr) ? q : null; }
    if (r() < .6) {   // the sitting place: two to four plastic chairs facing in from a wall, a low table, a sheet over on poles
      var side = Math.floor(r() * 4), o = [[0, -1], [1, 0], [0, 1], [-1, 0]][side], al = [-o[1], o[0]], at = (r() - .5) * half * .8, n = 2 + Math.floor(r() * 3);
      var col = r() < .6 ? 'plasW' : PLAS[Math.floor(r() * PLAS.length)], yaw0 = Math.atan2(-o[0] * Math.cos(ang) + o[1] * Math.sin(ang), -o[0] * Math.sin(ang) - o[1] * Math.cos(ang));
      var cq = spot(o[0] * (half - 2.2) + al[0] * at, o[1] * (half - 2.2) + al[1] * at, 1.2);
      if (cq) {
        var gy = ground(cq[0], cq[1]);
        for (var k = 0; k < n; k++) { var u = (k - (n - 1) / 2) * .75, q = P(o[0] * (half - 2.2) + al[0] * (at + u), o[1] * (half - 2.2) + al[1] * (at + u)); chair(d, col, q[0], gy, q[1], yaw0 + (r() - .5) * .5); }
        var tq = P(o[0] * (half - 3.2) + al[0] * at, o[1] * (half - 3.2) + al[1] * at); box(d, 'plasW', tq[0], gy + .3, tq[1], .6, .05, .6, ang); box(d, 'plasW', tq[0], gy + .14, tq[1], .5, .28, .5, ang);
        if (r() < .7) {   // the sheet: a tarp or a cloth tied to four poles, sloping off the wall
          var cl = CL[Math.floor(r() * CL.length)], w2 = n * .75 + 1.4;
          [[-1, .6], [1, .6], [-1, 3.6], [1, 3.6]].forEach(function (pp) { var q2 = P(o[0] * (half - pp[1]) + al[0] * (at + pp[0] * w2 / 2), o[1] * (half - pp[1]) + al[1] * (at + pp[0] * w2 / 2));
            box(d, 'cap', q2[0], gy + (pp[1] < 1 ? 1.25 : 1.05), q2[1], .07, pp[1] < 1 ? 2.5 : 2.1, .07, 0); });
          var m = mb(d, cl), c0 = P(o[0] * (half - .6) + al[0] * (at - w2 / 2), o[1] * (half - .6) + al[1] * (at - w2 / 2)), c1 = P(o[0] * (half - .6) + al[0] * (at + w2 / 2), o[1] * (half - .6) + al[1] * (at + w2 / 2)),
            c2 = P(o[0] * (half - 3.6) + al[0] * (at + w2 / 2), o[1] * (half - 3.6) + al[1] * (at + w2 / 2)), c3 = P(o[0] * (half - 3.6) + al[0] * (at - w2 / 2), o[1] * (half - 3.6) + al[1] * (at - w2 / 2));
          m.quad(m.add([c0[0], gy + 2.5, c0[1]]), m.add([c1[0], gy + 2.5, c1[1]]), m.add([c2[0], gy + 2.1, c2[1]]), m.add([c3[0], gy + 2.1, c3[1]]));
        }
        occDisc(cq[0], cq[1], 2.2);
        if (r() < .5) people.push({ mode:'sit', x:cq[0], y:gy + .05, z:cq[1], yaw:yaw0, pose:r() < .5 ? 'lap' : 'hold', kind:r() < .6 ? 1 : 0, sit:.12 });
      }
    }
    if (r() < .55) {   // hens scratching about, a coop of sheet and block in a corner
      var cc = P((r() < .5 ? -1 : 1) * (half - 1.3), (r() < .5 ? -1 : 1) * (half - 1.3));
      if (occFree(cc[0], cc[1], .8)) { var cy0 = ground(cc[0], cc[1]); box(d, 'block', cc[0], cy0 + .45, cc[1], 1.4, .9, 1.1, ang); box(d, ['shutS', 'shutG', 'shutB'][Math.floor(r() * 3)], cc[0], cy0 + .95, cc[1], 1.6, .05, 1.3, ang); occDisc(cc[0], cc[1], .9); }
      for (var h = 0; h < 3 + Math.floor(r() * 4); h++) { var hq = spot((r() - .5) * half * 1.4, (r() - .5) * half * 1.4, .2); if (hq) put(d, r() < .6 ? 'henW' : 'henB', HEN, hq[0], ground(hq[0], hq[1]), hq[1], r() * 6.28, .9 + r() * .2); }
    }
    if (r() < .4) {   // a goat or two on a tether, a stake and a bucket
      for (var gI = 0; gI < 1 + (r() < .4 ? 1 : 0); gI++) { var gq = spot((r() - .5) * half, (r() - .5) * half, .7);
        if (gq) { var gy2 = ground(gq[0], gq[1]); put(d, r() < .65 ? 'goatK' : 'goatB', GOAT, gq[0], gy2, gq[1], r() * 6.28, .95 + r() * .15); occDisc(gq[0], gq[1], .7);
          box(d, 'cap', gq[0] + 1.1, gy2 + .25, gq[1] + .4, .05, .5, .05, 0); cyl(d, PLAS[Math.floor(r() * PLAS.length)], gq[0] + .8, gy2, gy2 + .3, gq[1] + .9, .16, 6); } }
    }
    if (r() < .3) {   // the water tank, black, on a stack of blocks
      var wq = spot((r() < .5 ? -1 : 1) * (half - 1.4), (r() - .5) * half, .8);
      if (wq) { var wy = ground(wq[0], wq[1]); box(d, 'block', wq[0], wy + .4, wq[1], 1.0, .8, 1.0, ang); cyl(d, 'tank', wq[0], wy + .8, wy + 1.85, wq[1], .5, 8); occDisc(wq[0], wq[1], .8); }
    }
  }

  if (window.TOWNMAP && TOWNMAP.sand) TOWNMAP.sand(SL.sandLots);

  // ================= A6: the camp's alleys, by day and into the evening =================
  // far-city.js puts the houses, their doors and the camp's few streets; this is what is in front of them, from the
  // photographs of al-Shati: plastic chairs by a door with the men on them, a woman on her step, jerrycans for the water,
  // pots and a vine over a doorway, a bicycle against a wall, washing strung high across the alleys and along the walls;
  // in the streets boys with a ball, a vegetable cart under a cloth, a motor tuk-tuk parked. Its people are drawn only
  // from close by (SHN): the alleys hide everything further off.
  var SH = H.shati, sr = M.rng(9301), SHN = 75; SL.shatiBalls = []; counts.shati = 0; SL.spots.shati = [];
  function wheel(d, n, x, y, z, ax, az, rad, wd) {   // a wheel on a level axle (ax, az): a tyre of eight sides, capped, built straight in (E.tube's frames cost load time)
    var m = mb(d, n), h0 = m.add([x - ax * wd / 2, y, z - az * wd / 2]), h1 = m.add([x + ax * wd / 2, y, z + az * wd / 2]), r0 = [], r1 = [];
    for (var k = 0; k < 8; k++) { var a = k / 8 * 6.2832, c = Math.cos(a) * rad, sn = Math.sin(a) * rad;
      r0.push(m.add([x + az * c - ax * wd / 2, y + sn, z - ax * c - az * wd / 2])); r1.push(m.add([x + az * c + ax * wd / 2, y + sn, z - ax * c + az * wd / 2])); }
    for (k = 0; k < 8; k++) { var k1 = (k + 1) % 8; m.tri(h0, r0[k1], r0[k]); m.tri(h1, r1[k], r1[k1]); m.quad(r0[k], r0[k1], r1[k1], r1[k]); }
  }
  function rodB(d, n, a, b, rad) {   // a thin bar from a to b: a three-sided prism, built straight in
    var m = mb(d, n), tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2], tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    var sx = tz, sz = -tx, sl = Math.hypot(sx, sz); if (sl < .1) { sx = 1; sz = 0; sl = 1; } sx /= sl; sz /= sl; var ux = ty * sz, uy = tz * sx - tx * sz, uz = -ty * sx, A = [], Bv = [];
    for (var k = 0; k < 3; k++) { var an = k / 3 * 6.2832, c = Math.cos(an) * rad, sn = Math.sin(an) * rad, ox = sx * c + ux * sn, oy = uy * sn, oz = sz * c + uz * sn;
      A.push(m.add([a[0] + ox, a[1] + oy, a[2] + oz])); Bv.push(m.add([b[0] + ox, b[1] + oy, b[2] + oz])); }
    for (k = 0; k < 3; k++) { var k1 = (k + 1) % 3; m.quad(A[k], Bv[k], Bv[k1], A[k1]); }
  }
  function cylQ(d, n, x, y0, y1, z, rad, sides) {   // an upright cylinder, open below, built straight in
    var m = mb(d, n), lo = [], hi = [], top = m.add([x, y1, z]);
    for (var k = 0; k < sides; k++) { var a = k / sides * 6.2832, c = Math.cos(a) * rad, sn = Math.sin(a) * rad; lo.push(m.add([x + c, y0, z + sn])); hi.push(m.add([x + c, y1, z + sn])); }
    for (k = 0; k < sides; k++) { var k1 = (k + 1) % sides; m.quad(lo[k], hi[k], hi[k1], lo[k1]); m.tri(top, hi[k1], hi[k]); }
  }
  function bike(d, x, y, z, ax, az) {   // a bicycle on its stand: two wheels, the frame's triangles, a saddle and bars
    var px = -az, pz = ax, col = ['shCabB', 'shCabR', 'ironK', 'shCabG'][Math.floor(sr() * 4)];
    function at(u, h) { return [x + ax * u, y + h, z + az * u]; }
    wheel(d, 'shTyre', x - ax * .52, y + .33, z - az * .52, px, pz, .33, .045); wheel(d, 'shTyre', x + ax * .52, y + .33, z + az * .52, px, pz, .33, .045);
    [[at(-.52, .33), at(0, .3)], [at(0, .3), at(-.1, .82)], [at(-.1, .78), at(.4, .82)], [at(0, .3), at(.4, .8)], [at(.4, .86), at(.52, .33)], [at(-.52, .33), at(-.1, .8)]].forEach(function (q) { rodB(d, col, q[0], q[1], .018); });
    box(d, 'ironK', x - ax * .12, y + .88, z - az * .12, .24, .05, .1, Math.atan2(az, ax)); box(d, 'ironK', x + ax * .4, y + .95, z + az * .4, .05, .04, .5, Math.atan2(az, ax));
  }
  function tuk(d, x, y, z, ax, az) {   // a motor tuk-tuk: a painted cab over the front wheel, a steel bed behind on two
    var px = -az, pz = ax, rot = Math.atan2(az, ax), col = ['shCabB', 'shCabR', 'shCabG', 'shCabY'][Math.floor(sr() * 4)];
    function at(u, v) { return [x + ax * u + px * v, z + az * u + pz * v]; }
    var q = at(1.15, 0); wheel(d, 'shTyre', q[0], y + .25, q[1], px, pz, .25, .12);
    [-.56, .56].forEach(function (v) { var w = at(-.75, v); wheel(d, 'shTyre', w[0], y + .27, w[1], px, pz, .27, .14); });
    q = at(.65, 0); box(d, col, q[0], y + 1.08, q[1], .95, 1.1, 1.02, rot); box(d, col, q[0], y + 1.66, q[1], 1.1, .06, 1.12, rot);
    q = at(1.13, 0); box(d, 'dark', q[0], y + 1.3, q[1], .03, .5, .86, rot);
    q = at(1.16, 0); box(d, 'clW', q[0], y + .82, q[1], .04, .13, .2, rot);   // the headlamp
    q = at(1.15, 0); box(d, col, q[0], y + .56, q[1], .5, .05, .2, rot);   // the mudguard over the front wheel
    [-.56, .56].forEach(function (v) { var w = at(1.05, v); box(d, 'ironK', w[0], y + 1.42, w[1], .04, .04, .2, rot); });   // mirrors
    q = at(-.62, 0); box(d, 'shMetal', q[0], y + .6, q[1], 1.55, .07, 1.3, rot);
    [-.63, .63].forEach(function (v) { var w = at(-.62, v); box(d, 'shMetal', w[0], y + .8, w[1], 1.55, .34, .04, rot); });
    q = at(-1.38, 0); box(d, 'shMetal', q[0], y + .8, q[1], .04, .34, 1.3, rot);
    if (sr() < .6) for (var k = 0; k < 3; k++) { var g = at(-.95 + k * .38, (sr() - .5) * .5); cylQ(d, 'gas', g[0], y + .64, y + 1.3, g[1], .14, 7); }   // gas bottles to deliver
    else for (k = 0; k < 4; k++) { g = at(-1.0 + (k % 2) * .6, (Math.floor(k / 2) - .5) * .55); box(d, 'clW', g[0], y + .78, g[1], .55, .26, .45, rot + (sr() - .5) * .3); }   // sacks of flour
  }
  function vegCart(d, x, y, z, ax, az) {   // a barrow of vegetables: crates on a plank bed on two wheels, handles, a cloth on poles
    var px = -az, pz = ax, rot = Math.atan2(az, ax);
    function at(u, v) { return [x + ax * u + px * v, z + az * u + pz * v]; }
    box(d, 'shWood', x, y + .78, z, 1.8, .06, 1.05, rot);
    [-.5, .5].forEach(function (v) { var w = at(0, v); box(d, 'shWood', w[0], y + .86, w[1], 1.8, .12, .04, rot); w = at(-.1, v * 1.25); wheel(d, 'shTyre', w[0], y + .36, w[1], px, pz, .36, .07);
      rodB(d, 'shWood', [at(-.9, v * .8)[0], y + .8, at(-.9, v * .8)[1]], [at(-1.6, v * .8)[0], y + .85, at(-1.6, v * .8)[1]], .025);
      w = at(.85, v * .9); box(d, 'shWood', w[0], y + .38, w[1], .05, .76, .05, rot); });
    var kinds = ['fruitR', 'fruitR', 'fruitG', 'fruitO', 'melon'];
    for (var c = 0; c < 4; c++) { var cq = at(-.6 + (c % 2) * .9 + (sr() - .5) * .1, (Math.floor(c / 2) - .5) * .5), kk = kinds[Math.floor(sr() * kinds.length)];
      box(d, sr() < .5 ? 'plasB' : 'plasG', cq[0], y + .95, cq[1], .5, .22, .4, rot);
      for (var f = 0; f < (kk === 'melon' ? 3 : 7); f++) blob(d, kk, cq[0] + (sr() - .5) * .34, y + 1.1 + sr() * .06, cq[1] + (sr() - .5) * .28, kk === 'melon' ? .13 : .06, .9); }
    var cl = CL[Math.floor(sr() * CL.length)];
    [[-.85, -.5], [-.85, .5], [.85, -.5], [.85, .5]].forEach(function (o) { var w = at(o[0], o[1]); box(d, 'cap', w[0], y + 1.35, w[1], .035, 1.15, .035, 0); });
    hquad(d, cl, x, y + 1.93, z, ax, az, px, pz, 2.0, 1.3);
  }
  if (SH && SH.doors) {
    SH.doors.forEach(function (dr) {
      var x = dr[0], z = dr[1], nx = dr[2], nz = dr[3], g = dr[4], dw = dr[5], tx = dr[6], tz = dr[7], face = Math.atan2(nx, nz), rot = Math.atan2(tz, tx);
      var big = dr[8] > dr[9] ? 1 : -1, room = Math.max(dr[8], dr[9]), small = Math.min(dr[8], dr[9]), d = dist(x, z), u = sr();
      function along(sd, a, o) { return [x + tx * sd * a + nx * o, z + tz * sd * a + nz * o]; }
      if (u < .10 && room > dw / 2 + 1.5) {   // chairs out by the door, the men on them; at night they stay out
        var nch = 1 + (sr() < .5 ? 1 : 0), col = sr() < .6 ? 'plasW' : PLAS[Math.floor(sr() * PLAS.length)];
        for (var k = 0; k < nch; k++) { var cq = along(big, dw / 2 + .55 + k * .62, .55), yw = face + (sr() - .5) * .7; chair(d, col, cq[0], g, cq[1], yw);
          if (sr() < .7) people.push({ mode:'sit', x:cq[0], y:g + .05, z:cq[1], yaw:yw, pose:sr() < .5 ? 'lap' : 'hold', kind:sr() < .8 ? 1 : 0, sit:.12, street:1, near:SHN }); }
        counts.shati++;
      } else if (u < .145) {   // a woman sitting on her step
        var sq = along(1, (sr() - .5) * dw * .5, .22); people.push({ mode:'sit', x:sq[0], y:g - .235, z:sq[1], yaw:face, pose:sr() < .6 ? 'lap' : 'hold', kind:0, sit:.12, street:1, near:SHN });   // hips on the step's top, feet in the alley counts.shati++;
      } else if (u < .18 && room > dw / 2 + 1.6) { var bq = along(big, dw / 2 + .95, .32); bike(d, bq[0], g, bq[1], tx * big, tz * big); }
      if (sr() < .2 && small > dw / 2 + .6) {   // jerrycans for the water, filled at the tap down the street
        for (var j = 0; j < 1 + Math.floor(sr() * 3); j++) { var jq = along(-big, dw / 2 + .32 + j * .3, .2); box(d, ['plasY', 'plasB', 'plasW', 'plasY'][Math.floor(sr() * 4)], jq[0], g + .2, jq[1], .26, .4, .16, rot + (sr() - .5) * .3); } }
      if (sr() < .22) {   // pots beside the door, and over one door in three a vine on wires
        var np = 1 + Math.floor(sr() * 3), side = sr() < .5 ? -big : big;
        for (var p2 = 0; p2 < np; p2++) { var pq = along(side, dw / 2 + .3 + p2 * .38, .25); if (dw / 2 + .3 + p2 * .38 > (side === big ? room : small) - .2) break;
          cylQ(d, 'pot', pq[0], g, g + .32, pq[1], .15, 7); var pk = sr() < .2 ? 'boug' : 'leaf';   // a bush of three clumps, not one diamond
          for (var pc = 0; pc < 3; pc++) { var pa = pc * 2.09 + sr(); clump(d, pc === 2 && pk === 'boug' ? 'leaf' : pk, pq[0] + Math.cos(pa) * .1, g + .45 + pc * .1, pq[1] + Math.sin(pa) * .1, .17 + sr() * .06, .8); } }
        if (sr() < .35) { for (var v = -dw / 2 - .4; v <= dw / 2 + .4; v += .32) { var vq = along(1, v, .12); clump(d, sr() < .3 ? 'boug' : 'leaf', vq[0], g + 2.45 + Math.sin(v * 3) * .08, vq[1], .2 + sr() * .08, .7); }
          for (var hv = 2.2; hv > .9; hv -= .32) { var vq2 = along(-big, dw / 2 + .22, .1); clump(d, 'leaf', vq2[0], g + hv, vq2[1], .17, .8); } }
      }
    });
    // washing: along the upper walls on brackets, and slung across the alley to the house opposite
    SH.homes.forEach(function (hm) {
      if (hm[5] < 2) return;
      var hx = hm[0], hz = hm[1], w = hm[2], dd = hm[3], ca = Math.cos(hm[4]), sa = Math.sin(hm[4]), g = hm[6], u = sr();
      function P(lx, lz) { return [hx + lx * ca - lz * sa, hz + lx * sa + lz * ca]; }
      var fl = 1 + Math.floor(sr() * (hm[5] - 1)), ly = g + fl * 2.9 + 1.75, d = dist(hx, hz);
      if (u < .34) {   // along a wall, half a metre out
        var f = Math.floor(sr() * 4), e = (f < 2 ? w : dd) / 2 + .5, L = (f < 2 ? dd : w) / 2 - .4, sx = f === 0 ? 1 : f === 1 ? -1 : 0, sz = f === 2 ? 1 : f === 3 ? -1 : 0;
        var a = P(sx * e + (f < 2 ? 0 : -L), sz * e + (f < 2 ? -L : 0)), b = P(sx * e + (f < 2 ? 0 : L), sz * e + (f < 2 ? L : 0)), ux = (b[0] - a[0]) / (2 * L), uz = (b[1] - a[1]) / (2 * L);
        rodB(d, 'dark', [a[0], ly, a[1]], [b[0], ly, b[1]], .008);
        [a, b].forEach(function (q) { var wq = P(sx * (e - .25) + (f < 2 ? 0 : (q === a ? -L : L)), sz * (e - .25) + (f < 2 ? (q === a ? -L : L) : 0)); box(d, 'ironK', (q[0] + wq[0]) / 2, ly - .02, (q[1] + wq[1]) / 2, .5, .04, .04, Math.atan2(q[1] - wq[1], q[0] - wq[0])); });
        for (var t2 = .3; t2 < 2 * L - .3; t2 += .45 + sr() * .3) { var cw = .3 + sr() * .3, ch = .35 + sr() * .5; vquad(d, CL[Math.floor(sr() * CL.length)], a[0] + ux * (t2 + cw / 2), ly - ch / 2 - .02, a[1] + uz * (t2 + cw / 2), ux, uz, cw, ch); t2 += cw; }
      } else if (u < .58) {   // across the alley: from this house out to the one opposite, a storey or two up
        var lx = (sr() - .5) * w * .6, a2 = P(lx, dd / 2), b2 = P(lx, dd / 2 + 2.6), vx = -sa, vz = ca;
        rodB(d, 'dark', [a2[0], ly, a2[1]], [b2[0], ly - .05, b2[1]], .008);
        for (var t3 = .25; t3 < 2.3; t3 += .4 + sr() * .2) { var cw2 = .28 + sr() * .25, ch2 = .35 + sr() * .45; vquad(d, CL[Math.floor(sr() * CL.length)], a2[0] + vx * (t3 + cw2 / 2), ly - ch2 / 2 - .03, a2[1] + vz * (t3 + cw2 / 2), vx, vz, cw2, ch2); t3 += cw2; }
      }
    });
    // the streets: a game of football, a vegetable cart, a parked tuk-tuk, a bicycle
    SH.streets.forEach(function (st) {
      var cx = st[0], cz = st[1], ux = st[3], uz = st[4], px = -uz, pz = ux, half = st[2] / 2 - .9, g = H.elevation(cz), d = dist(cx, cz);
      function at(a, o) { return [cx + ux * a + px * o, cz + uz * a + pz * o]; }
      if (sr() < .4) {   // boys passing a ball, one more watching or waiting for it
        var A = at(-2.6 - sr(), (sr() - .5) * 1.5), Bq = at(2.6 + sr(), (sr() - .5) * 1.5), bi = SL.shatiBalls.length;
        SL.shatiBalls.push({ a:[A[0], g + .11, A[1]], b:[Bq[0], g + .11, Bq[1]], ph:sr() * 10, T:1.8 + sr() * .8 });
        people.push({ mode:'kick', x:A[0], y:g, z:A[1], yaw:Math.atan2(Bq[0] - A[0], Bq[1] - A[1]), kind:sr() < .8 ? 3 : 2, ball:bi, side:0, street:1, near:SHN });
        people.push({ mode:'kick', x:Bq[0], y:g, z:Bq[1], yaw:Math.atan2(A[0] - Bq[0], A[1] - Bq[1]), kind:3, ball:bi, side:1, street:1, near:SHN });
        if (sr() < .6) { var C = at((sr() - .5) * 2, (sr() < .5 ? -1 : 1) * Math.min(half, 2.2)); people.push({ mode:'play', x:C[0], y:g, z:C[1], yaw:Math.atan2(cx - C[0], cz - C[1]), pose:sr() < .5 ? 'wave' : 'reach', kind:sr() < .7 ? 3 : 2, ph:sr() * 10, street:1, near:SHN }); }
        counts.shati++;
      } else if (sr() < .3) {   // the vegetable man and his barrow, against one side
        var sd = sr() < .5 ? -1 : 1, vq = at((sr() - .5) * 6, sd * (half - .6)); vegCart(d, vq[0], g, vq[1], ux, uz); SL.spots.shati.push(['cart', Math.round(vq[0]), Math.round(vq[1])]);
        var mq = at((vq[0] - cx) * ux + (vq[1] - cz) * uz + 1.4, sd * (half - 1.6)); people.push({ mode:'stand', x:mq[0], y:g, z:mq[1], yaw:Math.atan2(-px * sd, -pz * sd), pose:'rest', kind:1, street:1, near:SHN }); counts.shati++;
      }
      if (sr() < .35) {   // the men's corner: chairs in a ring against a wall, a low table with the tea glasses
        var sd4 = sr() < .5 ? -1 : 1, cc = at((sr() - .5) * 8, sd4 * (half - 1.4)), nch2 = 3 + Math.floor(sr() * 2), col2 = sr() < .6 ? 'plasW' : PLAS[Math.floor(sr() * PLAS.length)];
        box(d, 'plasW', cc[0], g + .34, cc[1], .5, .05, .5, 0); box(d, 'plasW', cc[0], g + .17, cc[1], .4, .34, .4, 0);
        for (var q4 = 0; q4 < 4; q4++) cylQ(d, 'glass', cc[0] + (q4 % 2 - .5) * .2, g + .365, g + .45, cc[1] + (Math.floor(q4 / 2) - .5) * .2, .028, 5);
        for (var c4 = 0; c4 < nch2; c4++) { var an4 = (c4 / nch2) * 6.2832 + sr() * .4, ch4 = [cc[0] + Math.cos(an4) * 1.05, cc[1] + Math.sin(an4) * 1.05], yw4 = Math.atan2(cc[0] - ch4[0], cc[1] - ch4[1]);
          chair(d, col2, ch4[0], g, ch4[1], yw4); if (sr() < .8 || c4 < 2) people.push({ mode:'sit', x:ch4[0], y:g + .05, z:ch4[1], yaw:yw4, pose:sr() < .5 ? 'lap' : 'hold', kind:1, sit:.12, street:1, near:SHN }); }
        counts.shati++; SL.spots.shati.push(['corner', Math.round(cc[0]), Math.round(cc[1])]);
      }
      if (sr() < .25) { var sd2 = sr() < .5 ? -1 : 1, tq = at((sr() - .5) * 10, sd2 * (half - .7)); tuk(d, tq[0], g, tq[1], ux * (sr() < .5 ? 1 : -1), uz * (sr() < .5 ? 1 : -1)); SL.spots.shati.push(['tuk', Math.round(tq[0]), Math.round(tq[1])]); }
      if (sr() < .2) { var sd3 = sr() < .5 ? -1 : 1, bq2 = at((sr() - .5) * 10, sd3 * (half - .3)); bike(d, bq2[0], g, bq2[1], ux, uz); }
    });
  }
  if (SH) SH.doors = SH.homes = SH.streets = null;   // read: far-city's lists are not wanted again
  SL.ballMesh = E.upload(E.createOrb([0, 0, 0], .11, 1));

  // ================= A7: the beach by the cafés =================
  r = M.rng(7702);
  // the sand slope down into the sea (historic-port's beach face) as heights on a 1 m grid, so the riders can keep to
  // the wet sand at the water's edge and the children can stand in the shallows
  var FACE = new Map();
  (function (m) { if (!m) return; var P = m.positions, I = m.indices;
    for (var t = 0; t < I.length; t += 3) {
      var a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, dd = (P[b + 2] - P[c + 2]) * (P[a] - P[c]) + (P[c] - P[b]) * (P[a + 2] - P[c + 2]);
      if (Math.abs(dd) < 1e-9) continue;
      for (var ix = Math.floor(Math.min(P[a], P[b], P[c])); ix <= Math.ceil(Math.max(P[a], P[b], P[c])); ix++)
        for (var iz = Math.floor(Math.min(P[a + 2], P[b + 2], P[c + 2])); iz <= Math.ceil(Math.max(P[a + 2], P[b + 2], P[c + 2])); iz++) {
          var l1 = ((P[b + 2] - P[c + 2]) * (ix - P[c]) + (P[c] - P[b]) * (iz - P[c + 2])) / dd, l2 = ((P[c + 2] - P[a + 2]) * (ix - P[c]) + (P[a] - P[c]) * (iz - P[c + 2])) / dd, l3 = 1 - l1 - l2;
          if (l1 < -.02 || l2 < -.02 || l3 < -.02) continue;
          FACE.set(ok(ix, iz), l1 * P[a + 1] + l2 * P[b + 1] + l3 * P[c + 1]);
        }
    } })(beachFace);
  function faceY(x, z) {
    var ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, a = FACE.get(ok(ix, iz)), b = FACE.get(ok(ix + 1, iz)), c = FACE.get(ok(ix, iz + 1)), e = FACE.get(ok(ix + 1, iz + 1));
    if (a == null || b == null || c == null || e == null) return FACE.get(ok(Math.round(x), Math.round(z)));
    return M.mix(M.mix(a, b, fx), M.mix(c, e, fx), fz);
  }
  // the first point down the slope (seaward, -z) where the sand is lower than h: [z, y]
  function downTo(x, h) { var zb = H.beach(x); for (var z = zb + 4; z > zb - 45; z -= .25) { var y = faceY(x, z); if (y != null && y < h) return [z, y]; } return null; }
  SL.faceY = faceY;
  var cafes = (window.CORNICHE && CORNICHE.cafePts) || [], groups = SL.groups = []; SL.hooks = []; SL.lamps = [];
  function sandOK(x, z, rr) { return H.groundY(x, z) > .25 && !inBuilding(x, z, 1) && !inRoad(x, z, 1) && occFree(x, z, rr); }
  // the horses and the camel: walking slowly up and down a clear stretch of the waterline, the man leading,
  // a child up on the saddle. Each finds its own stretch away from the cafés.
  function stretches(x0, x1, off, need) {
    var out = [], run = null;
    for (var x = x0; x <= x1; x += 3) {
      var z = H.beach(x) + off, good = z > -150 && H.groundY(x, z) > .05 && occFree(x, z, 1.2) && occFree(x, z + 1.6, 1.0) && !inRoad(x, z, 1);
      if (good) { if (!run) run = [x, x]; run[1] = x; } else { if (run && run[1] - run[0] >= need) out.push(run); run = null; }
    }
    if (run && run[1] - run[0] >= need) out.push(run);
    return out;
  }
  var riders = SL.riders = [];
  function rider(kind, span, off, sp) {
    var a = span[0] + 3, b = Math.min(span[1] - 3, a + 50);
    for (var x = a - 3; x <= b + 3; x += 1) occDisc(x, H.beach(x) + off + .8, 1.6);   // its track: the families sit back from it
    var coat = kind === 'camel' ? [[.80, .66, .46], [.66, .50, .32], [.86, .76, .58]][Math.floor(r() * 3)] : [[.88, .86, .82], [.40, .24, .13], [.56, .31, .16], [.13, .11, .10], [.70, .68, .64]][Math.floor(r() * 5)];
    // the cloth: red or blue or green, bands of yellow, white, green, as the ride horses and camels on the beach wear
    var tk = [[[.78, .10, .10], [.96, .78, .16], [.96, .94, .88]], [[.12, .28, .66], [.96, .78, .16], [.86, .14, .12]], [[.10, .46, .26], [.92, .20, .16], [.97, .90, .30]],
      [[.86, .30, .08], [.14, .40, .70], [.97, .95, .90]], [[.62, .08, .30], [.96, .80, .20], [.12, .50, .40]]][Math.floor(r() * 5)];
    var track = [], wet = 0;   // the wet sand a little above the water's edge, where they walk in the photographs
    for (var tx = a - 4; tx <= b + 4; tx++) { var w = downTo(tx, .32); if (w) wet++; track.push(w ? [w[0] + .9, Math.max(.05, faceY(tx, w[0] + .9) || w[1])] : [H.beach(tx) + off, H.groundY(tx, H.beach(tx) + off)]); }
    if (wet < track.length * .8) track = null;
    riders.push({ kind:kind, a:a, b:b, off:off, sp:sp, ph:r() * 60, col:coat, tk:tk, track:track,
      kid:r() < .8 ? (r() < .5 ? 2 : 3) : null, kid2:kind === 'camel' && r() < .6 ? (r() < .5 ? 2 : 3) : null, man:1 });
  }
  // the clear stretches of the wet sand are shared out: a horse, a cart, the camel, a horse, a cart...
  var cs = [];
  [[260, 1460], [-1460, -350]].forEach(function (side) {
    stretches(side[0], side[1], 3.0, 27).forEach(function (s, k) {
      var role = ['horse', 'cart', 'camel', 'horse', 'cart', 'skip'][k % 6];
      if (role === 'cart') cs.push(s); else if (role !== 'skip' && riders.length < 8) rider(role, s, 3.0, role === 'camel' ? .5 : .75);
    });
  });
  SL.horse = SL.animal('horse'); SL.camel = SL.animal('camel');
  // donkey carts along the wet sand, the carts' own builder borrowed for the beach
  if (window.CARTS) {
    cs = cs.slice(0, 4);
    if (cs.length) {
      var spans = cs.map(function (s) { return [s[0] + 3, Math.min(s[1] - 3, s[0] + 3 + 60), 0]; });
      spans.forEach(function (sp) { for (var x = sp[0] - 4; x <= sp[1] + 4; x += 1) occDisc(x, H.beach(x) + 2.9, 1.8); });
      SL.carts = CARTS.build(0, function (x) { return H.beach(x) + 1.6; }, spans);
      SL.carts.list = SL.carts.list.slice(0, Math.min(4, spans.length));
      SL.carts.list.forEach(function (k, i) { k.load = i !== 0; if (i === 0) k.horse = false; });
    }
  }

  cafes.forEach(function (c, ci) {
    var made = 0;
    for (var tr = 0; tr < 30 && made < 7; tr++) {
      var side = r() < .5 ? -1 : 1, x = c[0] + side * (13 + r() * 36), bz = H.beach(x), z = bz + 5.5 + r() * 8;
      if (!sandOK(x, z, 2.4)) continue;
      family(x, z, ci * 7 + tr); made++;
    }
  });
  function family(x, z, seed) {
    var d = dist(x, z), y = H.groundY(x, z) + .01, yaw = (r() - .5) * .5, n = 2 + Math.floor(r() * 4), col = RUG[Math.floor(r() * RUG.length)];
    var rw = 2.9 + r() * .7, rd = 2.1 + r() * .5;
    function P(u, v) { return [x + u * Math.cos(yaw) - v * Math.sin(yaw), z + u * Math.sin(yaw) + v * Math.cos(yaw)]; }
    box(d, col, x, y + .015, z, rw, .03, rd, yaw);                                                          // the mat
    box(d, 'clW', x, y + .02, z, rw - .25, .03, .12, yaw);                                                  // its woven stripe
    var cool = P(rw / 2 + .35, .3); box(d, r() < .5 ? 'plasB' : 'plasR', cool[0], y + .22, cool[1], .55, .42, .38, yaw); box(d, 'plasW', cool[0], y + .46, cool[1], .58, .07, .41, yaw);   // the cool box
    var th = P(-rw / 2 + .4, -.5); cyl(d, 'clR', th[0], y, y + .38, th[1], .08, 6); cyl(d, 'plasW', th[0], y + .38, y + .44, th[1], .05, 6);   // the tea thermos
    if (r() < .45) { var mq = P(.3, -.2); orb(d, 'melon', mq[0], y + .2, mq[1], .22, .9); }               // a watermelon for later
    var hook = r() < .5;
    if (hook) {   // an argileh by the father's place: a glass base, the brass stem, the bowl, the hose
      var hq = P(-rw / 2 - .35, .4); orb(d, 'glass', hq[0], y + .16, hq[1], .16, 1.0); cyl(d, 'brass', hq[0], y + .28, y + .72, hq[1], .03, 5); cyl(d, 'brass', hq[0], y + .72, y + .80, hq[1], .07, 6);
      SL.hooks.push([hq[0], y + .95, hq[1], groups.length]);   // its smoke, after dark (main.js)
    }
    if (r() < .5) {   // a white plastic table and chairs set out beside the mat, as every family hires them along the beach
      var tq = P(rw / 2 + 1.3, -.2), ty = H.groundY(tq[0], tq[1]) + .01; box(d, 'plasW', tq[0], ty + .7, tq[1], .8, .05, .8, yaw); box(d, 'plasW', tq[0], ty + .35, tq[1], .1, .7, .1, yaw);
      for (var ch = 0, nc = 2 + Math.floor(r() * 3); ch < nc; ch++) { var ca = ch / nc * 6.2832 + r() * .4, cq = [tq[0] + Math.sin(ca) * .85, tq[1] + Math.cos(ca) * .85];
        if (!occFree(cq[0], cq[1], 0)) continue; beachChair(d, r() < .8 ? 'plasW' : PLAS[Math.floor(r() * PLAS.length)], cq[0], ty, cq[1], ca + Math.PI); }
      occDisc(tq[0], tq[1], 1.3);
    }
    if (r() < .82) {   // their own umbrella, brought from home, stuck in the sand at the mat's corner, in bright panels
      var uq = P(-rw * .3, rd * .25), cols = [['clR', 'clY', 'clB', 'clG'], ['clR', 'clW', 'clR', 'clW'], ['clB', 'clY', 'clB', 'clY'], ['clP', 'clW', 'clG', 'clY'], ['clY', 'clR', 'clG', 'clB'], ['clG', 'clW', 'clG', 'clW']][Math.floor(r() * 6)];
      var top = y + 2.35, R = 1.5, rim = y + 1.85, tl = (r() - .5) * .3;
      box(d, 'plasW', uq[0], y + 1.17, uq[1], .05, 2.35, .05, 0);
      for (var i = 0; i < 8; i++) {
        var m = mb(d, cols[i & 3]), a0 = i / 8 * 6.2832, a1 = (i + 1) / 8 * 6.2832;
        var pa = [uq[0], top, uq[1]], pp = [uq[0] + Math.cos(a0) * R, rim + Math.cos(a0) * tl, uq[1] + Math.sin(a0) * R], pq = [uq[0] + Math.cos(a1) * R, rim + Math.cos(a1) * tl, uq[1] + Math.sin(a1) * R];
        m.tri(m.add(pa), m.add(pq), m.add(pp)); m.tri(m.add([pa[0], pa[1] - .03, pa[2]]), m.add([pp[0], pp[1] - .03, pp[2]]), m.add([pq[0], pq[1] - .03, pq[2]]));
      }
    }
    occDisc(x, z, Math.max(rw, rd) * .7 + .6);
    counts.families++;
    // the family: the parents and grandmother sitting on the mat, the children up and about
    for (var k = 0; k < n; k++) {
      var kid = k >= 2, kind = k === 0 ? 1 : k === 1 ? 0 : (r() < .5 ? 2 : 3), a = k / n * 6.2832 + r() * .4;
      if (!kid) {
        var sq = P(Math.cos(a) * rw * .32, Math.sin(a) * rd * .3);
        people.push({ mode:'sit', x:sq[0], y:y, z:sq[1], yaw:Math.atan2(x - sq[0], z - sq[1]) + (r() - .5) * .6, pose:k === 0 && hook ? 'hold' : ['lap', 'lap', 'hold', 'rest'][Math.floor(r() * 4)], kind:kind, sit:.52, grp:groups.length });
      } else if (r() < .5) {   // a child playing a little way off, toward the sea
        var kq = P((r() - .5) * 4, -2.2 - r() * 2.5);
        people.push({ mode:'play', x:kq[0], y:H.groundY(kq[0], kq[1]), z:kq[1], yaw:r() * 6.28, pose:r() < .5 ? 'wave' : 'reach', kind:kind, ph:r() * 10, grp:groups.length });
      } else {
        var sq2 = P(Math.cos(a) * rw * .3, Math.sin(a) * rd * .28);
        people.push({ mode:'sit', x:sq2[0], y:y, z:sq2[1], yaw:Math.atan2(x - sq2[0], z - sq2[1]), pose:'reach', kind:kind, sit:.38, grp:groups.length });
      }
    }
    if (r() < .65) {   // and one down at the water's edge, in to the knees, jumping the waves
      var wx = x + (r() - .5) * 8, wq = downTo(wx, -.12 - r() * .3), wz = wq ? wq[0] : 0;
      if (wq && occFree(wx, wz, .4)) { people.push({ mode:'play', x:wx, y:Math.max(wq[1], -.42), z:wz, yaw:Math.PI + (r() - .5) * 2, pose:r() < .5 ? 'wave' : 'reach', kind:r() < .5 ? 2 : 3, ph:r() * 10, grp:groups.length }); occDisc(wx, wz, .4); }
    }
    groups.push([x, z]);
  }
  function beachChair(d, n, x, y, z, yaw) {
    var c = Math.cos(yaw), s = Math.sin(yaw);
    box(d, n, x, y + .44, z, .46, .05, .46, -yaw); box(d, n, x, y + .21, z, .40, .42, .40, -yaw); box(d, n, x - s * .21, y + .72, z - c * .21, .46, .5, .05, -yaw);
  }
  // the balloon men: one by each of a few cafés, at the top of the sand where the families come down
  var balloons = SL.balloons = [];
  cafes.forEach(function (c, ci) {
    if (ci % 2) return;
    for (var tr = 0; tr < 10; tr++) {
      var x = c[0] + (r() < .5 ? -1 : 1) * (11 + r() * 10), z = H.beach(x) + 9 + r() * 8;
      if (!sandOK(x, z, 1.2)) continue;
      balloons.push({ x:x, z:z, y:H.groundY(x, z), yaw:Math.PI + (r() - .5) * 1.2, ph:r() * 10 }); occDisc(x, z, 1.4);
      people.push({ mode:'stand', x:x, y:H.groundY(x, z), z:z, yaw:balloons[balloons.length - 1].yaw, pose:'carry', kind:1 });
      break;
    }
  });
  // balloons as one cluster in the seller's own frame, a mesh per colour; strings from his raised hand
  var BC = ['clR', 'clY', 'clB', 'clP', 'clG'], bal = {}, strings = new E.MeshBuilder(), br2 = M.rng(77);
  BC.forEach(function (k) { bal[k] = new E.MeshBuilder(); });
  var hand = [.17, 1.71, .02];
  for (var bi = 0; bi < 16; bi++) {
    var ba = bi * 2.4, rr = .25 + (bi % 5) * .1, bx = hand[0] + Math.cos(ba) * rr * 1.1, bz2 = hand[2] + Math.sin(ba) * rr, byy = 2.55 + br2() * .75 - rr * .4;
    var bm = bal[BC[bi % BC.length]], ids = [], R0 = .2 + br2() * .04;
    for (var a2 = 0; a2 <= 4; a2++) { var ph2 = -Math.PI / 2 + a2 / 4 * Math.PI, row = [];
      for (var o2 = 0; o2 < 7; o2++) { var th2 = o2 / 7 * 6.2832; row.push(bm.add([bx + Math.cos(ph2) * Math.cos(th2) * R0, byy + Math.sin(ph2) * R0 * 1.2 - (a2 === 0 ? .04 : 0), bz2 + Math.cos(ph2) * Math.sin(th2) * R0])); }
      ids.push(row); }
    for (a2 = 0; a2 < 4; a2++) for (o2 = 0; o2 < 7; o2++) { var nn = (o2 + 1) % 7; bm.quad(ids[a2][o2], ids[a2 + 1][o2], ids[a2 + 1][nn], ids[a2][nn]); }
    (function (x1, y1, z1) { E.appendMesh(strings, E.tube(function (u) { return [M.mix(hand[0], x1, u), M.mix(hand[1], y1 - R0 * 1.2, u), M.mix(hand[2], z1, u)]; }, function () { return .006; }, 3, 1, [0, 1, 0])); })(bx, byy, bz2);
  }
  SL.balMesh = {}; BC.forEach(function (k) { SL.balMesh[k] = E.upload(bal[k].finish()); }); SL.strMesh = E.upload(strings.finish());

  // ================= A8: the corniche in the evening =================
  // After sunset the corniche fills: families stay on the sand round a camping lantern until late, the café terraces
  // fill up chair by chair, and people stand round the corn, termis and coffee carts. Every one of these has a turn
  // (q): it is there while SL.occ(time of day) is above it, so the terraces are a third full by day and full by nine.
  var r3 = M.rng(8817);
  groups.forEach(function (gp, gi) { if (r3() > .62) return;   // the lantern on the mat: a white plastic camping lamp
    var lx = gp[0] + (r3() - .5) * 1.4, lz = gp[1] + (r3() - .5) * .9, ly = H.groundY(lx, lz) + .03, d = dist(lx, lz);
    cyl(d, 'plasW', lx, ly, ly + .16, lz, .07, 6); cyl(d, 'glass', lx, ly + .16, ly + .30, lz, .06, 6); cyl(d, 'plasW', lx, ly + .30, ly + .34, lz, .075, 6);
    SL.lamps.push([lx, ly + .25, lz, gi]); });
  var coastTables = Object.create(null); SL.cartRounds=[];
  var seats = (window.CORNICHE && CORNICHE.seats) || [], KIDS = [2, 3];
  seats.forEach(function (st) {   // the café terraces: whole families, groups of young men, couples
    var u = r3(), kind = u < .45 ? 1 : u < .75 ? 0 : KIDS[Math.floor(r3() * 2)];
    people.push({ mode:'sit', x:st[0], y:st[1] + .05, z:st[2], yaw:st[3] + (r3() - .5) * .4, pose:['lap', 'hold', 'rest', 'lap', 'reach'][Math.floor(r3() * 5)], kind:kind, sit:.12, street:1, near:120, q:r3() * .97 });
    // A chair was planted facing the exact table centre, .7 metres away. Seed conversations by table, not actor.
    var tx=st[0]+.7*Math.sin(st[3]),tz=st[2]+.7*Math.cos(st[3]), key=st[4]+':'+Math.round(tx*50)+','+Math.round(tz*50);
    var tb=coastTables[key]||(coastTables[key]={x:tx,z:tz,people:[],seed:Math.abs(Math.round(tx*41+tz*17))%71});
    var cp=people[people.length-1]; cp.cafeTable=tb; tb.people.push(cp);
  });
  ((window.CORNICHE && CORNICHE.carts) || []).forEach(function (c) {   // each cart's seller, and the people queuing at it
    var oldN=people.length;
    people.push({ mode:'stand', x:c.x + .3, y:c.g, z:c.z + 1.05, yaw:Math.PI + (r3() - .5) * .3, pose:'hold', kind:1, street:1, near:160 });
    for (var k = 0, n = 1 + Math.floor(r3() * 3.4); k < n; k++) { var cx = c.x + (k - (n - 1) / 2) * .75 + (r3() - .5) * .3, cz = c.z - 1.3 - r3() * .9;
      people.push({ mode:'stand', x:cx, y:H.groundY(cx, cz), z:cz, yaw:(r3() - .5) * .9, pose:['rest', 'hold', 'reach', 'rest'][Math.floor(r3() * 4)], kind:k === 1 ? KIDS[Math.floor(r3() * 2)] : (r3() < .55 ? 1 : 0), street:1, near:140, q:.15 + r3() * .8 }); }
    var round=planCartRound(c, SL.cartRounds.length, inBuilding, inRoad);
    if(round){people.length=oldN;SL.cartRounds.push(round);}
  });
  // Choose open, dry sand near the north-beach stop, after cart paths, mats and shelters have staked their places.
  beachSite: for(var sb=0;sb<=140;sb+=2)for(var si=0;si<(sb?2:1);si++){var bx=330+(si?-sb:sb);
    for(var bo=8;bo<=21;bo+=2){var bz=H.beach(bx)+bo;if(!sandOK(bx,bz,4.5))continue;
      var okSite=true;for(var a=-4;a<=4;a+=2)for(var b=-4;b<=4;b+=2){
        var gy=H.groundY(bx+a,bz+b);if(gy<.28||gy>4||inRoad(bx+a,bz+b,1)||inBuilding(bx+a,bz+b,1))okSite=false;}
      if(okSite){SL.weddingBeach=[bx,bz];break beachSite;}
    }}
  CORNICHE.walkSolids=null; // builders and navigation obstacles are not retained by the live scenes
  if(SL.cartRounds.length) makeCartProps();

  (CORNICHE.kioskMouths||[]).forEach(function(k){var cx=k[0],cz=k[1],g=k[2],r=k[3],ux=Math.cos(r),uz=Math.sin(r),d=dist(cx,cz);
    var w={ux:ux,uz:uz,ox:uz,oz:-ux,kiosk:true},tag=profile(cx,cz);
    // A slim strip underneath the existing counter fascia. The plane stays parallel to the original façade.
    shopDoor(d,inside(cx,cz),cx+w.ox*.045,g+1.71,cz+w.oz*.045,1.48,.095,.045,r,tag,cx,cz);
    spill(d,cx,cz,g,w,2.48,2.45);
  });
  // ================= finish: one mesh per look across all the districts =================
  // Each look's pieces from every district go into one buffer, district after district (rows snaking back and forth,
  // so neighbours sit next to each other), each piece a tile with its own box. A frame then draws each look in a call
  // or two, only the districts near and in view, instead of a call per look per district. Under 65536 vertices a buffer.
  var out = [], keys = [], parts = {};
  Object.keys(D0).sort(function (a, b) { var A = D0[a], B = D0[b]; return A.cz - B.cz || (A.cz & 1 ? B.cx - A.cx : A.cx - B.cx); }).forEach(function (k) {
    var d = D0[k], tris = 0, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], mine = [];
    Object.keys(d.b).forEach(function (n) {
      var b = d.b[n]; if (!b.idx.length) return;
      var bl = [1e9, 1e9, 1e9], bh = [-1e9, -1e9, -1e9];
      for (var i = 0; i < b.p.length; i += 3) for (var ax = 0; ax < 3; ax++) { var v = b.p[i + ax]; if (v < bl[ax]) bl[ax] = v; if (v > bh[ax]) bh[ax] = v; }
      for (ax = 0; ax < 3; ax++) { lo[ax] = Math.min(lo[ax], bl[ax]); hi[ax] = Math.max(hi[ax], bh[ax]); }
      tris += b.idx.length / 3; mine.push({ n:n, f:normals(b), b:[bl[0] - .5, bl[1] - .5, bl[2] - .5, bh[0] + .5, bh[1] + .5, bh[2] + .5] });
    });
    d.b = null;   // mine owns the source arrays now, not the entire district builder.
    if (!tris) return;
    var di = out.length;
    out.push({ x:(lo[0] + hi[0]) / 2, y:(lo[1] + hi[1]) / 2, z:(lo[2] + hi[2]) / 2, r:Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + 1, tris:tris });
    mine.forEach(function (q) { if (!parts[q.n]) { parts[q.n] = []; keys.push(q.n); } q.di = di; parts[q.n].push(q); });
  });
  // MeshBuilder.finish's normals, left in the builder's own arrays: merge() copies them into the buffers anyway, so the
  // typed arrays finish() would make for each piece are only garbage to collect
  function normals(b) {
    var i, P = b.p, N = b.n, I = b.idx;
    for (i = 0; i < I.length; i += 3) {
      var ia = I[i] * 3, ib = I[i + 1] * 3, ic = I[i + 2] * 3, ux = P[ib] - P[ia], uy = P[ib + 1] - P[ia + 1], uz = P[ib + 2] - P[ia + 2], vx = P[ic] - P[ia], vy = P[ic + 1] - P[ia + 1], vz = P[ic + 2] - P[ia + 2];
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      N[ia] += nx; N[ia + 1] += ny; N[ia + 2] += nz; N[ib] += nx; N[ib + 1] += ny; N[ib + 2] += nz; N[ic] += nx; N[ic + 1] += ny; N[ic + 2] += nz;
    }
    for (i = 0; i < N.length; i += 3) { var l = Math.sqrt(N[i] * N[i] + N[i + 1] * N[i + 1] + N[i + 2] * N[i + 2]) || 1; N[i] = N[i] / l; N[i + 1] = N[i + 1] / l; N[i + 2] = N[i + 2] / l; }
    return { positions:P, normals:N, uvs:b.uv, indices:I };
  }
  function merge(list) {
    var nv = 0, ni = 0; list.forEach(function (q) { nv += q.f.positions.length / 3; ni += q.f.indices.length; });
    var P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = nv > 65536 ? new Uint32Array(ni) : new Uint16Array(ni), v0 = 0, i0 = 0, tiles = [], bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    list.forEach(function (q) { var f = q.f; q.f = null;   // release this source when its final typed packet has copied it
      P.set(f.positions, v0 * 3); N.set(f.normals, v0 * 3); U.set(f.uvs, v0 * 2);
      for (var i = 0; i < f.indices.length; i++) I[i0 + i] = f.indices[i] + v0;
      tiles.push({ s:i0, n:f.indices.length, b:q.b, di:q.di });
      for (var a = 0; a < 3; a++) { bb[a] = Math.min(bb[a], q.b[a]); bb[a + 3] = Math.max(bb[a + 3], q.b[a + 3]); }
      v0 += f.positions.length / 3; i0 += f.indices.length; });
    var o = E.upload({ positions:P, normals:N, uvs:U, indices:I, tiles:tiles, bb:bb });
    o.all = tiles; o.vis = []; return o;
  }
  // the light pools go last: they are see-through and write no depth, so everything solid must be down first
  keys.sort(function (a, b) { return (a === 'spill') - (b === 'spill'); });
  SL.looks = keys.map(function (n) {
    var chunks = [], cur = [], nv = 0;
    parts[n].forEach(function (q) { var v = q.f.positions.length / 3;
      if (cur.length && nv + v > 65535) { chunks.push(merge(cur)); cur = []; nv = 0; }
      cur.push(q); nv += v; });
    if (cur.length) chunks.push(merge(cur));
    return { n:n, chunks:chunks };
  });
  SL.districts = out; SL.counts = counts;
  (TRS.kinds||[]).forEach(function(K){var a=K.all;
    for(var j=0;j<a.length;j+=8){var x=a[j],z=a[j+2];if(x< -269||x>337||z<222||z>456||(!inRoad(x,z,5)&&!inPark(x,z,1)))continue;
      var h=Math.abs(Math.round(x*27+z*31)),ang=(h%19)*.33;
      for(var k=0;k<4;k++){var theta=ang+k*1.58,ux=Math.cos(theta),uz=Math.sin(theta);
        gCandidates.push([x+ux*2.85,z+uz*2.85,-uz,ux,'treebed',h]);}}});
  STREETGREEN.build(gCandidates,gDoors,function(x,z,rad){
    return x>=-266&&x<334&&z>=225&&z<453 && !nearPlace(x,z,15) && !inRoad(x,z,rad+.45) &&
      !inBuilding(x,z,rad+.08) && !inPark(x,z,rad) && occFree(x,z,rad) && H.groundY(x,z)>.45;
  });
  gCandidates=null;gDoors=null;

  // everything is in the buffers now. The functions kept from here (SL.faceY and the rest) hold this whole scope alive,
  // so let go of the builders by hand, and of what the other builders lent us to keep clear of: some 190 MB on a phone
  for (var dk in D0) D0[dk].b = null; parts = null; keys = null; OCC.clear(); farBlocks.length = 0; for (var lb in lifeBalc) delete lifeBalc[lb];
  return out;
};

// A horse, a dromedary or a donkey, standing on the origin and facing +z, built as the beach photographs show them:
// the body a loft of oval rings (deep chest, tucked flank, the camel's one hump grown out of its back), the neck a
// curve (the camel's dipping low then rising to a level head), jointed legs in eight poses of a walk (the camel
// paces, both legs of a side together; the horse and donkey walk in four beats), and the beach tack: a saddle cloth
// in red with bands of colour and a fringe of tassels, the camel's striped rug over its withers, a halter, the lead.
var NL = 8;
function animalMesh(kind) {
  var camel = kind === 'camel', donkey = kind === 'donkey';
  var body = new E.MeshBuilder(), dark = new E.MeshBuilder(), tack = new E.MeshBuilder(), tack2 = new E.MeshBuilder(), tack3 = new E.MeshBuilder();
  function bez(P, t) { var u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; return [0, a * P[0][0] + b * P[1][0] + c * P[2][0] + d * P[3][0], a * P[0][1] + b * P[1][1] + c * P[2][1] + d * P[3][1]]; }
  // a tube whose rings are ovals: side (x) radius rx, up radius top, down radius bot; the ring's own frame keeps x level
  function frameOf(path) { return function (t) { var e = .01, p0 = path(Math.max(0, t - e)), p1 = path(Math.min(1, t + e)), ty = p1[1] - p0[1], tz = p1[2] - p0[2], l = Math.hypot(ty, tz) || 1;
    ty /= l; tz /= l; return { tangent:[0, ty, tz], side:[1, 0, 0], inward:[0, tz, -ty] }; }; }
  function oval(b, path, shape, sides, rings) {   // shape(t) -> [rx, up, down]
    E.appendMesh(b, E.makeTube(path, null, sides, rings, frameOf(path), function (t, a) {
      var s = shape(t), c = Math.cos(a), sn = Math.sin(a), ry = sn > 0 ? s[1] : s[2];
      return 1 / Math.sqrt(c * c / (s[0] * s[0] + 1e-6) + sn * sn / (ry * ry + 1e-6)); }));
  }
  function cap(t, p) { return Math.pow(Math.max(0, Math.sin(Math.PI * t)), p || .4); }
  function g(z, c, w) { return Math.exp(-((z - c) / w) * ((z - c) / w)); }
  function rod(b, a, c, r0, r1, sides) { E.appendMesh(b, E.tube(function (s) { return [a[0] + (c[0] - a[0]) * s, a[1] + (c[1] - a[1]) * s, a[2] + (c[2] - a[2]) * s]; }, function (s) { return r0 + (r1 - r0) * s; }, sides || 5, 1, [1, 0, 0])); }
  // ---- the measurements ----
  var S = camel ? { z0:-1.0, z1:.95, yc:function (z) { return 1.50 + .04 * g(z, .3, .4) - .12 * Math.max(0, z - .55); },
      rx:function (z) { return .34 + .08 * g(z, .2, .55); }, top:function (z) { return .32 + .36 * g(z, -.05, .34) + .03 * g(z, .55, .2); },
      bot:function (z) { return .40 + .07 * g(z, .45, .3) - .06 * g(z, -.5, .3); },
      neck:[[1.66, .58], [1.16, 1.30], [1.52, 1.78], [2.06, 1.62]], nr:function (t) { return .27 - .15 * t; }, nw:.72,
      head:[[2.10, 1.56], [2.13, 1.78], [2.05, 1.98], [1.96, 2.12]], hr:function (t) { return .15 - .065 * t; },
      fore:{ x:.19, z:.42, y:1.32, seg:[[.72, 0, .16, .09], [.58, 0, .075, .058]] },
      hind:{ x:.17, z:-.62, y:1.42, seg:[[.56, .28, .20, .11], [.50, -.38, .09, .065], [.45, 0, .065, .056]] },
      A:.24, foot:.04, gait:[0, .5, 0, .5] }
    : donkey ? { z0:-.62, z1:.55, yc:function (z) { return .86 + .02 * g(z, .3, .3); },
      rx:function (z) { return .21 + .03 * g(z, -.05, .4); }, top:function (z) { return .21 + .02 * g(z, -.4, .2); },
      bot:function (z) { return .25 + .02 * g(z, .05, .3) - .03 * g(z, -.35, .2); },
      neck:[[.96, .42], [1.10, .58], [1.24, .66], [1.30, .72]], nr:function (t) { return .17 - .07 * t; }, nw:.62,
      head:[[1.36, .70], [1.30, .82], [1.16, .95], [1.04, 1.04]], hr:function (t) { return .10 - .035 * t; },
      fore:{ x:.11, z:.36, y:.74, seg:[[.36, 0, .06, .04], [.34, 0, .035, .03]] },
      hind:{ x:.11, z:-.42, y:.86, seg:[[.32, .3, .10, .055], [.30, -.4, .05, .035], [.30, 0, .032, .03]] },
      A:.30, foot:.05, gait:[.25, .75, 0, .5] }
    : { z0:-.86, z1:.80, yc:function (z) { return 1.22 + .02 * g(z, .4, .3); },
      rx:function (z) { return .26 + .04 * g(z, -.05, .45); }, top:function (z) { return .28 + .06 * g(z, .45, .16) + .03 * g(z, -.55, .2); },
      bot:function (z) { return .33 + .02 * g(z, .1, .4) - .05 * g(z, -.5, .22); },
      neck:[[1.36, .56], [1.62, .82], [1.92, .96], [2.04, 1.04]], nr:function (t) { return .26 - .13 * t; }, nw:.58,
      head:[[2.10, 1.04], [1.94, 1.14], [1.74, 1.27], [1.58, 1.38]], hr:function (t) { return .125 - .045 * t; },
      fore:{ x:.15, z:.48, y:1.04, seg:[[.46, 0, .09, .055], [.44, 0, .05, .042]] },
      hind:{ x:.15, z:-.56, y:1.22, seg:[[.46, .30, .15, .08], [.42, -.40, .07, .05], [.40, 0, .045, .04]] },
      A:.28, foot:.08, gait:[.25, .75, 0, .5] };
  var L = S.z1 - S.z0;
  function kAt(z) { return cap((z - S.z0) / L, .42); }
  function rxK(z) { return S.rx(z) * kAt(z); }
  function topK(z) { return S.top(z) * kAt(z); }
  function torsoAt(t) { var z = S.z0 + L * t; return [0, S.yc(z), z]; }
  oval(body, torsoAt, function (t) { var z = S.z0 + L * t, k = cap(t, .42); return [S.rx(z) * k, S.top(z) * k, S.bot(z) * k]; }, 10, 14);
  var neckAt = function (t) { return bez(S.neck, t); };
  oval(body, neckAt, function (t) { var r = S.nr(t); return [r * S.nw, r, r]; }, 8, 7);
  var headAt = function (t) { return bez(S.head, t); };
  oval(body, headAt, function (t) { var r = S.hr(t) * cap(t * .92 + .08, .3); return [r * .78, r, r * (camel ? 1.05 : .95)]; }, 8, 5);
  // the haunches and the shoulders, so the legs grow out of the body instead of being stuck on under it
  var sc = donkey ? .62 : 1;
  [-1, 1].forEach(function (sd) {
    [[S.hind, .15, .26, .36, .26], [S.fore, .12, .28, .30, .19]].forEach(function (q) { var G = q[0], cx = sd * G.x * .85, cy = G.y - .12 * sc, cz = G.z;
      oval(body, function (t) { return [cx, cy, cz - q[4] * sc + 2 * q[4] * sc * t]; }, function (t) { var k = cap(t, .5); return [q[1] * sc * k, q[2] * sc * k, q[3] * sc * k]; }, 7, 4); });
  });
  var hd = S.head, poll = hd[0], muz = hd[3];
  // ears, eyes, nostrils
  [-1, 1].forEach(function (s) {
    var eh = camel ? .10 : donkey ? .30 : .16, ew = camel ? .05 : donkey ? .08 : .05;
    E.appendMesh(body, E.tube(function (u) { return [s * (.06 + u * (camel ? .06 : .04)), poll[0] + .05 + u * eh, poll[1] - .02 - u * .03]; }, function (u) { return ew * (1 - u * .85); }, 4, 1, [0, 0, 1]));
    var ey = bez(hd, .32); E.addRotBox(dark, s * S.hr(.32) * .74, ey[1] + .03, ey[2], .03, .035, .05, 0, 1);
    E.addRotBox(dark, s * .045, muz[0] + .0, muz[1] - .01, .025, .03, .04, 0, 1);
  });
  // the tail
  if (camel) E.appendMesh(dark, E.tube(function (u) { return [0, 1.62 - u * .62, S.z0 + .02 - u * .08]; }, function (u) { return .035 + (u > .75 ? .03 : 0); }, 4, 3, [1, 0, 0]));
  else E.appendMesh(dark, E.tube(function (u) { var y0 = S.yc(S.z0) + S.top(S.z0 + .1) * .7; return [0, y0 - u * (y0 - (donkey ? .45 : .62)), S.z0 + .02 - Math.sin(u * 1.6) * (donkey ? .10 : .22)]; },
    function (u) { return donkey ? .025 + (u > .8 ? .04 : 0) : .05 + .05 * Math.sin(u * 3.0); }, 5, 4, [1, 0, 0]));
  // the mane along the crest of the neck (horse, donkey), and the camel's shaggy hump top and throat
  if (!camel) E.appendMesh(dark, E.makeTube(function (t) { var p = neckAt(.08 + t * .9), f = frameOf(neckAt)(.08 + t * .9), r = S.nr(.08 + t * .9);
      return [0, p[1] + f.inward[1] * r * .88, p[2] + f.inward[2] * r * .88]; }, null, 4, 6, frameOf(neckAt), function (t, a) { var c = Math.cos(a), s = Math.sin(a); return 1 / Math.sqrt(c * c / .0009 + s * s / ((donkey ? .05 : .085) * (donkey ? .05 : .085))); }));
  // ---- the tack ----
  // the cloth: following the body's own oval a little proud of it, from the back over and down both sides, in bands
  var cloth = camel ? [-.52, .38, -.55] : donkey ? [-.22, .18, -.3] : [-.34, .24, -.45], bandW = camel ? .13 : .11, hem = camel ? .20 : .12;
  function surf(z, a, out) { var t = (z - S.z0) / L, k = cap(t, .42), c = Math.cos(a), sn = Math.sin(a), rx = S.rx(z) * k + out, ry = (sn > 0 ? S.top(z) : S.bot(z)) * k + out;
    var rr = 1 / Math.sqrt(c * c / (rx * rx) + sn * sn / (ry * ry)); return [c * rr, S.yc(z) + sn * rr, z]; }
  var nb = Math.max(3, Math.round((cloth[1] - cloth[0]) / bandW)), NA = 10, a0 = cloth[2], a1 = Math.PI - a0;
  for (var bI = 0; bI < nb; bI++) {
    var za = cloth[0] + (cloth[1] - cloth[0]) * bI / nb, zb = cloth[0] + (cloth[1] - cloth[0]) * (bI + 1) / nb;
    var edge = bI === 0 || bI === nb - 1, m = edge ? tack2 : (bI % 3 === 1 ? tack3 : tack);
    var ra = [], rb = [];
    for (var ai = 0; ai <= NA; ai++) { var aa = a0 + (a1 - a0) * ai / NA; ra.push(m.add(surf(za, aa, .03))); rb.push(m.add(surf(zb, aa, .03))); }
    for (ai = 0; ai < NA; ai++) m.quad(ra[ai], rb[ai], rb[ai + 1], ra[ai + 1]);
    [a0, a1].forEach(function (aa, si) {   // the skirt hanging straight down from each side, its hem in the border colour
      var pa = surf(za, aa, .03), pb = surf(zb, aa, .03), lo = Math.min(pa[1], pb[1]) - hem;
      var q = [m.add(pa), m.add(pb), m.add([pb[0], lo, zb]), m.add([pa[0], lo, za])]; m.quad(q[0], q[1], q[2], q[3]);
      E.addRotBox(tack2, pa[0], lo + .025, (za + zb) / 2, .02, .05, zb - za + .005, 0, 2);
      for (var tq = 0; tq < 2; tq++) { var tz = za + (zb - za) * (tq + .5) / 2;   // the tassels
        E.addRotBox(tq ? tack3 : tack2, pa[0] * 1.02, lo - .07, tz, .035, .10, .035, 0, 3); }
    });
  }
  if (camel) {
    // the saddle on the hump: a padded seat, a wooden post before and behind for the children to hold
    var hy = S.yc(-.05) + S.top(-.05) + .03;
    oval(tack2, function (t) { return [0, hy + .02, -.42 + .78 * t]; }, function (t) { var k = cap(t, .3); return [.30 * k, .08 * k, .05 * k]; }, 8, 4);
    rod(dark, [0, hy - .02, .36], [0, hy + .30, .40], .035, .03, 5); rod(dark, [0, hy - .02, -.46], [0, hy + .24, -.50], .035, .03, 5);
    E.appendMesh(dark, E.createOrb([0, hy + .32, .40], .05, 1));
    // the striped rug over the withers, in front of the hump, hanging low on both sides
    var rz = .54, rug = [tack3, dark, tack, dark, tack2, dark, tack, tack3, dark, tack];
    for (var ri = 0; ri < rug.length; ri++) {
      var u0 = ri / rug.length, u1 = (ri + 1) / rug.length;
      [-1, 1].forEach(function (s) {
        var top = S.yc(rz) + topK(rz) * .55, ya = top - u0 * (top - .78), yb = top - u1 * (top - .78), x = s * (rxK(rz) + .035), mm = rug[ri];
        mm.quad(mm.add([x, ya, rz - .17]), mm.add([x, ya, rz + .17]), mm.add([x, yb, rz + .17]), mm.add([x, yb, rz - .17]));
        if (ri === rug.length - 1) for (var f = 0; f < 4; f++) E.addRotBox(f % 2 ? tack : tack2, x, .72, rz - .13 + f * .087, .02, .12, .03, 0, 4);
      });
    }
    var rr0 = surf(rz, .3, .05), rr1 = surf(rz, Math.PI - .3, .05);   // and over the top of the withers
    for (var a2 = 0; a2 < 6; a2++) { var A0 = .3 + (Math.PI - .6) * a2 / 6, A1 = .3 + (Math.PI - .6) * (a2 + 1) / 6, mm2 = a2 % 2 ? dark : tack3, p0 = surf(rz, A0, .05), p1 = surf(rz, A1, .05);
      mm2.quad(mm2.add([p0[0], p0[1], rz - .17]), mm2.add([p0[0], p0[1], rz + .17]), mm2.add([p1[0], p1[1], rz + .17]), mm2.add([p1[0], p1[1], rz - .17])); }
    [rr0, rr1].forEach(function (p) { var mm = tack3; mm.quad(mm.add([p[0], p[1], rz - .17]), mm.add([p[0], p[1], rz + .17]), mm.add([Math.sign(p[0]) * (rxK(rz) + .035), S.yc(rz) + topK(rz) * .55, rz + .17]), mm.add([Math.sign(p[0]) * (rxK(rz) + .035), S.yc(rz) + topK(rz) * .55, rz - .17])); });
  } else {
    // the saddle: a leather seat on the cloth, a pommel before; a breast collar across the chest with tassels
    var sy = S.yc(-.05) + S.top(-.05) + .03;
    oval(dark, function (t) { return [0, sy, (donkey ? -.16 : -.26) + (donkey ? .30 : .44) * t]; }, function (t) { var k = cap(t, .3); return [(donkey ? .16 : .22) * k, .06 * k, .05 * k]; }, 8, 4);
    E.appendMesh(dark, E.createOrb([0, sy + .07, donkey ? .13 : .17], .05, 1.2));
    var cz = S.z1 - (donkey ? .14 : .22), cy = S.yc(cz) + .02;
    for (var ci = 0; ci < 9; ci++) { var ang = -1.3 + 2.6 * ci / 8, ang2 = -1.3 + 2.6 * (ci + 1) / 8, R = rxK(cz) + .03;
      rod(tack2, [Math.sin(ang) * R, cy - Math.cos(ang) * .05, cz + Math.cos(ang) * .14], [Math.sin(ang2) * R, cy - Math.cos(ang2) * .05, cz + Math.cos(ang2) * .14], .03, .03, 4);
      if (ci % 2 === 0) E.addRotBox(ci % 4 ? tack3 : tack, Math.sin(ang) * R, cy - .11, cz + Math.cos(ang) * .14 + .01, .04, .13, .04, ang, 5); }
  }
  // the halter: a band round the nose and one behind the ears, a red pompom on each cheek
  var nzA = bez(hd, .78), nzB = bez(hd, .06);
  [[nzA, S.hr(.78) * 1.08], [nzB, S.hr(.06) * 1.04]].forEach(function (h) { var p = h[0], r = h[1];
    E.appendMesh(dark, E.tube(function (u) { var a = u * 6.2832; return [Math.cos(a) * r * .8, p[1] + Math.sin(a) * r, p[2]]; }, function () { return .018; }, 3, 10, [0, 0, 1])); });
  [-1, 1].forEach(function (s) { var p = bez(hd, .45); E.appendMesh(tack, E.createOrb([s * S.hr(.45) * .85, p[1] - .02, p[2]], .045, 1)); });
  // the lead rope, sagging from the nose band to the man's hand (he walks at x .9, lead ahead)
  var lead = camel ? 2.6 : donkey ? 1.6 : 1.9, hand = [.72, .98, lead - .05], nose = [0, nzA[1] - S.hr(.78), nzA[2]];
  var rope = new E.MeshBuilder();
  E.appendMesh(rope, E.tube(function (u) { return [nose[0] + (hand[0] - nose[0]) * u, nose[1] + (hand[1] - nose[1]) * u - Math.sin(u * Math.PI) * .22, nose[2] + (hand[2] - nose[2]) * u]; }, function () { return .012; }, 3, 6, [0, 1, 0]));
  // ---- the legs, posed through a walk ----
  var legs = [], hooves = [];
  for (var f = 0; f < NL; f++) {
    var lb = new E.MeshBuilder(), hb = new E.MeshBuilder();
    [[S.fore, -1, 0], [S.fore, 1, 1], [S.hind, -1, 2], [S.hind, 1, 3]].forEach(function (Lg) {
      var G = Lg[0], sd = Lg[1], p = (f / NL + S.gait[Lg[2]]) % 1, st = .62, th, flex;
      if (p < st) { th = S.A * (1 - 2 * p / st); flex = 0; } else { var u = (p - st) / (1 - st); th = S.A * (-1 + 2 * M.smooth(u)); flex = Math.sin(Math.PI * u); }
      var fore = G === S.fore, pts = [[sd * G.x, G.y, G.z]];
      G.seg.forEach(function (sg, si) {
        var a = th + sg[1] + (fore ? (si === 1 ? -flex * 1.05 : flex * .22) : (si === 0 ? flex * .22 : si === 1 ? -flex * .45 : flex * .32));
        var q = pts[pts.length - 1]; pts.push([q[0], q[1] - Math.cos(a) * sg[0], q[2] + Math.sin(a) * sg[0]]);
      });
      var end = pts[pts.length - 1], want = S.foot + (flex ? flex * (camel ? .10 : .08) : 0), k = (G.y - want) / (G.y - end[1]);
      if (!flex) pts.forEach(function (q) { q[1] = G.y - (G.y - q[1]) * k; });
      G.seg.forEach(function (sg, si) { rod(lb, pts[si], pts[si + 1], sg[2], sg[3], si ? 5 : 6); });
      var e = pts[pts.length - 1];
      if (camel) E.appendMesh(lb, E.createOrb([e[0], e[1] - .015, e[2] + .05], .11, .35));   // the broad soft foot
      else rod(hb, [e[0], e[1] + .02, e[2]], [e[0], e[1] - S.foot + .005, e[2] + .02], G.seg[G.seg.length - 1][3] * 1.05, G.seg[G.seg.length - 1][3] * 1.35, 6);   // the hoof
    });
    legs.push(E.upload(lb.finish())); hooves.push(hb.idx.length ? E.upload(hb.finish()) : null);
  }
  var hyTop = camel ? S.yc(-.05) + S.top(-.05) + .10 : S.yc(-.05) + S.top(-.05) + .09;
  var A = { body:E.upload(body.finish()), dark:E.upload(dark.finish()), tack:E.upload(tack.finish()), tack2:E.upload(tack2.finish()), tack3:E.upload(tack3.finish()), rope:E.upload(rope.finish()),
    legs:legs, hooves:hooves, seat:hyTop, lead:lead, stride:2 * (S.fore.y - S.foot) * Math.sin(S.A) / .62 };
  return A;
}
// a goat (the black Baladi goat of the Gaza yards: lop ears, short horns swept back) and a hen, small meshes to be copied
function goatMesh() {
  var b = new E.MeshBuilder();
  E.appendMesh(b, E.tube(function (t) { return [0, .52 + Math.sin(t * Math.PI) * .02, -.38 + .76 * t]; }, function (t) { return .17 * Math.pow(Math.sin(Math.PI * (t * .9 + .05)), .45); }, 7, 6, [1, 0, 0]));
  E.appendMesh(b, E.tube(function (t) { return [0, .58 + .24 * t, .28 + .14 * t]; }, function (t) { return .075 - .02 * t; }, 6, 1, [1, 0, 0]));
  E.appendMesh(b, E.tube(function (t) { return [0, .86 - .14 * t, .40 + .20 * t]; }, function (t) { return (.075 - .035 * t) * (t > .9 ? .5 : 1); }, 6, 2, [1, 0, 0]));
  [-1, 1].forEach(function (s) {
    E.appendMesh(b, E.tube(function (t) { return [s * (.06 + t * .10), .84 - t * .12, .42 - t * .02]; }, function (t) { return .035 * (1 - t * .5); }, 4, 1, [0, 0, 1]));   // the ears, hanging
    E.appendMesh(b, E.tube(function (t) { return [s * (.035 + t * .03), .92 + Math.sin(t * 1.4) * .10, .38 - t * .14]; }, function (t) { return .02 * (1 - t * .8); }, 4, 2, [1, 0, 0]));   // the horns
    [.26, -.28].forEach(function (z) { E.appendMesh(b, E.tube(function (t) { return [s * .08, .48 - t * .48, z + (z > 0 ? .02 : -.02) * t]; }, function (t) { return .035 - t * .012; }, 4, 1, [1, 0, 0])); });
  });
  E.appendMesh(b, E.tube(function (t) { return [0, .58 + t * .12, -.38 - t * .06]; }, function (t) { return .03 * (1 - t * .6); }, 4, 1, [1, 0, 0]));   // the tail, up
  return b.finish();
}
function henMesh() {
  var b = new E.MeshBuilder();
  E.appendMesh(b, E.tube(function (t) { return [0, .20 + t * .05, -.13 + .24 * t]; }, function (t) { return .11 * Math.pow(Math.sin(Math.PI * (t * .9 + .05)), .5); }, 6, 3, [1, 0, 0]));
  E.appendMesh(b, E.createOrb([0, .34, .12], .055, 1));
  E.addRotBox(b, 0, .30, -.15, .03, .14, .09, 0, 1);   // the tail feathers
  E.addRotBox(b, 0, .36, .19, .02, .02, .05, 0, 1);    // the beak
  [-1, 1].forEach(function (s) { E.addRotBox(b, s * .04, .07, 0, .015, .14, .015, 0, 1); });
  return b.finish();
}
var ANIM = {};
SL.animal = function (kind) { return ANIM[kind] || (ANIM[kind] = animalMesh(kind)); };
SL.NL = NL;

// the goods out on the pavement catch the shop's light after dark, as the people do (the shader's ao 4)
var GOODS = { plasW:1, plasR:1, plasB:1, plasY:1, plasG:1, fruitO:1, fruitR:1, fruitG:1, gas:1, melon:1, glass:1, brass:1 }, GOODS_LIT = { ao:4 };
var SHOP_LIT = { shopIn:[1.0, .80, .52], shopInC:[.86, .94, 1.0] };
var ALL = [[0, 0, 0, 1], [0, 0, 0, 1], [0, 0, 0, 1], [0, 0, 0, 1], [0, 0, 0, 1], [0, 0, 0, 1]];   // planes nothing is behind
SL.draw = function (eye, FR, night, dayT, t, CRD) {
  if (!SL.districts) return;
  var tris = 0, K = window.LOADK || 1, lit = M.clamp(((night || 0) - .2) * 2.5, 0, 1), DS = SL.districts, dd = SL._dd || (SL._dd = new Float32Array(DS.length));
  for (var i = 0; i < DS.length; i++) { var d = DS[i]; dd[i] = Math.hypot(d.x - eye[0], d.z - eye[2]) - d.r;   // how far each district is; out of view: never
    if (dd[i] > 470 * K || !E.sphereIn(FR, d.x, d.y, d.z, d.r)) dd[i] = 1e9; }
  var P0 = E.cullP; if (!P0) E.cullP = ALL;   // the tiles are drawn by the list below even with no frustum
  SL.looks.forEach(function (Lk) {
    var n = Lk.n, far = (FAR[n] || 300) * K, near = n === 'parL' ? FAR.par * K : -1e9, L = LOOK[n];
    if (n === 'spill' && !(lit > 0)) return;
    Lk.chunks.forEach(function (m) {
      var T = m.all, V = m.vis; V.length = 0;
      for (var j = 0; j < T.length; j++) { var e = dd[T[j].di]; if (e <= far && e > near) { V.push(T[j]); tris += T[j].n / 3; } }
      if (!V.length) return;
      m.tiles = V;
      if (n === 'spill') { E.gl.depthMask(false); E.draw(m, [1.0, .72, .40], [1.0, .78, .46], 9, { seed:161, alpha:.68 * lit }); E.gl.depthMask(true); return; }
      if (lit > 0 && (n === 'shopIn' || n === 'shopInC')) { var SC = SHOP_LIT[n]; E.draw(m, M.mixVec(L[0], SC, lit), M.mixVec(L[1], SC, lit), 9, { seed:64 }); return; }
      E.draw(m, L[0], L[1], L[2], L[3] ? { seed:L[3], farSky:L[3] === 58 ? 1 : 0 } : (GOODS[n] ? GOODS_LIT : undefined));
    });
  });
  E.cullP = P0;
  SL.tris = tris;
  if (!CRD || !window.PEOPLE) return;
  drawLife(eye, FR, night, t || 0, CRD, dayT == null ? .5 : dayT);
};
// how full the corniche is at time of day dx (0.22 sunrise, 0.78 sunset): a third by day, filling from late afternoon,
// full from just after sunset until near midnight, then emptying through the small hours
SL.occ = function (dx) {
  if (dx < .22) return .04 * (1 - dx / .22);
  if (dx < .66) return .34;
  if (dx < .80) return M.mix(.34, .96, (dx - .66) / .14);
  if (dx < .93) return .96;
  return M.mix(.96, .06, Math.min(1, (dx - .93) / .08));
};
// the beach in summer, from the photographs: the children in bright T-shirts and dresses, bareheaded; the young men
// in coloured shirts; the women in a dark jilbab with a coloured scarf
var TEE = [[.86, .14, .12], [.96, .78, .14], [.16, .40, .78], [.20, .62, .34], [.96, .96, .94], [.94, .44, .10], [.92, .42, .62], [.18, .70, .80], [.10, .10, .12]];
var JILBAB = [[.07, .07, .09], [.12, .14, .26], [.24, .18, .14], [.20, .24, .20], [.30, .10, .14]];
var HIJAB = [[.92, .48, .64], [.46, .70, .90], [.95, .94, .90], [.84, .76, .62], [.66, .52, .80], [.52, .80, .70], [.94, .80, .30], [.10, .10, .12]];
function beachClothes(w, r) {
  if (w.kind === 2 || w.kind === 3) { w.thobe = TEE[Math.floor(r() * TEE.length)]; w.cover = w.net = w.hair; }
  else if (w.kind === 1) { if (r() < .6) w.thobe = TEE[Math.floor(r() * TEE.length)]; if (r() < .55) w.cover = w.net = w.hair; }
  else { w.thobe = JILBAB[Math.floor(r() * JILBAB.length)]; w.cover = HIJAB[Math.floor(r() * HIJAB.length)]; }
}
// one animal: its coat, the dark parts (mane, tail, halter, saddle leather), the cloth in three colours, the legs in
// the walk's pose fr, the hooves; the rope only when a man is leading it
function animalDraw(A, col, tk, off, off0, yaw, fr, rope) {
  var o = { off:off, yaw:yaw }, o0 = { off:off0, yaw:yaw }, dk = [.17, .11, .07];
  E.draw(A.body, col, M.mixVec(col, [1, 1, 1], .12), 0, o);
  E.draw(A.dark, dk, dk, 0, o);
  if (rope) E.draw(A.rope, [.30, .24, .16], [.30, .24, .16], 0, o);
  E.draw(A.tack, tk[0], tk[0], 0, o); E.draw(A.tack2, tk[1], tk[1], 0, o); E.draw(A.tack3, tk[2], tk[2], 0, o);
  E.draw(A.legs[fr], col, col, 0, o0);
  if (A.hooves[fr]) E.draw(A.hooves[fr], [.10, .09, .08], [.10, .09, .08], 0, o0);
}
SL.animalDraw = animalDraw;
// Corniche rounds: these little scenes are interpretations of the shops and food already modelled here,
// not accounts of named people. No inventory, new map pins or modal overlay. Animation time is in seconds.
function planCartRound(c,id,bld,road){
  var near=(CORNICHE.walkSolids||[]).filter(function(q){return Math.abs(q[0]-c.x)<23&&Math.abs(q[1]-c.z)<23;});
  function clear(x,z){
    if(bld(x,z,.32)||road(x,z,.35))return false;
    var h=H.groundY(x,z); if(!Number.isFinite(h)||h<.42)return false;
    // The existing square light pool around the cart is marked occupied; use true physical footprints there.
    if((Math.abs(x-c.x)>4.3||Math.abs(z-c.z)>4.0)&&!occFree(x,z,.21))return false;
    for(var i=0;i<near.length;i++){var q=near[i],a=x-q[0],b=z-q[1];
      if(Math.abs(a*q[4]+b*q[5])<q[2]+.23&&Math.abs(-a*q[5]+b*q[4])<q[3]+.23)return false;
    }
    return true;
  }
  var salt=Math.abs(Math.round(c.x*7+c.z*3))%97, sg=salt%2?1:-1;
  // Try a lane on both sides. The customer's feet follow sampled ground, including the change of grade.
  // Prefer a long path to the side of the cart where the customer stays visible from above.
  for(var L=9;L>=3.5;L-=1.1)for(var a=0;a<7;a++)for(var s=0;s<2;s++){
    var ang=[.94,1.25,.62,.31,1.49,.12,0][a]*(s?-sg:sg);
    var ux=Math.sin(ang),uz=-Math.cos(ang),x0=c.x+.13,z0=c.z-.94,ex=x0+ux*L,ez=z0+uz*L;
    var n=Math.ceil(L/.32),ys=[],bad=false;
    for(var j=0;j<=n;j++){var u=j/n,x=x0+ux*L*u,z=z0+uz*L*u,h=H.groundY(x,z);
      if(!clear(x,z)||(j&&Math.abs(h-ys[j-1])>.21)){bad=true;break;}ys.push(h);}
    if(bad)continue;
    var fx,fz,fy,canPair=false;
    for(var side=1;side>=-1;side-=2){
      fx=ex+uz*.87*side;fz=ez-ux*.87*side;fy=H.groundY(fx,fz);
      if(clear(fx,fz)&&Math.abs(fy-ys[n])<.28){canPair=true;break;}
    }
    var k=(salt%3===0?1:0),peer=(salt%2?3:0),period=2*L/(.85+(salt%7)*.05)+14+(salt%9);
    return {c:c,x0:x0,z0:z0,ux:ux,uz:uz,len:L,ys:ys,fx:fx,fz:fz,fy:fy,pair:canPair,seed:salt,
      yawOut:Math.atan2(ux,uz),yawIn:Math.atan2(-ux,-uz),hop:L/(.85+(salt%7)*.05),period:period,
      seen:0,outfits:[],kinds:[1,k,peer]};
  }
  return null; // A truly cramped cart keeps its seated/standing authored queue, not a walker through a kiosk.
}
function makeCartProps(){
  // The paper cup has its tea/lupins at the rim. Corn shows pale husk peeled down one side.
  function unit(kind){
    var A=new E.MeshBuilder(),B=new E.MeshBuilder();
    if(kind===0){
      E.appendMesh(A,E.tube(function(u){return [0,.14*u,0]},function(u){return .025+.014*Math.sin(u*Math.PI)},8,5,[1,0,0]));
      E.addRotBox(B,-.015,-.012,.004,.040,.081,.025,-.2,1); E.addRotBox(B,.015,-.007,.006,.022,.068,.024,.25,1);
    } else {
      E.appendMesh(A,E.tube(function(u){return [0,u*.095,0]},function(u){return .029+.013*u},8,2,[1,0,0]));
      var ring=[],ctr=B.add([0,.09,0]);for(var i=0;i<8;i++)ring.push(B.add([.038*Math.cos(i*Math.PI*.25),.09,.038*Math.sin(i*Math.PI*.25)]));
      for(i=0;i<8;i++){B.tri(ctr,ring[(i+1)%8],ring[i]);}
    }
    return [E.upload(A.finish()),E.upload(B.finish())];
  }
  SL.streetProps=[unit(0),unit(1)]; // same cup mould for tea and termis; the contents differ
  function tool(kind){
    var b=new E.MeshBuilder();
    function rod(a,c,r,n){E.appendMesh(b,E.tube(function(u){return [M.mix(a[0],c[0],u),M.mix(a[1],c[1],u),M.mix(a[2],c[2],u)]},function(){return r},n||6,1));}
    if(kind===0){ // scissor tongs over the corn pot
      [-1,1].forEach(function(side){rod([-.028*side,.07,-.08],[.041*side,-.045,.13],.010); E.addRotBox(b,.041*side,-.045,.14,.033,.012,.065,0,1);});
    }else if(kind===1){ // a shallow dipper and handle for the lupins
      rod([0,.12,-.12],[0,0,.13],.012);
      E.appendMesh(b,E.createOrb([0,-.012,.14],.058,.38));
    }else{ // a small brass serving pot; its turned spout tips over a cup
      E.appendMesh(b,E.createOrb([0,0,0],.091,1.25));
      E.appendMesh(b,E.tube(function(u){return [0,.043+u*.065,-.025]},function(u){return .06-.014*u},8,2,[1,0,0]));
      rod([0,-.014,.052],[0,.05,.12],.021); rod([0,.05,.12],[0,.07,.16],.015);
      rod([0,.055,-.062],[0,.037,-.118],.012);rod([0,.037,-.118],[0,-.022,-.077],.012);
    }
    return E.upload(b.finish());
  }
  SL.streetTools=[tool(0),tool(1),tool(2)];
  var stream=new E.MeshBuilder();E.appendMesh(stream,E.tube(function(u){return [0,-.105*u,0]},function(u){return .006-u*.003},5,1,[1,0,0]));SL.streetPour=E.upload(stream.finish());

}
function clampRound(x){return x<0?0:x>1?1:x;}
function blendYaw(a,b,u){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*clampRound(u);}
function roundHours(k,d,seed){
  var dawn=.219+(seed%6)*.0007, open=k===2?dawn+.018:k===0?.352+(seed%7)*.002:.378+(seed%6)*.002;
  var close=.934+(seed%9)*.002;
  if(d<open-.025||d>close+.011)return 'closed';
  if(d<open)return 'set';
  if(d>close)return 'pack';
  if(d<.34)return 'morning';
  if(d>.677)return 'evening';
  return 'noon';
}
function cartState(r,t,dx){
  var h=roundHours(r.c.kind,dx,r.seed);
  if(h==='closed')return null;
  var c=r.c,stage, u=0,fac=0,seller='rest',buyer='rest', pal='rest', item=0,carry=0,share=0;
  var phase=(t+r.seed*.73)%r.period;if(phase<0)phase+=r.period;
  var hop=r.hop, enter=hop,pick=enter+5.2, back=pick+hop,social=back+4;
  var facing=r.yawIn,step='stand',peerOn=r.pair&&h==='evening',turnTo=peerOn?Math.atan2(r.fx-(r.x0+r.ux*r.len),r.fz-(r.z0+r.uz*r.len)):Math.PI;
  if(h==='set'||h==='pack')return {hours:h,stage:h==='set'?'preparing':'packing',seller:(Math.floor((t+r.seed)*.56)%5<2?'down':'hold'),showBuyer:false,showPeer:false,thing:0};
  if(phase<enter){
    stage='approach';u=1-phase/hop;buyer=step=Math.floor((1-u)*r.len*2.4)%2?'walkA':'walkB';
    facing=blendYaw(r.yawIn,0,clampRound((1-u)*7)*clampRound(1-u*9)); seller=u<.3?'reach':'hold';
  }else if(phase<pick){
    stage='serve';var tau=phase-enter;u=0;facing=0;
    seller=tau<1.2?'hold':tau<2.5?'reach2':'reach';
    buyer=tau<1.4?'rest':tau<3.7?'reach':'hold';
    item=tau>=(c.kind===2?1.1:1.75)?1:0;fac=clampRound((tau-(c.kind===2?2.05:1.75))/(c.kind===2?1.35:1.65));carry=clampRound((tau-3.4)/.63);
    facing=blendYaw(0,r.yawOut,clampRound((tau-4.17)/1.03));
  }else if(phase<back){
    stage='return';u=(phase-pick)/hop;buyer='hold';step=Math.floor(u*r.len*2.4)%2?'walkA':'walkB';item=1;carry=1;
    facing=blendYaw(r.yawOut,turnTo,clampRound((u-.90)*10));seller='hold';
  }else if(phase<social){
    stage=peerOn?'share':'pause';u=1;item=1;carry=1;facing=turnTo;
    buyer=peerOn?'reach':'hold';pal=peerOn?'reach2':'rest';share=peerOn?clampRound((phase-back-.5)/1.25):0;
  }else{
    stage='linger';u=1;facing=blendYaw(turnTo,r.yawIn,clampRound((phase-r.period+1.3)/1.3));
    buyer=peerOn?'rest':'hold';pal=peerOn?'hold':'rest';share=peerOn?1:0;carry=1;item=phase<social+1.8?1:0;
  }
  var pos=u*(r.ys.length-1),j=Math.min(r.ys.length-2,Math.floor(pos)),g=M.mix(r.ys[j],r.ys[j+1],pos-j);
  return {hours:h,stage:stage,seller:seller,buyer:buyer,pal:pal,feet:step,showBuyer:true,showPeer:peerOn,
    x:r.x0+u*r.len*r.ux,y:g,z:r.z0+u*r.len*r.uz,yaw:facing,peerYaw:Math.atan2(r.x0+r.len*r.ux-r.fx,r.z0+r.len*r.uz-r.fz),
    thing:item,slide:fac,carry:carry,share:share,prep:stage==='serve'?phase-enter:-1};
}
var wares=[[[.92,.65,.13],[.52,.56,.23]],[[.91,.86,.76],[.84,.62,.20]],[[.89,.86,.78],[.29,.14,.06]]];
function drawCartRounds(eye,fr,dx,t,meshes){
  var rounds=SL.cartRounds;if(!rounds||!rounds.length)return;
  for(var i=0;i<rounds.length;i++){var r=rounds[i],c=r.c,xx=c.x-eye[0],zz=c.z-eye[2],di=xx*xx+zz*zz;
    if(di>88*88||Math.abs(eye[1]-c.g)>63||!E.sphereIn(fr,c.x,c.g+1,c.z,r.len+3))continue;
    var a=cartState(r,t,dx);if(!a)continue;
    if(!r.outfits.length){var rr=M.rng(32017+r.seed);for(var j=0;j<3;j++){
      var kind=r.kinds[j],w=PEOPLE.outfit(rr,kind===3?1:kind);w.kind=kind;beachClothes(w,rr);if(kind===1&&w.cover===w.hair)w.bare=1;r.outfits.push(w);
    }}
    PEOPLE.drawPerson(meshes,r.outfits[0],[c.x+.13,c.g,c.z+.90,1],Math.PI,a.seller,'stand');
    if(!a.showBuyer)continue;
    PEOPLE.drawPerson(meshes,r.outfits[1],[a.x,a.y,a.z,1],a.yaw,a.buyer,a.feet);
    if(a.showPeer)PEOPLE.drawPerson(meshes,r.outfits[2],[r.fx,r.fy,r.fz,1],a.peerYaw,a.pal,'stand');
    if(a.prep>=0 && a.prep<=2.8 && di<38*38){
      // Lift from the work side; turn the tongs, tip the scoop or pour into a cup, then put the tool back.
      var pu=clampRound(a.prep/1.05),lift=Math.sin(Math.PI*clampRound(a.prep/2.8)),tilt=Math.sin(Math.PI*clampRound((a.prep-1.05)/1.2));
      var sx=c.x+M.mix(-.28,.13,pu),sy=c.g+1.40+lift*.19,sz=c.z+M.mix(.13,.39,pu);
      var wc0=c.kind===2?[.64,.45,.19]:[.67,.69,.67];
      var tip=(c.kind===2?-1:1)*.83*tilt,rz=.07*Math.cos(tip)+.16*Math.sin(tip),dz=.16*Math.cos(tip)-.07*Math.sin(tip);
      if(c.kind===2)sz=M.mix(c.z+.13,c.z+.43-dz,pu);
      E.draw(SL.streetTools[c.kind],wc0,wc0,7,{off:[sx,sy,sz,1],yaw:0,pheno:[0,0,tip,1]});
      if(c.kind===2&&a.prep>1.34&&a.prep<1.99){
        E.draw(SL.streetPour,[.20,.10,.045],[.48,.30,.13],0,{off:[sx,sy+rz,sz+dz,Math.max(.25,(sy+rz-c.g-1.40)/.105)]});
      }
    }
    if(a.thing&&di<46*46){var x=c.x+.13,y=c.g+1.31,z=c.z+M.mix(.43,-.46,a.slide);
      var hx=a.x+.17*Math.sin(a.yaw),hz=a.z+.17*Math.cos(a.yaw),hy=a.y+1.18;
      if(a.buyer==='reach'){hx=a.x+.38*Math.sin(a.yaw); hz=a.z+.38*Math.cos(a.yaw);}
      x=M.mix(x,hx,a.carry);y=M.mix(y,hy,a.carry);z=M.mix(z,hz,a.carry);
      if(a.share>0){var sc=r.kinds[2]>=2?.72:1;
        x=M.mix(x,r.fx+.21*sc*Math.sin(a.peerYaw),a.share);y=M.mix(y,r.fy+1.14*sc,a.share);z=M.mix(z,r.fz+.21*sc*Math.cos(a.peerYaw),a.share);}
      var prop=SL.streetProps[c.kind===0?0:1],wc=wares[c.kind],o={off:[x,y,z,1],yaw:a.yaw};
      E.draw(prop[0],wc[0],wc[0],0,o);E.draw(prop[1],wc[1],wc[1],0,o);
    }
  }
}
// At each actual table only the seated neighbours take turns, not every occupied chair on the terrace at once.
function tableCue(p,t,occ){
  var tb=p.cafeTable,n=0,me=-1;
  for(var i=0;i<tb.people.length;i++)if(tb.people[i].q<occ){if(tb.people[i]===p)me=n;n++;}
  if(n<2||me<0)return {pose:p.pose==='reach'?'lap':p.pose,turn:0};
  var ph=(t+tb.seed)/3.9,idx=Math.floor(ph)%n,beat=ph-Math.floor(ph),speaker=null,k=0;
  for(i=0;i<tb.people.length;i++)if(tb.people[i].q<occ){if(k++===idx){speaker=tb.people[i];break;}}
  if(idx===me)return {pose:beat<.22?'lap':beat<.61?'reach2':beat<.84?'hold':'lap',turn:Math.sin(beat*Math.PI*2)*.11};
  var aim=Math.atan2(speaker.x-p.x,speaker.z-p.z)-p.yaw;
  return {pose:beat>.82&&((idx+1)%n)===me?'hold':'lap',turn:Math.max(-.28,Math.min(.28,Math.atan2(Math.sin(aim),Math.cos(aim))))*Math.sin(Math.PI*beat)};
}

// A composite reception on the north beach, not a record of an individual wedding.
// Another guest keeps a rhythm as the two small groups exchange greetings.
function beachReception(eye,FR,t,meshes) {
  var site=SL.weddingBeach,cal=window.SEASOUND&&SEASOUND.reception;
  if(!site||!cal||!cal.visible||Math.abs(eye[0]-site[0])>86||Math.abs(eye[2]-site[1])>86)return;
  var x=site[0],z=site[1],g=H.groundY(x,z);
  if(!E.sphereIn(FR,x,g+1.5,z,5)||Math.hypot(x-eye[0],g-eye[1],z-eye[2])>86)return;
  if(!SL._recep){
    var B=[new E.MeshBuilder(),new E.MeshBuilder(),new E.MeshBuilder(),new E.MeshBuilder()];
    function box(k,a,b,c,w,h,d,rot){E.addRotBox(B[k],a,b,c,w,h,d,rot||0,1);}
    function rod(k,a,b,r){E.appendMesh(B[k],E.tube(function(u){return [M.mix(a[0],b[0],u),M.mix(a[1],b[1],u),M.mix(a[2],b[2],u)];},function(){return r;},6,1,[0,0,1]));}
    function bulb(a,b,c){E.appendMesh(B[2],E.createOrb([a,b,c],.071,1));}
    // Lights are on a short catenary under their own weight, supported on the sand.
    var yL=H.groundY(x-3.3,z+2.2)-g,yR=H.groundY(x+3.3,z+2.2)-g;
    box(0,-3.3,yL+1.50,2.2,.067,3.00,.067);box(0,3.3,yR+1.52,2.2,.067,3.04,.067);
    var last=null;
    for(var i=0;i<=10;i++){var u=i/10,p=[M.mix(-3.3,3.3,u),M.mix(yL+2.96,yR+3.00,u)-1.48*u*(1-u),2.2];if(last)rod(0,last,p,.014);if(i%2){bulb(p[0],p[1]-.10,p[2]);box(0,p[0],p[1]-.038,p[2],.025,.076,.025);}last=p;}
    // A small hired table, cloth, glass and flowers; never an arch or a generic solemn procession.
    var tx=2.6,tz=1.45,ty=H.groundY(x+tx,z+tz)-g;box(1,tx,ty+.80,tz,1.35,.11,.62);
    [-.51,.51].forEach(function(a){[-.22,.22].forEach(function(c){box(0,tx+a,ty+.38,tz+c,.05,.76,.05);});});
    box(3,tx,ty+.94,tz,.14,.20,.15);for(var i=0;i<5;i++){var a=i*2.4,tip=[tx+.10*Math.cos(a),ty+1.17+.07*(i%2),tz+.10*Math.sin(a)];rod(0,[tx,ty+1,tz],tip,.014);E.appendMesh(B[1],E.createOrb(tip,.058,1));}
    // Two round frame-drum skins and a narrow rim for the guest keeping time.
    var dx=-2.72,dz=.77,dy=H.groundY(x+dx,z+dz)-g;
    var disc=function(k,zz,r,th){E.appendMesh(B[k],E.tube(function(s){return [dx+.04,dy+1.10,zz+s*th];},function(){return r;},16,1,[1,0,0]));};
    disc(0,dz-.36,.27,.14);disc(1,dz-.37,.25,.02);disc(1,dz-.23,.25,.02);
    var rr=M.rng(16384), people=[], specs=[
      [-.45,.56,0,'embroideredIvory',0],[.60,.54,1,'darkJacket',0],
      [-1.74,-.93,0,'embroideredPlum',1],[1.37,-1.28,0,'formalTunic',1],
      [2.32,-.51,1,'dressShirt',1],[-2.72,.77,1,'drum',2],
      [-1.86,1.58,1,'ceremony',1],[1.43,1.75,0,'dressJacket',1]];
    specs.forEach(function(s,i){var w=PEOPLE.outfit(rr,s[2]);w.kind=s[2];
      if(s[3]==='embroideredIvory'||s[3]==='embroideredPlum'||s[3]==='ceremony'){
        w.ceremonial=true;
        if(i===0){w.thobe=[.86,.78,.64];w.cover=[.93,.84,.72];w.stitch=[.61,.12,.16];w.acc=[.21,.29,.20];}
        if(i===2){w.thobe=[.20,.08,.15];w.cover=[.43,.24,.34];w.stitch=[.78,.28,.25];w.acc=[.83,.58,.37];}
      }else if(w.everyday){
        var e=w.everyday;e.style=i===1||i===7?'jacket':i===3?'tunic':'overshirt';
        if(i===1){e.top=[.15,.22,.31];e.pants=[.09,.13,.20];}
        if(i===3){e.top=[.52,.37,.55];e.pants=[.25,.21,.29];}
      }
      people.push({x:x+s[0],z:z+s[1],y:H.groundY(x+s[0],z+s[1]),w:w,s:s,ph:i*.47});
    });
    SL._recep={guests:people,prop:B.map(function(b){return E.upload(b.finish());})};
  }
  var R=SL._recep,o={off:[x,g,z,1],ao:4},cc=[[.33,.26,.20],[.88,.83,.71],[1,.78,.43],[.24,.49,.48]];
  for(var j=0;j<4;j++) E.draw(R.prop[j],cc[j],cc[j],j===2?9:0,o);
  for(var j=0;j<R.guests.length;j++){var p=R.guests[j],phase=t*(116/60),k=p.s[4],turn,pose,feet;
    if(k===0){turn=j===0?1.05:-1.0;pose=Math.sin(phase*.25+p.ph)>.72?'reach2':'rest';feet='stand';}
    else if(k===2){turn=Math.PI;pose=(Math.floor(phase*2)%2)?'hold':'reach2';feet='stand';}
    else{turn=Math.atan2(x-p.x,z-p.z);var pulse=Math.sin(phase*Math.PI+p.ph);pose=pulse>.55?'hold':pulse<-.42?'reach2':'rest';feet='stand';}
    PEOPLE.drawPerson(meshes,p.w,[p.x+(k===1?.038*Math.sin(phase*Math.PI+p.ph):0),p.y,p.z,1],turn+Math.sin(phase*.4+p.ph)*.065,pose,feet);
  }
}

// A resident's static home, or the entire swept bounding box of a pavement walk,
// is indexed on the same world plane used by the existing 130 m visibility test.
// This is only a broad phase: all existing exact distance, time, frustum, pose
// and wardrobe gates still run. Numeric source indices preserve painter order
// and avoid double draws where a walk crosses more than one cell.
var residentGrid = null;
function nearbyResidents(eye) {
  var src=SL.people, side=48, radius=130;
  var g=residentGrid;
  if (!g || g.src!==src || g.n!==src.length) {
    g=residentGrid={src:src,n:src.length,bins:Object.create(null),lastX:NaN,lastZ:NaN,
      marks:new Uint32Array(src.length),stamp:0,ids:[],list:[]};
    for(var i=0;i<src.length;i++){
      var p=src[i],x0=p.x,x1=x0,z0=p.z,z1=z0;
      if(p.mode==='walk'){
        // On the way home the path is offset from the outbound pavement.
        var sx=.7*p.ox,sz=.7*p.oz;
        x0=Math.min(p.x,p.x1,p.x+sx,p.x1+sx); x1=Math.max(p.x,p.x1,p.x+sx,p.x1+sx);
        z0=Math.min(p.z,p.z1,p.z+sz,p.z1+sz); z1=Math.max(p.z,p.z1,p.z+sz,p.z1+sz);
      }
      for(var cx=Math.floor(x0/side);cx<=Math.floor(x1/side);cx++){
        var col=g.bins[cx] || (g.bins[cx]=Object.create(null));
        for(var cz=Math.floor(z0/side);cz<=Math.floor(z1/side);cz++)
          (col[cz] || (col[cz]=[])).push(i);
      }
    }
  }
  var bx=Math.floor(eye[0]/side),bz=Math.floor(eye[2]/side);
  if(g.lastX===bx && g.lastZ===bz)return g.list;
  g.lastX=bx; g.lastZ=bz; var stamp=(g.stamp+1)>>>0;
  if(!stamp){g.marks.fill(0);stamp=1;}g.stamp=stamp;
  var ids=g.ids,list=g.list; ids.length=0;list.length=0;
  // This neighbourhood covers the union of all camera positions inside its
  // cell, including negative coordinates, exact boundaries, and teleports.
  var pad=Math.ceil(radius/side);
  for(var x=bx-pad;x<=bx+pad;x++){
    var column=g.bins[x];if(!column)continue;
    for(var z=bz-pad;z<=bz+pad;z++){
      var bin=column[z];if(!bin)continue;
      for(var k=0;k<bin.length;k++){
        var n=bin[k];if(g.marks[n]===stamp)continue;g.marks[n]=stamp;ids.push(n);
      }
    }
  }
  ids.sort(function(a,b){return a-b;});
  for(var j=0;j<ids.length;j++)list.push(src[ids[j]]);
  return list;
}
function drawLife(eye, FR, night, t, CRD, dx) {
  var meshes = CRD.meshes, day = !(night > .55), occ = SL.occ(dx), eve = dx > .7 && dx < .9;   // eve: still up and playing
  if (!SL._lan && CRD.lanterns) {   // the crowd's own lantern circles come out at night where some of our families sit: theirs win
    SL._lan = true;
    SL.people.forEach(function (p) { if (p.grp != null && CRD.lanterns.some(function (l) { return Math.hypot(l[0] - p.x, l[2] - p.z) < 6; })) p.gone = true; });
  }
  PEOPLE.setEye(eye, function (off) { var dx = off[0] - eye[0], dz = off[2] - eye[2]; return dx * dx + dz * dz < 130 * 130 && E.sphereIn(FR, off[0], off[1] + .9, off[2], 1.2); });
  beachReception(eye,FR,t,meshes);
  drawCartRounds(eye,FR,dx,t,meshes);
  nearbyResidents(eye).forEach(function (p) {
    if (p.gone) return;
    if (p.near) { var dxn = p.x - eye[0], dzn = p.z - eye[2]; if (dxn * dxn + dzn * dzn > p.near * p.near) return; }
    if (p.grp != null && night > .7 && !(dx > .7 && dx < .97)) return;   // the families go home late: near midnight
    if (p.q != null && p.q >= occ) return;   // the evening's own people, by the hour
    if (!p.w) { var wr = M.rng(Math.floor(p.x * 13 + p.z * 7) & 0xffff); p.w = PEOPLE.outfit(wr, p.kind === 3 ? 1 : p.kind); p.w.kind = p.kind; p.ph = p.ph || wr() * 10; if (p.grp != null || (p.street && p.kind !== 1) || (p.street && wr() < .5)) beachClothes(p.w, wr); if (p.street && p.kind === 1 && p.w.cover === p.w.hair) p.w.bare = 1; }
    var pose = p.pose, y = p.y, feet = null;
    if (p.mode === 'walk') {   // up the pavement and back: the way back a little further out, so nobody walks through anybody
      var dxw = p.x - eye[0], dzw = p.z - eye[2]; if (dxw * dxw + dzw * dzw > 95 * 95) return;
      var Lw = Math.hypot(p.x1 - p.x, p.z1 - p.z), uw = ((t * p.sp + p.ph) / Lw) % 2, bk = uw > 1, fw = bk ? 2 - uw : uw, so = bk ? .7 : 0;
      var wx = M.mix(p.x, p.x1, fw) + p.ox * so, wz = M.mix(p.z, p.z1, fw) + p.oz * so, st = Math.floor(t * p.sp * 1.6 + p.ph) % 2 ? 'walkA' : 'walkB';
      PEOPLE.drawPerson(meshes, p.w, [wx, y, wz, 1], Math.atan2((p.x1 - p.x) * (bk ? -1 : 1), (p.z1 - p.z) * (bk ? -1 : 1)), st, st);
      return;
    }
    if (p.mode === 'sit') { if (p.sit < .2) { y -= .385; feet = 'seat'; } else y -= p.sit; if (pose === 'reach' && Math.sin(t * .8 + p.ph) < 0) pose = 'hold'; }   // on a chair: the seated body, hips on the seat
    if (p.mode === 'kick') { if (!day) return; var Bk = SL.shatiBalls[p.ball], fk = ((t + Bk.ph) / Bk.T) % 1, mine = p.side ? fk >= .5 : fk < .5, fu = (fk % .5) * 2;   // fu: 0 as the ball is kicked, 1 as it arrives
      pose = 'rest'; feet = mine && fu < .16 ? 'walkA' : (!mine && fu > .8 ? 'walkB' : null); }
    if (p.mode === 'play') { if (!day && !eve) return; pose = Math.sin(t * 1.3 + p.ph) > 0 ? p.pose : 'rest'; y += Math.max(0, Math.sin(t * 3.1 + p.ph)) * .12; }
    if(p.cafeTable && Math.abs(p.x-eye[0])<42 && Math.abs(p.z-eye[2])<42){
      var cue=tableCue(p,t,occ);
      PEOPLE.drawPerson(meshes,p.w,[p.x,y,p.z,1],p.yaw+cue.turn,cue.pose,feet);
    } else PEOPLE.drawPerson(meshes, p.w, [p.x, y, p.z, 1], p.yaw + (p.mode === 'play' ? Math.sin(t * .4 + p.ph) * .8 : 0), pose, feet);
  });
  if (day && SL.ballMesh) (SL.shatiBalls || []).forEach(function (B) {   // the boys' ball, passed back and forth with a little lift
    var mx = (B.a[0] + B.b[0]) / 2, mz = (B.a[2] + B.b[2]) / 2, dx = mx - eye[0], dz = mz - eye[2]; if (dx * dx + dz * dz > 75 * 75 || !E.sphereIn(FR, mx, B.a[1], mz, 4)) return;
    var f = ((t + B.ph) / B.T) % 1, back = f >= .5, u = (f % .5) * 2, P0 = back ? B.b : B.a, P1 = back ? B.a : B.b;
    E.draw(SL.ballMesh, [.94, .94, .92], [.12, .12, .12], 0, { off:[M.mix(P0[0], P1[0], u), P0[1] + Math.sin(u * Math.PI) * .35, M.mix(P0[2], P1[2], u), 1] });
  });
  // the balloons, swaying a little over the seller's head
  (SL.balloons || []).forEach(function (b) {
    var dx = b.x - eye[0], dz = b.z - eye[2]; if (dx * dx + dz * dz > 260 * 260 || !E.sphereIn(FR, b.x, b.y + 2.6, b.z, 2)) return;
    var o = { off:[b.x, b.y + Math.sin(t * 1.1 + b.ph) * .04, b.z, 1], yaw:b.yaw + Math.sin(t * .5 + b.ph) * .12 };
    Object.keys(SL.balMesh).forEach(function (k) { var L = LOOK[k]; E.draw(SL.balMesh[k], L[0], L[1], 7, o); });
    E.draw(SL.strMesh, [.85, .85, .82], [.9, .9, .88], 0, o);
  });
  if (!day) return;
  // the horses and the camels at a walk, the man leading, a child or two up top
  (SL.riders || []).forEach(function (k) {
    var L = Math.abs(k.b - k.a), per = L / k.sp, u = ((t + k.ph) / per) % 2, back = u > 1, f = back ? 2 - u : u;
    var x = k.a + (k.b - k.a) * f, dir = (k.b > k.a) !== back ? 1 : -1, z, slope, gy;
    if (k.track) {   // along the wet sand, keeping to the left of the way back
      var ti = Math.min(k.track.length - 2, Math.max(0, x - (Math.min(k.a, k.b) - 4))), i0 = Math.floor(ti), fu = ti - i0, T0 = k.track[i0], T1 = k.track[i0 + 1];
      z = M.mix(T0[0], T1[0], fu) + (dir > 0 ? 0 : 1.4); gy = M.mix(T0[1], T1[1], fu) + (dir > 0 ? 0 : .35); slope = T1[0] - T0[0];
    } else { z = H.beach(x) + k.off + (dir > 0 ? 0 : 1.6); slope = (H.beach(x + 1.5) - H.beach(x - 1.5)) / 3; gy = Math.max(.05, HARBOUR.groundY(x, z)); }
    var yaw = Math.atan2(dir, dir * slope);
    k.x = x; k.z = z;
    var dx = x - eye[0], dz = z - eye[2]; if (dx * dx + dz * dz > 240 * 240 || !E.sphereIn(FR, x, 1.5, z, 3)) return;
    var A = k.kind === 'camel' ? SL.camel : SL.horse;
    var cyc = ((t + k.ph) * k.sp / A.stride) % 1, fr = Math.floor(cyc * NL) % NL, bob = (.5 - .5 * Math.cos(cyc * 4 * Math.PI)) * (k.kind === 'camel' ? .05 : .035);
    animalDraw(A, k.col, k.tk, [x, gy + bob, z, 1], [x, gy, z, 1], yaw, fr, true);
    var s = Math.sin(yaw), c = Math.cos(yaw);
    if (!k.w) { var wr = M.rng(Math.floor(k.a * 3) & 0xffff); k.w = PEOPLE.outfit(wr, 1); k.w.kind = 1;
      if (k.kid != null) { k.wk = PEOPLE.outfit(wr, k.kid === 3 ? 1 : 2); k.wk.kind = k.kid; beachClothes(k.wk, wr); }
      if (k.kid2 != null) { k.wk2 = PEOPLE.outfit(wr, k.kid2 === 3 ? 1 : 2); k.wk2.kind = k.kid2; beachClothes(k.wk2, wr); } }
    var lead = A.lead, step = Math.floor(cyc * 4) % 2 ? 'walkA' : 'walkB';   // the man walks at the head, on the landward side, holding the rope
    PEOPLE.drawPerson(meshes, k.w, [x + s * lead + c * .9, gy, z + c * lead - s * .9, 1], yaw, step, step);
    var sy = gy + bob + A.seat - .68;
    if (k.wk) PEOPLE.drawPerson(meshes, k.wk, [x + s * (k.wk2 ? .14 : -.05), sy, z + c * (k.wk2 ? .14 : -.05), 1], yaw, 'hold', null);
    if (k.wk2) PEOPLE.drawPerson(meshes, k.wk2, [x - s * .32, sy - .03, z - c * .32, 1], yaw, 'hold', null);
  });
  if (SL.carts && window.CARTS) CARTS.draw(SL.carts, t, eye, FR, meshes);
}
// the sun's pass: the districts within 150 m, and of those only the tiles inside the sun's box (E.draw cuts them
// against E.cullP, the light's frustum while this pass runs)
SL.shadow = function (eye) {
  if (!SL.districts) return;
  var DS = SL.districts, near = SL._sh || (SL._sh = new Uint8Array(DS.length)), any = false;
  for (var i = 0; i < DS.length; i++) { var d = DS[i]; near[i] = Math.hypot(d.x - eye[0], d.z - eye[2]) - d.r > 150 || (E.cullInst && E.cullP && !E.sphereIn(E.cullP, d.x, d.y, d.z, d.r)) ? 0 : 1; if (near[i]) any = true; }
  if (!any) return;
  var P0 = E.cullP; if (!P0) E.cullP = ALL;
  SL.looks.forEach(function (Lk) {
    if (SHADOW_KEYS.indexOf(Lk.n) < 0) return;
    Lk.chunks.forEach(function (m) {
      var T = m.all, V = m.vis; V.length = 0;
      for (var j = 0; j < T.length; j++) if (near[T[j].di]) V.push(T[j]);
      if (V.length) { m.tiles = V; E.draw(m, [0, 0, 0]); }
    });
  });
  E.cullP = P0;
};
})();

