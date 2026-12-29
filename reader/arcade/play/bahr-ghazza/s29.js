
// Bahr Ghazza: a procedural harbour soundscape. Starts on the first player interaction.
(function () {
'use strict';
var A = window.SEASOUND = { on:false };
var ctx = null, master, harbourBus, surf, wash, windG, underwater, underwaterGrain, hullG, hullPan, splashBus, splashTone;
var gullBus, crowdG, crowdF, cricketG, wakeWash, motor, harbourEcho;
var muted = false, sleepTimer = null, white;
var WATER = { shore:0, shorePan:0, exposure:1, rock:0, rockPan:0, hull:0, hullPan:0,
  passing:0, passingPan:0, power:0, draft:0, bird:0, birdPan:0, land:0, crowd:0, grass:0, reef:0,
  putt:0, puttPan:0, puttPow:0, dolphin:0, dolphinPan:0, roar:0, surfNear:0, swash:0, open:0, surfPan:0 };
var lastListener = null, nextWorldAt = 0;
var gullInWater = new WeakSet(), surfacingDolphins = new WeakSet(), landedFish = new WeakSet();
var castCycle = new WeakMap(), netPhases = new WeakMap();
var recordings = Object.create(null);
var mix = { volume:1, harbour:1, recordings:true };
function unit(n) { return Math.max(0, Math.min(1, n || 0)); }
function panValue(n) { return Math.max(-1, Math.min(1, n || 0)); }
function between(lo, hi) { return lo + Math.random() * (hi - lo); }
function sendTo(source, output, pan) {
  if (!ctx.createStereoPanner) { source.connect(output); return null; }
  var node = ctx.createStereoPanner();
  node.pan.value = pan || 0;
  source.connect(node); node.connect(output);
  return node;
}
function steer(node, pan, now) {
  if (node) node.pan.setTargetAtTime(panValue(pan), now, 0.19);
}
function bearing(dx, dz, rightX, rightZ) {
  return (dx * rightX + dz * rightZ) / Math.max(5, Math.hypot(dx, dz));
}
function closestPoint(paths, x, z) {
  var result = { d2:Infinity, dx:0, dz:0 };
  for (var i = 0; i < paths.length; i++) {
    var path = paths[i];
    for (var j = 1; j < path.length; j++) {
      var a = path[j - 1], b = path[j], ux = b[0] - a[0], uz = b[1] - a[1];
      var t = unit(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1));
      var dx = a[0] + t * ux - x, dz = a[1] + t * uz - z, d2 = dx * dx + dz * dz;
      if (d2 < result.d2) { result.d2 = d2; result.dx = dx; result.dz = dz; }
    }
  }
  return result;
}
function falloff(distance, near, far) {
  var k = 1 - unit((distance - near) / (far - near));
  return k * k * (3 - 2 * k);
}
function sceneImpacts(world, state) {
  var haul = world.haul;
  if (haul) {
    var stage = netPhases.get(haul) || 0;
    if (!stage) {
      if (haul.t < 0.22) playerNet('cast', haul);
      netPhases.set(haul, 1);
    } else if (stage === 1 && haul.t >= 3.4) {
      if (haul.t < 3.72) playerNet('haul', haul);
      netPhases.set(haul, 2);
    }
  }
  var animals = world.animals || [], near = 0, eye = world.eye;
  for (var i = 0; i < animals.length; i++) {
    var dolphin = animals[i];
    if (dolphin.k !== 'dolphin') continue;
    var dk = falloff(Math.hypot(dolphin.x - eye[0], (dolphin.y || -2) - eye[1], dolphin.z - eye[2]), 6, 95);
    if (dk > near) { near = dk; WATER.dolphinPan = bearing(dolphin.x - eye[0], dolphin.z - eye[2], Math.cos(world.yaw), -Math.sin(world.yaw)) * 0.8; }
    if (dolphin.leapU >= 0.85) {
      if (!surfacingDolphins.has(dolphin)) A.impact('dolphin', dolphin.x, dolphin.z, 0.9);
      surfacingDolphins.add(dolphin);
    } else surfacingDolphins.delete(dolphin);
  }
  WATER.dolphin = near;
  var fish = world.leap;
  if (fish && fish.t >= fish.dur && !landedFish.has(fish)) {
    landedFish.add(fish);
    A.impact('fish', fish.x, fish.z, 0.83);
  }
  var nets = world.castNets || [];
  for (var j = 0; j < nets.length; j++) {
    var net = nets[j], time = world.time + net.ph - 4, cycle = Math.floor(time / 14);
    var previous = castCycle.get(net);
    castCycle.set(net, cycle);
    if (state.day >= 0.50 && previous === cycle - 1 && time - cycle * 14 < 0.32) {
      A.impact('cast', net.x, net.z - 9, 1);
    }
  }
}
function sampleWorld(world, state, now) {
  if (Boolean(world) !== Boolean(lastListener)) nextWorldAt = 0;
  lastListener = world;
  if (now < nextWorldAt) return;
  nextWorldAt = now + 0.12;
  if (!world) {
    Object.keys(WATER).forEach(function (key) { WATER[key] = 0; });
    WATER.shore = unit(state.shore); WATER.exposure = 1;
    WATER.hull = unit(state.boats); WATER.bird = state.flock ? 1 : 0;
    WATER.land = unit(state.land); WATER.crowd = unit(state.crowd);
    return;
  }
  var eye = world.eye, x = eye[0], z = eye[2];
  var rightX = Math.cos(world.yaw), rightZ = -Math.sin(world.yaw);
  var coast = closestPoint(world.coast, x, z), stone = closestPoint(world.breakwaters, x, z);
  var ground = world.groundY(x, z);
  if (world.bedAt) { var bed = world.bedAt(x, z); WATER.grass = bed.grass; WATER.reef = Math.max(bed.rock, WATER.rock * 0.6); }
  WATER.shore = falloff(Math.sqrt(coast.d2), 3, 130);
  WATER.shorePan = bearing(coast.dx, coast.dz, rightX, rightZ) * 0.73;
  // riding, you hear the sea the boat is in, not the sea under the chase camera behind it
  var on = world.riding && Math.hypot(world.riding.x - x, world.riding.z - z) < 60 ? world.riding : null;
  WATER.exposure = on ? unit(world.swell(on.x, on.z, Math.max(1, -world.groundY(on.x, on.z)))) : unit(world.swell(x, z, Math.max(1, -ground)));
  WATER.rock = falloff(Math.sqrt(stone.d2), 6, 85);
  WATER.rockPan = bearing(stone.dx, stone.dz, rightX, rightZ) * 0.75;
  WATER.land = unit((ground + 0.5) / 2.7);
  WATER.crowd = unit(world.crowd());
  var hull = 0, moving = 0, birdWeight = 0, birdBearing = 0, putt = 0;
  for (var i = 0; i < world.boats.length; i++) {
    var boat = world.boats[i];
    if (boat.beached) continue;
    var dx = boat.x - x, dz = boat.z - z, distance = Math.hypot(dx, dz);
    // The camera may sit behind the stern when riding. Keep that boat audible on deck.
    if (boat === world.riding && distance < 45) distance *= 0.5;
    var contact = falloff(distance, 3, 48), power = unit(boat.power);
    // water slaps a hull hardest when it lies still in a swell; under way the slap turns to rush
    if (contact > hull) contact *= (0.3 + 0.7 * unit(world.swell(boat.x, boat.z, 7))) * (1 - 0.45 * power) * (0.62 + 0.38 * Math.max(0, Math.sin((world.time || now) * 1.15 + boat.x * 0.3)));   // each slap rides a wave
    var pass = falloff(distance, 6, 115) * power;
    // the hasakas and lamp boats: a single-cylinder engine's putter, heard further than the hull
    if (boat.kind !== 'launch' && power > 0.02) {
      var pk = falloff(distance, 4, 190) * (0.35 + 0.65 * power);
      if (pk > putt) { putt = pk; WATER.puttPan = bearing(dx, dz, rightX, rightZ) * 0.86; WATER.puttPow = power; }
    }
    if (contact <= hull && pass <= moving) continue;
    var side = bearing(dx, dz, rightX, rightZ) * 0.86;
    if (contact > hull) { hull = contact; WATER.hullPan = side; }
    if (pass > moving) {
      moving = pass; WATER.passingPan = side; WATER.power = power;
      WATER.draft = boat.kind === 'launch' ? 1 : boat.kind === 'lamp' ? 0.3 : 0;   // the lamp boat's own voice is the putter
    }
  }
  for (var k = 0; k < world.gulls.length; k++) {
    var bird = world.gulls[k];
    if (bird.kind === 'pigeon' || !Number.isFinite(bird.x)) continue;
    if (bird.dip) {
      if (!gullInWater.has(bird) && state.day > 0.26) A.impact('gull', bird.x, bird.z, 0.85);
      gullInWater.add(bird);
    } else gullInWater.delete(bird);
    var bx = bird.x - x, bz = bird.z - z;
    var weight = falloff(Math.hypot(bx, bird.y - eye[1], bz), 12, 135);
    birdBearing += bearing(bx, bz, rightX, rightZ) * weight;
    birdWeight += weight;
  }
  WATER.hull = hull; WATER.passing = moving; WATER.putt = putt;
  surfScan(world, now);
  sprayScan(world, now);
  WATER.bird = unit(birdWeight / 4); WATER.birdPan = birdBearing / (birdWeight || 1);
  sceneImpacts(world, state);
}
function quiet() { return muted || mix.volume === 0 || document.hidden; }
function resumeContext() {
  if (ctx && !quiet() && (ctx.state === 'suspended' || ctx.state === 'interrupted')) {
    ctx.resume().catch(function () {});
  }
}
function syncPlayback() {
  if (quiet() || mix.harbour===0) resetBlockSound();
  if (!ctx) return;
  clearTimeout(sleepTimer); sleepTimer = null;
  var gain = master.gain, now = ctx.currentTime;
  if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
  else {
    var level = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(level, now);
  }
  if (!quiet()) {
    gain.setTargetAtTime(0.9 * mix.volume, now, 0.12);
    resumeContext();
    return;
  }
  gain.setTargetAtTime(0, now, 0.075);
  // Let the output fall below audible level before stopping the audio renderer.
  sleepTimer = setTimeout(function () {
    sleepTimer = null;
    if (!quiet() || ctx.state !== 'running') return;
    ctx.suspend().then(resumeContext, function () {});
  }, 400);
}
function noiseBuf(sec, brown) {
  var n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0), last = 0;
  for (var i = 0; i < n; i++) { var w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
  if (brown) {
    // Correct the slow noise's end level so the loop seam doesn't make a regular click.
    var tail = Math.floor(ctx.sampleRate * 0.04), delta = d[0] - d[n - 1];
    for (var j = 1; j <= tail; j++) {
      var u = j / tail;
      d[n - tail + j - 1] += delta * u * u * (3 - 2 * u);
    }
  }
  return b;
}
function loop(buf, phase) {
  var source = ctx.createBufferSource();
  source.buffer = buf; source.loop = true;
  source.start(0, (phase || 0) * buf.duration);
  return source;
}
function waterLayer(buffer, type, frequency, q, phase, spatial) {
  var tone = ctx.createBiquadFilter(), level = ctx.createGain();
  tone.type = type; tone.frequency.value = frequency; tone.Q.value = q;
  level.gain.value = 0;
  loop(buffer, phase).connect(tone); tone.connect(level);
  var pan = null;
  if (spatial) pan = sendTo(level, master);
  else level.connect(master);
  return { tone:tone, level:level, pan:pan };
}
function launchMotor() {
  var root = ctx.createOscillator(), pulse = ctx.createOscillator(), modulation = ctx.createGain();
  var beat = ctx.createGain(), tone = ctx.createBiquadFilter(), level = ctx.createGain();
  root.type = 'triangle'; root.frequency.value = 37;
  // Enough upper harmonics to hear the engine on small phone speakers.
  if (ctx.createPeriodicWave && root.setPeriodicWave) {
    root.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(9),
      new Float32Array([0, 1, 0.25, 0.38, 0.19, 0.15, 0.10, 0.063, 0.045])));
  }
  pulse.type = 'sine'; pulse.frequency.value = 13;
  modulation.gain.value = 0.22; beat.gain.value = 0.70;
  tone.type = 'lowpass'; tone.frequency.value = 150; tone.Q.value = 0.55;
  level.gain.value = 0;
  pulse.connect(modulation); modulation.connect(beat.gain);
  root.connect(beat); beat.connect(tone); tone.connect(level);
  var pan = sendTo(level, harbourBus);
  root.start(); pulse.start();
  return { root:root, pulse:pulse, tone:tone, level:level, pan:pan };
}
function mixMotor(surface, passing, now) {
  var level = mix.harbour === 0 ? 0 : passing * WATER.draft * (surface ? 0.034 : 0.029);
  if (!motor) {
    if (level < 0.0015) return;
    motor = launchMotor();
  }
  if (level >= 0.0015) motor.lastNear = now;
  if (now - motor.lastNear > 5) {
    motor.root.stop(); motor.pulse.stop();
    motor.level.disconnect();
    if (motor.pan) motor.pan.disconnect();
    motor = null;
    return;
  }
  motor.level.gain.setTargetAtTime(level, now, 0.22);
  motor.root.frequency.setTargetAtTime(33 + 15 * WATER.power + 4 * WATER.draft, now, 0.3);
  motor.pulse.frequency.setTargetAtTime(8 + 9 * WATER.power, now, 0.27);
  motor.tone.frequency.setTargetAtTime(surface ? 225 + 112 * WATER.power : 118, now, 0.23);
  steer(motor.pan, WATER.passingPan * 0.88, now);
}
function stopRecording(voice) {
  voice.source.stop(); voice.source.disconnect();
  voice.highpass.disconnect(); voice.gain.disconnect();
  if (voice.pan) voice.pan.disconnect();
  voice.source = null;
}
function mixRecording(kind, target, pan, now) {
  var data = window.BAHR_AUDIO_RECORDINGS;
  if (!data || !data[kind] || !ctx.decodeAudioData) return;
  var voice = recordings[kind];
  if (!voice) {
    if (target < 0.012) return;
    voice = recordings[kind] = { lastNear:now };
  }
  voice.target = target; voice.direction = pan;
  if (target >= 0.012) voice.lastNear = now;
  if (voice.source) {
    if (now - voice.lastNear > 7) {
      stopRecording(voice);
      delete recordings[kind];
      return;
    }
    voice.gain.gain.setTargetAtTime(target, now, 0.6);
    steer(voice.pan, pan, now);
    return;
  }
  if (target < 0.012 || voice.loading || voice.failed) return;
  voice.loading = true;
  Promise.resolve().then(function () {
    var encoded = Uint8Array.from(atob(data[kind]), function (character) { return character.charCodeAt(0); });
    return ctx.decodeAudioData(encoded.buffer);
  }).then(function (buffer) {
    voice.loading = false;
    if (!buffer) { voice.failed = true; return; }
    if (quiet() || !mix.recordings || voice.target < 0.012) return;
    voice.source = loop(buffer, between(0.06, 0.87));
    voice.highpass = ctx.createBiquadFilter(); voice.highpass.type = 'highpass';
    voice.highpass.frequency.value = 135; voice.highpass.Q.value = 0.55;
    voice.gain = ctx.createGain(); voice.gain.gain.value = 0;
    voice.source.connect(voice.highpass); voice.highpass.connect(voice.gain);
    voice.pan = sendTo(voice.gain, master, voice.direction);
    voice.gain.gain.setTargetAtTime(voice.target, ctx.currentTime, 0.7);
  }).catch(function () { voice.loading = false; voice.failed = true; });
}
A.start = function () {
  if (ctx) { resumeContext(); return; }
  if (quiet()) return;
  var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  build(new AC());
  resumeContext();
};
function build(c) {
  ctx = c; master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  master.gain.linearRampToValueAtTime(0.9 * mix.volume, ctx.currentTime + 3);
  harbourBus = ctx.createGain(); harbourBus.gain.value = mix.harbour; harbourBus.connect(master);
  var brown = noiseBuf(6, true); white = noiseBuf(3, false);
  // Low running water and the higher wash trail share the two noise buffers.
  surf = waterLayer(brown, 'lowpass', 650, 0.5, 0.13, true);
  wash = waterLayer(white, 'bandpass', 1350, 0.8, 0.47, true);
  wakeWash = waterLayer(white, 'bandpass', 510, 0.55, 0.77, true);
  // wind: white noise, band-passed high and quiet
  var wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 1400; wf.Q.value = 0.6;
  windG = ctx.createGain(); windG.gain.value = 0.02; loop(white).connect(wf); wf.connect(windG); windG.connect(master);
  // Close hull laps and net splashes use the same white buffer as the wash.
  hullG = ctx.createGain(); hullG.gain.value = 0; hullPan = sendTo(hullG, master);
  splashBus = ctx.createGain(); splashTone = ctx.createBiquadFilter();
  splashTone.type = 'lowpass'; splashTone.frequency.value = 6000; splashTone.Q.value = 0.5;
  splashBus.connect(splashTone); splashTone.connect(master);
  underwater = waterLayer(brown, 'lowpass', 225, 0.55, 0.61);
  underwaterGrain = waterLayer(white, 'bandpass', 380, 0.75, 0.33);
  // A single filtered return for short reflections off the quay. No feedback.
  var echoTime = ctx.createDelay(0.25), echoTone = ctx.createBiquadFilter();
  echoTime.delayTime.value = 0.13; echoTone.type = 'lowpass'; echoTone.frequency.value = 900;
  harbourEcho = ctx.createGain(); harbourEcho.gain.value = 0;
  echoTime.connect(echoTone); echoTone.connect(harbourEcho); harbourEcho.connect(master);
  splashBus.connect(echoTime); hullG.connect(echoTime);
  gullBus = ctx.createGain(); gullBus.gain.value = 0.5; gullBus.connect(harbourBus);
  // people: many voices far off, brown noise shaped into the vowel range and swaying
  crowdF = ctx.createBiquadFilter(); crowdF.type = 'bandpass'; crowdF.frequency.value = 520; crowdF.Q.value = 1.4;
  var crowdF2 = ctx.createBiquadFilter(); crowdF2.type = 'peaking'; crowdF2.frequency.value = 1100; crowdF2.gain.value = 6; crowdF2.Q.value = 2;
  crowdG = ctx.createGain(); crowdG.gain.value = 0; loop(brown).connect(crowdF); crowdF.connect(crowdF2); crowdF2.connect(crowdG); crowdG.connect(harbourBus);
  // crickets from the land at night: short high chirps, made in tick()
  cricketG = ctx.createGain(); cricketG.gain.value = 0; cricketG.connect(harbourBus);
  buildTown();
  A.on = true;
}
// Touch and pen generally receive activation on release. Mouse and keyboard
// also use the normal game input listeners.
window.addEventListener(window.PointerEvent ? 'pointerup' : 'touchend', function (event) {
  if (event.pointerType !== 'mouse') A.start();
}, { passive:true });
document.addEventListener('visibilitychange', syncPlayback);
var nextGull = 4, nextLap = 1, nextBubble = 2, nextChirp = 1, nextBreaker = 2, nextCreak = 3, nextWhistle = 2, waveT = 0;
var nextMixAt = 0, wasUnder;
function gull(t0, pan, proximity) {
  var o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = 'triangle'; f.type = 'bandpass'; f.frequency.value = 1500 + 1000 * proximity; f.Q.value = 1.6;
  // now and then the yellow-legged gull's long call: one drawn-out cry, then a falling run of short laughing notes
  var long = Math.random() < 0.2, base = between(1050, 1680), n = long ? 6 + Math.floor(Math.random() * 4) : Math.random() < 0.26 ? 3 : 2, time = t0;
  for (var i = 0; i < n; i++) {
    var length = long ? (i ? between(0.11, 0.15) : between(0.42, 0.55)) : between(0.16, 0.30);
    var pitch = base * (long ? (i ? 1 - i * 0.028 : 1.05) : between(0.88, 1.14));
    var peak = (0.022 + 0.027 * proximity) * (long && i ? 1 - i * 0.055 : 1);
    o.frequency.setValueAtTime(pitch * 0.86, time);
    o.frequency.exponentialRampToValueAtTime(pitch * 1.22, time + 0.035);
    o.frequency.exponentialRampToValueAtTime(pitch * 0.69, time + length);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(peak, time + 0.026);
    g.gain.exponentialRampToValueAtTime(0.0001, time + length);
    time += length + (long ? (i ? between(0.05, 0.08) : 0.12) : between(0.045, 0.16));
  }
  o.connect(f); f.connect(g); sendTo(g, gullBus, pan);
  o.start(t0); o.stop(time);
}
function hullLap(t0, swell) {
  var source = ctx.createBufferSource(), tone = ctx.createBiquadFilter(), g = ctx.createGain();
  var duration = 0.19 + 0.19 * Math.random(), peak = 620 + 900 * Math.random();
  source.buffer = white;
  tone.type = 'lowpass'; tone.Q.value = 0.6;
  tone.frequency.setValueAtTime(400, t0);
  tone.frequency.exponentialRampToValueAtTime(peak, t0 + 0.03);
  tone.frequency.exponentialRampToValueAtTime(230, t0 + duration);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime((0.19 + 0.065 * Math.random()) * (0.65 + 0.35 * swell), t0 + 0.035);
  g.gain.linearRampToValueAtTime(0, t0 + duration);
  source.connect(tone); tone.connect(g); g.connect(hullG);
  source.start(t0, Math.random() * (white.duration - duration), duration);
}
function waterBurst(t0, duration, level, peak, pan) {
  var source = ctx.createBufferSource(), tone = ctx.createBiquadFilter(), g = ctx.createGain();
  source.buffer = white;
  tone.type = 'bandpass'; tone.Q.value = 0.78;
  tone.frequency.setValueAtTime(peak, t0);
  tone.frequency.exponentialRampToValueAtTime(peak * 0.32, t0 + duration);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(level, t0 + Math.min(0.033, duration * 0.18));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  source.connect(tone); tone.connect(g); sendTo(g, splashBus, pan);
  source.start(t0, between(0, white.duration - duration), duration);
}
function playerNet(phase, haul) {
  var eye = lastListener.eye, dx = haul.x - eye[0], dz = haul.z - eye[2];
  var level = falloff(Math.hypot(dx, eye[1], dz), 4, 84);
  if (level < 0.07) return;
  var t = ctx.currentTime + 0.012;
  var pan = bearing(dx, dz, Math.cos(lastListener.yaw), -Math.sin(lastListener.yaw));
  if (phase === 'cast') {
    waterBurst(t, 0.49, 0.30 * level, 2100, pan * 0.72);
    waterBurst(t + 0.077, 0.55, 0.17 * level, 1500, panValue(pan * 0.65 - 0.24));
    waterBurst(t + 0.17, 0.51, 0.16 * level, 1650, panValue(pan * 0.65 + 0.26));
  } else {
    waterBurst(t, 0.94, 0.21 * level, 690, pan * 0.63);
    waterBurst(t + 0.12, 0.32, 0.13 * level, 1450, pan * 0.74);
    waterBurst(t + 0.33, 0.38, 0.10 * level, 1170, pan * 0.62);
  }
}
var IMPACTS = {
  gull:{ reach:72, duration:0.34, tone:2200, level:0.19 },
  fish:{ reach:52, duration:0.25, tone:2600, level:0.16 },
  cast:{ reach:92, duration:0.69, tone:2000, level:0.29 },
  dolphin:{ reach:110, duration:0.56, tone:1300, level:0.31 }
};
var nextImpactAt = 0;
A.impact = function (kind, x, z, strength) {
  if (!ctx || quiet() || (ctx.state !== 'running' && !A._testing) || !lastListener) return;
  var profile = IMPACTS[kind], now = ctx.currentTime;
  if (!profile || now < nextImpactAt) return;
  var eye = lastListener.eye, dx = x - eye[0], dz = z - eye[2];
  var fade = falloff(Math.hypot(dx, eye[1], dz), 5, profile.reach);
  var level = profile.level * fade * unit(strength);
  if (level < 0.013) return;
  var side = bearing(dx, dz, Math.cos(lastListener.yaw), -Math.sin(lastListener.yaw)) * 0.82;
  nextImpactAt = now + 0.075;
  waterBurst(now + 0.012, profile.duration, level, profile.tone, side);
  if (kind === 'cast' || kind === 'dolphin') {
    waterBurst(now + 0.085, profile.duration * 0.85, level * 0.51, profile.tone * 0.81, side * 0.88);
  }
};
function chirp(t0, f, pan) {
  var o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; o.type = 'sine'; o.frequency.value = f;
  for (var i = 0; i < 3; i++) { var s = t0 + i * 0.06; g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.02, s + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.04); }
  o.connect(g); if (p) { p.pan.value = pan; g.connect(p); p.connect(cricketG); } else g.connect(cricketG); o.start(t0); o.stop(t0 + 0.22);
}
function bubble(t0, depth, strength) {
  var o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
  var f0 = between(470, 980) * (1 - 0.32 * depth), duration = between(0.055, 0.13);
  o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f0 * (1.15 + Math.random() * 0.35), t0 + duration);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.08 * strength, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  o.connect(g); sendTo(g, underwater.level, between(-0.42, 0.42)); o.start(t0); o.stop(t0 + duration + 0.01);
}
function mixScene(now, s, nearWater, swell, washSwell) {
  var above = s.under ? 0 : 1;
  var shore = WATER.shore, exposure = 0.32 + 0.68 * WATER.exposure;
  var waterBed = 0.03 * (1 - 0.86 * WATER.land * (1 - shore));
  var depth = unit(s.depth / 12);
  var textured = mix.recordings ? above * nearWater * exposure : 0;
  mixRecording('sand', textured * shore * (1 - WATER.rock * 0.72) * 0.22, WATER.shorePan * 0.63, now);
  mixRecording('rock', textured * WATER.rock * 0.27, WATER.rockPan * 0.80, now);
  // On the open beaches the surf carries a long way as a low roar, and brightens as you come down to the breakers.
  // There the wash rides the real breaker lines (surfScan): it runs up the sand after each line has broken.
  var open = WATER.open, bright = 1 - open * (0.55 - 0.75 * WATER.surfNear);
  var ws = washSwell * (1 - open) + WATER.swash * open;
  surf.level.gain.setTargetAtTime(above * ((waterBed + 0.18 * shore * exposure) * (0.42 + 0.58 * swell) + 0.15 * WATER.roar * (0.5 + 0.5 * ws)) * nearWater, now, 0.2);
  surf.tone.frequency.setTargetAtTime((460 + 720 * swell) * bright, now, 0.25);
  steer(surf.pan, (WATER.shorePan * (1 - open) + WATER.surfPan * open) * 0.57, now);
  wash.level.gain.setTargetAtTime(above * shore * shore * ws * 0.16 * (exposure * (1 - open) + open) * nearWater, now, 0.24);
  wash.tone.frequency.setTargetAtTime((1050 + 660 * ws) * (0.7 + 0.3 * bright), now, 0.25);
  steer(wash.pan, (WATER.shorePan * (1 - open) + WATER.surfPan * open) * 0.78, now);
  // everything on land through the water: only the low part reaches the swimmer
  landTone.frequency.setTargetAtTime(s.under ? 260 - 90 * depth : 16000, now, 0.12);
  landLevel.gain.setTargetAtTime(s.under ? 0.45 : 1, now, 0.2);
  var passing = WATER.passing * (above ? nearWater : 0.34 * (1 - 0.54 * depth));
  wakeWash.level.gain.setTargetAtTime(passing * (0.055 + 0.035 * swell), now, 0.28);
  wakeWash.tone.frequency.setTargetAtTime(above ? 390 + 350 * WATER.power : 190, now, 0.27);
  steer(wakeWash.pan, WATER.passingPan, now);
  mixMotor(above, passing, now);
  windG.gain.setTargetAtTime(above * (0.012 + 0.03 * Math.min(1, s.height / 200)), now, 0.5);
  underwater.level.gain.setTargetAtTime(s.under ? (0.21 - 0.045 * depth) * (0.87 + 0.13 * Math.sin(waveT * 0.57)) : 0, now, 0.24);
  underwater.tone.frequency.setTargetAtTime(190 + 65 * swell - 95 * depth, now, 0.3);
  underwaterGrain.level.gain.setTargetAtTime(s.under ? 0.038 * (1 - 0.63 * depth) * (0.72 + 0.28 * swell) : 0, now, 0.28);
  underwaterGrain.tone.frequency.setTargetAtTime(420 - 135 * depth + 70 * swell, now, 0.3);
  hullG.gain.setTargetAtTime(above * WATER.hull * nearWater, now, 0.25);
  steer(hullPan, WATER.hullPan, now);
  splashBus.gain.setTargetAtTime(s.under ? 0.55 - 0.30 * depth : 1, now, 0.2);
  splashTone.frequency.setTargetAtTime(s.under ? 490 - 240 * depth : 6000, now, 0.18);
  harbourEcho.gain.setTargetAtTime(above * nearWater * Math.max(WATER.rock, WATER.hull * 0.6) * 0.16, now, 0.31);
  gullBus.gain.setTargetAtTime(above * 0.5 * s.day, now, 0.5);
  var nearLand = 1 / (1 + Math.pow(s.height / 24, 1.35));
  var cw = above * nearLand * WATER.crowd * (0.75 + 0.25 * Math.sin(waveT * 0.31) * Math.sin(waveT * 1.7));
  crowdG.gain.setTargetAtTime(cw * 0.11, now, 0.4); crowdF.frequency.setTargetAtTime(480 + 120 * Math.sin(waveT * 2.3), now, 0.1);
  cricketG.gain.setTargetAtTime(above * nearLand * (1 - s.day) * WATER.land, now, 0.8);
}
// The visual simulation passes real frame delta and normalized shoreline and boat proximity.
A.tick = function (dt, s) {
  A._last = s;
  if (!ctx || quiet() || (ctx.state !== 'running' && !A._testing)) return;
  var now = ctx.currentTime, wasAtSea = Boolean(lastListener);
  sampleWorld(s.world, s, now);
  waveT += dt;
  var swell = 0.5 + 0.34 * Math.sin(waveT * 0.94) + 0.16 * Math.sin(waveT * 0.41 + 1.2);
  var washSwell = Math.pow(0.5 + 0.34 * Math.sin(waveT * 0.94 - 0.85) + 0.16 * Math.sin(waveT * 0.41 + 1), 2);
  var nearWater = 1 / (1 + Math.pow(s.height / 29, 1.55));
  if (now >= nextMixAt || wasUnder !== s.under) {
    mixScene(now, s, nearWater, swell, washSwell);
    nextMixAt = now + 0.05;
    if (wasUnder !== undefined && wasUnder !== s.under && wasAtSea && s.world) {
      if (s.under) {
        bubble(now + 0.095, 0, 0.62);
        bubble(now + 0.19, 0.12, 0.45);
        nextBubble = between(1.6, 2.5);
      } else waterBurst(now + 0.02, 0.38, 0.11, 1940, 0);
    }
    wasUnder = s.under;
  }
  if ((nextChirp -= dt) < 0) {
    nextChirp = between(0.35, 1.10);
    if (mix.harbour > 0 && !s.under && s.day < 0.5 && WATER.land > 0.05) chirp(now + 0.02, between(4200, 5100), between(-0.7, 0.7));
  }
  if ((nextGull -= dt) < 0) {
    nextGull = WATER.bird > 0.45 ? between(2.1, 5.1) : between(5, 11);
    if (mix.harbour > 0 && !s.under && s.day > 0.3 && (WATER.bird > 0.05 || !s.world)) {
      gull(now + 0.045, panValue(WATER.birdPan * 0.74 + between(-0.15, 0.15)), WATER.bird);
    }
  }
  if ((nextLap -= dt) < 0) {
    nextLap = between(0.56, 1.68);
    if (!s.under && WATER.hull * nearWater > 0.10) hullLap(now + 0.02, swell);
  }
  if ((nextBreaker -= dt) < 0) {
    nextBreaker = between(1.5, 4.6);
    var spray = WATER.rock * nearWater * WATER.exposure;
    if (!s.under && spray > 0.08 && swell > 0.4 && !(s.world && s.world.spray)) {   // the arms' real breaks come from sprayScan
      waterBurst(now + 0.018, between(0.47, 0.77), 0.20 * spray, 1180 + 680 * swell, WATER.rockPan);
    }
  }
  if (s.under) snaps(now, s); else nextSnapAt = 0;
  // a mooring line taking the strain as the boat rides up, or a tyre fender squeezed against the next hull
  if ((nextCreak -= dt) < 0) {
    nextCreak = between(1.8, 6.5);
    var moored = WATER.hull * nearWater * (0.5 + 0.5 * swell);
    if (mix.harbour > 0 && !s.under && moored > 0.12) creak(now + 0.03, 0.05 * moored, panValue(WATER.hullPan + between(-0.3, 0.3)), Math.random() < 0.3);
  }
  // dolphins close by under the water: a whistle, or a train of clicks
  if ((nextWhistle -= dt) < 0) {
    nextWhistle = between(0.7, 3.2);
    if (s.under && WATER.dolphin > 0.05) dolphinCall(now + 0.02, WATER.dolphin, WATER.dolphinPan);
  }
  townTick(now, dt, s);
  if ((nextBubble -= dt) < 0) {
    var depth = unit(s.depth / 12);
    nextBubble = between(0.9, 3.2) + 1.6 * depth;
    if (s.under) {
      bubble(now + 0.02, depth, between(0.46, 0.85));
      if (Math.random() < 0.38 - 0.20 * depth) bubble(now + between(0.07, 0.18), depth, 0.46);
    }
  }
};
// snapping shrimp: the dry crackle of a living bottom, thick over rock, softer in the seagrass, almost gone over bare sand
var nextSnapAt = 0;
function snaps(now, s) {
  if (!s.under) return;
  var rate = 1.5 + 34 * WATER.reef + 16 * WATER.grass;
  while (nextSnapAt < now + 0.25) {
    nextSnapAt = Math.max(nextSnapAt, now) - Math.log(1 - Math.random()) / rate;
    var t0 = nextSnapAt, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), dur = between(0.004, 0.011), lv = between(0.012, 0.05) * Math.pow(Math.random(), 1.6) * 2.2;
    n.buffer = white; f.type = 'bandpass'; f.frequency.value = between(2800, 6800); f.Q.value = between(0.9, 2.2);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(lv, t0 + 0.0012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    n.connect(f); f.connect(g); sendTo(g, master, between(-0.8, 0.8)); n.start(t0, Math.random() * (white.duration - 0.05)); n.stop(t0 + dur + 0.01);
  }
}
// the net going over and the purse closing: a burst of white water
A.splash = function (delay) {
  if (!ctx || quiet() || ctx.state !== 'running') return;
  var t0 = ctx.currentTime + (delay || 0), n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  n.buffer = white; f.type = 'bandpass'; f.frequency.setValueAtTime(1800, t0); f.frequency.exponentialRampToValueAtTime(500, t0 + 1.0); f.Q.value = 0.8;
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.1);
  n.connect(f); f.connect(g); g.connect(splashBus); n.start(t0, Math.random() * (white.duration - 1.2)); n.stop(t0 + 1.2);
};
// =====================================================================================================================
// The town and the shore round the listener. Every voice below stands somewhere in the world and is heard through the
// distance (the air takes the highs first), through the buildings in between (a lowpass and a drop) and, under the
// sea, only as a low murmur. A voice is built only while it is among the loudest few (MAXV) and is torn down when it
// falls out; short one-off sounds share a second budget (MAXSHOTS). Nothing here is a recording.
// =====================================================================================================================
var PHONE = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || Boolean(window.matchMedia && matchMedia('(pointer:coarse)').matches);
var MAXV = PHONE ? 5 : 8, MAXSHOTS = PHONE ? 9 : 14, shotEnds = [];
var landBus, landTone, landLevel, verbIn, genWave, pulseWave, oudWave, crackleBuf, clickBuf;
var L = { ok:false, x:0, y:0, z:0, rx:1, rz:0, dx:0.5, night:0, under:false, wt:0, adhan:0, cheer:null, lastDx:null,
  eve:0, nextTown:0, genAt:0, plan:null, wed:null, world:null };
