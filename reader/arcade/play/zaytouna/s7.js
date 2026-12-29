
(function () {
'use strict';
var M = ENG.math, clamp = M.clamp, mix = M.mix;
var LB = window.REGION === 'lb';
var GARDEN_KEYS = { ps:'zaytouna-save-v1', lb:'zaytouna-save-lebanon-v1' };
var SAVE_KEY = GARDEN_KEYS[LB ? 'lb' : 'ps'];
var canvas = document.getElementById('c');
var gl = ENG.initGL(canvas);
if (!gl) { document.body.innerHTML = '<p style="padding:30px;font:18px Georgia">This game needs WebGL.</p>'; return; }
var L = ENG.loc;

// ---------- data ----------
var SEASONS = [
  { en:'Spring', ar:'الربيع', dir:[-0.70,0.55,0.30], sun:[1.00,0.96,0.86], sky:[0.52,0.70,0.90], hor:[0.88,0.91,0.88], hemiG:[0.50,0.46,0.34], grass:[[0.42,0.54,0.24],[0.60,0.66,0.32]] },
  { en:'Summer', ar:'الصيف', dir:[-0.58,0.70,0.28], sun:[1.00,0.93,0.76], sky:[0.48,0.66,0.88], hor:[0.93,0.89,0.80], hemiG:[0.58,0.48,0.34], grass:[[0.70,0.60,0.34],[0.84,0.74,0.48]] },
  { en:'Autumn', ar:'الخريف', dir:[-0.76,0.44,0.32], sun:[1.00,0.85,0.64], sky:[0.56,0.66,0.82], hor:[0.93,0.83,0.70], hemiG:[0.56,0.44,0.32], grass:[[0.60,0.50,0.30],[0.74,0.62,0.40]] },
  { en:'Winter', ar:'الشتاء', dir:[-0.80,0.36,0.30], sun:[0.92,0.94,0.98], sky:[0.58,0.68,0.80], hor:[0.84,0.87,0.88], hemiG:[0.46,0.44,0.38], grass:[[0.34,0.48,0.26],[0.50,0.60,0.36]] }
];
var SEASON_LEN = 150;
// a day on the hill: five minutes from midnight to midnight; the sun is up from about 0.22 to 0.78
var DAY_LEN = 300, devDay = null;
var UPG = [
  { id:'well', en:'Rain cistern', ar:'بير', max:20, cost:function(l){ return 100 * Math.pow(3.2, l); }, fx:function(l){ return 'grows ' + Math.round((Math.pow(1.08, l) - 1) * 100) + '% faster'; } },
  { id:'compost', en:'Goat manure', ar:'زبل', max:30, cost:function(l){ return 200 * Math.pow(3.4, l); }, fx:function(l){ return 'harvests ×' + fmt1(Math.pow(1.12, l)); } },
  { id:'cousins', en:'Cousins', ar:'ولاد العم', max:12, cost:function(l){ return 500 * Math.pow(5, l); }, fx:function(l){ return l ? Math.min(l, 8) + (l === 1 ? ' cousin picks' : ' cousins pick') + ' for you' + (l > 4 ? ', walking faster' : '') : 'nobody picks for you yet'; } },
  { id:'press', en:'Olive press', ar:'معصرة', max:15, cost:function(l){ return 2000 * Math.pow(4.5, l); }, fx:function(l){ return 'olives ×' + fmt1(1 + 0.5 * l); } },
  { id:'cart', en:'Donkey cart', ar:'حمار وعربة', max:25, cost:function(l){ return 3000 * Math.pow(3.8, l); }, fx:function(l){ return 'market prices ×' + fmt1(Math.pow(1.08, l)); } },
  { id:'wild', en:'Let it go wild', ar:'خلّيها برية', max:12, cost:function(l){ return 1500 * Math.pow(4.2, l); }, fx:function(l){ return l ? 'flowers, capers and wild bees, everything ×' + fmt1(Math.pow(1.10, l)) : 'the edges are kept bare'; } },
  { id:'hives', en:'Beehives', ar:'خلايا النحل', max:13, cost:function(l){ return 2500 * Math.pow(4.4, l); }, fx:function(l){ return l ? Math.min(l + 1, 14) + ' clay hives: honey, and blossom harvests ×' + fmt1(1 + 0.06 * l) : 'no bees kept yet'; } }
];
// plants the bees work: they set more fruit and seed when the hives are near (olive, wheat, pine and palm are wind-pollinated; figs have their own wasp)
var POLLEN = { tuffah:1, karaz:1, sawsan:1, louz:1, lemon:1, orange:1, rumman:1, maramiya:1, zaatar:1, mint:1, babounej:1, anemone:1, cyclamen:1, iris:1, khubeiza:1, summaq:1, sabr:1, kharroub:1 };
if (LB) UPG.forEach(function (u) {
  if (u.id === 'well') { u.en = 'Mountain spring'; u.ar = 'عين'; }
  if (u.id === 'cart') { u.en = 'Mule'; u.ar = 'بغل'; }
});
var LV_MAX = 150;
function lvOf(pl) { return pl && pl.lv ? pl.lv : 1; }
// trees, vines and cactus stay when the terraces are handed on; herbs and grain are sown again
function perennial(id) { var sp = SPECIES_BY_ID[id]; return !!sp && (sp.gMax >= 2.4 || id === 'grape'); }
// generations a tree has been on the hill; Jiddo's olive was old before anyone kept count
function ageOf(pl) { return pl ? (pl.old ? 30 + (pl.age || 0) : pl.age || 0) : 0; }
function ageMul(pl) { var a = pl && !pl.old ? Math.min(pl.age || 0, 12) : 0; return 1 + 0.5 * a; }
function ageWords(pl) {
  if (pl.old) return 'A rumi olive, as the old ones are called here, more than a thousand years old. It has seen ' + (pl.age ? (pl.age + 1) + ' generations of this family' : 'every family that has worked this hill') + ', and its trunk has split into several.';
  var a = pl.age || 0;
  return ['Planted this generation.', 'Planted by the last generation.', 'Planted by the grandparents.', 'Planted by the great-grandparents.'][a] || 'Planted ' + a + ' generations ago, before anyone now living was born.';
}
function lvMul(pl) { var l = lvOf(pl); return l * Math.pow(2, Math.floor(l / 10)); }
function overOf(pl) { return clamp((lvOf(pl) - 1) / 60, 0, 1); }
function obOf(pl) { return Math.round(overOf(pl) * 16); }
function tendCost(sp, pl, n) { var l = lvOf(pl), base = pl && pl.old ? 30 : sp.cost * 0.6, c = 0; for (var i = 0; i < (n || 1); i++) c += base * Math.pow(1.17, l - 1 + i); return c; }
function cousinEvery(l) { return Math.max(1.5, 30 / l); }

// ---------- state ----------
var st, lastSavedRaw = null, saveIssue = null, pendingRegion = null;
function fresh(keep) {
  var s = { coins:10, total:0, runTotal:0, owned:4, plants:{}, up:{ well:0, compost:0, cousins:0, press:0, cart:0, wild:0, hives:0 }, seeds:0, seen:{ zaytoun:true }, seasonT:20, saved:Date.now(), sound:true, cousinT:0 };
  if (keep) { s.seeds = keep.seeds; s.seen = keep.seen; s.seasonT = keep.seasonT; s.sound = keep.sound; s.total = keep.total; s.activeDebt = keep.activeDebt || 0; }
  s.plants[SCENE.order[0]] = { id:'zaytoun', g:1, t:0, ready:1, old:true };
  return s;
}
function load() {
  try {
    lastSavedRaw = localStorage.getItem(SAVE_KEY);
  } catch (e) { saveIssue = 'unavailable'; }
  if (lastSavedRaw == null) return null;
  try {
    var saved = JSON.parse(lastSavedRaw);
    if (validGarden(saved, LB ? 'lb' : 'ps')) return saved;
  } catch (e) {}
  saveIssue = 'unreadable';
  return null;
}
var tourOn = false, realSt = null, saveBox = null, loadingCode = false;
// a save code holds both hillsides' saves: ZT1: followed by base64 of {ps, lb}
function saveCode(currentOnly) {
  var o = {}, sibling = LB ? 'ps' : 'lb';
  if (!currentOnly) try {
    var siblingRaw = localStorage.getItem(GARDEN_KEYS[sibling]);
    if (siblingRaw && validGarden(JSON.parse(siblingRaw),sibling)) o[sibling] = siblingRaw;
  } catch (e) {}
  var garden = realSt || st;
  var savedAt = graphicsLost ? (hiddenAt == null ? Date.now() : hiddenAt) : Date.now();
  o[LB ? 'lb' : 'ps'] = JSON.stringify(Object.assign({},garden,{saved:savedAt}));
  return 'ZT1:' + btoa(unescape(encodeURIComponent(JSON.stringify(o))));
}
function record(x) { return x && typeof x === 'object' && !Array.isArray(x); }
function nonnegative(x) { return Number.isFinite(x) && x >= 0; }
function validGarden(s, region) {
  if (!record(s) || !record(s.plants) || !record(s.up) || !record(s.seen)) return false;
  if (!['coins','total','runTotal','seasonT','seeds'].every(function (k) { return nonnegative(s[k]); })) return false;
  if (!Number.isInteger(s.owned) || s.owned < 4 || s.owned > SCENE.order.length) return false;
  if ((s.saved != null && !nonnegative(s.saved)) || (s.dayT != null && !nonnegative(s.dayT))) return false;
  if (s.wedT != null && (!Array.isArray(s.wedT) || !s.wedT.every(nonnegative))) return false;
  if (s.activeDebt != null && !nonnegative(s.activeDebt)) return false;
  if (!UPG.every(function (u) {
    var value = s.up[u.id];
    return nonnegative(value) || (value == null && (u.id === 'wild' || u.id === 'hives'));
  })) return false;
  return Object.keys(s.plants).every(function (slot) {
    var plant = s.plants[slot], index = Number(slot);
    return String(index) === slot && Number.isInteger(index) && index >= 0 && index < SCENE.plots.length &&
      record(plant) && SAVE_SPECIES[region].has(plant.id) && nonnegative(plant.g) && plant.g <= 1 &&
      nonnegative(plant.t) && Number.isInteger(plant.ready) && plant.ready >= 0 && plant.ready <= 3 &&
      (plant.lv == null || Number.isInteger(plant.lv) && plant.lv >= 1) &&
      (plant.age == null || nonnegative(plant.age)) &&
      (plant.dna == null || record(plant.dna) &&
        ['size','leaf','dense','lean'].every(function (k) { return nonnegative(plant.dna[k]); }));
  });
}
function readSaveCode(t) {
  t = (t || '').replace(/\s+/g, '');
  if (t.indexOf('ZT1:') !== 0) return null;
  try {
    var o = JSON.parse(decodeURIComponent(escape(atob(t.slice(4)))));
    if (!record(o) || !(o.ps || o.lb)) return null;
    var ok = ['ps','lb'].every(function (r) {
      return o[r] == null || typeof o[r] === 'string' && validGarden(JSON.parse(o[r]),r);
    });
    return ok ? o : null;
  } catch (e) { return null; }
}
function writeImportedGardens(data) {
  var regions = ['ps','lb'].filter(function (r) { return data[r]; });
  var before = {}, written = [];
  try {
    regions.forEach(function (r) { before[r] = localStorage.getItem(GARDEN_KEYS[r]); });
    regions.forEach(function (r) {
      localStorage.setItem(GARDEN_KEYS[r],data[r]);
      written.push(r);
    });
    return 'ok';
  } catch (e) {
    var restored = true;
    written.reverse().forEach(function (r) {
      try {
        if (localStorage.getItem(GARDEN_KEYS[r]) !== data[r]) { restored = false; return; }
        if (before[r] == null) localStorage.removeItem(GARDEN_KEYS[r]);
        else localStorage.setItem(GARDEN_KEYS[r],before[r]);
      } catch (_) { restored = false; }
    });
    return restored ? 'failed' : 'incomplete';
  }
}
function save() { return !tourOn && !graphicsLost && saveGarden(st); }
function setSaveIssue(issue) {
  if (saveIssue === issue) return;
  saveIssue = issue;
  updateSaveNotice();
}
function updateSaveNotice() {
  var notice = document.getElementById('saveNotice');
  notice.hidden = !saveIssue;
  notice.querySelector('span').textContent = saveIssue === 'conflict' ? 'Saved in another tab' :
    saveIssue === 'unreadable' ? 'Saved garden could not open' : 'Garden not saving';
}
function saveGarden(garden, snapshotTime) {
  if (!garden || loadingCode || saveIssue === 'conflict' || saveIssue === 'unreadable') return false;
  try {
    if (localStorage.getItem(SAVE_KEY) !== lastSavedRaw) {
      setSaveIssue('conflict');
      return false;
    }
    var savedAt = snapshotTime == null ? Date.now() : snapshotTime;
    var raw = JSON.stringify(Object.assign({},garden,{saved:savedAt}));
    localStorage.setItem(SAVE_KEY,raw);
    garden.saved = savedAt;
    lastSavedRaw = raw;
    setSaveIssue(null);
    return true;
  } catch (e) { setSaveIssue('unavailable'); return false; }
}
addEventListener('storage',function (event) {
  if (event.key === SAVE_KEY && event.newValue !== lastSavedRaw && !loadingCode) setSaveIssue('conflict');
});
st = load() || fresh();
if (LB) { for (var mk in st.plants) if (st.plants[mk] && st.plants[mk].id === 'khubeiza') st.plants[mk].id = 'tabgh'; if (st.seen && st.seen.khubeiza) st.seen.tabgh = true; }   // mallow gave way to tobacco here
if (st.up.wild == null) st.up.wild = 0;
if (st.up.hives == null) st.up.hives = 0;

// ---------- rules ----------
var tourTimers = null;
var candleT = 0;   // a candle left at the maqam's door burns for a while
var IRRIGATION_SECONDS = 90;
var flowT = 0;   // seconds of water left after the gate at the qanat is opened
function irrigationReach() { return st.up.well >= 8 ? 100 : 0.8 + (IRRIGATION_SECONDS-flowT)*8; }
function speed(away) { return Math.pow(1.08, st.up.well) * (!away && flowT > 0 ? 1.25 : 1); }
function seasonIdx() { return Math.floor(st.seasonT / SEASON_LEN) % 4; }
function inSeason(sp) { return sp.season.indexOf(seasonIdx()) >= 0; }
function value(sp, pl, away) {
  var v = (pl && pl.old) ? 3 : sp.yield;
  v *= Math.pow(1.12, st.up.compost) * Math.pow(1.08, st.up.cart) * (1 + 0.10 * st.seeds) * Math.pow(1.10, st.up.wild || 0) * lvMul(pl) * ageMul(pl);
  if (sp.id === 'zaytoun') v *= (1 + 0.5 * st.up.press) * (!away && harvestKind === 'olive' ? 2 : 1);
  if (sp.id === 'tuffah' && !away && harvestKind === 'apple') v *= 2;
  if (POLLEN[sp.id]) v *= 1 + 0.06 * (st.up.hives || 0);
  if (inSeason(sp)) v *= sp.seasonX || 2;
  return v;
}
function cycle(sp, pl, away) { return ((pl && pl.old) ? 5 : sp.cycle) / speed(away); }
function countOf(id) { var n = 0; for (var k in st.plants) if (st.plants[k].id === id && !st.plants[k].old) n++; return n; }
function seedCost(sp) { return sp.cost * Math.pow(1.12, countOf(sp.id)); }
function plotCost() { return 25 * Math.pow(2.6, st.owned - 4); }
function owns(pi) { return SCENE.order.indexOf(pi) < st.owned; }
function nextPlot() { return st.owned < SCENE.order.length ? SCENE.order[st.owned] : -1; }
function firstEmptyBed() {
  for (var i = 0; i < st.owned; i++) if (!st.plants[SCENE.order[i]]) return SCENE.order[i];
  return -1;
}
function freeBedCount() {
  var count = 0;
  for (var i = 0; i < st.owned; i++) if (!st.plants[SCENE.order[i]]) count++;
  return count;
}
function firstPickTime(sp) { return Math.ceil(sp.grow / speed() + cycle(sp)); }
function incomeRate(away) {
  var r = 0;
  for (var k in st.plants) { var pl = st.plants[k], sp = SPECIES_BY_ID[pl.id]; if (pl.g >= 1) r += value(sp,pl,away) / cycle(sp,pl,away); }
  return r;
}
var HONEY_JAR = 24;
function honeyPace() {
  var n = 0; for (var k in st.plants) if (POLLEN[st.plants[k].id] && st.plants[k].g >= 1) n++;
  return [1.5, 1.0, 0.6, 0.45][seasonIdx()] * (0.55 + 0.09 * Math.min(n, 10));
}
function honeyValue() { return Math.max(5, incomeRate() * HONEY_JAR * 0.035 * st.up.hives); }
function seedGain() { return Math.floor(3 * Math.sqrt(st.runTotal / 1e8)); }

function earn(v) { st.coins += v; st.total += v; st.runTotal += v; }
function ripeningTime(pl,sp,time,pace) {
  if (pl.g >= 1) return time;
  var needed = (1-pl.g)*sp.grow/pace;
  if (time < needed) { pl.g += time*pace/sp.grow; return 0; }
  pl.g = 1;
  return time-needed;
}
function tick(dt) {
  var prevSeason = seasonIdx();
  st.seasonT += dt; st.dayT = ((st.dayT == null ? DAY_LEN * 0.3 : st.dayT) + dt) % DAY_LEN;
  var cropTime = dt + Math.min(dt,flowT)*0.25;
  flowT = Math.max(0,flowT-dt);
  if (candleT > 0) candleT -= dt;
  if (seasonIdx() !== prevSeason) seasonChanged();
  var pace = speed(true);
  for (var k in st.plants) {
    var pl = st.plants[k], sp = SPECIES_BY_ID[pl.id];
    var time = ripeningTime(pl,sp,cropTime,pace);
    if (time <= 0 || pl.ready >= 3) continue;
    // Keep carried progress in ordinary seconds at the current cistern level.
    pl.t += time;
    var c = cycle(sp,pl,true);
    while (pl.t >= c && pl.ready < 3) { pl.t -= c; pl.ready++; }
    if (pl.ready >= 3) pl.t = 0;
  }
  // honey: the bees fill a jar every so often, more in spring and when more bee plants are in bloom
  if (st.up.hives > 0) {
    st.honeyT = (st.honeyT || 0) + dt * honeyPace();
    if (st.honeyT >= HONEY_JAR) {
      st.honeyT -= HONEY_JAR;
      var hv = honeyValue(); earn(hv); st.jars = (st.jars || 0) + 1;
      if (!tourOn && life && life.honeyAt && dt < 1) { floatText('+' + fmt(hv) + ' honey', life.honeyAt(), true); if (Math.random() < 0.5) chime(3, 0.16); }
    }
  }
  if (st.up.cousins > 0 && !life) {
    st.cousinT += dt;
    if (st.cousinT >= cousinEvery(st.up.cousins)) {
      st.cousinT = 0;
      for (k in st.plants) if (st.plants[k].ready > 0) harvest(+k, true);
    }
  }
}
function harvest(pi, quiet) {
  var pl = st.plants[pi]; if (!pl || pl.ready <= 0) return;
  var sp = SPECIES_BY_ID[pl.id], v = value(sp, pl) * pl.ready;
  if (LB) {   // the mountain's two household trades: silk in spring, cured tobacco from midsummer to the end of autumn
    var hx = ((seasonX() % 4) + 4) % 4;
    if ((sp.id === 'toot' && hx > 0.15 && hx < 1.0) || (sp.id === 'tabgh' && hx > 1.15 && hx < 2.9)) v *= 1.5;
  }
  var firstPick = !quiet && !tourOn && pl.old && st.total === 0 && firstEmptyBed() >= 0;
  pl.ready = 0;
  earn(v);
  if ((sp.id === 'zaytoun' && harvestKind === 'olive') || (sp.id === 'tuffah' && harvestKind === 'apple')) st.oilYear = (st.oilYear || 0) + v;
  var p = SCENE.plots[pi], g = gfx[pi];
  if (!tourOn) floatText('+' + fmt(v), [p.x, p.y + (g ? g.top * 0.7 : 1.2), p.z], quiet);
  if (!quiet) chime(sp.tier, 0.55);
  if (firstPick) toast('Open Seeds to plant in a cleared bed.', 'افتح البذور لتزرع في حاكورة جاهزة');
}

// Apply the same capped absence whether the tab was hidden or the page was closed.
function applyAway(seconds) {
  var away = clamp(seconds,0,8*3600);
  if (away < 30) return false;
  var picked = 0, honey = 0, pace = speed(true);
  for (var k in st.plants) {
    var pl = st.plants[k], sp = SPECIES_BY_ID[pl.id], time = ripeningTime(pl,sp,away,pace);
    if (time <= 0) continue;
    var period = cycle(sp,pl,true), elapsed = pl.t+time, cycles = Math.floor(elapsed/period);
    pl.t = elapsed-cycles*period;
    if (st.up.cousins > 0) picked += cycles*value(sp,pl,true)*0.5;
    else {
      pl.ready = Math.min(3,pl.ready+cycles);
      if (pl.ready === 3) pl.t = 0;
    }
  }
  st.seasonT += away*0.25;
  if (st.up.hives > 0) honey = incomeRate(true)*away*0.035*st.up.hives*0.5;
  if (picked+honey > 0) {
    earn(picked+honey);
    var credit = [];
    if (picked > 0) credit.push('the family picked <b>'+fmt(picked)+'</b>');
    if (honey > 0) credit.push('honey earned <b>'+fmt(honey)+'</b>');
    setTimeout(function () { toast('While you were away, '+credit.join(' and ')+'.','وأنت بعيد'); },1400);
  }
  return true;
}
applyAway((Date.now()-(st.saved || Date.now()))/1000);

// ---------- graphics ----------
var scn = SCENE.build();
var G = {};
['soil','stone','cap','stairs','grass','house','dome','dark','wood','jars','village','vdomes','sky','bed','disc','scrub','rocks','backing','berm'].forEach(function (k) { G[k] = ENG.upload(scn[k]); });
G.ridges = scn.ridges.map(ENG.upload); G.qwater = scn.qwater ? ENG.upload(scn.qwater) : null; G.qhole = scn.qhole ? ENG.upload(scn.qhole) : null;
G.qflow = ENG.upload(scn.qflow); G.qspurs = ENG.upload(scn.qspurs); G.qbed = ENG.upload(scn.qbed);
G.doorstepLight = ENG.upload(scn.doorstepLight);
G.ovenMouths = ENG.upload(scn.ovenMouths);
['maqam','mcloth','tleaves','pot','trays','cocoons'].forEach(function (k) { G[k] = scn[k] ? ENG.upload(scn[k]) : null; }); G.lamps = scn.lamps ? ENG.upload(scn.lamps) : null;
G.roof = scn.roof ? ENG.upload(scn.roof) : null; G.arches = scn.arches ? ENG.upload(scn.arches) : null;
G.cypS = ENG.upload(scn.cypress.stem); G.cypL = ENG.upload(scn.cypress.leaves); G.cypC = ENG.upload(scn.cypress.cones);
G.weeds = scn.weeds.map(function (w) { return { leaves:ENG.upload(w.leaves), fruit:ENG.upload(w.fruit) }; });
G.spark = ENG.upload(ENG.createOrb([0,0,0], 1, 1));
var gfx = {};
// every plant is its own: a little genome drawn from where it stands and what it is
function dnaOf(pi, pl) {
  if (!pl.dna) { var r = M.rng(pi * 7919 + SPECIES_BY_ID[pl.id].tier * 131 + 17); pl.dna = { size:0.88 + r() * 0.24, leaf:0.90 + r() * 0.22, dense:0.86 + r() * 0.30, lean:r() * 6.283 }; }
  return pl.dna;
}
var devGrow = 1, timeScale = 1, windMul = 1;
function plantP(pi, pl) {
  var p = SCENE.plots[pi], sp = SPECIES_BY_ID[pl.id], dna = dnaOf(pi, pl);
  var o = overOf(pl), herb = sp.gMax < 2;
  var ag = ageOf(pl), anc = pl.old ? 1 : Math.min(1, (pl.age || 0) / 6) * 0.8;
  return { hero:pl.old && sp.id === 'zaytoun' ? (IS_PHONE ? 0.55 : 1) : 0, age:sp.id === 'zaytoun' ? anc : 0, x:p.x, y:p.y, z:p.z, s:sp.s * dna.size * (pl.old ? 1.3 : 1) * (1 + 0.06 * Math.min(pl.old ? 0 : ag, 6)) * (1 + (herb ? 0.16 : 0.32) * o), seed:1.1 + pi * 1.618 + sp.tier * 0.37 + dna.lean, seedInt:pi * 131 + sp.tier * 17, full:dna.dense * (1 + (herb ? 0.5 : 0.9) * o), leafS:dna.leaf * (herb ? 1 + 0.08 * o : 1), bloom:1 + 0.8 * o };
}
function stageOf(pl) { return pl.g >= 1 ? 24 : Math.floor(pl.g * 24); }
// leaves lean to where the sun sits this season (and a little toward the viewer); a new season re-aims them
var sunKey = -1;
function leafLight() { var d = SEASONS[seasonIdx()].dir; return [d[0] * 0.75, d[1] * 0.75 + 0.2, d[2] * 0.75 + 0.3]; }
function freeGfx(pi) { var g = gfx[pi]; if (!g) return; shadowDirty = true; g.draws.forEach(function (d) { ENG.free(d.o); }); delete gfx[pi]; }
function buildGfx(pi) {
  var pl = st.plants[pi]; freeGfx(pi); if (!pl) return;
  var sp = SPECIES_BY_ID[pl.id], stage = stageOf(pl);
  var o = overOf(pl);
  var g = sp.gMax * (pl.old ? 1.35 : 1) * (1 + 0.04 * Math.min(pl.old ? 0 : pl.age || 0, 6)) * (0.12 + 0.88 * stage / 24) * (1 + (sp.gMax < 2 ? 0.5 : 0.85) * o) * devGrow;
  ENG.setLeafLight(leafLight());
  ENG.leafStyle(sp.leaf, pi * 131 + 7);
  var P0 = plantP(pi, pl), parts = sp.build(P0, g), draws = [], top = 0.6, rad = 0.3, base = SCENE.plots[pi].y, px0 = SCENE.plots[pi].x, pz0 = SCENE.plots[pi].z;
  ENG.leafStyle({ k:15, cup:0.08 }, pi * 57 + 3);
  if (o > 0.1 && stage >= 8) {
    // a tended plant stops being tidy: self-sown greens and herbs crowd in around its feet
    var p0 = SCENE.plots[pi], und = ENG.grow.patch({ x:p0.x, y:p0.y, z:p0.z, s:0.85 + o * 0.75, seed:pi * 2.3 + 0.7, seedInt:pi * 71 + 5, full:0.45 + o * 0.9, leafS:1, bloom:1 }, 0.45 + o * 0.8, { leafLen:1.2 });
    for (var up in und) if (und[up] && und[up].positions && und[up].positions.length) parts['under_' + up] = und[up];
  }
  // fallen leaves under trees: always a few under evergreens, a carpet under deciduous ones once they drop
  if (sp.gMax >= 2.4 && stage >= 20 && parts.leaves && sp.id !== 'nakhleh' && sp.id !== 'sabr' && sp.id !== 'arz') {
    ENG.leafStyle({ k:18, cup:0.02, droop:0, curl:0, ridge:0.01 }, pi * 37 + 11);
    var lit = [], lr = M.rng(pi * 99 + 5), spread = Math.min(2.4, 0.8 + g * 0.45) * P0.s, nl = sp.deciduous ? 70 : 24;
    for (var li = 0; li < nl; li++) {
      var la = lr() * 6.283, ld = Math.sqrt(lr()) * spread, lx = P0.x + Math.cos(la) * ld, lz = P0.z + Math.sin(la) * ld, ax = [Math.cos(la * 3.1), 0.02, Math.sin(la * 3.1)];
      var lsz = (sp.leaf.k === 3 || sp.leaf.k === 4 ? 0.36 : 0.24) * P0.s * (0.7 + lr() * 0.5);
      lit.push(ENG.createTreeLeafMesh([lx, P0.y + 0.035 + lr() * 0.02, lz], ax, [-ax[2], 0, ax[0]], [0, 1, 0], lsz, lsz * (sp.leaf.k === 3 || sp.leaf.k === 4 ? 0.8 : 0.32), li, 1));
    }
    parts.litter = ENG.combineMeshes(lit);
  }
  ENG.leafStyle(null);
  for (var part in parts) {
    var m = parts[part]; if (!m || !m.positions || !m.positions.length) continue;
    if (part !== 'litter' && part.indexOf('under_') !== 0) for (var i = 1; i < m.positions.length; i += 3) {
      if (m.positions[i] - base > top) top = m.positions[i] - base;
      var hr = Math.hypot(m.positions[i - 1] - px0, m.positions[i + 1] - pz0); if (hr > rad) rad = hr;
    }
    var oU = ENG.upload(m); if (!oU) continue;
    var under = part.indexOf('under_') === 0;
    var cc = under ? (part === 'under_fruit' ? [[0.96,0.94,0.86],[1,1,1]] : [[0.20,0.36,0.15],[0.40,0.54,0.24]]) : (sp.col[part] || (part === 'stem' ? [[0.30,0.36,0.18],[0.40,0.46,0.24]] : [[0.5,0.5,0.4]]));
    if (part === 'litter') cc = [[0.6,0.45,0.25],[0.7,0.55,0.3]];
    draws.push({ o:oU, part:part, base:cc[0], acc:cc[1] || cc[0], mat:part === 'litter' ? 1 : under ? (part === 'under_fruit' ? 0 : 1) : PART_MAT[part] });
  }
  gfx[pi] = { stage:stage, draws:draws, top:top, rad:rad, id:pl.id, ob:obOf(pl), dg:devGrow, sk:sunKey };
  shadowDirty = true;
}

// ---------- camera ----------
var view, proj, eye, W = 1, H = 1, DPR = 1, resScale = 1;
// ---------- picture quality: five steps, best first ----------
var QUALITY = [
  { en:'Finest',   ar:'أفضل',   dpr:2,    shadow:2048, park:1.00, grass:true,  col:'#56663a' },
  { en:'Fine',     ar:'عالي',   dpr:1.5,  shadow:2048, park:0.70, grass:true,  col:'#7a8a3e' },
  { en:'Balanced', ar:'متوسط',  dpr:1.25, shadow:1024, park:0.45, grass:true,  col:'#c99a2e' },
  { en:'Light',    ar:'خفيف',   dpr:1,    shadow:1024, park:0.25, grass:false, col:'#c0763a' },
  { en:'Lightest', ar:'أخف',    dpr:0.75, shadow:0,    park:0.12, grass:false, col:'#b0532e' }
];
// phones start on Balanced to limit pixel and shadow work
var lastFR = null;
var IS_PHONE = window.ZT_DEVICE.portable;
var QKEY = 'zaytouna-quality', qual = { lv:IS_PHONE ? 2 : 0, user:false, auto:false };
try { var q0 = JSON.parse(localStorage.getItem(QKEY)); if (q0 && q0.lv >= 0 && q0.lv < QUALITY.length) qual = q0; } catch (e) {}
function saveQual() { try { localStorage.setItem(QKEY, JSON.stringify(qual)); } catch (e) {} }
function overview() {
  var portrait = H > W;
  return { tx:0, ty:portrait ? 3.8 : 4.4, tz:-9, yaw:0, pitch:0.30, r:portrait ? clamp(24*H/W,52,64) : 46 };
}
var cam = { tx:0, ty:4.4, tz:-9, yaw:0, pitch:0.30, r:46, lens:0, lensX:0, goal:null, focus:-1 };
var tourFrame = null, tourOpticalScale = 1;
var reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
var sidePlaque = matchMedia('(min-width:640px) and (min-aspect-ratio:23/20)');
function plaqueSide() { return sidePlaque.matches; }
function resize() {
  var oldW = W, oldH = H, atHome = W > 1 && !tourOn && !awayFromHome();
  DPR = Math.min(QUALITY[qual.lv].dpr, window.devicePixelRatio || 1) * resScale;
  W = innerWidth; H = innerHeight;
  if (atHome && (W !== oldW || H !== oldH)) Object.assign(cam,overview(),{goal:null,trackGround:false});
  var pixelW = Math.round(W*DPR), pixelH = Math.round(H*DPR);
  if (canvas.width !== pixelW) canvas.width = pixelW;
  if (canvas.height !== pixelH) canvas.height = pixelH;
}
addEventListener('resize', resize); resize();
(function () { var o = overview(); for (var k in o) cam[k] = o[k]; })();
function wrapA(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
// Keep the lens inside the foreground terrain footprint. An orbit that would leave it
// gains height instead, retaining its distance and heading without seeing under the world.
function orbitEye(target, yaw, pitch, radius) {
  var sx = Math.sin(yaw), sz = Math.cos(yaw), span = Math.cos(pitch) * radius;
  var maxX = sx > 1e-6 ? (126 - target[0]) / sx : sx < -1e-6 ? (-126 - target[0]) / sx : Infinity;
  var maxZ = sz > 1e-6 ? (112 - target[2]) / sz : sz < -1e-6 ? (-80 - target[2]) / sz : Infinity;
  var limit = Math.max(0, Math.min(maxX,maxZ)), knee = Math.min(8,limit * 0.30);
  if (knee > 0 && span > limit - knee) span = limit - knee * Math.exp(-(span - limit + knee) / knee);
  else span = Math.min(span,limit);
  var x = target[0] + sx * span, z = target[2] + sz * span;
  var y = target[1] + Math.sqrt(Math.max(0, radius * radius - span * span));
  var ground = SCENE.cameraGroundY(x,z);
  return [x, Math.max(y, ground + 0.7), z];
}
function camera() {
  var portrait = H > W;
  eye = orbitEye([cam.tx,cam.ty,cam.tz],cam.yaw,cam.pitch,cam.r);
  proj = ENG.m4Perspective(portrait ? 0.86 : 0.70, W / H, 0.3, 900);
  proj[0] *= tourOpticalScale;
  proj[5] *= tourOpticalScale;
  proj[9] = -cam.lens; // lifts the picture when a card covers the bottom of the screen
  proj[8] = -cam.lensX; // and moves it right when the tour plaque sits on the left
  view = ENG.m4LookAt(eye, [cam.tx, cam.ty, cam.tz], [0,1,0]);
}
// Who moves the camera this frame. Exactly one of: the player's hands, a tour flight, an easing toward a
// goal (a tapped plant, the home view), or nobody. Everything else that wants to move it waits its turn.
function camOwner() { return (down || pinch) ? 'hand' : fly ? 'flight' : cam.goal ? 'goal' : 'free'; }
// the player taking the camera cancels whatever else was moving it
function takeCamera() { cam.goal = null; fly = null; }
function camStep(dt) {
  var frame = tourOn && !photoMode && tourFrame;
  var lensGoal = frame ? frame.y : (tab && cam.focus >= 0) ? (H > W ? 0.42 : 0.30) : 0;
  var lensStep = reducedMotion.matches ? 1 : 1 - Math.exp(-dt * 5);
  cam.lens += (lensGoal - cam.lens) * lensStep;
  cam.lensX += ((frame ? frame.x : 0) - cam.lensX) * lensStep;
  tourOpticalScale += ((frame ? frame.scale : 1) - tourOpticalScale) * lensStep;
  if (window.__cleanShot) { cam.lens = 0; cam.lensX = 0; tourOpticalScale = 1; }
  var g = cam.goal; if (!g || camOwner() !== 'goal') return;
  if (reducedMotion.matches) {
    var yaw = cam.yaw;
    Object.assign(cam,g,{goal:null,yaw:g.yaw == null ? yaw : g.yaw});
    return;
  }
  var k = 1 - Math.exp(-dt * 4.2), done = true;
  ['tx','ty','tz','pitch','r'].forEach(function (f) { cam[f] += (g[f] - cam[f]) * k; if (Math.abs(g[f] - cam[f]) > 0.01) done = false; });
  if (g.yaw != null) { var dy = wrapA(g.yaw - cam.yaw); cam.yaw += dy * k; if (Math.abs(dy) > 0.003) done = false; }
  if (done) cam.goal = null;
}
function focusPlot(pi) {
  var p = SCENE.plots[pi], g = gfx[pi], top = g ? g.top : 0.6;
  cam.trackGround = false;
  cam.goal = { tx:p.x, ty:p.y + top * 0.45, tz:p.z, pitch:clamp(cam.pitch, 0.22, 0.6), r:clamp(Math.min(cam.r, top * 2.6 + 5), 5, 22), yaw:null };
  cam.focus = pi;
}
function goHome() { cam.goal = overview(); cam.focus = -1; cam.trackGround = false; }
function awayFromHome() { var o = overview(); return cam.focus >= 0 || Math.abs(cam.r - o.r) > 3 || Math.abs(cam.pitch - o.pitch) > 0.06 || Math.abs(wrapA(cam.yaw)) > 0.12 || Math.hypot(cam.tx - o.tx, cam.tz - o.tz) > 2; }
function project(p) {
  var v = ENG.m4MulVec(view, p), c = ENG.m4MulVec(proj, v);
  if (c[3] <= 0) return null;
  return [(c[0] / c[3] * 0.5 + 0.5) * W, (1 - (c[1] / c[3] * 0.5 + 0.5)) * H];
}
function ripeMarker(pi, g) {
  var p = SCENE.plots[pi], dx = eye[0]-p.x, dz = eye[2]-p.z, flat = Math.hypot(dx,dz) || 1;
  var rim = Math.min(g.rad * 0.77, flat * 0.55);
  return [p.x + dx/flat * rim, p.y + g.top * 0.79 + 0.22 + Math.sin(tNow * 2.2 + pi) * 0.08, p.z + dz/flat * rim];
}
function ripeMarkerRadius(pos,ready) {
  var depth = -(view[2]*pos[0]+view[6]*pos[1]+view[10]*pos[2]+view[14]);
  var pixels = (IS_PHONE ? 7 : 5.5) + (ready-1)*0.75;
  return clamp(2*depth*pixels/(H*proj[5]),0.045,1.4);
}

// ---------- sun shadows ----------
var lastLook = null, flowersOpen = 1, castDir = [0,1,0];
var sm = null, lightVP = null, shadowDirty = true, shadowT = 0, shadowBlend = -1, lastBlend = 0, tourShadowAt = null;
function makeShadows() {
  if (sm) { var g0 = ENG.gl; g0.deleteTexture(sm.tex); g0.deleteRenderbuffer(sm.rb); g0.deleteFramebuffer(sm.fb); }
  sm = null; lightVP = null; shadowDirty = true;
  var size = Math.min(QUALITY[qual.lv].shadow, IS_PHONE ? 1024 : 2048);
  if (!size) return;
  try { sm = ENG.shadowInit(size); if (!sm.ok) sm = null; } catch (e) { sm = null; }
}
// applyQuality creates the initial shadow target once, after scene construction.
function castShadows(L) {
  var c = tourOn && tourShadowAt ? tourShadowAt : [0, 5, -8], e = [c[0] + L[0] * 80, c[1] + L[1] * 80, c[2] + L[2] * 80];
  var lv = ENG.m4LookAt(e, c, [0,1,0]);
  var mn = [1e9,1e9,1e9], mx = [-1e9,-1e9,-1e9];
  var bx = tourOn && tourShadowAt ? [c[0] - 30, c[0] + 30] : [-32, 32], bz = tourOn && tourShadowAt ? [c[2] - 30, c[2] + 30] : [-46, 28];
  bx.forEach(function (x) { [-1,17].forEach(function (y) { bz.forEach(function (z) {
    var v = ENG.m4MulVec(lv, [x,c[1] - 5 + y,z]);
    for (var i = 0; i < 3; i++) { if (v[i] < mn[i]) mn[i] = v[i]; if (v[i] > mx[i]) mx[i] = v[i]; }
  }); }); });
  var lp = ENG.m4Ortho(mn[0], mx[0], mn[1], mx[1], -mx[2] - 2, -mn[2] + 2);
  lightVP = ENG.m4Mul(lp, lv);
  ENG.shadowBegin(lv, lp);
  [G.stone, G.cap, G.stairs, G.house, LB ? G.roof : G.dome, G.wood, G.jars, G.cypS, G.cypL, G.rocks].forEach(function (o) { ENG.draw(o, [0,0,0]); });
  if (G.maqam) ENG.draw(G.maqam, [0,0,0]);
  if (life) life.cast();
  if (land) land.cast(tourOn && tourShadowAt && tourShadowAt[3]);
  for (var pi = 0; pi < SCENE.plots.length; pi++) {
    if (!owns(pi)) { ENG.draw(G.weeds[pi].leaves, [0,0,0]); continue; }
    var g = gfx[pi], pl = st.plants[pi]; if (!g || !pl) continue;
    var phc = phenology(SPECIES_BY_ID[pl.id], seasonX());
    for (var d = 0; d < g.draws.length; d++) {
      var pt = g.draws[d].part;
      if (pt === 'litter' || (pt === 'fruit' && pl.ready <= 0 && pl.id !== 'wheat')) continue;
      if (pt === 'leaves' && SPECIES_BY_ID[pl.id].deciduous && phc.drop > 0.6) continue;
      if (pt === 'flowers' && phc.bloom < 0.3) continue;
      ENG.draw(g.draws[d].o, [0,0,0]);
    }
  }
  ENG.shadowEnd();
  shadowDirty = false; shadowT = 0; shadowBlend = lastBlend; castDir = L.slice ? L.slice() : [L[0], L[1], L[2]];
}

// ---------- the year on the plants ----------
function seasonX() { return st.seasonT / SEASON_LEN; }
function partOpt(sp, ph, part, opt) {
  if (part === 'stem') opt.kind = sp.bark || 0;
  else if (part === 'leaves') { opt.kind = sp.leaf.k; opt.pheno = [ph.autumn, sp.deciduous ? ph.drop : 0, sp.leaf.teeth || 0, sp.leaf.toothD || 0]; }
  else if (part === 'flowers') { var bl = ph.bloom * (NIGHT_SHUT[sp.id] ? 0.3 + 0.7 * flowersOpen : 1); opt.kind = 0; opt.pheno = [0, Math.max(0.001, 1 - bl) * (bl < 0.999 ? 1 : 0), 0, 0]; }
  else if (part === 'litter') { opt.kind = 18; opt.pheno = [0, -(sp.deciduous ? 0.06 + ph.drop * 0.94 : 0.3), 0, 0]; opt.sway = 0; }
  return opt;
}
// these fold their petals up at dusk and open again in the morning sun
var NIGHT_SHUT = { anemone:1, babounej:1, khubeiza:1 };
function ripeCol(sp, ph, c) { return ph.unripe ? lerp3(ph.unripe, c, ph.ripe) : c; }

// ---------- render ----------
var tNow = 0, pulse = 0;
function lerp3(a, b, t) { return [mix(a[0],b[0],t), mix(a[1],b[1],t), mix(a[2],b[2],t)]; }
// on Mount Lebanon the snow comes down to the terraces in deep winter and melts by spring
function snowNow() {
  if (!LB) return 0;
  var x = ((seasonX() % 4) + 4) % 4;
  return M.smooth((x - 2.95) / 0.25) * (1 - M.smooth((x - 3.55) / 0.3));
}
function dayX() { return devDay != null ? devDay : tourOn ? 0.62 : ((st.dayT == null ? DAY_LEN * 0.3 : st.dayT) % DAY_LEN) / DAY_LEN; }
var MOON = M.norm([0.45, 0.62, 0.55]);
function seasonLook() {
  var f = (st.seasonT % SEASON_LEN) / SEASON_LEN, i = seasonIdx(), n = (i + 1) % 4;
  var b = M.smooth((f - 0.82) / 0.18), A = SEASONS[i], B = SEASONS[n];
  var S = { dir:M.norm(lerp3(A.dir, B.dir, b)), blend:b, sun:lerp3(A.sun, B.sun, b), sky:lerp3(A.sky, B.sky, b), hor:lerp3(A.hor, B.hor, b), hemiG:lerp3(A.hemiG, B.hemiG, b), g0:lerp3(A.grass[0], B.grass[0], b), g1:lerp3(A.grass[1], B.grass[1], b) };
  // the time of day: the season sets how high the sun climbs, the day moves it across the sky
  var u = (dayX() - 0.22) / 0.56, e = Math.sin(Math.PI * u);
  var day = M.smooth((e + 0.05) / 0.30), night = 1 - M.smooth((e + 0.25) / 0.25), gold = Math.exp(-Math.pow((e - 0.12) / 0.16, 2)) * (1 - night);
  var hx = S.dir[0], hz = S.dir[2], hl = Math.hypot(hx, hz) || 1, az = (clamp(u, 0, 1) - 0.5) * 2.3, ca = Math.cos(az), sa = Math.sin(az);
  var ey = Math.max(0.07, Math.max(0, e) * (S.dir[1] + 0.18)), hr = Math.sqrt(1 - ey * ey);
  var sunDir = M.norm([(hx * ca - hz * sa) / hl * hr, ey, (hx * sa + hz * ca) / hl * hr]);
  S.dir = night > 0.5 ? MOON : sunDir;
  S.sun = lerp3(lerp3(S.sun, [1.0, 0.60, 0.30], gold * 0.75).map(function (c) { return c * (0.35 + 0.65 * day); }), [0.30, 0.38, 0.60], night);
  S.sky = lerp3(lerp3(S.sky, [0.56, 0.52, 0.70], gold * 0.45), [0.04, 0.06, 0.14], night);
  S.hor = lerp3(lerp3(S.hor, [1.0, 0.72, 0.48], gold * 0.75), [0.11, 0.13, 0.22], night);
  S.hemiG = lerp3(S.hemiG.map(function (c) { return c * (0.45 + 0.55 * day); }), [0.10, 0.10, 0.14], night);
  S.night = night; S.open = M.smooth(e / 0.3); S.dayKey = Math.round(dayX() * 400);
  return S;
}
var photoFrame = false, photoPending = false, photoMode = false, photoTour = null;
function render(dt) {
  camStep(dt || 0); camInput(dt || 0);
  camera();
  var S = seasonLook();
  shadowT += dt || 0;
  lastBlend = S.blend; lastLook = S; flowersOpen = S.open;
  // in the tour the sun only moves with the season, so shadows are redrawn when the light has really changed, never mid-flight on a timer
  if (sm && (tourOn ? (shadowDirty && !fly) || Math.abs(S.blend - shadowBlend) > 0.06 || (!fly && S.dir[0] * castDir[0] + S.dir[1] * castDir[1] + S.dir[2] * castDir[2] < 0.9996) : (shadowDirty || shadowT > 4 || (S.blend > 0 && S.blend < 1 && shadowT > 0.5)))) castShadows(S.dir);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(S.hor[0], S.hor[1], S.hor[2], 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  var sg = ENG.setG;
  sg('uProj', 'm4', proj); sg('uView', 'm4', view);
  sg('uCam', '3f', eye); sg('uSunDir', '3f', S.dir); sg('uSunCol', '3f', S.sun);
  sg('uRes', '2f', [canvas.width, canvas.height]);
  var wk = [0.9, 0.7, 1.0, 1.25][seasonIdx()] * windMul;
  sg('uWind', '2f', [0.86 * wk, 0.50 * wk]);
  sg('uShadowOn', '1f', sm && lightVP ? 1 : 0);
  if (sm && lightVP) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sm.tex); sg('uLightVP', 'm4', lightVP); sg('uTexel', '1f', 1 / sm.size); }
  sg('uSky', '3f', S.sky); sg('uGround', '3f', S.hemiG); sg('uFog', '3f', S.hor); sg('uHorizon', '3f', S.hor);
  sg('uFogNear', '1f', LB ? 90 : 70); sg('uFogFar', '1f', LB ? 560 : 360); sg('uTime', '1f', tNow); sg('uNight', '1f', S.night || 0); sg('uSnow', '1f', snowNow());
  // what the camera can see: plants and park trees outside it are not drawn at all
  var FR = ENG.frustum(ENG.m4Mul(proj, view)); lastFR = FR;
  if (land && land.cull) land.cull(FR);
  gl.depthMask(false);
  ENG.draw(G.sky, S.sky, S.sky, 4);
  gl.depthMask(true);
  for (var q = G.ridges.length - 1; q >= 0; q--) {
    var rq = q < 4 ? q : q - 4, fade = LB ? 0.18 + rq * 0.12 : 0.35 + rq * 0.16;
    ENG.draw(G.ridges[q], lerp3(lerp3(S.g0, [0.36,0.42,0.30], 0.4), S.hor, fade), lerp3(S.g1, S.hor, fade), 5, { seed:q * 3.1 + (LB && rq >= 2 ? 100 : 0) });
  }
  ENG.draw(G.village, lerp3([0.90,0.86,0.76], S.hor, 0.55), lerp3([0.96,0.93,0.84], S.hor, 0.55), 3);
  if (LB) ENG.draw(G.vdomes, lerp3([0.66,0.26,0.16], S.hor, 0.45), lerp3([0.80,0.38,0.24], S.hor, 0.45), 0);
  else ENG.draw(G.vdomes, lerp3([0.92,0.88,0.80], S.hor, 0.55), lerp3([0.96,0.93,0.86], S.hor, 0.55), 0);
  // lamps coming on in the villages across the valley
  if (G.lamps && (S.night || 0) > 0.15) ENG.draw(G.lamps, lerp3([0.10,0.08,0.06], [1.0,0.74,0.38], M.smooth(((S.night || 0) - 0.15) / 0.5)), [1,0.85,0.5], 9);
  ENG.draw(G.grass, S.g0, S.g1, 6, { ao:3, kind:1 });
  // the old round scrub is replaced by the real garrigue in land.js
  if (false) ENG.draw(G.scrub, lerp3(S.g0, [0.22,0.30,0.16], 0.72), lerp3(S.g1, [0.40,0.46,0.28], 0.6), 6, { seed:4.2 });
  ENG.draw(G.rocks, [0.70,0.67,0.58], [0.84,0.81,0.72], 3);
  ENG.draw(G.soil, [0.50,0.24,0.15], [0.64,0.34,0.20], 2, { ao:1 });
  ENG.draw(G.backing, [0.12,0.085,0.065], [0.16,0.11,0.08], 0);
  ENG.draw(G.stone, [0.62,0.57,0.48], [0.74,0.69,0.58], 3, { ao:1, seed:Math.min(0.36, (st.up.wild || 0) * 0.03) });
  ENG.draw(G.berm, lerp3([0.40,0.28,0.18], S.g0, 0.35), lerp3([0.50,0.40,0.24], S.g1, 0.45), 6, { seed:1.7, kind:1 });
  if (land) land.draw(S,FR);
  ENG.draw(G.cap, [0.64,0.61,0.54], [0.76,0.73,0.65], 3, { ao:4 });
  ENG.draw(G.stairs, [0.74,0.70,0.60], [0.86,0.83,0.74], 3);
  if (LB) { ENG.draw(G.house, [0.84,0.74,0.56], [0.92,0.84,0.66], 3); ENG.draw(G.roof, [0.62,0.22,0.14], [0.78,0.36,0.22], 14); if (G.arches) ENG.draw(G.arches, (S.night || 0) > 0.25 ? [1.0,0.70,0.34] : [0.26,0.30,0.32], [0.3,0.33,0.34], (S.night || 0) > 0.25 ? 9 : 0); }
  else { ENG.draw(G.house, [0.80,0.75,0.64], [0.90,0.86,0.76], 3); ENG.draw(G.dome, [0.86,0.82,0.72], [0.92,0.89,0.80], 3); }
  if ((S.night || 0) > 0.25) ENG.draw(G.dark, lerp3([0.20,0.18,0.16], [1.0,0.70,0.34], S.night), [1.0,0.8,0.5], 9); else ENG.draw(G.dark, [0.26,0.30,0.32], [0.30,0.33,0.34], 0);
  if (S.night > 0.25) {
    gl.depthMask(false);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
    ENG.draw(G.doorstepLight,[1,0.56,0.24],[1,0.56,0.24],8,{kind:1,alpha:0.17*M.smooth((S.night-0.25)/0.65)});
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(true);
  }
  ENG.draw(G.wood, [0.46,0.34,0.22], [0.60,0.46,0.30], 10);
  ENG.draw(G.jars, [0.66,0.36,0.22], [0.76,0.46,0.30], 0);
  ENG.draw(G.ovenMouths,[0.075,0.048,0.034],[0.10,0.066,0.044],0);
  if (G.qhole) {
    ENG.draw(G.qhole, [0.05,0.05,0.05], [0.09,0.08,0.07], 0);
    ENG.draw(G.qwater, [0.14,0.32,0.38], [0.37,0.54,0.56], 13);
    ENG.draw(G.qflow, [0.14,0.31,0.37], [0.39,0.57,0.59], 13, {kind:1});
    ENG.draw(G.qbed, [0.28,0.22,0.16], [0.37,0.30,0.23], 3);
    if (flowT > 0 || st.up.well >= 8) ENG.draw(G.qspurs, [0.14,0.31,0.37], [0.39,0.57,0.59], 13, {kind:2,pheno:[irrigationReach(),0,0,0]});
  }
  if (G.maqam) {
    ENG.draw(G.maqam, [0.90,0.89,0.84], [0.97,0.96,0.92], 0); ENG.draw(G.mcloth, [0.10,0.46,0.24], [0.22,0.62,0.34], 0);
    if (candleT > 0) { var cd = SCENE.maqamDoor, cf = 0.075 + 0.02 * Math.sin(tNow * 11) * Math.sin(tNow * 4.3); ENG.draw(G.spark, [1.0,0.80,0.38], [1,0.92,0.6], 9, { off:[cd[0], cd[1] + cf, cd[2], cf] }); ENG.draw(G.spark, [0.92,0.90,0.84], [1,1,1], 0, { off:[cd[0], cd[1] - 0.06, cd[2], 0.05] }); }
  }
  if (G.tleaves && st.seen && st.seen.tabgh) { var txs = ((seasonX() % 4) + 4) % 4; if (txs > 1.15 && txs < 2.9) ENG.draw(G.tleaves, lerp3([0.44,0.56,0.20], [0.62,0.46,0.18], M.smooth((txs - 1.2) / 0.6)), [0.78,0.62,0.28], 0); }
  if (G.trays && st.seen && st.seen.toot) { var sxs = ((seasonX() % 4) + 4) % 4; if (sxs > 0.15 && sxs < 1.0) { ENG.draw(G.trays, [0.50,0.40,0.26], [0.30,0.46,0.20], 0); ENG.draw(G.cocoons, [0.95,0.94,0.88], [1,1,0.96], 0); } }
  if (G.pot && !(life && life.feasting && life.feasting())) ENG.draw(G.pot, [0.10,0.10,0.11], [0.30,0.30,0.32], 7);
  ENG.draw(G.cypS, [0.36,0.32,0.28], [0.50,0.45,0.39], 11, { kind:7, ao:2 });
  ENG.draw(G.cypL, [0.11,0.23,0.12], [0.26,0.38,0.21], 1, { kind:19, ao:2 });
  if (G.cypC) ENG.draw(G.cypC, [0.44,0.40,0.32], [0.56,0.52,0.42], 0);
  if (life) life.draw({ g0:S.g0, g1:S.g1, season:seasonIdx(), x:seasonX() }, tNow);

  var np = nextPlot();
  for (var pi = 0; pi < SCENE.plots.length; pi++) {
    var p = SCENE.plots[pi];
    if (!owns(pi)) {
      var w = G.weeds[pi];
      var dry = lerp3(S.g0, [0.56,0.50,0.32], 0.4);
      ENG.draw(w.leaves, dry, lerp3(S.g1, [0.70,0.64,0.40], 0.3), 1, { sway:1, root:[p.x, p.y, p.z], ao:2 });
      ENG.draw(w.fruit, [0.70,0.62,0.40], [0.80,0.72,0.50], 0);
      continue;
    }
    var pl = st.plants[pi], g = gfx[pi];
    if (!ENG.sphereIn(FR, p.x, p.y + (g ? g.top * 0.5 : 0.3), p.z, (g ? Math.hypot(g.rad, g.top * 0.5) : 1) + 0.6)) continue;
    ENG.draw(G.bed, [0.40,0.19,0.12], [0.48,0.24,0.15], 2, { off:[p.x, p.y + 0.02, p.z, 1] });
    if (!pl) continue;
    if (!g) continue;
    gl.depthMask(false);
    ENG.draw(G.disc, [0.12,0.08,0.05], [0.12,0.08,0.05], 8, { off:[p.x + 0.25, p.y + 0.04, p.z - 0.15, 0.7 + g.top * 0.32], alpha:0.30 });
    gl.depthMask(true);
    var sp = SPECIES_BY_ID[pl.id], ph = phenology(sp, seasonX());
    for (var d = 0; d < g.draws.length; d++) {
      var dr = g.draws[d];
      if (dr.part === 'fruit' && pl.ready <= 0 && sp.id !== 'wheat') continue;
      if (dr.part === 'fruit' && sp.deciduous && ph.drop > 0.6 && sp.id !== 'rumman') continue;   // bare or in blossom: last year's crop is long picked, this year's not set
      if (dr.part.indexOf('under_') === 0) { ENG.draw(dr.o, dr.base, dr.acc, dr.mat, { sway:0.7, root:[p.x, p.y, p.z], seed:pi + 3, ao:2, kind:15 }); continue; }
      ENG.draw(dr.o, dr.part === 'fruit' ? ripeCol(sp, ph, dr.base) : dr.base, dr.part === 'fruit' ? ripeCol(sp, ph, dr.acc) : dr.acc, dr.mat, partOpt(sp, ph, dr.part, { sway:sp.sway, root:[p.x, p.y, p.z], seed:pi, ao:dr.part === 'litter' ? 0 : 2 }));
    }
  }
  // ripe markers and selection on top
  if (photoFrame || photoMode) return;
  gl.depthMask(false);
  for (pi in st.plants) {
    var pl2 = st.plants[pi], g2 = gfx[pi];
    if (!g2 || pl2.ready <= 0 || tourOn) continue;
    var center = ripeMarker(+pi,g2), markerRadius = ripeMarkerRadius(center,pl2.ready);
    if (!ENG.sphereIn(FR,center[0],center[1],center[2],markerRadius*1.65)) continue;
    ENG.draw(G.spark, [1.0,0.86,0.44], [1,0.95,0.7], 9, { off:center.concat(markerRadius*1.65), alpha:0.22 });
    ENG.draw(G.spark, [1.0,0.92,0.60], [1,0.95,0.7], 9, { off:center.concat(markerRadius), alpha:0.95 });
  }
  if (sel >= 0) {
    var ps = SCENE.plots[sel];
    ENG.draw(G.disc, [1.0,0.95,0.80], [1,1,1], 8, { off:[ps.x, ps.y + 0.05, ps.z, 1.55 + Math.sin(tNow * 3) * 0.06], alpha:0.45 });
  }
  if (np >= 0) {
    var pn = SCENE.plots[np];
    ENG.draw(G.disc, [0.96,0.90,0.70], [1,1,1], 8, { off:[pn.x, pn.y + 0.05, pn.z, 1.3], alpha:0.25 + 0.1 * Math.sin(tNow * 2) });
  }
  gl.depthMask(true);
}

function setPhotoMode(on) {
  if (on === photoMode || (on && tourOn && tourBusy)) return;
  if (on) {
    if (tourOn) {
      photoTour = { paused:tourPaused, camera:Object.assign({},cam), flight:fly, opticalScale:tourOpticalScale };
      tourPaused = true;
    }
    closeSheet();
    takeCamera();
    glide.x = glide.z = 0;
    cam.lens = 0; cam.lensX = 0; tourOpticalScale = 1;
  } else if (photoTour) {
    tourPaused = photoTour.paused;
    Object.assign(cam,photoTour.camera);
    tourOpticalScale = photoTour.opticalScale;
    fly = photoTour.flight;
    photoTour = null;
    glide.x = glide.z = 0;
    shadowDirty = true;
    updateTourPauseButton();
  }
  photoMode = on;
  document.body.classList.toggle('photo-mode',on);
  $('photoTools').hidden = !on;
  $('photoStatus').textContent = '';
  $('ui').inert = on || graphicsLost || !$('title').classList.contains('gone');
  if (on) $('photoDone').focus({preventScroll:true});
  else if (!$('ui').inert) {
    var opener = document.querySelector(tourOn ? '#plaque [data-t=photo]' : '#bar [data-tab=journal]');
    if (opener) opener.focus({preventScroll:true});
  }
}
function takePhoto() {
  if (photoPending || document.hidden || graphicsLost) return;
  photoPending = true;
  photoFrame = true;
  function failed() {
    photoPending = false;
    if (photoMode) $('photoStatus').textContent = "Couldn't save the photo. Try again.";
    else toast("The photo couldn't be saved. Try again.", 'تعذّر حفظ الصورة');
  }
  try {
    // Read the drawing buffer immediately after drawing the scene, before WebGL clears it.
    render(0);
    canvas.toBlob(function (png) {
      if (!png) { failed(); return; }
      photoPending = false;
      var url = URL.createObjectURL(png), download = document.createElement('a');
      download.href = url;
      var when = new Date().toISOString().slice(0,23).replace(/[:T.]/g,'-');
      download.download = 'zaytouna-' + (LB ? 'lebanon' : 'palestine') + '-' + when + '.png';
      document.body.appendChild(download);
      download.click();
      download.remove();
      if (photoMode) $('photoStatus').textContent = 'PNG downloaded.';
      setTimeout(function () { URL.revokeObjectURL(url); },30000);
    },'image/png');
  } catch (e) { failed(); }
  finally { photoFrame = false; }
}

// ---------- input: map-style ----------
// One finger (or left mouse) grabs the land and drags it; it keeps gliding a little when you let go.
// Two fingers: pinch to zoom, twist to turn, push up or down together to tilt.
// Mouse: right-drag (or shift-drag) orbits, the wheel zooms toward whatever is under the cursor.
// Keys: WASD / arrows move, Q E turn, R F tilt, + - zoom.
var sel = -1, down = null, pts = {}, pinch = null, glide = { x:0, z:0 }, keys = {};
var BOUND = { x0:-95, x1:95, z0:-68, z1:62 };
function moveTarget(wx, wz) {
  var x = clamp(cam.tx + wx, BOUND.x0, BOUND.x1), z = clamp(cam.tz + wz, BOUND.z0, BOUND.z1);
  if (x !== cam.tx || z !== cam.tz) cam.trackGround = true;
  cam.tx = x; cam.tz = z;
  cam.focus = -1;
}
// how far the land should slide for a finger movement, so the spot you grabbed stays under your finger
function dragScale() { return 2 * cam.r * Math.tan(fovH() / 2) / (H * tourOpticalScale); }
function grab(dx, dy) {
  var s = dragScale(), cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), tilt = 1 / Math.max(0.35, Math.sin(cam.pitch + 0.25));
  var wx = -(cy * dx) * s - sy * dy * s * tilt, wz = (sy * dx) * s - cy * dy * s * tilt;
  moveTarget(wx, wz);
  return [wx, wz];
}
// the point on the ground under a screen position, for zooming toward the cursor
function groundUnder(x, y) {
  var f = M.norm([cam.tx - eye[0], cam.ty - eye[1], cam.tz - eye[2]]), r = M.norm(M.cross(f, [0,1,0])), u = M.cross(r, f);
  var th = Math.tan(fovH() / 2) / tourOpticalScale, nx = (x / W * 2 - 1 - cam.lensX) * th * (W / H), ny = (1 - y / H * 2) * th - cam.lens * th;
  var d = M.norm([f[0] + r[0] * nx + u[0] * ny, f[1] + r[1] * nx + u[1] * ny, f[2] + r[2] * nx + u[2] * ny]);
  if (d[1] > -0.02) return null;
  function rayPoint(t) { return [eye[0]+d[0]*t,eye[1]+d[1]*t,eye[2]+d[2]*t]; }
  function below(t) {
    var wx = eye[0]+d[0]*t, wy = eye[1]+d[1]*t, wz = eye[2]+d[2]*t;
    return wy < SCENE.groundY(wx,wz)+1.9 && wy <= SCENE.cameraGroundY(wx,wz);
  }
  var previous = 0;
  for (var t = 0.65; t <= 200; t += clamp(t*0.055,0.65,2.25)) {
    if (!below(t)) { previous = t; continue; }
    for (var i = 0; i < 8; i++) {
      var mid = (previous+t)*0.5;
      if (below(mid)) t = mid; else previous = mid;
    }
    return rayPoint((previous+t)*0.5);
  }
  return null;
}
function zoomAt(x, y, factor) {
  var r0 = cam.r, next = clamp(r0*factor,3.0,150);
  if (Math.abs(next-r0)<0.0001) return;
  takeCamera();
  if (x != null) camera();
  var g = x == null ? null : groundUnder(x,y);
  cam.r = next;
  if (g) {
    var k = 1-next/r0;
    moveTarget((g[0]-cam.tx)*k,(g[2]-cam.tz)*k);
    cam.ty += (g[1]-cam.ty)*k;
    cam.trackGround = false;
  }
}
canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
canvas.addEventListener('pointerdown', function (e) {
  if (Object.keys(pts).length >= 2) return;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  pts[e.pointerId] = [e.clientX, e.clientY];
  glide.x = glide.z = 0; takeCamera();
  var ids = Object.keys(pts);
  if (ids.length === 2) {
    var a = pts[ids[0]], b = pts[ids[1]];
    pinch = { d:Math.max(10, Math.hypot(a[0] - b[0], a[1] - b[1])), ang:Math.atan2(b[1] - a[1], b[0] - a[0]), cx:(a[0] + b[0]) / 2, cy:(a[1] + b[1]) / 2, mode:null, travel:0 };
    down = null; return;
  }
  down = { x:e.clientX, y:e.clientY, lx:e.clientX, ly:e.clientY, t:performance.now(), moved:false, orbit:e.button === 2 || e.button === 1 || e.shiftKey };
  audioStart();
});
canvas.addEventListener('pointermove', function (e) {
  if (!pts[e.pointerId]) return;
  pts[e.pointerId] = [e.clientX, e.clientY];
  var ids = Object.keys(pts);
  if (ids.length === 2 && pinch) {
    var a = pts[ids[0]], b = pts[ids[1]], cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
    var d = Math.max(10, Math.hypot(a[0] - b[0], a[1] - b[1])), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    zoomAt(cx, cy, pinch.d / d);
    cam.yaw += wrapA(ang - pinch.ang);
    var mx = cx - pinch.cx, my = cy - pinch.cy;
    pinch.travel += Math.abs(mx) + Math.abs(my);
    if (!pinch.mode && pinch.travel > 14) pinch.mode = Math.abs(my) > Math.abs(mx) * 1.6 && Math.abs(d - pinch.d) < 6 ? 'tilt' : 'move';
    if (pinch.mode === 'tilt') cam.pitch = clamp(cam.pitch + my * 0.005, 0.06, 1.45);
    else if (pinch.mode === 'move') grab(mx, my);
    pinch.d = d; pinch.ang = ang; pinch.cx = cx; pinch.cy = cy;
    return;
  }
  if (!down) return;
  var dx = e.clientX - down.x, dy = e.clientY - down.y, sx = e.clientX - down.lx, sy = e.clientY - down.ly;
  if (Math.abs(dx) + Math.abs(dy) > 7) down.moved = true;
  if (down.moved) {
    if (down.orbit) { cam.yaw -= sx * 0.0065; cam.pitch = clamp(cam.pitch + sy * 0.0045, 0.06, 1.45); }
    else {
      var w = grab(sx, sy), now = performance.now(), dt = Math.max(8, now - down.t) / 1000;
      glide.x = glide.x * 0.6 + (w[0] / dt) * 0.18; glide.z = glide.z * 0.6 + (w[1] / dt) * 0.18; down.t = now;
    }
  }
  down.lx = e.clientX; down.ly = e.clientY;
});
function endPtr(e) {
  if (!pts[e.pointerId]) return;
  delete pts[e.pointerId];
  if (e.type !== 'pointerup') glide.x = glide.z = 0;
  var remaining = Object.keys(pts);
  if (pinch && remaining.length === 1) {
    pinch = null;
    var p = pts[remaining[0]];
    down = { x:p[0], y:p[1], lx:p[0], ly:p[1], t:performance.now(), moved:true, orbit:false };
    return;
  }
  pinch = null;
  if (down && !down.moved && !down.orbit && e.button === 0 && e.type === 'pointerup') {
    glide.x = glide.z = 0;
    if (!photoMode) tap(e.clientX,e.clientY,e.pointerType);
  }
  else if (down && performance.now() - down.t > 90) { glide.x = glide.z = 0; }   // held still before letting go: no glide
  down = null;
}
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('lostpointercapture', endPtr);
canvas.addEventListener('wheel', function (e) { zoomAt(e.clientX, e.clientY, Math.exp(e.deltaY * 0.0012)); e.preventDefault(); }, { passive:false });
addEventListener('keydown', function (e) {
  var target = e.target, key = e.key.toLowerCase();
  var editing = target && (target.tagName === 'SELECT' || (/INPUT|TEXTAREA/.test(target.tagName) && !target.readOnly) || target.isContentEditable);
  var inSheet = target && target.closest && target.closest('#sheet');
  if (key === 'escape' && photoMode) { e.preventDefault(); setPhotoMode(false); return; }
  if (key === 'escape' && tab && inSheet && !editing) { e.preventDefault(); closeSheet(); return; }
  if (editing || inSheet || (target && target.closest && target.closest('#plaque p[tabindex]'))) return;
  if (key === 'p' && !e.ctrlKey && !e.metaKey && !e.altKey && $('title').classList.contains('gone')) {
    e.preventDefault();
    if (!e.repeat) takePhoto();
    return;
  }
  keys[key] = true;
});
addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });
addEventListener('blur', function () { keys = {}; });
// called every frame: the glide after a flick, keyboard movement, and the target keeping to the ground
function camInput(dt) {
  if (camOwner() === 'free' && (glide.x || glide.z)) {
    moveTarget(glide.x * dt, glide.z * dt);
    var k = Math.exp(-dt * 4.5); glide.x *= k; glide.z *= k;
    if (Math.abs(glide.x) + Math.abs(glide.z) < 0.05) glide.x = glide.z = 0;
  }
  var kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), ky = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  if (kx || ky || keys.q || keys.e || keys.r || keys.f) takeCamera();
  if (kx || ky) grab(-kx * 700 * dt, -ky * 700 * dt);
  if (keys.q) cam.yaw += dt * 1.4; if (keys.e) cam.yaw -= dt * 1.4;
  if (keys.r) cam.pitch = clamp(cam.pitch + dt * 0.8, 0.06, 1.45); if (keys.f) cam.pitch = clamp(cam.pitch - dt * 0.8, 0.06, 1.45);
  if (keys['+'] || keys['=']) zoomAt(null, null, Math.exp(-dt * 1.6)); if (keys['-'] || keys._) zoomAt(null, null, Math.exp(dt * 1.6));
  if (cam.trackGround && camOwner() === 'free' && (!tourOn || photoMode)) {
    var ground = SCENE.groundY(cam.tx,cam.tz)+1.6;
    cam.ty += (ground-cam.ty)*(1-Math.exp(-dt*3));
    if (Math.abs(ground-cam.ty)<0.01) cam.trackGround = false;
  }
}

