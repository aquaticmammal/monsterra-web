const PLANT_EMOJIS = ["🌱", "🌿", "🌳", "🌵", "🌷", "🌹", "🌻", "🌼", "🌾", "🍀"];
const SOURCE_FAMILY_LABELS = {
  wire: "Wire",
  movement: "Movement",
  region: "Region",
  culture: "Culture",
  satire: "Satire",
  water: "Water",
  earth: "Earth",
  africa: "Africa / Black Press",
  gender: "Women / Gender",
  china: "China / Asia",
  archive: "Public Memory",
  science: "Science",
  tech: "Tech",
  journal: "Publication"
};

const BACKDROP_IMAGES = [
  "assets/backdrops/botanical-canopy-01.svg",
  "assets/backdrops/botanical-canopy-02.svg",
  "assets/backdrops/botanical-frond-03.svg",
  "assets/backdrops/botanical-frond-04.svg",
  "assets/backdrops/botanical-monstera-05.svg",
  "assets/backdrops/botanical-monstera-06.svg",
  "assets/backdrops/botanical-fern-07.svg",
  "assets/backdrops/botanical-fern-08.svg",
  "assets/backdrops/botanical-lily-09.svg",
  "assets/backdrops/botanical-lily-10.svg",
  "assets/backdrops/botanical-moss-11.svg",
  "assets/backdrops/botanical-garden-12.svg",
  "assets/backdrops/botanical-stems-13.svg",
  "assets/backdrops/texture-stone-01.svg",
  "assets/backdrops/texture-water-02.svg",
  "assets/backdrops/texture-bark-03.svg",
  "assets/backdrops/texture-sand-04.svg",
  "assets/backdrops/texture-moss-05.svg",
  "assets/backdrops/texture-clay-06.svg",
  "assets/backdrops/landscape-marsh-01.svg",
  "assets/backdrops/landscape-ridge-02.svg",
  "assets/backdrops/landscape-dune-03.svg",
  "assets/backdrops/landscape-lake-04.svg",
  "assets/backdrops/landscape-coast-05.svg",
  "assets/backdrops/landscape-fog-06.svg",
  "assets/backdrops/landscape-valley-07.svg",
  "assets/backdrops/landscape-twilight-08.svg"
];

const FEED_GROUP_ORDER = ["news", "curiosity"];
const FEED_GROUP_LABELS = {
  news: "Group 1 - News / Movement",
  curiosity: "Group 2 - Culture / Curiosity"
};
const SCREEN_ALIASES = {
  "west-asia": "iran-palestine",
  "women-gender": "movement-left",
  "water-watch": "wild-earth",
  "nature-lens": "wild-earth",
  "books-art-ideas": "wonder-cabinet"
};
const CUSTOM_SOURCE_WINDOW_KEY = "WORLDSTREAM_CUSTOM_SOURCES";
const MONSTERRA_CUSTOM_SOURCE_WINDOW_KEY = "MONSTERRA_CUSTOM_SOURCES";
const LOCAL_CUSTOM_SOURCE_STORAGE_KEY = "monsterra.customSources.local";
const AGGREGATE_MODE_STORAGE_KEY = "monsterra.aggregate.mode";
const AGGREGATE_DEPTH_STORAGE_KEY = "monsterra.aggregate.depth";
const BACKUP_EXPORTED_STORAGE_KEY = "monsterra.backup.lastExportedAt";
const CLOCK_PRESETS = [
  { label: "Vancouver", zone: "America/Vancouver" },
  { label: "D.C.", zone: "America/New_York" },
  { label: "Beirut", zone: "Asia/Beirut" },
  { label: "Tehran", zone: "Asia/Tehran" }
];
const PLACEHOLDER_IMAGES=BACKDROP_IMAGES;
// The build has checked and compacted the feeds. Only entries from the public
// edition manifest become screens in the hosted reader.
const FEED_SETS = [];
const RECENT_STORY_MS = 1000 * 60 * 60 * 6;
const AGGREGATE_SCREEN_ORDER = ["all", "all-news-2", "all-all"];
const LANE_SPEED_RESET_EPSILON = 0.002;
const LANE_SPEED_PERSIST_DELAY_MS = 320;
const WHEEL_BIAS_SCALE = 0.00075;
const KEY_BIAS_STEP = 0.16;
const FAST_SCROLL_THRESHOLD = 5.2;
const FRAME_TARGET_MS = 16.67;
const FRAME_SMOOTHING_ALPHA = 0.08;
const PERF_SAMPLE_LIMIT = 120;
const PERF_READOUT_INTERVAL_MS = 180;
const VIRTUAL_RENDER_DISTANCE_PX = 260;
const VIRTUAL_OVERSCAN_BEFORE = 1.7;
const VIRTUAL_OVERSCAN_AFTER = 2.8;
const SMOOTH_VIRTUAL_RENDER_DISTANCE_PX = 430;
const SMOOTH_VIRTUAL_OVERSCAN_BEFORE = 0.95;
const SMOOTH_VIRTUAL_OVERSCAN_AFTER = 1.55;
const OPENED_STORY_LIMIT = 250;
const WHISPER_TIMEOUT_MS = 1600;
const STORAGE_KEYS = {
  selectedSetId: "worldstream.selectedSetId",
  speed: "worldstream.speed",
  laneSpeedBiases: "worldstream.laneSpeedBiases",
  openedStoryUrls: "worldstream.openedStoryUrls",
  visualQuality: "worldstream.visualQuality",
  imageAssist: "worldstream.imageAssist",
  perfReadoutMode: "worldstream.perfReadoutMode",
  toolbarCollapsed: "worldstream.toolbarCollapsed",
  localCustomSources: LOCAL_CUSTOM_SOURCE_STORAGE_KEY,
  aggregateMode: AGGREGATE_MODE_STORAGE_KEY,
  aggregateDepth: AGGREGATE_DEPTH_STORAGE_KEY,
  backupLastExportedAt: BACKUP_EXPORTED_STORAGE_KEY
};

const toolbar = document.querySelector(".toolbar");
const feedGrid = document.querySelector("#feedGrid");
const storyTemplate = document.querySelector("#storyTemplate");
const worldClocks = document.querySelector("#worldClocks");
const pauseToggle = document.querySelector("#pauseToggle");

const qualityToggle = document.querySelector("#qualityToggle");
const imageAssistToggle = document.querySelector("#imageAssistToggle");
const clearReadMarksButton = document.querySelector("#clearReadMarks");
const toolbarToggle = document.querySelector("#toolbarToggle");
const speedRange = document.querySelector("#speedRange");
const feedSetSelect = document.querySelector("#feedSetSelect");
const emojiGarden = document.querySelector(".toolbar-garden");
const commandWhisper = document.createElement("div");
const perfReadout = document.createElement("div");
const perfFpsValue = document.createElement("strong");
const perfSummary = document.createElement("span");
const perfChart = document.createElement("canvas");
const perfDetails = document.createElement("div");
const toolbarReveal = document.createElement("button");
const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const readerRelease = document.querySelector('meta[name="monsterra-version"]')?.content || "";

let lanes = [];

const state = {
  paused: false,
  speed: initialSpeed(),
  selectedSetId: "world",
  stories: [],
  laneMotion: [],
  laneSpeedBiases: initialLaneSpeedBiases(),
  openedStoryUrls: initialOpenedStoryUrls(),
  visualQuality: initialVisualQuality(),
  imageAssist: initialImageAssist(),
  photoGeneration: 0,
  perfReadoutMode: initialPerfReadoutMode(),
  toolbarCollapsed: initialToolbarCollapsed(),
  aggregateMode: initialAggregateMode(),
  aggregateDepth: initialAggregateDepth(),
  loadToken: 0,
  emojiTimer: null,
  whisperTimer: null,
  laneSpeedPersistTimer: null,
  clockTimer: null,
  lastFrameTime: 0,
  smoothedFrameMs: FRAME_TARGET_MS,
  frameSamples: [],
  frameMsSamples: [],
  lastPerfReadoutTime: 0,
  virtualRenderMs: [],
  virtualRenderSamples: [],
  activeImageLookups: 0,
  // Approved photo URLs live in the edition, not in mutable render state.
  // Bounded per-reader cooldown also covers repeated URLs in multiple lanes.
  imageFailureUntil: new Map(),
  photoAspects: new Map(),
  sourceFeedCache: new Map(),
  sourceHealth: new Map(),
  stats: initialStats(),
  activeLaneIndex: 0,
  isFastScrolling: false
};

// The existing Images Off setting is Stealth. No new identity or tracking
// storage is introduced. Clients must not transmit anything while absent/on.
window.MonsterraPrivacy = Object.freeze({ isStealth: () => !state.imageAssist });

commandWhisper.className = "command-whisper";
commandWhisper.setAttribute("role", "status");
commandWhisper.setAttribute("aria-live", "polite");
toolbar.appendChild(commandWhisper);

toolbarReveal.className = "toolbar-reveal";
toolbarReveal.type = "button";
toolbarReveal.textContent = "Show";
toolbarReveal.title = "Show topbar";
toolbarReveal.setAttribute("aria-controls", "toolbarControls");
toolbarReveal.setAttribute("aria-expanded", "true");
document.body.appendChild(toolbarReveal);

perfReadout.className = "perf-readout";
perfReadout.id = "readerStats";
perfReadout.setAttribute("role","button");
perfReadout.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();e.stopPropagation();togglePerfReadoutMode();}});
perfReadout.setAttribute("aria-label", "Monsterra local diagnostics");
perfFpsValue.textContent = "FPS --";
perfSummary.className = "perf-summary";
perfSummary.textContent = "warming up";
perfChart.width = 124;
perfChart.height = 30;
perfChart.setAttribute("aria-hidden", "true");
perfDetails.className = "perf-details";
perfReadout.append(perfFpsValue, perfSummary, perfChart, perfDetails);
document.body.appendChild(perfReadout);
applyVisualQuality();
applyImageAssistState();
applyPerfReadoutMode();
applyToolbarCollapsed();

speedRange.value = String(state.speed);

function cleanOptionText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeLanguageCode(value) {
  const normalized = cleanOptionText(value).toLowerCase();
  return /^[a-z]{2,3}(-[a-z0-9]+)?$/i.test(normalized) ? normalized : "en";
}

function normalizedFamily(value) {
  const key = cleanOptionText(value).toLowerCase().replace(/[^a-z0-9-]+/g, "-");
  return SOURCE_FAMILY_LABELS[key] ? key : "";
}

function inferSourceFamily(name = "", site = "") {
  const value = `${name} ${site}`.toLowerCase();
  if (/onion|clickhole|reductress|mcsweeney|hard times|wonkette/.test(value)) return "satire";
  if (/publicdomainreview|public domain|smithsonian|jstor|atlas obscura|damn interesting|library|archive|museum/.test(value)) return "archive";
  if (/hakai|oceanographic|ocean|marine|noaa|scripps|sea around us|sea shepherd|ocean wise|circle of blue|coast|water|blue/.test(value)) return "water";
  if (/africa|black agenda|allafrica|africanews|african arguments|africas a country|dawn|humanitarian|hindu|scalawag/.test(value)) return "africa";
  if (/19th|ms\.|women|gender|prism|autostraddle|lgbtq|washington blade|them\.|pinknews/.test(value)) return "gender";
  if (/china|pekingnology|dialogue earth|made in china|nk news|daily nk|nk pro|hankyoreh|ohmynews|pressian|inter-korea|asia|korea/.test(value)) return "china";
  if (/quanta|nautilus|knowable|undark|anthropocene|science|phys\.org|schneier/.test(value)) return "science";
  if (/mongabay|hakai|nasa|earth|climate|grist|yale|environment|nature|observatory|carbon brief|high country|revelator|biographic|bay nature/.test(value)) return "earth";
  if (/press tv|tehran|iran|palestin|al jazeera|middle east|cradle|monitor|mondoweiss|intifada|pars today|brasil de fato|icl noticias|intercept brasil|brasil wire|venezuelanalysis|rioonwatch|telesur/.test(value)) return "region";
  if (/jacobin|truthout|common dreams|counterpunch|fair|lever|nation|democracy now|drop site|verso|labor notes|perfect union|real news|monthly review|roar|briarpatch|maple|breakthrough|viewpoint|tempest|new politics|international viewpoint|spectre|jewish currents|baffler|organizing work|left voice|liberation news|workers world|breach|rabble|waging nonviolence|left east|lefteast|toward freedom|unicorn riot|yes!|current affairs|dissent/.test(value)) return "movement";
  if (/404 media|markup|techdirt|eff|ars technica|rest of world|krebs|bleepingcomputer|citizen lab|netblocks|pluralistic|register/.test(value)) return "tech";
  if (/pitchfork|eater|bon appetit|guardian culture|music|lithub|hyperallergic|arts|travel|food|colossal|aeon|marginalian|open culture|public books|pen america|little village|n\+1|lux magazine|protean|civil eats|foodprint|minimalist baker|naturally ella/.test(value)) return "culture";
  if (/nyt|guardian|propublica|bbc|reuters|apnews|france 24|dw|rfi/.test(value)) return "wire";
  if (/reddit|anime titties/.test(value)) return "wire";
  return "journal";
}

function sourceInitials(name = "") {
  const words = cleanOptionText(name)
    .replace(/&/g, " and ")
    .split(/[^A-Za-z0-9]+/)
    .filter((word) => word && !/^(the|and|of|for|a|an)$/i.test(word));
  const acronym = words.find((word) => /^[A-Z0-9]{2,5}$/.test(word));
  if (acronym) return acronym.slice(0, 4).toUpperCase();
  return (words.slice(0, 2).map((word) => word[0]).join("") || "WS").toUpperCase();
}

