
// Bahr Ghazza: the layers of the coast. Anthedon's ruins north of the port, Roman columns on the seabed, the buoy
// line far out, and plaques at each stop. Every plaque line comes from research/fishing-culture-and-history.md.
// North is +x here (the sea is west, -z).
(function () {
'use strict';
var E = ENG, M = E.math, mix = M.mix;
var T = window.TOUR = {};

var shoreZ = HISTORIC_PORT.beach;
function cyl(b, a, c, r, sides, uvU) { // a column from point a to point c
  var d = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]), f = d.map(function (v) { return v / L; });
  var up = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], s = M.norm(M.cross(f, up)), u = M.cross(s, f), ids = [];
  for (var k = 0; k <= 1; k++) { var ring = [], p = k ? c : a;
    for (var i = 0; i <= sides; i++) { var t = i / sides * 6.283, ct = Math.cos(t), st = Math.sin(t), fl = 1 + 0.04 * Math.cos(t * 10);
      ring.push(b.add([p[0] + (s[0] * ct + u[0] * st) * r * fl, p[1] + (s[1] * ct + u[1] * st) * r * fl, p[2] + (s[2] * ct + u[2] * st) * r * fl], [uvU + i / sides * 0.999, k])); }
    ids.push(ring); }
  for (var j = 0; j < sides; j++) b.quad(ids[0][j], ids[0][j + 1], ids[1][j + 1], ids[1][j]);
  var ca = b.add(a, [uvU, 0]), cc = b.add(c, [uvU, 1]);
  for (j = 0; j < sides; j++) { b.tri(ca, ids[0][j + 1], ids[0][j]); b.tri(cc, ids[1][j], ids[1][j + 1]); }
}

T.build = function () {
  var r = M.rng(1994), ruins = new E.MeshBuilder(), cols = new E.MeshBuilder(), mosaic = new E.MeshBuilder(), sea = new E.MeshBuilder(), buoys = new E.MeshBuilder(), posts = new E.MeshBuilder();
  // ---- Anthedon, on the shore north of the port: low walls of rooms, column drums, a mosaic floor ----
  var AX = 1120, AZ = shoreZ(AX) + 25, gy = function (x, z) { return HARBOUR.groundY(x, z); };
  T.anthedon = [AX, gy(AX, AZ), AZ];
  for (var room = 0; room < 7; room++) {
    var rx = AX + (room % 4) * 11 - 16 + (r() - 0.5) * 3, rz = AZ + Math.floor(room / 4) * 12 - 4 + (r() - 0.5) * 3, w = 7 + r() * 4, d = 6 + r() * 4;
    [[0, -d / 2, w, 0], [0, d / 2, w, 0], [-w / 2, 0, d, 1], [w / 2, 0, d, 1]].forEach(function (wl) {
      var n = Math.round(wl[2] / 0.9);
      for (var i = 0; i < n; i++) { if (r() < 0.18) continue;
        var t = (i + 0.5) / n - 0.5, x = rx + (wl[3] ? wl[0] : t * wl[2]), z = rz + (wl[3] ? t * wl[2] : wl[1]);
        var h = 0.3 + r() * (r() < 0.25 ? 1.8 : 0.9), g = gy(x, z);
        for (var c = 0; c < h; c += 0.42) E.addRotBox(ruins, x + (r() - 0.5) * 0.08, g + c + 0.2, z + (r() - 0.5) * 0.08, wl[3] ? 0.7 : 0.88, 0.40, wl[3] ? 0.88 : 0.7, (r() - 0.5) * 0.12, i + room * 9);
      }
    });
  }
  // a colonnade: some drums still standing, others fallen in the sand
  for (var ci = 0; ci < 9; ci++) {
    var cx = AX - 14 + ci * 4.2, cz = AZ + 18, g0 = gy(cx, cz);
    if (r() < 0.55) { var ch = 0.8 + r() * 3.2; cyl(cols, [cx, g0 - 0.2, cz], [cx, g0 + ch, cz], 0.38, 12, ci); E.addRotBox(ruins, cx, g0 + 0.05, cz, 1.1, 0.3, 1.1, 0, ci); }
    else { var a = r() * 6.283, L = 1.6 + r() * 2; cyl(cols, [cx, g0 + 0.25, cz], [cx + Math.cos(a) * L, g0 + 0.3, cz + Math.sin(a) * L], 0.36, 12, ci); }
  }
  // the mosaic floor, uncovered in one room
  var MX = AX + 6, MZ = AZ + 2, mg = gy(MX, MZ) + 0.06, m0 = mosaic.add([MX - 3.2, mg, MZ - 2.4], [0, 0]), m1 = mosaic.add([MX + 3.2, mg, MZ - 2.4], [1, 0]), m2 = mosaic.add([MX + 3.2, mg, MZ + 2.4], [1, 1]), m3 = mosaic.add([MX - 3.2, mg, MZ + 2.4], [0, 1]);
  mosaic.quad(m0, m3, m2, m1);
  T.mosaic = [MX, mg, MZ];
  // ---- Roman columns on the seabed off the shore (eight washed up in the 2011 storm) ----
  var SX = 160, SZ = -95; for (var zz = -60; zz > -400; zz -= 4) if (gy(SX, zz) < -3.8 && HARBOUR.armDist(SX, zz) > 25) { SZ = zz; break; }
  for (var k = 0; k < 8; k++) {
    var x0 = SX + (r() - 0.5) * 22, z0 = SZ + (r() - 0.5) * 18, an = r() * 6.283, Lc = 2.4 + r() * 2.2, g1 = gy(x0, z0);
    cyl(sea, [x0, g1 + 0.25, z0], [x0 + Math.cos(an) * Lc, gy(x0 + Math.cos(an) * Lc, z0 + Math.sin(an) * Lc) + 0.25, z0 + Math.sin(an) * Lc], 0.34, 12, k);
  }
  T.columns = [SX, gy(SX, SZ), SZ];
  // ---- the buoy line, far out: quiet, small, red and white ----
  T.buoys = [];
  for (var bx = -520; bx <= 520; bx += 65) { T.buoys.push([bx, -760 - Math.abs(bx) * 0.05]); }
  E.appendMesh(buoys, E.createOrb([0, 0.3, 0], 0.8, 0.9)); E.addRotBox(buoys, 0, 1.1, 0, 0.12, 1.4, 0.12, 0, 1);
  // ---- plaque posts: a short stone post with a slanted board ----
  E.addRotBox(posts, 0, 0.55, 0, 0.22, 1.1, 0.22, 0, 0); E.addRotBox(posts, 0, 1.15, 0.05, 0.9, 0.08, 0.6, 0, 1);
  // the Palestine Aquarium on the harbour square: a long pale hall, a band of sea-blue tiles, tall windows, a shallow dome
  var aqh = new E.MeshBuilder(), aqb = new E.MeshBuilder(), aqw = new E.MeshBuilder(), HX = 390, HZ = 287, HY = gy(HX, HZ);
  E.addRotBox(aqh, HX, HY + 3.6, HZ, 26, 7.2, 11, 0, 3);
  E.addRotBox(aqh, HX, HY + 0.25, HZ - 7.5, 12, 0.5, 4, 0, 4);
  E.appendMesh(aqh, E.createOrb([HX, HY + 7.0, HZ], 4.2, 0.55));
  E.addRotBox(aqb, HX, HY + 6.2, HZ, 26.3, 0.8, 11.3, 0, 5);
  for (var wi = 0; wi < 7; wi++) E.addRotBox(aqw, HX - 10.5 + wi * 3.5, HY + 3.0, HZ - 5.55, 1.6, 3.6, 0.12, 0, wi);
  E.addRotBox(aqw, HX, HY + 1.6, HZ - 5.56, 3.0, 3.2, 0.14, 0, 9);
  T.aqHall = [HX, HY, HZ];
  return { aqHall:aqh.finish(), aqBand:aqb.finish(), aqWin:aqw.finish(), ruins:ruins.finish(), cols:cols.finish(), mosaic:mosaic.finish(), sea:sea.finish(), buoy:buoys.finish(), post:posts.finish() };
};