function pick(x, y) {
  var best = -1, bd = 1e9, lim = 58 * clamp(46 / cam.r, 0.8, 4);
  for (var pi = 0; pi < SCENE.plots.length; pi++) {
    var p = SCENE.plots[pi], g = gfx[pi], top = g ? g.top : 0.5;
    [0.25, 0.6].forEach(function (f) {
      var target = [p.x, p.y + top * f, p.z], s = project(target); if (!s) return;
      var d = Math.hypot(s[0] - x, s[1] - y);
      if (d < bd && d < lim + 20 && groundVisible(target)) { bd = d; best = pi; }
    });
  }
  return bd < lim + 20 ? best : -1;
}
function visibleHit(pos,x,y,limit) {
  var screen = project(pos);
  if (!screen) return Infinity;
  var distance = Math.hypot(screen[0]-x,screen[1]-y);
  return distance < limit && groundVisible(pos) ? distance : Infinity;
}
// the hill's own plants, for when one is tapped
var PARKNAME = {
  ballut:{ en:'Kermes oak', ar:'بلوط', latin:'Quercus coccifera', note:'Evergreen. The old woodland of these hills.' }, butm:{ en:'Palestine terebinth', ar:'بطم', latin:'Pistacia palaestina', note:'Turns red in autumn.' },
  sanawbar:{ en:LB ? 'Stone pine' : 'Aleppo pine', ar:'صنوبر', latin:LB ? 'Pinus pinea' : 'Pinus halepensis', note:LB ? 'Grown for its pine nuts.' : 'Takes the driest, poorest limestone.' }, sarris:{ en:'Lentisk', ar:'سريس', latin:'Pistacia lentiscus', note:'Evergreen scrub, with red berries in autumn.' },
  billan:{ en:'Thorny burnet', ar:'بلّان', latin:'Sarcopoterium spinosum', note:'Bundled and carried home to fire the bread oven.' }, qandoul:{ en:'Thorny broom', ar:'قندول', latin:'Calicotome villosa', note:'Turns whole slopes yellow in spring.' },
  louf:{ en:'Pink rockrose', ar:'لبّاد', latin:'Cistus creticus', note:'Each pink flower lasts a single day.' }, difleh:{ en:'Oleander', ar:'دفلى', latin:'Nerium oleander', note:'Along the stream beds. Every part is poisonous.' },
  zaarour:{ en:'Hawthorn', ar:'زعرور', latin:'Crataegus azarolus', note:'White in April, small yellow fruit in autumn.' }, akkidinya:{ en:'Loquat', ar:'أكي دنيا', latin:'Eriobotrya japonica', note:'The first fruit of the year.' }, ghar:{ en:'Bay laurel', ar:'غار', latin:'Laurus nobilis', note:'Its berries go into ghar soap.' }
};
// a tree or shrub out on the hill: say what it is
function tapTree(x, y, px) {
  if (!land || !land.blockers || tourOn) return false;
  var tb = null, td = px*clamp(46/cam.r,0.8,4);
  land.blockers(cam.tx,cam.tz,90).forEach(function (b) {
    var d = visibleHit([b.x,b.y+b.h*0.6,b.z],x,y,td);
    if (d < td) { td = d; tb = b; }
  });
  var tsp = tb ? (SPECIES_BY_ID[tb.id] || PARKNAME[tb.id]) : null;
  if (!tsp) return false;
  closeSheet(); toast('<b>' + tsp.en + '</b>' + (tsp.latin ? ' · <i>' + tsp.latin + '</i>' : '') + (tsp.note ? '<br>' + tsp.note : ''), tsp.ar);
  return true;
}
function nearestRipe(x,y,pointerType) {
  var nearest = -1, markerDist = pointerType === 'touch' ? 23 : 14*clamp(46/cam.r,0.85,1.6);
  for (var key in st.plants) {
    var plant = st.plants[key];
    if (plant.ready <= 0 || !gfx[key]) continue;
    var pos = ripeMarker(+key,gfx[key]), point = project(pos);
    if (!point || point[0] < 0 || point[0] > W || point[1] < 0 || point[1] > H) continue;
    var distance = Math.hypot(point[0]-x,point[1]-y);
    if (distance < markerDist && groundVisible(pos)) { nearest = +key; markerDist = distance; }
  }
  return nearest;
}
function tap(x,y,pointerType) {
  var reach = clamp(46/cam.r,0.8,4);
  if (!tourOn) {
    var nearest = nearestRipe(x,y,pointerType);
    if (nearest >= 0) { harvest(nearest); return; }
  }
  if (life && life.folk && !tourOn) {
    var fb = null, fd = 24*reach;
    life.folk().forEach(function (f) {
      var d = visibleHit([f.x,f.y,f.z],x,y,fd);
      if (d < fd) { fd = d; fb = f; }
    });
    if (fb) {
      var gr = life.greet(fb, eye, tNow);
      toast('<b>' + gr.name + '</b> · ' + gr.doing, gr.ar);
      greetSound();
      return;
    }
  }
  if (SCENE.maqam && !tourOn) {
    var ms = [SCENE.maqam[0],SCENE.maqam[1]+1.6,SCENE.maqam[2]];
    if (visibleHit(ms,x,y,30*reach)<Infinity) { candleT = 150; chime(3, 0.14); toast('<b>A candle at the maqam</b>', 'شمعة'); return; }
  }
  if (SCENE.basin && !tourOn) {
    // the gate at the qanat's basin, or the pool at the foot: open the water to the beds for a while
    var wb = [SCENE.basin,[SCENE.pool[0],SCENE.pool[1]+0.3,SCENE.pool[2]]].some(function (q) { return visibleHit(q,x,y,26*reach)<Infinity; });
    if (wb) {
      if (flowT <= 0) { flowT = IRRIGATION_SECONDS; chime(2, 0.2); chime(5, 0.16, 0.18); }
      toast('<b>Watering the terraces</b><br>Plants grow and ripen 25% faster for ' + Math.ceil(flowT) + 's.', 'فُتحت بوابات الري');
      return;
    }
  }
  if (life && life.household && SCENE.homes && !tourOn) {
    var hb = -1, hd = 26*reach;
    SCENE.homes.forEach(function (h,i) {
      var point = [h.x,Math.max(h.y+1.9,h.entry[1]+0.85),h.z];
      var d = visibleHit(point,x,y,hd);
      if (d < hd) { hd = d; hb = i; }
    });
    if (hb >= 0) {
      var who = life.household(hb);
      toast(who.length ? '<b>' + who.join(', ') + '</b> ' + (who.length === 1 ? 'lives here' : 'live here') : 'Nobody lives here yet', 'بيت');
      return;
    }
  }
  if (tapTree(x, y, 13)) return;   // a direct hit on a tree out on the hill
  var pi = pick(x, y);
  if (pi < 0) { if (!tapTree(x, y, 24)) closeSheet(); return; }
  var pl = st.plants[pi];
  if (pl && pl.ready > 0) { harvest(pi); return; }
  if (!owns(pi)) {
    if (pi === nextPlot()) { sel = -1; openSheet('land'); }
    else if (!tapTree(x, y, 24)) { sel = -1; closeSheet(); }
    return;
  }
  sel = pi;
  focusPlot(pi);
  openSheet(pl ? 'plant' : 'seeds');
}