function sourceVisualFor(sourceItem = {}) {
  const label = cleanOptionText(sourceItem.dividerLabel) || sourceItem.name || "Publication";
  const family = normalizedFamily(sourceItem.family) || inferSourceFamily(sourceItem.name, sourceItem.site);
  const seed = cleanOptionText(sourceItem.visualKey) || `${sourceItem.name || label} ${sourceItem.site || ""}`;

  return {
    label,
    family,
    familyLabel: SOURCE_FAMILY_LABELS[family] || SOURCE_FAMILY_LABELS.journal,
    initials: sourceInitials(label),
    hue: Math.abs(hashString(`${seed} hue`)) % 360,
    tone: Math.abs(hashString(`${seed} tone`)) % 100
  };
}

function createFeed(lane, accent, sources) {
  return {
    lane,
    accent,
    sources,
    url: sources.map((item) => item.displayUrl || item.url).join("\n"),
    site: sources[0]?.site || sources[0]?.url || ""
  };
}

function feedSourceSummary(feed, diagnostics = null) {
  const sourceNames = feed.sources?.map((item) => item.name).filter(Boolean) || [];
  const feedLine = sourceNames.length ? `Feeds: ${sourceNames.join(", ")}` : feed.url;
  if (!diagnostics || !diagnostics.totalSources) return feedLine;

  const healthLine = `In this edition: ${diagnostics.successfulSources} publishers`;
  const failureLine = diagnostics.failedSourceNames?.length
    ? `Unavailable: ${diagnostics.failedSourceNames.join(", ")}`
    : "";

  return [feedLine, healthLine, failureLine].filter(Boolean).join("\n");
}

function hashString(value) {
  return [...String(value || "Monsterra")].reduce((hash, char) => {
    return ((hash << 5) - hash + char.charCodeAt(0)) | 0;
  }, 0);
}

function placeholderImageFor(seed) {
  const index = Math.abs(hashString(seed)) % PLACEHOLDER_IMAGES.length;
  return PLACEHOLDER_IMAGES[index];
}

function placeholderFocusFor(seed) {
  const hash = Math.abs(hashString(`${seed} focus`));
  const x = 24 + (hash % 53);
  const y = 28 + (Math.floor(hash / 53) % 41);
  return `${x}% ${y}%`;
}

function backdropImageFor(seed) {
  const index = Math.abs(hashString(`${seed} backdrop`)) % BACKDROP_IMAGES.length;
  return BACKDROP_IMAGES[index];
}

function getSelectedFeedSet() {
  return fieldReader.presentedSet(FEED_SETS.find((set) => set.id === state.selectedSetId));
}

function feedSetGroup(feedSet) {
  return feedSet?.group || "news";
}

function normalizeFeedSetId(value) {
  const normalized = String(value || "").trim();
  return SCREEN_ALIASES[normalized] || normalized;
}

function selectorRankForFeedSet(feedSet) {
  const aggregateRank = AGGREGATE_SCREEN_ORDER.indexOf(feedSet?.id);
  return aggregateRank === -1 ? AGGREGATE_SCREEN_ORDER.length + 1 : aggregateRank;
}

function sortFeedSetsForSelector(feedSets) {
  return feedSets
    .map((feedSet, index) => ({ feedSet, index }))
    .sort((a, b) => selectorRankForFeedSet(a.feedSet) - selectorRankForFeedSet(b.feedSet) || a.index - b.index)
    .map((item) => item.feedSet);
}

function feedSetsInSelectorOrder() {
  const grouped = FEED_GROUP_ORDER.flatMap((group) => {
    return sortFeedSetsForSelector(FEED_SETS.filter((feedSet) => feedSetGroup(feedSet) === group));
  });
  const groupedIds = new Set(grouped.map((feedSet) => feedSet.id));
  const ungrouped = sortFeedSetsForSelector(FEED_SETS.filter((feedSet) => !groupedIds.has(feedSet.id)));
  return [...grouped, ...ungrouped];
}

function applyFeedGroup(feedSet) {
  const group = feedSetGroup(feedSet);
  document.body.dataset.feedGroup = group;
  feedSetSelect.dataset.feedGroup = group;
}

function initialFeedSetId() {
  const hash = normalizeFeedSetId(location.hash.slice(1));
  if (FEED_SETS.some((set) => set.id === hash)) return hash;
  return FEED_SETS.find((set) => set.id === "world" && ["ready","delayed"].includes(set.entry.state))?.id
    || FEED_SETS.find((set) => ["ready","delayed"].includes(set.entry.state))?.id
    || FEED_SETS[0]?.id;
}

function initialSpeed() {
  const stored = readStoredValue(STORAGE_KEYS.speed);
  const storedSpeed = Number(stored);
  return stored && Number.isFinite(storedSpeed) ? clampSpeed(storedSpeed) : clampSpeed(speedRange.value);
}

function initialVisualQuality() {
  return readStoredValue(STORAGE_KEYS.visualQuality) === "smooth" ? "smooth" : "rich";
}

function initialImageAssist() {
  // A browser that prevents reading the mode preference must not unexpectedly
  // send publisher photo requests. Images can still be explicitly restored.
  try { return window.localStorage.getItem(STORAGE_KEYS.imageAssist) !== "off"; }
  catch { return false; }
}

function initialPerfReadoutMode() {
  const v = readStoredValue(STORAGE_KEYS.perfReadoutMode);
  return ["compact","expanded"].includes(v) ? v : "hidden";
}

function initialStats() {
  return {
    startedAt: performance.now(),
    feedRequests: { total: 0, pending: 0, success: 0, failed: 0 },
    cache: { hits: 0, misses: 0, stale: 0 },
    bytes: { feed: 0, json: 0, article: 0, images: 0 },
    images: { realRss: 0, hydrated: 0, placeholders: 0, brokenFallbacks: 0 },
    reddit: { items: 0, outbound: 0, retained: 0 }
  };
}

function initialToolbarCollapsed() {
  return readStoredValue(STORAGE_KEYS.toolbarCollapsed) === "yes";
}

function initialAggregateMode() {
  const stored = readStoredValue(AGGREGATE_MODE_STORAGE_KEY);
  return ["balanced", "newest", "image-rich"].includes(stored) ? stored : "balanced";
}

function initialAggregateDepth() {
  const stored = readStoredValue(AGGREGATE_DEPTH_STORAGE_KEY);
  return ["normal", "deep", "monster"].includes(stored) ? stored : "normal";
}

function aggregateSettings() {
  return {
    mode: state.aggregateMode,
    depth: state.aggregateDepth
  };
}

function setAggregateSettings(settings = {}) {
  const mode = ["balanced", "newest", "image-rich"].includes(settings.mode) ? settings.mode : state.aggregateMode;
  const depth = ["normal", "deep", "monster"].includes(settings.depth) ? settings.depth : state.aggregateDepth;
  state.aggregateMode = mode;
  state.aggregateDepth = depth;
  writeStoredValue(AGGREGATE_MODE_STORAGE_KEY, mode);
  writeStoredValue(AGGREGATE_DEPTH_STORAGE_KEY, depth);
  showWhisper(`Aggregate ${mode} / ${depth}`);
}