var FEAT = [];
function smooth01(u) { u = unit(u); return u * u * (3 - 2 * u); }
function hash1(n) { var h = Math.sin(n * 127.1 + 311.7) * 43758.5453; return h - Math.floor(h); }
function rngOf(seed) { var s = (Math.floor(seed * 9301 + 49297) * 2654435761) >>> 0 || 1; return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
function pick(r, list) { return list[Math.floor(r() * list.length)]; }
function wave(amps) { return ctx.createPeriodicWave(new Float32Array(amps.length), new Float32Array(amps)); }
function buildTown() {
  // a soft limiter on the whole mix, so a close firework or a breaker under the listener never clips
  var lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 6; lim.attack.value = 0.004; lim.release.value = 0.3;
  master.disconnect(); master.connect(lim); lim.connect(ctx.destination);
  landBus = ctx.createGain(); landTone = ctx.createBiquadFilter(); landLevel = ctx.createGain();
  landTone.type = 'lowpass'; landTone.frequency.value = 16000; landTone.Q.value = 0.4;
  landBus.connect(landTone); landTone.connect(landLevel); landLevel.connect(harbourBus);
  // the town's echo: three filtered feedback delays, the walls throwing a call or a bang back a few times
  verbIn = ctx.createGain(); var verbOut = ctx.createGain(); verbOut.gain.value = 0.3; verbOut.connect(landBus);
  [0.137, 0.211, 0.293].forEach(function (d, i) {
    var dl = ctx.createDelay(0.5), lp = ctx.createBiquadFilter(), fb = ctx.createGain();
    dl.delayTime.value = d; lp.type = 'lowpass'; lp.frequency.value = 1900 - i * 350; fb.gain.value = 0.5 - i * 0.05;
    verbIn.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(verbOut);
  });
  // a small generator engine at 3000 rpm: 25 Hz firing with its alternator's 50 Hz and their harmonics strong
  var g = [0];
  for (var h = 1; h <= 30; h++) g.push(h === 1 ? 0.55 : h === 2 ? 1 : h === 3 ? 0.5 : h === 4 ? 0.75 : h === 6 ? 0.4 : (h % 2 ? 0.7 : 1.1) / h);
  genWave = wave(g);
  // a train of pops: the single-cylinder engine's exhaust beat
  var p = [0]; for (h = 1; h <= 56; h++) p.push(1 / (1 + h / 22)); pulseWave = wave(p);
  oudWave = wave([0, 1, 0.62, 0.5, 0.3, 0.26, 0.14, 0.1, 0.07, 0.05, 0.03]);
  // fireworks' crackle: sparse sharp pops thinning out
  var n = Math.floor(ctx.sampleRate * 1.4), d;
  crackleBuf = ctx.createBuffer(1, n, ctx.sampleRate); d = crackleBuf.getChannelData(0);
  for (var i = 0; i < n; i++) if (Math.random() < 0.0022 * (1 - i / n)) { var a = between(0.3, 1) * (Math.random() < 0.5 ? -1 : 1); for (var j = 0; j < 40 && i + j < n; j++) d[i + j] += a * Math.exp(-j / 6); }
  // a dolphin's echolocation train: clicks coming faster as it closes on something
  n = Math.floor(ctx.sampleRate * 0.9); clickBuf = ctx.createBuffer(1, n, ctx.sampleRate); d = clickBuf.getChannelData(0);
  for (var tt = 0.01, rate = 25; tt < 0.85; tt += 1 / rate, rate = Math.min(260, rate * 1.09)) { var k0 = Math.floor(tt * ctx.sampleRate); for (j = 0; j < 24; j++) d[k0 + j] = (j % 2 ? -1 : 1) * Math.exp(-j / 4); }
}

// ---------- where a sound is, for the listener ----------
var OCC = null;
function occGrid() {
  var D = window.BAHR_MAP, c = 25, x0 = -650, z0 = 60, nx = 76, nz = 42, grid = new Float32Array(nx * nz);
  ((D && D.buildings) || []).forEach(function (b) {
    var q = b[1] && b[1][0]; if (!q) return;
    var a = Infinity, bb = -Infinity, cc = Infinity, dd = -Infinity;
    for (var i = 0; i < q.length; i += 2) { a = Math.min(a, q[i]); bb = Math.max(bb, q[i]); cc = Math.min(cc, q[i + 1]); dd = Math.max(dd, q[i + 1]); }
    var ix = Math.floor(((a + bb) / 2 - x0) / c), iz = Math.floor(((cc + dd) / 2 - z0) / c);
    if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) return;
    grid[iz * nx + ix] = Math.min(1, grid[iz * nx + ix] + (bb - a) * (dd - cc) * 0.65 / (c * c) * Math.min(1.5, (b[0] || 6) / 8));
  });
  OCC = { c:c, x0:x0, z0:z0, nx:nx, nz:nz, g:grid };
}
function density(x, z) {
  var ix = Math.floor((x - OCC.x0) / OCC.c), iz = Math.floor((z - OCC.z0) / OCC.c);
  if (ix >= 0 && iz >= 0 && ix < OCC.nx && iz < OCC.nz) return OCC.g[iz * OCC.nx + ix];
  // beyond the mapped streets: the far town and the camp, built up wherever there is land well back from the sea
  return L.world && z > 240 && L.world.groundY(x, z) > 2 ? 0.4 : 0;
}
function occlusion(x1, z1, y1) {
  if (!OCC) occGrid();
  var dx = x1 - L.x, dz = z1 - L.z, d = Math.hypot(dx, dz);
  if (d < 20) return 0;
  var n = Math.min(24, Math.ceil(d / 14)), sum = 0;
  for (var i = 1; i < n; i++) {
    var u = i / n; if (u * d < 9 || (1 - u) * d < 9) continue;
    sum += density(L.x + dx * u, L.z + dz * u) * d / n;
  }
  // from up high, or from a minaret or a rocket in the sky, the sound comes over the roofs
  return (1 - Math.exp(-sum / 45)) * (1 - smooth01((Math.max(L.y, y1 || 0) - 10) / 45));
}
function hear(x, z, y, reach, r0) {
  var dx = x - L.x, dz = z - L.z, flat = Math.hypot(dx, dz), d = Math.hypot(flat, (y || 1.5) - L.y);
  reach *= 1 + 0.3 * L.night;   // the town is quieter at night: things carry
  if (d > reach) return null;
  var occ = occlusion(x, z, y);
  return { d:d, occ:occ,
    k:Math.min(1, r0 / Math.max(1, d)) * (1 - smooth01((d - reach * 0.55) / (reach * 0.45))) * (1 - 0.6 * occ),
    cut:Math.min(16000, 14000 / (1 + d / 140)) * (1 - 0.8 * occ) + 160,
    pan:(dx * L.rx + dz * L.rz) / Math.max(4, flat) * 0.85 * smooth01(flat / 6) };
}