// ---------- actions ----------
function buyPlot() {
  var c = plotCost();
  if (st.coins < c || nextPlot() < 0) { bump(); return; }
  st.coins -= c; st.owned++;
  sel = SCENE.order[st.owned - 1];
  pluck(4); openSheet('seeds'); save();
}
function plant(id) {
  var sp = SPECIES_BY_ID[id], c = seedCost(sp);
  if (sel < 0 || st.plants[sel] || !owns(sel) || st.coins < c) return;
  st.coins -= c;
  st.plants[sel] = { id:id, g:0, t:0, ready:0 };
  var fresh = !st.seen[id]; st.seen[id] = true;
  buildGfx(sel); pluck(sp.tier + 2);
  if (fresh) toast('New in the journal: <b>' + sp.en + '</b>', sp.ar);
  closeSheet(); save();
}
function tend(pi, n) {
  var pl = st.plants[pi]; if (!pl) return;
  var sp = SPECIES_BY_ID[pl.id]; n = Math.min(n, LV_MAX - lvOf(pl));
  if (n <= 0) return;
  var c = tendCost(sp, pl, n);
  if (st.coins < c) { bump(); return; }
  var before = Math.floor(lvOf(pl) / 10);
  st.coins -= c; pl.lv = lvOf(pl) + n;
  chime(sp.tier + 1, 0.4); if (Math.floor(pl.lv / 10) > before) { chime(sp.tier + 3, 0.35, 0.12); chime(sp.tier + 5, 0.3, 0.24); }
  refreshSheet(); save();
}
function uproot(pi) {
  if (!st.plants[pi] || st.plants[pi].old) return;
  delete st.plants[pi]; freeGfx(pi); openSheet('seeds'); save();
}
function buyUp(id) {
  var u = UPG.filter(function (x) { return x.id === id; })[0], l = st.up[id], c = u.cost(l);
  if (l >= u.max || st.coins < c) return;
  var oldPace = speed(true);
  st.coins -= c; st.up[id]++;
  if (id === 'well') {
    var ratio = oldPace/speed(true);
    for (var key in st.plants) st.plants[key].t *= ratio;
  }
  pluck(6); refreshSheet(); save();
}
function saveSeeds() {
  var gain = seedGain(); if (gain <= 0) return;
  var keep = { seeds:st.seeds + gain, seen:st.seen, seasonT:st.seasonT, sound:st.sound, total:st.total, activeDebt:st.activeDebt || 0 }, old = st, kept = 0;
  for (var k in gfx) freeGfx(k);
  st = fresh(keep);
  // the trees stay where they stand, a generation older; the beds stay cleared
  st.owned = old.owned; st.gen = (old.gen || 0) + 1;
  for (k in old.plants) {
    var pl = old.plants[k];
    if (pl.old) { st.plants[k].age = (pl.age || 0) + 1; st.plants[k].dna = pl.dna; continue; }
    if (!perennial(pl.id) || pl.g < 1) continue;
    st.plants[k] = { id:pl.id, g:1, t:0, ready:0, lv:1, age:(pl.age || 0) + 1, dna:pl.dna }; kept++;
  }
  flowT = candleT = 0; drumOn(false); wedBack = wedGoal = null;
  harvestWas = harvestKind = null;
  if (life) life.reset();
  buildAll(); closeSheet(); save();
  toast('The terraces pass to the next generation. ' + (kept ? kept + (kept === 1 ? ' tree stays' : ' trees stay') + ', a generation older. ' : '') + 'Every harvest now ×' + fmt1(1 + 0.1 * st.seeds), 'جيل جديد');
}
// ---------- the olive harvest ----------
// late autumn, while the olives are black: the family is out, and olives sell for double
var HARVEST = [2.22, 2.92];
// on the mountain the apples come first, picked by hand into crates
var APPLE = [1.80, 2.20];
function appleTrees() { var o = []; for (var k in st.plants) if (st.plants[k].id === 'tuffah' && st.plants[k].g >= 1) o.push(+k); return o; }
function orchardTrees() {
  if (!land || !land.blockers) return [];
  var list = land.blockers(-40, -8, 30).filter(function (b) { return b.id === 'tuffah'; });
  list.sort(function (a, b) { return Math.hypot(a.x + 20, a.z) - Math.hypot(b.x + 20, b.z); });
  return list.slice(0, 6);
}
function oliveTrees() { var o = []; for (var k in st.plants) if (st.plants[k].id === 'zaytoun' && st.plants[k].g >= 1) o.push(+k); return o; }
function harvestInfo() {
  if (LB) {
    var xa = ((seasonX() % 4) + 4) % 4, at = appleTrees();
    if (at.length && xa >= APPLE[0] && xa < APPLE[1]) return { on:true, kind:'apple', f:(xa - APPLE[0]) / (APPLE[1] - APPLE[0]), trees:at, grove:orchardTrees() };
  }
  var x = ((seasonX() % 4) + 4) % 4, trees = oliveTrees(), on = trees.length > 0 && x >= HARVEST[0] && x < HARVEST[1];
  return { on:on, f:on ? (x - HARVEST[0]) / (HARVEST[1] - HARVEST[0]) : 0, grove:on ? groveTrees() : [], trees:trees.sort(function (a, b) { return (st.plants[b].old ? 1 : 0) - (st.plants[a].old ? 1 : 0) || a - b; }) };
}
// the nearest few olives of the grove behind the terraces get a family too
var groveCache = null;
function groveTrees() {
  if (!land || !land.blockers) return [];
  if (groveCache && groveCache.n === (land.count().zaytoun || 0)) return groveCache.list;
  var list = land.blockers(0, -40, 30).filter(function (b) { return b.id === 'zaytoun'; });
  list.sort(function (a, b) { return Math.hypot(a.x, a.z + 30) - Math.hypot(b.x, b.z + 30); });
  groveCache = { n:land.count().zaytoun || 0, list:list.slice(0, 7) };
  return groveCache.list;
}
var harvestWas = null, harvestKind = null;
function harvestTick(dt) {
  var H = harvestInfo();
  if (life && life.harvest) life.harvest(H, dt, tNow);
  if (harvestWas === null) { harvestWas = H.on; return; }
  var kind = H.on ? H.kind || 'olive' : null;
  if (kind && kind !== harvestKind) { st.oilYear = 0; if (!tourOn) toast(kind === 'apple' ? 'Apple picking. The ladders are up in the orchards, and apples sell for double.' : 'The olive harvest. Everyone is out under the trees, and olives sell for double.', kind === 'apple' ? 'قطاف التفاح' : 'موسم الزيتون'); }
  if (harvestKind && kind !== harvestKind && !tourOn && (st.oilYear || 0) > 0) toast(harvestKind === 'apple' ? 'The apples are in. This year\'s crop brought <b>' + fmt(st.oilYear) + '</b>' : 'The harvest is in. This year\'s olives brought <b>' + fmt(st.oilYear) + '</b>', harvestKind === 'apple' ? 'التفاح' : 'الزيت الجديد');
  harvestWas = H.on; harvestKind = kind;
}
function seasonChanged() {
  var s = SEASONS[seasonIdx()];
  var best = SPECIES.filter(function (sp) { return inSeason(sp) && (st.seen[sp.id]); }).map(function (sp) { return sp.en; });
  toast(s.en + (best.length ? ' · ' + best.slice(0, 3).join(', ') + ' at their best' : ''), s.ar);
}