function readStoredValue(key) {
  try {
    return window.localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function writeStoredValue(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Local file privacy settings can block storage; the app still works.
  }
}

function readStorageMaybe(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorageMaybe(key, value) {
  try {
    if (value === null || typeof value === "undefined") window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, String(value));
    return true;
  } catch {
    return false;
  }
}

function readJsonValue(key, fallback) {
  const stored = readStoredValue(key);
  if (!stored) return fallback;

  try {
    return JSON.parse(stored);
  } catch {
    return fallback;
  }
}

function initialLaneSpeedBiases() {
  const stored = readJsonValue(STORAGE_KEYS.laneSpeedBiases, {});
  return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
}

function initialOpenedStoryUrls() {
  const stored = readJsonValue(STORAGE_KEYS.openedStoryUrls, []);
  return Array.isArray(stored) ? stored.filter(Boolean).slice(-OPENED_STORY_LIMIT) : [];
}

function clampSpeed(value) {
  return Math.max(Number(speedRange.min), Math.min(Number(speedRange.max), Number(value)));
}

function optionLabel(set) {
  return set.label + (set.entry.state === "unavailable" ? " (unavailable)" : set.entry.state === "delayed" ? " (delayed)" : "");
}

function populateFeedSetSelect() {
  const fragment = document.createDocumentFragment();

  FEED_GROUP_ORDER.forEach((group) => {
    const groupSets = sortFeedSetsForSelector(FEED_SETS.filter((feedSet) => feedSetGroup(feedSet) === group));
    if (!groupSets.length) return;

    const optgroup = document.createElement("optgroup");
    optgroup.label = FEED_GROUP_LABELS[group] || group;
    groupSets.forEach((feedSet) => {
      const option = document.createElement("option");
      option.value = feedSet.id;
      option.textContent = optionLabel(feedSet);
      option.dataset.group = group;
      optgroup.appendChild(option);
    });
    fragment.appendChild(optgroup);
  });

  sortFeedSetsForSelector(FEED_SETS.filter((feedSet) => !FEED_GROUP_ORDER.includes(feedSetGroup(feedSet)))).forEach((feedSet) => {
    const option = document.createElement("option");
    option.value = feedSet.id;
    option.textContent = optionLabel(feedSet);
    option.dataset.group = feedSetGroup(feedSet);
    fragment.appendChild(option);
  });

  feedSetSelect.replaceChildren(fragment);
  feedSetSelect.value = state.selectedSetId;
}

function shouldUseCompactScreenPicker() {
  return feedSetSelect.options.length >= 24 || window.innerHeight <= 820;
}

function openCompactScreenPicker(event) {
  if (event?.pointerType === "touch" || !shouldUseCompactScreenPicker() || feedSetSelect.size > 1) return;
  event?.preventDefault();
  feedSetSelect.size = Math.min(12, Math.max(6, feedSetSelect.options.length));
  feedSetSelect.classList.add("is-screen-listbox");
  feedSetSelect.closest("label")?.classList.add("is-screen-picker-open");
  feedSetSelect.focus({ preventScroll: true });
}

function closeCompactScreenPicker() {
  if (feedSetSelect.size <= 1) return;
  feedSetSelect.size = 1;
  feedSetSelect.classList.remove("is-screen-listbox");
  feedSetSelect.closest("label")?.classList.remove("is-screen-picker-open");
}

function showWhisper(message) {
  if (!message) return;

  commandWhisper.textContent = message;
  commandWhisper.classList.add("is-visible");
  window.clearTimeout(state.whisperTimer);
  state.whisperTimer = window.setTimeout(() => {
    commandWhisper.classList.remove("is-visible");
  }, WHISPER_TIMEOUT_MS);
}

function setPaused(paused, { announce = true } = {}) {
  state.paused = Boolean(paused);
  pauseToggle.textContent = state.paused ? "Resume" : "Pause";
  pauseToggle.setAttribute("aria-pressed", String(state.paused));
  if (state.paused) {
    state.isFastScrolling = false;
    feedGrid.classList.remove("is-fast-scrolling");
  }
  if (announce) showWhisper(state.paused ? "Paused" : "Resumed");
}

function setSpeed(value, { persist = true, announce = false } = {}) {
  state.speed = clampSpeed(value);
  speedRange.value = String(state.speed);
  if (persist) writeStoredValue(STORAGE_KEYS.speed, state.speed);
  if (announce) showWhisper(`Global pace ${Math.round(state.speed)}`);
}

function applyVisualQuality() {
  document.body.dataset.visualQuality = state.visualQuality;
  if (!qualityToggle) return;
  qualityToggle.textContent = state.visualQuality === "rich" ? "Reduce graphics" : "Restore full graphics";
  qualityToggle.classList.toggle("is-active", state.visualQuality === "rich");
  qualityToggle.setAttribute("aria-pressed", String(state.visualQuality === "rich"));
  qualityToggle.title = state.visualQuality === "smooth"
    ? "Smooth visuals: lighter paint while the stream runs"
    : "Rich visuals: full atmosphere and texture";
}

function setVisualQuality(value = state.visualQuality === "rich" ? "smooth" : "rich", { announce = true } = {}) {
  state.visualQuality = value === "smooth" ? "smooth" : "rich";
  writeStoredValue(STORAGE_KEYS.visualQuality, state.visualQuality);
  applyVisualQuality();
  startEmojiGarden();
  lanes.forEach((_, index) => renderVirtualLane(index, { force: true }));
  if (announce) showWhisper(state.visualQuality === "smooth" ? "Smooth mode" : "Rich mode");
}

function applyImageAssistState() {
  document.body.dataset.imageAssist = state.imageAssist ? "on" : "off";
  document.body.dataset.stealth = state.imageAssist ? "off" : "on";
  document.body.classList.toggle("quiet", !state.imageAssist);

  if (!imageAssistToggle) return;
  imageAssistToggle.textContent = state.imageAssist ? "Images" : "Stealth";
  imageAssistToggle.classList.toggle("is-active", state.imageAssist);
  imageAssistToggle.setAttribute("aria-pressed", String(state.imageAssist));
  imageAssistToggle.setAttribute("aria-label", "Publisher images (off means Stealth)");
  imageAssistToggle.title = state.imageAssist
    ? "Switch to Stealth: no publisher photo requests or new local read marks"
    : "Stealth on: restore publisher photos and local read marking. Already sent requests cannot be undone.";
}

function setImageAssist(enabled = !state.imageAssist, { announce = true, reload = true } = {}) {
  const savedFocus = typeof captureStoryFocus === "function" ? captureStoryFocus() : null;
  // Capture the current virtual slots BEFORE changing the card geometry.
  // The keyboard-focused exact story takes priority if it is in this lane.
  const modeAnchors = state.laneMotion.map((motion,index) => {
    const {virtual,track} = motion;
    if (!virtual || !track) return null;
    const pos = track.scrollTop;
    const focused = savedFocus?.index === index && [...(virtual.mounted || [])]
      .find(([,shell]) => shell.contains(document.activeElement))?.[0];
    if (focused) return {item:focused,relative:Math.max(0,Math.min(track.clientHeight-64,focused.offset-pos))};
    const item = virtual.items[firstVirtualIndexAt(virtual.items,pos)];
    return item ? {item,ratio:Math.max(0,Math.min(1,(pos-item.offset)/item.height))} : null;
  });
  const changed = state.imageAssist !== Boolean(enabled);
  state.imageAssist = Boolean(enabled);
  if (changed) state.photoGeneration += 1;
  if (state.imageAssist) state.imageFailureUntil = new Map(); // Explicit retry after Images off/on.
  else {
    // Detach already assigned photos before any further layout work. In-flight
    // network requests may already have left the browser and cannot be undone.
    feedGrid.querySelectorAll(".story img").forEach(img => {
      img.removeAttribute("srcset");
      img.removeAttribute("src");
      img.remove();
    });
  }
  writeStoredValue(STORAGE_KEYS.imageAssist, state.imageAssist ? "on" : "off");
  applyImageAssistState();
  if (changed) window.dispatchEvent(new CustomEvent("monsterra:stealth", {detail:{enabled:!state.imageAssist}}));
  if (announce) showWhisper(state.imageAssist ? "Images on" : "Stealth on");
  startEmojiGarden();
  state.laneMotion.forEach((motion,index) => {
    if (!motion.virtual || !motion.track) return;
    relayoutVirtualItems(motion.virtual,motion.track);
    updateLaneMetrics(index);
    const saved = modeAnchors[index];
    if (saved) {
      motion.position = saved.item.offset + (saved.relative !== undefined ? -saved.relative : saved.ratio * saved.item.height);
      applyAutonomousLanePosition(index);
    }
    renderVirtualLane(index,{force:true});
  });
  if (savedFocus) {
    const motion = state.laneMotion[savedFocus.index];
    const matches = [...(lanes[savedFocus.index]?.querySelectorAll(savedFocus.selector) || [])].filter(a =>
      !a.hidden && a.href === savedFocus.href && a.closest(".story-card")?.querySelector(".story")?.dataset.originalUrl === savedFocus.original);
    // Keep the exact surviving focused action visible, without jumping to
    // another story or changing the native motion algorithm.
    if (motion?.track && matches.length === 1) {
      const clip = motion.track.getBoundingClientRect(), box = matches[0].getBoundingClientRect();
      const delta = box.top < clip.top ? box.top-clip.top : box.bottom > clip.bottom ? box.bottom-clip.bottom : 0;
      if (delta) {
        motion.position = motion.track.scrollTop + delta;
        applyAutonomousLanePosition(savedFocus.index);
        renderVirtualLane(savedFocus.index);
      }
    }
    restoreStoryFocus(savedFocus);
  }
}

function applyPerfReadoutMode() {
  perfReadout.dataset.mode = state.perfReadoutMode;
  const active = state.perfReadoutMode !== "hidden";
  perfReadout.hidden = !active;
  perfReadout.tabIndex = active ? 0 : -1;
  document.querySelector("#statsToggle")?.setAttribute("aria-expanded",String(active));
  perfReadout.setAttribute("aria-expanded", String(state.perfReadoutMode === "expanded"));
}

function togglePerfReadoutMode({ announce = true } = {}) {
  const order = ["hidden", "compact", "expanded"];
  const current = order.includes(state.perfReadoutMode) ? order.indexOf(state.perfReadoutMode) : 0;
  state.perfReadoutMode = order[(current + 1) % order.length];
  writeStoredValue(STORAGE_KEYS.perfReadoutMode, state.perfReadoutMode);
  applyPerfReadoutMode();
  if (announce) showWhisper(`Stats ${state.perfReadoutMode}`);
}

function applyToolbarCollapsed() {
  document.body.dataset.toolbarCollapsed = state.toolbarCollapsed ? "yes" : "no";
  toolbarToggle?.setAttribute("aria-pressed", String(state.toolbarCollapsed));
  toolbarToggle?.setAttribute("aria-expanded", String(!state.toolbarCollapsed));
  toolbarReveal.setAttribute("aria-expanded", String(!state.toolbarCollapsed));
}

function setToolbarCollapsed(collapsed, { announce = true } = {}) {
  state.toolbarCollapsed = Boolean(collapsed);
  writeStoredValue(STORAGE_KEYS.toolbarCollapsed, state.toolbarCollapsed ? "yes" : "no");
  applyToolbarCollapsed();
  if (announce) showWhisper(state.toolbarCollapsed ? "Topbar hidden" : "Topbar shown");
}

function setActiveLane(index) {
  const nextIndex = Math.max(0, Math.min(lanes.length - 1, Number(index) || 0));
  state.activeLaneIndex = nextIndex;
  lanes.forEach((lane, laneIndex) => {
    lane.classList.toggle("is-active-lane", laneIndex === nextIndex);
  });
}

function laneSpeedKey(feedSetId, laneName) {
  return `${feedSetId}::${laneName}`;
}

function selectedLaneSpeedKey(index) {
  const feedSet = getSelectedFeedSet();
  const feed = feedSet?.feeds?.[index];
  return feed ? laneSpeedKey(feedSet.id, feed.lane) : "";
}

function getStoredLaneSpeedBias(feedSetId, laneName) {
  return Number(state.laneSpeedBiases[laneSpeedKey(feedSetId, laneName)] || 0);
}

function persistLaneSpeedBiases() {
  writeStoredValue(STORAGE_KEYS.laneSpeedBiases, JSON.stringify(state.laneSpeedBiases));
}

function scheduleLaneSpeedBiasPersist() {
  window.clearTimeout(state.laneSpeedPersistTimer);
  state.laneSpeedPersistTimer = window.setTimeout(persistLaneSpeedBiases, LANE_SPEED_PERSIST_DELAY_MS);
}

function formatSigned(value) {
  const rounded = Math.abs(value) < LANE_SPEED_RESET_EPSILON ? 0 : Number(value.toFixed(Math.abs(value) < 1 ? 2 : 1));
  const fixed = Math.abs(rounded) < 1 ? rounded.toFixed(2) : rounded.toFixed(1);
  return rounded > 0 ? `+${fixed}` : fixed;
}

function updateLaneSpeedCue(index) {
  const lane = lanes[index];
  const motion = state.laneMotion[index];
  if (!lane || !motion) return;

  const hasCustomPace = !motion.isStatic && Math.abs(motion.speedBias) >= LANE_SPEED_RESET_EPSILON;
  const label = hasCustomPace ? formatSigned(motion.speedBias) : "";
  const headerLabel = lane.querySelector("header p");
  lane.classList.toggle("has-custom-pace", hasCustomPace);
  lane.title = hasCustomPace ? `Custom lane pace ${label}` : "";
  if (headerLabel) {
    headerLabel.toggleAttribute("data-has-pace", hasCustomPace);
    if (hasCustomPace) {
      headerLabel.dataset.pace = label;
    } else {
      delete headerLabel.dataset.pace;
    }
  }
}

function setLaneSpeedBias(index, value, { announce = false, immediate = false } = {}) {
  const motion = state.laneMotion[index];
  const key = selectedLaneSpeedKey(index);
  if (!motion || motion.isStatic || !key) return;

  const clamped = clampVelocity(Number(value) || 0);
  const nextBias = Math.abs(clamped) < LANE_SPEED_RESET_EPSILON ? 0 : Number(clamped.toFixed(4));
  motion.speedBias = nextBias;

  if (nextBias) {
    state.laneSpeedBiases[key] = nextBias;
  } else {
    delete state.laneSpeedBiases[key];
  }

  if (immediate) {
    persistLaneSpeedBiases();
  } else {
    scheduleLaneSpeedBiasPersist();
  }
  updateLaneSpeedCue(index);
  if (announce) showWhisper(nextBias ? `Lane pace ${formatSigned(nextBias)}` : "Lane pace reset");
}

function clearLaneSpeedBias(index, { announce = false } = {}) {
  const motion = state.laneMotion[index];
  if (!motion || Math.abs(motion.speedBias) < LANE_SPEED_RESET_EPSILON) return;
  setLaneSpeedBias(index, 0, { announce, immediate: true });
}

function laneDriftFor(feedSetId, laneName, index) {
  const base = [0.91, 1.035, 0.965][index % 3] || 1;
  const nudge = ((Math.abs(hashString(`${feedSetId}:${laneName}`)) % 9) - 4) * 0.006;
  return base + nudge;
}

function updateLaneMetrics(index) {
  const motion = state.laneMotion[index];
  const track = motion?.track;
  if (!motion || !track) return 0;

  const scrollHeight = motion.virtual?.totalHeight || track.scrollHeight;
  motion.scrollBottom = Math.max(0, scrollHeight - track.clientHeight);
  motion.lastMetricTime = performance.now();
  return motion.scrollBottom;
}

function laneViewportPosition(motion, track) {
  return track?.scrollTop || 0;
}

function applyAutonomousLanePosition(index, now = performance.now()) {
  const motion = state.laneMotion[index], track = motion?.track;
  if (!track || !motion) return;
  // Keep the continuous position even when the UA quantizes scrollTop to its
  // physical scroll units. The read-back is only a marker for our own event.
  const position = Math.max(0, Math.min(motion.scrollBottom, motion.position));
  motion.position = position;
  motion.lastProgrammaticScrollTime = now;
  track.scrollTop = position;
  motion.programmaticScrollTop = track.scrollTop;
}

function isStoryOpened(url) {
  return Boolean(state.imageAssist && url && state.openedStoryUrls.includes(url));
}

function persistOpenedStoryUrls() {
  writeStoredValue(STORAGE_KEYS.openedStoryUrls, JSON.stringify(state.openedStoryUrls));
}

function markStoryOpened(url) {
  if (!state.imageAssist || !url) return;

  state.openedStoryUrls = state.openedStoryUrls.filter((item) => item !== url);
  state.openedStoryUrls.push(url);
  state.openedStoryUrls = state.openedStoryUrls.slice(-OPENED_STORY_LIMIT);
  persistOpenedStoryUrls();

  document.querySelectorAll(".story[data-original-url]").forEach((storyLink) => {
    if (storyLink.dataset.originalUrl === url) {
      storyLink.closest(".story-card")?.classList.add("is-opened-story");
    }
  });
}

function clearLocalReadMarks() {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.openedStoryUrls);
  } catch {
    showWhisper("Could not clear stored read marks");
    return;
  }
  state.openedStoryUrls = [];
  feedGrid.querySelectorAll(".is-opened-story").forEach(card => card.classList.remove("is-opened-story"));
  showWhisper("Local read marks cleared");
}

function selectFeedSet(id, { persist = true } = {}) {
  id = normalizeFeedSetId(id);
  if (!FEED_SETS.some(set => set.id === id)) return;
  if (location.hash !== "#" + id) {
    window.history[persist ? "pushState" : "replaceState"](null, "", "#" + id);
  }
  if (persist) writeStoredValue(STORAGE_KEYS.selectedSetId, id);
  if (state.imageAssist && persist && id !== state.selectedSetId) {
    try { window.MonsterraReadership?.deskSelected(id); } catch { /* Reader navigation is independent of readership. */ }
  }
  void openHostedDesk(id);
}

function clearLaneInteractionTimers(motion) {
  if (!motion) return;
  window.clearTimeout(motion.hoverEnterTimer);
  window.clearTimeout(motion.hoverLeaveTimer);
  motion.hoverEnterTimer = 0;
  motion.hoverLeaveTimer = 0;
  clearLaneTouches(motion);
}

