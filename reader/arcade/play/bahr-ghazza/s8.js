
// Bahr Ghazza: the rest of Gaza City past the edge of the building survey.
//
// RECONSTRUCTED, NOT MAPPED. The 937 surveyed buildings stop where the mapped crop stops; the photographs of the
// harbour (2008-2021) show the city running on to the horizon in every direction inland. These blocks are inferred,
// placed on a grid near the surveyed town's own street angle, with heights by area from the same photos and OSM
// medians used in heights.py: towers on the coast road north and south (Sheikh Radwan's shore, Tel al-Hawa), Rimal's
// 4-10 storeys inland, the lower, denser old city further east, and 2-4 storey block houses toward Shati.
// They are plain walls and flat roofs added to the town's own wall and roof layers, so they cost no extra draws
// and share its colours and window rows; no balconies, details or life. Seen from the harbour they are a skyline.
(function () {
'use strict';
var S = window.HISTORIC_PORT, data = window.BAHR_MAP, E = ENG, B = E.MeshBuilder;
var build = S.build;
var ANG = 4 * Math.PI / 180, CA = Math.cos(ANG), SA = Math.sin(ANG);
var CELL = 28, NEAR = 36, EDGE = 1470;

function hash(i, j, s) { var h = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); }

// every surveyed wall corner, in a coarse grid, so nothing is placed within NEAR metres of the real town
var taken = {};
data.buildings.forEach(function (b) {
  var r = b[1][0];
  for (var i = 0; i < r.length; i += 2) {
    var key = Math.floor(r[i] / NEAR) + ',' + Math.floor(r[i + 1] / NEAR);
    (taken[key] = taken[key] || []).push(r[i], r[i + 1]);
  }
});
function nearSurvey(x, z) {
  var gi = Math.floor(x / NEAR), gj = Math.floor(z / NEAR);
  for (var a = -1; a <= 1; a++) for (var c = -1; c <= 1; c++) {
    var t = taken[(gi + a) + ',' + (gj + c)];
    if (t) for (var k = 0; k < t.length; k += 2) if (Math.hypot(t[k] - x, t[k + 1] - z) < NEAR) return true;
  }
  return false;
}
// every mapped road's outline (major and minor), hashed by 40 m cell, so no block is put across a road
var RC = 40, roadSeg = {};
['major', 'minor'].forEach(function (k) {
  (data[k] || []).forEach(function (part) {
    var p = part[0], start = 0;
    (part[2] || [p.length / 2]).forEach(function (n) {
      for (var i = 0; i < n; i++) {
        var a = start + i * 2, c = start + ((i + 1) % n) * 2, seg = [p[a], p[a + 1], p[c], p[c + 1]];
        var i0 = Math.floor(Math.min(seg[0], seg[2]) / RC), i1 = Math.floor(Math.max(seg[0], seg[2]) / RC);
        var j0 = Math.floor(Math.min(seg[1], seg[3]) / RC), j1 = Math.floor(Math.max(seg[1], seg[3]) / RC);
        for (var gi = i0; gi <= i1; gi++) for (var gj = j0; gj <= j1; gj++) (roadSeg[gi + ',' + gj] = roadSeg[gi + ',' + gj] || []).push(seg);
      }
      start += n * 2;
    });
  });
});
function nearRoad(x, z, r) {
  var gi = Math.floor(x / RC), gj = Math.floor(z / RC);
  for (var a = -1; a <= 1; a++) for (var c = -1; c <= 1; c++) {
    var L = roadSeg[(gi + a) + ',' + (gj + c)]; if (!L) continue;
    for (var k = 0; k < L.length; k++) {
      var q = L[k], dx = q[2] - q[0], dz = q[3] - q[1];
      var t = Math.max(0, Math.min(1, ((x - q[0]) * dx + (z - q[1]) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - q[0] - t * dx, z - q[1] - t * dz) < r) return true;
    }
  }
  return false;
}
// distance to the shoreline, from the mapped coast
var coastPts = [];
data.coast.forEach(function (path) { path.forEach(function (p) { coastPts.push(p); }); });
function coastDist(x, z) {
  var best = Infinity;
  for (var i = 0; i < coastPts.length; i++) { var d = (coastPts[i][0] - x) * (coastPts[i][0] - x) + (coastPts[i][1] - z) * (coastPts[i][1] - z); if (d < best) best = d; }
  return Math.sqrt(best);
}
// storeys by area, from the photographs (REBUILD-PLAN round 1) and the OSM medians
function storeys(x, z, cd, i, j) {
  var u = hash(i, j, 3);
  if (cd < 260) return 6 + Math.floor(u * u * 9);              // coast-road towers, a few very tall
  if (x > 1150) return 2 + Math.floor(u * 3);                   // toward Shati and the camp: low block houses
  if (z > 1150) return 2 + Math.floor(u * 4);                   // the old city to the east, lower and denser
  if (x < -650) return 4 + Math.floor(u * u * 9);               // Tel al-Hawa: mid-rise with towers
  return 3 + Math.floor(u * 6);                                 // Rimal beyond the survey
}

function box(walls, roofs, cx, cz, w, d, h, tw, tint) {
  var ca = Math.cos(ANG + tw), sa = Math.sin(ANG + tw), hw = w / 2, hd = d / 2, pts = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(function (q) {
    return [cx + q[0] * ca - q[1] * sa, cz + q[0] * sa + q[1] * ca];
  });
  var grade = S.elevation(cz) - .12, top = grade + h, low = grade - 1.5;
  var v0 = walls.uv.length;
  for (var k = 0; k < 4; k++) {
    var a = pts[(k + 1) % 4], c = pts[k], u = Math.hypot(a[0] - c[0], a[1] - c[1]) * .19;
    walls.quad(walls.add([a[0], top, a[1]], [0, 1]), walls.add([a[0], low, a[1]], [0, 0]),
               walls.add([c[0], low, c[1]], [u, 0]), walls.add([c[0], top, c[1]], [u, 1]));
  }
  S.paint(walls, v0, tint != null ? tint : cx * 0.0137 + cz * 0.0291 + h * 0.13);
  var ids = pts.map(function (p) { return roofs.add([p[0], top, p[1]], [p[0] * .11, p[1] * .11]); });
  roofs.quad(ids[3], ids[2], ids[1], ids[0]);
}

function join(a, b) {
  var o = new B(); E.appendMesh(o, a); E.appendMesh(o, b);
  return { positions:new Float32Array(o.p), normals:new Float32Array(o.n), uvs:new Float32Array(o.uv), indices:o.idx };
}

// Shati, the Beach camp (al-Shati): 40,734 people on 0.52 km2 at the 2017 census, about 78,000 to a square kilometre.
// Founded as tents in 1948, rebuilt in block. Here each 28 m street cell is split into three or four houses a side of
// 6-9 m, one to four storeys, with alleys of a metre or two between; flat roofs carry tanks and patches of sheet metal,
// and washing is strung across the alleys. RECONSTRUCTED from the camp's photographs, not from a survey.
var SHATI = S.shati = { x0:1150, x1:EDGE, cd1:620, houses:0, cells:[] };
function inShati(x, cd) { return x > SHATI.x0 && cd < SHATI.cd1; }
// Two occupied facing homes share a washing line, stretched diagonally so there is room for cloth.
// Deliberately illustrative domestic details, not a house-by-house record. All anchors are on actual
// walls below both rooflines and above heads; no loose lines tied to a missing/inferred neighbour.
function washingAcross(L, A, Bp, ii, jj) {
  var by = Math.min(A.floor, Bp.floor) + 2.75 + hash(ii,jj,106)*.4;
  function end(h, side, u) {
    var c=Math.cos(h.a),s=Math.sin(h.a),z=side*(h.d*.5+.035);
    return [h.x+u*c-z*s,by,h.z+u*s+z*c];
  }
  var l=end(A,1,-A.w*.28),r=end(Bp,-1,Bp.w*.28),dx=r[0]-l[0],dz=r[2]-l[2];
  var span=Math.hypot(dx,dz); if(span<1.8 || span>9.5)return;
  var sag=Math.min(.23,span*.037), sx=-dz/span,sz=dx/span, arch=function(t){return by-4*sag*t*(1-t);};
  var n=Math.max(1,Math.min(5,Math.floor((span-.5)/.84))), px=function(u,v){return l[0]+u*dx+sx*v;},pz=function(u,v){return l[2]+u*dz+sz*v;};
  var wire=[];for(var k=0;k<=6;k++){var u=k/6;wire.push([px(u,0),arch(u),pz(u,0)]);}
  quickTube(L.sheet,wire,[.016,.016,.016,.016,.016,.016,.016],3);
  for(var q=0;q<n;q++){
    var mid=(q+.5)/n,half=Math.min(.34/span,.38/n),h=.41+hash(ii+q,jj,108)*.32,skew=(hash(ii+q,jj,109)-.5)*.13;
    var mb=L['wash'+Math.floor(hash(ii+q,jj,107)*3)],prev=null;
    for(k=0;k<=4;k++){
      var t=mid+half*(k*.5-1),fold=k%2?.055:-.025,lift=(k===0||k===4)?.03:0;
      var top=mb.add([px(t,fold*.25),arch(t)+.012,pz(t,fold*.25)],[k/4,0]);
      var bot=mb.add([px(t,fold+skew),arch(t)-h+lift,pz(t,fold+skew)],[k/4,1]);
      if(prev)mb.quad(prev[0],prev[1],bot,top);prev=[top,bot];
    }
  }
  SHATI.shoreArt.lines++;SHATI.shoreArt.garments+=n;
}

// Al-Shati's domestic roofscape, inferred at the scale of the houses, not a duplicate shopfront on
// every door. Small open-sided rooms sit opposite the existing water tanks and sheet lean-tos.
// The screen casts an open comb silhouette against the sky. Only near materials gain small pieces.
function roofRoom(N, x,z,w,d,ha,y,ii,jj){
  var ca=Math.cos(ha),sa=Math.sin(ha),rw=Math.min(2.55,w*.38),rd=Math.min(2.05,d*.37),u0=w*.5-rw*.5-.28,v0=-d*.5+rd*.5+.26;
  function pos(u,v){return [x+(u+u0)*ca-(v+v0)*sa,z+(u+u0)*sa+(v+v0)*ca];}
  function box(m,u,h,v,sx,sy,sz){var p=pos(u,v);E.addRotBox(m,p[0],y+h,p[1],sx,sy,sz,ha,0);}
  var h=1.78+hash(ii,jj,124)*.28, kind=Math.floor(hash(ii,jj,126)*3),col=[N.doorG,N.doorB,N.doorW][Math.floor(hash(ii,jj,127)*3)];
  for(var a=-1;a<=1;a+=2)for(var b=-1;b<=1;b+=2)box(N.dark,a*(rw*.5-.05),h*.5,b*(rd*.5-.05),.055,h,.055);
  var sc=kind===0?N.pale:N.conc;
  // Comb/slat screens, open sky between slats; one side stays fully open.
  box(sc,0,.28,-rd*.5,rw,.55,.12);
  for(var q=0;q<5;q++)box(sc,(q-2)*(rw-.32)/4,.88,-rd*.5,.09,.67,.1);
  box(sc,0,1.19,-rd*.5,rw,.08,.11);
  if(kind<2){ // connected shade across the posts, tensioned at the corners and low in the middle
    var p0=pos(-rw*.53,-rd*.53),p1=pos(rw*.53,-rd*.53),p2=pos(rw*.53,rd*.53),p3=pos(-rw*.53,rd*.53),pc=pos(0,0);
    var verts=[[p0,h],[p1,h-.04],[p2,h+.03],[p3,h],[pc,h-.17]].map(function(e){return col.add([e[0][0],y+e[1],e[0][1]],[e[0][0]*.25,e[0][1]*.25]);});
    for(q=0;q<4;q++)col.tri(verts[q],verts[4],verts[(q+1)%4]);
  }else{ // slatted slant of light over a low bench
    for(q=0;q<5;q++)box(N.pale,0,h,-rd*.5+q*rd*.25,rw+.08,.055,.16);
  }
  box(N.pale,0,.4,-rd*.28,rw*.7,.13,.34);
  box(N.conc,-rw*.23,.18,-rd*.28,.1,.36,.24);box(N.conc,rw*.23,.18,-rd*.28,.1,.36,.24);
  SHATI.shoreArt.roofRooms++;
}

function shatiCell(L, walls, roofs, x, z, i, j, street) {
  var occupants=[], pairs=[];
  var n = 3 + (hash(i, j, 21) < .5 ? 1 : 0), step = CELL / n, k = (i * 7 + j * 3) & 3;
  for (var a = 0; a < n; a++) for (var c = 0; c < n; c++) {
    if (street && a === Math.floor(n / 2)) continue;   // the street: one row of houses left out
    var u = hash(i * 5 + a, j * 5 + c, 22); if (u < .06) continue;   // the odd open patch: a yard, a demolished house
    var gx = (a - (n - 1) / 2) * step + (hash(i * 5 + a, j * 5 + c, 23) - .5) * .8, gz = (c - (n - 1) / 2) * step + (hash(i * 5 + a, j * 5 + c, 24) - .5) * .8;
    var hx = x + gx * CA - gz * SA, hz = z + gx * SA + gz * CA;
    var lane = 1.0 + hash(i * 5 + a, j * 5 + c, 25) * 1.1, w = step - lane, d = step - 1.0 - hash(i * 5 + a, j * 5 + c, 26) * 1.0;
    var st = [1, 2, 2, 2, 3, 3, 3, 4][Math.floor(hash(i * 5 + a, j * 5 + c, 27) * 8)], h = st * 2.9 + .35;
    var pz = hash(i * 5 + a, j * 5 + c, 29), twh = (hash(i * 5 + a, j * 5 + c, 28) - .5) * .05; box(walls[k], roofs[k], hx, hz, w, d, h, twh, pz < .9 ? pz * .55 : pz);   // mostly bare block and cream, one in ten painted
    SHATI.houses++;
    var top = S.elevation(hz) - .12 + h, r2 = hash(i * 5 + a, j * 5 + c, 30);
    shatiDress(SHATI.near, hx, hz, w, d, st, top, twh, i * 5 + a, j * 5 + c);
    // the roof: one to three tanks, and on some a lean-to of corrugated sheet over half of it
    var nt = 1 + Math.floor(r2 * 3);
    for (var t = 0; t < nt; t++) {
      var tx = hx + (t - (nt - 1) / 2) * 1.2 * CA, tz = hz + (t - (nt - 1) / 2) * 1.2 * SA + d * .2;
      var tankDark=hash(i + t, j + a + c, 31) < .7;
      E.appendMesh(tankDark ? L.tankB : L.tankW, E.roofTankMesh(E.uprightTube('shatiTank', tx, tz, function (q) { return top + q * 1.05; }, function (q) { return q * 1.05; }, function () { return .5; }, 5, 1),E.roofTankFinish(tx,tz,tankDark)));
    }
    if (r2 > .55) E.addRotBox(L.sheet, hx - w * .2 * CA, top + 1.1, hz - w * .2 * SA, w * .5, .06, d * .8, -ANG + .04, 1);
    if (r2 > .55 && r2 < .8) { E.addRotBox(L.sheet, hx - w * .44 * CA, top + .55, hz - w * .44 * SA, .06, 1.1, d * .8, -ANG, 1); }
    occupants[a*n+c]={x:hx,z:hz,w:w,d:d,a:ANG+twh,floor:S.elevation(hz),st:st};
    if(c<n-1 && st>1 && hash(i*5+a,j*5+c,32)<.45)pairs.push([a,c]);
    if(r2<.55 && hash(i*5+a,j*5+c,123)<(Math.abs(hx-1251.9)<34 && Math.abs(hz-197.3)<68?.34:.035)){
      roofRoom(SHATI.near,hx,hz,w,d,ANG+twh,top,i*5+a,j*5+c);
    }
  }
  pairs.forEach(function(ac){var a=ac[0],c=ac[1],h=occupants[a*n+c],to=occupants[a*n+c+1];if(h&&to&&to.st>1)washingAcross(L,h,to,i*5+a,j*5+c);});
  S.farCity.rects.push(x, z, CELL - 6, CELL - 6, 0);
  SHATI.cells.push(x, z);
  if (street) { var gxs = (Math.floor(n / 2) - (n - 1) / 2) * step; SHATI.streets.push([x + gxs * CA, z + gxs * SA, step, -SA, CA]); }   // the street's middle and its run
}
// The camp from its own alleys, at eye level (the photographs of 2015-2021): painted steel doors, most of them double,
// mint, blue, rust-red or pale grey, gone to rust at the foot, each over a cast concrete step; an air conditioner on a
// bracket here and there; a grey drainpipe down a corner; cables pinned along the walls and slung across the alleys;
// satellite dishes on poles on nearly every roof, all turned the same way, south to the satellites; and the rebar left
// standing out of the roof for the next storey. Their own small layers, drawn only from close by (main.js).
// a thin tube through pts with radii rr, built straight into b: E.tube's general frames cost too much at a few
// thousand cables and dishes, and these runs never turn sharply
function quickTube(b, pts, rr, sides) {
  var n = pts.length, ids = [];
  for (var i = 0; i < n; i++) {
    var a = pts[Math.max(0, i - 1)], c = pts[Math.min(n - 1, i + 1)], tx = c[0] - a[0], ty = c[1] - a[1], tz = c[2] - a[2], tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    var sx = tz, sz = -tx, sl = Math.hypot(sx, sz); if (sl < .1) { sx = 1; sz = 0; sl = 1; } sx /= sl; sz /= sl;   // side: level, square to the run
    var ux = ty * sz, uy = tz * sx - tx * sz, uz = -ty * sx, row = [];                                            // up: run x side
    for (var k = 0; k < sides; k++) { var an = k / sides * 6.2832, co = Math.cos(an) * rr[i], si = Math.sin(an) * rr[i];
      row.push(b.add([pts[i][0] + sx * co + ux * si, pts[i][1] + uy * si, pts[i][2] + sz * co + uz * si], [k / sides, i / (n - 1)])); }
    ids.push(row);
  }
  for (i = 0; i < n - 1; i++) for (k = 0; k < sides; k++) { var k1 = (k + 1) % sides; b.quad(ids[i][k], ids[i + 1][k], ids[i + 1][k1], ids[i][k1]); }
}
function shatiDress(N, hx, hz, w, d, st, top, tw, ii, jj) {
  var ha = ANG + tw, ca = Math.cos(ha), sa = Math.sin(ha), g0 = S.elevation(hz);
  SHATI.homes.push([hx, hz, w, d, ha, st, g0]);
  function hs(s) { return hash(ii, jj, s); }
  function P(lx, lz) { return [hx + lx * ca - lz * sa, hz + lx * sa + lz * ca]; }
  // a box against face f (0: +x, 1: -x, 2: +z, 3: -z, in the house's own frame), s along the face, o out from it
  function onFace(b, f, s, o, cy, W, H, D) {
    var nx = f === 0 ? 1 : f === 1 ? -1 : 0, nz = f === 2 ? 1 : f === 3 ? -1 : 0, e = f < 2 ? w / 2 : d / 2;
    var p = P(nx * (e + o) + (f < 2 ? 0 : s), nz * (e + o) + (f < 2 ? s : 0));
    E.addRotBox(b, p[0], cy, p[1], f < 2 ? D : W, H, f < 2 ? W : D, ha, 0);
  }
  function faceLen(f) { return f < 2 ? d / 2 : w / 2; }
  // doors: one to a house, a second on one in three
  var nd = 1 + (hs(40) < .33 ? 1 : 0), f0 = Math.floor(hs(41) * 4);
  for (var q = 0; q < nd; q++) {
    var f = (f0 + q * 2 + (q ? 1 : 0)) % 4, L = faceLen(f); if (L < 1.4) continue;
    var s = (hs(42 + q) - .5) * (L * 2 - 2.4), pick = hs(44 + q), dw = hs(46 + q) < .6 ? 1.25 : .95;
    var door = pick < .34 ? N.doorG : pick < .6 ? N.doorB : pick < .8 ? N.doorR : N.doorW;
    onFace(N.conc, f, s, .22, g0 + .07, dw + .45, .22, .44);                    // the step
    onFace(N.dark, f, s, .02, g0 + .18 + 1.07, dw + .16, 2.14, .04);            // the frame
    onFace(door, f, s, .03, g0 + .18 + 1.0, dw, 2.0, .06);                      // the leaves
    // An inset transom with daylight slots, a real central door joint, and a pair of pull handles.
    // Upper detail hugs the wall (clear of the alley's chairs/carts), and is batched into near tiles.
    var streetWeight = Math.abs(hx-1251.9)<24 && Math.abs(hz-197.3)<63;
    if(q===0 && hs(121)<(streetWeight?.80:.06)){
      var capY=g0+2.24;
      onFace(N.dark,f,s,.052,capY,dw*.89,.24,.055);
      for(var bar=-1;bar<=1;bar++)onFace(N.pale,f,s+bar*dw*.23,.093,capY,.048,.24,.035);
      onFace(door,f,s,.088,capY+.15,dw+.15,.07,.16);
      onFace(N.dark,f,s,.075,g0+1.16,.019,1.79,.012);
      onFace(N.pale,f,s-.065,.097,g0+1.09,.028,.16,.055);
      onFace(N.pale,f,s+.065,.097,g0+1.09,.028,.16,.055);
      if(st>1 && hs(122)<.52){
        // A projecting shallow sunhood, attached above the doorway, returning into the wall at both sides.
        onFace(N.conc,f,s,.18,g0+2.56,dw+.55,.095,.47);
        onFace(N.conc,f,s-(dw+.23)*.5,.12,g0+2.44,.085,.19,.27);
        onFace(N.conc,f,s+(dw+.23)*.5,.12,g0+2.44,.085,.19,.27);
      }
      SHATI.shoreArt.thresholds++;
    }

    var dnx = f === 0 ? 1 : f === 1 ? -1 : 0, dnz = f === 2 ? 1 : f === 3 ? -1 : 0, dE = f < 2 ? w / 2 : d / 2, dc = P(dnx * dE + (f < 2 ? 0 : s), dnz * dE + (f < 2 ? s : 0));
    SHATI.doors.push([dc[0], dc[1], dnx * ca - dnz * sa, dnx * sa + dnz * ca, g0, dw, f < 2 ? -sa : ca, f < 2 ? ca : sa, L - s, L + s]);   // for the street life (streetlife.js): where, which way out, how wide, room along the wall
  }
  // an air conditioner on one house in three, two on the odd taller one
  var nac = hs(50) < .34 ? (st > 2 && hs(51) < .4 ? 2 : 1) : 0;
  for (q = 0; q < nac; q++) {
    f = Math.floor(hs(52 + q) * 4); L = faceLen(f); if (L < 1.2) continue;
    var fl = Math.min(st - 1, Math.floor(hs(54 + q) * st));
    onFace(N.pale, f, (hs(56 + q) - .5) * (L * 2 - 1.4), .18, g0 + fl * 2.9 + 2.05, .84, .54, .32);
    onFace(N.dark, f, (hs(56 + q) - .5) * (L * 2 - 1.4), .2, g0 + fl * 2.9 + 1.76, .7, .03, .36);    // its bracket
  }
  // a drainpipe down one corner
  if (hs(60) < .45) {
    var cf = hs(61) < .5 ? 1 : -1, cz = hs(62) < .5 ? 1 : -1, pp = P(cf * (w / 2 + .07), cz * (d / 2 - .3));
    E.appendMesh(N.pale, E.uprightTube('shatiPipe', pp[0], pp[1], function (u) { return g0 + .05 + u * (top - g0 + .1); }, function (u) { return u; }, function () { return .055; }, 5, 1));
  }
  // cables: one pinned along a wall under the first slab, one slung across the alley a storey up
  function cable(a, b, sag, r) {
    var pts = [], rr = []; for (var u = 0; u <= 1.001; u += .25) { pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * sag, a[2] + (b[2] - a[2]) * u]); rr.push(r); }
    quickTube(N.dark, pts, rr, 3);
  }
  if (hs(64) < .5) {
    f = Math.floor(hs(65) * 4); L = faceLen(f); var ey = g0 + 2.7 + hs(66) * .3, e = (f < 2 ? w : d) / 2 + .04;
    var nx = f === 0 ? 1 : f === 1 ? -1 : 0, nz = f === 2 ? 1 : f === 3 ? -1 : 0;
    var A = P(nx * e + (f < 2 ? 0 : -L + .2), nz * e + (f < 2 ? -L + .2 : 0)), Bp = P(nx * e + (f < 2 ? 0 : L - .2), nz * e + (f < 2 ? L - .2 : 0));
    cable([A[0], ey, A[1]], [Bp[0], ey, Bp[1]], .07, .014);
  }
  if (st > 1 && hs(67) < .45) {
    var sx2 = (hs(68) - .5) * w * .7, ay = g0 + 3.4 + hs(69) * 1.6, A2 = P(sx2, d / 2 + .02), B2 = P(sx2 + (hs(70) - .5) * 2, d / 2 + 2.6);
    cable([A2[0], ay, A2[1]], [B2[0], ay + (hs(71) - .5) * .8, B2[1]], .22, .012);
  }
  // dishes on the roof, all looking south (-x here) and up to the satellites
  var ndish = (hs(72) < .7 ? 1 : 0) + (hs(73) < .3 ? 1 : 0);
  for (q = 0; q < ndish; q++) {
    var dp = P((hs(74 + q) - .5) * w * .6, (hs(76 + q) - .5) * d * .6), yy = top + .95, ya = Math.PI + (hs(78 + q) - .5) * .5, el = .75 + hs(80 + q) * .2;
    E.addRotBox(N.dark, dp[0], top + .45, dp[1], .05, .9, .05, 0, 0);
    var dir = [Math.cos(ya) * Math.cos(el), Math.sin(el), Math.sin(ya) * Math.cos(el)], R0 = .36 + hs(82 + q) * .18;
    quickTube(N.dish, [[dp[0], yy, dp[1]], [dp[0] + dir[0] * .08, yy + dir[1] * .08, dp[1] + dir[2] * .08], [dp[0] + dir[0] * .16, yy + dir[1] * .16, dp[1] + dir[2] * .16]], [.04, .04 + R0 * .707, .04 + R0], 7);
  }
  // rebar left standing for the next storey
  if (hs(84) < .35) [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (cq, n) {
    var rp = P(cq[0] * (w / 2 - .18), cq[1] * (d / 2 - .18)), rh = .55 + hash(ii + n, jj, 85) * .6;
    E.addRotBox(N.rebar, rp[0], top + rh / 2, rp[1], .035, rh, .035, ha, 0);
    E.addRotBox(N.rebar, rp[0] + .12, top + rh * .4, rp[1] + .08, .03, rh * .8, .03, ha, 0);
  });
}
S.farCity = { count:0, rects:[] };
S.build = function () {
  var layers = build.apply(this, arguments);
  var walls = [0, 1, 2, 3].map(function () { return new B(); }), roofs = [0, 1, 2, 3].map(function () { return new B(); });
  var SL = { tankB:new B(), tankW:new B(), sheet:new B(), wash0:new B(), wash1:new B(), wash2:new B() };
  var SN = SHATI.near = { doorG:new B(), doorB:new B(), doorR:new B(), doorW:new B(), dark:new B(), pale:new B(), conc:new B(), dish:new B(), rebar:new B() };
  SHATI.shoreArt={lines:0,garments:0,thresholds:0,roofRooms:0};
  SHATI.houses = 0; SHATI.cells = []; SHATI.doors = []; SHATI.homes = []; SHATI.streets = [];
  var n = 0, R = Math.ceil(EDGE * 1.1 / CELL);
  for (var i = -R; i <= R; i++) for (var j = -R; j <= R; j++) {
    // the cell centre on the rotated street grid, jittered a little
    var gx = i * CELL + (hash(i, j, 1) - .5) * 6, gz = j * CELL + (hash(i, j, 2) - .5) * 6;
    var x = gx * CA - gz * SA, z = gx * SA + gz * CA;
    if (Math.abs(x) > EDGE || z > EDGE || z < 0) continue;
    if (!(S.groundY(x, z) > 0) || S.groundY(x + 20, z) <= 0 || S.groundY(x - 20, z) <= 0 || S.groundY(x, z - 30) <= 0) continue;
    if (nearSurvey(x, z)) continue;
    if (nearRoad(x, z, CELL * 0.62)) continue;                   // never across a mapped road
    var cd = coastDist(x, z);
    if (cd < 75) continue;                                       // the beach and the coast road stay open
    // the main roads every few blocks, staggered so none runs dead straight to the horizon
    var bi = Math.floor(j / 8), bj = Math.floor(i / 9);
    if (inShati(x, cd)) { shatiCell(SL, walls, roofs, x, z, i, j, (((i + bi * 4) % 9) + 9) % 9 === 0); n++; continue; }   // the camp: a street of a few metres one cell in nine, the rest alleys
    if (hash(i, j, 4) < .07) continue;                            // empty lots, yards, a school ground
    if ((((i + bi * 4) % 9) + 9) % 9 === 0 || (((j + bj * 3) % 8) + 8) % 8 === 0) continue;
    var w = CELL * (.68 + hash(i, j, 5) * .22), d = CELL * (.68 + hash(i, j, 6) * .22);   // 3-9 m streets between
    var h = storeys(x, z, cd, i, j) * 3 + .6;
    var k = (i * 7 + j * 3) & 3;
    var tw = (hash(i, j, 7) - .5) * .12;
    box(walls[k], roofs[k], x, z, w, d, h, tw);
    S.farCity.rects.push(x, z, w, d, tw);   // for the town map: a paved yard round each block
    n++;
  }
  Object.keys(SL).forEach(function (k) { layers['shati' + k[0].toUpperCase() + k.slice(1)] = SL[k].finish(); });
  Object.keys(SN).forEach(function (k) { SN[k] = SN[k].finish(); });   // not site layers: main.js tiles them small and draws them only near
  walls.forEach(function (b, k) {   // their own layers: painted windows, no shadows cast, left out of the harbour's reflection
    layers['farWall' + k] = b.finish(); layers['farRoof' + k] = roofs[k].finish();
  });
  // The mapped land ends 1.5 km inland at a straight edge, already 17 m up the slope, and at dusk that edge stood
  // against the sky as a pale band. Carry the ground on, level, to 7.5 km behind and to the sides, past the 3 km far plane; the shader takes
  // ground that far out to the sky's own colour at the horizon, so neither the far plane nor the ground's end shows as a line.
  if (layers.land) {
    var sk = new B(), ZE = 1500, XE = 1500, FAR = 7500, y = function (z) { return S.elevation(Math.min(z, ZE)) - .05; };
    function q(a, b, c, d) { var ids = [a, b, c, d].map(function (p) { return sk.add([p[0], p[1], p[2]], [p[0] * .11, p[2] * .11]); }); sk.quad(ids[0], ids[1], ids[2], ids[3]); }
    q([-FAR, y(ZE), ZE], [-FAR, y(ZE), FAR], [FAR, y(ZE), FAR], [FAR, y(ZE), ZE]);               // behind the city
    [-1, 1].forEach(function (sd) {                                                               // either side, well inland
      for (var z0 = 450; z0 < ZE; z0 += 150) { var z1 = Math.min(ZE, z0 + 150);
        if (sd < 0) q([-FAR, y(z0), z0], [-FAR, y(z1), z1], [-XE, y(z1), z1], [-XE, y(z0), z0]);
        else q([XE, y(z0), z0], [XE, y(z1), z1], [FAR, y(z1), z1], [FAR, y(z0), z0]); }
    });
    layers.land = join(layers.land, sk.finish());
  }
  S.farCity.count = n;
  return layers;
};
})();

