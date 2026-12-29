
// The land around the terraces: a nature park.
// The terraces are the showcase. Whatever grows on them spreads into the valley the way it is really grown:
// olive groves on the hill, citrus rows below, a vineyard on the warm slope, a wheat field, prickly pear hedges,
// palms in the warm corner, drifts of herbs and flowers. Around and between all of it grows the wild hill itself:
// Kermes oak and terebinth woodland, a stand of Aleppo pine, garrigue of lentisk, thorny burnet, broom and rockrose,
// oleanders along a dry wadi, and grass everywhere that moves in the breeze. The wild fills in as the garden grows.
// Every kind is a few plant models merged into one mesh per part, rebuilt only when its count changes.
(function () {
'use strict';
var M = ENG.math, clamp = M.clamp, rng = M.rng, mix = M.mix, G = ENG.grow;
function C(r, g, b) { return [r, g, b]; }

// the wild hill's own plants (not grown on the terraces)
var NATIVE = [
  { id:'ballut', en:'Kermes oak', s:1.1, gMax:3.0, leaf:{ k:7, petiole:0.04, body:0.5, tipSharp:0.1, cup:0.16, droop:0.03, giants:0.15, teeth:6, toothD:0.22 },
    build:function (P, g) { return G.tree(P, g, { leafLen:0.85, leafWide:0.62, fruitEvery:0.55, fruitR:0.05, fruitSquash:1.3, reach:0.85, leafMul:1.3 }); },
    col:{ stem:[C(0.30,0.27,0.24), C(0.42,0.38,0.33)], leaves:[C(0.10,0.24,0.11), C(0.26,0.38,0.18)], fruit:[C(0.46,0.32,0.16), C(0.60,0.46,0.24)] } },
  { id:'butm', en:'Palestine terebinth', s:1.05, gMax:2.8, leaf:{ k:8, petiole:0.04, body:0.6, tipSharp:0.3, cup:0.1, droop:0.06, giants:0.2 },
    build:function (P, g) { return G.tree(P, g, { leafLen:1.1, leafWide:0.42, fruitEvery:0.4, fruitR:0.03, reach:1.0, leafMul:1.6, narrow:true }); },
    col:{ stem:[C(0.36,0.32,0.28), C(0.48,0.42,0.36)], leaves:[C(0.20,0.36,0.14), C(0.42,0.54,0.24)], fruit:[C(0.70,0.18,0.20), C(0.86,0.36,0.30)] } },
  { id:'sanawbar', en:'Aleppo pine', s:1.25, gMax:3.0, leaf:{ k:14, petiole:0, body:0.7, tipSharp:1.0, cup:0.0, droop:0.08, curl:0.1, ridge:0 },
    build:function (P, g) { return G.pine(P, g, { umbrella:window.REGION === 'lb' }); },
    col:{ stem:[C(0.46,0.41,0.37), C(0.62,0.56,0.50)], leaves:[C(0.24,0.36,0.15), C(0.46,0.56,0.26)], fruit:[C(0.50,0.30,0.16), C(0.64,0.42,0.24)] } },
  { id:'sarris', en:'Lentisk', s:1.0, gMax:1.7, leaf:{ k:7, petiole:0.02, body:0.5, tipSharp:0.05, cup:0.18, droop:0.02 },
    build:function (P, g) { return G.mint(P, g, { tall:0.75, splay:0.55, leafLen:0.75, leafWide:0.85 }); },
    col:{ stem:[C(0.36,0.24,0.20), C(0.46,0.32,0.26)], leaves:[C(0.12,0.28,0.12), C(0.28,0.40,0.18)], flowers:[C(0.62,0.18,0.20), C(0.80,0.30,0.26)] } },
  { id:'billan', en:'Thorny burnet', s:0.9, gMax:1.5, leaf:{ k:11, petiole:0, body:0.6, cup:0.12, droop:0.0 },
    build:function (P, g) { return G.mint(P, g, { tall:0.42, splay:0.75, leafLen:0.45, leafWide:0.55 }); },
    col:{ stem:[C(0.52,0.46,0.38), C(0.62,0.56,0.46)], leaves:[C(0.40,0.46,0.30), C(0.58,0.62,0.42)], flowers:[C(0.74,0.22,0.26), C(0.86,0.40,0.38)] } },
  { id:'qandoul', en:'Thorny broom', s:1.0, gMax:1.7, leaf:{ k:11, petiole:0, body:0.7, cup:0.08 },
    build:function (P, g) { return G.mint(P, g, { tall:1.15, splay:0.3, leafLen:0.5, leafWide:0.35 }); },
    col:{ stem:[C(0.24,0.36,0.16), C(0.34,0.46,0.22)], leaves:[C(0.26,0.40,0.18), C(0.40,0.52,0.24)], flowers:[C(0.98,0.80,0.08), C(1.0,0.90,0.30)] } },
  { id:'louf', en:'Pink rockrose', s:0.95, gMax:1.6, leaf:{ k:9, petiole:0.05, body:0.6, cup:0.2, wave:0.06, curl:0.5 },
    build:function (P, g) { return G.anemone(P, g, { many:6, petals:5, petalLen:0.20, petalWide:0.16, heart:0.04, tall:0.55, leafMul:1.8 }); },
    col:{ stem:[C(0.30,0.40,0.22)], leaves:[C(0.36,0.48,0.32), C(0.56,0.64,0.46)], flowers:[C(0.86,0.42,0.64), C(0.96,0.66,0.80)], hearts:[C(0.96,0.80,0.14)] } },
  { id:'difleh', en:'Oleander', s:1.15, gMax:1.9, leaf:{ k:14, petiole:0.02, body:0.6, tipSharp:0.5, cup:0.08, droop:0.08 },
    build:function (P, g) { return G.mint(P, g, { tall:1.7, splay:0.32, leafLen:1.7, leafWide:0.34 }); },
    col:{ stem:[C(0.30,0.40,0.22), C(0.40,0.50,0.28)], leaves:[C(0.14,0.32,0.16), C(0.30,0.46,0.24)], flowers:[C(0.94,0.44,0.62), C(0.99,0.70,0.80)] } }
];
// hawthorn, za'rour: white in April, small yellow fruit in autumn, on every stony hillside
NATIVE.push({ id:'zaarour', en:'Hawthorn', s:0.95, gMax:2.4, leaf:{ k:8, petiole:0.10, body:0.5, tipSharp:0.2, cup:0.1, droop:0.05, giants:0.2, teeth:5, toothD:0.3 },
    build:function (P, g) { return G.tree(P, g, { fruitR:0.045, fruitEvery:0.1, leafLen:0.8, leafWide:0.7, blossom:true, lobes:0.2, noRoots:true, reach:0.85 }); },
    col:{ stem:[C(0.32,0.27,0.23), C(0.44,0.38,0.32)], leaves:[C(0.22,0.40,0.16), C(0.44,0.58,0.26)], fruit:[C(0.90,0.66,0.14), C(0.98,0.80,0.30)], flowers:[C(0.98,0.97,0.94), C(1,1,1)] } });
if (window.REGION === 'lb') NATIVE.push(
  // the loquat by the house door, first fruit of the spring; and bay laurel in the damp of the valley
  { id:'akkidinya', en:'Loquat', s:0.95, gMax:2.6, leaf:{ k:6, petiole:0.06, body:0.62, tipSharp:0.35, cup:0.14, droop:0.10, giants:0.3, teeth:14, toothD:0.08 },
    build:function (P, g) { return G.tree(P, g, { fruitR:0.055, fruitSquash:1.15, fruitEvery:-0.2, leafLen:1.9, leafWide:0.62, lobes:0.04, noRoots:true, reach:0.85 }); },
    col:{ stem:[C(0.34,0.28,0.24), C(0.46,0.40,0.34)], leaves:[C(0.12,0.30,0.14), C(0.34,0.48,0.24)], fruit:[C(0.96,0.66,0.16), C(1.0,0.82,0.36)] } },
  { id:'ghar', en:'Bay laurel', s:1.0, gMax:2.7, leaf:{ k:2, petiole:0.08, body:0.58, tipSharp:0.40, cup:0.10, droop:0.04, giants:0.2, wave:0.05 },
    build:function (P, g) { return G.tree(P, g, { leafLen:1.3, leafWide:0.42, fruitEvery:0.4, fruitR:0.03, reach:0.8, narrow:true, noRoots:true }); },
    col:{ stem:[C(0.28,0.26,0.22), C(0.40,0.36,0.30)], leaves:[C(0.10,0.26,0.12), C(0.28,0.42,0.20)], fruit:[C(0.10,0.08,0.12), C(0.24,0.20,0.26)] } }
);
var NATIVE_BY_ID = {};
NATIVE.forEach(function (n, i) { n.tier = 40 + i * 3; n.native = true; NATIVE_BY_ID[n.id] = n; });
if (window.PHENO_EXTRA) window.PHENO_EXTRA({
  butm:    { a:[1.95, 2.55], d:[2.60, 2.95], o:[3.95, 4.30], r:[1.2, 2.0], unripe:[0.52,0.58,0.30] },
  ballut:  { r:[1.6, 2.6], unripe:[0.40,0.48,0.22] },
  sanawbar:{ r:[0.0, 0.1] },
  qandoul: { b:[3.40, 4.55] },
  louf:    { b:[3.60, 4.65] },
  billan:  { b:[3.30, 4.40] },
  difleh:  { b:[0.80, 2.10] },
  sarris:  { b:[3.40, 4.20] },
  akkidinya:{ r:[0.05, 0.45], unripe:[0.46,0.58,0.26] },
  zaarour: { a:[2.30, 2.80], d:[2.80, 3.10], o:[3.90, 4.20], b:[0.15, 0.50], r:[1.8, 2.5], unripe:[0.44,0.56,0.24] },
  ghar:    { r:[1.8, 2.6], unripe:[0.30,0.44,0.22] }
});
var NBARK = { zaarour:6, akkidinya:6, ghar:2, ballut:7, butm:8, sanawbar:8, sarris:5, billan:0, qandoul:0, louf:0, difleh:0 };
NATIVE.forEach(function (n) { n.deciduous = window.isDeciduous ? isDeciduous(n.id) : false; n.bark = NBARK[n.id] || 0; });
function spec(id) { return SPECIES_BY_ID[id] || NATIVE_BY_ID[id]; }

// every kind: where it lives and how it is laid out. r = how much room each one takes.
// kinds: grid (orchard rows), line (hedge), cluster (drifts round centres), wild (patchy, like real vegetation), wadi (along the stream bed)
var PLAN = {
  wheat:    { kind:'grid', zone:[-14, 14, 12, 26], step:[1.15, 0.9], cap:110, g:1, full:0.22, field:true, near:true, r:0.4 },
  zaytoun:  { kind:'grid', zone:[-38, 38, -66, -29], step:[5.6, 5.0], cap:110, g:0.72, full:0.34, tree:true, r:2.0, loose:1.4 },
  orange:   { kind:'grid', zone:[-66, -27, -24, 6], step:[4.4, 4.4], cap:70, g:0.75, full:0.3, tree:true, r:1.7, loose:0.8 },
  lemon:    { kind:'grid', zone:[-46, -25, 11, 30], step:[4.2, 4.2], cap:36, g:0.75, full:0.3, tree:true, r:1.6, loose:0.8 },
  grape:    { kind:'grid', zone:[27, 60, -24, 6], step:[2.8, 3.4], cap:70, g:1.0, full:0.4, r:1.2 },
  sabr:     { kind:'line', from:[-66, 31], to:[66, 31], gap:1.8, jitter:0.25, cap:60, g:0.9, full:0.5, tree:true, r:0.8 },
  summaq:   { kind:'line', from:[-36, -68], to:[36, -68], gap:2.6, jitter:1.6, cap:26, g:0.6, full:0.25, tree:true, r:1.2 },
  nakhleh:  { kind:'cluster', centers:[[52, 18], [60, 26], [70, 14]], spread:5, cap:16, g:0.9, full:0.5, tree:true, r:2.0 },
  louz:     { kind:'wild', zone:[-90, 90, -66, -24], seed:3, patch:0.35, cap:80, g:0.7, full:0.24, tree:true, r:2.2 },
  kharroub: { kind:'wild', zone:[-95, 95, -40, 30], seed:5, patch:0.50, cap:40, g:0.75, full:0.24, tree:true, r:3.0, far:60 },
  rumman:   { kind:'cluster', centers:[[30, 16], [38, 26], [44, 12]], spread:4, cap:30, g:0.8, full:0.3, tree:true, r:1.6 },
  fig:      { kind:'cluster', centers:[[-54, 22], [-48, 34], [52, 40], [-24, 40]], spread:4, cap:30, g:0.9, full:0.45, tree:true, r:1.8 },
  mint:     { kind:'cluster', centers:[[13.5, 12.6], [17.6, 11.4], [-49, 2], [-44, 14]], spread:1.4, cap:30, g:1, full:0.5, r:0.45 },
  zaatar:   { kind:'wild', zone:[-90, 90, -66, 10], seed:7, patch:0.38, cap:260, g:1, full:0.35, r:0.6 },
  maramiya: { kind:'wild', zone:[-90, 90, -66, 10], seed:9, patch:0.46, cap:180, g:1, full:0.35, r:0.7 },
  babounej: { kind:'wild', zone:[-80, 80, 8, 45], seed:11, patch:0.33, cap:260, g:1, full:0.4, r:0.5 },
  anemone:  { kind:'wild', zone:[-90, 90, -40, 45], seed:13, patch:0.38, cap:340, g:1, full:0.6, r:0.4 },
  iris:     { kind:'wild', zone:[-40, 40, -66, -34], seed:15, patch:0.43, cap:120, g:1, full:0.8, r:0.4 },
  cyclamen: { kind:'wild', zone:[-60, 60, -66, -28], seed:17, patch:0.38, cap:180, g:1, full:0.6, r:0.4 },
  khubeiza: { kind:'wild', zone:[-60, 60, 8, 40], seed:19, patch:0.48, cap:100, g:1, full:0.7, r:0.5 },
  // the wild hill
  sanawbar: { kind:'wild', zone:[48, 95, -66, -14], seed:21, patch:0.15, cap:120, g:0.75, full:0.45, tree:true, r:3.0, native:true },
  ballut:   { kind:'wild', zone:[-95, 95, -66, 40], seed:23, patch:0.40, cap:190, g:0.72, full:0.3, tree:true, r:2.3, native:true },
  butm:     { kind:'wild', zone:[-95, 95, -66, 40], seed:25, patch:0.46, cap:110, g:0.72, full:0.3, tree:true, r:2.3, native:true },
  sarris:   { kind:'wild', zone:[-95, 95, -66, 50], seed:27, patch:0.30, cap:420, g:1.0, full:0.4, r:0.9, native:true },
  billan:   { kind:'wild', zone:[-95, 95, -66, 50], seed:29, patch:0.25, cap:480, g:1.0, full:0.4, r:0.6, native:true },
  qandoul:  { kind:'wild', zone:[-95, 95, -66, 50], seed:31, patch:0.35, cap:300, g:1.0, full:0.4, r:0.7, native:true },
  louf:     { kind:'wild', zone:[-95, 95, -60, 50], seed:33, patch:0.35, cap:320, g:1.0, full:0.5, r:0.6, native:true },
  difleh:   { kind:'wadi', cap:80, g:1.0, full:0.45, r:1.2, native:true },
  zaarour:  { kind:'wild', zone:[-95, 95, -66, 40], seed:47, patch:0.20, cap:36, g:0.7, full:0.3, tree:true, r:2.0, native:true }
};
if (window.REGION === 'lb') {
  // mulberry terraces on the right, apple and cherry orchards on the left, cedars high on the back of the hill
  PLAN.toot = { kind:'grid', zone:[30, 68, 12, 34], step:[3.6, 3.4], cap:60, g:0.8, full:0.3, tree:true, r:1.6, loose:0.8 };
  PLAN.tuffah = PLAN.orange; PLAN.karaz = PLAN.lemon; PLAN.sawsan = PLAN.iris;
  PLAN.akkidinya = { kind:'cluster', centers:[[-39.5, -1], [-41.7, -9], [-44, -17], [39.5, -4.5], [41.7, -12.2], [44, -20]], spread:0.8, cap:6, g:0.8, full:0.4, tree:true, r:1.6, native:true };
  PLAN.ghar = { kind:'wild', zone:[-95, -34, -30, 44], seed:43, patch:0.30, cap:36, g:0.75, full:0.3, tree:true, r:2.0, native:true };
  // a tobacco field below the wheat, in rows
  PLAN.tabgh = { kind:'grid', zone:[-15, 15, 29, 41], step:[1.25, 1.1], cap:90, g:1, full:0.3, field:true, near:true, r:0.5 }; delete PLAN.khubeiza;
  PLAN.arz = { kind:'wild', zone:[-95, 95, -68, -48], seed:41, patch:0.22, cap:110, g:0.85, full:0.42, tree:true, r:3.6, far:12 };
  delete PLAN.orange; delete PLAN.lemon; delete PLAN.iris; delete PLAN.sabr; delete PLAN.nakhleh;
  PLAN.sanawbar.zone = [40, 95, -40, 10]; PLAN.sanawbar.cap = 90;      // stone pines on the warmer slope
}
// placed in this order, each claiming its ground before the next
// crown outlines: [spread at the foot, spread at the top, height]
// oak a dense round dome; carob a low wide spreading one; almond an upright vase; terebinth open and wide;
// Aleppo pine tall and ragged; field olives broad and low; citrus compact balls; figs low and sprawling
var SHAPE = { zaarour:[0.95, 1.2, 0.9], akkidinya:[1.05, 1.2, 0.9], ghar:[0.8, 0.95, 1.15], ballut:[1.0, 1.3, 0.86], kharroub:[1.05, 1.45, 0.78], louz:[0.75, 1.25, 1.08], butm:[0.95, 1.35, 0.9], sanawbar:[0.85, 1.1, 1.15],
  zaytoun:[1.05, 1.3, 0.85], orange:[1.1, 1.05, 0.92], lemon:[1.1, 1.05, 0.92], fig:[1.15, 1.35, 0.82], rumman:[0.9, 1.15, 1.0] };
var ORDER = ['wheat','zaytoun','orange','lemon','grape','sabr','summaq','nakhleh','rumman','fig','difleh','louz','kharroub','sanawbar','ballut','butm','zaarour','mint',
             'sarris','qandoul','billan','louf','maramiya','zaatar','khubeiza','babounej','iris','cyclamen','anemone'];
if (window.REGION === 'lb') ORDER = ['wheat','tabgh','arz','zaytoun','tuffah','karaz','grape','toot','summaq','rumman','fig','akkidinya','ghar','difleh','louz','kharroub','sanawbar','ballut','butm','zaarour','mint',
             'sarris','qandoul','billan','louf','maramiya','zaatar','babounej','sawsan','cyclamen','anemone'];

// a dry stream bed winding down the left of the valley
var WADI = [[-74,-66],[-66,-48],[-58,-30],[-50,-12],[-47,4],[-51,20],[-60,36],[-72,52]];
function wadiAt(t) { var n = WADI.length - 1, f = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), u = f - i, a = WADI[i], b = WADI[i + 1]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }
function wadiDist(x, z) { var best = 1e9; for (var i = 0; i < WADI.length - 1; i++) { var a = WADI[i], b = WADI[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1), px = a[0] + dx * t - x, pz = a[1] + dz * t - z; best = Math.min(best, px * px + pz * pz); } return Math.sqrt(best); }
function patchy(x, z, seed) { return 0.5 + 0.25 * Math.sin(x * 0.11 + seed * 1.7) * Math.sin(z * 0.13 + seed * 0.9) + 0.18 * Math.sin(x * 0.047 - z * 0.061 + seed) + 0.07 * Math.sin(x * 0.31 + z * 0.27 + seed * 3.1); }

window.LAND = function (api) {
  var S = api.SCENE, L = {}, built = {};
  var phone = api.phone, BUDGET0 = phone ? 145000 : 420000, BUDGET = BUDGET0, grassOn = true;
  L.setQuality = function (mult, grass) { BUDGET = BUDGET0 * mult; grassOn = grass; };
  // full detail inside this ring round the terraces; the lighter plants beyond it
  var NEAR_R = phone ? 30 : 42;
  function isNear(q) { return Math.hypot(q.x, (q.z + 6) * 1.15) < NEAR_R; }
  // full detail only close round the terraces now; the planting count still uses the old wider ring so the park stays as full
  var DETAIL_R = phone ? 20 : 27;
  function isDetail(q) { return Math.hypot(q.x, (q.z + 6) * 1.15) < DETAIL_R; }
  var HOUSE = [-16.5, 8.5], WELL = [15.5, 9.5], PRESS = [-9.6, 13.0], HIVES = [19.6, 14.6];
  function onTerraces(x, z, pad) { pad = pad || 0; var cx = clamp(x, -S.HALF, S.HALF); return Math.abs(x) < S.HALF + 3 + pad && z < S.frontZ(0, cx) + 5 + pad && z > S.frontZ(S.TERR, cx) - 2 - pad; }
  function free(x, z, tree, kind) {
    var grass = kind === 'grass';
    if (grass ? Math.abs(x) <= S.HALF + 0.10 && z <= S.frontZ(0,x) + 0.22 && z >= S.frontZ(S.TERR,x) - 0.12 : onTerraces(x, z, tree ? 1.5 : 0.3)) return false;
    if (S.keep) for (var ki = 0; ki < S.keep.length; ki++) { var kq = S.keep[ki]; if ((tree || !kq[3]) && Math.hypot(x - kq[0], z - kq[1]) < kq[2]) return false; }
    if (Math.hypot(x - HOUSE[0], z - HOUSE[1]) < 5.5 || Math.hypot(x - WELL[0], z - WELL[1]) < 2.2 || Math.hypot(x - PRESS[0], z - PRESS[1]) < 2.8 || Math.hypot(x - HIVES[0], (z - HIVES[1]) * 1.4) < 4.2) return false;
    if (!grass && z > 5.4 && z < 9.8 && Math.abs(x) < 16.5) return false;                 // the cart track
    if (tree && Math.abs(x) < 26 && z > 9 && z < 70) return false;                         // keep the view to the terraces open
    if (!grass && Math.abs(x) < 23 && z > 9 && z < 12) return false;                       // a clear verge in front of the bottom wall
    if (kind !== 'wadi' && wadiDist(x, z) < 2.2) return false;                             // the stream bed itself stays open
    if (!grass && x > -15 && x < 15 && z > 11.3 && z < 26.8 && kind !== 'field') return false; // the wheat field
    return true;
  }
  // a coarse occupancy grid so nothing grows through anything else
  var occ = {};
  function cellKey(x, z) { return Math.floor(x) + ',' + Math.floor(z); }
  function roomy(x, z, r) { var R = Math.ceil(r); for (var i = -R; i <= R; i++) for (var j = -R; j <= R; j++) { var o = occ[cellKey(x + i, z + j)]; if (o && Math.hypot(o[0] - x, o[1] - z) < r + o[2]) return false; } return true; }
  function claim(x, z, r) { occ[cellKey(x, z)] = [x, z, r * 0.8]; }
  // candidate spots per kind, best first, decided once so adding more never moves the ones already there
  function candidates(id) {
    var p = PLAN[id], r = rng(1000 + spec(id).tier * 97), out = [], i;
    if (p.kind === 'grid') {
      var x0 = p.zone[0], x1 = p.zone[1], z0 = p.zone[2], z1 = p.zone[3], row = 0;
      for (var z = z1; z >= z0; z -= p.step[1], row++) for (var x = x0 + (row % 2) * p.step[0] * 0.5; x <= x1; x += p.step[0]) {
        var lo = p.loose || (p.field ? 0.12 : 0.8), jx = x + (r() - 0.5) * lo, jz = z + (r() - 0.5) * lo;
        if (p.loose && r() < 0.08) continue;                                             // a gap where an old tree was lost
        out.push({ x:jx, z:jz, k:Math.abs(jx - (x0 + x1) / 2) * 0.6 + Math.abs(jz - (p.near ? z0 : z1)) + r() * 2 });
      }
      out.sort(function (a, b) { return a.k - b.k; });
    } else if (p.kind === 'line') {
      var len = Math.hypot(p.to[0] - p.from[0], p.to[1] - p.from[1]), n = Math.floor(len / p.gap);
      for (i = 0; i <= n; i++) { var f = 0.5 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) / n; if (f < 0 || f > 1) continue; out.push({ x:p.from[0] + (p.to[0] - p.from[0]) * f + (r() - 0.5) * p.jitter, z:p.from[1] + (p.to[1] - p.from[1]) * f + (r() - 0.5) * p.jitter }); }
    } else if (p.kind === 'cluster') {
      for (i = 0; i < p.cap * 4; i++) { var c = p.centers[i % p.centers.length], a = r() * Math.PI * 2, d = Math.sqrt(r()) * p.spread * (1 + Math.floor(i / p.centers.length) * 0.05); out.push({ x:c[0] + Math.cos(a) * d, z:c[1] + Math.sin(a) * d }); }
    } else if (p.kind === 'wadi') {
      for (i = 0; i < p.cap * 3; i++) { var t = r(), w = wadiAt(t), side = r() < 0.5 ? -1 : 1, off = 2.6 + r() * 2.4, nx = Math.sin(t * 9 + i) * 0.4; out.push({ x:w[0] + side * off + nx, z:w[1] + (r() - 0.5) * 3 }); }
    } else {
      // wild: try many spots, keep the ones where this plant's patchiness is high, best patches first
      var tries = p.cap * 26;
      for (i = 0; i < tries; i++) {
        var wx = p.zone[0] + r() * (p.zone[1] - p.zone[0]), wz = p.zone[2] + r() * (p.zone[3] - p.zone[2]), v = patchy(wx, wz, p.seed);
        if (p.far && Math.abs(wx) < p.far) v -= 0.25;
        if (v > p.patch) out.push({ x:wx, z:wz, k:-v + r() * 0.15 });
      }
      out.sort(function (a, b) { return a.k - b.k; });
    }
    var tree = !!p.tree, kept = [];
    for (i = 0; i < out.length && kept.length < p.cap; i++) {
      var s = out[i];
      if (!free(s.x, s.z, tree, p.kind === 'wadi' ? 'wadi' : p.field ? 'field' : '')) continue;
      if (!p.field && !roomy(s.x, s.z, p.r)) continue;
      if (!p.field) claim(s.x, s.z, p.r);
      var big = p.native && p.tree ? 1.15 + r() * 0.75 : p.native ? 0.8 + r() * 0.6 : 0.8 + r() * 0.5;
      kept.push({ x:s.x, z:s.z, y:S.groundY(s.x, s.z) - 0.04, yaw:r() * Math.PI * 2, sc:big, v:Math.floor(r() * 3) });
    }
    return kept;
  }
  var SPOTS = {};
  ORDER.forEach(function (id) { SPOTS[id] = candidates(id); });

  // two levels of detail: full plants near the terraces, lighter ones out in the wider park
  // (fewer, slightly larger leaves and less wood: the same silhouette from a distance at a fraction of the cost)
  function variants(id, far) {
    var sp = spec(id), p = PLAN[id], list = [];
    for (var v = 0; v < (far ? 1 : 2); v++) {
      var P = { x:0, y:0, z:0, s:sp.s, seed:1.7 + v * 2.31 + sp.tier * 0.5, seedInt:v * 59 + sp.tier * 13 + 3, full:p.full * (far ? 0.42 : 1), leafS:(p.tree ? 1.75 : 1) * (far ? 1.3 : 1), bloom:far ? 1.4 : 1.2 };
      ENG.leafStyle(sp.leaf, sp.tier * 53 + v * 7 + (far ? 500 : 0)); ENG.setLOD(far ? 2 : 0); ENG.setLeafLite(far ? 0 : 1);
      var gg = sp.gMax * p.g * (0.85 + v * 0.12) * (far ? 0.86 : 1), parts = id === 'arz' ? G.cedar(P, gg) : sp.build(P, gg), clean = {}, verts = 0, cost = 0;
      ENG.leafStyle(null); ENG.setLOD(0); ENG.setLeafLite(0);
      // lighter leaves near in: they cost half, so charge them at the old price and the park keeps the same number of plants
      if (p.tree && parts.leaves && parts.leaves.positions) ENG.foliageNormals(parts.leaves, 0.5, sp.s * 0.4);
      var hh = 0.2, rr = 0.2;
      for (var k in parts) if (parts[k] && parts[k].positions && parts[k].positions.length) {
        clean[k] = parts[k]; verts += parts[k].positions.length / 3; cost += parts[k].positions.length / 3 * (!far && k === 'leaves' ? 2 : 1);
        var PP = parts[k].positions;
        for (var q = 0; q < PP.length; q += 9) { if (PP[q + 1] > hh) hh = PP[q + 1]; var hr = Math.hypot(PP[q], PP[q + 2]); if (hr > rr) rr = hr; }
      }
      // the shape that tells one tree from another across the valley: a crown warped by height (xz spread at the
      // foot and at the top of the tree, and a height squash), applied to wood, leaves and fruit together
      var SH = SHAPE[id];
      if (SH && hh > 0.5) {
        for (k in clean) {
          var PP2 = clean[k].positions;
          for (var q2 = 0; q2 < PP2.length; q2 += 3) {
            var tq = Math.max(0, Math.min(1, PP2[q2 + 1] / hh)), sxz = SH[0] + (SH[1] - SH[0]) * tq * tq * (3 - 2 * tq);
            PP2[q2] *= sxz; PP2[q2 + 2] *= sxz; PP2[q2 + 1] *= SH[2];
          }
        }
        hh *= SH[2]; rr *= Math.max(SH[0], SH[1]);
      }
      var up = {}; for (k in clean) up[k] = ENG.upload(clean[k]);
      list.push({ up:up, verts:cost, real:verts, h:hh, r:rr });
    }
    return list;
  }
  // how wild the park is: it starts as a real hillside and fills in as the garden grows and is let go wild
  function parkLevel() {
    var st = api.st(), kinds = {}, n = 0;
    for (var k in st.plants) if (st.plants[k].g >= 1 && !kinds[st.plants[k].id]) { kinds[st.plants[k].id] = 1; n++; }
    return clamp(0.5 + n * 0.022 + (st.up.wild || 0) * 0.025, 0.5, 1);
  }
  function wanted(id) {
    var p = PLAN[id], f;
    if (p.native) f = parkLevel();
    else {
      var st = api.st(), best = 0, count = 0;
      for (var k in st.plants) { var pl = st.plants[k]; if (pl.id === id && pl.g >= 1) { count++; best = Math.max(best, api.lvOf(pl)); } }
      if (!count) return 0;
      f = clamp(0.3 + best / 50 + (count - 1) * 0.15, 0.3, 1);
    }
    var B = built[id] || (built[id] = { vars:null, far:null, n:-1, groups:[] });
    if (!B.vars) { B.vars = variants(id, false); B.far = variants(id, true); }
    function avg(L) { var t = 0; L.forEach(function (V) { t += V.verts; }); return t / L.length || 1; }
    var perN = avg(B.vars), perF = avg(B.far);
    var budget = BUDGET * (p.tree ? 1.6 : id === 'grape' ? 1.3 : 1), cost = 0, max = 0, spots = SPOTS[id];
    // far plants are charged at what they used to cost, so the park keeps its size and the lighter far meshes are pure saving
    while (max < spots.length && cost < budget) { cost += isNear(spots[max]) ? perN : perF * 1.8; max++; }
    return Math.max(1, Math.round(Math.max(3, max) * f));
  }
  var checkI = 0;
  L.update = function () {
    var id = ORDER[checkI % ORDER.length]; checkI++;
    var n = wanted(id), B = built[id];
    if (!B || n === B.n) return;
    B.groups.forEach(function (g) { ENG.freeInst(g.all); ENG.freeInst(g.vis); });
    // every copy gets its own turn, size, a slight lean, a tint and its own leaf ids (so they don't all turn and fall together)
    var take = SPOTS[id].slice(0, n), G = {}, tree = !!PLAN[id].tree;
    take.forEach(function (q, i) {
      var near = isDetail(q), L = near ? B.vars : B.far, v = q.v % L.length, key = (near ? 'n' : 'f') + v, V = L[v];
      var g = G[key] || (G[key] = { near:near, V:V, rows:[], sph:[] });
      var h1 = Math.abs(Math.sin(q.x * 12.9898 + q.z * 78.233) * 43758.5453) % 1, h2 = Math.abs(Math.sin(q.x * 39.346 + q.z * 11.135) * 24634.6345) % 1;
      var idOff = (i * 37 + (near ? 0 : 300)) % 997;
      g.rows.push(q.x, q.y, q.z, q.sc, q.yaw, idOff, 0.92 + h1 * 0.16, tree ? h2 * 0.05 : 0);
      g.sph.push(q.x, q.y + V.h * q.sc * 0.5, q.z, Math.hypot(V.r * q.sc, V.h * q.sc * 0.5) + 0.3);
    });
    B.groups = [];
    for (var key in G) {
      var g = G[key], data = new Float32Array(g.rows);
      var nRows = data.length / 8, visibleRows = new Uint32Array(nRows);
      for (var i = 0; i < nRows; i++) visibleRows[i] = i;
      B.groups.push({ near:g.near, up:g.V.up, data:data, vdata:data.slice(), visibleRows:visibleRows,
        n:nRows, sph:g.sph, all:ENG.makeInst(data), vis:ENG.makeInst(data), visN:nRows });
    }
    cullKey = '';
    B.n = n;
    if (PLAN[id].tree) api.shadowDirty();
  };

  // ---- the stream bed, its pebbles, and the grass that covers everything else ----
  var wadi = (function () {
    var b = new ENG.MeshBuilder(), N = 180, prev = null, peb = [], r = rng(808);
    for (var i = 0; i <= N; i++) {
      var t = i / N, p = wadiAt(t), q = wadiAt(Math.min(1, t + 0.01)), dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, ring = [];
      for (var k = -2; k <= 2; k++) { var w = k * 0.85 * (1 + 0.25 * Math.sin(t * 17)), x = p[0] + nx * w, z = p[1] + nz * w; ring.push(b.add([x, S.surfaceY(x, z) + 0.05 - (2 - Math.abs(k)) * 0.06, z], [t * 8, k])); }
      if (prev) for (k = 0; k < 4; k++) b.quad(prev[k], ring[k], ring[k + 1], prev[k + 1]);
      prev = ring;
      if (i % 2 === 0) for (var j = 0; j < 3; j++) { var pw = (r() * 2 - 1) * 1.7, px = p[0] + nx * pw + (r() - 0.5), pz = p[1] + nz * pw + (r() - 0.5), pr = 0.08 + r() * 0.22; peb.push(ENG.createOrb([px, S.surfaceY(px, pz) + pr * 0.15, pz], pr, 0.5)); }
    }
    var w = null;
    if (window.REGION === 'lb') {
      var wb = new ENG.MeshBuilder(), pr2 = null;
      for (i = 0; i <= N; i++) {
        var t2 = i / N, p2 = wadiAt(t2), q2 = wadiAt(Math.min(1, t2 + 0.01)), dx2 = q2[0] - p2[0], dz2 = q2[1] - p2[1], l2 = Math.hypot(dx2, dz2) || 1, nx2 = -dz2 / l2, nz2 = dx2 / l2, rg = [];
        for (k = -1; k <= 1; k++) { var ww = k * 0.95, x2 = p2[0] + nx2 * ww, z2 = p2[1] + nz2 * ww; rg.push(wb.add([x2, S.surfaceY(x2, z2) + 0.06, z2], [t2 * 30, k])); }
        if (pr2) for (k = 0; k < 2; k++) wb.quad(pr2[k], rg[k], rg[k + 1], pr2[k + 1]);
        pr2 = rg;
      }
      w = ENG.upload(wb.finish());
    }
    return { bed:ENG.upload(b.finish()), pebbles:ENG.upload(ENG.combineMeshes(peb)), water:w };
  })();
  var meadow = null;
  function buildMeadow() {
    // thin blades in tufts, each blade a leaf to the shader so it flutters in the breeze
    var tiles = new Map(), chunks = [], r = rng(4711), n = phone ? 6000 : 22000, made = 0, tries = 0;
    function meadowChunk(x,z,y) {
      var key = Math.floor(x / 32) + ',' + Math.floor(z / 32), chunk = tiles.get(key);
      // A tuft has at most 48 vertices. Keep all grass compatible with 16-bit indices.
      if (!chunk || chunk.pos.length / 3 > 65487) {
        chunk = { pos:[], nrm:[], uv:[], idx:[], low:[x,y,z], high:[x,y,z] };
        tiles.set(key,chunk); chunks.push(chunk);
      }
      var low = chunk.low, high = chunk.high;
      low[0] = Math.min(low[0],x); low[1] = Math.min(low[1],y); low[2] = Math.min(low[2],z);
      high[0] = Math.max(high[0],x); high[1] = Math.max(high[1],y); high[2] = Math.max(high[2],z);
      return chunk;
    }
    function roundedEdge(x,z,halfX,halfZ,radius) {
      var dx = Math.abs(x) - halfX + radius, dz = Math.abs(z) - halfZ + radius;
      return Math.hypot(Math.max(0,dx),Math.max(0,dz)) + Math.min(0,Math.max(dx,dz)) - radius;
    }
    while (made < n && tries < n * 4) {
      tries++;
      var x = (r() * 2 - 1) * 109, z = -80 + r() * 148;
      if (r() < 0.45) { x *= 0.45; z = -40 + r() * 75; }                                  // thicker nearer the terraces
      if (!free(x, z, false, 'grass')) continue;
      var fringe = Math.sin(x * 0.27 + z * 0.18) * 2.9 + Math.sin(z * 0.61 - x * 0.38) * 1.25;
      var outer = roundedEdge(x,z + 6,97,63,20) + fringe;
      var field = roundedEdge(x,z - 19,15,8,3.6) + fringe * 0.33;
      var path = roundedEdge(x,z - 8.5,20,2.7,2.0) + fringe * 0.20;
      var coverage = (1 - M.smooth((outer + 13) / 23)) * M.smooth((field + 0.25) / 5.2) * M.smooth((path + 0.15) / 2.8);
      coverage *= M.smooth((wadiDist(x,z) - 2.2) / 2.1);
      if (r() >= coverage) continue;
      // Keep the same tufts and taper their blades outward so the lowest detail doesn't read as broad triangles.
      var dd = Math.hypot(x, (z + 6) * 1.15), tier = dd < 34 ? 0 : dd < 62 ? 1 : 2;
      var distanceFade = M.smooth((dd-32)/39);
      var bladeWidth = mix(1,1.44,distanceFade), bladeHeight = mix(1,0.78,distanceFade);
      var y = S.groundY(x, z), blades = tier === 0 ? 4 + Math.floor(r() * 3) : tier === 1 ? 3 : 2, id = made % 997, segs = tier === 0 ? 3 : tier === 1 ? 2 : 1;
      var chunk = meadowChunk(x,z,y), pos = chunk.pos, nrm = chunk.nrm, uv = chunk.uv, idx = chunk.idx;
      for (var k = 0; k < blades; k++) {
        var a = r() * Math.PI * 2, lean = 0.25 + r() * 0.55;
        var h = (0.35 + r() * 0.65) * mix(0.32,1,coverage) * bladeHeight;
        var w = (0.05 + r() * 0.03) * mix(0.56,1,coverage) * bladeWidth;
        var dx = Math.cos(a), dz = Math.sin(a), sx = -dz * w, sz = dx * w, base = pos.length / 3;
        if (segs === 1) {
          var tx0 = x + dx * lean * h, tz0 = z + dz * lean * h, fnx = dx * 0.3, fnl = Math.hypot(fnx, 1, dz * 0.3);
          pos.push(x - sx, y, z - sz, x + sx, y, z + sz, tx0, y + h, tz0);
          for (var q3 = 0; q3 < 3; q3++) nrm.push(fnx / fnl, 1 / fnl, dz * 0.3 / fnl);
          uv.push(id, 16, id, 16.998, 0.99 + id, 16.5);
          idx.push(base, base + 2, base + 1);
          continue;
        }
        for (var s = 0; s <= segs; s++) {
          var f = s / segs, px = x + dx * lean * h * f * f, py = y + h * f, pz = z + dz * lean * h * f * f, ww = 1 - f * 0.9;
          pos.push(px - sx * ww, py, pz - sz * ww, px + sx * ww, py, pz + sz * ww);
          // the blade's own face: perpendicular to its width and to the way it is curving, tipped a little up
          var tx = dx * lean * 2 * f, ty = 1, tz = dz * lean * 2 * f, nx = ty * sz - 0, ny = tz * sx - tx * sz, nz = 0 - ty * sx;
          var nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          ny += 0.35; nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
          nrm.push(nx, ny, nz, nx, ny, nz);
          uv.push(f * 0.99 + id, 0 + 16, f * 0.99 + id, 0.998 + 16);
          if (s) { var q = base + (s - 1) * 2; idx.push(q, q + 2, q + 3, q, q + 3, q + 1); }
        }
      }
      made++;
    }
    return chunks.map(function (chunk) {
      var a = chunk.low, b = chunk.high;
      return {
        x:(a[0]+b[0])/2, y:(a[1]+b[1])/2, z:(a[2]+b[2])/2,
        radius:Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])/2 + 1.5,
        mesh:ENG.upload({ positions:new Float32Array(chunk.pos), normals:new Float32Array(chunk.nrm), uvs:new Float32Array(chunk.uv), indices:chunk.idx })
      };
    });
  }
  var field = (function () {
    var b = new ENG.MeshBuilder(), z0 = 11.4, z1 = 26.6, x0 = -14.8, x1 = 14.8, ids = [];
    for (var r = 0; r <= 12; r++) { ids[r] = []; for (var c = 0; c <= 12; c++) { var x = x0 + (x1 - x0) * c / 12, z = z0 + (z1 - z0) * r / 12; ids[r][c] = b.add([x, S.groundY(x, z) + 0.03, z], [c / 12, r / 12]); } }
    for (r = 0; r < 12; r++) for (var c2 = 0; c2 < 12; c2++) b.quad(ids[r][c2], ids[r + 1][c2], ids[r + 1][c2 + 1], ids[r][c2 + 1]);
    return ENG.upload(b.finish());
  })();

  L.draw = function (look, frustum) {
    var x = api.seasonX();
    ENG.draw(wadi.bed, [0.46,0.41,0.33], [0.58,0.53,0.43], 2, { seed:5 });
    ENG.draw(wadi.pebbles, [0.72,0.69,0.62], [0.86,0.84,0.78], 3);
    if (wadi.water) ENG.draw(wadi.water, [0.14,0.30,0.34], [0.46,0.64,0.68], 13);
    if (grassOn) {
      if (!meadow) meadow = buildMeadow();
      var grassBase = M.mixVec(look.g0,[0.20,0.32,0.12],0.25);
      var grassAccent = M.mixVec(look.g1,[0.40,0.50,0.22],0.2);
      for (var i = 0; i < meadow.length; i++) {
        var tile = meadow[i];
        if (!frustum || ENG.sphereIn(frustum,tile.x,tile.y,tile.z,tile.radius)) {
          ENG.draw(tile.mesh,grassBase,grassAccent,1,{ kind:14 });
        }
      }
    }
    for (var id in built) {
      var B = built[id]; if (!B.n) continue;
      var sp = spec(id), ph = phenology(sp, x);
      if (PLAN[id].field) ENG.draw(field, [0.62,0.48,0.24], [0.74,0.60,0.32], 2, { seed:3 });
      B.groups.forEach(function (g) {
        if (!g.visN) return;
        for (var k in g.up) {
          var cc = sp.col[k] || (k === 'stem' ? [[0.30,0.36,0.18],[0.40,0.46,0.24]] : [[0.5,0.5,0.4]]), b0 = cc[0], b1 = cc[1] || cc[0], opt = {};
          if (k === 'stem') opt.kind = sp.bark || (window.barkOf ? barkOf(id) : 0);
          else if (k === 'leaves') { opt.kind = sp.leaf.k; opt.pheno = [ph.autumn, sp.deciduous ? ph.drop : 0, sp.leaf.teeth || 0, sp.leaf.toothD || 0]; }
          else if (k === 'flowers') opt.pheno = [0, ph.bloom < 0.999 ? Math.max(0.001, 1 - ph.bloom) : 0, 0, 0];
          else if (k === 'fruit' && ph.unripe) { b0 = M.mixVec(ph.unripe, b0, ph.ripe); b1 = M.mixVec(ph.unripe, b1, ph.ripe); }
          ENG.drawInst(g.up[k], g.vis, g.visN, b0, b1, PART_MAT[k] == null ? 1 : PART_MAT[k], opt);
        }
      });
    }
  };
  L.cast = function (withFar) {
    var x = api.seasonX();
    for (var id in built) {
      var B = built[id]; if (!B.n || !PLAN[id].tree) continue;
      var sp = spec(id), ph = phenology(sp, x);
      // only the near plants cast into the shadow map: the far ones lie outside its area anyway (all of them, seen or not)
      B.groups.forEach(function (g) {
        if (!g.near && !withFar) return;
        for (var k in g.up) { if (k === 'leaves' && sp.deciduous && ph.drop > 0.6) continue; ENG.drawInst(g.up[k], g.all, g.n, [0,0,0]); }
      });
    }
  };
  // only the copies inside the camera's view are drawn; the list is redone when the view changes
  var cullKey = '';
  L.cull = function (FR) {
    var key = FR.map(function (pl) { return pl[0].toFixed(3) + pl[1].toFixed(3) + pl[2].toFixed(3) + pl[3].toFixed(2); }).join('|');
    if (key === cullKey) return;
    cullKey = key;
    for (var id in built) built[id].groups.forEach(function (g) {
      var k = 0, S = g.sph, D = g.data, O = g.vdata, changed = false;
      for (var i = 0; i < g.n; i++) {
        if (!ENG.sphereIn(FR, S[i * 4], S[i * 4 + 1], S[i * 4 + 2], S[i * 4 + 3])) continue;
        // The instance buffer already contains this row if its position in the list is unchanged.
        if (g.visibleRows[k] !== i) {
          g.visibleRows[k] = i;
          for (var j = 0; j < 8; j++) O[k * 8 + j] = D[i * 8 + j];
          changed = true;
        }
        k++;
      }
      g.visN = k;
      if (changed) ENG.fillInst(g.vis,O,k);
    });
  };
  // fill the whole park in one go (used under the tour's curtain)
  L.settle = function () { for (var i = 0; i < ORDER.length; i++) L.update(); };
  // what stands where, for the tour camera to see round
  L.blockers = function (cx, cz, R) {
    var out = [];
    for (var id in built) {
      var B = built[id]; if (!B.n || B.n < 1 || !B.vars) continue;
      var sp = SPOTS[id];
      for (var i = 0; i < B.n && i < sp.length; i++) {
        var q = sp[i]; if (Math.abs(q.x - cx) > R || Math.abs(q.z - cz) > R) continue;
        var V = B.vars[q.v % B.vars.length]; if (V.h * q.sc < 0.9) continue;
        out.push({ x:q.x, z:q.z, y:q.y, h:V.h * q.sc, r:Math.max(0.3, V.r * q.sc * 0.8), pi:-2, id:id });
      }
    }
    return out;
  };
  L.count = function () { var o = {}; for (var id in built) o[id] = built[id].n; return o; };
  L.verts = function (visible) { var t = 0; for (var id in built) built[id].groups.forEach(function (g) { for (var k in g.up) t += g.up[k] ? g.up[k].verts * (visible ? g.visN : g.n) : 0; }); return t; };
  return L;
};
})();