// the stops of the tour. under: seen from under the water. cam: where the tour camera rests.
T.stops = function () {
  var A = T.anthedon, C = T.columns, KX = 420, KZ = shoreZ(KX) + 6;
  return [
    { id:'port', x:20, z:195, cam:{ tx:12, ty:2, tz:-3, yaw:-0.25, pitch:1.23, r:960 },
      en:'Gaza’s fishing port', ar:'ميناء الصيادين في غزة',
      t_en:'In 2018 there were 3,700 registered fishers in Gaza. Their work kept about 18,250 other people.', t_ar:'في عام 2018 كان في غزة 3,700 صياد مسجّل، يعيل عملُهم نحو 18,250 شخصاً.' },
    { id:'lamps', x:-38, z:49, cam:{ tx:-45, ty:3.2, tz:62, yaw:-0.6, pitch:0.07, r:26 },   // low, side-on to the floodlight rack
      en:'The lamp boats', ar:'مراكب الأضواء',
      t_en:'Boats fitted with lights to draw the fish work from Gaza City’s port. Sardines are the main catch.', t_ar:'تعمل من ميناء مدينة غزة مراكب مجهّزة بالأضواء لجذب السمك. والسردين هو الصيد الأوفر.' },
    { id:'market', x:34, z:HISTORIC_PORT.marketZ - 2, cam:{ tx:62, ty:2, tz:HISTORIC_PORT.marketZ + 2, yaw:0.9, pitch:0.42, r:40 },
      en:'Sardines at the table', ar:'السردين على المائدة',
      t_en:'Sardines are fried crisp, rolled into kofta with dill and spices, or baked under tahini with onion, tomato and pepper.', t_ar:'يُقلى السردين مقرمشاً، أو يُصنع كفتةً بالشبت والبهارات، أو يُخبز تحت الطحينة مع البصل والبندورة والفلفل.' },
    { id:'incense', x:-20, z:231, cam:{ tx:-20, ty:3, tz:229, yaw:2.6, pitch:0.30, r:46 },
      en:'The end of the Incense Road', ar:'نهاية طريق البخور',
      t_en:'Gaza’s ancient port was the main Mediterranean port of the Incense Road. Caravans from Arabia brought spices, incense and glass to it.', t_ar:'كان ميناء غزة القديم الميناءَ الرئيسي على المتوسط لطريق البخور، تصله القوافل من جزيرة العرب بالتوابل والبخور والزجاج.' },
    { id:'anthedon', x:A[0], z:A[2], cam:{ tx:A[0], ty:A[1] + 1, tz:A[2] + 6, yaw:-0.9, pitch:0.42, r:44 },
      en:'Anthedon', ar:'أنثيدون (البلاخية)',
      t_en:'Gaza’s first known seaport, at al-Blakhiyah, lived from about 800 BCE to 1100 CE. Palestine put it on UNESCO’s Tentative List in 2012.', t_ar:'أول ميناء معروف لغزة، في البلاخية، عاش من نحو 800 قبل الميلاد إلى 1100 ميلادية. وأدرجته فلسطين على القائمة التمهيدية لليونسكو عام 2012.' },
    { id:'kites', x:KX, z:KZ, cam:{ tx:KX, ty:10, tz:KZ + 6, yaw:3.6, pitch:0.02, r:42 },
      en:'Kites over the beach', ar:'طيارات الورق فوق الشاطئ',
      t_en:'Children in Gaza have set world records for the most kites flown at once. In 2011 more than 12,000 flew together over a beach in the north of the Strip.', t_ar:'سجّل أطفال غزة أرقاماً قياسية عالمية لأكبر عدد من طيارات الورق المحلّقة معاً. ففي عام 2011 حلّقت أكثر من 12 ألف طيارة فوق شاطئ في شمال القطاع.' },
    { id:'columns', under:true, x:C[0], z:C[2], cam:{ tx:C[0], ty:C[1] + 1.5, tz:C[2], yaw:0.4, pitch:0.30, r:12 },
      en:'Columns in the sand', ar:'أعمدة في الرمل',
      t_en:'In 2011 a storm washed eight Roman columns ashore near the port. Rome had rebuilt Gaza’s harbour after 63 BCE.', t_ar:'في عام 2011 قذفت عاصفةٌ ثمانية أعمدة رومانية إلى الشاطئ قرب الميناء. وكانت روما قد أعادت بناء الميناء بعد عام 63 قبل الميلاد.' },
    { id:'spear', under:true, x:428, z:-173, cam:{ tx:428, ty:-3.6, tz:-173, yaw:0.6, pitch:0.22, r:10 },
      en:'Spearfishers', ar:'صيادو الرمح',
      t_en:'In 2020 about 250 men in Gaza fished with spears, diving about four metres without tanks for grouper, bream and mullet.', t_ar:'في عام 2020 كان نحو 250 رجلاً في غزة يصطادون بالرمح، يغوصون نحو أربعة أمتار بلا قوارير هواء، طلباً للّقز والدنيس والبوري.' },
    { id:'seaport', x:241, z:-240, cam:{ tx:241, ty:2, tz:-240, yaw:-1.9, pitch:0.52, r:150 },
      en:'The seaport that was begun', ar:'الميناء الذي بدأ بناؤه',
      t_en:'A deep-water seaport for Gaza was begun near Nuseirat in 2000. The site was destroyed that year. Gaza has a fishing port only.', t_ar:'بدأ بناء ميناء عميق لغزة قرب النصيرات عام 2000، ودُمّر موقعه في العام نفسه. وليس لغزة إلا ميناء صيد.' },
    { id:'light', x:-293, z:-65, dayT:0.84, cam:{ tx:-293, ty:7, tz:-65, yaw:3.6, pitch:0.1, r:140 },
      en:'The lighthouse', ar:'المنارة',
      t_en:'Opened on 4 June 2016: a 14 m tower clad in a mosaic of tiles and tin plates under a clear dome. Its steady white light could be seen about two miles out to sea.', t_ar:'افتُتحت في 4 حزيران 2016: برج بارتفاع 14 متراً مكسوّ بفسيفساء من البلاط وصفائح الصفيح تحت قبّة شفّافة. وكان ضوؤها الأبيض الثابت يُرى على بعد نحو ميلين في البحر.' },
    { id:'walk', x:226, z:0, dayT:0.42, cam:{ tx:226, ty:2, tz:0, yaw:0, pitch:0.18, r:20 },
      en:'The painted walk', ar:'الممشى الملوّن',
      t_en:'In early 2015 the Tamer Institute and local artists painted the hundreds of grey concrete slabs along the port walkway in pinks, purples, yellows, blues and burgundies.', t_ar:'في مطلع 2015 لوّنت مؤسسة تامر وفنانون محليون مئات الألواح الإسمنتية الرمادية على ممشى الميناء بالزهري والبنفسجي والأصفر والأزرق والعنّابي.' },
    { id:'power', x:-100, z:350, dayT:0.88, cam:{ tx:-100, ty:5, tz:350, yaw:2.6, pitch:0.22, r:300 },
      en:'Eleven hours of power', ar:'إحدى عشرة ساعة كهرباء',
      t_en:'In July 2023 the mains reached Gaza’s homes for about 11 hours a day. Neighbourhoods took their hours in turn, and the rest of the night ran on batteries and generators.', t_ar:'في تموز 2023 كانت الكهرباء تصل إلى بيوت غزة نحو 11 ساعة في اليوم. وكانت الأحياء تأخذ ساعاتها بالتناوب، ويمضي باقي الليل على البطاريات والمولّدات.' },
    { id:'water', x:120, z:480, dayT:0.40, cam:{ tx:120, ty:12, tz:480, yaw:2.8, pitch:0.5, r:70 },
      en:'Tanks on every roof', ar:'خزّانات على كل سطح',
      t_en:'Gaza drew its water from one coastal aquifer, and about 97% of what came out of it was unfit to drink. Families bought drinking water from desalination trucks and kept the mains water in tanks on the roof, filled in the hours the pumps had power.', t_ar:'كانت غزة تأخذ ماءها من خزّان جوفي ساحلي واحد، ونحو 97% ممّا يخرج منه غير صالح للشرب. فكانت العائلات تشتري ماء الشرب من شاحنات التحلية، وتحفظ ماء الشبكة في خزّانات على السطح تمتلئ في الساعات التي تصل فيها الكهرباء إلى المضخّات.' },
    { id:'shati', x:1300, z:380, dayT:0.42, cam:{ tx:1300, ty:20, tz:380, yaw:3.0, pitch:0.55, r:160 },
      en:'Al-Shati, the Beach camp', ar:'مخيّم الشاطئ',
      t_en:'The camp began as tents for refugees in 1948 and was rebuilt in concrete block. At the 2017 census 40,734 people lived on its 0.52 square kilometres, about 78,000 to the square kilometre.', t_ar:'بدأ المخيّم خياماً للاجئين عام 1948 ثم أُعيد بناؤه بالطوب الإسمنتي. وفي تعداد 2017 عاش فيه 40,734 شخصاً على 0.52 كيلومتر مربع، أي نحو 78,000 في الكيلومتر المربع الواحد.' },
    { id:'limit', x:0, z:-760, dayT:0.93, cam:{ tx:120, ty:2, tz:-700, yaw:0.9, pitch:0.22, r:150 },
      en:'The line of buoys', ar:'خط العوّامات',
      t_en:'The 1994 agreement allowed fishing out to 20 nautical miles. Until 2006 the boats could go to 12; after that, mostly six, at times three. In 2019 Gaza had 3,617 registered fishers; with their families, some 18,000 people lived from the sea.', t_ar:'نصّ اتفاق عام 1994 على الصيد حتى 20 ميلاً بحرياً. وحتى عام 2006 كانت المراكب تبلغ 12 ميلاً، ثم حُصرت في الغالب في ستة أميال، وأحياناً في ثلاثة. وفي عام 2019 كان في غزة 3,617 صياداً مسجّلاً، يعيش منهم ومن عائلاتهم نحو 18,000 شخص من البحر.' }
  ];
};