// ---------- voices and one-off sounds ----------
function voiceShell(dest) {
  var v = { g:ctx.createGain(), lp:ctx.createBiquadFilter(), srcs:[], extra:[], at:0 };
  v.g.gain.value = 0; v.lp.type = 'lowpass'; v.lp.Q.value = 0.5; v.lp.frequency.value = 5000;
  v.g.connect(v.lp); v.pan = sendTo(v.lp, dest || landBus);
  return v;
}
function wet(v, level) { var w = ctx.createGain(); w.gain.value = level; v.lp.connect(w); w.connect(verbIn); v.extra.push(w); }
function killVoice(v) {
  v.srcs.forEach(function (s) { try { s.stop(); } catch (e) {} s.disconnect(); });
  v.g.disconnect(); v.lp.disconnect(); if (v.pan) v.pan.disconnect();
  v.extra.forEach(function (n) { n.disconnect(); });
}
function shotOK(n) {
  var now = ctx.currentTime;
  if (shotEnds.length) shotEnds = shotEnds.filter(function (e) { return e > now; });
  return shotEnds.length + (n || 1) <= MAXSHOTS;
}
function track(end) { shotEnds.push(end); }
function out(g, o) {
  sendTo(g, o.dest || landBus, o.pan || 0);
  if (o.wet) { var w = ctx.createGain(); w.gain.value = o.wet; g.connect(w); w.connect(verbIn); }
}
function noiseHit(t, o) {   // {dur, lvl, type, f0, f1, q, pan, dest, buf, attack, wet}
  if (!shotOK() || !(o.lvl > 0.0004)) return;
  var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), b = o.buf || white;
  s.buffer = b; f.type = o.type || 'bandpass'; f.Q.value = o.q || 0.8;
  f.frequency.setValueAtTime(o.f0, t); if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.lvl, t + (o.attack || 0.006));
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  s.connect(f); f.connect(g); out(g, o);
  var off = 0; if (b === white) { if (o.dur > b.duration - 0.1) s.loop = true; else off = Math.random() * (b.duration - o.dur - 0.05); }
  s.start(t, off); s.stop(t + o.dur + 0.05); track(t + o.dur + 0.05);
}
function toneHit(t, o) {   // {f0, f1, glide, dur, lvl, type, pan, dest, attack, lp, wet}
  if (!shotOK() || !(o.lvl > 0.0004)) return;
  var s = ctx.createOscillator(), g = ctx.createGain(), last = s;
  s.type = o.type || 'sine';
  s.frequency.setValueAtTime(o.f0, t); if (o.f1) s.frequency.exponentialRampToValueAtTime(o.f1, t + (o.glide || o.dur));
  if (o.lp) { last = ctx.createBiquadFilter(); last.type = 'lowpass'; last.frequency.value = o.lp; s.connect(last); }
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.lvl, t + (o.attack || 0.005));
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  last.connect(g); out(g, o); s.start(t); s.stop(t + o.dur + 0.05); track(t + o.dur + 0.05);
}
// a voice: a buzzing source through two or three vowel resonances, with a hiss for the consonants
var VOW = { a:[700, 1220, 2600], aa:[800, 1380, 2650], i:[310, 2200, 2950], e:[470, 1900, 2550], u:[350, 800, 2350], o:[520, 950, 2450] };
var CONS = { kh:[1500, 0.5, 0.06], s:[5200, 0.32, 0.08], sh:[2900, 0.4, 0.08], t:[3800, 0.55, 0.012], k:[2100, 0.5, 0.02], h:[1300, 0.22, 0.05], f:[4200, 0.2, 0.05] };
function makeFormant(nf, noisy, dest, verb) {
  var v = voiceShell(dest), src = ctx.createOscillator(), vib = ctx.createOscillator(), vibG = ctx.createGain(), amp = ctx.createGain();
  src.type = 'sawtooth'; src.frequency.value = 180; vib.frequency.value = 5.4; vibG.gain.value = 0; amp.gain.value = 0;
  vib.connect(vibG); vibG.connect(src.frequency); src.connect(amp);
  v.f = []; var qs = [6, 9, 12], lv = [3, 2.2, 1.2];
  for (var k = 0; k < nf; k++) {
    var bp = ctx.createBiquadFilter(), fg = ctx.createGain();
    bp.type = 'bandpass'; bp.frequency.value = VOW.a[k]; bp.Q.value = qs[k]; fg.gain.value = lv[k];
    amp.connect(bp); bp.connect(fg); fg.connect(v.g); v.f.push(bp);
  }
  if (noisy) {
    var ns = loop(white, Math.random()), nb = ctx.createBiquadFilter(), ng = ctx.createGain();
    nb.type = 'bandpass'; nb.Q.value = 1.6; ng.gain.value = 0; ns.connect(nb); nb.connect(ng); ng.connect(v.g);
    v.nb = nb; v.ng = ng; v.srcs.push(ns);
  }
  src.start(); vib.start(); v.srcs.push(src, vib); v.src = src; v.vibG = vibG; v.amp = amp;
  if (verb) wet(v, verb);
  return v;
}
function vowel(v, t, name, scale, tc) { var F = VOW[name] || VOW.a; for (var k = 0; k < v.f.length; k++) v.f[k].frequency.setTargetAtTime(F[k] * (scale || 1), t, tc || 0.02); }
function consonant(v, t, kind, lvl) {
  var c = CONS[kind]; if (!c || !v.ng) return 0;
  v.nb.frequency.setValueAtTime(c[0], t); v.ng.gain.setValueAtTime(0, t);
  v.ng.gain.linearRampToValueAtTime(c[1] * lvl, t + 0.01); v.ng.gain.setTargetAtTime(0, t + c[2], 0.012);
  return c[2] * 0.8;
}
// one syllable: consonant, then the vowel sung from f0 toward f1
function syll(v, t, dur, f0, f1, vw, lvl, c, scale) {
  var lead = c ? consonant(v, t, c, lvl) : 0; t += lead; dur = Math.max(0.05, dur - lead);
  v.src.frequency.setTargetAtTime(f0, t, 0.012);
  if (f1 && f1 !== f0) v.src.frequency.setTargetAtTime(f1, t + dur * 0.35, dur * 0.3);
  vowel(v, t, vw, scale);
  v.amp.gain.setTargetAtTime(lvl, t, 0.014); v.amp.gain.setTargetAtTime(0, t + dur * 0.8, 0.03);
  return t + dur;
}
// a struck thing (a gas bottle, a coffee cup): a few ringing partials, each struck and left to die away
function makeStruck(parts, base, dest) {
  var v = voiceShell(dest); v.p = []; v.base = base;
  parts.forEach(function (q) {
    var o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = base * q[0]; g.gain.value = 0;
    o.connect(g); g.connect(v.g); o.start(); v.srcs.push(o); v.p.push({ o:o, g:g, r:q[0], a:q[1] * 0.45, d:q[2] });
  });
  return v;
}
function strike(v, t, lvl, tune, damp) {
  v.p.forEach(function (p, i) {
    p.o.frequency.setValueAtTime(v.base * p.r * (tune || 1) * (1 + (i ? between(-0.004, 0.004) : 0)), t);
    p.g.gain.setValueAtTime(p.a * lvl, t); p.g.gain.setTargetAtTime(0, t + 0.001, p.d * (damp || 1));
  });
}
// a hand drum: the deep doum from a falling sine, the bright tek from a band of noise
function addDrum(v) {
  var o = ctx.createOscillator(), og = ctx.createGain(), n = loop(white, Math.random()), nb = ctx.createBiquadFilter(), ng = ctx.createGain();
  o.frequency.value = 80; og.gain.value = 0; o.connect(og); og.connect(v.g);
  nb.type = 'bandpass'; nb.frequency.value = 3000; nb.Q.value = 1.2; ng.gain.value = 0; n.connect(nb); nb.connect(ng); ng.connect(v.g);
  o.start(); v.srcs.push(o, n); v.dO = o; v.dG = og; v.tB = nb; v.tG = ng;
}
function doum(v, t, f, lvl, len) {
  v.dO.frequency.setValueAtTime(f * 1.9, t); v.dO.frequency.exponentialRampToValueAtTime(f, t + 0.045);
  v.dG.gain.setValueAtTime(lvl, t); v.dG.gain.setTargetAtTime(0, t + 0.008, len || 0.11);
}
function tek(v, t, f, lvl, len) { v.tB.frequency.setValueAtTime(f, t); v.tG.gain.setValueAtTime(lvl, t); v.tG.gain.setTargetAtTime(0, t + 0.002, len || 0.025); }

