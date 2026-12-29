
// Life on the hillside: the cousins who walk the terraces and pick, black goats on the slopes,
// the donkey and cart, the olive press, water in the well and runnels, and the wild growth
// that comes back when the garden is let go: flowers in the grass, capers in the walls, vines over them, bees.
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
  var o = dressUp(r, kind);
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
  return { body:body, head:head, hair:hair, beard:beard, cover:up(combine(cover)), emb:emb, sash:sash, agal:agal, cap:cap, wsash:wsash, arms:arms, feet:feet };
}
// draw one person in their colours, in a pose
var SHOE = [0.20,0.13,0.09], SHOE2 = [0.30,0.20,0.14];
var EYE = null, FAR2 = 70 * 70, SEEN = null;
function drawPerson(people, w, off, yaw, pose, feet) {
  if (SEEN && !SEEN(off)) return;   // off screen
  var p = people[w.kind], o = { off:off, yaw:yaw }, lite = M.mixVec(w.thobe, [1,1,1], 0.10);
  if (!p.arms[pose]) pose = 'rest';
  var fp = feet || pose, A = p.arms[pose], F = fp === 'walkA' ? p.feet.A : fp === 'walkB' ? p.feet.B : (pose === 'down' || pose === 'lap' || pose === 'cane' || pose === 'caneWave') ? null : p.feet.stand;
  ENG.draw(p.body, w.thobe, lite, 0, o);
  ENG.draw(A.sleeve, w.thobe, lite, 0, o);
  if (EYE && (off[0] - EYE[0]) * (off[0] - EYE[0]) + (off[1] - EYE[1]) * (off[1] - EYE[1]) + (off[2] - EYE[2]) * (off[2] - EYE[2]) > FAR2) {
    // far away a person is a few pixels: body, head and headcloth are enough
    ENG.draw(p.head, w.skin, w.skin, 0, o);
    if (w.kind === 1 && w.lb) ENG.draw(p.cap, w.cover, w.cover, 0, o); else if (w.kind === 1) ENG.draw(p.cover, w.cover, w.net, 12, { off:off, yaw:yaw, kind:3 }); else ENG.draw(p.cover, w.cover, w.cover, 0, o);
    return;
  }
  if (w.lb) {
    if (p.sash) ENG.draw(p.sash, w.stitch, M.mixVec(w.stitch, [1,1,1], 0.2), 0, o);
    if (p.wsash) ENG.draw(p.wsash, w.stitch, M.mixVec(w.stitch, [1,1,1], 0.2), 0, o);
  } else {
    if (p.emb.chest) {
      ENG.draw(p.emb.chest, w.stitch, w.acc, 12, { off:off, yaw:yaw, kind:0 });
      ENG.draw(p.emb.side, w.stitch, w.acc, 12, { off:off, yaw:yaw, kind:1 });
      ENG.draw(p.emb.hem, w.stitch, w.acc, 12, { off:off, yaw:yaw, kind:2 });
    }
    if (p.sash) ENG.draw(p.sash, w.stitch, M.mixVec(w.stitch, [1,1,1], 0.2), 0, o);
  }
  ENG.draw(p.head, w.skin, w.skin, 0, o);
  ENG.draw(A.hands, w.skin, w.skin, 0, o);
  var hc = w.hair || HAIR[0];
  ENG.draw(p.hair, hc, M.mixVec(hc, [1,1,1], 0.12), 0, o);
  if (w.beard && p.beard) ENG.draw(p.beard, hc, M.mixVec(hc, [1,1,1], 0.12), 0, o);
  if (F) ENG.draw(F, SHOE, SHOE2, 0, o);
  if (w.kind === 1 && w.lb) ENG.draw(p.cap, w.cover, M.mixVec(w.cover, [1,1,1], 0.1), 0, o);
  else if (w.kind === 1) { ENG.draw(p.cover, w.cover, w.net, 12, { off:off, yaw:yaw, kind:3 }); ENG.draw(p.agal, [0.05,0.05,0.06], [0.12,0.12,0.13], 0, o); }
  else ENG.draw(p.cover, w.cover, M.mixVec(w.cover, [1,1,1], 0.1), 0, o);
}

// ---------- animals ----------
function goatMesh() {
  var body = [orb([0,0.62,0.18], 0.30, 0.95), orb([0,0.64,-0.20], 0.32, 0.92), orb([0,0.70,0], 0.30, 0.9)];
  [[-0.14,0.30],[0.14,0.30],[-0.14,-0.30],[0.14,-0.30]].forEach(function (l) { body.push(rod([l[0],0.02,l[1]], [l[0],0.52,l[1]], 0.045, 4)); });
  body.push(rod([0,0.78,-0.48], [0,0.92,-0.56], 0.035, 4));
  var head = [orb([0,0.10,0.10], 0.13, 1.05), orb([0,0.04,0.25], 0.085, 0.9), rod([0,0.02,0.0], [0,-0.12,-0.04], 0.07, 5)];
  head.push(rod([-0.11,0.10,0.06], [-0.24,0.0,0.02], 0.03, 4), rod([0.11,0.10,0.06], [0.24,0.0,0.02], 0.03, 4));
  var horn = [tube(function (s) { return [-0.06 - s * 0.04, 0.20 + Math.sin(s * 1.6) * 0.14, 0.06 - s * 0.20]; }, function (s) { return 0.028 * (1 - s * 0.7); }, 4, 4),
              tube(function (s) { return [0.06 + s * 0.04, 0.20 + Math.sin(s * 1.6) * 0.14, 0.06 - s * 0.20]; }, function (s) { return 0.028 * (1 - s * 0.7); }, 4, 4)];
  return { body:up(combine(body)), head:up(combine(head)), horn:up(combine(horn)), bell:up(orb([0,0.40,0.36], 0.05, 1.2)) };
}
function donkeyMesh() {
  var body = [orb([0,0.98,0.30], 0.38, 0.95), orb([0,0.98,-0.30], 0.40, 0.95), orb([0,1.02,0], 0.38, 0.9)];
  [[-0.18,0.38],[0.18,0.38],[-0.18,-0.40],[0.18,-0.40]].forEach(function (l) { body.push(rod([l[0],0.02,l[1]], [l[0],0.82,l[1]], 0.06, 5)); });
  body.push(rod([0,1.10,0.50], [0,1.40,0.78], 0.15, 6));
  body.push(rod([0,1.02,-0.66], [0,0.70,-0.78], 0.04, 4));
  var head = [orb([0,1.46,0.92], 0.16, 1.1), orb([0,1.36,1.10], 0.12, 0.95), rod([-0.07,1.56,0.86], [-0.13,1.86,0.80], 0.045, 4), rod([0.07,1.56,0.86], [0.13,1.86,0.80], 0.045, 4)];
  var muzzle = [orb([0,1.33,1.18], 0.09, 0.9), orb([0,0.96,0.42], 0.20, 0.6)];
  return { body:up(combine(body.concat(head))), pale:up(combine(muzzle)) };
}
function cartMesh() {
  var wood = new ENG.MeshBuilder();
  box(wood, 0, 0.72, 0, 1.3, 0.10, 1.6, 0, 1);
  box(wood, -0.62, 0.92, 0, 0.06, 0.34, 1.6, 0, 2); box(wood, 0.62, 0.92, 0, 0.06, 0.34, 1.6, 0, 3);
  box(wood, 0, 0.92, -0.78, 1.26, 0.34, 0.06, 0, 4);
  box(wood, -0.40, 0.80, 1.45, 0.06, 0.06, 1.5, 0, 5); box(wood, 0.40, 0.80, 1.45, 0.06, 0.06, 1.5, 0, 6);
  var wheels = [disk(-0.74, 0.46, 0, 0.44, 0.08), disk(0.74, 0.46, 0, 0.44, 0.08), rod([-0.8,0.46,0], [0.8,0.46,0], 0.04, 5)];
  return { wood:up(wood.finish()), wheels:up(combine(wheels)) };
}
function jarMesh() { return up(combine([orb([0,0.24,0], 0.20, 1.25), tube(function (s) { return [0, 0.44 + s * 0.10, 0]; }, function () { return 0.075; }, 8, 1)])); }

// ---------- bees and their hives ----------
// The old Levantine hive: a long clay pipe, laid on its side, stacked with others in a mud-plastered wall under a shade.
var HIVE = [19.6, 0, 14.6];
function hiveMeshes() {
  var pipe = tube(function (s) { return [0, 0, -0.55 + s * 1.1]; }, function (s) { return 0.25 * (1 + 0.06 * Math.sin(s * Math.PI)); }, 12, 4, [0,1,0]);
  var face = new ENG.MeshBuilder(), c = face.add([0, 0, 0.56], [0.5, 0.5]), ring = [];
  for (var i = 0; i <= 12; i++) { var a = i / 12 * Math.PI * 2; ring.push(face.add([Math.cos(a) * 0.255, Math.sin(a) * 0.255, 0.555], [0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5])); }
  for (i = 0; i < 12; i++) face.tri(c, ring[i + 1], ring[i]);
  var hole = orb([0, -0.13, 0.555], 0.045, 0.7);
  var wood = new ENG.MeshBuilder();
  [[-1.75,-0.95],[1.75,-0.95],[-1.75,0.95],[1.75,0.95]].forEach(function (p, k) { box(wood, p[0], 1.3, p[1], 0.09, 2.6, 0.09, 0, k); });
  box(wood, 0, 2.62, 0, 3.9, 0.07, 0.12, 0, 9);
  var roof = new ENG.MeshBuilder(); box(roof, 0, 2.7, 0, 4.1, 0.12, 2.4, 0, 3);
  // the mud the pipes are bedded in, stepped like the stack
  var mud = new ENG.MeshBuilder(); [5,4,3,2].forEach(function (n, r) { box(mud, 0, 0.57 + r * 0.46, -0.13, n * 0.54 + 0.12, 0.5, 0.84, 0, 20 + r); });
  var bed = new ENG.MeshBuilder(); box(bed, 0, 0.16, 0, 3.4, 0.32, 1.3, 0, 4);
  var shelf = new ENG.MeshBuilder(); box(shelf, 2.35, 0.5, 0.15, 0.7, 0.06, 0.6, 0, 5); box(shelf, 2.35, 0.25, 0.15, 0.5, 0.5, 0.5, 0, 6);
  return { pipe:up(pipe), face:up(face.finish()), hole:up(hole), wood:up(wood.finish()), roof:up(roof.finish()), bed:up(bed.finish()), shelf:up(shelf.finish()), mud:up(mud.finish()) };
}
// a honeybee, about the size of a thumb-tip here so it reads from a few steps away: head, thorax, a striped abdomen, two pairs of wings
function beeMeshes() {
  var gold = [orb([0, 0, -0.38], 0.32, 0.9), orb([0, 0.02, 0.02], 0.26, 1.0)];
  var dark = [orb([0, 0.0, 0.30], 0.19, 0.95)];
  [-0.28, -0.46, -0.62].forEach(function (z, k) { dark.push(tube(function (s) { return [0, 0, z - 0.04 + s * 0.08]; }, function () { return 0.322 - k * 0.05 - (k === 2 ? 0.06 : 0); }, 10, 1, [0,1,0])); });
  dark.push(orb([0, 0, -0.74], 0.07, 1));
  function wings(up_) {
    var w = [];
    [-1, 1].forEach(function (sd) {
      w.push(tube(function (s) { return [sd * (0.08 + s * 0.62), 0.24 + s * up_, -0.08 - s * 0.16]; }, function (s) { return 0.17 * Math.sin(Math.PI * (0.08 + s * 0.84)); }, 6, 3, [0,1,0]));
    });
    return up(combine(w));
  }
  return { gold:up(combine(gold)), dark:up(combine(dark)), wUp:wings(0.34), wDown:wings(-0.10) };
}

// ---------- the press ----------
function pressMesh() {
  var stone = [], wood = new ENG.MeshBuilder();
  stone.push(tube(function (s) { return [0, s * 0.62, 0]; }, function (s) { return 1.25 + (s > 0.85 ? 0.08 : 0); }, 18, 2));
  stone.push(tube(function (s) { return [0, 0.62 + s * 0.04, 0]; }, function () { return 1.05; }, 18, 1));
  box(wood, 0, 1.25, 0, 0.16, 1.4, 0.16, 0, 0);
  var mill = up(disk(0.55, 1.18, 0, 0.52, 0.32));
  box(wood, 0.55, 1.18, 0, 2.6, 0.08, 0.08, 0, 1);
  return { base:up(combine(stone)), mill:mill, wood:up(wood.finish()) };
}