function renderLanes(feedSet) {
  window.MonsterraModules?.unmount();
  state.laneMotion.forEach(clearLaneInteractionTimers);
  applyFeedGroup(feedSet);
  state.activeLaneIndex = 0;
  state.isFastScrolling = false;
  feedGrid.classList.remove("is-fast-scrolling");
  state.laneMotion = feedSet.feeds.map((feed, index) => ({
    track: null,
    isStatic: Boolean(feed.moduleId),
    velocity: 0,
    speedBias: 0, field: fieldReader.motion(feedSet.id,feed.lane),
    laneDrift: laneDriftFor(feedSet.id, feed.lane, index),
    smoothStep: 0,
    position: 0,
    scrollBottom: 0,
    lastMetricTime: 0,
    lastProgrammaticScrollTime: 0,
    programmaticScrollTop: null,
    lastNativeScrollAt: -Infinity,
    nativeTouch: false,
    touchPointers: new Set(),
    nativeTouches: new Set(),
    nativeTouchTargets: new Map(),
    dragging: false,
    dragged: false,
    lastY: 0,
    lastTime: 0,
    lastDY: 0,
    pointerInside: false,
    actionHovering: false
  }));

  const fragment = document.createDocumentFragment();

  feedSet.feeds.forEach((feed, index) => {
    const lane = document.createElement("article");
    lane.className = "feed-lane";
    if (feed.moduleId) lane.classList.add("is-module-lane");
    lane.dataset.feedIndex = String(index);
    lane.style.setProperty("--lane-accent", feed.accent);

    const header = document.createElement("header");
    const kicker = document.createElement("div");
    const label = document.createElement("p");
    const sourcePeek = document.createElement("button");
    const title = document.createElement("h2");
    const track = document.createElement("div");

    kicker.className = "lane-kicker";
    label.textContent = feedSet.label;
    sourcePeek.className = "lane-source-peek";
    sourcePeek.type = "button";
    sourcePeek.tabIndex = 0;
    sourcePeek.textContent = feed.moduleId ? "local" : "sources";
    sourcePeek.title = feedSourceSummary(feed);
    sourcePeek.setAttribute("aria-label", feedSourceSummary(feed));
    if (!feed.moduleId) sourcePeek.setAttribute("aria-haspopup", "dialog");
    sourcePeek.addEventListener("click", () => {
      if (!feed.moduleId && openLaneSources(index)) return;
      showWhisper(whisperFriendlySummary(sourcePeek.title || sourcePeek.getAttribute("aria-label") || ""));
    });
    sourcePeek.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      sourcePeek.click();
    });
    title.textContent = feed.lane;
    title.title = feed.lane;
    track.className = "feed-track";
    if(!feed.moduleId){track.tabIndex=0;track.setAttribute("aria-label",feed.lane+" stories. Scroll with the arrow keys or mouse wheel.")}
    if (feed.moduleId) track.classList.add("module-track");
    state.laneMotion[index].track = track;

    kicker.append(label, sourcePeek);
    if(!feed.moduleId)fieldReader.controls(kicker,state.laneMotion[index],feedSet.id,feed.lane);
    header.append(kicker, title);
    lane.append(header, track);
    fragment.appendChild(lane);
  });

  feedGrid.dataset.visibleColumns=String(feedSet.feeds.length);
  feedGrid.replaceChildren(fragment);
  lanes = [...feedGrid.querySelectorAll(".feed-lane")];
  setActiveLane(0);
  lanes.forEach((_, index) => updateLaneSpeedCue(index));
  setupLaneInteraction();
}

function statusFlowersFor(seed = "") {
  const offset = Math.abs(hashString(seed)) % PLANT_EMOJIS.length;
  return Array.from({ length: 7 }, (_, index) => PLANT_EMOJIS[(offset + index * 3) % PLANT_EMOJIS.length]).join(" ");
}

function setLaneStatus(laneElement, feed, heading, message) {
  laneElement.querySelector("header p").textContent = feed.lane;
  laneElement.querySelector("header h2").textContent = heading;
  applyLaneWarningState(laneElement, null);

  const motion = state.laneMotion[Number(laneElement.dataset.feedIndex)];
  if (motion) {
    motion.virtual = null;
    motion.scrollBottom = 0;
  }

  const isLoading = /^loading/i.test(heading);
  const status = document.createElement("div");
  status.className = `status ${isLoading ? "is-loading-status" : "is-offline-status"}`;

  const flowers = document.createElement("div");
  flowers.className = "status-flowers";
  flowers.setAttribute("aria-hidden", "true");
  flowers.textContent = statusFlowersFor(`${feed.lane} ${heading}`);

  const title = document.createElement("strong");
  title.textContent = isLoading ? "Gathering the wires" : heading;

  const hydrate = document.createElement("span");
  hydrate.className = "status-hydrate";
  hydrate.textContent = isLoading
    ? "Loading this published edition."
    : "Some wires are being stubborn. Monsterra will keep what it can.";

  const body = document.createElement("pre");
  body.textContent = `${feed.url}\n${message}`;

  status.append(flowers, title, hydrate, body);

  laneElement.querySelector(".feed-track").replaceChildren(status);
}
function preferredUrlFor(story) {
  return story.originalUrl;
}

function laneWarningText(diagnostics) {
  if (!diagnostics?.failedSources) return "";

  const countLabel = `${diagnostics.failedSources} source${diagnostics.failedSources === 1 ? "" : "s"} unavailable`;
  return diagnostics.failedSourceNames.length
    ? `${countLabel}: ${diagnostics.failedSourceNames.join(", ")}`
    : countLabel;
}

function applyLaneWarningState(laneElement, diagnostics) {
  const header = laneElement.querySelector("header");
  if (!header) return;

  let warning = header.querySelector(".lane-warning");
  const warningText = laneWarningText(diagnostics);
  const hasWarning = Boolean(warningText);

  laneElement.classList.toggle("has-source-warning", hasWarning);

  if (!hasWarning) {
    warning?.remove();
    return;
  }

  if (!warning) {
    warning = document.createElement("span");
    warning.className = "lane-warning";
    warning.textContent = "!";
    header.appendChild(warning);
  }

  warning.title = warningText;
  warning.setAttribute("aria-label", warningText);
}

function sourceDividerFor(story) {
  const divider = document.createElement("div");
  const sourceName = story.sourceName || story.source;
  const visual = story.sourceVisual || sourceVisualFor({ name: sourceName });
  divider.className = "source-divider";
  divider.dataset.sourceFamily = visual.family;
  divider.style.setProperty("--source-hue", String(visual.hue));

  const mark = document.createElement("span");
  mark.className = "source-divider-mark";
  mark.setAttribute("aria-hidden", "true");
  mark.textContent = visual.initials;

  const copy = document.createElement("span");
  copy.className = "source-divider-copy";

  const name = document.createElement("span");
  name.className = "source-divider-name";
  name.textContent = visual.label || sourceName;

  const family = document.createElement("span");
  family.className = "source-divider-family";
  family.textContent = visual.familyLabel;

  const flowers = document.createElement("span");
  flowers.className = "source-divider-flowers";
  flowers.setAttribute("aria-hidden", "true");
  flowers.textContent = "🌷";

  copy.append(name, family);
  divider.append(mark, copy, flowers);
  return divider;
}

function estimatedStoryItemHeight() {
  if(document.documentElement.dataset.readerSkin!=="original")return fieldReader.rowHeight();
  const storyHeight = Math.max(224, Math.min(340, window.innerHeight * 0.32));
  const footerAndDivider = window.innerWidth <= 720 ? 88 : 36;
  return Math.ceil(storyHeight + footerAndDivider);
}

function estimatedDividerItemHeight() {
  return 30;
}

const stealthLayoutCache = new WeakMap();
let stealthMeasureContext = null;
const STEALTH_FONT = '"Trebuchet MS", "Arial Narrow", Arial, sans-serif';

function reservedTextLines(text, width, font, cap) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 0;
  const context = stealthMeasureContext || (stealthMeasureContext = document.createElement("canvas").getContext("2d"));
  if (!context) return Math.max(1,Math.min(cap,Math.ceil(String(text).length*10/width)));
  context.font = font;
  const fits = str => context.measureText(str).width <= width;
  let lines = 1, row = "";
  for (const word of words) {
    const joined = row ? row + " " + word : word;
    if (fits(joined)) { row = joined; continue; }
    if (row) { lines += 1; row = ""; }
    if (fits(word)) { row = word; continue; }
    // Long URLs, CJK and other unspaced headlines wrap safely too.
    for (const ch of Array.from(word)) {
      if (row && !fits(row+ch)) { lines += 1; row = ""; }
      row += ch;
    }
    if (lines >= cap) return cap;
  }
  return Math.min(cap,lines);
}

function stealthLayoutFor(story,track) {
  const phone = window.innerWidth <= 720;
  const columns = phone ? 1 : window.innerWidth <= 1380 ? 2 : 3;
  const width = Math.max(85,(track?.clientWidth || window.innerWidth/columns)-22);
  const known = stealthLayoutCache.get(story);
  if (known?.width === width && known.phone === phone && known.title === story.title && known.summary === story.summary) return known;
  const titleSize = phone ? 19 : 18, titleLine = phone ? 24 : 23;
  const headline = Math.max(1,reservedTextLines(story.title,width,`700 ${titleSize}px ${STEALTH_FONT}`,18));
  const summary = reservedTextLines(story.summary,width,`400 14px ${STEALTH_FONT}`,2);
  const actionHeight = phone ? 42 : 32;
  const copyHeight = 14 + headline*titleLine + (summary ? 2+summary*18 : 0);
  const footerHeight = 20+3+actionHeight+5;
  const result = {width,phone,title:story.title,summary:story.summary,headline,summaryLines:summary,actionHeight,copyHeight,footerHeight,height:copyHeight+footerHeight+1};
  stealthLayoutCache.set(story,result);
  return result;
}

function itemHeightFor(item,track) {
  if (item.type === "divider") return estimatedDividerItemHeight();
  if (state.imageAssist) {
    delete item.stealthLayout;
    const geometry=fieldReader.rowGeometry(item.story,track);item.photoWidth=geometry.photoWidth;return geometry.height;
  }
  item.photoWidth=0;item.stealthLayout = stealthLayoutFor(item.story,track);
  return item.stealthLayout.height;
}

function applyVirtualItemGeometry(shell,item) {
  shell.style.height = `${item.height}px`;
  shell.classList.toggle("image-only-failed",document.documentElement.dataset.readerView==="photos"&&item.type==="story"&&item.height<=1);
  if(item.photoWidth)shell.style.setProperty("--field-photo-w",item.photoWidth+"px");else shell.style.removeProperty("--field-photo-w");
  shell.style.transform = `translate3d(0, ${item.offset}px, 0)`;
  const names = ["--stealth-copy-h","--stealth-footer-h","--stealth-title-lines","--stealth-summary-lines","--stealth-action-h"];
  const l = item.stealthLayout;
  if (l) [`${l.copyHeight}px`,`${l.footerHeight}px`,String(l.headline),String(l.summaryLines),`${l.actionHeight}px`].forEach((v,i)=>shell.style.setProperty(names[i],v));
  else names.forEach(name=>shell.style.removeProperty(name));
}

const PHOTO_RETRY_DELAY_MS = 30 * 60 * 1000;
const PHOTO_FAILURE_LIMIT = 512;
let photoRelayoutTimer=0;function schedulePhotoRelayout(){if(photoRelayoutTimer)return;photoRelayoutTimer=setTimeout(()=>{photoRelayoutTimer=0;window.dispatchEvent(new Event('resize'))},180)}

function rememberPhotoFailure(failures, url) {
  if (!url) return;
  failures.delete(url);
  failures.set(url, Date.now() + PHOTO_RETRY_DELAY_MS);
  while (failures.size > PHOTO_FAILURE_LIMIT) failures.delete(failures.keys().next().value);
}

/* Admission is shared by the actual mounted lanes. Visible image work always
 * outranks two future images per moving, visible lane. No detached preload objects,
 * extra fetch, or data on hidden/Stealth readers. The two slots are bounded even
 * while native scrolling outruns the virtual window. */
const photoAdmission = (() => {
  const active = new Map();
  let peak=0, started=0, buffered=0;
  const limit=2;
  const release=(img)=>{const job=active.get(img);if(!job)return;clearTimeout(job.timer);img.removeEventListener("load",job.done);img.removeEventListener("error",job.done);active.delete(img)};
  function start(img,kind) {
    if(active.size>=limit||!img.dataset.admitPhoto||img.dataset.photoStarted)return;
    let timer;
    const done=()=>{img.removeAttribute("data-photo-waiting");release(img)};
    const addr=img.dataset.admitPhoto;
    img.dataset.photoStarted="yes";
    img.dataset.photoKind=kind;
    img.addEventListener("load",done,{once:true});img.addEventListener("error",done,{once:true});
    timer=setTimeout(()=>{if(!active.has(img))return;release(img);img.removeAttribute("src");img.removeAttribute("data-photo-waiting");img.dispatchEvent(new Event("error"))},12000);
    active.set(img,{timer,done,generation:state.photoGeneration});
    started++;if(kind==="next")buffered++;
    peak=Math.max(peak,active.size);
    img.loading="eager";img.src=addr;
    if(img.complete&&img.naturalWidth)done();
  }
  function tick() {
    for(const [img,job] of active)if(!img.isConnected||!state.imageAssist||job.generation!==state.photoGeneration){
      release(img);img.removeAttribute("src");img.removeAttribute("data-photo-started");
    }
    if(document.hidden||!state.imageAssist||active.size>=limit)return;
    const now=performance.now(),current=[],ahead=[];
    const save=Boolean(navigator.connection?.saveData)||/^(slow-2g|2g)$/.test(navigator.connection?.effectiveType||"");
    for(const m of state.laneMotion){
      const t=m?.track,v=m?.virtual;if(!t||!v||m.isStatic||!v.mounted)continue;
      const r=t.getBoundingClientRect();if(r.right<=0||r.left>=innerWidth||r.bottom<=0||r.top>=innerHeight)continue;
      const top=t.scrollTop,end=top+t.clientHeight,reverse=m.field?.direction<0;
      const canBuffer=!save&&!state.paused&&!m.field?.paused&&!m.dragging&&!state.isFastScrolling&&Math.abs(m.smoothStep)<FAST_SCROLL_THRESHOLD&&now>=(m.manualUntil||0)&&now>=(m.bufferHoldUntil||0)&&now-m.lastNativeScrollAt>350;
      const next=[];
      for(const [item,shell] of v.mounted){
        if(item.type!=="story"||item.height<=1)continue;
        if(!item.story.hasRealImage)continue;
        const img=shell.querySelector("img");
        if(!img)continue;
        if(item.offset+item.height>top&&item.offset<end){
          if(img.dataset.admitPhoto&&!img.dataset.photoStarted)current.push(img);
        }else if(canBuffer){
          const d=reverse?top-(item.offset+item.height):item.offset-end;
          if(d>=0&&d<=Math.min(t.clientHeight*1.5,1200))next.push({img,d});
        }
      }
      next.sort((a,b)=>a.d-b.d);for(const {img} of next.slice(0,2)){if(img.dataset.admitPhoto&&!img.dataset.photoStarted)ahead.push(img)}
    }
    for(const img of current){if(active.size>=limit)return;start(img,"visible")}
    for(const img of ahead){if(active.size>=limit)return;start(img,"next")}
  }
  setInterval(tick,100);
  document.addEventListener("visibilitychange",tick);
  window.addEventListener("monsterra:stealth",tick);
  return {stats:()=>({active:active.size,peak,started,buffered})};
})();

