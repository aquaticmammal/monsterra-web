
// The hillside: dry-stone terraces of red soil, a stone house, a well, cypresses, far ridges with a village.
(function () {
var M = ENG.math, add = M.add, mul = M.mul, rng = M.rng, clamp = M.clamp;
var S = window.SCENE = {};
S.TERR = 5; S.PER = 6; S.DEPTH = 5.2; S.RISE = 1.55; S.HALF = 19;
S.frontZ = function (t, x) { return 4.5 - t * S.DEPTH - 0.012 * x * x; };
S.topY = function (t) { return 0.9 + t * S.RISE; };
S.stairX = 18.3;
var STAIR_HALF_WIDTH = 0.68, STAIR_TREAD = 0.36;
function stairProfile(t) {
  var low = t === 0 ? 0 : S.topY(t-1), high = S.topY(t)+0.23;
  var count = Math.ceil((high-low)/0.27), riser = (high-low)/count, steps = [];
  for (var k = 0; k < count; k++) {
    var front = 0.17 + (count-1-k)*STAIR_TREAD;
    steps.push({ front:front, back:k===count-1 ? -0.90 : front-STAIR_TREAD, y:low+riser*(k+1) });
  }
  return { low:low,steps:steps };
}
function stairFrontZ(t,x) {
  var left = S.stairX-STAIR_HALF_WIDTH, right = S.stairX+STAIR_HALF_WIDTH;
  return S.frontZ(t,left)+(S.frontZ(t,right)-S.frontZ(t,left))*(x-left)/(right-left);
}
var stairProfiles = Array.from({length:S.TERR},function (_,t) { return stairProfile(t); });
S.stairRoute = function (t) {
  var profile = stairProfiles[t], steps = profile.steps, x = S.stairX, z = stairFrontZ(t,x);
  var bottom = z+steps[0].front+0.18, end = z+steps[steps.length-1].back-0.16;
  return [[x,S.groundY(x,bottom),bottom]].concat(steps.map(function (step) {
    return [x,step.y,z+(step.front+step.back)*0.5];
  }),[[x,S.topY(t),end]]);
};
S.stairY = function (x,z) {
  if (Math.abs(x-S.stairX)>STAIR_HALF_WIDTH) return null;
  for (var t = 0; t < stairProfiles.length; t++) {
    var rel = z-stairFrontZ(t,x), steps = stairProfiles[t].steps;
    for (var k = steps.length-1; k >= 0; k--) if (rel<=steps[k].front+1e-6 && rel>=steps[k].back-1e-6) return steps[k].y;
  }
  return null;
};
S.plots = [];
for (var t = 0; t < S.TERR; t++) for (var i = 0; i < S.PER; i++) {
  var x = -10 + i * 4 + (t % 2 ? 0.8 : -0.4);
  S.plots.push({ t:t, i:i, x:x, y:S.topY(t), z:S.frontZ(t, x) - S.DEPTH * 0.46 });
}
// buy order: middle of the lowest terrace first, then outward, terrace by terrace
S.order = [];
for (t = 0; t < S.TERR; t++) [2,3,1,4,0,5].forEach(function (i) { S.order.push(t * S.PER + i); });

function rise(x, k) { return Math.min(Math.max(0, Math.abs(x) - S.HALF) * k, 8); }
S.rise = rise;
function mixf(a, b, t) { return a + (b - a) * t; }
// the hillside beside the terraces: level with each bed for a few metres, then easing into the smooth slope
function sideY(x, z) {
  var H = S.HALF, cx = clamp(x, -H, H), tt = (S.frontZ(0, cx) - z) / S.DEPTH, f = Math.floor(tt), u = tt - f;
  var lo = f <= 0 ? 0 : S.topY(Math.min(f - 1, S.TERR - 1)), hi = f < 0 ? 0 : S.topY(Math.min(f, S.TERR - 1));
  var stepped = mixf(lo, hi, M.smooth(u / 0.22));
  var tc = clamp(tt, 0, S.TERR), smoothY = S.topY(0) * Math.min(1, tc) + (tc > 1 ? (tc - 1) * S.RISE : 0);
  return mixf(stepped, smoothY, M.smooth((Math.abs(x) - H - 2.5) / 7)) + rise(x, 0.25);
}
function hash(x, z) { var s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); }
function hillY(x, z) {
  // gentle slope behind the top terrace
  var back = S.frontZ(S.TERR, x);
  if (z > back) return S.topY(S.TERR - 1);
  var d = back - z;
  return S.topY(S.TERR - 1) + Math.min(d, 30) * 0.10 + Math.sin(x * 0.18) * 0.5 * Math.min(1, d / 6) + Math.sin(x * 0.07 + z * 0.1) * 0.9 * Math.min(1, d / 6);
}
function frontEdge(x) { return S.frontZ(0,clamp(x,-S.HALF,S.HALF)); }
function backEdge(x) { return S.frontZ(S.TERR,clamp(x,-S.HALF,S.HALF)) + 0.3; }
function rearHill(x,z) { return hillY(clamp(x,-S.HALF,S.HALF),z) + rise(x,0.2); }
function rearBank(x,z) {
  var edge = backEdge(x);
  return mixf(sideY(x,edge),rearHill(x,z),M.smooth((edge-z)/6));
}
function farBank(x,z) { return mixf(rearHill(x,-70),-2,M.smooth((-70-z)/62)); }
S.groundY = function (x, z) {
  var cx = clamp(x, -S.HALF, S.HALF), side = rise(x, 0.25);
  if (z > S.frontZ(0, cx)) return side + M.smooth((z - 50) / 90) * 10;
  if (z <= -70) return farBank(x,z);
  if (z <= backEdge(x)) return rearBank(x,z);
  if (Math.abs(x) > S.HALF) return sideY(x,z);
  for (var t = 0; t < S.TERR; t++) if (z > S.frontZ(t + 1, cx)) return S.topY(t) + side;
  return S.topY(S.TERR - 1);
}

function strip(b, x0, x1, nx, zA, zB, yFn, nz) {
  var ids = [];
  for (var r = 0; r <= nz; r++) {
    ids[r] = [];
    for (var c = 0; c <= nx; c++) {
      var x = x0 + (x1 - x0) * c / nx, z = zA(x) + (zB(x) - zA(x)) * r / nz;
      ids[r][c] = b.add([x, yFn(x, z), z], [c / nx, r / nz]);
    }
  }
  for (r = 0; r < nz; r++) for (c = 0; c < nx; c++) b.quad(ids[r][c], ids[r + 1][c], ids[r + 1][c + 1], ids[r][c + 1]);
  return ids;
}

// Each bank is built in strips. Match normals at their shared vertices without moving the ground.
function smoothBankNormals(mesh) {
  var p = mesh.positions, n = mesh.normals, shared = new Map();
  for (var i = 0; i < p.length; i += 3) {
    var key = p[i].toFixed(5) + ',' + p[i+1].toFixed(5) + ',' + p[i+2].toFixed(5);
    var vertices = shared.get(key);
    if (vertices) vertices.push(i);
    else shared.set(key,[i]);
  }
  shared.forEach(function (vertices) {
    if (vertices.length < 2) return;
    var normal = [0,0,0];
    vertices.forEach(function (i) { normal[0] += n[i]; normal[1] += n[i+1]; normal[2] += n[i+2]; });
    normal = M.norm(normal);
    vertices.forEach(function (i) { n.set(normal,i); });
  });
}
// The stream follows the triangles that are actually drawn. A smooth height formula
// can put a narrow water ribbon below a coarse triangle where two banks turn.
function meshSurface(meshes, fallback) {
  var size = 8, cells = new Map();
  function cellKey(x,z) { return x + ',' + z; }
  meshes.forEach(function (mesh, m) {
    var p = mesh.positions, indices = mesh.indices;
    for (var i = 0; i < indices.length; i += 3) {
      var a = indices[i]*3, b = indices[i+1]*3, c = indices[i+2]*3;
      var area = (p[b]-p[a])*(p[c+2]-p[a+2]) - (p[b+2]-p[a+2])*(p[c]-p[a]);
      if (Math.abs(area) < 1e-8) continue;
      var x0 = Math.floor(Math.min(p[a],p[b],p[c])/size), x1 = Math.floor(Math.max(p[a],p[b],p[c])/size);
      var z0 = Math.floor(Math.min(p[a+2],p[b+2],p[c+2])/size), z1 = Math.floor(Math.max(p[a+2],p[b+2],p[c+2])/size);
      for (var x = x0; x <= x1; x++) for (var z = z0; z <= z1; z++) {
        var key = cellKey(x,z), list = cells.get(key);
        if (!list) { list = []; cells.set(key,list); }
        list.push(m,i);
      }
    }
  });
  return function (x,z) {
    var list = cells.get(cellKey(Math.floor(x/size),Math.floor(z/size))), highest = -Infinity;
    if (list) for (var j = 0; j < list.length; j += 2) {
      var mesh = meshes[list[j]], i = list[j+1], p = mesh.positions, indices = mesh.indices;
      var a = indices[i]*3, b = indices[i+1]*3, c = indices[i+2]*3;
      var px = x-p[a], pz = z-p[a+2], bx = p[b]-p[a], bz = p[b+2]-p[a+2], cx = p[c]-p[a], cz = p[c+2]-p[a+2];
      var area = bx*cz-bz*cx, u = (px*cz-pz*cx)/area, v = (bx*pz-bz*px)/area;
      if (u >= -1e-6 && v >= -1e-6 && u+v <= 1.000001) highest = Math.max(highest,p[a+1] + u*(p[b+1]-p[a+1]) + v*(p[c+1]-p[a+1]));
    }
    return highest === -Infinity ? fallback(x,z) : highest;
  };
}
S.build = function () {
  var out = {};
  var soil = new ENG.MeshBuilder(), stone = new ENG.MeshBuilder(), grass = new ENG.MeshBuilder(), cap = new ENG.MeshBuilder();
  var H = S.HALF, t, x, bedEdges = [];
  // terrace tops
  for (t = 0; t < S.TERR; t++) {
    (function (tt) {
      var rows = strip(soil, -H, H, 40, function (x) { return S.frontZ(tt, x) - 0.15; }, function (x) { return S.frontZ(tt + 1, x) - 0.35; }, function (x, z) { return S.topY(tt) + (hash(x, z) - 0.5) * 0.05; }, 3);
      bedEdges.push(rows.map(function (row) { return [row[0],row[row.length-1]]; }));
    })(t);
  }
  // Adjacent banks use the same sampling along every shared edge, including the far side of the crest.
  [[-H-140,-H,40],[-H,H,40],[H,H+140,40]].forEach(function (span,i) {
    var x0 = span[0], x1 = span[1], cols = span[2];
    strip(grass,x0,x1,cols,function () { return 140; },frontEdge,function (x,z) {
      return rise(x,0.25) + M.smooth((z - 50) / 90) * 10 + (hash(x,z) - 0.5) * 0.04 * M.smooth((z - frontEdge(x)) / 3);
    },16);
    if (i !== 1) strip(grass,x0,x1,cols,frontEdge,backEdge,sideY,60);
    strip(grass,x0,x1,cols,backEdge,function () { return -70; },rearBank,10);
    strip(grass,x0,x1,cols,function () { return -70; },function () { return -132; },farBank,7);
  });
  // dry-stone walls: rows of rough limestone blocks along each terrace front
  var R = rng(77), stoneId = 1;
  for (t = 0; t < S.TERR; t++) {
    var y0 = t === 0 ? -0.1 : S.topY(t - 1), y1 = S.topY(t);
    var rows = 3, rh = (y1 - y0) / rows;
    for (var r = 0; r < rows; r++) {
      x = -H - R() * 0.6;
      while (x < H) {
        var w = 0.55 + R() * 0.7;
        var cx = x + w / 2, cz = S.frontZ(t, cx), cy = y0 + rh * (r + 0.5);
        var slope = -0.024 * cx;
        ENG.addRotBox(stone, cx, cy + (R() - 0.5) * 0.07, cz - 0.20 + (R() - 0.5) * 0.12, w * (0.90 + R() * 0.08), rh * (0.80 + R() * 0.18), 0.55, Math.atan(slope) + (R() - 0.5) * 0.08, stoneId++);
        x += w;
      }
    }
    // flat capstones along the top
    x = -H;
    while (x < H) {
      var cw = 0.7 + R() * 0.6, ccx = x + cw / 2;
      if (R() < 0.62) { x += cw; continue; }
      ENG.addRotBox(cap, ccx, y1 + 0.06, S.frontZ(t, ccx) - 0.25, cw * 0.97, 0.14, 0.75, Math.atan(-0.024 * ccx) + (R() - 0.5) * 0.06, R() * 4);
      x += cw;
    }
  }
  // packed earth behind the walls: through the gaps between stones you only ever see dark soil
  var backing = new ENG.MeshBuilder();
  for (t = 0; t < S.TERR; t++) {
    var by0 = t === 0 ? -0.15 : S.topY(t - 1) - 0.05, by1 = S.topY(t) + 0.03, prev = null;
    for (var bi = 0; bi <= 60; bi++) {
      var bx = -H - 0.8 + bi * (2 * H + 1.6) / 60, bz = S.frontZ(t, bx) - 0.32;
      var pair = [backing.add([bx, by0, bz], [bi / 60, 0]), backing.add([bx, by1, bz], [bi / 60, 1])];
      if (prev) backing.quad(prev[0], pair[0], pair[1], prev[1]);
      prev = pair;
    }
  }
  out.backing = backing.finish();
  // earth over every wall top and banked against every foot: the walls sit in the hill, not on it
  var berm = new ENG.MeshBuilder();
  function section(b, t, prof, n) {
    var prev = null;
    for (var i = 0; i <= n; i++) {
      var sx = -H - 0.6 + i * (2 * H + 1.2) / n, fz = S.frontZ(t, sx), wob = Math.sin(sx * 1.7 + t * 3) * 0.05 + Math.sin(sx * 4.3 + t) * 0.03, ring = [];
      for (var k = 0; k < prof.length; k++) ring.push(b.add([sx, prof[k][1] + (k > 0 && k < prof.length - 1 ? wob : 0), fz + prof[k][0]], [i / n, k / (prof.length - 1)]));
      if (prev) for (k = 0; k < prof.length - 1; k++) b.quad(prev[k], ring[k], ring[k + 1], prev[k + 1]);
      prev = ring;
    }
  }
  for (t = 0; t < S.TERR; t++) {
    var yt = S.topY(t), yb = t === 0 ? 0 : S.topY(t - 1);
    section(berm, t, [[0.11, yt - 0.20], [0.08, yt + 0.02], [-0.10, yt + 0.13], [-0.45, yt + 0.11], [-0.85, yt + 0.03], [-1.25, yt - 0.01]], 70);
    section(t === 0 ? grass : soil, t, [[1.15, yb - 0.02], [0.60, yb + 0.05], [0.24, yb + 0.17], [0.07, yb + 0.30], [0.0, yb + 0.31]], 70);
  }
  var stairs = new ENG.MeshBuilder(), stairLeft = S.stairX-STAIR_HALF_WIDTH, stairRight = S.stairX+STAIR_HALF_WIDTH;
  stairProfiles.forEach(function (profile,t) {
    var fl = S.frontZ(t,stairLeft), fr = S.frontZ(t,stairRight), from = profile.low-0.13;
    function face(a,b,c,d,seed) {
      stairs.quad(stairs.add(a,[seed,0]),stairs.add(b,[seed,1]),stairs.add(c,[seed+1,1]),stairs.add(d,[seed+1,0]));
    }
    profile.steps.forEach(function (step,k) {
      var a = [stairLeft,step.y,fl+step.front], b = [stairRight,step.y,fr+step.front];
      var c = [stairRight,step.y,fr+step.back], d = [stairLeft,step.y,fl+step.back];
      var aa = [a[0],from,a[2]], bb = [b[0],from,b[2]], cc = [c[0],from,c[2]], dd = [d[0],from,d[2]], seed = t*8+k;
      face(a,b,c,d,seed);
      face(aa,bb,b,a,seed+0.15);
      face(bb,cc,c,b,seed+0.31);
      face(dd,aa,a,d,seed+0.47);
      if (k === profile.steps.length-1) face(cc,dd,d,c,seed+0.62);
    });
  });
  out.stairs = stairs.finish();
  out.berm = berm.finish();
  out.soil = soil.finish(); out.cap = cap.finish(); out.grass = grass.finish();
  smoothBankNormals(out.grass);
  S.surfaceY = meshSurface([out.grass],S.groundY);
  // Join each flat bed to the rendered side bank, which rises more gradually at the corner.
  bedEdges.forEach(function (rows,tier) {
    [0,1].forEach(function (side) {
      var points = out.soil.positions, last = null;
      for (var row = 1; row < rows.length; row++) {
        var a = rows[row-1][side]*3, b = rows[row][side]*3;
        for (var step = row===1 ? 0 : 1; step <= 12; step++) {
          var f = step/12, x = points[a], z = mixf(points[a+2],points[b+2],f);
          var y = mixf(points[a+1],points[b+1],f), foot = Math.min(y-0.02,S.surfaceY(x,z)-0.11);
          var u = ((row-1)+f)*1.77, v = tier*0.79;
          var edge = [stone.add([x,y,z],[u,v]),stone.add([x,foot,z],[u,v+y-foot])];
          if (last) {
            if (side) stone.quad(last[0],last[1],edge[1],edge[0]);
            else stone.quad(last[1],last[0],edge[0],edge[1]);
          }
          last = edge;
        }
      }
    });
  });
  out.stone = stone.finish();
  var terraceSurface = meshSurface([out.soil,out.berm,out.cap,out.backing,out.stone,out.stairs],S.groundY);
  var approachSurface = null;
  S.walkGroundY = function (x,z) {
    if (approachSurface && Math.abs(x)>26 && z>-26 && z<4) return Math.max(S.surfaceY(x,z),approachSurface(x,z));
    return S.groundY(x,z);
  };
  S.cameraGroundY = function (x,z) {
    var ground = Math.max(S.groundY(x,z),S.surfaceY(x,z));
    if (Math.abs(x) <= H + 2 && z >= -27 && z <= 5) ground = Math.max(ground,terraceSurface(x,z));
    if (approachSurface && Math.abs(x)>26 && z>-26 && z<4) ground = Math.max(ground,approachSurface(x,z));
    return ground;
  };

  // stone house with a dome on the lowest-left corner, a well on the right
  var house = new ENG.MeshBuilder(), dome = [], dark = new ENG.MeshBuilder(), wood = new ENG.MeshBuilder();
  var hx = -16.5, hz = 8.5;
  ENG.addRotBox(house, hx, 1.6, hz, 4.6, 3.2, 4.0, 0.25, 0);
  ENG.addRotBox(house, hx, 3.3, hz, 4.9, 0.25, 4.3, 0.25, 1);
  dome.push(ENG.createOrb([hx, 3.4, hz], 1.55, 0.62));
  ENG.addRotBox(dark, hx + 0.55, 1.05, hz + 2.03, 1.0, 2.1, 0.1, 0.25, 0);       // door
  ENG.addRotBox(dark, hx - 1.2, 2.1, hz + 1.70, 0.6, 0.8, 0.1, 0.25, 0);        // window
  ENG.addRotBox(wood, hx + 2.6, 0.5, hz + 2.2, 1.6, 0.12, 0.5, 0.25, 0);         // bench
  ENG.addRotBox(wood, hx + 2.0, 0.22, hz + 2.2, 0.12, 0.44, 0.4, 0.25, 0);
  ENG.addRotBox(wood, hx + 3.2, 0.22, hz + 2.2, 0.12, 0.44, 0.4, 0.25, 0);
  // the well: ring of stones with a wooden frame
  var wx = 15.5, wz = 9.5;
  for (var k = 0; k < 14; k++) {
    var a = k / 14 * Math.PI * 2;
    ENG.addRotBox(house, wx + Math.cos(a) * 1.0, 0.45, wz + Math.sin(a) * 1.0, 0.55, 0.9, 0.35, -a + Math.PI / 2, k);
  }
  ENG.addRotBox(dark, wx, 0.86, wz, 1.6, 0.04, 1.6, 0, 0);
  ENG.addRotBox(wood, wx - 1.0, 1.5, wz, 0.12, 2.2, 0.12, 0, 0);
  ENG.addRotBox(wood, wx + 1.0, 1.5, wz, 0.12, 2.2, 0.12, 0, 0);
  ENG.addRotBox(wood, wx, 2.55, wz, 2.3, 0.12, 0.12, 0, 0);
  // ---- the qanat: a line of shaft mouths up the hill, the tunnel's mouth above the top terrace, a basin,
  // and a stone-lined channel that falls beside the beds to a pool at the foot ----
  S.keep = []; S.homes = [];
  var qb = new ENG.MeshBuilder(), qflow = new ENG.MeshBuilder(), qhole = new ENG.MeshBuilder(), ovens = [], QX = -7;
  function ringOf(b, cx, cy, cz, r, n, w, h, d) { for (var q = 0; q < n; q++) { var a = q / n * Math.PI * 2; ENG.addRotBox(b, cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r, w, h, d, -a + Math.PI / 2, q); } }
  function ribbon(b, pts, w, lift, left) {
    var prev = null, distance = 0, shift = left || 0;
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)], dx = q[0] - o[0], dz = q[1] - o[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w * 0.5, nz = dx / l * w * 0.5;
      if (i) distance += Math.hypot(p[0] - o[0],p[1] - o[1]);
      var y = p[2] + lift, sx = -dz / l * shift, sz = dx / l * shift;
      var pair = [b.add([p[0] + nx + sx, y, p[1] + nz + sz], [0,distance]), b.add([p[0] - nx + sx, y, p[1] - nz + sz], [1,distance])];
      if (prev) b.quad(prev[1], pair[1], pair[0], prev[0]);
      prev = pair;
    }
  }
  function channelFooting(pts, width) {
    var previous;
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i], a = pts[Math.max(0,i-1)], z = pts[Math.min(pts.length-1,i+1)];
      var dx = z[0]-a[0], dz = z[1]-a[1], run = Math.hypot(dx,dz) || 1;
      var edges = [-1,1].map(function (side) {
        var x = p[0] - dz/run*width*side, z = p[1] + dx/run*width*side;
        var top = p[2] - 0.047, foot = Math.min(top - 0.10,S.groundY(x,z) - 0.11);
        return [house.add([x,top,z],[i/2,1]),house.add([x,foot,z],[i/2,0])];
      });
      if (previous) {
        house.quad(previous[0][0],edges[0][0],edges[0][1],previous[0][1]);
        house.quad(previous[1][1],edges[1][1],edges[1][0],previous[1][0]);
      }
      previous = edges;
    }
  }
  S.shafts = [];
  for (k = 0; k < 5; k++) {
    var qx = QX + k * 1.6 + Math.sin(k * 2.1) * 0.8, qz = -31 - k * 8.5, qy = S.groundY(qx, qz);
    ringOf(house, qx, qy + 0.1, qz, 0.85, 9, 0.62, 0.9, 0.34);
    ENG.addRotBox(qhole, qx, qy + 0.42, qz, 1.3, 0.04, 1.3, 0.4, 0);
    S.shafts.push([qx, qy, qz]); S.keep.push([qx, qz, 2.2]);
  }
  var mz = S.frontZ(S.TERR, QX) - 2.6, my = S.groundY(QX, mz), bz = mz + 1.75;
  var CX = -23.5, px = CX - 0.22, pz = 7.9, py = S.groundY(px,pz), poolY = py + 0.54;
  var route = [[QX,bz],[QX - 1.45,bz],[-14,bz + 0.18],[-18.6,bz + 0.72],[-21.1,-21.1],[CX,-19.9],[CX,5.9],[px,pz - 1.29]];
  var chan = [route[0].slice()];
  for (k = 1; k < route.length; k++) {
    var a = route[k - 1], b = route[k], n = Math.ceil(Math.hypot(b[0] - a[0],b[1] - a[1]) / 0.25);
    for (var j = 1; j <= n; j++) chan.push([mixf(a[0],b[0],j/n),mixf(a[1],b[1],j/n)]);
  }
  // Grade the water backwards from the pool so a higher bit of terrain cannot turn the channel uphill.
  chan[chan.length - 1][2] = poolY;
  for (k = chan.length - 2; k >= 0; k--) {
    var p = chan[k], q = chan[k + 1], run = Math.hypot(p[0] - q[0],p[1] - q[1]);
    var nx = -(q[1] - p[1]) / run * 0.31, nz = (q[0] - p[0]) / run * 0.31;
    var ground = Math.max(S.groundY(p[0] + nx,p[1] + nz),S.groundY(p[0] - nx,p[1] - nz));
    p[2] = Math.max(ground + 0.23, q[2] + run * 0.010);
  }
  var by = chan[0][2] - 0.29;
  ENG.addRotBox(house, QX - 0.62, my + 0.45, mz, 0.42, 1.3, 0.7, 0, 1);
  ENG.addRotBox(house, QX + 0.62, my + 0.45, mz, 0.42, 1.3, 0.7, 0, 2);
  ENG.addRotBox(house, QX, my + 1.2, mz, 1.95, 0.36, 0.8, 0, 3);
  ENG.addRotBox(house, QX, my + 0.6, mz - 0.95, 2.3, 1.6, 1.5, 0, 4);
  ENG.addRotBox(qhole, QX, my + 0.45, mz + 0.24, 0.84, 1.1, 0.1, 0, 0);
  ENG.addRotBox(house, QX, by + 0.16, bz + 0.95, 3.0, 0.56, 0.3, 0, 5); ENG.addRotBox(house, QX, by + 0.16, bz - 0.95, 3.0, 0.56, 0.3, 0, 6);
  [-0.61,0.61].forEach(function (z) { ENG.addRotBox(house, QX - 1.35, by + 0.16, bz + z, 0.30, 0.56, 0.54, 0, 7); });
  ENG.addRotBox(house, QX + 1.35, by + 0.16, bz, 0.3, 0.56, 1.6, 0, 8);
  ENG.addRotBox(house, QX, by - 0.36, bz, 2.8, 1.01, 1.9, 0, 9);
  ENG.addRotBox(qb, QX, chan[0][2], bz, 2.60, 0.02, 1.63, 0, 0);
  var intake = [[QX,mz + 0.29,Math.max(my + 0.25,chan[0][2] + 0.18)],[QX,bz - 0.77,chan[0][2] + 0.08],[QX,bz - 0.50,chan[0][2] + 0.014]];
  ribbon(house,intake,0.65,-0.05); channelFooting(intake,0.325); ribbon(qflow,intake,0.36,0.012);
  S.keep.push([QX, mz + 0.8, 3.4]); S.basin = [QX, by + 0.4, bz];
  var lined = chan.filter(function (p) { return p[0] < QX - 1.12 && p[1] < pz - 1.55; });
  ribbon(house,lined,0.90,-0.045); channelFooting(lined,0.45);
  ribbon(house,lined,0.18,0.085,0.36);
  ribbon(qflow,chan,0.54,0.017);
  for (k = 0; k < chan.length; k += 5) S.keep.push([chan[k][0], chan[k][1], 1.1]);
  S.channel = chan;
  // Each sluice feeds one continuous, stone-lined runnel inside the terrace lip.
  S.spurs = []; var qspurs = new ENG.MeshBuilder(), qbed = new ENG.MeshBuilder(), outlets = [];
  for (t = 0; t < S.TERR; t++) {
    var edgeZ = S.frontZ(t,-H) - 1.70, top = S.topY(t), gate = null;
    lined.forEach(function (p) {
      if (p[0] < -20.4 && p[2] > top + 0.25 && (!gate || Math.abs(p[1] - edgeZ) < Math.abs(gate[1] - edgeZ))) gate = p;
    });
    outlets.push(gate);
    var throatDistance = 0.57, gateRun = Math.hypot(-H-gate[0],edgeZ-gate[1]);
    var throatFraction = throatDistance/gateRun;
    // Stay at the trunk's grade until the branch clears the side of the stone trough.
    var throat = [mixf(gate[0],-H,throatFraction),mixf(gate[1],edgeZ,throatFraction),gate[2]-0.008];
    var bedX = 15.5, runnel = [gate,throat];
    for (var sample = 0; sample <= 70; sample++) {
      var f = sample/70, x = mixf(-H,bedX,f);
      runnel.push([x,S.frontZ(t,x)-1.70,top+mixf(0.15,0.075,f)]);
    }
    ribbon(house,runnel,0.50,-0.035); channelFooting(runnel,0.25);
    ribbon(house,runnel,0.11,0.028,0.195); ribbon(house,runnel,0.11,0.028,-0.195);
    ribbon(qbed,runnel,0.30,-0.026);
    ribbon(qspurs,runnel,0.28,0.015);
    for (var j = 1; j < 7; j++) S.keep.push([mixf(gate[0],-H,j/7),mixf(gate[1],edgeZ,j/7),0.51]);
    ENG.addRotBox(house,bedX,top+0.09,S.frontZ(t,bedX)-1.70,0.14,0.10,0.49,0,66+t);
    var sluiceX = throat[0], sluiceY = throat[2], sluiceZ = throat[1];
    [-0.26,0.26].forEach(function (offset) {
      ENG.addRotBox(wood,sluiceX,sluiceY+0.13,sluiceZ+offset,0.13,0.34,0.13,0,60+t);
    });
    ENG.addRotBox(wood,sluiceX,sluiceY+0.30,sluiceZ,0.13,0.09,0.62,0,60+t);
    S.spurs.push(runnel);
  }
  var bank = [];
  lined.forEach(function (p) {
    if (outlets.some(function (gate) { return Math.hypot(p[0]-gate[0],p[1]-gate[1]) < 0.46; })) {
      ribbon(house,bank,0.18,0.085,-0.36); bank = [];
    } else bank.push(p);
  });
  ribbon(house,bank,0.18,0.085,-0.36);
  // A level retaining ring keeps the pool legible on the hillside; only the channel inlet breaks the rim.
  var poolVerts = [], poolCenter = qb.add([px,poolY + 0.008,pz]);
  for (k = 0; k <= 40; k++) {
    var theta = -Math.PI / 2 + 2 * Math.PI * k / 40, cs = Math.cos(theta), sn = Math.sin(theta);
    var ix = px + 1.50*cs, iz = pz + 1.50*sn, ox = px + 1.76*cs, oz = pz + 1.76*sn;
    var verts = [house.add([ix,poolY + 0.17,iz]),house.add([ox,poolY + 0.17,oz]),house.add([ox,S.groundY(ox,oz)-0.13,oz]),house.add([ix,poolY-0.13,iz]),qb.add([ix,poolY + 0.008,iz])];
    if (poolVerts.length) {
      var prior = poolVerts[k - 1];
      if (k > 1 && k < 40) {
        house.quad(prior[0],verts[0],verts[1],prior[1]);
        house.quad(prior[1],verts[1],verts[2],prior[2]);
        house.quad(prior[3],verts[3],verts[0],prior[0]);
      }
      qb.tri(poolCenter,verts[4],prior[4]);
    }
    poolVerts.push(verts);
  }
  // Bridge the stone channel banks to the two cut ends of the pool rim.
  // The water stays open between the cheeks, including the narrow bend at the inlet.
  var inlet = chan.find(function (p) { return p[1] > pz - 2.0; });
  [-1,1].forEach(function (side) {
    var end = poolVerts[side < 0 ? 39 : 1];
    var innerX = inlet[0] + side * 0.27, outerX = inlet[0] + side * 0.45;
    var inletTop = inlet[2] + 0.085;
    var inner = house.add([innerX,inletTop,inlet[1]]);
    var outer = house.add([outerX,inletTop,inlet[1]]);
    var innerLow = house.add([innerX,inlet[2]-0.13,inlet[1]]);
    var outerLow = house.add([outerX,S.groundY(outerX,inlet[1])-0.13,inlet[1]]);
    if (side > 0) {
      house.quad(inner,end[0],end[1],outer);
      house.quad(innerLow,end[3],end[0],inner);
      house.quad(outer,end[1],end[2],outerLow);
    } else {
      house.quad(inner,outer,end[1],end[0]);
      house.quad(innerLow,inner,end[0],end[3]);
      house.quad(outer,outerLow,end[2],end[1]);
    }
  });
  S.pool = [px, py, pz]; S.keep.push([px, pz, 2.8]);
  out.qwater = qb.finish();
  out.qflow = qflow.finish(); out.qspurs = qspurs.finish(); out.qbed = qbed.finish(); out.qhole = qhole.finish();

  // ---- the hamlet: three small houses up a lane on each side of the terraces, doors facing the beds ----
  var approaches = new ENG.MeshBuilder();
  var ovenInteriors = new ENG.MeshBuilder();
  function breadOven(x,y,z,doorX,doorZ,seed) {
    var dx = doorX-x, dz = doorZ-z, length = Math.hypot(dx,dz), clay = new ENG.MeshBuilder();
    dx /= length; dz /= length;
    function point(b,across,up,forward,u,v) {
      return b.add([x+dx*forward-dz*across,y+up,z+dz*forward+dx*across],[u,v]);
    }
    ENG.addRotBox(house,x,y+0.025,z,1.23,0.34,1.23,Math.atan2(dx,dz),seed);
    var profile = [[0.15,0.57],[0.31,0.59],[0.48,0.53],[0.65,0.38],[0.75,0.13],[0.76,0.02]];
    var slices = 20, rings = [];
    profile.forEach(function (p,row) {
      var ring = [];
      for (var i=0;i<=slices;i++) {
        var th = i/slices*Math.PI*2;
        ring.push(point(clay,Math.sin(th)*p[1],p[0],Math.cos(th)*p[1],i/slices,row/profile.length));
      }
      if (row) for (i=0;i<slices;i++) {
        if (row<=2 && (i<2 || i>=slices-2)) continue;
        clay.quad(rings[row-1][i],ring[i],ring[i+1],rings[row-1][i+1]);
      }
      rings.push(ring);
    });
    var crown = rings[rings.length-1], capPoint = point(clay,0,0.765,0,0.5,1);
    for (var q=0;q<slices;q++) clay.tri(crown[q],capPoint,crown[q+1]);
    var inset = ovenInteriors, darkBase = point(inset,0,0.28,0.45,0.5,0.5), last = null;
    for (var step=0;step<=10;step++) {
      var angle = step/10*Math.PI, c = Math.cos(angle), s = Math.sin(angle), u = step/10;
      var rim = [point(clay,0.28*c,0.29+0.19*s,0.60,u,0),point(clay,0.36*c,0.29+0.25*s,0.58,u,1),
        point(clay,0.28*c,0.29+0.19*s,0.45,u,0.75),point(inset,0.29*c,0.29+0.19*s,0.45,u,1),
        point(clay,0.36*c,0.29+0.25*s,0.39,u,0.25)];
      if (last) {
        clay.quad(last[0],rim[0],rim[1],last[1]);
        clay.quad(last[2],rim[2],rim[0],last[0]);
        clay.quad(last[1],rim[1],rim[4],last[4]);
        inset.tri(darkBase,last[3],rim[3]);
      }
      if (step===0 || step===10) {
        var innerFoot = point(clay,0.28*c,0.14,0.60,u,0), outerFoot = point(clay,0.36*c,0.14,0.58,u,1);
        clay.quad(innerFoot,outerFoot,rim[1],rim[0]);
        clay.quad(innerFoot,rim[0],rim[2],point(clay,0.28*c,0.14,0.45,u,0.75));
        clay.quad(outerFoot,point(clay,0.36*c,0.14,0.39,u,0.25),rim[4],rim[1]);
      }
      last = rim;
    }
    inset.quad(point(inset,-0.29,0.14,0.45,0,0),point(inset,0.29,0.14,0.45,1,0),point(inset,0.29,0.29,0.45,1,1),point(inset,-0.29,0.29,0.45,0,1));
    ovens.push(clay.finish());
  }
  for (var sg = -1; sg <= 1; sg += 2) for (k = 0; k < 3; k++) (function (sg, j) {
    var tl = 6 + j * 8, w2 = [sg * 27, sg < 0 ? 4.2 : 0.8], lp = [w2[0] + sg * 0.28 * tl, w2[1] - 0.96 * tl];
    var X = lp[0] + sg * 0.96 * 4.6, Z = lp[1] + 0.28 * 4.6, ya = sg * 1.855 + Math.sin(j * 3.1 + sg) * 0.14, c = Math.cos(ya), s = Math.sin(ya), sc = 0.9 + ((j * 0.37 + (sg > 0 ? 0.2 : 0)) % 1) * 0.22, n = S.homes.length;
    function P(lx, lz) { return [X + (lx * c - lz * s) * sc, Z + (lx * s + lz * c) * sc]; }
    // Anchor the outer tread to the bank. Each stone spans the actual slope under it.
    var cn = [P(-2.3,-1.9),P(2.3,-1.9),P(2.3,1.9),P(-2.3,1.9)].map(function (q) { return S.surfaceY(q[0],q[1]); });
    var f = P(0.5,1.96), w = P(-1.15,1.96), d = P(0.5,3.4), cs = P(-2.9,3.0), ov = P(2.7,3.0);
    var stations = [3.18,2.72,2.29,1.89], landing = -Infinity;
    for (var step = 0; step < stations.length-1; step++) {
      var near = stations[step], far = stations[step+1], mid = (near+far)/2, center = P(0.5,mid);
      var heights = [];
      [-0.53,0,0.53].forEach(function (dx) { [near,mid,far].forEach(function (lz) {
        var q = P(0.5+dx/sc,lz);
        heights.push(S.surfaceY(q[0],q[1]));
      }); });
      landing = Math.max(landing+0.04,Math.max.apply(null,heights)+0.055);
      var footY = Math.min.apply(null,heights)-0.10;
      ENG.addRotBox(approaches,center[0],(landing+footY)/2,center[1],1.06,landing-footY,(near-far)*sc,ya,81+n*3+step);
    }
    // The facade still sits into the hill. Raise the eaves locally only where a full door needs clearance.
    var tp = Math.max(Math.min.apply(null,cn)+2.55,landing+2.02);
    ENG.addRotBox(house, X, tp - 2.6, Z, 4.6 * sc, 5.2, 3.8 * sc, ya, 20 + n);
    ENG.addRotBox(house, X, tp + 0.08, Z, 4.9 * sc, 0.2, 4.1 * sc, ya, 30 + n);
    if (window.REGION !== 'lb' && n % 2 === 0) dome.push(ENG.createOrb([X, tp + 0.12, Z], 1.25 * sc, 0.55));
    ENG.addRotBox(dark, f[0], landing + 0.9, f[1], 0.85, 1.8, 0.12, ya, 0);
    ENG.addRotBox(dark, w[0], tp - 0.85, w[1], 0.55, 0.65, 0.12, ya, 0);
    ENG.addRotBox(house, cs[0], S.groundY(cs[0], cs[1]) + 0.1, cs[1], 0.32, 1.1, 2.4 * sc, ya, 50 + n);
    var ovenY = S.surfaceY(ov[0],ov[1]);
    breadOven(ov[0],ovenY,ov[1],d[0],d[1],90+n);
    S.homes.push({ x:X, z:Z, y:tp - 3.05, yaw:ya, sc:sc, lane:lp, w2:w2, oven:[ov[0],ovenY+0.76,ov[1]], entry:[f[0],landing,f[1]], door:[d[0], S.groundY(d[0], d[1]), d[1]] });
    S.keep.push([X, Z, 5.4]); S.keep.push([lp[0], lp[1], 2.2, 1]);
  })(sg, k);
  var apron = approaches.finish();
  approachSurface = meshSurface([apron],S.surfaceY);
  S.homes.forEach(function (home) { home.door[1] = S.walkGroundY(home.door[0],home.door[2]); });
  // Project a small pool of light onto each approach, including the stone steps.
  var doorstepLight = new ENG.MeshBuilder();
  S.homes.forEach(function (home) {
    var e = home.entry, dx = home.door[0]-e[0], dz = home.door[2]-e[2], length = Math.hypot(dx,dz);
    dx /= length; dz /= length;
    var previous = null;
    for (var row = 0; row <= 18; row++) {
      var v = row/18, depth = v*3.05-0.18, current = [];
      for (var col = 0; col <= 12; col++) {
        var u = col/12, side = (u-0.5)*2.9;
        var x = e[0]+dx*depth-dz*side, z = e[2]+dz*depth+dx*side;
        current.push(doorstepLight.add([x,S.walkGroundY(x,z)+0.016,z],[u,v]));
      }
      if (previous) for (col = 0; col < 12; col++) doorstepLight.quad(previous[col],current[col],current[col+1],previous[col+1]);
      previous = current;
    }
  });
  out.doorstepLight = doorstepLight.finish();
  // ---- the maqam: a small whitewashed shrine with a dome, and strips of cloth tied to a post beside its door ----
  var MQ = [-44, -36], mqy = S.groundY(MQ[0], MQ[1]), mq = new ENG.MeshBuilder(), mqc = new ENG.MeshBuilder(), mqr = 0.5, mqs = Math.sin(mqr), mqk = Math.cos(mqr);
  ENG.addRotBox(mq, MQ[0], mqy + 0.6, MQ[1], 3.0, 3.8, 3.0, mqr, 70);
  ENG.addRotBox(dark, MQ[0] - 1.53 * mqs, mqy + 1.0, MQ[1] + 1.53 * mqk, 0.8, 1.5, 0.1, mqr, 0);
  out.maqam = ENG.combineMeshes([mq.finish(), ENG.createOrb([MQ[0], mqy + 2.5, MQ[1]], 1.42, 0.74), ENG.tube(function (u) { return [MQ[0], mqy + 3.45 + u * 0.55, MQ[1]]; }, function () { return 0.06; }, 5, 1)]);
  var cpx = MQ[0] - 1.53 * mqs + 2.3 * mqk, cpz = MQ[1] + 1.53 * mqk + 2.3 * mqs + 0.6, cpy = S.groundY(cpx, cpz);
  ENG.addRotBox(wood, cpx, cpy + 1.0, cpz, 0.1, 2.2, 0.1, 0.2, 0);
  ENG.addRotBox(wood, cpx, cpy + 1.9, cpz, 1.5, 0.07, 0.07, mqr, 0);
  for (k = 0; k < 7; k++) ENG.addRotBox(mqc, cpx + (k - 3) * 0.2 * mqk, cpy + 1.62 - (k % 3) * 0.07, cpz + (k - 3) * 0.2 * mqs, 0.07, 0.42 + (k % 2) * 0.12, 0.02, mqr, k);
  out.mcloth = mqc.finish(); S.maqam = [MQ[0], mqy, MQ[1]]; S.maqamDoor = [MQ[0] - 1.85 * mqs, S.groundY(MQ[0] - 1.85 * mqs, MQ[1] + 1.85 * mqk) + 0.16, MQ[1] + 1.85 * mqk]; S.keep.push([MQ[0], MQ[1], 4.6]); S.keep.push([cpx, cpz, 1.6]);
  if (window.REGION === 'lb') {
    // beside every house, strings of tobacco leaves hung between two posts to cure in the shade
    var tl = new ENG.MeshBuilder();
    S.homes.forEach(function (h, n) {
      var c = Math.cos(h.yaw), s = Math.sin(h.yaw);
      function Pl(lx, lz) { return [h.x + (lx * c - lz * s) * h.sc, h.z + (lx * s + lz * c) * h.sc]; }
      var a = Pl(4.0, -1.6), b = Pl(4.0, 1.6), ya = S.groundY(a[0], a[1]), yb = S.groundY(b[0], b[1]), top = Math.max(ya, yb) + 1.75;
      ENG.addRotBox(wood, a[0], (ya + top) / 2, a[1], 0.09, top - ya + 0.2, 0.09, h.yaw, 0);
      ENG.addRotBox(wood, b[0], (yb + top) / 2, b[1], 0.09, top - yb + 0.2, 0.09, h.yaw, 0);
      for (var q = 0; q < 3; q++) {
        var sy = top - 0.08 - q * 0.36;
        ENG.addRotBox(wood, (a[0] + b[0]) / 2, sy, (a[1] + b[1]) / 2, 0.025, 0.025, 3.2 * h.sc, h.yaw, 0);
        for (var e = 0; e < 11; e++) { var f = (e + 0.5) / 11; ENG.addRotBox(tl, a[0] + (b[0] - a[0]) * f, sy - 0.17, a[1] + (b[1] - a[1]) * f, 0.03, 0.30, 0.17 + ((e * 7 + q * 3 + n) % 4) * 0.02, h.yaw + ((e + q) % 3 - 1) * 0.25, e); }
      }
      S.keep.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 2.4, 1]);
    });
    out.tleaves = tl.finish();
    // and in spring, by every door, trays of silkworms on their mulberry leaves, the cocoons showing white
    var trays = new ENG.MeshBuilder(), cocoons = [];
    S.homes.forEach(function (h, n) {
      var c = Math.cos(h.yaw), s = Math.sin(h.yaw);
      for (var q = 0; q < 2; q++) {
        var lx = -1.5 - q * 0.2, lz = 2.6 + q * 0.95, x = h.x + (lx * c - lz * s) * h.sc, z = h.z + (lx * s + lz * c) * h.sc, y = S.groundY(x, z);
        ENG.addRotBox(trays, x, y + 0.42, z, 1.25, 0.06, 0.8, h.yaw, n);
        ENG.addRotBox(trays, x - 0.5 * c, y + 0.2, z - 0.5 * s, 0.08, 0.4, 0.7, h.yaw, n); ENG.addRotBox(trays, x + 0.5 * c, y + 0.2, z + 0.5 * s, 0.08, 0.4, 0.7, h.yaw, n);
        for (var e = 0; e < 9; e++) cocoons.push(ENG.createOrb([x + ((e % 3) - 1) * 0.36 * c - (Math.floor(e / 3) - 1) * 0.22 * s, y + 0.49, z + ((e % 3) - 1) * 0.36 * s + (Math.floor(e / 3) - 1) * 0.22 * c], 0.06, 0.7));
      }
    });
    out.trays = trays.finish(); out.cocoons = ENG.combineMeshes(cocoons);
    // the village's big pot, kept by the first house until it is wanted
    var h0 = S.homes[0], c0 = Math.cos(h0.yaw), s0 = Math.sin(h0.yaw), pp = [h0.x + (-3.6 * c0 - 3.4 * s0) * h0.sc, h0.z + (-3.6 * s0 + 3.4 * c0) * h0.sc], ppy = S.groundY(pp[0], pp[1]);
    out.pot = ENG.combineMeshes([ENG.createOrb([pp[0], ppy + 0.42, pp[1]], 0.6, 0.72)]);
    S.potAt = [pp[0], ppy, pp[1]];
  }
  // where the children fly kites and where they play
  S.kiteSpots = [[7, -29], [15, -28.5], [-1, -32]]; S.play = [27, 17, 4.5];
  S.gather = [[-21.2, 10.8], [17.4, 12.2]]; S.gather.forEach(function (q) { S.keep.push([q[0], q[1], 2.4, 1]); });
  S.kiteSpots.forEach(function (q) { S.keep.push([q[0], q[1], 2.6, 1]); }); S.keep.push([S.play[0], S.play[1], 6, 1]);
  out.roof = null;
  if (window.REGION === 'lb') {
    // a mountain house: sandstone, a red tiled hip roof, and the three arched windows of the central hall
    var roof = new ENG.MeshBuilder(), cr = Math.cos(0.25), sr = Math.sin(0.25);
    function hipRoof(transform, halfWidth, halfDepth, eaves, ridge) {
      var points = [
        transform(-halfWidth,eaves,-halfDepth), transform(halfWidth,eaves,-halfDepth),
        transform(halfWidth,eaves,halfDepth), transform(-halfWidth,eaves,halfDepth),
        transform(-0.9,ridge,0), transform(0.9,ridge,0)
      ];
      // Give each upward-facing slope its own vertices so normals stay flat at the hip.
      [[0,4,5,1],[1,5,2],[2,5,4,3],[3,4,0]].forEach(function (face) {
        var start = points[face[0]], end = points[face[face.length-1]], high = points[face[1]];
        var dx = end[0]-start[0], dz = end[2]-start[2], span = Math.hypot(dx,dz);
        var h = high[1]-start[1], depth = ((high[0]-start[0])*dz-(high[2]-start[2])*dx)/span;
        var slope = Math.hypot(h,depth);
        var ids = face.map(function (i) {
          var p = points[i], across = ((p[0]-start[0])*dx+(p[2]-start[2])*dz)/span;
          return roof.add(p,[across/0.28,(p[1]-start[1])*slope/h/0.38]);
        });
        if (ids.length === 4) roof.quad(ids[0],ids[1],ids[2],ids[3]);
        else roof.tri(ids[0],ids[1],ids[2]);
      });
    }
    hipRoof(function (x,y,z) { return [hx + x * cr - z * sr,y,hz + x * sr + z * cr]; },2.85,2.55,3.38,4.9);
    S.homes.forEach(function (h) {
      var c2 = Math.cos(h.yaw), s2 = Math.sin(h.yaw);
      hipRoof(function (x,y,z) { return [h.x + (x * c2 - z * s2) * h.sc,h.y + y,h.z + (x * s2 + z * c2) * h.sc]; },2.55,2.15,3.05,4.25);
    });
    out.roof = roof.finish();
    for (var aw = 0; aw < 3; aw++) {
      var ax = -1.75 + aw * 0.6, az = 1.93 + ax * 0.19 + 0.01;
      ENG.addRotBox(dark, hx + ax, 2.05, hz + az, 0.42, 0.85, 0.1, 0.25, 0);
      dome.length = dome.length;
    }
    var arches = []; for (aw = 0; aw < 3; aw++) { var ax2 = -1.75 + aw * 0.6; arches.push(ENG.createOrb([hx + ax2, 2.47, hz + 1.93 + ax2 * 0.19 + 0.02], 0.21, 1.0)); }
    out.arches = ENG.combineMeshes(arches);
  }
  out.house = ENG.combineMeshes([house.finish(),apron]); out.dome = ENG.combineMeshes(dome); out.dark = dark.finish(); out.wood = wood.finish();
  // clay jars by the door
  var jars = [];
  [[hx + 2.4, hz + 3.2, 0.42], [hx + 3.1, hz + 3.0, 0.32], [wx - 1.8, wz + 0.9, 0.36]].forEach(function (j) {
    jars.push(ENG.createOrb([j[0], j[2] * 1.1, j[1]], j[2], 1.25));
    jars.push(ENG.tube(function (s) { return [j[0], j[2] * 2.0 + s * j[2] * 0.4, j[1]]; }, function () { return j[2] * 0.35; }, 8, 1));
  });
  out.jars = ENG.combineMeshes(jars.concat(ovens));
  out.ovenMouths = ovenInteriors.finish();

  // cypresses: tall dark flames along the edges and up the slope
  var cyp = [], phone = window.ZT_DEVICE.portable;
  var R2 = rng(5);
  [[-21,6],[-20.5,1],[22,4],[21,-3],[-22,-9],[23,-12],[-14,-30],[-9,-34],[12,-31],[18,-36],[3,-38],[-25,-20],[25,-22]].forEach(function (c) {
    var bx = c[0], bz = c[1], by = S.groundY(bx, bz) - 0.3;
    var h = 6 + R2() * 4;
    ENG.leafStyle({ k:19, petiole:0, body:0.85, tipSharp:0.55, cup:0.05, droop:0.02, curl:0.05 }, cyp.length * 37 + 5);
    cyp.push(ENG.grow.cypress({ x:bx, y:by + 0.25, z:bz, seedInt:cyp.length * 71 + 13, w:0.10 + R2() * 0.03, full:phone ? 0.6 : 1 }, h));
    ENG.leafStyle(null);
  });
  out.cypress = { stem:ENG.combineMeshes(cyp.map(function (c) { return c.stem; })), leaves:ENG.combineMeshes(cyp.map(function (c) { return c.leaves; })), cones:ENG.combineMeshes(cyp.map(function (c) { return c.cones; })) };

  // far ridges, layered, with a hill village of pale cubes and domes on the second
  var ridges = [];
  for (var q = 0; q < 4; q++) {
    var rb = new ENG.MeshBuilder(), zq = -95 - q * 55, ids = [];
    for (var c = 0; c <= 60; c++) {
      var rx = -260 + c * 520 / 60;
      var ry = 6 + q * 6 + Math.sin(rx * 0.018 + q * 2) * (6 + q * 2) + Math.sin(rx * 0.047 + q) * 3;
      if (window.REGION === 'lb') ry = ry * (1 + q * 0.55) + (q >= 2 ? 10 + Math.max(0, Math.sin(rx * 0.011 + 1.3)) * 22 + Math.pow(1 - Math.abs(Math.sin(rx * 0.035 + q * 1.7)), 3) * 16 : 0);   // the high mountain behind, with sharp ridges
      // Ease the outlying ends into the hills that wrap around the valley.
      ry = mixf(ry, -2, M.smooth((Math.abs(rx) - 200) / 60));
      // each ridge has a far side too, falling away behind its crest
      ids.push([rb.add([rx, -2, zq + 45], [c / 60, 0]), rb.add([rx, ry * 0.55, zq + 12], [c / 60, 0.6]), rb.add([rx, ry, zq - 6 + Math.sin(rx * 0.03) * 6], [c / 60, 1]), rb.add([rx, -2, zq - 52], [c / 60, 1.6])]);
    }
    for (c = 0; c < 60; c++) { rb.quad(ids[c][0], ids[c + 1][0], ids[c + 1][1], ids[c][1]); rb.quad(ids[c][1], ids[c + 1][1], ids[c + 1][2], ids[c][2]); rb.quad(ids[c][2], ids[c + 1][2], ids[c + 1][3], ids[c][3]); }
    ridges.push(rb.finish());
  }
  // The east and west slopes carry on behind the north ridges. Keep the
  // original crest samples around the inhabited side and ease the added ends down.
  for (q = 0; q < 3; q++) {
    var ab = new ENG.MeshBuilder(), RR = 200 + q * 50, NA = 96, overlap = 16, aid = [];
    for (c = -overlap; c <= NA + overlap; c++) {
      var th = -0.5 + (Math.PI + 1.0) * c / NA, ct = Math.cos(th), st2 = Math.sin(th);
      var ay = 17 + q * 8 + Math.sin(th * 7 + q * 2) * (5 + q * 2) + Math.sin(th * 17 + q) * 2.5;
      if (window.REGION === 'lb') ay = ay * (1 + q * 0.4) + (q >= 1 ? Math.pow(1 - Math.abs(Math.sin(th * 5 + q * 1.7)), 3) * 14 : 0);
      var rc = RR + 4 + Math.sin(th * 9 + q) * 6;
      var endBlend = M.smooth(Math.max(-c, c - NA) / overlap);
      // Extend the elevated toe into a shallow apron under the valley floor.
      var profile = [
        [RR - 105, -5, -0.8],
        [RR - 55, mixf(8, -5, endBlend), 0],
        [RR - 18, mixf(ay * 0.6, -5, endBlend), 0.6],
        [rc, mixf(ay, -5, endBlend), 1],
        [RR + 55, mixf(-2, -5, endBlend), 1.6]
      ];
      aid.push(profile.map(function (row) { return ab.add([ct * row[0], row[1], st2 * row[0]], [c / NA, row[2]]); }));
    }
    for (c = 0; c < aid.length - 1; c++) for (var rw2 = 0; rw2 < aid[c].length - 1; rw2++) ab.quad(aid[c][rw2], aid[c + 1][rw2], aid[c + 1][rw2 + 1], aid[c][rw2 + 1]);
    ridges.push(ab.finish());
  }
  out.ridges = ridges;
  var village = new ENG.MeshBuilder(), vdomes = [], lamps = [];
  var R3 = rng(31);
  for (k = 0; k < 34; k++) {
    var vx = -60 + R3() * 50, vz = -150 - 8 - R3() * 4;
    var vy = 12 + Math.sin(vx * 0.018 + 2) * 8 + Math.sin(vx * 0.047 + 1) * 3 - 1.2 - R3() * 1.5;
    var s = 1.6 + R3() * 1.4;
    ENG.addRotBox(village, vx, vy + s * 0.5, vz, s * 1.3, s, s, R3() * 0.4, k);
    if (k % 3 === 0) lamps.push(ENG.createOrb([vx, vy + s * 0.45, vz + s * 0.55], 0.42, 1));   // a lit window on the side facing us
    if (window.REGION === 'lb') vdomes.push(ENG.tube(function (u) { return [vx, vy + s + u * s * 0.45, vz]; }, function (u) { return s * 0.78 * (1 - u); }, 4, 1));   // red tiled roofs
    else if (R3() > 0.6) vdomes.push(ENG.createOrb([vx, vy + s, vz], s * 0.45, 0.6));
  }
  // a minaret and a bell tower over the roofs: most villages here have one, many have both
  (function () {
    var mx = -27, my = 12 + Math.sin(mx * 0.018 + 2) * 8 + Math.sin(mx * 0.047 + 1) * 3 - 1.0, mzz = -159.5;
    ENG.addRotBox(village, mx, my + 5.5, mzz, 1.1, 11, 1.1, 0.4, 91); ENG.addRotBox(village, mx, my + 9.4, mzz, 1.9, 0.35, 1.9, 0.4, 92);
    ENG.addRotBox(village, mx, my + 11.6, mzz, 0.8, 1.6, 0.8, 0.4, 93);
    vdomes.push(ENG.tube(function (u) { return [mx, my + 12.4 + u * 1.8, mzz]; }, function (u) { return 0.5 * (1 - u); }, 6, 1));
    var cx2 = -47, cy2 = 12 + Math.sin(cx2 * 0.018 + 2) * 8 + Math.sin(cx2 * 0.047 + 1) * 3 - 1.0, cz2 = -159;
    ENG.addRotBox(village, cx2, cy2 + 4, cz2, 2.2, 8, 2.2, 0.1, 94);
    vdomes.push(ENG.tube(function (u) { return [cx2, cy2 + 8 + u * 2.4, cz2]; }, function (u) { return 1.5 * (1 - u); }, 4, 1));
    ENG.addRotBox(village, cx2, cy2 + 11.1, cz2, 0.14, 1.5, 0.14, 0, 95); ENG.addRotBox(village, cx2, cy2 + 11.4, cz2, 0.8, 0.14, 0.14, 0, 96);
  })();
  // the southern village sits just below the crest of the nearest ring of hills, behind the camera's usual view
  for (k = 0; k < 28; k++) {
    var th = 1.62 + R3() * 0.42, RR = 200, ay = 17 + Math.sin(th * 7) * 5 + Math.sin(th * 17) * 2.5, rr2 = RR - 16 + R3() * 10;
    var fy = (rr2 - (RR - 18)) / ((RR + 4 + Math.sin(th * 9) * 6) - (RR - 18)), vy2 = ay * (0.6 + 0.4 * clamp(fy, 0, 1)) - 1.0;
    var s2 = 1.5 + R3() * 1.3, x2 = Math.cos(th) * rr2, z2 = Math.sin(th) * rr2;
    ENG.addRotBox(village, x2, vy2 + s2 * 0.5, z2, s2 * 1.3, s2, s2, -th + R3() * 0.4, 40 + k);
    if (window.REGION === 'lb') vdomes.push(ENG.tube(function (u) { return [x2, vy2 + s2 + u * s2 * 0.45, z2]; }, function (u) { return s2 * 0.78 * (1 - u); }, 4, 1));
    else if (R3() > 0.6) vdomes.push(ENG.createOrb([x2, vy2 + s2, z2], s2 * 0.45, 0.6));
    if (k % 3 === 1) lamps.push(ENG.createOrb([x2 * 0.985, vy2 + s2 * 0.45, z2 * 0.985], 0.42, 1));
  }
  out.village = village.finish(); out.vdomes = ENG.combineMeshes(vdomes); out.lamps = ENG.combineMeshes(lamps);

  // wild hillside: round scrub (sage, thyme, lentisk) and pale limestone outcrops all through the valley
  var scrub = [], boulders = [], R4 = rng(91);
  function clearOf(x, z) {
    if (Math.abs(x) < H + 2.5 && z < S.frontZ(0, clamp(x, -H, H)) + 5 && z > S.frontZ(S.TERR, clamp(x, -H, H)) - 1.5) return false;
    if (Math.hypot(x - hx, z - hz) < 5.5 || Math.hypot(x - wx, z - wz) < 3.5) return false;
    return true;
  }
  for (k = 0; k < 520; k++) {
    var sx = (R4() * 2 - 1) * 120, sz = -66 + R4() * 190;
    if (R4() < 0.55) { sx *= 0.45; }
    if (!clearOf(sx, sz)) continue;
    var gy = S.groundY(sx, sz), sr = 0.35 + R4() * 0.9 * (R4() < 0.2 ? 1.6 : 1);
    if (R4() < 0.72) {
      // Legacy round scrub is never rendered. Keep the RNG sequence for the visible rocks.
      R4();
    } else {
      // limestone boulders: a few rounded lumps half sunk in the ground
      var rw = 0.4 + R4() * 1.1, lumps = 1 + Math.floor(R4() * 3);
      for (var lu = 0; lu < lumps; lu++) {
        var la = R4() * 6.3, ld = lu ? rw * (0.5 + R4() * 0.4) : 0, lr = rw * (lu ? 0.45 + R4() * 0.3 : 0.7);
        boulders.push(ENG.createOrb([sx + Math.cos(la) * ld, gy + lr * 0.12, sz + Math.sin(la) * ld], lr, 0.48 + R4() * 0.2));
      }
    }
  }
  out.scrub = ENG.combineMeshes(scrub); out.rocks = ENG.combineMeshes(boulders);

  // sky
  var sky = new ENG.MeshBuilder(), lat = 12, lon = 24, sids = [];
  for (var la = 0; la <= lat; la++) {
    sids[la] = [];
    var ph = -0.25 + la / lat * (Math.PI / 2 + 0.25);
    for (var lo = 0; lo <= lon; lo++) {
      var th = lo / lon * Math.PI * 2;
      sids[la][lo] = sky.add([Math.cos(ph) * Math.cos(th) * 400, Math.sin(ph) * 400 - 20, Math.cos(ph) * Math.sin(th) * 400], [lo / lon, la / lat]);
    }
  }
  for (la = 0; la < lat; la++) for (lo = 0; lo < lon; lo++) sky.quad(sids[la][lo], sids[la][lo + 1], sids[la + 1][lo + 1], sids[la + 1][lo]);
  out.sky = sky.finish();

  // wild growth for terraces nobody has cleared yet, and a dug bed for empty plots
  out.weeds = S.plots.map(function (p, n) {
    var P = { x:p.x, y:p.y, z:p.z, s:0.9, seed:n * 1.3 + 0.4, seedInt:n * 13, full:0.7, leafS:1, bloom:1 };
    return ENG.grow.patch(P, 0.9 + (n % 3) * 0.15, { grain:n % 2 === 0, leafLen:1.3 });
  });
  var bed = new ENG.MeshBuilder();
  var c0 = bed.add([0, 0.03, 0], [0.5, 0.5]), ring = [];
  for (k = 0; k < 16; k++) { var ba = k / 16 * Math.PI * 2; ring.push(bed.add([Math.cos(ba) * 1.15, 0.0, Math.sin(ba) * 0.95], [0.5 + Math.cos(ba) * 0.5, 0.5 + Math.sin(ba) * 0.5])); }
  for (k = 0; k < 16; k++) bed.tri(c0, ring[(k + 1) % 16], ring[k]);
  out.bed = bed.finish();
  var disc = new ENG.MeshBuilder(), d0 = disc.add([0, 0, 0], [0.5, 0.5]), dr = [];
  for (k = 0; k < 24; k++) { var da = k / 24 * Math.PI * 2; dr.push(disc.add([Math.cos(da), 0, Math.sin(da)], [0.5 + Math.cos(da) * 0.5, 0.5 + Math.sin(da) * 0.5])); }
  for (k = 0; k < 24; k++) disc.tri(d0, dr[(k + 1) % 24], dr[k]);
  out.disc = disc.finish();
  return out;
};
})();

