
// Zaytouna renderer + plant grammars.
// The mesh builder, tube sweeps, leaf surface and most plant grammars come from
// gelwater's Houseplant Simulator (and its Levant greenhouse remix); they are adapted
// here to grow straight out of terrace soil instead of pots.
(function () {
'use strict';
var E = window.ENG = {};

// ---------- math ----------
function add(a,b){ return [a[0]+b[0], a[1]+b[1], a[2]+b[2]]; }
function sub(a,b){ return [a[0]-b[0], a[1]-b[1], a[2]-b[2]]; }
function mul(a,s){ return [a[0]*s, a[1]*s, a[2]*s]; }
function dot(a,b){ return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; }
function cross(a,b){ return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; }
function norm(a){ var l = Math.sqrt(dot(a,a)) || 1; return [a[0]/l,a[1]/l,a[2]/l]; }
function clamp(v,a,b){ return Math.max(a, Math.min(b, v)); }
function smooth(t){ t = clamp(t,0,1); return t*t*(3-2*t); }
function mix(a,b,t){ return a + (b-a) * t; }
function mixVec(a,b,t){ return [mix(a[0],b[0],t), mix(a[1],b[1],t), mix(a[2],b[2],t)]; }
function rng(seed) {
  var s = seed >>> 0;
  return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
E.math = { add:add, sub:sub, mul:mul, dot:dot, cross:cross, norm:norm, clamp:clamp, smooth:smooth, mix:mix, mixVec:mixVec, rng:rng };

function m4Perspective(fovy, aspect, near, far) {
  var f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return new Float32Array([f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,(2*far*near)*nf,0]);
}
function m4LookAt(eye, target, up) {
  var z = norm(sub(eye, target)), x = norm(cross(up, z)), y = cross(z, x);
  return new Float32Array([x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0, -dot(x,eye),-dot(y,eye),-dot(z,eye),1]);
}
function m4MulVec(m, p) {
  var x = p[0], y = p[1], z = p[2];
  return [m[0]*x+m[4]*y+m[8]*z+m[12], m[1]*x+m[5]*y+m[9]*z+m[13], m[2]*x+m[6]*y+m[10]*z+m[14], m[3]*x+m[7]*y+m[11]*z+m[15]];
}
function m4Ortho(l, r, b, t, n, f) {
  return new Float32Array([2/(r-l),0,0,0, 0,2/(t-b),0,0, 0,0,-2/(f-n),0, -(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1]);
}
function m4Mul(a, b) {
  var o = new Float32Array(16);
  for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) {
    o[c*4+r] = a[r]*b[c*4] + a[4+r]*b[c*4+1] + a[8+r]*b[c*4+2] + a[12+r]*b[c*4+3];
  }
  return o;
}
E.m4Perspective = m4Perspective; E.m4LookAt = m4LookAt; E.m4MulVec = m4MulVec; E.m4Ortho = m4Ortho; E.m4Mul = m4Mul;

// ---------- meshes ----------
function MeshBuilder() { this.p = []; this.n = []; this.uv = []; this.idx = []; }
MeshBuilder.prototype.add = function (p, uv) {
  this.p.push(p[0], p[1], p[2]); this.n.push(0,0,0);
  this.uv.push(uv ? uv[0] : 0, uv ? uv[1] : 0);
  return this.p.length / 3 - 1;
};
MeshBuilder.prototype.tri = function (a,b,c) { this.idx.push(a,b,c); };
MeshBuilder.prototype.quad = function (a,b,c,d) { this.tri(a,b,c); this.tri(a,c,d); };
MeshBuilder.prototype.finish = function () {
  var i;
  for (i = 0; i < this.idx.length; i += 3) {
    var ia = this.idx[i]*3, ib = this.idx[i+1]*3, ic = this.idx[i+2]*3;
    var a = [this.p[ia],this.p[ia+1],this.p[ia+2]];
    var b = [this.p[ib],this.p[ib+1],this.p[ib+2]];
    var c = [this.p[ic],this.p[ic+1],this.p[ic+2]];
    var n = cross(sub(b,a), sub(c,a));
    this.n[ia]+=n[0]; this.n[ia+1]+=n[1]; this.n[ia+2]+=n[2];
    this.n[ib]+=n[0]; this.n[ib+1]+=n[1]; this.n[ib+2]+=n[2];
    this.n[ic]+=n[0]; this.n[ic+1]+=n[1]; this.n[ic+2]+=n[2];
  }
  for (i = 0; i < this.n.length; i += 3) {
    var nn = norm([this.n[i],this.n[i+1],this.n[i+2]]);
    this.n[i]=nn[0]; this.n[i+1]=nn[1]; this.n[i+2]=nn[2];
  }
  return { positions:new Float32Array(this.p), normals:new Float32Array(this.n), uvs:new Float32Array(this.uv), indices:this.idx.slice() };
};
function appendMesh(dst, mesh) {
  if (!mesh) return;
  var base = dst.p.length / 3, i;
  if (mesh.positions) {
    for (i = 0; i < mesh.positions.length; i++) dst.p.push(mesh.positions[i]);
    for (i = 0; i < mesh.normals.length; i++) dst.n.push(mesh.normals[i]);
    for (i = 0; i < mesh.uvs.length; i++) dst.uv.push(mesh.uvs[i]);
    for (i = 0; i < mesh.indices.length; i++) dst.idx.push(mesh.indices[i] + base);
  }
}
function combineMeshes(list) {
  var b = new MeshBuilder();
  for (var i = 0; i < list.length; i++) appendMesh(b, list[i]);
  return { positions:new Float32Array(b.p), normals:new Float32Array(b.n), uvs:new Float32Array(b.uv), indices:b.idx };
}
E.MeshBuilder = MeshBuilder; E.combineMeshes = combineMeshes; E.appendMesh = appendMesh;

// low-detail mode for plants seen from far away: thinner meshes, same silhouette
var LOD = 0;
E.setLOD = function (n) { LOD = n || 0; };
function makeTube(pathFn, radiusFn, sides, rings, frameFn, radius2) {
  if (LOD) { sides = Math.max(3, Math.round(sides * 0.5)); rings = Math.max(1, Math.ceil(rings * 0.5)); }
  // one extra column closes the ring with u = 1, so bark patterns run round the stem without a seam
  var b = new MeshBuilder(), ids = [], r, i;
  for (r = 0; r <= rings; r++) {
    var t = r / rings, c = pathFn(t), f = frameFn(t), rad = radiusFn ? radiusFn(t) : 0;
    ids[r] = [];
    for (i = 0; i <= sides; i++) {
      var a = i / sides * Math.PI * 2, rr = radius2 ? radius2(t, a) : rad;
      var off = add(mul(f.side, Math.cos(a)*rr), mul(f.inward, Math.sin(a)*rr));
      ids[r][i] = b.add(add(c, off), [i / sides, t]);
    }
  }
  for (r = 0; r < rings; r++) for (i = 0; i < sides; i++) b.quad(ids[r][i], ids[r+1][i], ids[r+1][i+1], ids[r][i+1]);
  return b.finish();
}
function autoFrame(path, sideHint) {
  return function(s) {
    var e = 0.025;
    var tangent = norm(sub(path(clamp(s + e,0,1)), path(clamp(s - e,0,1))));
    var side = norm(cross([0,1,0], tangent));
    if (dot(side, side) < 0.08) side = sideHint || [1,0,0];
    return { tangent:tangent, inward:norm(cross(tangent, side)), side:side };
  };
}
function tube(path, radiusFn, sides, rings, sideHint) { return makeTube(path, radiusFn, sides, rings, autoFrame(path, sideHint)); }
// a trunk: radius(t, angle) lets the cross-section be fluted, lobed and twisted, and flared where it meets the ground
function trunkTube(path, radius, sides, rings, sideHint) { return makeTube(path, null, sides, rings, autoFrame(path, sideHint), radius); }
function flare(t, amt) { return 1 + amt * Math.pow(1 - smooth(t / 0.16), 2); }
// surface roots running out from the foot of a big tree and diving into the soil
function addRoots(list, base, r0, n, reach, seed) {
  if (LOD) return;
  for (var i = 0; i < n; i++) {
    var a = seed + i / n * Math.PI * 2 + Math.sin(i * 2.3 + seed) * 0.35, out = [Math.cos(a), 0, Math.sin(a)];
    var len = reach * (0.5 + 0.4 * Math.abs(Math.sin(i * 1.7 + seed)));
    var p0 = add(base, add(mul(out, r0 * 0.3), [0, r0 * 0.38, 0])), p1 = add(base, add(mul(out, r0 + len), [0, -r0 * 0.7, 0]));
    list.push(tube(function (a0, a1, o2) { return function (t) { var p = mixVec(a0, a1, t); p[1] += Math.sin(t * Math.PI) * r0 * 0.25; return add(p, mul([-o2[2], 0, o2[0]], Math.sin(t * 3 + a) * r0 * 0.12)); }; }(p0, p1, out),
      function (t) { return r0 * 0.40 * (1 - t * 0.55); }, 6, 5, [0,1,0]));
  }
}
E.trunkTube = trunkTube; E.flare = flare; E.addRoots = addRoots;

function createOrb(position, radius, squash) {
  var b = new MeshBuilder(), lat = LOD ? 3 : 5, lon = LOD ? 6 : 9, ids = [], r, i;
  var sq = squash || 1;
  for (r = 0; r <= lat; r++) {
    var v = r / lat, phi = -Math.PI * 0.5 + v * Math.PI, ring = [];
    for (i = 0; i < lon; i++) {
      var u = i / lon, th = u * Math.PI * 2;
      ring.push(b.add([position[0] + Math.cos(phi) * Math.cos(th) * radius, position[1] + Math.sin(phi) * radius * sq, position[2] + Math.cos(phi) * Math.sin(th) * radius], [u,v]));
    }
    ids.push(ring);
  }
  for (r = 0; r < lat; r++) for (i = 0; i < lon; i++) { var n = (i + 1) % lon; b.quad(ids[r][i], ids[r+1][i], ids[r+1][n], ids[r][n]); }
  return b.finish();
}

// Leaves, after Houseplant Simulator's createLeafUnit: a petiole, then a blade with a shoulder, a raised midrib,
// a cupped bowl, a gravity droop toward the tip, a wavy edge, young leaves still rolled, and the odd lucky giant.
// Every leaf carries its own id and age in its UVs: u = along + id, v = across + 2 * age-step.
// The shader reads them back so each leaf can colour, turn and fall on its own without rebuilding anything.
var LS = null, leafId = 0, NARROW = 0;
var LEAF_DEFAULT = { body:0.64, tipSharp:0.20, cup:0.16, droop:0.05, petiole:0, curl:0.45, giants:0, wave:0, shoulder:0, ridge:0.03 };
E.setLeafLite = function (n) { NARROW = n || 0; };
// soft rounded shading for a crown: bend each leaf's normal out from the crown's middle
E.foliageNormals = function (m, amt, lift) {
  var P = m.positions, N = m.normals, cx = 0, cy = 0, cz = 0, n = P.length / 3; if (!n) return m;
  for (var v = 0; v < P.length; v += 3) { cx += P[v]; cy += P[v + 1]; cz += P[v + 2]; }
  cx /= n; cy /= n; cz /= n; cy -= lift || 0;
  for (v = 0; v < P.length; v += 3) {
    var f = norm([P[v] - cx, (P[v + 1] - cy) * 1.4, P[v + 2] - cz]), q = norm([N[v] * (1 - amt) + f[0] * amt, N[v + 1] * (1 - amt) + f[1] * amt, N[v + 2] * (1 - amt) + f[2] * amt]);
    N[v] = q[0]; N[v + 1] = q[1]; N[v + 2] = q[2];
  }
  return m;
};
E.leafStyle = function (style, idBase) { LS = style || null; leafId = (idBase || 0) % 997; };
function nextLeafId() { leafId = (leafId + 1) % 997; return leafId; }
function leafUV(id, u, v, m) { return [u + id, Math.min(v, 1) * 0.998 + 2 * Math.round(clamp(m, 0, 1) * 8)]; }
function stalk(b, a, c, r, side) {
  var t = norm(sub(c, a)), sd = norm(cross(t, side)); if (dot(sd, sd) < 0.1) sd = norm(cross(t, [0,1,0]));
  var up = cross(sd, t), ids = [];
  for (var k = 0; k < 2; k++) { var p = k ? c : a, rr = r * (k ? 0.7 : 1), ring = [];
    for (var i = 0; i < 3; i++) { var an = i / 3 * Math.PI * 2; ring.push(b.add(add(p, add(mul(sd, Math.cos(an) * rr), mul(up, Math.sin(an) * rr))), [0.01, 0.5])); }
    ids.push(ring); }
  for (i = 0; i < 3; i++) b.quad(ids[0][i], ids[1][i], ids[1][(i + 1) % 3], ids[0][(i + 1) % 3]);
}
function createTreeLeafMesh(anchor, axis, widthAxis, normal, len, wide, variant, maturity) {
  var st = LS || LEAF_DEFAULT, id = nextLeafId(), b = new MeshBuilder(), uSegs = LOD > 1 || NARROW > 1 ? 2 : LOD ? 3 : NARROW ? 4 : 5, vSegs = LOD > 1 || NARROW > 1 ? 1 : LOD ? 2 : NARROW ? 2 : 4, verts = [];
  maturity = clamp(maturity == null ? 1 : maturity, 0, 1);
  if (st.giants) { var lucky = Math.pow(0.5 + 0.5 * Math.sin(variant * 11.73 + id * 0.377), 3.0); len *= 0.82 + lucky * st.giants; wide *= 0.82 + lucky * st.giants; }
  if (st.petiole) {
    var pl = len * st.petiole, tip = add(add(anchor, mul(axis, pl)), add(mul(normal, pl * 0.18), [0, -pl * 0.10, 0]));
    stalk(b, anchor, tip, Math.max(0.004, wide * 0.05), widthAxis);
    anchor = tip;
  }
  var curl = (1.0 - maturity) * (st.curl == null ? 0.45 : st.curl), asym = Math.sin(variant * 2.7 + id) * 0.05;
  var body = st.body == null ? 0.64 : st.body, sharp = st.tipSharp == null ? 0.20 : st.tipSharp, sh = st.shoulder || 0;
  function pointAt(u, v) {
    var bw = Math.pow(Math.sin(Math.PI * u), body) * smooth(u / 0.08);
    var tipT = 1.0 - smooth((u - 0.72) / 0.28) * sharp;
    var shoulder = 1.0 + sh * Math.exp(-Math.pow((u - 0.22) / 0.15, 2));
    var wave = 1.0 + (st.wave || 0) * Math.sin(u * 13.0 + variant * 1.7) * Math.abs(v);
    var w = wide * bw * tipT * shoulder * wave * (1.0 - curl * 0.55);
    var x = len * (u - 0.02 * Math.sin(u * Math.PI + variant));
    var y = w * v + asym * wide * u * (1 - u);
    var ridge = (st.ridge == null ? 0.03 : st.ridge) * wide * Math.exp(-Math.pow(v / 0.22, 2)) * (1 - u);
    var bowl = Math.sin(u * Math.PI) * (1.0 - v * v) * (st.cup == null ? 0.16 : st.cup) * wide * (0.4 + 0.6 * maturity);
    var roll = curl * Math.abs(v) * wide * 0.9;
    var p = add(add(add(anchor, mul(axis, x)), mul(widthAxis, y)), mul(normal, ridge + bowl + roll));
    p[1] -= (st.droop == null ? 0.05 : st.droop) * len * u * u * (0.5 + 0.5 * maturity);
    return p;
  }
  for (var r = 0; r <= uSegs; r++) {
    var u = r / uSegs; verts[r] = [];
    for (var i = 0; i <= vSegs; i++) { var v = -1 + i / vSegs * 2; verts[r][i] = b.add(pointAt(u, v), leafUV(id, u, (v + 1) * 0.5, maturity)); }
  }
  for (r = 0; r < uSegs; r++) for (i = 0; i < vSegs; i++) b.quad(verts[r][i], verts[r+1][i], verts[r+1][i+1], verts[r][i+1]);
  return b.finish();
}
// a leaf from an outline (lobed fig / grape / cyclamen hearts / round capers): centre, a middle ring and the edge,
// so it can cup in the middle and droop at the lobes. u runs out from the centre, v runs round the edge.
function outlineLeaf(anchor, axis, side, normal, len, wide, pts, cupAmt) {
  var st = LS || LEAF_DEFAULT, id = nextLeafId(), b = new MeshBuilder();
  if (st.petiole) {
    var pl = len * st.petiole, tip = add(add(anchor, mul(axis, pl)), add(mul(normal, pl * 0.15), [0, -pl * 0.08, 0]));
    stalk(b, anchor, tip, Math.max(0.004, wide * 0.03), side);
    anchor = tip;
  }
  var cupK = (cupAmt || 0.04) * (st.cupMul || 1.4), droop = st.droop == null ? 0.06 : st.droop;
  var c = add(anchor, mul(axis, len * 0.36));
  function place(px, py, ring) {
    var p = add(anchor, add(mul(axis, py * len), mul(side, px * wide)));
    var r = ring === 0 ? 0 : ring === 1 ? 0.5 : 1;
    p = add(p, mul(normal, len * cupK * (1 - r * r) * 1.6));
    p[1] -= droop * len * Math.max(0, py - 0.3) * Math.max(0, py - 0.3) * 1.6;
    return p;
  }
  var n = pts.length, cId = b.add(place(0, 0.36, 0), leafUV(id, 0, 0.5, 1)), inner = [], outer = [];
  for (var q = 0; q < n; q++) {
    var ix = pts[q][0] * 0.5, iy = 0.36 + (pts[q][1] - 0.36) * 0.5;
    inner.push(b.add(place(ix, iy, 1), leafUV(id, 0.5, q / n, 1)));
    outer.push(b.add(place(pts[q][0], pts[q][1], 2), leafUV(id, 0.99, q / n, 1)));
  }
  for (q = 0; q < n; q++) { var nq = (q + 1) % n; b.tri(cId, inner[q], inner[nq]); b.quad(inner[q], outer[q], outer[nq], inner[nq]); }
  return b.finish();
}
function addRotBox(b, cx, cy, cz, sx, sy, sz, rot, uvSeed) {
  var x0 = -sx * 0.5, x1 = sx * 0.5, y0 = cy - sy * 0.5, y1 = cy + sy * 0.5, z0 = -sz * 0.5, z1 = sz * 0.5, u = uvSeed || 0;
  var cr = Math.cos(rot || 0), sr = Math.sin(rot || 0);
  function pt(x, y, z, uv) { return b.add([cx + x * cr - z * sr, y, cz + x * sr + z * cr], uv); }
  var A,B,C,D;
  A=pt(x0,y0,z0,[u,0]); B=pt(x1,y0,z0,[u+1,0]); C=pt(x1,y1,z0,[u+1,1]); D=pt(x0,y1,z0,[u,1]); b.quad(A,B,C,D);
  A=pt(x1,y0,z1,[u,0]); B=pt(x0,y0,z1,[u+1,0]); C=pt(x0,y1,z1,[u+1,1]); D=pt(x1,y1,z1,[u,1]); b.quad(A,B,C,D);
  A=pt(x0,y0,z1,[u,0]); B=pt(x0,y0,z0,[u+1,0]); C=pt(x0,y1,z0,[u+1,1]); D=pt(x0,y1,z1,[u,1]); b.quad(A,B,C,D);
  A=pt(x1,y0,z0,[u,0]); B=pt(x1,y0,z1,[u+1,0]); C=pt(x1,y1,z1,[u+1,1]); D=pt(x1,y1,z0,[u,1]); b.quad(A,B,C,D);
  A=pt(x0,y1,z0,[u,0]); B=pt(x1,y1,z0,[u+1,0]); C=pt(x1,y1,z1,[u+1,1]); D=pt(x0,y1,z1,[u,1]); b.quad(A,B,C,D);
}
E.makeTube = makeTube; E.tube = tube; E.createOrb = createOrb; E.createTreeLeafMesh = createTreeLeafMesh; E.addRotBox = addRotBox; E.outlineLeaf = outlineLeaf;

// ---------- plant grammars ----------
// P = { x, y, z, s (scale), seed, seedInt, full, leafS, bloom }
var SUN_DIR = norm([-0.45, 0.80, 0.55]);
// leaves lean toward the season's sun and a little toward the viewer, like Houseplant Simulator's light seeking
E.setLeafLight = function (d) { SUN_DIR = norm(d); };
function faceLeaf(axis, side) {
  var w = norm(cross([0,1,0], axis));
  if (dot(w, w) < 0.1) w = side;
  var n = norm(cross(axis, w));
  if (n[1] < 0) n = mul(n, -1);
  return { w:w, n:n };
}
function empty() { return combineMeshes([]); }
var G = E.grow = {};

// Olive — the remix's olive grammar: gnarled leaning trunk, forking limbs, silver lance leaves.
G.olive = function (P, g) {
  if (P.hero) return G.rumi(P, g);
  g = clamp(g, 0.05, 4.4);
  var scale = P.s, center = [P.x, P.y, P.z];
  var stems = [], leaves = [], fruit = [];
  var over = smooth((g - 1.0) / 1.8), mature = smooth(g / 1.5), seed = P.seed * 5.0 + 1.3;
  var maxDepth = g > 2.2 ? 4 : g > 1.0 ? 3 : 2;
  function addBranch(start, dir, length, width, depth, phase) {
    dir = norm(dir);
    var side = norm(cross([0,1,0], dir));
    if (dot(side, side) < 0.1) side = norm([Math.sin(phase),0,Math.cos(phase)]);
    var lift = norm(cross(dir, side)); if (lift[1] < 0) lift = mul(lift, -1);
    // olive wood never runs straight: it kinks and doubles back a little as it goes
    function path(s) {
      var p = add(start, mul(dir, length * s));
      p = add(p, mul(side, (Math.sin(s * Math.PI + phase) * 0.07 + Math.sin(s * 7.3 + phase * 2.1) * 0.035 * s) * length));
      return add(p, mul(lift, (Math.sin(s * Math.PI * 0.72) * 0.07 + Math.sin(s * 5.1 + phase) * 0.03) * length));
    }
    stems.push(tube(path, function(s){ return width * (1.0 - 0.78 * s) * (1 + 0.16 * (1 - smooth(s / 0.08))); }, depth > 2 ? 7 : depth > 1 ? 5 : 4, Math.max(3, depth + 2), side));
    if (depth <= 2) {
      var count = Math.max(3, Math.floor((depth <= 1 ? 4 + g * 3.0 + over * 2.0 : 3 + g * 2.0) * P.full));
      for (var i = 0; i < count; i++) {
        var sLeaf = (depth <= 1 ? 0.18 : 0.40) + i / Math.max(1, count - 1) * (depth <= 1 ? 0.82 : 0.60), p = path(sLeaf), alt = i % 2 ? -1 : 1;
        var ax = norm(add(add(mul(dir, 0.42), mul(side, alt * 0.56)), [0,0.10,0]));
        var f = faceLeaf(ax, side);
        // olive leaves are small and many: about a finger long on a tree taller than a house
        var ls = Math.min(scale * (0.17 + 0.09 * mature), 0.20 + 0.06 * mature) * 0.85 * (0.82 + 0.16 * Math.sin(phase + i)) * (P.leafS || 1);
        leaves.push(createTreeLeafMesh(p, ax, f.w, f.n, ls * 1.6, ls * 0.30, phase + i, mature));
        // the fruit hangs on short stalks, singly or in twos, here and there rather than in a line
        if (over > 0.25 && depth <= 1 && Math.sin(phase * 3.7 + i * 2.31) > 0.72) {
          var fp = add(p, [Math.sin(i * 1.9 + phase) * 0.04, -0.05 - 0.03 * Math.abs(Math.cos(i + phase)), Math.cos(i * 1.3 + phase) * 0.04]);
          fruit.push(createOrb(fp, 0.030 + over * 0.006, 1.3));
          if (Math.sin(i * 5.1 + phase) > 0.5) fruit.push(createOrb(add(fp, [0.035, -0.02, 0.01]), 0.027 + over * 0.005, 1.3));
        }
      }
    }
    if (depth <= 0 || mature < 0.16) return;
    var fb = path(0.58 + 0.08 * Math.sin(phase)), fb2 = path(0.72 + 0.06 * Math.cos(phase)), yaw = 0.42 + 0.18 * Math.sin(phase * 1.7);
    var sA = 0.58 + 0.08 * Math.sin(phase), sB = 0.72 + 0.06 * Math.cos(phase);
    addBranch(fb, norm(add(add(mul(dir, 0.58), mul(side, yaw)), [0,0.24,0])), length * 0.62, width * (1 - 0.78 * sA) * 0.86, depth - 1, phase + 1.7);
    addBranch(fb2, norm(add(add(mul(dir, 0.52), mul(side, -yaw * 0.92)), [0,0.18,0])), length * 0.55, width * (1 - 0.78 * sB) * 0.80, depth - 1, phase + 3.1);
  }
  var trunkTop = add(center, [Math.sin(seed) * scale * 0.18, scale * (1.0 + mature * 1.1 + over * 0.6), Math.cos(seed) * scale * 0.14]);
  function trunkPath(s) {
    var p = mixVec(center, trunkTop, s);
    p[0] += Math.sin(s * Math.PI * 1.8 + seed) * scale * (0.10 + over * 0.07);
    p[2] += Math.cos(s * Math.PI * 1.5 + seed) * scale * (0.08 + over * 0.05);
    return p;
  }
  // an old olive's trunk splits into lobes that twist as they rise, flares into the ground and sends out roots
  // P.age 0..1: how ancient. A rumi olive's trunk is enormous, deeply fluted, and splits into separate twisting stems
  var age = P.age || 0;
  var tr0 = scale * (0.10 + mature * 0.09 + over * 0.10) * (1 + 0.5 * age), lobes = 0.10 + over * 0.22 + age * 0.2;
  function trunkR(t) { return tr0 * (1.0 - t * 0.44) * (1 + 0.10 * Math.sin(t * 9 + seed)) * flare(t, 0.7 + over * 0.6); }
  stems.push(trunkTube(trunkPath, function (t, a) { return trunkR(t) * (1 + lobes * Math.sin(3 * a + t * 4.5 + seed) + lobes * 0.45 * Math.sin(5 * a - t * 3 + seed * 2)); }, 14, 12, [1,0,0]));
  if (mature > 0.5) addRoots(stems, center, tr0 * 1.2, 4 + Math.floor(over * 3) + Math.round(age * 3), scale * (0.25 + over * 0.35 + age * 0.3), seed);
  if (age > 0.35) {
    // the trunk has split: two or three old stems lean out from the base, each carrying its own crown
    var ns = age > 0.7 ? 3 : 2;
    for (var j = 0; j < ns; j++) {
      var ja = seed * 1.7 + j * 2.2 + 0.6, out = [Math.cos(ja), 0, Math.sin(ja)];
      var b0 = add(center, mul(out, tr0 * 0.55)), top2 = add(b0, add(mul(out, scale * (0.55 + 0.2 * j)), [0, scale * (0.9 + mature * 0.6) * (1 - 0.15 * j), 0]));
      var sp2 = (function (b0_, t2_, ja_) { return function (s) { var p = mixVec(b0_, t2_, s); p[0] += Math.sin(s * 4 + ja_) * scale * 0.08; p[2] += Math.cos(s * 3.5 + ja_) * scale * 0.08; return p; }; })(b0, top2, ja);
      var r2 = tr0 * (0.55 - 0.08 * j);
      stems.push(trunkTube(sp2, function (r2_, ja_) { return function (t, a) { return r2_ * (1 - t * 0.5) * flare(t, 0.5) * (1 + 0.3 * Math.sin(3 * a + t * 6 + ja_) + 0.15 * Math.sin(7 * a + ja_)); }; }(r2, ja), 10, 8, [1,0,0]));
      for (var q = 0; q < 2; q++) {
        var qa = ja + (q - 0.5) * 1.3, qd = norm([Math.cos(qa) * 0.8, 0.55, Math.sin(qa) * 0.8]);
        addBranch(sp2(0.8 + q * 0.12), qd, scale * (0.75 + mature * 0.55) * (0.9 - 0.1 * q), r2 * 0.42, maxDepth - 1, qa);
      }
    }
  }
  for (var i = 0; i < 4; i++) {
    var a = seed + i / 4 * Math.PI * 2 + Math.sin(i) * 0.28;
    var bt = 0.55 + i * 0.11, base = trunkPath(bt);
    var dir = norm([Math.cos(a) * (0.72 + 0.10 * i), 0.48 + 0.05 * Math.sin(a), Math.sin(a) * (0.72 + 0.08 * i)]);
    addBranch(base, dir, scale * (0.85 + mature * 0.7 + over * 0.45) * (0.86 + 0.12 * Math.sin(a)), Math.min(scale * (0.05 + mature * 0.035), trunkR(bt) * 0.62), maxDepth, a);
  }
  return { stem:combineMeshes(stems), leaves:combineMeshes(leaves), fruit:combineMeshes(fruit) };
};

// Jiddo's olive, the rumi: built on its own at much higher detail. A huge fluted bole that splits into
// several stems braided round each other, sinews spiralling up them, burls, buttress roots gripping the
// terrace, elbowed limbs forking five deep, and the crown made of real twigs with olive leaves in opposite pairs.
// P.hero = detail (1 desktop, ~0.55 phone).
function refFrame(path, refFn) {
  return function (t) {
    var e = 0.02, tg = norm(sub(path(clamp(t + e, 0, 1)), path(clamp(t - e, 0, 1))));
    var sd = cross(tg, refFn(t)); if (dot(sd, sd) < 1e-5) sd = cross(tg, [0, 0, 1]); sd = norm(sd);
    return { tangent:tg, side:sd, inward:norm(cross(tg, sd)) };
  };
}
G.rumi = function (P, g) {
  var D = clamp(P.hero || 1, 0.3, 1.5);
  g = clamp(g, 0.05, 4.4);
  var s = P.s, C = [P.x, P.y, P.z], R = rng((P.seedInt || 1) * 7 + 11), seed = P.seed * 5.0 + 1.3;
  var over = smooth((g - 1.0) / 1.8), mature = smooth(g / 1.5);
  var stems = [], leaves = [], fruit = [];
  NARROW = 2;
  function sd(n) { return Math.max(3, Math.round(n * D)); }
  var tr0 = s * 0.50;
  function bumps(n, tLo, tHi, hMul) {
    var L = []; for (var i = 0; i < n; i++) L.push({ t:tLo + R() * (tHi - tLo), a:R() * 6.283, h:(0.10 + R() * 0.16) * hMul, l:0.04 + R() * 0.07, w:0.25 + R() * 0.35 });
    return function (t, a) { var v = 0; for (var k = 0; k < L.length; k++) { var b = L[k], da = Math.atan2(Math.sin(a - b.a), Math.cos(a - b.a)), dt = t - b.t; v += b.h * Math.exp(-da * da / (b.w * b.w) - dt * dt / (b.l * b.l)); } return v; };
  }
  // ---- the stems: 3 to 5, rising out of one bole and twisting round each other ----
  var nS = 4 + (R() < 0.4 ? 1 : 0), TW = 0.75 + R() * 0.35, stemInfo = [];
  for (var i = 0; i < nS; i++) {
    (function (i) {
      var a0 = seed + i / nS * 6.283 + (R() - 0.5) * 0.5, h = s * (1.65 + R() * 0.6) * (0.7 + 0.3 * mature), lean = 0.55 + R() * 0.75;
      var r0 = tr0 * (0.42 + R() * 0.14), ph = R() * 6.283, burl = bumps(5 + Math.round(R() * 4), 0.06, 0.9, r0 * 1.6);
      var bow = 0.35 + R() * 0.55, shell = R() < 0.45 ? 0.62 : 0.30;
      function th(t) { return a0 + TW * t; }
      function path(t) {
        var rr = tr0 * 0.40 * (1 + bow * Math.sin(Math.PI * clamp(t / 0.7, 0, 1)) - 0.3 * smooth((t - 0.55) / 0.3)) + s * lean * t * t * 0.5, q = th(t);
        return [C[0] + Math.cos(q) * rr + Math.sin(t * 5.1 + ph) * s * 0.035, C[1] + h * t, C[2] + Math.sin(q) * rr + Math.cos(t * 4.3 + ph) * s * 0.035];
      }
      function ref(t) { var q = th(t); return [Math.cos(q), 0, Math.sin(q)]; }
      function rad(t, a) {
        var sin = Math.max(0, Math.sin(a)), tw = t * 4.0;
        var rope = Math.sqrt(Math.abs(Math.sin(2.5 * a + tw * 1.4 + ph))), rope2 = Math.sqrt(Math.abs(Math.sin(4.5 * a - tw * 0.8 + 2 * ph)));
        var flute = (0.66 + 0.30 * rope + 0.10 * rope2) * (1 + 0.10 * Math.sin(2 * a + tw + ph));
        return r0 * (1 - 0.38 * t) * flute * (1 - shell * sin * sin) + burl(t, a);
      }
      stems.push(makeTube(path, null, sd(40), sd(46), refFrame(path, ref), rad));
      stemInfo.push({ path:path, th:th, r0:r0, h:h, ph:ph });
    })(i);
  }
  // ---- the bole: one massive fluted foot, lobed toward each stem, sunk into the soil ----
  var boleBurl = bumps(7, 0.05, 0.9, tr0 * 0.8), bH = s * 0.40;
  function bolePath(t) { return [C[0] + Math.sin(t * 3 + seed) * s * 0.03, C[1] - s * 0.18 + bH * t, C[2] + Math.cos(t * 2.6 + seed) * s * 0.03]; }
  stems.push(makeTube(bolePath, null, sd(64), sd(30), refFrame(bolePath, function () { return [1, 0, 0]; }), function (t, a) {
    var d = [-Math.sin(a), 0, -Math.cos(a)], lob = 0;
    for (var k = 0; k < stemInfo.length; k++) { var q = stemInfo[k].th(t * 0.6), c = d[0] * Math.cos(q) + d[2] * Math.sin(q); lob = Math.max(lob, Math.exp(-(1 - c) * 3.2)); }
    var flute = 0.82 + 0.20 * Math.sqrt(Math.abs(Math.sin(3.5 * a + t * 3 + seed))) + 0.04 * Math.sin(9 * a - t * 8);
    // the rope ridges fade out toward the soil, so the foot swells smoothly into the roots instead of flaring into fins
    flute = 1 + (flute - 1) * (0.25 + 0.75 * smooth(t / 0.35));
    return tr0 * (0.66 + 0.55 * lob) * (1 - 0.30 * smooth(t)) * (1 + 0.35 * Math.pow(1 - smooth(t / 0.3), 2)) * flute + boleBurl(t, a);
  }));
  // ---- buttress roots gripping the terrace ----
  var nR = Math.round(9 * Math.min(1, D + 0.2));
  for (i = 0; i < nR; i++) {
    (function (i) {
      var a = seed * 0.7 + i / nR * 6.283 + (R() - 0.5) * 0.4, out = [Math.cos(a), 0, Math.sin(a)], len = s * (0.45 + R() * 0.55), rr = tr0 * (0.24 + R() * 0.12), wob = R() * 6.283;
      var perp = [-out[2], 0, out[0]];
      function rp(t) {
        var p = add(C, add(mul(out, tr0 * 0.55 + len * t), mul(perp, Math.sin(t * 4.2 + wob) * s * 0.06)));
        p[1] += s * 0.16 * (1 - t) * (1 - t) + s * 0.04 * Math.sin(t * Math.PI) - s * 0.05 - s * 0.22 * t * t; return p;
      }
      stems.push(makeTube(rp, null, sd(14), sd(16), refFrame(rp, function () { return [0, 1, 0]; }), function (t, an) {
        return rr * (1 - 0.75 * t) * (1 + 0.12 * Math.sin(3 * an + t * 7 + wob));
      }));
    })(i);
  }
  // ---- limbs: elbowed, forking, with twigs of opposite leaves at the ends ----
  var ls = Math.min(s * (0.17 + 0.09 * mature), 0.20 + 0.06 * mature) * 0.46 * (P.leafS || 1);
  function twig(p0, dir, len, w) {
    var f0 = faceLeaf(dir, [1, 0, 0]), perp = f0.w;
    function tp(t) { var q = add(p0, mul(dir, len * t)); q[1] -= len * 0.12 * t * t; return q; }
    var pairs = 3 + Math.floor(R() * 3 * D + 0.5);
    for (var k = 0; k < pairs; k++) {
      var u = 0.25 + 0.75 * k / pairs, at = tp(u);
      for (var sgn = -1; sgn <= 1; sgn += 2) {
        var ax = norm(add(add(mul(dir, 0.80), mul(perp, sgn * (0.45 + R() * 0.2))), [0, 0.10 + 0.12 * (R() - 0.5), 0]));
        var f = faceLeaf(ax, perp), sz = ls * (0.80 + 0.35 * R()) * (0.75 + 0.25 * u);
        leaves.push(createTreeLeafMesh(at, ax, f.w, f.n, sz * 1.6, sz * 0.24, k * 2 + sgn + seed, mature));
      }
    }
    var tipAx = norm(add(dir, [0, 0.05, 0])), ft = faceLeaf(tipAx, perp);
    leaves.push(createTreeLeafMesh(tp(1), tipAx, ft.w, ft.n, ls * 1.3, ls * 0.25, seed + len, mature));
    if (over > 0.25 && R() < 0.24) {
      var fp = add(tp(0.4 + R() * 0.5), [0, -0.04, 0]), n = R() < 0.6 ? 1 : 2;
      var kL = LOD; LOD = 1;
      for (k = 0; k < n; k++) fruit.push(createOrb(add(fp, [(R() - 0.5) * 0.08, -k * 0.03, (R() - 0.5) * 0.08]), 0.020 + over * 0.004, 1.3));
      LOD = kL;
    }
  }
  function branch(start, dir, len, w, depth, ph) {
    dir = norm(dir);
    var side = norm(cross([0, 1, 0], dir)); if (dot(side, side) < 0.1) side = [Math.sin(ph), 0, Math.cos(ph)];
    var lift = norm(cross(dir, side)); if (lift[1] < 0) lift = mul(lift, -1);
    var e1 = 0.25 + R() * 0.3, e2 = 0.6 + R() * 0.25, k1 = (R() - 0.5) * 0.22, k2 = (R() - 0.5) * 0.2, droop = depth <= 1 ? 0.15 : depth === 2 ? 0.06 : 0.02;
    function path(t) {
      var p = add(start, mul(dir, len * t));
      var bend = k1 * smooth((t - e1) / 0.12) * (t - e1) + k2 * smooth((t - e2) / 0.1) * (t - e2);
      p = add(p, mul(side, (Math.sin(t * Math.PI + ph) * 0.06 + Math.sin(t * 6.3 + ph * 2) * 0.03 * t + bend) * len));
      return add(p, mul(lift, (Math.sin(t * Math.PI * 0.7) * 0.06 - droop * t * t + Math.sin(t * 4.7 + ph) * 0.02) * len));
    }
    function rw(t) { return w * (1 - 0.70 * t) * (1 + 0.14 * (1 - smooth(t / 0.1))); }
    var sides = depth >= 4 ? 20 : depth === 3 ? 14 : depth === 2 ? 9 : depth === 1 ? 6 : 4;
    if (depth >= 2) stems.push(trunkTube(path, function (t, a) { return rw(t) * (1 + 0.10 * Math.sin(5 * a + t * 7 + ph) + 0.05 * Math.sin(9 * a - t * 5)); }, sd(sides), sd(6 + depth * 3), side));
    else stems.push(tube(path, rw, Math.max(3, sd(sides)), Math.max(3, sd(5)), side));
    if (depth <= 1) {
      var u0 = 0.45 + R() * 0.3, sg0 = R() < 0.5 ? 1 : -1;
      twig(path(u0), norm(add(add(mul(dir, 0.6), mul(side, sg0 * 0.6)), [0, 0.2, 0])), s * (0.18 + R() * 0.1), rw(u0) * 0.45);
      if (depth === 0) {
        var nf = Math.max(2, Math.round(4.2 * D)), tip = path(1), spin = R() * 6.283;
        for (var k = 0; k < nf; k++) {
          var fa = spin + k / nf * 6.283, cone = 0.55 + R() * 0.35;
          var td = norm(add(add(mul(dir, 1.0), mul(side, Math.cos(fa) * cone)), add(mul(lift, Math.sin(fa) * cone), [0, 0.15, 0])));
          twig(add(tip, mul(dir, -len * 0.05 * k / nf)), td, s * (0.13 + R() * 0.10), rw(1) * 0.55);
        }
      } else twig(path(1), norm(add(dir, [0, 0.1, 0])), s * 0.22, rw(1) * 0.6);
    }
    if (depth <= 0) return;
    var nc = depth >= 2 && R() < 0.45 ? 3 : 2;
    for (var c = 0; c < nc; c++) {
      var lead = c === 0, sc = lead ? 0.88 + R() * 0.1 : clamp(0.30 + 0.55 * c / nc + (R() - 0.5) * 0.15, 0.25, 0.85), sgn2 = (c + (ph > 3 ? 1 : 0)) % 2 ? 1 : -1;
      var cd = lead ? add(add(mul(dir, 0.9), mul(side, (R() - 0.5) * 0.4)), [0, (R() - 0.6) * 0.3, 0])
                    : add(add(mul(dir, 0.35), mul(side, sgn2 * (0.75 + R() * 0.45))), [0, 0.10 + (R() - 0.5) * 0.4, 0]);
      var cl = len * (lead ? 0.66 + R() * 0.16 : 0.48 + R() * 0.24);
      if (!lead && depth <= 2 && R() < 0.22) continue;   // gaps: a crown you can see into
      branch(path(sc), cd, cl, rw(sc) * (lead ? 0.9 : 0.72), depth - 1, ph + 1.3 + c * 1.9);
    }
    // olives throw up straight leafy water shoots from old wood
    if (depth >= 3 && D >= 0.8) for (var w2 = 0; w2 < 2; w2++) {
      var ws = 0.2 + R() * 0.5;
      branch(path(ws), add(mul(lift, 1), mul(side, (R() - 0.5) * 0.6)), s * (0.28 + R() * 0.15), rw(ws) * 0.18, 0, ph + w2 * 2.7);
    }
  }
  var depthMax = g > 2.2 ? 5 : g > 1.0 ? 4 : 3, budget = 0;
  stemInfo.forEach(function (st, si) {
    var nl = 2 + (R() < 0.6 ? 1 : 0);
    for (var k = 0; k < nl; k++) {
      var t = 0.72 + 0.28 * k / Math.max(1, nl - 1) * (0.8 + R() * 0.2), q = st.th(t) + (k - (nl - 1) / 2) * 0.9 + (R() - 0.5) * 0.4;
      var dir = [Math.cos(q) * (0.75 + R() * 0.2), 0.38 + R() * 0.5, Math.sin(q) * (0.75 + R() * 0.2)];
      branch(st.path(t), dir, s * (1.15 + R() * 0.6) * (0.6 + 0.4 * mature), st.r0 * (1 - 0.40 * t) * 0.62, depthMax - (k === nl - 1 ? 0 : 1), q + si);
    }
  });
  NARROW = 0;
  var lm = combineMeshes(leaves), lp = lm.positions, ln = lm.normals, cx = 0, cy = 0, cz = 0, nv = lp.length / 3;
  for (var v = 0; v < lp.length; v += 3) { cx += lp[v]; cy += lp[v + 1]; cz += lp[v + 2]; }
  cx /= nv || 1; cy /= nv || 1; cz /= nv || 1; cy -= s * 0.3;
  for (v = 0; v < lp.length; v += 3) {
    var fn = norm([lp[v] - cx, (lp[v + 1] - cy) * 1.4, lp[v + 2] - cz]);
    var nn = norm([ln[v] * 0.4 + fn[0] * 0.6, ln[v + 1] * 0.4 + fn[1] * 0.6, ln[v + 2] * 0.4 + fn[2] * 0.6]);
    ln[v] = nn[0]; ln[v + 1] = nn[1]; ln[v + 2] = nn[2];
  }
  return { stem:combineMeshes(stems), leaves:lm, fruit:combineMeshes(fruit) };
};

// Sabr — prickly pear pads stacked on pads, red-orange fruit along the rims.
G.sabr = function (P, g) {
  g = clamp(g, 0.04, 3.0);
  var scale = P.s, center = [P.x, P.y, P.z], over = smooth((g - 1.0) / 1.2);
  var pads = new MeshBuilder(), fruit = [], spines = new MeshBuilder();
  function addPad(anchor, facing, h, w, rs, maturity, tilt) {
    var side = norm(cross([0,1,0], facing));
    var up = norm(add([0,1,0], mul(side, tilt)));
    var normal = norm(cross(side, up)); if (dot(normal, facing) < 0) normal = mul(normal, -1);
    var rings = 4, cols = 6, ids = [];
    for (var r = 0; r <= rings; r++) {
      ids[r] = []; var v = -1 + r / rings * 2;
      for (var c = 0; c <= cols; c++) {
        var u = -1 + c / cols * 2;
        // oval paddle: narrow at the joint, widest just above the middle
        var vv = v * 0.96 - 0.08;
        var round = Math.sqrt(Math.max(0.02, 1 - vv * vv));
        var p = add(anchor, add(mul(side, u * w * 0.62 * round * (1 + 0.1 * Math.sin(rs + r))), mul(up, v * h * 0.5)));
        p = add(p, mul(normal, Math.sqrt(Math.max(0, 1 - u * u)) * round * w * 0.10));
        ids[r][c] = pads.add(p, [(u + 1) * 0.5, (v + 1) * 0.5]);
      }
    }
    for (r = 0; r < rings; r++) for (c = 0; c < cols; c++) pads.quad(ids[r][c], ids[r][c + 1], ids[r + 1][c + 1], ids[r + 1][c]);
    // back face so pads read from every side
    for (r = 0; r <= rings; r++) for (c = 0; c <= cols; c++) {}
    for (var k = 0; k < 7; k++) {
      var su = Math.sin(k * 2.1 + rs) * 0.55, sv = Math.cos(k * 1.7 + rs) * 0.55;
      var sp = add(anchor, add(mul(side, su * w * 0.68), mul(up, sv * h * 0.5)));
      addRotBox(spines, sp[0], sp[1], sp[2], scale * 0.018, scale * 0.018, scale * 0.018, rs + k, k);
    }
    return { top:add(anchor, mul(up, h * 0.5)), side:side, normal:normal, up:up };
  }
  var tiers = g < 0.6 ? 1 : g < 1.3 ? 2 : 3;
  var seed = P.seed * 1.7;
  // pads sit on the rims of older pads, each one swung round and leaning outward
  var frontier = [];
  var ground = g < 0.6 ? 1 : 2;
  for (var gp = 0; gp < ground; gp++) {
    var ga = seed + gp * 1.9;
    frontier.push({ p:add(center, [Math.cos(ga) * scale * 0.12 * gp, scale * 0.30, Math.sin(ga) * scale * 0.12 * gp]), facing:[Math.cos(ga),0,Math.sin(ga)], size:1, tilt:(gp ? 0.35 : -0.1) });
  }
  for (var t = 0; t < tiers; t++) {
    var next = [];
    for (var f = 0; f < frontier.length; f++) {
      var node = frontier[f];
      var m = clamp((g - t * 0.45) / 1.0, 0.25, 1.0);
      var h = scale * (0.60 + 0.30 * m) * node.size, w = scale * (0.42 + 0.16 * m) * node.size;
      var pad = addPad(node.p, node.facing, h, w, seed + t * 3 + f, m, node.tilt);
      if (t < tiers - 1) {
        var kids = t === 0 ? 2 : (f % 2 ? 1 : 2);
        for (var k = 0; k < kids; k++) {
          var off = kids === 1 ? 0.2 : (k ? 0.55 : -0.55);
          var fa = Math.atan2(node.facing[2], node.facing[0]) + (k ? 1 : -1) * (0.9 + 0.4 * Math.sin(seed + k + f));
          var at = add(pad.top, add(mul(pad.side, off * w * 0.75), [0, h * 0.34, 0]));
          next.push({ p:at, facing:[Math.cos(fa),0,Math.sin(fa)], size:node.size * 0.84, tilt:off * 0.9 + node.tilt * 0.3 });
        }
      } else if (over > 0.05 || g > 1.2) {
        var nf = 2 + Math.floor(over * 2);
        var mid = sub(pad.top, mul(pad.up, h * 0.5));
        for (k = 0; k < nf; k++) {
          var th = (k / Math.max(1, nf - 1) - 0.5) * 1.6;
          var rim = add(mid, add(mul(pad.up, h * 0.47 * Math.cos(th)), mul(pad.side, w * 0.55 * Math.sin(th))));
          fruit.push(createOrb(add(rim, mul(add(pad.up, mul(pad.side, Math.sin(th))), scale * 0.04)), scale * 0.06, 1.3));
        }
      }
    }
    frontier = next;
  }
  return { stem:spines.finish(), leaves:pads.finish(), fruit:combineMeshes(fruit) };
};

// Small fruit trees — Houseplant Simulator's recursive forking tree, with per-species leaves and fruit.
// o = { reach, leafLen, leafWide, fruitR, fruitSquash, fruitEvery, pods, cones, blossom, depthMax, narrow }
G.tree = function (P, g, o) {
  g = clamp(g, 0.05, 4.6);
  var scale = P.s, base = [P.x, P.y, P.z];
  var stems = [], leaves = [], fruit = [], flowers = [];
  var over = smooth((g - 1.0) / 1.0), huge = smooth((g - 2.0) / 2.5);
  var reach = o.reach || 1;
  var height = scale * (1.2 + 1.9 * smooth(g / 1.9) * reach + 0.8 * over * reach + 0.6 * huge * reach);
  function addLeaf(point, dir, side, seed, maturity) {
    var axis = norm(add(add(dir, [0,0.06,0]), mul(SUN_DIR, 0.18)));
    var f = faceLeaf(axis, side);
    var size = scale * (0.18 + 0.15 * maturity) * (0.78 + Math.pow(0.5 + 0.5 * Math.sin(seed * 2.4), 2.0) * 0.40) * (P.leafS || 1);
    leaves.push(createTreeLeafMesh(point, axis, f.w, f.n, size * (o.leafLen || 1.36), size * (o.leafWide || 0.54), seed, maturity));
  }
  function addFruit(point, side, seed, maturity) {
    if (g < 1.0 || maturity < 0.40) return;
    var chance = Math.sin(seed * 5.37 + P.seed * 2.0);
    if (chance < (o.fruitEvery == null ? 0.0 : o.fruitEvery)) return;
    var at = add(point, [0, -scale * 0.06, 0]);
    if (o.pods) {
      for (var k = 0; k < 2; k++) {
        var s0 = add(at, mul(side, (k - 0.5) * scale * 0.06));
        var s1 = add(s0, [Math.sin(seed + k) * scale * 0.05, -scale * 0.30, Math.cos(seed + k) * scale * 0.05]);
        fruit.push(tube(function(a,b){ return function(s){ var p = mixVec(a,b,s); p[0] += Math.sin(s * Math.PI) * scale * 0.04; return p; }; }(s0,s1), function(s){ return scale * 0.026 * (0.6 + Math.sin(s * Math.PI) * 0.5); }, 4, 4, side));
      }
      return;
    }
    if (o.cones) {
      // upright sumac cone: stacked shrinking rings of berries
      for (var r = 0; r < 5; r++) {
        var rr = scale * 0.07 * (1 - r / 6), y = scale * (0.05 + r * 0.06);
        for (var q = 0; q < 5; q++) {
          var qa = q / 5 * Math.PI * 2 + r;
          fruit.push(createOrb(add(point, [Math.cos(qa) * rr, y, Math.sin(qa) * rr]), scale * 0.028, 1));
        }
      }
      return;
    }
    fruit.push(createOrb(at, scale * (o.fruitR || 0.07) * (0.86 + 0.22 * Math.sin(seed * 1.7)), o.fruitSquash || 1));
    if (o.crown) fruit.push(createOrb(add(at, [0, scale * (o.fruitR || 0.07) * 0.95, 0]), scale * 0.022, 1.2));
  }
  function addBlossom(point, seed) {
    if (!o.blossom) return;
    for (var k = 0; k < 2; k++) {
      var c = add(point, [Math.sin(seed + k * 2) * scale * 0.09, scale * 0.02 + k * scale * 0.05, Math.cos(seed + k * 2) * scale * 0.09]);
      for (var p = 0; p < 5; p++) {
        var pa = p / 5 * Math.PI * 2 + seed;
        var ax = norm([Math.cos(pa), 0.45, Math.sin(pa)]);
        var f = faceLeaf(ax, [1,0,0]);
        flowers.push(createTreeLeafMesh(c, ax, f.w, f.n, scale * 0.105, scale * 0.08, pa, 1));
      }
    }
  }
  function addBranch(start, dir, depth, length, width, seed, maturity) {
    if (maturity <= 0.03 || length < scale * 0.10) return;
    dir = norm(dir);
    var side = norm(cross([0,1,0], dir)); if (dot(side, side) < 0.08) side = norm([Math.cos(seed),0,Math.sin(seed)]);
    var bend = norm(cross(dir, side)); if (bend[1] < 0) bend = mul(bend, -1);
    var sideAmp = length * (0.055 + over * 0.025) * Math.sin(seed * 1.91), bendAmp = length * (0.040 + over * 0.016);
    function path(s) { return add(add(add(start, mul(dir, length * s)), mul(side, Math.sin(s * Math.PI) * sideAmp)), mul(bend, Math.sin(s * Math.PI * 0.82) * bendAmp)); }
    function rad(s) { return width * (1.08 - 0.85 * s); }
    if (start === base) {
      var lob = o.lobes == null ? 0.07 : o.lobes;
      stems.push(trunkTube(path, function (t, a) { return rad(t) * flare(t, 0.55) * (1 + lob * Math.sin(3 * a + t * 3 + seed) + lob * 0.5 * Math.sin(5 * a + seed)); }, 12, Math.max(6, 4 + depth * 2), side));
      if (g > 1.4 && !o.noRoots) addRoots(stems, base, width * 1.1, 5, scale * 0.35, seed);
    } else stems.push(tube(path, function(s){ return rad(s) * (1 + 0.14 * (1 - smooth(s / 0.08))); }, depth > 2 ? 7 : depth > 1 ? 5 : 4, Math.max(3, 3 + depth), side));
    if (depth <= 2) {
      // leaves whorl all the way along the outer twigs so the crown reads as one rounded mass
      var n = Math.floor((depth <= 1 ? 9 : 5) * (o.leafMul || 1) * P.full);
      for (var li = 0; li < n; li++) {
        var sl = 0.30 + 0.70 * li / Math.max(1, n - 1);
        var lp = path(sl), spin = seed * 3.1 + li * 2.39;
        var ld = norm(add(add(mul(dir, 0.45), mul(side, Math.cos(spin))), mul(bend, Math.sin(spin) * 0.9)));
        addLeaf(lp, ld, side, seed + li * 1.7, maturity);
        if (li % 3 === 1) addFruit(add(lp, mul(ld, scale * 0.24)), side, seed + li * 3.2, maturity);
        if (o.blossom && li % 2 === 0) addBlossom(add(lp, mul(ld, scale * 0.12)), seed + li * 1.9);   // almond blossom crowds the bare twigs
      }
      addLeaf(path(1.0), dir, side, seed + 8.0, maturity);
      if (depth <= 1) addBlossom(path(1.0), seed);
    }
    if (depth <= 0 || maturity < 0.20) return;
    var sF = 0.47 + 0.08 * Math.sin(seed), fork = path(sF), turn = 0.52 + 0.20 * Math.sin(seed * 1.7), rF = rad(sF);
    // two children share the parent's girth at the fork (roughly the area rule), so joints read as one piece of wood
    addBranch(fork, norm(add(add(mul(dir, 0.46), mul(side, turn * 1.12)), [0,0.18,0])), depth - 1, length * 0.62, rF * 0.74, seed + 1.3, maturity * 0.9);
    addBranch(fork, norm(add(add(mul(dir, 0.43), mul(side, -turn * 1.02)), [0,0.13,0])), depth - 1, length * 0.57, rF * 0.68, seed + 2.7, maturity * 0.86);
    if (depth > 1 && g > 1.6) addBranch(path(0.70), norm(add(add(mul(dir, 0.34), mul(bend, 0.58)), [0,0.10,0])), depth - 2, length * 0.48, rad(0.70) * 0.62, seed + 4.4, maturity * 0.8);
  }
  var depth = Math.min(o.depthMax || 4, g > 2.6 ? 4 : g > 1.2 ? 3 : 2);
  addBranch(base, [0,1,0], depth, height * 0.62, scale * (0.10 + over * 0.05 + huge * 0.03), P.seed * 3.0, smooth(g / 1.55));
  return { stem:combineMeshes(stems), leaves:combineMeshes(leaves), fruit:combineMeshes(fruit), flowers:combineMeshes(flowers) };
};

// Mediterranean cypress (Cupressus sempervirens, سرو): a narrow flame, but made of hundreds of short branches
// that climb steeply round a single straight trunk, each ending in dense sprays of tiny scale leaves.
// The outline is ragged and uneven, with gaps where the wood and the round grey cones show through.
G.cypress = function (P, h) {
  var r = rng(P.seedInt || 7), stems = [], leaves = [], cones = [];
  var W = h * (P.w || 0.11), full = P.full || 1;
  var lean = [(r() - 0.5) * 0.04, (r() - 0.5) * 0.04], kink = r() * 6.28;
  // widest about a fifth of the way up, drawn to a point; a few columns are fuller at the shoulder
  function env(t) { return W * Math.pow(Math.max(0, 1 - Math.pow(t, 1.5)), 0.75) * Math.min(1, 0.62 + t * 3.0) * (1 + 0.12 * Math.sin(t * 9 + kink)); }
  function trunkAt(t) { return [P.x + lean[0] * t * h + Math.sin(t * 6 + kink) * 0.02 * h * t, P.y + t * h * 1.02, P.z + lean[1] * t * h + Math.cos(t * 5 + kink) * 0.02 * h * t]; }
  stems.push(trunkTube(trunkAt, function (t, a) { return h * 0.018 * (1 - t * 0.88) * flare(t, 0.7) * (1 + 0.09 * Math.sin(5 * a + t * 9) + 0.04 * Math.sin(11 * a)); }, 9, 12, [1,0,0]));
  // light build: fewer branches with bigger sprays of 6-vertex leaves, then 'foliage normals' so the whole column
  // shades as one soft rounded flame and the lower detail doesn't read (about a tenth of the old vertex count)
  var nb = Math.round(h * 20 * full), GA = 2.39996, keepLOD = LOD;
  for (var i = 0; i < nb; i++) {
    var t = 0.025 + 0.955 * Math.pow((i + r() * 0.6) / nb, 0.92), a = i * GA + (r() - 0.5) * 0.7;
    if (r() < 0.09) continue;                                                     // a gap in the column
    var o = trunkAt(t), reach = env(t) * (0.6 + r() * 0.55), rise = 1.7 + r() * 0.6 + t * 0.8;
    var dir = norm([Math.cos(a), rise, Math.sin(a)]), hz = Math.hypot(dir[0], dir[2]) || 0.3, len = reach / hz;
    var side = norm([-Math.sin(a), 0, Math.cos(a)]);
    var end = add(o, mul(dir, len)), bw = h * 0.007 * (1.1 - t * 0.6);
    LOD = 1;
    if (t < 0.85) stems.push(tube(function (o_, d_, l_) { return function (s) { return add(add(o_, mul(d_, l_ * s)), [0, -Math.sin(s * Math.PI) * l_ * 0.05, 0]); }; }(o, dir, len), function (s) { return bw * (1 - s * 0.7); }, 4, 2, side));
    // sprays of scale leaves: thick at the end of the branch, a few further in so the column isn't hollow
    LOD = 2;
    var ns = 3 + Math.floor(r() * 2);
    for (var k = 0; k < ns; k++) {
      var s0 = k === 0 ? 1.0 : 0.35 + r() * 0.6, at = add(o, mul(dir, len * s0));
      var sl = h * 0.048 * 1.35 * (0.75 + r() * 0.5) * (1.05 - t * 0.35);
      for (var q = 0; q < 3; q++) {
        var sp = (q - 1) * 0.55 + (r() - 0.5) * 0.4;
        var ax = norm(add(add(mul(dir, 1.0), mul(side, sp)), [Math.cos(a) * 0.25, 0.15, Math.sin(a) * 0.25]));
        var f = faceLeaf(ax, side);
        leaves.push(createTreeLeafMesh(add(at, mul(side, sp * sl * 0.25)), ax, f.w, f.n, sl * (q === 1 ? 1.15 : 0.85), sl * 0.48, i * 3.1 + k * 1.7 + q, 0.75 + r() * 0.25));
      }
    }
    if (t > 0.18 && t < 0.8 && r() < 0.10) {
      var cp = add(o, mul(dir, len * (0.55 + r() * 0.3)));
      for (var c = 0; c < 1 + Math.floor(r() * 3); c++) cones.push(createOrb(add(cp, [(r() - 0.5) * h * 0.03, (r() - 0.5) * h * 0.02, (r() - 0.5) * h * 0.03]), h * (0.011 + r() * 0.004), 1));
    }
  }
  LOD = keepLOD;
  var lm = combineMeshes(leaves), lp = lm.positions, ln = lm.normals;
  for (var v = 0; v < lp.length; v += 3) {
    var tt = clamp((lp[v + 1] - P.y) / h, 0, 1), rx = lp[v] - P.x, rz = lp[v + 2] - P.z, rl = Math.hypot(rx, rz) || 1;
    var fn = norm([rx / rl, 0.18 + 0.55 * tt * tt, rz / rl]), nn = norm([ln[v] * 0.25 + fn[0] * 0.75, ln[v + 1] * 0.25 + fn[1] * 0.75, ln[v + 2] * 0.25 + fn[2] * 0.75]);
    ln[v] = nn[0]; ln[v + 1] = nn[1]; ln[v + 2] = nn[2];
  }
  return { stem:combineMeshes(stems), leaves:lm, cones:combineMeshes(cones) };
};

// Cedar of Lebanon (Cedrus libani, أرز): a massive trunk and tiers of long level limbs, each limb carrying
// flat plates of short blue-green needles, so an old tree looks like layered tables; young ones are pointed.
// Barrel-shaped cones stand upright along the tops of the branches.
G.cedar = function (P, g, o) {
  g = clamp(g, 0.1, 4);
  var r = rng((P.seedInt || 5) * 11 + 3), s = P.s, stems = [], leaves = [], cones = [], full = P.full || 1;
  var H = s * (1.6 + 1.5 * g), mature = smooth((g - 0.8) / 1.8), wob = r() * 6;
  if (o && o.bed) { H = Math.min(H, 6.2); mature = Math.min(mature, 0.45); }   // in a terrace bed it is a young tree, still pointed
  function trunkAt(t) { return [P.x + Math.sin(t * 3 + wob) * H * 0.02, P.y + H * t, P.z + Math.cos(t * 2.6 + wob) * H * 0.02]; }
  var R0 = s * (0.09 + 0.08 * g / 3) * (1 + 0.4 * mature);
  stems.push(trunkTube(trunkAt, function (t, a) { return R0 * (1 - t * 0.8) * flare(t, 0.7) * (1 + 0.06 * Math.sin(4 * a + t * 7) + 0.04 * Math.sin(9 * a + wob)); }, 11, 10, [1, 0, 0]));
  addRoots(stems, [P.x, P.y, P.z], R0 * 1.1, 5, s * 0.4, wob);
  function plate(at, dir, size, seed) {
    // a flat mat of short needles lying level: a few broad pads fanned out, drawn with a needle pattern and a ragged edge
    var dh = norm([dir[0], 0, dir[2]]), np = full > 0.3 ? 4 : 3, keep = LOD; LOD = 1;
    for (var i = 0; i < np; i++) {
      var a = (i - (np - 1) / 2) * 0.62 + Math.sin(seed + i) * 0.15, ca = Math.cos(a), sa = Math.sin(a);
      var ax = norm([dh[0] * ca - dh[2] * sa, 0.04 * Math.sin(seed * 3 + i), dh[0] * sa + dh[2] * ca]), w = norm(cross([0, 1, 0], ax)), n = norm(cross(ax, w)); if (n[1] < 0) n = mul(n, -1);
      var L = size * (1.8 + 0.5 * Math.sin(seed * 2 + i * 1.7));
      leaves.push(createTreeLeafMesh(add(at, [0, (i % 2) * size * 0.06, 0]), ax, w, n, L, L * 0.42, seed * 7 + i, 0.9));
    }
    LOD = keep;
  }
  // tiers of limbs, longest low down; an old cedar's top flattens out
  var tiers = Math.round(6 + 4 * mature), t0 = 0.20 - 0.06 * mature;
  for (var ti = 0; ti < tiers; ti++) {
    var t = t0 + (0.96 - t0) * ti / Math.max(1, tiers - 1), nl = 5 + Math.floor(r() * 3);
    var reach = H * (0.55 * Math.pow(1 - t, 0.75 - 0.35 * mature) + 0.08 + 0.18 * mature * (t > 0.75 ? 1 : 0)) * (o && o.bed ? 0.42 : 1);
    for (var li = 0; li < nl; li++) {
      if (r() < 0.12) continue;
      var a = li / nl * 6.283 + ti * 1.1 + wob, out = [Math.cos(a), 0, Math.sin(a)], o = trunkAt(t);
      var d = norm([out[0], 0.10 + 0.12 * r() + (1 - mature) * 0.25, out[2]]), len = reach * (0.75 + r() * 0.4);
      var side = norm([-out[2], 0, out[0]]);
      var path = (function (o_, d_, l_) { return function (u) { return add(add(o_, mul(d_, l_ * u)), [0, -Math.sin(u * Math.PI) * l_ * 0.04 + u * u * l_ * 0.05, 0]); }; })(o, d, len);
      stems.push(tube(path, function (rr) { return function (u) { return rr * (1 - u * 0.7); }; }(R0 * (0.55 - 0.3 * t)), 6, 3, side));
      // plates along the limb and on short side shoots
      var np = 4 + Math.floor(len / (s * 0.45));
      for (var k = 0; k < np; k++) {
        var u = 0.35 + 0.65 * (k + 0.5) / np, at = path(u), sd = (k % 2 ? 1 : -1);
        plate(add(at, mul(side, sd * len * 0.10)), norm(add(d, mul(side, sd * 0.6))), s * (0.40 + 0.14 * mature), a + k);
        if (k % 2 === 0) plate(add(at, [0, s * 0.10, 0]), norm(add(d, mul(side, -sd * 0.5))), s * 0.32, a + k + 0.5);
        if (mature > 0.4 && r() < 0.18) cones.push(createOrb(add(at, [0, s * 0.09, 0]), s * 0.05, 1.6));
      }
      plate(path(1), d, s * 0.42, a + 9);
    }
  }
  if (mature < 0.6) plate(trunkAt(1.0), [0, 1, 0], s * 0.4, wob);   // a young cedar still has a pointed top
  return { stem:combineMeshes(stems), leaves:combineMeshes(leaves), fruit:combineMeshes(cones) };
};

// Aleppo pine (Pinus halepensis, صنوبر حلبي): a crooked, often leaning grey trunk, bare low down,
// a few long limbs that climb and fork, and the needles held in soft bright tufts at the ends of the twigs,
// so the crown is open and clumpy with sky between the tufts. Cones on short stalks point back along the branch.
G.pine = function (P, g, o) {
  o = o || {};
  g = clamp(g, 0.1, 4);
  var r = rng((P.seedInt || 3) * 7 + 11), s = P.s, stems = [], leaves = [], cones = [], full = P.full || 1;
  var H = s * (1.3 + 1.25 * g), mature = smooth((g - 0.6) / 1.6);
  var la = r() * 6.283, lean = 0.06 + r() * 0.16, lx = Math.cos(la) * lean, lz = Math.sin(la) * lean, wob = r() * 6;
  function trunkAt(t) {
    // leans one way, then corrects a little toward the top, with a slight dog-leg
    return [P.x + lx * H * t * (1 - 0.45 * t) + Math.sin(t * 4 + wob) * H * 0.025, P.y + H * t, P.z + lz * H * t * (1 - 0.45 * t) + Math.cos(t * 3.3 + wob) * H * 0.025];
  }
  var R0 = s * (0.07 + 0.09 * g / 3);
  stems.push(trunkTube(trunkAt, function (t, a) { return R0 * (1 - t * 0.78) * flare(t, 0.55) * (1 + 0.07 * Math.sin(3 * a + t * 5 + wob) + 0.05 * Math.sin(7 * a)); }, 10, 9, [1, 0, 0]));
  addRoots(stems, [P.x, P.y, P.z], R0 * 1.0, 4, s * 0.35, wob);
  function tuft(tip, dir, size, seed) {
    // a pompom of long thin needles around the twig end, leaning forward, plus a few along the twig
    var side = norm(cross([0, 1, 0], dir)); if (dot(side, side) < 0.1) side = [1, 0, 0];
    var upv = norm(cross(dir, side)), n = Math.max(12, Math.round((30 + 12 * mature) * clamp(full / 0.45, 0.45, 1))), keepLOD = LOD;
    LOD = 2;   // a needle is a sliver: the lightest mesh is plenty
    for (var i = 0; i < n; i++) {
      var a = i * 2.39996 + seed, spread = 0.3 + 1.5 * ((i * 0.618 + seed) % 1);
      var ax = norm(add(mul(dir, 1.0), add(mul(side, Math.cos(a) * spread), mul(upv, Math.sin(a) * spread + 0.15))));
      var f = faceLeaf(ax, side), L = size * (0.75 + 0.5 * ((i * 0.37 + seed) % 1)), rot = i * 1.93 + seed * 3.1;
      // each needle turned its own way round its length, so a tuft reads round from every side, not as a flat frond
      var w2 = norm(add(mul(f.w, Math.cos(rot)), mul(f.n, Math.sin(rot)))), n2 = norm(cross(ax, w2)); if (n2[1] < 0) n2 = mul(n2, -1);
      leaves.push(createTreeLeafMesh(add(tip, mul(dir, -size * 0.3)), ax, w2, n2, L, L * 0.032, seed * 13 + i, 0.8 + 0.2 * ((i * 0.53) % 1)));
    }
    LOD = keepLOD;
  }
  function limb(start, dir, len, rad, depth, seed) {
    dir = norm(dir);
    var side = norm(cross([0, 1, 0], dir)); if (dot(side, side) < 0.1) side = [1, 0, 0];
    var bend = r() * 0.5 - 0.25;
    function path(t) { return add(add(start, mul(dir, len * t)), add(mul(side, (Math.sin(t * 3.4 + seed) * 0.13 + bend * t * 0.3) * len), [0, -Math.sin(t * Math.PI) * len * 0.08 + t * t * len * 0.12, 0])); }
    stems.push(tube(path, function (t) { return rad * (1 - 0.72 * t) * (1 + 0.15 * (1 - smooth(t / 0.1))); }, depth > 1 ? 6 : 4, depth > 1 ? 4 : 2, side));
    var tip = path(1), td = norm(sub(path(1), path(0.85)));
    if (depth <= 0) { tuft(tip, td, s * 0.36, seed); if (full > 0.3) tuft(path(0.55), td, s * 0.28, seed + 0.4); return; }
    // side shoots carry tufts all the way along, the end forks
    var nk = 2 + Math.floor(r() * 2);
    for (var k = 0; k < nk; k++) {
      var t = 0.35 + 0.55 * (k + r() * 0.5) / nk, p = path(t), sa = seed + k * 2.1 + r();
      var cd = norm(add(add(mul(dir, 0.55), mul(side, Math.cos(sa) * 0.9)), [0, 0.22 + Math.sin(sa) * 0.25, 0]));
      limb(p, cd, len * (0.42 + r() * 0.2), rad * 0.42, depth - 1, sa);
    }
    limb(tip, norm(add(dir, [0, 0.25, 0])), len * 0.42, rad * 0.32, depth - 1, seed + 0.7);
    if (depth === 1 && mature > 0.3 && r() < 0.55) {
      // two or three cones on short stalks, angled back toward the trunk
      var cp = path(0.55), back = mul(dir, -1);
      for (var c = 0; c < 1 + Math.floor(r() * 2.5); c++) cones.push(createOrb(add(cp, add(mul(back, s * 0.05), [(r() - 0.5) * s * 0.06, -s * 0.05, (r() - 0.5) * s * 0.06])), s * 0.03, 1.8));
    }
  }
  // limbs only on the upper part of the trunk: the lower ones die and drop as the crown climbs
  var umb = !!o.umbrella;   // stone pine: the limbs all start high and fan out into a flat-topped umbrella
  var nl = Math.round((umb ? 6 : 4) + 3 * mature + r() * 2), t0 = umb ? 0.62 + 0.06 * mature : 0.36 + 0.14 * mature;
  for (var i = 0; i < nl; i++) {
    var t = t0 + (0.97 - t0) * Math.pow(i / Math.max(1, nl - 1), 0.85), a = i * 2.39996 + wob;
    var out = [Math.cos(a), 0, Math.sin(a)], up_ = umb ? 0.75 + r() * 0.35 - (t - t0) * 1.2 : 0.30 + t * 0.7 + r() * 0.3;
    var d = norm([out[0] + lx * 1.5, up_, out[2] + lz * 1.5]);
    var len = H * (umb ? 0.42 + r() * 0.12 - (t - t0) * 0.5 : 0.26 + 0.2 * (1 - t) + r() * 0.1) * (0.8 + 0.4 * mature);
    limb(trunkAt(t), d, len, R0 * (0.62 - 0.35 * t), t > 0.85 ? 1 : 2, a);
  }
  tuft(trunkAt(1.0), [lx, 1, lz], s * 0.32, wob);    // the leader
  return { stem:combineMeshes(stems), leaves:combineMeshes(leaves), fruit:combineMeshes(cones) };
};

// Fig — the remix's ficus/fig grammar: one leaning stem, broad three-lobed leaves, small pear figs.
var FIG_PTS = [[-0.20,-0.10],[-0.62,0.10],[-0.70,0.34],[-0.40,0.36],[-0.52,0.64],[-0.24,0.62],[-0.12,0.92],[0.00,1.00],[0.12,0.92],[0.24,0.62],[0.52,0.64],[0.40,0.36],[0.70,0.34],[0.62,0.10],[0.20,-0.10]];
G.fig = function (P, g) {
  g = clamp(g, 0.05, 4.2);
  var scale = P.s, base = [P.x, P.y, P.z], stems = [], leaves = [], fruit = [];
  var over = smooth((g - 1.0) / 1.7), seed = P.seed;
  var trunks = g > 1.2 ? 3 : g > 0.6 ? 2 : 1;
  for (var t = 0; t < trunks; t++) {
    var ta = seed + t * 2.1;
    var lean = [Math.cos(ta) * 0.35 * (t ? 1 : 0.3), 1, Math.sin(ta) * 0.35 * (t ? 1 : 0.3)];
    var height = scale * (1.0 + smooth(g / 1.4) * 1.5 + over * 0.7) * (t ? 0.8 : 1);
    var trunkPath = function(l, h, ph) { return function(s) {
      var p = add(base, mul(norm(l), h * s));
      p[0] += Math.sin(s * Math.PI * 1.15 + ph) * scale * 0.10; p[2] += Math.cos(s * Math.PI * 1.05 + ph * 1.7) * scale * 0.08; return p; }; }(lean, height, ta);
    stems.push(trunkTube(trunkPath, function (s, a) { return scale * (0.075 + over * 0.04) * (1.0 - s * 0.55) * flare(s, t ? 0.3 : 0.6) * (1 + 0.06 * Math.sin(2 * a + ta)); }, 10, 9, [1,0,0]));
    var count = Math.max(4, Math.min(14, Math.floor((4 + smooth(g / 1.2) * 7 + over * 3) * P.full)));
    for (var i = 0; i < count; i++) {
      var rank = i / Math.max(1, count - 1);
      var node = trunkPath(clamp(0.35 + rank * 0.65, 0.2, 1));
      var a = seed + t + i * 2.399;
      var out = [Math.cos(a), 0, Math.sin(a)], side = [-Math.sin(a), 0, Math.cos(a)];
      var maturity = clamp((g - i * 0.04) / 1.35, 0.2, 1.0);
      var end = add(node, add(mul(out, scale * (0.18 + 0.22 * maturity)), [0, scale * 0.12, 0]));
      stems.push(tube(function(a0,b0){ return function(s){ var p = mixVec(a0,b0,s); p[1] += Math.sin(s * Math.PI) * scale * 0.04; return p; }; }(node, end), function(s){ return scale * 0.020 * (1 - s * 0.5); }, 4, 3, side));
      var axis = norm(add(out, [0, 0.35, 0]));
      var nrm = norm(cross(axis, side)); if (nrm[1] < 0) nrm = mul(nrm, -1);
      var len = scale * (0.42 + maturity * 0.42) * P.leafS;
      leaves.push(outlineLeaf(end, axis, side, nrm, len, len * 0.62, FIG_PTS, 0.05));
      if (maturity > 0.6 && i % 3 === 0) fruit.push(createOrb(add(node, add(mul(out, scale * 0.10), [0, -scale * 0.04, 0])), scale * 0.065, 1.3));
    }
  }
  return { stem:combineMeshes(stems), leaves:combineMeshes(leaves), fruit:combineMeshes(fruit) };
};

// Grapevine on a wooden arbor: twisting trunk up a post, canes along the beam, palmate leaves, hanging bunches.
var GRAPE_PTS = [[-0.12,-0.04],[-0.46,0.06],[-0.62,0.30],[-0.40,0.36],[-0.56,0.62],[-0.26,0.64],[-0.16,0.90],[0.00,1.0],[0.16,0.90],[0.26,0.64],[0.56,0.62],[0.40,0.36],[0.62,0.30],[0.46,0.06],[0.12,-0.04]];
G.grape = function (P, g) {
  g = clamp(g, 0.05, 3.6);
  var scale = P.s, base = [P.x, P.y, P.z], stems = [], leaves = [], fruit = [], wood = new MeshBuilder();
  var postH = scale * 2.4, span = scale * 1.25;
  addRotBox(wood, P.x - span, P.y + postH * 0.5, P.z - 0.1, scale * 0.10, postH, scale * 0.10, 0, 0);
  addRotBox(wood, P.x + span, P.y + postH * 0.5, P.z - 0.1, scale * 0.10, postH, scale * 0.10, 0, 1);
  addRotBox(wood, P.x, P.y + postH, P.z - 0.1, span * 2.3, scale * 0.08, scale * 0.08, 0, 2);
  addRotBox(wood, P.x, P.y + postH + scale * 0.05, P.z - 0.1, scale * 0.06, scale * 0.06, scale * 0.9, 0, 3);
  var up = smooth(g / 0.9), spread = smooth((g - 0.6) / 1.4);
  var top = add(base, [0, postH * (0.15 + 0.85 * up), -0.1]);
  var trunk = function(s) { var p = mixVec(base, top, s); p[0] += Math.sin(s * 9 + P.seed) * scale * 0.06; p[2] += Math.cos(s * 7 + P.seed) * scale * 0.04 - 0.1 * s; return p; };
  stems.push(trunkTube(trunk, function (s, a) { return scale * (0.035 + 0.035 * up) * (1 - s * 0.35) * flare(s, 0.5) * (1 + 0.24 * Math.sin(2 * a + s * 11 + P.seed)); }, 9, 14, [1,0,0]));
  function leafAt(p, a, m) {
    var axis = norm([Math.cos(a) * 0.5, 0.3, Math.sin(a) * 0.5 + 0.6]);
    var side = norm(cross([0,1,0], axis)); var nrm = norm(cross(axis, side)); if (nrm[2] < 0) nrm = mul(nrm, -1);
    var len = scale * (0.24 + 0.16 * m) * P.leafS;
    leaves.push(outlineLeaf(p, axis, side, nrm, len, len * 0.78, GRAPE_PTS, 0.03));
  }
  var n = Math.floor(3 + up * 4);
  for (var i = 0; i < n; i++) leafAt(trunk(0.3 + i / n * 0.7), P.seed + i * 2.4, up);
  if (spread > 0) {
    for (var d = -1; d <= 1; d += 2) {
      var end = add(top, [d * span * spread, 0.02, 0]);
      var cane = function(a,b,dd){ return function(s){ var p = mixVec(a,b,s); p[1] += Math.sin(s * Math.PI * 3 + dd) * scale * 0.03; return p; }; }(top, end, d);
      stems.push(tube(cane, function(){ return scale * 0.022; }, 4, 8, [0,0,1]));
      var k = Math.floor(3 + spread * 7);
      for (var j = 0; j < k; j++) {
        var cp = cane((j + 0.5) / k);
        leafAt(add(cp, [0, scale * 0.04, 0]), P.seed + j * 1.9 + d, spread);
        if (j % 2 === 1 && g > 1.3) {
          // a bunch: tapered stack of berries hanging under the beam
          for (var r = 0; r < 5; r++) {
            var rr = scale * (0.075 - r * 0.012);
            var cnt = Math.max(1, 6 - r);
            for (var q = 0; q < cnt; q++) {
              var qa = q / cnt * Math.PI * 2 + r * 0.7;
              fruit.push(createOrb(add(cp, [Math.cos(qa) * rr, -scale * (0.08 + r * 0.055), Math.sin(qa) * rr]), scale * 0.034, 1));
            }
          }
        }
      }
    }
  }
  return { stem:combineMeshes(stems), leaves:combineMeshes(leaves), fruit:combineMeshes(fruit), wood:wood.finish() };
};

// Date palm: ringed trunk, arching feather fronds of narrow leaflets, amber date strands.
G.palm = function (P, g) {
  g = clamp(g, 0.05, 3.6);
  var scale = P.s, base = [P.x, P.y, P.z], stems = [], leaves = [], fruit = [];
  var m = smooth(g / 1.6), over = smooth((g - 1.2) / 1.6);
  var h = scale * (0.25 + 2.8 * m + 1.1 * over);
  var lean = [Math.sin(P.seed) * 0.12, 1, Math.cos(P.seed) * 0.10];
  var trunk = function(s) { var p = add(base, mul(norm(lean), h * s)); p[0] += Math.sin(s * 2.4) * scale * 0.08; return p; };
  stems.push(tube(trunk, function(s){ return scale * (0.11 + 0.05 * m) * (1 - s * 0.18) * (1 + 0.10 * Math.abs(Math.sin(s * 40))); }, 7, 22, [1,0,0]));
  var crown = trunk(1);
  var fronds = Math.floor(6 + m * 10);
  for (var i = 0; i < fronds; i++) {
    var a = P.seed * 2 + i * 2.399;
    var tier = i % 3;
    var out = [Math.cos(a), 0, Math.sin(a)], side = [-Math.sin(a), 0, Math.cos(a)];
    var L = scale * (0.7 + 1.1 * m) * (1 - tier * 0.12);
    var rise = 0.9 - tier * 0.45;
    var frond = function(o, L0, r0) { return function(s) { return add(crown, add(mul(o, L0 * s), [0, L0 * (r0 * s - (0.75 + 0.2 * tier) * s * s), 0])); }; }(out, L, rise);
    stems.push(tube(frond, function(s){ return scale * 0.024 * (1 - s * 0.7); }, 3, 6, side));
    var pairs = 9;
    for (var j = 1; j <= pairs; j++) {
      var s = j / (pairs + 1), p = frond(s);
      var tang = norm(sub(frond(Math.min(1, s + 0.03)), p));
      for (var sd = -1; sd <= 1; sd += 2) {
        var ax = norm(add(mul(side, sd * 0.85), add(mul(tang, 0.55), [0, -0.12, 0])));
        var f = faceLeaf(ax, side);
        leaves.push(createTreeLeafMesh(p, ax, f.w, f.n, scale * (0.30 + 0.22 * Math.sin(s * Math.PI)) * (0.6 + 0.4 * m), scale * 0.035, a + j, m));
      }
    }
  }
  if (g > 1.4) {
    for (var c = 0; c < 4; c++) {
      var ca = P.seed + c * 1.57;
      var hang = add(crown, [Math.cos(ca) * scale * 0.22, -scale * 0.12, Math.sin(ca) * scale * 0.22]);
      for (var k = 0; k < 14; k++) {
        var ka = k * 2.1;
        fruit.push(createOrb(add(hang, [Math.cos(ka) * scale * 0.07, -scale * (0.03 + (k % 7) * 0.05), Math.sin(ka) * scale * 0.07]), scale * 0.032, 1.5));
      }
    }
  }
  return { stem:combineMeshes(stems), leaves:combineMeshes(leaves), fruit:combineMeshes(fruit) };
};

// Faqqua iris — the remix grammar: sword fan, tall stem, big ruffled bloom (falls + standards).
G.iris = function (P, g) {
  g = clamp(g, 0.04, 3.0);
  var scale = P.s, center = [P.x, P.y, P.z], stems = [], leaves = [], flowers = [], mature = smooth(g / 1.2);
  var leafCount = Math.max(5, Math.floor(5 + g * 4));
  for (var i = 0; i < leafCount; i++) {
    var a = P.seed + i / leafCount * Math.PI * 2, radial = [Math.cos(a),0,Math.sin(a)], side = [-Math.sin(a),0,Math.cos(a)];
    var axis = norm(add([0,1,0], mul(radial, 0.24 + 0.14 * Math.sin(i))));
    leaves.push(createTreeLeafMesh(add(center, mul(radial, scale * 0.06)), axis, side, norm(cross(axis, side)), scale * (0.7 + mature * 0.75), scale * 0.06, a, mature));
  }
  var top = add(center, [0, scale * (0.9 + mature * 1.2), 0]);
  var path = function(s) { var p = mixVec(center, top, s); p[0] += Math.sin(s * Math.PI + P.seed) * scale * 0.035; return p; };
  stems.push(tube(path, function(s){ return scale * 0.026 * (1.0 - s * 0.38); }, 5, 6, [1,0,0]));
  if (g > 0.45) {
    for (var p = 0; p < 6; p++) {
      var pa = p / 6 * Math.PI * 2 + P.seed * 0.4;
      var fall = p % 2 === 0;
      var dir = fall ? norm([Math.cos(pa) * 0.85, -0.30, Math.sin(pa) * 0.85]) : norm([Math.cos(pa) * 0.35, 0.95, Math.sin(pa) * 0.35]);
      var f = faceLeaf(dir, [1,0,0]);
      flowers.push(createTreeLeafMesh(top, dir, f.w, f.n, scale * (fall ? 0.52 : 0.46) * (0.6 + mature * 0.4), scale * (fall ? 0.30 : 0.26) * (0.6 + mature * 0.4), pa + p, 1));
    }
  }
  return { stem:combineMeshes(stems), leaves:combineMeshes(leaves), flowers:combineMeshes(flowers) };
};

// Anemone / chamomile — the remix's field-flower grammar.
G.anemone = function (P, g, o) {
  o = o || {};
  g = clamp(g, 0.04, 3.6);
  var scale = P.s, center = [P.x, P.y, P.z], stems = [], leaves = [], flowers = [], hearts = [];
  var leafCount = Math.max(5, Math.floor((6 + g * 5) * P.full * (o.leafMul || 1)));
  for (var i = 0; i < leafCount; i++) {
    var a = P.seed * 2.0 + i / leafCount * Math.PI * 2, radial = [Math.cos(a),0,Math.sin(a)], side = [-Math.sin(a),0,Math.cos(a)];
    var m = clamp((g - i * 0.05) / 1.0, 0.10, 1.0);
    var point = add(center, add(mul(radial, scale * (0.10 + 0.30 * m)), [0, scale * (0.04 + 0.08 * m), 0]));
    leaves.push(createTreeLeafMesh(point, norm(add(radial,[0,0.30,0])), side, [0,1,0], scale * (0.20 + 0.15 * m), scale * (o.fine ? 0.03 : 0.07 + 0.05 * m), a, m));
  }
  var count = Math.max(1, Math.floor((1 + smooth(g / 1.2) * (o.many || 3)) * P.bloom));
  for (i = 0; i < count; i++) {
    var fa = P.seed + i / count * Math.PI * 2 + i * 0.7, out = [Math.cos(fa),0,Math.sin(fa)], side2 = [-Math.sin(fa),0,Math.cos(fa)];
    var top = add(center, add(mul(out, scale * (0.10 + (i % 3) * 0.10)), [0, scale * ((o.tall || 0.58) + 0.30 * smooth(g) + (i % 2) * 0.10), 0]));
    var stemPath = function(a0, b0, sd, sv) { return function(s) { return add(mixVec(a0,b0,s), mul(sd, Math.sin(s * Math.PI + sv) * scale * 0.035)); }; }(center, top, side2, fa);
    stems.push(tube(stemPath, function(s){ return scale * 0.016 * (1 - s * 0.35); }, 4, 4, side2));
    var petals = o.petals || 6;
    for (var p = 0; p < petals; p++) {
      var pa = p / petals * Math.PI * 2 + fa;
      var petSide = norm(add(mul(side2, Math.cos(pa)), mul(out, Math.sin(pa))));
      var axis = norm(add(mul(petSide, 0.70), [0, o.flat ? 0.12 : 0.44, 0]));
      var f = faceLeaf(axis, side2);
      flowers.push(createTreeLeafMesh(top, axis, f.w, f.n, scale * (o.petalLen || 0.28) * P.bloom, scale * (o.petalWide || 0.13) * P.bloom, pa, 1));
    }
    hearts.push(createOrb(add(top, [0, scale * 0.02, 0]), scale * (o.heart || 0.055), 0.7));
  }
  return { stem:combineMeshes(stems), leaves:combineMeshes(leaves), flowers:combineMeshes(flowers), hearts:combineMeshes(hearts) };
};

// Cyclamen — marbled heart leaves in a low ring; nodding stalks with swept-back petals.
var HEART_PTS = [[0,0],[-0.30,0.04],[-0.52,0.24],[-0.50,0.52],[-0.30,0.80],[0,1],[0.30,0.80],[0.50,0.52],[0.52,0.24],[0.30,0.04]];
E.PTS = { heart:HEART_PTS, grape:GRAPE_PTS }; E.faceLeaf = faceLeaf;
G.cyclamen = function (P, g) {
  g = clamp(g, 0.04, 3.0);
  var scale = P.s, center = [P.x, P.y, P.z], stems = [], leaves = [], flowers = [];
  var count = Math.max(4, Math.floor((5 + g * 5) * P.full));
  for (var i = 0; i < count; i++) {
    var a = P.seed + i * 2.399, out = [Math.cos(a),0,Math.sin(a)], side = [-Math.sin(a),0,Math.cos(a)];
    var m = clamp((g - i * 0.05) / 1.0, 0.15, 1.0);
    var at = add(center, add(mul(out, scale * (0.12 + 0.18 * m)), [0, scale * (0.10 + 0.05 * (i % 3)), 0]));
    stems.push(tube(function(a0,b0){ return function(s){ return mixVec(a0,b0,s); }; }(center, at), function(){ return scale * 0.012; }, 3, 2, side));
    var axis = norm(add(out, [0, 0.28, 0]));
    leaves.push(outlineLeaf(at, axis, side, [0,1,0], scale * (0.22 + 0.10 * m), scale * 0.22, HEART_PTS, 0.02));
  }
  var blooms = Math.max(1, Math.floor((1 + g * 2.5) * P.bloom));
  for (i = 0; i < blooms; i++) {
    var fa = P.seed * 3 + i * 2.1, fo = [Math.cos(fa),0,Math.sin(fa)], fs = [-Math.sin(fa),0,Math.cos(fa)];
    var top = add(center, add(mul(fo, scale * (0.10 + (i % 3) * 0.06)), [0, scale * (0.42 + 0.12 * (i % 2)) * smooth(g / 0.8 + 0.2), 0]));
    var stalk = function(a0, b0, o2) { return function(s) { var p = mixVec(a0, b0, s); p = add(p, mul(o2, Math.sin(s * Math.PI * 0.9) * scale * 0.05)); return p; }; }(center, top, fo);
    stems.push(tube(stalk, function(){ return scale * 0.011; }, 3, 5, fs));
    // the flower hangs down, petals flip straight up
    var nod = add(top, add(mul(fo, scale * 0.05), [0, -scale * 0.05, 0]));
    for (var p = 0; p < 5; p++) {
      var pa = p / 5 * Math.PI * 2 + fa;
      var ax = norm([Math.cos(pa) * 0.25, 1.0, Math.sin(pa) * 0.25]);
      var f = faceLeaf(ax, fs);
      flowers.push(createTreeLeafMesh(nod, ax, f.w, f.n, scale * 0.17, scale * 0.06, pa, 1));
    }
  }
  return { stem:combineMeshes(stems), leaves:combineMeshes(leaves), flowers:combineMeshes(flowers) };
};

// Khubeiza (mallow) — the remix's round scalloped leaf grammar, with small lilac flowers.
G.khubeiza = function (P, g) {
  var b = new MeshBuilder(), stems = [], flowers = [];
  g = clamp(g, 0.04, 3.4);
  var scale = P.s, center = [P.x, P.y + scale * 0.02, P.z];
  var count = Math.max(6, Math.floor((7 + g * 7) * P.full));
  for (var i = 0; i < count; i++) {
    var a = P.seed + i / count * Math.PI * 2 + Math.sin(i * 1.7) * 0.10, radial = [Math.cos(a),0,Math.sin(a)], side = [-Math.sin(a),0,Math.cos(a)];
    var m = clamp((g - i * 0.045) / 1.15, 0.10, 1.0);
    var leafCenter = add(center, add(mul(radial, scale * (0.24 + 0.36 * m)), [0, scale * (0.10 + 0.22 * m) * (0.6 + 0.4 * Math.sin(i * 2.3) * Math.sin(i * 2.3)), 0]));
    stems.push(tube(function(a0,b0){ return function(s){ return mixVec(a0,b0,s); }; }(center, leafCenter), function(s){ return scale * 0.012 * (1 - s * 0.35); }, 3, 2, side));
    var c = b.add(leafCenter, [0.5,0.5]), pts = [], sides = 10, radius = scale * (0.16 + 0.16 * m) * P.leafS;
    for (var q = 0; q < sides; q++) {
      var qa = q / sides * Math.PI * 2;
      var r = radius * (0.82 + 0.14 * Math.sin(qa * 5 + P.seed));
      var pnt = add(leafCenter, add(mul(side, Math.cos(qa) * r), mul(radial, Math.sin(qa) * r * 0.86)));
      pnt[1] += Math.sin(qa * 2) * radius * 0.06;
      pts.push(b.add(pnt, [0.5 + Math.cos(qa) * 0.5, 0.5 + Math.sin(qa) * 0.5]));
    }
    for (q = 0; q < sides; q++) b.tri(c, pts[q], pts[(q + 1) % sides]);
    if (g > 0.9 && i % 4 === 1) {
      var fp = add(leafCenter, [0, scale * 0.10, 0]);
      for (var p = 0; p < 5; p++) {
        var pa = p / 5 * Math.PI * 2 + a, ax = norm([Math.cos(pa), 0.5, Math.sin(pa)]), f = faceLeaf(ax, side);
        flowers.push(createTreeLeafMesh(fp, ax, f.w, f.n, scale * 0.09, scale * 0.06, pa, 1));
      }
    }
  }
  return { stem:combineMeshes(stems), leaves:b.finish(), flowers:combineMeshes(flowers) };
};

// Mint / sage — the remix's paired-leaf shoot grammar.
G.mint = function (P, g, o) {
  o = o || {};
  g = clamp(g, 0.04, 3.2);
  var scale = P.s, center = [P.x, P.y, P.z], stems = [], leaves = [], flowers = [], placed = [];
  var over = smooth((g - 1.0) / 1.25);
  var count = Math.max(4, Math.floor((5 + g * 3.0 + over * 3.0) * P.full));
  function addLeaf(anchor, dir, side, seed, maturity, sizeMul) {
    var axis = norm(add(add(mul(dir, 0.84), [0,0.16 + maturity * 0.10,0]), mul(SUN_DIR, 0.12)));
    var f = faceLeaf(axis, side);
    var ruffle = 0.88 + 0.18 * Math.sin(seed * 1.7 + P.seed);
    var len = scale * (0.16 + 0.24 * maturity + over * 0.08) * P.leafS * sizeMul * ruffle * (o.leafLen || 1);
    var wide = scale * (0.09 + 0.15 * maturity) * P.leafS * sizeMul * (o.leafWide || 1);
    // Houseplant Simulator's coleus rule: a leaf only goes where there is room for it, so the plant fills out instead of clumping
    var mid = add(anchor, mul(axis, len * 0.5)), room = len * 0.62;
    for (var q = 0; q < placed.length; q++) { var dx = placed[q][0] - mid[0], dy = (placed[q][1] - mid[1]) * 0.7, dz = placed[q][2] - mid[2]; if (dx * dx + dy * dy + dz * dz < room * room) return; }
    placed.push(mid);
    leaves.push(createTreeLeafMesh(anchor, axis, f.w, f.n, len, wide, seed, maturity));
  }
  function addShoot(start, dir, side, height, width, seed, maturity, depth) {
    if (maturity <= 0.04 || height <= scale * 0.14) return;
    function path(s) {
      var p = add(start, mul(dir, height * s));
      p = add(p, mul(side, Math.sin(s * Math.PI + seed) * scale * 0.055 * (0.6 + over)));
      return add(p, [0, Math.sin(s * Math.PI * 0.7) * scale * 0.045, 0]);
    }
    stems.push(tube(path, function(s){ return width * (1.0 - s * 0.48); }, 4, 4, side));
    var pairs = Math.max(2, Math.floor(2 + maturity * 4 + over * 2));
    for (var j = 0; j < pairs; j++) {
      var sl = (j + 1) / (pairs + 1);
      if (g < sl * 0.45) continue;
      var node = path(sl), turn = j % 2 ? -1 : 1;
      addLeaf(add(node, mul(side, turn * scale * 0.025)), norm(add(add(mul(side, turn * 0.70), mul(dir, 0.18)), [0,0.12,0])), side, seed + j * 1.31, maturity, 0.82 + 0.10 * j);
      addLeaf(add(node, mul(side, -turn * scale * 0.025)), norm(add(add(mul(side, -turn * 0.70), mul(dir, 0.18)), [0,0.12,0])), side, seed + j * 1.31 + 0.7, maturity, 0.74 + 0.08 * j);
    }
    if (depth > 0 && maturity > 0.48) {
      var cd = norm(add(add(mul(dir, 0.54), mul(side, 0.54 * (Math.sin(seed) > 0 ? 1 : -1))), [0,0.34,0]));
      addShoot(path(0.58 + 0.08 * Math.sin(seed)), cd, norm(cross([0,1,0], cd)), height * 0.48, width * 0.68, seed + 2.4, maturity * 0.78, depth - 1);
    }
    if (over > 0.2 && depth === 1) {
      var top = path(1.0);
      for (var p = 0; p < 6; p++) flowers.push(createOrb(add(top, [Math.sin(p * 2.1) * scale * 0.025, scale * (0.01 + p * 0.025), Math.cos(p * 2.1) * scale * 0.025]), scale * 0.022, 1));
    }
  }
  for (var i = 0; i < count; i++) {
    var a = P.seed * 2.1 + i * 2.399963, radial = [Math.cos(a),0,Math.sin(a)], side = [-Math.sin(a),0,Math.cos(a)];
    var start = add(center, mul(radial, scale * (0.05 + 0.10 * Math.abs(Math.sin(i + P.seed)))));
    var maturity = clamp((g - i * 0.06) / 1.30, 0.06, 1.0);
    var height = scale * (0.5 + 0.95 * smooth(g / 1.65) + over * 0.45) * (o.tall || 1) * (0.82 + 0.22 * Math.sin(i * 1.8 + P.seed));
    addShoot(start, norm(add(mul(radial, (o.splay || 0.12) + 0.14 * Math.sin(i)), [0,1.0,0])), side, height, scale * (0.020 + over * 0.006), a + i, maturity, 1);
  }
  return { stem:combineMeshes(stems), leaves:combineMeshes(leaves), flowers:combineMeshes(flowers) };
};

// Tobacco: one stout stalk, big soft leaves spiralling up it, the largest low down and drooping at the tip,
// and a loose head of pink trumpet flowers once it is grown.
G.tobacco = function (P, g, o) {
  o = o || {};
  g = clamp(g, 0.04, 3.2);
  var scale = P.s, base = [P.x, P.y, P.z], stems = [], leaves = [], flowers = [];
  var grown = smooth(g / 1.5), over = smooth((g - 1.0) / 1.2);
  var H = scale * (0.22 + 1.05 * grown + 0.25 * over), lean = [Math.sin(P.seed * 3.1) * 0.06, 1, Math.cos(P.seed * 2.3) * 0.06];
  function path(s) { return add(base, mul(lean, H * s)); }
  stems.push(tube(path, function (s) { return scale * (0.028 + 0.012 * grown) * (1 - s * 0.55); }, 5, 4, [1,0,0]));
  var n = Math.max(3, Math.floor((4 + grown * 7) * (0.6 + 0.4 * P.full)));
  for (var i = 0; i < n; i++) {
    var s = 0.08 + 0.78 * i / n, a = P.seed * 1.7 + i * 2.399963, out = [Math.cos(a), 0, Math.sin(a)];
    var size = (1.0 - 0.55 * (i / n)) * (0.45 + 0.55 * grown);
    var axis = norm(add(mul(out, 0.90), [0, 0.34 - 0.26 * (1 - i / n), 0]));
    var f = faceLeaf(axis, norm(cross([0,1,0], out)));
    leaves.push(createTreeLeafMesh(path(s), axis, f.w, f.n, scale * 0.92 * size * P.leafS, scale * 0.46 * size * P.leafS, a, grown));
  }
  if (over > 0.15) {
    var top = path(1.0);
    for (var k = 0; k < 7; k++) {
      var fa = k * 2.399963 + P.seed, fd = norm([Math.cos(fa) * 0.7, 0.8, Math.sin(fa) * 0.7]), tip = add(top, mul(fd, scale * (0.10 + 0.05 * over)));
      stems.push(tube((function (d) { return function (s) { return add(top, mul(d, scale * 0.10 * s)); }; })(fd), function () { return scale * 0.006; }, 3, 1, [1,0,0]));
      flowers.push(createOrb(tip, scale * 0.032 * over, 0.8));
    }
  }
  return { stem:combineMeshes(stems), leaves:combineMeshes(leaves), flowers:combineMeshes(flowers) };
};

// Za'atar and wheat — the remix's herb-box grammar, sown in a patch of open soil.
G.patch = function (P, g, o) {
  var b = new MeshBuilder(), heads = new MeshBuilder(), flowers = [];
  g = clamp(g, 0.04, 4.0);
  var scale = P.s, len = scale * 1.15, wid = scale * 0.85, seed = P.seed * 10.0;
  var count = Math.max(8, Math.floor((o.grain ? 26 : 16) * clamp(g, 0.3, 1.6) * P.full));
  for (var i = 0; i < count; i++) {
    var rr = rng((P.seedInt || 0) + i * 97 + 31);
    var base = [P.x + (rr() - 0.5) * len, P.y, P.z + (rr() - 0.5) * wid];
    var a = rr() * Math.PI * 2, dir = [Math.cos(a), 0, Math.sin(a)], side = [-Math.sin(a),0,Math.cos(a)];
    if (o.grain) {
      var height = scale * (0.75 + rr() * 0.45) * clamp(g, 0.2, 1.7);
      var tip = add(base, add(mul(dir, (rr() - 0.5) * scale * 0.24), [0, height, 0]));
      var path = function(s0, s1, sd, ph) { return function(s) { return add(mixVec(s0, s1, s), mul(sd, Math.sin(s * Math.PI + ph) * scale * 0.045)); }; }(base, tip, side, seed + i);
      appendMesh(b, tube(path, function(s){ return scale * 0.010 * (1 - s * 0.45); }, 3, 3, side));
      for (var lf = 0; lf < 2; lf++) {
        var lp = path(0.2 + lf * 0.25), la = norm(add(mul(lf ? side : mul(side, -1), 0.7), [0, 0.5, 0])), ff = faceLeaf(la, side);
        appendMesh(b, createTreeLeafMesh(lp, la, ff.w, ff.n, scale * 0.32, scale * 0.025, i + lf, 1));
      }
      if (g > 0.55) {
        // ear of wheat: two rows of grains up the head, plus awns
        for (var k = 0; k < 7; k++) {
          var hp = add(tip, [0, scale * (0.02 + k * 0.032), 0]);
          addRotBox(heads, hp[0] + Math.cos(a) * scale * 0.018, hp[1], hp[2] + Math.sin(a) * scale * 0.018, scale * 0.030, scale * 0.040, scale * 0.024, a + k, k);
          addRotBox(heads, hp[0] - Math.cos(a) * scale * 0.018, hp[1] + scale * 0.016, hp[2] - Math.sin(a) * scale * 0.018, scale * 0.030, scale * 0.040, scale * 0.024, a - k, k);
        }
        var awnTop = add(tip, [0, scale * 0.42, 0]);
        appendMesh(heads, tube(function(s){ return mixVec(add(tip, [0, scale * 0.2, 0]), awnTop, s); }, function(){ return scale * 0.004; }, 3, 1, side));
      }
    } else {
      var mound = scale * (0.16 + rr() * 0.22) * clamp(g, 0.25, 1.9);
      var shoots = 3 + Math.floor(rr() * 3);
      for (var s = 0; s < shoots; s++) {
        var sa = a + (s - 1) * 0.55 + (rr() - 0.5) * 0.20, sdir = [Math.cos(sa),0,Math.sin(sa)], sside = [-Math.sin(sa),0,Math.cos(sa)];
        var point = add(base, add(mul(sdir, mound * (0.35 + rr() * 0.45)), [0, mound * (0.70 + rr() * 0.60), 0]));
        appendMesh(b, tube(function(p0, p1){ return function(u){ return mixVec(p0, p1, u); }; }(base, point), function(u){ return scale * 0.008 * (1 - u * 0.36); }, 3, 2, sside));
        var pairs = 3 + Math.floor(rr() * 2);
        for (var lp2 = 0; lp2 < pairs; lp2++) {
          var u = 0.30 + lp2 / pairs * 0.65, stemP = mixVec(base, point, u), flip = lp2 % 2 ? -1 : 1;
          var axis = norm(add(mul(sside, flip * 0.62), [0,0.20,0])), f2 = faceLeaf(axis, sside);
          appendMesh(b, createTreeLeafMesh(stemP, axis, f2.w, f2.n, scale * (0.075 + rr() * 0.05) * (o.leafLen || 1), scale * (0.032 + rr() * 0.02), seed + i + lp2, clamp(g,0.2,1)));
        }
        if (g > 1.0 && rr() > 0.55) flowers.push(createOrb(add(point, [0, scale * 0.03, 0]), scale * 0.022, 1));
      }
    }
  }
  return { stem:empty(), leaves:b.finish(), fruit:heads.finish(), flowers:combineMeshes(flowers) };
};

// ---------- GL ----------
E.initGL = function (canvas) {
  // phones skip MSAA (fill rate is what heats them); frames are only kept for screenshots when recording (?rec)
  var coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches), keep = /[?&]rec/.test(location.search) || !!window.__keepFrames;
  var gl = canvas.getContext('webgl', { antialias: !coarse, alpha: false, preserveDrawingBuffer: keep });
  if (!gl) return null;
  E.gl = gl;
  E.uint = !!gl.getExtension('OES_element_index_uint');
  var vs = [
    'attribute vec3 aPos; attribute vec3 aNormal; attribute vec2 aUv; attribute vec4 aI; attribute vec4 aI2;',
    'uniform mat4 uProj; uniform mat4 uView; uniform float uTime; uniform float uSway; uniform vec3 uRoot; uniform vec4 uOff; uniform float uYaw; uniform float uMat; uniform float uKind; uniform vec2 uWind;',
    'varying vec3 vWorld; varying vec3 vNormal; varying vec2 vUv; varying float vH; varying float vTint;',
    'void main(){',
    // aI = instance place + scale, aI2 = turn, leaf-id offset, tint, lean (constants 0,0,0,1 / 0,0,1,0 when not instanced)
    '  float yw = uYaw + aI2.x, cy = cos(yw), sy = sin(yw);',
    '  vec3 q = aPos * uOff.w * aI.w;',
    '  vec3 p = vec3(cy * q.x + sy * q.z, q.y, -sy * q.x + cy * q.z) + uOff.xyz + aI.xyz;',
    '  float la = aI2.y * 2.399; p.xz += vec2(cos(la), sin(la)) * aI2.w * q.y;',
    '  vec3 nr = vec3(cy * aNormal.x + sy * aNormal.z, aNormal.y, -sy * aNormal.x + cy * aNormal.z);',
    '  vec2 uv = aUv + vec2(aI2.y, 0.0); vTint = aI2.z;',
    '  vH = p.y - uRoot.y - aI.y;',
    // the breeze: gusts roll across the hill as slow waves; plants lean with them and spring back
    '  float along = dot(p.xz, normalize(uWind));',
    '  float gust = 0.45 + 0.55 * (0.5 + 0.5 * sin(uTime * 0.55 - along * 0.07)) * (0.6 + 0.4 * sin(uTime * 0.19 - along * 0.03 + p.z * 0.02));',
    '  if (uSway > 0.0) {',
    '    float h = max(0.0, p.y - uRoot.y);',
    '    float w = sin(uTime * 0.9 + uRoot.x * 0.7 + p.y * 0.6) * 0.45 + sin(uTime * 2.1 + p.x * 1.9 + p.z) * 0.20 + gust * 0.55;',
    '    vec2 push = normalize(uWind) * w * uSway * h * h * 0.009 * length(uWind);',
    '    p.x += push.x; p.z += push.y;',
    '  }',
    // every leaf flutters on its own beat, more at the tip than at the stalk, and tips its face to the light as it goes
    '#if defined(G_LEAF)',
    '  if (uMat > 0.5 && uMat < 1.5 && (uKind < 17.5 || uKind > 18.5)) {',
    '    float lid = floor(uv.x), lu = fract(uv.x);',
    '    float ph = uTime * (4.0 + fract(lid * 0.37) * 5.0) + lid * 2.3 + p.x * 0.6 + p.z * 0.4;',
    '    float fl = (sin(ph) * 0.6 + sin(ph * 2.3 + 1.0) * 0.3) * gust * length(uWind);',
    '    p += nr * fl * lu * lu * 0.05;',
    '    nr = normalize(nr + vec3(uWind.x, 0.0, uWind.y) * fl * lu * 0.45);',
    '  }',
    '#endif',
    '  vWorld = p; vNormal = nr; vUv = uv;',
    '  gl_Position = uProj * uView * vec4(p, 1.0);',
    '}'].join('\n');
  var fs = [
    'precision highp float;',
    'varying vec3 vWorld; varying vec3 vNormal; varying vec2 vUv; varying float vH; varying float vTint;',
    'uniform sampler2D uShadow; uniform sampler2D uNoise; uniform mat4 uLightVP; uniform float uShadowOn; uniform float uTexel; uniform float uAO; uniform vec2 uRes; uniform float uKind; uniform vec4 uPheno;',
    'uniform vec3 uCam; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uSky; uniform vec3 uGround; uniform vec3 uFog; uniform vec3 uHorizon;',
    'uniform vec3 uBase; uniform vec3 uAccent; uniform float uMat; uniform float uSeed; uniform float uAlpha; uniform float uFogNear; uniform float uFogFar; uniform float uTime; uniform float uNight; uniform float uSnow;',
    'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453123); }',
    // value noise read from a small tiling texture: one lookup instead of four hashes and the blend
    'float vnoise(vec2 p){ return texture2D(uNoise, (p + 0.5) / 256.0).r; }',
    'float unpackD(vec4 c){ return dot(c, vec4(1.0, 1.0/255.0, 1.0/65025.0, 1.0/16581375.0)); }',
    'float shadowAt(vec3 w, float ndl, float extra){',
    '  if (uShadowOn < 0.5) return 1.0;',
    '  vec4 lp = uLightVP * vec4(w, 1.0); vec3 s = lp.xyz / lp.w * 0.5 + 0.5;',
    '  if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0 || s.z > 1.0) return 1.0;',
    '  float bias = 0.0012 + 0.0035 * (1.0 - ndl) + extra;',
    '  float sum = 0.0;',
    '#if defined(LITE_SHADOW)',
    '  for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) {',
    '    float d = unpackD(texture2D(uShadow, s.xy + (vec2(float(i), float(j)) - 0.5) * uTexel * 1.7));',
    '    sum += (s.z - bias > d) ? 0.0 : 1.0;',
    '  }',
    '  return sum / 4.0;',
    '#else',
    '  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {',
    '    float d = unpackD(texture2D(uShadow, s.xy + vec2(float(i), float(j)) * uTexel * 1.25));',
    '    sum += (s.z - bias > d) ? 0.0 : 1.0;',
    '  }',
    '  return sum / 9.0;',
    '#endif',
    '}',
    'vec3 grade(vec3 c){',
    '  vec2 q = gl_FragCoord.xy / uRes - 0.5;',
    '  float vig = 1.0 - smoothstep(0.35, 0.95, length(q * vec2(1.0, 0.85)));',
    '  return c * mix(0.80, 1.0, vig);',
    '}',
    '#if defined(G_LEAF) || defined(G_BARK)',
    'bool clipsNearLens(float inner2, float outer2) {',
    '  vec3 fromLens = vWorld - uCam; float lensD = dot(fromLens,fromLens);',
    '  return lensD < inner2 || (lensD < outer2 && smoothstep(inner2, outer2, lensD) < hash(floor(gl_FragCoord.xy)));',
    '}',
    '#endif',
    'void main(){',
    '  vec3 N = normalize(vNormal); vec3 V = normalize(uCam - vWorld);',
    '  float back = 0.0;',
    '  if (uMat > 5.5 && uMat < 6.5 && uKind > 0.5) { if (N.y < 0.0) N = -N; }', // ground lighting stays fixed as the camera crosses the slope
    '  else if ((uMat < 4.5 || uMat > 5.5) && dot(N, V) < 0.0) { N = -N; back = 1.0; }', // distant ridges already have upward normals
    '  vec3 base = uBase; float specK = 0.05; float unlit = 0.0;',
    '#if defined(G_LEAF)',
    '  if (uMat > 0.5 && uMat < 1.5) {', // leaf
    '    bool meadow = uKind > 13.5 && uKind < 14.5;',
    '    if (clipsNearLens(meadow ? 0.90 : 0.49, meadow ? 3.24 : 1.44)) discard;',
    '    float lid = floor(vUv.x), lu = fract(vUv.x), lm = floor(vUv.y * 0.5) / 8.0, lv = fract(vUv.y * 0.5) * 2.0;',
    '    float h = hash(vec2(lid, 3.1)), h2 = hash(vec2(lid, 8.7));',
    '    if (uPheno.y > 0.001 && h < uPheno.y) discard;',       // fallen, or a flower not open yet
    '    if (uPheno.y < -0.001 && h > -uPheno.y) discard;',     // litter: only as much as has fallen
    '    float across = abs(lv - 0.5) * 2.0;',
    '    if (uPheno.z > 0.5 && across > 1.0 - uPheno.w * fract(lu * uPheno.z) * smoothstep(0.08, 0.3, lu)) discard;', // serrated edge
    '    float mid = 1.0 - smoothstep(0.02, 0.10, abs(lv - 0.5));',
    '    float sec = exp(-pow((fract(lu * 6.0 - across * 1.3) - 0.5) / 0.07, 2.0)) * smoothstep(0.08, 0.3, across) * (1.0 - smoothstep(0.75, 0.95, across)) * smoothstep(0.08, 0.2, lu);',
    '    float k = uKind, outlineLf = (k > 2.5 && k < 4.5) || (k > 12.5 && k < 13.5) || k > 15.5 ? 1.0 : 0.0;',
    '    if (outlineLf > 0.5) {', // palmate: veins fan out from the centre
    '      float fan = exp(-pow((fract(lv * 5.0) - 0.5) / 0.05, 2.0)) * smoothstep(0.05, 0.4, lu) * (1.0 - smoothstep(0.85, 1.0, lu));',
    '      mid = 0.0; sec = fan;',
    '    }',
    '    float tone = (h2 - 0.5) * 0.10;',
    '    base = mix(uBase, uAccent, clamp(lu * 0.35 + across * 0.25 + h2 * 0.25, 0.0, 1.0)) * (1.0 + tone);',
    '    vec3 veinC = mix(uAccent * 1.15, vec3(0.80,0.84,0.55), 0.25);',
    '    float veinK = 0.30;',
    '    if (k > 0.5 && k < 1.5) {', // olive: dark grey-green above, silver below, scurfy
    '      base = mix(uBase, uAccent * 0.85, 0.42 + h2 * 0.22); veinK = 0.12; specK = 0.12;',
    '      if (back > 0.5) base = mix(vec3(0.70,0.73,0.64), vec3(0.84,0.86,0.78), hash(floor(vUv * vec2(40.0, 10.0))));',
    '    } else if (k > 1.5 && k < 2.5) {', // citrus: deep glossy green with oil glands
    '      base = mix(uBase, uBase * 1.25, smoothstep(0.3, 1.0, lu) * 0.3); specK = 0.42;',
    '      base += vec3(0.10,0.10,0.04) * step(0.965, hash(floor(vec2(lu * 26.0, lv * 9.0) + lid)));',
    '      veinC = vec3(0.62,0.70,0.30); veinK = 0.35;',
    '    } else if (k > 2.5 && k < 4.5) {', // fig and grape: rough, pale fanned veins
    '      veinC = vec3(0.70,0.78,0.42); veinK = k < 3.5 ? 0.55 : 0.40; specK = 0.04;',
    '      base *= 0.92 + 0.12 * hash(floor(vUv * vec2(30.0, 60.0)));',
    '    } else if (k > 4.5 && k < 5.5) {', // pomegranate: glossy, red midrib, bronze new growth
    '      specK = 0.30; veinC = vec3(0.62,0.20,0.14); veinK = 0.45;',
    '    } else if (k > 5.5 && k < 6.5) {', // almond
    '      base = mix(base, vec3(0.46,0.58,0.42), 0.25); specK = 0.08;',
    '    } else if (k > 6.5 && k < 7.5) {', // carob: leathery, near-black green
    '      specK = 0.30; veinC = vec3(0.45,0.55,0.30); veinK = 0.30;',
    '    } else if (k > 7.5 && k < 8.5) {', // sumac
    '      specK = 0.06; veinC = vec3(0.60,0.32,0.18); veinK = 0.30;',
    '    } else if (k > 8.5 && k < 9.5) {', // sage: felted, pale, wrinkled
    '      float rug = vnoise(vec2(lu * 16.0, lv * 9.0) + lid);',
    '      base = mix(base, vec3(0.72,0.76,0.66), 0.35 + rug * 0.18); specK = 0.02; veinK = 0.0;',
    '      base *= 0.92 + 0.10 * hash(floor(vUv * vec2(60.0, 30.0)));',
    '    } else if (k > 9.5 && k < 10.5) {', // mint: deep grooved veins, puckered between
    '      float groove = smoothstep(0.55, 0.95, sec) + mid * 0.6;',
    '      base *= 1.0 - groove * 0.28; base += vec3(0.05,0.08,0.02) * vnoise(vec2(lu * 12.0, lv * 8.0) + lid); veinK = 0.0; specK = 0.12;',
    '    } else if (k > 10.5 && k < 11.5) {', // za'atar: small, grey-green, hairy
    '      base = mix(base, vec3(0.62,0.68,0.56), 0.30); base *= 0.9 + 0.15 * hash(floor(vUv * vec2(50.0, 20.0))); veinK = 0.1; specK = 0.02;',
    '    } else if (k > 12.5 && k < 13.5) {', // cyclamen: a silver marbled heart, every plant its own
    '      float ring = smoothstep(0.30 + h2 * 0.15, 0.50 + h2 * 0.15, lu) * (1.0 - smoothstep(0.70 + h * 0.15, 0.92, lu));',
    '      float marb = ring * (0.65 + 0.35 * sin(lv * 37.7 + h * 9.0));',
    '      base = mix(base, vec3(0.64,0.70,0.60), clamp(marb, 0.0, 1.0) * 0.8); veinK = 0.15;',
    '      if (back > 0.5) base = vec3(0.42,0.16,0.22);',
    '    } else if (k > 13.5 && k < 14.5) {', // grasses, irises, palms: parallel veins
    '      base *= 0.94 + 0.10 * (0.5 + 0.5 * sin(lv * 44.0)); veinK = 0.0; specK = 0.18;',
    '    } else if (k > 15.5 && k < 16.5) {', // caper: waxy blue-green bloom
    '      base = mix(base, vec3(0.52,0.64,0.56), 0.25); specK = 0.05;',
    '    } else if (k > 19.5 && k < 20.5) {', // cedar: flat mats of short needles in tufts, ragged at the edge
    '      float tuft = fract(lu * 9.0 + floor(lv * 5.0) * 0.37), str = fract((lu * 40.0 + lv * 6.0) + hash(floor(vec2(lu * 9.0, lv * 5.0))));',
    '      base *= 0.78 + 0.22 * smoothstep(0.0, 0.5, str) + 0.12 * smoothstep(0.6, 1.0, tuft); base = mix(base, vec3(0.36,0.48,0.46), 0.12 * h2); veinK = 0.0; specK = 0.04;',
    '      if (across > 0.92 - 0.38 * hash(floor(vec2(lu * 12.0, lv * 3.0) + lid)) || (lu < 0.12 && across > 0.4)) discard;',
    '    } else if (k > 18.5 && k < 19.5) {', // cypress: cords of tiny overlapping scale leaves, dark with a faint grey bloom
    '      float scl = fract(lu * 16.0 + floor(lv * 4.0) * 0.5), cell = hash(floor(vec2(lu * 16.0, lv * 4.0)) + lid);',
    '      base *= 0.86 + 0.26 * smoothstep(0.05, 0.75, scl) + 0.10 * cell; base = mix(base, vec3(0.32,0.42,0.36), 0.10 + 0.08 * h2); veinK = 0.0; specK = 0.06;',
    '      if (across > 0.78 - 0.16 * sin(lu * 25.0 + lid)) discard;',
    '    }',
    '    base = mix(base, veinC * (0.9 + 0.1 * h), clamp(mid * veinK * 1.3 + sec * veinK * 0.7, 0.0, 0.75));',
    // new growth: pale, or bronze in pomegranate
    '    float young = 1.0 - smoothstep(0.35, 0.85, lm);',
    '    base = mix(base, (k > 4.5 && k < 5.5) ? vec3(0.62,0.30,0.16) : base * vec3(1.15, 1.22, 0.85), young * 0.55);',
    // autumn: leaf by leaf, edge first
    '    if (uPheno.x > 0.001) {',
    '      vec3 aut = (k > 7.5 && k < 8.5) ? mix(vec3(0.70,0.06,0.06), vec3(0.88,0.30,0.08), h2) : (k > 3.5 && k < 4.5) ? mix(vec3(0.62,0.12,0.18), vec3(0.88,0.62,0.12), step(0.5, h2)) : mix(vec3(0.86,0.66,0.14), vec3(0.78,0.42,0.10), h2 * 0.7);',
    '      float turn = smoothstep(h * 0.55, h * 0.55 + 0.35, uPheno.x + across * 0.12);',
    '      base = mix(base, aut, turn);',
    '    }',
    '    if (k > 17.5 && k < 18.5) {', // fallen leaves: dry and browned
    '      base = mix(vec3(0.52,0.36,0.18), vec3(0.70,0.54,0.28), h2) * (0.85 + 0.2 * hash(floor(vUv * vec2(20.0, 8.0))));',
    '    }',
    '    if (back > 0.5 && !(k > 0.5 && k < 1.5) && !(k > 12.5 && k < 13.5)) base = mix(base, uAccent, 0.30);',
    '  }',
    '#endif',
    '#if defined(G_GROUND)',
    '  if (uMat > 1.5 && uMat < 2.5) {', // terra rossa soil
    '    float n = vnoise(vWorld.xz * 2.2 + uSeed) * 0.6 + vnoise(vWorld.xz * 9.0) * 0.4;',
    '    float clod = smoothstep(0.62, 0.80, vnoise(vWorld.xz * 5.0 + 3.0));',
    '    base = mix(uBase, uAccent, n);',
    '    base = mix(base, uBase * 0.72, clod * 0.45);',
    '    float straw = smoothstep(0.86, 0.95, hash(floor(vWorld.xz * 14.0)));',
    '    base = mix(base, vec3(0.80,0.70,0.44), straw * 0.35);',
    '    specK = 0.0;',
    '  }',
    '#endif',
    '#if defined(G_STONE)',
    '  if (uMat > 2.5 && uMat < 3.5) {', // limestone
    '    float n = vnoise(vec2(vWorld.x + vWorld.z, vWorld.y) * 3.0 + uSeed);',
    '    float pit = smoothstep(0.70, 0.85, vnoise(vWorld.xy * 11.0 + vWorld.zz * 7.0));',
    '    float lichen = smoothstep(0.68, 0.82, vnoise(vWorld.xz * 1.7 + vWorld.y * 2.0 + 9.0));',
    '    base = mix(uBase, uAccent, n);',
    '    base *= 1.0 - pit * 0.20;',
    '    base = mix(base, vec3(0.62,0.60,0.38), lichen * 0.30);',
    '    if (uAO > 0.5 && uAO < 1.5) {', // terrace wall stones: each stone its own colour, moss creeping up from the foot, lichen
    '      float hs = hash(vec2(floor(vUv.x), 3.7)), hs2 = hash(vec2(floor(vUv.x), 9.1));',
    '      base *= mix(vec3(0.86,0.82,0.76), vec3(1.04,0.99,0.90), hs);',
    '      if (hs2 > 0.72) base *= vec3(1.04, 0.93, 0.78);',
    '      if (hs2 < 0.18) base *= vec3(0.86, 0.86, 0.84);',
    '      float f = fract((vWorld.y - 0.9) / 1.55 + 1.0);',
    '      float mossN = vnoise(vWorld.xy * 1.6 + vWorld.zz * 0.7 + 4.0) * 0.6 + vnoise(vWorld.xy * 6.0) * 0.4;',
    '      float moss = smoothstep(0.50, 0.74, mossN + (1.0 - f) * 0.30 - smoothstep(0.5, 1.0, N.y) * 0.3) * (0.12 + uSeed);',
    '      vec3 mossC = mix(vec3(0.16,0.25,0.09), vec3(0.42,0.48,0.16), vnoise(vWorld.xy * 3.3 + 1.0));',
    '      base = mix(base, mossC, clamp(moss, 0.0, 0.6));',
    '      float lo = smoothstep(0.86, 0.94, vnoise(vWorld.xy * 7.0 + vWorld.zz * 3.0 + 5.0));',
    '      base = mix(base, vec3(0.80,0.52,0.18), lo * 0.35);',
    '      float lg = smoothstep(0.80, 0.90, vnoise(vWorld.xy * 5.0 + 11.0));',
    '      base = mix(base, vec3(0.58,0.62,0.50), lg * 0.30);',
    '    }',
    '    if ((uAO > 0.5 && uAO < 1.5) || uAO > 3.5) { float topF = smoothstep(0.55, 0.95, N.y); float grit = vnoise(vWorld.xz * 4.0 + 2.0); base = mix(base, mix(vec3(0.34,0.22,0.15), vec3(0.46,0.34,0.24), grit), topF * (0.45 + 0.25 * grit)); }',
    '    specK = 0.02;',
    '  }',
    '#endif',
    '#if defined(G_SKY)',
    '  if (uMat > 3.5 && uMat < 4.5) {', // sky dome
    '    float h = clamp(normalize(vWorld - uCam).y * 2.2 + 0.08, 0.0, 1.0);',
    '    vec3 col = mix(uHorizon, uSky, pow(h, 0.7));',
    '    vec3 sd = normalize(vWorld - uCam);',
    '    float sdl = max(dot(sd, normalize(uSunDir)), 0.0);',
    '    col += uSunCol * (pow(sdl, 6.0) * 0.14 + pow(sdl, 70.0) * 0.30) * (1.0 - uNight * 0.45);',
    '    col = mix(col, mix(vec3(1.0, 0.96, 0.84), vec3(0.93, 0.95, 1.0), uNight), smoothstep(0.99905, 0.99935, sdl));',
    '    vec2 cp = sd.xz / (max(sd.y, 0.0) + 0.22) * 1.3 + vec2(uTime * 0.006, uTime * 0.002);',
    '    float cl = vnoise(cp) * 0.62 + vnoise(cp * 2.7 + 9.0) * 0.38;',
    '    col = mix(col, mix(vec3(1.0, 0.98, 0.94), vec3(0.20, 0.22, 0.30), uNight), smoothstep(0.50, 0.74, cl) * smoothstep(0.05, 0.35, h) * 0.45 * (1.0 - uNight * 0.6));',
    '    if (uNight > 0.01) { vec3 dd = normalize(vWorld - uCam); vec2 sc = vec2(atan(dd.z, dd.x) * 160.0, dd.y * 260.0); float st = step(0.9965, hash(floor(sc))) * smoothstep(0.02, 0.2, dd.y);',
    '      float tw = 0.6 + 0.4 * sin(uTime * 2.0 + hash(floor(sc) + 3.0) * 30.0); col += vec3(0.92, 0.94, 1.0) * st * tw * uNight * (1.0 - smoothstep(0.5, 0.85, cl) * 0.7); }',
    '    gl_FragColor = vec4(grade(col), 1.0); return;',
    '  }',
    '#endif',
    '#if defined(G_GROUND)',
    '  if (uMat > 4.5 && uMat < 5.5) {', // far hills
    '    float n = vnoise(vWorld.xz * 0.15 + uSeed);',
    '    float dots = smoothstep(0.72, 0.9, vnoise(vWorld.xz * 1.3 + uSeed));',
    '    base = mix(uBase, uAccent, n);',
    '    base = mix(base, uBase * 0.70, dots * 0.6);',
    '    float terr = smoothstep(0.78, 0.96, fract(vWorld.y * 0.8 + vnoise(vWorld.xz * 0.04) * 1.8));',
    '    base = mix(base, base * 0.80, terr * 0.55 * (1.0 - smoothstep(22.0, 40.0, vWorld.y)));',
    '    base *= mix(vec3(1.06, 1.0, 0.90), vec3(1.0), smoothstep(2.0, 26.0, vWorld.y));',
    '    if (uSeed > 50.0) {', // high mountain: bare rock streaked down the slope, snow in the gullies and on the tops
    '      float gul = vnoise(vec2(vWorld.x * 0.06, vWorld.y * 0.3)) - 0.5, sn = smoothstep(36.0, 52.0, vWorld.y + n * 10.0 + gul * 18.0);',
    '      base *= 0.82 + 0.26 * vnoise(vec2(vWorld.x * 0.04, vWorld.y * 0.25)); base = mix(base, vec3(0.95, 0.96, 0.99), sn);',
    '      unlit = sn * mix(0.50, 0.05, uNight);',
    '    }',
    '  }',
    '  if (uMat > 5.5 && uMat < 6.5) {', // dry grass ground
    '    float n = vnoise(vWorld.xz * 1.4 + uSeed) * 0.7 + vnoise(vWorld.xz * 6.0) * 0.3;',
    '    base = mix(uBase, uAccent, n);',
    '    float patchy = smoothstep(0.40, 0.78, vnoise(vWorld.xz * 0.11 + 7.0 + uSeed));',
    '    base = mix(base, base * vec3(0.66, 0.76, 0.56), patchy * 0.65);',
    '    base *= 0.84 + 0.26 * hash(floor(vWorld.xz * 7.0 + uSeed));',
    '    specK = 0.0;',
    '  }',
    '#endif',
    '#if defined(G_MISC)',
    '  if (uMat > 13.5 && uMat < 14.5) {', // overlapping clay tiles
    '    vec2 cell = floor(vUv), f = fract(vUv);',
    '    float detail = 1.0 - smoothstep(22.0, 62.0, length(uCam - vWorld));',
    '    float curve = 1.0 - 4.0 * (f.x - 0.5) * (f.x - 0.5);',
    '    float seam = 1.0 - smoothstep(0.04, 0.15, min(f.x, 1.0 - f.x));',
    '    float course = 1.0 - smoothstep(0.04, 0.18, f.y);',
    '    base = mix(uBase, uAccent, 0.26 + detail * (0.28 * curve + 0.20 * (hash(cell + vec2(20.0, 7.0)) - 0.5)));',
    '    base *= 1.0 - detail * (0.19 * course + 0.12 * seam); specK = 0.025;',
    '  }',
    '  if (uMat > 11.5 && uMat < 12.5) {', // tatreez: counted cross-stitch, uv in stitch cells
    '    vec2 c = floor(vUv), f = fract(vUv); float k = uKind, on = 0.0, acc = 0.0;',
    '    if (k < 0.5) {', // chest panel (qabbeh): rows of diamonds with a filled heart, a border round the edge
    '      vec2 p = mod(c + vec2(0.0, 0.0), vec2(7.0, 7.0)) - 3.0; float d = abs(p.x) + abs(p.y);',
    '      on = (d > 1.6 && d < 2.6) || d < 0.6 || d > 3.6 ? 1.0 : 0.0; acc = d < 0.6 || d > 3.6 ? 1.0 : 0.0;',
    '    } else if (k < 1.5) {', // side panels (banayeq): stacked chevrons, like cypress trees climbing the skirt
    '      float m = mod(c.y - abs(c.x), 6.0); on = m < 1.5 ? 1.0 : 0.0; acc = mod(c.y - abs(c.x), 12.0) < 1.5 ? 1.0 : 0.0;',
    '      if (abs(c.x) > 4.5) on = 1.0 - step(0.5, mod(c.y, 2.0));',
    '    } else if (k < 2.5) {', // hem: a row of triangles over two lines
    '      float tri = 4.0 - abs(mod(c.x, 8.0) - 4.0); on = (c.y > 1.5 && c.y - 1.5 < tri) || c.y < 0.5 ? 1.0 : 0.0; acc = c.y > 1.5 && c.y - 1.5 < tri * 0.45 ? 1.0 : 0.0;',
    '    } else {', // keffiyeh: white cotton with the black woven net
    '      vec2 q = vUv * vec2(26.0, 18.0); float n1 = abs(fract(q.x + q.y) - 0.5), n2 = abs(fract(q.x - q.y) - 0.5);',
    '      float net = 1.0 - smoothstep(0.10, 0.18, min(n1, n2)); base = mix(uBase, uAccent, net * 0.9); specK = 0.0;',
    '    }',
    '    if (k < 2.5) {',
    '      float x = min(abs(f.x - f.y), abs(f.x + f.y - 1.0)), st = 1.0 - smoothstep(0.16, 0.30, x);',
    '      if (on < 0.5 || st < 0.25) discard;',
    '      base = (acc > 0.5 ? uAccent : uBase) * (0.72 + 0.38 * st); specK = 0.10;',
    '    }',
    '  }',
    '  if (uMat > 12.5 && uMat < 13.5) {', // water: slow ripples and travelling glints
    '    if (uKind > 1.5 && vUv.y > uPheno.x) discard;', // water reaches the far end only after travelling from the sluice
    '    float w1 = vnoise(vWorld.xz * 2.3 + vec2(uTime * 0.33, uTime * 0.21)), w2 = vnoise(vWorld.xz * 5.1 - vec2(uTime * 0.47, -uTime * 0.29));',
    '    if (uKind > 0.5) { float downstream = vUv.y - uTime * 1.30; w1 = vnoise(vec2(vUv.x * 1.65, downstream * 1.55)); w2 = vnoise(vec2(vUv.x * 4.5, downstream * 3.7)); }',
    '    base = mix(uBase, uAccent, smoothstep(0.30, 0.80, w1 * 0.6 + w2 * 0.4));',
    '    base += vec3(0.28, 0.34, 0.35) * smoothstep(0.66, 0.86, w1 * w2 * 1.5 + w2 * 0.35); specK = 0.5;',
    '  }',
    '  if (uMat > 6.5 && uMat < 7.5) { specK = 0.35; }', // glossy fruit
    '  if (uMat > 7.5 && uMat < 8.5) { gl_FragColor = vec4(uBase, uAlpha * (1.0 - smoothstep(uKind > 0.5 ? 0.08 : 0.55, 1.0, length(vUv - 0.5) * 2.0))); return; }', // soft shadow, ring or doorstep light
    '  if (uMat > 8.5 && uMat < 9.5) { unlit = 1.0; }',
    '#endif',
    '#if defined(G_BARK)',
    '  if (uMat > 10.5 && uMat < 11.5) {', // bark, by species
    '    if (clipsNearLens(0.49, 1.69)) discard;',
    '    float k = uKind, ar = vUv.x, al = vUv.y, yy = vWorld.y;',
    '    float wob = vnoise(vec2(ar * 7.0, yy * 1.3 + uSeed)) * 0.9;',
    '    float fur = 0.5 + 0.5 * sin((ar * 9.0 + wob + ((k > 0.5 && k < 1.5) ? yy * 0.9 : 0.0)) * 6.2832);',
    '    float plate = vnoise(vec2(ar * 10.0, yy * 4.0 + uSeed));',
    '    float fine = hash(floor(vec2(ar * 40.0, yy * 30.0)));',
    '    float bump = 0.0;',
    '    if (k < 0.5) {', // soft green stems, ribbed
    '      base = mix(uBase, uAccent, 0.4 + 0.3 * sin(ar * 37.7)); bump = sin(ar * 37.7) * 0.15;',
    '    } else if (k < 1.5) {', // olive: grey, deep twisting furrows, lichen
    '      float furO = 0.5 + 0.5 * sin((ar * 5.0 + vnoise(vec2(ar * 4.0, yy * 0.8 + uSeed)) * 2.6 + yy * 0.7) * 6.2832); fur = mix(fur, furO, 0.8);',
    '      float deep = smoothstep(0.70, 0.98, fur); base = mix(vec3(0.40,0.38,0.33), vec3(0.55,0.52,0.45), plate) * (1.0 - deep * 0.65) * (0.82 + 0.18 * smoothstep(0.0, 1.2, vH));',
    '      float lich = smoothstep(0.62, 0.80, vnoise(vec2(ar * 5.0 + 3.0, yy * 2.0))); base = mix(base, vec3(0.66,0.68,0.56), lich * 0.45);',
    '      bump = (fur - 0.5) * 0.9;',
    '    } else if (k < 2.5) {', // citrus: smooth grey-green
    '      base = mix(vec3(0.38,0.40,0.32), vec3(0.48,0.50,0.40), plate) * (0.94 + 0.08 * fine); bump = (fur - 0.5) * 0.15;',
    '    } else if (k < 3.5) {', // fig: smooth elephant grey, faint rings
    '      base = mix(vec3(0.56,0.55,0.50), vec3(0.66,0.65,0.60), plate) * (0.96 + 0.06 * sin(yy * 18.0 + ar * 2.0)); bump = sin(yy * 18.0) * 0.08;',
    '    } else if (k < 4.5) {', // grape: brown, peeling in long strips
    '      float strip = smoothstep(0.3, 0.7, vnoise(vec2(ar * 14.0, yy * 0.8 + uSeed)));',
    '      base = mix(vec3(0.30,0.22,0.15), vec3(0.50,0.38,0.26), strip) * (0.9 + 0.15 * fine); bump = (strip - 0.5) * 0.7;',
    '    } else if (k < 5.5) {', // pomegranate, lentisk: grey-brown, fine fissures
    '      base = mix(vec3(0.38,0.33,0.28), vec3(0.50,0.45,0.38), plate) * (1.0 - smoothstep(0.8, 0.97, fur) * 0.4); bump = (fur - 0.5) * 0.4;',
    '    } else if (k < 6.5) {', // almond: dark, cracked into small plates
    '      float crk = max(smoothstep(0.85, 0.98, fur), smoothstep(0.80, 0.95, abs(sin(yy * 9.0 + ar * 3.0))));',
    '      base = mix(vec3(0.24,0.20,0.18), vec3(0.36,0.31,0.28), plate) * (1.0 - crk * 0.5); bump = (0.5 - crk) * 0.6;',
    '    } else if (k < 7.5) {', // carob, oak: dark grey, checkered blocks
    '      float crk = max(smoothstep(0.82, 0.97, fur), smoothstep(0.85, 0.97, abs(sin(yy * 6.0 + floor(ar * 9.0) * 1.7))));',
    '      base = mix(vec3(0.28,0.27,0.25), vec3(0.42,0.40,0.36), plate) * (1.0 - crk * 0.55); bump = (0.5 - crk) * 0.8;',
    '    } else if (k < 8.5) {', // sumac, terebinth: grey-brown with pale lenticels
    '      base = mix(vec3(0.40,0.36,0.32), vec3(0.52,0.47,0.42), plate) + vec3(0.08) * step(0.96, hash(floor(vec2(ar * 30.0, yy * 14.0)))); bump = (fur - 0.5) * 0.2;',
    '    } else if (k < 9.5) {', // Aleppo pine: orange-red plates between dark fissures
    '      float pl = vnoise(vec2(ar * 6.0, yy * 2.5 + uSeed)); float crk = smoothstep(0.78, 0.96, fur);',
    '      base = mix(vec3(0.52,0.30,0.18), vec3(0.66,0.42,0.26), pl) * (1.0 - crk * 0.6); bump = (0.5 - crk) * 0.9;',
    '    } else {', // date palm: rings of old leaf bases
    '      float ring = 0.5 + 0.5 * sin(yy * 14.0 + sin(ar * 12.566) * 0.6);',
    '      base = mix(vec3(0.40,0.32,0.22), vec3(0.58,0.48,0.34), ring); bump = (ring - 0.5) * 0.9;',
    '    }',
    '    if (k > 0.5) base = mix(base, base * vec3(0.95, 1.08, 0.85), smoothstep(0.55, 1.0, al) * 0.25);',  // the newest wood at each tip is greener
    '    vec3 around = cross(vec3(0.0, 1.0, 0.0), N); if (dot(around, around) > 0.0001) N = normalize(N + normalize(around) * bump * 0.35);',
    '    specK = 0.03;',
    '  }',
    '  if (uMat > 9.5 && uMat < 10.5) {', // wood
    '    float gr = sin(vWorld.y * 18.0 + vnoise(vWorld.xz * 6.0) * 6.0) * 0.5 + 0.5;',
    '    base = mix(uBase, uAccent, gr * 0.6);',
    '  }',
    '#endif',
    '  base *= vTint;',
    '  if (uSnow > 0.001 && ((uMat > 0.5 && uMat < 3.5) || (uMat > 4.5 && uMat < 6.5) || (uMat > 9.5 && uMat < 11.5) || (uMat > 13.5 && uMat < 14.5))) {', // mountain snow settles on everything that faces up
    '    float up = smoothstep(0.30, 0.85, N.y), pt = smoothstep(0.30, 0.62, vnoise(vWorld.xz * 0.6) * 0.6 + vnoise(vWorld.xz * 3.1) * 0.4 + uSnow * 0.55 - 0.25);',
    '    float sk = (uMat > 0.5 && uMat < 1.5) ? 0.4 : 1.0;',
    '    base = mix(base, vec3(0.92, 0.94, 0.98), clamp(uSnow * up * pt * 1.3 * sk, 0.0, 0.95)); specK = mix(specK, 0.2, uSnow * up * pt * sk);',
    '  }',
    '  vec3 L = normalize(uSunDir);',
    '  float ndl = dot(N, L);',
    '  float d = max(ndl, 0.0);',
    '  if (uMat > 0.5 && uMat < 1.5) d = d * 0.72 + 0.38 * max(-dot(normalize(vNormal), L), 0.0);',
    '  if (uMat > 0.5 && uMat < 1.5 && uKind > 13.5 && uKind < 14.5) d = 0.45 + 0.4 * abs(dot(N, L));',
    '  if (uMat > 0.5 && uMat < 1.5 && uKind > 18.5 && uKind < 19.5) d = 0.12 + 0.88 * clamp((dot(N, L) + 0.35) / 1.35, 0.0, 1.0);',
    '  float sh = shadowAt(vWorld, max(ndl, 0.0), (uAO > 1.5 && uAO < 2.5) ? 0.004 : 0.0);',
    '  float ao = 1.0;',
    '  if (uAO > 0.5 && uAO < 1.5) {',
    '    float tt = floor((vWorld.y - 0.9) / 1.55 + 0.5);',
    '    if (uMat > 1.5 && uMat < 2.5) { float backZ = 4.5 - (tt + 1.0) * 5.2 - 0.012 * vWorld.x * vWorld.x; ao *= mix(0.52, 1.0, smoothstep(0.0, 1.7, vWorld.z - backZ)); }',
    '    else { float f = fract((vWorld.y - 0.9) / 1.55 + 1.0); ao *= mix(0.60, 1.0, smoothstep(0.0, 0.5, f)); }',
    '  }',
    '  if (uAO > 1.5 && uAO < 2.5) ao *= mix(0.50, 1.0, smoothstep(0.0, 2.2, vH));',
    '  if (uAO > 2.5 && uAO < 3.5) { float fz = 4.5 - 0.012 * vWorld.x * vWorld.x; ao *= mix(0.58, 1.0, smoothstep(0.0, 1.8, vWorld.z - fz)); }',
    '  vec3 hemi = mix(uGround, uSky, (uMat > 0.5 && uMat < 1.5 && uKind > 13.5 && uKind < 14.5) ? 0.8 : N.y * 0.5 + 0.5);',
    '  float spec = pow(max(dot(N, normalize(L + V)), 0.0), 24.0) * specK;',
    '  vec3 col = base * (hemi * 0.42 * ao + uSunCol * d * sh * 1.12) + uSunCol * spec * sh;',
    '  col += uSky * pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.10 * ao;',
    '  col = 1.0 - exp(-col * 1.40);',
    '  float lum = dot(col, vec3(0.299, 0.587, 0.114));',
    '  col = mix(vec3(lum), col, 1.14);',
    '  col = mix(col, base, unlit);',
    '  float dist = length(vWorld - uCam);',
    '  col = mix(col, uFog, smoothstep(uFogNear, uFogFar, dist));',
    '  gl_FragColor = vec4(grade(col), uAlpha);',
    '}'].join('\n');
  function compile(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  // the shader is compiled once per group of materials, each with only its own code paths: phone GPUs run
  // leaner shaders much better than one program that carries every material's branches
  E.inst = gl.getExtension('ANGLE_instanced_arrays');
  var lite = coarse ? '#define LITE_SHADOW\n' : '';
  var ATTR = ['aPos','aNormal','aUv','aI','aI2'];
  var UNI = ['uOff','uProj','uView','uTime','uSway','uRoot','uCam','uSunDir','uSunCol','uSky','uGround','uFog','uHorizon','uBase','uAccent','uMat','uSeed','uAlpha','uFogNear','uFogFar','uNight','uSnow','uShadow','uNoise','uLightVP','uShadowOn','uTexel','uAO','uRes','uYaw','uKind','uPheno','uWind'];
  function build(vsrc, fsrc, names) {
    var pr = gl.createProgram();
    gl.attachShader(pr, compile(gl.VERTEX_SHADER, vsrc)); gl.attachShader(pr, compile(gl.FRAGMENT_SHADER, fsrc));
    ATTR.forEach(function (n, i) { gl.bindAttribLocation(pr, i, n); });
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    var lc = { aPos:0, aNormal:1, aUv:2, aI:3, aI2:4 };
    names.forEach(function (n) { lc[n] = gl.getUniformLocation(pr, n); });
    return { prog:pr, loc:lc, gv:-1 };
  }
  E.progs = {};
  ['G_LEAF','G_GROUND','G_STONE','G_SKY','G_BARK','G_MISC'].forEach(function (g) {
    var head = '#define ' + g + '\n' + lite;
    E.progs[g] = build(head + vs, head + fs, UNI);
  });
  var first = E.progs.G_MISC;
  gl.useProgram(first.prog); E.cur = first;
  E.loc = first.loc; E.prog = first.prog; E.mainLoc = first.loc;
  // sun depth pass: positions only (placed, turned and leaned like the main pass), depth packed into RGBA
  var dvs = ['attribute vec3 aPos; attribute vec4 aI; attribute vec4 aI2; uniform mat4 uProj; uniform mat4 uView; uniform vec4 uOff; uniform float uYaw;',
    'void main(){ float yw = uYaw + aI2.x, cy = cos(yw), sy = sin(yw); vec3 q = aPos * uOff.w * aI.w;',
    '  vec3 p = vec3(cy * q.x + sy * q.z, q.y, -sy * q.x + cy * q.z) + uOff.xyz + aI.xyz;',
    '  float la = aI2.y * 2.399; p.xz += vec2(cos(la), sin(la)) * aI2.w * q.y; gl_Position = uProj * uView * vec4(p, 1.0); }'].join('\n');
  var dfs = ['precision highp float;',
    'void main(){ vec4 e = fract(vec4(1.0, 255.0, 65025.0, 16581375.0) * gl_FragCoord.z);',
    '  e -= e.yzww * vec4(1.0/255.0, 1.0/255.0, 1.0/255.0, 0.0); gl_FragColor = e; }'].join('\n');
  var D = build(dvs, dfs, ['uOff','uProj','uView','uYaw']);
  E.depthProg = D.prog; E.depthLoc = D.loc; E.depthLoc.aNormal = -1; E.depthLoc.aUv = -1;
  // instance attributes hold constants unless an instanced draw switches them on
  gl.vertexAttrib4f(3, 0, 0, 0, 1); gl.vertexAttrib4f(4, 0, 0, 1, 0);
  // the noise texture: 256x256 random values, tiling, smoothed by the sampler
  var nz = new Uint8Array(256 * 256), nrr = rng(9177);
  for (var ni = 0; ni < nz.length; ni++) nz[ni] = Math.floor(nrr() * 256);
  E.noiseTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, E.noiseTex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 256, 256, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, nz);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.activeTexture(gl.TEXTURE0);
  E.setG('uNoise', '1i', 1); E.setG('uShadow', '1i', 0);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  return gl;
};

// Split only when 32-bit indices are unavailable; retain every original triangle.
E.split16 = function (mesh) {
  var chunks = [], map = new Map(), pos = [], normal = [], uv = [], indices = [];
  function flush() {
    if (!indices.length) return;
    chunks.push({ positions:new Float32Array(pos), normals:new Float32Array(normal), uvs:new Float32Array(uv), indices:indices });
    map = new Map(); pos = []; normal = []; uv = []; indices = [];
  }
  for (var i = 0; i < mesh.indices.length; i += 3) {
    var tri = [mesh.indices[i],mesh.indices[i+1],mesh.indices[i+2]], need = 0;
    for (var j = 0; j < 3; j++) if (!map.has(tri[j])) need++;
    if (map.size + need > 65535) flush();
    for (j = 0; j < 3; j++) {
      var old = tri[j], index = map.get(old);
      if (index === undefined) {
        index = map.size; map.set(old,index);
        for (var a = 0; a < 3; a++) { pos.push(mesh.positions[old*3+a]); normal.push(mesh.normals[old*3+a]); }
        uv.push(mesh.uvs[old*2],mesh.uvs[old*2+1]);
      }
      indices.push(index);
    }
  }
  flush(); return chunks;
};
E.upload = function (mesh) {
  var gl = E.gl;
  if (!mesh || !mesh.indices || !mesh.indices.length) return null;
  var verts = mesh.positions.length / 3, idx = mesh.indices, maxI = 0;
  for (var i = 0; i < idx.length; i++) if (idx[i] > maxI) maxI = idx[i];
  var big = maxI > 65535;
  if (big && !E.uint) {
    var chunks = E.split16(mesh).map(function (part) { return E.upload(part); });
    return { chunks:chunks, verts:chunks.reduce(function (n,o) { return n+o.verts; },0), count:idx.length };
  }
  var o = { pos:gl.createBuffer(), norm:gl.createBuffer(), uv:gl.createBuffer(), idx:gl.createBuffer(), count:idx.length, type: big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
  E._mesh = null;
  gl.bindBuffer(gl.ARRAY_BUFFER, o.pos); gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, o.norm); gl.bufferData(gl.ARRAY_BUFFER, mesh.normals, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, o.uv); gl.bufferData(gl.ARRAY_BUFFER, mesh.uvs, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, o.idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, big ? new Uint32Array(idx) : new Uint16Array(idx), gl.STATIC_DRAW);
  o.verts = verts;
  return o;
};
// ---------- sun shadows ----------
E.shadowInit = function (size) {
  var gl = E.gl, sm = { size:size };
  sm.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, sm.tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  sm.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, sm.rb);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, size, size);
  sm.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, sm.fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sm.tex, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, sm.rb);
  sm.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, null);
  E.sm = sm; return sm;
};
// frame-wide settings (camera, sun, fog...) are stored once and handed to each program the first time it draws
E.G = {}; E.gver = 0;
E.setG = function (n, t, v) { E.G[n] = [t, v && v.length ? Array.prototype.slice.call(v) : v]; E.gver++; };
function applyG(pr) {
  if (pr.gv === E.gver) return;
  var gl = E.gl, L = pr.loc;
  for (var n in E.G) {
    var l = L[n]; if (!l) continue;
    var t = E.G[n][0], v = E.G[n][1];
    if (t === '1f') gl.uniform1f(l, v); else if (t === '1i') gl.uniform1i(l, v); else if (t === '2f') gl.uniform2fv(l, v);
    else if (t === '3f') gl.uniform3fv(l, v); else if (t === 'm4') gl.uniformMatrix4fv(l, false, v);
  }
  pr.gv = E.gver;
}
var GROUP = { 1:'G_LEAF', 2:'G_GROUND', 5:'G_GROUND', 6:'G_GROUND', 3:'G_STONE', 4:'G_SKY', 10:'G_BARK', 11:'G_BARK' };
E.pass = 'main';
function pick(mat) {
  if (E.pass !== 'main') return;
  var pr = E.progs[GROUP[mat || 0] || 'G_MISC'];
  if (E.cur !== pr) { E.gl.useProgram(pr.prog); E.cur = pr; E.loc = pr.loc; }
  applyG(pr);
}
// the view frustum as six planes, and a sphere test against it
E.frustum = function (m) {
  var P = [];
  function pl(a, b, c, d) { var l = Math.hypot(a, b, c) || 1; P.push([a / l, b / l, c / l, d / l]); }
  pl(m[3] + m[0], m[7] + m[4], m[11] + m[8], m[15] + m[12]); pl(m[3] - m[0], m[7] - m[4], m[11] - m[8], m[15] - m[12]);
  pl(m[3] + m[1], m[7] + m[5], m[11] + m[9], m[15] + m[13]); pl(m[3] - m[1], m[7] - m[5], m[11] - m[9], m[15] - m[13]);
  pl(m[3] + m[2], m[7] + m[6], m[11] + m[10], m[15] + m[14]); pl(m[3] - m[2], m[7] - m[6], m[11] - m[10], m[15] - m[14]);
  return P;
};
E.sphereIn = function (P, x, y, z, r) { for (var i = 0; i < 6; i++) { var p = P[i]; if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r) return false; } return true; };
E.shadowBegin = function (lightView, lightProj) {
  var gl = E.gl, sm = E.sm;
  gl.bindTexture(gl.TEXTURE_2D, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, sm.fb); gl.viewport(0, 0, sm.size, sm.size);
  gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(E.depthProg); E.loc = E.depthLoc; E._mesh = null; E.pass = 'depth'; E.cur = null;
  gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
  gl.uniformMatrix4fv(E.loc.uProj, false, lightProj); gl.uniformMatrix4fv(E.loc.uView, false, lightView);
  gl.disable(gl.BLEND);
};
E.shadowEnd = function () {
  var gl = E.gl;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  E.pass = 'main'; E.cur = null; E._mesh = null; gl.enable(gl.BLEND);
};
E.free = function (o) {
  if (!o) return; if (o.chunks) { o.chunks.forEach(E.free); return; } var gl = E.gl; if (E._mesh === o) E._mesh = null;
  gl.deleteBuffer(o.pos); gl.deleteBuffer(o.norm); gl.deleteBuffer(o.uv); gl.deleteBuffer(o.idx);
};
var ZERO4 = [0,0,0,0], ZERO3 = [0,0,0];
// Each draw only sends the settings that differ from the last draw, and only rebinds the mesh when it changes:
// most of a frame's cost on a phone is these calls, not the drawing. The cache lives on each program's
// uniform table, and the mesh binding is forgotten whenever anything else binds buffers or switches program.
var OFF0 = [0,0,0,1];
function u1(c, gl, l, n, v) { if (c[n] !== v) { c[n] = v; gl.uniform1f(l, v); } }
function u3(c, gl, l, n, v) { var p = c[n]; if (!p || p[0] !== v[0] || p[1] !== v[1] || p[2] !== v[2]) { c[n] = [v[0], v[1], v[2]]; gl.uniform3fv(l, v); } }
function u4(c, gl, l, n, v) { var p = c[n]; if (!p || p[0] !== v[0] || p[1] !== v[1] || p[2] !== v[2] || p[3] !== v[3]) { c[n] = [v[0], v[1], v[2], v[3]]; gl.uniform4fv(l, v); } }
E.forgetMesh = function () { E._mesh = null; };
E.draw = function (o, base, accent, mat, opt) {
  if (!o) return;
  if (o.chunks) { o.chunks.forEach(function (part) { E.draw(part,base,accent,mat,opt); }); return; }
  pick(mat);
  var gl = E.gl, loc = E.loc, c = loc.__cache || (loc.__cache = {});
  opt = opt || {};
  if (loc.uBase) {
    u3(c, gl, loc.uBase, 'b', base); u3(c, gl, loc.uAccent, 'a', accent || base);
    u1(c, gl, loc.uMat, 'm', mat || 0); u1(c, gl, loc.uSeed, 's', opt.seed || 0); u1(c, gl, loc.uAlpha, 'al', opt.alpha == null ? 1 : opt.alpha);
    u1(c, gl, loc.uSway, 'sw', opt.sway || 0); u1(c, gl, loc.uAO, 'ao', opt.ao || 0);
    u1(c, gl, loc.uKind, 'k', opt.kind || 0); u4(c, gl, loc.uPheno, 'ph', opt.pheno || ZERO4);
    if (opt.root) u3(c, gl, loc.uRoot, 'r', opt.root);
  }
  u4(c, gl, loc.uOff, 'o', opt.off || OFF0);
  u1(c, gl, loc.uYaw, 'y', opt.yaw || 0);
  bindMesh(gl, o, loc);
  gl.drawElements(gl.TRIANGLES, o.count, o.type, 0);
};
// every program uses the same attribute slots, so a bound mesh stays bound across program switches
function bindMesh(gl, o, loc) {
  if (E._mesh !== o || E._meshPass !== E.pass) {
    gl.bindBuffer(gl.ARRAY_BUFFER, o.pos); gl.enableVertexAttribArray(loc.aPos); gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);
    if (loc.aNormal >= 0) { gl.bindBuffer(gl.ARRAY_BUFFER, o.norm); gl.enableVertexAttribArray(loc.aNormal); gl.vertexAttribPointer(loc.aNormal, 3, gl.FLOAT, false, 0, 0); }
    if (loc.aUv >= 0) { gl.bindBuffer(gl.ARRAY_BUFFER, o.uv); gl.enableVertexAttribArray(loc.aUv); gl.vertexAttribPointer(loc.aUv, 2, gl.FLOAT, false, 0, 0); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, o.idx);
    E._mesh = o; E._meshPass = E.pass;
  }
}
// many copies of one mesh in one call: an instance buffer holds 8 floats per copy
// (x, y, z, scale, turn, leaf-id offset, tint, lean)
E.makeInst = function (data) { var gl = E.gl, b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); E._mesh = null; return b; };
E.fillInst = function (b, data, n) { var gl = E.gl; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, n * 8)); E._mesh = null; };
E.freeInst = function (b) { if (b) E.gl.deleteBuffer(b); };
E.drawInst = function (o, inst, n, base, accent, mat, opt) {
  if (!o || !n || !inst) return;
  if (o.chunks) { o.chunks.forEach(function (part) { E.drawInst(part,inst,n,base,accent,mat,opt); }); return; }
  var X = E.inst; if (!X) return;
  pick(mat);
  var gl = E.gl, loc = E.loc, c = loc.__cache || (loc.__cache = {});
  opt = opt || {};
  if (loc.uBase) {
    u3(c, gl, loc.uBase, 'b', base); u3(c, gl, loc.uAccent, 'a', accent || base);
    u1(c, gl, loc.uMat, 'm', mat || 0); u1(c, gl, loc.uSeed, 's', opt.seed || 0); u1(c, gl, loc.uAlpha, 'al', 1);
    u1(c, gl, loc.uSway, 'sw', 0); u1(c, gl, loc.uAO, 'ao', opt.ao || 0);
    u1(c, gl, loc.uKind, 'k', opt.kind || 0); u4(c, gl, loc.uPheno, 'ph', opt.pheno || ZERO4);
    u3(c, gl, loc.uRoot, 'r', ZERO3);
  }
  u4(c, gl, loc.uOff, 'o', OFF0); u1(c, gl, loc.uYaw, 'y', 0);
  bindMesh(gl, o, loc);
  gl.bindBuffer(gl.ARRAY_BUFFER, inst);
  gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 32, 0); X.vertexAttribDivisorANGLE(3, 1);
  gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 32, 16); X.vertexAttribDivisorANGLE(4, 1);
  X.drawElementsInstancedANGLE(gl.TRIANGLES, o.count, o.type, 0, n);
  X.vertexAttribDivisorANGLE(3, 0); X.vertexAttribDivisorANGLE(4, 0);
  gl.disableVertexAttribArray(3); gl.disableVertexAttribArray(4);
  gl.vertexAttrib4f(3, 0, 0, 0, 1); gl.vertexAttrib4f(4, 0, 0, 1, 0);
  E._mesh = null;
};

})();