// ---------- the budget: the loudest few voices live ----------
function feature(o) { o.level = 0; o.v = null; FEAT.push(o); return o; }
function manage(now) {
  var on = [], i, f;
  for (i = 0; i < FEAT.length; i++) {
    f = FEAT[i]; f.h = null;
    f.level = L.ok && mix.harbour > 0 ? f.want(now) || 0 : 0;
    if (f.level > 0.002 && f.h) on.push(f);
  }
  on.sort(function (a, b) { return b.level * (b.prio || 1) - a.level * (a.prio || 1); });
  if (on.length > MAXV) on.length = MAXV;
  for (i = 0; i < FEAT.length; i++) {
    f = FEAT[i]; var v = f.v;
    if (on.indexOf(f) >= 0) {
      if (!v) { var c0 = A._count ? A._count() : 0; v = f.v = f.make(); v.n = A._count ? A._count() - c0 : 0; v.at = now + 0.05; }
      if (v.dying) { v.dying = 0; v.at = Math.max(v.at, now + 0.05); }
      v.g.gain.setTargetAtTime(f.level, now, f.tc || 0.25);
      v.lp.frequency.setTargetAtTime(Math.min(f.h.cut, f.cap || 16000), now, 0.25);
      steer(v.pan, f.h.pan, now);
      if (v.at < now) v.at = now + 0.03;
      f.drive(v, now);
    } else if (v) {
      if (!v.dying) { v.dying = now; v.g.gain.setTargetAtTime(0, now, 0.3); }
      else if (now - v.dying > 1.6) { killVoice(v); f.v = null; }
    }
  }
}

