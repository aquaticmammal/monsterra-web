
/* ~AL_RASHID_SHIFT_LEDGER_V1~ */
;(function (w, d) {
  'use strict';
  var KEY = 'bahr.shift.alrashid.v1', VERSION = 1, MAX = 2048;
  var loaded = false, durable = true, reason = 'ready', memory = null;
  var seen = null, dirty = false, protectedFormat = false, issue = null;
  var GOAL = ['quay','market','market','bench','bench','quay','done'];
  function object(o){ return !!o && typeof o === 'object' && !Array.isArray(o); }
  function range(n,lo,hi){return typeof n === 'number' && isFinite(n) && n >= lo && n <= hi;}
  function member(v,a){return a.indexOf(v) >= 0;}
  function copy(v){return v===null ? null : JSON.parse(JSON.stringify(v));}
  function cleanTravel(t) {
    if(!object(t)||!member(t.mode,['foot','drive'])||!member(t.stop,['quay','market',null])||
       typeof t.parked!=='boolean'||!range(t.carS,0,1089.4872084318683)||t.carS===1089.4872084318683||!range(t.footX,-185.07839878,254.58494715)||
       !range(t.look,-Math.PI*2,Math.PI*2)||!range(t.tilt,-0.78,0.62)) return false;
    if(t.parked?t.stop===null:(t.stop!==null||t.mode!=='drive')) return false;
    return {mode:t.mode,stop:t.stop,parked:t.parked,carS:t.carS,footX:t.footX,look:t.look,tilt:t.tilt};
  }
  function clean(s){
    if(!object(s)||!object(s.mission)||typeof s.complete!=='boolean'||!range(s.clock,0,360)) return null;
    var m=s.mission, t=cleanTravel(s.travel);
    if(!range(m.phase,0,6)||Math.floor(m.phase)!==m.phase||m.leg!==GOAL[m.phase]||t===false) return null;
    if((m.phase===6)!==s.complete || (m.leg==='done')!==s.complete) return null;
    return {mission:{phase:m.phase,leg:m.leg},travel:t,clock:s.clock===360?0:s.clock,complete:s.complete};
  }
  function parse(raw) {
    if(raw===null) return {kind:'empty',data:null};
    if(typeof raw!=='string') return {kind:'corrupt',data:null};
    if(raw.length>MAX) return {kind:'oversize-save',data:null};
    try {
      var e=JSON.parse(raw);
      if(!object(e)||!range(e.v,0,2147483647)||Math.floor(e.v)!==e.v) return {kind:'corrupt',data:null};
      if(e.v!==VERSION) return {kind:e.v>VERSION?'newer-save':'older-save',data:null};
      var s=clean(e.data); return {kind:s?'saved':'corrupt',data:s};
    } catch(ignore){return {kind:'corrupt',data:null};}
  }
  function noDisk(e){durable=false;reason=e&&e.name==='QuotaExceededError'?'storage-full':'storage-unavailable';}
  function load(){
    if(loaded) return; loaded=true;
    try {
      var raw=w.localStorage.getItem(KEY), p=parse(raw); seen=raw; memory=p.data;
      protectedFormat=p.kind==='newer-save'||p.kind==='oversize-save';
      durable=!protectedFormat; reason=p.kind==='empty'?'ready':p.kind;
    } catch(e){noDisk(e);}
  }
  function get(){load();return copy(memory);}
  function write(input){
    load();var s=clean(input);issue=null;
    if(!s){issue='invalid-checkpoint';return false;}
    // A stale unload callback must not undo a completed exchange. Starting another
    // shift deliberately clears this record; its finished predecessor has no side effects.
    if(memory && (memory.complete && s.complete || s.mission.phase<memory.mission.phase)){
      if(memory.complete && s.complete && !dirty) return durable;
      if(!memory.complete||!s.complete){issue='stale-phase';return false;}
      s=memory;  // retry a previously blocked completion without replaying it
    }
    var encoded=JSON.stringify({v:VERSION,data:s});
    if(protectedFormat){memory=s;dirty=true;return false;}
    try{
      var disk=w.localStorage, current=disk.getItem(KEY);
      if(current!==seen){
        var other=parse(current);
        if(other.kind==='newer-save'||other.kind==='oversize-save'){
          protectedFormat=true;durable=false;reason=other.kind;memory=s;dirty=true;return false;
        }
        // Two open copies of the game: first writer keeps its checkpoint. A
        // stale second copy can continue in memory but cannot undo another's shift.
        durable=false;reason='other-session';memory=s;dirty=true;return false;
      }
      if(current!==encoded) disk.setItem(KEY,encoded); // atomic single-key replacement
      seen=encoded;memory=s;durable=true;dirty=false;reason='saved';return true;
    }catch(e){noDisk(e);memory=s;dirty=true;return false;}
  }
  function clear(){
    load();issue=null;
    if(protectedFormat){memory=null;dirty=true;return false;}
    try {
      var disk=w.localStorage,now=disk.getItem(KEY);
      if(now!==seen){memory=null;dirty=true;durable=false;reason='other-session';return false;}
      if(now!==null) disk.removeItem(KEY);
      seen=null;memory=null;durable=true;dirty=false;reason='ready';return true;
    } catch(e){noDisk(e);memory=null;dirty=true;return false;}
  }
  function status(){load();return {persistent:durable,reason:reason,issue:issue};}
  w.BahrShiftSave={read:get,write:write,clear:clear,status:status};
  function parkRecord(){
    var job=w.BahrShiftWork;
    if(job && typeof job.checkpoint==='function')job.checkpoint();
  }
  // Capture before dismount/scene reset listeners; no periodic timer or simulation.
  w.addEventListener('pagehide',parkRecord,true);
  d.addEventListener('visibilitychange',function(){if(d.hidden)parkRecord();},true);
})(window,document);
// Bahr Ghazza renderer: forked from Zaytouna v168 (renderer + plant grammars), with a sea material group
// (G_SEA) added: 15 sea surface, 16 fish, 17 sand and seabed, 18 painted wooden hulls.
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
  // the same sums as cross(sub(b, a), sub(c, a)) and norm(), written out so a big mesh makes no garbage
  var i, P = this.p, N = this.n, I = this.idx;
  for (i = 0; i < I.length; i += 3) {
    var ia = I[i]*3, ib = I[i+1]*3, ic = I[i+2]*3;
    var ux = P[ib]-P[ia], uy = P[ib+1]-P[ia+1], uz = P[ib+2]-P[ia+2];
    var vx = P[ic]-P[ia], vy = P[ic+1]-P[ia+1], vz = P[ic+2]-P[ia+2];
    var nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx;
    N[ia]+=nx; N[ia+1]+=ny; N[ia+2]+=nz;
    N[ib]+=nx; N[ib+1]+=ny; N[ib+2]+=nz;
    N[ic]+=nx; N[ic+1]+=ny; N[ic+2]+=nz;
  }
  for (i = 0; i < N.length; i += 3) {
    var l = Math.sqrt(N[i]*N[i]+N[i+1]*N[i+1]+N[i+2]*N[i+2]) || 1;
    N[i]=N[i]/l; N[i+1]=N[i+1]/l; N[i+2]=N[i+2]/l;
  }
  return { positions:new Float32Array(this.p), normals:new Float32Array(this.n), uvs:new Float32Array(this.uv), indices:this.p.length <= 196608 ? new Uint16Array(this.idx) : new Uint32Array(this.idx) };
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
  // Concatenate directly into final storage. No four intermediary growable arrays / second attribute copy.
  var np=0,nn=0,nu=0,ni=0,i,m;
  for(i=0;i<list.length;i++){m=list[i];if(m&&m.positions){np+=m.positions.length;nn+=m.normals.length;nu+=m.uvs.length;ni+=m.indices.length;}}
  var p=new Float32Array(np),n=new Float32Array(nn),u=new Float32Array(nu),ix=np<=196608?new Uint16Array(ni):new Uint32Array(ni);
  np=nn=nu=ni=0;
  for(i=0;i<list.length;i++){m=list[i];if(!m||!m.positions)continue;
    p.set(m.positions,np);n.set(m.normals,nn);u.set(m.uvs,nu);
    var base=np/3;for(var j=0;j<m.indices.length;j++)ix[ni+j]=base+m.indices[j];
    np+=m.positions.length;nn+=m.normals.length;nu+=m.uvs.length;ni+=m.indices.length;
  }
  return {positions:p,normals:n,uvs:u,indices:ix};
}
E.MeshBuilder = MeshBuilder; E.combineMeshes = combineMeshes; E.appendMesh = appendMesh;

