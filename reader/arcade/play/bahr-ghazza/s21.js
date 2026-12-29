
// Bahr Ghazza: the animals of the shore, above the water. Cormorants hanging their wings out to dry on the breakwater,
// egrets and a heron at its edge, gulls on the quay lamps and along the quay, the port's cats round the fish counters
// and asleep on the net heaps, pigeon lofts on the roofs of the town, swifts racing over the roofs toward sunset, and on
// the west beach the autumn quail nets: tall poles strung with fine net along the sand, a few quail caught in it, and
// the men who check them at first light.
// Every animal is one mesh painted in bands (engine.js, mat 0, uSeed 91) and drawn instanced, only near the eye.
(function () {
'use strict';
var E = ENG, M = E.math, mix = M.mix, clamp = M.clamp, smooth = M.smooth;
var W = window.WILDLIFE = {};
var PAINT = 91, NETSEED = 92;
var HP = HISTORIC_PORT;

// ---------- mesh helpers: every vertex carries its band in uv.y ----------
function band(b, v0, k) { for (var i = v0 * 2; i < b.uv.length; i += 2) { b.uv[i] = 0.5; b.uv[i + 1] = k; } }
function put(b, mesh, k) { var v0 = b.p.length / 3; E.appendMesh(b, mesh); band(b, v0, k); }
function rotX(p, a) { var c = Math.cos(a), s = Math.sin(a); return [p[0], c * p[1] - s * p[2], s * p[1] + c * p[2]]; }
function rotY(p, a) { var c = Math.cos(a), s = Math.sin(a); return [c * p[0] + s * p[2], p[1], -s * p[0] + c * p[2]]; }
// an ellipsoid at c with radii r, pitched by px (nose up) and turned by yw
function ell(b, c, r, k, px, yw, lat, lon) {
  lat = lat || 3; lon = lon || 6; var ids = [], j, i;
  for (j = 0; j <= lat; j++) { var ph = -Math.PI / 2 + j / lat * Math.PI, ring = [];
    for (i = 0; i < lon; i++) { var th = i / lon * 6.2832, p = [Math.cos(ph) * Math.cos(th) * r[0], Math.sin(ph) * r[1], Math.cos(ph) * Math.sin(th) * r[2]];
      if (px) p = rotX(p, -px); if (yw) p = rotY(p, yw);
      ring.push(b.add([c[0] + p[0], c[1] + p[1], c[2] + p[2]], [0.5, k])); }
    ids.push(ring); }
  for (j = 0; j < lat; j++) for (i = 0; i < lon; i++) { var n = (i + 1) % lon; b.quad(ids[j][i], ids[j + 1][i], ids[j + 1][n], ids[j][n]); }
}
function limb(b, p0, p1, r0, r1, k, sides) {
  put(b, E.tube(function (t) { return [mix(p0[0], p1[0], t), mix(p0[1], p1[1], t), mix(p0[2], p1[2], t)]; }, function (t) { return mix(r0, r1, t); }, sides || 4, 1, [1, 0, 0]), k);
}
function curve(b, path, r, k, rings, sides) { put(b, E.tube(path, typeof r === 'function' ? r : function () { return r; }, sides || 4, rings || 4, [1, 0, 0]), k); }
function tri(b, a, c, d, k) { b.tri(b.add(a, [0.5, k]), b.add(c, [0.5, k]), b.add(d, [0.5, k])); }
function quad(b, a, c, d, e, k) { b.quad(b.add(a, [0.5, k]), b.add(c, [0.5, k]), b.add(d, [0.5, k]), b.add(e, [0.5, k])); }
function box(b, cx, cy, cz, sx, sy, sz, rot, k) { var v0 = b.p.length / 3; E.addRotBox(b, cx, cy, cz, sx, sy, sz, rot || 0, 0); band(b, v0, k); }
function mirror(f) { f(1); f(-1); }

// ---------- the animals, all built facing +z with their feet at the origin ----------
function gullSit() {   // a yellow-legged gull standing: white, a pale grey back, black wingtips crossed over the tail
  var b = new E.MeshBuilder();
  ell(b, [0, 0.30, 0], [0.11, 0.10, 0.21], 3, 0.12);
  ell(b, [0, 0.345, -0.05], [0.118, 0.06, 0.19], 1, 0.12);
  ell(b, [0, 0.33, -0.26], [0.055, 0.025, 0.10], 2, 0.15);
  ell(b, [0, 0.45, 0.16], [0.058, 0.058, 0.07], 3);
  limb(b, [0, 0.452, 0.215], [0, 0.44, 0.30], 0.017, 0.010, 4);
  mirror(function (s) { limb(b, [s * 0.04, 0.22, 0.0], [s * 0.045, 0, 0.02], 0.013, 0.011, 4); });
  return b.finish();
}
function pigeonSit() {   // a rock pigeon settled: blue-grey, a green-and-purple sheen on the neck, two dark bars on the wing
  var b = new E.MeshBuilder();
  ell(b, [0, 0.13, 0], [0.072, 0.07, 0.13], 0, 0.1);
  mirror(function (s) { ell(b, [s * 0.05, 0.15, -0.04], [0.03, 0.035, 0.09], 2, 0.1, 0, 2, 5); });
  ell(b, [0, 0.20, 0.08], [0.05, 0.055, 0.05], 1);
  ell(b, [0, 0.255, 0.10], [0.036, 0.036, 0.042], 0);
  limb(b, [0, 0.255, 0.135], [0, 0.248, 0.17], 0.008, 0.005, 2, 3);
  ell(b, [0, 0.11, -0.16], [0.045, 0.015, 0.08], 2, 0.2, 0, 2, 5);
  return b.finish();
}
function cormorantDry() {   // a great cormorant on a rock, holding its wings out to dry: the black heraldic cross of every harbour wall
  var b = new E.MeshBuilder();
  ell(b, [0, 0.40, 0.0], [0.13, 0.24, 0.12], 0, 0.25);
  curve(b, function (t) { return [0, 0.58 + t * 0.20, 0.06 + Math.sin(t * 2.2) * 0.07]; }, function (t) { return 0.05 - t * 0.012; }, 0, 3, 5);
  ell(b, [0, 0.80, 0.12], [0.045, 0.046, 0.07], 0);
  ell(b, [0, 0.775, 0.14], [0.042, 0.03, 0.045], 3);   // the white cheek and throat
  ell(b, [0, 0.80, 0.17], [0.022, 0.018, 0.02], 4, 0, 0, 2, 4);   // the yellow skin at the bill's base
  limb(b, [0, 0.80, 0.18], [0, 0.785, 0.29], 0.016, 0.009, 2);
  quad(b, [-0.06, 0.20, -0.06], [0.06, 0.20, -0.06], [0.07, 0.02, -0.20], [-0.07, 0.02, -0.20], 2);
  mirror(function (s) {
    // the inner wing up and out, the hand hanging down from the wrist: the held-open W
    quad(b, [s * 0.09, 0.60, 0.01], [s * 0.44, 0.70, -0.02], [s * 0.42, 0.40, -0.05], [s * 0.10, 0.36, -0.02], 0);
    quad(b, [s * 0.44, 0.70, -0.02], [s * 0.70, 0.52, -0.05], [s * 0.62, 0.30, -0.07], [s * 0.42, 0.40, -0.05], 0);
    tri(b, [s * 0.44, 0.70, -0.02], [s * 0.70, 0.52, -0.05], [s * 0.60, 0.66, -0.03], 0);   // the wrist's lifted corner
    limb(b, [s * 0.05, 0.18, 0.02], [s * 0.06, 0, 0.05], 0.022, 0.018, 2);
  });
  return b.finish();
}
function cormorantStand() {   // the same bird with its wings closed, neck up
  var b = new E.MeshBuilder();
  ell(b, [0, 0.38, 0.0], [0.12, 0.22, 0.12], 0, 0.3);
  mirror(function (s) { ell(b, [s * 0.08, 0.40, -0.05], [0.05, 0.18, 0.08], 0, 0.35, 0, 2, 5); limb(b, [s * 0.05, 0.18, 0.02], [s * 0.06, 0, 0.05], 0.022, 0.018, 2); });
  curve(b, function (t) { return [0, 0.56 + t * 0.24, 0.07 + Math.sin(t * 2.2) * 0.06]; }, function (t) { return 0.048 - t * 0.012; }, 0, 3, 5);
  ell(b, [0, 0.82, 0.12], [0.045, 0.046, 0.07], 0);
  ell(b, [0, 0.795, 0.14], [0.042, 0.03, 0.045], 3);
  limb(b, [0, 0.82, 0.18], [0, 0.80, 0.29], 0.016, 0.009, 2);
  quad(b, [-0.06, 0.20, -0.07], [0.06, 0.20, -0.07], [0.07, 0.04, -0.20], [-0.07, 0.04, -0.20], 2);
  return b.finish();
}
function egret() {   // a little egret: all white, black bill and legs, yellow feet
  var b = new E.MeshBuilder();
  ell(b, [0, 0.43, 0], [0.07, 0.075, 0.15], 3, 0.35);
  curve(b, function (t) { return [0, 0.47 + t * 0.22, 0.08 + Math.sin(t * 5.0) * 0.035 + t * 0.02]; }, function (t) { return 0.026 - t * 0.008; }, 3, 5, 5);
  ell(b, [0, 0.70, 0.11], [0.03, 0.03, 0.045], 3);
  limb(b, [0, 0.70, 0.145], [0, 0.69, 0.25], 0.011, 0.004, 2);
  mirror(function (s) { limb(b, [s * 0.025, 0.37, 0.0], [s * 0.03, 0.02, 0.02], 0.011, 0.009, 2); ell(b, [s * 0.03, 0.012, 0.04], [0.016, 0.01, 0.04], 4, 0, 0, 2, 4); });
  return b.finish();
}
function heron() {   // a grey heron hunched at the water: grey back, white neck, the black stripe and crest, a dagger of a bill
  var b = new E.MeshBuilder();
  ell(b, [0, 0.62, 0], [0.12, 0.14, 0.23], 0, 0.3);
  mirror(function (s) { ell(b, [s * 0.09, 0.67, 0.05], [0.035, 0.05, 0.06], 2, 0.3, 0, 2, 5); limb(b, [s * 0.035, 0.52, 0.0], [s * 0.04, 0, 0.03], 0.016, 0.013, 4); });
  curve(b, function (t) { return [0, 0.70 + t * 0.12, 0.13 + t * 0.06]; }, function (t) { return 0.05 - t * 0.01; }, 3, 2, 5);
  ell(b, [0, 0.85, 0.19], [0.045, 0.045, 0.06], 3);
  ell(b, [0, 0.875, 0.15], [0.03, 0.014, 0.07], 2, -0.3);   // crest
  limb(b, [0, 0.85, 0.24], [0, 0.82, 0.40], 0.018, 0.005, 4);
  ell(b, [0, 0.55, -0.20], [0.06, 0.04, 0.09], 0, 0.4, 0, 2, 5);
  return b.finish();
}
function catSit() {   // a cat sitting up, tail round its feet
  var b = new E.MeshBuilder();
  ell(b, [0, 0.09, -0.03], [0.085, 0.09, 0.10], 8);
  ell(b, [0, 0.16, 0.035], [0.058, 0.095, 0.055], 9, 0.25);
  ell(b, [0, 0.275, 0.06], [0.058, 0.052, 0.052], 8);
  ell(b, [0, 0.258, 0.102], [0.03, 0.022, 0.025], 9, 0, 0, 2, 5);
  mirror(function (s) { tri(b, [s * 0.018, 0.31, 0.065], [s * 0.052, 0.305, 0.055], [s * 0.042, 0.36, 0.06], 8);
    limb(b, [s * 0.026, 0.13, 0.06], [s * 0.026, 0, 0.075], 0.016, 0.014, 9); });
  curve(b, function (t) { var a = -1.6 + t * 2.6; return [Math.cos(a) * 0.10, 0.018, Math.sin(a) * 0.10 - 0.02]; }, 0.018, 8, 4, 4);
  return b.finish();
}
function catLoaf() {   // a cat folded up like a loaf, paws tucked, watching
  var b = new E.MeshBuilder();
  ell(b, [0, 0.085, 0], [0.09, 0.085, 0.17], 8);
  ell(b, [0, 0.05, 0.10], [0.06, 0.045, 0.06], 9);
  ell(b, [0, 0.16, 0.16], [0.058, 0.052, 0.052], 8);
  ell(b, [0, 0.145, 0.20], [0.03, 0.022, 0.025], 9, 0, 0, 2, 5);
  mirror(function (s) { tri(b, [s * 0.018, 0.195, 0.165], [s * 0.052, 0.19, 0.155], [s * 0.042, 0.245, 0.16], 8); });
  curve(b, function (t) { return [0.08 + Math.sin(t * 2) * 0.02, 0.02, -0.14 + t * 0.22]; }, 0.018, 8, 3, 4);
  return b.finish();
}
// Three existing auction cats, not three extra cats. On adjacent sides of the boxes, not in the buyers' ring.
// A pattern of port life, not three identified individuals: oral/visual observations of cats at the landing
// (AP Archive, April 2019; Los Angeles Times, May 2021). Paths, markings and gestures are interpretive.
function catStep(stride, noseDown) {
  var b=new E.MeshBuilder(), bend=noseDown? .048:0;
  ell(b,[0,.168,0],[.065,.063,.14],8,-bend);
  ell(b,[0,.163,.106],[.055,.05,.065],9,.28-bend);
  var hy=noseDown? .13:.234, hz=noseDown? .186:.16;
  ell(b,[0,hy,hz],[.047,.049,.048],8);
  ell(b,[0,hy-.012,hz+.037],[.032,.021,.029],9);
  mirror(function(s){
    tri(b,[s*.016,hy+.038,hz+.014],[s*.049,hy+.026,hz-.005],[s*.04,hy+.082,hz-.004],8);
    for(var pair=0;pair<2;pair++){
      var z=pair? .095:-.104,step=stride*s*(pair?1:-1), x=s*.04;
      var knee=[x,.073,z+step*.018+(pair?-.008:.029)], paw=[x,.014+Math.max(0,step)*.019,z+step*.046];
      limb(b,[x,.157,z],knee,.021,.014,8);limb(b,knee,paw,.014,.010,9);
      ell(b,[x,paw[1],paw[2]+.009],[.013,.012,.022],9,0,0,2,4);
    }
  });
  curve(b,function(t){return [.014*Math.sin(t*4+stride),.162+t*.14+.046*Math.sin(t*3.4)-bend*t,-.123-.117*t];},function(t){return .018-t*.009;},8,6,4);
  return b.finish();
}
var catDelay=[.60,3.25,6.7],quayCats=null,catGrey=[.5,.5,.5],catOpts={seed:PAINT};
function buildQuayCats(S,ax,az) {
  function reuse(m){return {mesh:m,d:new Float32Array(24),n:0,max:3,buf:null};}
  var pools=[reuse(S.catSit.mesh),reuse(S.catLoaf.mesh),reuse(S.catCurl.mesh),Pool(catStep(-1,false),3),Pool(catStep(1,false),3),Pool(catStep(0,true),3)];
  var locs=[[3.2,1.6,3.16,-.10],[3.8,2.6,4.46,1.44],[-3.4,2.2,-3.77,.25]];
  var cats=locs.map(function(p,i){var x=ax+p[0],z=az+p[1],wx=ax+p[2],wz=az+p[3];return {x:x,z:z,hx:x,hz:z,wx:wx,wz:wz,
    homeY:Math.max(1.7,gy(x,z)),workY:Math.max(1.7,gy(wx,wz)),yaw:[2,2.3,-2.1][i],y:0,pose:0,travel:0,stride:i*.13,phase:'home'};});
  return {ax:ax,az:az,cats:cats,pools:pools,last:-1,work:0};
}
function drawQuayCats(eye,fr,day,t) {
  var Q=quayCats;if(!Q)return;
  var rx=eye[0]-Q.ax,ry=eye[1]-2,rz=eye[2]-Q.az;
  if(rx*rx+ry*ry+rz*rz>82*82||!E.sphereIn(fr,Q.ax,2.25,Q.az+1,6.5))return;
  var dt=Q.last<0?0:Math.min(.12,Math.max(0,t-Q.last));Q.last=t;
  var dawn=day>.19&&day<.36,daySale=day>=.36&&day<.70;
  // Read only the real landed-box count, never peek/claim/change saved stock. The authored dawn scene
  // also contains other crews' fish. Even in an empty player ledger there is something for these cats to watch.
  var stock=(dawn||daySale)&&window.BAHR_LANDING&&BAHR_LANDING.count()>0;
  var occupied=dawn||!!stock;Q.work=occupied?Math.min(12,Q.work+dt):0;
  for(var i=0;i<3;i++){
    var c=Q.cats[i],inspect=!!stock&&i===0, up=occupied&&(dawn||i===0)&&Q.work>catDelay[i];
    var tx=up?c.wx:c.hx,tz=up?c.wz:c.hz,ux=tx-c.x,uz=tz-c.z,remaining=Math.hypot(ux,uz);
    var going=remaining>.012, goalYaw=c.yaw;
    if(going){
      goalYaw=Math.atan2(ux,uz);
      var err=Math.atan2(Math.sin(goalYaw-c.yaw),Math.cos(goalYaw-c.yaw));
      c.yaw+=Math.max(-dt*3.2,Math.min(dt*3.2,err));
      // Turn before moving rather than sliding sideways; count actual travelled distance for the gait.
      var step=Math.min(remaining,dt*(.39+i*.043)*Math.max(0,1-Math.abs(err)*.75));
      c.x+=ux/remaining*step;c.z+=uz/remaining*step;c.stride+=step;
      c.pose=step>.0001?(Math.floor(c.stride/.155)%2?4:3):0;c.phase=up?'approach':'return';
    } else {
      c.x=tx;c.z=tz;
      var cycle=(t+i*7.1)%19;
      // Hold a gaze, dip to smell the scale-side box, then sit back; no perpetual bob or invisible feeding.
      var sniff=up&&inspect&&cycle>=2&&cycle<5.3;
      c.pose=up?(sniff?5:(i===1?1:0)):(day<.19||day>=.70?(i===1?1:2):(i===1?1:0));
      c.phase=up?(sniff?'scent':'watch'):(c.pose===2?'sleep':'home');
      var fx=up&&i===0?Q.ax+2.1:Q.ax,fz=up&&i===0?Q.az+.28:Q.az-.75;
      goalYaw=Math.atan2(fx-c.x,fz-c.z)+(up&&!sniff&&cycle>15? .17:0);
      var w=Math.atan2(Math.sin(goalYaw-c.yaw),Math.cos(goalYaw-c.yaw));
      if(c.pose!==2)c.yaw+=Math.max(-dt*1.55,Math.min(dt*1.55,w));
    }
    var span=Math.hypot(c.wx-c.hx,c.wz-c.hz);
    c.travel=Math.min(1,Math.hypot(c.x-c.hx,c.z-c.hz)/span);
    c.y=mix(c.homeY,c.workY,c.travel);
    pushI(Q.pools[c.pose],c.x,c.y,c.z,1.6,c.yaw,20+i,1);
  }
  for(var k=0;k<Q.pools.length;k++){var p=Q.pools[k];if(!p.n)continue;
    if(!p.buf)p.buf=E.makeInst(p.d);E.fillInst(p.buf,p.d,p.n);E.drawInst(p.mesh,p.buf,p.n,catGrey,catGrey,0,catOpts);p.n=0;}
}
function catCurl() {   // asleep in a ring, nose under the tail
  var b = new E.MeshBuilder();
  curve(b, function (t) { var a = -0.3 + t * 4.6; return [Math.cos(a) * 0.09, 0.06, Math.sin(a) * 0.08]; }, function (t) { return 0.065 - Math.max(0, t - 0.7) * 0.12; }, 8, 6, 6);
  ell(b, [0.075, 0.07, 0.07], [0.05, 0.042, 0.052], 8);
  ell(b, [0.035, 0.055, 0.10], [0.025, 0.02, 0.022], 9, 0, 0, 2, 5);
  mirror(function (s) { tri(b, [0.075 + s * 0.02, 0.10, 0.06], [0.075 + s * 0.045, 0.10, 0.05], [0.08 + s * 0.035, 0.14, 0.05], 8); });
  curve(b, function (t) { var a = 3.8 + t * 2.2; return [Math.cos(a) * 0.13, 0.025, Math.sin(a) * 0.12]; }, 0.02, 8, 4, 4);
  return b.finish();
}
function quail() {   // a common quail: a round little brown bird, streaked
  var b = new E.MeshBuilder();
  ell(b, [0, 0, 0], [0.05, 0.045, 0.08], 10);
  ell(b, [0, 0.03, 0.07], [0.028, 0.028, 0.03], 10);
  limb(b, [0, 0.03, 0.095], [0, 0.026, 0.11], 0.006, 0.003, 2, 3);
  return b.finish();
}
function swift(up) {   // a swift: a dark cigar of a body on long sickle wings, the tail forked
  var b = new E.MeshBuilder();
  ell(b, [0, 0, 0], [0.024, 0.022, 0.09], 0, 0, 0, 2, 5);
  mirror(function (s) {
    var e = [s * 0.17, up * 0.6, -0.005], t = [s * 0.31, up, -0.11];
    quad(b, [s * 0.015, 0, 0.035], e, [s * 0.16, up * 0.6, -0.04], [s * 0.015, 0, -0.025], 0);
    quad(b, e, t, [s * 0.27, up * 0.9, -0.11], [s * 0.16, up * 0.6, -0.04], 0);
    tri(b, [0, 0, -0.06], [s * 0.045, 0, -0.16], [s * 0.01, 0, -0.09], 0);
  });
  return b.finish();
}
// a loft on a roof: a plank hut on legs, painted, a dark wire front, a sheet roof with a landing board on top,
// and the keeper's tall pole with a rag tied to it, waved to bring the flock round and down
function loft() {
  var b = new E.MeshBuilder(), w = 2.4, d = 1.8, h = 1.9, y0 = 0.35;
  mirror(function (s) { mirror(function (t) { box(b, s * (w / 2 - 0.05), y0 / 2, t * (d / 2 - 0.05), 0.08, y0, 0.08, 0, 0); }); });
  box(b, 0, y0 + 0.04, 0, w, 0.08, d, 0, 0);                        // floor
  box(b, 0, y0 + h / 2, -d / 2 + 0.03, w, h, 0.06, 0, 5);           // back
  mirror(function (s) { box(b, s * (w / 2 - 0.03), y0 + h / 2, 0, 0.06, h, d, 0, 5); });
  box(b, 0, y0 + h / 2, d / 2 - 0.02, w - 0.1, h - 0.1, 0.03, 0, 2);   // the wire front, dark against the paint
  box(b, 0, y0 + h - 0.06, d / 2 + 0.01, w, 0.12, 0.04, 0, 6);       // its painted frame
  box(b, 0, y0 + 0.12, d / 2 + 0.01, w, 0.12, 0.04, 0, 6);
  for (var i = -2; i <= 2; i++) box(b, i * 0.5, y0 + h / 2, d / 2 + 0.02, 0.05, h - 0.1, 0.04, 0, 6);
  box(b, 0, y0 + h + 0.05, 0.08, w + 0.3, 0.06, d + 0.5, 0, 1);      // sheet roof
  box(b, 0, y0 + h + 0.13, 0.15, w * 0.8, 0.06, 0.9, 0, 0);           // landing board on top
  box(b, w / 2 + 0.25, y0 + 0.55, d / 2 + 0.25, 0.05, 1.1, 0.05, 0, 0);   // a box step
  // the pole and its rag
  limb(b, [-w / 2 - 0.2, 0, -d / 2 - 0.1], [-w / 2 - 0.3, 6.2, -d / 2 - 0.2], 0.04, 0.025, 0, 4);
  quad(b, [-w / 2 - 0.3, 6.15, -d / 2 - 0.2], [-w / 2 - 1.0, 6.05, -d / 2 - 0.0], [-w / 2 - 0.95, 5.55, -d / 2 + 0.05], [-w / 2 - 0.29, 5.6, -d / 2 - 0.2], 7);
  return b.finish();
}
W.LOFT_TOP = 0.35 + 1.9 + 0.16;   // the landing board's top, above the roof

// ---------- where they are ----------
function gy(x, z) { return HP.groundY(x, z); }
// spots along the top edge of the breakwaters near (cx, cz): on the concrete, the sea within a couple of metres
function edgeSpots(r, cx, cz, R, n) {
  var out = [], tries = 0;
  while (out.length < n && tries++ < 4000) {
    var a = r() * 6.2832, d = Math.sqrt(r()) * R, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, y = gy(x, z);
    if (y < 1.2) continue;
    var lo = 9, dir = 0;
    for (var k = 0; k < 8; k++) { var ka = k * 0.7854, h = gy(x + Math.cos(ka) * 2.2, z + Math.sin(ka) * 2.2); if (h < lo) { lo = h; dir = ka; } }
    if (lo > 0.4) continue;
    if (out.some(function (o) { return Math.hypot(o[0] - x, o[2] - z) < 1.2; })) continue;
    out.push([x, y, z, Math.atan2(Math.cos(dir), Math.sin(dir))]);   // facing out to the water
  }
  return out;
}
function inRing(x, z, P, n) {
  var hit = false;
  for (var i = 0, j = n - 1; i < n; j = i++) { var xi = P[i * 2], zi = P[i * 2 + 1], xj = P[j * 2], zj = P[j * 2 + 1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) hit = !hit; }
  return hit;
}
// lofts: on mapped roofs near the flocks' old haunts, each well in from the parapet
function findLofts(r) {
  var want = [[-80, 335], [70, 385], [160, 320], [-170, 390], [-30, 440], [230, 410], [-120, 300], [110, 330]], out = [];
  var skip = HP.detail && HP.detail.customFootprints;
  want.forEach(function (c, wi) {
    var best = null, bd = 1e9;
    BAHR_MAP.buildings.forEach(function (e) {
      if (skip && skip.has(e[2])) return;
      var h = e[0]; if (h < 6 || h > 22) return;
      var P = e[1][0], n = e[1][2][0];
      var x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (var i = 0; i < n; i++) { x0 = Math.min(x0, P[i * 2]); x1 = Math.max(x1, P[i * 2]); z0 = Math.min(z0, P[i * 2 + 1]); z1 = Math.max(z1, P[i * 2 + 1]); }
      var mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, dd = Math.hypot(mx - c[0], mz - c[1]);
      if (dd > 70 || dd > bd || (x1 - x0) < 8 || (z1 - z0) < 8) return;
      if (out.some(function (o) { return Math.hypot(o.x - mx, o.z - mz) < 30; })) return;
      for (var t = 0; t < 30; t++) {   // a spot 2.6 m in from every edge
        var x = mix(x0, x1, 0.2 + r() * 0.6), z = mix(z0, z1, 0.2 + r() * 0.6), ok = inRing(x, z, P, n);
        for (var k = 0; ok && k < 8; k++) ok = inRing(x + Math.cos(k * 0.785) * 2.6, z + Math.sin(k * 0.785) * 2.6, P, n);
        if (ok) { best = { x:x, z:z, y:HP.elevation(P[1]) - 0.12 + h, yaw:Math.atan2(P[2] - P[0], P[3] - P[1]) + (r() < 0.5 ? 0 : Math.PI / 2), id:wi }; bd = dd; break; }
      }
    });
    if (best) out.push(best);
  });
  return out;
}

// a group of static instances of one mesh, sorted so each place is one run, and drawn only where near
function Static(mesh) { return { mesh:E.upload(mesh), list:[] }; }
function addTo(S, place, x, y, z, s, yaw, id, tint) { S.list.push([place, x, y, z, s, yaw, id, tint == null ? 1 : tint]); }
function seal(S) {
  S.list.sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
  var d = new Float32Array(Math.max(1, S.list.length) * 8), runs = [], cur = null;
  S.list.forEach(function (q, i) { var o = i * 8; d[o] = q[1]; d[o + 1] = q[2]; d[o + 2] = q[3]; d[o + 3] = q[4]; d[o + 4] = q[5]; d[o + 5] = q[6]; d[o + 6] = q[7]; d[o + 7] = 0;
    if (!cur || cur.k !== q[0]) { cur = { k:q[0], s:i, n:0, b:[1e9, 1e9, 1e9, -1e9, -1e9, -1e9], c:[0, 0, 0] }; runs.push(cur); }
    cur.n++; for (var a = 0; a < 3; a++) { cur.b[a] = Math.min(cur.b[a], q[a + 1] - 4); cur.b[a + 3] = Math.max(cur.b[a + 3], q[a + 1] + (a === 1 ? 7 : 4)); } });
  runs.forEach(function (t) { t.c = [(t.b[0] + t.b[3]) / 2, (t.b[1] + t.b[4]) / 2, (t.b[2] + t.b[5]) / 2]; t.r = Math.hypot(t.b[3] - t.b[0], t.b[5] - t.b[2]) / 2; });
  S.n = S.list.length; S.buf = E.makeInst(d); S.runs = runs; S.near = [];
}
function drawStatic(S, eye, R, base, acc) {
  if (!S.n) return;
  var near = S.near; near.length = 0;
  for (var i = 0; i < S.runs.length; i++) { var t = S.runs[i]; if (Math.hypot(t.c[0] - eye[0], t.c[2] - eye[2]) - t.r < R) near.push(t); }
  if (near.length) E.drawInstTiles(S.mesh, S.buf, near, S.n, base, acc, 0, { seed:PAINT });
}
// a pool refilled every frame
function Pool(mesh, max) { return { mesh:E.upload(mesh), d:new Float32Array(max * 8), n:0, max:max, buf:null }; }
function pushI(P, x, y, z, s, yaw, id, tint) { if (P.n >= P.max) return; var o = P.n++ * 8, d = P.d; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = s; d[o + 4] = yaw; d[o + 5] = id; d[o + 6] = tint; d[o + 7] = 0; }
function flush(P, base, acc) { if (!P.n) return; if (!P.buf) P.buf = E.makeInst(P.d); E.fillInst(P.buf, P.d, P.n); E.drawInst(P.mesh, P.buf, P.n, base, acc, 0, { seed:PAINT }); P.n = 0; }
W.Pool = Pool; W.pushI = pushI; W.flush = flush; W.paint = { ell:ell, limb:limb, curve:curve, tri:tri, quad:quad, box:box, put:put, mirror:mirror };

// ---------- the quail nets on the west beach ----------
// From late August into October common quail come in low off the sea from Europe, tired, at night and at dawn. Along
// the Gaza Strip's beaches men string long lines of fine net on tall poles across their path and check them at first
// light (Al Jazeera, 2011 and 2021; Islamic University of Gaza study of the coastal mist and trammel nets).
function quailNets(r) {
  var rig = new E.MeshBuilder(), net = new E.MeshBuilder(), birds = [], poles = [], lines = [[-640, -470, 6.5], [-628, -486, 13.5]];
  lines.forEach(function (L, li) {
    var span = 7.5, prev = null;
    for (var x = L[0]; x <= L[1] + 0.01; x += span) {
      var z = HP.beach(x) - L[2], y = gy(x, z), ht = 4.1 + r() * 0.5, lean = (r() - 0.5) * 0.12;
      var top = [x + lean, y + ht, z + lean * 0.5];
      limb(rig, [x, y - 0.3, z], top, 0.045, 0.035, 0, 4);
      if (x === L[0] || x + span > L[1]) {   // the end poles held by guy lines to stakes in the sand
        var sx = x + (x === L[0] ? -3.2 : 3.2); limb(rig, top, [sx, gy(sx, z), z], 0.008, 0.008, 2, 3);
        box(rig, sx, gy(sx, z) + 0.15, z, 0.06, 0.4, 0.06, 0, 0); }
      if (prev) {   // the net between this pole and the last, sagging, shelf strings across it
        var v0 = net.p.length / 3, cols = 6, rows = 4, ids = [];
        for (var i = 0; i <= cols; i++) { var u = i / cols, sag = Math.sin(u * Math.PI) * 0.35, px = mix(prev[0], top[0], u), pz = mix(prev[2], top[2], u) + Math.sin(u * Math.PI) * 0.25 * (li ? -1 : 1);
          var yb = mix(gy(prev[0], prev[2]), gy(top[0], top[2]), u) + 0.35, yt = mix(prev[1], top[1], u) - 0.12 - sag, col = [];
          for (var j = 0; j <= rows; j++) { var v = j / rows; col.push(net.add([px, mix(yb, yt, v), pz + Math.sin(v * 9 + u * 3) * 0.06], [u * span, mix(0, yt - yb, v)])); }
          ids.push(col); }
        for (i = 0; i < cols; i++) for (var j2 = 0; j2 < rows; j2++) net.quad(ids[i][j2], ids[i + 1][j2], ids[i + 1][j2 + 1], ids[i][j2 + 1]);
        // the top line, a cord a little heavier than the mesh
        limb(rig, prev, top, 0.01, 0.01, 2, 3);
        // the odd quail hanging in the pockets
        var nq = r() < 0.55 ? 1 + Math.floor(r() * 2) : 0;
        for (var q = 0; q < nq; q++) { var u2 = 0.15 + r() * 0.7, sh = Math.floor(r() * 4) + 1;
          birds.push([mix(prev[0], top[0], u2), mix(gy(prev[0], prev[2]), gy(top[0], top[2]), u2) + 0.35 + sh * 0.62 - 0.08, mix(prev[2], top[2], u2) + Math.sin(u2 * Math.PI) * 0.25 * (li ? -1 : 1) + 0.06, r() * 6.28]); }
      }
      prev = top; poles.push([x, y, z]);
    }
  });
  // the men's shelter behind the nets: poles and a tarp, a bench, and the cage for the birds
  var hx = -560, hz = HP.beach(hx) + 2, hy = gy(hx, hz);
  mirror(function (s) { mirror(function (t) { limb(rig, [hx + s * 1.6, hy - 0.2, hz + t * 1.3], [hx + s * 1.6, hy + (t > 0 ? 2.3 : 2.0), hz + t * 1.3], 0.04, 0.035, 0, 4); }); });
  quad(rig, [hx - 1.8, hy + 2.0, hz - 1.5], [hx + 1.8, hy + 2.0, hz - 1.5], [hx + 1.8, hy + 2.35, hz + 1.5], [hx - 1.8, hy + 2.35, hz + 1.5], 1);
  quad(rig, [hx - 1.8, hy + 2.0, hz - 1.5], [hx + 1.8, hy + 2.0, hz - 1.5], [hx + 1.7, hy + 0.9, hz - 1.6], [hx - 1.7, hy + 0.9, hz - 1.6], 1);   // the tarp hangs down the sea side
  box(rig, hx, hy + 0.4, hz + 0.6, 2.4, 0.08, 0.45, 0, 0);
  mirror(function (s) { box(rig, hx + s * 1.0, hy + 0.2, hz + 0.6, 0.08, 0.4, 0.4, 0, 0); });
  box(rig, hx + 2.6, hy + 0.3, hz + 0.2, 0.9, 0.6, 0.55, 0, 2);   // the wire cage
  box(rig, hx + 2.6, hy + 0.62, hz + 0.2, 1.0, 0.05, 0.65, 0, 0);
  return { rig:E.upload(rig.finish()), net:E.upload(net.finish()), birds:birds, hut:[hx, hy, hz], c:[-555, 2, HP.beach(-555) - 8] };
}

W.build = function () {
  var r = M.rng(4417);
  var S = W.S = { gull:Static(gullSit()), pigeon:Static(pigeonSit()), dry:Static(cormorantDry()), corm:Static(cormorantStand()), egret:Static(egret()), heron:Static(heron()),
    catSit:Static(catSit()), catLoaf:Static(catLoaf()), catCurl:Static(catCurl()), quail:Static(quail()), loft:Static(loft()) };
  // the breakwater ends and the middle of the long arm
  [['green', 214, -140, 22], ['red', 262, -326, 26], ['mid', -60, -296, 40], ['west', -250, -240, 30]].forEach(function (g, gi) {
    var sp = edgeSpots(r, g[1], g[2], g[3], 16), k = 0;
    function next() { return sp[k++ % Math.max(1, sp.length)]; }
    if (!sp.length) return;
    var nd = gi < 2 ? 4 : 2, ns = gi < 2 ? 2 : 1;
    for (var i = 0; i < nd; i++) { var p = next(); addTo(S.dry, g[0], p[0], p[1], p[2], 1.25, p[3] + Math.PI + (r() - 0.5) * 0.6, i, 1); }   // drying with their backs to the sea, facing the sun
    for (i = 0; i < ns; i++) { p = next(); addTo(S.corm, g[0], p[0], p[1], p[2], 1.25, p[3] + (r() - 0.5) * 1.2, i, 1); }
    for (i = 0; i < 4; i++) { p = next(); addTo(S.gull, g[0], p[0], p[1], p[2], 1.3, r() * 6.28, i, 0.95 + r() * 0.1); }
    if (gi === 2 || gi === 3) { p = next(); addTo(S.heron, g[0], p[0], p[1], p[2], 1.25, p[3] + (r() - 0.5) * 0.5, 0, 1); }
    for (i = 0; i < (gi === 0 ? 1 : 2); i++) { p = next(); addTo(S.egret, g[0], p[0], p[1], p[2], 1.3, p[3] + (r() - 0.5) * 0.8, i, 1); }
  });
  // the fishing jetty off the west quay: a heron on the end of it, waiting on the fishermen
  addTo(S.heron, 'jetty', -143.5, Math.max(1.0, gy(-143.5, -284)), -284, 1.25, Math.PI + 0.3, 1, 1);
  addTo(S.egret, 'jetty', -141.6, Math.max(1.0, gy(-141.6, -279)), -279, 1.3, Math.PI - 0.6, 3, 1);
  // gulls on the quay lamps, heads into the breeze, and along the quay's edge by the boats
  for (var lx = -34; lx <= 186; lx += 20) { var lz = HARBOUR.quayEdge(lx) + 1.0, lg = Math.max(1.0, HARBOUR.groundY(lx, lz));
    if (r() < 0.6) addTo(S.gull, 'quay', lx, lg + 6.92, lz - 1.1, 1.3, Math.PI * 0.85 + (r() - 0.5) * 0.4, lx, 1);
    if (r() < 0.35) addTo(S.gull, 'quay', lx, lg + 6.99, lz - 0.3, 1.3, Math.PI * 1.1 + (r() - 0.5) * 0.6, lx + 1, 1); }
  for (var q = 0; q < 14; q++) { var qx = -30 + r() * 210, qz = HARBOUR.quayEdge(qx) + 0.5 + r() * 1.5;
    addTo(S.gull, 'quay', qx, Math.max(1.0, HARBOUR.groundY(qx, qz)), qz, 1.3, Math.PI + (r() - 0.5) * 1.4, q, 0.95 + r() * 0.1); }
  // the port's cats: round the fish counters, at the auction, on the net heaps, by the boats
  var MZ = HP.marketZ, QY = 1.7;
  // out on the open paving in front of the crate stacks, where the boxes are carried past
  [[27.0, MZ - 10.2, 'sit', 2.6], [28.1, MZ - 10.9, 'loaf', 3.3], [30.4, MZ - 9.6, 'sit', 3.6], [33.6, MZ - 11.4, 'curl', 0.4], [35.2, MZ - 10.1, 'sit', 2.9], [38.5, MZ - 10.6, 'loaf', 2.4],
   [31.8, MZ - 12.0, 'sit', -2.6]].forEach(function (c, i) { addTo(S[c[2] === 'sit' ? 'catSit' : c[2] === 'loaf' ? 'catLoaf' : 'catCurl'], 'market', c[0], Math.max(QY, gy(c[0], c[1])), c[1], 1.6, c[3], 10 + i, 1); });
  if (CROWD.AUC) quayCats=buildQuayCats(S,CROWD.AUC[0],CROWD.AUC[1]);
  (HARBOUR.NETS || []).forEach(function (n, i) { if (i % 3 || Math.abs(n[0] - 40) > 160) return;
    addTo(S.catCurl, 'market', n[0] + 0.1, 1.68 + n[2] * 0.9 * 0.56, MZ + n[1] + 0.1, 1.5, r() * 6.28, 30 + i, 1); });
  for (var cq = 0; cq < 6; cq++) { var cx = -20 + cq * 32 + r() * 10, cz = HARBOUR.quayEdge(cx) + 1.4 + r() * 2;
    addTo(S[cq % 2 ? 'catLoaf' : 'catSit'], 'quay', cx, Math.max(1.0, HARBOUR.groundY(cx, cz)), cz, 1.6, Math.PI + (r() - 0.5) * 2, 40 + cq, 1); }
  // the quail nets and their catch
  W.qn = quailNets(r);
  W.qn.birds.forEach(function (b, i) { addTo(S.quail, 'nets', b[0], b[1], b[2], 1.35, b[3], i, 1); });
  // egrets along the wet sand below the nets
  for (var e = 0; e < 4; e++) { var ex = -660 + e * 45 + r() * 15, ez = HP.beach(ex); while (gy(ex, ez) > 0.05 && ez > HP.beach(ex) - 60) ez -= 0.5;
    addTo(S.egret, 'nets', ex, Math.max(0, gy(ex, ez + 1)), ez + 1, 1.3, Math.PI + (r() - 0.5) * 1.5, 10 + e, 1); }
  // the lofts, each its own colours, pigeons on the board of the ones whose flock is home
  W.lofts = findLofts(r);
  W.lofts.forEach(function (L, i) { addTo(S.loft, 'loft' + i, L.x, L.y, L.z, 1, L.yaw, 3 + i * 7, 1);
    L.perch = function (j) { var a = (j % 7) / 6 - 0.5, row = Math.floor(j / 7) % 2, lx = a * 1.7, lz = 0.15 + (row - 0.5) * 0.5, c = Math.cos(L.yaw), s = Math.sin(L.yaw);
      return [L.x + c * lx + s * lz, L.y + W.LOFT_TOP, L.z - s * lx + c * lz]; };
    for (var j = 0; j < 3 + (i % 3); j++) { var pp = L.perch(j + 9); addTo(S.pigeon, 'loft' + i, pp[0], pp[1], pp[2], 1.3, L.yaw + (r() - 0.5) * 2, j, 0.8 + r() * 0.5); }   // the ones that stay home
  });
  for (var k in S) seal(S[k]);
  // swifts: parties over the roofs, loose and fast
  W.swifts = []; [[60, 300], [-100, 330], [200, 330], [10, 430], [-220, 380]].forEach(function (c, fi) {
    for (var i = 0; i < 12; i++) W.swifts.push({ cx:c[0], cz:c[1], R:26 + r() * 22, w:(0.55 + r() * 0.3) * (r() < 0.5 ? -1 : 1), ph:r() * 6.28, h:r() * 8, f:fi, e:r() * 6.28 }); });
  W.SW = [Pool(swift(0.05), 64), Pool(swift(-0.035), 64)];
  // the men at the nets: two at first light working along them, one by the shelter later on
  var rr = M.rng(812); W.men = [0, 1, 2].map(function () { var w = PEOPLE.outfit(rr, 1); w.kind = 1; return w; });
  return W;
};

W.draw = function (eye, FR, night, dx, t, meshes) {
  var S = W.S; if (!S) return;
  var dark = night > 0.8;
  if (!dark) {
    drawStatic(S.gull, eye, 170, [0.95, 0.95, 0.94], [0.66, 0.69, 0.73]);
    drawStatic(S.dry, eye, 220, [0.10, 0.10, 0.09], [0.1, 0.1, 0.1]);
    drawStatic(S.corm, eye, 200, [0.10, 0.10, 0.09], [0.1, 0.1, 0.1]);
    drawStatic(S.egret, eye, 160, [0.95, 0.95, 0.93], [0.95, 0.95, 0.93]);
    drawStatic(S.heron, eye, 180, [0.55, 0.57, 0.60], [0.55, 0.57, 0.60]);
  }
  drawQuayCats(eye, FR, dx, t);
  drawStatic(S.catSit, eye, 80, [0.5, 0.5, 0.5], [0.5, 0.5, 0.5]);
  drawStatic(S.catLoaf, eye, 80, [0.5, 0.5, 0.5], [0.5, 0.5, 0.5]);
  drawStatic(S.catCurl, eye, 80, [0.5, 0.5, 0.5], [0.5, 0.5, 0.5]);
  drawStatic(S.loft, eye, 320, [0.44, 0.33, 0.22], [0.55, 0.57, 0.58]);
  drawStatic(S.pigeon, eye, 140, [0.45, 0.48, 0.55], [0.32, 0.46, 0.40]);
  // the quail nets
  var Q = W.qn, qd = Math.hypot(Q.c[0] - eye[0], Q.c[2] - eye[2]);
  if (qd < 380 && E.sphereIn(FR, Q.c[0], 3, Q.c[2], 110)) {
    E.draw(Q.rig, [0.50, 0.40, 0.28], [0.20, 0.42, 0.66], 0, { seed:PAINT });
    E.draw(Q.net, [0.05, 0.05, 0.055], [0.05, 0.05, 0.055], 0, { seed:NETSEED });
    drawStatic(S.quail, eye, 90, [0.56, 0.42, 0.25], [0.56, 0.42, 0.25]);
    if (qd < 220 && meshes) {
      var h = Q.hut;
      if (dx > 0.17 && dx < 0.36) {   // first light: walking the lines, freeing the birds into a cloth bag
        var u = ((dx - 0.17) / 0.19), mx = mix(-636, -478, u), mz = HP.beach(mx) - 9.2;
        PEOPLE.drawPerson(meshes, W.men[0], [mx, gy(mx, mz), mz, 1], 0, Math.sin(t * 1.3) > 0 ? 'reach' : 'reach2', null);
        var mx2 = mix(-470, -600, u * 0.9), mz2 = HP.beach(mx2) - 16.2;
        PEOPLE.drawPerson(meshes, W.men[1], [mx2, gy(mx2, mz2), mz2, 1], -Math.PI * 0.5, 'hold', Math.sin(t * 3) > 0 ? 'walkA' : 'walkB');
      }
      if (night < 0.6) PEOPLE.drawPerson(meshes, W.men[2], [h[0] - 0.3, h[1], h[2] + 0.2, 1], Math.PI, 'rest', null);
    }
  }
  // swifts: high and scattered by day, down over the roofs in screaming parties toward sunset
  if (dark || dx < 0.24 || dx > 0.8) return;
  var eve = smooth((dx - 0.62) / 0.1) * (1 - smooth((dx - 0.77) / 0.03)), P0 = W.SW[0], P1 = W.SW[1];
  W.swifts.forEach(function (s, i) {
    if (eve < 0.3 && i % 3) return;
    var a = t * s.w + s.ph, wob = Math.sin(t * 1.7 + s.e) * 0.35, R = s.R * (1 + 0.3 * Math.sin(t * 0.37 + s.e));
    var x = s.cx + Math.cos(a) * R + Math.sin(t * 0.9 + s.e) * 6, z = s.cz + Math.sin(a + wob) * R * 0.7;
    var y = mix(70, 26, eve) + s.h + Math.sin(t * 2.3 + s.e) * 2.5;
    if (Math.hypot(x - eye[0], z - eye[2]) > 200 || !E.sphereIn(FR, x, y, z, 1)) return;
    var sg = s.w > 0 ? 1 : -1, yaw = Math.atan2(-Math.sin(a) * sg, Math.cos(a) * sg * 0.7) + wob * 0.5;
    pushI(Math.sin(t * 23 + s.e * 5) > 0.2 ? P0 : P1, x, y, z, 2.2, yaw, i, 1);
  });
  flush(P0, [0.13, 0.12, 0.12], [0.13, 0.12, 0.12]); flush(P1, [0.13, 0.12, 0.12], [0.13, 0.12, 0.12]);
};
})();

