
// Bahr Ghazza: people, borrowed whole from Zaytouna (life.js v168): women in the thobe with tatreez and a
// headscarf, men in a robe and keffiyeh, girls in small thobes, all drawn from seeded palettes.
(function () {
'use strict';
var M = ENG.math, clamp = M.clamp, rng = M.rng, mix = M.mix;
var orb = ENG.createOrb, tube = ENG.tube, box = ENG.addRotBox, combine = ENG.combineMeshes;

function up(m) { return ENG.upload(m); }
function cyl(x, y0, y1, z, r, sides) { return tube(function (s) { return [x, y0 + (y1 - y0) * s, z]; }, function () { return r; }, sides || 10, 1, [1,0,0]); }
function rod(a, b, r, sides) { return tube(function (s) { return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s]; }, function () { return r; }, sides || 5, 1); }
function disk(cx, cy, cz, r, w) { return tube(function (s) { return [cx + (s - 0.5) * w, cy, cz]; }, function () { return r; }, 14, 1, [0,1,0]); }

// ---------- people ----------
// Women and girls wear the thobe: black, indigo or white linen, with tatreez on the chest panel, down the
// side panels and round the hem, mostly in red with a second colour worked in. Men wear a long robe with a
// sash, and the keffiyeh with a black agal. Everyone is drawn from these palettes, so no two look alike.
var SKIN = [[0.93,0.78,0.64],[0.84,0.64,0.48],[0.72,0.52,0.36],[0.58,0.40,0.27],[0.44,0.30,0.20],[0.33,0.22,0.15]];
var DRESS = [[0.07,0.07,0.09],[0.08,0.08,0.10],[0.11,0.13,0.28],[0.86,0.83,0.75],[0.07,0.07,0.09],[0.30,0.08,0.10]];
var THREAD = [[0.72,0.06,0.12],[0.78,0.12,0.10],[0.70,0.06,0.12],[0.52,0.07,0.28]];
var ACCENT = [[0.92,0.54,0.12],[0.14,0.42,0.24],[0.90,0.76,0.22],[0.18,0.26,0.62],[0.06,0.06,0.08]];
var ROBE = [[0.88,0.85,0.78],[0.42,0.36,0.28],[0.14,0.16,0.24],[0.56,0.50,0.40],[0.80,0.78,0.72]];
var SASH = [[0.62,0.12,0.12],[0.80,0.62,0.22],[0.20,0.30,0.22],[0.10,0.10,0.12]];
var SCARF = [[0.95,0.93,0.88],[0.95,0.93,0.88],[0.08,0.08,0.10],[0.92,0.90,0.86]];
var KEFF = [[[0.95,0.94,0.90],[0.08,0.08,0.09]],[[0.95,0.94,0.90],[0.62,0.08,0.10]]];
// colours for one person, from a seeded random
// on Mount Lebanon: men in shirwal with a sash and a felt labbadeh or a red tarboush; women in long plain dresses with a white mandil
var LB_DRESS = [[0.10,0.10,0.12],[0.18,0.20,0.32],[0.26,0.16,0.12],[0.16,0.24,0.18],[0.34,0.12,0.14]];
var LB_SHIRWAL = [[0.08,0.08,0.10],[0.12,0.14,0.24],[0.22,0.18,0.14]];
var LB_CAP = [[0.88,0.84,0.74],[0.52,0.42,0.30],[0.62,0.08,0.10]];
function dressUp(r, kind) {
  var o = { kind:kind, skin:SKIN[Math.floor(r() * SKIN.length)] };
  if (window.REGION === 'lb') {
    o.lb = true;
    if (kind === 1) { o.thobe = LB_SHIRWAL[Math.floor(r() * LB_SHIRWAL.length)]; o.stitch = SASH[Math.floor(r() * SASH.length)]; o.cover = LB_CAP[Math.floor(r() * LB_CAP.length)]; o.acc = o.stitch; }
    else { o.thobe = LB_DRESS[Math.floor(r() * LB_DRESS.length)]; o.stitch = SASH[Math.floor(r() * SASH.length)]; o.acc = o.stitch; o.cover = [0.95,0.94,0.90]; }
    return o;
  }
  if (kind === 1) { o.thobe = ROBE[Math.floor(r() * ROBE.length)]; o.stitch = SASH[Math.floor(r() * SASH.length)]; var kf = KEFF[r() < 0.7 ? 0 : 1]; o.cover = kf[0]; o.net = kf[1]; o.acc = o.stitch; }
  else { o.thobe = DRESS[Math.floor(r() * DRESS.length)]; o.stitch = THREAD[Math.floor(r() * THREAD.length)]; o.acc = ACCENT[Math.floor(r() * ACCENT.length)]; o.cover = SCARF[Math.floor(r() * SCARF.length)];
    if (o.thobe[0] > 0.5 && o.acc[0] > 0.5) o.acc = [0.06,0.06,0.08]; }   // white linen: red with black
  return o;
}
// People are built from a profile (height, half-width, half-depth), so they have shoulders, a waist and a
// skirt that is wider than it is deep, instead of being round posts. Arms and feet are separate little meshes
// made once per pose (walking, reaching, holding, kneeling, sitting), and a person is animated by swapping poses.
var HAIR = [[0.07,0.05,0.04],[0.11,0.07,0.05],[0.20,0.12,0.07],[0.05,0.04,0.04]];
function outfit(r, kind) {
  var seed,one=true,o=dressUp(function(){var n=r();if(one){seed=(n*4294967296)>>>0;one=false;}return n;},kind);
  if(!o.lb)o.everyday=everyday(seed,kind);
  o.hair = HAIR[Math.floor(r() * HAIR.length)];
  o.beard = kind === 1 && r() < 0.3;
  return o;
}
var KW = [[0.04,0.27,0.25],[0.30,0.245,0.215],[0.62,0.20,0.165],[0.90,0.165,0.125],[1.08,0.185,0.135],[1.22,0.205,0.125],[1.31,0.19,0.10],[1.37,0.075,0.065],[1.42,0.06,0.058]];
var KM = [[0.04,0.215,0.19],[0.45,0.20,0.16],[0.88,0.19,0.135],[1.10,0.21,0.14],[1.24,0.235,0.13],[1.32,0.21,0.105],[1.38,0.08,0.07],[1.42,0.065,0.06]];
function keysAt(K, t) {
  var f = clamp(t, 0, 1) * (K.length - 1), i = Math.min(K.length - 2, Math.floor(f)), u = f - i, a = K[i], b = K[i + 1];
  return [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)];
}
function atY(K, y) {
  for (var i = 0; i < K.length - 1; i++) if (y <= K[i + 1][0]) { var u = clamp((y - K[i][0]) / ((K[i + 1][0] - K[i][0]) || 1), 0, 1); return [mix(K[i][1], K[i + 1][1], u), mix(K[i][2], K[i + 1][2], u)]; }
  return [K[K.length - 1][1], K[K.length - 1][2]];
}
// radius of an ellipse (half-width rx, half-depth rz) at angle a round the body, 0 = front
function ell(rx, rz, a) { var s = Math.sin(a) / rx, c = Math.cos(a) / rz; return 1 / Math.sqrt(s * s + c * c); }
function torso(K, k, sides) {
  return ENG.trunkTube(function (t) { return [0, keysAt(K, t)[0] * k, 0]; }, function (t, a) { var q = keysAt(K, t); return ell(q[1], q[2], a + Math.PI / 2) * k; }, sides, K.length - 1, [1, 0, 0]);
}
function band(K, k, y0, y1, pad, sides) {
  return ENG.trunkTube(function (t) { return [0, mix(y0, y1, t) * k, 0]; }, function (t, a) { var w = atY(K, mix(y0, y1, t)); return (ell(w[0], w[1], a + Math.PI / 2) + pad) * k; }, sides, 1, [1, 0, 0]);
}
// an embroidered panel that sits just proud of the dress: angles a0..a1 round the body (0 = front), heights y0..y1
function panel(K, k, a0, a1, y0, y1, cell, nA, nY) {
  var b = new ENG.MeshBuilder(), ids = [], am = (a0 + a1) / 2, wm = atY(K, (y0 + y1) / 2), rm = ell(wm[0], wm[1], am) * k;
  for (var j = 0; j <= nY; j++) {
    ids[j] = [];
    var y = y0 + (y1 - y0) * j / nY, w = atY(K, y);
    for (var i = 0; i <= nA; i++) { var a = a0 + (a1 - a0) * i / nA, r = (ell(w[0], w[1], a) + 0.007) * k; ids[j][i] = b.add([Math.sin(a) * r, y * k, Math.cos(a) * r], [(a - am) * rm / cell, (y - y0) * k / cell]); }
  }
  for (j = 0; j < nY; j++) for (i = 0; i < nA; i++) b.quad(ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], ids[j + 1][i]);
  return b.finish();
}
// arm poses: for each side, where the elbow and the hand are (x is distance out from the middle)
var REST = [[0.26,1.02,0.02],[0.25,0.80,0.07]], FWD = [[0.25,1.03,0.10],[0.23,0.84,0.25]], BACK = [[0.25,1.03,-0.07],[0.24,0.83,-0.15]];
var UP1 = [[0.22,1.16,0.20],[0.13,1.30,0.40]], UP2 = [[0.22,1.10,0.20],[0.14,1.14,0.42]], LAP = [[0.25,1.00,0.10],[0.09,0.91,0.22]];
var POSE = {
  rest:{ L:REST, R:REST }, walkA:{ L:FWD, R:BACK }, walkB:{ L:BACK, R:FWD },
  reach:{ L:UP1, R:UP2 }, reach2:{ L:UP2, R:UP1 },
  kite:{ L:[[0.25,1.02,0.14],[0.20,0.89,0.30]], R:[[0.23,1.09,0.25],[0.14,1.24,0.46]] },
  hold:{ L:[[0.24,1.06,0.10],[0.045,1.13,0.18]], R:[[0.24,1.08,0.10],[0.045,1.20,0.19]] },
  down:{ L:[[0.23,0.98,0.20],[0.14,0.56,0.40]], R:[[0.23,1.00,0.18],[0.13,0.66,0.36]] },
  lap:{ L:LAP, R:LAP },
  cane:{ L:LAP, R:[[0.27,1.00,0.14],[0.30,1.00,0.30]] },
  wave:{ L:REST, R:[[0.30,1.20,0.06],[0.36,1.50,0.12]] },
  carry:{ L:REST, R:[[0.31,1.40,0.04],[0.17,1.71,0.02]] },
  link:{ L:[[0.31,1.04,0.02],[0.345,0.86,0.03]], R:[[0.31,1.04,0.02],[0.345,0.86,0.03]] },
  caneWave:{ L:[[0.30,1.20,0.06],[0.36,1.50,0.12]], R:[[0.27,1.00,0.14],[0.30,1.00,0.30]] }
};
var NAMES = [[['Layla','ليلى'],['Mariam','مريم'],['Hanan','حنان'],['Salma','سلمى'],['Rania','رانيا']],
             [['Yousef','يوسف'],['Khalil','خليل'],['Omar','عمر'],['Ibrahim','إبراهيم'],['Samir','سمير']],
             [['Noor','نور'],['Dalia','داليا'],['Jana','جنى']]];