// ---------- UI ----------
var $ = function (id) { return document.getElementById(id); };
function fmt(n) {
  if (n < 1000) return n < 10 && n % 1 ? n.toFixed(1) : Math.floor(n).toString();
  var u = ['K','M','B','T','Qa','Qi'], i = -1;
  while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; }
  return (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : Math.floor(n)) + u[i];
}
function fmt1(n) { return n < 10 ? n.toFixed(2).replace(/0$/, '') : fmt(n); }
function css(c) { return 'rgb(' + c.map(function (v) { return Math.round(clamp(v, 0, 1) * 255); }).join(',') + ')'; }
function swatch(sp) {
  var a = sp.col.fruit || sp.col.flowers || sp.col.leaves, b = sp.col.leaves;
  return 'background:linear-gradient(135deg,' + css(b[0]) + ' 0 55%,' + css(a[0]) + ' 55%)';
}
var tab = null, sheetKeyOwner = null;
function openSheet(t) {
  var changed = tab !== t;
  tab = t; refreshSheet();
  if (changed) $('body').scrollTop = 0;
  $('sheet').inert = false; $('sheet').classList.add('open'); markBar();
}
function closeSheet() {
  var opener = sheetKeyOwner;
  sheetKeyOwner = null; tab = null; sel = -1; pendingRegion = null;
  if (saveBox === 'recover') saveBox = null;
  $('sheet').inert = true; $('sheet').classList.remove('open'); markBar();
  if (opener && opener.isConnected && !$('ui').inert) opener.focus({preventScroll:true});
}
function markBar() {
  document.querySelectorAll('#bar button').forEach(function (b) {
    var active = b.dataset.tab === tab;
    b.classList.toggle('on',active);
    b.setAttribute('aria-expanded',active ? 'true' : 'false');
  });
}
function seasonNames(sp) { return sp.season.map(function (i) { return SEASONS[i].en; }).join(' & '); }
function coinBtn(label, cost, ok, onclick, cls) {
  return '<button class="buy ' + (cls || '') + '" ' + (ok ? '' : 'disabled') + ' data-act="' + onclick + '">' + (label ? label + ' ' : '') + (cost != null ? '<span class="coin"></span>' + fmt(cost) : '') + '</button>';
}
var shownSheetTitle, shownSheetBody, sheetPresses = new Set();
function fitSaveEditor() {
  var field = $('saveCode'), visual = window.visualViewport;
  var gap = field && !field.readOnly && field === document.activeElement && visual ?
    Math.max(0,innerHeight-visual.height-visual.offsetTop) : 0;
  $('sheet').style.setProperty('--keyboard-gap',gap+'px');
}
if (window.visualViewport) {
  visualViewport.addEventListener('resize',fitSaveEditor);
  visualViewport.addEventListener('scroll',fitSaveEditor);
}
$('body').addEventListener('focusin',fitSaveEditor);
$('body').addEventListener('focusout',function () { setTimeout(fitSaveEditor,0); });
$('body').addEventListener('pointerdown', function (e) { sheetPresses.add(e.pointerId); });
addEventListener('pointerup', function (e) { sheetPresses.delete(e.pointerId); });
addEventListener('pointercancel', function (e) { sheetPresses.delete(e.pointerId); });
addEventListener('blur', function () { sheetPresses.clear(); });
function refreshSheet() {
  if (!tab) return;
  var h = '', title = '';
  if (tab === 'seeds') {
    title = 'Seeds<span class="ar">بذور</span>';
    if (sel < 0 || st.plants[sel] || !owns(sel)) sel = firstEmptyBed();
    if (sel < 0) {
      var np = nextPlot();
      h += '<div class="row"><div class="rmain"><div class="rname">Every bed is planted</div><div class="rsub">Clear more of the hillside</div></div>' + (np >= 0 ? coinBtn('', plotCost(), st.coins >= plotCost(), 'plot') : '') + '</div>';
    } else {
      var cleared = freeBedCount();
      h += '<div class="section">' + (cleared === 1 ? '1 empty bed ready to plant' : cleared + ' empty beds ready to plant') + '</div>';
      var shown = 0, gate = false;
      SPECIES.forEach(function (sp) {
        if (gate) return;
        var c = seedCost(sp), ok = st.coins >= c;
        if (!ok && !st.seen[sp.id]) { if (shown++ > 0 && !ok) gate = true; }
        h += '<div class="row' + (ok ? '' : ' dim') + '"><div class="sw" style="' + swatch(sp) + '"></div><div class="rmain"><div class="rname">' + sp.en + '<span class="ar">' + sp.ar + '</span>' + (inSeason(sp) ? ' <span class="lvl">in season</span>' : '') + '</div><div class="rsub">First pick about ' + firstPickTime(sp) + 's · ' + fmt(value(sp)) + ' every ' + fmt1(cycle(sp)) + 's after that · best in ' + seasonNames(sp) + '</div></div>' + coinBtn('', c, ok, 'plant:' + sp.id) + '</div>';
      });
    }
  } else if (tab === 'land') {
    title = 'Land<span class="ar">أرض</span>';
    var np2 = nextPlot();
    if (np2 >= 0) h += '<div class="row"><div class="sw" style="background:linear-gradient(#a24a2b,#7f3a22)"></div><div class="rmain"><div class="rname">New bed<span class="ar">حاكورة</span></div><div class="rsub">' + st.owned + ' of ' + SCENE.order.length + ' cleared · terrace ' + (SCENE.plots[np2].t + 1) + '</div></div>' + coinBtn('', plotCost(), st.coins >= plotCost(), 'plot') + '</div>';
    UPG.forEach(function (u) {
      var l = st.up[u.id], max = l >= u.max, c = u.cost(l);
      h += '<div class="row' + (max ? ' dim' : '') + '"><div class="rmain"><div class="rname">' + u.en + '<span class="ar">' + u.ar + '</span> <span class="lvl">' + (l ? 'lv ' + l : '') + '</span></div><div class="rsub">' + u.fx(l) + (max ? '' : ' → ' + u.fx(l + 1)) + '</div></div>' + (max ? '' : coinBtn('', c, st.coins >= c, 'up:' + u.id)) + '</div>';
    });
    var gain = seedGain();
    if (gain > 0 || st.seeds > 0) {
      h += '<div class="section">Heirloom seeds · بذور بلدية</div>';
      h += '<div class="row"><div class="rmain"><div class="rname">Pass it on<span class="ar">' + st.seeds + ' 🌾</span></div><div class="rsub">Hand the terraces to the next generation. The trees and vines stay and grow older, and an older tree gives more. Herbs, grain and upgrades start again. Each saved seed adds 10% to every harvest, for good.' + (gain > 0 ? ' This time: +' + gain + ' seeds.' : '') + (st.gen ? ' Generation ' + (st.gen + 1) + ' on this hill.' : '') + '</div></div>' + (gain > 0 ? '<button class="buy clay" data-act="seedsask">Pass on +' + gain + '</button>' : '') + '</div>';
    }
  } else if (tab === 'dev') {
    title = 'Dev';
    var seasonNow = seasonX() % 4;
    h += '<div class="section">Growth</div>';
    h += '<div class="devrow"><label>Growth <b id="dvGrowL">' + Math.round(devGrow * 100) + '%</b></label><input type="range" id="dvGrow" min="0" max="250" step="5" value="' + Math.round(devGrow * 100) + '"></div>';
    h += '<div class="devrow"><label>Time of day <b id="dvDayL">' + (devDay == null ? 'running' : Math.round(dayX() * 24) + ':00') + '</b></label><input type="range" id="dvDay" min="0" max="100" step="1" value="' + Math.round(dayX() * 100) + '"></div>';
    h += '<div class="devrow"><label>Season <b id="dvSeasonL">' + SEASONS[Math.floor(seasonNow)].en + '</b></label><input type="range" id="dvSeason" min="0" max="399" step="1" value="' + Math.floor(seasonNow * 100) + '"></div>';
    h += '<div class="devrow"><label>Breeze <b id="dvWindL">' + Math.round(windMul * 100) + '%</b></label><input type="range" id="dvWind" min="0" max="300" step="10" value="' + Math.round(windMul * 100) + '"></div>';
    h += '<div class="devrow"><label>Time</label><div class="seg">' + [[-20,'◀◀'],[0,'❚❚'],[1,'▶'],[10,'×10'],[60,'×60'],[300,'×300']].map(function (t) { return '<button data-act="dev:time:' + t[0] + '" class="' + (timeScale === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div></div>';
    h += '<div class="section">Shortcuts</div>';
    var dv = [['all','Grow everything','every plant on its own bed, all beds cleared, all ripe'],['lv','Tend everything +25','plants grow bigger and wilder'],['ripe','Ripen all',''],['season','Next season',''],['coins','+1B coins',''],['ups','Max every upgrade',''],['seeds','+10 heirloom seeds','']];
    dv.forEach(function (r) { h += '<div class="row"><div class="rmain"><div class="rname">' + r[1] + '</div>' + (r[2] ? '<div class="rsub">' + r[2] + '</div>' : '') + '</div><button class="buy" data-act="dev:' + r[0] + '">Go</button></div>'; });
    h += '<div class="row"><div class="rmain"><div class="rname">Back to my own game</div><div class="rsub">' + (devHasReal() ? 'Your game from before dev mode is kept safe' : 'Nothing changed yet') + '</div></div>' + (devHasReal() ? '<button class="buy clay" data-act="dev:back">Restore</button>' : '') + '</div>';
  } else if (tab === 'journal') {
    title = 'Journal<span class="ar">دفتر</span>';
    var n = SPECIES.filter(function (sp) { return st.seen[sp.id]; }).length;
    h += '<div class="row"><div class="rmain"><div class="rname">' + (LB ? 'Back to the olive terraces<span class="ar">كروم الزيتون</span>' : 'Lebanon<span class="ar">لبنان</span>') + '</div><div class="rsub">' + (LB ? 'Your first hillside, just as you left it' : 'Another hillside to tend, from the cedars and the apple orchards down to the tobacco of the south') + '</div></div><button class="buy" data-act="region">Go</button></div>';
    h += '<div class="row"><div class="rmain"><div class="rname">The tour<span class="ar">جولة</span></div><div class="rsub">Walk the terraces plant by plant, with what each one means here</div></div><button class="buy" data-act="tour">Go</button></div>';
    h += '<div class="row photoRow"><div class="rmain"><div class="rname">Take a photo<span class="ar">صورة</span></div><div class="rsub">Frame the garden first or press P to save this view.</div></div><div class="saverow"><button class="buy dark" data-act="framephoto">Frame a photo</button><button class="buy" data-act="photo">Save PNG</button></div></div>';
    h += '<details class="cameraHelp"><summary>Camera controls</summary><p><b>Mouse:</b> Drag to pan, right-drag to turn or tilt, and scroll to zoom.</p><p><b>Touch:</b> Drag to pan, pinch to zoom, twist to turn, or slide two fingers up or down to tilt.</p><p><b>Keyboard:</b> Use WASD or arrows to pan, Q/E to turn, R/F to tilt, and +/− to zoom.</p></details>';
    // the round of the year on this hillside, with the season we are in marked
    var YEAR = LB ? [['Spring','الربيع','Silkworms are fed in trays by the door. The loquat gives the first fruit, then the cherries.'],
                     ['Summer','الصيف','Tobacco is picked before sunrise and threaded to dry. Weddings are held in the evenings.'],
                     ['Autumn','الخريف','Apples come down from the high orchards, then the olives.'],
                     ['Winter','الشتاء','Snow lies on the terraces. The big pot comes out for hrisseh.']]
                  : [['Spring','الربيع','Almond blossom, then the wildflowers. Late in the season green wheat is roasted for freekeh.'],
                     ['Summer','الصيف','Figs and grapes ripen. Weddings are held once the wheat is in.'],
                     ['Autumn','الخريف','The olive harvest: the whole family, with sheets and ladders.'],
                     ['Winter','الشتاء','Rain fills the wadi. Oranges and lemons ripen in the cold.']];
    h += '<div class="section">The year<span class="ar"> السنة</span></div>';
    // what the plants you have grown are doing this week
    var nowX = ((seasonX() % 4) + 4) % 4, inFlower = [], ripening = [], turning = [];
    SPECIES.forEach(function (sp) {
      if (!st.seen[sp.id]) return;
      var ph = phenology(sp, nowX), win = false;
      for (var q = 0; q < 8; q++) if (phenology(sp, q * 0.5).bloom < 0.3) win = true;
      if (win && sp.col.flowers && ph.bloom > 0.6) inFlower.push(sp.en);
      if (ph.unripe && ph.ripe > 0.12 && ph.ripe < 0.98) ripening.push(sp.en);
      if (ph.autumn > 0.4 && ph.drop < 0.9) turning.push(sp.en);
    });
    var nowBits = [];
    if (inFlower.length) nowBits.push('<b>In flower</b> ' + inFlower.join(', '));
    if (ripening.length) nowBits.push('<b>Ripening</b> ' + ripening.join(', '));
    if (turning.length) nowBits.push('<b>Turning</b> ' + turning.join(', '));
    if (nowBits.length) h += '<div class="row"><div class="rmain"><div class="rname">This week<span class="ar">هالأسبوع</span></div><div class="rsub">' + nowBits.join(' · ') + '</div></div></div>';
    YEAR.forEach(function (y, i) { h += '<div class="row"' + (i === seasonIdx() ? '' : ' style="opacity:.62"') + '><div class="rmain"><div class="rname">' + y[0] + '<span class="ar">' + y[1] + '</span></div><div class="rsub">' + y[2] + '</div></div></div>'; });
    if (life && life.family) {
      h += '<div class="section">The family<span class="ar"> العيلة</span></div>';
      life.family().forEach(function (m) {
        h += '<div class="row"><div class="rmain"><div class="rname">' + m.name + '<span class="ar">' + m.ar + '</span></div><div class="rsub">' + (m.note ? m.note : m.elder ? 'Under the old olive' : m.picked ? 'Picked ' + m.picked + (m.picked === 1 ? ' plant' : ' plants') + ' today' : 'Out on the terraces') + (m.wed ? ' · married to ' + m.wed : '') + '</div></div></div>';
      });
    }
    h += '<div class="section">Picture<span class="ar"> الصورة</span></div><div class="qrow">' + QUALITY.map(function (Q, i) { return '<button data-act="q:' + i + '" class="' + (i === qual.lv ? 'on' : '') + '" style="--qc:' + Q.col + '">' + Q.en + '<span class="ar">' + Q.ar + '</span></button>'; }).join('') + '</div>' +
      (qual.auto && qual.lv > 0 ? '<div class="qnote">Lowered on its own to keep it smooth</div>' : '');
    // the garden as a code: some players (the itch app, private windows) lose browser saves, and it moves a garden between devices
    h += '<div class="section">Your garden<span class="ar"> حديقتك</span></div><div class="saverow"><button class="buy" data-act="savecopy">Copy save code</button><button class="buy dark" data-act="saveload">Load a code</button></div>';
    var showingCode = saveBox === 'show' || saveBox === 'recover';
    if (showingCode) h += '<div class="qnote" id="saveMsg" role="status">' +
      (saveBox === 'recover' ? 'This code restores only the garden in this tab. Keep it before leaving.' : 'This code includes the readable gardens on this device.') + '</div>';
    if (saveBox) h += '<textarea id="saveCode" spellcheck="false" aria-label="Garden save code" ' +
      (showingCode ? 'readonly' : 'placeholder="Paste a save code here"') + '>' +
      (showingCode ? saveCode(saveBox === 'recover') : '') + '</textarea>';
    if (saveBox === 'paste') h += '<div class="saverow"><button class="buy dark" data-act="savereview">Review code</button><span class="qnote" id="saveMsg" role="status"></span></div><div class="saverow" id="saveChoices" hidden></div>';
    if (pendingRegion !== null) h += '<div class="saverow"><button class="buy clay" data-act="regionleave">Switch without saving</button></div>';
    h += '<details class="cameraHelp"><summary>Your planted garden<span class="ar"> حديقتك</span></summary><p>Choose a plant to visit, tend, or pick its ripe harvest. Keyboard: Tab to a plant, then Enter or Space.</p><div class="grid">';
    Object.keys(st.plants).sort(function (a,b) { return +a - +b; }).forEach(function (pi) {
      var plant = st.plants[pi], species = SPECIES_BY_ID[plant.id];
      h += '<button type="button" class="jc" data-act="visit:' + pi + '"><b>' + (plant.old ? "Jiddo’s olive" : species.en) + '</b><span class="ar">' + species.ar + '</span><span class="ss" style="display:block">Bed ' + (+pi + 1) + ' · ' + (plant.ready > 0 ? 'Ready to pick' : plant.g < 1 ? 'Growing' : 'Ripening') + '</span></button>';
    });
    h += '</div></details>';
    h += '<div class="section">' + n + ' of ' + SPECIES.length + ' plants</div><div class="grid">';
    SPECIES.forEach(function (sp) {
      if (st.seen[sp.id]) h += '<button type="button" class="jc" data-act="info:' + sp.id + '"><b>' + sp.en + '</b><span class="ar">' + sp.ar + '</span><span class="ss" style="display:block">' + seasonNames(sp).toUpperCase() + '</span></button>';
      else h += '<div class="jc unk"><b>· · ·</b><span class="ar">&nbsp;</span><div class="ss">' + fmt(sp.cost) + '</div></div>';
    });
    h += '</div>';
  } else if (tab === 'plant' || tab.indexOf('info:') === 0) {
    var pl = tab === 'plant' ? st.plants[sel] : null;
    var sp = pl ? SPECIES_BY_ID[pl.id] : SPECIES_BY_ID[tab.slice(5)];
    if (!sp) { closeSheet(); return; }
    title = pl && pl.old ? "Jiddo's olive" + '<span class="ar">زيتونة سيدي</span>' : sp.en + '<span class="ar">' + sp.ar + '</span>';
    h += '<div class="card"><div class="latin">' + sp.latin + '</div><p>' + (pl && pl.old ? ageWords(pl) : sp.note) + (pl && !pl.old && perennial(pl.id) ? ' <i>' + ageWords(pl) + (pl.age ? ' Harvest ×' + fmt1(ageMul(pl)) + ' for its age.' : '') + '</i>' : '') + '</p>' + (!pl && TOUR[sp.id] ? '<p class="more">' + TOUR[sp.id] + '</p>' : '');
    if (pl) {
      var growing = pl.g < 1, prog = growing ? pl.g : (pl.ready >= 3 ? 1 : pl.t / cycle(sp,pl,true));
      h += '<div class="meter"><i style="width:' + Math.round(prog * 100) + '%"></i></div>';
      h += '<div class="facts"><span>' + (growing ? 'Growing' : pl.ready ? 'Ready to pick' : 'Ripening') + '</span><span>Harvest <b>' + fmt(value(sp, pl)) + '</b></span><span>Every <b>' + fmt1(cycle(sp, pl)) + 's</b></span><span>Best in <b>' + seasonNames(sp) + '</b></span></div>';
      h += '<div class="saverow"><button type="button" class="buy" data-act="pick">Pick harvest<span class="ar"> قطف</span></button></div>';
      var lv = lvOf(pl), nextMile = (Math.floor(lv / 10) + 1) * 10, bulkN = Math.min(10,LV_MAX-lv);
      h += '<div class="row tend"><div class="rmain"><div class="rname">Tend<span class="ar">اعتني</span> <span class="lvl">lv ' + lv + '</span></div><div class="rsub">' + (lv >= LV_MAX ? 'As big as it gets' : 'Each level adds to the harvest and lets it grow bigger and wilder. Doubles at lv ' + nextMile) + '</div></div>' +
        (lv >= LV_MAX ? '' : coinBtn('', tendCost(sp, pl, 1), st.coins >= tendCost(sp, pl, 1), 'tend:1') + coinBtn('×'+bulkN, tendCost(sp, pl, bulkN), st.coins >= tendCost(sp, pl, bulkN), 'tend:'+bulkN)) + '</div>';
      if (!pl.old) h += '<div style="margin-top:14px;display:flex;justify-content:flex-end"><button class="buy" style="background:#8c826b" data-act="' + (confirmUproot === sel ? 'uprootyes' : 'uproot') + '">' + (confirmUproot === sel ? 'Pull it up?' : 'Pull up') + '</button></div>';
    } else {
      h += '<div class="facts"><span>Harvest <b>' + fmt(value(sp)) + '</b></span><span>Every <b>' + fmt1(cycle(sp)) + 's</b></span><span>Best in <b>' + seasonNames(sp) + '</b></span></div>';
    }
    h += '</div>';
  }
  if (shownSheetTitle !== title) { $('sheetTitle').innerHTML = title; shownSheetTitle = title; }
  if (shownSheetBody !== h) {
    var body = $('body'), scroll = body.scrollTop;
    body.innerHTML = h; body.scrollTop = scroll;
    shownSheetBody = h;
  }
}
var confirmUproot = -1, confirmSeeds = false;
var REAL_KEY = SAVE_KEY + '-real', devTaps = [];
function devKeep() { try { if (!localStorage.getItem(REAL_KEY)) localStorage.setItem(REAL_KEY, JSON.stringify(st)); } catch (e) {} }
function devHasReal() { try { return !!localStorage.getItem(REAL_KEY); } catch (e) { return false; } }
function devAct(a) {
  if (a === 'back') {
    try { var raw = localStorage.getItem(REAL_KEY); if (raw) { for (var k0 in gfx) freeGfx(k0); st = JSON.parse(raw); localStorage.removeItem(REAL_KEY); buildAll(); save(); toast('Your own game is back'); } } catch (e) {}
    refreshSheet(); return;
  }
  devKeep();
  if (a === 'all') {
    st.owned = SCENE.order.length;
    var have = {}; for (var k in st.plants) if (!st.plants[k].old) have[st.plants[k].id] = 1;
    var o = 0;
    SPECIES.forEach(function (sp) {
      st.seen[sp.id] = true;
      if (have[sp.id]) return;
      while (o < SCENE.order.length && st.plants[SCENE.order[o]]) o++;
      if (o < SCENE.order.length) st.plants[SCENE.order[o]] = { id:sp.id, g:1, t:0, ready:3 };
    });
    for (k in st.plants) { st.plants[k].g = 1; st.plants[k].ready = 3; }
    buildAll(); goHome(); closeSheet();
  } else if (a === 'lv') {
    for (var k3 in st.plants) st.plants[k3].lv = Math.min(LV_MAX, lvOf(st.plants[k3]) + 25);
  } else if (a.indexOf('time:') === 0) { timeScale = +a.slice(5); }
  else if (a === 'coins') earn(1e9);
  else if (a === 'ups') UPG.forEach(function (u) { st.up[u.id] = u.max; });
  else if (a === 'season') { st.seasonT = (Math.floor(st.seasonT / SEASON_LEN) + 1) * SEASON_LEN + 1; seasonChanged(); shadowDirty = true; }
  else if (a === 'ripe') for (var k2 in st.plants) { st.plants[k2].g = 1; st.plants[k2].ready = 3; }
  else if (a === 'seeds') st.seeds += 10;
  save(); refreshSheet();
}
$('body').addEventListener('input', function (e) {
  var t = e.target;
  if (t.id === 'dvGrow') { devGrow = +t.value / 100; $('dvGrowL').textContent = t.value + '%'; }
  else if (t.id === 'dvDay') { devDay = +t.value / 100; $('dvDayL').textContent = Math.round(devDay * 24) + ':00'; shadowDirty = true; }
  else if (t.id === 'dvSeason') { var x = +t.value / 100, cur = st.seasonT / SEASON_LEN, yr = Math.floor(cur / 4) * 4; st.seasonT = (yr + x) * SEASON_LEN + 0.01; $('dvSeasonL').textContent = SEASONS[Math.floor(x)].en; shadowDirty = true; }
  else if (t.id === 'dvWind') { windMul = +t.value / 100; $('dvWindL').textContent = t.value + '%'; }
});
document.getElementById('purse').addEventListener('click', function () {
  var t = performance.now();
  devTaps = devTaps.filter(function (x) { return t - x < 3000; }); devTaps.push(t);
  if (devTaps.length >= 7) { devTaps = []; openSheet('dev'); }
});
function addRestoreChoice(group,region,label) {
  var button = document.createElement('button');
  button.type = 'button'; button.className = 'buy clay';
  button.dataset.act = 'saveapply:'+region; button.textContent = label;
  group.appendChild(button);
}
function gardenName(region) { return region === 'lb' ? 'Lebanon' : 'Palestine'; }
$('body').addEventListener('input',function (e) {
  if (e.target.id !== 'saveCode' || !$('saveChoices')) return;
  $('saveChoices').hidden = true; $('saveMsg').textContent = '';
});
$('body').addEventListener('click', function (e) {
  var b = e.target.closest('[data-act]'); if (!b) return;
  var a = b.dataset.act;
  if (a === 'plot') buyPlot();
  else if (a.indexOf('plant:') === 0) plant(a.slice(6));
  else if (a.indexOf('up:') === 0) buyUp(a.slice(3));
  else if (a.indexOf('info:') === 0) {
    openSheet(a);
    if (e.detail === 0) $('close').focus({preventScroll:true});
  }
  else if (a.indexOf('visit:') === 0) {
    var pi = +a.slice(6);
    if (!Number.isInteger(pi) || !st.plants[pi] || !SCENE.plots[pi]) return;
    sel = pi; focusPlot(pi); openSheet('plant');
    if (e.detail === 0) $('body').querySelector('[data-act="pick"]').focus({preventScroll:true});
  }
  else if (a === 'pick') {
    if (tab !== 'plant' || !st.plants[sel] || st.plants[sel].ready <= 0) return;
    harvest(sel, false); save(); refreshSheet();
    if (e.detail === 0) $('body').querySelector('[data-act="pick"]').focus({preventScroll:true});
  }
  else if (a === 'uproot') { confirmUproot = sel; refreshSheet(); }
  else if (a === 'uprootyes') { confirmUproot = -1; uproot(sel); }
  else if (a === 'seedsask') { b.textContent = 'Sure?'; b.dataset.act = 'seedsyes'; }
  else if (a === 'seedsyes') saveSeeds();
  else if (a.indexOf('dev:') === 0) devAct(a.slice(4));
  else if (a.indexOf('tend:') === 0) tend(sel, +a.slice(5));
  else if (a === 'tour') enterTour();
  else if (a === 'framephoto') setPhotoMode(true);
  else if (a === 'photo') takePhoto();
  else if (a === 'region') switchRegion(LB ? '' : '?r=lb');
  else if (a === 'regionleave' && pendingRegion !== null) location.search = pendingRegion;
  else if (a.indexOf('q:') === 0) { setQuality(+a.slice(2), true); refreshSheet(); }
  else if (a === 'savecopy') {
    var saved = save();
    saveBox = saveBox === 'recover' || !saved ? 'recover' : 'show'; refreshSheet();
    var field = $('saveCode');
    if (e.detail === 0) $('body').querySelector('[data-act=savecopy]').focus({preventScroll:true});
    function status(message) { if ($('saveCode') === field) $('saveMsg').textContent = message; }
    function fallback() {
      if ($('saveCode') !== field) return;
      field.focus(); field.select();
      var copied = false;
      try { copied = document.execCommand('copy'); } catch (e) {}
      status(copied ? 'Save code copied.' : 'Copy the selected save code.');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(field.value).then(function () { status('Save code copied.'); },fallback);
    } else fallback();
  }
  else if (a === 'saveload') { saveBox = 'paste'; refreshSheet(); $('saveCode').focus(); }
  else if (a === 'savereview') {
    var data = readSaveCode($('saveCode').value);
    var choices = $('saveChoices'); choices.replaceChildren(); choices.hidden = !data;
    if (!data) { $('saveMsg').textContent = "That code didn't work. Copy the whole thing, starting with ZT1."; return; }
    $('saveMsg').textContent = 'Restoring a hillside replaces its stored garden.';
    ['ps','lb'].forEach(function (region) { if (data[region]) addRestoreChoice(choices,region,'Restore '+gardenName(region)); });
    if (data.ps && data.lb) addRestoreChoice(choices,'both','Restore both');
  }
  else if (a.indexOf('saveapply:') === 0) {
    var selection = a.slice(10), data = readSaveCode($('saveCode').value);
    if (!data || (selection === 'both' ? !(data.ps && data.lb) : !data[selection])) {
      $('saveChoices').hidden = true; $('saveMsg').textContent = 'Review the updated code before restoring.'; return;
    }
    if (selection !== 'both') data = {[selection]:data[selection]};
    var imported = writeImportedGardens(data);
    if (imported !== 'ok') {
      $('saveMsg').textContent = imported === 'incomplete' ?
        'The browser interrupted the import. Keep this code so you can try again.' :
        'The browser blocked the import. Your previous gardens are still saved.';
      return;
    }
    if (!data[LB ? 'lb' : 'ps']) {
      $('saveChoices').hidden = true;
      $('saveMsg').textContent = gardenName(selection)+' garden restored.';
      return;
    }
    loadingCode = true; location.reload();
  }
});
$('close').onclick = closeSheet;
$('photoDone').onclick = function () { setPhotoMode(false); };
$('photoSave').onclick = takePhoto;
$('saveBackup').onclick = function (e) { openSaveBackup(e.detail === 0 ? this : null); };
updateSaveNotice();
$('home').onclick = function () { goHome(); };
document.querySelectorAll('#bar button').forEach(function (b) {
  b.onclick = function (e) {
    audioStart();
    if (tab === b.dataset.tab) { closeSheet(); return; }
    sheetKeyOwner = e.detail === 0 ? b : null;
    if (b.dataset.tab !== 'seeds') sel = -1;
    openSheet(b.dataset.tab);
    if (sheetKeyOwner) $('close').focus({preventScroll:true});
  };
});
function refreshSound() {
  $('snd').style.opacity = st.sound ? 1 : 0.45;
  $('snd').setAttribute('aria-pressed',st.sound ? 'true' : 'false');
  if (master) master.gain.value = st.sound ? 1 : 0;
}
$('snd').onclick = function () {
  st.sound = !st.sound;
  if (realSt) realSt.sound = st.sound;
  audioStart(); refreshSound();
  saveGarden(realSt || st);
};
refreshSound();
function dismissTitle() {
  $('title').classList.add('gone');
  $('title').inert = true;
  $('ui').inert = false;
}
$('begin').onclick = function () {
  dismissTitle(); audioStart();
  if (!saveIssue && st.total === 0 && st.plants[SCENE.order[0]] && st.plants[SCENE.order[0]].ready) {
    toast('Tap the gold marker on the olive tree to pick olives.', 'اضغط على العلامة الذهبية لقطف الزيتون');
  }
};
function openSaveBackup(opener) {
  dismissTitle();
  saveBox = 'recover';
  sheetKeyOwner = opener || null;
  openSheet('journal');
  $('saveCode').scrollIntoView({block:'nearest'});
  if (opener) $('body').querySelector('[data-act=savecopy]').focus({preventScroll:true});
}
function switchRegion(query) {
  if (save()) { location.search = query; return; }
  pendingRegion = query;
  openSaveBackup();
}
function tourIn(region) {
  if ((region === 'lb') === LB) { dismissTitle(); audioStart(); enterTour(); }
  else switchRegion(region === 'lb' ? '?r=lb&tour=1' : '?tour=1');
}
$('tourPs').onclick = function () { tourIn('ps'); };
$('tourLb').onclick = function () { tourIn('lb'); };
$('where').textContent = LB ? 'Lebanon · لبنان' : 'The olive terraces · كروم الزيتون';
$('swap').textContent = LB ? 'Play on the olive terraces instead' : 'Play in Lebanon instead';
$('swap').onclick = function () { switchRegion(LB ? '' : '?r=lb'); };

var toastT = 0;
function toast(html, ar) { var t = $('toast'); t.innerHTML = (ar ? '<span class="ar">' + ar + '</span>' : '') + html; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 3600); }
function bump() { if (reducedMotion.matches) return; var c = $('coins').parentNode.parentNode; c.animate([{ transform:'translateX(0)' }, { transform:'translateX(-6px)' }, { transform:'translateX(6px)' }, { transform:'translateX(0)' }], { duration:260 }); }
function floatText(txt, world, small) {
  var s = project(world); if (!s) return;
  var d = document.createElement('div'); d.className = 'float'; d.textContent = txt;
  if (small) d.style.fontSize = '13px';
  d.style.left = s[0] + 'px'; d.style.top = s[1] + 'px';
  $('ui').appendChild(d);
  if (!reducedMotion.matches) requestAnimationFrame(function () { requestAnimationFrame(function () { d.style.transform = 'translate(-50%,-180%)'; d.style.opacity = 0; }); });
  setTimeout(function () { d.remove(); }, 1500);
}
function groundVisible(pos) {
  var distance = Math.hypot(pos[0]-eye[0],pos[2]-eye[2]);
  var steps = Math.max(8,Math.min(120,Math.ceil(distance/0.85)));
  // Start near the target, where a wall or the crest of its own bed is most likely to hide it.
  for (var i = steps-1; i > 0; i--) {
    var t = i / steps;
    var x = mix(eye[0],pos[0],t), y = mix(eye[1],pos[1],t), z = mix(eye[2],pos[2],t);
    if (y < SCENE.groundY(x,z) + 1.9 && y < SCENE.cameraGroundY(x,z) + 0.035) return false;
  }
  return true;
}
var tagPrice = null;
var tagEl = document.createElement('button'); tagEl.type = 'button'; tagEl.className = 'tag'; $('ui').appendChild(tagEl);
tagEl.onclick = function () { buyPlot(); };
function hud() {
  $('coins').textContent = fmt(st.coins);
  var metric = $('rate'), label, caption;
  if (st.up.cousins > 0) {
    var r = incomeRate();
    label = r > 0 ? '≈ ' + fmt(r) + ' / s' : '';
    caption = 'Estimated harvest value per second';
  } else {
    var ready = 0;
    for (var key in st.plants) if (st.plants[key].ready > 0) ready++;
    label = ready > 0 ? ready + ' ready' : '';
    caption = 'Plants ready to pick';
  }
  if (metric.textContent !== label) metric.textContent = label;
  if (metric.title !== caption) metric.title = caption;
  var s = SEASONS[seasonIdx()];
  $('seasonAr').textContent = s.ar; $('seasonEn').textContent = s.en;
  $('seasonBar').firstChild.style.width = ((st.seasonT % SEASON_LEN) / SEASON_LEN * 100) + '%';
  var np = nextPlot();
  if (!tourOn && np >= 0 && firstEmptyBed() < 0) {
    var p = SCENE.plots[np], pos = [p.x,p.y+0.4,p.z], sc = project(pos);
    if (sc && sc[0] >= 0 && sc[0] <= W && sc[1] > 60 && sc[1] < H - 90 && groundVisible(pos)) {
      var c = plotCost();
      tagEl.style.display = 'flex'; tagEl.style.left = sc[0] + 'px'; tagEl.style.top = sc[1] + 'px';
      if (tagPrice !== c) {
        tagEl.innerHTML = '+ <span class="coin"></span>' + fmt(c);
        tagEl.setAttribute('aria-label','Clear another bed for ' + fmt(c) + ' coins');
        tagPrice = c;
      }
      tagEl.classList.toggle('no', st.coins < c);
    } else tagEl.style.display = 'none';
  } else tagEl.style.display = 'none';
  $('home').classList.toggle('on', awayFromHome());
  var canUp = UPG.some(function (u) { return st.up[u.id] < u.max && st.coins >= u.cost(st.up[u.id]); });
  document.querySelector('#bar [data-tab=land]').classList.toggle('has', canUp && tab !== 'land');
}

// ---------- sound: soft chimes, wind that gusts, wind chimes by the door, birds, goat bells ----------
var ac = null, amb = null, notes = {}, master = null, verb = null, cicada = null, lastChime = 0;
var SCALE = [293.66, 349.23, 392.00, 440.00, 523.25, 587.33, 698.46, 783.99, 880.00, 1046.5];
var cricket = null;
function audioStart() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = ac.createGain(); master.gain.value = st.sound ? 1 : 0;
  var comp = ac.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 3;
  master.connect(comp); comp.connect(ac.destination);
  // a small stone courtyard of reverb, made from decaying noise
  var sr = ac.sampleRate, il = Math.floor(sr * 2.6), ir = ac.createBuffer(2, il, sr);
  for (var ch = 0; ch < 2; ch++) { var dd = ir.getChannelData(ch); for (var i = 0; i < il; i++) dd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / il, 3.2); }
  verb = ac.createConvolver(); verb.buffer = ir;
  var wet = ac.createGain(); wet.gain.value = 0.42; verb.connect(wet); wet.connect(master);
  // wind: brown noise through a lowpass that slowly opens and closes
  var len = sr * 4, nb = ac.createBuffer(1, len, sr), d = nb.getChannelData(0), last = 0;
  for (i = 0; i < len; i++) { last = last * 0.985 + (Math.random() * 2 - 1) * 0.015; d[i] = last * 6; }
  var src = ac.createBufferSource(); src.buffer = nb; src.loop = true;
  var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; lp.Q.value = 0.4;
  var lfo = ac.createOscillator(), lfoG = ac.createGain(); lfo.frequency.value = 0.07; lfoG.gain.value = 260; lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
  amb = ac.createGain(); amb.gain.value = 0.045;
  src.connect(lp); lp.connect(amb); amb.connect(master); src.start();
  // cicadas, summer only: a bright band of noise, pulsing
  var cs = ac.createBufferSource(); cs.buffer = nb; cs.loop = true; cs.playbackRate.value = 3.2;
  var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 5200; bp.Q.value = 4;
  var am = ac.createGain(); am.gain.value = 0; var pulse = ac.createOscillator(), pg = ac.createGain(); pulse.frequency.value = 28; pg.gain.value = 0.5; pulse.connect(pg); pg.connect(am.gain); pulse.start();
  cicada = ac.createGain(); cicada.gain.value = 0;
  cs.connect(bp); bp.connect(am); am.connect(cicada); cicada.connect(master); cs.start();
  // crickets at night: a lower band, chirping in slow pulses
  var ks = ac.createBufferSource(); ks.buffer = nb; ks.loop = true; ks.playbackRate.value = 2.4;
  var kb = ac.createBiquadFilter(); kb.type = 'bandpass'; kb.frequency.value = 4300; kb.Q.value = 9;
  var kam = ac.createGain(); kam.gain.value = 0; var kp = ac.createOscillator(), kpg = ac.createGain(); kp.type = 'square'; kp.frequency.value = 3.1; kpg.gain.value = 0.5; kp.connect(kpg); kpg.connect(kam.gain); kp.start();
  cricket = ac.createGain(); cricket.gain.value = 0;
  ks.connect(kb); kb.connect(kam); kam.connect(cricket); cricket.connect(master); ks.start();
  setTimeout(bird, 5000); setTimeout(windChimes, 9000); setTimeout(oud, 40000); setTimeout(hoopoe, 12000); setTimeout(frogs, 20000);
}
function karplus(f) {
  if (notes[f]) return notes[f];
  var sr = ac.sampleRate, len = Math.floor(sr * 2.2), b = ac.createBuffer(1, len, sr), d = b.getChannelData(0);
  var N = Math.round(sr / f), buf = new Float32Array(N);
  for (var i = 0; i < N; i++) buf[i] = Math.random() * 2 - 1;
  for (i = 0; i < len; i++) { var j = i % N, n = (j + 1) % N; var v = buf[j]; buf[j] = (buf[j] + buf[n]) * 0.5 * 0.998; d[i] = v * 0.5; }
  return (notes[f] = b);
}
// one chime: the old plucked string an octave up for the attack, a pure bell partial for the ring
function chime(n, vol, delay) {
  if (!ac || !st.sound || tourOn && vol < 0.2) return;
  var now = ac.currentTime + (delay || 0);
  if (!delay && now - lastChime < 0.09) return;
  if (!delay) lastChime = now;
  var f = SCALE[((n % SCALE.length) + SCALE.length) % SCALE.length];
  var out = ac.createGain(); out.gain.value = 0.22 * (vol || 1);
  var pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
  if (pan) { pan.pan.value = (Math.random() - 0.5) * 0.6; out.connect(pan); pan.connect(master); pan.connect(verb); } else { out.connect(master); out.connect(verb); }
  var s = ac.createBufferSource(); s.buffer = karplus(f * 2);
  var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
  var sg = ac.createGain(); sg.gain.value = 0.55;
  s.connect(lp); lp.connect(sg); sg.connect(out); s.start(now);
  [[1, 0.5, 2.4], [2.76, 0.12, 0.9]].forEach(function (pt) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = f * pt[0]; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(pt[1], now + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, now + pt[2]);
    o.connect(g); g.connect(out); o.start(now); o.stop(now + pt[2] + 0.05);
  });
}
function pluck(n, vol) { chime(n, (vol || 1) * 0.5); }
function bell(pos) {
  if (!ac || !st.sound || !eye) return;
  var d = Math.hypot(pos[0] - eye[0], pos[2] - eye[2]), vol = clamp(1.4 - d / 50, 0, 1) * 0.10;
  if (vol <= 0.005) return;
  var now = ac.currentTime, f = 1250 + Math.random() * 300;
  for (var k = 0; k < 2; k++) [[1, 1], [2.4, 0.5], [3.9, 0.25]].forEach(function (pt) {
    var o = ac.createOscillator(), g = ac.createGain(), t0 = now + k * 0.16;
    o.frequency.value = f * pt[0]; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol * pt[1], t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.35);
    o.connect(g); g.connect(master); g.connect(verb); o.start(t0); o.stop(t0 + 0.4);
  });
}
function knock(pos) {
  if (!ac || !st.sound || !eye) return;
  var d = Math.hypot(pos[0] - eye[0], pos[1] - eye[1], pos[2] - eye[2]), vol = clamp(1.3 - d / 30, 0, 1) * 0.16;
  if (vol <= 0.01) return;
  var now = ac.currentTime, len = Math.floor(ac.sampleRate * 0.09), b = ac.createBuffer(1, len, ac.sampleRate), dd = b.getChannelData(0);
  for (var i = 0; i < len; i++) dd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6);
  var s = ac.createBufferSource(); s.buffer = b;
  var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700 + Math.random() * 500; bp.Q.value = 2.2;
  var g = ac.createGain(); g.gain.value = vol;
  s.connect(bp); bp.connect(g); g.connect(master); g.connect(verb); s.start(now);
  // and a patter of olives landing on the sheet a moment later
  for (var k = 0; k < 5; k++) {
    var t0 = now + 0.22 + Math.random() * 0.35, o = ac.createBufferSource(); o.buffer = b; o.playbackRate.value = 2.5 + Math.random();
    var hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800; var og = ac.createGain(); og.gain.value = vol * 0.35;
    o.connect(hp); hp.connect(og); og.connect(master); o.start(t0);
  }
}
function windChimes() {
  if (ac && st.sound && !document.hidden) {
    var k = 2 + Math.floor(Math.random() * 3), base = 4 + Math.floor(Math.random() * 3);
    for (var i = 0; i < k; i++) chime(base + Math.floor(Math.random() * 5), 0.16, i * (0.35 + Math.random() * 0.5));
  }
  setTimeout(windChimes, 11000 + Math.random() * 18000);
}
function bird() {
  if (ac && st.sound && !document.hidden && !(lastLook && lastLook.night > 0.4)) {
    var t = ac.currentTime, k = 2 + Math.floor(Math.random() * 4), base = 2600 + Math.random() * 1400;
    for (var i = 0; i < k; i++) {
      var o = ac.createOscillator(), g = ac.createGain(), t0 = t + i * (0.11 + Math.random() * 0.05);
      o.frequency.setValueAtTime(base, t0); o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.3), t0 + 0.07);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.018, t0 + 0.015); g.gain.linearRampToValueAtTime(0, t0 + 0.08);
      o.connect(g); g.connect(master); g.connect(verb); o.start(t0); o.stop(t0 + 0.1);
    }
  }
  var dd = dayX(), dawn = dd > 0.2 && dd < 0.32;
  setTimeout(bird, dawn ? 1500 + Math.random() * 3000 : 7000 + Math.random() * 14000);
}
// an oud now and then: a short phrase in maqam bayati, the half-flat second leaning down to the tonic.
// Plucked from the same string model as the chimes, an octave lower, dark and dry; never more than once a minute or two.
var BAYATI = [293.66, 320.24, 349.23, 392.00, 440.00, 466.16, 523.25, 587.33];
var PHRASES = [[4,3,2,1,0], [0,1,2,1,0], [2,3,4,3,2,1,1,0], [4,5,4,3,2,1,0], [0,2,1,3,2,1,0]];
function oud() {
  if (ac && st.sound && !document.hidden && !tourOn) {
    var ph = PHRASES[Math.floor(Math.random() * PHRASES.length)], t = ac.currentTime + 0.05;
    var out = ac.createGain(); out.gain.value = 0.11; out.connect(master); out.connect(verb);
    var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; lp.Q.value = 0.7; lp.connect(out);
    ph.forEach(function (n, i) {
      var f = BAYATI[n], s = ac.createBufferSource(); s.buffer = karplus(f);
      var g = ac.createGain(); g.gain.setValueAtTime(i === ph.length - 1 ? 0.9 : 0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + (i === ph.length - 1 ? 2.0 : 0.9));
      s.connect(g); g.connect(lp); s.start(t); s.stop(t + 2.1);
      t += (i === ph.length - 1 ? 0 : [0.30, 0.45, 0.30, 0.6][(i + ph.length) % 4] + Math.random() * 0.06);
    });
  }
  setTimeout(oud, 70000 + Math.random() * 80000);
}
// the hoopoe (hudhud) on spring mornings: its soft three-note oop-oop-oop, once or twice
function hoopoe() {
  var d = dayX();
  if (ac && st.sound && !document.hidden && seasonIdx() === 0 && d > 0.22 && d < 0.5) {
    var t = ac.currentTime + 0.05, reps = Math.random() < 0.5 ? 1 : 2, f = 400 + Math.random() * 40;
    for (var r2 = 0; r2 < reps; r2++) for (var k = 0; k < 3; k++) {
      var o = ac.createOscillator(), g = ac.createGain(), t0 = t + r2 * 1.1 + k * 0.2;
      o.type = 'sine'; o.frequency.setValueAtTime(f, t0); o.frequency.linearRampToValueAtTime(f * 0.94, t0 + 0.12);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.05, t0 + 0.035); g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.14);
      o.connect(g); g.connect(master); g.connect(verb); o.start(t0); o.stop(t0 + 0.16);
    }
  }
  setTimeout(hoopoe, 18000 + Math.random() * 30000);
}
// a small greeting: two soft notes when someone waves back
// a wedding: the zaghrouta at the start and the end, and a hand drum under the dabke
var drumming = false, drumBarAt = 0, wedBack = null, wedGoal = null;
function drumHit(t, dum) {
  var o = ac.createOscillator(), g = ac.createGain();
  o.type = dum ? 'sine' : 'triangle';
  o.frequency.setValueAtTime(dum ? 150 : 540, t); o.frequency.exponentialRampToValueAtTime(dum ? 62 : 400, t + (dum ? 0.14 : 0.05));
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(dum ? 0.20 : 0.06, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + (dum ? 0.30 : 0.08));
  o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.34);
}
function drumBar() {
  if (!drumming) return;
  var wait = 2300;
  if (ac && st.sound && !document.hidden) {
    var t0 = Math.max(ac.currentTime + 0.05, drumBarAt);
    [1, 2, 0, 2, 1, 0, 2, 0].forEach(function (h, i) { if (h) drumHit(t0 + i * 0.3, h === 1); });
    drumBarAt = t0 + 2.4; wait = Math.max(200, (drumBarAt - ac.currentTime - 0.25) * 1000);
  }
  setTimeout(drumBar, wait);
}
function drumOn(on) { if (on && !drumming) { drumming = true; drumBarAt = 0; drumBar(); } else if (!on) drumming = false; }
function zaghrouta() {
  if (!ac || !st.sound || document.hidden) return;
  var t = ac.currentTime + 0.05, o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(), lp = ac.createBiquadFilter();
  o.type = 'triangle'; o.frequency.setValueAtTime(1040, t); o.frequency.setValueAtTime(1040, t + 1.25); o.frequency.exponentialRampToValueAtTime(1480, t + 1.55);
  l.type = 'sine'; l.frequency.value = 11; lg.gain.value = 90; l.connect(lg); lg.connect(o.frequency);
  lp.type = 'lowpass'; lp.frequency.value = 2400;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.028, t + 0.08); g.gain.setValueAtTime(0.028, t + 1.4); g.gain.exponentialRampToValueAtTime(0.0008, t + 1.65);
  o.connect(lp); lp.connect(g); g.connect(master); g.connect(verb);
  o.start(t); l.start(t); o.stop(t + 1.7); l.stop(t + 1.7);
}
function weddingEvent(what, a, b, nm) {
  if (what === 'feast') {
    if (LB) toast('<b>Hrisseh for everyone</b>', 'هريسة'); else toast('<b>Roasting the green wheat</b>', 'فريكة');
    if (!tourOn && Math.abs(cam.tx) < 20 && cam.tz > -30 && cam.tz < 20 && cam.r < 90 && Math.abs(wrapA(cam.yaw)) < 0.9) { wedBack = { tx:cam.tx, ty:cam.ty, tz:cam.tz, yaw:cam.yaw, pitch:cam.pitch, r:cam.r }; wedGoal = { tx:-5.5, ty:1.2, tz:7.2, yaw:cam.yaw, pitch:0.26, r:H > W ? 26 : 16 }; flyTo(wedGoal); }
    return;
  }
  if (what === 'start') {
    toast('<b>' + a + ' and ' + b + '</b> are getting married', 'مبروك'); zaghrouta();
    // if the player is looking at the terraces anyway, come down to the dancing; otherwise leave their view alone
    if (!tourOn && Math.abs(cam.tx) < 20 && cam.tz > -30 && cam.tz < 20 && cam.r < 90 && Math.abs(wrapA(cam.yaw)) < 0.9) { wedBack = { tx:cam.tx, ty:cam.ty, tz:cam.tz, yaw:cam.yaw, pitch:cam.pitch, r:cam.r }; wedGoal = { tx:0, ty:1.3, tz:6.6, yaw:cam.yaw, pitch:0.22, r:H > W ? 30 : 19 }; flyTo(wedGoal); }
  }
  else if (what === 'dance') drumOn(true);
  else if (what === 'cheer') { drumOn(false); zaghrouta(); }
  else if (what === 'end') { if (wedBack && wedGoal && !fly && Math.abs(cam.tx - wedGoal.tx) < 0.5 && Math.abs(cam.tz - wedGoal.tz) < 0.5 && Math.abs(cam.r - wedGoal.r) < 1) flyTo(wedBack); wedBack = wedGoal = null; }
  else if (what === 'born') toast('<b>' + a + ' and ' + b + '</b> have a ' + (nm.girl ? 'daughter' : 'son') + ', ' + nm.name, 'مبروك');
}
// frogs at the pool after dark, in the wet half of the year: a few low croaks, far apart
function frogs() {
  var nt = lastLook ? lastLook.night || 0 : 0, si = seasonIdx();
  if (ac && st.sound && !document.hidden && !tourOn && nt > 0.6 && (si === 0 || si === 3)) {
    var t = ac.currentTime + 0.05, n = 2 + Math.floor(Math.random() * 3), f = 190 + Math.random() * 50;
    for (var k = 0; k < n; k++) {
      var o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter(), am = ac.createOscillator(), ag = ac.createGain(), t0 = t + k * (0.34 + Math.random() * 0.1);
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t0); o.frequency.linearRampToValueAtTime(f * 0.86, t0 + 0.16);
      am.type = 'sine'; am.frequency.value = 38; ag.gain.value = 0.012; am.connect(ag); ag.connect(g.gain);
      lp.type = 'lowpass'; lp.frequency.value = 760;
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.016, t0 + 0.03); g.gain.exponentialRampToValueAtTime(0.0006, t0 + 0.2);
      o.connect(lp); lp.connect(g); g.connect(master); g.connect(verb); o.start(t0); am.start(t0); o.stop(t0 + 0.22); am.stop(t0 + 0.22);
    }
  }
  setTimeout(frogs, 7000 + Math.random() * 12000);
}
function greetSound() { if (!ac || !st.sound) return; chime(4, 0.28); chime(6, 0.22, 0.13); }
function audioSeason() {
  var nt = lastLook ? lastLook.night || 0 : 0;
  if (cicada) cicada.gain.value += ((seasonIdx() === 1 ? 0.010 * (1 - nt) : 0) - cicada.gain.value) * 0.02;
  if (cricket) cricket.gain.value += ((seasonIdx() !== 3 ? 0.012 * nt : 0) - cricket.gain.value) * 0.02;
}