window.LIFE = function (api) {
  var S = api.SCENE, L = {}, STX = S.stairX;
  var R = rng(4242);
  var people = [personMesh(0), personMesh(1), personMesh(2), personMesh(3)];
  var goat = goatMesh(), donkey = donkeyMesh(), cart = cartMesh(), jar = jarMesh(), press = pressMesh();
  var disc = api.disc, spark = api.spark;
  var PRESS = [-9.6, 0, 13.0], WELL = [15.5, 0, 9.5], DOOR = [-15.6, 0, 10.7];

  // ---------- Jiddo and Teta ----------
  // The grandparents sit in the shade of the old olive through the day, backs to its trunk, looking out
  // over the valley, with a pot of tea between them. They go in at night, and make room for the harvest.
  var WHITE = [0.86,0.85,0.82];
  var jiddo = outfit(rng(611), 1), teta = outfit(rng(612), 0);
  jiddo.hair = WHITE; jiddo.beard = true; teta.hair = [0.70,0.69,0.67];
  var seat = up(orb([0, 0.06, 0], 0.36, 0.40)), cane = up(rod([0.30, 0.56, 0.44], [0.30, 1.03, 0.30], 0.016, 5));
  jiddo.name = 'Jiddo'; jiddo.ar = 'جدّو'; jiddo.elder = true; teta.name = 'Teta'; teta.ar = 'تيتا'; teta.elder = true;
  var elderSeen = [], elderAt = null, DAYX = 0.4;
  function drawElders(st, t) {
    elderSeen.length = 0; elderAt = null;
    if (harvest.on || (api.night && api.night() > 0.5)) return;
    var pi = -1; for (var q in st.plants) if (st.plants[q].old) { pi = +q; break; }
    if (pi < 0) return;
    var P = S.plots[pi], z = Math.min(P.z + 1.5, S.frontZ(P.t, P.x) - 0.55), y = P.y;
    if (api.hide && api.hide([P.x, y, z])) return;
    elderAt = { x:P.x, y:y, z:z, t:P.t };
    [[-0.52, jiddo, 0.10, 'cane', 'caneWave'], [0.50, teta, -0.14, 'lap', 'wave']].forEach(function (e) {
      var x = P.x + e[0], w = e[1];
      ENG.draw(seat, [0.50,0.46,0.39], [0.62,0.57,0.48], 3, { off:[x, y, z - 0.24, 1] });
      drawPerson(people, w, [x, y - 0.55, z, 1], e[2], (w.waveUntil || 0) > t ? e[4] : e[3]);
      if (e[3] === 'cane') ENG.draw(cane, [0.36,0.26,0.16], [0.48,0.36,0.24], 10, { off:[x, y - 0.55, z, 1], yaw:e[2] });
      elderSeen.push({ x:x, y:y + 0.9, z:z, who:w });
    });
    ENG.draw(jar, [0.62,0.46,0.20], [0.86,0.70,0.36], 7, { off:[P.x, y, z + 0.34, 0.34] });
    var gl = ENG.gl;
    gl.depthMask(false);
    ENG.draw(disc, [0.10,0.07,0.05], [0.1,0.07,0.05], 8, { off:[P.x, y + 0.04, z, 1.05], alpha:0.26 });
    gl.depthMask(true);
  }
  // everyone who can be greeted, what they are doing, and the family for the journal
  function doing(w) {
    if (w.elder) return w === jiddo ? 'resting under his olive' : 'watching the valley';
    if (wed.on && w.wedSpot) return wed.kind === 'feast' ? (LBR ? (w === wed.all[0] ? 'stirring the hrisseh' : 'waiting for a bowl of hrisseh') : (w === wed.all[0] ? 'turning the green wheat on the fire' : 'waiting for the freekeh')) : w === wed.a || w === wed.b ? 'getting married' : 'at the wedding';
    if (w.tot) return 'keeping up with ' + w.mum.name;
    if (w.stroll) return 'out walking with ' + (w === court.a ? court.b : court.a).name;
    if (w.hold || w.toMeet) return 'waiting for ' + (w === court.a ? court.b : court.a).name;
    if (w.kid && w.visit === 2) return 'sitting with Teta and Jiddo';
    if (w.kid) return w.flying ? 'flying a kite' : w.homing ? 'going home' : w.way.length ? 'off to play' : 'playing';
    if (w.neigh) return w.fill > 0 || w.carry ? 'fetching water' : w.way.length ? (w.task === 'gather' ? 'going to see a neighbour' : w.task === 'in' ? 'heading in' : 'out and about') : w.task === 'oven' ? 'baking bread' : w.task === 'gather' ? 'catching up' : (LBR && (api.seasonX() % 4) > 1.15 && (api.seasonX() % 4) < 2.9 ? 'threading tobacco leaves' : LBR && (api.seasonX() % 4) > 0.15 && (api.seasonX() % 4) < 1.0 ? 'minding the silkworms' : 'sitting by the door');
    if (w.homing) return 'going home';
    var st = api.st(), pl = w.target >= 0 ? st.plants[w.target] : null, sp = pl && window.SPECIES_BY_ID ? SPECIES_BY_ID[pl.id] : null, nm = sp ? sp.en.toLowerCase() : '';
    if (w.picking > 0 && nm) return 'picking the ' + nm;
    if (w.path.length && nm) return 'on the way to the ' + nm;
    return w.path.length ? 'walking the terraces' : 'having a look round';
  }
  L.folk = function () {
    var out = [];
    cousins.forEach(function (c) { if (c.inside || (api.hide && api.hide(c.pos))) return; out.push({ x:c.pos[0], y:c.pos[1] + (c.kind === 2 ? 1.0 : 1.4), z:c.pos[2], who:c }); });
    kids.forEach(function (c) { if (c.inside || (api.hide && api.hide(c.pos))) return; out.push({ x:c.pos[0], y:c.pos[1] + 0.9 * c.sc, z:c.pos[2], who:c }); });
    neigh.forEach(function (c) { if (c.inside || (api.hide && api.hide(c.pos))) return; out.push({ x:c.pos[0], y:c.pos[1] + 1.2, z:c.pos[2], who:c }); });
    tots.forEach(function (c) { if (c.inside || (api.hide && api.hide(c.pos))) return; out.push({ x:c.pos[0], y:c.pos[1] + 0.6, z:c.pos[2], who:c }); });
    elderSeen.forEach(function (e) { out.push(e); });
    return out;
  };
  L.greet = function (f, eye, t) {
    var w = f.who;
    if (!w.elder) { if (eye) w.yaw = Math.atan2(eye[0] - f.x, eye[2] - f.z); w.wave = 2.2; }
    else w.waveUntil = t + 2.2;
    return { name:w.name, ar:w.ar, doing:doing(w) };
  };
  L.family = function () { return [jiddo, teta].concat(cousins, kids, neigh, tots).map(function (w) { return { name:w.name, ar:w.ar, picked:w.picked || 0, elder:!!w.elder, wed:w.spouse ? w.spouse.name : '', note:w.tot ? (w.girl ? 'Daughter of ' : 'Son of ') + w.mum.name + ' and ' + w.dad.name : w.kid ? (w.kite >= 0 ? 'Flies a kite on the hill' : 'Plays in the meadow') : w.neigh ? 'Lives up the lane' : '' }; }); };

  // ---------- cousins ----------
  function lane(t, x) { return t < 0 ? [x, S.groundY(x, S.frontZ(0, x) + 1.8), S.frontZ(0, x) + 1.8] : [x, S.topY(t), S.frontZ(t, x) - 0.95]; }
  function addTerraceLane(path,t,from,to) {
    var pieces = Math.max(1,Math.ceil(Math.abs(to-from)/1.4));
    for (var i=1;i<=pieces;i++) path.push(lane(t,mix(from,to,i/pieces)));
  }
  function routeTo(c, t, x) {
    var w = [], ct = c.t;
    if (ct !== t) {
      addTerraceLane(w,ct,c.pos[0],STX);
      while (ct !== t) {
        var nt = ct < t ? ct+1 : ct-1, path = S.stairRoute(Math.max(ct,nt));
        if (nt < ct) path.reverse();
        w = w.concat(path);
        ct = nt; w.push(lane(ct, STX));
      }
    }
    addTerraceLane(w,t,w.length ? STX : c.pos[0],x);
    c.path = w; c.t = t;
  }
  var cousins = [];
  // the way between the foot of the terraces and a family's door: along the wall, out to the lane, up the lane
  function legs(w, a, pts) {
    pts.forEach(function (b) { var n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.2)); for (var q = 1; q <= n; q++) { var x = a[0] + (b[0] - a[0]) * q / n, z = a[1] + (b[1] - a[1]) * q / n; w.push([x, S.walkGroundY(x, z), z]); } a = b; });
    return w;
  }
  function homePath(c, out) {
    var h = S.homes[c.home], sg = h.x < 0 ? -1 : 1, foot = lane(-1, sg * 17), door = [h.door[0], h.door[2]];
    var entry = [h.entry[0],h.entry[2]];
    return out ? legs([], entry, [door, h.lane, h.w2, [foot[0], foot[2]]]) : legs([], [foot[0], foot[2]], [h.w2, h.lane, door, entry]);
  }

  // ---------- children ----------
  // Not everyone works. The little ones fly kites from the hill above the terraces and play chase in the
  // meadow, and go in when it gets dark.
  var KIDN = [['Tala','تالا'],['Zain','زين'],['Lina','لينا'],['Kareem','كريم'],['Maya','مايا']];
  var LBR = window.REGION === 'lb';
  if (LBR) KIDN = [['Sakina','سكينة'],['Mahdi','مهدي'],['Rita','ريتا'],['Charbel','شربل'],['Maya','مايا']];
  var SHIRT = [[0.80,0.62,0.20],[0.30,0.46,0.62],[0.62,0.26,0.20],[0.36,0.52,0.36]];
  var KITES = [[[0.88,0.14,0.11],[0.97,0.86,0.53]], [[0.10,0.51,0.29],[0.94,0.91,0.73]], [[0.21,0.29,0.62],[0.89,0.29,0.15]]];
  var PHONE = window.ZT_DEVICE.portable;
  var kids = [], NK = PHONE ? 4 : 5;
  function kiteMeshes() {
    var center = [0, 7.5, 5.85];
    var rim = [[0,1.24],[-1.17,0.63],[-1.02,-0.49],[0,-1.40],[1.02,-0.49],[1.17,0.63]].map(function (p) {
      return [p[0], center[1] + p[1] * 0.92, center[2] + p[1] * 0.39 + Math.abs(p[0]) * 0.10];
    });
    var paper = [new ENG.MeshBuilder(), new ENG.MeshBuilder()], frame = [], tail = new ENG.MeshBuilder(), last;
    var panels = [0,1,0,0,1,0];
    rim.forEach(function (p,i) {
      var q = rim[(i + 1) % rim.length], b = paper[panels[i]];
      b.tri(b.add(center), b.add(p), b.add(q));
      frame.push(rod(p,q,0.030,4));
      if (i < 3) frame.push(rod(p,rim[i + 3],0.015,4));
    });
    function tailAt(s) {
      var end = rim[3];
      return [0.55 * s + Math.sin(s * 8.8) * 0.47 * s, end[1] - 3.2 * s, end[2] + 0.75 * s + Math.sin(s * 5.0) * 0.27 * s];
    }
    for (var j = 0; j <= 14; j++) {
      var s = j / 14, p = tailAt(s), w = mix(0.082,0.036,s);
      var next = [tail.add([p[0] - w,p[1],p[2]]),tail.add([p[0] + w,p[1],p[2]])];
      if (last) tail.quad(last[0],last[1],next[1],next[0]);
      last = next;
    }
    [0.23,0.46,0.69,0.89].forEach(function (s) {
      var p = tailAt(s), w = mix(0.28,0.17,s);
      var knot = tail.add(p);
      tail.tri(knot,tail.add([p[0] - w,p[1] + 0.14,p[2] + 0.035]),tail.add([p[0] - w,p[1] - 0.075,p[2] - 0.025]));
      tail.tri(knot,tail.add([p[0] + w,p[1] - 0.09,p[2] + 0.03]),tail.add([p[0] + w,p[1] + 0.11,p[2] - 0.02]));
    });
    frame.push(tube(function (s) { return [0, center[1] * s - Math.sin(s * Math.PI) * 0.61, center[2] * s]; }, function () { return 0.022; }, 3, 10));
    return { frame:up(combine(frame)), main:up(paper[0].finish()), accent:up(combine([paper[1].finish(),tail.finish()])) };
  }
  var kite = kiteMeshes();
  function makeKid(i) {
    var boy = i % 2 === 1, r = rng(5150 + i * 91), o = outfit(r, boy ? 1 : 2), hm = 3 + (i % 3);
    if (boy) { o.kind = 3; o.cover = o.hair; o.thobe = SHIRT[(i >> 1) % SHIRT.length]; o.beard = false; }
    return Object.assign(o, { kid:true, name:KIDN[i][0], ar:KIDN[i][1], kite:[0, 1, -1, -1, 2][i], home:hm, pos:S.homes[hm].door.slice(), yaw:0, step:r() * 6, wait:0, wave:0, cheer:0, sc:0.84 + r() * 0.22, way:[], inside:true, it:i === 3, mate:i === 2 ? 3 : 2, picked:0, path:[], target:-1, picking:0 });
  }
  function wrapA(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  function walk(c, x, z, sp, dt) {
    var dx = x - c.pos[0], dz = z - c.pos[2], d = Math.hypot(dx, dz);
    if (d < 0.12 + sp * dt) return true;
    c.yaw += wrapA(Math.atan2(dx, dz) - c.yaw) * Math.min(1, dt * 9);
    c.pos[0] += dx / d * sp * dt; c.pos[2] += dz / d * sp * dt; var tread = S.stairY(c.pos[0],c.pos[2]); c.pos[1] = tread !== null ? tread : S.walkGroundY(c.pos[0],c.pos[2]);
    c.step += dt * sp * 3.4; c.moving = true; return false;
  }
  function kidWay(c, toHome) {
    var h = S.homes[c.home], spot = c.kite >= 0 ? S.kiteSpots[c.kite] : [S.play[0], S.play[1]];
    var pts = [spot, c.kite >= 0 && (!toHome || c.pos[2] < -24) ? [26, -27.5] : h.w2, h.lane, [h.door[0], h.door[2]], [h.entry[0],h.entry[2]]];
    if (!toHome) pts.reverse();
    return pts.slice(1);
  }
  function kiteYaw(i, t) { return 0.55 + Math.sin(t * 0.045) * 0.45 + Math.sin(t * 0.52 + i * 2.1) * 0.28 + Math.sin(t * 1.27 + i) * 0.07; }
  function kidStep(c, dt, t, night) {
    c.moving = false; c.flying = false;
    if (c.cheer > 0) c.cheer -= dt;
    if (c.wave > 0) { c.wave -= dt; return; }
    if (wed.on && c.wedSpot) {
      var home = S.homes[c.home], leaving = c.inside;
      if (leaving) { c.inside = false; c.pos = home.entry.slice(); }
      c.homing = false; c.visit = 0;
      if (!c.wedGo) {
        c.wedGo = true; c.way = wedWayKid(c);
        if (leaving) c.way.unshift([home.door[0],home.door[2]]);
      }
      if (c.way.length) { if (walk(c, c.way[0][0], c.way[0][1], 3.0, dt)) c.way.shift(); return; }
      wedAt(c, dt, 3.0); return;
    }
    if (c.inside) { if (night < 0.3) { c.inside = false; c.homing = false; c.pos = S.homes[c.home].entry.slice(); c.way = kidWay(c, false); } return; }
    if (night > 0.45 && !c.homing) { c.homing = true; c.way = kidWay(c, true); }
    if (c.way.length) {
      if (walk(c, c.way[0][0], c.way[0][1], c.homing ? 2.3 : 2.9, dt)) { c.way.shift(); if (!c.way.length && c.homing) { c.homing = false; c.inside = true; } }
      return;
    }
    if (c.kite >= 0) { c.yaw += wrapA(kiteYaw(c.kite, t) - c.yaw) * Math.min(1, dt * 3); c.flying = true; return; }
    // one of the children goes up to sit with Jiddo and Teta for a while each morning
    if (c.visit === 1) { c.visit = 2; c.sit = 24; }
    if (c.visit === 2) {
      c.sit -= dt; c.yaw += wrapA(0 - c.yaw) * Math.min(1, dt * 4);
      if (c.sit <= 0 || night > 0.4) { c.visit = 3; c.way = c.vback || []; }
      return;
    }
    if (c.visit === 3) c.visit = 0;
    if (DAYX < 0.3) c.visited = false;
    if (c === kids[2] && !c.visited && DAYX > 0.38 && DAYX < 0.46 && elderAt && !wed.on) {
      var vp = [[22.5, 9.2], [STX, S.frontZ(0, STX) + 1.8]];
      for (var vk = 0; vk <= elderAt.t; vk++) vp.push([STX, S.frontZ(vk, STX) - 0.95]);
      vp.push([elderAt.x + 1.2, elderAt.z]);
      c.visited = true; c.visit = 1; c.way = vp; c.vback = vp.slice(0, -1).reverse().concat([[S.play[0], S.play[1]]]);
      return;
    }
    if (c.wait > 0) { c.wait -= dt; return; }
    var m = kids[c.mate];
    if (c.it && m && !m.inside && !m.way.length && !m.visit) {
      if (Math.hypot(m.pos[0] - c.pos[0], m.pos[2] - c.pos[2]) < 0.9) { c.it = false; m.it = true; m.wait = 2.4; c.cheer = m.cheer = 1.1; c.tgt = null; }
      else walk(c, m.pos[0], m.pos[2], 3.3, dt);
    } else {
      if (!c.tgt) { var a = R() * 6.283, rr = Math.sqrt(R()) * S.play[2]; c.tgt = [S.play[0] + Math.cos(a) * rr, S.play[1] + Math.sin(a) * rr]; }
      if (walk(c, c.tgt[0], c.tgt[1], 3.7, dt)) { c.tgt = null; if (R() < 0.35) c.wait = 0.5 + R() * 1.2; }
    }
  }
  // ---------- neighbours ----------
  // The people next door have their own day: bread at first light, water mid-morning, a sit by the door
  // through the heat, a word with a neighbour in the afternoon, and in at dark.
  var NEIGH = [['Samira','سميرة',0],['Widad','وداد',0],['Nabil','نبيل',1],['Hala','هالة',0]], NHOME = [0, 2, 3, 5];
  if (LBR) NEIGH = [['Khadija','خديجة',0],['Therese','تريز',0],['Mustafa','مصطفى',1],['Hala','هالة',0]];
  var neigh = [], NN = PHONE ? 2 : 4;
  function makeNeigh(i) {
    var r = rng(8800 + i * 61), o = outfit(r, NEIGH[i][2]), hm = NHOME[i], h = S.homes[hm], west = h.x < 0, gi = west ? 0 : 1, side = i % 2 ? 1 : -1;
    var wat = west ? [S.pool[0] + side * 0.9, S.pool[2] + 2.3] : [WELL[0] + side * 0.9, WELL[2] + 1.9], gat = [S.gather[gi][0] + side * 0.55, S.gather[gi][1]];
    var dx = h.door[0] - h.oven[0], dz = h.door[2] - h.oven[2], dl = Math.hypot(dx, dz) || 1, os = [h.oven[0] + dx / dl * 0.95, h.oven[2] + dz / dl * 0.95];
    o.sta = { door:[], oven:[os], water:[h.lane, h.w2, wat], gather:[h.lane, h.w2, gat] };
    o.look = { oven:[h.oven[0], h.oven[2]], water:west ? [S.pool[0], S.pool[2]] : [WELL[0], WELL[2]], gather:S.gather[gi], door:[h.door[0] * 2 - h.x, h.door[2] * 2 - h.z] };
    return Object.assign(o, { neigh:true, name:NEIGH[i][0], ar:NEIGH[i][1], home:hm, pos:h.door.slice(), yaw:0, step:r() * 6, wave:0, way:[], at:'door', dest:'door', inside:true, task:'in', fill:0, carry:false, fetched:false, sc:1, path:[], target:-1, picking:0, picked:0 });
  }
  function wantTask(n, d, night) {
    if (night > 0.5 || d < 0.2) return 'in';
    if (d < 0.34) return 'oven';
    if (d < 0.48) return n.fetched ? 'sit' : 'water';
    if (d < 0.60) return 'sit';
    if (d < 0.72) return 'gather';
    return 'sit';
  }
  function goSta(n, b) {   // from the station we are at to another, by way of the door
    var h = S.homes[n.home], back = n.sta[n.at].slice().reverse().slice(1);
    n.way = back.concat(n.at === 'door' ? [] : [[h.door[0], h.door[2]]], n.sta[b]); n.dest = b;
  }
  function neighStep(n, dt, t, d, night) {
    n.moving = false;
    if (n.wave > 0) { n.wave -= dt; return; }
    if (wed.on && n.wedSpot && (n.wedGo || !n.way.length)) {
      var hw = S.homes[n.home];
      if (n.inside) { n.inside = false; n.pos = hw.entry.slice(); n.at = 'door'; }
      if (!n.wedGo) { n.wedGo = true; n.fill = 0; n.carry = false; n.way = (n.at === 'door' || n.at === 'oven' ? [[hw.door[0], hw.door[2]], hw.lane, hw.w2, [hw.x < 0 ? -17 : 17, 2.9]] : []); }
      if (n.way.length) { if (walk(n, n.way[0][0], n.way[0][1], 2.0, dt)) n.way.shift(); return; }
      wedAt(n, dt, 2.0); return;
    }
    if (n.way.length) {
      if (walk(n, n.way[0][0], n.way[0][1], 1.7, dt)) {
        n.way.shift();
        if (!n.way.length) { n.at = n.dest; if (n.at === 'water' && n.task === 'water') n.fill = 4.5; if (n.at === 'door') { n.carry = false; if (n.task === 'in') n.inside = true; } }
      }
      return;
    }
    if (n.fill > 0) { n.fill -= dt; if (n.fill <= 0) n.fetched = true; return; }
    if (d < 0.2 || night > 0.5) n.fetched = false;
    var want = wantTask(n, d, night);
    if (want !== n.task) {
      n.task = want; n.carry = n.carry || want === 'water';
      var home = S.homes[n.home], leaving = n.inside;
      if (leaving) { n.inside = false; n.pos = home.entry.slice(); n.at = 'door'; }
      var sta = want === 'in' || want === 'sit' ? 'door' : want;
      if (want === 'in') { goSta(n,'door'); n.way.push([home.entry[0],home.entry[2]]); }
      else if (sta !== n.at) {
        goSta(n,sta);
        if (leaving) n.way.unshift([home.door[0],home.door[2]]);
      } else if (leaving) n.way = [[home.door[0],home.door[2]]];
      return;
    }
    var lk = n.look[n.at];
    if (lk && !n.inside) n.yaw += wrapA(Math.atan2(lk[0] - n.pos[0], lk[1] - n.pos[2]) - n.yaw) * Math.min(1, dt * 4);
  }
  function drawNeigh(t) {
    var gl = ENG.gl, baking = [];
    neigh.forEach(function (n, i) {
      if (n.inside || (api.hide && api.hide(n.pos))) return;
      if (dancing(n)) { drawDancer(n, t); return; }
      var sw = Math.sin(n.step), pose = 'rest', feet = null, dy = 0, x = n.pos[0], y = n.pos[1], z = n.pos[2];
      if (n.moving) { feet = sw > 0.3 ? 'walkA' : sw < -0.3 ? 'walkB' : 'rest'; pose = n.carry ? 'carry' : feet; y += Math.abs(sw) * 0.04; }
      else if (n.fill > 0 || (n.task === 'oven' && n.at === 'oven' && !n.wedSpot)) { pose = 'down'; dy = -0.36; if (n.fill <= 0) baking.push(S.homes[n.home].oven); }
      else if (n.task === 'sit' && n.at === 'door' && !n.wedSpot) { pose = 'lap'; dy = -0.55; ENG.draw(seat, [0.50,0.46,0.39], [0.62,0.57,0.48], 3, { off:[x, y, z, 1] }); }
      else if (n.task === 'gather' && n.at === 'gather') pose = Math.sin(t * 0.7 + i * 2) > 0.2 ? 'hold' : 'rest';
      if (n.wave > 0) pose = 'wave';
      drawPerson(people, n, [x, y + dy, z, 1], n.yaw, pose, feet);
      if (n.carry && n.fill <= 0) ENG.draw(jar, [0.62,0.32,0.20], [0.76,0.46,0.30], 0, { off:[x, y + dy + 1.64, z, 0.8] });
      else if (n.fill > 0) ENG.draw(jar, [0.62,0.32,0.20], [0.76,0.46,0.30], 0, { off:[x + Math.sin(n.yaw) * 0.45, y, z + Math.cos(n.yaw) * 0.45, 0.8] });
    });
    if (baking.length) {
      gl.depthMask(false);
      baking.forEach(function (p, j) {
        for (var k = 0; k < 4; k++) { var u = (t * 0.16 + k / 4 + j * 0.13) % 1; ENG.draw(spark, [0.86,0.85,0.82], [0.9,0.9,0.88], 9, { off:[p[0] + Math.sin(u * 5 + k) * 0.3 * u + u * 0.8, p[1] + 0.2 + u * 3.4, p[2] + u * 0.5, 0.10 + u * 0.34], alpha:0.20 * (1 - u) * Math.min(1, u * 5) }); }
      });
      gl.depthMask(true);
    }
  }
  // ---------- courting, a wedding, and a child ----------
  // Two of the cousins take to walking together along the foot of the terraces before sunset. After a few
  // such evenings, in summer, the whole hamlet comes down for the wedding: a line of dabke under a string
  // of lamps. The bride moves to his family's house, and within the year there is a little one at her heels.
  var court = { ph:0, done:false, a:null, b:null }, wed = { on:false, kind:'wed', t:0, t0:0, t1:0, ph:0, a:null, b:null, all:[], force:false, feastForce:false };
  function pairs() {
    var W = cousins.filter(function (c) { return c.kind === 0; }), Mn = cousins.filter(function (c) { return c.kind === 1; }), out = [];
    for (var j = 0; j < Math.min(W.length, Mn.length); j++) out.push([W[j], Mn[j]]);
    return out;
  }
  function strollPath(off) {
    var w = [], x, z;
    for (x = -11; x <= 11; x += 2) { z = S.frontZ(0, x) + 1.7 + off; w.push([x, S.groundY(x, z), z]); }
    for (x = 11; x >= -11; x -= 2) { z = S.frontZ(0, x) + 1.7 + off; w.push([x, S.groundY(x, z), z]); }
    return w;
  }
  function endCourt() { [court.a, court.b].forEach(function (c) { if (c) c.meet = c.hold = c.stroll = c.toMeet = false; }); court.ph = 0; court.done = true; }
  function courtTick(d, night) {
    var st = api.st(), P = pairs(), nw = Math.min(st.wed || 0, P.length);
    for (var j = 0; j < nw; j++) { P[j][0].home = P[j][1].home; P[j][0].spouse = P[j][1]; P[j][1].spouse = P[j][0]; }
    var cur = P[nw];
    if (d < 0.3) court.done = false;
    if (!cur || wed.on) { if (court.ph) endCourt(); return; }
    var a = cur[0], b = cur[1];
    if (court.ph === 0) {
      if (!court.done && d > 0.56 && d < 0.64 && night < 0.3 && !harvest.on && !a.inside && !b.inside && !(api.touring && api.touring())) { court.ph = 1; court.a = a; court.b = b; a.meet = b.meet = true; }
    } else if (court.ph === 1) {
      if (night > 0.4 || d > 0.74) endCourt();
      else if (a.hold && b.hold) { court.ph = 2; a.hold = b.hold = false; a.stroll = b.stroll = true; a.path = strollPath(0); b.path = strollPath(0.7); a.wait = b.wait = 0; }
    } else if (court.ph === 2 && !a.path.length && !b.path.length) { st.court = (st.court || 0) + 1; endCourt(); }
  }
  function wedAt(c, dt, sp) {
    var s = c.wedSpot, feast = wed.kind === 'feast', sway = wed.ph === 1 && !feast && c !== wed.a && c !== wed.b ? Math.sin((wed.t - wed.t0) * 0.45) * 1.1 : 0;
    if (!c.arr) { if (walk(c, s[0], s[1], sp, dt)) { c.arr = true; c.pos[0] = s[0]; c.pos[2] = s[1]; c.pos[1] = S.groundY(s[0], s[1]); } return; }
    c.pos[0] = s[0] + sway; c.yaw += wrapA((feast ? Math.atan2(POT[0] - c.pos[0], POT[1] - c.pos[2]) : 0) - c.yaw) * Math.min(1, dt * 5);
  }
  function wedWayKid(c) { return c.kite >= 0 && c.pos[2] < -20 ? [[STX, -26.5], [STX, 3.4]] : c.pos[0] > 20 ? [[22.5, 9.2]] : []; }
  function startWed(a, b) {
    var crowd = cousins.filter(function (c) { return c !== a && c !== b && !c.inside && c.kind !== 2; }).concat(neigh);
    var small = kids.concat(cousins.filter(function (c) { return c.kind === 2 && !c.inside; }));
    var line = small.filter(function (c, k) { return k % 2 === 0; }).concat(crowd, small.filter(function (c, k) { return k % 2 === 1; })), n = line.length;
    wed.on = true; wed.kind = 'wed'; wed.t = 0; wed.t0 = 0; wed.ph = 0; wed.a = a; wed.b = b; wed.force = false; wed.all = line.concat([a, b]);
    line.forEach(function (c, k) { c.wedSpot = [(k - (n - 1) / 2) * 0.68, 6.7]; });
    a.wedSpot = [-0.36, 7.9]; b.wedSpot = [0.36, 7.9];
    wed.all.forEach(function (c) {
      c.arr = false; c.wedGo = false;
      if (c.kid || c.neigh) return;
      if (c.target >= 0) { delete claimed[c.target]; c.target = -1; }
      c.meet = c.hold = c.stroll = c.toMeet = c.homing = false; c.picking = 0; c.wait = 0;
      if (c.t !== -1) routeTo(c, -1, STX); else c.path = [];
    });
    if (api.wedding) api.wedding('start', a.name, b.name);
  }
  // Hrisseh: once a year the big pot comes out. One neighbour stirs, everyone else comes down and waits their turn.
  var POT = [-5.5, 7.4], potMesh = null;
  function startFeast() {
    var all = neigh.concat(kids, cousins.filter(function (c) { return !c.inside; })), n = all.length;
    wed.on = true; wed.kind = 'feast'; wed.t = 0; wed.t0 = 0; wed.ph = 0; wed.a = wed.b = null; wed.feastForce = false; wed.all = all;
    all.forEach(function (c, k) {
      var a = -0.5 + k / Math.max(1, n - 1) * (Math.PI + 1.0), rr = k === 0 ? 0.95 : 1.9 + (k % 2) * 0.6;
      c.wedSpot = [POT[0] + Math.cos(a) * rr, POT[1] + 0.3 + Math.sin(a) * rr]; c.arr = false; c.wedGo = false;
      if (c.kid || c.neigh) return;
      if (c.target >= 0) { delete claimed[c.target]; c.target = -1; }
      c.meet = c.hold = c.stroll = c.toMeet = c.homing = false; c.picking = 0; c.wait = 0;
      if (c.t !== -1) routeTo(c, -1, STX); else c.path = [];
    });
    if (api.wedding) api.wedding('feast');
  }
  function drawPot(t) {
    var gl = ENG.gl, x = POT[0], z = POT[1], k, o = { off:[x, 0, z, 1] };
    if (!potMesh) potMesh = { iron:up(orb([0, 0.62, 0], 0.62, 0.78)), food:up(orb([0, 0.98, 0], 0.50, 0.10)), stones:up(combine([orb([0.5, 0.14, 0.3], 0.24, 0.7), orb([-0.5, 0.14, 0.3], 0.24, 0.7), orb([0, 0.14, -0.55], 0.24, 0.7)])), paddle:up(rod([0.1, 1.0, 0.1], [0.62, 1.75, 0.42], 0.03, 5)) };
    ENG.draw(potMesh.stones, [0.50,0.47,0.42], [0.64,0.60,0.54], 3, o);
    if (LBR) { ENG.draw(potMesh.iron, [0.09,0.09,0.10], [0.28,0.28,0.30], 7, o); ENG.draw(potMesh.food, [0.80,0.68,0.44], [0.90,0.80,0.58], 0, o); }
    else ENG.draw(potMesh.food, [0.40,0.46,0.20], [0.22,0.20,0.14], 0, { off:[x, -1.27, z, 1.5] });   // a heap of green wheat on the embers
    ENG.draw(potMesh.paddle, [0.46,0.34,0.22], [0.60,0.46,0.30], 10, { off:[x, 0, z, 1], yaw:t * 1.4 });
    for (k = 0; k < 3; k++) ENG.draw(spark, k ? [1.0,0.60,0.16] : [1.0,0.84,0.40], [1,0.9,0.5], 9, { off:[x + Math.sin(k * 2.1 + t) * 0.22, 0.12 + 0.06 * Math.sin(t * (9 + k * 3)), z + Math.cos(k * 2.1 + t) * 0.22, 0.13] });
    gl.depthMask(false);
    for (k = 0; k < 6; k++) { var u = (t * 0.18 + k / 6) % 1; ENG.draw(spark, [0.92,0.92,0.90], [1,1,1], 9, { off:[x + Math.sin(u * 5 + k) * 0.25 * u, 1.05 + u * 2.6, z + u * 0.3, 0.12 + u * 0.36], alpha:0.22 * (1 - u) * Math.min(1, u * 5) }); }
    gl.depthMask(true);
  }
  L.feastNow = function () { wed.feastForce = true; };
  L.feasting = function () { return wed.on && wed.kind === 'feast'; };
  function endWed() {
    var st = api.st();
    if (wed.kind !== 'feast') { st.wed = (st.wed || 0) + 1; st.court = 0; (st.wedT = st.wedT || []).push(api.seasonX()); }
    wed.all.forEach(function (c) {
      c.wedSpot = null; c.arr = false; c.wedGo = false; c.wedWalk = false;
      if (c.neigh) { c.at = 'water'; c.task = ''; c.way = []; }
      else if (c.kid) c.way = [S.homes[c.home].w2].concat(kidWay(c, false));
      else { c.t = -1; c.path = []; c.wait = 1 + R() * 3; }
    });
    wed.on = false; wed.kind = 'wed'; court.done = true;
    if (api.wedding) api.wedding('end');
  }
  // Prefer the original hour if it still occurs in season. With a 150-second
  // season and a 300-second day, some alignments never pass through that hour.
  var feastWindow = LBR ? { start:3.15, end:3.8, preferred:[0.28, 0.36], fallback:[0.22, 0.80], deadline:4 }
                        : { start:0.70, end:0.98, preferred:[0.34, 0.42], fallback:[0.28, 0.70], deadline:2 };
  var weddingWindow = { start:1, end:2, preferred:[0.50, 0.56], fallback:[0.28, 0.72], deadline:2.22 };
  function gatheringTime(sx, d, schedule) {
    var from = schedule.preferred[0], to = schedule.preferred[1];
    if (sx < schedule.start || sx >= schedule.deadline) return false;
    if (sx < schedule.end && d >= from && d < to) return true;
    if (d < schedule.fallback[0] || d >= schedule.fallback[1]) return false;
    // Look ahead only as far as the preferred seasonal window. When it
    // misses, or passes while the village is busy, use the next local slot.
    var wait = (from - d + 1) % 1;
    return sx + 2 * wait >= schedule.end;
  }
  function wedTick(dt, d) {
    var st = api.st();
    if (!wed.on) {
      if (api.touring && api.touring()) return;
      var yearPosition = api.seasonX(), yr = Math.floor(yearPosition / 4), sx = yearPosition - 4 * yr;
      // once a year everyone comes down to one fire: hrisseh in the Lebanese winter, green wheat roasted for freekeh in the Palestinian spring
      if (!harvest.on && court.ph === 0 && (wed.feastForce || ((st.feastYr == null || st.feastYr < yr) && gatheringTime(sx, d, feastWindow)))) { st.feastYr = yr; startFeast(); return; }
      var P = pairs(), cur = P[Math.min(st.wed || 0, P.length)];
      if (!cur || harvest.on || court.ph !== 0 || cur[0].inside || cur[1].inside) return;
      if (wed.force || ((st.court || 0) >= 2 && gatheringTime(sx, d, weddingWindow))) startWed(cur[0], cur[1]);
      return;
    }
    wed.t += dt;
    if (wed.ph === 0 && (wed.t > 34 || wed.all.every(function (c) { return c.arr; }))) {
      wed.ph = 1; wed.t0 = wed.t;
      wed.all.forEach(function (c) { if (!c.arr) { c.arr = true; c.path = []; c.way = []; c.pos = [c.wedSpot[0], S.groundY(c.wedSpot[0], c.wedSpot[1]), c.wedSpot[1]]; } });
      if (api.wedding && wed.kind !== 'feast') api.wedding('dance');
    } else if (wed.ph === 1 && wed.kind === 'feast') { if (wed.t - wed.t0 > 50) endWed(); }
    else if (wed.ph === 1 && wed.t - wed.t0 > 38) { wed.ph = 2; wed.t1 = wed.t; if (api.wedding) api.wedding('cheer'); }
    else if (wed.ph === 2 && wed.t - wed.t1 > 8) endWed();
  }
  function dancing(c) { return wed.on && c.wedSpot && c.arr && wed.ph >= 1; }
  function drawDancer(c, t) {
    if (wed.kind === 'feast') {
      var stir = c === wed.all[0], idx = wed.all.indexOf(c), served = !stir && wed.ph === 1 && (wed.t - wed.t0) > 6 + idx * 2.2;   // ladled out one by one
      drawPerson(people, c, [c.pos[0], c.pos[1] + (c.kid && !served ? Math.max(0, Math.sin(t * 3 + c.pos[0] * 5)) * 0.05 : 0), c.pos[2], c.sc || 1], c.yaw + (stir ? Math.sin(t * 2.2) * 0.18 : 0), stir || (served && LBR) ? 'hold' : 'rest');
      if (served && LBR) { var hk = (c.kind >= 2 ? 0.72 : 1) * (c.sc || 1); ENG.draw(jar, [0.70,0.52,0.34], [0.84,0.68,0.46], 0, { off:[c.pos[0] + Math.sin(c.yaw) * 0.20 * hk, c.pos[1] + 1.02 * hk, c.pos[2] + Math.cos(c.yaw) * 0.20 * hk, 0.34 * hk] }); }
      return;
    }
    var bt = (wed.t - wed.t0) / 0.6, pulse = Math.pow(Math.max(0, Math.sin((bt % 1) * Math.PI)), 2), couple = c === wed.a || c === wed.b, cheer = wed.ph === 2;
    var y = c.pos[1] + (cheer ? Math.abs(Math.sin(t * 8 + c.pos[0])) * 0.12 : pulse * 0.07 - (Math.floor(bt) % 4 === 3 && !couple ? pulse * 0.11 : 0));
    drawPerson(people, c, [c.pos[0], y, c.pos[2], c.sc || 1], couple && !cheer ? (c === wed.a ? 0.3 : -0.3) + Math.sin(t * 0.8) * 0.15 : c.yaw, cheer ? 'wave' : couple ? 'hold' : 'link', cheer ? null : Math.floor(bt) % 2 ? 'walkA' : 'walkB');
  }
  var wedMesh = null;
  function drawWed(t) {
    if (!wed.on) return;
    var gl = ENG.gl, k;
    if (wed.kind === 'feast') { drawPot(t); return; }
    if (!wedMesh) {
      var L0 = [-7.2, 3.3, 6.1], L1 = [7.2, 3.3, 6.1], orbs = [];
      for (k = 1; k < 12; k++) { var s = k / 12; orbs.push(orb([L0[0] + (L1[0] - L0[0]) * s, 3.2 - Math.sin(s * Math.PI) * 0.75, 6.1], 0.11, 1)); }
      wedMesh = { poles:up(combine([cyl(L0[0], 0, 3.4, L0[2], 0.06, 6), cyl(L1[0], 0, 3.4, L1[2], 0.06, 6), tube(function (s) { return [L0[0] + (L1[0] - L0[0]) * s, 3.3 - Math.sin(s * Math.PI) * 0.75, 6.1]; }, function () { return 0.012; }, 3, 12)])), lights:up(combine(orbs)) };
    }
    ENG.draw(wedMesh.poles, [0.40,0.30,0.20], [0.52,0.40,0.26], 10);
    ENG.draw(wedMesh.lights, [1.0,0.76,0.34], [1,0.9,0.6], 9);
    if (wed.ph === 2) {
      gl.depthMask(false);
      for (k = 0; k < 10; k++) { var u = (t * 0.35 + k / 10) % 1; ENG.draw(spark, [1.0,0.84,0.40], [1,0.95,0.7], 9, { off:[Math.sin(k * 2.4) * 1.8, 1.2 + u * 3.2, 7.9 + Math.cos(k * 1.7) * 0.8, 0.07], alpha:0.85 * (1 - u) }); }
      gl.depthMask(true);
    }
  }
  L.wedNow = function () { wed.force = true; };
  var tots = [], TOTN = [['Yara','يارا',1],['Sami','سامي',0],['Rima','ريما',1]];
  function totTick(dt) {
    var st = api.st(), P = pairs(), T = st.wedT || [], now = api.seasonX();
    for (var j = 0; j < Math.min(T.length, P.length, TOTN.length); j++) {
      var age = (now - T[j]) / 4;
      if (age < 0.75) continue;
      if (!tots[j]) {
        var girl = TOTN[j][2] === 1, r = rng(3300 + j * 17), o = outfit(r, girl ? 2 : 1);
        if (!girl) { o.kind = 3; o.cover = o.hair; o.thobe = SHIRT[(j + 1) % SHIRT.length]; o.beard = false; }
        tots[j] = Object.assign(o, { tot:true, girl:girl, name:TOTN[j][0], ar:TOTN[j][1], mum:P[j][0], dad:P[j][1], pos:P[j][0].pos.slice(), yaw:0, step:0, hist:[], ht:0, wave:0, sc:0.5, path:[], way:[], target:-1, picking:0 });
        if ((st.born || 0) <= j) { st.born = j + 1; if (api.wedding && age < 1.2) api.wedding('born', P[j][0].name, P[j][1].name, { name:TOTN[j][0], girl:girl }); }
      }
      var c = tots[j], m = c.mum;
      c.sc = 0.5 + Math.min(0.32, (age - 0.75) * 0.08); c.home = m.home; c.inside = m.inside; c.moving = false;
      if (c.wave > 0) { c.wave -= dt; continue; }
      c.ht += dt; if (c.ht > 0.2) { c.ht = 0; c.hist.push(m.pos.slice()); if (c.hist.length > 7) c.hist.shift(); }
      var g = c.hist[0] || m.pos, dx = g[0] - c.pos[0], dy = g[1] - c.pos[1], dz = g[2] - c.pos[2], dd = Math.hypot(dx, dz);
      if (c.inside) { c.pos = m.pos.slice(); c.hist.length = 0; }
      else if (dd > 6) c.pos = g.slice();
      else if (dd > 0.5) { var mv = Math.min(dd, 3.2 * dt); c.pos[0] += dx / dd * mv; c.pos[2] += dz / dd * mv; c.pos[1] += dy * Math.min(1, dt * 8); c.yaw += wrapA(Math.atan2(dx, dz) - c.yaw) * Math.min(1, dt * 9); c.step += dt * 9; c.moving = true; }
      else c.pos[1] += dy * Math.min(1, dt * 8);
    }
  }
  function drawTots(t) {
    tots.forEach(function (c) {
      if (c.inside || (api.hide && api.hide(c.pos))) return;
      var sw = Math.sin(c.step), pose = c.wave > 0 ? 'wave' : c.moving ? (sw > 0.25 ? 'walkA' : sw < -0.25 ? 'walkB' : 'rest') : 'rest';
      drawPerson(people, c, [c.pos[0], c.pos[1] + (c.moving ? Math.abs(sw) * 0.05 : 0), c.pos[2], c.sc], c.yaw, pose);
    });
  }
  L.household = function (i) { return cousins.concat(neigh, kids, tots).filter(function (w) { return w.home === i; }).map(function (w) { return w.name; }); };
  function drawKids(t) {
    var night = api.night ? api.night() : 0;
    kids.forEach(function (c, i) {
      var flying = c.flying && night < 0.42;
      if (c.inside || (api.hide && api.hide(c.pos) && !(flying && api.kiteTour()))) return;
      if (dancing(c)) { drawDancer(c, t); return; }
      var sw = Math.sin(c.step), pose = c.wave > 0 || c.cheer > 0 ? 'wave' : c.moving ? (sw > 0.25 ? 'walkA' : sw < -0.25 ? 'walkB' : 'rest') : flying ? 'kite' : 'rest';
      var hop = c.moving ? Math.abs(sw) * 0.09 : c.cheer > 0 ? Math.abs(Math.sin(t * 9)) * 0.12 : 0;
      if (c.visit === 2 && c.wave <= 0) { pose = 'lap'; hop = -0.40 * c.sc; }
      drawPerson(people, c, [c.pos[0], c.pos[1] + hop, c.pos[2], c.sc], c.yaw, pose);
      if (flying) {
        var grip = POSE[pose].R[1], sc = c.sc * (c.kind >= 2 ? 0.72 : 1), sy = Math.sin(c.yaw), cy = Math.cos(c.yaw);
        var hand = [c.pos[0] + (cy * grip[0] + sy * grip[2]) * sc, c.pos[1] + hop + grip[1] * sc, c.pos[2] + (cy * grip[2] - sy * grip[0]) * sc];
        var o = { off:hand.concat(1 + Math.sin(t * 0.67 + i) * 0.045), yaw:c.yaw + Math.sin(t * 0.96 + i) * 0.16, sway:0.72, root:hand }, kc = KITES[c.kite];
        ENG.draw(kite.main, kc[0], kc[0], 9, o);
        ENG.draw(kite.accent, kc[1], kc[1], 9, o);
        ENG.draw(kite.frame, [0.32,0.22,0.11], [0.53,0.40,0.22], 0, o);
      }
    });
  }
  function makeCousin(i) {
    var r = rng(900 + i * 37), kind = i % 5 === 4 ? 2 : i % 2, o = outfit(r, kind);
    o.pos = DOOR.slice(); var nl = NAMES[kind], nm = nl[Math.floor(i / (kind === 2 ? 5 : 2)) % nl.length];
    o.home = i % S.homes.length;
    return Object.assign(o, { t:-1, path:[], target:-1, wait:1 + i * 1.3, yaw:0, step:r() * 6, picking:0, name:nm[0], ar:nm[1], picked:0, wave:0 });
  }
  var claimed = {};
  function pickTarget(c, ripeOnly) {
    var st = api.st(), best = -1, bd = 1e9;
    for (var pi = 0; pi < S.plots.length; pi++) {
      var pl = st.plants[pi]; if (!pl || claimed[pi] || (ripeOnly && pl.ready <= 0)) continue;
      var p = S.plots[pi], d = Math.abs(p.x - c.pos[0]) + Math.abs(p.t - c.t) * 14 + (ripeOnly ? (3 - pl.ready) * 3 : R() * 30);
      if (d < bd) { bd = d; best = pi; }
    }
    return best;
  }
  function cousinStep(c, dt, speed) {
    if (c.wave > 0) { c.wave -= dt; return; }   // stopped to wave back
    var night = api.night ? api.night() : 0;
    if (c.inside) {   // home for the night; out again at first light
      if (night < 0.3) { c.inside = false; c.pos = S.homes[c.home].entry.slice(); c.path = homePath(c, true); c.t = -1; c.wait = 0; }
      return;
    }
    if (c.stroll) speed = 0.95;
    if (wed.on && c.wedSpot) { c.wait = 0; c.picking = 0; c.wedWalk = !c.path.length && !c.arr; if (!c.path.length) { wedAt(c, dt, 2.1); return; } }
    else if (c.hold) return;
    if (c.wait > 0) {
      c.wait -= dt;
      if (c.picking > 0) { c.picking -= dt; if (c.picking <= 0 && c.target >= 0) { api.pickBy(c.target); c.picked = (c.picked || 0) + 1; delete claimed[c.target]; c.target = -1; } }
      return;
    }
    if (!c.path.length && c.meet) { c.meet = false; c.toMeet = true; routeTo(c, -1, c.kind === 1 ? -11.7 : -11); return; }
    if (!c.path.length && night > 0.55 && S.homes.length) {
      routeTo(c, -1, S.homes[c.home].x < 0 ? -17 : 17);
      c.path = c.path.concat(homePath(c, false)); c.homing = true;
      return;
    }
    if (!c.path.length) {
      var tgt = pickTarget(c, true), idle = tgt < 0;
      if (idle) tgt = pickTarget(c, false);
      if (tgt < 0) { c.wait = 2; return; }
      var p = S.plots[tgt];
      if (!idle) { claimed[tgt] = 1; c.target = tgt; }
      routeTo(c, p.t, p.x + (c.kind === 2 ? 0.7 : -0.5));
      c.idle = idle;
      return;
    }
    var w = c.path[0], dx = w[0] - c.pos[0], dy = w[1] - c.pos[1], dz = w[2] - c.pos[2], d = Math.hypot(dx, dy, dz), mv = speed * dt;
    if (d > 0.02) c.yaw += wrapA(Math.atan2(dx,dz)-c.yaw)*Math.min(1,dt*8);
    if (d <= mv) {
      c.pos = w.slice(); c.path.shift();
      if (!c.path.length) {
        c.yaw = Math.PI; // face the plant, which is uphill of the lane
        if (c.homing) { c.homing = false; c.inside = (api.night ? api.night() : 0) > 0.4; }
        if (c.toMeet) { c.toMeet = false; c.hold = true; c.yaw = 0; }
        if (c.target >= 0) { c.picking = 1.3 / Math.sqrt(speed / 2); c.wait = c.picking + 0.2; }
        else c.wait = 2 + R() * 4;
      }
    } else {
      c.pos[0] += dx / d * mv; c.pos[1] += dy / d * mv; c.pos[2] += dz / d * mv;
      var footing = S.stairY(c.pos[0],c.pos[2]);
      if (footing === null && Math.abs(c.pos[0])>26) footing = S.walkGroundY(c.pos[0],c.pos[2]);
      if (footing !== null) c.pos[1] = Math.max(c.pos[1],footing);
      c.step += dt * speed * 3.2;
    }
  }

  // ---------- goats ----------
  var goats = [];
  function goatSpot(r) {
    if (S.pool && r() < 0.14) return [S.pool[0] - 2.0 - r() * 1.5, S.pool[2] + (r() - 0.5) * 3];   // down to the pool for a drink
    for (var k = 0; k < 30; k++) {
      var x = (r() * 2 - 1) * 55, z = -66 + r() * 120;
      var onTerr = Math.abs(x) < S.HALF + 3 && z < S.frontZ(0, clamp(x, -S.HALF, S.HALF)) + 5 && z > S.frontZ(S.TERR, clamp(x, -S.HALF, S.HALF)) - 2;
      if (!onTerr && Math.hypot(x - DOOR[0], z - DOOR[2]) > 6 && Math.hypot(x - PRESS[0], z - PRESS[2]) > 4) return [x, z];
    }
    return [-30, -40];
  }
  function onTerraces(x, z) { return Math.abs(x) < S.HALF + 3 && z < S.frontZ(0, clamp(x, -S.HALF, S.HALF)) + 5 && z > S.frontZ(S.TERR, clamp(x, -S.HALF, S.HALF)) - 2; }
  function crosses(x0, z0, x1, z1) { for (var k = 1; k < 12; k++) { var f = k / 12; if (onTerraces(x0 + (x1 - x0) * f, z0 + (z1 - z0) * f)) return true; } return false; }
  function makeGoat(i) {
    var r = rng(77 + i * 13), s = goatSpot(r), white = i % 4 === 3;
    return { r:r, x:s[0], z:s[1], tx:s[0], tz:s[1], yaw:r() * 6, graze:r() * 4, step:0, col:white ? [0.84,0.80,0.72] : i % 4 === 2 ? [0.36,0.24,0.16] : [0.08,0.075,0.075], size:0.85 + r() * 0.3, bellT:4 + r() * 20 };
  }
  function goatStep(g, dt) {
    var dx = g.tx - g.x, dz = g.tz - g.z, d = Math.hypot(dx, dz);
    if (g.graze > 0) {
      g.graze -= dt;
      if (g.graze <= 0) {
        var s = R() < 0.6 ? [g.x + (R() - 0.5) * 12, g.z + (R() - 0.5) * 12] : goatSpot(g.r);
        g.tx = clamp(s[0], -70, 70); g.tz = clamp(s[1], -66, 70);
        var on = Math.abs(g.tx) < S.HALF + 3 && g.tz < S.frontZ(0, clamp(g.tx, -S.HALF, S.HALF)) + 5 && g.tz > S.frontZ(S.TERR, clamp(g.tx, -S.HALF, S.HALF)) - 2;
        for (var tries = 0; (on || crosses(g.x, g.z, g.tx, g.tz)) && tries < 12; tries++) { var s2 = goatSpot(g.r); g.tx = s2[0]; g.tz = s2[1]; on = false; }
        if (crosses(g.x, g.z, g.tx, g.tz)) { g.tx = g.x; g.tz = g.z; }
      }
      return;
    }
    if (d < 0.1) { g.graze = 3 + R() * 7; return; }
    var mv = Math.min(d, 0.75 * dt);
    g.x += dx / d * mv; g.z += dz / d * mv; g.step += dt * 6;
    g.yaw = mix(g.yaw, Math.atan2(dx, dz), 0.12);
    g.bellT -= dt; if (g.bellT <= 0) { g.bellT = 8 + R() * 22; api.bell([g.x, 0, g.z]); }
  }

  // ---------- donkey and cart ----------
  var cartState = { x:-12, dir:1, wait:3, step:0 };
  function cartStep(dt) {
    var c = cartState;
    if (wed.on) { if (Math.abs(c.x) < 9.5) { c.dir = c.x < 0 ? -1 : 1; c.x += c.dir * 1.1 * dt; c.step += dt * 5; } return; }   // the cart pulls aside for the dancing
    if (c.wait > 0) { c.wait -= dt; return; }
    c.x += c.dir * 1.1 * dt; c.step += dt * 5;
    if (c.x > 11.5 || c.x < -12) { c.x = clamp(c.x, -12, 11.5); c.dir *= -1; c.wait = 5; }
  }

  // ---------- water and wild meshes, rebuilt when their level changes ----------
  var built = { wild:-1, well:-1, press:-1, cart:-1, hives:-1 }, wild = {}, water = {};
  // ---- hives and bees ----
  var hive = hiveMeshes(), bee = beeMeshes(), hives = [], bees = [], HY = 0;
  var POLLEN = { louz:1, lemon:1, orange:1, rumman:1, maramiya:1, zaatar:1, mint:1, babounej:1, anemone:1, cyclamen:1, iris:1, khubeiza:1, summaq:1, sabr:1, kharroub:1 };
  function buildHives(n) {
    hives = []; HY = S.groundY(HIVE[0], HIVE[2]);
    var rows = [5, 4, 3, 2], k = 0;
    for (var r = 0; r < rows.length && k < n; r++) for (var i = 0; i < rows[r] && k < n; i++, k++) {
      hives.push([HIVE[0] + (i - (rows[r] - 1) / 2) * 0.54, HY + 0.57 + r * 0.46, HIVE[2], 0.03 * Math.sin(k * 7.1)]);
    }
  }
  function hiveMouth(i) { var h = hives[i % Math.max(1, hives.length)] || [HIVE[0], HY + 0.6, HIVE[2]]; return [h[0], h[1] - 0.13, h[2] + 0.62]; }
  // flowers worth visiting right now: terrace plants in bloom first, any bee plant otherwise
  function forage(st, x) {
    var open = [], any = [];
    for (var k in st.plants) {
      var pl = st.plants[k], sp = SPECIES_BY_ID[pl.id]; if (!POLLEN[pl.id] || pl.g < 1) continue;
      any.push(+k); if (phenology(sp, x).bloom > 0.25) open.push(+k);
    }
    return open.length ? open : any;
  }
  function beeTarget(b, list) {
    var pi = list[Math.floor(R() * list.length)], p = S.plots[pi], g = api.gfx(pi), top = g ? g.top : 0.8, rad = g ? Math.min(g.rad || 0.6, 1.6) : 0.6;
    var a = R() * 6.283, d = rad * (0.4 + R() * 0.6);
    return [p.x + Math.cos(a) * d, p.y + top * (0.45 + R() * 0.5), p.z + Math.sin(a) * d];
  }
  function stepBees(dt, t, st) {
    var u = st.up, x = api.seasonX ? api.seasonX() : 0, si = Math.floor(x) % 4;
    var want = u.hives ? Math.round(Math.min(10 + u.hives * 4, 64) * [1, 0.85, 0.45, 0.5][si]) : 0;
    var wildWant = Math.round(Math.min(Math.max(0, (u.wild || 0) - 1) * 2, 14) * [1, 0.8, 0.4, 0.1][si]);
    var list = forage(st, x);
    while (bees.length < want + wildWant) bees.push({ wild:bees.length >= want, s:'in', w:R() * 4, p:null, a:null, b:null, f:0, h:bees.length, yaw:0 });
    if (bees.length > want + wildWant) bees.length = want + wildWant;
    for (var i = 0; i < bees.length; i++) bees[i].wild = i >= want;
    if (!list.length) return;
    bees.forEach(function (b) {
      if (b.s === 'in') {                          // resting in the hive (or, for wild bees, in a crack in the wall)
        b.w -= dt; if (b.w > 0) return;
        b.a = b.p || (b.wild ? beeTarget(b, list) : hiveMouth(b.h)); b.b = beeTarget(b, list); b.s = 'go'; b.f = 0; b.p = b.a.slice();
        b.len = Math.max(0.5, Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1], b.b[2] - b.a[2]));
      } else if (b.s === 'go' || b.s === 'back') {
        b.f += dt * 3.2 / b.len;
        var f = Math.min(1, b.f), e = f * f * (3 - 2 * f), lift = Math.sin(f * Math.PI) * Math.min(2.5, b.len * 0.18);
        var np = [mix(b.a[0], b.b[0], e) + Math.sin(t * 7 + b.h) * 0.04, mix(b.a[1], b.b[1], e) + lift + Math.sin(t * 11 + b.h * 2) * 0.03, mix(b.a[2], b.b[2], e) + Math.cos(t * 6 + b.h) * 0.04];
        b.yaw = Math.atan2(np[0] - b.p[0], np[2] - b.p[2]); b.p = np;
        if (f >= 1) { if (b.s === 'back') { b.s = 'in'; b.w = 2 + R() * 4; b.p = null; } else { b.s = 'feed'; b.w = 4 + R() * 6; b.home = b.b.slice(); } }
      } else if (b.s === 'feed') {                 // working the flowers: short hops and hovering
        b.w -= dt;
        var q = t * 2.3 + b.h * 1.7, np2 = [b.home[0] + Math.sin(q) * 0.28 + Math.sin(q * 2.7) * 0.08, b.home[1] + Math.sin(q * 1.9) * 0.10, b.home[2] + Math.cos(q * 1.3) * 0.28];
        b.yaw = Math.atan2(np2[0] - b.p[0], np2[2] - b.p[2]); b.p = np2;
        if (b.w <= 0) {
          if (b.wild || R() < 0.35) { b.a = b.p.slice(); b.b = b.wild ? beeTarget(b, list) : hiveMouth(b.h); b.s = b.wild ? 'go' : 'back'; }
          else { b.a = b.p.slice(); b.b = beeTarget(b, list); b.s = 'go'; }
          b.f = 0; b.len = Math.max(0.5, Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1], b.b[2] - b.a[2]));
        }
      }
    });
  }
  L.HIVE = HIVE;
  L.honeyAt = function () { return [HIVE[0], (HY || S.groundY(HIVE[0], HIVE[2])) + 2.6, HIVE[2]]; };
  L.bees = function () { return bees; };

  // ---- the olive harvest (موسم الزيتون) ----
  // Late autumn the family comes out: tarps under every olive, sticks beating the branches, children
  // picking up from the sheets, a ladder in the old tree, sacks filling, and tea on a fire by the house.
  var hv = (function () {
    // a stick in three poses: raised into the crown, coming down, striking
    function stick(tip) { return up(rod([0, 1.12, 0.16], tip, 0.022, 4)); }
    var ladder = new ENG.MeshBuilder();
    [-0.24, 0.24].forEach(function (x, k) { box(ladder, x, 1.55, 0.5, 0.06, 3.2, 0.06, 0.32, k); });
    var lad = [up(ladder.finish())], rungs = [];
    for (var i = 0; i < 8; i++) { var y = 0.3 + i * 0.38; rungs.push(rod([-0.24, y, y * 0.33], [0.24, y, y * 0.33], 0.025, 4)); }
    lad.push(up(combine(rungs)));
    var sack = up(combine([orb([0, 0.30, 0], 0.27, 1.25), tube(function (s) { return [0, 0.62 + s * 0.12, 0]; }, function (s) { return 0.09 + s * 0.05; }, 7, 1)]));
    var olive = up(orb([0, 0, 0], 1, 1.25));
    var stones = [], r = rng(31);
    for (i = 0; i < 8; i++) { var a = i / 8 * 6.283; stones.push(orb([Math.cos(a) * 0.42, 0.06, Math.sin(a) * 0.42], 0.11 + r() * 0.04, 0.7)); }
    var flame = up(tube(function (s) { return [Math.sin(s * 5) * 0.03, s * 0.55, 0]; }, function (s) { return 0.16 * (1 - s) * (0.6 + 0.4 * Math.sin(s * 3.1)); }, 6, 4));
    var kettle = up(combine([orb([0, 0.62, 0], 0.15, 1.1), rod([0.1, 0.62, 0], [0.26, 0.74, 0], 0.025, 4), tube(function (s) { return [0, 0.74 + s * 0.06, 0]; }, function () { return 0.06; }, 6, 1)]));
    var trivet = up(combine([rod([-0.3, 0, -0.2], [0, 0.48, 0], 0.02, 3), rod([0.3, 0, -0.2], [0, 0.48, 0], 0.02, 3), rod([0, 0, 0.32], [0, 0.48, 0], 0.02, 3)]));
    var crate = new ENG.MeshBuilder(); box(crate, 0, 0.17, 0, 0.62, 0.34, 0.42, 0, 1); box(crate, 0, 0.36, 0.2, 0.62, 0.05, 0.03, 0, 2); box(crate, 0, 0.36, -0.2, 0.62, 0.05, 0.03, 0, 3);
    var ap = [], ra = rng(77); for (i = 0; i < 9; i++) ap.push(orb([(i % 3 - 1) * 0.18 + (ra() - 0.5) * 0.04, 0.38 + ra() * 0.03, (Math.floor(i / 3) - 1) * 0.12], 0.075, 0.92));
    return { crate:up(crate.finish()), apples:up(combine(ap)), sticks:[stick([0, 3.55, 1.05]), stick([0, 3.15, 1.75]), stick([0, 2.45, 2.25])], ladder:lad, sack:sack, olive:olive, stones:up(combine(stones)), flame:flame, kettle:kettle, trivet:trivet };
  })();
  var FIRE = [-14.4, 0, 15.4], TARP = [[0.20,0.40,0.62],[0.26,0.50,0.34],[0.82,0.79,0.70],[0.60,0.20,0.18]];
  var harvest = { on:false, key:'', trees:[], crew:[], f:0, sitters:[] };
  function person(i, kind) { var r = rng(7700 + i * 53), o = outfit(r, kind); o.ph = r(); return o; }
  // keep a sheet on its own terrace: between this wall's top edge and the foot of the wall behind
  function onTerrace(p, x, z) { if (p.t == null || p.t < 0) return z; return clamp(z, S.frontZ(p.t + 1, x) + 0.35, S.frontZ(p.t, x) - 0.3); }
  function gyAt(p, x, z) { return p.t != null && p.t >= 0 ? p.y : S.groundY(x, z) - 0.02; }
  function tarpMesh(p, R, seed) {
    var b = new ENG.MeshBuilder(), N = 20, rings = 4, ids = [], r = rng(seed);
    var wob = []; for (var k = 0; k < N; k++) wob.push(0.9 + r() * 0.2);
    for (var q = 0; q <= rings; q++) {
      ids[q] = [];
      for (k = 0; k <= N; k++) {
        var a = k / N * 6.283, rr = R * (q / rings) * wob[k % N] * (1 + 0.12 * Math.cos(a * 2 + seed)), x = p.x + Math.cos(a) * rr, z = onTerrace(p, x, p.z + Math.sin(a) * rr);
        ids[q][k] = b.add([x, gyAt(p, x, z) + 0.035 + (q === rings ? 0.05 * Math.max(0, Math.sin(a * 3 + seed)) : 0.01 * Math.sin(a * 5 + q)), z], [k / N, q / rings]);
      }
    }
    for (q = 0; q < rings; q++) for (k = 0; k < N; k++) b.quad(ids[q][k], ids[q + 1][k], ids[q + 1][k + 1], ids[q][k + 1]);
    return up(b.finish());
  }
  function olivesOn(p, R, seed) {
    // olives already beaten down onto the sheet, in five batches that show as the harvest goes on
    var r = rng(seed), out = [];
    for (var c = 0; c < 5; c++) {
      var list = [];
      for (var i = 0; i < 16; i++) { var a = r() * 6.283, d = Math.sqrt(r()) * R * 0.85, ox = p.x + Math.cos(a) * d; var oz = onTerrace(p, ox, p.z + Math.sin(a) * d) - 0.05 * Math.sign(Math.sin(a)); list.push(orb([ox, gyAt(p, ox, oz) + 0.06, oz], 0.032 + r() * 0.01, 1.2)); }
      out.push(up(combine(list)));
    }
    return out;
  }
  function setupHarvest(info) {
    var apple = info.kind === 'apple';
    harvest.kind = info.kind || 'olive';
    harvest.trees.forEach(function (T) { if (T.tarp) ENG.free(T.tarp); T.olives.forEach(function (m) { ENG.free(m); }); });
    harvest.trees = []; harvest.crew = [];
    var list = info.trees.slice(0, 9).map(function (pi) { var g = api.gfx(pi); return { pi:pi, p:S.plots[pi], rad:g ? clamp(g.rad || 1.5, 1.2, 3.4) : 1.6, top:g ? g.top : 3 }; });
    (info.grove || []).forEach(function (b, k) { list.push({ pi:1000 + k, p:{ x:b.x, y:b.y, z:b.z, t:-1 }, rad:clamp(b.r, 1.4, 3.4), top:b.h }); });
    list.forEach(function (L0, n) {
      var pi = L0.pi, p = L0.p, rad = L0.rad, top = L0.top;
      var a0 = (pi * 2.39) % 6.283, T = { pi:pi, p:p, rad:rad, top:top, apple:apple, tarp:apple ? null : tarpMesh(p, rad * 1.05, pi * 13 + 1), col:TARP[n % TARP.length], olives:apple ? [] : olivesOn(p, rad * 1.05, pi * 7 + 3), a0:a0, ph:(n * 0.37) % 1 };
      harvest.trees.push(T);
      // one beating the branches, one gathering from the sheet, and a ladder in the biggest tree
      var bx = p.x + Math.cos(a0) * rad * 0.78, bz = onTerrace(p, bx, p.z + Math.sin(a0) * rad * 0.78);
      if (apple) {
        // apples are picked by hand: one up a ladder, one below with a basket
        var la = a0 - 1.9, lx0 = p.x + Math.cos(la) * Math.max(0.9, rad * 0.55), lz0 = onTerrace(p, lx0, p.z + Math.sin(la) * Math.max(0.9, rad * 0.55));
        harvest.crew.push({ role:'ladder', T:T, x:lx0, z:lz0, y:p.y, yaw:Math.atan2(p.x - lx0, p.z - lz0), who:person(n * 3 + 2, n % 2) });
        harvest.crew.push({ role:'basket', T:T, x:bx, z:bz, y:p.y, yaw:Math.atan2(p.x - bx, p.z - bz), who:person(n * 3, n % 3 === 1 ? 1 : 0) });
        return;
      }
      harvest.crew.push({ role:'beat', T:T, x:bx, z:bz, y:p.y, yaw:Math.atan2(p.x - bx, p.z - bz), who:person(n * 3, n % 3 === 1 ? 1 : 0) });
      var px = p.x + Math.cos(a0 + 2.3) * rad * 0.5, pz = onTerrace(p, px, p.z + Math.sin(a0 + 2.3) * rad * 0.5);
      harvest.crew.push({ role:'pick', T:T, x:px, z:pz, y:p.y, yaw:Math.atan2(px - p.x, pz - p.z) + 2.6, who:person(n * 3 + 1, n % 2 ? 2 : 0) });
      if (top > 4.2 || n === 0) {
        var lx = p.x + Math.cos(a0 - 1.9) * 1.05, lz = onTerrace(p, lx, p.z + Math.sin(a0 - 1.9) * 1.05);
        harvest.crew.push({ role:'ladder', T:T, x:lx, z:lz, y:p.y, yaw:Math.atan2(p.x - lx, p.z - lz), who:person(n * 3 + 2, 1) });
      }
    });
    var fy = S.groundY(FIRE[0], FIRE[2]);
    harvest.sitters = [0, 1, 2].map(function (i) { var a = 0.6 + i * 2.0, x = FIRE[0] + Math.cos(a) * 1.05, z = FIRE[2] + Math.sin(a) * 1.05; return { x:x, z:z, y:fy, yaw:Math.atan2(FIRE[0] - x, FIRE[2] - z), who:person(90 + i, i === 2 ? 2 : i) }; });
    harvest.fy = fy;
  }
  // called every frame by the game with { on, f (0..1 through the season), trees:[olive plots] }
  L.harvest = function (info, dt, t) {
    var key = info.on ? (info.kind || 'olive') + info.trees.join(',') + '|' + (info.grove || []).length : '';
    if (key !== harvest.key) { harvest.key = key; if (info.on) setupHarvest(info); else { harvest.trees.forEach(function (T) { if (T.tarp) ENG.free(T.tarp); T.olives.forEach(function (m) { ENG.free(m); }); }); harvest.trees = []; harvest.crew = []; } }
    harvest.on = info.on; harvest.f = info.f;
    if (!info.on) return;
    harvest.trees.forEach(function (T) {
      var c = (t / 1.25 + T.ph) % 1;
      if (!T.apple && T.lastC != null && T.lastC < 0.62 && c >= 0.62 && api.knock) api.knock([T.p.x, T.p.y + T.top * 0.6, T.p.z]);
      T.lastC = c;
    });
  };
  L.harvestOn = function () { return harvest.on; };
  function drawHarvest(t) {
    if (!harvest.on) return;
    var f = harvest.f, gl = ENG.gl;
    harvest.trees.forEach(function (T) {
      if (T.apple) {
        // crates filling up beside the tree
        var nc = Math.min(4, 1 + Math.floor(f * 4.5));
        for (var ci = 0; ci < nc; ci++) {
          var ca = T.a0 + 3.2 + ci * 0.5, cx = T.p.x + Math.cos(ca) * (T.rad * 0.9 + 0.4), cz = onTerrace(T.p, cx, T.p.z + Math.sin(ca) * (T.rad * 0.9 + 0.4)), cy = gyAt(T.p, cx, cz);
          ENG.draw(hv.crate, [0.58,0.44,0.28], [0.72,0.58,0.38], 10, { off:[cx, cy, cz, 1], yaw:ca });
          if (ci < nc - 1 || f > 0.5) ENG.draw(hv.apples, [0.72,0.08,0.08], [0.94,0.60,0.20], 7, { off:[cx, cy, cz, 1], yaw:ca });
        }
        return;
      }
      ENG.draw(T.tarp, T.col, M.mixVec(T.col, [1,1,1], 0.25), 0, { ao:1 });
      var shown = Math.min(5, Math.floor(f * 6) + 1);
      for (var k = 0; k < shown; k++) ENG.draw(T.olives[k], [0.14,0.10,0.13], [0.30,0.22,0.24], 7);
      // sacks along the edge of the sheet, filling up through the season
      var ns = Math.min(4, Math.floor(f * 5));
      for (k = 0; k < ns; k++) { var a = T.a0 + 3.4 + k * 0.42, sx = T.p.x + Math.cos(a) * (T.rad * 1.12 + 0.2), sz = onTerrace(T.p, sx, T.p.z + Math.sin(a) * (T.rad * 1.12 + 0.2)); ENG.draw(hv.sack, [0.62,0.52,0.36], [0.74,0.64,0.46], 0, { off:[sx, T.p.y, sz, 0.9 + (k % 2) * 0.12], yaw:a }); }
      // olives knocked loose fall after each strike
      var c = (t / 1.25 + T.ph) % 1, ft = (c - 0.62) / 0.34;
      if (ft > 0 && ft < 1) for (k = 0; k < 7; k++) {
        var aa = k * 2.39 + T.pi, dd = T.rad * (0.25 + 0.5 * ((k * 0.618) % 1)), y0 = T.p.y + T.top * (0.55 + 0.25 * ((k * 0.37) % 1));
        var yy = y0 - (y0 - T.p.y - 0.06) * Math.min(1, ft * ft * (1.2 + (k % 3) * 0.3));
        ENG.draw(hv.olive, [0.16,0.10,0.14], [0.30,0.20,0.22], 7, { off:[T.p.x + Math.cos(aa) * dd, yy, T.p.z + Math.sin(aa) * dd, 0.035] });
      }
    });
    harvest.crew.forEach(function (c) {
      var w = c.who, T = c.T;
      if (c.role === 'beat') {
        var cyc = (t / 1.25 + T.ph) % 1, pose = cyc < 0.45 ? 0 : cyc < 0.62 ? 1 : cyc < 0.8 ? 2 : 1;
        var off = [c.x, c.y + (pose === 2 ? -0.03 : 0), c.z, 1];
        drawPerson(people, w, off, c.yaw, 'hold');
        ENG.draw(hv.sticks[pose], [0.50,0.40,0.26], [0.62,0.50,0.34], 10, { off:off, yaw:c.yaw });
      } else if (c.role === 'basket') {
        drawPerson(people, w, [c.x, c.y, c.z, 1], c.yaw);
        ENG.draw(jar, [0.62,0.48,0.30], [0.74,0.60,0.40], 10, { off:[c.x + Math.sin(c.yaw + 1.2) * 0.32, c.y + 0.55, c.z + Math.cos(c.yaw + 1.2) * 0.32, 0.6] });
      } else if (c.role === 'pick') {
        // kneeling on the sheet, reaching down and dropping olives into a bucket
        var reach = Math.max(0, Math.sin(t * 2.2 + w.ph * 6)) * 0.08;
        drawPerson(people, w, [c.x, c.y - 0.42 - reach, c.z, 1], c.yaw, 'down');
        ENG.draw(jar, [0.30,0.32,0.34], [0.46,0.48,0.50], 0, { off:[c.x + Math.sin(c.yaw) * 0.45, c.y, c.z + Math.cos(c.yaw) * 0.45, 0.55] });
      } else {
        ENG.draw(hv.ladder[0], [0.52,0.42,0.28], [0.64,0.52,0.36], 10, { off:[c.x, c.y, c.z, 1], yaw:c.yaw });
        ENG.draw(hv.ladder[1], [0.52,0.42,0.28], [0.64,0.52,0.36], 10, { off:[c.x, c.y, c.z, 1], yaw:c.yaw });
        var sway = Math.sin(t * 1.3 + w.ph * 5) * 0.03;
        drawPerson(people, w, [c.x + Math.sin(c.yaw) * 0.42, c.y + 1.15 + sway, c.z + Math.cos(c.yaw) * 0.42, 1], c.yaw, Math.sin(t * 1.7 + w.ph * 5) > 0 ? 'reach' : 'reach2');
      }
    });
    // tea on the fire by the house
    var fx = FIRE[0], fz = FIRE[2], fy = harvest.fy;
    ENG.draw(hv.stones, [0.56,0.52,0.46], [0.68,0.64,0.56], 3, { off:[fx, fy, fz, 1] });
    ENG.draw(hv.trivet, [0.12,0.10,0.09], [0.2,0.18,0.16], 0, { off:[fx, fy, fz, 1] });
    ENG.draw(hv.kettle, [0.10,0.09,0.08], [0.26,0.24,0.22], 7, { off:[fx, fy, fz, 1] });
    for (var k = 0; k < 3; k++) { var fl = 0.75 + 0.3 * Math.sin(t * (9 + k * 3) + k * 2); ENG.draw(hv.flame, k ? [1.0,0.62,0.16] : [1.0,0.86,0.40], [1,0.9,0.5], 9, { off:[fx + (k - 1) * 0.1, fy + 0.04, fz + (k % 2) * 0.08, fl], yaw:t * 2 + k }); }
    harvest.sitters.forEach(function (c) { drawPerson(people, c.who, [c.x, c.y - 0.55, c.z, 1], c.yaw, 'lap'); });
    gl.depthMask(false);
    for (k = 0; k < 8; k++) { var u = (t * 0.2 + k / 8) % 1; ENG.draw(spark, [0.86,0.85,0.82], [0.9,0.9,0.88], 9, { off:[fx + Math.sin(u * 5 + k) * 0.3 * u, fy + 0.8 + u * 3.0, fz + u * 0.7, 0.06 + u * 0.22], alpha:0.16 * (1 - u) * Math.min(1, u * 5) }); }
    gl.depthMask(true);
  }
  function inGrass(x, z) {
    if (Math.abs(x) < S.HALF + 1 && z < S.frontZ(0, clamp(x, -S.HALF, S.HALF)) + 0.6 && z > S.frontZ(S.TERR, clamp(x, -S.HALF, S.HALF)) - 0.5) return false;
    if (Math.hypot(x - DOOR[0], z - 8.5) < 4.5 || Math.hypot(x - WELL[0], z - WELL[2]) < 2.2 || Math.hypot(x - PRESS[0], z - PRESS[2]) < 2.6) return false;
    return true;
  }
  // ---- wall and meadow plants, made from the same parts as the terrace plants ----
  var add = M.add, mul = M.mul, norm = M.norm, cross = M.cross, leaf = ENG.createTreeLeafMesh, outline = ENG.outlineLeaf, faceLeaf = ENG.faceLeaf;
  var ROUND = []; for (var ri = 0; ri < 12; ri++) { var ra = ri / 12 * Math.PI * 2; ROUND.push([Math.sin(ra) * 0.5, 0.5 - Math.cos(ra) * 0.5]); }
  function frame(fd) { var u1 = cross(fd, [0,1,0]); if (M.dot(u1, u1) < 0.01) u1 = [1,0,0]; u1 = norm(u1); return [u1, cross(fd, u1)]; }
  function caper(A, n, r, o) {
    var side = norm(cross([0,1,0], n)), k = 5 + Math.floor(r() * 4);
    for (var i = 0; i < k; i++) {
      var spread = r() * 2 - 1, droop = 0.25 + r() * 0.9, len = 0.32 + r() * 0.55;
      var d = norm(add(add(mul(n, 0.8), mul(side, spread)), [0, 0.15 - droop * 0.5, 0]));
      var path = (function (d, len, droop) { return function (t) { return add(add(A, mul(d, len * t)), [0, -t * t * len * droop * 0.7, 0]); }; })(d, len, droop);
      o.caperStem.push(tube(path, function (t) { return 0.013 * (1 - t * 0.5); }, 3, 4, side));
      var nl = Math.max(3, Math.floor(len / 0.075));
      for (var j = 1; j <= nl; j++) {
        var t = j / nl, p = path(t), alt = j % 2 ? 1 : -1;
        var ax = norm(add(add(mul(side, alt * 0.8), mul(n, 0.45)), [0, 0.3, 0])), f = faceLeaf(ax, d), sz = 0.045 + 0.03 * (1 - t * 0.4) + r() * 0.02;
        o.caperLeaf.push(outline(p, ax, f.w, f.n, sz * 1.5, sz * 1.45, ROUND, 0.03));
      }
      if (r() < 0.45) o.caperBud.push(orb(path(0.75), 0.022, 1.25));
      if (r() < 0.62) {
        var c = path(1.0), fd = norm(add(n, [0, 0.35, 0])), uv = frame(fd);
        for (var q = 0; q < 4; q++) {
          var pa = q / 4 * Math.PI * 2 + r(), pax = norm(add(add(mul(uv[0], Math.cos(pa)), mul(uv[1], Math.sin(pa))), mul(fd, 0.25)));
          var pf = faceLeaf(pax, uv[0]);
          o.caperPetal.push(leaf(c, pax, pf.w, pf.n, 0.085, 0.062, pa, 1));
        }
        for (q = 0; q < 16; q++) {
          var sa = r() * Math.PI * 2, sr = 0.25 + r() * 0.55, sd = norm(add(fd, add(mul(uv[0], Math.cos(sa) * sr), mul(uv[1], Math.sin(sa) * sr)))), sl = 0.08 + r() * 0.06;
          o.caperStamen.push(tube((function (c, sd, sl) { return function (t) { return add(c, mul(sd, sl * t)); }; })(c, sd, sl), function () { return 0.0035; }, 3, 1));
        }
      }
    }
  }
  function fern(A, n, r, o) {
    var side = norm(cross([0,1,0], n)), k = 5 + Math.floor(r() * 3);
    for (var i = 0; i < k; i++) {
      var d0 = norm(add(add(mul(n, 0.65), mul(side, (r() * 2 - 1) * 0.9)), [0, 0.55, 0])), len = 0.28 + r() * 0.22;
      var path = (function (d0, len) { return function (t) { return add(add(A, mul(d0, len * t)), [0, -t * t * len * 0.6, 0]); }; })(d0, len);
      o.fernStem.push(tube(path, function () { return 0.006; }, 3, 4, side));
      for (var t = 0.18; t <= 1.0; t += 0.11) for (var sgn = -1; sgn <= 1; sgn += 2) {
        var p = path(t), ax = norm(add(mul(side, sgn), add(mul(d0, 0.35), [0, 0.1, 0]))), f = faceLeaf(ax, d0), sz = 0.05 * (1 - t * 0.5) + 0.018;
        o.fern.push(outline(p, ax, f.w, f.n, sz * 1.2, sz * 1.3, ROUND, 0.02));
      }
    }
  }
  function vine(A, n, r, o, key) {
    var side = norm(cross([0,1,0], n)), strands = 2 + Math.floor(r() * 2);
    for (var i = 0; i < strands; i++) {
      var len = 0.55 + r() * 0.95, ph = r() * 6, off = (r() - 0.5) * 0.5;
      var path = (function (len, ph, off) { return function (t) { return add(A, add(mul(side, off + Math.sin(t * 6 + ph) * 0.10), add(mul(n, 0.06 + Math.sin(t * 3.1 + ph) * 0.03), [0, -t * len, 0]))); }; })(len, ph, off);
      o.vineStem.push(tube(path, function (t) { return 0.012 * (1 - t * 0.6); }, 3, 8, side));
      var nl = Math.floor(len / 0.075);
      for (var j = 0; j < nl; j++) {
        var t = (j + 0.5) / nl, p = path(t), alt = j % 2 ? 1 : -1;
        var ax = norm(add(add(mul(side, alt * 0.6), mul(n, 0.7)), [0, -0.25, 0])), f = faceLeaf(ax, side), sz = 0.10 + r() * 0.06 - t * 0.03;
        o[key].push(outline(p, ax, f.w, f.n, sz, sz * 0.9, ENG.PTS.grape, 0.03));
      }
    }
    // and it creeps back along the earth on top
    for (j = 0; j < 7; j++) {
      var cp = add(A, add(mul(side, (j - 3) * 0.16), add(mul(n, -0.12 - r() * 0.3), [0, 0.12, 0]))), cax = norm(add(mul(n, 0.4), [0, 0.8, 0])), cf = faceLeaf(cax, side), cs = 0.10 + r() * 0.05;
      o[key].push(outline(cp, cax, cf.w, cf.n, cs, cs * 0.9, ENG.PTS.grape, 0.03));
    }
  }
  function meadowFlower(at, r, o, kind) {
    var h = 0.16 + r() * 0.24, top = add(at, [(r() - 0.5) * 0.06, h, (r() - 0.5) * 0.06]);
    o.mStem.push(tube((function (a, b) { return function (t) { return M.mixVec(a, b, t); }; })(at, top), function () { return 0.008; }, 3, 1));
    var petals = kind === 'purple' ? 5 : kind === 'red' ? 6 : kind === 'pink' ? 5 : 11, plen = kind === 'red' ? 0.07 : kind === 'purple' ? 0.045 : 0.06;
    var fd = norm([r() - 0.5, 1.6, r() - 0.5]), uv = frame(fd);
    for (var q = 0; q < petals; q++) {
      var pa = q / petals * Math.PI * 2, ax = norm(add(add(mul(uv[0], Math.cos(pa)), mul(uv[1], Math.sin(pa))), mul(fd, kind === 'red' ? 0.45 : 0.12))), f = faceLeaf(ax, uv[0]);
      o['m_' + kind].push(leaf(top, ax, f.w, f.n, plen, plen * (petals > 6 ? 0.32 : 0.6), pa, 1));
    }
    o[kind === 'red' || kind === 'purple' ? 'mHeartDark' : 'mHeart'].push(orb(add(top, mul(fd, 0.01)), kind === 'purple' ? 0.012 : 0.022, 0.7));
  }
  function buildWild(lv) {
    for (var k in wild) ENG.free(wild[k]);
    wild = {};
    if (lv <= 0) return;
    var r = rng(5150), o = { caperStem:[], caperLeaf:[], caperBud:[], caperPetal:[], caperStamen:[], fernStem:[], fern:[], vineStem:[], vineG:[], vineY:[], vineR:[], mStem:[], m_yellow:[], m_white:[], m_purple:[], m_red:[], m_pink:[], mHeart:[], mHeartDark:[], tuft:[] }, cyc = [];
    var phone = window.ZT_DEVICE.portable, q = phone ? 0.5 : 1;
    function wallSpot(t, edge) {
      for (var tries = 0; tries < 8; tries++) {
        var x = (r() * 2 - 1) * (S.HALF - 1); if (Math.abs(x - STX) < 1.6) continue;
        var y0 = t === 0 ? 0 : S.topY(t - 1), y1 = S.topY(t), fz = S.frontZ(t, x), nrm = norm([0.024 * x, 0, 1]);
        if (edge) return { A:[x, y1 + 0.02, fz + 0.12], n:nrm, x:x };
        return { A:[x, y0 + (y1 - y0) * (0.30 + r() * 0.55), fz + 0.10], n:nrm, x:x };
      }
      return null;
    }
    var nCaper = Math.round(Math.min(55, (lv - 1) * 5) * q), nFern = Math.round(Math.min(30, Math.max(0, lv - 2) * 3) * q), nCyc = Math.round(Math.min(30, lv * 3) * q), nVine = Math.round(Math.min(30, Math.max(0, lv - 3) * 3.5) * q);
    ENG.leafStyle({ k:16, petiole:0.18, droop:0.04, cupMul:1.2, cup:0.2, curl:0 }, 301);
    for (var i = 0; i < nCaper; i++) { var w = wallSpot(Math.floor(r() * S.TERR)); if (w) caper(w.A, w.n, r, o); }
    ENG.leafStyle({ k:0, cupMul:1.0, droop:0.02 }, 401);
    for (i = 0; i < nFern; i++) { w = wallSpot(Math.floor(r() * S.TERR)); if (w) fern(w.A, w.n, r, o); }
    ENG.leafStyle({ k:17, petiole:0.3, droop:0.08, cupMul:1.3 }, 501);
    for (i = 0; i < nVine; i++) { w = wallSpot(1 + Math.floor(r() * (S.TERR - 1)), true); if (w) vine(w.A, w.n, r, o, ['vineG','vineG','vineY','vineR'][i % 4]); }
    var cs = SPECIES_BY_ID.cyclamen;
    ENG.leafStyle(cs.leaf, 601);
    for (i = 0; i < nCyc; i++) {
      w = wallSpot(Math.floor(r() * S.TERR)); if (!w) continue;
      var ledge = [w.A[0], w.A[1] - 0.06, w.A[2] + 0.02], parts = cs.build({ x:ledge[0], y:ledge[1], z:ledge[2], s:0.42 + r() * 0.2, seed:i * 1.7 + 0.3, seedInt:i * 13, full:0.8, leafS:1, bloom:1.2 }, 1.1);
      for (var pk in parts) if (parts[pk] && parts[pk].positions && parts[pk].positions.length) (cyc[pk] || (cyc[pk] = [])).push(parts[pk]);
    }
    ENG.leafStyle({ k:0, cup:0.25, droop:0.0, curl:0 }, 701);
    var kinds = ['yellow','yellow','white','white','purple','red','pink'], n = Math.round(Math.min(220, lv * 18) * q);
    for (i = 0; i < n; i++) {
      var near = r() < 0.7, x, z;
      if (near) { x = (r() * 2 - 1) * 34; z = r() < 0.5 ? S.frontZ(0, clamp(x, -S.HALF, S.HALF)) + 1.2 + r() * 14 : S.frontZ(S.TERR, clamp(x, -S.HALF, S.HALF)) - 1 - r() * 16; }
      else { x = (r() * 2 - 1) * 70; z = -60 + r() * 100; }
      if (!inGrass(x, z)) continue;
      var y = S.groundY(x, z), kind = kinds[Math.floor(r() * kinds.length)], m = 2 + Math.floor(r() * 3);
      for (var j = 0; j < 3; j++) { var ga = r() * Math.PI * 2, gax = norm([Math.cos(ga), 0.9, Math.sin(ga)]), gf = faceLeaf(gax, [-Math.sin(ga), 0, Math.cos(ga)]); o.tuft.push(leaf([x, y, z], gax, gf.w, gf.n, 0.22 + r() * 0.12, 0.03, ga, 0.6)); }
      for (j = 0; j < m; j++) meadowFlower([x + (r() - 0.5) * 0.45, y, z + (r() - 0.5) * 0.45], r, o, kind);
    }
    ENG.leafStyle(null);
    for (k in o) if (o[k].length) wild[k] = up(combine(o[k]));
    for (k in cyc) wild['cyc_' + k] = up(combine(cyc[k]));
  }
  function buildWater(lv) {
    for (var k in water) ENG.free(water[k]);
    water = {};
    if (lv >= 4) {
      var st = new ENG.MeshBuilder(), r = rng(31);
      for (var i = 0; i < 18; i++) { var a = i / 18 * Math.PI * 2; box(st, 12 + Math.cos(a) * 1.7, 0.18, 11.6 + Math.sin(a) * 1.25, 0.6, 0.38, 0.32, -a + Math.PI / 2, i); }
      water.poolStones = up(st.finish());
    }
  }
  function buildJars(n) {
    var list = [], r = rng(11);
    for (var i = 0; i < n; i++) {
      var a = i * 0.8 + 0.4, d = 1.8 + (i % 3) * 0.45;
      list.push([PRESS[0] + Math.cos(a) * d, PRESS[2] + Math.sin(a) * d, 0.75 + r() * 0.4]);
    }
    return list;
  }
  var pressJars = [];

  L.update = function (dt, t) {
    var st = api.st(), u = st.up;
    // cousins
    var nc = Math.min(u.cousins || 0, 8);
    while (cousins.length < nc) cousins.push(makeCousin(cousins.length));
    while (cousins.length > nc) { var gone = cousins.pop(); if (gone.target >= 0) delete claimed[gone.target]; }
    var speed = 2.0 * (1 + 0.12 * Math.max(0, (u.cousins || 0) - 4));
    cousins.forEach(function (c) { cousinStep(c, dt, speed); });
    if (S.homes.length) { var nightNow = api.night ? api.night() : 0; DAYX = api.day ? api.day() : 0.4; while (kids.length < NK) kids.push(makeKid(kids.length)); kids.forEach(function (c) { kidStep(c, Math.min(dt, 0.2), t, nightNow); });
      var dNow = api.day ? api.day() : 0.4; while (neigh.length < NN) neigh.push(makeNeigh(neigh.length)); neigh.forEach(function (n) { neighStep(n, Math.min(dt, 0.2), t, dNow, nightNow); });
      courtTick(dNow, nightNow); wedTick(Math.min(dt, 0.2), dNow); totTick(Math.min(dt, 0.2)); }
    // goats
    var ng = Math.min(Math.ceil((u.compost || 0) / 2), 9);
    while (goats.length < ng) goats.push(makeGoat(goats.length));
    goats.length = ng;
    goats.forEach(function (g) { goatStep(g, dt); });
    if (u.cart > 0) cartStep(dt);
    if (built.wild !== (u.wild || 0)) { built.wild = u.wild || 0; buildWild(built.wild); api.shadowDirty(); }
    if (built.hives !== (u.hives || 0)) { built.hives = u.hives || 0; buildHives(Math.min(built.hives + 1, 14)); api.shadowDirty(); }
    stepBees(Math.min(dt, 0.1), t, st);
    if (built.well !== (u.well || 0)) { built.well = u.well || 0; buildWater(built.well); }
    if (built.press !== (u.press || 0)) { built.press = u.press || 0; pressJars = buildJars(Math.min(built.press * 2, 18)); }
  };
  L.anyone = function () { return cousins.length > 0; };

  L.draw = function (S2, t) {
    var st = api.st(), u = st.up, gl = ENG.gl;
    var QL = api.lite ? api.lite() : 0;
    EYE = api.eye ? api.eye() : null; FAR2 = QL >= 3 ? 26 * 26 : PHONE ? 52 * 52 : 70 * 70; SEEN = api.seen || null;
    var flowerTone = S2.season === 1 || S2.season === 2 ? 0.45 : 0; // flowers fade and dry in summer and autumn
    // wild growth: meadow flowers, then everything living in the walls
    var dry = flowerTone * 0.4, mph = phenology(SPECIES_BY_ID.anemone, S2.x), meadowHide = [0, Math.max(0.001, 0.85 - mph.bloom * (0.3 + 0.7 * (api.open ? api.open() : 1)) * 0.85), 0, 0], cyph = phenology(SPECIES_BY_ID.cyclamen, S2.x);
    if (wild.tuft) ENG.draw(wild.tuft, M.mixVec(S2.g0, [0.22,0.36,0.14], 0.6), M.mixVec(S2.g1, [0.38,0.52,0.22], 0.5), 1);
    if (wild.mStem) ENG.draw(wild.mStem, M.mixVec([0.26,0.40,0.16], [0.50,0.44,0.26], dry), M.mixVec([0.36,0.50,0.22], [0.60,0.52,0.30], dry), 0);
    [['m_yellow',[0.98,0.78,0.10],[1.0,0.90,0.40]],['m_white',[0.97,0.96,0.92],[1,1,1]],['m_purple',[0.38,0.30,0.78],[0.58,0.50,0.92]],['m_red',[0.80,0.05,0.06],[0.95,0.20,0.12]],['m_pink',[0.90,0.44,0.62],[0.98,0.70,0.80]]].forEach(function (f) {
      if (!wild[f[0]]) return;
      ENG.draw(wild[f[0]], M.mixVec(f[1], [0.70,0.60,0.40], dry), M.mixVec(f[2], [0.80,0.70,0.48], dry), 1, { pheno:meadowHide });
    });
    if (wild.mHeart) ENG.draw(wild.mHeart, [0.96,0.72,0.08], [1,0.86,0.3], 7);
    if (wild.mHeartDark) ENG.draw(wild.mHeartDark, [0.10,0.06,0.08], [0.2,0.12,0.14], 7);
    if (wild.caperStem) ENG.draw(wild.caperStem, [0.46,0.28,0.28], [0.56,0.38,0.34], 0);
    if (wild.caperLeaf) ENG.draw(wild.caperLeaf, [0.28,0.44,0.32], [0.50,0.64,0.46], 1, { kind:16 });
    if (wild.caperBud) ENG.draw(wild.caperBud, [0.46,0.56,0.32], [0.62,0.70,0.40], 7);
    if (wild.caperPetal) ENG.draw(wild.caperPetal, [0.98,0.95,0.97], [0.95,0.76,0.88], 1);
    if (wild.caperStamen) ENG.draw(wild.caperStamen, [0.70,0.22,0.60], [0.86,0.40,0.74], 0);
    if (wild.fernStem) ENG.draw(wild.fernStem, [0.12,0.09,0.07], [0.20,0.15,0.10], 0);
    if (wild.fern) ENG.draw(wild.fern, [0.22,0.46,0.14], [0.48,0.66,0.26], 1);
    if (wild.vineStem) ENG.draw(wild.vineStem, [0.34,0.26,0.18], [0.44,0.34,0.24], 0);
    if (wild.vineG) ENG.draw(wild.vineG, [0.10,0.30,0.12], [0.26,0.46,0.18], 1, { kind:17 });
    if (wild.vineY) ENG.draw(wild.vineY, [0.40,0.50,0.14], [0.66,0.70,0.24], 1, { kind:17 });
    if (wild.vineR) ENG.draw(wild.vineR, [0.50,0.10,0.10], [0.74,0.30,0.14], 1, { kind:17 });
    var cc = SPECIES_BY_ID.cyclamen.col;
    ['stem','leaves','flowers'].forEach(function (pk) { if (wild['cyc_' + pk]) ENG.draw(wild['cyc_' + pk], cc[pk][0], cc[pk][1] || cc[pk][0], PART_MAT[pk], pk === 'leaves' ? { kind:13 } : pk === 'flowers' ? { pheno:[0, cyph.bloom < 0.999 ? Math.max(0.001, 1 - cyph.bloom) : 0, 0, 0] } : {}); });
    // water
    if (u.well >= 1) ENG.draw(disc, [0.10,0.24,0.30], [0.30,0.50,0.56], 13, { off:[WELL[0], 0.80, WELL[2], 0.88] });
    if (water.poolStones) { ENG.draw(water.poolStones, [0.74,0.70,0.60], [0.86,0.83,0.74], 3); ENG.draw(disc, [0.12,0.30,0.36], [0.34,0.56,0.60], 13, { off:[12, 0.22, 11.6, 1.6] }); }
    // press
    if (u.press >= 1) {
      ENG.draw(press.base, [0.76,0.72,0.62], [0.86,0.83,0.74], 3, { off:[PRESS[0], PRESS[1], PRESS[2], 1] });
      ENG.draw(press.wood, [0.46,0.34,0.22], [0.60,0.46,0.30], 10, { off:[PRESS[0], PRESS[1], PRESS[2], 1], yaw:t * (0.35 + 0.03 * Math.min(u.press, 15)) });
      ENG.draw(press.mill, [0.70,0.68,0.62], [0.82,0.80,0.74], 3, { off:[PRESS[0], PRESS[1], PRESS[2], 1], yaw:t * (0.35 + 0.03 * Math.min(u.press, 15)) });
      pressJars.forEach(function (j) { ENG.draw(jar, [0.62,0.32,0.20], [0.76,0.46,0.30], 0, { off:[j[0], 0, j[1], j[2]] }); });
    }
    // cart
    if (u.cart >= 1) {
      var c = cartState, z = 7.4, bob = Math.abs(Math.sin(c.step)) * 0.04, yaw = c.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      ENG.draw(donkey.body, [0.44,0.41,0.39], [0.56,0.53,0.50], 0, { off:[c.x, bob, z, 1], yaw:yaw });
      ENG.draw(donkey.pale, [0.82,0.80,0.76], [0.9,0.9,0.86], 0, { off:[c.x, bob, z, 1], yaw:yaw });
      var cx = c.x - c.dir * 2.2;
      ENG.draw(cart.wood, [0.46,0.34,0.22], [0.60,0.46,0.30], 10, { off:[cx, 0, z, 1], yaw:yaw });
      ENG.draw(cart.wheels, [0.32,0.24,0.16], [0.42,0.32,0.22], 10, { off:[cx, 0, z, 1], yaw:yaw });
      var nj = Math.min(1 + Math.floor(u.cart / 3), 6);
      for (var i = 0; i < nj; i++) ENG.draw(jar, [0.62,0.32,0.20], [0.76,0.46,0.30], 0, { off:[cx + ((i % 2) - 0.5) * 0.5 * (c.dir > 0 ? 0 : 0) + (c.dir > 0 ? -1 : 1) * (Math.floor(i / 2) - 1) * 0.45, 0.77, z + ((i % 2) - 0.5) * 0.55, 0.85] });
      gl.depthMask(false);
      ENG.draw(disc, [0.10,0.07,0.05], [0.1,0.07,0.05], 8, { off:[c.x, 0.03, z, 1.0], alpha:0.28 });
      ENG.draw(disc, [0.10,0.07,0.05], [0.1,0.07,0.05], 8, { off:[cx, 0.03, z, 1.2], alpha:0.28 });
      gl.depthMask(true);
    }
    // goats
    goats.forEach(function (g) {
      var y = S.groundY(g.x, g.z), bob = g.graze > 0 ? 0 : Math.abs(Math.sin(g.step)) * 0.05, sc = g.size;
      var sy = Math.sin(g.yaw), cy = Math.cos(g.yaw), headDown = g.graze > 0 ? 1 : 0;
      var hx = 0, hy = 0.80 - headDown * 0.52, hz = 0.52 + headDown * 0.08;
      ENG.draw(goat.body, g.col, M.mixVec(g.col, [0.4,0.36,0.32], 0.3), 0, { off:[g.x, y + bob, g.z, sc], yaw:g.yaw });
      var hp = [g.x + (cy * hx + sy * hz) * sc, y + bob + hy * sc, g.z + (-sy * hx + cy * hz) * sc];
      ENG.draw(goat.head, g.col, M.mixVec(g.col, [0.4,0.36,0.32], 0.3), 0, { off:[hp[0], hp[1], hp[2], sc], yaw:g.yaw });
      ENG.draw(goat.horn, [0.30,0.26,0.20], [0.46,0.40,0.32], 0, { off:[hp[0], hp[1], hp[2], sc], yaw:g.yaw });
      ENG.draw(goat.bell, [0.72,0.56,0.24], [0.9,0.76,0.4], 7, { off:[g.x, y + bob, g.z, sc], yaw:g.yaw });
    });
    // cousins
    cousins.forEach(function (c) {
      if (c.inside || (api.hide && api.hide(c.pos))) return;
      if (dancing(c)) { drawDancer(c, t); return; }
      var walking = (c.wait <= 0 && c.path.length) || c.wedWalk, bob = walking ? Math.abs(Math.sin(c.step)) * 0.05 : 0, reach = c.picking > 0 ? Math.sin(t * 9) * 0.03 : 0;
      var sw = Math.sin(c.step), pose = c.wave > 0 ? 'wave' : walking ? (sw > 0.3 ? 'walkA' : sw < -0.3 ? 'walkB' : 'rest') : c.picking > 0 ? (Math.sin(t * 5 + c.step) > 0 ? 'reach' : 'reach2') : 'rest';
      drawPerson(people, c, [c.pos[0], c.pos[1] + bob + reach, c.pos[2], 1], c.yaw, pose);
    });
    drawKids(t);
    drawNeigh(t);
    drawTots(t);
    drawWed(t);
    drawElders(st, t);
    // soft contact shadows under everyone who moves
    gl.depthMask(false);
    if (QL < 4) cousins.concat(kids, neigh, tots).forEach(function (c) { if (c.inside || (api.hide && api.hide(c.pos))) return; ENG.draw(disc, [0.10,0.07,0.05], [0.1,0.07,0.05], 8, { off:[c.pos[0], c.pos[1] + 0.04, c.pos[2], c.kind >= 2 ? 0.34 : 0.46], alpha:0.32 }); });
    goats.forEach(function (g) { ENG.draw(disc, [0.10,0.07,0.05], [0.1,0.07,0.05], 8, { off:[g.x, S.groundY(g.x, g.z) + 0.04, g.z, 0.55 * g.size], alpha:0.28 }); });
    gl.depthMask(true);
    // the hives, the honey shelf, and the bees
    if (u.hives >= 1) {
      var hb = [HIVE[0], HY, HIVE[2], 1];
      ENG.draw(hive.bed, [0.66,0.58,0.46], [0.76,0.69,0.56], 3, { off:hb });
      ENG.draw(hive.wood, [0.40,0.30,0.20], [0.52,0.40,0.26], 10, { off:hb });
      ENG.draw(hive.roof, [0.62,0.52,0.30], [0.76,0.66,0.40], 6, { off:hb, seed:2.2 });
      ENG.draw(hive.mud, [0.66,0.52,0.38], [0.76,0.62,0.46], 2, { off:hb, seed:3.3 });
      ENG.draw(hive.shelf, [0.46,0.34,0.22], [0.58,0.44,0.28], 10, { off:hb });
      hives.forEach(function (h, i) {
        ENG.draw(hive.pipe, [0.60,0.42,0.28], [0.72,0.54,0.38], 2, { off:[h[0], h[1], h[2], 1], yaw:h[3] });
        ENG.draw(hive.face, [0.70,0.58,0.44], [0.80,0.68,0.52], 3, { off:[h[0], h[1], h[2], 1], yaw:h[3] });
        ENG.draw(hive.hole, [0.06,0.04,0.03], [0.08,0.05,0.04], 9, { off:[h[0], h[1], h[2], 1], yaw:h[3] });
      });
      var nj = (st.jars || 0) % 7;
      for (var ji = 0; ji < nj; ji++) ENG.draw(jar, [0.86,0.56,0.10], [1.0,0.80,0.30], 7, { off:[HIVE[0] + 2.12 + (ji % 4) * 0.15, HY + 0.53, HIVE[2] + (ji < 4 ? 0 : 0.2) - 0.02, 0.42] });
    }
    drawHarvest(t);
    var flap = Math.floor(t * 60) % 2;
    var ey = api.eye ? api.eye() : null;
    bees.forEach(function (b) {
      if (!b.p) return;
      if (ey && Math.abs(b.p[0] - ey[0]) + Math.abs(b.p[1] - ey[1]) + Math.abs(b.p[2] - ey[2]) > 34) return;   // a bee is a few pixels at most from here
      var o = [b.p[0], b.p[1], b.p[2], 0.11];
      ENG.draw(bee.gold, [0.86,0.60,0.12], [0.98,0.78,0.26], 0, { off:o, yaw:b.yaw });
      ENG.draw(bee.dark, [0.10,0.07,0.05], [0.20,0.15,0.10], 0, { off:o, yaw:b.yaw });
      ENG.draw(flap ? bee.wUp : bee.wDown, [0.84,0.86,0.86], [0.96,0.97,0.98], 9, { off:o, yaw:b.yaw });
    });
  };
  // things that should throw a sun shadow (they don't move, or move slowly enough)
  L.cast = function () {
    var u = api.st().up;
    if (u.press >= 1) ENG.draw(press.base, [0,0,0], null, 0, { off:[PRESS[0], PRESS[1], PRESS[2], 1] });
    if (u.hives >= 1) { ENG.draw(hive.roof, [0,0,0], null, 0, { off:[HIVE[0], HY, HIVE[2], 1] }); hives.forEach(function (h) { ENG.draw(hive.pipe, [0,0,0], null, 0, { off:[h[0], h[1], h[2], 1], yaw:h[3] }); }); }
    ['caperLeaf','fern','vineG','vineY','vineR','cyc_leaves'].forEach(function (k) { if (wild[k]) ENG.draw(wild[k], [0,0,0]); });
  };
  L.reset = function () {
    wed.on = false; wed.kind = 'wed'; wed.ph = 0; wed.t = 0; wed.a = wed.b = null;
    wed.all = []; wed.force = wed.feastForce = false;
    court.ph = 0; court.done = false; court.a = court.b = null;
    tots.length = 0; kids.length = 0; neigh.length = 0; cousins.length = 0;
    claimed = {}; goats.length = 0; bees.length = 0;
    harvest.trees.forEach(function (T) { if (T.tarp) ENG.free(T.tarp); T.olives.forEach(function (m) { ENG.free(m); }); });
    harvest.trees = []; harvest.crew = []; harvest.sitters = []; harvest.on = false; harvest.key = '!';
  };
  return L;
};
})();

