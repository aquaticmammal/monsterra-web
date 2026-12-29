
// Bahr Ghazza: the town's trees, grown with the plant grammars from Houseplant Simulator and Zaytouna.
// Ficus along the mapped main roads (the street tree in the Rimal photos), Aleppo pines and olives in the gardens,
// figs and orange trees in house yards. Each species is grown a few times at its real size, then instanced:
// a full version near the eye, a light one further off, none past the fog, as the palms are.
(function () {
'use strict';
var E = ENG, M = E.math, D = window.BAHR_MAP, HP = HISTORIC_PORT;
var T = window.TREES = {};
// Illustrative street horticulture, not an inventory of the plants at any particular address.
var SG=window.STREETGREEN={points:[],stats:{n:0,calls:0,tri:0},pools:[]};
SG.build=function(slots,doors,safe){
  var pots=SG.points=[], P=SG.pools=[],species=['mint','khubeiza','sabr','iris'],cols=[[.17,.37,.12],[.19,.365,.14],[.22,.42,.29],[.205,.34,.10]],
      acc=[[.44,.56,.20],[.50,.59,.25],[.44,.59,.365],[.46,.56,.19]],
      // Every draw uses the existing world-light shader; no emissive colours.
      flower=[[.65,.67,.72],[.71,.50,.63],[.68,.30,.125],[.46,.32,.66]];
  var CAP=40,data;
  function vessel(){var b=new E.MeshBuilder(),n=12,rings=[];
    [[.02,.235],[.055,.24],[.405,.315],[.422,.34],[.485,.335],[.485,.291],[.438,.284]].forEach(function(h){var a=[];
      for(var k=0;k<n;k++){var r=k/n*Math.PI*2;a.push(b.add([h[1]*Math.cos(r),h[0],h[1]*Math.sin(r)],[k/n,h[0]]));}
      if(rings.length){var prev=rings[rings.length-1];for(k=0;k<n;k++){var w=(k+1)%n;b.quad(prev[w],prev[k],a[k],a[w]);}}rings.push(a);});
    return b.finish();}
  function soil(){var b=new E.MeshBuilder(),a=[],c=b.add([0,.447,0]);for(var i=0;i<12;i++)a.push(b.add([.288*Math.cos(i*Math.PI/6),.447,.288*Math.sin(i*Math.PI/6)]));for(i=0;i<12;i++)b.tri(c,a[(i+1)%12],a[i]);return b.finish();}
  species.forEach(function(name,i){
    var par={x:0,y:.445,z:0,s:[.88,1.11,.92,.67][i],seed:1.72+i*.79,seedInt:9+i,leafS:1.20,full:.53,lod:true},g;
    E.setLOD(2);try{g=E.grow[name](par,[1.10,1.14,1.24,1.05][i]);}finally{E.setLOD(0);}
    var parts=[];
    function part(m,c,a,mat,opt){if(m&&m.indices.length)parts.push([E.upload(m),c,a,mat,opt||{},m.indices.length/3]);}
    var dirt=new E.MeshBuilder();E.appendMesh(dirt,soil());if(i!==2&&g.stem)E.appendMesh(dirt,g.stem);
    part(dirt.finish(),[.31,.275,.17],[.40,.335,.175],0);
    part(g.leaves,cols[i],acc[i],i===2?0:1,{kind:[3,3,0,1][i]});
    part(g.flowers||g.fruit,flower[i],flower[i],0);
    data=new Float32Array(CAP*8);P.push({parts:parts,data:data,buf:E.makeInst(data),n:0});
  });
  var ceramics=[[.63,.315,.185],[.68,.63,.495],[.35,.445,.405]];
  ceramics.forEach(function(c){data=new Float32Array(CAP*8);var shape=vessel();P.push({parts:[[E.upload(shape),c,c,0,{},shape.indices.length/3]],data:data,buf:E.makeInst(data),n:0});});
  function h(v){var f=Math.sin(v*12.31+3.11)*4385.249;return f-Math.floor(f);}
  slots.sort(function(a,b){return (a[4]==='treebed'?-2:a[4]==='yard'?-1:0)-(b[4]==='treebed'?-2:b[4]==='yard'?-1:0)||h(a[5]+11)-h(b[5]+11);});
  // This lightweight ribbon excludes the actual game's sampled pedestrian route and handoffs, not a claim about a historical footpath.
  // Simplified to 7.5 cm, checked against the full walk line after integration. Keep a body width PLUS mature leaf reach clear.
  var path=[[-185.08,341.76],[-182.09,341.86],[-180.12,342.61],[-162.4,343.07],[-146.6,343.62],[-137.29,343.71],[-125.14,343.29],[-105.33,342.4],[-72.61,340.49],[-56.72,339.33],[-46.49,338.44],[-38.14,337.32],[-19.57,334.35],[2.84,331.65],[40.21,327.38],[90.47,321.89],[134.78,316.75],[160.13,314.21],[170.8,313.36],[180.47,312.73],[190.12,312.27],[199.8,311.96],[222.18,311.71],[254.58,311.92]];
  function onWalk(x,z,reach){if(x< -188||x>258)return false;
    var rr=1.30+reach;
    for(var i=1;i<path.length;i++){var a=path[i-1],b=path[i];if(x<Math.min(a[0],b[0])-rr||x>Math.max(a[0],b[0])+rr)continue;
      var dx=b[0]-a[0],dz=b[1]-a[1],u=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
      if(Math.hypot(x-a[0]-u*dx,z-a[1]-u*dz)<rr)return true;}
    return false;}
  function place(x,z,id,k,s,sel,group,bed){
    var rad=.48*s;
    if(!safe(x,z,rad)||onWalk(x,z,s*[.91,1.13,.69,.57][k])||doors.some(function(a){var dx=a[0]-x,dz=a[1]-z;return dx*dx+dz*dz<(1.03+rad)*(1.03+rad);})||
       pots.some(function(a){return Math.hypot(a.x-x,a.z-z)<(group===a.group?1.05:4.85);}))return false;
    pots.push({x:x,z:z,y:HP.elevation(z)+.027,sc:s,k:k,col:Math.floor(h(id+2.1)*3),yaw:h(id+3.1)*6.28,
      seed:h(id+8.7)*4,bed:bed,group:group,role:sel,far:(sel==='companion'?36:72)+h(id+1.1)*9});return true;
  }
  var beds=0,seenBed=new Set();
  slots.forEach(function(a,idx){var bed=a[4]==='treebed';if(pots.length>=220 || (bed&&(beds>=48||seenBed.has(a[5]))))return;
    var id=a[5],q=h(id*.11+3),size=(a[4]==='yard'?1.47:1.18)+.30*h(id+1),k=q<.32?2:q<.53?0:q<.80?1:3;
    if(bed){k=q<.40?2:q<.78?1:0;size=1.22+.5*h(id+.2);}
    if(!place(a[0],a[1],id,k,size,a[4],idx,bed))return;
    if(bed){beds++;seenBed.add(id);}
    if(bed||h(id+51)<.69){var off=1.1+.36*h(id+5);place(a[0]-off*a[2],a[1]-off*a[3],id+11,(k+1+Math.floor(h(id+8)*2))%4,size*.69,'companion',idx,bed);}
  });
  SG.species=species;SG.stats.total=pots.length;
};
SG.draw=function(eye,fr){
  var s=SG.stats,p=SG.pools,pts=SG.points,n=0,max=E.inst?40:9,cands=SG.visible||(SG.visible=[]);cands.length=0;
  var z=window.LOADK||1;z=Math.max(.78,Math.min(1,z));s.calls=0;s.tri=0;s.n=0;
  if(eye[1]>105||eye[0]<-360||eye[0]>428||eye[2]<130||eye[2]>548)return;
  for(var i=0;i<p.length;i++)p[i].n=0;
  for(i=0;i<pts.length;i++){var v=pts[i],dx=v.x-eye[0],dy=v.y-eye[1],dz=v.z-eye[2],d2=dx*dx+dy*dy+dz*dz,far=v.far*z;
    if(d2>=far*far||(fr&&!E.sphereIn(fr,v.x,v.y+1,v.z,2.4)))continue;
    v.d=d2;var t=Math.min(1,(far-Math.sqrt(d2))/17);v.drawScale=v.sc*t*t*(3-2*t);if(v.drawScale>.025)cands.push(v);}
  if(cands.length>max)cands.sort(function(a,b){return a.d-b.d;});
  for(i=0;i<cands.length&&i<max;i++){var v=cands[i];for(var j=0;j<(v.bed?1:2);j++){var pool=p[j?4+v.col:v.k],a=pool.data,o=(pool.n++)*8;a[o]=v.x;a[o+1]=v.y-(v.bed ? .438*v.drawScale : 0);a[o+2]=v.z;a[o+3]=v.drawScale;a[o+4]=v.yaw;a[o+5]=v.seed;a[o+6]=1;a[o+7]=0;}n++;}
  p.forEach(function(b){if(!b.n)return;E.fillInst(b.buf,b.data,b.n);b.parts.forEach(function(m){E.drawInst(m[0],b.buf,b.n,m[1],m[2],m[3],m[4]);s.calls+=E.inst?1:b.n;s.tri+=b.n*m[5];});});s.n=n;
};

var NEAR = 95, FAR = 650, SHADOW = 200;

// ---- where things are: buildings and roads, hashed into 40 m cells ----
var CELL = 40;
function key(x, z) { return Math.floor(x / CELL) + ',' + Math.floor(z / CELL); }
function rings(part) { var out = [], p = part[0], o = 0; part[2].forEach(function (n) { out.push(p.slice(o, o + n * 2)); o += n * 2; }); return out; }
// long rings (the road outlines run to hundreds of points) get their edges sorted into 4 m bands of z, so a test walks
// only the edges that could cross its row; the answer is exactly the full walk's
function band(r) {
  if (r.length < 48) return r;
  var z0 = 1e9, z1 = -1e9, B = 4, i, j;
  for (i = 1; i < r.length; i += 2) { z0 = Math.min(z0, r[i]); z1 = Math.max(z1, r[i]); }
  var n = Math.floor((z1 - z0) / B) + 1, bands = []; for (i = 0; i < n; i++) bands.push([]);
  for (i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { var a = Math.floor((Math.min(r[i + 1], r[j + 1]) - z0) / B), c = Math.floor((Math.max(r[i + 1], r[j + 1]) - z0) / B); for (var k = a; k <= c; k++) bands[k].push(i); }
  r.bz = z0; r.bands = bands; return r;
}
function inRing(x, z, r) {
  if (r.bands) {
    var L = r.bands[Math.floor((z - r.bz) / 4)], c2 = false; if (!L) return false;
    for (var q = 0; q < L.length; q++) { var i2 = L[q], j2 = i2 ? i2 - 2 : r.length - 2, zi2 = r[i2 + 1], zj2 = r[j2 + 1]; if ((zi2 > z) !== (zj2 > z) && x < (r[j2] - r[i2]) * (z - zi2) / (zj2 - zi2) + r[i2]) c2 = !c2; }
    return c2;
  }
  var c = false; for (var i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { var zi = r[i + 1], zj = r[j + 1]; if ((zi > z) !== (zj > z) && x < (r[j] - r[i]) * (z - zi) / (zj - zi) + r[i]) c = !c; } return c; }
function inPart(x, z, rs) { var c = false; for (var i = 0; i < rs.length; i++) if (inRing(x, z, rs[i])) c = !c; return c; }
function ck(cx, cz) { return (cx + 4096) * 8192 + cz + 4096; }   // a cell's key as a number: no string built per query
function index(parts) {
  var H = {};
  parts.forEach(function (part) {
    var rs = rings(part).map(band), p = part[0], x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (var i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
    var e = { rs:rs, box:[x0, x1, z0, z1] };
    for (var cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (var cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) (H[ck(cx, cz)] = H[ck(cx, cz)] || []).push(e);
  });
  var stamp = 0;   // each query visits each cell, and each outline, once: the 3 x 3 offsets mostly land in the same cell
  return function (x, z, pad) {
    pad = pad || 0; stamp++;
    var ca = Math.floor((x - pad) / CELL), cb = Math.floor((x + pad) / CELL), za = Math.floor((z - pad) / CELL), zb = Math.floor((z + pad) / CELL);
    for (var cx = ca; cx <= cb; cx++) for (var cz = za; cz <= zb; cz++) {
      var L = H[ck(cx, cz)]; if (!L) continue;
      for (var i = 0; i < L.length; i++) { var b = L[i].box; if (L[i].seen === stamp) continue; L[i].seen = stamp; if (x < b[0] - pad || x > b[1] + pad || z < b[2] - pad || z > b[3] + pad) continue;
        if (inPart(x, z, L[i].rs)) return true;
        if (pad && ((x + pad <= b[1] && inPart(x + pad, z, L[i].rs)) || (x - pad >= b[0] && inPart(x - pad, z, L[i].rs)) || (z + pad <= b[3] && inPart(x, z + pad, L[i].rs)) || (z - pad >= b[2] && inPart(x, z - pad, L[i].rs)))) return true; }
    }
    return false;
  };
}

T.index = index;
T.build = function () {
  var inBuilding = index(D.buildings.map(function (b) { return b[1]; }));
  var inRoad = index(D.major.concat(D.minor));
  var inPark = index((D.parks || []).concat(D.rashidGarden || []));
  var taken = {};
  function crowded(x, z, d) {
    var cx = Math.floor(x / 10), cz = Math.floor(z / 10);
    for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) { var L = taken[(cx + i) + ',' + (cz + j)]; if (L) for (var k = 0; k < L.length; k++) if (Math.hypot(L[k][0] - x, L[k][1] - z) < Math.max(d, L[k][2])) return true; }
    return false;
  }
  function claim(x, z, d) { var k = Math.floor(x / 10) + ',' + Math.floor(z / 10); (taken[k] = taken[k] || []).push([x, z, d]); }
  var r = M.rng(7741), sp = { ficus:[], pine:[], olive:[], fig:[], orange:[], tamarisk:[] };
  function ok(x, z, clear, gap) {
    if (HP.groundY(x, z) < 1.2 || z < HP.beach(x) + 8) return false;            // dry land, off the sand of the beach
    if (inBuilding(x, z, clear) || inRoad(x, z, 0.6) || crowded(x, z, gap)) return false;
    return true;
  }
  function plant(kind, x, z, s, gap) {
    claim(x, z, gap);
    sp[kind].push(x, HP.elevation(z) - 0.05, z, s, r() * 6.283, Math.floor(r() * 900), 0.9 + r() * 0.2, (r() - 0.5) * 0.06);
  }
  // the lived-in layer's own kerb trees, figs and citrus, placed house by house: grown for real here
  ((HP.life && HP.life.treePts) || []).forEach(function (t) {
    var u = r(), kind = t[0] === 'fig' ? 'fig' : t[0] === 'citrus' ? 'orange' : t[0] === 'tamarisk' ? 'tamarisk' : (u < 0.3 ? 'olive' : 'ficus');
    plant(kind, t[1], t[2], kind === 'ficus' ? 0.7 + r() * 0.3 : 0.85 + r() * 0.3, 4);
  });
  // street trees: walk each road's edge, step off it onto the pavement
  function edges(parts, step, chance, kind) {
    parts.forEach(function (part) {
      rings(part).forEach(function (ring) {
        for (var i = 0; i < ring.length; i += 2) {
          var j = (i + 2) % ring.length, ax = ring[i], az = ring[i + 1], bx = ring[j], bz = ring[j + 1], L = Math.hypot(bx - ax, bz - az);
          if (L < 4) continue;
          var nx = -(bz - az) / L, nz = (bx - ax) / L;
          for (var t = step * (0.3 + r() * 0.5); t < L; t += step * (0.8 + r() * 0.5)) {
            if (r() > chance) continue;
            var px = ax + (bx - ax) * t / L, pz = az + (bz - az) * t / L;
            var side = inRoad(px + nx * 1.5, pz + nz * 1.5) ? -1 : 1, off = 1.6 + r() * 0.8, x = px + nx * off * side, z = pz + nz * off * side;
            if (ok(x, z, 1.4, 7)) plant(kind, x, z, 0.85 + r() * 0.35, 7);
          }
        }
      });
    });
  }
  edges(D.major, 15, 0.92, 'ficus');
  edges(D.minor, 22, 0.42, 'ficus');
  // gardens and parks: pines, olives and ficus among the lawns, and in the corniche garden where the blob trees stood
  (D.rashidTrees || []).forEach(function (p) { var x = p[0], z = p[1], u = r(); if (!crowded(x, z, 5)) plant(u < 0.45 ? 'pine' : u < 0.8 ? 'olive' : 'ficus', x, z, 0.85 + r() * 0.3, 6); });
  var parks = (D.parks || []);
  parks.forEach(function (part) {
    var p = part[0], x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, rs = rings(part);
    for (var i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
    for (var x = x0 + 4; x < x1; x += 11) for (var z = z0 + 4; z < z1; z += 11) {
      var jx = x + (r() - 0.5) * 6, jz = z + (r() - 0.5) * 6;
      if (!inPart(jx, jz, rs) || r() < 0.3 || !ok(jx, jz, 2, 7)) continue;
      var u = r(); plant(u < 0.3 ? 'pine' : u < 0.65 ? 'olive' : 'ficus', jx, jz, 0.8 + r() * 0.35, 7);
    }
  });
  // ---- grow each species: three variants near, three light ones far ----
  // far off, a grammar's thousands of needle tufts or olive leaves become a few crown masses on the same trunk
  function crown(g, v, n, rad, squash, at) {
    var cm = new E.MeshBuilder(), pr = M.rng(v * 13 + 5), H = 0, pp = g.leaves.positions;
    for (var i = 1; i < pp.length; i += 3) H = Math.max(H, pp[i]);
    for (var c = 0; c < n; c++) { var a = c * 2.4 + pr(), rr = c ? rad * (0.55 + pr() * 0.6) : 0; E.appendMesh(cm, E.createOrb([Math.cos(a) * rr, H * (at + pr() * 0.12) - rad * squash, Math.sin(a) * rr], rad * (1 + pr() * 0.4), squash + pr() * 0.1)); }
    g.leaves = cm.finish(); g.orb = true;
  }
  function grow(kind, v, lite) {
    var P = { x:0, y:0, z:0, seed:v * 2.3 + 0.7, seedInt:v + 2, leafS:1, full:lite ? 0.2 : 0.7, lod:lite };
    E.setLOD(lite ? 2 : 1);
    var g;
    if (kind === 'tamarisk') { P.s = 1.9; P.full = lite ? 0.55 : 1.0; P.leafS = lite ? 2.1 : 1.35; g = E.grow.tree(P, 2.4 + v * 0.1, { fruitEvery:1, leafLen:1.4, leafWide:0.36, reach:1.3 }); }   // feathery and full: thin leaves read as a dead tree
    else if (kind === 'ficus') { P.s = 2.6; P.full = lite ? 0.3 : 1.0; P.leafS = lite ? 1.7 : 1.1; g = E.grow.tree(P, 2.6, { fruitEvery:1, leafLen:1.05, leafWide:0.52, reach:1.15 }); }
    else if (kind === 'orange') { P.s = 1.25; P.full = lite ? 0.25 : 0.8; g = E.grow.tree(P, 2.4 + v * 0.3, { fruitEvery:0.55, fruitR:0.06, leafLen:1.2, leafWide:0.5 }); }
    else if (kind === 'fig') { P.s = 1.35; P.full = lite ? 0.35 : 0.8; g = E.grow.fig(P, 2.4 + v * 0.3); g.fruit = null; }
    else if (kind === 'olive') { P.s = 1.35; P.full = 0.3; P.leafS = 1.5; E.setLOD(lite ? 2 : 1); g = E.grow.olive(P, 2.6 + v * 0.3); g.fruit = null; if (lite) crown(g, v, 4, 1.5, 0.55, 0.62); }
    else { P.s = 1.65; P.full = 0.22; E.setLOD(2); g = E.grow.pine(P, 2.8 + v * 0.3, {}); g.fruit = null;
      if (lite) crown(g, v, 5, 2.1, 0.42, 0.86); }
    E.setLOD(0);
    var ext = { R:0, y0:1e9, y1:-1e9 };   // the tree's reach round its foot and its height span, for the shadow pass's culling
    [g.stem, g.leaves].forEach(function (m) { var Q = m && m.positions; if (!Q) return;
      for (var i = 0; i < Q.length; i += 3) { ext.R = Math.max(ext.R, Math.hypot(Q[i], Q[i + 2])); ext.y0 = Math.min(ext.y0, Q[i + 1]); ext.y1 = Math.max(ext.y1, Q[i + 1]); } });
    return { orb:!!g.orb, ext:ext, stem:E.upload(g.stem), leaves:E.upload(g.leaves), fruit:g.fruit && g.fruit.indices && g.fruit.indices.length ? E.upload(g.fruit) : null };
  }
  var LOOK = {   // leaf kind and colours, bark kind and colours: the shader's per-species leaf and bark
    ficus:  { lk:2, lb:[0.16, 0.30, 0.12], la:[0.30, 0.44, 0.18], bk:3, bb:[0.50, 0.49, 0.44], ba:[0.62, 0.60, 0.55] },
    orange: { lk:2, lb:[0.15, 0.31, 0.11], la:[0.28, 0.46, 0.16], bk:2, bb:[0.40, 0.40, 0.32], ba:[0.50, 0.50, 0.40], fb:[0.95, 0.52, 0.08], fa:[1.0, 0.66, 0.16] },
    fig:    { lk:3, lb:[0.26, 0.40, 0.14], la:[0.44, 0.56, 0.22], bk:3, bb:[0.56, 0.55, 0.50], ba:[0.66, 0.65, 0.60] },
    tamarisk:{ lk:1, lb:[0.34, 0.42, 0.33], la:[0.50, 0.56, 0.46], bk:5, bb:[0.40, 0.34, 0.28], ba:[0.52, 0.45, 0.37] },
    olive:  { lk:1, lb:[0.30, 0.36, 0.24], la:[0.50, 0.55, 0.42], bk:1, bb:[0.42, 0.40, 0.34], ba:[0.55, 0.52, 0.45] },
    pine:   { lk:20, lb:[0.17, 0.27, 0.13], la:[0.28, 0.38, 0.18], bk:9, bb:[0.48, 0.30, 0.20], ba:[0.60, 0.40, 0.26] }
  };
  var out = { kinds:[], eye:[1e9, 0, 1e9], count:0 };
  Object.keys(sp).forEach(function (kind) {
    var all = sp[kind]; if (!all.length) return;
    // split each species three ways by variant so the copies don't all look alike
    for (var v = 0; v < 3; v++) {
      var mine = []; for (var o = v * 8; o < all.length; o += 24) for (var q = 0; q < 8; q++) mine.push(all[o + q]);
      if (!mine.length) continue;
      var n = mine.length;
      out.kinds.push({ kind:kind, look:LOOK[kind], near:grow(kind, v, false), far:grow(kind, v, true), all:new Float32Array(mine),
        nearA:new Float32Array(n), farA:new Float32Array(n), shA:new Float32Array(n), nn:0, nf:0, ns:0,
        bufN:E.makeInst(new Float32Array(n)), bufF:E.makeInst(new Float32Array(n)), bufS:E.makeInst(new Float32Array(n)) });
    }
    out.count += all.length / 8;
    out[kind] = all.length / 8;
  });
  return out;
};

function split(T, eye, FR) {   // every frame: cheap for under a thousand trees, and it keeps those behind the camera off the GPU
  T.kinds.forEach(function (K) {
    K.nn = K.nf = K.ns = 0;
    for (var o = 0; o < K.all.length; o += 8) {
      var d = Math.hypot(K.all[o] - eye[0], K.all[o + 2] - eye[2]), D, k;
      if (d > FAR * (window.LOADK || 1)) continue;
      if (d < SHADOW) { var ks = K.ns++ * 8; for (var q = 0; q < 8; q++) K.shA[ks + q] = K.all[o + q]; }
      if (FR && !E.sphereIn(FR, K.all[o], K.all[o + 1] + 5, K.all[o + 2], 9)) continue;
      if (d < NEAR * (window.LOADK || 1)) { D = K.nearA; k = K.nn++ * 8; } else { D = K.farA; k = K.nf++ * 8; }
      for (q = 0; q < 8; q++) D[k + q] = K.all[o + q];
    }
    if (K.nn) E.fillInst(K.bufN, K.nearA, K.nn); if (K.nf) E.fillInst(K.bufF, K.farA, K.nf); if (K.ns) E.fillInst(K.bufS, K.shA, K.ns);
  });
}
T.draw = function (T, eye, FR) {
  split(T, eye, FR);
  T.kinds.forEach(function (K) {
    var L = K.look;
    [[K.near, K.bufN, K.nn], [K.far, K.bufF, K.nf]].forEach(function (A) {
      var m = A[0], n = A[2]; if (!n) return;
      E.drawInst(m.stem, A[1], n, L.bb, L.ba, 11, { kind:L.bk });
      if (m.orb) E.drawInst(m.leaves, A[1], n, L.lb, L.la, 0); else E.drawInst(m.leaves, A[1], n, L.lb, L.la, 1, { kind:L.lk });
      if (m.fruit && L.fb) E.drawInst(m.fruit, A[1], n, L.fb, L.fa, 7);
    });
  });
};
// the shadow pass's list: trees within SHADOW of the eye whose sphere (the far mesh's reach and height, scaled, plus
// its lean) touches the sun's box. The main pass makes its own lists afterwards, so they are not touched here.
T.shadow = function (T, eye) {
  var P = E.cullInst ? E.cullP : null;
  T.kinds.forEach(function (K) {
    var A = K.all, X = K.far.ext; K.ns = 0;
    for (var o = 0; o < A.length; o += 8) {
      var d = Math.hypot(A[o] - eye[0], A[o + 2] - eye[2]);
      if (d > FAR * (window.LOADK || 1) || d >= SHADOW) continue;
      if (P) { var s = A[o + 3], lean = Math.abs(A[o + 7]) * s * Math.max(Math.abs(X.y0), Math.abs(X.y1));
        if (!E.sphereIn(P, A[o], A[o + 1] + s * (X.y0 + X.y1) / 2, A[o + 2], Math.hypot(s * X.R + lean, s * (X.y1 - X.y0) / 2) + 1)) continue; }
      var ks = K.ns++ * 8; for (var q = 0; q < 8; q++) K.shA[ks + q] = A[o + q];
    }
    if (K.ns) E.fillInst(K.bufS, K.shA, K.ns);
  });
  T.kinds.forEach(function (K) { if (!K.ns) return; E.drawInst(K.far.stem, K.bufS, K.ns, [0, 0, 0], null, 0); E.drawInst(K.far.leaves, K.bufS, K.ns, [0, 0, 0], null, 0); });
};
})();