// ---------- the power rota: generators in the districts whose mains are off ----------
var DIST = {};
function district(cx, cz) {
  var key = cx + ',' + cz, d = DIST[key];
  if (d) return d;
  d = DIST[key] = { key:key, cx:cx, cz:cz, x:(cx + 0.5) * 380, z:(cz + 0.5) * 300, pop:0, p:undefined, fade:0, start:0 };
  // how lived-in it is: the share of its ground that is land well back from the water
  var land = 0;
  for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) {
    var x = cx * 380 + (i + 0.5) * 95, z = cz * 300 + (j + 0.5) * 75;
    if (L.world.groundY(x, z) > 1.5 && z > 150) land++;
  }
  d.pop = land / 16;
  return d;
}
var GENS = [], genPick = [null, null];
function genScan(now, natural) {
  var S = window.STREETS; if (!S || !S.powered) return;
  var cx0 = Math.floor(L.x / 380), cz0 = Math.floor(L.z / 300), list = [];
  for (var i = -2; i <= 2; i++) for (var j = -2; j <= 2; j++) {
    var d = district(cx0 + i, cz0 + j); if (d.pop < 0.1) continue;
    var p = S.powered(d.cx, d.cz, L.dx);
    // nearest point of the district to the listener, then a little in: its generators are spread through it
    var nx = Math.max(d.cx * 380, Math.min((d.cx + 1) * 380, L.x)), nz = Math.max(d.cz * 300, Math.min((d.cz + 1) * 300, L.z));
    d.nx = nx + (d.x - nx) * 0.25; d.nz = nz + (d.z - nz) * 0.25;
    if (d.p !== undefined && p !== d.p && natural) switchOver(d, p, now);
    d.p = p;
    if (!p || now < d.fade) list.push(d);
  }
  list.forEach(function (d) { var h = hear(d.nx, d.nz, 3, 900, 40); d.h = h; d.lv = h ? h.k * d.pop : 0; });
  list.sort(function (a, b) { return b.lv - a.lv; });
  // keep each slot on its district while it stays among the two loudest
  var top = list.slice(0, 2);
  genPick = genPick.map(function (d) { return d && top.indexOf(d) >= 0 ? d : null; });
  top.forEach(function (d) { if (genPick.indexOf(d) < 0) genPick[genPick[0] ? 1 : 0] = d; });
}
function switchOver(d, powered, now) {
  var h = hear(d.nx, d.nz, 3, 700, 40); if (!h || h.k < 0.02) return;
  var t = now + 0.05;
  if (powered) {
    // the mains are back: a relay's clack, fridges and fans humming up, the generators stopped one by one, and the children
    d.fade = now + 9; d.stopAt = t;
    noiseHit(t, { dur:0.09, lvl:0.25 * h.k, type:'bandpass', f0:1800, q:2, pan:h.pan });
    toneHit(t + 0.1, { f0:100, dur:3.2, attack:0.6, lvl:0.03 * h.k, pan:h.pan });
    if (L.dx > 0.27 && L.dx < 0.96) L.cheer = { t:now + between(1.2, 2.2), x:d.nx, z:d.nz };
  } else {
    // the mains go: the hum dies, a moment's quiet, then the pull-cords and the generators catching one after another
    d.start = now; d.stopAt = 0;
    toneHit(t, { f0:100, f1:55, dur:0.8, lvl:0.035 * h.k, pan:h.pan });
    noiseHit(t, { dur:0.07, lvl:0.2 * h.k, type:'bandpass', f0:1500, q:2, pan:h.pan });
    for (var i = 0; i < 3; i++) {
      var tp = t + 1.1 + i * between(1.1, 1.9);
      toneHit(tp, { type:'sawtooth', f0:11, f1:34, glide:0.35, dur:0.42, lvl:0.12 * h.k, lp:Math.min(900, h.cut), pan:panValue(h.pan + between(-0.3, 0.3)) });
    }
  }
}
for (var gi = 0; gi < 2; gi++) (function (slot) {
  GENS.push(feature({ name:'generator' + slot, prio:1.3,
    want:function (now) {
      if (slot === 0 && now >= L.genAt) { L.genAt = now + 0.25; genScan(now, L.natural); }
      var d = genPick[slot]; this.d = d;
      if (!d || !d.h || L.under) return 0;
      this.h = d.h;
      return 0.13 * d.lv * (0.35 + 0.65 * L.night);
    },
    make:function () {
      var v = voiceShell(), d = this.d, sum = ctx.createGain(); sum.gain.value = 1; sum.connect(v.g); v.extra.push(sum);
      v.o = []; v.og = []; v.key = d.key;
      var starting = d.start && L.now - d.start < 2;
      [24.6, 25.4, 26.3].forEach(function (f, i) {
        var o = ctx.createOscillator(), g = ctx.createGain(); o.setPeriodicWave(genWave); o.frequency.value = f * between(0.99, 1.01);
        g.gain.value = starting ? 0 : 0.42; o.connect(g); g.connect(sum); o.start(); v.srcs.push(o); v.o.push(o); v.og.push(g);
        if (starting) g.gain.setTargetAtTime(0.42, d.start + 1.5 + i * 1.5, 0.25);
      });
      // the clatter of the engines, beating with the first of them
      var n = loop(white, Math.random()), nb = ctx.createBiquadFilter(), ng = ctx.createGain(), am = ctx.createGain();
      nb.type = 'bandpass'; nb.frequency.value = 1150; nb.Q.value = 0.9; ng.gain.value = 0.05; am.gain.value = 0.05;
      n.connect(nb); nb.connect(ng); ng.connect(sum); v.o[0].connect(am); am.connect(ng.gain); v.srcs.push(n);
      return v;
    },
    drive:function (v, now) {
      var d = this.d;
      if (d && v.key !== d.key) {   // the slot has moved to another district: its engines as they are now
        v.key = d.key; v.stopped = false; v.og.forEach(function (g) { g.gain.setTargetAtTime(0.42, now, 0.4); });
      }
      if (d && d.stopAt && !v.stopped) {   // one by one the engines run down and stop
        v.stopped = true;
        v.o.forEach(function (o, i) { var t = d.stopAt + 0.6 + i * between(0.9, 1.6); o.frequency.setTargetAtTime(o.frequency.value * 0.4, t, 0.5); v.og[i].gain.setTargetAtTime(0, t, 0.35); });
      }
      if (!v.stopped && now > (v.wander || 0)) {   // governors hunting
        v.wander = now + between(1.5, 4);
        v.o.forEach(function (o) { o.frequency.setTargetAtTime(25.3 * between(0.965, 1.035), now, 0.8); });
      }
    } }));
})(gi);

// ---------- the dawn auction on the quay ----------
var AUCTION = feature({ name:'auction', prio:1.5,
  want:function () {
    var A0 = window.CROWD && CROWD.AUC;
    if (!A0 || L.under || L.dx < 0.19 || L.dx > 0.36 || L.adhan > 0.3) return 0;
    var h = hear(A0[0], A0[1], 1.7, 170, 6); if (!h) return 0; this.h = h; this.x = A0[0]; this.z = A0[1];
    return 0.3 * h.k * smooth01((L.dx - 0.19) / 0.012) * smooth01((0.36 - L.dx) / 0.012);
  },
  make:function () { var v = makeFormant(3, true, landBus, 0.1); v.f0 = between(160, 178); v.k = Math.ceil(L.wt / PHRASE); v.step = 0; return v; },
  drive:function (v, now) {
    // the caller swings his arm once a phrase (crowd.js: sin(t * 2.2)); each swing, a price, sung fast and repeated
    var k = Math.ceil(L.wt / PHRASE), t = now + (k * PHRASE - L.wt);
    if (k > v.k && t - now < 0.4) { v.k = k; aucPhrase(v, Math.max(t, now + 0.02), k); }
    if (now > (v.next || 0)) {   // the porters set down crates of fish on the quay, and the ice is shovelled over them
      v.next = now + between(1.6, 4.5);
      var a = between(0, 6.28), r = between(4, 13), h = hear(this.x + Math.cos(a) * r, this.z + Math.sin(a) * r, 0.5, 120, 4);
      if (h) {
        if (Math.random() < 0.7) {
          noiseHit(now + 0.05, { dur:0.16, lvl:0.32 * h.k, type:'lowpass', f0:Math.min(420, h.cut), q:1.1, pan:h.pan });
          noiseHit(now + 0.07, { dur:0.09, lvl:0.12 * h.k, type:'bandpass', f0:Math.min(1300, h.cut), q:2.2, pan:h.pan });
        } else noiseHit(now + 0.05, { dur:between(0.35, 0.6), lvl:0.07 * h.k, attack:0.08, type:'bandpass', f0:Math.min(3400, h.cut), f1:2200, q:1.4, pan:h.pan });
      }
      if (WATER.bird < 0.4 && Math.random() < 0.3 && L.dx > 0.21) gull(now + 0.1, panValue(between(-0.6, 0.6)), 0.4);   // the gulls that follow the fish in
    }
  } });
var PHRASE = 2 * Math.PI / 2.2;
function aucWord(r) {
  var n = r() < 0.6 ? 2 : 3, w = [];
  for (var i = 0; i < n; i++) w.push({ c:pick(r, ['kh', 's', 't', 'sh', 'k', 'h', null, null, 't', 's']), v:pick(r, ['a', 'aa', 'i', 'u', 'e', 'aa', 'a']) });
  return w;
}
function aucPhrase(v, t, k) {
  var r = rngOf(k * 13.7 + 5), sold = k % 7 === 6;
  if (!v.word || r() < 0.35) { v.word = aucWord(r); v.step = Math.min(6, v.step + 1); }
  var base = v.f0 * Math.pow(2, v.step / 12), lv = 0.9, reps = sold ? 1 : 2 + (r() < 0.45 ? 1 : 0);
  t = syll(v, t, 0.16, base * 1.18, base, r() < 0.5 ? 'a' : 'e', lv * 0.8, r() < 0.5 ? 'h' : null);   // the call-in
  for (var rep = 0; rep < reps; rep++) {
    v.word.forEach(function (sy, i) {
      var last = rep === reps - 1 && i === v.word.length - 1;
      t = syll(v, t, last ? 0.34 : between(0.12, 0.17), base * (i === 0 ? 1.12 : 1), last ? base * 0.84 : base * (i === 0 ? 1.05 : 1), sy.v, lv, sy.c);
    });
    t += 0.04;
  }
  if (sold) {   // sold: a long rising-falling cry, a clap, and the price starts again for the next box
    t = syll(v, t + 0.05, 0.62, base * 1.3, base * 0.78, 'aa', lv, 'kh');
    var h = AUCTION.h; if (h) noiseHit(t, { dur:0.05, lvl:0.3 * h.k, type:'bandpass', f0:Math.min(1400, h.cut), q:1.3, pan:h.pan });
    v.word = null; v.step = 0;
  }
}

// ---------- the calls to prayer ----------
// Several mosques, each muezzin starting in his own time and heard after the sound has crossed the town, through
// loudspeakers on the minarets: sustained melodic lines on open vowels, in the maqam of the hour. No words.
var MOSQUES = [[-115, 296], [702, 290], [351, 894], [1350, 560], [600, 1900], [-560, 760]];
var MAQAM = { bayati:[0, 150, 300, 500, 700, 800, 1000, 1200, 1350, 1500], rast:[0, 200, 350, 500, 700, 900, 1050, 1200, 1400, 1550],
  hijaz:[0, 100, 400, 500, 700, 800, 1000, 1200, 1300, 1600] };