// ---------- the tour ----------
var TOUR = {
  zaatar: "The wild herb, before it becomes the spice. It is picked on the hills in spring, dried in the shade, then rubbed with toasted sesame, sumac and salt. Bread, olive oil and za'atar is breakfast in a lot of houses, and grandmothers say it wakes up the mind before school.",
  mint: "Na'na' goes into sweet black tea by the handful, fresh sprigs straight into the glass. Nearly every house keeps some by the door or under the tap, where it catches the spill.",
  khubeiza: "Mallow comes up on its own with the first winter rains, along roads and field edges. The leaves are chopped and cooked down with onion, garlic and olive oil. Its name comes from khubz, bread.",
  babounej: "Chamomile is picked by the bunch in March and April, dried on a cloth in the shade and kept in a jar all year. A cup of babounej is what you get for a cold, a sore stomach or a bad night.",
  wheat: "Hard wheat for bread. Picked while still green, the heads are set alight in a pile so the straw burns and the grain inside stays green: that is freekeh. Ripe grain becomes burghul, and flour for taboun bread.",
  anemone: "Shaqa'iq al-nu'man covers the hills red from late winter into spring. The name is usually traced to al-Nu'man, an old Arab king. Children go out looking for the first ones.",
  maramiya: "Sage grows wild on rocky slopes. A sprig in black tea is the cure for a stomach ache. The story goes that Maryam rested in its shade and wiped her face with its leaves, which is where the name comes from.",
  sabr: "Prickly pear hedges have long marked field edges and the borders of villages. In late summer the fruit is picked at dawn with tongs or a tin can on a stick, then rolled to brush off the spines. Sabr also means patience.",
  fig: "Fig trees grow beside houses and on the ends of terraces and need almost no water once they settle in. In summer the morning starts with figs still cool from the night. Dried figs and fig jam carry them into winter.",
  cyclamen: "Bakhour Maryam, Mary's incense. It roots in the cracks of stone walls and shaded rock and flowers right through the winter. Every plant has its own silver pattern on the leaves.",
  grape: "Vines are trained over a frame in the courtyard for summer shade. The young leaves are picked in spring for waraq dawali, rolled around rice. Hebron is known for its grapes, and for dibs, the dark grape molasses.",
  lemon: "A lemon tree by the house gets used every day: over salads, in hummus, on grilled meat, in lemonade with mint. Salted lemons keep in jars through the year.",
  rumman: "Pomegranates ripen in autumn. The seeds go over salads and the sour molasses goes into dressings and stews. One split open on the table is shared out seed by seed.",
  iris: "A deep purple iris with a very small home: the hills around Faqqua, near Jenin. It flowers in March and April, and people walk up the slopes to see it.",
  orange: "The Shamouti orange was grown in the groves around Jaffa and shipped across the sea in wooden crates with Jaffa printed on the side. Thick skin, almost no seeds, and it keeps well on a long voyage.",
  louz: "The almond is the first tree to flower, white and pink at the cold end of winter. In spring green almonds are sold by the bag and eaten whole with salt, fuzz and all.",
  zaytoun: "The harvest comes in October and November. Families spread sheets under the trees, comb the branches by hand and eat lunch out on the terrace. The very old trees are called rumi, Roman, and some are many hundreds of years old.",
  summaq: "The red berry clusters are picked in late summer, dried and ground. Sumac is the sour red in za'atar and the deep red over musakhan, chicken roasted on taboun bread with onions.",
  kharroub: "Old carob trees give the widest shade on the hill. The pods are soaked and boiled down into dibs kharroub, a dark syrup eaten with tahini. In Ramadan, cold carob juice is sold in the street.",
  nakhleh: "Date palms grow down in the warm Jordan valley around Jericho, below sea level. Dates are eaten fresh in autumn, dried for the winter, and pressed into ma'moul for the feasts."
};
if (LB) {
  TOUR.tabgh = "Tobacco is the crop of the stony hills of the south, where little else pays. The seedlings go out in spring. All summer the family picks before sunrise, threads the leaves on long needles and hangs the strings in the shade to cure.";
  TOUR.kharroub = "Carob gave its name to a whole district south of Beirut, Iqlim al-Kharroub. The pods are boiled down into dibs, a dark molasses eaten with tahini and bread.";
  TOUR.rumman = "Pomegranates are pressed in autumn and the juice is boiled down to dibs rumman, the sour molasses that goes into fattoush and stews. Many yards have a tree by the wall.";
  TOUR.fig = "Figs are split and dried on the roof in August, or cooked down with sesame and aniseed into a jam for the winter. A fig tree by the door is the usual shade for the morning coffee.";
  TOUR.babounej = "Chamomile comes up in every fallow field in spring. It is picked by the bagful and dried for zhourat, the mixed flower tea kept in every kitchen for colds and for guests.";
  TOUR.anemone = "Red anemones cover the hills in February and March, among the olives and along the terrace walls. Their name here, shaqa'iq al-nu'man, is older than anyone can trace.";
  TOUR.cyclamen = "Cyclamen grows out of the cracks in the terrace walls and under the oaks. It is one of the first flowers after the rain, and children bring it home by the handful.";
  TOUR.mint = "Mint grows by the kitchen door, where the washing-up water goes. It is for the tea, for tabbouleh and fattoush, and dried for the winter.";
  TOUR.louz = "Almond blossom marks the end of winter. In March the green almonds are sold from barrows with a twist of salt, still soft enough to eat whole, shell and all.";
  TOUR.maramiya = "Wild sage is picked on the hills in spring, tied in bundles and dried under the eaves. A few leaves go into the tea for a sore stomach, and into the pot through the winter.";
  TOUR.toot = "Mulberry terraces once covered Mount Lebanon, planted to feed silkworms. For most of the nineteenth century silk was the mountain's great trade, reeled in small factories in the villages. The black mulberry is still pressed for a dark summer syrup.";
  TOUR.karaz = "Mountain cherries flower white in April, after the almonds, and ripen in June. Hammana, above Beirut, is known for them and holds a cherry festival every summer.";
  TOUR.tuffah = "Apples are the fruit of the high villages, from Bcharre to the Metn, where the winters are cold enough for them. The orchards are picked in September and October, and the apples keep through the winter.";
  TOUR.arz = "The cedar of Lebanon is on the flag. Only small groves of the old forest are left, the best known at Bcharre, where some trees are thought to be well over a thousand years old. Its wood was carried across the ancient world for temples and ships.";
  TOUR.zaatar = "The wild herb, before it becomes the spice. It is picked on the hills in spring, dried in the shade, then mixed with toasted sesame, sumac and salt. Mornings start at the corner bakery with man'oushe, flatbread baked with za'atar and oil.";
  TOUR.summaq = "The red berry clusters are picked in late summer, dried and ground. Sumac is the sour red in za'atar and over fattoush, the salad of herbs, vegetables and toasted bread.";
  TOUR.wheat = "Wheat grows down in the Bekaa and on any flat ground up here. Ripe grain is boiled and dried into burghul, which goes into tabbouleh and kibbeh. Picked green and roasted, it becomes freekeh.";
  TOUR.zaytoun = "The olive harvest comes in October and November, from the coast up into the hills. Families spread sheets under the trees and comb the branches by hand. The oil of the new year goes onto everything, starting with bread and za'atar.";
  TOUR.sawsan = "The Sofar iris grows wild on only a few slopes of Mount Lebanon, around the village it is named for. Its big pale flowers, veined in dark purple, open in late spring.";
  TOUR.grape = "Vines are trained over a frame by the house for summer shade, and the young leaves are rolled around rice. Down in the Bekaa valley vines have been grown since ancient times, and the grapes become wine, arak and dibs.";
}
var JIDDO_TOUR_LB = "The oldest tree on the hill. In the north of Lebanon, at Bechealeh, a few olives are said to be among the oldest in the world, and they still fruit. This one is not quite that old, but nobody here remembers it young.";
var JIDDO_TOUR = "The oldest tree on the hill, and the first thing on it. Olives this old are called rumi, and some on these hills are more than a thousand years old. Nobody planted it in living memory. Its trunk has split and twisted into several, and it still fruits every other year.";
// places out in the park, each visited right after the terrace plant it belongs with
var PLACES = {
  grove:    { of:'zaytoun', x:0, z:-46, r:32, pitch:0.44, after:'zaytoun', season:2.55, en:'The olive grove', ar:'كرم الزيتون',
    text:"Terraced groves like this one cover the hills from the Galilee down to Hebron. Many trees were planted by grandparents, some by people no one remembers. Families wait for the first autumn rain to wash the dust off before they start picking." },
  citrus:   { of:'orange', x:-46, z:-8, r:28, pitch:0.46, after:'orange', season:3.25, en:'The orange groves', ar:'بيارات البرتقال',
    text:"Citrus needs water, so the groves sit low, near a spring or a well. On the coastal plain around Jaffa they ran for miles, and the smell of the blossom in March carried into town." },
  vineyard: { of:'grape', x:42, z:-9, r:26, pitch:0.46, after:'grape', season:1.55, en:'The vineyard', ar:'الكرم',
    text:"Vines take the warm, stony slopes that are too steep for much else. Older vineyards have a small stone watchtower where the family slept in late summer to guard the grapes and pick them." },
  field:    { x:0, z:19, r:22, pitch:0.52, after:'wheat', season:0.75, en:'The wheat field', ar:'حقل القمح',
    text:"Wheat is sown after the first winter rains and cut at the start of summer. Some of it is picked early, still green, and roasted for freekeh." },
  woods:    { of:'ballut', x:-60, z:-30, r:30, pitch:0.46, season:0.20, en:'Oak and terebinth woods', ar:'البلوط والبطم',
    text:"Kermes oak and Palestine terebinth are the old woodland of these hills. Where cutting and grazing stop, they come back as thick scrub and then as trees. Some very old oaks stand beside shrines and have been left alone for generations." },
  pines:    { of:'sanawbar', x:68, z:-38, r:46, pitch:0.62, season:1.10, en:'Aleppo pines', ar:'الصنوبر الحلبي',
    text:"Aleppo pine takes the driest, poorest limestone. Some of its cones stay shut on the tree for years and only open after heat." },
  garrigue: { x:40, z:-28, r:22, pitch:0.52, season:0.15, en:'The garrigue', ar:'البطّة والقندول',
    text:"This low scrub of thorny burnet, broom, rockrose, sage and thyme grows on thin soil over rock. Thorny burnet was bundled and carried home to fire the taboun oven. In spring the broom turns whole slopes yellow." },
  hives:    { x:19.6, z:14.6, r:7.5, pitch:0.30, season:0.3, en:'The beehives', ar:'خلايا النحل', ty:1.3,
    text:"Bees were kept in long clay pipes, laid on their sides, stacked and plastered over with mud to keep them cool. The bees work the almond and citrus blossom in spring, then thyme and sage. Honey was taken from the back of each pipe, with a little smoke to move the bees forward." },
  qanat:    { x:-9, z:-30, r:26, pitch:0.50, season:1.30, en:'The qanat', ar:'القناة',
    text:"A qanat is a tunnel that brings groundwater out of the hill. The stone rings uphill are access shafts. Water comes out of the dark opening, fills the upper basin, and runs down the main channel to the pool. Small gates turn some of that water onto the terraces." },
  houses:   { x:-33, z:-8, r:24, pitch:0.42, season:0.50, en:'The houses', ar:'البيوت',
    text:"The houses are built of the same limestone as the terrace walls, thick enough to stay cool in August. Bread is baked in the morning in the taboun, a low clay oven in the yard. In the evening people sit out by the door." },
  kites:    { x:7, z:-29, r:24, pitch:0.24, season:1.20, en:'Kites', ar:'طيّارات', ty:5,
    text:"Children make their kites from split reeds, paper and flour paste: six sides and a long tail. On a windy afternoon there can be dozens of them over one village." },
  hawthorn: { of:'zaarour', x:30, z:-42, r:20, pitch:0.40, season:0.35, en:'Hawthorn', ar:'الزعرور',
    text:"Hawthorn flowers white in April on the stoniest slopes. In autumn the small yellow fruit, sharp and floury, is picked on the way home and sold by the cupful at the roadside." },
  maqam:    { x:-44, z:-36, r:18, pitch:0.36, season:0.40, en:'The maqam', ar:'المقام', ty:2,
    text:"A maqam is the small domed tomb of a holy man or woman, kept whitewashed by the village. People of every faith come to light a candle, tie a strip of cloth and ask for something. The trees around it are never cut." },
  wadi:     { x:-49, z:6, r:30, pitch:0.58, season:1.45, en:'The wadi', ar:'الوادي',
    text:"A wadi only runs after winter rain. Oleanders root along it, where water stays underground through the summer. Every part of an oleander is poisonous, and the goats leave it alone." }
};
if (LB) {
  delete PLACES.citrus;
  PLACES.qanat.en = 'The spring'; PLACES.qanat.ar = 'العين';
  PLACES.qanat.text = "A village grows up round its ain. Where the spring ran thin, people dug back into the hill after it, sinking a line of shafts to follow the water. It comes out into a stone basin, and each family has its hours of water for the terraces.";
  PLACES.houses.text = "The houses are sandstone or limestone under red tiles, with three arched windows lighting the main room. Roofs and yards are for drying: figs, burghul, kishk, and in the south long strings of tobacco leaves.";
  PLACES.laurel = { of:'ghar', x:-58, z:8, r:24, pitch:0.50, season:2.30, en:'Bay laurel', ar:'الغار',
    text:"Bay laurel grows wild where the valleys stay damp. The black berries are pressed for an oil that is cooked with olive oil into ghar soap, cut into blocks and left to dry for months." };
  PLACES.loquat = { of:'akkidinya', x:-40, z:-8, r:15, pitch:0.36, season:0.30, en:'The loquat by the door', ar:'الأكّي دنيا', ty:2,
    text:"A loquat is planted close to the house. It flowers in winter, when nothing else does, and gives the first fruit of the year in April, before the cherries." };
  PLACES.tobacco = { of:'tabgh', x:0, z:35, r:20, pitch:0.50, season:1.60, en:'The tobacco field', ar:'حقل التبغ',
    text:"Across the hills of Jabal Amel, in the south, tobacco is what the thin red soil will carry. The work is done by hand and by the whole household, grandparents and children threading leaves in the shade through the hot months." };
  PLACES.hrisseh = { x:SCENE.potAt ? SCENE.potAt[0] : -36, z:SCENE.potAt ? SCENE.potAt[2] : 0, r:13, pitch:0.34, season:3.30, en:'The big pot', ar:'الدست', ty:1,
    text:"On Ashura, in the villages of the south, wheat and meat are stirred in a great pot from before dawn. The hrisseh is carried to every house and offered to anyone on the road." };
  PLACES.grove.text = "Olives grow on the lower slopes, below the apple orchards. In the north, at Bechealeh, a few olive trees are said to be among the oldest in the world, and are still picked.";
  PLACES.orchards = { of:'tuffah', x:-40, z:-12, r:28, pitch:0.46, season:0.25, en:'The orchards', ar:'البساتين',
    text:"In spring the apple and cherry orchards flower one after the other, white and then pink. Orchards here are often walled with stone and watered from a channel off the spring." };
  PLACES.silk = { of:'toot', x:49, z:23, r:22, pitch:0.48, season:1.15, en:'The mulberry terraces', ar:'جلول التوت',
    text:"Whole hillsides were once planted with mulberries for silk. Families raised the silkworms in the house in spring and sold the cocoons to the reeling factories." };
  PLACES.cedars = { of:'arz', x:0, z:-58, r:48, pitch:0.30, season:3.45, en:'The cedars', ar:'الأرز',
    text:"Above the villages the cedar forest begins. A cedar grows slowly and makes its first cones only after many years. Snow lies on these slopes through the winter and feeds the springs below." };
  PLACES.pines.x = 66; PLACES.pines.z = -16; PLACES.pines.of = 'sanawbar'; PLACES.pines.pitch = 0.22; PLACES.pines.r = 34;
  PLACES.pines.en = 'Stone pines'; PLACES.pines.ar = 'الصنوبر';
  PLACES.pines.text = "The umbrella-shaped stone pine is grown for its nuts, snobar, which go into kibbeh, rice and sweets. The cones are knocked down and opened by the fire.";
  PLACES.wadi.en = 'The river'; PLACES.wadi.ar = 'النهر';
  PLACES.wadi.text = "Mountain rivers like the Nahr Ibrahim run all year, fed by springs and snowmelt, cutting deep gorges down to the sea. Oleanders crowd their banks.";
}
var prevYaw = 0, tourStops = [], tourI = 0, tourT = 0, tourPaused = false, fly = null, tourSeason = null, tourBusy = false;
var DWELL = 16;
function tourState() {
  var s = fresh();
  s.owned = SCENE.order.length; s.seasonT = 2.45 * SEASON_LEN; s.coins = 0;
  s.up = { well:10, compost:16, cousins:4, press:8, cart:8, wild:12, hives:13 };
  var o = 1;
  SPECIES.forEach(function (sp, i) { s.seen[sp.id] = true; s.plants[SCENE.order[o++]] = { id:sp.id, g:1, t:0, ready:2, lv:52 + (i % 4) * 10, age:perennial(sp.id) ? 3 + (i % 3) : 0 }; });
  s.plants[SCENE.order[0]].lv = 80;
  return s;
}
// the moment in the year when a plant looks its best: flowering if it flowers, otherwise ripe
function bestSeason(sp) {
  var b = { tabgh:1.5, louz:3.62, anemone:3.9, babounej:0.3, cyclamen:3.2, iris:0.32, maramiya:0.25, mint:1.35, zaatar:0.8, khubeiza:0.1,
            zaytoun:2.62, lemon:3.3, orange:3.35, tuffah:2.05, karaz:0.95, toot:1.15, arz:3.4, sawsan:0.5, fig:1.4, grape:1.6, rumman:2.3, summaq:1.9, kharroub:2.0, nakhleh:2.2, sabr:1.2, wheat:0.75 };
  return b[sp.id] != null ? b[sp.id] : sp.season[0] + 0.5;
}
// a soft fade to cover anything that can't be shown happening (a jump in the year, a rebuild)
function curtain(fn) {
  if (reducedMotion.matches) { fn(); return; }
  var c = $('curtain'); c.classList.add('on'); tourBusy = true;
  setTimeout(function () { fn(); requestAnimationFrame(function () { requestAnimationFrame(function () { c.classList.remove('on'); tourBusy = false; }); }); }, 520);
}
function enterTour() {
  if (graphicsLost || tourOn || tourBusy) return;
  closeSheet();
  curtain(function () {
    save(); realSt = st; tourOn = true;
    tourTimers = { flow:flowT, candle:candleT };
    flowT = candleT = 0;
    drumOn(false); wedBack = wedGoal = null;
    for (var k in gfx) freeGfx(k);
    st = tourState(); st.sound = realSt.sound; refreshSound(); buildAll(); if (life) life.reset(); if (land && land.settle) land.settle();
    document.body.classList.add('touring');
    // the tour is one year on the hill, starting with the olive harvest
    var list = [{ pi:SCENE.order[0], s:2.5 }];
    for (var i = 1; i <= SPECIES.length; i++) { var pl = st.plants[SCENE.order[i]]; list.push({ pi:SCENE.order[i], s:bestSeason(SPECIES_BY_ID[pl.id]) }); }
    for (var key in PLACES) list.push({ place:key, s:PLACES[key].season });
    var key0 = function (x) { return (x.s - 2.48 + 4) % 4; };
    list.sort(function (a, b) { return key0(a) - key0(b); });
    tourStops = list;
    // work out every viewpoint now, under the curtain, so nothing is calculated mid-tour
    prevYaw = 0;
    list.forEach(function (stop) {
      stop.info = stopInfo(stop); prevYaw = stop.info.goal.yaw; stop.menuTitle = stop.info.title;
    });
    tourI = 0; tourT = 0; tourPaused = false;
    showStop(true);
  });
}
function exitTour() {
  if (!tourOn || tourBusy) return;
  $('plaque').classList.remove('on');
  $('plaque').inert = true;
  curtain(function () {
    for (var k in gfx) freeGfx(k);
    st = realSt; realSt = null; tourOn = false; refreshSound(); activeTourInfo = null; tourFrame = null; fly = null; tourSeason = null; tourShadowAt = null;
    buildAll(); if (life) life.reset(); if (land && land.settle) land.settle();
    if (tourTimers) {
      flowT = tourTimers.flow; candleT = tourTimers.candle;
      tourTimers = null;
    }
    var url = new URL(location.href);
    if (url.searchParams.has('tour')) {
      url.searchParams.delete('tour');
      try { history.replaceState(history.state,'',url); } catch (_) {}
    }
    document.body.classList.remove('touring');
    var o = overview(); Object.assign(cam,o,{goal:null,focus:-1,lensX:0,trackGround:false}); shadowDirty = true;
  });
}