// ---------- the grand tour: one long flight round the whole diorama, through a day and a night ----------
// A circuit of stops, each held for a few seconds as a slow orbit or push-in with its caption, joined by flights:
// eased curves matched to the orbits' own motion, lifted clear of the roofs where the ground asks for it, and
// down through the surface for the stops under the water. The clock runs with it: dawn in the port, noon on the
// beach, sunset on the corniche, the lamps at night. main.js drives it (TOUR.grand.frame) and takes the camera back.
// Each stop: t the point looked at, yaw/pitch/r the orbit at its start and end (main.js's camera convention), day
// the clock (0..1), hold seconds; under: seen from under the water; follow: an animal of that kind near t, which the
// look leans toward while the stop is held. Every line comes from the stops above, the game's own plaques and
// tank cards, or facts/ (see the report that came with it).
T.grandStops = function () {
  var A = T.anthedon, C = T.columns, AQ = T.aqHall, S = {};
  T.stops().forEach(function (st) { S[st.id] = st; });
  var KX = 420, KZ = shoreZ(KX) + 6;
  function st(o) { if (o.ref) { var r = S[o.ref]; if (!o.en) o.en = r.en; if (!o.ar) o.ar = r.ar; } return o; }
  return [
    // ---- dawn in the port ----
    st({ id:'g-port', ref:'port', day:0.200, hold:9, t:[0, 0, -60], yaw:[-0.55, -0.30], pitch:[0.62, 0.58], r:[760, 640],
      en:'Gaza’s fishing port', l_en:'Gaza City’s fishing harbour was built between 1994 and 1998. Its main breakwater runs about a kilometre.',
      l_ar:'بُني ميناء الصيد في مدينة غزة بين عامي 1994 و1998، ويمتدّ حاجز الأمواج الرئيسي فيه نحو كيلومتر.' }),
    st({ id:'g-home', day:0.236, hold:9, t:[262, 3, -300], yaw:[2.55, 2.85], pitch:[0.16, 0.13], r:[95, 78],
      en:'The night boats come home', ar:'عودة مراكب الليل',
      l_en:'At first light the launches and lamp boats come back through the harbour mouth from the night’s fishing.',
      l_ar:'مع أول الضوء تعود المراكب الكبيرة ومراكب الأضواء من صيد الليل عبر مدخل الميناء.' }),
    st({ id:'g-auction', day:0.262, hold:10, t:[37.5, 2.3, 190], yaw:[2.75, 3.35], pitch:[0.36, 0.30], r:[24, 17],
      en:'The dawn auction', ar:'مزاد الفجر',
      l_en:'One auctioneer sells the night’s catch on the open quay, box by box, kept on block ice from the port’s ice plant.',
      l_ar:'دلّال واحد يبيع صيد الليل على الرصيف المكشوف، صندوقاً صندوقاً، على ثلج من مصنع الثلج في الميناء.' }),
    st({ id:'g-market', ref:'market', day:0.282, hold:9, t:[34, 2.6, HISTORIC_PORT.marketZ - 1], yaw:[2.8, 3.25], pitch:[0.34, 0.28], r:[24, 18],
      l_en:'Sardines are fried crisp, rolled into kofta with dill and spices, or baked under tahini with onion, tomato and pepper.',
      l_ar:'يُقلى السردين مقرمشاً، أو يُصنع كفتةً بالشبت والبهارات، أو يُخبز تحت الطحينة مع البصل والبندورة والفلفل.' }),
    st({ id:'g-incense', ref:'incense', day:0.300, hold:9, t:[-20, 2, 140], yaw:[0.25, -0.1], pitch:[0.30, 0.26], r:[105, 92],
      l_en:'Gaza’s ancient port was the main Mediterranean port of the Incense Road, for spices, incense and glass from Arabia.',
      l_ar:'كان ميناء غزة القديم الميناءَ الرئيسي على المتوسط لطريق البخور، تصله التوابل والبخور والزجاج من جزيرة العرب.' }),
    st({ id:'g-mosque', day:0.318, hold:9, t:[-115, 14, 296], yaw:[2.30, 2.62], pitch:[0.40, 0.36], r:[84, 70],
      en:'Al-Hassaina Mosque', ar:'مسجد الحساينة',
      l_en:'The port mosque on the waterfront, with its dome and twin minarets.',
      l_ar:'مسجد الميناء على الواجهة البحرية، بقبّته ومئذنتيه التوأمين.' }),
    st({ id:'g-mural', day:0.336, hold:9, t:[-150, 2.5, 175], yaw:[3.55, 3.15], pitch:[0.20, 0.18], r:[48, 40],
      en:'The painted wall', ar:'الجدار المرسوم',
      l_en:'Horse and donkey carts carry crates of fish along the west quay, past a long wall of murals.',
      l_ar:'عربات الخيل والحمير تنقل صناديق السمك على الرصيف الغربي، بمحاذاة جدار طويل من الجداريات.' }),
    st({ id:'g-fleet', day:0.352, hold:9, t:[-80, 1.5, 62], yaw:[3.45, 3.05], pitch:[0.30, 0.26], r:[85, 70],
      en:'The fleet in the basin', ar:'المراكب في الحوض',
      l_en:'Colourful boats crowd the basin by day: launches, lamp boats and small hasakas. In 2020 the Strip had 1,244 fishing boats.',
      l_ar:'تملأ المراكب الملوّنة الحوض في النهار: مراكب كبيرة ومراكب أضواء وحسكات صغيرة. وفي عام 2020 كان في القطاع 1,244 مركب صيد.' }),
    // ---- out past the breakwater, and under ----
    st({ id:'g-dolphins', day:0.372, hold:9, t:[0, 0, -440], yaw:[2.4, 2.9], pitch:[0.30, 0.24], r:[120, 95], follow:'dolphin', ft:0.5,
      en:'Dolphins off the port', ar:'دلافين قبالة الميناء',
      l_en:'The bottlenose is the dolphin most often recorded along Gaza’s coast.',
      l_ar:'الدلفين قاروري الأنف هو أكثر الدلافين تسجيلاً على ساحل غزة.' }),
    st({ id:'g-wreck', under:true, day:0.392, hold:10, t:[-125, -5.0, -441], yaw:[2.2, 2.9], pitch:[0.14, 0.12], r:[14, 11],
      en:'An old launch on the seabed', ar:'مركب قديم في القاع',
      l_en:'Half full of sand, a launch lies on its side outside the breakwater. Giant devil rays pass this way; about 500 came by in February 2013.',
      l_ar:'مركب نصفه مملوء بالرمل يرقد على جنبه خارج حاجز الأمواج. وتمرّ من هنا شياطين البحر؛ فقد عبر نحو 500 منها في شباط 2013.' }),
    st({ id:'g-seaport', ref:'seaport', day:0.415, hold:9, t:[241, 2, -240], yaw:[-1.95, -1.65], pitch:[0.50, 0.44], r:[190, 160],
      l_en:'A deep-water seaport for Gaza was begun near Nuseirat in 2000. Gaza has a fishing port only.',
      l_ar:'بدأ بناء ميناء عميق لغزة قرب النصيرات عام 2000. وليس لغزة إلا ميناء صيد.' }),
    st({ id:'g-hasaka', day:0.440, hold:9, t:[375, 1, -430], yaw:[-2.6, -2.2], pitch:[0.36, 0.30], r:[150, 120],
      en:'Hasakas at sea', ar:'الحسكات في البحر',
      l_en:'By day the small hasakas go out with one man and his lines. Small boats rarely go past two miles: fuel costs too much.',
      l_ar:'في النهار تخرج الحسكات الصغيرة برجل واحد وخيوطه. ونادراً ما تتجاوز القوارب الصغيرة ميلين، فالوقود مكلف.' }),
    st({ id:'g-spear', ref:'spear', under:true, day:0.458, hold:10, t:[428, -2.8, -173], yaw:[0.3, 0.9], pitch:[0.10, 0.08], r:[8, 7], follow:'spear', ft:1, ride:true,
      l_en:'In 2020 about 250 men in Gaza fished with spears, diving about four metres without tanks.',
      l_ar:'في عام 2020 كان نحو 250 رجلاً في غزة يصطادون بالرمح، يغوصون نحو أربعة أمتار بلا قوارير هواء.' }),
    st({ id:'g-grouper', under:true, day:0.470, hold:9, t:[392.7, -7.2, -193.8], yaw:[-0.5, 0.1], pitch:[0.36, 0.30], r:[9, 8],
      en:'The grouper’s den', ar:'وكر اللقز',
      l_en:'A white grouper keeps to a hole under a fallen slab of kurkar. It is one of the larger fish recorded off Gaza.',
      l_ar:'لقزة بيضاء تلزم جحراً تحت لوح ساقط من الكركار، وهي من أكبر الأسماك المسجّلة قبالة غزة.' }),
    st({ id:'g-octopus', under:true, day:0.482, hold:9, t:[366.1, -6.4, -162.4], yaw:[2.4, 2.9], pitch:[0.32, 0.28], r:[8, 7], follow:'octopus', ft:0.9,
      en:'An octopus in its den', ar:'أخطبوط في وكره',
      l_en:'The common octopus is the one most often found on this coast. It keeps to a den in the rock.',
      l_ar:'الأخطبوط الشائع هو الأكثر وجوداً على هذا الساحل، ويلزم وكراً في الصخر.' }),
    st({ id:'g-jelly', under:true, day:0.494, hold:9, t:[40, -2.2, -260], yaw:[0.6, 1.1], pitch:[-0.10, -0.06], r:[10, 8], follow:'jelly', ft:0.5,
      en:'Nomad jellyfish', ar:'قناديل البحر الرحّالة',
      l_en:'They came from the Red Sea. In summer their swarms ride the current north along the coast.',
      l_ar:'جاءت من البحر الأحمر، وفي الصيف تركب أسرابها التيّار شمالاً على طول الساحل.' }),
    st({ id:'g-turtle', under:true, day:0.506, hold:9, t:[-50, -3.6, -230], yaw:[1.2, 1.9], pitch:[0.10, 0.08], r:[12, 10], follow:'green', ft:0.8,
      en:'A green turtle', ar:'سلحفاة خضراء',
      l_en:'Green turtles graze on seagrass. Some found off Gaza had shells about a metre long.',
      l_ar:'ترعى السلاحف الخضراء عشب البحر، وبعض ما وُجد منها قبالة غزة كان طول صدفته نحو متر.' }),
    st({ id:'g-columns', ref:'columns', under:true, day:0.520, hold:9, t:[C[0], C[1] + 0.3, C[2]], yaw:[0.2, 0.8], pitch:[0.56, 0.50], r:[7.5, 6.5],
      l_en:'In 2011 a storm washed eight Roman columns ashore near the port. Rome had rebuilt Gaza’s harbour after 63 BCE.',
      l_ar:'في عام 2011 قذفت عاصفةٌ ثمانية أعمدة رومانية إلى الشاطئ قرب الميناء. وكانت روما قد أعادت بناء الميناء بعد عام 63 قبل الميلاد.' }),
    // ---- noon on the north beach and in the town ----
    st({ id:'g-walk', ref:'walk', day:0.538, hold:9, t:[226, 2, 0], yaw:[-0.35, 0.15], pitch:[0.22, 0.18], r:[30, 22],
      l_en:'In early 2015 the Tamer Institute and local artists painted the grey slabs along the port walkway in pinks, purples, yellows, blues and burgundies.',
      l_ar:'في مطلع 2015 لوّنت مؤسسة تامر وفنانون محليون الألواح الإسمنتية الرمادية على ممشى الميناء بالزهري والبنفسجي والأصفر والأزرق والعنّابي.' }),
    st({ id:'g-beach', day:0.552, hold:10, t:[330, 0.5, 96], yaw:[2.7, 3.2], pitch:[0.20, 0.16], r:[70, 56],
      en:'The beach at noon', ar:'الشاطئ عند الظهر',
      l_en:'Families spread their mats under umbrellas; children wade and swim where the waves break.',
      l_ar:'العائلات تفرش حصائرها تحت المظلات، والأطفال يخوضون ويسبحون حيث تتكسّر الأمواج.' }),
    st({ id:'g-riders', day:0.566, hold:9, t:[480, 0.8, 118], yaw:[2.1, 2.6], pitch:[0.18, 0.15], r:[46, 36],
      en:'Rides on the sand', ar:'جولات على الرمل',
      l_en:'Men lead horses and camels up and down the wet sand, children in the saddle.',
      l_ar:'رجال يقودون الخيل والجمال ذهاباً وإياباً على الرمل المبلول، والأطفال على السروج.' }),
    st({ id:'g-kites', ref:'kites', day:0.580, hold:9, t:[KX, 9, KZ + 6], yaw:[3.4, 3.8], pitch:[0.06, 0.02], r:[46, 40],
      l_en:'Children in Gaza have set world records for the most kites flown at once: in 2011 more than 12,000 flew over one beach.',
      l_ar:'سجّل أطفال غزة أرقاماً قياسية عالمية لأكبر عدد من طيارات الورق المحلّقة معاً، ففي عام 2011 حلّقت أكثر من 12 ألف طيارة فوق شاطئ واحد.' }),
    st({ id:'g-aquarium', day:0.594, hold:9, t:[AQ[0], AQ[1] + 5, AQ[2]], yaw:[3.45, 3.05], pitch:[0.86, 0.78], r:[62, 54],
      en:'The Palestine Aquarium', ar:'أكواريوم فلسطين',
      l_en:'Six tanks along a stone gallery keep the fish, plants and animals of Gaza’s sea.',
      l_ar:'ستة أحواض على رواق حجري تحفظ أسماك بحر غزة ونباتاته وحيواناته.' }),
    st({ id:'g-deira', day:0.606, hold:9, t:[518, 6, 255], yaw:[3.75, 3.35], pitch:[0.24, 0.20], r:[72, 60],
      en:'Al-Deira Hotel', ar:'فندق الديرة',
      l_en:'A two-storey hotel on the sand in terracotta render. It opened in 2000 with 22 rooms.',
      l_ar:'فندق من طابقين على الرمل بلياسة بلون الطين المشوي، افتُتح عام 2000 وفيه 22 غرفة.' }),
    st({ id:'g-tanks', ref:'water', day:0.620, hold:9, t:[640, 22, 420], yaw:[3.0, 3.5], pitch:[0.62, 0.56], r:[95, 80],
      l_en:'About 97% of the water drawn from Gaza’s aquifer was unfit to drink. Families kept the mains water in tanks on the roof.',
      l_ar:'نحو 97% من الماء المستخرج من خزّان غزة الجوفي غير صالح للشرب، فكانت العائلات تحفظ ماء الشبكة في خزّانات على السطح.' }),
    st({ id:'g-anthedon', ref:'anthedon', day:0.636, hold:10, t:[A[0] + 2, A[1] + 0.8, A[2] + 8], yaw:[-2.35, -1.95], pitch:[0.36, 0.30], r:[30, 24],
      l_en:'Gaza’s first known seaport, at al-Blakhiyah, lived from about 800 BCE to 1100 CE.',
      l_ar:'أول ميناء معروف لغزة، في البلاخية، عاش من نحو 800 قبل الميلاد إلى 1100 ميلادية.' }),
    st({ id:'g-shati', ref:'shati', day:0.652, hold:9, t:[1251.9, 3.3, 197.3], yaw:[-0.12, -0.02], pitch:[0.10, 0.08], r:[12, 9], drop:true,   // down in the camp's main street, looking to the sea
      l_en:'The camp began as tents for refugees in 1948 and was rebuilt in concrete block. At the 2017 census 40,734 people lived on its 0.52 square kilometres.',
      l_ar:'بدأ المخيّم خياماً للاجئين عام 1948 ثم أُعيد بناؤه بالطوب الإسمنتي. وفي تعداد 2017 عاش 40,734 شخصاً على مساحته البالغة 0.52 كيلومتر مربع.' }),
    st({ id:'g-corniche', day:0.772, hold:11, t:[984, 4, 117], yaw:[2.4, 2.0], pitch:[0.16, 0.13], r:[40, 32],
      en:'Cafés on the corniche', ar:'مقاهي الكورنيش',
      l_en:'In the evening the seafront fills with cafés, restaurants and street sellers. In 2017 about 10,000 people came every day.',
      l_ar:'في المساء تمتلئ الواجهة البحرية بالمقاهي والمطاعم والباعة. وفي عام 2017 كان يأتيها نحو 10,000 شخص كل يوم.' }),
    st({ id:'g-lanterns', day:0.860, hold:10, t:[200, 2, 130], yaw:[2.6, 3.0], pitch:[0.30, 0.26], r:[60, 48],
      en:'Summer nights on the sand', ar:'ليالي الصيف على الرمل',
      l_en:'Families sit late round a lantern on the beach; some sleep there until morning.',
      l_ar:'العائلات تسهر حول فانوس على الشاطئ، وبعضها ينام هناك حتى الصباح.' }),
    st({ id:'g-power', ref:'power', day:0.880, hold:10, t:[-100, 5, 350], yaw:[2.75, 2.45], pitch:[0.24, 0.20], r:[320, 280],
      l_en:'The mains reached homes for about 11 hours a day, each neighbourhood in its turn. The rest of the night ran on batteries and generators.',
      l_ar:'كانت الكهرباء تصل إلى البيوت نحو 11 ساعة في اليوم، لكل حيّ دوره. ويمضي باقي الليل على البطاريات والمولّدات.' }),
    st({ id:'g-tea', day:0.896, hold:9, t:[54, 2.2, HISTORIC_PORT.marketZ - 5], yaw:[2.9, 3.4], pitch:[0.34, 0.28], r:[26, 20],
      en:'Tea on the quay', ar:'شاي على الرصيف',
      l_en:'Fishermen not out tonight sit round a lamp on the quay with their tea.',
      l_ar:'صيادون لم يخرجوا الليلة يجلسون حول قنديل على الرصيف مع شايهم.' }),
    st({ id:'g-light', ref:'light', day:0.910, hold:10, t:[-293, 7, -65], yaw:[3.4, 3.8], pitch:[0.12, 0.10], r:[120, 95],
      l_en:'Opened on 4 June 2016: a 14 m tower clad in a mosaic of tiles and tin plates. Its white light could be seen about two miles out.',
      l_ar:'افتُتحت في 4 حزيران 2016: برج بارتفاع 14 متراً مكسوّ بفسيفساء من البلاط وصفائح الصفيح، يُرى ضوؤها الأبيض على بعد نحو ميلين.' }),
    st({ id:'g-lamps', ref:'lamps', day:0.985, hold:11, t:[-51, 2, -734.5], yaw:[1.2, 1.6], pitch:[0.14, 0.11], r:[70, 52],
      l_en:'Boats fitted with lights draw the sardines up in the dark. After the nets are set, a round means about three hours of waiting.',
      l_ar:'مراكب مجهّزة بالأضواء تجذب السردين في الظلام. وبعد إلقاء الشباك تعني الجولة نحو ثلاث ساعات من الانتظار.' }),
    st({ id:'g-limit', ref:'limit', day:0.010, hold:10, t:[100, 2, -735], yaw:[0.75, 1.05], pitch:[0.20, 0.17], r:[150, 130],
      l_en:'The 1994 agreement allowed fishing out to 20 nautical miles. After 2006 the boats could mostly go six, at times three.',
      l_ar:'نصّ اتفاق عام 1994 على الصيد حتى 20 ميلاً بحرياً. وبعد عام 2006 حُصرت المراكب في الغالب في ستة أميال، وأحياناً في ثلاثة.' }),
    st({ id:'g-nightdive', under:true, day:0.035, hold:11, t:[-51, -6, -734.5], yaw:[2.6, 3.1], pitch:[0.02, 0.0], r:[19, 16],
      en:'Under the lamps', ar:'تحت الأضواء',
      l_en:'Sardines rise into the light and wheel under the boat; the plankton glitter in its beam.',
      l_ar:'يصعد السردين إلى الضوء ويدور تحت المركب، والعوالق تتلألأ في شعاعه.' }),
    // ---- and home at first light ----
    st({ id:'g-end', day:0.205, hold:8, t:[12, 2, -3], yaw:[-0.35, -0.25], pitch:[0.95, 1.05], r:[820, 900],
      en:'Bahr Ghazza', ar:'بحر غزة', l_en:'Gaza City’s fishing port, circa 2020.', l_ar:'ميناء الصيد في مدينة غزة، نحو عام 2020.' })
  ];
};