if (window.REGION === 'lb') NAMES = [[['Zainab','زينب'],['Fatima','فاطمة'],['Zahra','زهراء'],['Batoul','بتول'],['Maryam','مريم']],
             [['Ali','علي'],['Hussein','حسين'],['Abbas','عباس'],['Hassan','حسن'],['Jawad','جواد']],
             [['Rokaya','رقية'],['Nour','نور'],['Lynn','لين']]];
function armMesh(sd, EH, k, r0, r1, wing) {
  var S0 = [sd * 0.195 * k, 1.275 * k, 0], e = [sd * EH[0][0] * k, EH[0][1] * k, EH[0][2] * k], h = [sd * EH[1][0] * k, EH[1][1] * k, EH[1][2] * k];
  var c = [mix(e[0], h[0], 0.85), mix(e[1], h[1], 0.85), mix(e[2], h[2], 0.85)];
  // pull the curve out to the elbow, so the arm bends there
  var q = [e[0] * 2 - (S0[0] + c[0]) / 2, e[1] * 2 - (S0[1] + c[1]) / 2, e[2] * 2 - (S0[2] + c[2]) / 2];
  return { sleeve:tube(function (t) { var u = 1 - t; return [u * u * S0[0] + 2 * t * u * q[0] + t * t * c[0], u * u * S0[1] + 2 * t * u * q[1] + t * t * c[1], u * u * S0[2] + 2 * t * u * q[2] + t * t * c[2]]; },
    function (t) { return mix(r0, r1, t) * k * (1 + wing * t * t); }, 6, 4), hand:orb(h, 0.046 * k, 1) };
}
function personMesh(kind) {
  // kind 0: woman in a thobe and headscarf; 1: man in a robe and keffiyeh; 2: girl in a small thobe
  var k = kind >= 2 ? 0.72 : 1, man = kind === 1 || kind === 3, boy = kind === 3, K = man ? KM : KW, cover = [], emb = { chest:null, side:null, hem:null }, sash = null, agal = null;
  var body = up(torso(K, k, man ? 12 : 14));
  if (man) sash = up(band(K, k, 0.80, 0.91, 0.012, 12));
  else {
    var cell = 0.021 * k;
    emb.chest = up(panel(K, k, -0.62, 0.62, 0.94, 1.24, cell, 8, 3));
    emb.side = up(combine([panel(K, k, 1.20, 1.66, 0.12, 0.88, cell, 3, 6), panel(K, k, -1.66, -1.20, 0.12, 0.88, cell, 3, 6)]));
    emb.hem = up(panel(K, k, 0, Math.PI * 2, 0.05, 0.17, cell, 24, 1));
  }
  // arms and hands, once per pose
  var arms = {};
  for (var name in POSE) {
    var L = armMesh(-1, POSE[name].L, k, man ? 0.066 : 0.062, man ? 0.050 : 0.058, man ? 0 : 0.35), R = armMesh(1, POSE[name].R, k, man ? 0.066 : 0.062, man ? 0.050 : 0.058, man ? 0 : 0.35);
    arms[name] = { sleeve:up(combine([L.sleeve, R.sleeve])), hands:up(combine([L.hand, R.hand])) };
  }
  // shoes showing under the hem: standing, and the two halves of a step
  var hz = K[0][2];
  function shoes(zl, zr) { return up(combine([orb([-0.085 * k, 0.045 * k, zl * k], 0.062 * k, 0.62), orb([0.085 * k, 0.045 * k, zr * k], 0.062 * k, 0.62)])); }
  var feet = { stand:shoes(hz - 0.055, hz - 0.055), A:shoes(hz + 0.035, hz - 0.20), B:shoes(hz - 0.20, hz + 0.035) };
  // head, with a nose so a face has a front
  var head = up(combine([orb([0, 1.52 * k, 0], 0.15 * k, 1.12), orb([0, 1.495 * k, 0.142 * k], 0.027 * k, 1.15)]));
  var hair, beard = null;
  if (boy) {
    // a boy: short hair, bare head
    hair = up(orb([0, 1.60 * k, 0.03 * k], 0.13 * k, 0.6));
    cover.push(orb([0, 1.60 * k, -0.02 * k], 0.162 * k, 0.74));
  } else if (man) {
    // a moustache; some wear a beard as well
    hair = up(combine([orb([-0.035 * k, 1.462 * k, 0.132 * k], 0.036 * k, 0.5), orb([0.035 * k, 1.462 * k, 0.132 * k], 0.036 * k, 0.5)]));
    beard = up(orb([0, 1.395 * k, 0.078 * k], 0.074 * k, 1.0));
    // keffiyeh over the head and down the back and shoulders, held by the black agal
    cover.push(orb([0, 1.60 * k, -0.01], 0.168 * k, 0.72));
    cover.push(tube(function (s) { return [0, (1.60 - s * 0.42) * k, -0.05 - s * 0.07]; }, function (s) { return (0.16 + 0.07 * s) * k; }, 9, 3));
    agal = up(combine([tube(function (s) { var a = s * Math.PI * 2; return [Math.sin(a) * 0.150 * k, 1.665 * k, Math.cos(a) * 0.150 * k - 0.01]; }, function () { return 0.018 * k; }, 5, 14, [0,1,0]),
                       tube(function (s) { var a = s * Math.PI * 2; return [Math.sin(a) * 0.147 * k, 1.635 * k, Math.cos(a) * 0.147 * k - 0.01]; }, function () { return 0.016 * k; }, 5, 14, [0,1,0])]));
  } else {
    // hair showing at the forehead under the shawl; girls wear two braids down the front
    var hm = [orb([0, 1.615 * k, 0.02 * k], 0.135 * k, 0.6)];
    if (kind === 2) hm.push(rod([-0.115 * k, 1.50 * k, 0.03 * k], [-0.135 * k, 1.12 * k, 0.10 * k], 0.028 * k, 5), rod([0.115 * k, 1.50 * k, 0.03 * k], [0.135 * k, 1.12 * k, 0.10 * k], 0.028 * k, 5));
    hair = up(combine(hm));
    // a long shawl over the head, falling behind to the waist
    cover.push(orb([0, 1.58 * k, -0.07], 0.168 * k, 1.12));
    cover.push(tube(function (s) { return [0, (1.50 - s * 0.46) * k, -0.06 - s * 0.05]; }, function (s) { return (0.165 + 0.035 * s) * k; }, 10, 3));
  }
  // a felt cap or tarboush, for the mountain
  var cap = man ? up(tube(function (s) { return [0, (1.60 + s * 0.17) * k, -0.005]; }, function (s) { return (0.150 - 0.025 * s) * k; }, 10, 1)) : null;
  // women on the mountain: a sash at the waist
  var wsash = !man ? up(band(K, k, 0.80, 0.89, 0.012, 14)) : null;
  // sitting on a chair: the body from the hips up, the lap out over the seat and the robe falling from the knees to the
  // floor, the shoes in front; drawn 0.33 m down, so the hips come to a chair's seat and the shoes to the ground
  var Ks = [[0.78].concat(atY(K, 0.78))].concat(K.filter(function (q) { return q[0] > 0.78; })), sb = new ENG.MeshBuilder(), hw = (man ? 0.40 : 0.44) * k;
  box(sb, 0, 0.79 * k, 0.15 * k, hw, 0.17 * k, 0.56 * k, 0, 1);   // the lap
  box(sb, 0, 0.565 * k, 0.39 * k, hw * 0.92, 0.47 * k, 0.15 * k, 0, 1);   // the robe from the knees down
  var seat = { body:up(combine([torso(Ks, k, man ? 12 : 14), sb.finish()])), feet:up(combine([orb([-0.085 * k, 0.37 * k, 0.47 * k], 0.062 * k, 0.62), orb([0.085 * k, 0.37 * k, 0.47 * k], 0.062 * k, 0.62)])) };
  // a man with no headcloth: cropped hair, as the boys have
  var crop = man && !boy ? up(orb([0, 1.60 * k, -0.02 * k], 0.162 * k, 0.74)) : null;
  return { body:body, head:head, hair:hair, beard:beard, cover:up(combine(cover)), emb:emb, sash:sash, agal:agal, cap:cap, wsash:wsash, arms:arms, feet:feet, seat:seat, crop:crop };
}
// Contemporary coastal characters. Palettes are art direction, not demographic proportions.
var DWtop=[[.16,.36,.42],[.42,.51,.56],[.71,.60,.43],[.38,.30,.40],[.30,.39,.27],[.76,.74,.66],[.60,.30,.23],[.23,.28,.38],[.67,.50,.51],[.34,.52,.55],[.24,.23,.26]],DWleg=[[.13,.19,.27],[.20,.27,.31],[.24,.25,.25],[.31,.29,.25],[.25,.30,.24],[.18,.16,.21]],DWtrim=[[.83,.76,.61],[.26,.41,.43],[.42,.27,.30],[.60,.52,.38],[.74,.71,.66],[.43,.47,.55]],DWwrap=[[.71,.63,.54],[.38,.45,.41],[.33,.23,.29],[.30,.35,.43],[.72,.62,.67],[.18,.20,.23],[.82,.79,.70]],DWkid=[[.76,.36,.25],[.30,.57,.59],[.75,.58,.25],[.42,.42,.63],[.65,.42,.55],[.30,.47,.70],[.74,.72,.61]];
function dwPick(r,a){return a[Math.floor(r()*a.length)];}
function everyday(seed,kind,role){
 var r=rng((seed^0xb0e718f1)>>>0), child=kind>=2, style=dwPick(r,child?['tee','jersey','pullover','jacket','tee']:['tee','pullover','jacket','overshirt','tunic','workshirt','tee','jacket']);
 var head=dwPick(r,child?['crop','waves','ponytail','crop','cap']:(kind===0?['hijab','ponytail','hijab','waves','bun','hijab','crop']:['crop','waves','crop','cap','crop','cap']));
 if(role==='deck'||role==='work')style=dwPick(r,['workshirt','overshirt','pullover','jacket']);
 if(role==='swim'||role==='wade')style='jersey';
 if(role==='swim'){head='crop';style='wetsuit';}
 return {style:style,head:head,top:role==='swim'?[.10,.13,.15]:dwPick(r,child?DWkid:DWtop),pants:role==='swim'?[.09,.11,.13]:dwPick(r,DWleg),detail:role==='swim'?[.17,.30,.30]:dwPick(r,DWtrim),cover:dwPick(r,DWwrap),shoes:dwPick(r,DWleg),role:role||'',kind:kind,seed:seed};
}
function dwGet(w){var d=w.everyday;if(d.kind!==w.kind||d.role!==(w.contextWear||''))d=w.everyday=everyday(d.seed,w.kind,w.contextWear||'');return d;}
var dwMeshes={};
function dwShort(s){return s==='tee'||s==='jersey';}
function dwKit(kind){
 if(dwMeshes[kind])return dwMeshes[kind];
 var k=kind>=2?0.72:1,wide=kind===1||kind===3?1:.94,raw={},tops={},farTops={},trims={},arms={},bottoms={},shoes={},hair={};
 function ellip(x,y,z,rx,ry,rz){var m=orb([0,0,0],1,1),p=m.positions,n=m.normals;
  for(var j=0;j<p.length;j+=3){p[j]=(x+p[j]*rx)*k;p[j+1]=(y+p[j+1]*ry)*k;p[j+2]=(z+p[j+2]*rz)*k;var a=n[j]/rx,b=n[j+1]/ry,c=n[j+2]/rz,s=1/(Math.sqrt(a*a+b*b+c*c)||1);n[j]=a*s;n[j+1]=b*s;n[j+2]=c*s;}return m;}
 function seg(a,b,r0,r1){return tube(function(t){return [mix(a[0],b[0],t)*k,mix(a[1],b[1],t)*k,mix(a[2],b[2],t)*k];},function(t){return mix(r0,r1,t)*k;},7,1);}
 function profile(s,seat){
 var hem=s==='tunic'?(seat?0.78:0.56):s==='overshirt'?0.765:s==='jacket'?0.86:s==='pullover'?0.81:0.825;
 var flare=s==='tunic'?0.222:s==='overshirt'?0.203:s==='jacket'?0.177:0.181,thick=s==='jacket'||s==='pullover'?0.013:0;
 return [[hem,flare*wide,.141+thick],[hem+.044,(flare-.003)*wide,.14+thick],[Math.max(hem+.08,.95),.179*wide,.13+thick],[1.13,.203*wide,.14+thick],[1.255,(.221+thick)*wide,.127+thick],[1.309,.193*wide,.109+thick],[1.345,.089,.077]];
 }
 function upper(s,seat){var key=s+(seat?'s':'a');if(!raw[key])raw[key]=torso(profile(s,seat),k,12);return raw[key];}
 function armSet(pose,short){
 var P=POSE[pose],akey=pose+(short?'s':'l');if(arms[akey])return arms[akey];
 var cloth=[],skin=[ellip(0,1.52,0,.147,.163,.143),ellip(0,1.497,.140,.024,.028,.026),seg([0,1.33,0],[0,1.44,0],.069,.064)];
 [-1,1].forEach(function(sd){var f=sd<0?P.L:P.R,S=[sd*.199*wide,1.255,0],E=[sd*f[0][0],f[0][1],f[0][2]],H=[sd*f[1][0],f[1][1],f[1][2]],E2=E.map(function(v,i){return mix(S[i],v,.72);}),wrist=E.map(function(v,i){return mix(v,H[i],.89);});
 if(short){cloth.push(seg(S,E2,.080,.065));skin.push(seg(E2,E,.050,.048),seg(E,wrist,.048,.035));}
 else cloth.push(seg(S,E,.078,.060),seg(E,wrist,.061,.048));
 skin.push(ellip(H[0],H[1],H[2],.045,.051,.041));});
 var all=combine(cloth);return arms[akey]={sleeve:up(all),skin:up(combine(skin)),clothRaw:pose==='rest'?all:null};
 }
 function top(s,seat,far){var key=s+(seat?'s':'a'),target=far?farTops:tops;if(!target[key])target[key]=up(far?combine([upper(s,seat),armSet('rest',dwShort(s)).clothRaw]):upper(s,seat));return target[key];}
 function trim(s,seat){
 var key=s+(seat?'s':'a');if(trims[key])return trims[key];var P=profile(s,seat),m=[],pt=function(a,b,lo,hi){return panel(P,k,a,b,lo,hi,.08,6,3);};
 if(s==='jacket'){m.push(pt(-.35,.35,.87,1.327),pt(-1.27,-.88,.96,1.01),pt(.88,1.27,.96,1.01));}
 else if(s==='overshirt'){m.push(pt(-.45,.45,.785,1.33),pt(-.97,-.56,1.12,1.205));}
 else if(s==='pullover'){m.push(ellip(0,1.29,-.097,.170,.099,.10),band(P,k,P[0][0]+.01,P[0][0]+.045,.002,12));}
 else if(s==='workshirt'){m.push(pt(.32,.83,1.10,1.20),pt(-.83,-.32,1.10,1.20),pt(-.035,.035,.85,1.32));}
 else if(s==='jersey'){m.push(pt(-1.28,1.28,1.15,1.193),pt(-1.28,1.28,1.20,1.214));}
 else if(s==='tunic'){m.push(pt(-.08,.08,1.16,1.33),pt(.68,1.1,P[0][0]+.14,P[0][0]+.17));}
 else m.push(band(P,k,1.320,1.343,.003,12));
 return trims[key]=up(combine(m));
 }
 function lower(frame,shorts){
 var key=frame+(shorts?'short':'');if(bottoms[key])return bottoms[key];var m=[],f=[],sit=frame==='seat';
 [-1,1].forEach(function(sd){var step=sd*(frame==='walkA'?0.135:frame==='walkB'?-.135:0),x=sd*.10;
 var hip=[x,.88,0],knee=sit?[sd*.117,.782,.38]:[sd*.107,.47,.025+step*.50],ankle=sit?[sd*.122,.397,.40]:[sd*.107,.097,step],shoe=[ankle[0],ankle[1]-.046,ankle[2]+.045];
 if(shorts){var hem=hip.map(function(v,i){return mix(v,knee[i],.86);});m.push(seg(hip,hem,.095,.090));f.push(seg(hem,knee,.069,.065),seg(knee,ankle,.065,.041));}
 else m.push(seg(hip,knee,.095,.079),seg(knee,ankle,.079,.062));
 f.push(ellip(shoe[0],shoe[1],shoe[2],.076,.05,.128));
 });m.push(ellip(0,.843,0,.184,.122,.128));
 shoes[key]=up(combine(f));return bottoms[key]=up(combine(m));}
 function head(s){
 if(hair[s])return hair[s];var m=[ellip(0,1.60,-.015,.155,.096,.156)];
 if(s==='waves'){m.push(ellip(-.065,1.636,-.005,.105,.085,.126),ellip(.072,1.623,-.024,.10,.084,.127),ellip(0,1.557,-.108,.132,.105,.066));}
 if(s==='ponytail'){m.push(ellip(0,1.575,-.135,.106,.093,.084),ellip(0,1.46,-.175,.060,.142,.057));}
 if(s==='bun'){m.push(ellip(0,1.56,-.117,.121,.108,.069),ellip(.013,1.56,-.181,.078,.076,.072));}
 if(s==='cap'){m=[ellip(0,1.624,-.012,.161,.084,.157),ellip(0,1.603,.13,.144,.018,.117)];}
 if(s==='hijab'){
 // The close crown and open U-shaped lower wrap leave the wearer's face clear.
 m=[ellip(0,1.619,-.018,.16,.097,.157),ellip(0,1.495,-.10,.154,.160,.09),
 ellip(-.12,1.49,-.022,.048,.136,.103),ellip(.12,1.49,-.022,.048,.136,.103),
 ellip(0,1.355,-.004,.134,.069,.114),seg([-.059,1.355,.064],[-.116,1.216,.119],.046,.034)];}
 return hair[s]=up(combine(m));}
 return dwMeshes[kind]={top:top,trim:trim,arms:armSet,lower:lower,shoes:shoes,head:head};
}
function drawEveryday(p,w,off,o,pose,feet){
 var D=dwGet(w),K=dwKit(w.kind),s=D.style,sit=feet==='seat',f=sit?'seat':feet==='walkA'||feet==='walkB'?feet:pose==='walkA'||pose==='walkB'?pose:'stand',far=EYE&&((off[0]-EYE[0])*(off[0]-EYE[0])+(off[1]-EYE[1])*(off[1]-EYE[1])+(off[2]-EYE[2])*(off[2]-EYE[2])>FAR2);
 function paint(mesh,c){ENG.draw(mesh,c,c,0,o);}
 var shorts=D.role==='wade'&&w.kind!==0;paint(K.lower(f,shorts),D.pants);paint(K.top(s,sit,far),D.top);
 if(far)paint(p.head,w.skin);else{var a=K.arms(pose,dwShort(s));paint(a.sleeve,D.top);paint(a.skin,w.skin);paint(K.trim(s,sit),D.detail);paint(K.shoes[f+(shorts?'short':'')],shorts?w.skin:D.shoes);}
 paint(K.head(D.head),D.head==='hijab'||D.head==='cap'?D.cover:w.hair);
 if(!far&&w.kind===1&&w.beard&&p.beard)paint(p.beard,w.hair);
}