// low-detail mode for plants seen from far away: thinner meshes, same silhouette
// Trig is invariant across all rows of a circular tube, including the duplicate UV seam.
// Keep doubles: prematurely rounding cos/sin would change generated normals after a translated bake.
var ringCache=Object.create(null);
function ringTerms(sides){
  var baked=ringCache[sides];if(baked)return baked;
  var a=new Float64Array((sides+1)*3);
  for(var i=0;i<=sides;i++){var x=i/sides*Math.PI*2,j=i*3;a[j]=x;a[j+1]=Math.cos(x);a[j+2]=Math.sin(x);}
  if(sides<=128)ringCache[sides]=a;
  return a;
}
var LOD = 0;
E.setLOD = function (n) { LOD = n || 0; };
function makeTube(pathFn, radiusFn, sides, rings, frameFn, radius2) {
  if (LOD) { sides = Math.max(3, Math.round(sides * 0.5)); rings = Math.max(1, Math.ceil(rings * 0.5)); }
  // one extra column closes the ring with u = 1, so bark patterns run round the stem without a seam
  var b = new MeshBuilder(), circle = ringTerms(sides), stride = sides+1, r, i;
  // the same sums as add(c, add(mul(side, cos*rr), mul(inward, sin*rr))), in the same order, without the garbage
  var P3 = [0, 0, 0], UV = [0, 0];
  for (r = 0; r <= rings; r++) {
    var t2 = r / rings, c2 = pathFn(t2), f2 = frameFn(t2), rad2 = radiusFn ? radiusFn(t2) : 0, S2 = f2.side, N2 = f2.inward;
    for (i = 0; i <= sides; i++) {
      var j2 = i*3, a2 = circle[j2], rr2 = radius2 ? radius2(t2, a2) : rad2, ca = circle[j2+1]*rr2, sa = circle[j2+2]*rr2;
      P3[0] = c2[0] + (S2[0]*ca + N2[0]*sa); P3[1] = c2[1] + (S2[1]*ca + N2[1]*sa); P3[2] = c2[2] + (S2[2]*ca + N2[2]*sa);
      UV[0] = i / sides; UV[1] = t2;
      b.add(P3, UV);
    }
  }
  for (r = 0; r < rings; r++) for (i = 0; i < sides; i++) { var v2=r*stride+i; b.quad(v2,v2+stride,v2+stride+1,v2+1); }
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
// An upright tube, path(u) = [x, yAt(u), z] with yAt rising and side hint [1, 0, 0]: the frame of a straight upright
// path is the same everywhere, so the corners are the sums tube() makes, and the normals, uvs and triangles are
// taken from one tube made at the origin (unitYAt) under key and shared. Only for appendMesh, which copies.
var UPRIGHT = {};
function uprightTube(key, x, z, yAt, unitYAt, radiusFn, sides, rings) {
  if (LOD) return tube(function (u) { return [x, yAt(u), z]; }, radiusFn, sides, rings, [1, 0, 0]);
  var u0 = UPRIGHT[key] || (UPRIGHT[key] = tube(function (u) { return [0, unitYAt(u), 0]; }, radiusFn, sides, rings, [1, 0, 0]));
  var P = new Float32Array(u0.positions.length), k = 0, circle=ringTerms(sides);
  for (var r = 0; r <= rings; r++) {
    var t = r / rings, Y = yAt(t), rr = radiusFn ? radiusFn(t) : 0;
    for (var i = 0; i <= sides; i++) { var ca = circle[i*3+1]*rr, sa = circle[i*3+2]*rr; P[k++] = x + ca; P[k++] = Y; P[k++] = z + (-sa); }
  }
  return { positions:P, normals:u0.normals, uvs:u0.uvs, indices:u0.indices };
}
E.uprightTube = uprightTube;
// Each existing tank gets one stable muted finish. Source UVs/shapes are shared, so don't edit cached tube templates.
var tankUvCache = Object.create(null), tankShade=[.073,.128,.195,.265,.704,.768,.825,.879], tankWarm=[-.003,.001,.007,.013,.008,.016,.025,.034];
E.roofTankFinish=function(x,z,dark){
  var h=Math.imul(Math.round(x*8),73244475)^Math.imul(Math.round(z*8),668265263);
  h=Math.imul(h^(h>>>16),2246822507);var n=(h^(h>>>13))&15;
  return (dark?0:4)+(n<4?0:n<10?1:n<14?2:3);
};
E.roofTankMesh=function(mesh,k){
  var key=mesh.uvs.length+'_'+k, uv=tankUvCache[key];
  if(!uv){uv=tankUvCache[key]=new Float32Array(mesh.uvs.length);for(var i=0;i<uv.length;i+=2){uv[i]=tankShade[k];uv[i+1]=-2-tankWarm[k];}}
  // uprightTube returns a fresh mesh wrapper even when its vertex data aliases a cached shape.
  mesh.uvs=uv;return mesh;
};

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

var orbCache=[];
function createOrb(position, radius, squash) {
  var lat=LOD?3:5,lon=LOD?6:9,k=LOD?1:0,unit=orbCache[k],b=new MeshBuilder(),sq=squash||1,stride=lon;
  if(!unit){var terms=ringTerms(lon);unit=orbCache[k]=new Float64Array((lat+1)*lon*3);
    for(var r=0;r<=lat;r++){var phi=-Math.PI*.5+r/lat*Math.PI,h=Math.cos(phi),v=Math.sin(phi);
      for(var i=0;i<lon;i++){var n=(r*lon+i)*3;unit[n]=h*terms[i*3+1];unit[n+1]=v;unit[n+2]=h*terms[i*3+2];}}}
  for(var r=0;r<=lat;r++)for(var i=0;i<lon;i++){var n=(r*stride+i)*3;
    b.p.push(position[0]+unit[n]*radius,position[1]+unit[n+1]*radius*sq,position[2]+unit[n+2]*radius);
    b.n.push(0,0,0);b.uv.push(i/lon,r/lat);}
  for(r=0;r<lat;r++)for(i=0;i<lon;i++){var j=(i+1)%lon,o=r*stride;b.quad(o+i,o+stride+i,o+stride+j,o+j);}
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
// Handled fish boxes are built once into the two existing crate batches. Four open-back
// molded faces, rim, and genuine hand holes. No per-box meshes, alpha masks or update loop.
E.quayHandledBin=function(b,x,y,z,rot,w,h,d){
  var cr=Math.cos(rot),sr=Math.sin(rot),X=w*.5,Z=d*.5;
  function pt(u,v,k){return b.add([x+u*cr-v*sr,y+k,z+u*sr+v*cr],[u/w+.5,k/h]);}
  function panel(x0,z0,x1,z1,lo,hi){
    b.quad(pt(x0,z0,lo),pt(x1,z1,lo),pt(x1,z1,hi),pt(x0,z0,hi));
  }
  function longFace(s){
    var zz=s*Z, left=s*X,right=-s*X, a=s*w*.19,c=-s*w*.19;
    panel(left,zz,right,zz,0,h*.54);panel(left,zz,right,zz,h*.85,h);
    panel(left,zz,a,zz,h*.54,h*.85);panel(c,zz,right,zz,h*.54,h*.85);
  }
  longFace(-1);longFace(1);
  panel(X,-Z,X,Z,0,h);panel(-X,Z,-X,-Z,0,h);
  var rim=[[[-X,-Z],[X,-Z]],[[X,-Z],[X,Z]],[[X,Z],[-X,Z]],[[-X,Z],[-X,-Z]]];
  for(var j=0;j<4;j++){var a=rim[j][0],c=rim[j][1];
    b.quad(pt(a[0],a[1],h),pt(c[0],c[1],h),pt(c[0]*.91,c[1]*.88,h),pt(a[0]*.91,a[1]*.88,h));
  }
};
// One silvery ridge and a translucent-looking forked profile, not a rectangular fish.
// Six lit triangles replace five box faces in the fixed market stalls.
E.quayCounterFish=function(b,x,y,z,len,w,rot){
  var cr=Math.cos(rot),sr=Math.sin(rot);
  function pt(u,v,h){return b.add([x+u*len*cr-v*w*sr,y+h,z+u*len*sr+v*w*cr],[u+.5,v+.5]);}
  var head=pt(.5,0,0),l=pt(.12,.5,0),r=pt(.12,-.5,0),ridge=pt(.06,0,w*.27),neck=pt(-.29,0,.005),
    t0=pt(-.50,.35,0),tm=pt(-.43,0,.005),t1=pt(-.50,-.35,0);
  b.tri(head,l,ridge);b.tri(ridge,l,neck);b.tri(head,ridge,r);b.tri(r,ridge,neck);
  b.tri(neck,t0,tm);b.tri(neck,tm,t1);
};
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
  stems.push(tube(trunk, function(s){ return scale * (0.11 + 0.05 * m) * (1 - s * 0.18) * (1 + 0.10 * Math.abs(Math.sin(s * 40))); }, P.lod ? 5 : 7, P.lod ? 8 : 22, [1,0,0]));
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
    var pairs = P.lod ? 5 : 9, lw = P.lod ? 2.0 : 1;   // a far palm: fewer, broader leaflets that fill the same frond
    for (var j = 1; j <= pairs; j++) {
      var s = j / (pairs + 1), p = frond(s);
      var tang = norm(sub(frond(Math.min(1, s + 0.03)), p));
      for (var sd = -1; sd <= 1; sd += 2) {
        var ax = norm(add(mul(side, sd * 0.85), add(mul(tang, 0.55), [0, -0.12, 0])));
        var f = faceLeaf(ax, side);
        leaves.push(createTreeLeafMesh(p, ax, f.w, f.n, scale * (0.30 + 0.22 * Math.sin(s * Math.PI)) * (0.6 + 0.4 * m) * (P.lod ? 1.1 : 1), scale * 0.035 * lw, a + j, m));
      }
    }
  }
  if (g > 1.4) {
    for (var c = 0; c < 4; c++) {
      var ca = P.seed + c * 1.57;
      var hang = add(crown, [Math.cos(ca) * scale * 0.22, -scale * 0.12, Math.sin(ca) * scale * 0.22]);
      if (P.lod) { fruit.push(createOrb(add(hang, [0, -scale * 0.16, 0]), scale * 0.11, 1.7)); continue; }   // far away a bunch of dates is one hanging lump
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

// The same spectrum drives the sea vertices and the hulls resting on them.
var seaWaves = [
  [0.22,1.00,0.21,0.80,0.18],
  [-0.62,0.78,0.37,1.07,0.09],
  [0.78,0.63,0.61,1.37,0.05],
  [-0.15,0.99,1.13,1.86,0.022]
].map(function (wave) {
  var length = Math.hypot(wave[0],wave[1]);
  return [wave[0]/length,wave[1]/length,wave[2],wave[3],wave[4]];
});
E.waveHeight = function (x,z,t,swell) {
  var amp = swell*(0.78 + 0.22*Math.sin(x*.011+z*.017+t*.07)*Math.sin(x*.023-z*.007-t*.05));
  var h=0;
  for(var i=0;i<seaWaves.length;i++) {
    var w=seaWaves[i];
    h+=w[4]*Math.sin((x*w[0]+z*w[1])*w[2]-t*w[3]);
  }
  return amp*h;
};
function waveVector(i) {
  return 'vec4('+seaWaves.map(function (wave) { return wave[i].toFixed(8); }).join(',')+')';
}

// ---------- the fine sea (water quality "fine") ----------
// Trochoidal swells: the water moves in circles, so crests sharpen and troughs widen. They roll in from the
// west-north-west toward the shore. [dir x, dir z, k, amplitude] ; speed follows deep-water dispersion.
// The fine sea mesh is denser (E.SEA_HQ), and each wave fades out where the mesh is too coarse to carry it.
E.SEA_HQ = { nx:340, nz:230 };
var hqWaves = [
  [0.22, 1.00, 0.110, 0.34], [-0.48, 0.88, 0.180, 0.20], [0.62, 0.78, 0.29, 0.12],
  [-0.12, 0.99, 0.47, 0.065], [0.85, 0.52, 0.74, 0.035], [-0.70, 0.71, 1.05, 0.022]
].map(function (w) { var l = Math.hypot(w[0], w[1]); return [w[0] / l, w[1] / l, w[2], w[3], Math.sqrt(9.8 * w[2]) * 0.72]; });
var HQ_STEEP = 0.62;
// grid spacing of the fine mesh at a point (same warp as harbour.js buildSea)
function hqSpacing(x, z) {
  var tx = Math.pow(Math.min(1, Math.abs(x) / 900), 1 / 1.7), tz = Math.pow(Math.min(1, Math.max(0.001, (z + 900) / 1120)), 1 / 0.76);
  return Math.max(1530 * Math.pow(Math.max(tx, 0.02), 0.7) * 2 / E.SEA_HQ.nx, 851.2 * Math.pow(tz, -0.24) / E.SEA_HQ.nz);
}
function hqFade(k, sp) { var r = (6.2832 / k) / sp; return r <= 3 ? 0 : r >= 5 ? 1 : (r - 3) / 2; }
function hqAmp(x, z, t, swell) { return swell * (0.78 + 0.22 * Math.sin(x * .011 + z * .017 + t * .07) * Math.sin(x * .023 - z * .007 - t * .05)); }
// height of the fine sea at world (x, z): find the rest point that the circling water carried here, then its height
E.waveHeightHQ = function (x, z, t, swellAt) {
  var rx = x, rz = z, sp = hqSpacing(x, z), i, w, f, a, n = hqWaves.length;
  for (var it = 0; it < 3; it++) {
    var A = hqAmp(rx, rz, t, swellAt(rx, rz)), dx = 0, dz = 0;
    for (i = 0; i < n; i++) { w = hqWaves[i]; a = A * w[3] * hqFade(w[2], sp); f = w[2] * (rx * w[0] + rz * w[1]) - t * w[4];
      var Q = HQ_STEEP / (w[2] * w[3] * n); dx += Q * a * w[0] * Math.cos(f); dz += Q * a * w[1] * Math.cos(f); }
    rx = x - dx; rz = z - dz;
  }
  var A2 = hqAmp(rx, rz, t, swellAt(rx, rz)), h = 0;
  for (i = 0; i < n; i++) { w = hqWaves[i]; h += A2 * w[3] * hqFade(w[2], sp) * Math.sin(w[2] * (rx * w[0] + rz * w[1]) - t * w[4]); }
  return h;
};
// GLSL for the fine swells, written out wave by wave (GLSL ES 1.0 has no constant arrays)
function hqVertexGLSL() {
  var n = hqWaves.length, s = [
    '    vec2 rest = p.xz;',
    '    float A = aUv.x * (0.78 + 0.22 * sin(rest.x * 0.011 + rest.y * 0.017 + uTime * 0.07) * sin(rest.x * 0.023 - rest.y * 0.007 - uTime * 0.05));',
    '    float tx = pow(min(1.0, abs(rest.x) / 900.0), 1.0 / 1.7), tz = pow(clamp((rest.y + 900.0) / 1120.0, 0.001, 1.0), 1.0 / 0.76);',
    '    float sp = max(1530.0 * pow(max(tx, 0.02), 0.7) * 2.0 / ' + E.SEA_HQ.nx.toFixed(1) + ', 851.2 * pow(tz, -0.24) / ' + E.SEA_HQ.nz.toFixed(1) + ');',
    '    vec3 dsp = vec3(0.0); vec3 nn = vec3(0.0, 1.0, 0.0); float a, f, wa, Q, top = 0.0;'];
  hqWaves.forEach(function (w) {
    var k = w[2].toFixed(5), Qc = (HQ_STEEP / (w[2] * w[3] * n)).toFixed(5);
    s.push('    a = A * ' + w[3].toFixed(5) + ' * clamp(((6.2832 / ' + k + ') / sp - 3.0) * 0.5, 0.0, 1.0); top += a;',
      '    f = ' + k + ' * dot(rest, vec2(' + w[0].toFixed(5) + ', ' + w[1].toFixed(5) + ')) - uTime * ' + w[4].toFixed(5) + '; Q = ' + Qc + '; wa = ' + k + ' * a;',
      '    dsp += vec3(Q * a * ' + w[0].toFixed(5) + ' * cos(f), a * sin(f), Q * a * ' + w[1].toFixed(5) + ' * cos(f));',
      '    nn += vec3(-(' + w[0].toFixed(5) + ') * wa * cos(f), -Q * wa * sin(f), -(' + w[1].toFixed(5) + ') * wa * cos(f));');
  });
  s.push('    p += dsp; nr = normalize(nn);',
    '    vH = dsp.y;',   // height above rest, in world units
    '    vTint = nn.y;');                    // below ~0.5 the water is folding over: whitecaps
  return s.join('\n');
}
// short waves for the fine sea, only in the picture's normals; each fades before it would shimmer
function hqFragmentGLSL() {
  var s = ['    float kk, ff, ww;'], seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  for (var i = 0; i < 10; i++) {
    var ang = 1.35 + (rnd() - 0.5) * 3.4, k = 0.9 * Math.pow(1.24, i * 1.25), amp = 0.055 / k, sp = Math.sqrt(9.8 * k) * 0.72;
    var dx = Math.cos(ang).toFixed(5), dz = Math.sin(ang).toFixed(5);
    s.push('    kk = ' + k.toFixed(4) + '; ff = kk * dot(waveWorld, vec2(' + dx + ', ' + dz + ')) - uTime * ' + sp.toFixed(4) + ' + ' + (rnd() * 6.28).toFixed(3) + ';',
      '    ww = kk * ' + amp.toFixed(5) + ' * falloff(0.55, 1.6, pixel * kk * 0.7) * cos(ff); gsum += vec2(' + dx + ', ' + dz + ') * ww;');
  }
  return s.join('\n');
}

// ---------- GL ----------
E.initGL = function (canvas) {
  // phones skip MSAA (fill rate is what heats them); frames are only kept for screenshots when recording (?rec)
  var coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches), keep = new URLSearchParams(location.search).has('rec') || !!window.__keepFrames;
  var gl = canvas.getContext('webgl', { antialias: !coarse, alpha: false, stencil: true, preserveDrawingBuffer: keep });
  if (!gl) return null;
  E.gl = gl;
  // High precision is not mandatory in WebGL1 fragments. Casting the historic
  // shoreline/depth shaders to mediump corrupts coordinates and packed shadows.
  var caps = E.graphicsStatus = { highp:null, instancing:null, firstProgramReadyMs:null, programCount:0, lost:false };
  var pf = gl.getShaderPrecisionFormat && gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT);
  if (pf && typeof pf.precision === 'number') {
    caps.highp = pf.precision;
    if (!pf.precision) { caps.unsupported='This harbour needs high-precision WebGL graphics. Try a browser or device with fragment highp support.'; return null; }
  }
  E.uint = !!gl.getExtension('OES_element_index_uint');
  // Keep the fine grid inside the 16-bit index range where WebGL cannot draw uint indices.
  E.SEA_HQ = E.uint ? {nx:340,nz:230} : {nx:300,nz:210};
  var vs = [
    'attribute vec3 aPos; attribute vec3 aNormal; attribute vec2 aUv; attribute vec4 aI; attribute vec4 aI2;',
    'uniform mat4 uProj; uniform mat4 uView; uniform float uTime; uniform float uSway; uniform vec3 uRoot; uniform vec4 uOff; uniform float uYaw; uniform float uMat; uniform float uKind; uniform vec2 uWind; uniform vec4 uPheno; uniform float uSeed; uniform float uWaterQ;',
    'varying vec3 vWorld; varying vec3 vNormal; varying vec2 vUv; varying float vH; varying float vTint;',
    'void main(){',
    // aI = instance place + scale, aI2 = turn, leaf-id offset, tint, lean (constants 0,0,0,1 / 0,0,1,0 when not instanced)
    '  float yw = uYaw + aI2.x, cy = cos(yw), sy = sin(yw);',
    '  vec3 a0 = aPos, an = aNormal;',
    '#if defined(G_SEA)',
    // fish swim: the body is built head to +z, tail to -z; a wave runs back along it, growing toward the tail
    '  if (uMat > 15.5 && uMat < 16.5 && uPheno.w < -0.5) { a0 = vec3(-a0.y, a0.x, a0.z); an = vec3(-an.y, an.x, an.z); }', // laid on its side on a market counter
    '  else if (uMat > 15.5 && uMat < 16.5) {',
    '    float sp = 6.0 + fract(aI2.y * 7.31) * 4.0, ph = uTime * sp + aI2.y * 2.399 + uSeed;',
    '    float tail = clamp(0.62 - a0.z, 0.0, 1.2);',
    '    a0.x += sin(ph - a0.z * 5.5) * 0.11 * tail * tail;',
    '    an.x += cos(ph - a0.z * 5.5) * 0.35 * tail;',
    '  }',
    // Existing hull, cabin and lamp meshes share the boat's measured roll and pitch.
    '  if (uMat > 17.5 && uMat < 18.5 && uPheno.w < 0.5) {',
    '    float rl = uPheno.x, pt = uPheno.z;',
    '    float cr = cos(rl), sr = sin(rl), cp = cos(pt), spp = sin(pt);',
    '    a0 = vec3(cr * a0.x - sr * a0.y, sr * a0.x + cr * a0.y, a0.z); an = vec3(cr * an.x - sr * an.y, sr * an.x + cr * an.y, an.z);',
    '    a0 = vec3(a0.x, cp * a0.y - spp * a0.z, spp * a0.y + cp * a0.z); an = vec3(an.x, cp * an.y - spp * an.z, spp * an.y + cp * an.z);',
    '  }',
    // the big animals: each moves its own way (uKind), then noses up or down (uPheno.z)
    '  if (uMat > 23.5 && uMat < 24.5) {',
    '    float part = floor(aUv.x + 0.0001), fu = fract(aUv.x), ph = uTime + uSeed + aI.x * 0.37 + aI.z * 0.61;',   // drawn as a swarm, each keeps its own beat
    '    if (uKind < 0.5) { if (part > 1.5) { float ax = max(abs(a0.x) - 0.22, 0.0), sw = part < 2.5 ? sin(ph * 2.4) * 0.95 : sin(ph * 2.4 + 1.2) * 0.35; a0.y += ax * sw; a0.z += ax * (part < 2.5 ? cos(ph * 2.4) * 0.45 : 0.0) - ax * abs(sw) * 0.2; } }',
    '    else if (uKind < 1.5) { float tl = clamp(-0.2 - a0.z, 0.0, 1.5); a0.y += sin(ph * 3.0 - a0.z * 2.0) * 0.12 * tl * tl; }',
    '    else if (uKind < 2.5 || (uKind > 8.5 && uKind < 9.5)) { a0.y += sin(ph * 1.2 - a0.z * 1.6) * pow(abs(a0.x), 1.4) * (uKind > 8.5 ? 0.12 : 0.32); }',
    '    else if (uKind < 3.5) { float pu = 0.5 + 0.5 * sin(ph * 1.8); if (part < 0.5) { a0.xz *= 1.0 + 0.16 * pu * fu; a0.y *= 1.0 - 0.12 * pu; } else { a0.x += sin(ph * 1.1 + a0.y * 3.0) * 0.05 * (-a0.y); a0.z += cos(ph * 0.9 + a0.y * 2.0) * 0.05 * (-a0.y); } }',
    '    else if (uKind < 4.5) { if (part > 0.5) a0.x += sin(ph * 1.4) * abs(a0.y) * 0.25; }',
    '    else if (uKind > 5.5 && uKind < 6.5) { if (part > 0.5) { float ang = atan(a0.z, a0.x); a0.y += sin(ph * 1.4 + fu * 5.0 + ang * 3.0) * 0.06 * fu * fu + max(0.0, sin(ph * 0.6 + ang * 5.0)) * 0.05 * fu * fu * fu; float cu = sin(ph * 0.8 + ang * 2.0 + fu * 3.0) * 0.55 * fu * fu; a0.xz = vec2(a0.x * cos(cu) - a0.z * sin(cu), a0.x * sin(cu) + a0.z * cos(cu)); a0.xz *= 1.0 - 0.30 * uPheno.x * fu; } else { float br = 1.0 + 0.06 * sin(ph * 1.7); a0.xz *= br; } }',
    '    else if (uKind > 6.5 && uKind < 7.5) { if (part > 0.5 && part < 1.5) a0.y += sin(ph * 7.0 - fu * 16.0) * 0.010 * abs(a0.x) * 12.0; if (part > 1.5) a0.x += sin(ph * 2.0 + fu * 4.0) * 0.006 * fu; }',
    '    else if (uKind > 7.5 && uKind < 8.5) { if (part > 0.5 && part < 1.5) a0.y += max(0.0, sin(ph * 9.0 + a0.z * 60.0 + sign(a0.x) * 1.6)) * 0.012 * abs(a0.x) * 6.0; if (part > 1.5) a0.y += sin(ph * 0.8) * 0.01 * fu; }',
    '    else { float tl = clamp(0.3 - a0.z, 0.0, 1.2); a0.x += sin(ph * 5.0 - a0.z * 6.0) * 0.06 * tl * tl; }',
    '    float pc = cos(uPheno.z), ps = sin(uPheno.z);',
    '    a0 = vec3(a0.x, pc * a0.y + ps * a0.z, -ps * a0.y + pc * a0.z); an = vec3(an.x, pc * an.y + ps * an.z, -ps * an.y + pc * an.z);',
    '  }',
    // seabed plants rock in the surge: the higher up the blade, the further it swings
    '  if (uMat > 21.5 && uMat < 22.5 && (uKind < 2.5 || (uKind > 3.5 && uKind < 5.5))) {',
    '    float sg = uKind < 0.5 ? 0.55 : uKind < 1.5 ? 0.25 : uKind < 2.5 ? 0.20 : uKind < 4.5 ? 0.9 : 0.45;',
    '    float ph = uTime * 0.9 + aI.x * 0.11 + aI.z * 0.07, hy = a0.y * a0.y * 3.0;',
    '    a0.x += sin(ph) * sg * hy + sin(ph * 2.3 + aI.z) * sg * 0.25 * hy; a0.z += cos(ph * 0.8 + aI.x * 0.3) * sg * 0.6 * hy;',
    '  }',
    '#endif',
    '  if (uPheno.w > 0.5) { float pc = cos(uPheno.z), ps = sin(uPheno.z); a0 = vec3(a0.x, pc * a0.y + ps * a0.z, -ps * a0.y + pc * a0.z); an = vec3(an.x, pc * an.y + ps * an.z, -ps * an.y + pc * an.z); }',
    '  vec3 q = a0 * uOff.w * aI.w;',
    '  vec3 p = vec3(cy * q.x + sy * q.z, q.y, -sy * q.x + cy * q.z) + uOff.xyz + aI.xyz;',
    '  float la = aI2.y * 2.399; p.xz += vec2(cos(la), sin(la)) * aI2.w * q.y;',
    '  vec3 nr = vec3(cy * an.x + sy * an.z, an.y, -sy * an.x + cy * an.z);',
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
    '#if defined(G_SEA)',
    // the open sea: three long swells rolling in toward the shore; uv.x says how much swell reaches this spot
    '  if (uMat > 14.5 && uMat < 15.5 && uWaterQ > 0.5) {',
    hqVertexGLSL(),
    '  } else if (uMat > 14.5 && uMat < 15.5) {',
    '    float A = aUv.x * (0.78 + 0.22 * sin(p.x * 0.011 + p.z * 0.017 + uTime * 0.07) * sin(p.x * 0.023 - p.z * 0.007 - uTime * 0.05));',
    '    vec4 dx = '+waveVector(0)+', dz = '+waveVector(1)+', k = '+waveVector(2)+';',
    '    vec4 phase = (p.x*dx + p.z*dz)*k - uTime*'+waveVector(3)+', h = A*'+waveVector(4)+';',
    '    p.y += dot(h,sin(phase));',
    '    vec4 slope = h*k*cos(phase); vec2 gr = vec2(dot(dx,slope),dot(dz,slope));',
    '    nr = normalize(vec3(-gr.x, 1.0, -gr.y));',
    '  }',
    // lamp glow: a soft round sprite that always faces the camera
    '  if (uMat > 18.5 && uMat < 19.5) {',
    '    vec3 cr = vec3(uView[0][0], uView[1][0], uView[2][0]), cu = vec3(uView[0][1], uView[1][1], uView[2][1]);',
    '    p = aI.xyz + uOff.xyz + (cr * aPos.x + cu * aPos.y) * aI.w;',
    '    nr = vec3(0.0, 1.0, 0.0);',
    '  }',
    // its reflection: a long shivering streak on the water, from under the lamp toward the eye
    '  if (uMat > 19.5 && uMat < 20.5) {',
    '    vec3 vt = uView[3].xyz, eyeW = -vec3(dot(uView[0].xyz, vt), dot(uView[1].xyz, vt), dot(uView[2].xyz, vt));',   // the eye, from the view matrix
    '    vec2 toEye = normalize(eyeW.xz - aI.xz + vec2(1e-4)), side = vec2(-toEye.y, toEye.x);',   // from the lamp straight toward the eye: upright on the screen, as a real reflection lies
    '    vec2 xz = aI.xz + side * aPos.x * aI.w * 0.7 + toEye * aPos.y * aI.w * (9.0 + aI2.w);',   // aI2.w: a longer streak, for lamps seen from far off
    '    p = vec3(xz.x, 0.06, xz.y); nr = vec3(0.0, 1.0, 0.0);',
    '  }',
    // white water as pieces: flat patches lying on the sea (wakes, the wash at the rocks) or puffs facing the eye (spray)
    '  if (uMat > 26.5 && uMat < 27.5) {',
    '    if (uKind < 0.5 || uKind > 1.5) { float c2 = cos(aI2.x), s2 = sin(aI2.x); vec2 l = vec2(aPos.x * aI.w * aI2.w, aPos.y * aI.w); p = aI.xyz + vec3(l.x * c2 + l.y * s2, 0.0, -l.x * s2 + l.y * c2); }',
    '    else { vec3 cr = vec3(uView[0][0], uView[1][0], uView[2][0]), cu = vec3(uView[0][1], uView[1][1], uView[2][1]); p = aI.xyz + (cr * aPos.x + cu * aPos.y) * aI.w; }',
    '    nr = vec3(0.0, 1.0, 0.0);',
    '  }',
    '#endif',
    '  vWorld = p; vNormal = nr; vUv = uv;',
    '  gl_Position = uProj * uView * vec4(p, 1.0);',
    '}'].join('\n');
  var fs = [
    'precision highp float;',
    'varying vec3 vWorld; varying vec3 vNormal; varying vec2 vUv; varying float vH; varying float vTint;',
    'uniform sampler2D uShadow; uniform sampler2D uNoise; uniform sampler2D uBedMap; uniform sampler2D uTownMap; uniform float uDayT; uniform float uGridAll; uniform mat4 uLightVP; uniform float uShadowOn; uniform float uTexel; uniform float uAO; uniform vec2 uRes; uniform float uKind; uniform vec4 uPheno;',
    'uniform vec3 uCam; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uSky; uniform vec3 uGround; uniform vec3 uFog; uniform vec3 uHorizon;',
    'uniform vec3 uBase; uniform vec3 uAccent; uniform float uMat; uniform float uSeed; uniform float uAlpha; uniform float uFogNear; uniform float uFogFar; uniform float uTime; uniform float uNight; uniform float uFarSky; uniform float uSnow; uniform vec4 uLamp; uniform float uWaterQ; uniform float uSeaLook; uniform vec4 uBoats[8]; uniform vec4 uBoatsB[8]; uniform float uClipY; uniform sampler2D uRefl; uniform float uReflOn; uniform vec4 uMoon;',
    'float falloff(float lo, float hi, float x){ return 1.0 - smoothstep(lo, hi, x); }',
    'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453123); }',
    // value noise read from a small tiling texture: one lookup instead of four hashes and the blend
    'float vnoise(vec2 p){ return texture2D(uNoise, (p + 0.5) / 256.0).r; }',
    // a lamp boat's light in the water at night, seen from under it: the warm haze the eye looks through along its ray
    // to p (the light scattered toward the eye from every point of the ray, summed exactly for a point lamp: atan),
    // held in the cone the surface bends it into (Snell's window, about 49 degrees each side of straight down)
    'vec3 lampFog(vec3 p){',
    '  if (uLamp.w < 0.001 || uCam.y >= 0.0) return vec3(0.0);',
    '  vec3 Lp = vec3(uLamp.x, -0.5, uLamp.z), rd = p - uCam; float D = max(length(rd), 0.01); rd /= D;',
    '  vec3 oc = Lp - uCam; float tc = dot(oc, rd), h = max(length(oc - rd * tc), 0.7);',
    '  float I = (atan((D - tc) / h) - atan(-tc / h)) / h;',
    '  vec3 q = uCam + rd * clamp(tc, 0.0, D); vec2 dq = q.xz - Lp.xz; float rq = length(dq), dep = max(-q.y, 0.0) + 1.3;',
    '  float cone = 1.0 - smoothstep(0.8, 1.35, rq / dep);',
    '  float shafts = 0.78 + 0.22 * sin(atan(dq.y, dq.x + 1e-4) * 11.0 + uTime * 0.25) * sin(atan(dq.y, dq.x + 1e-4) * 5.0 - uTime * 0.17);',
    '  return vec3(1.0, 0.70, 0.38) * uLamp.w * I * (0.18 + 0.82 * cone * shafts) * exp(-length(q - Lp) * 0.035) * 0.42;',
    '}',
    // the surf. Sets of breakers roll in over the shallows, one about every six seconds, their timing drifting along the
    // beach; k runs 0 just behind a breaking front to 1 just ahead of the next. Behind each front a bright lip, a churning
    // white bore thinning seaward, then old lace; ahead of it the darker standing face. The sand's swash shares surfPhase.
    'float surfPhase(vec2 p){ return uTime * 0.16 + vnoise(p * 0.012) * 1.6 + vnoise(p * 0.05 + 7.0) * 0.25; }',
    'vec3 surfFoam(vec2 p, float dm, float sw, float dist){',
    '  float zone = (1.0 - smoothstep(2.6, 3.6, dm)) * sw;',
    '  if (zone < 0.001) return vec3(0.0);',
    '  float tex = vnoise(p * 1.9 + vec2(uTime * 0.25, -uTime * 0.4)) * 0.6 + vnoise(p * 5.3 - vec2(uTime * 0.5, 0.0)) * 0.4;',
    '  float k = fract(dm * 0.85 + surfPhase(p) + (tex - 0.5) * 0.06), soft = smoothstep(60.0, 260.0, dist);',
    '  float lip = smoothstep(0.0, 0.015 + soft * 0.02, k) * (1.0 - smoothstep(0.11, 0.19 + soft * 0.06, k));',
    '  float bore = 1.0 - smoothstep(0.05, 0.50, k);',
    // each wave breaks in stretches, not all along at once: a different run of the beach for every set
    '  float wid = floor(dm * 0.85 + surfPhase(p) + (tex - 0.5) * 0.06), seg = 0.5 + 0.5 * smoothstep(0.30, 0.62, vnoise(p * 0.03 + vec2(wid * 7.3, wid * 3.1)));',
    '  lip *= seg; bore *= mix(seg, 1.0, smoothstep(0.9, 0.2, dm));',
    '  float lace = (1.0 - smoothstep(0.0, 0.05 + soft * 0.08, abs(vnoise(p * 1.3 + vec2(0.0, uTime * 0.05)) - 0.5))) * smoothstep(0.25, 0.5, k) * (1.0 - smoothstep(0.75, 0.95, k));',
    '  float w = lip * 1.3 + pow(bore, 1.2) * smoothstep(0.22, 0.52, tex + bore * 0.45) + lace * 0.55 * smoothstep(0.32, 0.6, tex);',
    '  w *= smoothstep(0.0, 0.25, dm + 0.05) * 0.55 + 0.45;',
    // at the water's edge: when a bore arrives it spreads into a blanket of foam over the last metre of water, which
    // drains back seaward in holes and streaks before the next
    '  float sq = fract(surfPhase(p)), blank = (1.0 - smoothstep(0.15 + 0.55 * (1.0 - smoothstep(0.0, 0.5, sq)), 0.95, dm)) * (1.0 - smoothstep(0.08, 0.75, sq));',
    '  w = max(w, blank * smoothstep(0.25, 0.55, tex + (1.0 - sq) * 0.25) * 0.95);',
    '  return vec3(clamp(w * zone, 0.0, 1.0), zone, smoothstep(0.86, 0.995, k) * zone);',
    '}',
    // the colour of the water's body from above: bright turquoise where clean sand shows through the shallows, dark
    // olive over the seagrass meadows and brown-dark over kurkar (from the bed map), teal over the shelf and deep blue
    // past ten metres; the harbour basin, still and full of weed and silt, greener
    'vec3 seaBody(vec2 p, float depth, float harb){',
    '  float dm = depth * 9.0;',
    '  vec2 buv = (p + vec2(512.0, 512.0) + (vec2(vnoise(p * 0.06), vnoise(p.yx * 0.06 + 7.0)) - 0.5) * 22.0 + (vec2(vnoise(p * 0.23 + 3.0), vnoise(p.yx * 0.23 + 11.0)) - 0.5) * 5.0) / vec2(1024.0, 512.0);',
    '  vec4 bed = texture2D(uBedMap, buv) * smoothstep(0.0, 0.02, buv.x) * smoothstep(1.0, 0.98, buv.x) * smoothstep(0.0, 0.03, buv.y) * smoothstep(1.0, 0.97, buv.y);',
    '  float clr = exp(-dm * 0.26), tuft = smoothstep(0.25, 0.75, vnoise(p * 0.45) * 0.6 + vnoise(p * 1.7) * 0.4);',
    '  vec3 deepC = uBase * vec3(0.78, 0.86, 1.32), shelfC = mix(deepC, uAccent, 0.55), sandC = mix(vec3(0.26, 0.84, 0.78), uAccent, 0.22);',
    '  vec3 body = mix(deepC, shelfC, smoothstep(0.02, 0.45, clr));',
    '  body = mix(body, sandC, smoothstep(0.08, 0.75, clr) * (1.0 - bed.r * 0.92) * (1.0 - bed.g * 0.85));',
    '  float grassK = clamp(bed.r * (0.55 + 0.6 * tuft) * smoothstep(0.0, 0.25, bed.r), 0.0, 1.0) * smoothstep(0.0, 0.18, clr);',
    '  body = mix(body, mix(vec3(0.05, 0.17, 0.13), vec3(0.11, 0.25, 0.14), tuft), grassK * 0.92);',
    '  body = mix(body, mix(shelfC, vec3(0.20, 0.17, 0.12), 0.6), bed.g * smoothstep(0.0, 0.25, clr) * 0.8);',
    '  body = mix(body, mix(vec3(0.09, 0.31, 0.22), vec3(0.18, 0.52, 0.38), clr * (1.0 - bed.r)), harb * 0.8);',
    '  return body;',
    '}',
    // Broad, nonperiodic patches break up the coherent phase and the repeating noise texture.
    'float seaHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031,0.1030,0.0973)); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }',
    'float seaNoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(seaHash(i),seaHash(i+vec2(1,0)),f.x),mix(seaHash(i+vec2(0,1)),seaHash(i+1.0),f.x),f.y); }',
    'vec2 seaTurn(vec2 p){ return mat2(0.803,0.596,-0.596,0.803)*p; }',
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
    '  return mix(1.0, sum / 4.0, smoothstep(0.0, 0.07, min(min(s.x, 1.0 - s.x), min(s.y, 1.0 - s.y))));',
    '#else',
    '  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {',
    '    float d = unpackD(texture2D(uShadow, s.xy + vec2(float(i), float(j)) * uTexel * 1.25));',
    '    sum += (s.z - bias > d) ? 0.0 : 1.0;',
    '  }',
    // the square of shadow fades out at its rim rather than stopping at a line
    '  return mix(1.0, sum / 9.0, smoothstep(0.0, 0.07, min(min(s.x, 1.0 - s.x), min(s.y, 1.0 - s.y))));',
    '#endif',
    '}',
    'vec3 skyGlow(vec3 sd, float h){',   // the sky's colour along a direction, before its disc, clouds and stars: shared so ground far past the fog can end in exactly this colour
    '  vec3 col = mix(uHorizon, uSky, pow(h, 0.7));',
    '  float sdl = max(dot(sd, normalize(uSunDir)), 0.0);',
    '  vec3 Lsk = normalize(uSunDir); float lowS = (1.0 - smoothstep(0.02, 0.38, Lsk.y)) * (1.0 - uNight);',   // a low sun: the sky warms toward it, a pink band and the earth's shadow rise opposite
    '  float az = dot(normalize(sd.xz + 1e-4), normalize(Lsk.xz + 1e-4)) * 0.5 + 0.5, hz = 1.0 - h;',
    '  col += vec3(1.0, 0.46, 0.16) * lowS * pow(az, 3.0) * hz * hz * 0.55 + vec3(1.0, 0.70, 0.40) * lowS * pow(az, 8.0) * hz * 0.25;',
    '  float belt = smoothstep(0.02, 0.14, h) * (1.0 - smoothstep(0.16, 0.42, h));',
    '  col = mix(col, vec3(0.86, 0.64, 0.70), lowS * pow(1.0 - az, 2.0) * belt * 0.40);',
    '  col = mix(col, vec3(0.36, 0.40, 0.55), lowS * pow(1.0 - az, 2.0) * (1.0 - smoothstep(0.0, 0.10, h)) * 0.35);',
    '  col = mix(col, vec3(1.0, 0.52, 0.24), lowS * (1.0 - smoothstep(0.0, 0.24, h)) * (0.34 + 0.46 * pow(az, 2.0)));',   // a warm band all along the horizon
    '  col = mix(col, vec3(0.94, 0.54, 0.58), lowS * smoothstep(0.10, 0.24, h) * (1.0 - smoothstep(0.30, 0.55, h)) * 0.38);',   // a rose layer above the gold
    '  col = mix(col, vec3(0.24, 0.27, 0.58), lowS * smoothstep(0.22, 0.90, h) * 0.66);',   // and overhead the sky deepens to blue-violet
    '  col += uSunCol * (pow(sdl, 6.0) * 0.14 + pow(sdl, 70.0) * 0.30 + vec3(1.0, 0.55, 0.25) * pow(sdl, 16.0) * 0.45 * lowS) * (1.0 - uNight * 0.45);',
    '  return col;',
    '}',
    // two layers of cloud: heaped cloud low over the sea and long high streaks above. By day white with grey bases; with
    // the sun low they are lit from below, gold toward the sun and rose away from it, their thick cores violet-grey
    'vec4 skyCloud(vec3 sd){',
    '  float h = clamp(sd.y * 2.2 + 0.08, 0.0, 1.0), up = max(sd.y, 0.0);',
    '  vec3 Lsk = normalize(uSunDir); float lowS = (1.0 - smoothstep(0.02, 0.38, Lsk.y)) * (1.0 - uNight);',
    '  float az = dot(normalize(sd.xz + 1e-4), normalize(Lsk.xz + 1e-4)) * 0.5 + 0.5;',
    '  vec2 cp = sd.xz / (up + 0.22) * 1.3 + vec2(uTime * 0.006, uTime * 0.002);',
    '  float cl = vnoise(cp) * 0.62 + vnoise(cp * 2.7 + 9.0) * 0.38;',
    '  float aLow = smoothstep(mix(0.50, 0.41, lowS), 0.74, cl) * smoothstep(mix(0.05, 0.025, lowS), mix(0.35, 0.18, lowS), h) * mix(0.45, 0.88, lowS) * (1.0 - uNight * 0.5);',
    '  vec2 hp = sd.xz / (up + 0.45) * 0.9; hp = vec2(hp.x * 0.8 + hp.y * 0.6, hp.y * 0.8 - hp.x * 0.6) * vec2(0.35, 2.6) + vec2(uTime * 0.004, 0.0);',
    '  float hs = vnoise(hp) * 0.65 + vnoise(hp * 3.1 + 4.0) * 0.35;',
    '  float aHi = smoothstep(mix(0.56, 0.46, lowS), 0.80, hs) * smoothstep(0.03, 0.30, h) * mix(0.28, 0.80, lowS) * (1.0 - uNight * 0.6);',
    '  float thick = smoothstep(0.62, 0.95, cl);',
    '  vec3 under = mix(vec3(0.97, 0.44, 0.46), vec3(1.0, 0.64, 0.26), pow(az, 3.0)); under = mix(under, vec3(1.0, 0.86, 0.52), pow(az, 14.0) * 0.6);',
    '  vec3 cLow = mix(mix(vec3(1.0, 0.99, 0.96), vec3(0.72, 0.75, 0.80), thick * 0.6), mix(under, vec3(0.40, 0.32, 0.46), thick * 0.70), lowS);',
    '  vec3 cHi = mix(vec3(1.0, 1.0, 0.98), mix(vec3(0.95, 0.50, 0.64), vec3(1.0, 0.66, 0.32), pow(az, 2.0)), lowS);',
    '  cLow = mix(cLow, vec3(0.12, 0.14, 0.21), uNight); cHi = mix(cHi, vec3(0.14, 0.16, 0.24), uNight);',
    '  float sdl = max(dot(sd, Lsk), 0.0), glare = pow(sdl, 5.0) * lowS, halo = pow(sdl, 160.0) * (1.0 - uNight);',
    '  vec3 rim = vec3(1.0, 0.86, 0.60) * 1.3;',
    '  cLow = mix(cLow, vec3(0.30, 0.22, 0.30), glare * thick * 0.75);',
    '  cLow = mix(cLow, rim, clamp(glare * (1.0 - thick) * 0.25 + halo, 0.0, 1.0)); cHi = mix(cHi, rim, clamp(glare * 0.15 + halo, 0.0, 1.0));',
    '  float morn = smoothstep(0.10, 0.50, Lsk.z) * min(lowS * 1.6, 1.0) * pow(az, 1.2);',   // sunrise over the town: looking into the sun the clouds stand backlit, slate bodies with lit gold edges
    '  cLow = mix(cLow, mix(vec3(0.33, 0.27, 0.40), rim, (1.0 - thick) * 0.40), min(morn * 1.1, 1.0)); cHi = mix(cHi, mix(vec3(0.62, 0.50, 0.58), rim, 0.4), morn * 0.6); aLow = min(aLow * (1.0 + morn * 0.7), 0.95);',
    '  aHi *= 1.0 - halo * 0.7; aLow *= 1.0 - halo * 0.55 * (1.0 - thick * 0.6);',
    '  float a = 1.0 - (1.0 - aLow) * (1.0 - aHi);',
    '  return vec4(mix(cHi, cLow, aLow / max(a, 1e-3)), a);',
    '}',
    // Eleven hours of mains power a day (UN-Habitat, July 2023): the town in districts of about 380 x 300 m, each with
    // its own 11-hour window in the 24, so at any hour of the night some neighbourhoods are lit and others are dark.
    'float gridOn(vec2 xz){ vec2 dc = floor(xz / vec2(380.0, 300.0)) + 17.0; float ph = fract(dc.x * 0.7548777 + dc.y * 0.5698403) * 24.0; return max(uGridAll, step(fract((uDayT * 24.0 - ph) / 24.0), 11.0 / 24.0)); }',
    // a lit window's colour: most rooms under a warm bulb, many under the cold white of a strip light or an LED, a few through a
    // coloured curtain; where the mains are off, only a battery LED's blue-white
    "// BAHR home windows: shared locality and floor decisions for both painted and explicit panes.",
    "vec3 roomNight(vec3 c,vec2 normal){",
    "  vec2 house=floor((c.xz+vec2(9.0,7.0))/vec2(21.0,19.0)); float h=hash(house+vec2(14.0,7.0));",
    "  float bay=floor((abs(normal.x)>abs(normal.y)?c.z:c.x)/3.3);",
    "  float storey=floor((c.y-1.7-max(0.0,c.z-230.0)*.012)/3.0);",
    "  vec2 key=vec2(bay,storey)+house*vec2(11.0,23.0);",
    "  float room=hash(key+vec2(5.0,2.0)), pw=gridOn(c.xz);",
    "  float hour=mod(uDayT*24.0+12.0,24.0)-12.0;",
    "  float settling=smoothstep(-2.75+(.5-h)*1.15,.35+(.5-h)*1.15,hour);",
    "  float mains=mix(.69,.26,settling)+.34*(h-.5);",
    "  float backup=mix(.31,.09,settling)+.25*(h-.5);",
    "  float p=mix(backup,mains,pw),on=smoothstep(1.0-p-.025,1.0-p+.025,room);",
    "  return vec3(on,pw,hash(key+vec2(9.1,8.7)));",
    "}",
    'vec3 winLit(float h, float pw){ if (pw < 0.5) return vec3(0.78, 0.88, 1.0) * 0.62; vec3 c = vec3(1.0, 0.78, 0.48); if (h > 0.55) c = vec3(0.86, 0.93, 1.0); if (h > 0.84) c = mix(vec3(1.0, 0.60, 0.46), vec3(0.62, 0.92, 0.70), step(0.92, h)); return c * (0.80 + 0.30 * fract(h * 13.0)); }',
    'float script(vec2 p, float s){',   // spray-painted lettering in the manner of Arabic script, p in letter units with the baseline at y = 0: one joined stroke along the line, broken between words and flicked up at each word end; tall risers leaning a little, short teeth, bowls dropping under the line, dots above and below, the odd drip
    '  float c = floor(p.x), f = fract(p.x), h1 = hash(vec2(c, s)), h2 = hash(vec2(c, s + 3.1)), h3 = hash(vec2(c, s + 7.7));',
    '  float word = 1.0 - step(0.80, hash(vec2(c, s + 1.3))), endW = step(0.80, hash(vec2(c + 1.0, s + 1.3))), th = 0.08;',
    '  float y = p.y - 0.04 * sin(p.x * 0.9 + s);',
    '  float ink = 1.0 - smoothstep(th, th + 0.05, abs(y - endW * 0.30 * f * f * f));',
    '  ink = max(ink, step(0.58, h1) * (1.0 - smoothstep(th, th + 0.05, abs(f - 0.30 - h2 * 0.35 - y * 0.14))) * step(-0.05, y) * step(y, 0.95 + h2 * 0.35));',
    '  ink = max(ink, step(0.30, h1) * step(h1, 0.58) * (1.0 - smoothstep(th, th + 0.05, abs(f - 0.55 - y * 0.1))) * step(-0.05, y) * step(y, 0.30));',
    '  ink = max(ink, step(0.74, h2) * (1.0 - smoothstep(th, th + 0.05, abs(length(vec2(f - 0.42, (y + 0.02) * 1.15)) - 0.34))) * step(y, 0.0));',
    '  float nd = h3 < 0.38 ? 0.0 : h3 < 0.70 ? 1.0 : h3 < 0.88 ? 2.0 : 3.0; vec2 dp = vec2(f - 0.5, y - (fract(h3 * 7.3) > 0.4 ? 0.50 : -0.46)), dot1 = vec2(0.10, 0.11);',
    '  if (nd > 0.5) ink = max(ink, 1.0 - smoothstep(dot1.x, dot1.y, length(dp - vec2(nd > 1.5 ? -0.13 : 0.0, 0.0))));',
    '  if (nd > 1.5) ink = max(ink, 1.0 - smoothstep(dot1.x, dot1.y, length(dp - vec2(0.13, 0.0))));',
    '  if (nd > 2.5) ink = max(ink, 1.0 - smoothstep(dot1.x, dot1.y, length(dp - vec2(0.0, 0.19))));',
    '  ink = max(ink, step(0.86, hash(vec2(c, s + 9.4))) * (1.0 - smoothstep(0.025, 0.045, abs(f - 0.62))) * step(y, 0.0) * step(-0.25 - h3 * 0.6, y));',
    '  return ink * word;',
    '}',
    '#if defined(G_MISC)',
    'vec4 shopSupply(out vec2 st){ vec2 pack=floor(vUv*.5); st=clamp((vUv-2.0*pack-.125)/.75,0.0,1.0); float id=pack.x, g=pack.y;',
    '  vec2 dc=vec2(mod(g,16.0)-6.0,floor(g/16.0)-3.0); float pw=gridOn((dc+0.5)*vec2(380.0,300.0));',
    '  float hr=12.0+24.0*fract(uDayT-.5), close=20.9+1.80*mod(floor(id*.25),5.0); if(id>28.5) close=35.5;',
    '  float opened=1.0-smoothstep(close-.24,close+.10,hr);float backup=1.0-step(.5,mod(id,4.0));',
    '  float power=mix(.47*backup,1.0,pw)*opened; vec3 c=mix(vec3(1.0,.78,.49),vec3(.79,.92,1.0),1.0-step(9.5,id));',
    '  return vec4(mix(vec3(.68,.83,.96),c,pw),power);}',
    '#endif',
    'vec3 grade(vec3 c){',
    '  vec2 q = gl_FragCoord.xy / uRes - 0.5;',
    '  float vig = 1.0 - smoothstep(0.35, 0.95, length(q * vec2(1.0, 0.85)));',
    '  return c * mix(0.80, 1.0, vig);',
    '}',
    'void main(){',
    '  if (vWorld.y < uClipY) discard;',
    '  vec3 N = normalize(vNormal); vec3 V = normalize(uCam - vWorld);',
    '  float back = 0.0;',
    '  if (uMat > 5.5 && uMat < 6.5 && uKind > 0.5) { if (N.y < 0.0) N = -N; }', // ground lighting stays fixed as the camera crosses the slope
    '  else if ((uMat < 4.5 || uMat > 5.5) && dot(N, V) < 0.0) { N = -N; back = 1.0; }', // distant ridges already have upward normals
    '  vec3 base = uBase; float specK = 0.05; float unlit = 0.0;',
    '#ifdef G_MISC',
    '  if (uMat > 49.5 && uMat < 50.5) { vec2 q=floor(vUv+.5); float r=floor(q.x/32.0); if(vUv.x<-.50){float fade=1.0-smoothstep(.16,1.0,vUv.x+2.0); if(fade<.003)discard; gl_FragColor=vec4(.065,.065,.055,fade*(.27-.12*uNight)); return;} base=vec3(r,q.x-r*32.0,q.y)/31.0; specK=.025; }',
    '#endif',
    '  if (uMat < 0.5 && uSeed > 58.5 && uSeed < 59.5) {',   // a flat's window: aluminium frame and mullion, glass catching the sky, a roller shutter part down, lit at night
    '    vec2 wu = vUv; float wid = hash(floor(vWorld.xz * 0.7) + floor(vWorld.y / 3.0) * 1.7);',
    '    float fr = 1.0 - step(0.07, min(min(wu.x, 1.0 - wu.x), min(wu.y, 1.0 - wu.y))), mul = 1.0 - step(0.025, abs(wu.x - 0.5));',
    '    vec3 Vw = normalize(uCam - vWorld); float gl = pow(1.0 - abs(dot(Vw, normalize(vNormal))), 2.0);',
    '    vec3 glassC = mix(vec3(0.10, 0.12, 0.13), uHorizon * 0.75, 0.25 + gl * 0.55) * (0.8 + 0.4 * wu.y);',
    '    float shut = wid > 0.55 ? (wid - 0.55) / 0.45 : 0.0, sh = step(1.0 - shut, wu.y);',
    '    vec3 slats = vec3(0.70, 0.69, 0.66) * (0.85 + 0.15 * step(0.5, fract(wu.y * 18.0)));',
    '    base = mix(mix(glassC, slats, sh), vec3(0.78, 0.78, 0.76), max(fr, mul * (1.0 - sh)));',
    "    float lit=0.0; vec3 rc=vec3(0.0);",
    "    if(uNight>.001){",
    "      vec2 nd=normalize(vNormal.xz+vec2(.000001)), tang=vec2(nd.y,-nd.x);",
    "      vec3 centre=vWorld-vec3(tang.x*(wu.x-.5)*1.22,(wu.y-.5)*1.16,tang.y*(wu.x-.5)*1.22);",
    "      rc=roomNight(centre,nd);",
    "      float pane=(1.0-fr)*(1.0-mul)*(1.0-sh);",
    "      float subpixel=smoothstep(42.0,115.0,length(uCam-vWorld));",
    "      // Conserve the visible pane area once the metal stile is too fine to sample reliably.",
    "      pane=mix(pane,.88*(1.0-shut),.88*subpixel);",
    "      lit=smoothstep(.035,.67,uNight)*rc.x*pane;",
    "    }",

    "    if(lit>0.0){",
    "      vec3 emission=rc.y>.5?winLit(rc.z,1.0):mix(vec3(.87,.86,.78),vec3(1.12,.73,.37),smoothstep(.35,.91,rc.z));",
    "      emission*=mix(1.04,1.24,rc.z)*(.94+.06*wu.y);",
    "      base=mix(base,emission,lit);unlit=max(unlit,lit*mix(.93,.98,rc.y));",
    "    } specK=.25*(1.0-sh);",
    '  }',
    '  if (uMat < 0.5 && uSeed > 76.5 && uSeed < 77.5) {',   // heaped fishing net: dark folds between the lumps, the twine's mesh close to, salt-bleached tops
    '    float fo = vnoise(vWorld.xz * 2.6 + vWorld.y * 4.0) * 0.6 + vnoise(vWorld.xz * 7.0 - vWorld.y * 6.0) * 0.4;',
    '    float md = length(vWorld - uCam), meshK = 1.0 - smoothstep(3.0, 9.0, md);',
    '    vec2 mq = (vWorld.xz + vWorld.y * 0.7) * 14.0; float tw = min(abs(fract(mq.x + mq.y) - 0.5), abs(fract(mq.x - mq.y) - 0.5));',
    '    base = mix(uBase * 0.55, uAccent * 1.05, smoothstep(0.25, 0.75, fo)) * (1.0 - meshK * 0.35 * smoothstep(0.12, 0.2, tw));',
    '    base = mix(base, base * vec3(1.15, 1.12, 1.05) + 0.06, smoothstep(0.5, 0.9, vNormal.y) * 0.35); specK = 0.02;',
    '  }',
    '  if (uMat < 0.5 && uSeed > 61.5 && uSeed < 62.5) {',   // a shop's roller shutter: corrugated slats, the paint faded, dust and rust low down
    '    float sd = length(vWorld - uCam), rib = fract(vWorld.y * 8.0), rk = 1.0 - smoothstep(30.0, 90.0, sd);',
    '    float ridge = mix(0.92, 0.74 + 0.34 * smoothstep(0.1, 0.45, rib) * (1.0 - smoothstep(0.62, 0.95, rib)), rk);',
    '    float ns = vnoise(vec2((vWorld.x + vWorld.z) * 1.1, vWorld.y * 0.6)), low = 1.0 - smoothstep(0.0, 0.5, vUv.y);',
    '    base = mix(uBase, uAccent, ns) * ridge;',
    '    base = mix(base, vec3(0.46, 0.33, 0.22), smoothstep(0.45, 0.85, ns) * 0.45 * low + 0.12 * low); specK = 0.15;',
    '  }',
    '  if (uMat < 0.5 && uSeed > 62.5 && uSeed < 63.5) {',   // a painted signboard: a border, the shop name in a line of strokes and dots across it
    '    vec2 q = vec2(fract(vUv.x), vUv.y); float sid = floor(vUv.x);',
    '    float edge = 1.0 - step(0.06, min(min(q.x, 1.0 - q.x) * 6.0, min(q.y, 1.0 - q.y)));',
    '    float cx = q.x * (9.0 + mod(sid, 5.0) * 2.0), cell = floor(cx), fx = fract(cx), h1 = hash(vec2(cell, sid)), h2 = hash(vec2(cell, sid + 7.0));',
    '    float inT = step(0.14, q.x) * step(q.x, 0.86) * step(0.16, h1);',
    '    float base1 = (1.0 - smoothstep(0.05, 0.09, abs(q.y - 0.40))) * inT;',
    '    float stem = step(0.55, h2) * (1.0 - smoothstep(0.06, 0.12, abs(fx - 0.3 - h1 * 0.4))) * step(0.40, q.y) * step(q.y, 0.72 + h2 * 0.08) * inT;',
    '    float dotm = step(0.7, h1) * (1.0 - smoothstep(0.08, 0.13, length(vec2((fx - 0.6) * 0.5, q.y - 0.22)))) * inT;',
    '    float ink = max(max(base1, stem), dotm);',
    '    base = mix(uBase, uAccent, max(ink * 0.92, edge * 0.85)); specK = 0.12;',
    '  }',
    '  if (uMat < 0.5 && uSeed > 64.5 && uSeed < 65.5) {',   // a kerb: cast in metre lengths, on the main roads painted black and white, worn back to the concrete
    '    float bu = vUv.x, bf = fract(bu), joint = 1.0 - smoothstep(0.0, 0.025, min(bf, 1.0 - bf));',
    '    vec3 conc = vec3(0.62, 0.61, 0.58) * (0.88 + 0.16 * hash(vec2(floor(bu), 1.7)));',
    '    float worn = smoothstep(0.52, 0.78, vnoise(vec2(bu * 2.3, vUv.y * 3.0)) + (1.0 - vUv.y) * 0.22) * 0.85;',
    '    base = mix(mix(uBase, uAccent, step(0.5, fract(bu * 0.5))), conc, worn) * (1.0 - joint * 0.35) * (1.0 - (1.0 - smoothstep(0.0, 0.25, vUv.y)) * 0.25); specK = 0.04;',
    '  }',
    '  if (uMat < 0.5 && uSeed > 63.5 && uSeed < 64.5) {',   // a painted steel door in the camp: two leaves, a rail across, the frame of the leaf proud, rust coming up from the step
    '    vec2 q = vec2(fract(vUv.x), vUv.y); float ed = min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y) * 2.0);',
    '    float border = 1.0 - smoothstep(0.05, 0.065, ed), seam = 1.0 - smoothstep(0.006, 0.014, abs(q.x - 0.5)), rail = 1.0 - smoothstep(0.008, 0.016, abs(q.y - 0.55));',
    '    float ns = vnoise(vWorld.xy * 2.6 + vWorld.zz * 2.6), fade = vnoise(vWorld.xy * 0.9 + vWorld.zz * 0.9 + 3.0);',
    '    base = mix(uBase, uAccent, ns) * (1.0 - border * 0.16) * (1.0 - max(seam, rail) * 0.45);',
    '    base = mix(base, base * 0.75 + vec3(0.16, 0.15, 0.13), smoothstep(0.45, 0.8, fade) * 0.45);',
    '    float rust = smoothstep(0.58, 0.82, vnoise(vWorld.xy * 6.0 + vWorld.zz * 6.0 + 7.0) * 0.7 + (1.0 - q.y) * 0.45 + ns * 0.15);',
    '    base = mix(base, mix(vec3(0.36, 0.20, 0.12), vec3(0.52, 0.32, 0.18), ns), rust * 0.5);',
    '    float handle = 1.0 - smoothstep(0.018, 0.03, length(vec2(q.x - 0.45, (q.y - 0.5) * 2.0)));',
    '    base = mix(base, vec3(0.12, 0.12, 0.12), handle); specK = 0.16 * (1.0 - rust);',
    '  }',
    '#if defined(G_LEAF)',
    '  if (uMat > 0.5 && uMat < 1.5) {', // leaf
    '    vec3 fromLens = vWorld - uCam; float lensD = dot(fromLens,fromLens);',
    '    if (lensD < 0.49 || (lensD < 1.44 && smoothstep(0.49, 1.44, lensD) < hash(floor(gl_FragCoord.xy)))) discard;',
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
    '    if (N.y > 0.8) n = vnoise(vWorld.xz * 0.9 + uSeed) * 0.6 + vnoise(vWorld.xz * 3.1) * 0.4;',   // flat stone: patchy across, not streaked
    '    base = mix(uBase, uAccent, n);',
    '    base *= 1.0 - pit * 0.20 * (1.0 - step(0.8, N.y) * 0.6);',
    '    base = mix(base, vec3(0.62,0.60,0.38), lichen * 0.30 * (1.0 - step(0.8, N.y)));',
    '    if (uSeed > 142.5 && uSeed < 143.5) {',
    '      float dist = length(vWorld-uCam);',
    '      float seam = smoothstep(0.405,0.495,abs(fract((vWorld.y-0.16)/0.49)-0.5))*(1.0-smoothstep(20.0,66.0,dist));',
    '      base = mix(uBase,uAccent,.55+0.14*(n-.5))*(1.0-.095*seam*(1.0-smoothstep(.35,.80,abs(N.y))));',
    '    }',
    '    if (N.y < 0.5 && ((uSeed > 57.5 && uSeed < 58.5) || (uSeed > 59.5 && uSeed < 60.5))) {',   // a concrete block of flats: a slab edge at every storey, grime run down from each, block courses close to
    '      float fy = (vWorld.y - 1.7 - max(0.0, vWorld.z - 230.0) * 0.012) / 3.0, ff = fract(fy), wd = length(vWorld - uCam);',   // storeys counted from the street (historic-port elevation), as the blocks are built: on the slope inland the painted windows had sunk to the pavement
    '      float slab = 1.0 - smoothstep(0.0, 0.05, abs(ff - 0.02));',
    '      float runX = vnoise(vec2((vWorld.x + vWorld.z) * 1.3, floor(fy) * 7.0)), grime = (1.0 - smoothstep(0.0, 0.45, 1.0 - ff)) * smoothstep(0.45, 0.8, runX);',
    '      base = mix(uBase, uAccent, 0.5 + (n - 0.5) * 0.45) * (0.96 + 0.08 * vnoise(vec2(vWorld.x + vWorld.z, vWorld.y) * 0.7));',   // rendered concrete: even, softly patched, not pitted stone
    '      if (vUv.y > 1.5) {',   // the block's own colour: most left in grey block or cream render, some sand and ochre, a few painted
    '        float h = vUv.y - 2.0; vec3 pc = h < 0.26 ? vec3(0.62,0.62,0.60) : h < 0.50 ? vec3(0.93,0.89,0.79) : h < 0.66 ? vec3(0.88,0.79,0.64) : h < 0.76 ? vec3(0.92,0.82,0.60) : h < 0.85 ? vec3(0.96,0.95,0.92) : h < 0.90 ? vec3(0.76,0.86,0.76) : h < 0.95 ? vec3(0.74,0.84,0.92) : vec3(0.93,0.77,0.71);',
    '        float lum = dot(base, vec3(0.333)) / max(0.05, dot(mix(uBase, uAccent, 0.5), vec3(0.333)));',
    '        base = pc * lum * (0.92 + 0.10 * fract(h * 13.7));',
    '      }',
    '      base = mix(base, base * vec3(1.10, 1.08, 1.04) + 0.04, slab * 0.75);',
    '      base *= 1.0 - (smoothstep(0.045, 0.06, ff) - smoothstep(0.09, 0.13, ff)) * 0.22;',   // the shadow under the slab's lip
    '      base *= 1.0 - grime * 0.22 * (1.0 - slab);',
    '      vec2 bq = vec2((vWorld.x + vWorld.z) / 0.40, vWorld.y / 0.20); bq.x += step(1.0, mod(floor(bq.y), 2.0)) * 0.5; vec2 bf = fract(bq);',
    '      float course = 1.0 - smoothstep(0.0, 0.06, min(min(bf.x, 1.0 - bf.x) * 0.5, min(bf.y, 1.0 - bf.y)));',
    '      base *= 1.0 - course * 0.10 * (1.0 - smoothstep(8.0, 22.0, wd));',
    '      float hy = vWorld.y - 1.66 - max(0.0, vWorld.z - 230.0) * 0.012, nearW = 1.0 - smoothstep(50.0, 95.0, wd);',
    '      if (nearW > 0.0 && hy < 3.0) {',
    '        bool alongZ = abs(N.x) > abs(N.z); float hc2 = alongZ ? vWorld.z : vWorld.x, other = alongZ ? vWorld.x : vWorld.z;',
    '        float pid = floor(hc2 / 6.5) + floor(other / 7.0 + 0.5) * 17.0, pu = fract(hc2 / 6.5), ph = hash(vec2(pid, 5.3)), ph2 = hash(vec2(pid, 8.1));',
    '        float ptop = 0.95 + 0.30 * hash(vec2(floor(other / 7.0 + 0.5), 2.0)) + (vnoise(vec2(hc2 * 2.0, 1.0)) - 0.5) * 0.05;',
    '        float wallId = hash(vec2(floor(other / 7.0 + 0.5), floor(hc2 / 13.0) + 4.0));',
    '        vec3 dado = wallId < 0.22 ? vec3(0.46,0.68,0.60) : wallId < 0.36 ? vec3(0.34,0.50,0.68) : wallId < 0.46 ? vec3(0.80,0.62,0.34) : wallId < 0.54 ? vec3(0.62,0.42,0.40) : wallId < 0.66 ? vec3(0.52,0.52,0.50) : base * 0.84;',
    '        float flake = smoothstep(0.68, 0.76, vnoise(vec2(hc2, hy) * 1.3 + 3.0) + (1.0 - smoothstep(0.0, 0.3, hy)) * 0.10);',
    '        float inD = 1.0 - smoothstep(ptop - 0.012, ptop + 0.012, hy);',
    '        base = mix(base, mix(dado * (0.92 + 0.12 * vnoise(vec2(hc2, hy) * 3.0)), base * 0.86, flake), inD * nearW);',
    '        base *= 1.0 - (1.0 - smoothstep(0.0, 0.5, hy)) * 0.24 * nearW;',
    '        if (ph2 > 0.90 && hy > 0.12 && hy < 2.75) {',   // a mural, one panel in ten: the flag flying; the Dome of the Rock between cypresses; the sea with a fishing boat and gulls; an olive branch; the key of return under two doves
    '          float mu = pu * 6.5, my = hy, k = floor(ph * 5.0); vec2 kp = vec2(mu, my); vec3 mc;',
    '          float m = smoothstep(0.15, 0.21, mu) * (1.0 - smoothstep(6.29, 6.35, mu)) * smoothstep(0.12, 0.17, my) * (1.0 - smoothstep(2.62, 2.68, my));',
    '          if (k < 0.5) {',
    '            float fy = my + sin(mu * 1.3 - 0.4) * 0.12 * smoothstep(0.4, 3.0, mu), t = (fy - 0.35) / 2.1;',
    '            mc = t > 0.6667 ? vec3(0.07) : t > 0.3333 ? vec3(0.95, 0.95, 0.92) : vec3(0.02, 0.50, 0.25);',
    '            mc = mix(mc, vec3(0.82, 0.10, 0.12), step(mu - 0.45, (1.0 - abs(t - 0.5) * 2.0) * 1.9)) * (0.90 + 0.14 * sin(mu * 1.3 + 0.8));',
    '            mc = mix(mix(vec3(0.62, 0.80, 0.92), vec3(0.90, 0.95, 0.97), (my - 0.12) / 2.6), mc, step(0.0, t) * step(t, 1.0) * step(0.45, mu) * step(mu, 6.05));',
    '            mc = mix(mc, vec3(0.22, 0.19, 0.16), step(abs(mu - 0.38), 0.05));',
    '          } else if (k < 1.5) {',
    '            float dx = mu - 3.25; mc = mix(vec3(0.98, 0.86, 0.62), vec3(0.50, 0.74, 0.92), smoothstep(0.6, 2.6, my)); mc = mix(mc, vec3(0.42, 0.52, 0.30), step(my, 0.55));',
    '            float aw = fract(dx / 0.36 + 0.5), win = step(0.36, aw) * step(aw, 0.64) * step(0.66, my) * step(my, 1.02 + 0.16 * (1.0 - abs(aw - 0.5) * 7.0));',
    '            mc = mix(mc, mix(mix(vec3(0.18, 0.42, 0.72), vec3(0.26, 0.54, 0.82), step(0.5, fract(my * 7.0))), vec3(0.07, 0.10, 0.20), win), step(abs(dx), 1.25) * step(0.55, my) * step(my, 1.40));',
    '            mc = mix(mc, vec3(0.88, 0.86, 0.78), step(abs(dx), 0.75) * step(1.40, my) * step(my, 1.55));',
    '            mc = mix(mc, mix(vec3(1.0, 0.86, 0.40), vec3(0.84, 0.60, 0.14), smoothstep(-0.6, 0.4, dx)), step(length(vec2(dx / 0.80, (my - 1.55) / 0.78)), 1.0) * step(1.55, my));',
    '            mc = mix(mc, vec3(0.80, 0.62, 0.20), step(abs(dx), 0.03) * step(2.30, my) * step(my, 2.52));',
    '            mc = mix(mc, vec3(0.10, 0.30, 0.16), max(step(length(vec2((mu - 0.95) / 0.28, (my - 1.30) / 0.82)), 1.0), step(length(vec2((mu - 5.55) / 0.28, (my - 1.30) / 0.82)), 1.0)));',
    '          } else if (k < 2.5) {',
    '            mc = mix(vec3(0.98, 0.82, 0.50), vec3(0.52, 0.76, 0.92), smoothstep(1.2, 2.6, my)); mc = mix(mc, vec3(1.0, 0.68, 0.20), step(length(kp - vec2(5.3, 2.05)), 0.32));',
    '            vec3 wc = mix(vec3(0.08, 0.36, 0.62), vec3(0.14, 0.56, 0.74), smoothstep(0.15, 1.15, my)); wc = mix(wc, vec3(0.90, 0.96, 0.98), step(0.86, fract(my * 3.2 + sin(mu * 2.6) * 0.25)) * 0.85);',
    '            mc = mix(mc, wc, step(my, 1.15 + 0.05 * sin(mu * 3.0)));',
    '            float bx = mu - 2.7; mc = mix(mc, my > 1.31 ? vec3(0.16, 0.36, 0.70) : my > 1.24 ? vec3(0.82, 0.14, 0.12) : vec3(0.95, 0.95, 0.92), step(1.05, my) * step(my, 1.40) * step(abs(bx), 0.85 + (my - 1.05) * 1.6));',
    '            mc = mix(mc, vec3(0.20, 0.55, 0.36), step(abs(bx - 0.35), 0.32) * step(1.40, my) * step(my, 1.78)); mc = mix(mc, vec3(0.12, 0.14, 0.18), step(abs(bx - 0.35), 0.22) * step(1.55, my) * step(my, 1.68));',
    '            mc = mix(mc, vec3(0.20, 0.16, 0.12), step(abs(bx + 0.45), 0.035) * step(1.40, my) * step(my, 2.45));',
    '            for (int g = 0; g < 3; g++) { vec2 gd = kp - (g == 0 ? vec2(1.1, 2.15) : g == 1 ? vec2(4.1, 2.35) : vec2(4.55, 1.92)); float ax = abs(gd.x);',
    '              mc = mix(mc, vec3(0.16, 0.18, 0.22), step(ax, 0.26) * (1.0 - smoothstep(0.02, 0.038, abs(gd.y - (ax * 0.9 - ax * ax * 2.2))))); }',
    '          } else if (k < 3.5) {',
    '            mc = vec3(0.94, 0.90, 0.80); float sy = 1.35 + 0.35 * sin((mu - 0.6) * 0.6);',
    '            mc = mix(mc, vec3(0.40, 0.30, 0.20), step(0.6, mu) * step(mu, 5.8) * (1.0 - smoothstep(0.025, 0.04, abs(my - sy))));',
    '            for (int i = -1; i <= 1; i++) { float li = floor((mu - 0.6) / 0.42) + float(i), lx = 0.6 + (li + 0.5) * 0.42;',
    '              if (lx < 0.6 || lx > 5.7) continue;',
    '              float ly = 1.35 + 0.35 * sin((lx - 0.6) * 0.6);',
    '              for (int j = 0; j < 2; j++) { float sg = j == 0 ? 1.0 : -1.0, ca = cos(sg * 0.75), sa = sin(sg * 0.75); vec2 d0 = kp - vec2(lx + 0.16, ly + sg * 0.14), d1 = vec2(ca * d0.x + sa * d0.y, -sa * d0.x + ca * d0.y);',
    '                mc = mix(mc, mix(vec3(0.30, 0.42, 0.18), vec3(0.52, 0.62, 0.34), step(abs(d1.y), 0.01)), step(length(vec2(d1.x / 0.26, d1.y / 0.075)), 1.0)); }',
    '              mc = mix(mc, vec3(0.16, 0.12, 0.20), step(0.55, hash(vec2(li, pid))) * step(length(kp - vec2(lx - 0.05, ly - 0.13)), 0.075)); }',
    '          } else {',
    '            mc = vec3(0.93, 0.78, 0.42); vec2 kc = kp - vec2(1.35, 1.35);',
    '            float key = step(length(kc), 0.48) * step(0.26, length(kc)) + step(1.78, mu) * step(mu, 5.1) * step(abs(my - 1.35), 0.09) + step(1.0, my) * step(my, 1.35) * (step(abs(mu - 4.55), 0.10) + step(abs(mu - 4.92), 0.10));',
    '            mc = mix(mc, vec3(0.10, 0.09, 0.08), clamp(key, 0.0, 1.0));',
    '            for (int g = 0; g < 2; g++) { vec2 dd = kp - (g == 0 ? vec2(3.0, 2.05) : vec2(4.1, 2.30));',
    '              mc = mix(mc, vec3(0.97, 0.97, 0.95), clamp(step(length(vec2(dd.x / 0.30, dd.y / 0.10)), 1.0) + step(length(vec2((dd.x + 0.05) / 0.12, (dd.y - 0.18) / 0.22)), 1.0) * step(0.0, dd.y) + step(length(dd - vec2(0.30, 0.06)), 0.07), 0.0, 1.0)); }',
    '          }',
    '          mc *= 0.92 + 0.10 * vnoise(vec2(hc2, hy) * 4.0); mc = mix(mc, base, smoothstep(0.74, 0.84, vnoise(vec2(hc2, hy) * 1.1 + 11.0)) * 0.55);',   // sun-faded, and flaking back to the render here and there
    '          base = mix(base, mc, m * nearW);',
    '        } else if (ph2 > 0.64 && hy > 0.6 && hy < 2.45) {',   // a slogan sprayed in one colour, one line or two
    '          float sc = 0.30, r0 = 1.62 + ph * 0.18, ink = script(vec2(hc2 / sc, (hy - r0) / sc), pid);',
    '          if (ph > 0.5) ink = max(ink, script(vec2(hc2 / sc + 3.7, (hy - r0 + 0.62) / sc), pid + 19.0));',
    '          ink *= step(0.05, pu) * step(pu, 0.40 + ph * 0.52);',
    '          vec3 ic = ph < 0.42 ? vec3(0.06, 0.38, 0.16) : ph < 0.68 ? vec3(0.06, 0.06, 0.07) : ph < 0.86 ? vec3(0.66, 0.08, 0.08) : vec3(0.12, 0.24, 0.58);',
    '          base = mix(base, ic, ink * 0.92 * nearW);',
    '        }',
    '      }',
    '      base *= 1.0 - uNight * (0.30 + 0.25 * (1.0 - gridOn(vWorld.xz)));',   // after dark the pale render goes grey under the moon, darker still where the mains are off
    '      if (uSeed > 59.5) {',   // a far block: its windows painted on, storey by storey, lit by the district's turn on the grid
    '        float hc = abs(N.x) > abs(N.z) ? vWorld.z : vWorld.x; vec2 wq = vec2(hc / 3.3, fy), wf = fract(wq), wc = floor(wq);',
    '        float win = step(0.26, wf.x) * step(wf.x, 0.74) * step(0.32, wf.y) * step(wf.y, 0.80) * step(0.6, fy), hh = hash(wc + floor(vWorld.xz / 37.0) * 1.37);',
    '        base = mix(base, vec3(0.15, 0.17, 0.19) + uHorizon * 0.14, win * 0.8 * (1.0 - step(0.82, hh) * 0.6));',
    '        float nk = (1.0 - smoothstep(45.0, 90.0, wd)) * step(0.6, fy);',
    "        float paneOpen=1.0;",
    '        if (nk > 0.0) {',
    '          float hw2 = hash(wc + floor(vWorld.xz / 37.0) * 2.71), mx = min(wf.x - 0.26, 0.74 - wf.x) * 3.3, my = min(wf.y - 0.32, 0.80 - wf.y) * 3.0;',
    '          float cur = win * step(0.68, hw2) * step(wf.y, 0.80 - (0.1 + hw2 * 0.25)) * (0.85 + 0.15 * sin(hc * 38.0));',
    '          vec3 curC = hw2 < 0.76 ? vec3(0.62, 0.56, 0.46) : hw2 < 0.86 ? vec3(0.58, 0.26, 0.30) : hw2 < 0.94 ? vec3(0.30, 0.42, 0.58) : vec3(0.62, 0.54, 0.30);',
    '          base = mix(base, curC * (0.45 + 0.35 * (1.0 - uNight)), cur * 0.8 * nk);',
    '          float frame = win * (1.0 - step(0.055, min(mx, my))) + win * (1.0 - smoothstep(0.015, 0.03, abs(wf.x - 0.5) * 3.3)) * step(0.5, hw2);',
    '          float sillX = step(0.235, wf.x) * step(wf.x, 0.765) * step(0.6, fy), sill = sillX * step(0.285, wf.y) * step(wf.y, 0.32), sillSh = sillX * step(0.22, wf.y) * step(wf.y, 0.285) * (1.0 - (0.285 - wf.y) * 15.0);',
    '          float camp = step(1150.0, vWorld.x) * step(0.3, fract(hw2 * 5.3)), bars = win * camp * max(1.0 - smoothstep(0.008, 0.016, abs(fract(hc / 0.15) - 0.5) * 0.15), 1.0 - smoothstep(0.008, 0.016, abs(fract(wf.y * 3.0 / 0.48) - 0.5) * 0.48));',
    '          float gc = fract(hw2 * 11.7); vec3 grC = gc < 0.35 ? vec3(0.22, 0.38, 0.66) : gc < 0.6 ? vec3(0.34, 0.56, 0.46) : gc < 0.82 ? vec3(0.86, 0.86, 0.82) : vec3(0.16, 0.16, 0.16);',
    "          paneOpen=1.0-nk*clamp(max(frame,max(bars,cur*.91)),0.0,1.0);",
    '          base = mix(base, vec3(0.80, 0.80, 0.77), min(frame, 1.0) * nk); base = mix(base, grC, bars * nk);',
    '          base = mix(base, base * 1.12 + 0.05, sill * nk); base *= 1.0 - sillSh * 0.35 * nk;',
    '        }',
    "        if(win*uNight>.001){",
    "          vec2 nd=normalize(N.xz+vec2(.000001)), tg=vec2(nd.y,-nd.x);",
    "          float component=abs(nd.x)>abs(nd.y)?tg.y:tg.x;",
    "          vec2 rcXZ=vWorld.xz+tg*((.5-wf.x)*3.3/component);",
    "          vec3 rc=roomNight(vec3(rcXZ.x,vWorld.y+(.5-wf.y)*3.0,rcXZ.y),nd);",
    "          // Procedural windows cover more area than the detailed apertures. Soften the backing storeys, not the city exposure.",
    "          float ink=smoothstep(.26,.30,wf.x)*(1.0-smoothstep(.70,.74,wf.x))*smoothstep(.32,.36,wf.y)*(1.0-smoothstep(.76,.80,wf.y));",
    "          float lw=ink*paneOpen*uNight*rc.x; vec3 emission=rc.y>.5?winLit(rc.z,1.0):mix(vec3(.67,.77,.83),vec3(.86,.61,.36),smoothstep(.65,.95,rc.z));",
    "          base=mix(base,emission*mix(.63,.75,rc.z),lw);unlit=max(unlit,lw*mix(.70,.86,rc.y));",
    "        }",

    '      }',
    '    }',
    '    if (N.y > 0.8 && uSeed > 55.5 && uSeed < 56.5) {',   // the plaza: interlocking concrete pavers, grey with bands of red, joints filled with sand
    '      vec2 pq = vWorld.xz / vec2(0.24, 0.12); pq.x += step(1.0, mod(floor(pq.y), 2.0)) * 0.5; vec2 pc = floor(pq), pf = fract(pq);',
    '      float joint = 1.0 - smoothstep(0.0, 0.08, min(min(pf.x, 1.0 - pf.x) * 2.0, min(pf.y, 1.0 - pf.y)));',
    '      float pd = length(vWorld - uCam), pk = 1.0 - smoothstep(14.0, 40.0, pd);',
    '      float band = step(0.86, fract(vWorld.z / 4.2)) + step(0.94, fract(vWorld.x / 8.4)) * step(0.5, fract(vWorld.z / 4.2 + 0.25)); band = min(band, 1.0);',
    '      vec3 pav = mix(vec3(0.66, 0.65, 0.62), vec3(0.62, 0.34, 0.28), band) * (0.90 + 0.16 * hash(pc));',
    '      pav = mix(pav, pav * 0.82 + vec3(0.06, 0.05, 0.02), smoothstep(0.55, 0.8, vnoise(vWorld.xz * 0.4)) * 0.6);',   // worn and dusty where feet go
    '      base = mix(mix(vec3(0.65, 0.60, 0.55), vec3(0.64, 0.48, 0.42), 0.18), mix(pav, vec3(0.70, 0.64, 0.50), joint * 0.8), pk);',
    '    }',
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
    '    if (uCam.y < 0.0) { gl_FragColor = vec4(grade(uFog + lampFog(uCam + normalize(vWorld - uCam) * uFogFar * 1.5)), 1.0); return; }',   // under the sea: the open water past everything, lit where a lamp boat lies over it
    '    float h = clamp(normalize(vWorld - uCam).y * 2.2 + 0.08, 0.0, 1.0);',
    '    vec3 sd = normalize(vWorld - uCam);',
    '    vec3 col = skyGlow(sd, h); float sdl = max(dot(sd, normalize(uSunDir)), 0.0); vec3 Lsk = normalize(uSunDir); float lowS = (1.0 - smoothstep(0.02, 0.38, Lsk.y)) * (1.0 - uNight); float az = dot(normalize(sd.xz + 1e-4), normalize(Lsk.xz + 1e-4)) * 0.5 + 0.5;',
    '    vec3 disc = mix(vec3(1.0, 0.96, 0.84), mix(vec3(1.0, 0.62, 0.30), vec3(1.0, 0.42, 0.16), smoothstep(0.12, 0.02, Lsk.y)), lowS);',   // the disc reddens as it nears the sea
    '    col = mix(col, mix(disc, vec3(0.93, 0.95, 1.0), uNight), smoothstep(0.99905, 0.99935, sdl));',
    '    vec4 ccl = skyCloud(sd); col = mix(col, ccl.rgb, ccl.a);',
    '    float dmask = smoothstep(0.99905, 0.99935, sdl) * (1.0 - uNight);',
    '    col = mix(col, disc * 1.15, dmask * (1.0 - ccl.a * 0.30)); col += uSunCol * vec3(1.0, 0.78, 0.50) * (pow(sdl, 1400.0) * 0.45 + pow(sdl, 260.0) * ccl.a * 0.55) * (1.0 - uNight);',   // the sun burns through cloud, its edges lit
    '    if (uNight > 0.01) { vec3 dd = sd; vec3 gax = normalize(vec3(0.95, 0.25, 0.15)), ge1 = normalize(cross(gax, vec3(0.0, 1.0, 0.0))), ge2 = cross(gax, ge1);',
    '      float gb = dot(dd, gax), ga = atan(dot(dd, ge2), dot(dd, ge1)), band = exp(-gb * gb * 9.0);',
    '      float mott = vnoise(vec2(ga * 4.0, gb * 7.0)) * 0.55 + vnoise(vec2(ga * 11.0, gb * 18.0) + 3.0) * 0.30 + vnoise(vec2(ga * 30.0, gb * 50.0) + 8.0) * 0.15;',
    '      float lane = 1.0 - (1.0 - smoothstep(0.0, 0.07, abs(gb - 0.02 + (vnoise(vec2(ga * 3.0, 2.0)) - 0.5) * 0.10))) * 0.55;',
    '      float clearSky = (1.0 - ccl.a * 1.3) * smoothstep(0.02, 0.2, dd.y);',
    '      col += vec3(0.60, 0.62, 0.78) * band * smoothstep(0.25, 0.85, mott) * lane * 0.16 * uNight * max(clearSky, 0.0);',
    '      vec2 sc = vec2(atan(dd.z, dd.x) * 520.0, dd.y * 840.0); vec2 sc2 = floor(sc); float hs = hash(sc2);',
    '      float st = step(mix(0.9978, 0.9940, band * smoothstep(0.3, 0.7, mott)), hs), br = 0.30 + 1.5 * pow(hash(sc2 + 5.0), 3.0);',
    '      float tw = 0.6 + 0.4 * sin(uTime * 2.0 + hash(sc2 + 3.0) * 30.0); vec3 stc = mix(vec3(1.0, 0.86, 0.72), vec3(0.78, 0.86, 1.0), hash(sc2 + 9.0));',
    '      col += stc * st * br * tw * uNight * max(clearSky, 0.0); }',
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
    '    float w1 = vnoise(vWorld.xz * 2.3 + vec2(uTime * 0.33, uTime * 0.21)), w2 = vnoise(vWorld.xz * 5.1 - vec2(uTime * 0.47, -uTime * 0.29));',
    '    if (uKind > 0.5) { float downstream = vUv.y - uTime * 1.30; w1 = vnoise(vec2(vUv.x * 1.65, downstream * 1.55)); w2 = vnoise(vec2(vUv.x * 4.5, downstream * 3.7)); }',
    '    base = mix(uBase, uAccent, smoothstep(0.30, 0.80, w1 * 0.6 + w2 * 0.4));',
    '    base += vec3(0.28, 0.34, 0.35) * smoothstep(0.66, 0.86, w1 * w2 * 1.5 + w2 * 0.35); specK = 0.5;',
    '  }',
    // wildlife.js and kites.js (uSeed 91): one mesh painted in bands, the band in uv.y. 0 base, 1 accent, 2 near-black,
    // 3 off-white, 4 beak yellow, 5-7 a kite's own bright colours, 8-9 a cat's coat and its patches, 10 quail brown.
    // The colours that differ per copy come from its id: uv.x's whole part when instanced, uKind when drawn alone.
    '  if (uMat < 0.5 && uSeed > 90.5 && uSeed < 91.5) {',
    '    float bd = floor(vUv.y + 0.5), wid = floor(vUv.x) + uKind;',
    '    if (bd > 0.5 && bd < 1.5) base = uAccent; else if (bd < 2.5 && bd > 1.5) base = vec3(0.06, 0.06, 0.07); else if (bd < 3.5 && bd > 2.5) base = vec3(0.93, 0.92, 0.88);',
    '    else if (bd < 4.5 && bd > 3.5) base = vec3(0.95, 0.66, 0.12);',
    '    else if (bd < 7.5 && bd > 4.5) { float hu = hash(vec2(wid * 1.37, bd * 3.1)); base = clamp(0.5 + 0.62 * cos(6.2832 * (hu + vec3(0.0, 0.33, 0.67))), 0.03, 1.0); base = mix(base, vec3(0.95, 0.12, 0.10), step(0.86, hash(vec2(bd, wid))));',
    '      base *= 0.92 + 0.12 * step(0.5, fract(vUv.x * 4.0)); specK = 0.15; }',   // printed kite plastic: two tones of each panel
    '    else if (bd < 9.5 && bd > 7.5) { float hc = hash(vec2(wid * 0.71, 4.3)); vec3 coat = hc < 0.30 ? vec3(0.78, 0.44, 0.17) : hc < 0.52 ? vec3(0.42, 0.40, 0.37) : hc < 0.70 ? vec3(0.07, 0.065, 0.06) : hc < 0.82 ? vec3(0.44, 0.32, 0.21) : vec3(0.88, 0.80, 0.64);',
    '      float tb = (hc < 0.30 || (hc > 0.30 && hc < 0.52) || (hc > 0.70 && hc < 0.82)) ? 0.78 + 0.22 * step(0.5, fract(vWorld.y * 9.0 + vWorld.x * 2.0 + vWorld.z * 2.0)) : 1.0;',   // tabby stripes on the gingers, greys and browns
    '      base = bd < 8.5 ? coat * tb : mix(coat * 0.9, vec3(0.92, 0.90, 0.86), step(0.35, hash(vec2(wid, 9.1)))); }',
    '    else if (bd > 9.5) base = vec3(0.56, 0.42, 0.25) * (0.8 + 0.4 * vnoise(vWorld.xz * 40.0 + vWorld.y * 30.0));',
    '  }',
    // wildlife.js (uSeed 92): a mist net of fine black nylon. Near to, the diamond mesh itself; further off it thins to a
    // dark haze (a dither, so it needs no sorting) with the heavier shelf strings still reading as lines
    '  if (uMat < 0.5 && uSeed > 91.5 && uSeed < 92.5) {',
    '    float dn = length(uCam - vWorld); vec2 q = vUv * 26.0;',
    '    float mesh = 1.0 - smoothstep(0.03, 0.08, min(abs(fract(q.x + q.y) - 0.5), abs(fract(q.x - q.y) - 0.5)) * 2.0);',
    '    float shelf = 1.0 - step(max(0.006, dn * 0.0011), abs(fract(vUv.y * 1.6 + 0.5) - 0.5) / 1.6);',
    '    float cov = max(mix(mesh * 0.8, 0.12, smoothstep(4.0, 14.0, dn)), shelf * 0.9);',
    '    if (hash(floor(gl_FragCoord.xy) + uSeed) > cov) discard;',
    '  }',
    '  if (uMat > 6.5 && uMat < 7.5) { specK = 0.35; if (uMat > 7.2 && vUv.y < -1.5) { float warmth = -2.0-vUv.y; base = vec3(vUv.x+warmth,vUv.x,vUv.x-warmth); specK=0.13; } }', // glossy fruit
    '  if (uMat > 7.5 && uMat < 8.5) { gl_FragColor = vec4(uBase, uAlpha * (1.0 - smoothstep(0.55, 1.0, length(vUv - 0.5) * 2.0))); return; }', // soft shadow / ring
    '  if (uMat > 8.5 && uMat < 9.5) { unlit = 1.0; }',
    '  if(uMat>8.5&&uMat<9.5&&uSeed>160.5&&uSeed<161.5){vec2 st;vec4 lamp=shopSupply(st);',
    '    float side=abs(st.x*2.0-1.0);float taper=(1.0-smoothstep(.38,.995,side))*(1.0-smoothstep(.10,1.0,st.y));',
    '    float fade=1.0-smoothstep(110.0,245.0,length(vWorld-uCam)); gl_FragColor=vec4(grade(lamp.rgb),uAlpha*lamp.a*taper*fade);return;}',
    // a lit shop seen from the street at night: shelves of goods up the back wall, a strip light's glare at the top, the floor darker
    '  if (uMat > 8.5 && uMat < 9.5 && uSeed > 63.5 && uSeed < 64.5) { vec2 st;vec4 lamp=shopSupply(st); float sv=st.y,su=st.x; vec2 gc = vec2(floor(su * 11.0), floor(sv * 5.0));',
    '    float shelf = step(0.86, fract(sv * 5.0)) * step(0.15, sv) * step(sv, 0.80), goods = step(0.35, hash(gc + uBase.xy * 7.0)) * step(0.2, sv) * step(sv, 0.80) * (1.0 - shelf);',
    '    vec3 gcol = mix(vec3(0.85, 0.30, 0.20), vec3(0.25, 0.55, 0.85), hash(gc + 3.1)); gcol = mix(gcol, vec3(0.95, 0.85, 0.35), step(0.7, hash(gc + 5.7)));',
    '    base = uBase * mix(0.55, 1.0, smoothstep(0.0, 0.5, sv)); base = mix(base, base * gcol * 1.3, goods * 0.55); base *= 1.0 - shelf * 0.45; base += uBase * smoothstep(0.86, 0.97, sv) * 0.35; float tube=(1.0-smoothstep(.025,.085,abs(sv-.87)))*(1.0-smoothstep(.22,.4,abs(su-.50))); base=mix(vec3(.026,.035,.039),base*lamp.rgb+lamp.rgb*tube*.38, lamp.a); }',
    '#endif',
    '#if defined(G_BARK)',
    '  if (uMat > 10.5 && uMat < 11.5) {', // bark, by species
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
    '#if defined(G_SEA)',
    '  if (uMat > 14.5 && uMat < 15.5) {', // the sea: deep blue to shallow turquoise, sky in the slopes, the sun's road, foam on the shore
    '    float depth = vUv.y;',
    '    if (uCam.y < 0.0) {', // from below: a bright rippling window straight up, the sun burning in it, mirrored dark green beyond
    '      vec3 Vd = normalize(vWorld - uCam); float ud = length(vWorld - uCam);',
    '      float q1 = vnoise(vWorld.xz * 1.1 + vec2(uTime * 0.35, uTime * 0.22)), q2 = vnoise(vWorld.xz * 2.9 - vec2(uTime * 0.41, -uTime * 0.30));',
    '      vec3 Nu = normalize(vNormal); if (Nu.y < 0.0) Nu = -Nu;',
    '      float ct = abs(Vd.y) + dot(Nu.xz, Vd.xz) * 0.9 + (q1 - 0.5) * 0.07 + (q2 - 0.5) * 0.04;',   // Snell's window: the whole sky squeezed into a cone of 48 degrees
    '      float win = smoothstep(0.64, 0.69, ct), rim = falloff(0.0, 0.03, abs(ct - 0.675));',
    '      vec3 skyIn = mix(mix(uHorizon, uFog, 0.3) * 1.15 + uSunCol * 0.10, uHorizon * 1.35 + uSunCol * 0.12, smoothstep(0.69, 0.93, ct));',
    '      vec3 lightIn = mix(skyIn, skyIn * mix(uAccent, vec3(1.0), 0.6), 0.25) * (0.85 + 0.35 * q1 * q2 * 2.0);',
    '      vec3 Ls = normalize(uSunDir); float sd = max(dot(Vd, Ls), 0.0);',
    '      lightIn += uSunCol * (pow(sd, 40.0) * 1.6 + pow(sd, 6.0) * 0.25) * smoothstep(0.0, 0.2, Ls.y);',
    '      float wq1 = vnoise(vWorld.xz * 0.9 + vec2(uTime * 0.31, uTime * 0.19)), wq2 = vnoise(vWorld.xz * 1.05 - vec2(uTime * 0.23, -uTime * 0.29));',
    '      float web = pow(1.0 - abs(wq1 - wq2), 7.0), near = smoothstep(0.12, 0.62, ct);',   // the moving web of light where the wave facets tip the window's brightness down at the eye
    '      vec3 mirror = uFog * (0.92 + 0.30 * q2) * (1.0 + 0.45 * near) + (uSunCol * 0.42 + uHorizon * 0.22) * web * near * (1.0 - uNight * 0.85);',   // beyond it the surface mirrors the lit water below: silvery teal, not a dark lid
    '      vec3 col = mix(mirror, lightIn, win) + (uSunCol * 0.6 + uHorizon * 0.5) * rim * 0.8;',
    '      col += uSunCol * smoothstep(0.62, 0.80, q1 * q2 * 2.2) * 0.25 * win;',
    '      if (uLamp.w > 0.001) { float lr = length(vWorld.xz - uLamp.xz); col += vec3(1.0, 0.78, 0.48) * uLamp.w * (exp(-lr * lr * 0.02) * 0.9 + exp(-lr * 0.12) * 0.25) * (0.8 + 0.4 * q1); }',
    '      col = mix(col, uFog, smoothstep(uFogNear * 4.0, uFogFar * 1.4, ud) * (1.0 - win * 0.6)) + lampFog(vWorld);',
    '      gl_FragColor = vec4(grade(col), 1.0); return;',
    '    }',
    '    vec2 seaP = vWorld.xz;',
    '    vec2 drift = vec2(seaNoise(seaP * 0.046 + vec2(uTime * 0.015, 8.3)), seaNoise(seaTurn(seaP) * 0.041 + vec2(19.7, -uTime * 0.014))) - 0.5;',
    '    vec2 waveWorld = seaP + drift * 8.0;',
    '    if (uWaterQ > 0.5) {',  // the fine sea
    '      float dist = length(vWorld - uCam);',
    '      float pixel = dist * 0.8 / (max(uRes.y, 1.0) * max(abs(V.y), 0.06));',
    '      float farFlat = smoothstep(100.0, 460.0, dist);',
    '      vec2 gsum = vec2(0.0);',
    '      if (farFlat < 0.999) {',
    hqFragmentGLSL(),
    '      }',
    // ripples spreading from every hull nearby, and white water where the hull meets the sea
    '      float touch = 0.0, wake = 0.0;',
    '      if (dist < 165.0) for (int i = 0; i < 8; i++) {',
    '        vec4 bo = uBoats[i]; vec4 bb = uBoatsB[i]; if (bb.x <= 0.0) continue;',
    '        vec2 d = vWorld.xz - bo.xy; vec2 fw = vec2(sin(bo.z), cos(bo.z));',
    '        float al = dot(d, fw), ac = dot(d, vec2(fw.y, -fw.x));',
    '        float e = length(vec2(al / (bo.w * 0.47), ac / (bb.x * 0.47)));',
    '        float gap = (e - 1.0) * bb.x * 0.5;',
    '        if (gap > 7.0 && (bb.z < 0.5 || al > 0.0)) continue;',
    '        vec2 rd = normalize(d + 1e-4);',
    '        float ring = sin(gap * 6.5 - uTime * 3.1 + bb.y + vnoise(vWorld.xz * 0.9) * 4.0) * exp(-max(gap, 0.0) * 0.75) * (0.030 + 0.05 * bb.z);',
    '        gsum += rd * ring * falloff(0.55, 1.6, pixel * 3.0);',
    '        touch = max(touch, exp(-max(gap, 0.0) * (5.0 - 2.5 * bb.z)) * step(-0.25, gap));',
    '        touch = max(touch, bb.z * exp(-max(gap, 0.0) * 1.2) * smoothstep(0.15, 0.95, al / (bo.w * 0.5)) * 1.3);',  // the bow pushing water aside
    // a boat under way: the Kelvin wedge of 19.5 degrees, foam along its arms, waves across it, churned water behind the stern
    '        float back = -al - bo.w * 0.45;',
    '        if (bb.z > 0.001 && back > 0.0 && back < 95.0) {',
    '          float lat = abs(ac), fade = exp(-back * 0.032)*bb.z*(1.0-smoothstep(110.0,165.0,dist)), edge = back * 0.354 + bb.x * 0.4;',
    '          float fw2 = vnoise(vWorld.xz * 1.6 + vec2(uTime * 0.2, -uTime * 0.3)) * 0.6 + vnoise(vWorld.xz * 4.3) * 0.4;',
    '          float arm = falloff(0.0, 0.6 + back * 0.03, abs(lat - edge)), inside = 1.0 - smoothstep(edge - 0.6, edge + 0.6, lat);',
    '          float cusp = sin(back * 1.25 - uTime * 2.4 + fw2 * 2.0);',
    '          gsum += (fw * cusp * inside * 0.05 + vec2(fw.y, -fw.x) * sign(ac) * arm * cusp * 0.07) * fade * falloff(0.55, 1.6, pixel * 3.0);',
    '          float prop = falloff(0.0, bb.x * 0.5 + back * 0.06, lat) * exp(-back * 0.085);',
    '          wake = max(wake, max(arm * fade * smoothstep(0.38, 0.72, fw2) * 0.85, prop * smoothstep(0.22, 0.62, fw2)));',
    '        }',
    '      }',
    '      vec3 Nv = normalize(vNormal);',
    '      vec2 slope = Nv.xz / max(Nv.y, 0.2) * (1.0 - farFlat * 0.91) - gsum * (1.0 - farFlat * 0.88) + drift * (0.033 + 0.025 * farFlat);',
    '      float r1 = (vnoise(waveWorld * 2.3 + vec2(uTime * 0.41, uTime * 0.53)) - 0.5) * falloff(0.4, 1.3, pixel * 2.3);',
    '      float r2 = (vnoise(seaTurn(waveWorld) * 6.1 - vec2(uTime * 0.67, -uTime * 0.44)) - 0.5) * falloff(0.4, 1.3, pixel * 6.1);',
    '      slope += vec2(r1 * 0.10 + r2 * 0.06, r2 * 0.10 - r1 * 0.05);',
    // calm slicks where the wind doesn't reach: smoother water in long drifting patches
    '      float slick = smoothstep(0.58, 0.78, seaNoise(seaTurn(seaP) * 0.023 + vec2(uTime * 0.006, -uTime * 0.004)) * 0.7 + seaNoise(waveWorld * 0.068) * 0.3);',
    '      slope *= 1.0 - 0.45 * slick;',
    '      vec3 Nw = normalize(vec3(slope.x, 1.0, slope.y));',
    '      vec3 Ls = normalize(uSunDir), Hh = normalize(Ls + V);',
    // a low sun across grazing water: the long swell's faces would mirror the sky in ruled lines, so the ripples carry the reflection
    '      float lowSun = 1.0 - smoothstep(0.06, 0.40, Ls.y), graze = 1.0 - smoothstep(0.05, 0.30, V.y);',
    '      float glintSoft = lowSun * (0.45 + 0.55 * graze);',
    '      vec3 Ns = normalize(mix(Nw, normalize(vec3(r1 * 0.10 + r2 * 0.06, 1.0, r2 * 0.10 - r1 * 0.05)), 0.8 * glintSoft));',
    '      float NV = max(dot(Ns, V), 0.0);',
    '      float fres = 0.02 + 0.98 * pow(1.0 - NV, 5.0);',
    '      vec3 Rs = reflect(-V, Ns); Rs.y = abs(Rs.y); vec3 R = Rs;',
    '      vec3 skyRef = skyGlow(R, clamp(R.y * 2.2 + 0.08, 0.0, 1.0)); vec4 rcl = skyCloud(R); skyRef = mix(skyRef, rcl.rgb, rcl.a * 0.85);',   // the sky and its clouds, sunset colours and all, mirrored
    '      skyRef += uSunCol * pow(max(dot(Rs, Ls), 0.0), mix(mix(470.0, 100.0, farFlat), 140.0, glintSoft * 0.6)) * mix(3.0, 0.42, farFlat) * smoothstep(-0.05, 0.1, Ls.y);',
    // the body of the water: turquoise over sand in the shallows, deep blue out at sea, darker looking straight down
    '      float depth = vUv.y;',
    '      vec3 deep = uBase * 0.85, shal = mix(uAccent, vec3(0.55, 0.78, 0.62), 0.25);',
    '      vec3 body = seaBody(vWorld.xz, depth, 1.0 - smoothstep(0.16, 0.45, vUv.x));',
    '      body *= 0.75 + 0.35 * (1.0 - NV);',
    '      float sunUp = smoothstep(-0.10, 0.25, Ls.y);',
    '      vec3 col = body * (uSunCol * (0.30 + 0.40 * max(Ls.y, 0.0)) + uSky * 0.35 + uGround * 0.10);',
    // light coming through the swell: the thin top of every crest glows green-blue, most of all against the sun
    '      float crest = smoothstep(0.055, 0.44, vH) * (1.0 - farFlat * 0.85);',
    '      vec3 Lf = normalize(vec3(Ls.x, 0.0, Ls.z) + 1e-4);',
    '      float back = pow(clamp(dot(-V, Lf) * 0.5 + 0.5, 0.0, 1.0), 3.0);',
    '      float face = clamp(dot(normalize(vec3(Nw.x, 0.0, Nw.z) + 1e-4), -Lf) * 0.5 + 0.5, 0.0, 1.0);',
    '      vec3 glowC = mix(uAccent, vec3(0.16, 0.78, 0.62), 0.55);',
    '      float sss = crest * (0.30 + 1.15 * back * face) * (1.0 - farFlat * 0.7);',
    '      col += glowC * uSunCol * sss * (0.25 + 0.75 * sunUp) * 0.55;',
    '      col += glowC * uSky * crest * 0.10;',
    // the town and the boats upside down in the water, broken up by the ripples
    '      vec3 litRef = vec3(0.0);',
    '      if (uReflOn > 0.5) {',
    '        vec2 ruv = gl_FragCoord.xy / uRes + slope * vec2(0.022, 0.030) * (1.0 - farFlat * 0.5);',
    '        vec4 rf = texture2D(uRefl, clamp(ruv, vec2(0.002), vec2(0.998)));',
    '        skyRef = mix(skyRef, rf.rgb, rf.a * 0.92);',
    '        litRef = max(rf.rgb - vec3(0.28), vec3(0.0)) * rf.a;',   // what is lit in the reflection: windows, lamps, the cafes
    '      }',
    '      vec3 seaDiffuse = col;',
    '      col = mix(col, skyRef, clamp(fres, 0.0, 0.92));',
    // after dark the lit windows and lamps lie on the water whatever the angle, broken into shivering streaks by the ripples
    '      col += litRef * uNight * (1.4 + 1.2 * smoothstep(0.3, 0.8, vnoise(vec2(vWorld.x * 0.9, vWorld.z * 0.12) + uTime * 0.3)));',
    // the sun on the water: a tight bright glint where the ripples catch it, a softer road under it
    '      float nh = max(dot(Ns, Hh), 0.0), sharp = falloff(0.2, 1.4, pixel) * (1.0 - 0.4 * glintSoft);',
    '      col += uSunCol * (pow(nh, mix(92.0, 590.0, sharp)) * mix(0.65, 4.2, sharp) + pow(nh, 50.0) * 0.22) * (0.35 + 0.65 * sunUp);',
    '      col += uSunCol * vec3(1.0, 0.78, 0.55) * pow(nh, 22.0) * 0.55 * lowSun * smoothstep(-0.02, 0.06, Ls.y) * (1.0 - farFlat * 0.4);',   // the low sun's road: a broad gold path across the sea to the eye
    // the moon's road: a long glitter of silver under the moon where it hangs over the sea, and a faint sheen round it
    '      if (uMoon.w > 0.001) { float nm = max(dot(Ns, normalize(uMoon.xyz + V)), 0.0);',
    '        col += vec3(0.80, 0.86, 1.0) * uMoon.w * (pow(nm, mix(150.0, 650.0, sharp)) * mix(1.4, 4.0, sharp) + pow(nm, 24.0) * 0.16 + pow(nm, 6.0) * 0.035); }',
    // what floats: rafts and strands of torn seagrass drifting, thicker in the harbour and along the shore; the harbour water greener
    '      if (uSeaLook > 0.5) { vec3 lightDelta = col - seaDiffuse; vec3 pos = max(lightDelta, vec3(0.0)); float peak = max(pos.r, max(pos.g, pos.b)); col = seaDiffuse + lightDelta * (0.83 + 0.09 * slick) / (1.0 + 0.50 * peak); }',
    '      float harb = 1.0 - smoothstep(0.16, 0.45, vUv.x);',
    '      vec2 wp = vWorld.xz + vec2(uTime * 0.12, uTime * 0.05);',
    '      float raft = vnoise(wp * 0.13) * 0.55 + vnoise(wp * 0.37) * 0.45;',
    '      float strand = vnoise(vec2(wp.x * 0.9 + wp.y * 0.4, wp.y * 2.6 - wp.x * 0.6)) * 0.55 + vnoise(wp * 3.1) * 0.45;',
    '      float near = max(harb * 0.75, 1.0 - smoothstep(0.0, 0.22, depth));',
    '      float weed = smoothstep(0.80 - near * 0.07, 0.88 - near * 0.06, raft) * smoothstep(0.45, 0.66, strand) * (1.0 - farFlat);',
    '      vec3 weedC = mix(vec3(0.12, 0.16, 0.07), vec3(0.26, 0.26, 0.11), vnoise(wp * 1.3)) * (uSunCol * (0.35 + 0.45 * max(Ls.y, 0.0)) + uSky * 0.35);',
    '      col = mix(col, mix(col, col * vec3(0.78, 0.92, 0.80) + vec3(0.02, 0.03, 0.0), 0.6), harb * (1.0 - slick * 0.3));',
    '      col = mix(col, weedC, weed * 0.8);',
    '      float scum = (1.0 - smoothstep(0.0, 0.05, depth)) * smoothstep(0.55, 0.75, vnoise(wp * 0.8)) * 0.35;',
    '      col = mix(col, vec3(0.62, 0.60, 0.50) * (uSunCol * 0.6 + uSky * 0.4), scum);',
    // white water: folding crests, the shore break, and round the hulls
    '      float fn = vnoise(vWorld.xz * 1.7 + vec2(0.0, -uTime * 0.45)) * 0.6 + vnoise(vWorld.xz * 4.9 + vec2(uTime * 0.3, 0.0)) * 0.4;',
    '      float cap = (1.0 - smoothstep(0.45, 0.78, vTint)) * smoothstep(0.40, 0.74, fn) * (1.0 - farFlat * 0.9);',
    '      float shore = 1.0 - smoothstep(0.0, 0.035, depth), lace = (1.0 - smoothstep(0.0, 0.012, depth)) * smoothstep(0.35, 0.6, vnoise(vWorld.xz * 3.0 + vec2(uTime * 0.6, 0.0)));',
    '      float surf = shore * (0.55 + 0.45 * sin(uTime * 1.2 - dot(waveWorld, vec2(0.27, 0.90)) + fn * 2.0));',
    // breakers: lines of white water rolling up the shallows, breaking up as they come in
    '      float sh2 = 1.0 - smoothstep(0.02, 0.30, depth);',
    '      float roll = fract(depth * 9.0 + uTime * 0.16 + fn * 0.35);',
    '      surf = max(surf, sh2 * smoothstep(0.80, 0.97, roll) * smoothstep(0.30, 0.6, fn + sh2 * 0.4) * 1.6);',
    '      float hull = touch * touch * smoothstep(0.45, 0.75, fn) * 0.7;',
    // wind lines: long thin streaks of old foam lying along the wind out on the open sea
    '      vec2 wd = normalize(vec2(0.9, -0.5)), wq = vec2(dot(vWorld.xz, wd), dot(vWorld.xz, vec2(-wd.y, wd.x)));',
    '      float wline = smoothstep(0.80, 0.93, vnoise(vec2(wq.x * 0.036 - uTime * 0.04, (wq.y + drift.y * 15.0) * 0.34))) * smoothstep(0.45, 0.7, vnoise(wq * vec2(0.4, 2.0) + 4.0));',
    '      cap = max(cap, wline * 0.18 * (1.0 - harb) * smoothstep(0.25, 0.6, depth) * (1.0 - farFlat));',
    '      vec3 sfm = surfFoam(vWorld.xz, depth * 9.0, smoothstep(0.30, 0.55, vUv.x / max(smoothstep(0.0, 1.0, depth * 1.8), 0.04)), dist);',
    '      col = mix(col, (uSunCol * 0.55 + uSky * 0.45) * vec3(0.50, 0.74, 0.64), sfm.y * 0.22 * (1.0 - farFlat)) * (1.0 - sfm.z * 0.14);',   // sand stirred up in the surf; the darker face of the wave about to break
    '      float foam = clamp(smoothstep(0.30, 0.85, fn * surf * 1.8) + lace * 0.9 + cap * 0.85 + hull * 0.8 + wake * (1.0 - farFlat), 0.0, 1.0);',
    '      foam = max(foam, sfm.x);',
    '      col = mix(col, (uSunCol * 0.75 + uSky * 0.45 + uGround * 0.2) * 0.95, foam * 0.8);',
    '      if (uLamp.w > 0.001) { float lpr = length(vWorld.xz - uLamp.xz); col += vec3(1.0, 0.74, 0.42) * uLamp.w * (exp(-lpr * lpr * 0.012) * 0.38 + exp(-lpr * 0.09) * 0.10) * (0.75 + 0.5 * fn); }',   // the lamp's warm pool on the water
    '      col = mix(col, uFog, smoothstep(uFogNear, uFogFar, dist));',
    '      float al = mix(0.55, 0.97, smoothstep(0.0, 0.30, depth));',
    '      gl_FragColor = vec4(grade(col), max(al, foam)); return;',
    '    }',
    '    float dist = length(vWorld - uCam);',
    '    N = normalize(mix(N, vec3(0.0, 1.0, 0.0), smoothstep(95.0, 530.0, dist) * 0.94));',
    '    vec2 rp = waveWorld;',
    // At a grazing angle a pixel covers more water. Fade out ripples smaller than that footprint.
    '    float pixel = dist * 0.8 / (max(uRes.y, 1.0) * max(abs(V.y), 0.08));',
    '    float r1 = (vnoise(rp * 1.3 + vec2(uTime * 0.31, uTime * 0.47)) - 0.5) * falloff(0.35, 1.2, pixel * 1.3);',
    '    float r2 = (vnoise(seaTurn(rp) * 3.4 - vec2(uTime * 0.55, -uTime * 0.36)) - 0.5) * falloff(0.35, 1.2, pixel * 3.4);',
    '    float r3 = (vnoise(rp * 8.0 + vec2(-uTime * 0.9, uTime * 0.7)) - 0.5) * falloff(0.35, 1.2, pixel * 8.0);',
    '    float fade = falloff(40.0, 240.0, dist);',
    '    vec3 Nw = normalize(vec3(N.x + (r1 * 0.30 + r2 * 0.18 + r3 * 0.10) * (0.35 + 0.65 * fade), N.y, N.z + (r2 * 0.30 - r1 * 0.16 + r3 * 0.10) * (0.35 + 0.65 * fade)));',
    '    if (Nw.y < 0.0) Nw = -Nw;',
    '    vec3 Ls = normalize(uSunDir), Hh = normalize(Ls + V);',
    '    float fres = 0.04 + 0.96 * pow(1.0 - max(dot(Nw, V), 0.0), 5.0);',
    '    vec3 R = reflect(-V, Nw);',
    '    vec3 skyRef = skyGlow(R, clamp(R.y * 2.2 + 0.08, 0.0, 1.0));',
    '    vec3 water = seaBody(vWorld.xz, depth, 1.0 - smoothstep(0.16, 0.45, vUv.x));',
    '    float sub = 0.45 + 0.35 * max(Ls.y, 0.0);',
    '    vec3 col = water * (uSunCol * sub + uSky * 0.30 + uGround * 0.15);',
    '    col += uAccent * 0.18 * smoothstep(0.1, 0.4, vWorld.y + 0.1) * uSunCol;', // light through the crest of a swell
    '    vec3 seaDiffuse = col;',
    '    col = mix(col, skyRef, clamp(fres, 0.0, 0.88));',
    '    float nh = max(dot(Nw, Hh), 0.0);',
    '    float sharp = falloff(0.2, 1.4, pixel);',
    '    col += uSunCol * (pow(nh, mix(125.0, 420.0, sharp)) * mix(0.80, 4.5, sharp) + pow(nh, 60.0) * 0.30) * (0.4 + 0.6 * smoothstep(0.0, 0.25, Ls.y + 0.1));',
    '    if (uMoon.w > 0.001) { float nm = max(dot(Nw, normalize(uMoon.xyz + V)), 0.0); col += vec3(0.80, 0.86, 1.0) * uMoon.w * (pow(nm, mix(150.0, 500.0, sharp)) * mix(1.4, 3.6, sharp) + pow(nm, 24.0) * 0.16 + pow(nm, 6.0) * 0.035); }',
    '    if (uSeaLook > 0.5) { vec3 lightDelta = col - seaDiffuse; vec3 pos = max(lightDelta, vec3(0.0)); float peak = max(pos.r, max(pos.g, pos.b)); col = seaDiffuse + lightDelta * 0.86 / (1.0 + 0.50 * peak); }',
    '    float fn = vnoise(vWorld.xz * 1.9 + vec2(0.0, -uTime * 0.5)) * 0.6 + vnoise(vWorld.xz * 5.5 + vec2(uTime * 0.3, 0.0)) * 0.4;',
    '    float shore = 1.0 - smoothstep(0.0, 0.04, depth);',
    '    float surf = shore * (0.55 + 0.45 * sin(uTime * 1.2 - dot(waveWorld, vec2(0.27, 0.90)) + fn * 2.0));',
    '    float crest = smoothstep(0.17, 0.30, vWorld.y) * smoothstep(0.55, 0.75, fn);',
    '    vec3 sfm = surfFoam(vWorld.xz, depth * 9.0, smoothstep(0.30, 0.55, vUv.x / max(smoothstep(0.0, 1.0, depth * 1.8), 0.04)), dist); col = mix(col, (uSunCol * 0.55 + uSky * 0.45) * vec3(0.50, 0.74, 0.64), sfm.y * 0.22) * (1.0 - sfm.z * 0.14);',
    '    float foam = clamp(smoothstep(0.40, 0.75, fn * surf * 1.8) + crest * 0.7 + uKind * smoothstep(0.62, 0.80, fn), 0.0, 1.0);',
    '    foam = max(foam, sfm.x);',
    '    col = mix(col, (uSunCol * 0.75 + uSky * 0.45 + uGround * 0.2) * 0.95, foam * 0.75);',
    '    col = mix(col, uFog, smoothstep(uFogNear, uFogFar, dist));',
    '    float al = mix(0.62, 0.98, smoothstep(0.0, 0.30, depth));',
    '    gl_FragColor = vec4(grade(col), max(al, foam)); return;',
    '  }',
    '  if (uMat > 18.5 && uMat < 20.5) {', // glows and their reflections: added onto the picture, they burn through the haze
    '    vec2 c = vUv - 0.5; float g;',
    '    if (uMat < 19.5) { float r = length(c) * 2.0; g = exp(-r * r * 5.0) * 0.85 + exp(-r * r * 60.0) * 1.2; }',
    // a lamp on the water: a bright wavering core broken into bands by the ripples, a soft warm halo either side,
    // strongest at the foot and thinning out toward the eye (squared, not pow: pow of a negative is undefined and left the streak black)
    '    else { vec2 te = normalize(uCam.xz - vWorld.xz + vec2(1e-4)); float al = dot(vWorld.xz, te), ac = dot(vWorld.xz, vec2(-te.y, te.x));',
    '      float cx = c.x * 2.6 + sin(al * 1.7 - uTime * 2.3 + ac) * 0.22 + (vnoise(vec2(al * 0.9, uTime * 0.7)) - 0.5) * 0.5;',
    '      float bands = smoothstep(0.30, 0.70, vnoise(vec2(al * 1.6 - uTime * 0.9, ac * 0.8 + uTime * 0.2))) * 0.85 + 0.15;',
    '      float fade = smoothstep(0.0, 0.10, vUv.y) * (1.0 - smoothstep(0.30, 1.0, vUv.y));',
    '      g = (exp(-cx * cx * 7.0) * (0.35 + 1.25 * bands) + exp(-c.x * c.x * 14.0) * 0.20) * fade * 0.42; }',
    '    float fogk = smoothstep(uFogNear, uFogFar * 1.6, length(vWorld - uCam));',
    '    gl_FragColor = vec4(uBase * vTint * g * (1.0 - fogk * 0.7), 1.0); return;',
    '  }',
    '  if (uMat > 26.5 && uMat < 27.5) {', // foam: torn white lace, thick where it is fresh, breaking into holes as it ages
    '    vec2 c = vec2(fract(vUv.x), vUv.y) - 0.5; float k = vTint, a, und = 0.0;',
    '    if (uKind < 0.5 && vUv.x < -1.0) {',
    '      float sx=1.0-smoothstep(0.03,0.5,abs(c.x)), sy=1.0-smoothstep(0.20,0.5,abs(c.y));',
    '      vec3 white=vec3(0.86,0.97,0.96)*(uSunCol*0.68+uSky*0.58+uGround*0.16);',
    '      gl_FragColor=vec4(grade(mix(white,uFog,0.35*smoothstep(uFogNear,uFogFar,length(vWorld-uCam)))),sx*sy*k); return; }',
    '    float n = vnoise(vWorld.xz * 1.25 + vec2(uTime * 0.05, 0.0) + vWorld.y * 0.7) * 0.5 + vnoise(vWorld.xz * 3.7 - vec2(0.0, uTime * 0.12) + vWorld.y * 2.1) * 0.32 + vnoise(vWorld.xz * 9.5 + uTime * 0.2) * 0.18;',
    '    if (uKind < 0.5) { float sh = (1.0 - smoothstep(0.16, 0.5, abs(c.x))) * (1.0 - smoothstep(0.22, 0.5, abs(c.y)));',
    '      float thr = 0.78 - 0.42 * k; a = sh * smoothstep(thr, thr + 0.30, n + 0.12 * sh) * clamp(k * 1.7, 0.0, 1.0); und = sh * k * 0.22; }',
    '    else if (uKind < 1.5) { float r = length(c) * 2.0; a = (1.0 - smoothstep(0.45, 1.0, r)) * smoothstep(0.10, 0.40, n + (1.0 - r) * 0.7) * min(1.0, k * 1.4); und = 1.0; }',
    '    else { vec2 e = c * vec2(2.0, 2.0); float r = length(e); gl_FragColor = vec4(0.0, 0.03, 0.04, (1.0 - smoothstep(0.25, 1.0, r)) * k * 0.5); return; }',
    '    vec3 fc = (uSunCol * 0.80 + uSky * 0.50 + uGround * 0.2) * 0.98, aer = vec3(0.22, 0.58, 0.56) * (uSunCol * 0.5 + uSky * 0.6);',
    '    if (und < 0.99) fc = mix(aer, fc, smoothstep(0.25, 0.75, a)); else { fc *= 1.12; und = 0.0; if (uCam.y < 0.0) { fc = vec3(0.86, 0.96, 1.0) * (0.55 + uSunCol * 0.6); a = min(1.0, a * 1.3); } }',
    '    fc = mix(fc, uFog, smoothstep(uFogNear, uFogFar, length(vWorld - uCam)));',
    '    gl_FragColor = vec4(grade(fc), clamp(a * 0.88 + und, 0.0, 0.92)); return;',
    '  }',
    '  if (uMat > 23.5 && uMat < 24.5) {', // the big animals: shells in plates, dolphins dark above and pale below, rays dark on top
    '    float part = floor(vUv.x + 0.0001), fu = fract(vUv.x), v = vUv.y, k = uKind;',
    '    base = mix(uAccent, uBase, smoothstep(0.35, 0.7, v));',
    '    if (k < 0.5) { if (part < 0.5) {', // carapace: a row of plates down the spine, a row each side, small plates at the rim
    '        float wob = (vnoise(vec2(fu * 9.0, v * 7.0) + uSeed) - 0.5) * 0.10;',
    '        float row = v > 0.84 ? 0.0 : v > 0.56 ? 1.0 : 2.0, cnt = row < 0.5 ? 5.0 : row < 1.5 ? 4.0 : 11.0;',
    '        float along = fract(fu * cnt + wob + row * 0.5), pid = hash(vec2(floor(fu * cnt + wob + row * 0.5), row) + uSeed);',
    '        float dv = row < 0.5 ? (v - 0.84) * 2.2 : row < 1.5 ? min(v - 0.56, 0.84 - v) * 2.6 : (0.56 - v) * 3.0;',   // how far in from the plate's upper and lower seams
    '        float e = min(min(along, 1.0 - along) * (row < 1.5 ? 0.9 : 0.45), dv + abs(wob) * 0.2);',
    '        float rays = 0.5 + 0.5 * sin(atan(along - 0.5, v - 0.7) * 9.0 + vnoise(vec2(fu, v) * 12.0) * 3.0), rings = 0.5 + 0.5 * sin(e * 140.0);',   // growth lines
    '        base = uBase * (0.70 + 0.40 * pid) * (0.86 + 0.22 * rays * vnoise(vec2(fu * 6.0, v * 5.0) + uSeed)) * (0.93 + 0.10 * rings);',
    '        base = mix(base, uBase * 1.25 + vec3(0.07, 0.05, 0.01), falloff(0.025, 0.07, e) * 0.45);',   // each scute's margin paler, a loggerhead's yellow edging
    '        base = mix(base, uBase * 0.30, falloff(0.0, 0.016, e)); if (v < 0.34) base = uAccent; }',
    '      else if (part > 1.5) { vec2 sg = vec2(fu * 6.0 + v * 1.3, v * 6.0), sf = abs(fract(sg) - 0.5);',   // flippers: big dark scales edged pale, the trailing edge pale
    '        base = mix(uBase * (0.75 + 0.35 * hash(floor(sg) + uSeed)), mix(uBase, uAccent, 0.6), smoothstep(0.40, 0.49, max(sf.x, sf.y)) * 0.8);',
    '        base = mix(base, uAccent, smoothstep(0.80, 0.98, v) * 0.7); }',
    '      else { base = mix(uAccent * 0.9, uBase * 1.25, smoothstep(0.3, 0.7, v)); base *= 0.8 + 0.3 * step(0.5, hash(floor(vec2(fu * 14.0, v * 9.0)))); } }',
    '    else if (k < 1.5) { base = mix(uAccent, uBase, smoothstep(0.40, 0.62, v)); if (part > 0.5) base = uBase; }',
    '    else if (k < 2.5) { base = v > 0.5 ? uBase * (0.85 + 0.3 * vnoise(vWorld.xz * 3.0)) : uAccent; if (part > 0.5) base = uBase * 0.7; }',
    '    else if (k < 3.5) {', // nomad jellyfish: a milky pale-blue bell dusted with white granules, its rim thicker and brighter;
    // through it the ring where the mouth arms join, four pale lobes and the fine radial canals; the arms a milkier frilled white
    '      float ang = fract(v) * 6.283, inside = step(1.5, v);',
    '      if (part < 0.5) { float gran = step(0.78, hash(floor(vec2(fu * 24.0, fract(v) * 80.0)))) * (1.0 - inside) * smoothstep(0.1, 0.4, fu);',
    '        float rimB = smoothstep(0.78, 0.97, fu), lobes = smoothstep(0.45, 0.95, 0.5 + 0.5 * cos(ang * 4.0)) * falloff(0.08, 0.20, abs(fu - 0.48)) * inside;',
    '        float ring = falloff(0.015, 0.05, abs(fu - 0.28)) * inside, canal = smoothstep(0.9, 1.0, cos(ang * 16.0)) * smoothstep(0.35, 0.85, fu) * inside;',
    '        base = mix(uBase, vec3(0.86, 0.92, 1.0), 0.30) + vec3(0.28) * gran + vec3(0.20, 0.24, 0.28) * rimB;',
    '        base = mix(base, vec3(0.95, 0.90, 0.98), clamp(lobes * 0.75 + ring * 0.6, 0.0, 1.0)) + vec3(0.14) * canal; }',
    '      else base = mix(uAccent, vec3(0.90, 0.93, 1.0), 0.45) * (0.82 + 0.32 * vnoise(vec2(fu * 18.0, v * 6.0)));',
    '      unlit = 0.35; specK = 0.5; }',
    '    else if (k < 4.5) { base = mix(uAccent, uBase, smoothstep(0.3, 0.8, v)) * (0.85 + 0.25 * vnoise(vWorld.xy * 4.0)); }',
    '    else if (k > 5.5 && k < 6.5) {', // octopus: mottled, warty, its colour sliding between rust and the pale of the rock
    '      float mo = vnoise(vWorld.xz * 16.0 + vWorld.y * 9.0 + vec2(uTime * 0.15, -uTime * 0.11) + uSeed) * 0.55 + vnoise(vWorld.xz * 40.0 + vWorld.y * 23.0 + uSeed) * 0.45;',
    '      float pap = smoothstep(0.70, 0.88, vnoise(vWorld.xz * 75.0 + vWorld.y * 55.0 + uSeed * 2.0));',   // papillae: little raised warts, paler at the tip
    '      float flush = 0.5 + 0.5 * sin(uTime * 0.35 + uSeed * 3.0 + vnoise(vWorld.xz * 3.0) * 2.0);',
    // a diver close by (uPheno.x): it darkens to a deep brick red, the mottle sharpening
    '      vec3 calm = mix(vec3(0.74, 0.68, 0.56), uBase, flush); base = mix(calm, vec3(0.46, 0.12, 0.07), uPheno.x) * (0.50 + 0.80 * mix(mo, smoothstep(0.35, 0.65, mo), uPheno.x)) + vec3(0.20, 0.16, 0.12) * pap;',
    '      if (part > 0.5 && v < 0.5) { base = mix(base, uAccent * 1.05, 0.8 * smoothstep(0.42, 0.28, v));',   // under the arms: pale, two staggered rows of suckers
    '        float sn = fu * 46.0, rv = mod(floor(sn), 2.0) < 0.5 ? 0.07 : 0.17, sd = length(vec2(fract(sn) - 0.5, (v - rv) * 4.5));',
    '        base = mix(base, vec3(0.95, 0.88, 0.80), falloff(0.20, 0.30, sd) * (1.0 - falloff(0.08, 0.14, sd)) * step(v, 0.32)); base = mix(base, uAccent * 0.62, falloff(0.06, 0.12, sd) * step(v, 0.32)); } }',
    '    else if (k > 6.5 && k < 7.5) {', // cuttlefish: zebra bands on the back that pulse in passing clouds, a pale fin edge
    '      float band = smoothstep(0.25, 0.75, sin(fu * 20.0 + vnoise(vec2(fu * 6.0, v * 3.0)) * 3.0 - uTime * 3.0 * (0.5 + 0.5 * sin(uTime * 0.4 + uSeed))));',
    '      base = mix(uAccent, uBase, smoothstep(0.35, 0.6, v)); if (part < 0.5 && v > 0.5) base = mix(base * 1.15, base * 0.28, band);',
    '      if (part > 0.5 && part < 1.5) base = mix(uAccent, vec3(0.95, 0.92, 0.84), v); if (part > 1.5) base = uBase * 0.9; }',
    '    else if (k > 7.5 && k < 8.5) {', // blue crab: olive-blue shell with pale freckles, blue legs, claw tips dark
    '      float fr = step(0.82, hash(floor(vWorld.xz * 90.0)));',
    '      base = part < 0.5 ? mix(uBase, uBase * 1.6 + 0.06, fr * step(0.5, v)) : vec3(0.22, 0.42, 0.62);',
    '      if (part > 1.5 && fu > 0.78) base = vec3(0.10, 0.12, 0.18); if (v < 0.35 && part < 0.5) base = uAccent; }',
    '    else if (k > 8.5 && k < 9.5) {', // fantail stingray: grey-brown back crowded with dark spots, a paler rim, white below
    '      vec2 sp2 = vWorld.xz * 9.0, sc2 = fract(sp2) - 0.5; float dot2 = step(0.55, hash(floor(sp2) + uSeed)) * falloff(0.16, 0.30, length(sc2));',
    '      float rimk = smoothstep(0.55, 0.9, abs(vUv.x - floor(vUv.x) - 0.5) * 2.0);',
    '      base = v > 0.5 ? mix(uBase * (0.85 + 0.3 * vnoise(vWorld.xz * 6.0)), uBase * 0.35, dot2 * 0.85) : uAccent; if (v > 0.5) base = mix(base, uBase * 1.35, rimk * 0.4); if (part > 0.5) base = uBase * 0.55; }',
    '    else { base = mix(uAccent, uBase, smoothstep(0.42, 0.62, v)); base = mix(base, base * 0.6, step(0.72, hash(floor(vec2(fu * 30.0, v * 8.0)))) * step(0.55, v)); }',
    '    specK = 0.25; if (uCam.y < 0.0 && k > 0.5) unlit = max(unlit, 0.2);',
    '  }',
  '  if (uMat > 24.5 && uMat < 25.5) {', // a mosaic floor: tesserae, a red border, a wave band, lozenges and a fish; half under drifted sand
    '    vec2 q = vUv * vec2(64.0, 48.0), cell = floor(q), f = fract(q);',
    '    float grout = smoothstep(0.40, 0.5, max(abs(f.x - 0.5), abs(f.y - 0.5)));',
    '    vec2 p = (vUv - 0.5) * vec2(6.4, 4.8);',
    '    float bx = min(min(vUv.x, 1.0 - vUv.x) * 6.4, min(vUv.y, 1.0 - vUv.y) * 4.8);',
    '    vec3 c = vec3(0.86, 0.80, 0.68);',
    '    if (bx < 0.25) c = vec3(0.46, 0.20, 0.13);',
    '    else if (bx < 0.45) c = vec3(0.86, 0.80, 0.68);',
    '    else if (bx < 0.75) { c = sin((cell.x + cell.y) * 0.8) > 0.0 ? vec3(0.22, 0.32, 0.40) : vec3(0.74, 0.52, 0.24); }',
    '    else { vec2 g = fract(p * 0.8 + 0.5); float lz = abs(g.x - 0.5) + abs(g.y - 0.5);',
    '      if (lz < 0.20) c = vec3(0.64, 0.32, 0.20); else if (lz < 0.27) c = vec3(0.30, 0.36, 0.40);',
    '      vec2 fp = p * vec2(1.0, 1.7); if (length(fp * vec2(0.62, 1.0)) < 0.62 && abs(p.x) < 1.2) c = vec3(0.30, 0.48, 0.54);',
    '      if (p.x < -0.70 && p.x > -1.30 && abs(fp.y) < (-0.70 - p.x) * 1.3) c = vec3(0.30, 0.48, 0.54);',
    '      if (length(vec2(p.x - 0.62, fp.y - 0.08)) < 0.07) c = vec3(0.10); }',
    '    c *= 0.84 + 0.26 * hash(cell);',
    '    float sandk = smoothstep(0.52, 0.72, vnoise(vWorld.xz * 1.3) * 0.7 + vnoise(vWorld.xz * 4.0) * 0.3);',
    '    c = mix(c, vec3(0.84, 0.76, 0.58), sandk);',
    '    base = mix(c, c * 0.55, grout * (1.0 - sandk)); specK = 0.08;',
    '  }',
  '  if (uMat > 25.5 && uMat < 26.5) {', // sunlight falling through the water in shafts: bright under the surface, thinning with depth, each one breathing as the waves above pass
    '    float id = floor(vUv.x), u = fract(vUv.x), dn = clamp(vUv.y, 0.0, 1.0);',
    '    float side = pow(sin(u * 3.14159), 2.0);',
    '    float breathe = 0.35 + 0.65 * smoothstep(0.25, 0.75, vnoise(vec2(id * 3.7 + uTime * 0.23, vWorld.y * 0.08 + id)));',
    '    float streak = 0.75 + 0.25 * sin(u * 19.0 + id * 2.3 + uTime * 0.5);',
    '    float fade = (1.0 - dn) * (1.0 - dn) * smoothstep(0.0, 0.06, dn);',
    '    float d = length(vWorld - uCam), near = smoothstep(0.8, 4.0, d) * (1.0 - smoothstep(uFogNear, uFogFar, d));',
    '    float face = 0.35 + 0.65 * abs(dot(normalize(vNormal), V));',
    '    gl_FragColor = vec4(uBase * side * breathe * streak * fade * near * face, 1.0); return;',
    '  }',
  '  if (uMat > 22.5 && uMat < 23.5) {', // the cone of lamplight going down into the water
    '    float edge = pow(abs(dot(normalize(vNormal), V)), 1.6), down = 1.0 - clamp(vUv.y, 0.0, 1.0);',
    '    float rays = 0.65 + 0.35 * sin(vUv.x * 40.0 + uTime * 0.7) * sin(vUv.x * 17.0 - uTime * 0.4);',
    '    gl_FragColor = vec4(uBase * edge * down * down * rays * vTint * 0.22 * (1.0 - smoothstep(uFogNear, uFogFar * 1.2, length(vWorld - uCam))), 1.0); return;',
    '  }',
  '  if (uMat > 15.5 && uMat < 16.5) {', // fish: dark back, silver belly, each kind its own marks; u runs tail to head, v belly to back
    '    float u = fract(vUv.x), v = vUv.y, k = uKind;',
    '    base = mix(uAccent, uBase, smoothstep(0.30, 0.78, v));',
    '    float lat = falloff(0.0, 0.03, abs(v - 0.56 - 0.04 * sin(u * 9.0)));',
    '    if (k < 1.5) {', // sardine: blue-green back, a row of dark spots behind the gill
    '      base += vec3(0.05, 0.10, 0.08) * smoothstep(0.55, 0.85, v);',
    '      float sp = step(0.68, v) * step(v, 0.78) * step(0.55, u) * step(u, 0.80) * step(0.6, fract(u * 18.0));',
    '      base = mix(base, uBase * 0.35, sp * 0.8);',
    '    } else if (k < 2.5) {', // grey mullet: grey stripes along the flank
    '      base = mix(base, base * 0.72, smoothstep(0.35, 0.5, abs(fract(v * 6.0) - 0.5)) * smoothstep(0.35, 0.75, v));',
    '    } else if (k < 3.5) {', // sea bream: a dark saddle at the tail, a gold bar between the eyes
    '      base = mix(base, uBase * 0.25, falloff(0.06, 0.10, abs(u - 0.14)) * smoothstep(0.2, 0.5, v));',
    '      base = mix(base, vec3(0.95, 0.78, 0.30), falloff(0.0, 0.04, abs(u - 0.90)) * smoothstep(0.75, 0.9, v));',
    '    } else if (k < 4.5) {', // red mullet: rose with a yellow stripe
    '      base = mix(base, vec3(0.98, 0.80, 0.30), falloff(0.0, 0.05, abs(v - 0.48)) * smoothstep(0.1, 0.25, u));',
    '    } else if (k < 5.5) {', // mackerel: wavy tiger bars on the back
    '      float bars = sin(u * 60.0 + sin(v * 22.0) * 2.0);',
    '      base = mix(base, vec3(0.05, 0.10, 0.12), smoothstep(0.3, 0.8, bars) * smoothstep(0.62, 0.72, v));',
    '    } else if (k < 6.5) {', // grouper: warm brown with pale blotches
    '      float mo = vnoise(vec2(u * 22.0, v * 11.0) + uSeed * 3.0), bl = vnoise(vec2(u * 9.0 + floor(v * 3.0) * 0.37, v * 4.0) + uSeed);',   // a dusky grouper: dark mottled brown, irregular pale blotches in rough vertical rows, a gold-tinged belly
    '      base = mix(uBase * 0.62, uBase * 1.05, mo) * mix(0.85, 1.0, smoothstep(0.2, 0.6, v));',
    '      base = mix(base, vec3(0.62, 0.53, 0.38), smoothstep(0.62, 0.72, bl) * smoothstep(0.12, 0.30, v) * 0.7);',
    '      base = mix(base, vec3(0.78, 0.62, 0.30), smoothstep(0.35, 0.15, v) * 0.45);',
    '    } else if (k < 7.5) {', // little tunny: wavy lines on the back, a few dark spots under the fin
    '      float wv = sin(u * 30.0 - v * 40.0 + sin(u * 12.0) * 3.0);',
    '      base = mix(base, vec3(0.04, 0.10, 0.14), smoothstep(0.4, 0.9, wv) * smoothstep(0.66, 0.74, v));',
    '      vec2 sc = vec2(u * 30.0, v * 11.0), sf = fract(sc) - 0.5; float spot = step(0.78, hash(floor(sc))) * falloff(0.18, 0.30, length(sf * vec2(1.0, 1.3)));',
    '      base = mix(base, vec3(0.06, 0.08, 0.10), spot * falloff(0.40, 0.50, v) * step(0.25, v) * smoothstep(0.52, 0.58, u) * falloff(0.74, 0.80, u));',
    '    } else if (k < 8.5) {', // rabbitfish: olive above, wavy golden lines along a silver flank
    '      float gl = smoothstep(0.55, 0.95, sin(v * 46.0 + sin(u * 15.0) * 1.4 + u * 3.0));',
    '      base = mix(base, vec3(0.86, 0.70, 0.30), gl * smoothstep(0.18, 0.30, v) * falloff(0.72, 0.84, v) * 0.75);',
    '      base *= 0.9 + 0.18 * vnoise(vec2(u * 20.0, v * 12.0) + uSeed);',
    '    } else if (k < 9.5) {', // chromis: chocolate brown, every scale edged a little paler, the tail fork darker
    '      vec2 sg = vec2(u * 26.0 + v * 4.0, v * 12.0), sq = abs(fract(sg) - 0.5);',
    '      base = mix(uBase, uAccent, smoothstep(0.1, 0.4, 1.0 - v) * 0.5);',
    '      base *= 0.85 + 0.35 * smoothstep(0.32, 0.48, max(sq.x, sq.y));',
    '      base = mix(base, uBase * 0.5, smoothstep(0.12, 0.04, u));',
    '    }',
    '    base = mix(base, base * 0.75, lat * 0.6);',
    // the bigger fish (mullet, bream, grouper, tunny) get a bigger eye: a gold iris ringed dark round a black pupil with a glint
    '    float big = (k > 1.5 && k < 3.5) || (k > 5.5 && k < 7.5) ? 1.0 : 0.0, er = length(vec2((u - 0.90) * 2.2, v - 0.62)), es = 1.0 + 0.45 * big;',
    '    base = mix(base, vec3(0.06, 0.05, 0.04), falloff(0.050 * es, 0.060 * es, er) * big);',
    '    base = mix(base, k > 5.5 && k < 6.5 ? vec3(0.80, 0.55, 0.22) : vec3(0.92, 0.86, 0.60), falloff(0.035 * es, 0.050 * es, er)); base = mix(base, vec3(0.02), falloff(0.012 * es * es, 0.022 * es * es, er));',
    '    base += vec3(0.9) * falloff(0.0, 0.006 * es, length(vec2((u - 0.905) * 2.2, v - 0.635))) * big;',
    // a silver sheen band along the flank that slides as the fish turns against the light (not on the grouper or the chromis)
    '    float shb = falloff(0.04, 0.12, abs(v - 0.47)) * smoothstep(0.08, 0.25, u) * falloff(0.80, 0.90, u) * (k < 5.5 || (k > 6.5 && k < 8.5) ? 1.0 : 0.0);',
    '    base += vec3(0.30, 0.36, 0.38) * shb * pow(0.5 + 0.5 * sin(dot(N, V) * 7.0 + u * 5.0 + uTime * 0.6), 3.0);',
    '    base *= 0.9 + 0.2 * hash(floor(vec2(u * 50.0, v * 14.0)));', // scales catching the light
    '    specK = 0.55;',
    '    if (uCam.y < 0.0) unlit = 0.32 * (1.0 - uNight * 0.8);',
    '  }',
      '  if (uMat > 20.5 && uMat < 21.5) {', // kurkar: pale sandstone in layers, pitted, its top furred green and pink, light dancing on it
    '    float lay = sin(vWorld.y * 9.0 + vnoise(vWorld.xz * 0.8) * 4.0) * 0.5 + 0.5;',
    '    float pit = vnoise(vWorld.xz * 6.0 + vWorld.y * 3.0) * 0.6 + vnoise(vec2(vWorld.x + vWorld.y, vWorld.z) * 17.0) * 0.4;',
    '    base = mix(uBase, uAccent, lay * 0.5 + pit * 0.3) * (0.82 + 0.25 * smoothstep(0.3, 0.7, pit));',
    '    base *= 1.0 - smoothstep(0.62, 0.80, pit) * 0.35;',
    '    float hole = max(smoothstep(0.60, 0.72, vnoise(vWorld.xz * 2.2 + vWorld.y * 2.6 + 11.0) * 0.55 + vnoise(vec2(vWorld.x - vWorld.y, vWorld.z + vWorld.y) * 6.5) * 0.45), smoothstep(0.70, 0.80, vnoise(vec2(vWorld.x + vWorld.y * 0.7, vWorld.z - vWorld.y * 0.7) * 9.0)) * 0.85);',   // kurkar is honeycombed: dark solution holes and pocks
    '    base *= 1.0 - hole * 0.70;',
    '    float upf = smoothstep(0.35, 0.85, N.y), ag = vnoise(vWorld.xz * 1.3 + 7.0) * 0.6 + vnoise(vWorld.xz * 5.0) * 0.4;',
    '    vec3 algae = mix(vec3(0.28, 0.33, 0.13), vec3(0.40, 0.36, 0.15), vnoise(vWorld.xz * 3.0));',   // the olive-brown turf that furs every top
    '    base = mix(base, algae * (0.75 + 0.5 * pit), upf * smoothstep(0.40, 0.62, ag) * 0.85);',
    '    float crust = smoothstep(0.50, 0.68, vnoise(vWorld.xz * 0.9 + vWorld.y * 1.3 + 3.0) * 0.7 + vnoise(vWorld.xz * 4.0) * 0.3);',   // pink coralline crust on the shaded flanks
    '    base = mix(base, vec3(0.90, 0.42, 0.54) * (0.85 + 0.35 * pit), crust * (1.0 - upf * 0.6) * 0.9);',
    '    base *= mix(vWorld.y < -0.5 ? 0.26 : 0.62, 1.0, smoothstep(-0.55, 0.45, N.y));',   // overhangs go dark underneath, so a den reads as a hole
    '    if (vWorld.y < -0.05) { float c1 = vnoise(vWorld.xz * 1.5 + vec2(uTime * 0.40, uTime * 0.23)), c2 = vnoise(vWorld.xz * 1.7 - vec2(uTime * 0.31, -uTime * 0.37));',
    '      base += uSunCol * pow(1.0 - abs(c1 - c2), 9.0) * 0.45 * upf * (1.0 - falloff(-10.0, -2.0, vWorld.y)); }',
    '    specK = 0.04;',
    '  }',
    '  if (uMat > 21.5 && uMat < 22.5) {', // seabed plants: ribbons of seagrass, paddle leaves, banded brown fans, urchins, sea lettuce
    '    float t = clamp(vUv.y, 0.0, 1.0), k = uKind;',
    '    if (k < 0.5) { base = mix(uBase, uAccent, t) ; base = mix(base, vec3(0.45, 0.38, 0.22), smoothstep(0.82, 1.0, t) * step(0.6, hash(vec2(floor(vUv.x), uSeed)))); }',
    '    else if (k < 1.5) { base = mix(uBase, uAccent, t * 0.7); }',
    '    else if (k < 2.5) { float band = smoothstep(0.35, 0.5, abs(fract(t * 4.0) - 0.5)); base = mix(uBase, vec3(0.88, 0.84, 0.70), band * 0.6 + smoothstep(0.85, 1.0, t) * 0.3); }',
    '    else if (k < 3.5) { base = mix(uBase, uAccent, t); specK = 0.3; }',
    '    else if (k < 4.5) { base = mix(uBase, uAccent, t); }',
    '    else if (k < 5.5) { base = mix(uBase, uAccent, t * t) * (0.85 + 0.3 * vnoise(vec2(vUv.x * 3.0, t * 6.0))); base = mix(base, vec3(0.30, 0.55, 0.52), smoothstep(0.85, 1.0, t) * 0.5); }',
    // kurkar rubble: honeycombed sandstone, olive turf on the tops, pink coralline crust on the flanks, dark where it sinks into the sand
    '    else if (k < 6.5) { float pt = vnoise(vWorld.xz * 9.0 + vWorld.y * 5.0), hl = smoothstep(0.60, 0.76, vnoise(vWorld.xz * 4.5 + vWorld.y * 3.0 + 5.0) * 0.6 + vnoise(vWorld.zx * 13.0 + vWorld.y * 7.0) * 0.4), up = smoothstep(0.35, 0.9, N.y);',
    '      base = mix(uBase, uAccent, t * 0.5 + pt * 0.5) * (1.0 - hl * 0.6);',
    '      base = mix(base, vec3(0.30, 0.34, 0.14) * (0.8 + 0.4 * pt), up * smoothstep(0.32, 0.55, vnoise(vWorld.xz * 2.6 + 2.0)) * 0.8);',
    '      base = mix(base, vec3(0.78, 0.44, 0.50) * (0.85 + 0.3 * pt), (1.0 - up) * smoothstep(0.50, 0.66, vnoise(vWorld.xz * 2.0 + vWorld.y * 4.0 + 9.0)) * 0.7);',
    '      base *= mix(0.55, 1.0, smoothstep(0.0, 0.45, t)); }',
    // a sand star: orange-brown back, pale spiny margins
    '    else if (k < 7.5) { float e = abs(fract(vUv.x) - 0.5) * 2.0; base = mix(uBase, uAccent, smoothstep(0.55, 0.9, e) + (1.0 - t) * 0.15) * (0.85 + 0.25 * hash(floor(vWorld.xz * 60.0))); specK = 0.1; }',
    // a sea cucumber: soft black, warty, white-tipped papillae along its back and flanks
    '    else if (k < 8.5) { float ux = fract(vUv.x), side = abs(ux - 0.5) * 2.0; vec2 pp = vec2(ux * 12.0, t * 30.0); float sp = smoothstep(0.34, 0.12, length(fract(pp) - 0.5)) * step(0.45, hash(floor(pp))) * smoothstep(0.2, 0.6, side);',
    '      base = mix(uBase, uAccent, vnoise(pp * 0.5) * 0.6 + (1.0 - side) * 0.3); base = mix(base, vec3(0.86, 0.84, 0.78), sp * 0.9); specK = 0.35; }',
    // empty shells: cream and bittersweet brown, ringed with growth lines
    '    else { float hv = hash(floor(vWorld.xz * 14.0)); base = mix(uBase * vec3(0.72, 0.55, 0.40), uAccent, smoothstep(0.3, 0.6, hv)) * (0.86 + 0.14 * sin(t * 22.0)); specK = 0.2; }',
    '    if (uCam.y < 0.0) unlit = k > 8.5 ? 0.30 : (k > 6.5 && k < 7.5 ? 0.40 : 0.18);',   // a sand star keeps its orange a long way through the water
    '  }',
  '  if (uMat > 16.5 && uMat < 17.5) {', // sand: wind and water ripples, darker where it is wet, sunlight dancing on it underwater
    '    float n = vnoise(vWorld.xz * 0.9 + uSeed) * 0.6 + vnoise(vWorld.xz * 4.0) * 0.4;',
    '    float rip = sin(vWorld.z * 7.0 + vWorld.x * 1.3 + vnoise(vWorld.xz * 0.7) * 6.0) * 0.5 + 0.5;',
    '    base = mix(uBase, uAccent, n) * (0.93 + 0.10 * rip);',
    '    base *= 0.92 + 0.14 * hash(floor(vWorld.xz * 24.0));',
    '    if (uSeed < 0.5 && vWorld.y > 1.2) {',   // open ground in town: trodden darker earth, winding foot-paths between the blocks, pale drifts of blown sand
    '      float big = vnoise(vWorld.xz * 0.025 + 17.0) * 0.6 + vnoise(vWorld.xz * 0.08 + 5.0) * 0.4;',
    '      base = mix(base, base * vec3(0.80, 0.76, 0.70), smoothstep(0.56, 0.76, big) * 0.55);',
    '      float pth = abs(vnoise(vWorld.xz * 0.035 + 31.0) - 0.5) + (vnoise(vWorld.xz * 0.6) - 0.5) * 0.02;',
    '      base = mix(base, base * vec3(0.84, 0.80, 0.74), (1.0 - smoothstep(0.012, 0.035, pth)) * 0.55);',
    '      base = mix(base, vec3(0.90, 0.84, 0.68), smoothstep(0.32, 0.16, big) * 0.35);',
    // the town map: cement-tiled yards round the buildings, paver pavements along the roads, sand only on empty lots
    '      vec2 tq = (vWorld.xz - vec2(-1600.0, -400.0)) / vec2(3200.0, 2000.0) + (vec2(vnoise(vWorld.xz * 0.31), vnoise(vWorld.zx * 0.31 + 4.0)) - 0.5) * vec2(0.0005, 0.0008);',
    '      vec4 tm = texture2D(uTownMap, tq);',
    '      float yard = smoothstep(0.14, 0.42, tm.r + (vnoise(vWorld.xz * 0.5 + 3.0) - 0.5) * 0.22), walk = smoothstep(0.3, 0.62, tm.g);',
    '      if (yard + walk > 0.01) {',
    '        vec2 tl = vWorld.xz / 0.4, tf = abs(fract(tl) - 0.5); float grout = smoothstep(0.45, 0.5, max(tf.x, tf.y)), tv = hash(floor(tl));',
    '        vec3 conc = vec3(0.55, 0.555, 0.55) * (0.88 + 0.14 * tv) * (1.0 - grout * 0.22);',
    '        conc = mix(conc, conc * vec3(0.80, 0.78, 0.73), smoothstep(0.5, 0.8, vnoise(vWorld.xz * 0.28 + 9.0)) * 0.6);',
    '        float camp = smoothstep(0.3, 0.6, tm.b);',
    '        if (camp > 0.0) {',
    '          vec3 rough = vec3(0.60, 0.58, 0.54) * (0.86 + 0.16 * vnoise(vWorld.xz * 1.9) + 0.06 * hash(floor(vWorld.xz * 9.0)));',
    '          float crk = (1.0 - smoothstep(0.0, 0.012, abs(vnoise(vWorld.xz * 1.1 + 13.0) - 0.5))) * smoothstep(0.45, 0.6, vnoise(vWorld.xz * 0.3 + 2.0)), patch = smoothstep(0.62, 0.66, vnoise(vWorld.xz * 0.6 + 31.0));',
    '          rough = mix(rough, vec3(0.50, 0.50, 0.49), patch * 0.6) * (1.0 - crk * 0.25);',
    '          rough = mix(rough, rough * vec3(0.72, 0.70, 0.66), smoothstep(0.66, 0.86, vnoise(vWorld.xz * 0.8 + 5.0)) * 0.55);',
    '          rough = mix(rough, vec3(0.80, 0.72, 0.55) * (0.92 + 0.1 * vnoise(vWorld.xz * 4.0)), smoothstep(0.55, 0.80, vnoise(vWorld.xz * 0.3 + 21.0)) * 0.7);',
    '          conc = mix(conc, rough, camp);',
    '        }',
    '        vec2 pl = vWorld.xz / vec2(0.24, 0.12); pl.x += floor(pl.y) * 0.5; vec2 pf = abs(fract(pl) - 0.5); float pg = smoothstep(0.44, 0.5, max(pf.x, pf.y));',
    '        vec3 pav = mix(vec3(0.60, 0.59, 0.57), vec3(0.64, 0.42, 0.35), step(0.78, hash(floor(vWorld.xz / 2.4)))) * (0.90 + 0.12 * hash(floor(pl))) * (1.0 - pg * 0.25);',
    '        float drift = smoothstep(0.62, 0.85, vnoise(vWorld.xz * 0.12 + 2.0)) * 0.5;',
    '        base = mix(base, mix(conc, pav, walk), clamp(max(yard, walk), 0.0, 1.0) * (1.0 - drift * (1.0 - walk)));',
    '        base *= 1.0 - smoothstep(0.85, 1.0, tm.r) * 0.10;',
    '      }',
    '    }',
    '    if (uSeed > 54.5 && uSeed < 55.5) {',   // a park by the sea: worn, dusty grass in patches, paths of bare sand, darker clumps where it's watered
    '      float gp = vnoise(vWorld.xz * 0.21 + 3.0) * 0.5 + vnoise(vWorld.xz * 0.9) * 0.3 + vnoise(vWorld.xz * 3.7) * 0.2;',
    '      float grassy = smoothstep(0.38, 0.62, gp), clump = smoothstep(0.62, 0.8, vnoise(vWorld.xz * 1.9 + 7.0));',
    '      vec3 dust = vec3(0.76, 0.68, 0.50) * (0.92 + 0.14 * n), turf = mix(uBase * 0.85, uAccent, n) * mix(1.0, 0.72, clump);',
    '      turf = mix(turf, vec3(0.62, 0.60, 0.38), smoothstep(0.55, 0.85, vnoise(vWorld.xz * 0.5 + 11.0)) * 0.5);',   // sun-scorched yellowing
    '      base = mix(dust, turf, grassy);',
    '    }',
    // the swash: each breaker's bore runs up the sand as a thin sheet with a lace of foam at its edge, stops, and slides
    // back, leaving the sand dark and glassy, sky in it, until the next. Timed with the surf (surfPhase), so a wave that
    // breaks out there is the one that runs up here
    '    float sq = fract(surfPhase(vWorld.xz)), rmax = 0.40 + 0.28 * vnoise(vWorld.xz * 0.05 + 3.0);',
    '    float run = sq < 0.26 ? sin(sq / 0.26 * 1.5708) : 1.0 - smoothstep(0.26, 0.92, sq);',
    '    float reach = rmax * run - 0.03, yn = vWorld.y + (vnoise(vWorld.xz * 1.3) - 0.5) * 0.05 + (vnoise(vWorld.xz * 4.5) - 0.5) * 0.02;',
    '    float sheet = (1.0 - smoothstep(reach - 0.015, reach + 0.008, yn)) * step(-0.08, vWorld.y);',
    '    float wet = 1.0 - smoothstep(rmax + 0.04, rmax + 0.42, yn), gloss = wet * (1.0 - sheet) * (1.0 - smoothstep(0.0, 0.10, yn - reach)) * step(0.26, sq) * step(-0.08, vWorld.y);',
    '    base *= mix(1.0, 0.64, max(wet, sheet));',
    '    base = mix(base, base * vec3(0.80, 0.92, 0.95), sheet * 0.6);',
    '    float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0), shine = clamp(sheet * 0.85 + gloss * 0.45 + wet * 0.10, 0.0, 1.0) * fres * step(-0.08, vWorld.y) * (uCam.y > 0.0 ? 1.0 : 0.0);',
    '    base = mix(base, mix(uHorizon, uSky, 0.35) * 1.05, shine * 0.85); unlit = max(unlit, shine * 0.55);',
    '    float edge = falloff(0.0, 0.075, abs(yn - reach)) * (1.0 - smoothstep(0.40, 0.85, sq)) * smoothstep(0.30, 0.62, vnoise(vWorld.xz * 3.2 + vec2(uTime * 0.3, 0.0)) + 0.15);',
    '    float sfoam = sheet * smoothstep(0.55, 0.75, vnoise(vWorld.xz * 2.4 - vec2(0.0, uTime * 0.2))) * (1.0 - smoothstep(0.15, 0.6, sq)) * 0.6;',
    '    base = mix(base, vec3(0.93, 0.94, 0.92), clamp(edge * 0.95 + sfoam, 0.0, 1.0)); unlit = max(unlit, edge * 0.25);',
    '    if (vWorld.y < -0.05) {',
    '      float c1 = vnoise(vWorld.xz * 1.5 + vec2(uTime * 0.40, uTime * 0.23)), c2 = vnoise(vWorld.xz * 1.7 - vec2(uTime * 0.31, -uTime * 0.37));',
    '      float caus = pow(1.0 - abs(c1 - c2), 9.0);',
    '      float dd = falloff(-0.6, -0.05, vWorld.y) * (1.0 - falloff(-9.0, -2.0, vWorld.y));',
    '      base = base * mix(vec3(1.0), vec3(0.55, 0.78, 0.80), falloff(-3.0, -0.05, vWorld.y)) + uSunCol * caus * 0.55 * dd;',
    // ripples the swell combs into the sand: crests along the shore, a hand apart, shells and grit lying in the troughs
    '      float rfd = 1.0 - smoothstep(5.0, 20.0, length(vWorld - uCam) * (1.0 + 2.0 * (1.0 - abs(normalize(vWorld - uCam).y))) * 0.5);',   // fade before the crests get finer than a pixel
    // the crests wander, fork and fade: the comb's direction swings across the bed, and some stretches lie flat
    '      float rang = 0.08 + (vnoise(vWorld.xz * 0.045 + 3.0) - 0.5) * 1.1; vec2 rdir = vec2(sin(rang), cos(rang));',
    '      float rph = dot(vWorld.xz, rdir) * 8.5 + vnoise(vWorld.xz * 0.6) * 5.0 + vnoise(vWorld.xz * 2.3 + 9.0) * 1.8 + floor(vnoise(vWorld.xz * 0.9 + 4.0) * 3.0) * 1.6;',
    '      float ramp = mix(0.25, 1.0, smoothstep(0.30, 0.62, vnoise(vWorld.xz * 0.16 + 5.0))); rfd *= ramp;',
    '      float rs = sin(rph), rsh = rs > 0.0 ? rs : rs * 0.55;',
    '      N = normalize(N + vec3(rdir.x, 0.0, rdir.y) * cos(rph) * (rs > 0.0 ? 0.55 : 0.3) * rfd);',
    '      base *= 1.0 + rsh * 0.10 * rfd; base = mix(base, base * vec3(0.72, 0.70, 0.66), smoothstep(0.55, 1.0, -rs) * smoothstep(0.45, 0.7, vnoise(vWorld.xz * 7.0)) * 0.5 * rfd);',
    '    }',
    '    specK = 0.02 + wet * 0.35 + sheet * 0.5;',
    '  }',
    '  if (uMat > 17.5 && uMat < 18.5) {', // painted wooden hull: rust-red below the waterline, the boat's colour, a stripe at the rail, paint worn to wood
    '    float hv = vUv.y, hu = fract(vUv.x);',
    '    vec3 wood = mix(vec3(0.42, 0.30, 0.20), vec3(0.58, 0.45, 0.30), vnoise(vec2(hu * 4.0 + vWorld.x * 0.3, hv * 60.0 + vWorld.y * 9.0)));',
    '    float worn = smoothstep(0.62, 0.80, vnoise(vec2(hu * 40.0, hv * 9.0) + uSeed * 3.0) + vnoise(vWorld.xz * 6.0 + vWorld.y) * 0.25);',
    '    if (uKind < 0.5) {', // the hull itself
    '      vec3 hull = uBase; float sty = floor(uSeed / 100.0 + 0.001);',  // the livery's style rides in the hundreds of uSeed
    '      if (hv < 0.30) hull = mix(vec3(0.70, 0.24, 0.15), vec3(0.34, 0.42, 0.22), smoothstep(0.62, 0.85, vnoise(vec2(hu * 14.0, hv * 30.0) + uSeed)) * 0.35);',
    '      else if (sty > 1.5) { if (hv < 0.855) hull = uAccent; else if (hv < 0.885) hull = vec3(0.95, 0.94, 0.90); }',  // the broad band from the water up the side, a white line, the colour above
    '      else if (sty > 0.5) { if ((hv > 0.80 && hv < 0.845) || (hv > 0.895 && hv < 0.935)) hull = uAccent; }',  // two stripes
    '      else if (hv > 0.80 && hv < 0.90) hull = uAccent;',
    '      else if (hv > 0.62 && hv < 0.67) hull = mix(uAccent, vec3(0.95, 0.93, 0.88), 0.5);',
    '      if (sty > 0.5 && hv > 0.955) hull = vec3(0.08, 0.08, 0.09);',  // the black rubbing strake along the rail
    // rust run down from the fittings: thin streaks hanging from the rail, longer on some boats than others
    '      float rs = smoothstep(0.80, 0.97, vnoise(vec2(hu * 70.0 + uSeed * 5.0, 0.37))) * smoothstep(0.35, 0.95, hv) * (0.6 + 0.4 * vnoise(vec2(hu * 9.0, hv * 3.0 + uSeed)));',
    '      hull = mix(hull, vec3(0.42, 0.22, 0.10), rs * 0.6);',
    '      base = mix(hull, wood, worn * (sty > 0.5 ? 0.05 : 0.35));',
    '      float plank = falloff(0.0, 0.03, abs(fract(hv * 7.0) - 0.5) - 0.47);',
    '      base *= 1.0 - plank * 0.25;',
    '      if (back > 0.5) base = sty > 0.5 ? mix(mix(vec3(0.60, 0.76, 0.84), uBase, 0.3), wood, worn * 0.12) * 0.9 : mix(mix(uBase, vec3(0.80, 0.85, 0.86), 0.45), wood, worn * 0.35) * 0.74;',  // inside: painted too, a paler coat, worn to the wood where feet go
    '      specK = 0.10;',
    '    } else if (uKind < 1.5) {', // painted cabins and fittings
    '      base = mix(uBase, uBase * 0.82, worn * 0.4); specK = 0.12;',
    '    } else if (uKind < 2.5) {', // bare wood: decks, thwarts, masts
    '      base = wood; specK = 0.03;',
    '    } else {', // lamps: glass by day, blazing at night
    '      base = mix(vec3(0.78, 0.80, 0.78), uAccent, uPheno.y); specK = 0.6; unlit = uPheno.y;',
    '    }',
    '  }',
    '#endif',
    // the sea's mark on what stands in it, and the weather's on the town: a wet dark band and weed at the waterline,
    // barnacles, salt crust above, rust and grime running down the faces
    '  float gStone = (uMat > 2.5 && uMat < 3.5) || (uMat > 20.5 && uMat < 21.5) ? 1.0 : 0.0;',
    '  float gHull = (uMat > 17.5 && uMat < 18.5 && uKind < 0.5) ? 1.0 : 0.0;',
    '  float gWood = (uMat > 9.5 && uMat < 10.5) || (uMat > 17.5 && uMat < 18.5 && uKind > 1.5 && uKind < 2.5) ? 1.0 : 0.0;',
    '  if (gStone + gHull + gWood > 0.5) {',
    '    float vert = 1.0 - smoothstep(0.45, 0.85, abs(N.y));',
    '    float hz = vWorld.x * 0.71 + vWorld.z * 0.71, gy = vWorld.y;',
    '    float seaSide = gHull + gWood + gStone * (1.0 - smoothstep(16.0, 22.0, vWorld.z));',
    '    float edgeN = vnoise(vec2(hz * 0.9, 3.1)) * 0.6 + vnoise(vec2(hz * 4.0, 1.7)) * 0.4;',
    '    float wetTop = mix(0.9 + edgeN * 0.7, 0.25 + edgeN * 0.15, gHull);',
    '    float wet = (1.0 - smoothstep(0.15 - gHull * 0.1, wetTop, gy)) * seaSide;',
    '    base *= 1.0 - wet * 0.38;',
    '    float weedN = vnoise(vec2(hz * 2.2, gy * 3.0)) * 0.55 + vnoise(vec2(hz * 9.0, gy * 7.0)) * 0.45;',
    '    float weed = (1.0 - smoothstep(-0.15, mix(0.35 + edgeN * 0.35, 0.12, gHull), gy)) * smoothstep(0.38, 0.62, weedN) * seaSide;',
    '    vec3 weedC = mix(vec3(0.13, 0.19, 0.08), vec3(0.30, 0.27, 0.11), vnoise(vec2(hz * 3.3, gy * 5.0) + 2.0));',
    '    base = mix(base, weedC, clamp(weed * (0.55 + 0.4 * vert), 0.0, 0.85));',
    '    vec2 bc = vec2(hz, gy) * 26.0; float barn = step(0.88, hash(floor(bc))) * (1.0 - smoothstep(0.18, 0.5, length(fract(bc) - 0.5))) * (1.0 - smoothstep(0.1, 0.6, abs(gy - 0.2))) * seaSide * gStone;',
    '    base = mix(base, vec3(0.74, 0.72, 0.64), barn * 0.45 * falloff(0.6, 2.0, length(vWorld - uCam) * 0.02));',
    '    float salt = smoothstep(0.62, 0.80, vnoise(vec2(hz * 1.6, gy * 2.5) + 5.0)) * smoothstep(0.7, 1.1, gy) * (1.0 - smoothstep(1.4, 2.6, gy)) * seaSide * gStone;',
    '    base = mix(base, vec3(0.86, 0.85, 0.80), salt * 0.35);',
    '    float stN = vnoise(vec2(hz * 5.5, gy * 0.22 + uSeed)), streak = smoothstep(0.60, 0.80, stN) * vert;',
    '    float rustN = smoothstep(0.82, 0.92, vnoise(vec2(hz * 2.0, 7.0)));',
    '    vec3 stC = mix(vec3(0.24, 0.22, 0.19), vec3(0.42, 0.24, 0.12), rustN);',
    '    base = mix(base, base * 0.6 + stC * 0.4, streak * (0.22 + 0.25 * seaSide) * (gStone + gHull * 0.45 + gWood * 0.5));',
    '    float blot = smoothstep(0.55, 0.85, vnoise(vec2(hz, gy) * 0.35 + uSeed * 2.0));',
    '    base *= 1.0 - blot * 0.12 * (gStone + gHull);',
    '    if (gy < 0.6 && seaSide > 0.5) specK = max(specK, 0.18 * (1.0 - smoothstep(0.0, 0.6, gy)));',
    // sun-faded, chipped paint on the hulls, dirtier toward the waterline
    // (the painted liveries, styles 1 and 2 in the hundreds of uSeed, are the port's fresher coats: less faded and chipped)
    '    if (gHull > 0.5) { float fresh = step(0.5, floor(uSeed / 100.0 + 0.001)); float lum = dot(base, vec3(0.3, 0.55, 0.15)); base = mix(base, vec3(lum) * vec3(1.02, 1.0, 0.95), 0.22 - fresh * 0.14);',
    '      float chip = smoothstep(0.70, 0.78, vnoise(vec2(hz * 7.0, gy * 9.0) + uSeed * 5.0)) * smoothstep(0.35, 0.55, vUv.y);',
    '      base = mix(base, vec3(0.44, 0.34, 0.24), chip * (0.6 - fresh * 0.45));',
    '      base *= 0.88 + 0.12 * smoothstep(0.2, 0.7, vUv.y); }',
    // the harbour's concrete: oil and fish stains on the quay tops, hairline cracks, each breakwater block its own stone
    '    if (gStone > 0.5 && vWorld.z < 18.0 && vWorld.y < 3.5 && vWorld.y > -1.0) {',
    '      float up = smoothstep(0.7, 0.95, N.y);',
    '      float oil = smoothstep(0.66, 0.80, vnoise(vWorld.xz * 0.45 + 3.0) * 0.65 + vnoise(vWorld.xz * 2.2) * 0.35) * up;',
    '      base = mix(base, base * vec3(0.55, 0.53, 0.50), oil * 0.7);',
    '      float ck = abs(vnoise(vWorld.xz * 2.1 + 7.0) - 0.5), ckm = smoothstep(0.55, 0.75, vnoise(vWorld.xz * 0.3 + 1.0)); base *= 1.0 - (1.0 - smoothstep(0.0, 0.008, ck)) * 0.30 * up * ckm;',
    '      float bh = hash(floor(vWorld.xz / 2.6 + floor(vWorld.y / 2.0) * 3.1));',
    '      base *= mix(vec3(0.84, 0.82, 0.78), vec3(1.06, 1.02, 0.95), bh) * (1.0 - up * 0.0);',
    '      float lich = smoothstep(0.80, 0.90, vnoise(vWorld.xz * 3.0 + vWorld.y * 2.0 + 13.0)) * smoothstep(1.0, 1.8, vWorld.y) * (1.0 - up);',
    '      base = mix(base, vec3(0.78, 0.56, 0.22), lich * 0.45);',
    '    }',
    '  }',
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
    '  if (vWorld.y < -0.3) sh = mix(1.0, sh, 0.25 + 0.75 * exp(vWorld.y * 0.35));',
    '  float ao = 1.0;',
    '  if (uAO > 0.5 && uAO < 1.5) {',
    '    float tt = floor((vWorld.y - 0.9) / 1.55 + 0.5);',
    '    if (uMat > 1.5 && uMat < 2.5) { float backZ = 4.5 - (tt + 1.0) * 5.2 - 0.012 * vWorld.x * vWorld.x; ao *= mix(0.52, 1.0, smoothstep(0.0, 1.7, vWorld.z - backZ)); }',
    '    else { float f = fract((vWorld.y - 0.9) / 1.55 + 1.0); ao *= mix(0.60, 1.0, smoothstep(0.0, 0.5, f)); }',
    '  }',
    '  if (uAO > 1.5 && uAO < 2.5) ao *= mix(0.50, 1.0, smoothstep(0.0, 2.2, vH));',
    '  if (uAO > 2.5 && uAO < 3.5) { float fz = 4.5 - 0.012 * vWorld.x * vWorld.x; ao *= mix(0.58, 1.0, smoothstep(0.0, 1.8, vWorld.z - fz)); }',
    '  vec3 hemi = mix(uGround, uSky, (uMat > 0.5 && uMat < 1.5 && uKind > 13.5 && uKind < 14.5) ? 0.8 : N.y * 0.5 + 0.5);',
    '  if (uCam.y < 0.0 && vWorld.y < 0.4) { float dn = max(-N.y, 0.0), c1u = vnoise(vWorld.xz * 1.4 + vec2(uTime * 0.38, uTime * 0.21)), c2u = vnoise(vWorld.xz * 1.6 - vec2(uTime * 0.29, -uTime * 0.35));',
    '    float cu = pow(1.0 - abs(c1u - c2u), 7.0), near = exp(min(vWorld.y, 0.0) * 0.12);',
    '    hemi += (uSky * 1.5 + uFog * 0.9 + uSunCol * (0.45 + 1.5 * cu) * near) * dn + uFog * 0.6 * (1.0 - abs(N.y)); }',
    '  if (uCam.y >= 0.0) hemi = mix(hemi, vec3(dot(hemi, vec3(0.333))), 0.30) + uSunCol * vec3(1.0, 0.85, 0.64) * (0.24 - 0.10 * N.y) * (1.0 - uNight) * ao;',   // sun thrown back off the sand and the pale walls: shade in a bright town is warm and open, not navy
    '  float spec = pow(max(dot(N, normalize(L + V)), 0.0), 24.0) * specK;',
    '  vec3 col = base * (hemi * 0.42 * ao + uSunCol * d * sh * 1.12) + uSunCol * spec * sh;',
    '  col += uSky * pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.10 * ao;',
    '  if (uLamp.w > 0.001) { vec3 ld = uLamp.xyz - vWorld; float lr = length(ld), lk = uLamp.w * min(1.1, 6.0 / (1.0 + lr * lr * 0.03)) * (0.55 + 0.45 * max(dot(N, ld / lr), 0.0));',
    '    col += base * vec3(1.0, 0.82, 0.55) * lk; }',
    // people after dark: the warm light of the shopfronts, street lamps and lanterns they walk and sit in, from the front
    // and below, with a warm rim round them, a little less where the district's mains are off (a battery lamp, a generator)
    '  if (uAO > 3.5 && uAO < 4.5 && uNight > 0.01 && uCam.y >= 0.0) { float pk = uNight * mix(0.62, 1.0, gridOn(vWorld.xz)), rimP = pow(1.0 - abs(dot(N, V)), 2.2);',
    '    vec3 warmP = vec3(1.0, 0.70, 0.40); col += base * warmP * pk * (0.62 + 0.30 * clamp(0.6 - N.y, 0.0, 1.0)) + warmP * rimP * pk * 0.20 + vec3(0.05, 0.035, 0.02) * pk; }',
    // a hull seen from under the water: a dark shape against the bright surface, red-brown antifouling slimed in patches,
    // the plank seams, the keel a black line along it, the boat's own colour where it rises out at the waterline
    '  if (gHull > 0.5 && uCam.y < 0.0) { float hv2 = vUv.y;',
    '    vec3 af = mix(vec3(0.36, 0.11, 0.07), vec3(0.15, 0.17, 0.09), smoothstep(0.55, 0.85, vnoise(vWorld.xz * 1.7 + uSeed * 3.0)) * 0.55);',
    '    vec3 hb = mix(af, uBase * 0.6, smoothstep(0.27, 0.31, hv2)); hb = mix(hb, uAccent * 0.7, step(0.80, hv2) * step(hv2, 0.90));',
    '    hb *= 1.0 - falloff(0.0, 0.03, abs(fract(hv2 * 7.0) - 0.5) - 0.47) * 0.45;',
    '    hb = mix(hb, vec3(0.025, 0.022, 0.02), falloff(0.035, 0.065, hv2));',
    '    float side = 1.0 - abs(N.y), edgeH = pow(1.0 - abs(dot(N, V)), 3.0);',
    '    col = hb * (0.30 + 0.45 * side + uSunCol * 0.25 * (1.0 - uNight)) * mix(1.0, 0.5, uNight) + uFog * edgeH * 0.35 + (uSunCol * 0.25 + uHorizon * 0.2) * edgeH * smoothstep(-0.7, 0.0, vWorld.y) * 0.5; }',
    '  col = 1.0 - exp(-col * 1.40);',
    '  float lum = dot(col, vec3(0.299, 0.587, 0.114));',
    '  col = mix(vec3(lum), col, 1.14);',
    '  col = mix(col, base, unlit);',
    '#if defined(G_MISC)',
    '  if (uMat < 0.5 && uSeed > 90.5 && uSeed < 91.5 && vUv.x < -3.20 && vUv.x > -3.30 && uNight > 0.10 && (vUv.y > 2.5 && vUv.y < 4.5)) {',
    '    float faceK = back < 0.5 ? smoothstep(0.03, 0.40, dot(N, V)) : 0.0;',
    '    float lampK = smoothstep(0.10, 0.70, uNight) * faceK;',
    '    vec3 lens = vUv.y < 3.5 ? vec3(1.0,0.89,0.70) : vec3(0.82,0.055,0.033);',
    '    col = mix(col, lens, 0.95 * lampK);',
    '  }',
    '#endif',
    '  float dist = length(vWorld - uCam);',
  '  if (uMat > 23.5 && uMat < 24.5 && uKind > 2.5 && uKind < 3.5) { float jn = uNight * step(uCam.y, 0.0); col = col * mix(1.0, 0.5, jn) + vec3(0.55, 0.72, 0.88) * (pow(1.0 - abs(dot(N, V)), 2.0) * 0.45 + 0.05) * mix(1.0, 0.28, jn); }',   // light caught in a jelly's edges
    '  vec3 fogC = uFog;',
    '  if (uFarSky > 0.5 && dist > uFogFar * 0.45) { vec3 sdg = normalize(vWorld - uCam); fogC = mix(uFog, skyGlow(sdg, clamp(sdg.y * 2.2 + 0.08, 0.0, 1.0)), smoothstep(uFogFar * 0.45, min(uFogFar * 1.4, 2850.0), dist)); }',   // far out the haze takes the sky's own colour along that line, so ground past the fog (the far city's level skirt) ends in the sky with no line
    '  col = mix(col, fogC, smoothstep(uFogNear, uFogFar, dist)) + lampFog(vWorld);',
    '  if (uMat > 15.5 && uMat < 16.5 && uLamp.w > 0.001 && uCam.y < 0.0) { vec3 fld = vec3(uLamp.x, -0.5, uLamp.z) - vWorld; float flr = length(fld), fsp = pow(max(dot(reflect(-V, N), fld / flr), 0.0), 6.0);',   // fish in a lamp's light flash silver as they turn in it
    '    col += vec3(1.0, 0.86, 0.62) * uLamp.w * (0.22 * exp(-flr * 0.12) + 1.3 * fsp * exp(-flr * 0.07)); }',   // ground far past the fog (the far city's level skirt) meets the sky in the sky's own horizon colour, so no line shows where it ends
    '  float fa = uAlpha; if (uMat > 23.5 && uMat < 24.5 && uKind > 2.5 && uKind < 3.5) { float pj = floor(vUv.x + 0.0001), rimA = pow(1.0 - abs(dot(N, V)), 1.6);',   // a jelly: clear where the bell faces you, milky at its edges, gone into the haze
    '    fa = pj < 0.5 ? mix(0.16, 0.80, rimA) : 0.36 + 0.25 * rimA; fa *= 1.0 - smoothstep(mix(uFogNear, uFogFar, 0.3), uFogFar * 0.95, dist); }',
    '   if (uMat > 8.5 && uMat < 9.5 && uSeed > 80.5 && uSeed < 81.5) { vec2 pq = vUv * 2.0 - 1.0; if (vUv.x < -0.75) { bool lens = vUv.x < -2.5; vec2 lp = 2.0*vec2(vUv.x+(lens?4.0:2.0),vUv.y)-1.0; float rr=dot(lp,lp); fa *= (1.0-smoothstep(0.16,1.0,rr)) * (lens ? exp2(-3.2*rr) : 0.78*exp2(-2.4*rr)); } else { fa *= 1.0 - smoothstep(0.15, 1.0, length(pq * pq * sign(pq) * 0.5 + pq * 0.5)); } }',   // a pool of lamplight: soft to its edge
    '  gl_FragColor = vec4(grade(col), fa);',
    '}'].join('\n');
  // The programs are compiled and linked here but not asked about (status, uniform places) until the first draw
  // (E.readyPrograms): any question makes the page wait for the GPU, so the compiles now run while the world is built.
  E.stencilBits = gl.getParameter(gl.STENCIL_BITS);
  E.parallelShaders = gl.getExtension('KHR_parallel_shader_compile');
  function compile(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    return s;
  }
  // the shader is compiled once per group of materials, each with only its own code paths: phone GPUs run
  // leaner shaders much better than one program that carries every material's branches
  E.inst = gl.getExtension('ANGLE_instanced_arrays');
  if (E.inst && (typeof E.inst.drawElementsInstancedANGLE !== 'function' || typeof E.inst.vertexAttribDivisorANGLE !== 'function')) E.inst=null;
  caps.instancing=E.inst?'ANGLE':'ordinary draws';
  // Optional WebGL1 extensions: both paths submit the identical ordered draws.
  var vao = gl.getExtension('OES_vertex_array_object'), multi = gl.getExtension('WEBGL_multi_draw');
  E.bahrVAO = vao && typeof vao.createVertexArrayOES === 'function' && typeof vao.bindVertexArrayOES === 'function' && typeof vao.deleteVertexArrayOES === 'function' ? vao : null;
  E.bahrMulti = multi && typeof multi.multiDrawElementsWEBGL === 'function' ? multi : null;
  var lite = coarse ? '#define LITE_SHADOW\n' : '';
  var ATTR = ['aPos','aNormal','aUv','aI','aI2'];
  var UNI = ['uOff','uProj','uView','uTime','uSway','uRoot','uCam','uSunDir','uSunCol','uSky','uGround','uFog','uHorizon','uBase','uAccent','uMat','uSeed','uAlpha','uFogNear','uFogFar','uNight','uFarSky','uTownMap','uDayT','uGridAll','uSnow','uShadow','uNoise','uLightVP','uShadowOn','uTexel','uAO','uRes','uYaw','uKind','uPheno','uWind','uLamp','uWaterQ','uSeaLook','uBoats','uBoatsB','uClipY','uRefl','uReflOn','uBedMap','uMoon'];
  var pending = [];
  function build(vsrc, fsrc, names) {
    var pr = gl.createProgram(), vsh = compile(gl.VERTEX_SHADER, vsrc), fsh = compile(gl.FRAGMENT_SHADER, fsrc);
    gl.attachShader(pr, vsh); gl.attachShader(pr, fsh);
    ATTR.forEach(function (n, i) { gl.bindAttribLocation(pr, i, n); });
    gl.linkProgram(pr);
    var lc = { aPos:0, aNormal:1, aUv:2, aI:3, aI2:4 };
    pending.push({ pr:pr, lc:lc, names:names, sh:[vsh, fsh] });
    return { prog:pr, loc:lc, gv:-1 };
  }
  // the same checks and lookups as before, made once at the first draw; the uniform places go into the same loc tables
  E.readyPrograms = function () {
    if (!pending) return;
    var readyStart=performance.now(); var P = pending; pending = null;
    P.forEach(function (q) {
      if (!gl.getProgramParameter(q.pr, gl.LINK_STATUS)) {
        E.graphicsStatus.shaderFailure = 1 + P.indexOf(q);
        q.sh.forEach(function (s) { if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); });
        throw new Error(gl.getProgramInfoLog(q.pr));
      }
      q.names.forEach(function (n) { q.lc[n] = gl.getUniformLocation(q.pr, n); });
    });
    gl.useProgram(E.progs.G_MISC.prog); E.cur = E.progs.G_MISC; E.loc = E.cur.loc;
    // CPU wall time spent waiting for links, fetching uniform locations and binding; not GPU time.
    caps.firstProgramReadyMs=performance.now()-readyStart; caps.programCount=P.length;
  };
  E.progs = {};
  ['G_LEAF','G_GROUND','G_STONE','G_SKY','G_BARK','G_MISC','G_SEA'].forEach(function (g) {
    var head = '#define ' + g + '\n' + lite;
    E.progs[g] = build(head + vs, head + fs, UNI);
  });
  var first = E.progs.G_MISC;
  E.cur = first;   // gl.useProgram(first) waits for E.readyPrograms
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
  E.setG('uBedMap', '1i', 4); E.setG('uTownMap', '1i', 5);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  return gl;
};

