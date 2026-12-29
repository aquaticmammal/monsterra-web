window.REGION = /[?&]r=lb\b/.test(location.search) ? 'lb' : 'ps';
// Workload is a device policy, not a portrait/landscape layout decision.
window.ZT_DEVICE = { portable:!!(window.matchMedia && matchMedia('(pointer: coarse)').matches) };