// ---- choosing where to stand ----
// everything that could stand between the camera and the subject: terrace plants, park plants, the ground and walls
function blockers(cx, cz, R) {
  var out = [];
  for (var k in gfx) { var g = gfx[k], p = SCENE.plots[k]; if (g && Math.hypot(p.x - cx, p.z - cz) < R) out.push({ x:p.x, z:p.z, y:p.y, h:g.top, r:Math.max(0.3, g.rad * 0.85), pi:+k }); }
  if (land && land.blockers) land.blockers(cx, cz, R).forEach(function (b) { out.push(b); });
  return out;
}
function viewCost(e, t, list, skip) {
  var c = 0, n = 26;
  if (e[1] < SCENE.groundY(e[0], e[2]) + 0.9) c += 40;
  for (var i = 0; i < n; i++) {
    var u = i / n * 0.86, x = mix(e[0], t[0], u), y = mix(e[1], t[1], u), z = mix(e[2], t[2], u);
    if (y < SCENE.groundY(x, z) + 0.12) c += 6;
    for (var j = 0; j < list.length; j++) {
      var b = list[j]; if (b.pi === skip) continue;
      if (y < b.y + b.h * 1.02 && y > b.y - 0.3 && Math.abs(x - b.x) < b.r && Math.abs(z - b.z) < b.r && Math.hypot(x - b.x, z - b.z) < b.r) c += i < 3 ? 6 : 2;
    }
  }
  return c;
}
function eyeOf(t, yaw, pitch, r) { return orbitEye(t,yaw,pitch,r); }
function bestView(t, r, prefYaw, prefPitch, list, skip, spread) {
  var best = null;
  for (var yi = -9; yi <= 9; yi++) for (var pi = 0; pi < 5; pi++) {
    var yaw = prefYaw + yi * spread / 9, pitch = [0.22, 0.32, 0.44, 0.58, 0.74][pi];
    for (var ri = 0; ri < 2; ri++) {
      var rr = r * (ri ? 0.82 : 1), e = eyeOf(t, yaw, pitch, rr), sx = Math.cos(yaw) * rr * 0.3, sz = -Math.sin(yaw) * rr * 0.3;
      // the middle of the picture, its lower edge and both sides all need to be clear
      var vc = viewCost(e, t, list, skip) * 2 + viewCost(e, [t[0], t[1] - rr * 0.28, t[2]], list, skip) + viewCost(e, [t[0] + sx, t[1], t[2] + sz], list, skip) + viewCost(e, [t[0] - sx, t[1], t[2] - sz], list, skip);
      var c = vc * 5 + Math.abs(yi / 9) * 4 + Math.abs(pitch - prefPitch) * 14 + ri * 1.5 + Math.abs(wrapA(yaw - prevYaw)) * 1.2;
      if (!best || c < best.c) best = { c:c, yaw:yaw, pitch:pitch, r:rr };
    }
  }
  return best;
}
function fovH() { return H > W ? 0.86 : 0.70; }
function plantGoal(pi) {
  var p = SCENE.plots[pi], g = gfx[pi], top = g ? g.top : 1.2, rad = g ? g.rad : 0.6;
  var t = [p.x, p.y + top * 0.48, p.z];
  // far enough that the whole plant fits in the clear part of the picture, never inside its leaves
  var size = Math.max(top * 1.1, rad * 2.1, 0.7), fit = size / (2 * Math.tan(fovH() / 2)) / (plaqueSide() ? 0.62 : 0.5);
  var r = clamp(Math.max(fit, rad + 2.2), 3.6, 34);
  var v = bestView(t, r, 0, top < 1.6 ? 0.5 : 0.36, blockers(p.x, p.z, r + 6), pi, 1.25);
  return { tx:t[0], ty:t[1], tz:t[2], yaw:v.yaw, pitch:v.pitch, r:v.r };
}
function placeAt(P) {
  if (!P.of || !land || !land.blockers) return;
  var list = land.blockers(P.x, P.z, 40).filter(function (b) { return b.id === P.of; });
  if (list.length < 3) return;
  list.sort(function (a, b) { return Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z); });
  var n = Math.min(8, list.length), cx = 0, cz = 0;
  for (var i = 0; i < n; i++) { cx += list[i].x; cz += list[i].z; }
  P.x = cx / n; P.z = cz / n;
}
function placeGoal(P) {
  placeAt(P);
  var gy = SCENE.groundY(P.x, P.z), t = [P.x, gy + (P.ty || 2.2), P.z];
  var pref = P.ty ? 0.25 : Math.atan2(P.x, P.z + 6);   // from the far side, looking back across it toward the terraces (the hives: from the front)
  var v = bestView(t, P.r, pref, P.pitch, blockers(P.x, P.z, P.r + 6), -1, 1.4);
  return { tx:t[0], ty:t[1], tz:t[2], yaw:v.yaw, pitch:v.pitch, r:v.r };
}
// fly the camera along a gentle arc, turning the shortest way
function flyTo(goal) {
  cam.goal = null;
  if (reducedMotion.matches) {
    Object.assign(cam,goal);
    fly = null; shadowDirty = true;
    return;
  }
  var from = { tx:cam.tx, ty:cam.ty, tz:cam.tz, yaw:cam.yaw, pitch:cam.pitch, r:cam.r };
  var dist = Math.hypot(goal.tx - from.tx, goal.tz - from.tz), turn = Math.abs(wrapA(goal.yaw - from.yaw));
  fly = { from:from, to:goal, t:0, dur:3.2 + Math.min(1, dist / 70) * 2.2 + turn * 0.5, lift:Math.min(9, dist * 0.12) };
}
function ease(u) { return u * u * u * (u * (u * 6 - 15) + 10); }
function flyStep(dt) {
  if (!fly) return;
  fly.t += dt;
  var u = Math.min(1, fly.t / fly.dur), e = ease(u), f = fly.from, g = fly.to, arc = Math.sin(u * Math.PI);
  cam.tx = mix(f.tx, g.tx, e); cam.tz = mix(f.tz, g.tz, e); cam.ty = mix(f.ty, g.ty, e);
  cam.yaw = f.yaw + wrapA(g.yaw - f.yaw) * ease(Math.min(1, u * 1.1));
  // zoom in log space so close-ups don't rush at the end
  cam.r = Math.exp(mix(Math.log(f.r), Math.log(g.r), e)) + fly.lift * arc;
  cam.pitch = mix(f.pitch, g.pitch, e) + 0.1 * arc * Math.min(1, fly.lift / 6);
  if (u >= 1) { fly = null; shadowDirty = true; }
}
function stopInfo(stop) {
  if (stop.place) { var P = PLACES[stop.place]; return { goal:placeGoal(P), title:P.en, ar:P.ar, latin:'', text:P.text, tier:6, focus:-1, at:[P.x, SCENE.groundY(P.x, P.z) + 2, P.z, 1] }; }
  var pi = stop.pi, pl = st.plants[pi], sp = SPECIES_BY_ID[pl.id], p = SCENE.plots[pi];
  return { goal:plantGoal(pi), title:pl.old ? "Jiddo's olive" : sp.en, ar:pl.old ? 'زيتونة سيدي' : sp.ar, latin:sp.latin, text:pl.old ? (LB ? JIDDO_TOUR_LB : JIDDO_TOUR) : TOUR[sp.id], tier:sp.tier, focus:pi, at:[p.x, p.y + 4, p.z, 0] };
}
var activeTourInfo = null;