// what lies on the seabed, seen from above: r = seagrass, g = reef rock, over x -512..512, z -512..0
E.setTownMap = function (canvas) {
  // During street assembly only: sand lots are painted on this same canvas before first draw.
  if(E.deferTownMap)return;
  var gl = E.gl; E.townTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, E.townTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.activeTexture(gl.TEXTURE0); };
E.setBedMap = function (data, w, h) { var gl = E.gl; E.bedTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, E.bedTex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.activeTexture(gl.TEXTURE0); };
// meshes over 65k verts are split so every phone can draw them
// Generic 16-bit fallback. Keep every triangle, its winding, and its original order.
// Existing tile ranges remain usable, even when one large tile crosses a batch boundary.
E.split16 = function (m) {
  var P=m.positions, N=m.normals, U=m.uvs, I=m.indices, T=m.tiles, nv=P.length/3;
  if (I.length%3) throw new Error('Triangle mesh has an incomplete index triplet');
  // Scout in triangle order, without expanding any attribute to a growable JS array.
  // Use epochs to avoid clearing a full-map lookup per chunk. Validate the entire input before upload.
  var stamp=new Uint32Array(nv), map=new Uint16Array(nv), plans=[], start=0, used=0, epoch=1, ti=0, prev=-1, tiles=[];
  for(var s=0;s<I.length;s+=3){
    var a=I[s],b=I[s+1],c=I[s+2];
    if(!Number.isInteger(a)||!Number.isInteger(b)||!Number.isInteger(c)||a<0||b<0||c<0||a>=nv||b>=nv||c>=nv) throw new Error('Triangle index outside vertex buffer');
    var fresh=(stamp[a]!==epoch?1:0)+(b!==a&&stamp[b]!==epoch?1:0)+(c!==a&&c!==b&&stamp[c]!==epoch?1:0);
    if(used+fresh>65536){plans.push({start:start,end:s,used:used,tiles:tiles});start=s;epoch++;used=0;prev=-1;tiles=[];}
    if(T){while(ti<T.length&&s>=T[ti].s+T[ti].n) ti++;
      if(ti>=T.length||s<T[ti].s||s+3>T[ti].s+T[ti].n)throw new Error('Invalid triangle tile ranges');
      if(ti!==prev){tiles.push({s:s-start,n:0,b:T[ti].b});prev=ti;}tiles[tiles.length-1].n+=3;}
    if(stamp[a]!==epoch){stamp[a]=epoch;used++;}if(stamp[b]!==epoch){stamp[b]=epoch;used++;}if(stamp[c]!==epoch){stamp[c]=epoch;used++;}
  }
  if(start<I.length)plans.push({start:start,end:I.length,used:used,tiles:tiles});
  return plans.map(function(q){
    var pp=new Float32Array(q.used*3),nn=new Float32Array(q.used*3),uu=new Float32Array(q.used*2),ii=new Uint16Array(q.end-q.start),next=0;
    epoch++;
    for(var i=q.start;i<q.end;i++){
      var v=I[i],w=map[v];
      if(stamp[v]!==epoch){stamp[v]=epoch;map[v]=w=next++;var f=v*3,d=w*3;
        pp[d]=P[f];pp[d+1]=P[f+1];pp[d+2]=P[f+2];nn[d]=N[f];nn[d+1]=N[f+1];nn[d+2]=N[f+2];
        uu[w*2]=U[v*2];uu[w*2+1]=U[v*2+1];}
      ii[i-q.start]=w;
    }
    var part={positions:pp,normals:nn,uvs:uu,indices:ii,_packSource:m};if(T){part.tiles=q.tiles;part.bb=m.bb;}return part;
  });
};