// what is built where, for the flights to clear: the top of the roofs on a 5 m grid (the surveyed buildings at their
// own heights, the reconstructed town past the survey and the camp at the most their rules allow, the landmarks that
// stand above their footprints), widened a cell each way
T.grandWorld = function () {
  var X0 = -1520, Z0 = -460, CS = 5, NX = 610, NZ = 400, R = new Float32Array(NX * NZ).fill(-1e9), HP = HISTORIC_PORT;
  function put(i, j, top) { if (i < 0 || j < 0 || i >= NX || j >= NZ) return; var k = j * NX + i; if (top > R[k]) R[k] = top; }
  function poly(P, top) {   // P: flat x, z pairs
    var x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, n = P.length / 2, i, j;
    for (i = 0; i < n; i++) { x0 = Math.min(x0, P[i * 2]); x1 = Math.max(x1, P[i * 2]); z0 = Math.min(z0, P[i * 2 + 1]); z1 = Math.max(z1, P[i * 2 + 1]); put(Math.floor((P[i * 2] - X0) / CS), Math.floor((P[i * 2 + 1] - Z0) / CS), top); }
    for (var ci = Math.floor((x0 - X0) / CS); ci <= Math.floor((x1 - X0) / CS); ci++) for (var cj = Math.floor((z0 - Z0) / CS); cj <= Math.floor((z1 - Z0) / CS); cj++) {
      var x = X0 + (ci + 0.5) * CS, z = Z0 + (cj + 0.5) * CS, inside = false;
      for (i = 0, j = n - 1; i < n; j = i++) { var xi = P[i * 2], zi = P[i * 2 + 1], xj = P[j * 2], zj = P[j * 2 + 1];
        if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside; }
      if (inside) put(ci, cj, top);
    }
  }
  BAHR_MAP.buildings.forEach(function (b) { var ring = b[1], n = ring[2] ? ring[2][0] : ring[0].length / 2, P = ring[0].slice(0, n * 2), cz = 0;
    for (var i = 1; i < P.length; i += 2) cz += P[i] / n; poly(P, HP.elevation(cz) + b[0] + 1.6); });
  var FR = (HP.farCity && HP.farCity.rects) || [];
  for (var f = 0; f + 4 < FR.length; f += 5) { var x = FR[f], z = FR[f + 1], hw = Math.max(FR[f + 2], FR[f + 3]) * 0.75;
    var h = x > 1150 ? 13 : z > 1150 ? 15.6 : x < -650 ? 37 : (z - HP.beach(x) < 330 ? 46 : 27);
    poly([x - hw, z - hw, x + hw, z - hw, x + hw, z + hw, x - hw, z + hw], HP.elevation(z) + h + 1.6); }
  [[-115, 296, 34, 52], [-293, -65, 7, 19], [271, -333, 5, 13], [214, -146, 5, 13], [223, 263, 26, 28], [518, 255, 34, 16]].forEach(function (L) {
    var n = 12, P = []; for (var a = 0; a < n; a++) P.push(L[0] + Math.cos(a / n * 6.283) * L[2], L[1] + Math.sin(a / n * 6.283) * L[2]); poly(P, L[3]); });
  var D = new Float32Array(R);   // widened a cell each way
  for (var j = 0; j < NZ; j++) for (var i = 0; i < NX; i++) { var m = R[j * NX + i];
    for (var a = -1; a <= 1; a++) for (var c = -1; c <= 1; c++) { var ii = i + a, jj = j + c; if (ii >= 0 && jj >= 0 && ii < NX && jj < NZ && R[jj * NX + ii] > m) m = R[jj * NX + ii]; }
    D[j * NX + i] = m; }
  function roof(x, z) {
    var i = Math.floor((x - X0) / CS), j = Math.floor((z - Z0) / CS), top = (i < 0 || j < 0 || i >= NX || j >= NZ) ? -1e9 : D[j * NX + i];
    if (x > 1140 && z > HP.beach(x) + 95 && z < 1100) top = Math.max(top, HP.elevation(z) + 15);   // the camp: four storeys at the most, and the tanks
    return top;
  }
  return { groundY:HARBOUR.groundY, roof:roof };
};

