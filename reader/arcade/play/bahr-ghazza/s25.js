
// Bahr Ghazza: the people of the port. Men fishing off the jetties, buyers and sellers at the fish market,
// walkers on the quay, families on the corniche and at the water's edge, and a spearfisher at the reef.
(function () {
'use strict';
var E = ENG, M = E.math, mix = M.mix;
var CROWD = window.CROWD = {};
var QY = 1.7, MARKET_Z = HISTORIC_PORT.marketZ;

CROWD.build = function () {
  var r = M.rng(2018), list = [], meshes = [0, 1, 2, 3].map(function (k) { return PEOPLE.personMesh(k); });
  function person(kind, o) { var w = PEOPLE.outfit(r, kind === 3 ? 1 : kind); w.kind = kind; w.contextWear=o.mode==='swim'?'swim':o.mode==='surf'||o.mode==='wade'||o.mode==='jump'?'wade':o.mend||o.rod?'work':''; o.w = w; o.ph = r() * 10; list.push(o); return o; }
  var shoreAt = HISTORIC_PORT.beach;
  // Fish from the ends of surveyed piers along the inner arm.
  [[-208, -237, 1.48], [-145, -262, .1], [-220, -261, 1.25]].forEach(function (p) {
    person(1, { mode:'stand', x:p[0], z:p[1], y:1.62, yaw:p[2], pose:'hold', rod:true });
  });
  // the fish market: people at the counters, choosing, carrying, talking
  for (var m = 0; m < 16; m++) {
    var kind = r() < 0.45 ? 0 : r() < 0.85 ? 1 : (r() < 0.5 ? 2 : 3);
    var poses = ['rest', 'reach', 'down', 'carry', 'wave', 'rest', 'hold'];
    person(kind, { mode:'stand', x:34 + (r() - 0.5) * 26, y:QY, z:MARKET_Z - 2 + (r() - 0.5) * 9, yaw:r() * 6.28, pose:poses[Math.floor(r() * poses.length)] });
  }
  // men mending nets, sitting at the heaps on the quay through the day
  (HARBOUR.NETS || []).slice(0, 26).forEach(function (n, ni) { if (ni % 3) return;
    var a = r() * 6.283, d = n[2] + 0.55, mx2 = n[0] + Math.cos(a) * d, mz2 = n[1] + Math.sin(a) * d;
    if (mz2 < -9.2 || mz2 > 0.5) return;
    person(1, { mode:'stand', x:mx2, y:QY - 0.42, z:MARKET_Z + mz2, yaw:Math.atan2(n[0] - mx2, n[1] - mz2), pose:'lap', mend:true }); });
  person(3, { mode:'jump', x:-142, y:1.62, z:-263, ph:1.4, waterDir:1 });
  // the dawn auction on the quay when the boats are in: buyers in a ring round the man calling the prices
  // the dawn auction takes the open quay seaward of the crate stacks, clear of the net heaps
  var AX = 25.5, AZ = MARKET_Z - 9, best = -1e9;
  for (var sx = 12; sx <= 44; sx += 1.5) for (var sz = HARBOUR.quayEdge(sx) + 6; sz <= MARKET_Z - 9; sz += 0.75) {
    var cl = 1e9; (HARBOUR.NETS || []).forEach(function (n) { cl = Math.min(cl, Math.hypot((n[0] - sx) / 1.6, MARKET_Z + n[1] - sz) - n[2]); });
    cl -= Math.abs(sx - 25.5) * 0.04; if (cl > best) { best = cl; AX = sx; AZ = sz; } }
  CROWD.AUC = [AX, AZ];
  person(1, { mode:'dawn', x:AX, y:QY, z:AZ, yaw:Math.PI, pose:'wave', caller:true });
  for (var dn = 0; dn < 11; dn++) { var da = Math.PI * (0.15 + 0.7 * dn / 10) + (r() - 0.5) * 0.15, dr = 2.4 + r() * 1.3;
    var bx0 = AX + Math.cos(da) * dr * 1.4, bz0 = AZ - Math.sin(da) * dr * 0.95 + 0.3;   // round the crates laid out in front of him
    person(r() < 0.85 ? 1 : 0, { mode:'dawn', x:bx0, y:QY, z:bz0, yaw:Math.atan2(AX - bx0, AZ - 1.3 - bz0), pose:['rest', 'reach', 'hold', 'rest', 'wave'][Math.floor(r() * 5)] }); }
  // walkers along the quay, up and down
  for (var q = 0; q < 8; q++) { var qx = -42 + r() * 83; person(r() < 0.5 ? 1 : 0, { mode:'walk', y:QY, a:[qx, MARKET_Z - 7.5 + r() * 2], b:[qx + (r() < 0.5 ? -1 : 1) * (18 + r() * 25), MARKET_Z - 7.5 + r() * 2], sp:0.9 + r() * 0.3 }); }
  // families on the corniche: two or three walking together
  for (var f = 0; f < 10; f++) {
    var fx = (r() < 0.5 ? -1 : 1) * (90 + r() * 260), dir = r() < 0.5 ? -1 : 1, n = 2 + Math.floor(r() * 2.2), L = 40 + r() * 60, sp = 0.8 + r() * 0.25;
    for (var g = 0; g < n; g++) { var k = g === 0 ? (r() < 0.6 ? 0 : 1) : g === 1 ? (r() < 0.5 ? 1 : 0) : (r() < 0.5 ? 2 : 3);
      person(k, { mode:'walk', y:null, a:[fx + g * 0.9, shoreAt(fx) + 13 + g * 0.7], b:[fx + g * 0.9 + dir * L, shoreAt(fx + dir * L) + 13 + g * 0.7], sp:sp, ph0:f }); }
  }
  // at the water's edge: children paddling and waving, a parent watching
  for (var b = 0; b < 12; b++) {
    var bx = (r() < 0.5 ? -1 : 1) * (95 + r() * 240), sz = shoreAt(bx); while (HARBOUR.groundY(bx, sz) > 0.03 && sz > -150) sz -= 0.5; sz += 1.0 + r() * 2.5; var kid = r() < 0.65;
    person(kid ? (r() < 0.5 ? 2 : 3) : (r() < 0.5 ? 0 : 1), { mode:'stand', x:bx, y:HARBOUR.groundY(bx, sz), z:sz, yaw:Math.PI + (r() - 0.5) * 1.2, pose:kid ? (r() < 0.5 ? 'wave' : 'reach') : 'rest' });
  }
  // in the sea by day: children and men wading out to the waist and splashing, a few swimming along the shore
  function depthAt(x, d) { var z0 = shoreAt(x); for (var z = z0; z > z0 - 60; z -= 0.4) if (HARBOUR.groundY(x, z) < d) return z; return z0 - 4; }
  for (var w = 0; w < 24; w++) {
    var wx = (r() < 0.5 ? -1 : 1) * (100 + r() * 230), kidw = r() < 0.6, wz = depthAt(wx, kidw ? -0.45 - r() * 0.2 : -0.7 - r() * 0.3);
    person(kidw ? (r() < 0.5 ? 2 : 3) : 1, { mode:'wade', x:wx, y:HARBOUR.groundY(wx, wz), z:wz, yaw:(r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 1.6, pose:r() < 0.6 ? 'wave' : 'reach' });
  }
  for (var s2 = 0; s2 < 9; s2++) {
    var sx = (r() < 0.5 ? -1 : 1) * (110 + r() * 200), szz = depthAt(sx, -1.6);
    person(r() < 0.5 ? 1 : 3, { mode:'surf', x:sx, y:-0.42, z:szz, dir:r() < 0.5 ? -1 : 1, L:18 + r() * 20, sp:0.5 + r() * 0.3 });
  }
  // summer nights on the sand: families round a lantern, sitting and standing, until late
  var lan = [];
  for (var nf = 0; nf < 12; nf++) {
    var nx = (r() < 0.35 ? -1 : 1) * (90 + r() * 190), nz = shoreAt(nx) + 7 + r() * 9, ny = HARBOUR.groundY(nx, nz);
    lan.push([nx, ny + 0.25, nz]);
    var gn = 3 + Math.floor(r() * 3);
    for (var gi = 0; gi < gn; gi++) { var ga = gi / gn * 6.283 + r() * 0.5, gr = 1.2 + r() * 0.5, kk = gi === 0 ? 1 : gi === 1 ? 0 : (r() < 0.5 ? 2 : 3);
      person(kk, { mode:'night', x:nx + Math.cos(ga) * gr, y:HARBOUR.groundY(nx + Math.cos(ga) * gr, nz + Math.sin(ga) * gr), z:nz + Math.sin(ga) * gr, yaw:Math.atan2(-Math.cos(ga), -Math.sin(ga)), pose:['lap', 'rest', 'hold', 'wave'][Math.floor(r() * 4)] }); }
  }
  // and on the quay at night, fishermen not out tonight sitting round a lamp with their tea
  [[54, -5], [-56, -5], [-22, -8.4]].forEach(function (q) { lan.push([q[0], QY + 0.3, MARKET_Z + q[1]]);
    for (var qi = 0; qi < 4; qi++) { var qa = qi / 4 * 6.283 + 0.4, qx = q[0] + Math.cos(qa) * 1.3, qz = q[1] + Math.sin(qa) * 1.0;
      person(1, { mode:'night', x:qx, y:QY - 0.42, z:MARKET_Z + qz, yaw:Math.atan2(q[0] - qx, q[1] - qz), pose:qi % 2 ? 'lap' : 'hold' }); } });
  // a spearfisher at the kurkar reef: face down, kicking slowly along
  var sp1 = person(1, { mode:'swim', x:428, y:-2.6, z:-173 });
  sp1.w.thobe = [0.07, 0.08, 0.10]; sp1.w.cover = [0.06, 0.07, 0.08]; sp1.w.net = [0.10, 0.11, 0.12]; sp1.w.stitch = [0.08, 0.30, 0.34];
  // a rod for the fishers, held up and out over the water
  var rodB = new E.MeshBuilder();
  E.appendMesh(rodB, E.tube(function (s) { return [0.06, 1.18 + s * 1.5, 0.2 + s * 2.6]; }, function (s) { return 0.018 * (1 - s * 0.6); }, 5, 1));
  E.appendMesh(rodB, E.tube(function (s) { return [0.06, 2.68 - s * 2.4, 2.8 + s * 0.3]; }, function () { return 0.004; }, 3, 1));
  // the speargun
  var gunB = new E.MeshBuilder(); E.appendMesh(gunB, E.tube(function (s) { return [0.22, 1.30 + s * 1.5, 0.12]; }, function () { return 0.022; }, 5, 1));
  [-1, 1].forEach(function (sd) { var f = [[sd * 0.06, 0.08, 0.10], [sd * 0.16, 0.08, 0.10], [sd * 0.20, -0.50, 0.14], [sd * 0.02, -0.50, 0.14]];
    var i0 = f.map(function (p) { return gunB.add(p, [0, 0]); }), i1 = f.map(function (p) { return gunB.add(p, [0, 0]); });
    gunB.quad(i0[0], i0[1], i0[2], i0[3]); gunB.quad(i1[3], i1[2], i1[1], i1[0]); });
  return { list:list, lanterns:lan, meshes:meshes, rod:E.upload(rodB.finish()), gun:E.upload(gunB.finish()), auc:auction(list) };
};
// The dawn auction, after the port's own description (ICSF): one auctioneer selling the night's catch on the open quay,
// block ice from the port's ice plant. The boxes are set out on the ground in two rows in front of him, each on its bed
// of crushed ice with the fish laid on top; one goes over the platform scale; bars of block ice wait on a sack; more
// buyers stand behind the ring, and porters carry the sold boxes off on their shoulders. Its own random, so the rest of
// the port's people stay where they were.
var AUC_LOOK = { paving:[[.49,.50,.46],[.68,.66,.59],3], wetStone:[[.34,.41,.40],[.48,.52,.48],7], crateB:[[0.16, 0.36, 0.62], [0.22, 0.44, 0.72], 0], crateR:[[0.66, 0.14, 0.12], [0.76, 0.20, 0.16], 0], ice:[[0.80, 0.88, 0.92], [0.94, 0.97, 1.0], 7],
  block:[[0.74, 0.86, 0.92], [0.90, 0.96, 1.0], 7], sack:[[0.46, 0.36, 0.24], [0.54, 0.43, 0.30], 0], scale:[[0.20, 0.30, 0.28], [0.28, 0.38, 0.36], 0],
  dial:[[0.95, 0.94, 0.90], [0.95, 0.94, 0.90], 0], needle:[[0.75, 0.08, 0.06], [0.75, 0.08, 0.06], 0] };
function auction(list) {
  var r = M.rng(2207), B = {}, CX = CROWD.AUC[0], CZ = CROWD.AUC[1];
  Object.keys(AUC_LOOK).forEach(function (k) { B[k] = new E.MeshBuilder(); });
  function bx(k, x, y, z, w, h, d, rot) { E.addRotBox(B[k], x, y, z, w, h, d, rot || 0, 1); }
  // the fish themselves are the sea's own fish (main.js draws them from these lists): laid on their sides on the ice,
  // heads alternating, sardines packed in two rows along the box, red mullet and grey mullet across it
  var F = CROWD.AUCF = { sardine:[], sultan:[], bouri:[] }, fid = 0;
  function fish(id, x, y, z, len, yaw) { F[id].push(x, y, z, len, yaw, (fid++ * 7) % 997, 0.9 + r() * 0.2, 0); }
  function crate(x, z, rot, y0) {   // a plastic fish box: ice in it, the fish on the ice
    var kind = r(), fk = kind < 0.6 ? 'sardine' : kind < 0.8 ? 'sultan' : 'bouri', cr = Math.cos(rot), sr = Math.sin(rot);
    E.quayHandledBin(B[r()<.73?'crateR':'crateB'],x,y0,z,rot,.64,.19,.46);
    bx('ice', x, y0+.121, z,.575,.042,.395,rot);
    var top=y0+.143;
    function at(u, v, h, len, yaw, id) { fish(id, x + u * cr + v * sr, top + h, z - u * sr + v * cr, len, yaw); }
    if (fk === 'sardine') for (var f = 0; f < 18; f++) { var row = f % 2, k = Math.floor(f / 2);
      at(-0.24 + k * 0.06 + (r() - 0.5) * 0.01, (row ? 0.085 : -0.085) + (r() - 0.5) * 0.02, 0.012 + (k % 2) * 0.008, 0.17 + r() * 0.02, rot + (row ? Math.PI : 0) + (r() - 0.5) * 0.25, 'sardine'); }
    else if (fk === 'sultan') for (f = 0; f < 10; f++) { var side = f % 2, rw = Math.floor(f / 2);
      at((side ? 0.13 : -0.13) + (r() - 0.5) * 0.02, -0.14 + rw * 0.07, 0.016 + (rw % 2) * 0.01, 0.21 + r() * 0.03, rot + Math.PI / 2 + (side ? Math.PI : 0) + (r() - 0.5) * 0.2, 'sultan'); }
    else for (f = 0; f < 5; f++) at((r() - 0.5) * 0.06, -0.13 + f * 0.065, 0.03 + (f % 2) * 0.015, 0.40 + r() * 0.06, rot + Math.PI / 2 + (f % 2 ? Math.PI : 0) + (r() - 0.5) * 0.12, 'bouri');
  }
  for (var i = 0; i < 10; i++) crate(CX + (i % 5 - 2) * 0.70 + (r() - 0.5) * 0.06, CZ - 0.75 - Math.floor(i / 5) * 0.55, (r() - 0.5) * 0.10, QY);
  // A small, permanent patch of wet/dry work tiles beneath this existing auction.
  // The facility had a tiled surface; the layout, color and wet marks are interpretation.
  for(var iz=0;iz<8;iz++)for(var iu=0;iu<15;iu++){
    var xx=CX+(iu-7)*.44, zz=CZ+(iz-4)*.44+.16, id=iz*15+iu,
        wet=((iu-6.4)*(iu-6.4)*.07+(iz-2.7)*(iz-2.7)*.36<1.25)||(iu>10&&iz===4);
    var mesh=B[wet?'wetStone':'paving'], y=QY+.045; // above the existing 18 mm apron overlay
    function vtile(dx,dz){return mesh.add([xx+dx,y,zz+dz],[dx+.5,dz+.5]);}
    mesh.quad(vtile(-.214,-.214),vtile(-.214,.214),vtile(.214,.214),vtile(.214,-.214));
  }
  // the platform scale at his right hand, a box on it, its dial turned to the buyers
  var SX = CX + 2.1, SZ = CZ + 0.3;
  bx('scale', SX, QY + 0.06, SZ, 0.62, 0.12, 0.50); bx('scale', SX, QY + 0.55, SZ + 0.22, 0.06, 0.90, 0.06); bx('scale', SX, QY + 1.10, SZ + 0.22, 0.34, 0.34, 0.08);
  bx('dial', SX, QY + 1.10, SZ + 0.175, 0.28, 0.28, 0.02); bx('needle', SX + 0.04, QY + 1.12, SZ + 0.162, 0.13, 0.015, 0.01, 0); crate(SX, SZ - 0.02, 0, QY + 0.12);
  // bars of block ice on a sack, on his other side
  var IX = CX - 2.5, IZ = CZ + 0.5;
  bx('sack', IX, QY + 0.015, IZ, 1.2, 0.03, 0.9, 0.2);
  for (var b = 0; b < 5; b++) bx('block', IX + (b % 3 - 1) * 0.27 * Math.cos(0.2), QY + 0.14 + Math.floor(b / 3) * 0.25, IZ + (b % 3 - 1) * 0.27 * Math.sin(0.2), 0.24, 0.24, 0.95, 0.2 + Math.PI / 2 + (r() - 0.5) * 0.08);
  // more buyers behind the ring, some with a hand up to bid; a man breaking ice at the bars; porters taking boxes away
  var rr = r, add = function (kind, o) { var w = PEOPLE.outfit(rr, kind === 3 ? 1 : kind); w.kind = kind; w.contextWear=o.mode==='porter'?'work':''; o.w = w; o.ph = rr() * 10; list.push(o); return o; };
  for (var q = 0; q < 9; q++) { var a = Math.PI * (0.05 + 0.9 * q / 8) + (r() - 0.5) * 0.1, d = 4.6 + r() * 1.0, px = CX + Math.cos(a) * d * 1.25, pz = CZ - 1.2 - Math.sin(a) * d * 0.75;
    add(r() < 0.88 ? 1 : 3, { mode:'dawn', x:px, y:QY, z:pz, yaw:Math.atan2(CX - px, CZ - 1.0 - pz), pose:['reach', 'rest', 'hold', 'rest'][q % 4], bid:q % 4 === 0, bidOrder:q >> 2 }); }
  add(1, { mode:'dawn', x:IX + 0.2, y:QY, z:IZ + 0.8, yaw:Math.PI - 0.1, pose:'down' });
  for (var p = 0; p < 4; p++) { var z0 = CZ - 2.2 - p * 0.9, x0 = CX - 1.5 - r() * 2, x1 = CX - 13 - r() * 8;
    add(1, { mode:'porter', y:QY, a:[x0, z0], b:[x1, HARBOUR.quayBack(x1) - 1.4], sp:1.1 + r() * 0.3 }); }   // to the stores at the back of the quay
  // One non-bidding buyer becomes the recorder; no extra person, no change to
  // the bidder/porter sequences and no fictional seller identity. AP, May 2021.
  var recorder=list.filter(function(p){return p.mode==='dawn'&&!p.bid&&!p.caller&&p.pose==='rest';}).pop();
  if(recorder){
    var lx=CX+2.96,lz=CZ+.40;
    recorder.x=lx;recorder.z=lz+.45;recorder.yaw=Math.PI;recorder.recorder=true;
    bx('crateR',lx,QY+.37,lz,.63,.72,.45,0);
    bx('sack',lx,QY+.77,lz,.82,.08,.54,0);
    bx('scale',lx,QY+.819,lz,.46,.025,.32,-.08);
    bx('dial',lx-.116,QY+.836,lz+.01,.212,.009,.28,-.08);
    bx('dial',lx+.108,QY+.837,lz-.008,.208,.01,.28,-.08);
    for(var li=0;li<4;li++)bx('scale',lx-.126,QY+.844,lz-.059+li*.037,.112-(li%2)*.028,.003,.005,-.08);
    bx('needle',lx+.13,QY+.849,lz-.013,.13,.009,.012,-.53);
  }
  var out = {}; Object.keys(B).forEach(function (k) { if (B[k].idx.length) out[k] = E.upload(B[k].finish()); });
  // a box carried on the head, in the porter's own frame, his right hand up steadying it
  var sb = new E.MeshBuilder(); E.addRotBox(sb, 0.05, 1.86, 0.0, 0.62, 0.26, 0.42, Math.PI / 2, 1); out.shoulder = E.upload(sb.finish());
  var sf = new E.MeshBuilder(); E.addRotBox(sf, 0.05, 2.005, 0.0, 0.56, 0.03, 0.36, Math.PI / 2, 1); out.shoulderIce = E.upload(sf.finish());
  return out;
}
CROWD.drawAuction = function (C, eye, dawn) {
  if (!C.auc || Math.hypot(eye[0] - CROWD.AUC[0], eye[2] - CROWD.AUC[1]) > 140) return;
  for (var k in AUC_LOOK) if (C.auc[k] && (dawn!==false || k==='paving'||k==='wetStone')) { var L = AUC_LOOK[k]; E.draw(C.auc[k], L[0], L[1], L[2]); }
};
var jumps = []; CROWD.splashes = jumps;
CROWD.draw = function (C, t, eye, under, FR, night, dawn) {
  jumps.length = 0;
  if (!under) CROWD.drawAuction(C, eye, !!dawn);
  var day = !(night > 0.55);
  PEOPLE.setEye(eye, function (off) { var dx = off[0] - eye[0], dz = off[2] - eye[2]; return dx * dx + dz * dz < 230 * 230 && E.sphereIn(FR, off[0], off[1] + 0.9, off[2], 1.2); });
  C.list.forEach(function (p) {
    if (p.mode === 'swim') {
      if (!under) return;
      var a = t * 0.05 + p.ph, x = p.x + Math.cos(a) * 9, z = p.z + Math.sin(a) * 6, yaw = Math.atan2(-Math.sin(a), Math.cos(a) * 0.66);
      var off = [x, p.y + Math.sin(t * 0.7) * 0.15, z, 1];
      if (Math.hypot(x - eye[0], z - eye[2]) > 60) return;
      PEOPLE.drawPitched(C.meshes, p.w, off, yaw, 'hold', -1.45);
      E.draw(C.gun, [0.12, 0.12, 0.13], [0.3, 0.3, 0.3], 0, { off:off, yaw:yaw, pheno:[0, 0, -1.45, 1] });
      return;
    }
    if (p.mode === 'wade' || p.mode === 'surf') {
      if (!day) return;
      if (p.mode === 'wade') { var wp = (p.pose === 'wave' && Math.sin(t * 1.1 + p.ph) > 0) ? 'wave' : (p.pose === 'wave' ? 'reach' : p.pose);
        PEOPLE.drawPerson(C.meshes, p.w, [p.x, p.y + Math.sin(t * 0.9 + p.ph) * 0.04, p.z, 1], p.yaw + Math.sin(t * 0.4 + p.ph) * 0.3, wp, null); return; }
      var per = p.L / p.sp, u = ((t + p.ph * 9) / per) % 2, bk = u > 1, kk = bk ? 2 - u : u, sx2 = p.x + (kk - 0.5) * p.L * p.dir;
      var syaw = (p.dir * (bk ? -1 : 1)) > 0 ? Math.PI / 2 : -Math.PI / 2;
      var soff = [sx2, p.y + Math.sin(t * 2.2 + p.ph) * 0.05, p.z, 1];
      if (Math.hypot(sx2 - eye[0], p.z - eye[2]) > 160) return;
      PEOPLE.drawPitched(C.meshes, p.w, soff, syaw, Math.floor(t * 1.6 + p.ph) % 2 ? 'reach' : 'hold', -1.15);
      return;
    }
    if (under) return;
    if (p.mode === 'jump') { if (!day || under) return;
      var cyc = (t + p.ph) % 13, jx = p.x, jz = p.z, dz2, waterDir = p.waterDir || -1;
      if (cyc < 3.5) { PEOPLE.drawPerson(C.meshes, p.w, [jx, p.y, jz, 1], Math.PI, cyc > 2.6 ? 'reach' : 'rest', null); return; }
      if (cyc < 4.5) { var u = cyc - 3.5; dz2 = waterDir * u * 2.6; PEOPLE.drawPitched(C.meshes, p.w, [jx, p.y + 1.6 * u - 3.2 * u * u * 1.0, jz + dz2, 1], Math.PI, 'reach', -u * 2.6); jumps.push([jx, jz + waterDir * 2.6, cyc]); return; }
      if (cyc < 5.2) { jumps.push([jx, jz + waterDir * 2.6, cyc]); return; }
      var w2 = Math.min(1, (cyc - 5.2) / 6.5); PEOPLE.drawPitched(C.meshes, p.w, [jx + Math.sin(t * 2 + p.ph) * 0.05, -0.42, jz + waterDir * (2.6 - w2 * 2.0), 1], 0, Math.floor(t * 1.6) % 2 ? 'reach' : 'hold', -1.15); return; }
    if (p.mode === 'porter') { if (!dawn) return;
      var Lp = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]), up = ((t * p.sp + p.ph * 3) / Lp) % 2, ret = up > 1, fp = ret ? 2 - up : up;
      var po = [mix(p.a[0], p.b[0], fp), p.y, mix(p.a[1], p.b[1], fp), 1], pyaw = Math.atan2((p.b[0] - p.a[0]) * (ret ? -1 : 1), (p.b[1] - p.a[1]) * (ret ? -1 : 1)), stp = Math.floor(t * 2.4 + p.ph) % 2 ? 'walkA' : 'walkB';
      PEOPLE.drawPerson(C.meshes, p.w, po, pyaw, ret ? stp : 'carry', stp);
      if (!ret && C.auc) { E.draw(C.auc.shoulder, AUC_LOOK.crateB[0], AUC_LOOK.crateB[1], 0, { off:po, yaw:pyaw }); E.draw(C.auc.shoulderIce, AUC_LOOK.ice[0], AUC_LOOK.ice[1], 7, { off:po, yaw:pyaw }); }
      return; }
    if (p.mode === 'dawn' && p.bid) { if (!dawn) return; PEOPLE.drawPerson(C.meshes, p.w, [p.x, p.y, p.z, 1], p.yaw, (CROWD.marketCall ? CROWD.marketCall.bid===p.bidOrder : Math.sin(t * 0.7 + p.ph * 2) > 0.2) ? 'wave' : 'rest', null); return; }
    if (p.mode === 'dawn') { if (!dawn) return; var dp = p.recorder ? (CROWD.marketCall||Math.sin(t*.85+p.ph)>.15?'down':'hold') : p.caller ? (Math.sin(t * 2.2) > 0 ? 'wave' : 'carry') : (p.pose === 'reach' && Math.sin(t * 0.9 + p.ph) < 0 ? 'rest' : p.pose); PEOPLE.drawPerson(C.meshes, p.w, [p.x, p.y, p.z, 1], p.yaw, dp, null); return; }
    if (p.mode === 'night') { if (day) return; var np = p.pose === 'wave' && Math.sin(t * 0.5 + p.ph) < 0.3 ? 'rest' : p.pose; PEOPLE.drawPerson(C.meshes, p.w, [p.x, p.y, p.z, 1], p.yaw, np, null); return; }
    var off2, yaw2, pose = p.pose, feet = null;
    if (p.mode === 'walk') {
      var L = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]), per = L / p.sp, u = ((t + (p.ph0 != null ? p.ph0 * 7 : p.ph * 3)) / per) % 2, back = u > 1, k = back ? 2 - u : u;
      off2 = [mix(p.a[0], p.b[0], k), p.y, mix(p.a[1], p.b[1], k), 1];
      if (p.y === null) off2[1] = HARBOUR.groundY(off2[0], off2[2]);
      if (off2[1] < 0) return;
      yaw2 = Math.atan2((p.b[0] - p.a[0]) * (back ? -1 : 1), (p.b[1] - p.a[1]) * (back ? -1 : 1));
      pose = Math.floor(t * 2.6 + p.ph) % 2 ? 'walkA' : 'walkB'; feet = pose;
    } else {
      off2 = [p.x, p.y, p.z, 1]; yaw2 = p.yaw;
      if (pose === 'wave' && Math.sin(t * 0.7 + p.ph) < 0) pose = 'rest';
      if (p.mend && Math.sin(t * 1.3 + p.ph) > 0.6) pose = 'down';
    }
    PEOPLE.drawPerson(C.meshes, p.w, off2, yaw2, pose, feet);
    if (p.rod) { var dx = off2[0] - eye[0], dz = off2[2] - eye[2]; if (dx * dx + dz * dz < 120 * 120) E.draw(C.rod, [0.30, 0.24, 0.16], [0.4, 0.34, 0.24], 0, { off:off2, yaw:yaw2 }); }
  });
};
})();