var PRAYERS = [{ at:0.15, m:'bayati', fajr:true }, { at:0.505, m:'rast' }, { at:0.64, m:'bayati' }, { at:0.787, m:'hijaz' }, { at:0.875, m:'rast' }];
function adhanNotes(maqam, tonic, r, fajr) {
  var S = MAQAM[maqam], notes = [], t = 0;
  function deg(x) { x = Math.max(0, Math.min(S.length - 1, x)); return tonic * Math.pow(2, S[x] / 1200); }
  (fajr ? [0, 2, 4, 4, 5, 3, 0] : [0, 2, 4, 5, 3, 0]).forEach(function (c, p, all) {
    notes.push({ t:t, f:deg(c - 1), d:0.2, v:'a', a:0.6 }); t += 0.2;
    var hold = between(0.8, 1.25); notes.push({ t:t, f:deg(c), d:hold, v:'aa', a:1, vib:1 }); t += hold;
    for (var i = 0, n = 3 + Math.floor(r() * 3), cur = c; i < n; i++) {   // the ornament: a short run turning round the held note
      cur = i === n - 1 ? c - 1 : Math.max(0, Math.min(c + 2, cur + (r() < 0.5 ? -1 : 1)));
      var dd = between(0.13, 0.2); notes.push({ t:t, f:deg(cur), d:dd, v:i % 3 === 2 ? 'a' : 'aa', a:0.85 }); t += dd;
    }
    var cad = between(0.75, 1.05); notes.push({ t:t, f:deg(p === all.length - 1 ? 0 : Math.max(0, c - 2 + Math.round(r()))), d:cad, v:'o', a:0.8, vib:1, fade:1 }); t += cad;
    t += between(0.8, 1.2);   // the pause, filled by the echo off the town
  });
  return { notes:notes, dur:t };
}
function startAdhan(now, prayer) {
  var list = MOSQUES.map(function (m, i) { return { m:m, i:i, d:Math.hypot(m[0] - L.x, m[1] - L.z) }; })
    .filter(function (q) { return q.d < 2600; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 3);
  var offs = [0.4, between(2.4, 3.6), between(4.6, 6.4)];
  L.plan = { prayer:prayer, voices:list.map(function (q, n) {
    var r = rngOf(q.i * 7 + prayer.at * 1000), tonic = 150 + q.i * 7 + r() * 18, A = adhanNotes(prayer.m, tonic, r, prayer.fajr);
    var t0 = now + offs[n] + q.d / 343;   // sound takes its time across the town: a mosque a kilometre off comes in three seconds later
    return { m:q.m, t0:t0, notes:A.notes, end:t0 + A.dur };
  }) };
  L.plan.end = Math.max.apply(null, L.plan.voices.map(function (v) { return v.end; }));
}
for (var ai = 0; ai < 3; ai++) (function (slot) {
  feature({ name:'adhan' + slot, prio:3, tc:0.4,
    want:function (now) {
      var P = L.plan && L.plan.voices[slot]; this.P = P;
      if (!P || now > P.end + 2.5) return 0;
      var h = hear(P.m[0], P.m[1], 32, 3200, 90); if (!h) return 0; this.h = h;
      return 0.38 * Math.max(h.k, 0.05);
    },
    make:function () { var v = makeFormant(2, false, landBus, 0.5); v.P = null; return v; },
    drive:function (v, now) {
      if (v.P === this.P) return;
      v.P = this.P;
      this.P.notes.forEach(function (n) {
        var t = v.P.t0 + n.t; if (t < now) return;
        v.src.frequency.setTargetAtTime(n.f, t, 0.035);
        v.vibG.gain.setTargetAtTime(n.vib ? n.f * 0.014 : 0, t + 0.15, 0.2);
        vowel(v, t, n.v, 1, 0.08);
        v.amp.gain.setTargetAtTime(n.a, t, 0.05);
        if (n.fade) v.amp.gain.setTargetAtTime(0, t + n.d * 0.6, n.d * 0.25);
      });
    } });
})(ai);

// ---------- the gas seller and the coffee seller ----------
var ROADS = null;
function roads() {
  var D = window.BAHR_MAP; ROADS = [];
  ((D && D.major) || []).concat((D && D.minor) || []).forEach(function (part) {
    var q = part[0], pts = []; for (var i = 0; i + 1 < q.length; i += 2) pts.push([q[i], q[i + 1]]);
    if (pts.length > 1) ROADS.push(pts);
  });
}
var GAS = { path:null };
function gasMove(dt) {
  if (!ROADS) roads();
  var G = GAS;
  if (!G.path || Math.hypot(G.x - L.x, G.z - L.z) > 420) {
    // a new round: he comes into earshot along one of the streets, a couple of hundred metres off
    var cand = [];
    ROADS.forEach(function (p, ri) { p.forEach(function (q, i) { var d = Math.hypot(q[0] - L.x, q[1] - L.z); if (d > 60 && d < 220 && q[1] > 150) cand.push([ri, i]); }); });
    if (!cand.length) { G.path = null; return false; }
    var c = cand[Math.floor(Math.random() * cand.length)];
    G.path = ROADS[c[0]]; G.i = Math.min(c[1], G.path.length - 2); G.u = 0; G.dir = Math.random() < 0.5 ? 1 : -1;
  }
  var a = G.path[G.i], b = G.path[G.i + 1], len = Math.max(0.5, Math.hypot(b[0] - a[0], b[1] - a[1]));
  G.u += G.dir * dt * 1.05 / len;
  if (G.u > 1) { if (G.i + 2 < G.path.length) { G.i++; G.u = 0; } else { G.u = 1; G.dir = -1; } }
  if (G.u < 0) { if (G.i > 0) { G.i--; G.u = 1; } else { G.u = 0; G.dir = 1; } }
  a = G.path[G.i]; b = G.path[G.i + 1];
  G.x = a[0] + (b[0] - a[0]) * G.u; G.z = a[1] + (b[1] - a[1]) * G.u;
  return true;
}
feature({ name:'gas', prio:1.2,
  want:function () {
    if (L.under || L.dx < 0.3 || L.dx > 0.72 || !gasMove(L.tdt)) return 0;
    var h = hear(GAS.x, GAS.z, 1.4, 460, 10); if (!h) return 0; this.h = h;
    return 0.8 * h.k * smooth01((L.dx - 0.3) / 0.02) * smooth01((0.72 - L.dx) / 0.02);
  },
  // a wrench on the steel collar of a gas bottle: a bright, long ring
  make:function () { return makeStruck([[1, 1, 0.55], [1.51, 0.55, 0.38], [2.27, 0.4, 0.25], [3.06, 0.22, 0.15]], between(1120, 1260)); },
  drive:function (v, now) {
    if (v.at > now + 0.35) return;
    var t = v.at, n = 3 + Math.floor(Math.random() * 5), gap = between(0.13, 0.17), dbl = Math.random() < 0.3;
    for (var i = 0; i < n; i++) { strike(v, t, between(0.85, 1), between(0.995, 1.005), i === n - 1 ? 1 : 0.6); t += dbl && i % 2 === 0 ? gap * 0.6 : gap; }
    // between the calls, the bottles knock against each other on the cart
    for (i = 0; i < 2; i++) if (Math.random() < 0.5) strike(v, t + between(0.6, 2), 0.25, 0.56, 0.4);
    v.at = t + between(2.6, 7);
  } });
function coffeeSpot() {
  var A0 = window.CROWD && CROWD.AUC;
  // at dawn a seller walks among the buyers at the auction with his thermos and cups
  if (A0 && L.dx > 0.2 && L.dx < 0.35) return [A0[0] + 6 + Math.sin(L.wt * 0.05) * 5, A0[1] + 5 + Math.cos(L.wt * 0.04) * 3];
  if (L.dx < 0.6 || L.dx > 0.985) return null;
  var best = null, bd = 1e9;
  ((window.CORNICHE && CORNICHE.carts) || []).forEach(function (c) { if (c.kind !== 2) return; var d = Math.hypot(c.x - L.x, c.z - L.z); if (d < bd) { bd = d; best = [c.x, c.z]; } });
  return best;
}
feature({ name:'coffee', prio:1.1,
  want:function () {
    var p = L.under ? null : coffeeSpot(); if (!p) return 0;
    var h = hear(p[0], p[1], 1.3, 120, 5); if (!h) return 0; this.h = h;
    return 0.3 * h.k;
  },
  // two little china cups knocked together in the hand
  make:function () { return makeStruck([[1, 1, 0.07], [1.47, 0.55, 0.05], [2.33, 0.38, 0.032], [3.6, 0.2, 0.02]], between(2500, 2900)); },
  drive:function (v, now) {
    if (v.at > now + 0.35) return;
    var t = v.at, pairs = 2 + Math.floor(Math.random() * 3);
    for (var i = 0; i < pairs; i++) { strike(v, t, 1, between(0.97, 1.03)); strike(v, t + 0.085, 0.8, between(0.97, 1.03)); t += between(0.24, 0.32); }
    v.at = t + between(1.5, 5);
  } });

// ---------- children ----------
function kidSpot() {
  var SL = window.STREETLIFE, best = null, bd = 1e9;
  function try2(x, z, ball) { var d = Math.hypot(x - L.x, z - L.z); if (d < bd) { bd = d; best = [x, z, ball]; } }
  if (SL) {
    (SL.groups || []).forEach(function (g) { try2(g[0], g[1], false); });
    (SL.shatiBalls || []).forEach(function (b) { try2(b.a[0], b.a[2], true); });
  }
  return best;
}
var KIDS = feature({ name:'kids', prio:1.2,
  want:function (now) {
    if (L.under) return 0;
    var c = L.cheer && now > L.cheer.t - 0.5 && now < L.cheer.t + 3 ? L.cheer : null;
    var act = L.dx < 0.27 || L.dx > 0.93 ? 0 : (0.35 + 0.65 * smooth01((L.dx - 0.55) / 0.1)) * (1 - smooth01((L.dx - 0.86) / 0.07));
    var p = c ? [c.x, c.z, false] : act > 0 ? kidSpot() : null; if (!p) return 0;
    var h = hear(p[0], p[1], 1.2, c ? 400 : 170, 7); if (!h) return 0;
    this.h = h; this.ball = p[2]; this.act = c ? 1 : act; this.c = c;
    return (c ? 0.5 : 0.4) * h.k * this.act;
  },
  make:function () { return makeFormant(3, true, landBus, 0.05); },
  drive:function (v, now) {
    if (this.c && !this.c.done) { this.c.done = true; v.at = Math.max(now + 0.05, this.c.t); kidCheer(v, v.at); v.at += 2.2; return; }
    if (v.at > now + 0.3) return;
    var t = v.at, f0 = pick(Math.random, [290, 335, 390, 430]) * between(0.95, 1.05), r = Math.random();
    if (v.pan) v.pan.pan.setTargetAtTime(panValue(this.h.pan + between(-0.35, 0.35)), t, 0.03);
    var end = r < 0.42 ? kidCall(v, t, f0) : r < 0.72 ? kidLaugh(v, t, f0) : r < 0.86 ? kidShriek(v, t, f0) : kidChant(v, t, f0);
    if (this.ball && Math.random() < 0.35) {   // the ball off a foot, off a wall
      var h = this.h, tb = end + between(0.1, 0.6);
      noiseHit(tb, { dur:0.1, lvl:0.22 * h.k, type:'lowpass', f0:Math.min(380, h.cut), q:1, pan:h.pan });
      toneHit(tb, { f0:120, f1:70, dur:0.09, lvl:0.12 * h.k, pan:h.pan });
    }
    v.at = end + between(0.5, 3.5) / (0.4 + this.act);
  } });
function kidCall(v, t, f) { t = syll(v, t, 0.13, f, f * 1.15, 'a', 0.8, pick(Math.random, ['h', null, 'k'])); return syll(v, t, between(0.38, 0.55), f * 1.32, f * 0.98, pick(Math.random, ['aa', 'i', 'o']), 1, null, 1.2); }
function kidLaugh(v, t, f) { for (var i = 0, n = 4 + Math.floor(Math.random() * 4); i < n; i++) t = syll(v, t, 0.13, f * (1.3 - i * 0.06), f * (1.22 - i * 0.06), 'a', 0.75, 'h', 1.2) + 0.02; return t; }
function kidShriek(v, t, f) { return syll(v, t, between(0.35, 0.55), f * 1.6, f * 2, 'i', 0.85, null, 1.25); }
function kidChant(v, t, f) { [['a', null], ['a', 't'], ['aa', null]].forEach(function (q, i) { t = syll(v, t, i === 2 ? 0.4 : 0.16, f * (i === 2 ? 1.2 : 1.05), f * (i === 2 ? 1 : 1.05), q[0], 0.85, q[1], 1.2) + 0.05; }); return t; }
function kidCheer(v, t) { var f = 360; t = syll(v, t, 0.9, f * 1.1, f * 1.6, 'e', 1, null, 1.2); syll(v, t + 0.05, 0.8, f * 1.35, f * 1.7, 'aa', 0.9, 'h', 1.2); }

// ---------- the café terraces: a song from a speaker, muffled by the distance and the shades ----------
var CAFES = null;
function cafeSpots() {
  if (CAFES) return CAFES;
  CAFES = ((window.CORNICHE && CORNICHE.cafePts) || []).map(function (c) { return [c[0], c[1]]; });
  ((window.BAHR_MAP && BAHR_MAP.places) || []).forEach(function (p) { if (p.group === 'Food & hotels' && !/Wedding/.test(p.name)) CAFES.push([p.x, p.z]); });
  return CAFES;
}
var KURD = [0, 100, 300, 500, 700, 800, 1000], NAHAWAND = [0, 200, 300, 500, 700, 800, 1100];
feature({ name:'cafe', prio:1,
  want:function () {
    if (L.under) return 0;
    var ev = L.dx >= 0.68 ? smooth01((L.dx - 0.68) / 0.05) * (1 - smooth01((L.dx - 0.975) / 0.02)) : 0;
    if (ev <= 0) return 0;
    var SL = window.STREETLIFE, occ = SL && SL.occ ? SL.occ(L.dx) : 0.6, best = null, bd = 1e9;
    cafeSpots().forEach(function (c) { var d = Math.hypot(c[0] - L.x, c[1] - L.z); if (d < bd) { bd = d; best = c; } });
    if (!best) return 0;
    var h = hear(best[0], best[1], 2.5, 230, 6); if (!h) return 0; this.h = h;
    this.cap = 650 + 2600 * smooth01((24 - h.d) / 20);   // a small speaker under a reed shade: from the sand, mostly the bass and the drum
    return 0.32 * h.k * ev * (0.4 + 0.6 * occ) * (1 - 0.92 * L.adhan);   // the music is turned down for the call to prayer
  },
  make:function () {
    var v = voiceShell(), m = ctx.createOscillator(), mg = ctx.createGain(), b = ctx.createOscillator(), bg = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    m.type = 'triangle'; mg.gain.value = 0; m.connect(mg); mg.connect(v.g);
    lfo.frequency.value = 5.6; lg.gain.value = 3; lfo.connect(lg); lg.connect(m.frequency);
    b.setPeriodicWave(oudWave); bg.gain.value = 0; b.connect(bg); bg.connect(v.g);
    addDrum(v); m.start(); b.start(); lfo.start(); v.srcs.push(m, b, lfo); v.m = m; v.mg = mg; v.b = b; v.bg = bg;
    return v;
  },
  drive:function (v, now) {
    if (!v.song || v.bar >= v.song.bars) {
      var r = Math.random, sc = pick(r, [KURD, NAHAWAND, MAQAM.bayati.slice(0, 7), MAQAM.hijaz.slice(0, 7)]);
      v.song = { bpm:between(92, 112), tonic:between(196, 262), sc:sc, bars:16 + 8 * Math.floor(r() * 3), A:cafeLine(r, sc), B:cafeLine(r, sc) };
      v.bar = 0; v.e = 0; v.at = Math.max(v.at, now + (v.started ? between(2.5, 4) : 0.05)); v.started = true;
    }
    var S = v.song, eighth = 30 / S.bpm;
    while (v.at < now + 0.4 && v.bar < S.bars) {
      var t = v.at, e = v.e, line = Math.floor(v.bar / 4) % 2 ? S.B : S.A, note = line[(v.bar % 4) * 8 + e];
      // maqsum: doum tek - tek doum - tek -
      if (e === 0 || e === 4) doum(v, t, 92, 0.55, 0.13);
      if (e === 1 || e === 3 || e === 6) tek(v, t, 3200, 0.22);
      if (e === 0 || e === 4 || (e === 3 && Math.random() < 0.4)) { var bf = S.tonic / 2 * Math.pow(2, S.sc[e === 4 ? 4 : 0] / 1200); v.b.frequency.setValueAtTime(bf, t); v.bg.gain.setValueAtTime(0.5, t); v.bg.gain.setTargetAtTime(0, t + 0.01, 0.16); }
      if (note >= 0) { v.m.frequency.setTargetAtTime(S.tonic * Math.pow(2, (S.sc[note % 7] + 1200 * Math.floor(note / 7)) / 1200), t, 0.025); v.mg.gain.setTargetAtTime(0.34, t, 0.03); }
      else if (note === -2) v.mg.gain.setTargetAtTime(0, t, 0.06);
      v.at += eighth; v.e = (e + 1) % 8; if (!v.e) v.bar++;
    }
  } });
function cafeLine(r, sc) {   // four bars of eighths: a degree, -1 to hold, -2 to rest; a walk that leans back to the tonic
  var out = [], cur = 2 + Math.floor(r() * 3);
  for (var i = 0; i < 32; i++) {
    if (i % 8 === 7 && i > 8) { out.push(-2); continue; }
    if (r() < 0.45 && i % 2) { out.push(-1); continue; }
    cur = Math.max(0, Math.min(9, cur + pick(r, [-1, -1, 1, 1, 0, -2, 2])));
    if (i === 31 || i === 30) cur = 0;
    out.push(cur);
  }
  return out;
}

// ---------- argileh: the water pipe bubbling on a terrace or a mat ----------
feature({ name:'argileh', prio:0.8,
  want:function () {
    if (L.under || !(L.dx > 0.7 || L.dx < 0.02)) return 0;
    var best = null, bd = 16;
    [(window.CORNICHE && CORNICHE.hooks) || [], (window.STREETLIFE && STREETLIFE.hooks) || []].forEach(function (list) {
      list.forEach(function (q) { var d = Math.hypot(q[0] - L.x, q[2] - L.z); if (d < bd) { bd = d; best = q; } }); });
    if (!best) return 0;
    var h = hear(best[0], best[2], best[1], 16, 1.5); if (!h) return 0; this.h = h;
    return 0.35 * h.k;
  },
  make:function () { var v = voiceShell(), o = ctx.createOscillator(), og = ctx.createGain(); og.gain.value = 0; o.connect(og); og.connect(v.g); o.start(); v.srcs.push(o); v.o = o; v.og = og; return v; },
  drive:function (v, now) {
    if (v.at > now + 0.4) return;
    var t = v.at, len = between(1.2, 2.2), rate = between(14, 22);
    for (var tp = t; tp < t + len; tp += between(0.6, 1.4) / rate) {
      var f = between(170, 330); v.o.frequency.setValueAtTime(f, tp); v.o.frequency.exponentialRampToValueAtTime(f * 1.35, tp + 0.03);
      v.og.gain.setValueAtTime(between(0.3, 0.7), tp); v.og.gain.setTargetAtTime(0, tp + 0.004, 0.012);
    }
    v.at = t + len + between(2.5, 6);
  } });

// ---------- a wedding on a summer night: the zaffe drums, a mizmar, the women's zaghareet, fireworks ----------
var HALLS = [[360, 253], [216, 337], [60, 430], [-70, 540], [310, 560], [540, 430]];
// Both the muted scene and the soundscape read the same evening and position.
var lastWeddingHour=null;
A.reception={visible:false,clock:function(dx,visit){
  if(lastWeddingHour!==null&&lastWeddingHour<.5&&dx>=.5)L.eve++;
  lastWeddingHour=dx;
  var beach=window.STREETLIFE&&STREETLIFE.weddingBeach;
  if(!L.wed||L.wed.eve!==L.eve){
    var r=rngOf(L.eve*3.1+11),on=r()<.7||Boolean(A._forceWedding),pos=pick(r,HALLS);
    L.wed={eve:L.eve,on:on,at:pos===HALLS[0]&&beach?beach:pos,nextZ:0,nextFw:0};
  }
  if(visit&&beach){L.wed.on=true;L.wed.at=beach;L.wed.nextZ=0;L.wed.nextFw=0;}
  this.visible=!!(beach&&L.wed.at===beach&&L.wed.on&&dx>.83&&dx<.975);
}};
function wedding(now) {
  if(!L.wed) A.reception.clock(L.dx,false);
  var W = L.wed;
  W.live = W.on && L.dx > 0.83 && L.dx < 0.975 && !L.under ? smooth01((L.dx - 0.83) / 0.01) * smooth01((0.975 - L.dx) / 0.01) : 0;
  if (W.live) {
    if (!W.nextFw) W.nextFw = now + between(4, 15);
    else if (now > W.nextFw) { fireworks(now, W); W.nextFw = now + between(15, 40); }
  }
}
function fireworks(now, W) {
  var t = now, n = 3 + Math.floor(Math.random() * 6);
  for (var i = 0; i < n; i++) {
    var x = W.at[0] + between(-30, 30), z = W.at[1] + between(-30, 30), y = between(60, 120), h = hear(x, z, y, 2400, 60);
    t += between(0.35, 1.4); if (!h || !shotOK(4)) continue;
    var tl = t + h.d / 343, tb = tl + between(0.9, 1.3);   // you hear it after it has crossed the town
    toneHit(tl, { f0:between(700, 1000), f1:between(2200, 2900), dur:1, attack:0.2, lvl:0.012 * h.k, pan:h.pan });
    noiseHit(tb, { dur:1.6, lvl:0.5 * h.k, attack:0.003, type:'lowpass', f0:Math.min(2600, h.cut), f1:150, q:0.7, pan:h.pan, wet:0.7 });
    toneHit(tb, { f0:62, f1:36, dur:0.55, attack:0.003, lvl:0.4 * h.k, pan:h.pan });
    if (Math.random() < 0.6) noiseHit(tb + 0.25, { dur:1.3, lvl:0.35 * h.k, buf:crackleBuf, type:'bandpass', f0:Math.min(3000, h.cut), q:0.6, pan:panValue(h.pan + 0.1), attack:0.01 });
  }
}
feature({ name:'zaffe', prio:1.4,
  want:function () {
    var W = L.wed; if (!W || !W.live) return 0;
    var h = hear(W.at[0], W.at[1], 3, 1300, 25); if (!h) return 0; this.h = h;
    return 0.3 * h.k * W.live * (1 - 0.9 * L.adhan);
  },
  make:function () {
    var v = voiceShell(), m = ctx.createOscillator(), mb = ctx.createBiquadFilter(), mg = ctx.createGain();
    m.type = 'sawtooth'; mb.type = 'bandpass'; mb.frequency.value = 1050; mb.Q.value = 1.6; mg.gain.value = 0;
    m.connect(mb); mb.connect(mg); mg.connect(v.g); m.start(); v.srcs.push(m); v.m = m; v.mg = mg;
    addDrum(v); wet(v, 0.35); v.e = 0; v.bar = 0; v.mot = null;
    return v;
  },
  drive:function (v, now) {
    var eighth = 30 / 116;
    while (v.at < now + 0.4) {
      var t = v.at, e = v.e;
      // the zaffe: the big tabl on one, the four-and-, the five; the darbuka filling; everyone clapping on two and four
      if (e === 0 || e === 3 || e === 4) doum(v, t, e === 0 ? 58 : 66, e === 0 ? 0.9 : 0.65, 0.2);
      if (e === 2 || e === 6) tek(v, t, 1150, 0.55, 0.045);
      else if (e !== 0 && e !== 4) tek(v, t, 3400, 0.2, 0.022);
      // the mizmar: a short phrase in hijaz, four bars on and four off
      if (v.bar % 8 < 4) {
        if (!v.mot) { var r = Math.random; v.mot = []; for (var i = 0; i < 16; i++) v.mot.push(i % 4 === 3 ? -1 : Math.floor(r() * 6)); }
        var nt = v.mot[(v.bar % 2) * 8 + e];
        if (nt >= 0) { v.m.frequency.setTargetAtTime(330 * Math.pow(2, MAQAM.hijaz[nt] / 1200), t, 0.015); v.mg.gain.setTargetAtTime(0.16, t, 0.02); }
      } else { v.mg.gain.setTargetAtTime(0, t, 0.08); v.mot = null; }
      v.at += eighth; v.e = (e + 1) % 8; if (!v.e) v.bar++;
    }
  } });
feature({ name:'zaghroota', prio:1.4,
  want:function (now) {
    var W = L.wed; if (!W || !W.live) return 0;
    if (!W.nextZ) W.nextZ = now + between(4, 12);
    if (now < W.nextZ - 0.6 || now > W.nextZ + 4) { if (now > W.nextZ + 4) W.nextZ = now + between(14, 40); return 0; }
    var h = hear(W.at[0] + 4, W.at[1], 3, 900, 20); if (!h) return 0; this.h = h;
    return 0.3 * h.k * W.live;
  },
  make:function () { var v = makeFormant(3, false, landBus, 0.3); v.done = 0; return v; },
  drive:function (v, now) {
    var W = L.wed; if (v.done === W.nextZ || now < W.nextZ - 0.3) return;
    v.done = W.nextZ;
    // the ululation: a high held voice with the tongue flicking it between two vowels, about eight times a second
    var t = Math.max(now + 0.02, W.nextZ), f = between(640, 760), len = between(2, 3);
    v.amp.gain.setTargetAtTime(0.9, t, 0.03);
    for (var i = 0, tt = t; tt < t + len; i++, tt += 1 / 7.8) {
      v.src.frequency.setTargetAtTime(f * (i % 2 ? 1.07 : 1) * (1 + 0.04 * (tt - t)), tt, 0.012);
      vowel(v, tt, i % 2 ? 'e' : 'i', 1.15, 0.01);
    }
    v.amp.gain.setTargetAtTime(0, t + len, 0.06);
  } });

// ---------- the harbour: a hasaka's or a lamp boat's engine, and under the sea the lamp boats overhead ----------
feature({ name:'putter', prio:1.2, tc:0.2,
  want:function () {
    if (L.under || WATER.putt < 0.01) return 0;
    this.h = { cut:4000, pan:WATER.puttPan, d:0 };
    return 0.11 * WATER.putt;
  },
  make:function () {
    var v = voiceShell(harbourBus), o = ctx.createOscillator(), b1 = ctx.createBiquadFilter(), b2 = ctx.createBiquadFilter(), g2 = ctx.createGain();
    o.setPeriodicWave(pulseWave); o.frequency.value = 6;
    b1.type = 'bandpass'; b1.frequency.value = 125; b1.Q.value = 2.2; b2.type = 'bandpass'; b2.frequency.value = 520; b2.Q.value = 3; g2.gain.value = 0.35;
    o.connect(b1); b1.connect(v.g); o.connect(b2); b2.connect(g2); g2.connect(v.g); o.start(); v.srcs.push(o); v.o = o;
    return v;
  },
  drive:function (v, now) {   // the beat of one cylinder: slow and loping at idle, quicker with the throttle open, never quite even
    if (now < (v.next || 0)) return; v.next = now + 0.3;
    v.o.frequency.setTargetAtTime((4.3 + 5.5 * WATER.puttPow) * between(0.97, 1.03), now, 0.25);
  } });
feature({ name:'thrum', prio:1.5,
  want:function () {
    var W = L.world; if (!L.under || !W) return 0;
    var best = 0, pan = 0, cut = 260;
    (W.lures || []).forEach(function (q) { var k = falloff(Math.hypot(q[0] - L.x, q[1] - L.z), 12, 420) * q[2]; if (k > best) { best = k; pan = bearing(q[0] - L.x, q[1] - L.z, L.rx, L.rz) * 0.7; } });
    if (WATER.passing > best) { best = WATER.passing; pan = WATER.passingPan * 0.6; cut = 420; }   // a boat going over under way
    if (best < 0.01) return 0;
    this.h = { cut:cut, pan:pan, d:0 };
    return 0.2 * best;
  },
  // the lamp boat's generator over the swimmer: a deep hum with the engine's beat through it, heard a long way under water
  make:function () {
    var v = voiceShell(harbourBus), o = ctx.createOscillator(), p = ctx.createOscillator(), pb = ctx.createBiquadFilter(), pg = ctx.createGain(), og = ctx.createGain();
    o.setPeriodicWave(genWave); o.frequency.value = 25; og.gain.value = 0.7; p.setPeriodicWave(pulseWave); p.frequency.value = 8.5;
    pb.type = 'lowpass'; pb.frequency.value = 110; pg.gain.value = 0.6;
    o.connect(og); og.connect(v.g); p.connect(pb); pb.connect(pg); pg.connect(v.g); o.start(); p.start(); v.srcs.push(o, p); v.o = o;
    return v;
  },
  drive:function (v, now) { if (now > (v.next || 0)) { v.next = now + between(2, 4); v.o.frequency.setTargetAtTime(25 * between(0.98, 1.02), now, 0.9); } } });

// ---------- one-offs by the water ----------
function creak(t, lvl, pan, fender) {
  if (!shotOK()) return;
  var o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), dur = between(0.45, 1.1), r0 = fender ? between(90, 140) : between(28, 45);
  o.type = 'sawtooth'; o.frequency.setValueAtTime(r0, t); o.frequency.linearRampToValueAtTime(r0 * between(1.3, 1.9), t + dur);
  f.type = 'bandpass'; f.frequency.value = fender ? between(380, 520) : between(650, 1100); f.Q.value = fender ? 3 : 4.5;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(lvl, t + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f); f.connect(g); sendTo(g, harbourBus, pan); o.start(t); o.stop(t + dur + 0.05); track(t + dur + 0.05);
}
function dolphinCall(t, k, pan) {
  if (Math.random() < 0.55) {
    var f0 = between(5500, 9000);
    toneHit(t, { f0:f0, f1:f0 * between(1.3, 1.7), glide:between(0.3, 0.7), dur:between(0.4, 0.8), attack:0.04, lvl:0.022 * k, pan:pan, dest:master });
  } else noiseHit(t, { dur:0.88, lvl:0.12 * k, buf:clickBuf, type:'highpass', f0:2500, q:0.5, attack:0.002, pan:pan, dest:master });
}
// the open beaches: where the breakers are, from the same lines main.js draws (surfLines), and when each one plunges
var SURFZ = {}, surfU = {};
function surfEdge(world, x) {
  var z = SURFZ[x];
  if (z == null) {
    var P = window.HISTORIC_PORT; z = P ? P.beach(x) : -200;
    if (z > -150) while (world.groundY(x, z) > 0 && z > -150) z -= 0.5;
    SURFZ[x] = z;
  }
  return z;
}
function surfScan(world, now) {
  WATER.roar = 0; WATER.swash = 0; WATER.surfNear = 0; WATER.open = 0;
  if (!world.time || !world.groundY) return;
  var x = world.eye[0], z = world.eye[2], y = Math.max(0, world.eye[1]), cx = x > -300 && x < 220 ? (x + 300 < 220 - x ? -303 : 222) : x;
  var rightX = Math.cos(world.yaw), rightZ = -Math.sin(world.yaw), roar = 0, pan = 0, open = 0;
  for (var c = -1; c <= 1; c++) {
    var bx = Math.round((cx + c * 16) / 3) * 3; if (bx > -300 && bx < 220) continue;
    var bz = surfEdge(world, bx); if (bz < -150) continue;
    var j = Math.sin(bx * 0.13) * 0.06 + Math.sin(bx * 0.041) * 0.08, edge = Math.hypot(bx - x, bz - 5 - z, y);
    open = Math.max(open, falloff(edge, 30, 260));
    for (var k = 0; k < 3; k++) {
      var u = ((world.time * 0.085 + k / 3 + j) % 1 + 1) % 1, d = 32 * (1 - u) * (1 - u) + 5, size = 0.6 + 0.4 * Math.sin(bx * 0.37 + k * 2);
      var dist = Math.hypot(bx - x, bz - d - z, y + 1), near = falloff(dist, 8, 480) * size;
      if (near > roar) { roar = near; pan = bearing(bx - x, bz - d - z, rightX, rightZ) * 0.7; WATER.surfNear = falloff(dist, 10, 140); }
      if (u > 0.55) WATER.swash = Math.max(WATER.swash, Math.sin(Math.PI * (u - 0.55) / 0.45) * size * falloff(edge, 4, 170));
      var key = bx + ':' + k, last = surfU[key]; surfU[key] = u;
      // the plunge: the line has risen at the bar and pitches over a little way out from the sand
      if (c === 0 || Math.abs(c) === 1 && k === 1) if (last != null && last < 0.3 && u >= 0.3 && near > 0.03 && ctx) breaker(now + 0.02, near, falloff(dist, 6, 120), bearing(bx - x, bz - d - z, rightX, rightZ) * 0.8);
    }
  }
  WATER.roar = roar; WATER.surfPan = pan; WATER.open = open;
}
function breaker(t, k, close, pan) {
  if (wasUnder) {   // from under the water a breaker is a dull boom overhead
    noiseHit(t, { dur:1.2, lvl:0.18 * k, attack:0.05, type:'lowpass', f0:260, f1:120, q:0.7, pan:pan * 0.5, dest:master });
    return;
  }
  var bright = 500 + 3200 * close;
  noiseHit(t, { dur:between(1.1, 1.6), lvl:0.16 * k, attack:0.04, type:'lowpass', f0:bright, f1:bright * 0.3, q:0.6, pan:pan, dest:master });
  if (close > 0.25) noiseHit(t + 0.06, { dur:between(0.8, 1.2), lvl:0.07 * k * close, attack:0.03, type:'bandpass', f0:2600, f1:1300, q:0.8, pan:panValue(pan * 0.8 + between(-0.2, 0.2)), dest:master });
}
// the breakwater arms: each real throw of spray (main.js breakwaterSpray) is a thump on the rocks and a hiss of falling water
var sprayLast = new WeakMap();
function sprayScan(world, now) {
  var S = world.spray; if (!S || !ctx) return;
  var x = world.eye[0], z = world.eye[2], n = 0, rightX = Math.cos(world.yaw), rightZ = -Math.sin(world.yaw);
  for (var i = 0; i < S.length; i++) {
    var p = S[i], dx = p[0] - x, dz = p[1] - z; if (dx * dx + dz * dz > 170 * 170) continue;
    var t7 = p[7] || 0, prev = sprayLast.get(p); sprayLast.set(p, t7);
    if (prev == null || !(t7 > prev + 0.25) || n > 1) continue;
    var k = falloff(Math.hypot(dx, dz, world.eye[1]), 6, 170) * (p[8] || 0.6), pan = bearing(dx, dz, rightX, rightZ) * 0.8;
    if (k < 0.03) continue;
    n++;
    noiseHit(now + 0.03, { dur:0.4, lvl:0.3 * k, attack:0.01, type:'lowpass', f0:240, q:0.8, pan:pan, dest:splashBus });
    noiseHit(now + 0.12, { dur:between(0.9, 1.3), lvl:0.12 * k, attack:0.06, type:'bandpass', f0:2300, f1:900, q:0.7, pan:pan, dest:splashBus });
  }
}