// draw one person in their colours, in a pose
var SHOE = [0.20,0.13,0.09], SHOE2 = [0.30,0.20,0.14];
var EYE = null, FAR2 = 70 * 70, SEEN = null;
function drawPerson(people, w, off, yaw, pose, feet) {
  if (SEEN && !SEEN(off)) return;   // off screen
  var p = people[w.kind], o = { ao:4, off:off, yaw:yaw }, lite = M.mixVec(w.thobe, [1,1,1], 0.10);
  if (!p.arms[pose]) pose = 'rest';
  if(w.everyday && !w.ceremonial && !w.lb){drawEveryday(p,w,off,o,pose,feet);return;}
  var sit = feet === 'seat' && p.seat, fp = feet || pose, A = p.arms[pose], F = sit ? p.seat.feet : fp === 'walkA' ? p.feet.A : fp === 'walkB' ? p.feet.B : (pose === 'down' || pose === 'lap' || pose === 'cane' || pose === 'caneWave') ? null : p.feet.stand;
  ENG.draw(sit ? p.seat.body : p.body, w.thobe, lite, 0, o);
  ENG.draw(A.sleeve, w.thobe, lite, 0, o);
  if (EYE && (off[0] - EYE[0]) * (off[0] - EYE[0]) + (off[1] - EYE[1]) * (off[1] - EYE[1]) + (off[2] - EYE[2]) * (off[2] - EYE[2]) > FAR2) {
    // far away a person is a few pixels: body, head and headcloth are enough
    ENG.draw(p.head, w.skin, w.skin, 0, o);
    if (w.bare && p.crop) ENG.draw(p.crop, w.hair, w.hair, 0, o); else if (w.kind === 1 && w.lb) ENG.draw(p.cap, w.cover, w.cover, 0, o); else if (w.kind === 1) ENG.draw(p.cover, w.cover, w.net, 12, { ao:4, off:off, yaw:yaw, kind:3 }); else ENG.draw(p.cover, w.cover, w.cover, 0, o);
    return;
  }
  if (w.lb) {
    if (p.sash) ENG.draw(p.sash, w.stitch, M.mixVec(w.stitch, [1,1,1], 0.2), 0, o);
    if (p.wsash) ENG.draw(p.wsash, w.stitch, M.mixVec(w.stitch, [1,1,1], 0.2), 0, o);
  } else {
    if (p.emb.chest) {
      ENG.draw(p.emb.chest, w.stitch, w.acc, 12, { ao:4, off:off, yaw:yaw, kind:0 });
      if (!sit) { ENG.draw(p.emb.side, w.stitch, w.acc, 12, { ao:4, off:off, yaw:yaw, kind:1 });
        ENG.draw(p.emb.hem, w.stitch, w.acc, 12, { ao:4, off:off, yaw:yaw, kind:2 }); }
    }
    if (p.sash) ENG.draw(p.sash, w.stitch, M.mixVec(w.stitch, [1,1,1], 0.2), 0, o);
  }
  ENG.draw(p.head, w.skin, w.skin, 0, o);
  ENG.draw(A.hands, w.skin, w.skin, 0, o);
  var hc = w.hair || HAIR[0];
  ENG.draw(p.hair, hc, M.mixVec(hc, [1,1,1], 0.12), 0, o);
  if (w.beard && p.beard) ENG.draw(p.beard, hc, M.mixVec(hc, [1,1,1], 0.12), 0, o);
  if (F) ENG.draw(F, SHOE, SHOE2, 0, o);
  if (w.bare && p.crop) ENG.draw(p.crop, w.hair, M.mixVec(w.hair, [1,1,1], 0.12), 0, o);
  else if (w.kind === 1 && w.lb) ENG.draw(p.cap, w.cover, M.mixVec(w.cover, [1,1,1], 0.1), 0, o);
  else if (w.kind === 1) { ENG.draw(p.cover, w.cover, w.net, 12, { ao:4, off:off, yaw:yaw, kind:3 }); ENG.draw(p.agal, [0.05,0.05,0.06], [0.12,0.12,0.13], 0, o); }
  else ENG.draw(p.cover, w.cover, M.mixVec(w.cover, [1,1,1], 0.1), 0, o);
}

// a person tipped over (a swimmer): every part drawn with a pitch about the feet
function drawPitched(people, w, off, yaw, pose, pitch) {
  var d = ENG.draw;
  ENG.draw = function (m, b, a, mat, opt) { opt = opt || {}; var o2 = {}; for (var k in opt) o2[k] = opt[k]; o2.pheno = [0, 0, pitch, 1]; return d(m, b, a, mat || 0, o2); };
  try { drawPerson(people, w, off, yaw, pose, 'stand'); } finally { ENG.draw = d; }
}
window.PEOPLE = { drawPitched:drawPitched, personMesh:personMesh, outfit:outfit, drawPerson:drawPerson, POSE:POSE, NAMES:NAMES,
  setEye:function (e, seen) { EYE = e; SEEN = seen || null; } };
})();

