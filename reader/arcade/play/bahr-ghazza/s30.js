
(function () {
'use strict';
var toggle = document.getElementById('sound-settings'), panel = document.getElementById('sound-panel');
if (!toggle || !panel) return;
var volume = document.getElementById('sound-volume'), activity = document.getElementById('sound-harbour');
var recorded = document.getElementById('sound-recordings'), places = document.getElementById('places-toggle');
var storageKey = 'bahr.soundMix.v1', saved;
try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch (e) {}
var mix = window.SEASOUND.setMix(saved);
volume.value = Math.round(mix.volume * 100); activity.value = Math.round(mix.harbour * 100);
recorded.checked = mix.recordings;

function setOpen(open) {
  if (open && places && places.getAttribute('aria-expanded') === 'true') places.click();
  panel.hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
}
toggle.addEventListener('click', function () { setOpen(panel.hidden); });
if (places) places.addEventListener('click', function () { if (!panel.hidden) setOpen(false); });
document.addEventListener('pointerdown', function (event) {
  if (!panel.hidden && !toggle.contains(event.target) && !panel.contains(event.target)) setOpen(false);
});
panel.addEventListener('keydown', function (event) {
  if (event.key === 'Escape') { event.preventDefault(); setOpen(false); toggle.focus(); }
});

function save() {
  var values = window.SEASOUND.setMix({ volume:volume.valueAsNumber / 100, harbour:activity.valueAsNumber / 100,
    recordings:recorded.checked });
  if (!window.SEASOUND.on && values.volume > 0) window.SEASOUND.start();
  try { localStorage.setItem(storageKey, JSON.stringify(values)); } catch (e) {}
}
volume.addEventListener('input', save);
activity.addEventListener('input', save);
recorded.addEventListener('change', save);
})();