// QUAD INDEX STORE BEGIN
// Only immutable, *equal-length*, identical unsigned-short streams share a
// GPU object. Winding, legacy splits, tile offsets, positions and UVs stay local.
// At most 512 keys. No CPU copy, hashes, larger prefix or vertex remapping.
var quadIndexBank=new WeakMap();
function repeatedQuads(I){
  if(!(I instanceof Uint16Array)||!I.length||I.length>3072||I.length%6)return false;
  for(var i=0,v=0;i<I.length;i+=6,v+=4){
    if(I[i]!==v||I[i+1]!==v+1||I[i+2]!==v+2||I[i+3]!==v||I[i+4]!==v+2||I[i+5]!==v+3)return false;
  }
  return true;
}
function putTriangles(gl,o,I){
  var bank=null,cell;
  if(!window.BG_NO_QUAD_SHARE&&repeatedQuads(I)){
    bank=quadIndexBank.get(gl);
    if(!bank){bank=Object.create(null);quadIndexBank.set(gl,bank);}
    cell=bank[I.length];
    if(cell){
      o.idx=cell.buffer;o.quads=cell;cell.refs++;
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,o.idx);
      return;
    }
  }
  o.idx=gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,o.idx);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,I,gl.STATIC_DRAW);
  if(bank&&o.idx)o.quads=bank[I.length]={buffer:o.idx,refs:1,count:I.length};
}
function dropTriangles(gl,o){
  if(o.quads){
    var c=o.quads;o.quads=null;
    if(--c.refs>0)return;
    delete quadIndexBank.get(gl)[c.count];
  }
  gl.deleteBuffer(o.idx);
}
// QUAD INDEX STORE END
E.upload = function (mesh) {
  var gl = E.gl;
  if (!mesh || !mesh.indices || !mesh.indices.length) return null;
  var verts = mesh.positions.length / 3, idx = mesh.indices, maxI = 0;
  if (!(idx instanceof Uint16Array)) for (var i = 0; i < idx.length; i++) if (idx[i] > maxI) maxI = idx[i];
  var big = maxI > 65535;
  if (big && !E.uint) {
    var pieces = E.split16(mesh), batches = [];
    for (var pi = 0; pi < pieces.length; pi++) { batches.push(E.upload(pieces[pi])); pieces[pi] = null; }
    return { parts:batches, count:idx.length, verts:verts, split16:true };
  }
  var o = { pos:gl.createBuffer(), norm:null, uv:null, idx:null, count:idx.length, type: big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
  E._mesh = null;
  gl.bindBuffer(gl.ARRAY_BUFFER, o.pos); gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW);
  packAttr(gl, o, 'norm', 'nf', mesh.normals, 3, verts, mesh._packSource && mesh._packSource.normals);
  packAttr(gl, o, 'uv', 'uf', mesh.uvs, 2, verts, mesh._packSource && mesh._packSource.uvs);
  leaveMeshVAO();  // element-buffer bindings belong to the active VAO
  putTriangles(gl,o,big ? (idx instanceof Uint32Array ? idx : new Uint32Array(idx)) : (idx instanceof Uint16Array ? idx : new Uint16Array(idx)));
  o.verts = verts;
  if (!E.inst && mesh.bahrLegacyBatch && verts <= 64 && idx.length <= 256 && !big) o.bahrLegacySource=mesh;
  if (mesh.tiles) { o.tiles = mesh.tiles; o.bb = mesh.bb; o.isz = big ? 4 : 2; }
  if (WARMS) WARMS.push(o);
  return o;
};
// The normals and uvs go up as small as they can and still read the same in the shader:
//  - one value for the whole mesh (a flat sheet, uvs never set): no buffer at all, the attribute is held at that value;
//  - whole numbers (uv ids, counts): 16-bit integers, which the shader reads back exactly;
//  - unit normals: 16-bit fractions (four to a vertex, so every GPU reads them without a converted copy), off by at most
//    one part in 65 000; with ?npack=byte (or window.BG_NPACK) four bytes, off by one part in 254;
//  - anything else stays in floats.
// o[key] is the buffer (or null), o[fk] = [size, type, normalized, constant value].
var NPACK = (/[?&]npack=(\w+)/.exec(location.search) || [])[1] || window.BG_NPACK || 'short';
function packAttr(gl, o, key, fk, A, n, verts, source) {
  var i, c, len = verts * n, same = true, ints = true, unit = true, lo = 0, hi = 0;
  // A fallback batch must use the original mesh's packing decision, not a different per-batch quantization.
  var scan = source || A, scanLen = source ? source.length : len;
  for (i = 0; i < scanLen; i++) { var v = scan[i];
    if (same && v !== scan[i % n]) same = false;
    if (ints && v !== Math.round(v)) ints = false;
    if (v < lo) lo = v; if (v > hi) hi = v; }
  if (lo < -1 || hi > 1) unit = false;
  if (!len || same) { o[fk] = [n, gl.FLOAT, false, n === 3 ? [A[0] || 0, A[1] || 0, A[2] || 0] : [A[0] || 0, A[1] || 0]]; return; }
  var data, f;
  var w = n === 3 ? 4 : n;   // three shorts or bytes to a vertex would be widened into a hidden copy by some GPUs' drivers
  if (ints && lo >= -32768 && hi <= 32767) { data = new Int16Array(verts * w); for (i = 0; i < verts; i++) for (c = 0; c < n; c++) data[i * w + c] = A[i * n + c]; f = [w, gl.SHORT, false]; }
  else if (key === 'norm' && unit && NPACK !== 'float') {
    var b = NPACK === 'byte', k = b ? 127 : 32767; data = b ? new Int8Array(verts * w) : new Int16Array(verts * w);
    for (i = 0; i < verts; i++) for (c = 0; c < 3; c++) data[i * w + c] = Math.round(A[i * 3 + c] * k);
    f = [w, b ? gl.BYTE : gl.SHORT, true];
  } else { data = A.length === len ? A : A.subarray(0, len); f = [n, gl.FLOAT, false]; }
  o[key] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, o[key]); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  o[fk] = f;
}
// ?warm: every uploaded mesh drawn once, whole and unseen (colour and depth writes off, a one-pixel scissor), at the end of
// the load, so the GPU makes the buffers resident and checks their index ranges then rather than at the first sight of a
// new part of the town. Off unless asked for, until a run on a real GPU shows it shortens those first frames.
var WARMS = (/[?&]warm\b/.test(location.search) || window.BG_WARM) ? [] : null;
E.warmMeshes = function () {
  var L = WARMS; WARMS = null; if (!L || !L.length) return 0;
  var gl = E.gl, keep = E.cullP, n = 0; E.cullP = null; E.pass = 'main';
  gl.colorMask(false, false, false, false); gl.depthMask(false); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1);
  L.forEach(function (o) { if (!o.dead) { E.draw(o, ZERO3, ZERO3, 0); n++; } });
  gl.colorMask(true, true, true, true); gl.depthMask(true); gl.disable(gl.SCISSOR_TEST); E.cullP = keep; E._mesh = null;
  return n;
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
// planar reflection: a small colour target the sea reads from
E.reflInit = function (w, h) {
  var gl = E.gl, r = E.refl || { };
  if (r.w === w && r.h === h) return r;
  if (r.tex) { gl.deleteTexture(r.tex); gl.deleteRenderbuffer(r.rb); gl.deleteFramebuffer(r.fb); }
  r.w = w; r.h = h;
  r.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, r.tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  r.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r.rb);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
  r.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, r.fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, r.tex, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r.rb);
  r.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0);
  E.refl = r; return r;
};
// frame-wide settings (camera, sun, fog...) are stored once and handed to each program the first time it draws
E.G = {}; E.gver = 0;
E.setG = function (n, t, v) {
  // Snapshot values, not their object identity: boats and matrices may be mutated in place.
  var e = E.G[n], a = v != null && typeof v.length === 'number';
  if (e && e[0] === t) {
    if (!a && e[1] === v) return;
    if (a && e[1] && e[1].length === v.length) {
      var i = 0; while (i < v.length && e[1][i] === v[i]) i++;
      if (i === v.length) return;
      for (; i < v.length; i++) e[1][i] = v[i];
      e[2] = ++E.gver; return;
    }
  }
  E.G[n] = [t, a ? Array.prototype.slice.call(v) : v, ++E.gver];
};
function applyG(pr) {
  if (pr.gv === E.gver) return;
  var gl = E.gl, L = pr.loc;
  var stamps = pr.bahrGlobals || (pr.bahrGlobals = Object.create(null));
  for (var n in E.G) {
    var l = L[n], stamp = E.G[n][2]; if (l == null || stamps[n] === stamp) continue;
    stamps[n] = stamp;
    var t = E.G[n][0], v = E.G[n][1];
    if (t === '1f') gl.uniform1f(l, v); else if (t === '1i') gl.uniform1i(l, v); else if (t === '2f') gl.uniform2fv(l, v);
    else if (t === '3f') gl.uniform3fv(l, v); else if (t === '4f') gl.uniform4fv(l, v); else if (t === 'm4') gl.uniformMatrix4fv(l, false, v);
  }
  pr.gv = E.gver;
}
var GROUP = { 1:'G_LEAF', 2:'G_GROUND', 5:'G_GROUND', 6:'G_GROUND', 3:'G_STONE', 4:'G_SKY', 10:'G_BARK', 11:'G_BARK', 15:'G_SEA', 16:'G_SEA', 17:'G_SEA', 18:'G_SEA', 19:'G_SEA', 20:'G_SEA', 21:'G_SEA', 22:'G_SEA', 23:'G_SEA', 24:'G_SEA', 25:'G_SEA', 26:'G_SEA', 27:'G_SEA' };
E.pass = 'main';
function pick(mat) {
  if (E.readyPrograms) { E.readyPrograms(); E.readyPrograms = null; }   // the first draw: the programs' checks, once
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
// a box [x0,y0,z0,x1,y1,z1] against the planes: out only when wholly behind one of them
function boxIn(P, b) {
  for (var i = 0; i < 6; i++) { var p = P[i];
    if (p[0] * (p[0] > 0 ? b[3] : b[0]) + p[1] * (p[1] > 0 ? b[4] : b[1]) + p[2] * (p[2] > 0 ? b[5] : b[2]) + p[3] < 0) return false; }
  return true;
}
E.boxIn = boxIn;
// Map-wide static meshes are cut into square tiles without being split: the triangles are sorted tile by tile
// (rows snaking back and forth, so neighbouring tiles sit next to each other in the index list) and the
// vertices renumbered in that order. Each tile keeps its index range and its box; a draw then sends only the
// ranges whose boxes the current frustum (E.cullP) touches, merging neighbours into one call. Nothing is
// added or removed, so the picture is the same. pad widens the boxes (the sea's waves move its vertices).
E.tileMesh = function (mesh, size, pad, autoStep) {
  if (!mesh || !mesh.indices || !mesh.indices.length) return mesh;
  var P = mesh.positions, I = mesh.indices, nt = I.length / 3, i, j, k;
  var x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (i = 0; i < P.length; i += 3) { if (P[i] < x0) x0 = P[i]; if (P[i] > x1) x1 = P[i]; if (P[i + 2] < z0) z0 = P[i + 2]; if (P[i + 2] > z1) z1 = P[i + 2]; }
  var nx = Math.max(1, Math.ceil((x1 - x0) / size)), nz = Math.max(1, Math.ceil((z1 - z0) / size)), nc = nx * nz;
  var cell = new Int32Array(nt), cnt = new Int32Array(nc + 1);
  for (k = 0; k < nt; k++) {
    var a = I[k * 3] * 3, b = I[k * 3 + 1] * 3, c = I[k * 3 + 2] * 3;
    var cx = Math.min(nx - 1, Math.floor(((P[a] + P[b] + P[c]) / 3 - x0) / size)), cz = Math.min(nz - 1, Math.floor(((P[a + 2] + P[b + 2] + P[c + 2]) / 3 - z0) / size));
    cell[k] = cz * nx + (cz & 1 ? nx - 1 - cx : cx); cnt[cell[k] + 1]++;
  }
  // Sparse material: choose final tile width BEFORE allocating remapped attribute buffers.
  if (autoStep) { var occupied=0; for(i=1;i<=nc;i++) if(cnt[i]) occupied++;
    if(occupied>1 && nt/occupied<300) return E.tileMesh(mesh, autoStep===2?size*2:1e6, pad, autoStep-1); }
  for (i = 0; i < nc; i++) cnt[i + 1] += cnt[i];
  var order = new Int32Array(nt), at = cnt.slice(0, nc);
  for (k = 0; k < nt; k++) order[at[cell[k]]++] = k;   // stable: each tile keeps its triangles' first order
  var nv = P.length / 3, remap = new Int32Array(nv).fill(-1), used = 0, idx = nv <= 65536 ? new Uint16Array(I.length) : new Uint32Array(I.length);
  var pos = new Float32Array(P.length), nor = new Float32Array(P.length), uvs = new Float32Array(nv * 2), N = mesh.normals, U = mesh.uvs;
  var tiles = [], t = null;
  for (j = 0; j < nt; j++) {
    k = order[j];
    if (!t || cell[k] !== t.c) { t = { c:cell[k], s:j * 3, n:0, b:[1e9, 1e9, 1e9, -1e9, -1e9, -1e9] }; tiles.push(t); }
    for (i = 0; i < 3; i++) {
      var v = I[k * 3 + i], w = remap[v];
      if (w < 0) { w = remap[v] = used++;
        pos[w * 3] = P[v * 3]; pos[w * 3 + 1] = P[v * 3 + 1]; pos[w * 3 + 2] = P[v * 3 + 2];
        nor[w * 3] = N[v * 3]; nor[w * 3 + 1] = N[v * 3 + 1]; nor[w * 3 + 2] = N[v * 3 + 2];
        uvs[w * 2] = U[v * 2]; uvs[w * 2 + 1] = U[v * 2 + 1]; }
      idx[j * 3 + i] = w;
      var tb = t.b; for (var q = 0; q < 3; q++) { var pv = P[v * 3 + q]; if (pv < tb[q]) tb[q] = pv; if (pv > tb[q + 3]) tb[q + 3] = pv; }
    }
    t.n += 3;
  }
  var bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  tiles.forEach(function (t) { for (var q = 0; q < 3; q++) { t.b[q] -= pad || 0; t.b[q + 3] += pad || 0; bb[q] = Math.min(bb[q], t.b[q]); bb[q + 3] = Math.max(bb[q + 3], t.b[q + 3]); } delete t.c; });
  return { positions:pos.subarray(0, used * 3), normals:nor.subarray(0, used * 3), uvs:uvs.subarray(0, used * 2), indices:idx, tiles:tiles, bb:bb };
};
// a tiled mesh with more than 65 536 corners, cut between its tiles into meshes that each fit 16-bit indices (half the
// index memory, and phones without 32-bit indices can draw them). The tiles keep their order, so drawn one after another
// the pieces lay down the same triangles in the same order as the whole.
E.splitTiled = function (m) {
  if (!m || !m.tiles || m.positions.length / 3 <= 65536) return [m];
  var P = m.positions, N = m.normals, U = m.uvs, I = m.indices, out = [], T = m.tiles, ti = 0;
  var remap = new Int32Array(P.length / 3).fill(-1), stamp = new Int32Array(P.length / 3).fill(-1);
  while (ti < T.length) {
    var part = out.length, used = 0, first = ti, end = ti, i, k;
    for (; end < T.length; end++) {   // as many whole tiles as fit
      var t = T[end], fresh = [];
      for (i = t.s; i < t.s + t.n; i++) { k = I[i]; if (stamp[k] !== part) { stamp[k] = part; remap[k] = -2; fresh.push(k); } }
      if (used + fresh.length > 65535 && end > first) { fresh.forEach(function (v) { stamp[v] = -1; }); break; }
      used += fresh.length;
    }
    var pos = new Float32Array(used * 3), nor = new Float32Array(used * 3), uvs = new Float32Array(used * 2), idx = [], tiles = [], n = 0, s0 = T[first].s;
    var bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (ti = first; ti < end; ti++) { var tt = T[ti];
      for (i = tt.s; i < tt.s + tt.n; i++) { k = I[i];
        if (remap[k] === -2) { remap[k] = n; pos.set(P.subarray(k * 3, k * 3 + 3), n * 3); nor.set(N.subarray(k * 3, k * 3 + 3), n * 3); uvs.set(U.subarray(k * 2, k * 2 + 2), n * 2); n++; }
        idx.push(remap[k]); }
      tiles.push({ s:tt.s - s0, n:tt.n, b:tt.b });
      for (var q = 0; q < 3; q++) { bb[q] = Math.min(bb[q], tt.b[q]); bb[q + 3] = Math.max(bb[q + 3], tt.b[q + 3]); } }
    out.push({ positions:pos, normals:nor, uvs:uvs, indices:idx, tiles:tiles, bb:bb });
  }
  return out;
};
// the frustum the next draws of tiled meshes are cut against (null: draw them whole)
E.cullP = null;
E.setCull = function (P) { E.cullP = P || null; };
E.shadowBegin = function (lightView, lightProj) {
  if (E.readyPrograms) { E.readyPrograms(); E.readyPrograms = null; }
  var gl = E.gl, sm = E.sm;
  gl.bindTexture(gl.TEXTURE_2D, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, sm.fb); gl.viewport(0, 0, sm.size, sm.size);
  gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(E.depthProg); E.loc = E.depthLoc; E._mesh = null; E.pass = 'depth'; E.cur = null;
  leaveMeshVAO();
  gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); ATTR_ON[1] = ATTR_ON[2] = false;
  gl.uniformMatrix4fv(E.loc.uProj, false, lightProj); gl.uniformMatrix4fv(E.loc.uView, false, lightView);
  gl.disable(gl.BLEND);
};
E.shadowEnd = function () {
  var gl = E.gl;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  E.pass = 'main'; E.cur = null; E._mesh = null; gl.enable(gl.BLEND);
};
E.free = function (o) {
  if (o && o.parts) { if (o.dead) return; o.parts.forEach(E.free); o.dead = true; return; }
  if (!o || o.dead) return; var gl = E.gl; if (E._mesh === o) E._mesh = null; o.dead = true;
  if (E.bahrVAO && (o._bahrMain || o._bahrDepth)) {
    if (ACTIVE_VAO === o._bahrMain || ACTIVE_VAO === o._bahrDepth) leaveMeshVAO();
    if (o._bahrMain) E.bahrVAO.deleteVertexArrayOES(o._bahrMain);
    if (o._bahrDepth) E.bahrVAO.deleteVertexArrayOES(o._bahrDepth);
    o._bahrMain = o._bahrDepth = null;
  }
  gl.deleteBuffer(o.pos); if (o.norm) gl.deleteBuffer(o.norm); if (o.uv) gl.deleteBuffer(o.uv); dropTriangles(gl,o);
};
var ZERO4 = [0,0,0,0], ZERO3 = [0,0,0];
// Each draw only sends the settings that differ from the last draw, and only rebinds the mesh when it changes:
// most of a frame's cost on a phone is these calls, not the drawing. The cache lives on each program's
// uniform table, and the mesh binding is forgotten whenever anything else binds buffers or switches program.
var OFF0 = [0,0,0,1];
function u1(c, gl, l, n, v) { if (c[n] !== v) { c[n] = v; gl.uniform1f(l, v); } }
// Keep an owned snapshot: callers mutate/reuse color and placement arrays between draws.
// Only allocation changes here; comparison order, scalar values and GL upload order do not.
function u3(c, gl, l, n, v) {
  var p = c[n];
  if (!p || p[0] !== v[0] || p[1] !== v[1] || p[2] !== v[2]) {
    if (!p) p = c[n] = new Array(3);
    p[0] = v[0]; p[1] = v[1]; p[2] = v[2];
    gl.uniform3fv(l, v);
  }
}
function u4(c, gl, l, n, v) {
  var p = c[n];
  if (!p || p[0] !== v[0] || p[1] !== v[1] || p[2] !== v[2] || p[3] !== v[3]) {
    if (!p) p = c[n] = new Array(4);
    p[0] = v[0]; p[1] = v[1]; p[2] = v[2]; p[3] = v[3];
    gl.uniform4fv(l, v);
  }
}
E.forgetMesh = function () { leaveMeshVAO(); E._mesh = null; };
E.draw = function (o, base, accent, mat, opt) {
  if (o && o.parts) { if (!o.dead) o.parts.forEach(function (part) { E.draw(part, base, accent, mat, opt); }); return; }
  if (!o) return;
  var cull = o.tiles && E.cullP && !(opt && (opt.off || opt.yaw)) ? E.cullP : null;   // tiles' boxes are in the mesh's own place
  if (cull && !boxIn(cull, o.bb)) return;
  pick(mat);
  var gl = E.gl, loc = E.loc, c = loc.__cache || (loc.__cache = {});
  opt = opt || {};
  if (loc.uBase) {
    u3(c, gl, loc.uBase, 'b', base); u3(c, gl, loc.uAccent, 'a', accent || base);
    u1(c, gl, loc.uMat, 'm', mat || 0); u1(c, gl, loc.uSeed, 's', opt.seed || 0); u1(c, gl, loc.uAlpha, 'al', opt.alpha == null ? 1 : opt.alpha);
    u1(c, gl, loc.uSway, 'sw', opt.sway || 0); u1(c, gl, loc.uAO, 'ao', opt.ao || 0);
    u1(c, gl, loc.uKind, 'k', opt.kind || 0); u1(c, gl, loc.uFarSky, 'fs', opt.farSky || 0); u4(c, gl, loc.uPheno, 'ph', opt.pheno || ZERO4);
    if (opt.root) u3(c, gl, loc.uRoot, 'r', opt.root);
  }
  u4(c, gl, loc.uOff, 'o', opt.off || OFF0);
  u1(c, gl, loc.uYaw, 'y', opt.yaw || 0);
  bindStatic(gl, o, loc);
  if (!cull) { gl.drawElements(gl.TRIANGLES, o.count, o.type, 0); return; }
  // only the tiles in view; runs of neighbouring tiles go as one call
  var T = o.tiles, s = -1, e = -1;
  if (E.bahrMulti && T.length > 1) {
    // Same tile tests, same sequence, same material and element buffer. Never batch across objects or transparent layers.
    var cap = 1; if (T.length > rangeCount.length) {
      while (cap < T.length) cap *= 2; rangeCount = new Int32Array(cap); rangeOffset = new Int32Array(cap);
    }
    var nx = 0;
    for (var k = 0; k < T.length; k++) {
      var tile = T[k]; if (!boxIn(cull, tile.b)) continue;
      if (tile.s !== e) { if (s >= 0) { rangeCount[nx] = e - s; rangeOffset[nx++] = s * o.isz; } s = tile.s; }
      e = tile.s + tile.n;
    }
    if (s >= 0) { rangeCount[nx] = e - s; rangeOffset[nx++] = s * o.isz; }
    if (nx === 1) gl.drawElements(gl.TRIANGLES, rangeCount[0], o.type, rangeOffset[0]);
    else if (nx > 1) E.bahrMulti.multiDrawElementsWEBGL(gl.TRIANGLES, rangeCount, 0, o.type, rangeOffset, 0, nx);
    return;
  }
  for (var i = 0; i < T.length; i++) { var t = T[i];
    if (!boxIn(cull, t.b)) continue;
    if (t.s !== e) { if (s >= 0) gl.drawElements(gl.TRIANGLES, e - s, o.type, s * o.isz); s = t.s; }
    e = t.s + t.n; }
  if (s >= 0) gl.drawElements(gl.TRIANGLES, e - s, o.type, s * o.isz);
};
// every program uses the same attribute slots, so a bound mesh stays bound across program switches.
// Slots 0-2 stay on once switched on (only the sun's depth pass turns 1 and 2 off): enabling them again for every mesh was wasted calls.
var ATTR_ON = [false, false, false], ACTIVE_VAO = null;
var rangeCount = new Int32Array(32), rangeOffset = new Int32Array(32);
function leaveMeshVAO() {
  if (!ACTIVE_VAO) return;
  E.bahrVAO.bindVertexArrayOES(null); ACTIVE_VAO = null; E._mesh = null;
}
function bindStatic(gl, o, loc) {
  var X = E.bahrVAO;
  if (!X) { bindMesh(gl, o, loc); return; }
  if (E._mesh === o && E._meshPass === E.pass) return;
  // Only cache reused geometry. Streaming/upload-once objects on the fallback path cost no VAO.
  var depth = E.pass === 'depth', key = depth ? '_bahrDepth' : '_bahrMain', mask = depth ? 2 : 1, a = o[key];
  if (!a && !(o._bahrSeen & mask)) {
    o._bahrSeen = (o._bahrSeen || 0) | mask; leaveMeshVAO(); bindMesh(gl, o, loc); return;
  }
  if (!a) {
    a = X.createVertexArrayOES();
    if (!a) { leaveMeshVAO(); bindMesh(gl, o, loc); return; }
    o[key] = a; X.bindVertexArrayOES(a); ACTIVE_VAO = a;
    gl.bindBuffer(gl.ARRAY_BUFFER, o.pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
    if (!depth && o.norm) { gl.bindBuffer(gl.ARRAY_BUFFER,o.norm); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,o.nf[0],o.nf[1],o.nf[2],0,0); }
    if (!depth && o.uv) { gl.bindBuffer(gl.ARRAY_BUFFER,o.uv); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,o.uf[0],o.uf[1],o.uf[2],0,0); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,o.idx);
  } else if (ACTIVE_VAO !== a) { X.bindVertexArrayOES(a); ACTIVE_VAO = a; }
  // Generic attribute values aren't VAO state. Replay constant packed normals/UVs on cache hits.
  if (!depth && !o.norm) { var n = o.nf[3]; gl.vertexAttrib3f(1,n[0],n[1],n[2]); }
  if (!depth && !o.uv) { var u = o.uf[3]; gl.vertexAttrib2f(2,u[0],u[1]); }
  E._mesh = o; E._meshPass = E.pass;
}
function attrOn(gl, i) { if (!ATTR_ON[i]) { gl.enableVertexAttribArray(i); ATTR_ON[i] = true; } }
// a packed attribute (see packAttr): its buffer in its own format, or, with no buffer, held at the mesh's one value
function bindAttr(gl, i, buf, f) {
  if (buf) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); attrOn(gl, i); gl.vertexAttribPointer(i, f[0], f[1], f[2], 0, 0); return; }
  if (ATTR_ON[i]) { gl.disableVertexAttribArray(i); ATTR_ON[i] = false; }
  var v = f[3]; if (v.length === 3) gl.vertexAttrib3f(i, v[0], v[1], v[2]); else gl.vertexAttrib2f(i, v[0], v[1]);
}
function bindMesh(gl, o, loc) {
  if (E._mesh !== o || E._meshPass !== E.pass) {
    gl.bindBuffer(gl.ARRAY_BUFFER, o.pos); attrOn(gl, loc.aPos); gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);
    if (loc.aNormal >= 0) bindAttr(gl, loc.aNormal, o.norm, o.nf);
    if (loc.aUv >= 0) bindAttr(gl, loc.aUv, o.uv, o.uf);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, o.idx);
    E._mesh = o; E._meshPass = E.pass;
  }
}
// many copies of one mesh in one call: an instance buffer holds 8 floats per copy
// (x, y, z, scale, turn, leaf-id offset, tint, lean)
E.makeInst = function (data) { if (!E.inst) return { bahrValues:new Float32Array(data) }; var gl = E.gl, b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); E._mesh = null; return b; };
E.fillInst = function (b, data, n) { if (b.bahrValues) { b.bahrValues.set(data.subarray(0,n*8)); return; } var gl = E.gl; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, n * 8)); E._mesh = null; };
E.freeInst = function (b) { if (b && typeof b === 'object' && 'bahrValues' in b) { b.bahrValues=null; return; } if (b) E.gl.deleteBuffer(b); };
E.drawInst = function (o, inst, n, base, accent, mat, opt) { drawInstR(o, inst, n, base, accent, mat, opt, null); };
// the same, for an instance buffer laid out by E.tileInst: only the tiles the current frustum (E.cullP) touches,
// neighbouring tiles in one call. Without a frustum (or with E.cullInst false) it draws them all.
E.cullInst = true;
E.drawInstTiles = function (o, inst, tiles, n, base, accent, mat, opt) {
  var P = E.cullInst ? E.cullP : null, T = tiles, runs = [], s = -1, e = -1;
  if (!P || !T) { drawInstR(o, inst, n, base, accent, mat, opt, null); return; }
  for (var i = 0; i < T.length; i++) { var t = T[i]; if (!t.n || !boxIn(P, t.b)) continue;
    if (t.s !== e) { if (s >= 0) runs.push(s, e - s); s = t.s; } e = t.s + t.n; }
  if (s >= 0) runs.push(s, e - s);
  if (runs.length) drawInstR(o, inst, n, base, accent, mat, opt, runs);
};
// Instances (8 floats each) sorted into square tiles, rows snaking back and forth. bound(data, o) gives the
// instance's sphere [x, y, z, r]; each tile's box holds its instances' spheres. Returns { data, tiles:[{s, n, b}] }.
E.tileInst = function (data, size, bound) {
  var n = data.length / 8, x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, i, k;
  if (!n) return { data:data, tiles:[] };
  for (i = 0; i < n; i++) { x0 = Math.min(x0, data[i * 8]); x1 = Math.max(x1, data[i * 8]); z0 = Math.min(z0, data[i * 8 + 2]); z1 = Math.max(z1, data[i * 8 + 2]); }
  var nx = Math.max(1, Math.ceil((x1 - x0 + 1e-3) / size)), nz = Math.max(1, Math.ceil((z1 - z0 + 1e-3) / size));
  var cell = new Int32Array(n), ord = [];
  for (i = 0; i < n; i++) { var cx = Math.min(nx - 1, Math.floor((data[i * 8] - x0) / size)), cz = Math.min(nz - 1, Math.floor((data[i * 8 + 2] - z0) / size));
    cell[i] = cz * nx + (cz & 1 ? nx - 1 - cx : cx); ord.push(i); }
  ord.sort(function (a, b) { return cell[a] - cell[b] || a - b; });
  var out = new Float32Array(data.length), tiles = [], t = null;
  for (k = 0; k < n; k++) { i = ord[k];
    for (var q = 0; q < 8; q++) out[k * 8 + q] = data[i * 8 + q];
    if (!t || t.c !== cell[i]) { t = { c:cell[i], s:k, n:0, b:[1e9, 1e9, 1e9, -1e9, -1e9, -1e9] }; tiles.push(t); }
    var sp = bound(data, i * 8); t.n++;
    for (q = 0; q < 3; q++) { t.b[q] = Math.min(t.b[q], sp[q] - sp[3]); t.b[q + 3] = Math.max(t.b[q + 3], sp[q] + sp[3]); } }
  tiles.forEach(function (t) { delete t.c; });
  return { data:out, tiles:tiles };
};
// Exact fallback batching for selected small meshes. Ordinary ANGLE draws and all program source
// stay untouched. The static replica preserves UVs/normals and original index order; conventional
// per-vertex inputs deliver the same 8 instance floats. One shared, bounded stream for all groups.
var bahrLegacyStream=null, bahrLegacyValues=null;
function bahrLegacyReplica(o) {
  var m=o.bahrLegacySource,n=o.verts, copies=Math.min(256,Math.floor(2048/n));
  var p=new Float32Array(n*3*copies),no=new Float32Array(n*3*copies),uv=new Float32Array(n*2*copies);
  var idx=new Uint16Array(o.count*copies);
  for(var k=0;k<copies;k++){
    p.set(m.positions,k*n*3);no.set(m.normals,k*n*3);uv.set(m.uvs,k*n*2);
    for(var i=0;i<o.count;i++)idx[k*o.count+i]=m.indices[i]+k*n;
  }
  o.bahrLegacyReplica=E.upload({positions:p,normals:no,uvs:uv,indices:idx,_packSource:m});
  o.bahrLegacyCopies=copies;return o.bahrLegacyReplica;
}
function bahrLegacyDraw(o,vs,span,n) {
  var gl=E.gl,nv=o.verts;
  var replica=o.bahrLegacyReplica||bahrLegacyReplica(o),copyCount=o.bahrLegacyCopies;
  if(!bahrLegacyStream){bahrLegacyStream=gl.createBuffer();bahrLegacyValues=new Float32Array(2048*8);}
  bindMesh(gl,replica,E.loc);
  gl.bindBuffer(gl.ARRAY_BUFFER,bahrLegacyStream);
  gl.enableVertexAttribArray(3);gl.enableVertexAttribArray(4);
  gl.vertexAttribPointer(3,4,gl.FLOAT,false,32,0);gl.vertexAttribPointer(4,4,gl.FLOAT,false,32,16);
  // Compact the exact allowed spans across draw chunks without reordering instances.
  var c=0,w=0,arr=bahrLegacyValues;
  function flush(){
    if(!c)return;
    gl.bufferData(gl.ARRAY_BUFFER,arr.subarray(0,w),gl.STREAM_DRAW);
    gl.drawElements(gl.TRIANGLES,c*o.count,gl.UNSIGNED_SHORT,0);c=w=0;
  }
  for(var r=0;r<span.length;r+=2) {
    var end=Math.min(n,span[r]+span[r+1])*8;
    for(var j=span[r]*8;j<end;j+=8){
      for(var v=0;v<nv;v++)for(var k=0;k<8;k++)arr[w++]=vs[j+k];
      if(++c===copyCount)flush();
    }
  }
  flush();gl.disableVertexAttribArray(3);gl.disableVertexAttribArray(4);
  gl.vertexAttrib4f(3,0,0,0,1);gl.vertexAttrib4f(4,0,0,1,0);E._mesh=null;
}
function drawInstR(o, inst, n, base, accent, mat, opt, runs) {
  if (o && o.parts) {
    if (o.dead || !n || !inst || (!E.inst && !inst.bahrValues)) return;
    // Instance-major order matches one unsplit indexed draw, including equal-depth overlaps.
    var rr = runs || [0, n];
    for (var ri = 0; ri < rr.length; ri += 2) for (var ii = rr[ri]; ii < rr[ri] + rr[ri + 1]; ii++)
      for (var bi = 0; bi < o.parts.length; bi++) drawInstR(o.parts[bi], inst, n, base, accent, mat, opt, [ii, 1]);
    return;
  }
  if (!o || !n || !inst) return;
  var X = E.inst; if (!X && !inst.bahrValues) return;
  pick(mat);
  var gl = E.gl, loc = E.loc, c = loc.__cache || (loc.__cache = {});
  opt = opt || {};
  if (loc.uBase) {
    u3(c, gl, loc.uBase, 'b', base); u3(c, gl, loc.uAccent, 'a', accent || base);
    u1(c, gl, loc.uMat, 'm', mat || 0); u1(c, gl, loc.uSeed, 's', opt.seed || 0); u1(c, gl, loc.uAlpha, 'al', 1);
    u1(c, gl, loc.uSway, 'sw', 0); u1(c, gl, loc.uAO, 'ao', opt.ao || 0);
    u1(c, gl, loc.uKind, 'k', opt.kind || 0); u1(c, gl, loc.uFarSky, 'fs', opt.farSky || 0); u4(c, gl, loc.uPheno, 'ph', opt.pheno || ZERO4);
    u3(c, gl, loc.uRoot, 'r', ZERO3);
  }
  u4(c, gl, loc.uOff, 'o', OFF0); u1(c, gl, loc.uYaw, 'y', 0);
  // Instance streams remain on the default VAO and cannot keep a retired dynamic buffer alive through a cached mesh.
  leaveMeshVAO(); bindMesh(gl, o, loc);
  if (!X) {
    // Same program, index data, tint/lean, placement and per-instance ordering.
    // The old path dropped these objects completely. No CPU copy on ANGLE, no
    // unused instance VBO on legacy devices; tile culling is still honored.
    var vs=inst.bahrValues, span=runs||[0,n];
    if (n > 2 && o.bahrLegacySource) { bahrLegacyDraw(o,vs,span,n); return; }
    gl.disableVertexAttribArray(3); gl.disableVertexAttribArray(4);
    for(var r=0;r<span.length;r+=2) {
      var end=Math.min(n,span[r]+span[r+1])*8;
      for(var j=span[r]*8;j<end;j+=8) {
        gl.vertexAttrib4f(3,vs[j],vs[j+1],vs[j+2],vs[j+3]);
        gl.vertexAttrib4f(4,vs[j+4],vs[j+5],vs[j+6],vs[j+7]);
        gl.drawElements(gl.TRIANGLES,o.count,o.type,0);
      }
    }
    gl.vertexAttrib4f(3,0,0,0,1); gl.vertexAttrib4f(4,0,0,1,0); E._mesh=null; return;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, inst);
  gl.enableVertexAttribArray(3); X.vertexAttribDivisorANGLE(3, 1);
  gl.enableVertexAttribArray(4); X.vertexAttribDivisorANGLE(4, 1);
  if (!runs) runs = [0, n];
  for (var ri = 0; ri < runs.length; ri += 2) {   // a run of instances starts where its pointers start: no base-instance needed
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 32, runs[ri] * 32); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 32, runs[ri] * 32 + 16);
    X.drawElementsInstancedANGLE(gl.TRIANGLES, o.count, o.type, 0, runs[ri + 1]);
  }
  X.vertexAttribDivisorANGLE(3, 0); X.vertexAttribDivisorANGLE(4, 0);
  gl.disableVertexAttribArray(3); gl.disableVertexAttribArray(4);
  gl.vertexAttrib4f(3, 0, 0, 0, 1); gl.vertexAttrib4f(4, 0, 0, 1, 0);
  E._mesh = null;
};

})();