// ---------- each tick ----------
// Original illustrative foley, not field recordings: soles on paving and two practical prop sounds.
// Each short clip is built once, on its first audible use. No game RNG, asset request or new AudioContext.
var blockSound={slots:[],clips:{},seq:0,watched:false,lx:0,lz:0,trip:0,stepAt:0,clock:null,cue:null,lastProp:-100,made:0,stepHits:0,propHits:0,last:null};
function resetBlockSound(){
  blockSound.watched=false;blockSound.trip=0;blockSound.clock=null;blockSound.cue=null;
}
function blockClip(kind){
  var banks=blockSound.clips;
  if(banks[kind])return banks[kind];
  var sr=16000,dur=kind==='cloth'?.47:kind==='crate'?.27:.225;
  var b=ctx.createBuffer(1,Math.ceil(dur*sr),sr),p=b.getChannelData(0),s=172383+(kind==='crate'?129:kind==='cloth'?511:0),lp=0,slow=0,phase=0;
  for(var i=0;i<p.length;i++){
    var t=i/sr;s=(Math.imul(s,1664525)+1013904223)>>>0;
    var noise=s/2147483648-1;lp+=.40*(noise-lp);slow+=.069*(noise-slow);var band=lp-slow;
    var out;
    if(kind==='sole'){
      phase+=6.283185*(76+68*Math.exp(-t*45))/sr;
      var toe=Math.max(0,t-.047),toeEnv=t>.047?(1-Math.exp(-toe*138))*Math.exp(-toe*38):0;
      out=(1-Math.exp(-t*830))*Math.exp(-t*56)*(.24*Math.sin(phase)+1.12*slow)+toeEnv*.47*band;
    }else if(kind==='crate'){
      var a=(1-Math.exp(-t*790))*Math.exp(-t*32),dt=Math.max(0,t-.036);
      out=a*(.24*Math.sin(6.283185*133*t)+.14*Math.sin(6.283185*257*t)+.09*Math.sin(6.283185*547*t)+.70*band);
      if(t>.036)out+=(1-Math.exp(-dt*290))*Math.exp(-dt*61)*(.11*Math.sin(6.283185*185*dt)+.34*band);
    }else{
      var env=Math.sin(Math.PI*t/dur);env=env*env*(.65+.26*Math.sin(t*23)+.09*Math.sin(t*58));
      out=env*(.58*band+.14*(noise-lp));
    }
    p[i]=out*Math.min(1,(dur-t)*110);
  }
  blockSound.made++;return banks[kind]=b;
}
function blockFire(kind,now,gain,pan){
  // At most two short voices at once across movement and work, still using the town-wide shot budget.
  if(gain<.013||!shotOK())return false;
  var bs=blockSound,slot=null;
  for(var i=0;i<bs.slots.length;i++){if(bs.slots[i].until<=now){slot=bs.slots[i];break;}}
  if(!slot){if(bs.slots.length>=2)return false;var g=ctx.createGain();slot={g:g,p:sendTo(g,landBus),until:0};bs.slots.push(slot);}
  var clip=blockClip(kind),src=ctx.createBufferSource(),v=hash1(++bs.seq*7.31),rate=.86+.27*v;
  src.buffer=clip;src.playbackRate.value=rate;slot.g.gain.setValueAtTime(gain*(.88+.16*v),now);
  if(slot.p)slot.p.pan.setValueAtTime(panValue(pan),now);
  src.connect(slot.g);src.onended=function(){src.disconnect();};src.start(now);
  slot.until=now+clip.duration/rate+.015;track(slot.until);
  if(kind==='sole')bs.stepHits++;else bs.propHits++;
  bs.last={kind:kind,pan:pan,gain:gain};return true;
}
function blockTick(now,W){
  var b=blockSound;
  if(!W||!W.eye||!L.ok||L.under||quiet()||mix.harbour<=.001){resetBlockSound();return;}
  // The tested street verge is the source of position, not the orbit camera. Looking around never makes footsteps.
  if(W.footHere&&Math.abs(W.footX-(-157.5))<58&&Math.abs(W.footZ-(347.5))<30){
    if(b.watched){var dist=Math.hypot(W.footX-b.lx,W.footZ-b.lz);
      if(dist>1.3||now-b.stepAt>1.0){b.trip=0;}
      else if(dist>.0001){
        b.trip+=dist;
        if(b.trip>=.92){b.trip%=.92;blockFire('sole',now,.16,(b.stepHits%2?-.09:.09));}
      }
    }else b.trip=0;
    b.stepAt=now;b.lx=W.footX;b.lz=W.footZ;b.watched=true;
  }else{b.watched=false;b.trip=0;}
  if(Math.abs(L.x-(-157.5))>61||Math.abs(L.z-(347.5))>62||L.y>26||W.fast){
    b.cue=null;b.clock=null;return;
  }
  var day=L.dx,last=b.clock;b.clock=day;
  var cue=window.BAHR_BLOCK_CUE&&window.BAHR_BLOCK_CUE(day,L.wt);
  var token=cue?cue.serial:null,previous=b.cue;b.cue=token;
  // Suppress jumps into a scene and do not replay invisible/elapsed actions when resuming or scrubbing.
  if(last===null||((day-last+1)%1)>.012||!cue||token===previous||now-b.lastProp<1.5||L.adhan>.35)return;
  if(cue.kind!=='crate'&&cue.kind!=='cloth')return;
  var h=hear(cue.x,cue.z,typeof cue.y==='number'?cue.y:2.6,31,6);
  if(h&&blockFire(cue.kind,now,h.k*(cue.kind==='cloth'?.36:.29),h.pan))b.lastProp=now;
}