function createStoryItem(story, now) {
  const node = storyTemplate.content.firstElementChild.cloneNode(true);
  const storyLink = node.querySelector(".story");
  const image = node.querySelector("img");
  const time = node.querySelector("time");
  const originalAction = node.querySelector(".copy-original");
  const archiveAction = node.querySelector(".copy-archive");
  const translateAction = node.querySelector(".copy-translate");
  const divider = node.querySelector(".plant-divider");
  const archiveUrl = mirrorUrlFor(story.originalUrl);
  const preferredUrl = preferredUrlFor(story);
  const translateUrl = translateUrlFor(story.originalUrl, story.language);
  const storySeed = `${story.sourceName} ${story.title} ${story.originalUrl}`;
  const generation = state.photoGeneration;
  const fallbackImage = state.imageAssist ? placeholderImageFor(storySeed) : "";
  const placeholderFocus = state.imageAssist ? placeholderFocusFor(storySeed) : "";
  const failures = state.imageFailureUntil;
  const approvedPhotoUrl = state.imageAssist && story.hasRealImage && story.image ? story.image : "";
  const failedUntil = failures.get(approvedPhotoUrl) || 0;
  if (failedUntil && failedUntil <= Date.now()) failures.delete(approvedPhotoUrl);
  const presentRealImage = Boolean(approvedPhotoUrl && failedUntil <= Date.now());

  node.classList.toggle("has-real-image", state.imageAssist && presentRealImage);
  node.classList.toggle("has-placeholder-image", state.imageAssist && !presentRealImage);
  node.classList.toggle("is-fresh-story", story.date && now - story.date.getTime() <= RECENT_STORY_MS);
  node.classList.toggle("is-opened-story", isStoryOpened(story.originalUrl));
  storyLink.href = story.key && typeof Folio !== 'undefined' && location.protocol !== 'file:'
    ? Folio.link(story.key, story.originalUrl) : preferredUrl;
  storyLink.draggable = false;
  if (state.imageAssist && !presentRealImage) storyLink.style.setProperty("--story-backdrop", `url("${fallbackImage}")`);
  storyLink.setAttribute("aria-label", `Open story · ${story.title}`);
  storyLink.dataset.originalUrl = story.originalUrl;
  storyLink.dataset.archiveUrl = archiveUrl;
  storyLink.dataset.imageStatus = !state.imageAssist ? "stealth" : presentRealImage ? story.imageStatus : "placeholder";
  storyLink.dataset.language = story.language || "en";
  storyLink.dataset.sourceFamily = story.sourceVisual?.family || "";
  if (state.imageAssist) {
    image.referrerPolicy="no-referrer";
    image.loading="lazy";
    if(presentRealImage){image.dataset.admitPhoto=approvedPhotoUrl;image.dataset.photoWaiting="yes"}else image.src=fallbackImage;
    image.style.objectPosition = presentRealImage ? "center center" : placeholderFocus;
    image.alt = "";
    image.decoding = "async";
    image.loading = "lazy";
    image.draggable = false;
    image.addEventListener("load",()=>{
      if(image.naturalWidth&&image.naturalHeight>image.naturalWidth*.9)image.dataset.tall="yes";
      if(!presentRealImage||!image.dataset.admitPhoto||!image.naturalWidth||!image.naturalHeight)return;
      const ratio=image.naturalWidth/image.naturalHeight,aspects=state.photoAspects,old=aspects.get(approvedPhotoUrl);
      if(old===undefined||Math.abs(old-ratio)>.03){
        aspects.delete(approvedPhotoUrl);aspects.set(approvedPhotoUrl,ratio);
        while(aspects.size>1024)aspects.delete(aspects.keys().next().value);
        if(document.documentElement.dataset.readerView!=="watch")schedulePhotoRelayout();
      }
    },{once:true});
    image.addEventListener("error", () => {
      if (!state.imageAssist || generation !== state.photoGeneration) return;
      state.stats.images.brokenFallbacks += 1;
      if (!presentRealImage) return; // The local fallback failed; don't request it in a loop.
      rememberPhotoFailure(failures, approvedPhotoUrl);schedulePhotoRelayout();
      node.classList.remove("has-real-image");
      node.classList.add("has-placeholder-image");
      storyLink.dataset.imageStatus = "placeholder";
      image.removeAttribute("data-photo-waiting");
      image.removeAttribute("data-admit-photo");
      image.src = fallbackImage;
      image.style.objectPosition = placeholderFocus;
    }, { once: true });
  } else {
    // No image node or decorative URL gets into a Stealth card, even inert.
    image.remove();
  }
  node.querySelector(".source").textContent = story.source;
  node.querySelector("h3").textContent = story.title;
  node.querySelector(".summary").textContent = state.imageAssist ? story.summary || "" : String(story.summary || "").trim();
  if (!state.imageAssist) {
    node.querySelector(".source").title = story.source;
    node.querySelector("h3").title = story.title;
    if (story.summary) node.querySelector(".summary").title = story.summary;
  }

  originalAction.href = story.originalUrl;
  originalAction.title = "Open original story link";
  archiveAction.href = archiveUrl;
  archiveAction.title = "Find previous captures on the Internet Archive (a capture may not exist)";
  if (translateAction) {
    if (shouldShowTranslate(story)) {
      translateAction.hidden = false;
      translateAction.href = translateUrl;
      translateAction.title = `Translate from ${normalizeLanguageCode(story.language)} to English`;
      setupOpenAction(translateAction, translateUrl, "Translate", story.originalUrl);
    } else {
      translateAction.hidden = true;
      translateAction.removeAttribute("href");
    }
  }
  setupStoryLink(storyLink, story.originalUrl);
  setupOpenAction(originalAction, story.originalUrl, "Original", story.originalUrl);
  setupOpenAction(archiveAction, archiveUrl, "Wayback", story.originalUrl);
  divider.textContent = generatePlantEmojis(storySeed);

  if (story.date) {
    time.dateTime = story.date.toISOString();
    time.textContent = new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit"
    }).format(story.date);
  } else {
    time.remove();
  }

  fieldReader.card(node,story);
  return node;
}

function refreshRenderedStoryImage(story) {
  if (!state.imageAssist || !story?.originalUrl || !story.image || !story.hasRealImage) return;

  document.querySelectorAll(".story[data-original-url]").forEach((storyLink) => {
    if (storyLink.dataset.originalUrl !== story.originalUrl) return;

    const node = storyLink.closest(".story-card");
    const image = storyLink.querySelector("img");
    if (!node || !image) return;

    node.classList.add("has-real-image");
    node.classList.remove("has-placeholder-image");
    storyLink.dataset.imageStatus = story.imageStatus || "article-page";
    image.src = story.image;
    image.style.objectPosition = "center center";
  });
}

function createVirtualItemNode(item, now) {
  if (item.type === "divider") {
    return sourceDividerFor({
      source: item.sourceName,
      sourceName: item.sourceName,
      sourceVisual: item.sourceVisual
    });
  }

  return createStoryItem(item.story, now);
}

function buildVirtualItems(stories, feed, track) {
  const items = [];
  let currentSourceName = "";
  let offset = 0;
  const showSourceDividers = !feed.suppressSourceDividers;

  stories.forEach((story) => {
    if (showSourceDividers && story.sourceName !== currentSourceName) {
      const divider = {
        type: "divider",
        sourceName: story.sourceName || story.source,
        sourceVisual: story.sourceVisual,
        height: estimatedDividerItemHeight(),
        offset
      };
      items.push(divider);
      offset += divider.height;
      currentSourceName = story.sourceName;
    }

    const storyItem = {
      type: "story",
      story,
      height: 0,
      offset
    };
    storyItem.height = itemHeightFor(storyItem,track);
    items.push(storyItem);
    offset += storyItem.height;
  });

  return {
    items,
    totalHeight: offset
  };
}

function relayoutVirtualItems(virtual,track) {
  let offset = 0;

  virtual.items.forEach((item) => {
    item.height = itemHeightFor(item,track);
    item.offset = offset;
    const shell = virtual.mounted?.get(item);
    if (shell) applyVirtualItemGeometry(shell,item);
    offset += item.height;
  });

  virtual.totalHeight = offset;
  track.classList.toggle("photo-all-failed",document.documentElement.dataset.readerView==="photos"&&virtual.items.some(i=>i.story)&&virtual.items.filter(i=>i.story).every(i=>i.height<=1));
  virtual.layer.style.height = `${offset}px`;
  virtual.start = -1;
  virtual.end = -1;
}

function firstVirtualIndexAt(items, position) {
  let low = 0;
  let high = items.length - 1;
  let answer = items.length;

  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const item = items[middle];

    if (item.offset + item.height >= position) {
      answer = middle;
      high = middle - 1;
    } else {
      low = middle + 1;
    }
  }

  return answer;
}

function virtualRenderDistance() {
  if (state.visualQuality !== "smooth") return VIRTUAL_RENDER_DISTANCE_PX;
  return window.innerWidth <= 720 ? SMOOTH_VIRTUAL_RENDER_DISTANCE_PX * 1.18 : SMOOTH_VIRTUAL_RENDER_DISTANCE_PX;
}

function virtualOverscanBefore() {
  if (state.visualQuality !== "smooth") return VIRTUAL_OVERSCAN_BEFORE;
  return window.innerWidth <= 720 ? 0.72 : SMOOTH_VIRTUAL_OVERSCAN_BEFORE;
}

function virtualOverscanAfter() {
  if (state.visualQuality !== "smooth") return VIRTUAL_OVERSCAN_AFTER;
  return window.innerWidth <= 720 ? 1.12 : SMOOTH_VIRTUAL_OVERSCAN_AFTER;
}

function renderVirtualLane(index, { force = false } = {}) {
  const motion = state.laneMotion[index];
  const virtual = motion?.virtual;
  const track = motion?.track;
  if (!motion || !virtual || !track) return;

  const viewport = Math.max(1, track.clientHeight);
  const startPosition = Math.max(0, track.scrollTop - viewport * virtualOverscanBefore());
  const endPosition = Math.min(virtual.totalHeight, track.scrollTop + viewport * (1 + virtualOverscanAfter()));
  const start = Math.max(0, firstVirtualIndexAt(virtual.items, startPosition));
  let end = start;

  while (end < virtual.items.length && virtual.items[end].offset <= endPosition) {
    end += 1;
  }

  if (!force && start === virtual.start && end === virtual.end) {
    virtual.lastRenderPosition = track.scrollTop;
    virtual.lastRenderTime = performance.now();
    state.virtualRenderMs[index] = 0;
    return;
  }

  const renderStart = performance.now();
  // Preserve overlapping cards (and their decoded images and focused links).
  // Forced redraws still recreate everything for image/quality/size changes.
  const mounted = virtual.mounted || (virtual.mounted = new Map());
  if (force) {
    virtual.layer.replaceChildren();
    mounted.clear();
  }
  const wanted = new Set(virtual.items.slice(start, end));
  for (const [item, shell] of mounted) {
    if (!wanted.has(item)) { shell.remove(); mounted.delete(item); }
  }
  let cursor = virtual.layer.firstElementChild;
  for (let itemIndex = start; itemIndex < end; itemIndex++) {
    const item = virtual.items[itemIndex];
    if (mounted.has(item)) {
      // The retained items use the same document order as the old window.
      cursor = mounted.get(item).nextElementSibling;
      continue;
    }
    const shell = document.createElement("div");
    shell.className = `virtual-item virtual-${item.type}`;
    applyVirtualItemGeometry(shell,item);
    shell.appendChild(createVirtualItemNode(item, virtual.now));
    virtual.layer.insertBefore(shell, cursor);
    mounted.set(item, shell);
  }
  virtual.start = start;
  virtual.end = end;
  virtual.lastRenderPosition = track.scrollTop;
  virtual.lastRenderTime = performance.now();
  state.virtualRenderMs[index] = virtual.lastRenderTime - renderStart;
  state.virtualRenderSamples.push(state.virtualRenderMs[index]);
  if (state.virtualRenderSamples.length > PERF_SAMPLE_LIMIT) {
    state.virtualRenderSamples.splice(0, state.virtualRenderSamples.length - PERF_SAMPLE_LIMIT);
  }
}

function scheduleVirtualLaneRender(index) {
  const motion = state.laneMotion[index];
  const virtual = motion?.virtual;
  if (!virtual || virtual.renderScheduled) return;

  virtual.renderScheduled = true;
  const run = () => {
    virtual.renderScheduled = false;
    if (state.laneMotion[index]?.virtual === virtual) renderVirtualLane(index);
  };

  if (window.requestIdleCallback) {
    window.requestIdleCallback(run, { timeout: 140 });
  } else {
    window.setTimeout(run, 0);
  }
}

