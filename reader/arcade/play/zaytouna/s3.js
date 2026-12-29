
// The plants of the hillside. Colours are [base, accent] pairs; growth g runs 0..gMax.
// seasons: 0 spring, 1 summer, 2 autumn, 3 winter (when the plant is at its best).
(function () {
var G = ENG.grow;
function C(r,g,b){ return [r,g,b]; }
var BARK = [C(0.40,0.33,0.25), C(0.56,0.50,0.40)];
var GREENSTEM = [C(0.22,0.38,0.16), C(0.36,0.50,0.22)];

window.SPECIES = [
 { id:'zaatar', en:"Za'atar", ar:'زعتر', latin:'Origanum syriacum', note:"Dried, rubbed with sumac and sesame, and eaten on bread dipped in oil.",
   cost:5, grow:16, cycle:6, yield:2, season:[0,3], s:0.95, gMax:1.5, sway:0.6,
   build:function(P,g){ return G.patch(P,g,{}); },
   col:{ leaves:[C(0.30,0.40,0.27), C(0.58,0.66,0.50)], flowers:[C(0.94,0.92,0.88)], fruit:[C(0.9,0.9,0.9)] } },
 { id:'mint', en:'Mint', ar:'نعنع', latin:'Mentha spicata', note:"For the tea. Always for the tea.",
   cost:15, grow:22, cycle:8, yield:5, season:[0,1], s:0.85, gMax:1.6, sway:0.8,
   build:function(P,g){ return G.mint(P,g,{}); },
   col:{ stem:GREENSTEM, leaves:[C(0.14,0.46,0.17), C(0.46,0.74,0.32)], flowers:[C(0.84,0.76,0.92)] } },
 { id:'khubeiza', en:'Khubeiza', ar:'خبيزة', latin:'Malva sylvestris', note:"Comes up wild after the first rains. Cooked down with onion and oil.",
   cost:40, grow:30, cycle:10, yield:12, season:[3,0], s:0.95, gMax:1.6, sway:0.5,
   build:function(P,g){ return G.khubeiza(P,g); },
   col:{ stem:GREENSTEM, leaves:[C(0.16,0.40,0.15), C(0.36,0.60,0.25)], flowers:[C(0.76,0.48,0.80), C(0.90,0.72,0.92)] } },
 { id:'babounej', en:'Chamomile', ar:'بابونج', latin:'Matricaria chamomilla', note:"Picked by the handful in spring and dried for tea.",
   cost:100, grow:40, cycle:12, yield:28, season:[0], s:0.80, gMax:1.6, sway:1.0,
   build:function(P,g){ return G.anemone(P,g,{ many:9, petals:12, petalLen:0.13, petalWide:0.035, heart:0.045, flat:true, fine:true, tall:0.52, leafMul:1.4 }); },
   col:{ stem:GREENSTEM, leaves:[C(0.30,0.50,0.22), C(0.50,0.66,0.30)], flowers:[C(0.97,0.97,0.94), C(1,1,1)], hearts:[C(0.98,0.80,0.12)] } },
 { id:'wheat', en:'Wheat', ar:'قمح', latin:'Triticum durum', note:"Picked green and roasted in the field, it becomes freekeh.",
   cost:250, grow:55, cycle:16, yield:65, season:[1], s:1.0, gMax:1.6, sway:1.3,
   build:function(P,g){ return G.patch(P,g,{ grain:true }); },
   col:{ leaves:[C(0.52,0.56,0.26), C(0.82,0.76,0.42)], fruit:[C(0.82,0.64,0.30), C(0.96,0.82,0.46)] } },
 { id:'anemone', en:'Red anemone', ar:'شقائق النعمان', latin:'Anemone coronaria', note:"Turns whole hillsides red at the end of winter.",
   cost:600, grow:65, cycle:18, yield:140, season:[3,0], s:0.85, gMax:1.6, sway:0.9,
   build:function(P,g){ return G.anemone(P,g,{ many:4 }); },
   col:{ stem:GREENSTEM, leaves:[C(0.16,0.34,0.15), C(0.32,0.50,0.22)], flowers:[C(0.78,0.04,0.05), C(0.96,0.16,0.12)], hearts:[C(0.07,0.05,0.09)] } },
 { id:'maramiya', en:'Sage', ar:'ميرمية', latin:'Salvia fruticosa', note:"A sprig goes in black tea when your stomach hurts.",
   cost:1400, grow:75, cycle:20, yield:300, season:[3,0], s:0.95, gMax:1.7, sway:0.5,
   build:function(P,g){ return G.mint(P,g,{ leafLen:1.25, leafWide:0.9, tall:0.85, splay:0.35 }); },
   col:{ stem:[C(0.40,0.44,0.34), C(0.56,0.58,0.46)], leaves:[C(0.44,0.52,0.42), C(0.74,0.78,0.68)], flowers:[C(0.70,0.60,0.86)] } },
 { id:'sabr', en:'Sabr', ar:'صبر', latin:'Opuntia ficus-indica', note:"The word means patience. Pick the fruit with tongs.",
   cost:3200, grow:95, cycle:24, yield:650, season:[1], s:1.05, gMax:2.4, sway:0,
   build:function(P,g){ return G.sabr(P,g); },
   col:{ stem:[C(0.86,0.82,0.62)], leaves:[C(0.30,0.50,0.30), C(0.52,0.66,0.40)], fruit:[C(0.90,0.36,0.14), C(0.98,0.62,0.22)] } },
 { id:'fig', en:'Fig', ar:'تين', latin:'Ficus carica', note:"Best eaten warm, straight off the branch, in late summer.",
   cost:7500, grow:110, cycle:28, yield:1400, season:[1], s:0.95, gMax:2.4, sway:0.35,
   build:function(P,g){ return G.fig(P,g); },
   col:{ stem:[C(0.54,0.52,0.46), C(0.66,0.64,0.58)], leaves:[C(0.20,0.42,0.17), C(0.44,0.62,0.30)], fruit:[C(0.34,0.18,0.32), C(0.52,0.42,0.26)] } },
 { id:'cyclamen', en:'Cyclamen', ar:'بخور مريم', latin:'Cyclamen persicum', note:"Tucks itself into the cracks of old stone walls.",
   cost:17000, grow:120, cycle:30, yield:2900, season:[3], s:0.95, gMax:1.6, sway:0.4,
   build:function(P,g){ return G.cyclamen(P,g); },
   col:{ stem:[C(0.42,0.20,0.26)], leaves:[C(0.10,0.26,0.13), C(0.58,0.66,0.54)], flowers:[C(0.90,0.56,0.76), C(0.99,0.88,0.94)] } },
 { id:'grape', en:'Grapevine', ar:'عنب', latin:'Vitis vinifera', note:"Leaves rolled with rice in spring, grapes in late summer.",
   cost:40000, grow:140, cycle:34, yield:6200, season:[1], s:1.0, gMax:2.4, sway:0.15,
   build:function(P,g){ return G.grape(P,g); },
   col:{ stem:[C(0.36,0.26,0.18), C(0.50,0.38,0.26)], leaves:[C(0.22,0.48,0.18), C(0.52,0.70,0.32)], fruit:[C(0.26,0.10,0.28), C(0.46,0.26,0.46)], wood:[C(0.50,0.38,0.24), C(0.66,0.52,0.34)] } },
 { id:'lemon', en:'Lemon', ar:'ليمون', latin:'Citrus limon', note:"Squeezed over just about everything.",
   cost:90000, grow:160, cycle:38, yield:13000, season:[3], s:0.85, gMax:2.6, sway:0.25,
   build:function(P,g){ return G.tree(P,g,{ fruitR:0.075, fruitSquash:1.25, fruitEvery:-0.2, leafLen:1.3, leafWide:0.55, noRoots:true, lobes:0.03 }); },
   col:{ stem:BARK, leaves:[C(0.09,0.30,0.12), C(0.30,0.50,0.22)], fruit:[C(0.95,0.84,0.18), C(1,0.95,0.50)], flowers:[C(1,1,0.96)] } },
 { id:'rumman', en:'Pomegranate', ar:'رمان', latin:'Punica granatum', note:"Split open in autumn and shared out seed by seed.",
   cost:200000, grow:180, cycle:42, yield:27000, season:[2], s:0.85, gMax:2.6, sway:0.25,
   build:function(P,g){ return G.tree(P,g,{ fruitR:0.09, crown:true, fruitEvery:0.1, leafLen:1.6, leafWide:0.34, narrow:true, noRoots:true, lobes:0.14 }); },
   col:{ stem:BARK, leaves:[C(0.18,0.42,0.14), C(0.46,0.62,0.24)], fruit:[C(0.66,0.08,0.10), C(0.92,0.36,0.24)] } },
 { id:'iris', en:'Faqqua iris', ar:'سوسنة فقوعة', latin:'Iris haynei', note:"Grows wild on the slopes above Faqqua, near Jenin, and blooms in spring.",
   cost:450000, grow:190, cycle:45, yield:56000, season:[0], s:0.95, gMax:1.6, sway:0.5,
   build:function(P,g){ return G.iris(P,g); },
   col:{ stem:GREENSTEM, leaves:[C(0.26,0.42,0.28), C(0.48,0.60,0.44)], flowers:[C(0.22,0.08,0.26), C(0.70,0.58,0.78)] } },
 { id:'orange', en:'Jaffa orange', ar:'برتقال', latin:'Citrus × sinensis', note:"Thick-skinned and sweet. Jaffa oranges once crossed the sea in crates.",
   cost:1000000, grow:210, cycle:48, yield:115000, season:[3], s:0.9, gMax:2.8, sway:0.25,
   build:function(P,g){ return G.tree(P,g,{ fruitR:0.09, fruitSquash:1.1, fruitEvery:-0.3, leafLen:1.3, leafWide:0.58, noRoots:true, lobes:0.03 }); },
   col:{ stem:BARK, leaves:[C(0.08,0.30,0.12), C(0.28,0.48,0.20)], fruit:[C(0.97,0.52,0.06), C(1,0.74,0.26)] } },
 { id:'louz', en:'Almond', ar:'لوز', latin:'Prunus dulcis', note:"First tree to blossom, in the cold end of winter. Eat the green ones with salt.",
   cost:2300000, grow:230, cycle:52, yield:240000, season:[3,0], s:0.9, gMax:2.8, sway:0.3,
   build:function(P,g){ return G.tree(P,g,{ fruitR:0.055, fruitSquash:1.4, fruitEvery:0.0, leafLen:1.7, leafWide:0.36, blossom:true, narrow:true, noRoots:true, lobes:0.08 }); },
   col:{ stem:[C(0.30,0.24,0.22), C(0.44,0.36,0.32)], leaves:[C(0.38,0.54,0.30), C(0.60,0.72,0.42)], fruit:[C(0.50,0.58,0.38), C(0.70,0.76,0.56)], flowers:[C(0.98,0.86,0.90), C(1,0.96,0.97)] } },
 { id:'zaytoun', en:'Olive', ar:'زيتون', latin:'Olea europaea', note:"In autumn the whole family climbs the terraces with sheets, ladders, and lunch.",
   cost:5000000, grow:250, cycle:56, yield:500000, season:[2], seasonX:3, s:0.95, gMax:3.0, sway:0.2,
   build:function(P,g){ return G.olive(P,g); },
   col:{ stem:[C(0.40,0.36,0.30), C(0.60,0.56,0.48)], leaves:[C(0.26,0.34,0.22), C(0.66,0.72,0.60)], fruit:[C(0.20,0.14,0.18), C(0.40,0.44,0.20)] } },
 { id:'summaq', en:'Sumac', ar:'سماق', latin:'Rhus coriaria', note:"The red berries are dried and ground into the sour spice on musakhan.",
   cost:11000000, grow:270, cycle:60, yield:1000000, season:[2], s:0.85, gMax:2.4, sway:0.3,
   build:function(P,g){ return G.tree(P,g,{ cones:true, fruitEvery:0.2, leafLen:1.25, leafWide:0.48, narrow:true, reach:0.8, depthMax:3, noRoots:true }); },
   col:{ stem:BARK, leaves:[C(0.24,0.42,0.16), C(0.64,0.36,0.16)], fruit:[C(0.52,0.07,0.10), C(0.74,0.18,0.18)] } },
 { id:'kharroub', en:'Carob', ar:'خروب', latin:'Ceratonia siliqua', note:"The pods are boiled down into a dark, sweet syrup.",
   cost:25000000, grow:290, cycle:64, yield:2100000, season:[2,1], s:1.0, gMax:3.0, sway:0.15,
   build:function(P,g){ return G.tree(P,g,{ pods:true, fruitEvery:0.2, leafLen:1.0, leafWide:0.70, lobes:0.16 }); },
   col:{ stem:[C(0.30,0.24,0.20), C(0.46,0.38,0.30)], leaves:[C(0.08,0.24,0.11), C(0.24,0.40,0.20)], fruit:[C(0.28,0.14,0.07), C(0.44,0.26,0.12)] } },
 { id:'nakhleh', en:'Date palm', ar:'نخلة', latin:'Phoenix dactylifera', note:"Grows best down in Jericho, where the sun sits heavy. Dates come in autumn.",
   cost:60000000, grow:320, cycle:70, yield:4500000, season:[2], s:1.0, gMax:3.0, sway:0.25,
   build:function(P,g){ return G.palm(P,g); },
   col:{ stem:[C(0.46,0.36,0.24), C(0.62,0.50,0.34)], leaves:[C(0.28,0.46,0.30), C(0.58,0.66,0.44)], fruit:[C(0.70,0.32,0.07), C(0.92,0.56,0.18)] } }
];
// Mount Lebanon: five of the lowland plants give way to the mountain's own
var LEBANON = {
  khubeiza:{ id:'tabgh', en:'Tobacco', ar:'تبغ', latin:'Nicotiana tabacum', note:"The crop of the southern hills. The leaves are picked before sunrise, threaded on string and hung in the shade to dry.",
             season:[1], s:1.0, gMax:1.9, sway:0.5,
             build:function(P,g){ return G.tobacco(P,g); },
             col:{ stem:GREENSTEM, leaves:[C(0.26,0.46,0.18), C(0.52,0.66,0.30)], flowers:[C(0.92,0.62,0.74), C(0.98,0.84,0.90)] } },
  sabr:    { id:'toot', en:'White mulberry', ar:'توت', latin:'Morus alba', note:"Planted on terrace after terrace to feed silkworms. The berries are sweet and pale, or nearly black.",
             season:[1], s:0.95, gMax:2.6, sway:0.25,
             build:function(P,g){ return G.tree(P,g,{ fruitR:0.04, fruitSquash:1.9, fruitEvery:-0.2, leafLen:1.25, leafWide:0.80, lobes:0.12, reach:0.95 }); },
             col:{ stem:[C(0.42,0.36,0.28), C(0.56,0.48,0.38)], leaves:[C(0.24,0.46,0.18), C(0.48,0.64,0.28)], fruit:[C(0.28,0.06,0.14), C(0.86,0.82,0.70)] } },
  lemon:   { id:'karaz', en:'Cherry', ar:'كرز', latin:'Prunus avium', note:"White blossom in April, dark red cherries by June. Mountain villages hold a festival for them.",
             season:[0,1], s:0.9, gMax:2.7, sway:0.3,
             build:function(P,g){ return G.tree(P,g,{ fruitR:0.045, fruitEvery:-0.25, crown:false, leafLen:1.55, leafWide:0.50, blossom:true, narrow:true, noRoots:true, lobes:0.05 }); },
             col:{ stem:[C(0.34,0.22,0.20), C(0.50,0.34,0.30)], leaves:[C(0.18,0.40,0.16), C(0.40,0.58,0.26)], fruit:[C(0.48,0.03,0.07), C(0.86,0.14,0.14)], flowers:[C(0.98,0.97,0.94), C(1,1,1)] } },
  iris:    { id:'sawsan', en:'Sofar iris', ar:'سوسن صوفر', latin:'Iris sofarana', note:"Found only on a few slopes of Mount Lebanon. Big pale flowers, veined dark purple, in late spring.",
             season:[0], s:0.95, gMax:1.6, sway:0.5,
             build:function(P,g){ return G.iris(P,g); },
             col:{ stem:GREENSTEM, leaves:[C(0.26,0.42,0.28), C(0.48,0.60,0.44)], flowers:[C(0.36,0.22,0.40), C(0.86,0.80,0.90)] } },
  orange:  { id:'tuffah', en:'Apple', ar:'تفاح', latin:'Malus domestica', note:"The fruit of the high villages, where the winters are cold enough. Picked in autumn and kept all winter.",
             season:[2], s:0.95, gMax:2.8, sway:0.25,
             build:function(P,g){ return G.tree(P,g,{ fruitR:0.085, fruitSquash:0.92, fruitEvery:-0.15, leafLen:1.25, leafWide:0.60, blossom:true, lobes:0.08, noRoots:true, reach:0.92 }); },
             col:{ stem:[C(0.36,0.30,0.26), C(0.50,0.42,0.36)], leaves:[C(0.20,0.40,0.16), C(0.42,0.58,0.28)], fruit:[C(0.70,0.08,0.08), C(0.92,0.62,0.22)], flowers:[C(0.98,0.84,0.88), C(1,0.95,0.96)] } },
  nakhleh: { id:'arz', en:'Cedar of Lebanon', ar:'أرز', latin:'Cedrus libani', note:"The tree on the flag. It grows slowly for a thousand years and more, in tiers of level branches.",
             season:[3], s:1.0, gMax:3.0, sway:0.12,
             build:function(P,g){ return G.cedar(P, g * 0.55, { bed:true }); },
             col:{ stem:[C(0.36,0.30,0.26), C(0.52,0.46,0.40)], leaves:[C(0.18,0.34,0.28), C(0.40,0.56,0.48)], fruit:[C(0.52,0.48,0.34), C(0.66,0.62,0.46)] } }
};
window.SAVE_SPECIES = {
  ps:new Set(SPECIES.map(function (sp) { return sp.id; })),
  lb:new Set(SPECIES.map(function (sp) { return LEBANON[sp.id] ? LEBANON[sp.id].id : sp.id; }).concat('khubeiza'))
};
if (window.REGION === 'lb') SPECIES.forEach(function (sp, i) { var L = LEBANON[sp.id]; if (L) SPECIES[i] = L; });
window.SPECIES_BY_ID = {};
// economy curve: each new plant costs ~3.4x the last but only yields ~2.7x, so the slope steepens slowly
SPECIES.forEach(function (s, i) {
  s.tier = i; SPECIES_BY_ID[s.id] = s;
  s.cost = i === 0 ? 5 : Math.round(5 * Math.pow(3.4, i) / Math.pow(10, Math.floor(Math.log10(5 * Math.pow(3.4, i))) - 1)) * Math.pow(10, Math.floor(Math.log10(5 * Math.pow(3.4, i))) - 1);
  s.yield = Math.max(2, Math.round(2 * Math.pow(2.75, i)));
  s.cycle = Math.round(6 + 3.4 * i);
  s.grow = Math.round(15 + 12 * i);
});

// Botany. Each species' leaf (shape, stalk, how it cups and droops, serration) and its year.
// k is the leaf pattern in the shader. Seasons run 0 spring, 1 summer, 2 autumn, 3 winter, continuous.
var LEAF = {
  zaytoun:  { k:1, petiole:0.05, body:0.60, tipSharp:0.35, cup:0.10, droop:0.03, giants:0.20, curl:0.5 },        // narrow lance, silver beneath
  lemon:    { k:2, petiole:0.16, body:0.50, tipSharp:0.25, cup:0.18, droop:0.07, giants:0.30, shoulder:0.08 },    // winged stalk, glossy
  orange:   { k:2, petiole:0.18, body:0.48, tipSharp:0.20, cup:0.18, droop:0.07, giants:0.30, shoulder:0.10 },
  rumman:   { k:5, petiole:0.06, body:0.55, tipSharp:0.10, cup:0.10, droop:0.05, giants:0.25 },                   // narrow, shiny, bronze when new
  louz:     { k:6, petiole:0.12, body:0.70, tipSharp:0.45, cup:0.08, droop:0.09, giants:0.25, teeth:14, toothD:0.16 },
  kharroub: { k:7, petiole:0.06, body:0.42, tipSharp:0.00, cup:0.20, droop:0.03, giants:0.15 },                   // round leathery leaflets
  summaq:   { k:8, petiole:0.04, body:0.60, tipSharp:0.35, cup:0.08, droop:0.08, giants:0.20, teeth:9, toothD:0.24 },
  fig:      { k:3, petiole:0.35, droop:0.14, cupMul:1.8 },
  grape:    { k:4, petiole:0.38, droop:0.10, cupMul:1.5 },
  maramiya: { k:9, petiole:0.10, body:0.60, tipSharp:0.10, cup:0.22, droop:0.04, curl:0.6, wave:0.05 },
  mint:     { k:10, petiole:0.05, body:0.55, tipSharp:0.30, cup:0.22, droop:0.03, teeth:10, toothD:0.18, wave:0.04, giants:0.2 },
  zaatar:   { k:11, petiole:0.0, body:0.60, tipSharp:0.20, cup:0.18, droop:0.02 },
  khubeiza: { k:12 },
  cyclamen: { k:13, petiole:0.0, droop:0.04, cupMul:1.0 },
  iris:     { k:14, droop:0.10, cup:0.05 },
  wheat:    { k:14, droop:0.18, cup:0.05 },
  nakhleh:  { k:14, droop:0.06, cup:0.05 },
  babounej: { k:15, cup:0.05 },
  anemone:  { k:15, cup:0.08, droop:0.04 },
  sabr:     { k:0 },
  toot:     { k:6, petiole:0.18, body:0.80, tipSharp:0.25, cup:0.10, droop:0.08, giants:0.35, shoulder:0.18, teeth:20, toothD:0.10 },   // broad, toothed, sometimes lobed
  karaz:    { k:6, petiole:0.20, body:0.62, tipSharp:0.45, cup:0.10, droop:0.10, giants:0.25, teeth:18, toothD:0.12 },
  tuffah:   { k:6, petiole:0.14, body:0.62, tipSharp:0.30, cup:0.14, droop:0.06, giants:0.25, teeth:16, toothD:0.08 },
  sawsan:   { k:14, droop:0.10, cup:0.05 },
  tabgh:    { k:6, petiole:0.04, body:0.55, tipSharp:0.40, cup:0.10, droop:0.22, giants:0.20, wave:0.06 },                // big, soft, drooping at the tip
  arz:      { k:20, petiole:0, body:0.45, tipSharp:0.15, cup:0.04, droop:0.03, curl:0.0, ridge:0 }
};
// a(utumn) from..to, d(rop) from..to, o(ut, new leaves) from..to; b(loom) from..to; r(ipen) from..to with the unripe colour
var PHENO = {
  fig:     { a:[2.20, 2.75], d:[2.70, 3.05], o:[3.85, 4.25], r:[0.9, 1.5], unripe:[0.38,0.54,0.22] },
  grape:   { a:[2.10, 2.65], d:[2.70, 3.00], o:[4.00, 4.35], b:[0.15, 0.50], r:[1.1, 1.8], unripe:[0.56,0.68,0.30] },
  rumman:  { a:[2.35, 2.85], d:[2.85, 3.15], o:[3.90, 4.30], r:[1.7, 2.5], unripe:[0.66,0.60,0.30] },
  louz:    { a:[2.20, 2.70], d:[2.70, 3.00], o:[3.85, 4.20], b:[3.30, 3.95], r:[0.2, 1.4], unripe:[0.42,0.56,0.34] },
  summaq:  { a:[1.95, 2.50], d:[2.60, 2.95], o:[4.05, 4.40], r:[1.4, 2.0], unripe:[0.46,0.52,0.24] },
  zaytoun: { b:[0.45, 0.80], r:[1.9, 2.8], unripe:[0.40,0.50,0.20] },
  lemon:   { b:[3.80, 4.50], r:[2.6, 3.4], unripe:[0.36,0.54,0.18] },
  orange:  { b:[3.80, 4.50], r:[2.6, 3.5], unripe:[0.34,0.52,0.18] },
  kharroub:{ r:[1.0, 2.4], unripe:[0.40,0.48,0.22] },
  nakhleh: { r:[1.4, 2.4], unripe:[0.80,0.72,0.20] },
  sabr:    { r:[0.8, 1.4], unripe:[0.50,0.62,0.30] },
  anemone: { b:[3.30, 4.60] },
  toot:    { a:[2.20, 2.70], d:[2.70, 3.00], o:[3.90, 4.25], r:[0.90, 1.40], unripe:[0.80,0.82,0.62] },
  karaz:   { a:[2.10, 2.60], d:[2.60, 2.95], o:[3.85, 4.15], b:[0.05, 0.35], r:[0.75, 1.05], unripe:[0.70,0.62,0.30] },
  tuffah:  { a:[2.30, 2.80], d:[2.80, 3.10], o:[3.90, 4.25], b:[0.10, 0.45], r:[1.80, 2.40], unripe:[0.50,0.62,0.30] },
  sawsan:  { b:[0.30, 0.75] },
  tabgh:   { b:[1.00, 1.90] },
  arz:     { r:[2.0, 2.6] },
  babounej:{ b:[0.00, 0.60] },
  cyclamen:{ b:[2.50, 3.90] },
  iris:    { b:[0.10, 0.55] },
  maramiya:{ b:[0.00, 0.50] },
  mint:    { b:[1.00, 1.70] },
  zaatar:  { b:[0.30, 1.30] },
  khubeiza:{ b:[3.50, 4.70] }
};
function ramp(x, a, b) { return Math.max(0, Math.min(1, (x - a) / (b - a))); }
function inWin(x, a, b, f) { // 0..1 inside a window that may wrap past winter, with soft edges f
  var y = x; if (b > 4 && y < a) y += 4;
  return Math.min(ramp(y, a - f, a + f), 1 - ramp(y, b - f, b + f));
}
// what the year is doing to a species right now: autumn colour, share of leaves fallen, share of flowers open, ripeness
window.phenology = function (sp, x) {
  var p = PHENO[sp.id] || {}, out = { autumn:0, drop:0, bloom:1, ripe:1, unripe:p.unripe };
  x = ((x % 4) + 4) % 4;
  if (p.d) {
    var y = x < 1.0 ? x + 4 : x;                                   // the leafless stretch runs through winter into spring
    out.drop = Math.min(ramp(y, p.d[0], p.d[1]), 1 - ramp(y, p.o[0], p.o[1]));
    out.autumn = y < p.o[0] ? ramp(y, p.a[0], p.a[1]) : 0;
  }
  if (p.b) out.bloom = inWin(x, p.b[0], p.b[1], 0.12);
  if (p.r) out.ripe = ramp(x, p.r[0], p.r[1]);
  return out;
};
// bark patterns in the shader: 0 green stem, 1 olive, 2 citrus, 3 fig, 4 vine, 5 pomegranate, 6 almond, 7 carob/oak, 8 sumac/terebinth, 9 pine, 10 palm
var BARK = { zaytoun:1, lemon:2, orange:2, fig:3, grape:4, rumman:5, louz:6, kharroub:7, summaq:8, nakhleh:10, toot:7, karaz:6, tuffah:6, arz:8 };
window.BARK_EXTRA = function (o) { for (var k in o) BARK[k] = o[k]; };
window.barkOf = function (id) { return BARK[id] || 0; };
SPECIES.forEach(function (sp) { sp.leaf = LEAF[sp.id] || { k:0 }; sp.bark = BARK[sp.id] || 0; sp.deciduous = !!(PHENO[sp.id] && PHENO[sp.id].d); });
window.PHENO_EXTRA = function (o) { for (var k in o) PHENO[k] = o[k]; };
window.isDeciduous = function (id) { return !!(PHENO[id] && PHENO[id].d); };

// part name -> material id and default colour if the species doesn't set one
window.PART_MAT = { stem:11, wood:10, leaves:1, flowers:1, hearts:7, fruit:7 };
})();