// the flights between the stops, and the clock. The world is read through w: groundY(x, z), roof(x, z) (the top of
// whatever is built there, or -1e9), live(kind, x, y, z) (an animal of that kind near a point, or null)
T.grand = (function () {
  var G = { on:false, paused:false };
  var stops = null, plan = null, total = 0, tp = 0, detour = null, freeze = false, W = null, last = null;
  function lerpA(a, b, t) { var d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * t; }
  function sm(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  function orbit(st, u) { var y = mix(st.yaw[0], st.yaw[1], u), p = mix(st.pitch[0], st.pitch[1], u), r = mix(st.r[0], st.r[1], u), t = st.t;
    return { e:[t[0] + Math.sin(y) * Math.cos(p) * r, t[1] + Math.sin(p) * r, t[2] + Math.cos(y) * Math.cos(p) * r], c:t.slice(), st:st }; }
  function holdVel(st, u) { var a = orbit(st, Math.max(0, u - 0.01)), b = orbit(st, Math.min(1, u + 0.01)), k = 1 / ((Math.min(1, u + 0.01) - Math.max(0, u - 0.01)) * st.hold);
    return [(b.e[0] - a.e[0]) * k, (b.e[1] - a.e[1]) * k, (b.e[2] - a.e[2]) * k]; }
  function herm(a, va, b, vb, D, s) { var s2 = s * s, s3 = s2 * s, h0 = 2 * s3 - 3 * s2 + 1, h1 = s3 - 2 * s2 + s, h2 = -2 * s3 + 3 * s2, h3 = s3 - s2;
    return [0, 1, 2].map(function (i) { return h0 * a[i] + h1 * D * va[i] + h2 * b[i] + h3 * D * vb[i]; }); }
  function bump(s, f) {   // the lift over the way; into or out of a street (drop) the climb or fall is straight up and down
    if (f && f.lo && s < 0.5) { var u = Math.sin(Math.PI / 2 * Math.min(1, s / f.lo)); return u * u; }
    if (f && f.hi < 1 && s > 0.5) { var w = Math.sin(Math.PI / 2 * Math.min(1, (1 - s) / (1 - f.hi))); return w * w; }
    var q = Math.sin(Math.PI * s); return q * q; }
  function fpos(f, s) { var sx = Math.max(0, Math.min(1, (s - f.lo) / (f.hi - f.lo))); return herm(f.a.e, f.va, f.b.e, f.vb, f.D * (f.hi - f.lo), sx); }
  function dirOf(p) { var d = [p.c[0] - p.e[0], p.c[1] - p.e[1], p.c[2] - p.e[2]], L = Math.hypot(d[0], d[1], d[2]) || 1;
    return { yaw:Math.atan2(d[0], d[2]), pitch:Math.asin(Math.max(-1, Math.min(1, d[1] / L))), r:L }; }
  // what a point of the path must stay above: under the water a couple of metres over the bed, in the air clear
  // of the roofs and the trees, a few metres over the sea
  function need(x, y, z) {
    var g = W.groundY(x, z);
    if (y < 0 && g < -2.6) return g + 2.0;
    var land = g > 0.2, top = W.roof(x, z);
    return Math.max(Math.max(g, 0) + (land ? 16 : 4), top + 9);
  }
  // one flight: from pose a (eye velocity va) to pose b (vb), over D seconds, the clock from dayA to dayB
  function flight(a, va, b, vb, D, dayA, dayB, to) {
    var dist = Math.hypot(b.e[0] - a.e[0], b.e[2] - a.e[2]), bothUnder = a.e[1] < 0 && b.e[1] < 0;
    var H = bothUnder ? (dist > 120 ? 12 - (a.e[1] + b.e[1]) / 2 : 0) : Math.min(70, dist * 0.10);
    var g = { a:a, va:va, b:b, vb:vb, D:D, lo:a.st && a.st.drop ? 0.22 : 0, hi:b.st && b.st.drop ? 0.78 : 1 };
    if (g.lo || g.hi < 1) H = Math.max(H, 30);
    for (var pass = 0; pass < 3; pass++) for (var i = 1; i < 80; i++) { var s = i / 80, p = fpos(g, s), bs = bump(s, g); if (bs < 0.2) continue;
      var y = p[1] + H * bs, q = need(p[0], y < 0 && (a.e[1] < 0 || b.e[1] < 0) ? y : Math.max(y, 0.5), p[2]);
      if (y < q) H = Math.max(H, (q - p[1]) / bs); }
    return { fly:true, a:a, va:va, b:b, vb:vb, D:D, lo:g.lo, hi:g.hi, H:H, da:dirOf(a), db:dirOf(b), dayA:dayA, dayB:dayB, to:to, dist:dist };
  }
  function flyDur(a, b, dDay) { var d = Math.hypot(b.e[0] - a.e[0], (b.e[1] - a.e[1]) * 2, b.e[2] - a.e[2]);
    return Math.min(16, Math.max(4.5, 3.2 + d / 60, 3 + Math.abs(dDay) * 22)); }
  function fwd(a, b) { var d = b - a; return d - Math.floor(d); }
  function build() {
    plan = []; var t = 0;
    stops.forEach(function (st, i) {
      if (i) { var p = stops[i - 1], a = orbit(p, 1), b = orbit(st, 0), dA = p.day + p.hold * 0.0012, dd = fwd(dA, st.day); if (dd > 0.8) dd = 0;
        var D = flyDur(a, b, dd), f = flight(a, holdVel(p, 1), b, holdVel(st, 0), D, dA, dA + dd, i); f.t0 = t; t += D; plan.push(f); }
      plan.push({ hold:true, st:st, i:i, t0:t, D:st.hold }); st.t0 = t; t += st.hold;
    });
    total = t;
  }
  function flyPose(f, s) {
    var p = fpos(f, s), bs = bump(s, f); p[1] += f.H * bs;
    // the look: from the last stop's toward the next, leaning into the way of travel on a long flight
    var w = sm((s - 0.1) / 0.8), yaw = lerpA(f.da.yaw, f.db.yaw, w), pitch = mix(f.da.pitch, f.db.pitch, w), r = mix(f.da.r, f.db.r, w);
    var q = fpos(f, Math.min(1, s + 0.02)), vx = q[0] - p[0] + 0, vz = q[2] - p[2], hv = Math.hypot(vx, vz);
    var k = Math.min(0.7, Math.max(0, (f.dist - 160) / 500)) * bs * Math.min(1, hv / 0.4);
    var ty = Math.atan2(vx, vz), dy = Math.atan2(Math.sin(ty - yaw), Math.cos(ty - yaw)); k *= Math.max(0, Math.cos(dy) * 1.4 - 0.4);   // never swing round to look back the way it came
    if (k > 0) { yaw = lerpA(yaw, ty, k); pitch = mix(pitch, -0.32, k); r = mix(r, 150, k); }
    var cp = Math.cos(pitch);
    return { e:p, c:[p[0] + Math.sin(yaw) * cp * r, p[1] + Math.sin(pitch) * r, p[2] + Math.cos(yaw) * cp * r], day:f.dayA + (f.dayB - f.dayA) * sm(s) };
  }
  function holdPose(h, u) {
    var st = h.st, o = orbit(st, u); o.day = st.day + u * st.hold * 0.0012;
    if (st.follow && W.live) { var L = W.live(st.follow, st.t[0], st.t[1], st.t[2]);
      if (L) { var k = (st.ft || 0.7) * Math.min(sm(u * st.hold / 1.6), sm((1 - u) * st.hold / 1.6));
        if (st.ride) for (var q = 0; q < 3; q++) o.e[q] += (L[q] - st.t[q]) * k;   // the whole orbit goes along with him
        o.c = [mix(o.c[0], L[0], k), mix(o.c[1], L[1], k), mix(o.c[2], L[2], k)]; } }
    return o;
  }
  function at(t) {   // the plan's pose at time t
    var lo = 0; while (lo < plan.length - 1 && plan[lo + 1].t0 <= t) lo++;
    var sg = plan[lo], u = Math.max(0, Math.min(1, (t - sg.t0) / sg.D));
    var o = sg.fly ? flyPose(sg, u) : holdPose(sg, u);
    o.seg = sg; o.i = sg.fly ? sg.to : sg.i; o.holding = !!sg.hold;
    o.capK = sg.hold ? 1 : (u > 1 - 0.7 / sg.D ? 1 : (u < 0.35 / sg.D ? 1 : 0)); o.capI = sg.hold ? sg.i : (u > 0.5 ? sg.to : sg.to - 1);
    return o;
  }
  // a flight from wherever the camera is now to stop i, then on with the plan from there
  function goTo(i, from, day, forward) {
    i = Math.max(0, Math.min(stops.length - 1, i)); var st = stops[i], b = orbit(st, 0), dd = st.day - day;
    dd = forward ? dd - Math.floor(dd) : dd - Math.round(dd);   // the shorter way round the clock: a skip back may run it backward
    var D = Math.max(3.5, flyDur(from, b, dd) * 0.75);
    detour = flight(from, [0, 0, 0], b, holdVel(st, 0), D, day, day + dd, i); detour.t = 0; tp = st.t0;
  }
  G.stops = function () { return stops; };
  G.total = function () { return total; };
  function ready(live) { if (!W) W = T.grandWorld(); if (live) W.live = live; if (!stops) { stops = T.grandStops(); build(); } }
  G.start = function (from, day, live) {
    ready(live); G.on = true; G.paused = false; freeze = false; last = null; goTo(0, from, day, true);
  };
  G.stop = function () { G.on = false; G.paused = false; detour = null; };
  G.pause = function () { if (G.on) G.paused = true; };
  G.resume = function (from, day) { if (!G.on) return; G.paused = false; goTo(last ? last.i : 0, from, day); };
  G.skip = function (dir, from, day) { if (!G.on) return; G.paused = false;
    var i = last ? (last.holding ? last.i + dir : (dir > 0 ? last.i : last.i - 1)) : 0;
    if (i >= stops.length) { G.stop(); return; } goTo(Math.max(0, i), from, day); };
  G.seek = function (t, live) { ready(live); G.on = true; G.paused = false; detour = null; tp = t; freeze = true; };
  G.unfreeze = function () { freeze = false; };
  G.at = function (t) { return at(t); };
  G.planInfo = function () { return plan.map(function (s) { return s.fly ? { fly:1, to:s.to, t0:s.t0, D:s.D, H:s.H, dist:s.dist } : { hold:1, i:s.i, id:s.st.id, t0:s.t0, D:s.D, day:s.st.day }; }); };
  G.poseAt = function (t) { var o = at(t); return { e:o.e, c:o.c, day:o.day }; };
  // one frame: where the camera is and what the clock says, or null once the circuit is done
  G.frame = function (dt) {
    if (!G.on || G.paused) return null;
    var o;
    if (detour) { if (!freeze) detour.t += dt; var s = Math.min(1, detour.t / detour.D); o = flyPose(detour, s); o.i = detour.to; o.holding = false;
      o.capK = s > 1 - 0.7 / detour.D ? 1 : 0; o.capI = detour.to; if (s >= 1) detour = null; }
    else { if (!freeze) tp += dt; if (tp >= total) { G.on = false; return null; } o = at(tp); }
    last = o; o.n = stops.length; o.stop = stops[o.capI] || null;
    return o;
  };
  return G;
})();
})();