function maybeRenderVirtualLane(index, now, { force = false } = {}) {
  const motion = state.laneMotion[index];
  const virtual = motion?.virtual;
  const track = motion?.track;
  if (!motion || !virtual || !track) return;

  if (force) {
    renderVirtualLane(index, { force: true });
    return;
  }

  const lastPosition = Number.isFinite(virtual.lastRenderPosition) ? virtual.lastRenderPosition : -Infinity;
  const movedEnough = Math.abs(track.scrollTop - lastPosition) >= virtualRenderDistance();

  if (movedEnough) {
    const first=virtual.items[virtual.start];const last=virtual.items[virtual.end-1];
    if(!first||!last||track.scrollTop<first.offset||track.scrollTop+track.clientHeight>last.offset+last.height)renderVirtualLane(index);
    else scheduleVirtualLaneRender(index);
  }
}

function renderLane(laneElement, feed, feedResult, options = {}) {
  const preserveScroll = Boolean(options.preserveScroll);
  laneElement.querySelector("header p").textContent = getSelectedFeedSet().label;
  laneElement.querySelector("header h2").textContent = feed.lane || feedResult.title.replace(/^BBC News - /, "");
  const sourcePeek = laneElement.querySelector(".lane-source-peek");
  if (sourcePeek) {
    const summary = feedSourceSummary(feed, feedResult.diagnostics);
    sourcePeek.title = summary;
    sourcePeek.setAttribute("aria-label", "Browse sources and headlines for "+feed.lane);
  }
  applyLaneWarningState(laneElement, feedResult.diagnostics);

  const track = laneElement.querySelector(".feed-track");
  const motion = state.laneMotion[Number(laneElement.dataset.feedIndex)];
  const previousScrollTop = preserveScroll ? track.scrollTop : 0;
  track.replaceChildren();
  track.scrollTop = previousScrollTop;
  if (motion) {
    motion.position = previousScrollTop;
    motion.programmaticScrollTop = null;
    motion.lastNativeScrollAt = -Infinity;
    motion.velocity = 0;
    motion.smoothStep = 0;
    motion.scrollBottom = 0;
    motion.lastMetricTime = 0;
  }

  if (!feedResult.stories.length) {
    setLaneStatus(laneElement, feed, "No stories", document.documentElement.dataset.readerView==="photos"?"No approved publisher photographs in this lane of the current edition.":"No publishable stories in this lane at the last check.");
    return;
  }

  const virtualLayout = buildVirtualItems(feedResult.stories, feed, track);
  const layer = document.createElement("div");
  layer.className = "virtual-lane";
  layer.style.height = `${virtualLayout.totalHeight}px`;
  track.appendChild(layer);
  if (motion) {
    motion.virtual = {
      layer,
      feed,
      now: Date.now(),
      items: virtualLayout.items,
      totalHeight: virtualLayout.totalHeight,
      start: -1,
      end: -1,
      renderScheduled: false
    };
    const bottom = updateLaneMetrics(Number(laneElement.dataset.feedIndex));
    if (preserveScroll && bottom > 0) {
      motion.position = Math.min(bottom, Math.max(0, previousScrollTop));
      applyAutonomousLanePosition(Number(laneElement.dataset.feedIndex));
    }
    renderVirtualLane(Number(laneElement.dataset.feedIndex), { force: true });
  }
  if (!preserveScroll) primeLaneMotion(laneElement);
}

function updateVirtualLaneStories(laneElement, feed, feedResult) {
  const index = Number(laneElement.dataset.feedIndex);
  const track = laneElement.querySelector(".feed-track");
  const motion = state.laneMotion[index];
  const virtual = motion?.virtual;

  if (!motion || !virtual || !track || !feedResult.stories.length) {
    renderLane(laneElement, feed, feedResult, { preserveScroll: true });
    return;
  }

  laneElement.querySelector("header p").textContent = getSelectedFeedSet().label;
  laneElement.querySelector("header h2").textContent = feed.lane || feedResult.title.replace(/^BBC News - /, "");
  const sourcePeek = laneElement.querySelector(".lane-source-peek");
  if (sourcePeek) {
    const summary = feedSourceSummary(feed, feedResult.diagnostics);
    sourcePeek.title = summary;
    sourcePeek.setAttribute("aria-label", "Browse sources and headlines for "+feed.lane);
  }
  applyLaneWarningState(laneElement, feedResult.diagnostics);

  const virtualLayout = buildVirtualItems(feedResult.stories, feed, track);
  virtual.feed = feed;
  virtual.now = Date.now();
  virtual.items = virtualLayout.items;
  virtual.totalHeight = virtualLayout.totalHeight;
  virtual.layer.style.height = `${virtualLayout.totalHeight}px`;
  motion.scrollBottom = Math.max(0, virtualLayout.totalHeight - track.clientHeight);
}

function primeLaneMotion(laneElement) {
  const index = Number(laneElement.dataset.feedIndex);
  const track = laneElement.querySelector(".feed-track");
  const motion = state.laneMotion[index];
  if (!motion) return;

  requestAnimationFrame(() => {
    if (state.laneMotion[index] !== motion) return;
    const bottom = updateLaneMetrics(index);
    if (state.paused || bottom <= 0) return;

    motion.position = Math.min(bottom, Math.max(track.scrollTop, 0) + paceFromSlider(state.speed) * motion.laneDrift);
    applyAutonomousLanePosition(index, performance.now());
    renderVirtualLane(index); // Already rendered above; fill only newly entered slots.
  });
}


function mirrorUrlFor(articleUrl) {
  return articleUrl ? "https://web.archive.org/web/*/" + articleUrl : "";
}

function shouldShowTranslate(story) {
  return !/^en(?:-|$)/i.test(normalizeLanguageCode(story?.language));
}

function translateUrlFor(articleUrl, language = "auto") {
  if (!articleUrl) return "";
  const sourceLanguage = normalizeLanguageCode(language) === "en" ? "auto" : normalizeLanguageCode(language);
  return `https://translate.google.com/translate?sl=${encodeURIComponent(sourceLanguage)}&tl=en&u=${encodeURIComponent(articleUrl)}`;
}

function setupStoryLink(anchor, storyUrl) {
  anchor.addEventListener("click", (event) => {
    if (event.defaultPrevented) return;
    markStoryOpened(storyUrl);
    showWhisper("Opened");
  });
}

function setupOpenAction(anchor, url, baseLabel, storyUrl=url) {
  anchor.textContent=baseLabel;
  anchor.href=url;
  anchor.addEventListener("click",event=>{
    if(event.defaultPrevented)return;
    markStoryOpened(storyUrl);
    flashAction(anchor,"Opened",baseLabel);
  });
}

function flashAction(anchor, label, baseLabel) {
  anchor.textContent = label;

  window.clearTimeout(anchor._flashTimer);
  anchor._flashTimer = window.setTimeout(() => {
    anchor.textContent = baseLabel;
  }, 1200);
}

function recordFrameSample(now, frameMs) {
  const fps = Math.max(0, Math.min(120, 1000 / Math.max(1, frameMs)));
  state.frameSamples.push(fps);
  state.frameMsSamples.push(frameMs);
  if (state.frameSamples.length > PERF_SAMPLE_LIMIT) {
    state.frameSamples.splice(0, state.frameSamples.length - PERF_SAMPLE_LIMIT);
  }
  if (state.frameMsSamples.length > PERF_SAMPLE_LIMIT) {
    state.frameMsSamples.splice(0, state.frameMsSamples.length - PERF_SAMPLE_LIMIT);
  }

  if (state.perfReadoutMode !== "hidden" && now - state.lastPerfReadoutTime >= PERF_READOUT_INTERVAL_MS) {
    state.lastPerfReadoutTime = now;
    updatePerfReadout(fps);
  }
}

function average(values) {
  const clean = values.filter((value) => Number.isFinite(value));
  return clean.length ? clean.reduce((total, value) => total + value, 0) / clean.length : 0;
}

function percentile(values, ratio) {
  const clean = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  if (!clean.length) return 0;
  return clean[Math.min(clean.length - 1, Math.max(0, Math.ceil(clean.length * ratio) - 1))];
}

function formatBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value >= 1024 * 1024) return `${(value / 1024 / 1024).toFixed(1)}MB`;
  if (value >= 1024) return `${Math.round(value / 1024)}KB`;
  return `${Math.round(value)}B`;
}

function measuredImageBytes() {
  const entries = performance.getEntriesByType?.("resource") || [];
  const total = entries
    .filter((entry) => entry.initiatorType === "img")
    .reduce((sum, entry) => sum + (entry.transferSize || entry.encodedBodySize || 0), 0);
  state.stats.bytes.images = total;
  return total;
}

function statsSnapshot(fps) {
  const visibleNodesByLane = state.laneMotion.map((motion) => motion?.virtual?.layer?.children.length || 0);
  const visibleNodes = visibleNodesByLane.reduce((total, count) => total + count, 0);
  const renderNow = state.virtualRenderMs.reduce((total, value) => total + (value || 0), 0);
  const frameAvg = average(state.frameMsSamples);
  const fpsAvg = frameAvg ? 1000 / frameAvg : 0;
  const fpsLow = Math.min(...state.frameSamples.filter((value) => Number.isFinite(value)), fps);
  const imageBytes = measuredImageBytes();
  const byteTotal = state.stats.bytes.feed + state.stats.bytes.json + state.stats.bytes.article + imageBytes;
  const imageTotal = state.stats.images.realRss + state.stats.images.hydrated + state.stats.images.placeholders;
  const placeholderPercent = imageTotal ? Math.round((state.stats.images.placeholders / imageTotal) * 100) : 0;
  // Diagnostics are sampled only when requested. No layout read is needed;
  // mounted cards include overscan and are not a count of all visible photos.
  const mountedPhotos = { loaded: 0, waiting: 0, fallback: 0, imagesOff: 0 };
  for (const card of feedGrid.querySelectorAll(".story-card")) {
    const image = card.querySelector("img");
    if (!state.imageAssist) mountedPhotos.imagesOff += 1;
    else if (!card.classList.contains("has-real-image")) mountedPhotos.fallback += 1;
    else if (image?.complete && image.naturalWidth > 0) mountedPhotos.loaded += 1;
    else mountedPhotos.waiting += 1;
  }
  const feedSet = getSelectedFeedSet();
  const customPaces = state.laneMotion
    .map((motion, index) => Math.abs(motion?.speedBias || 0) >= LANE_SPEED_RESET_EPSILON ? `${index + 1}:${formatSigned(motion.speedBias)}` : "")
    .filter(Boolean)
    .join(" ");

  return {
    fps,
    fpsAvg,
    fpsLow,
    frameAvg,
    frameP50: percentile(state.frameMsSamples, 0.50),
    frameP95: percentile(state.frameMsSamples, 0.95),
    frameP99: percentile(state.frameMsSamples, 0.99),
    frameWorst: percentile(state.frameMsSamples, 1),
    visibleNodes,
    visibleNodesByLane,
    renderNow,
    renderAvg: average(state.virtualRenderSamples),
    renderP95: percentile(state.virtualRenderSamples, 0.95),
    byteTotal,
    placeholderPercent,
    mountedPhotos,
    feedSet,
    customPaces: customPaces || "none"
  };
}

function statsTooltip(snapshot) {
  const stats = state.stats;
  return [
    `Monsterra diagnostics`,
    `Screen ${snapshot.feedSet?.label || "Opening"} (${snapshot.feedSet?.id || ""})`,
    `FPS ${snapshot.fps.toFixed(1)} avg ${snapshot.fpsAvg.toFixed(1)} low ${snapshot.fpsLow.toFixed(1)}`,
    `Raw frame ms · p50 ${snapshot.frameP50.toFixed(1)} · p95 ${snapshot.frameP95.toFixed(1)} · p99 ${snapshot.frameP99.toFixed(1)} · worst ${snapshot.frameWorst.toFixed(1)} (last ${state.frameMsSamples.length} frames)`,
    `Virtual nodes ${snapshot.visibleNodes} lanes ${snapshot.visibleNodesByLane.join("/")}`,
    `Virtual render ${snapshot.renderNow.toFixed(2)}ms avg ${snapshot.renderAvg.toFixed(2)} p95 ${snapshot.renderP95.toFixed(2)}`,
    `Edition requests ${stats.feedRequests.success}/${stats.feedRequests.total} ok, ${stats.feedRequests.failed} failed, ${stats.feedRequests.pending} pending`,
    `Cache ${stats.cache.hits} hits, ${stats.cache.misses} misses, ${stats.cache.stale} stale`,
    `Bytes total ${formatBytes(snapshot.byteTotal)} feed ${formatBytes(stats.bytes.feed)} json ${formatBytes(stats.bytes.json)} article ${formatBytes(stats.bytes.article)} img ${formatBytes(stats.bytes.images)}`,
    `Publisher photo addresses: ${stats.images.realRss + stats.images.hydrated} supplied, ${stats.images.placeholders} missing (unique desk stories)`,
    `Mounted cards, including overscan: ${snapshot.mountedPhotos.loaded} loaded, ${snapshot.mountedPhotos.waiting} waiting/lazy, ${snapshot.mountedPhotos.fallback} art, ${snapshot.mountedPhotos.imagesOff} image-off; ${stats.images.brokenFallbacks} image error events this session`,
    `Reddit items ${stats.reddit.items}, outbound ${stats.reddit.outbound}, retained ${stats.reddit.retained}`,
    `Toggles ${state.visualQuality}, images ${state.imageAssist ? "on" : "off"}, ${state.paused ? "paused" : "moving"}, topbar ${state.toolbarCollapsed ? "hidden" : "shown"}`,
    `Custom pace ${snapshot.customPaces}`
  ].join("\n");
}