function measureTourFrame() {
  if (!tourOn || !activeTourInfo) return;
  var panel = $('plaque');
  var copy = panel.querySelector('p');
  if (copy) {
    if (copy.scrollHeight > copy.clientHeight + 1) copy.tabIndex = 0;
    else copy.removeAttribute('tabindex');
  }
  if (plaqueSide()) {
    var safeLeft = panel.offsetLeft + panel.offsetWidth + 16;
    var centerX = Math.max(W * 0.68, safeLeft + W * 0.15);
    tourFrame = { x:2 * centerX / W - 1, y:0, scale:1 };
    return;
  }

  var goal = activeTourInfo.goal;
  var target = [goal.tx, goal.ty, goal.tz];
  var shotEye = eyeOf(target, goal.yaw, goal.pitch, goal.r);
  shotEye[1] = Math.max(shotEye[1], SCENE.groundY(shotEye[0], shotEye[2]) + 0.7);
  var shotView = ENG.m4LookAt(shotEye, target, [0,1,0]);
  var ground = SCENE.groundY(goal.tx, goal.tz);
  if (activeTourInfo.focus >= 0) ground = SCENE.plots[activeTourInfo.focus].y;
  var point = ENG.m4MulVec(shotView, [goal.tx, ground, goal.tz]);
  var baseOffset = point[2] < -0.3 ? Math.max(0, point[1] / point[2] * H / (2 * Math.tan(fovH() / 2))) : 0;
  var upperOffset = baseOffset * 0.75;
  var margin = Math.min(24, H * 0.04);
  var bottom = Math.max(margin + 4, panel.offsetTop - margin);
  var span = baseOffset + upperOffset;
  var scale = span > 0 ? Math.min(1, (bottom - margin) / span) : 1;
  var preferred = H * (H > W ? 0.29 : 0.35);
  var centerY = clamp(preferred, margin + upperOffset * scale, bottom - baseOffset * scale);
  tourFrame = { x:0, y:1 - 2 * centerY / H, scale:scale };
}

