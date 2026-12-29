
// Bahr Ghazza: the Palestine Aquarium. Everything met in the sea comes to live here, in six tanks along a
// stone gallery, each with its plaque. Facts come from research/marine-life-and-plants.md; Arabic names
// marked (check) in PLAN.md are common Levantine or standard names not yet confirmed for Gaza.
(function () {
'use strict';
var E = ENG, M = E.math, clamp = M.clamp, mix = M.mix;
var AQ = window.AQUARIUM = {};

AQ.TANKS = [
  { id:'harbour', en:'The harbour', ar:'الميناء', side:-1, z:8, water:[0.10, 0.36, 0.40] },
  { id:'reef', en:'The kurkar reef', ar:'الصخر البحري', side:-1, z:24, water:[0.08, 0.30, 0.36], note:'Gaza’s coast is built on kurkar, a sandstone made of old dunes.' },
  { id:'meadow', en:'The seagrass', ar:'المرج البحري', side:-1, z:40, water:[0.10, 0.34, 0.30] },
  { id:'open', en:'The open sea', ar:'عرض البحر', side:1, z:8, water:[0.04, 0.18, 0.32] },
  { id:'jelly', en:'Jellyfish', ar:'قناديل البحر', side:1, z:24, water:[0.03, 0.08, 0.20] },
  { id:'new', en:'Newcomers from the Red Sea', ar:'القادمون من البحر الأحمر', side:1, z:40, water:[0.06, 0.26, 0.34], note:'Since the Suez Canal opened, Red Sea species have spread up this coast.' }
];
// type: fish (a school from sea.js), crit (creatures.js), plant (seabed.js); n: how many live in the tank
AQ.LIFE = [
  { id:'sardine', type:'fish', tank:'harbour', n:40, en:'Sardine', ar:'سردين', sci:'Sardina pilchardus', fact:'Sardines were once about six in every ten fish landed in Gaza. They come in two seasons: April to June, and September to November.' },
  { id:'bouri', type:'fish', tank:'harbour', n:8, en:'Grey mullet', ar:'بوري', sci:'Mugil cephalus', fact:'Bouri is sold fresh at the fish market by Gaza’s harbour.' },
  { id:'ajaj', type:'fish', tank:'harbour', n:7, en:'Gilthead sea bream', ar:'دنيس', sci:'Sparus aurata', fact:'Since 2009 most of Gaza’s sea bream has come from fish farms near the shore.' },
  { id:'lokos', type:'fish', tank:'reef', n:3, en:'White grouper', ar:'لقز', sci:'Epinephelus aeneus', fact:'Recorded off Gaza among the larger fish of the coast. It keeps close to rocks.' },
  { id:'sultan', type:'fish', tank:'reef', n:9, en:'Red mullet', ar:'سلطان إبراهيم', sci:'Mullus barbatus', fact:'In Palestine it is called sultan ibrahim. Its chin barbels feel through the sand for food.' },
  { id:'chromis', type:'fish', tank:'reef', n:14, en:'Mediterranean chromis', ar:'كروميس', sci:'Chromis chromis', fact:'The only damselfish native to the Mediterranean. Small schools hang over the rocks near the bottom.' },
  { id:'octopus', type:'crit', tank:'reef', n:1, en:'Common octopus', ar:'أخطبوط', sci:'Octopus vulgaris', fact:'The octopus most often found on this coast. It keeps to a den in the rock.' },
  { id:'urchin', type:'plant', tank:'reef', n:30, en:'Sea urchin', ar:'قنفذ البحر', sci:'Echinoidea', fact:'Urchins wedge into the cracks of the rock and graze the algae on it.' },
  { id:'padina', type:'plant', tank:'reef', n:24, en:'Peacock’s tail', ar:'طحلب بادينا', sci:'Padina pavonica', fact:'A brown seaweed collected on Gaza’s shore. Its little fans are banded with lime.' },
  { id:'ulva', type:'plant', tank:'reef', n:16, en:'Sea lettuce', ar:'خس البحر', sci:'Ulva lactuca', fact:'Grows on rocks under the water at Gaza City and Khan Younis.' },
  { id:'green', type:'crit', tank:'meadow', n:1, scale:1.3, en:'Green turtle', ar:'السلحفاة الخضراء', sci:'Chelonia mydas', fact:'Green turtles graze on seagrass. Some found off Gaza had shells about a metre long.' },
  { id:'loggerhead', type:'crit', tank:'meadow', n:1, scale:1.3, en:'Loggerhead turtle', ar:'السلحفاة ضخمة الرأس', sci:'Caretta caretta', fact:'The turtle most often met along Gaza’s coast.' },
  { id:'guitarfish', type:'crit', tank:'meadow', n:2, en:'Common guitarfish', ar:'سمكة القيثارة', sci:'Rhinobatos rhinobatos', fact:'Half shark, half ray to look at. Those recorded off Gaza are mostly 50 to 70 cm long.' },
  { id:'stingray', type:'crit', tank:'meadow', n:1, en:'Round fantail stingray', ar:'اللخمة', sci:'Taeniura grabata', fact:'Recorded off Gaza. It rests flat on the sand, often half buried.' },
  { id:'cuttle', type:'crit', tank:'meadow', n:2, en:'Common cuttlefish', ar:'حبّار', sci:'Sepia officinalis', fact:'Cuttlebones wash up on this coast in large numbers.' },
  { id:'cymo', type:'plant', tank:'meadow', n:90, en:'Little Neptune grass', ar:'عشب البحر', sci:'Cymodocea nodosa', fact:'A native seagrass of ribbon leaves. Along this coast it has been giving way to a Red Sea cousin.' },
  { id:'askumri', type:'fish', tank:'open', n:10, en:'Mackerel', ar:'إسقمري', sci:'Scomber', fact:'Mackerel travel in fast schools in open water, with wavy dark bars along the back.' },
  { id:'balamida', type:'fish', tank:'open', n:4, en:'Little tunny', ar:'بلاميدا', sci:'Euthynnus alletteratus', fact:'A fast fish of open water, landed by Gaza’s fishermen.' },
  { id:'devilray', type:'crit', tank:'open', n:1, scale:0.55, en:'Giant devil ray', ar:'شيطان البحر', sci:'Mobula mobular', fact:'In February 2013 about 500 passed close to Gaza’s coast in a single run.' },
  { id:'sunfish', type:'crit', tank:'open', n:1, scale:0.7, en:'Ocean sunfish', ar:'سمكة الشمس', sci:'Mola mola', fact:'About twenty have been recorded off Gaza. The largest, in December 2006, weighed over 2,000 kg.' },
  { id:'dolphin', type:'crit', tank:'open', n:0, en:'Bottlenose dolphin', ar:'الدلفين قاروري الأنف', sci:'Tursiops truncatus', fact:'The dolphin most often recorded along Gaza’s coast. Dolphins live free; they are met at sea.' },
  { id:'jelly', type:'crit', tank:'jelly', n:7, scale:1.2, en:'Nomad jellyfish', ar:'قنديل البحر الرحّال', sci:'Rhopilema nomadica', fact:'It came from the Red Sea. Its summer swarms now reach the whole Levant coast.' },
  { id:'toadfish', type:'crit', tank:'new', n:3, en:'Silver-cheeked toadfish', ar:'السمكة المنتفخة', sci:'Lagocephalus sceleratus', fact:'First recorded off Gaza in 2006. It is poisonous to eat, and its sale was banned in Gaza’s markets.' },
  { id:'siganus', type:'fish', tank:'new', n:8, en:'Marbled spinefoot', ar:'سيجان', sci:'Siganus rivulatus', fact:'A rabbitfish from the Red Sea, now one of the commonest grazers on the rocks of this coast.' },
  { id:'crab', type:'crit', tank:'new', n:3, en:'Blue swimming crab', ar:'السلطعون الأزرق', sci:'Portunus segnis', fact:'One of the first animals to come through the Suez Canal. It was recorded at Port Said in 1898.' },
  { id:'halo', type:'plant', tank:'new', n:120, en:'Halophila seagrass', ar:'عشب هالوفيلا', sci:'Halophila stipulacea', fact:'A small Red Sea seagrass. In 2015 it was recorded on this coast, near Gaza, for the first time.' }
];
AQ.byId = {}; AQ.LIFE.forEach(function (l) { AQ.byId[l.id] = l; });

// ---------- who has been met ----------
// DISCOVERY BOOK BEGIN
// A sighting is permanent membership, not a balance. Distinct IDs must never share
// a write. The v1 collections are import-only; v2 has one small value per real ID.
function discoveryBook(host, name, catalogue, valid) {
  var oldKey = 'bahr.' + name + '.v1', prefix = 'bahr.' + name + '.v2.';
  var seen = Object.create(null), allowed = Object.create(null), pending = Object.create(null);
  var ids = catalogue.map(function (row) { allowed[row.id] = true; return row.id; });
  var changed = null;
  function count() { return Object.keys(pending).length; }
  function write(id, value) {
    try {
      var disk = host.localStorage, raw = disk.getItem(prefix + id);
      if (raw !== null) {
        var prior = JSON.parse(raw);
        if (!valid(prior)) return false; // preserve malformed/foreign data, don't overwrite
        seen[id] = prior;
      } else disk.setItem(prefix + id, String(value));
      delete pending[id];
      return true;
    } catch (e) { return false; }
  }
  function add(id, value) {
    if (!allowed[id] || seen[id] || !valid(value)) return false;
    seen[id] = value;
    pending[id] = value;
    write(id, value);
    if (changed) changed();
    return true;
  }
  function sync(only) {
    var before = count(), differs = false, legacy = null, disk;
    try { disk = host.localStorage; if (!disk) return; } catch (e) { return; }
    if (!only) {
      try { legacy = JSON.parse(disk.getItem(oldKey)); } catch (e) {}
      if (!legacy || typeof legacy !== 'object' || Array.isArray(legacy)) legacy = null;
    }
    (only ? [only] : ids).forEach(function (id) {
      var prev = seen[id], raw, value;
      try { raw = disk.getItem(prefix + id); } catch (e) { return; }
      if (raw !== null) {
        try { value = JSON.parse(raw); } catch (e) { value = null; }
      }
      if (valid(value)) {
        seen[id] = value;
        delete pending[id];
      } else if (pending[id]) {
        if (!only && raw === null) write(id, pending[id]);
      } else if (legacy && valid(legacy[id])) {
        seen[id] = legacy[id];
        // v1 is already durable. A failed backfill must not hide a valid sighting.
        if (raw === null) write(id, seen[id]);
      }
      if (prev !== seen[id]) differs = true;
    });
    if (changed && (differs || before !== count())) changed();
  }
  function refresh() { sync(null); }
  if (host.addEventListener) {
    host.addEventListener('storage', function (event) {
      var k = event.key;
      if (k !== null && k !== oldKey && (typeof k !== 'string' || k.indexOf(prefix) !== 0)) return;
      try { if (event.storageArea !== host.localStorage) return; } catch (e) { return; }
      if (k === null) {
        // A deliberate site-data clear must not be undone by a pending retry.
        ids.forEach(function (id) { delete seen[id]; delete pending[id]; });
        refresh(); if (changed) changed(); return;
      }
      if (k === oldKey) { refresh(); return; }
      var id = k.slice(prefix.length);
      if (allowed[id]) sync(id);
    });
    host.addEventListener('pageshow', function (event) { if (event.persisted) refresh(); });
    host.addEventListener('focus', refresh);
    host.addEventListener('pagehide', function () { if (count()) refresh(); });
    var doc = host.document;
    if (doc && doc.addEventListener) doc.addEventListener('visibilitychange', function () {
      if (!doc.hidden || count()) refresh();
    });
  }
  refresh();
  return { seen:seen, add:add, retry:refresh, pending:count, listen:function (fn) { changed = fn; } };
}
// DISCOVERY BOOK END
var encounters = AQ.encounters = discoveryBook(window, 'met', AQ.LIFE, function (t) { return Number.isFinite(t) && t > 0; });
var met = AQ.met = encounters.seen;
AQ.findBook = function (list) { return discoveryBook(window, 'finds', list, function (n) { return n === 1; }); };
AQ.meet = function (id) { return !met[id] && encounters.add(id, Date.now()); };
AQ.count = function () { var n = 0; AQ.LIFE.forEach(function (l) { if (met[l.id]) n++; }); return n; };

// ---------- the hall ----------
var HW = 7, TX0 = 7.4, TX1 = 13.4, TY0 = 0.55, TY1 = 6.0, TL = 12, CEIL = 7.4, Z0 = -6, Z1 = 50;
AQ.build = function () {
  var stone = new E.MeshBuilder(), floor = new E.MeshBuilder(), sand = new E.MeshBuilder(), back = {}, surf = {}, rocks = new E.MeshBuilder(), frame = new E.MeshBuilder();
  var box = E.addRotBox;
  // floor tiles and the ceiling
  box(floor, 0, -0.1, (Z0 + Z1) / 2, HW * 2, 0.2, Z1 - Z0, 0);
  box(stone, 0, CEIL + 0.2, (Z0 + Z1) / 2, HW * 2 + 1, 0.4, Z1 - Z0, 0);
  // end walls
  box(stone, 0, CEIL / 2, Z0, HW * 2, CEIL, 0.6, 0); box(stone, 0, CEIL / 2, Z1, HW * 2, CEIL, 0.6, 0);
  // the side walls: piers between the tanks, a sill under each window, a lintel above
  [-1, 1].forEach(function (s) {
    for (var z = Z0; z < Z1; z += 0.5) {
      var inTank = AQ.TANKS.some(function (t) { return t.side === s && Math.abs(z + 0.25 - t.z) < TL / 2; });
      if (!inTank) box(stone, s * (HW + 0.2), CEIL / 2, z + 0.25, 0.8, CEIL, 0.5, 0);
    }
    AQ.TANKS.filter(function (t) { return t.side === s; }).forEach(function (t) {
      box(stone, s * (HW + 0.2), TY0 / 2, t.z, 0.8, TY0, TL, 0);
      box(stone, s * (HW + 0.2), (TY1 + CEIL) / 2, t.z, 0.8, CEIL - TY1, TL, 0);
      // ribs across the ceiling at the piers
      box(stone, 0, CEIL - 0.25, t.z - TL / 2 - 1, HW * 2, 0.5, 0.7, 0);
      // the window frame: a thin dark bronze edge
      box(frame, s * (HW - 0.18), TY0 + 0.05, t.z, 0.12, 0.10, TL, 0); box(frame, s * (HW - 0.18), TY1 - 0.05, t.z, 0.12, 0.10, TL, 0);
      box(frame, s * (HW - 0.18), (TY0 + TY1) / 2, t.z - TL / 2 + 0.05, 0.12, TY1 - TY0, 0.10, 0); box(frame, s * (HW - 0.18), (TY0 + TY1) / 2, t.z + TL / 2 - 0.05, 0.12, TY1 - TY0, 0.10, 0);
      // the tank: sand floor, back and sides that glow with the water's colour
      var xm = s * (TX0 + TX1) / 2;
      var sb = new E.MeshBuilder(), N = 14;
      for (var i = 0; i <= N; i++) for (var j = 0; j <= N; j++) {
        var x = s * mix(TX0, TX1, i / N), zz = t.z + (j / N - 0.5) * TL, y = TY0 + 0.15 + Math.sin(i * 0.9 + j * 0.5 + t.z) * 0.06 + (i / N) * 0.35;
        sb.add([x, y, zz], [i / N, j / N]);
      }
      for (i = 0; i < N; i++) for (j = 0; j < N; j++) { var a = i * (N + 1) + j; sb.quad(a, a + 1, a + N + 2, a + N + 1); }
      E.appendMesh(sand, sb.finish());
      var bk = new E.MeshBuilder();
      box(bk, s * (TX1 + 0.1), (TY0 + TY1 + 1) / 2, t.z, 0.2, TY1 - TY0 + 1, TL, 0);
      box(bk, xm, (TY0 + TY1 + 1) / 2, t.z - TL / 2 - 0.1, TX1 - TX0, TY1 - TY0 + 1, 0.2, 0);
      box(bk, xm, (TY0 + TY1 + 1) / 2, t.z + TL / 2 + 0.1, TX1 - TX0, TY1 - TY0 + 1, 0.2, 0);
      back[t.id] = bk.finish();
      var sf = new E.MeshBuilder(); box(sf, xm, TY1 + 0.35, t.z, TX1 - TX0, 0.05, TL, 0); surf[t.id] = sf.finish();
      if (t.id === 'reef') { var r = M.rng(5); for (var q = 0; q < 6; q++) SEABED.rock(rocks, s * mix(TX0 + 1.5, TX1 - 0.6, r()), TY0 + 0.2, t.z + (r() - 0.5) * (TL - 3), 0.9 + r() * 0.9, 0.5 + r() * 0.8, 0.8 + r() * 0.8, r() * 40); }
      if (t.id === 'new') { var r2 = M.rng(8); for (q = 0; q < 2; q++) SEABED.rock(rocks, s * mix(TX0 + 2, TX1 - 1, r2()), TY0 + 0.2, t.z + (r2() - 0.5) * 6, 0.9, 0.5, 0.8, r2() * 40); }
    });
  });
  return { stone:stone.finish(), floor:floor.finish(), sand:sand.finish(), back:back, surf:surf, rocks:rocks.finish(), frame:frame.finish() };
};

// where each tank's animals and plants are this moment
function tankOf(id) { for (var i = 0; i < AQ.TANKS.length; i++) if (AQ.TANKS[i].id === id) return AQ.TANKS[i]; }
AQ.layout = function (t, groundYAt) {
  var fish = {}, crit = [], plants = {};
  AQ.LIFE.forEach(function (l, li) {
    if (!met[l.id] || !l.n) return;
    var T = tankOf(l.tank), s = T.side, cx = s * (TX0 + TX1) / 2;
    if (l.type === 'fish') {
      var sp = SEA.byId[l.id], arr = fish[l.id] = [], L = sp.len * 1.6;
      for (var i = 0; i < l.n; i++) {
        var ph = i * 2.399 + li, sp2 = 0.25 + (i % 5) * 0.03, a = t * sp2 + ph, rr = 1.2 + (i * 0.37 % 1) * 1.4;
        var x = cx + Math.cos(a) * rr * 0.9, z = T.z + Math.sin(a) * (TL / 2 - 1.2) * (0.5 + (i * 0.61 % 1) * 0.5), y = mix(TY0 + 0.9, TY1 - 0.8, (i * 0.43 + li * 0.17) % 1) + Math.sin(t * 0.5 + ph) * 0.3;
        if (l.id === 'sultan') y = TY0 + 0.75 + (i % 3) * 0.12;
        if (l.id === 'lokos') { a = t * 0.08 + ph; x = cx + Math.cos(a) * 1.4; z = T.z + Math.sin(a) * 3.5; y = TY0 + 1.0; }
        var hx = -Math.sin(a) * rr * 0.9, hz = Math.cos(a) * (TL / 2 - 1.2), yaw = Math.atan2(hx, hz);
        arr.push(x, y, z, L, yaw, (li * 50 + i) % 997, 0.92 + 0.16 * Math.sin(ph * 3), 0);
      }
    } else if (l.type === 'crit') {
      for (var c = 0; c < l.n; c++) {
        var ph2 = c * 2.1 + li, a2 = t * (l.id === 'jelly' ? 0.04 : 0.12) + ph2, x2 = cx + Math.cos(a2) * 1.4, z2 = T.z + Math.sin(a2) * (TL / 2 - 2.5);
        var y2 = mix(TY0 + 1.2, TY1 - 1.2, (c * 0.37 + 0.3) % 1) + Math.sin(t * 0.3 + ph2) * 0.3;
        if (l.id === 'green' || l.id === 'loggerhead') y2 = TY0 + 1.9 + c * 0.9 + Math.sin(t * 0.3 + ph2) * 0.4;
        if (l.id === 'stingray' || l.id === 'guitarfish') y2 = TY0 + 0.42;
        if (l.id === 'octopus' || l.id === 'crab') { y2 = TY0 + 0.3; x2 = cx + (c - 1) * 1.2; z2 = T.z + (l.id === 'crab' ? Math.sin(t * 0.3 + c * 2.0) * 2.5 : 1.5); }
        if (l.id === 'cuttle') y2 = TY0 + 1.0 + c * 0.5;
        if (l.id === 'jelly') { x2 = cx + ((c * 0.71) % 1 - 0.5) * 3.6; z2 = T.z + ((c * 0.37) % 1 - 0.5) * 9; y2 = TY0 + 3.1 + Math.sin(t * 0.25 + ph2) * 1.0; }
        crit.push({ k:l.id, x:x2, y:y2, z:z2, yaw:Math.atan2(-Math.sin(a2), Math.cos(a2)), scale:l.scale || 1, seed:ph2 });
      }
    } else {
      var p = plants[l.id] = [], r = M.rng(li + 11);
      for (var k = 0; k < l.n; k++) {
        var px = s * mix(TX0 + 0.8, TX1 - 0.3, r()), pz = T.z + (r() - 0.5) * (TL - 1);
        var py = TY0 + 0.15 + (Math.abs(px) - TX0) / (TX1 - TX0) * 0.35;
        p.push(px, py, pz, (l.id === 'cymo' ? 0.95 : l.id === 'halo' ? 1.4 : 2.0) * (0.8 + r() * 0.5), r() * 6.28, k % 997, 0.85 + r() * 0.3, 0);
      }
    }
  });
  return { fish:fish, crit:crit, plants:plants };
};
AQ.HALL = { HW:HW, TX0:TX0, TX1:TX1, TY0:TY0, TY1:TY1, TL:TL, CEIL:CEIL, Z0:Z0, Z1:Z1 };
AQ.tankOf = tankOf;
})();