function updatePerfReadout(fps) {
  if (!perfReadout.isConnected) return;

  const snapshot = statsSnapshot(fps);
  const stats = state.stats;
  perfFpsValue.textContent = `FPS ${Math.round(fps)}`;
  perfSummary.textContent = [
    `${state.smoothedFrameMs.toFixed(1)}ms`,
    formatBytes(snapshot.byteTotal),
    `src ${stats.feedRequests.success}/${Math.max(stats.feedRequests.total, 1)}`,
    `fail ${stats.feedRequests.failed}`,
    `img loaded ${snapshot.mountedPhotos.loaded}`,
    `no URL ${snapshot.placeholderPercent}%`
  ].join(" · ");
  perfDetails.innerHTML = `
    <span>fps <b>${snapshot.fps.toFixed(1)}</b> avg ${snapshot.fpsAvg.toFixed(1)} low ${snapshot.fpsLow.toFixed(1)}</span>
    <span>raw frame ms <b>p50 ${snapshot.frameP50.toFixed(1)} p95 ${snapshot.frameP95.toFixed(1)}</b> p99 ${snapshot.frameP99.toFixed(1)} worst ${snapshot.frameWorst.toFixed(1)}</span>
    <span>nodes <b>${snapshot.visibleNodes}</b> lanes ${snapshot.visibleNodesByLane.join("/")}</span>
    <span>render <b>${snapshot.renderNow.toFixed(2)}ms</b> avg ${snapshot.renderAvg.toFixed(2)} p95 ${snapshot.renderP95.toFixed(2)}</span>
    <span>requests <b>${stats.feedRequests.success}/${stats.feedRequests.total}</b> fail ${stats.feedRequests.failed} pending ${stats.feedRequests.pending}</span>
    <span>cache <b>${stats.cache.hits}</b> hit ${stats.cache.misses} miss ${stats.cache.stale} stale</span>
    <span>bytes <b>${formatBytes(snapshot.byteTotal)}</b> feed ${formatBytes(stats.bytes.feed)} article ${formatBytes(stats.bytes.article)} img ${formatBytes(stats.bytes.images)}</span>
    <span>photo URLs <b>${stats.images.realRss + stats.images.hydrated}</b> supplied ${stats.images.placeholders} missing</span>
    <span>mounted photos <b>${snapshot.mountedPhotos.loaded}</b> loaded ${snapshot.mountedPhotos.waiting} waiting/lazy ${snapshot.mountedPhotos.fallback} art ${snapshot.mountedPhotos.imagesOff} off · ${stats.images.brokenFallbacks} image errors</span>
    <span>reddit <b>${stats.reddit.items}</b> items ${stats.reddit.outbound} out ${stats.reddit.retained} kept</span>
    <span>${state.visualQuality} · images ${state.imageAssist ? "on" : "off"} · ${state.paused ? "paused" : "moving"} · pace ${snapshot.customPaces}</span>
  `;
  if (readerRelease && state.perfReadoutMode === "expanded") {
    const release = document.createElement("span");
    release.textContent = "Reader " + readerRelease;
    perfDetails.appendChild(release);
  }
  perfReadout.title = statsTooltip(snapshot);
  drawPerfChart();
}

function drawPerfChart() {
  if (state.visualQuality === "smooth") {
    perfChart.hidden = true;
    return;
  }
  perfChart.hidden = false;

  const context = perfChart.getContext("2d");
  if (!context) return;

  const width = 124;
  const height = 30;
  const ratio = Math.max(1, window.devicePixelRatio || 1);
  if (perfChart.width !== Math.round(width * ratio) || perfChart.height !== Math.round(height * ratio)) {
    perfChart.width = Math.round(width * ratio);
    perfChart.height = Math.round(height * ratio);
    perfChart.style.width = `${width}px`;
    perfChart.style.height = `${height}px`;
  }

  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  context.fillStyle = "rgba(0, 0, 0, 0.28)";
  context.fillRect(0, 0, width, height);

  const styles = getComputedStyle(document.body);
  const accent = styles.getPropertyValue("--group-c").trim() || "#58aeb7";
  const warm = styles.getPropertyValue("--group-b").trim() || "#d8b85b";
  const samples = state.frameSamples;
  const minFps = 18;
  const maxFps = 72;
  const pad = 4;
  const chartHeight = height - pad * 2;

  context.strokeStyle = "rgba(244, 241, 232, 0.18)";
  context.lineWidth = 1;
  const targetY = pad + (1 - ((60 - minFps) / (maxFps - minFps))) * chartHeight;
  context.beginPath();
  context.moveTo(0, targetY);
  context.lineTo(width, targetY);
  context.stroke();

  if (samples.length < 2) return;

  const step = width / Math.max(1, samples.length - 1);
  context.lineWidth = 2.4;
  context.strokeStyle = accent;
  context.shadowColor = warm;
  context.shadowBlur = 7;
  context.beginPath();

  samples.forEach((sample, index) => {
    const x = index * step;
    const clamped = Math.max(minFps, Math.min(maxFps, sample));
    const y = pad + (1 - ((clamped - minFps) / (maxFps - minFps))) * chartHeight;
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });

  context.stroke();
  const latest = samples[samples.length - 1];
  const latestY = pad + (1 - ((Math.max(minFps, Math.min(maxFps, latest)) - minFps) / (maxFps - minFps))) * chartHeight;
  context.fillStyle = warm;
  context.beginPath();
  context.arc(width - 4, latestY, 2.3, 0, Math.PI * 2);
  context.fill();
  context.shadowBlur = 0;
}

function paceFromSlider(value) {
  const normalized = Math.max(0, Math.min(1, Number(value) / 160));
  return 0.006 + Math.pow(normalized, 2.08) * 4.45;
}

function viewportAutoPaceScale() {
  const qualityScale = state.visualQuality === "smooth" ? 0.62 : 1;
  if (window.innerWidth <= 480) return 0.62 * qualityScale;
  if (window.innerWidth <= 720) return 0.76 * qualityScale;
  if (window.innerWidth <= 1040) return 0.88 * qualityScale;
  return qualityScale;
}

function whisperFriendlySummary(value = "") {
  const compact = String(value)
    .replace(/\s*\n+\s*/g, " | ")
    .replace(/\s+/g, " ")
    .trim();
  return compact.length > 220 ? `${compact.slice(0, 217)}...` : compact;
}

function nativeTouchActive(motion, now = performance.now()) {
  return Boolean(motion.nativeTouch && (motion.touchPointers.size ||
    motion.nativeTouches.size || now - motion.lastNativeScrollAt < 180));
}

function beginNativeTouch(motion, index) {
  motion.nativeTouch = true;
  motion.lastNativeScrollAt = performance.now();
  motion.position = motion.track.scrollTop;
  motion.programmaticScrollTop = null;
  motion.velocity = 0; // A new gesture supersedes an old release impulse.
  motion.smoothStep = 0;
  setActiveLane(index); // Do not clear the reader's persistent pace.
}

function autoScroll(now = performance.now()) {
  const hasPreviousFrame = Boolean(state.lastFrameTime);
  const elapsed = state.lastFrameTime ? Math.max(0, now - state.lastFrameTime) : FRAME_TARGET_MS;
  // Use elapsed time rather than frame count. A quarter-second ceiling
  // prevents a long suspended frame from teleporting the news lanes.
  const frameScale = Math.min(250, elapsed) / FRAME_TARGET_MS;
  state.smoothedFrameMs += (elapsed - state.smoothedFrameMs) * FRAME_SMOOTHING_ALPHA;
  state.lastFrameTime = now;
  if (hasPreviousFrame && elapsed > 0 && !document.hidden) recordFrameSample(now, elapsed);

  if (document.hidden) {
    requestAnimationFrame(autoScroll);
    return;
  }

  if (!state.paused) {
    let fastScrolling = false;

    lanes.forEach((lane, index) => {
      const motion = state.laneMotion[index];
      const track = motion?.track || lane.querySelector(".feed-track");
      if (!motion || motion.dragging || motion.isStatic) return;

      if (!motion.track) motion.track = track;
      // A native scrollbar, keyboard or touch pan may have moved the track
      // since the last frame. Respect it rather than overwriting that input.
      if (Number.isFinite(motion.programmaticScrollTop) &&
          Math.abs(track.scrollTop - motion.programmaticScrollTop) > 0.01) {
        motion.position = track.scrollTop;
        motion.programmaticScrollTop = null;
        motion.lastNativeScrollAt = now;
      }
      if (motion.field?.paused || now < (motion.manualUntil || 0) || nativeTouchActive(motion, now) || now - motion.lastNativeScrollAt < 100) return;
      motion.nativeTouch = false;
      const bottom = motion.scrollBottom || updateLaneMetrics(index);
      if (bottom <= 0) return;

      const hoverBias = motion.actionHovering ? 0.16 : motion.pointerInside ? 0.58 : 1;
      const focusBias = index === state.activeLaneIndex ? 0.82 : 1;
      const autoPace = paceFromSlider(state.speed) * motion.laneDrift * focusBias * viewportAutoPaceScale();
      const persistentStep = (autoPace + motion.speedBias) * hoverBias * (motion.field?.rate ?? 1) * (motion.field?.direction ?? 1);
      const releaseStep = motion.velocity * (motion.actionHovering ? 0.24 : 1);
      const targetStep = clampScrollStep(persistentStep + releaseStep);
      const easing = 1 - Math.pow(1 - (Math.abs(targetStep) > 4 ? 0.085 : 0.12), frameScale);
      motion.smoothStep += (targetStep - motion.smoothStep) * easing;

      const step = motion.smoothStep * frameScale;
      const start = Number.isFinite(motion.position) ? motion.position : track.scrollTop;
      const next = start + step;

      if (next >= bottom) {
        motion.position = 0;
      } else if (next < 0) {
        motion.position = bottom;
      } else {
        motion.position = next;
      }

      applyAutonomousLanePosition(index, now);
      maybeRenderVirtualLane(index, now);
      fastScrolling = fastScrolling || Math.abs(motion.smoothStep) >= FAST_SCROLL_THRESHOLD;
      motion.velocity *= Math.pow(0.992, frameScale);
      if (Math.abs(motion.velocity) < 0.003) motion.velocity = 0;
      if (Math.abs(motion.smoothStep) < 0.003 && !motion.velocity) motion.smoothStep = 0;
    });

    if (fastScrolling !== state.isFastScrolling) {
      state.isFastScrolling = fastScrolling;
      feedGrid.classList.toggle("is-fast-scrolling", fastScrolling);
    }
  }

  requestAnimationFrame(autoScroll);
}

function clampVelocity(value) {
  return Math.max(-10.5, Math.min(10.5, value));
}

function clampScrollStep(value) {
  return Math.max(-11.5, Math.min(11.5, value));
}

function nudgeActiveLane(delta) {
  const motion = state.laneMotion[state.activeLaneIndex];
  if (!motion || motion.isStatic) return;

  setLaneSpeedBias(state.activeLaneIndex, motion.speedBias + delta, { announce: true });
  motion.smoothStep = clampScrollStep(motion.smoothStep + delta * 0.25);
}

function resetActiveLanePace() {
  clearLaneSpeedBias(state.activeLaneIndex, { announce: true });
}

function normalizedWheelDelta(event) {
  const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE
    ? 16
    : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
      ? window.innerHeight
      : 1;
  const delta = event.deltaY * unit;
  return Math.sign(delta) * Math.min(Math.abs(delta), 160);
}

function isTypingTarget(target) {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest("button, input, select, textarea, [contenteditable='true']"));
}

function handleKeyboard(event) {
  if(event.target.closest?.("dialog,summary,button,a,select")) return;
  if (event.altKey || event.ctrlKey || event.metaKey || isTypingTarget(event.target) || event.target?.closest?.("#hostedModule")) return;

  if (event.key === " ") {
    event.preventDefault();
    setPaused(!state.paused);
    return;
  }

  if (event.key.toLowerCase() === "r") {
    event.preventDefault();
    showWhisper("Checking published edition");
    loadFeeds({ force: true });
    return;
  }

  if (event.target.closest?.("#hostedModule")) return;

  if (event.key.toLowerCase() === "q") {
    event.preventDefault();
    setVisualQuality();
    return;
  }

  if (event.key.toLowerCase() === "i") {
    event.preventDefault();
    setImageAssist();
    return;
  }

  if (event.key.toLowerCase() === "d") {
    event.preventDefault();
    togglePerfReadoutMode();
    return;
  }

  if (event.key.toLowerCase() === "t") {
    event.preventDefault();
    setToolbarCollapsed(!state.toolbarCollapsed);
    return;
  }

  if (event.key === "[") {
    event.preventDefault();
    setSpeed(state.speed - 8, { announce: true });
    return;
  }

  if (event.key === "]") {
    event.preventDefault();
    setSpeed(state.speed + 8, { announce: true });
    return;
  }

  if (/^[1-9]$/.test(event.key)) {
    const feedSet = feedSetsInSelectorOrder()[Number(event.key) - 1];
    if (feedSet) {
      event.preventDefault();
      selectFeedSet(feedSet.id);
    }
    return;
  }

  if (event.key === "ArrowDown" || event.key === "ArrowRight") {
    event.preventDefault();
    nudgeActiveLane(KEY_BIAS_STEP);
    return;
  }

  if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
    event.preventDefault();
    nudgeActiveLane(-KEY_BIAS_STEP);
    return;
  }

  if (event.key === "0") {
    event.preventDefault();
    resetActiveLanePace();
  }
}