if (window.ResizeObserver) new ResizeObserver(measureTourFrame).observe($('plaque'));
function fillTourStopMenu(menu) {
  var placeholder = new Option('All stops','',true,true);
  placeholder.disabled = true;
  menu.appendChild(placeholder);
  ['Places','Plants'].forEach(function (label,index) {
    var group = document.createElement('optgroup'); group.label = label;
    tourStops.forEach(function (stop,i) {
      if (!!stop.place !== (index===0)) return;
      var name = stop.menuTitle;
      if (i===tourI) name += ' (current stop)';
      group.appendChild(new Option(name,i));
    });
    menu.appendChild(group);
  });
}
function showStop(cut) {
  var stop = tourStops[tourI], I = stop.info || (stop.info = stopInfo(stop));
  cam.focus = I.focus;
  tourShadowAt = I.at;
  // the year: forward a little to this stop's moment, gently, while the camera travels
  var cur = st.seasonT / SEASON_LEN, target = Math.floor(cur / 4) * 4 + stop.s;
  if (target < cur - 0.02) target += 4;
  var jump = cut || reducedMotion.matches || target - cur > 0.75;
  function place() {
    if (jump) { st.seasonT = target * SEASON_LEN; tourSeason = null; var G0 = I.goal; for (var q in G0) cam[q] = G0[q]; fly = null; shadowDirty = true; }
    else { flyTo(I.goal); tourSeason = { from:st.seasonT, to:target * SEASON_LEN, t:0, dur:fly ? fly.dur : 3 }; }
  }
  if (jump && !cut) curtain(place); else place();
  var priorControl = $('plaque').contains(document.activeElement) ? document.activeElement.dataset.t : null;
  var priorMenu = document.activeElement.id === 'tourStops';
  $('plaque').innerHTML = '<div class="pn">' + (tourI + 1) + ' / ' + tourStops.length + '<span class="sn">' + SEASONS[Math.floor(stop.s) % 4].en + '</span><select id="tourStops" aria-label="Jump to a tour stop"></select></div><h3>' + I.title + '<span class="ar">' + I.ar + '</span></h3>' + (I.latin ? '<div class="latin">' + I.latin + '</div>' : '') + '<p>' + I.text + '</p>' +
    '<div class="pc"><button data-t="prev" aria-label="Previous stop">‹</button><button data-t="pause"></button><button data-t="next" aria-label="Next stop">›</button><button data-t="photo" class="picture">Photo</button><button data-t="leave" class="leave" aria-label="Leave the tour">Leave tour</button></div>';
  $('plaque').classList.add('on');
  $('plaque').inert = false;
  fillTourStopMenu($('tourStops'));
  updateTourPauseButton();
  if (priorMenu) $('tourStops').focus({preventScroll:true});
  else if (priorControl) $('plaque').querySelector('[data-t="'+priorControl+'"]').focus({preventScroll:true});
  activeTourInfo = I;
  measureTourFrame();
  chime(I.tier + 2, 0.3);
}
function updateTourPauseButton() {
  var button = $('plaque').querySelector('[data-t=pause]');
  if (!button) return;
  button.textContent = tourPaused ? '▶' : 'Ⅱ';
  button.setAttribute('aria-label',tourPaused ? 'Resume tour' : 'Pause tour');
}
function goStop(d) {
  if (tourBusy) return;
  var n = tourI + d;
  if (n < 0 || n >= tourStops.length) {
    // round the year again: back to the start under the curtain
    tourI = (n + tourStops.length) % tourStops.length; tourT = 0;
    curtain(function () { showStop(true); });
    return;
  }
  tourI = n; tourT = 0;
  if (d < 0 || tourPaused) curtain(function () { showStop(true); }); else showStop();
}
$('plaque').addEventListener('click', function (e) {
  var b = e.target.closest('[data-t]'); if (!b) return;
  var t = b.dataset.t;
  if (t === 'leave') { exitTour(); return; }
  if (t === 'pause') { tourPaused = !tourPaused; updateTourPauseButton(); return; }
  if (t === 'photo') { setPhotoMode(true); return; }
  goStop(t === 'next' ? 1 : -1);
});
$('plaque').addEventListener('change', function (e) {
  if (e.target.id !== 'tourStops' || e.target.value === '') return;
  var stop = Number(e.target.value);
  e.target.selectedIndex = 0;
  if (Number.isInteger(stop) && stop>=0 && stop<tourStops.length && stop!==tourI) goStop(stop-tourI);
});
function tourStep(dt) {
  if (!tourOn) { flyStep(dt); return; }   // a flight outside the tour (down to a wedding and back)
  if (tourPaused || photoMode) return;
  flyStep(dt);
  // the season moves with the camera and arrives with it (on its own clock, in case the player takes the camera)
  if (tourSeason) {
    tourSeason.t += dt;
    var u = ease(Math.min(1, tourSeason.t / tourSeason.dur));
    st.seasonT = mix(tourSeason.from, tourSeason.to, u);
    if (u >= 1) tourSeason = null;
  }
  // while reading: a very slow walk round the subject
  var choosingStop = document.activeElement.id === 'tourStops';
  if (camOwner() === 'free' && !tourBusy && !choosingStop && !reducedMotion.matches) cam.yaw += dt * 0.025;
  if (tourBusy || fly || choosingStop) return;
  tourT += dt;
  if (tourT > DWELL) goStop(1);
}
addEventListener('resize', function () { tourStops.forEach(function (q) { delete q.info; }); measureTourFrame(); });  // the framing depends on the window
// people walking through the shot are left out of it
function inShot(pos) {
  if (!tourOn || !eye) return false;
  var t = [cam.tx, cam.ty, cam.tz], d = [t[0] - eye[0], t[1] - eye[1], t[2] - eye[2]], L2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
  var w = [pos[0] - eye[0], pos[1] + 0.8 - eye[1], pos[2] - eye[2]], u = (w[0] * d[0] + w[1] * d[1] + w[2] * d[2]) / L2;
  if (Math.hypot(pos[0] - t[0], pos[2] - t[2]) < 2.6) return true;      // nobody standing right beside the subject
  if (u < 0 || u > 1) return false;
  return Math.hypot(w[0] - d[0] * u, w[1] - d[1] * u, w[2] - d[2] * u) < 1.6 + u * 1.5;
}

// ---------- loop ----------
function buildAll() { for (var k in st.plants) buildGfx(+k); }
buildAll();
var life = window.LIFE ? window.LIFE({ SCENE:SCENE, st:function () { return st; }, gfx:function (pi) { return gfx[pi]; }, disc:G.disc, spark:G.spark,
  kiteTour:function () { return tourOn && tourStops[tourI] && tourStops[tourI].place === 'kites'; },
  pickBy:function (pi) { var pl = st.plants[pi]; if (pl && pl.ready > 0) { var sp = SPECIES_BY_ID[pl.id]; harvest(pi, true); if (Math.random() < 0.45) chime(sp.tier, 0.18); } },
  bell:function (p) { bell(p); }, knock:function (p) { knock(p); }, shadowDirty:function () { shadowDirty = true; }, hide:function (p) { return inShot(p); }, seasonX:function () { return seasonX(); }, open:function () { return flowersOpen; }, eye:function () { return eye; }, day:function () { return dayX(); }, seen:function (p, r) { return !lastFR || ENG.sphereIn(lastFR, p[0], p[1] + 0.8, p[2], r || 1.7); }, lite:function () { return qual.lv; }, touring:function () { return tourOn; }, wedding:function (what, a, b, nm) { weddingEvent(what, a, b, nm); }, night:function () { return lastLook ? lastLook.night || 0 : 0; } }) : null;
if (life && life.wedNow && /[?&]wed\b/.test(location.search)) life.wedNow();
if (life && life.feastNow && /[?&]feast\b/.test(location.search)) life.feastNow();
var land = window.LAND ? window.LAND({ seasonX:function () { return seasonX(); }, SCENE:SCENE, st:function () { return st; }, lvOf:lvOf, phone:IS_PHONE, shadowDirty:function () { shadowDirty = true; } }) : null;
function applyQuality() {
  var Q = QUALITY[qual.lv];
  resize(); makeShadows();
  if (land && land.setQuality) land.setQuality(Q.park, Q.grass);
  qWin = { t:0, f:0 };
}
function setQuality(lv, byUser) {
  qual.lv = clamp(lv, 0, QUALITY.length - 1); qual.user = !!byUser; qual.auto = !byUser;
  saveQual(); applyQuality();
}
// if it runs slowly for ten seconds at a time, step the picture down, unless the player has chosen a setting themselves
var qWin = { t:0, f:0 };
// the render scale follows how the frames are doing (0.6 to 1), before any whole quality step is taken
var dres = { t:0, n:0, slow:0, ok:0, lastChange:0 };
function watchRes(realDt, now) {
  if (realDt > 5 || document.hidden || tourBusy || (document.hasFocus && !document.hasFocus())) { dres.t = 0; dres.n = 0; return; }
  dres.t += realDt; dres.n++;
  if (dres.t < 2) return;
  var ms = dres.t / dres.n * 1000, want = 1000 / capNow; dres.t = 0; dres.n = 0;
  if (now - dres.lastChange < 2500) return;
  if (ms > want * 1.3 && resScale > 0.6) { resScale = Math.max(0.6, resScale - 0.1); dres.lastChange = now; dres.ok = 0; resize(); }
  else if (ms < want * 1.08 && resScale < 1) { if (++dres.ok >= 3) { resScale = Math.min(1, resScale + 0.05); dres.lastChange = now; dres.ok = 0; resize(); } }
  else dres.ok = 0;
}
function watchFps(realDt) {
  if (qual.user || qual.lv >= QUALITY.length - 1) return;
  if (resScale > 0.65) { qWin = { t:0, f:0 }; return; }   // the render scale goes down first
  // only a long gap means the tab was away; slow frames on a struggling machine still count
  // and only while the game has focus: a browser slows a page right down when another window is in use,
  // which is not the game being slow
  if (realDt > 5 || document.hidden || tourBusy || (document.hasFocus && !document.hasFocus())) { qWin = { t:0, f:0 }; return; }
  qWin.t += realDt; qWin.f++;
  if (qWin.t < 10) return;
  var fps = qWin.f / qWin.t; qWin = { t:0, f:0 };
  // Hidden/unfocused frames were excluded above; sustained foreground overload still needs relief.
  if (fps < capNow * 0.66) {
    setQuality(qual.lv + (fps < 8 ? 2 : 1), false);   // very slow: two steps at once
    toast('Picture set to <b>' + QUALITY[qual.lv].en + '</b> so it runs smoothly. You can change it in the Journal.', QUALITY[qual.lv].ar);
    if (tab === 'journal') refreshSheet();
  }
}
applyQuality();
var last = performance.now(), saveT = 0, sheetT = 0;
// a calm idle game has no need to draw as fast as the screen can: 60 while you are touching it, 30 otherwise,
// 20 once it has been left alone for a while. This is most of what keeps fans and phones quiet.
var lastInput = performance.now(), capNow = 30, frameID = null, resumeSound = false, graphicsLost = false;
var hiddenAt = document.hidden ? Date.now() : null;
['pointerdown','pointermove','wheel','keydown','touchstart'].forEach(function (ev) { addEventListener(ev, function () { lastInput = performance.now(); }, { passive:true }); });
function startFrames() {
  if (!document.hidden && !graphicsLost && frameID === null) frameID = requestAnimationFrame(frame);
}
function stopFrames() {
  if (frameID !== null) cancelAnimationFrame(frameID);
  frameID = null;
}
// Bounded catch-up separates the economy/NPC clock from camera animation.
// Unprocessed active time is part of the save, so a reload cannot discard it.
function stepSimulation(elapsed) {
  if (tourOn && tourPaused) return;
  st.activeDebt = (st.activeDebt || 0) + Math.max(0,elapsed);
  for (var step = 0; step < 20 && st.activeDebt > 0.0000001; step++) {
    var d = Math.min(0.1,st.activeDebt);
    st.activeDebt = Math.max(0,st.activeDebt-d);
    if (timeScale !== 1) { if (timeScale > 0) for (var ts = 1; ts < timeScale; ts++) tick(d); else st.seasonT = Math.max(0,st.seasonT+d*timeScale); }
    if (timeScale !== 0) tick(d);
    if (life) life.update(d,tNow);
    harvestTick(d);
  }
  if (land) land.update();
}
function frame(now) {
  frameID = null;
  if (document.hidden || graphicsLost) return;
  startFrames();
  var idle = now - lastInput;
  capNow = idle < 1500 || fly || cam.goal ? 60 : idle > 15000 && !tourOn ? 20 : 30;
  if (now - last < 1000 / capNow - 3) return;
  var realDt = (now - last) / 1000, dt = Math.min(0.1, realDt); last = now; tNow = now / 1000;
  watchRes(realDt, now); watchFps(realDt);
  var sk = seasonIdx(); if (sk !== sunKey) sunKey = sk;
  stepSimulation(realDt);
  tourStep(dt); audioSeason();
  // regrow at most one plant mesh per frame
  for (var k in st.plants) { var g = gfx[k]; if (!g || g.stage !== stageOf(st.plants[k]) || g.id !== st.plants[k].id || g.ob !== obOf(st.plants[k]) || g.dg !== devGrow) { buildGfx(+k); break; } }
  render(dt); hud();
  sheetT += dt; if (sheetT > 0.3 && tab && tab !== 'journal' && tab !== 'dev') { sheetT = 0; if (!sheetPresses.size && !$('body').contains(document.activeElement)) refreshSheet(); }
  saveT += realDt; if (saveT > 5) { saveT = 0; save(); }
  if (tourOn) { $('plaque').querySelector('.pn') && ($('plaque').querySelector('.pn').style.setProperty('--p', (Math.min(1, tourT / DWELL) * 100) + '%')); }
}
document.addEventListener('visibilitychange', function () {
  if (document.hidden) {
    stopFrames();
    if (hiddenAt === null) { hiddenAt = Date.now(); save(); }
    resumeSound = !!ac && ac.state === 'running';
    if (resumeSound) ac.suspend().catch(function () {});
  } else {
    var began = hiddenAt;
    hiddenAt = null;
    if (began !== null && !tourOn && !graphicsLost && saveIssue !== 'conflict' && applyAway((Date.now()-began)/1000)) {
      shadowDirty = true; save();
    }
    last = performance.now();
    if (resumeSound && ac && !graphicsLost) ac.resume().catch(function () {});
    resumeSound = false;
    startFrames();
  }
});
addEventListener('pagehide', function () { if (hiddenAt === null) save(); });
canvas.addEventListener('webglcontextlost', function (event) {
  event.preventDefault();
  if (graphicsLost) return;
  graphicsLost = true; stopFrames();
  if (photoMode) setPhotoMode(false);
  if (ac && ac.state === 'running') ac.suspend().catch(function () {});
  var saved = saveGarden(realSt || st,tourOn ? null : hiddenAt);
  $('recoveryText').textContent = saved ? 'Your garden was saved. Reload to return.' :
    'Show a save code and copy it before reloading to keep this garden.';
  $('recoveryReload').textContent = saved ? 'Reload garden' : 'Reload anyway';
  $('ui').inert = true; $('title').inert = true;
  $('graphicsRecovery').hidden = false;
  $(saved ? 'recoveryReload' : 'recoveryShow').focus();
});
$('recoveryShow').onclick = function () {
  var field = $('recoveryCode');
  field.hidden = false; field.value = saveCode(true); field.focus(); field.select();
};
$('recoveryReload').onclick = function () {
  var url = new URL(location.href);
  url.searchParams.delete('tour');
  location.replace(url.href);
};

// a tour asked for from the other hillside's entry screen starts straight away
if (/[?&]tour=1\b/.test(location.search)) { dismissTitle(); setTimeout(function () { enterTour(); }, 400); }
startFrames();
window.__z = { day:function(v){ devDay = v; shadowDirty = true; }, gfx:function(){ return gfx; }, land:function(){ return land; }, tour:enterTour, untour:exitTour, tend:tend, life:function(){ return life; }, dev:devAct, focus:focusPlot, home:goHome, st:function(){ return st; }, tick:tick, harvest:harvest, value:value, SCENE:SCENE, cam:cam, set:function(s){ st = s; for (var k in gfx) freeGfx(k); buildAll(); } };
})();