function townTick(now, dt, s) {
  var W = s.world;
  L.ok = Boolean(W && W.eye && W.groundY);
  if (!L.ok) { resetBlockSound(); if (now >= L.nextTown) { L.nextTown = now + 0.1; manage(now); } return; }
  if (now < L.nextTown) return;
  L.tdt = Math.min(0.5, now - (L.lastTown || now)); L.lastTown = now; L.nextTown = now + 0.1; L.now = now;
  L.world = W; L.x = W.eye[0]; L.y = W.eye[1]; L.z = W.eye[2]; L.rx = Math.cos(W.yaw); L.rz = -Math.sin(W.yaw);
  L.under = Boolean(s.under); L.night = 1 - unit(s.day); L.wt = W.time || 0;
  L.dx = W.dx != null ? W.dx : (s.day > 0.5 ? 0.5 : 0.95);
  var step = L.lastDx == null ? 1 : ((L.dx - L.lastDx) % 1 + 1) % 1;
  L.natural = step < 0.012 && !W.fast;   // the clock running by itself, not a jump to another hour
  if (L.natural) PRAYERS.forEach(function (p) {
    if (((p.at - L.lastDx) % 1 + 1) % 1 <= step && step > 0 && !(L.plan && now < L.plan.end)) startAdhan(now, p);
  });
  // how loud the call to prayer is here now, for the cafés and the wedding to fall quiet under it
  var ad = 0;
  if (L.plan && now < L.plan.end + 1) L.plan.voices.forEach(function (v) { if (now > v.t0 - 0.5 && now < v.end + 0.5) ad = 1; });
  L.adhan += (ad - L.adhan) * 0.25;
  wedding(now);
  manage(now);
  blockTick(now,W);
  L.lastDx = L.dx;
}
A.voices = function () {
  return FEAT.filter(function (f) { return f.v && !f.v.dying; }).map(function (f) { return f.name + ':' + Math.round(f.level * 1000) / 1000 + (f.v.n ? '/' + f.v.n : ''); });
};
// No new audio context, PCM, live voice pool, remote file, or constantly ticking sound scheduler.
// The normal sound enablement, town bus, occlusion estimator and two existing pooled voices all apply.
A.shiftPropSound=function(x,y,z,which){
 if(!A.on||!ctx||ctx.state!=='running'||!L.ok||quiet()||mix.harbour<=.001||L.under||L.adhan>.35||!L.world||L.world.fast)return false;
 if((which!=='crate'&&which!=='cloth')||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z))return false;
 var dx=x-L.x,dz=z-L.z,dy=y-L.y;if(dx*dx+dz*dz+dy*dy>25*25)return false;
 var h=hear(x,z,y,25,5);return !!(h&&blockFire(which,ctx.currentTime,h.k*(which==='cloth'?.36:.31),h.pan));
};

A._shots = function () { return shotEnds.length; };
A._offline = function (c) {   // checks only: build the whole graph into an OfflineAudioContext
  FEAT.forEach(function (f) { f.v = null; }); motor = null; recordings = Object.create(null); shotEnds = []; wasUnder = undefined;
  nextWorldAt = 0; nextMixAt = 0; nextSnapAt = 0; nextImpactAt = 0; lastListener = null; L.lastTown = 0;
  L.plan = null; L.wed = null; L.lastDx = null; L.nextTown = 0; L.genAt = 0; DIST = {}; genPick = [null, null]; GAS.path = null; surfU = {};
  resetBlockSound(); blockSound.clips={}; blockSound.slots=[]; blockSound.lastProp=-100;
  A._testing = true; build(c);
};
// for checks: what the mix is hearing right now
A.levels = function () { var o = {}; for (var k in WATER) o[k] = Math.round(WATER[k] * 1000) / 1000; return o; };
A.mute = function (m) {
  muted = m;
  syncPlayback();
};
A.setMix = function (values) {
  if (values) {
    if (Number.isFinite(values.volume)) mix.volume = unit(values.volume);
    if (Number.isFinite(values.harbour)) mix.harbour = unit(values.harbour);
    if (typeof values.recordings === 'boolean') mix.recordings = values.recordings;
    if (ctx) {
      harbourBus.gain.setTargetAtTime(mix.harbour, ctx.currentTime, 0.09);
      syncPlayback();
    }
  }
  return Object.assign({}, mix);
};
})();