function setupLaneInteraction() {
  lanes.forEach((lane, index) => {
    const track = lane.querySelector(".feed-track");
    const motion = state.laneMotion[index];
    if (!track || !motion) return;

    lane.addEventListener("pointerenter", (event) => {
      setActiveLane(index);
      if (event.pointerType === "touch") return;
      motion.pointerInside = true;
      lane.classList.add("is-pointer-lane");
    });
    lane.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "touch") return;
      motion.pointerInside = false;
      motion.actionHovering = false;
      lane.classList.remove("is-pointer-lane", "is-action-hover-lane");
    });
    lane.addEventListener("focusin", () => setActiveLane(index));

    if (motion.isStatic) {
      track.addEventListener("dragstart", (event) => {
        event.preventDefault();
      });
      return;
    }

    track.addEventListener("keydown",e=>{if(e.target===track&&["ArrowDown","ArrowUp","PageDown","PageUp","Home","End"," "].includes(e.key)){motion.manualUntil=performance.now()+1000;e.stopPropagation()}});
    track.addEventListener("scroll", () => {
      const now = performance.now();
      if (motion.dragging) return;
      const native = track.scrollTop;
      if (Number.isFinite(motion.programmaticScrollTop) &&
          Math.abs(native - motion.programmaticScrollTop) <= 0.01) return;
      motion.position = native;
      motion.programmaticScrollTop = null;
      motion.lastNativeScrollAt = now;
      maybeRenderVirtualLane(index, now);
    }, { passive: true });

    track.addEventListener("wheel", (event) => {
      // Pinch/modified-wheel browser zoom must not alter persistent lane pace.
      if (event.ctrlKey || event.metaKey) return;
      setActiveLane(index);
      motion.manualUntil = performance.now()+1000; motion.velocity=0; motion.smoothStep=0;
    }, { passive: true });

    track.addEventListener("pointerover", (event) => {
      if (event.pointerType === "touch") return;
      if (!event.target.closest(".story-actions, .story-footer")) return;
      motion.actionHovering = true;
      lane.classList.add("is-action-hover-lane");
    });

    track.addEventListener("pointerout", (event) => {
      if (event.pointerType === "touch") return;
      if (!motion.actionHovering) return;
      if (event.relatedTarget instanceof Element && event.relatedTarget.closest(".story-actions, .story-footer")) return;
      motion.actionHovering = false;
      lane.classList.remove("is-action-hover-lane");
    });

    track.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      if(event.pointerType!=="touch"&&event.clientX>=track.getBoundingClientRect().right-(track.offsetWidth-track.clientWidth))return;
      if (event.pointerType === "touch") {
        motion.touchPointers.add(event.pointerId);
        beginNativeTouch(motion, index);
        return;
      }
      setActiveLane(index);
      motion.position = track.scrollTop;
      motion.programmaticScrollTop = null;
      motion.lastNativeScrollAt = -Infinity;
      motion.dragging = true;
      motion.dragged = false;
      motion.lastY = event.clientY;
      motion.lastTime = performance.now();
      motion.lastDY = 0;
      motion.velocity = 0;
      motion.smoothStep = 0;
      track.classList.add("is-dragging");
      // Keep the release on the pressed link until a real scroll starts.
      motion.pressId=event.pointerId;
      motion.pressTarget=event.target.closest("a[href],button") || track;
      motion.pressTarget.setPointerCapture(event.pointerId);
    });

    track.addEventListener("pointermove", (event) => {
      if (!motion.dragging || event.pointerId !== motion.pressId) return;

      const now = performance.now();
      const dy = event.clientY - motion.lastY;
      if (!motion.dragged) {
        if (Math.abs(dy) < 5) return;
        motion.dragged=true;
        track.setPointerCapture(event.pointerId);
        clearLaneSpeedBias(index, { announce: true });
      }
      const dt = Math.max(8, now - motion.lastTime);
      const dragStep = dy * 1.08;

      track.scrollTop -= dragStep;
      motion.position = track.scrollTop;
      renderVirtualLane(index);
      motion.velocity = clampVelocity((-dragStep / dt) * 18.5);
      motion.lastDY = dragStep;
      motion.lastY = event.clientY;
      motion.lastTime = now;
    });

    // Pointercancel arrives at the start of a native pan on some browsers,
    // not the end of the finger contact. TouchEvents keep that contact alive.
    const releaseTouch = (event) => {
      for (const touch of event.changedTouches) {
        motion.nativeTouches.delete(touch.identifier);
        const target = motion.nativeTouchTargets.get(touch.identifier);
        if (target) {
          motion.nativeTouchTargets.delete(touch.identifier);
          if (![...motion.nativeTouchTargets.values()].includes(target)) {
            target.removeEventListener("touchend", releaseTouch);
            target.removeEventListener("touchcancel", releaseTouch);
          }
        }
      }
      if (!motion.nativeTouches.size) motion.touchPointers.clear();
      motion.lastNativeScrollAt = performance.now();
    };
    track.addEventListener("touchstart", (event) => {
      for (const touch of event.changedTouches) {
        motion.nativeTouches.add(touch.identifier);
        // A fast native pan may virtualize the original target out of the
        // DOM. Keep release handling on that exact target until touch end.
        // TouchEvents still target the element where the finger went down.
        const target = touch.target;
        motion.nativeTouchTargets.set(touch.identifier, target);
        target.addEventListener("touchend", releaseTouch, { passive: true });
        target.addEventListener("touchcancel", releaseTouch, { passive: true });
        motion.releaseNativeTouch = releaseTouch;
      }
      beginNativeTouch(motion, index);
    }, { passive: true });
    track.addEventListener("touchend", releaseTouch, { passive: true });
    track.addEventListener("touchcancel", releaseTouch, { passive: true });

    function releasePointer(event) {
      if (event.pointerType === "touch") {
        motion.touchPointers.delete(event.pointerId);
        motion.lastNativeScrollAt = performance.now();
        return;
      }
      if (!motion.dragging || event.pointerId !== motion.pressId) return;
      motion.pressTarget=null;
      motion.pressId=null;
      motion.dragging = false;
      motion.position = track.scrollTop;
      motion.programmaticScrollTop = motion.position;
      motion.lastNativeScrollAt = -Infinity;
      if (motion.dragged) {
        motion.velocity = clampVelocity(motion.velocity * 1.42);
        motion.smoothStep = clampScrollStep((motion.smoothStep * 0.28) + (motion.velocity * 0.86));
      }
      track.classList.remove("is-dragging");
      if (track.hasPointerCapture(event.pointerId)) {
        track.releasePointerCapture(event.pointerId);
      }
    }

    track.addEventListener("pointerup", releasePointer);
    track.addEventListener("pointercancel", releasePointer);
    track.addEventListener("dragstart", (event) => {
      event.preventDefault();
    });
    track.addEventListener("click", (event) => {
      if (!motion.dragged || event.detail === 0) return;
      event.preventDefault();
      motion.dragged = false;
    }, true);
  });
}

function generatePlantEmojis(seed = "") {
  let divider = "";
  const hashed = seed ? Math.abs(hashString(seed)) : 0;
  for (let index = 0; index < 5; index++) {
    const emojiIndex = seed
      ? (hashed + index * 7 + Math.abs(hashString(`${seed}:${index}`))) % PLANT_EMOJIS.length
      : Math.floor(Math.random() * PLANT_EMOJIS.length);
    divider += PLANT_EMOJIS[emojiIndex];
  }
  return divider;
}

function growEmoji() {
  if (!emojiGarden || !state.imageAssist || reduceMotionQuery.matches || state.visualQuality === "smooth") return;

  const emoji = document.createElement("span");
  emoji.className = "emoji";
  emoji.textContent = PLANT_EMOJIS[Math.floor(Math.random() * PLANT_EMOJIS.length)];
  emoji.style.left = `${Math.random() * 100}%`;

  emojiGarden.appendChild(emoji);

  while (emojiGarden.children.length > 60) {
    emojiGarden.firstElementChild.remove();
  }

  emoji.addEventListener("animationend", () => {
    emoji.remove();
  }, { once: true });
}

function startEmojiGarden() {
  if (!emojiGarden) return;
  window.clearInterval(state.emojiTimer);
  emojiGarden.replaceChildren();
  if (!state.imageAssist || document.documentElement.dataset.easter!=="on") return;
  // Easter is a short calendar event; static flourish, no indefinite animation.
  emojiGarden.textContent="🌱 🥚 🌷";
}

function renderWorldClocks() {
  if (!worldClocks) return;

  const fragment = document.createDocumentFragment();
  CLOCK_PRESETS.forEach((clock) => {
    const item = document.createElement("div");
    item.className = "world-clock";
    item.title = clock.zone;

    const label = document.createElement("span");
    label.className = "world-clock-label";
    label.textContent = clock.label;

    const value = document.createElement("span");
    value.className = "world-clock-value";
    value.textContent = new Intl.DateTimeFormat(undefined, {
      timeZone: clock.zone,
      hour: "numeric",
      minute: "2-digit"
    }).format(new Date());

    item.append(label, value);
    fragment.appendChild(item);
  });

  worldClocks.replaceChildren(fragment);
}

function startWorldClocks() {
  renderWorldClocks();
  window.clearInterval(state.clockTimer);
  state.clockTimer = window.setInterval(renderWorldClocks, 30000);
}

pauseToggle.addEventListener("click", () => {
  setPaused(!state.paused);
});



qualityToggle?.addEventListener("click", () => {
  setVisualQuality();
});

imageAssistToggle?.addEventListener("click", () => {
  setImageAssist();
});
clearReadMarksButton?.addEventListener("click", clearLocalReadMarks);

toolbarToggle?.addEventListener("click", () => {
  setToolbarCollapsed(true);
});

toolbarReveal.addEventListener("click", () => {
  setToolbarCollapsed(false);
});

perfReadout.addEventListener("click", () => {
  togglePerfReadoutMode();
});

speedRange.addEventListener("input", () => {
  setSpeed(speedRange.value, { announce: true });
});

feedSetSelect.addEventListener("change", () => {
  selectFeedSet(feedSetSelect.value);
  closeCompactScreenPicker();
});

feedSetSelect.addEventListener("pointerdown", (event) => {
  openCompactScreenPicker(event);
});

feedSetSelect.addEventListener("blur", () => {
  window.setTimeout(closeCompactScreenPicker, 120);
});

feedSetSelect.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeCompactScreenPicker();
});

document.addEventListener("pointerdown", (event) => {
  const pickerLabel = feedSetSelect.closest("label");
  if (pickerLabel && !pickerLabel.contains(event.target)) closeCompactScreenPicker();
});

document.addEventListener("keydown", handleKeyboard);

window.addEventListener("hashchange", () => {
  if (!FEED_SETS.length) return;
  const requested = initialFeedSetId();
  if (requested !== state.selectedSetId || location.hash !== "#" + requested) selectFeedSet(requested, { persist: false });
});

document.addEventListener("visibilitychange", () => {
  state.lastFrameTime = 0;
  if (document.hidden) clearNativeTouches();
});
window.addEventListener("blur", clearNativeTouches);

function clearLaneTouches(motion) {
  if (!motion.nativeTouch) return;
  for (const target of new Set(motion.nativeTouchTargets.values())) {
    target.removeEventListener("touchend", motion.releaseNativeTouch);
    target.removeEventListener("touchcancel", motion.releaseNativeTouch);
  }
  motion.nativeTouchTargets.clear();
  motion.touchPointers.clear();
  motion.nativeTouches.clear();
  motion.lastNativeScrollAt = performance.now();
}
function clearNativeTouches() {
  for (const motion of state.laneMotion) clearLaneTouches(motion);
}

window.addEventListener("pagehide", () => {
  persistLaneSpeedBiases();
});

window.addEventListener("resize", () => {
  state.laneMotion.forEach((motion, index) => {
    const virtual = motion.virtual;
    if (!virtual || !motion.track) {
      updateLaneMetrics(index);
      return;
    }
    // Preserve the same slot and its fractional position instead of retaining
    // absolute pixels when the card height changes. Item identity also handles
    // dividers and intentionally repeated articles.
    const pos = motion.track.scrollTop;
    const anchor = virtual.items[firstVirtualIndexAt(virtual.items, pos)];
    const ratio = anchor ? Math.max(0, Math.min(1, (pos - anchor.offset) / anchor.height)) : 0;
    relayoutVirtualItems(virtual,motion.track);
    updateLaneMetrics(index);
    if (anchor) {
      motion.position = anchor.offset + ratio * anchor.height;
      applyAutonomousLanePosition(index);
    }
    renderVirtualLane(index);
  });
});

function onReducedMotionPreference() {
  // Automatic lanes respect the same OS preference as the emoji garden and
  // headline animation. Explicit Resume (or Space) remains available.
  if (reduceMotionQuery.matches) setPaused(true, { announce: false });
  startEmojiGarden();
}

if (reduceMotionQuery.addEventListener) {
  reduceMotionQuery.addEventListener("change", onReducedMotionPreference);
} else if (reduceMotionQuery.addListener) {
  reduceMotionQuery.addListener(onReducedMotionPreference);
}
if (reduceMotionQuery.matches) setPaused(true, { announce: false });

startEdition();
startWorldClocks();
startEmojiGarden();
autoScroll();
