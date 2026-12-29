
// Bahr Ghazza: the streets' overhead. Concrete poles along every mapped road with the bundles of wire sagging between
// them, a transformer here and there, and street lamps on the main roads. The lamps belong to their district's turn on
// the grid (the same rota the windows keep, 11 hours of mains in 24): when a district's hours are off, its lamps are dark.
// Everything is grouped by district (380 x 300 m), which is also how it is culled.
(function () {
'use strict';
var E = ENG, M = E.math, H = HISTORIC_PORT, D = window.BAHR_MAP;
var S = window.STREETS = {};
var DW = 380, DD = 300, FAR_WIRE = 330, FAR_POLE = 650, FAR_KERB = 240;
var LOOK = {
  pole:[[.58,.58,.56],[.70,.70,.68],3], wire:[[.05,.05,.05],[.10,.10,.10],0], box:[[.46,.48,.46],[.56,.58,.56],0],
  arm:[[.40,.40,.40],[.52,.52,.50],0], head:[[.30,.30,.30],[.42,.42,.40],0],
  kerb:[[.60,.59,.56],[.66,.65,.62],0,{ seed:65 }], kerbP:[[.09,.09,.09],[.90,.90,.86],0,{ seed:65 }]
};
var LIT = [[1.0, .74, .40], [1.0, .82, .52], 9];
function hash2(x, y) { var v = x * 0.7548777 + y * 0.5698403; return v - Math.floor(v); }   // the R2 sequence: no sin(), so the GPU and this agree
// the shader's gridOn(): is this district on the mains at day fraction t
S.powered = function (cx, cz, t) { if (S.allOn) return true; var ph = hash2(cx + 17, cz + 17) * 24, f = ((t * 24 - ph) / 24); f -= Math.floor(f); return f < 11 / 24; };

S.build = function () {
  var r = M.rng(3301), D0 = {};
  var inBuilding = TREES.index(D.buildings.map(function (b) { return b[1]; }));
  var roads = D.major.concat(D.minor), inRoad = TREES.index(roads);
  function dist(x, z) {
    var cx = Math.floor(x / DW), cz = Math.floor(z / DD), k = cx + ',' + cz;
    if (!D0[k]) { var d = D0[k] = { cx:cx, cz:cz, x:(cx + .5) * DW, z:(cz + .5) * DD, b:{} }; Object.keys(LOOK).concat(['glow']).forEach(function (n) { d.b[n] = new E.MeshBuilder(); }); }
    return D0[k];
  }
  function box(d, n, x, y, z, w, h, dp, yaw) { E.addRotBox(d.b[n], x, y, z, w, h, dp, yaw || 0, 1); }
  function wire(d, a, c, sag, rad) {
    var L = Math.hypot(c[0] - a[0], c[2] - a[2]);
    E.appendMesh(d.b.wire, E.tube(function (u) { return [M.mix(a[0], c[0], u), M.mix(a[1], c[1], u) - Math.sin(u * Math.PI) * sag, M.mix(a[2], c[2], u)]; }, function () { return rad; }, 3, Math.max(3, Math.round(L / 6)), [0, 1, 0]));
  }
  function glow(d, x, y, z, R) {
    var g = d.b.glow, q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (c) { return g.add([x + c[0] * R, y, z + c[1] * R], [c[0] > 0 ? 1 : 0, c[1] > 0 ? 1 : 0]); });
    g.quad(q[0], q[1], q[2], q[3]);
  }
  // Reservoir of authored fixtures only. Independent circuits and lens colors are illustrative.
  var fixtures=[], poles = 0, lamps = 0;
  roads.forEach(function (part, pi) {
    var p = part[0], n = part[2][0], major = pi < D.major.length;
    var prev = null, acc = 12 + r() * 10;
    for (var i = 0; i < n; i++) {
      var a = [p[i * 2], p[i * 2 + 1]], c = [p[((i + 1) % n) * 2], p[((i + 1) % n) * 2 + 1]];
      var len = Math.hypot(c[0] - a[0], c[1] - a[1]); if (len < 1) continue;
      var dx = (c[0] - a[0]) / len, dz = (c[1] - a[1]) / len, sx = -dz, sz = dx;
      var mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
      if (inRoad(mx + sx * 1.2, mz + sz * 1.2)) { sx = -sx; sz = -sz; }   // (sx, sz) now points off the road, to the pavement
      for (var t = acc; t < len; t += 30 + r() * 6) {
        acc = 0;
        var x = a[0] + dx * t + sx * .7, z = a[1] + dz * t + sz * .7;
        if (H.groundY(x, z) < 1 || inBuilding(x, z, .6) || inRoad(x, z) || Math.abs(x) > 1500 || z > 1550) { prev = null; continue; }
        if (z < H.beach(x) + 45 || D.places.some(function (pl) { return Math.hypot(pl.x - x, pl.z - z) < 40; })) { prev = null; continue; }   // nothing on the sand or across the landmark squares
        var d = dist(x, z), y = H.elevation(z), top = y + 8.4, yaw = Math.atan2(dz, dx);
        // the pole: a tapering concrete post, a crossarm along the road
        E.appendMesh(d.b.pole, E.tube(function (u) { return [x, y + u * 8.6, z]; }, function (u) { return .15 - u * .06; }, 4, 1, [1, 0, 0]));
        box(d, 'arm', x, top, z, 1.4, .08, .08, -yaw);
        var ends = [[x + dx * .6, top + .05, z + dz * .6], [x - dx * .6, top + .05, z - dz * .6], [x, top - .7, z]];
        if (r() < .16) box(d, 'box', x - sx * .35, y + 6.3, z - sz * .35, .7, 1.0, .6, -yaw);   // a transformer
        if (r() < (major ? .6 : .3)) {   // a lamp on an arm reaching over the road
          var hx = x - sx * 1.8, hz = z - sz * 1.8;
          box(d, 'arm', x - sx * .9, y + 7.6, z - sz * .9, .06, .06, 1.8, -yaw);
          var pt=[hx,hz,d.cx,d.cz]; (S.lampPts=S.lampPts||[]).push(pt);
          fixtures.push({x:hx,z:hz,cx:d.cx,cz:d.cz,y:y+7.52,gy:Math.max(y,H.groundY(hx,hz))+.35,d:d,dx:dx,dz:dz,sx:sx,sz:sz,yaw:-yaw,pt:pt,
            core:hx>=-266&&hx<=334&&hz>=220&&hz<=440, reserve:false});lamps++;
        }
        var span = prev ? Math.hypot(prev.x - x, prev.z - z) : 0;
        if (prev && span < 46 && Math.abs((x - prev.x) * dx + (z - prev.z) * dz) > span * .93) {   // strung only along the kerb, never across the road
          wire(d, prev.e[0], ends[0], .55, .018); wire(d, prev.e[1], ends[1], .6, .018);
          wire(d, prev.e[2], ends[2], .85, .05);   // the fat black bundle that feeds the houses
          if (r() < .3) wire(d, ends[2], [x - sx * 9 + dx * (r() - .5) * 6, y + 5.5, z - sz * 9 + dz * (r() - .5) * 6], .4, .02);   // a drop across the street
        }
        prev = { x:x, z:z, e:ends }; poles++;
      }
      if (len < 30) acc = Math.max(0, acc - len);
    }
  });
  // Select by proximity to existing mapped junctions, not by which district is currently on.
  // Hard spacing keeps a run of unpowered asphalt between neighboring pools.
  var anchors=[[-249,326],[-163,331],[-51,327],[80,311],[283,300]], picked=[];
  anchors.forEach(function(a){var best=null,dd=42*42;fixtures.forEach(function(f){
    if(!f.core||f.reserve)return;
    var x=f.x-a[0],z=f.z-a[1],q=x*x+z*z;if(q>=dd)return;
    for(var i=0;i<picked.length;i++){var g=picked[i];if((f.x-g.x)*(f.x-g.x)+(f.z-g.z)*(f.z-g.z)<66*66)return;}
    dd=q;best=f;
  });if(best){best.reserve=true;picked.push(best);}});
  function slab(g,f,ox,oy,oz,ux,uy,uz,vx,vy,vz,tag){
    var a=g.add([ox-ux-vx,oy-uy-vy,oz-uz-vz],[tag,0]), b=g.add([ox+ux-vx,oy+uy-vy,oz+uz-vz],[tag+1,0]),
        c=g.add([ox+ux+vx,oy+uy+vy,oz+uz+vz],[tag+1,1]), d=g.add([ox-ux+vx,oy-uy+vy,oz-uz+vz],[tag,1]);g.quad(a,b,c,d);
  }
  fixtures.forEach(function(f){
    var d=f.d;
    var h=f.reserve?'safeHead':'head',pool=f.reserve?'safePool':'glow';
    if(!d.b[h])d.b[h]=new E.MeshBuilder();if(!d.b[pool])d.b[pool]=new E.MeshBuilder();
    box(d,h,f.x,f.y,f.z,.55,.14,.26,f.yaw);
    if(!f.core){glow(d,f.x,f.gy,f.z,10.5);return;}
    f.pt[4]=f.reserve?1:0;
    var g=d.b[pool], reach=f.reserve?10.8:11.8,across=f.reserve?6.0:6.7;
    // Long axis along mapped curb; pool slightly inboard. Mild falloff, never a physical point light.
    slab(g,f,f.x-f.sx*.85,f.gy,f.z-f.sz*.85,f.dx*reach,0,f.dz*reach,f.sx*across,0,f.sz*across,-2);
    // Tiny crossed lens halo, on the same batch as this fixture's pool; no billboard update.
    slab(g,f,f.x,f.y,f.z,.53,0,0,0,.18,0,-4);
    slab(g,f,f.x,f.y,f.z,0,0,.53,0,.18,0,-4);
  });
  S.reserveLampPts=picked.map(function(p){return p.pt;});
  S.lampHasLight=function(pt,day){return !!(pt[4]||S.powered(pt[2],pt[3],day));};
  // kerbs: a cast concrete kerb a hand high along every mapped road's edge, broken at the junctions; along the two main
  // roads painted in blocks of black and white, a metre each, worn back to the concrete where feet and tyres catch it
  var kerbM = 0;
  roads.forEach(function (part, pi) {
    var p = part[0], n = part[2][0], kb = pi < D.major.length ? 'kerbP' : 'kerb', run = 0;
    for (var i = 0; i < n; i++) {
      var a = [p[i * 2], p[i * 2 + 1]], c = [p[((i + 1) % n) * 2], p[((i + 1) % n) * 2 + 1]];
      var len = Math.hypot(c[0] - a[0], c[1] - a[1]); if (len < .5) continue;
      var dx = (c[0] - a[0]) / len, dz = (c[1] - a[1]) / len, sx = -dz, sz = dx;
      if (inRoad((a[0] + c[0]) / 2 + sx * 1.2, (a[1] + c[1]) / 2 + sz * 1.2) && !inRoad((a[0] + c[0]) / 2 - sx * 1.2, (a[1] + c[1]) / 2 - sz * 1.2)) { sx = -sx; sz = -sz; }
      var np = Math.ceil(len / 2.5);
      for (var q = 0; q < np; q++) {
        var t0 = q / np * len, t1 = (q + 1) / np * len, x0 = a[0] + dx * t0, z0 = a[1] + dz * t0, x1 = a[0] + dx * t1, z1 = a[1] + dz * t1, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
        if (inRoad(mx + sx * 1.0, mz + sz * 1.0) || !inRoad(mx - sx * .8, mz - sz * .8) || H.groundY(mx, mz) < 1 || H.groundY(mx + sx * 2, mz + sz * 2) < 1 || Math.abs(mx) > 1500 || mz > 1550 || mz < H.beach(mx) + 6) continue;
        var d = dist(mx, mz), b = d.b[kb], y0 = H.elevation(z0), y1 = H.elevation(z1), W = .2, u0 = run + t0, u1 = run + t1;
        var A = [b.add([x0, y0 - .04, z0], [u0, 0]), b.add([x1, y1 - .04, z1], [u1, 0]), b.add([x1, y1 + .15, z1], [u1, .55]), b.add([x0, y0 + .15, z0], [u0, .55]),
                 b.add([x0 + sx * W, y0 + .15, z0 + sz * W], [u0, 1]), b.add([x1 + sx * W, y1 + .15, z1 + sz * W], [u1, 1])];
        b.quad(A[0], A[1], A[2], A[3]); b.quad(A[3], A[2], A[5], A[4]); kerbM += t1 - t0;
      }
      run += len;
    }
  });
  S.kerbM = Math.round(kerbM);
  var out = [];
  Object.keys(D0).forEach(function (k) {
    var d = D0[k], g = {}, tris = 0;
    Object.keys(d.b).forEach(function (n) { var b = d.b[n]; if (!b.idx.length) return; tris += b.idx.length / 3; g[n] = E.upload(b.finish()); });
    if (tris) out.push({ x:d.x, z:d.z, cx:d.cx, cz:d.cz, r:Math.hypot(DW, DD) / 2 + 10, g:g, tris:tris });
  });
  S.districts = out; S.poles = poles; S.lamps = lamps;
  return out;
};
S.draw = function (eye, FR, night, dayT) {
  if (!S.districts) return;
  S.districts.forEach(function (d) {
    var dd = Math.hypot(d.x - eye[0], d.z - eye[2]) - d.r;
    if (dd > FAR_POLE * (window.LOADK || 1) || !E.sphereIn(FR, d.x, 5, d.z, d.r)) return;
    var on = night > .2 && S.powered(d.cx, d.cz, dayT);
    Object.keys(d.g).forEach(function (n) {
      if (n === 'glow' || n === 'safePool') return;
      if (n === 'wire' && dd > FAR_WIRE * (window.LOADK || 1)) return;
      if ((n === 'kerb' || n === 'kerbP') && dd > FAR_KERB * (window.LOADK || 1)) return;
      var L = n === 'safeHead' ? (night>.2 ? LIT : LOOK.head) : n === 'head' && on ? LIT : LOOK[n];
      E.draw(d.g[n], L[0], L[1], L[2], L[3]);
    });
    if(night>.2 && ((on&&d.g.glow)||d.g.safePool)){
      E.gl.depthMask(false);
      var strength=Math.min(1,(night-.2)*2.5);
      if(on&&d.g.glow)E.draw(d.g.glow, [1.0,.70,.38], [1.0,.76,.44], 9, {seed:81,alpha:.55*strength});
      if(d.g.safePool)E.draw(d.g.safePool, [.91,.76,.54], [.96,.80,.58], 9, {seed:81,alpha:(on?.50:.40)*strength});
      E.gl.depthMask(true);
    }
  });
};
S.shadow = function (eye) {
  if (!S.districts) return;
  S.districts.forEach(function (d) { if (Math.hypot(d.x - eye[0], d.z - eye[2]) - d.r < 160 && d.g.pole && !(E.cullInst && E.cullP && !E.sphereIn(E.cullP, d.x, 5, d.z, d.r + 2))) E.draw(d.g.pole, [0, 0, 0]); });   // and inside the sun's box
};
})();

