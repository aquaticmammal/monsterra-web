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
const MONSTERRA = window.MONSTERRA || {
  name: "Monsterra",
  modules: [],
  adapters: [],
  sourcePacks: [],
  getModule() {
    return null;
  }
};
const CUSTOM_SOURCE_WINDOW_KEY = "WORLDSTREAM_CUSTOM_SOURCES";
const MONSTERRA_CUSTOM_SOURCE_WINDOW_KEY = "MONSTERRA_CUSTOM_SOURCES";
const LOCAL_CUSTOM_SOURCE_STORAGE_KEY = "monsterra.customSources.local";
const AGGREGATE_MODE_STORAGE_KEY = "monsterra.aggregate.mode";
const AGGREGATE_DEPTH_STORAGE_KEY = "monsterra.aggregate.depth";
const BACKUP_EXPORTED_STORAGE_KEY = "monsterra.backup.lastExportedAt";
const DROP_SITE_ARCHIVE_URL = "https://www.dropsitenews.com/api/v1/archive?sort=new&search=&offset=0&limit=24";
const CLOCK_PRESETS = [
  { label: "Vancouver", zone: "America/Vancouver" },
  { label: "D.C.", zone: "America/New_York" },
  { label: "Beirut", zone: "Asia/Beirut" },
  { label: "Tehran", zone: "Asia/Tehran" }
];
const ARTICLE_IMAGE_PAGE_LIMIT = 6;
const ARTICLE_IMAGE_CONCURRENCY = 2;
const UNIVERSAL_ARTICLE_IMAGE_PAGE_LIMIT = 3;
const AGGREGATE_ARTICLE_IMAGE_PAGE_LIMIT = 0;

const PLACEHOLDER_IMAGES=BACKDROP_IMAGES;
const FEED_SETS = [
  {
    id: "iran-palestine",
    label: "West Asia / Palestine / Empire",
    group: "news",
    feeds: [
      createFeed("Iran / Regional Wire", "#d84f42", [
        pressTvSource(),
        source("Tehran Times", "https://www.tehrantimes.com/rss", "https://www.tehrantimes.com/"),
        source("Iran Press", "https://iranpress.com/rss", "https://iranpress.com/", { family: "region" }),
        source("Pars Today", "https://parstoday.ir/en/rss", "https://parstoday.ir/"),
        source("Al Jazeera", "https://www.aljazeera.com/xml/rss/all.xml", "https://www.aljazeera.com/"),
        source("Middle East Eye", "https://www.middleeasteye.net/rss", "https://www.middleeasteye.net/"),
        dropSiteSource(),
        movementSource("Breakthrough News", "https://breakthroughnews.org/feed/", "https://breakthroughnews.org/")
      ]),
      createFeed("Palestine / Solidarity", "#51b36c", [
        source("Electronic Intifada", "https://electronicintifada.net/rss.xml", "https://electronicintifada.net/"),
        source("Mondoweiss", "https://mondoweiss.net/feed/", "https://mondoweiss.net/"),
        source("Middle East Monitor", "https://www.middleeastmonitor.com/feed/", "https://www.middleeastmonitor.com/"),
        movementSource("Jewish Currents", "https://jewishcurrents.org/feed", "https://jewishcurrents.org/", {
          imagePageFallback: true,
          pageImageLimit: 6
        }),
        movementSource("Peoples Dispatch", "https://peoplesdispatch.org/feed/", "https://peoplesdispatch.org/"),
        movementSource("Liberation News", "https://www.liberationnews.org/feed/", "https://www.liberationnews.org/")
      ]),
      createFeed("Anti-Imperial / Context", "#58aeb7", [
        source("The Cradle", "https://thecradle.co/feed/", "https://thecradle.co/"),
        source("Al-Monitor", "https://www.al-monitor.com/rss", "https://www.al-monitor.com/"),
        source("Tehran Times", "https://www.tehrantimes.com/rss", "https://www.tehrantimes.com/"),
        pressTvSource(),
        movementSource("The Grayzone", "https://thegrayzone.com/feed/", "https://thegrayzone.com/", {
          imagePageFallback: true,
          pageImageLimit: 6
        }),
        movementSource("Toward Freedom", "https://towardfreedom.org/feed/", "https://towardfreedom.org/", {
          imagePageFallback: true,
          pageImageLimit: 6
        }),
        movementSource("Democracy Now!", "https://www.democracynow.org/democracynow.rss", "https://www.democracynow.org/")
      ])
    ]
  }
];
const RECENT_STORY_MS = 1000 * 60 * 60 * 6;
const ARTICLE_IMAGE_INITIAL_WAIT_MS = 2400;
const UNIVERSAL_ARTICLE_IMAGE_INITIAL_WAIT_MS = 900;
const DEFAULT_AGGREGATE_STORY_LIMIT = 420;
const AGGREGATE_STORY_LIMITS = {
  all: 540,
  "all-news-2": 420,
  "all-all": 900,
  "breaking-news-desk": 180
};
const AGGREGATE_APPEND_HEADROOM = 1.65;
const AGGREGATE_SCREEN_ORDER = ["all", "all-news-2", "all-all"];
const AGGREGATE_PARTIAL_RENDER_MS = 900;
const AGGREGATE_PARTIAL_MIN_STORY_DELTA = 18;
const AGGREGATE_FIRST_PAINT_MIN_SOURCES = 7;
const AGGREGATE_FIRST_PAINT_MIN_STORIES = 24;
const AGGREGATE_FIRST_PAINT_SETTLED_FALLBACK = 18;
const LANE_PARTIAL_RENDER_MS = 850;
const LANE_PARTIAL_MIN_STORY_DELTA = 8;
const ALL_NEWS_CONCURRENCY = 8;
const BREAKING_URGENT_RE = /\b(breaking|shooting|shooter|shot|gunfire|killed|dead|dies|fatal|attack|stabbing|crash|collision|explosion|blast|fire|wildfire|smoke|flood|tornado|hurricane|earthquake|evacuat|emergency|lockdown|arrest|charged|indict|convict|sentenc|court|judge|supreme court|lawsuit|blocks|strike|walkout|lockout|recall|outbreak|missing|amber alert|hostage|riot|protest|raid)\b/i;
const BREAKING_CIVIC_RE = /\b(election|primary|vote|ballot|governor|mayor|senate|congress|parliament|minister|police|sheriff|school|university|hospital|airport|border|immigration|labor|union|workers|strike|court|judge|law|bill|budget|corruption|investigation|housing|homeless|climate|pipeline|oil|gas|power outage|transit)\b/i;
const BREAKING_SOFT_RE = /\b(opinion|review|movie|tv|television|celebrity|sports|recipe|restaurant|lifestyle|travel|study suggests|researchers say|what to know|how to|why|guide|explainer|morning news brief|newsletter|podcast)\b/i;
const BREAKING_CANADA_RE = /\b(canada|canadian|ontario|toronto|vancouver|british columbia|b\.c\.|alberta|calgary|edmonton|saskatchewan|manitoba|winnipeg|quebec|montreal|ottawa|nova scotia|new brunswick|newfoundland|yukon|nunavut|northwest territories|rcmp|gta|niagara|hamilton|halton|vaughan)\b/i;
const BREAKING_US_RE = /\b(united states|u\.s\.|us\b|america|american|white house|congress|senate|supreme court|federal|california|texas|florida|new york|washington|oregon|illinois|georgia|san diego|los angeles|chicago|houston|dallas|atlanta|seattle|portland)\b/i;
const BREAKING_LOCAL_PLACE_RE = /\b(alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington|west virginia|wisconsin|wyoming|san diego|los angeles|chicago|houston|dallas|atlanta|seattle|portland|boston|philadelphia|detroit|phoenix|miami|ontario|toronto|vancouver|british columbia|alberta|calgary|edmonton|saskatchewan|manitoba|winnipeg|quebec|montreal|ottawa|nova scotia|new brunswick|newfoundland|yukon|nunavut|niagara|hamilton|halton|vaughan)\b/i;
const BREAKING_FOREIGN_FOCUS_RE = /\b(iran|iraq|israel|gaza|hamas|hezbollah|lebanon|syria|yemen|ukraine|russia|putin|china|xi\b|taiwan|north korea|dprk|cuba|venezuela|haiti|sudan|congo|drc|afghanistan|pakistan|india|united kingdom|u\.k\.|uk\b|britain|british|european union|nato|ebola|global health emergency|foreign minister|sanctions|missile|airstrike)\b/i;
const BREAKING_TOKEN_STOPWORDS = new Set("about above after again against along also among around because before being between could every first from have into more most other over said says since still than that their them then there these they this those through under when where which while with would your".split(" "));
const SOURCE_FEED_CACHE_TTL_MS = 1000 * 60 * 18;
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
const tickerText = document.querySelector("#tickerText");
const worldClocks = document.querySelector("#worldClocks");
const pauseToggle = document.querySelector("#pauseToggle");
const refreshFeeds = document.querySelector("#refreshFeeds");
const qualityToggle = document.querySelector("#qualityToggle");
const imageAssistToggle = document.querySelector("#imageAssistToggle");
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

let lanes = [];

const state = {
  paused: false,
  speed: initialSpeed(),
  selectedSetId: "iran-palestine",
  stories: [],
  laneMotion: [],
  laneSpeedBiases: initialLaneSpeedBiases(),
  openedStoryUrls: initialOpenedStoryUrls(),
  visualQuality: initialVisualQuality(),
  imageAssist: initialImageAssist(),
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
  sourceFeedCache: new Map(),
  sourceHealth: new Map(),
  stats: initialStats(),
  activeLaneIndex: 0,
  isFastScrolling: false
};

commandWhisper.className = "command-whisper";
commandWhisper.setAttribute("role", "status");
commandWhisper.setAttribute("aria-live", "polite");
toolbar.appendChild(commandWhisper);

toolbarReveal.className = "toolbar-reveal";
toolbarReveal.type = "button";
toolbarReveal.textContent = "Menu";
toolbarReveal.title = "Show topbar";
toolbarReveal.setAttribute("aria-controls", "toolbarControls");
toolbarReveal.setAttribute("aria-expanded", "true");
document.body.appendChild(toolbarReveal);

perfReadout.className = "perf-readout";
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

function source(name, url, site, linkModeOrOptions = defaultLinkMode(name, site), options = {}) {
  // Source metadata keeps feeds easy to amalgamate without a full catalog refactor.
  const sourceOptions = typeof linkModeOrOptions === "object" && linkModeOrOptions
    ? linkModeOrOptions
    : options;
  const linkMode = typeof linkModeOrOptions === "string"
    ? linkModeOrOptions
    : sourceOptions.linkMode || defaultLinkMode(name, site);
  const normalizedOptions = normalizeSourceOptions(sourceOptions);

  return {
    name,
    url,
    displayUrl: normalizedOptions.displayUrl || url,
    site,
    linkMode,
    ...normalizedOptions,
    sourceVisual: sourceVisualFor({ name, site, ...normalizedOptions })
  };
}

function defaultLinkMode(name, site) {
  return /nyt|nytimes/i.test(`${name} ${site}`) ? "archive" : "direct";
}

function normalizeSourceOptions(options = {}) {
  const family = normalizedFamily(options.family);
  const pageImageLimit = Number.parseInt(options.pageImageLimit, 10);
  const pageImageConcurrency = Number.parseInt(options.pageImageConcurrency, 10);

  return {
    enabled: options.enabled !== false,
    notes: cleanOptionText(options.notes),
    family,
    dividerLabel: cleanOptionText(options.dividerLabel),
    visualKey: cleanOptionText(options.visualKey),
    displayUrl: cleanOptionText(options.displayUrl),
    feedFormat: cleanOptionText(options.feedFormat),
    language: normalizeLanguageCode(options.language),
    disableImagePageFallback: Boolean(options.disableImagePageFallback),
    imagePageFallback: Boolean(options.imagePageFallback),
    pageImageLimit: Number.isFinite(pageImageLimit) && pageImageLimit > 0 ? pageImageLimit : ARTICLE_IMAGE_PAGE_LIMIT,
    pageImageConcurrency: Number.isFinite(pageImageConcurrency) && pageImageConcurrency > 0 ? pageImageConcurrency : ARTICLE_IMAGE_CONCURRENCY
  };
}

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

function moduleContext() {
  return {
    source,
    createFeed,
    movementSource,
    DROP_SITE_ARCHIVE_URL,
    allConfiguredSources,
    sourceEntriesForHealth,
    sourceHealthSnapshot,
    loadSourceFeed,
    mirrorUrlFor,
    uniqueStories,
    showWhisper,
    formatBytes,
    aggregateSettings,
    setAggregateSettings,
    readLocalCustomSources,
    writeLocalCustomSources,
    exportMonsterraBackup,
    importMonsterraBackup,
    validateCustomSourceConfig,
    feedSets: () => FEED_SETS,
    applyLaneWarningState,
    selectedSetId: () => state.selectedSetId,
    selectedFeedSet: () => getSelectedFeedSet(),
    motionForLane(laneElement) {
      return state.laneMotion[Number(laneElement.dataset.feedIndex)];
    }
  };
}

function createOptionalModuleFeedSets() {
  return (MONSTERRA.modules || []).flatMap((module) => {
    if (!module || typeof module.createFeedSet !== "function") return [];
    try {
      const feedSet = module.createFeedSet(moduleContext());
      return feedSet ? [feedSet] : [];
    } catch (error) {
      console.warn(`[Monsterra] Optional module "${module.id || "unknown"}" could not create a screen.`, error);
      return [];
    }
  });
}

function createRegisteredSourcePackFeedSets() {
  return (MONSTERRA.sourcePacks || []).flatMap((pack) => {
    try {
      if (typeof pack?.createFeedSets === "function") return pack.createFeedSets(moduleContext()).filter(Boolean);
      return Array.isArray(pack?.feedSets) ? pack.feedSets.filter(Boolean) : [];
    } catch (error) {
      console.warn(`[Monsterra] Source pack "${pack?.id || "unknown"}" could not be loaded.`, error);
      return [];
    }
  });
}

function moduleForFeed(feed) {
  return feed?.moduleId ? MONSTERRA.getModule?.(feed.moduleId) || null : null;
}

function destroyOptionalModules() {
  (MONSTERRA.modules || []).forEach((module) => {
    try {
      module?.destroy?.(moduleContext());
    } catch (error) {
      console.warn(`[Monsterra] Optional module "${module.id || "unknown"}" cleanup failed.`, error);
    }
  });
}

function feedSourceSummary(feed, diagnostics = null) {
  const sourceNames = feed.sources?.map((item) => item.name).filter(Boolean) || [];
  const feedLine = sourceNames.length ? `Feeds: ${sourceNames.join(", ")}` : feed.url;
  if (!diagnostics || !diagnostics.totalSources) return feedLine;

  const healthLine = `Loaded ${diagnostics.successfulSources}/${diagnostics.totalSources} sources`;
  const failureLine = diagnostics.failedSourceNames?.length
    ? `Unavailable: ${diagnostics.failedSourceNames.join(", ")}`
    : "";

  return [feedLine, healthLine, failureLine].filter(Boolean).join("\n");
}

function waterSource(name, url, site, options = {}) {
  return source(name, url, site, { family: "water", ...options });
}

function earthSource(name, url, site, options = {}) {
  return source(name, url, site, { family: "earth", ...options });
}

function movementSource(name, url, site, options = {}) {
  return source(name, url, site, { family: "movement", ...options });
}

function dropSiteSource(options = {}) {
  return movementSource("Drop Site", DROP_SITE_ARCHIVE_URL, "https://www.dropsitenews.com/", {
    feedFormat: "substack-archive",
    displayUrl: "https://www.dropsitenews.com/feed",
    imagePageFallback: true,
    pageImageLimit: 6,
    ...options
  });
}

function pressTvSource(options = {}) {
  return source("Press TV", "https://www.presstv.ir/rss.xml", "https://www.presstv.ir/", {
    family: "region",
    imagePageFallback: true,
    pageImageLimit: 12,
    ...options
  });
}

function africaSource(name, url, site, options = {}) {
  return source(name, url, site, { family: "africa", ...options });
}

function genderSource(name, url, site, options = {}) {
  return source(name, url, site, { family: "gender", ...options });
}

function chinaSource(name, url, site, options = {}) {
  return source(name, url, site, { family: "china", ...options });
}

function scienceSource(name, url, site, options = {}) {
  return source(name, url, site, { family: "science", ...options });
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
  return FEED_SETS.find((set) => set.id === state.selectedSetId) || FEED_SETS[0];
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
  const requested = normalizeFeedSetId(window.location.hash.replace(/^#/, ""));
  if (FEED_SETS.some((set) => set.id === requested)) return requested;

  const stored = normalizeFeedSetId(readStoredValue(STORAGE_KEYS.selectedSetId));
  return FEED_SETS.some((set) => set.id === stored) ? stored : "world";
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
  return readStoredValue(STORAGE_KEYS.imageAssist) !== "off";
}

function initialPerfReadoutMode() {
  const stored = readStoredValue(STORAGE_KEYS.perfReadoutMode);
  if (stored === "hidden") return "collapsed";
  return ["collapsed", "compact", "expanded"].includes(stored) ? stored : "collapsed";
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

function exportMonsterraBackup({ includeOpened = false } = {}) {
  const keys = [
    STORAGE_KEYS.selectedSetId,
    STORAGE_KEYS.speed,
    STORAGE_KEYS.visualQuality,
    STORAGE_KEYS.imageAssist,
    STORAGE_KEYS.toolbarCollapsed,
    STORAGE_KEYS.laneSpeedBiases,
    STORAGE_KEYS.localCustomSources,
    STORAGE_KEYS.aggregateMode,
    STORAGE_KEYS.aggregateDepth,
    "monsterra.redditDesk.subreddits",
    "monsterra.redditDesk.autoscroll",
    "monsterra.keywordWatch.term",
    "monsterra.keywordWatch.savedTerms",
    "monsterra.keywordWatch.autoscroll"
  ];
  if (includeOpened) keys.push(STORAGE_KEYS.openedStoryUrls);

  const settings = {};
  keys.forEach((key) => {
    const value = readStorageMaybe(key);
    if (value !== null) settings[key] = value;
  });
  writeStorageMaybe(STORAGE_KEYS.backupLastExportedAt, new Date().toISOString());

  return {
    app: "Monsterra",
    version: 1,
    exportedAt: new Date().toISOString(),
    includeOpened,
    settings
  };
}

function importMonsterraBackup(bundle) {
  if (!bundle || typeof bundle !== "object" || bundle.app !== "Monsterra" || !bundle.settings || typeof bundle.settings !== "object") {
    throw new Error("This does not look like a Monsterra backup bundle.");
  }

  let count = 0;
  Object.entries(bundle.settings).forEach(([key, value]) => {
    if (typeof key !== "string") return;
    if (writeStorageMaybe(key, value)) count += 1;
  });
  return { count };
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
      option.textContent = feedSet.label;
      option.dataset.group = group;
      optgroup.appendChild(option);
    });
    fragment.appendChild(optgroup);
  });

  sortFeedSetsForSelector(FEED_SETS.filter((feedSet) => !FEED_GROUP_ORDER.includes(feedSetGroup(feedSet)))).forEach((feedSet) => {
    const option = document.createElement("option");
    option.value = feedSet.id;
    option.textContent = feedSet.label;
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
  if (!shouldUseCompactScreenPicker() || feedSetSelect.size > 1) return;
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
  qualityToggle.textContent = state.visualQuality === "smooth" ? "Smooth" : "Rich";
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
  if (!imageAssistToggle) return;
  imageAssistToggle.textContent = state.imageAssist ? "Images" : "RSS only";
  imageAssistToggle.classList.toggle("is-active", state.imageAssist);
  imageAssistToggle.setAttribute("aria-pressed", String(state.imageAssist));
  imageAssistToggle.title = state.imageAssist
    ? "Article image lookup is on"
    : "RSS-only images: no article-page image lookup";
}

function setImageAssist(enabled = !state.imageAssist, { announce = true, reload = true } = {}) {
  state.imageAssist = Boolean(enabled);
  writeStoredValue(STORAGE_KEYS.imageAssist, state.imageAssist ? "on" : "off");
  applyImageAssistState();
  if (announce) showWhisper(state.imageAssist ? "Image assist on" : "RSS images only");
  document.body.classList.toggle("quiet", !state.imageAssist);
  state.laneMotion.forEach((m,i)=>{if(m.virtual){m.virtual.start=-1;renderVirtualLane(i,{force:true});}});
}

function applyPerfReadoutMode() {
  perfReadout.dataset.mode = state.perfReadoutMode;
  perfReadout.setAttribute("aria-expanded", String(state.perfReadoutMode === "expanded"));
}

function togglePerfReadoutMode({ announce = true } = {}) {
  const order = ["compact", "expanded", "collapsed"];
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
  const feed = feedSet.feeds[index];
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

function isStoryOpened(url) {
  return Boolean(url && state.openedStoryUrls.includes(url));
}

function persistOpenedStoryUrls() {
  writeStoredValue(STORAGE_KEYS.openedStoryUrls, JSON.stringify(state.openedStoryUrls));
}

function markStoryOpened(url) {
  if (!url) return;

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

function selectFeedSet(setId, { persist = true, force = true } = {}) {
  setId = normalizeFeedSetId(setId);
  if (!FEED_SETS.some((set) => set.id === setId)) return;

  state.selectedSetId = setId;
  state.loadToken++;
  feedSetSelect.value = setId;
  window.history.replaceState(null, "", `#${setId}`);
  if (persist) writeStoredValue(STORAGE_KEYS.selectedSetId, setId);

  renderLanes(getSelectedFeedSet());
  updateTicker();
  showWhisper(getSelectedFeedSet().label);
  loadFeeds({ force });
}

function renderLanes(feedSet) {
  destroyOptionalModules();
  applyFeedGroup(feedSet);
  state.activeLaneIndex = 0;
  state.isFastScrolling = false;
  feedGrid.classList.remove("is-fast-scrolling");
  state.laneMotion = feedSet.feeds.map((feed, index) => ({
    track: null,
    isStatic: Boolean(feed.moduleId),
    velocity: 0,
    speedBias: getStoredLaneSpeedBias(feedSet.id, feed.lane),
    laneDrift: laneDriftFor(feedSet.id, feed.lane, index),
    smoothStep: 0,
    position: 0,
    scrollBottom: 0,
    lastMetricTime: 0,
    lastProgrammaticScrollTime: 0,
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
    sourcePeek.addEventListener("click", () => {
      showWhisper(whisperFriendlySummary(sourcePeek.title || sourcePeek.getAttribute("aria-label") || ""));
    });
    sourcePeek.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      sourcePeek.click();
    });
    title.textContent = feed.lane;
    track.className = "feed-track";
    if (feed.moduleId) track.classList.add("module-track");
    state.laneMotion[index].track = track;

    kicker.append(label, sourcePeek);
    header.append(kicker, title);
    lane.append(header, track);
    fragment.appendChild(lane);
  });

  feedGrid.replaceChildren(fragment);
  lanes = [...feedGrid.querySelectorAll(".feed-lane")];
  setActiveLane(0);
  lanes.forEach((_, index) => updateLaneSpeedCue(index));
  setupLaneInteraction();
}

function progressMessageFor(progress, { aggregate = false } = {}) {
  const total = progress?.total || 0;
  const settled = progress?.settled || 0;
  const failed = progress?.failed || 0;
  const success = progress?.success || 0;
  const pending = Math.max(0, total - settled);
  const storiesLoaded = progress?.storiesLoaded || 0;
  const lastSource = progress?.lastSource ? `Recent: ${progress.lastSource}` : "";
  const failLine = progress?.failedNames?.length
    ? `Unavailable so far: ${progress.failedNames.slice(0, 6).join(", ")}`
    : "";
  const statusLine = aggregate
    ? `Checked ${settled}/${total} sources. ${storiesLoaded} stories ready. ${pending} still in flight.`
    : `Loaded ${success} of ${total} sources. ${pending} still in flight.`;

  return [statusLine, lastSource, failed ? `${failed} source${failed === 1 ? "" : "s"} unavailable so far.` : "", failLine]
    .filter(Boolean)
    .join("\n");
}

function setLaneProgress(laneElement, feed, progress, { aggregate = false } = {}) {
  const title = `Loading ${progress?.settled || 0}/${progress?.total || 0}`;
  setLaneStatus(laneElement, feed, title, progressMessageFor(progress, { aggregate }));
}

function aggregateProgressHeading(progress) {
  const settled = progress?.settled || 0;
  const total = progress?.total || 0;
  return `Still gathering ${settled}/${total}`;
}

function updateAggregateProgressOverlay(laneElement, feed, progress) {
  if (!laneElement) return;

  let overlay = laneElement.querySelector(":scope > .aggregate-progress-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.className = "status is-loading-status aggregate-progress-overlay";
    laneElement.appendChild(overlay);
  }

  const flowers = document.createElement("div");
  flowers.className = "status-flowers";
  flowers.setAttribute("aria-hidden", "true");
  flowers.textContent = statusFlowersFor(`${feed.lane} aggregate ${progress?.settled || 0}`);

  const title = document.createElement("strong");
  title.textContent = aggregateProgressHeading(progress);

  const hydrate = document.createElement("span");
  hydrate.className = "status-hydrate";
  hydrate.textContent = "Breathe and hydrate. The river is already moving underneath.";

  const body = document.createElement("pre");
  body.textContent = progressMessageFor(progress, { aggregate: true });

  overlay.replaceChildren(flowers, title, hydrate, body);
}

function removeAggregateProgressOverlay(laneElement) {
  laneElement?.querySelector(":scope > .aggregate-progress-overlay")?.remove();
}

function statusFlowersFor(seed = "") {
  const offset = Math.abs(hashString(seed)) % PLANT_EMOJIS.length;
  return Array.from({ length: 7 }, (_, index) => PLANT_EMOJIS[(offset + index * 3) % PLANT_EMOJIS.length]).join(" ");
}

function setLaneStatus(laneElement, feed, heading, message) {
  laneElement.querySelector("header p").textContent = feed.lane;
  laneElement.querySelector("header h2").textContent = heading;
  applyLaneWarningState(laneElement, null);
  removeAggregateProgressOverlay(laneElement);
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
    ? "Breathe and hydrate. The vines are checking each source."
    : "Some wires are being stubborn. Monsterra will keep what it can.";

  const body = document.createElement("pre");
  body.textContent = `${feed.url}\n${message}`;

  status.append(flowers, title, hydrate, body);

  laneElement.querySelector(".feed-track").replaceChildren(status);
}
function preferredUrlFor(story) {
  return story.linkMode === "archive" ? mirrorUrlFor(story.originalUrl) : story.originalUrl;
}

function sourceDiagnosticsForResults(sourceResults, sourceItems) {
  const failures = sourceResults.flatMap((result, index) => {
    if (result.status !== "rejected") return [];

    return [{
      name: sourceItems[index]?.name || `Source ${index + 1}`,
      message: stripHtml(result.reason?.message) || "Feed fetch failed."
    }];
  });

  const failedSourceNames = [...new Set(failures.map((item) => item.name))];
  const failedMessages = [...new Set(failures.map((item) => item.message).filter(Boolean))].slice(0, 4);

  return {
    totalSources: sourceItems.length,
    successfulSources: sourceItems.length - failures.length,
    failedSources: failures.length,
    failedSourceNames,
    failedMessages
  };
}

function sourceHealthKey(item = {}) {
  return cleanOptionText(item.url) || `${cleanOptionText(item.name)}:${cleanOptionText(item.site)}`;
}

function feedResultImageStats(feedResult) {
  const stories = Array.isArray(feedResult?.stories) ? feedResult.stories : [];
  const placeholderCount = stories.filter((story) => story.imageStatus === "placeholder" || !story.hasRealImage).length;
  const hydratedCount = stories.filter((story) => /html|page|encoded|description|summary|content|image-tag/i.test(story.imageStatus || "")).length;
  const realImageCount = Math.max(0, stories.length - placeholderCount);

  return {
    storyCount: stories.length,
    placeholderCount,
    realImageCount,
    hydratedCount,
    placeholderPercent: stories.length ? Math.round((placeholderCount / stories.length) * 100) : 0
  };
}

function updateSourceHealth(item = {}, patch = {}) {
  const key = sourceHealthKey(item);
  if (!key) return;
  const previous = state.sourceHealth.get(key) || {};
  state.sourceHealth.set(key, {
    ...previous,
    key,
    name: item.name || previous.name || "Source",
    url: item.url || previous.url || "",
    site: item.site || previous.site || "",
    family: item.family || previous.family || inferSourceFamily(item.name, item.site),
    language: item.language || previous.language || "en",
    notes: item.notes || previous.notes || "",
    updatedAt: Date.now(),
    ...patch
  });
}

function sourceHealthSnapshot() {
  return [...state.sourceHealth.values()].map((entry) => ({ ...entry }));
}

function sourceEntriesForHealth(scope = "all") {
  const selected = getSelectedFeedSet();
  const selectedGroup = feedSetGroup(selected);
  const selectedAggregate = selected?.aggregate;
  const seen = new Map();

  function addSource(item, context = {}) {
    if (!item || item.enabled === false) return;
    const key = sourceHealthKey(item);
    if (!key) return;
    if (!seen.has(key)) {
      seen.set(key, {
        key,
        source: { ...item },
        name: item.name || "Source",
        url: item.url || "",
        site: item.site || "",
        family: item.family || inferSourceFamily(item.name, item.site),
        language: item.language || "en",
        notes: item.notes || "",
        contexts: []
      });
    }
    if (context.screen || context.lane) {
      seen.get(key).contexts.push(context);
    }
  }

  if (scope === "current") {
    if (selectedAggregate) {
      aggregateSourcesFor(selected).forEach((item) => addSource(item, { screen: selected.label, lane: "Aggregate" }));
    } else {
      selected.feeds.forEach((feed) => {
        feed.sources?.forEach((item) => addSource(item, { screen: selected.label, lane: feed.lane }));
      });
    }
  } else {
    FEED_SETS.filter((feedSet) => !feedSet.aggregate && (scope === "all" || feedSetGroup(feedSet) === selectedGroup))
      .forEach((feedSet) => {
        if (feedSet.aggregate) return;
        feedSet.feeds.forEach((feed) => {
          feed.sources?.forEach((item) => addSource(item, { screen: feedSet.label, lane: feed.lane }));
        });
      });
  }

  return [...seen.values()].map((entry) => ({
    ...entry,
    health: state.sourceHealth.get(entry.key) || {
      key: entry.key,
      name: entry.name,
      url: entry.url,
      status: "not-checked",
      storyCount: 0,
      placeholderPercent: 0
    }
  }));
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
  flowers.textContent = generatePlantEmojis(`${sourceName} banner`);

  copy.append(name, family);
  divider.append(mark, copy, flowers);
  return divider;
}

function estimatedStoryItemHeight() {
  const storyHeight = Math.max(224, Math.min(340, window.innerHeight * 0.32));
  const footerAndDivider = window.innerWidth <= 720 ? 88 : 36;
  return Math.ceil(storyHeight + footerAndDivider);
}

function estimatedDividerItemHeight() {
  return 46;
}

function itemHeightFor(item) {
  return item.type === "divider" ? estimatedDividerItemHeight() : estimatedStoryItemHeight();
}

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
  const fallbackImage = placeholderImageFor(storySeed);
  const placeholderFocus = placeholderFocusFor(storySeed);

  node.classList.toggle("has-real-image", story.hasRealImage);
  node.classList.toggle("has-placeholder-image", !story.hasRealImage);
  node.classList.toggle("is-fresh-story", story.date && now - story.date.getTime() <= RECENT_STORY_MS);
  node.classList.toggle("is-opened-story", isStoryOpened(story.originalUrl));
  storyLink.href = preferredUrl;
  storyLink.draggable = false;
  storyLink.style.setProperty("--story-backdrop", `url("${backdropImageFor(storySeed)}")`);
  storyLink.setAttribute("aria-label", `Open ${story.linkMode === "archive" ? "archive copy" : "original story"} of ${story.title}`);
  storyLink.dataset.originalUrl = story.originalUrl;
  storyLink.dataset.archiveUrl = archiveUrl;
  storyLink.dataset.imageStatus = story.imageStatus;
  storyLink.dataset.language = story.language || "en";
  storyLink.dataset.sourceFamily = story.sourceVisual?.family || "";
  image.referrerPolicy="no-referrer";
  image.loading="lazy";
  image.src = state.imageAssist && story.image || fallbackImage;
  image.style.objectPosition = story.hasRealImage ? "center center" : placeholderFocus;
  image.alt = "";
  image.decoding = "async";
  image.loading = "lazy";
  image.draggable = false;
  image.addEventListener("error", () => {
    state.stats.images.brokenFallbacks += 1;
    story.image = fallbackImage;
    story.hasRealImage = false;
    story.imageStatus = "placeholder";
    node.classList.remove("has-real-image");
    node.classList.add("has-placeholder-image");
    storyLink.dataset.imageStatus = "placeholder";
    image.src = fallbackImage;
    image.style.objectPosition = placeholderFocus;
  }, { once: true });
  node.querySelector(".source").textContent = story.source;
  node.querySelector("h3").textContent = story.title;
  node.querySelector(".summary").textContent = story.summary || "";

  originalAction.href = story.originalUrl;
  originalAction.title = "Open original story link";
  archiveAction.href = archiveUrl;
  archiveAction.title = "Open archive story link";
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
  archiveAction.remove();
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

  return node;
}

function refreshRenderedStoryImage(story) {
  if (!story?.originalUrl || !story.image || !story.hasRealImage) return;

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

function buildVirtualItems(stories, feed) {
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
      height: estimatedStoryItemHeight(),
      offset
    };
    items.push(storyItem);
    offset += storyItem.height;
  });

  return {
    items,
    totalHeight: offset
  };
}

function relayoutVirtualItems(virtual) {
  let offset = 0;

  virtual.items.forEach((item) => {
    item.height = itemHeightFor(item);
    item.offset = offset;
    offset += item.height;
  });

  virtual.totalHeight = offset;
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
  const fragment = document.createDocumentFragment();
  for (let itemIndex = start; itemIndex < end; itemIndex++) {
    const item = virtual.items[itemIndex];
    const shell = document.createElement("div");
    shell.className = `virtual-item virtual-${item.type}`;
    shell.style.height = `${item.height}px`;
    shell.style.transform = `translate3d(0, ${item.offset}px, 0)`;
    shell.appendChild(createVirtualItemNode(item, virtual.now));
    fragment.appendChild(shell);
  }

  virtual.layer.replaceChildren(fragment);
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
    renderVirtualLane(index);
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
    scheduleVirtualLaneRender(index);
  }
}

function renderModuleLane(laneElement, feed) {
  laneElement.querySelector("header p").textContent = getSelectedFeedSet().label;
  laneElement.querySelector("header h2").textContent = feed.lane;
  const module = moduleForFeed(feed);
  if (!module || typeof module.render !== "function") {
    renderError(laneElement, feed, new Error(`Optional module "${feed.moduleId || "unknown"}" is unavailable.`));
    return;
  }

  try {
    module.render(laneElement, feed, moduleContext());
  } catch (error) {
    console.warn(`[Monsterra] Optional module "${feed.moduleId || "unknown"}" failed to render.`, error);
    renderError(laneElement, feed, error);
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
    sourcePeek.setAttribute("aria-label", summary);
  }
  applyLaneWarningState(laneElement, feedResult.diagnostics);

  const track = laneElement.querySelector(".feed-track");
  const motion = state.laneMotion[Number(laneElement.dataset.feedIndex)];
  const previousScrollTop = preserveScroll ? track.scrollTop : 0;
  track.replaceChildren();
  track.scrollTop = previousScrollTop;
  if (motion) {
    motion.position = previousScrollTop;
    motion.velocity = 0;
    motion.smoothStep = 0;
    motion.scrollBottom = 0;
    motion.lastMetricTime = 0;
  }

  if (!feedResult.stories.length) {
    setLaneStatus(laneElement, feed, "No stories", "The feed parsed, but there were no displayable items.");
    return;
  }

  const virtualLayout = buildVirtualItems(feedResult.stories, feed);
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
      track.scrollTop = motion.position;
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
    sourcePeek.setAttribute("aria-label", summary);
  }
  applyLaneWarningState(laneElement, feedResult.diagnostics);

  const virtualLayout = buildVirtualItems(feedResult.stories, feed);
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
    const bottom = updateLaneMetrics(index);
    if (state.paused || bottom <= 0) return;

    motion.position = Math.min(bottom, Math.max(track.scrollTop, 0) + paceFromSlider(state.speed) * motion.laneDrift);
    track.scrollTop = motion.position;
    maybeRenderVirtualLane(index, performance.now(), { force: true });
  });
}

function renderError(laneElement, feed, error) {
  setLaneStatus(laneElement, feed, "Offline", stripHtml(error.message) || "Feed fetch failed.");
}

function updateTicker() {
  const headlines = state.stories
    .slice()
    .sort((a, b) => (b.date || 0) - (a.date || 0))
    .slice(0, 18)
    .map((story) => story.title);

  tickerText.textContent = headlines.length
    ? `${getSelectedFeedSet().label}: ${headlines.join("  /  ")}`
    : "Loading the wires...";
}

function mirrorUrlFor(articleUrl) {
  if (!articleUrl) return "";
  return `https://archive.is/newest/${encodeURI(articleUrl)}`;
}

function shouldShowTranslate(story) {
  return normalizeLanguageCode(story?.language) !== "en";
}

function translateUrlFor(articleUrl, language = "auto") {
  if (!articleUrl) return "";
  const sourceLanguage = normalizeLanguageCode(language) === "en" ? "auto" : normalizeLanguageCode(language);
  return `https://translate.google.com/translate?sl=${encodeURIComponent(sourceLanguage)}&tl=en&u=${encodeURIComponent(articleUrl)}`;
}

function openStoryWindow(url) {
  const opened = window.open(url, "_blank");
  if (!opened) return false;

  try {
    opened.opener = null;
    opened.blur();
  } catch {
    // Some browsers block tab focus control; the link still opened.
  }

  window.setTimeout(() => {
    try {
      window.focus();
    } catch {
      // Focus return is best-effort browser behavior.
    }
  }, 0);

  return true;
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

  if (now - state.lastPerfReadoutTime >= PERF_READOUT_INTERVAL_MS) {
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
  const fpsAvg = average(state.frameSamples);
  const fpsLow = Math.min(...state.frameSamples.filter((value) => Number.isFinite(value)), fps);
  const imageBytes = measuredImageBytes();
  const byteTotal = state.stats.bytes.feed + state.stats.bytes.json + state.stats.bytes.article + imageBytes;
  const imageTotal = state.stats.images.realRss + state.stats.images.hydrated + state.stats.images.placeholders;
  const placeholderPercent = imageTotal ? Math.round((state.stats.images.placeholders / imageTotal) * 100) : 0;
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
    frameP95: percentile(state.frameMsSamples, 0.95),
    visibleNodes,
    visibleNodesByLane,
    renderNow,
    renderAvg: average(state.virtualRenderSamples),
    renderP95: percentile(state.virtualRenderSamples, 0.95),
    byteTotal,
    placeholderPercent,
    feedSet,
    customPaces: customPaces || "none"
  };
}

function statsTooltip(snapshot) {
  const stats = state.stats;
  return [
    `Monsterra diagnostics`,
    `Screen ${snapshot.feedSet.label} (${snapshot.feedSet.id})`,
    `FPS ${snapshot.fps.toFixed(1)} avg ${snapshot.fpsAvg.toFixed(1)} low ${snapshot.fpsLow.toFixed(1)}`,
    `Frame ${state.smoothedFrameMs.toFixed(1)}ms avg ${snapshot.frameAvg.toFixed(1)} p95 ${snapshot.frameP95.toFixed(1)}`,
    `Virtual nodes ${snapshot.visibleNodes} lanes ${snapshot.visibleNodesByLane.join("/")}`,
    `Virtual render ${snapshot.renderNow.toFixed(2)}ms avg ${snapshot.renderAvg.toFixed(2)} p95 ${snapshot.renderP95.toFixed(2)}`,
    `Feeds ${stats.feedRequests.success}/${stats.feedRequests.total} ok, ${stats.feedRequests.failed} failed, ${stats.feedRequests.pending} pending`,
    `Cache ${stats.cache.hits} hits, ${stats.cache.misses} misses, ${stats.cache.stale} stale`,
    `Bytes total ${formatBytes(snapshot.byteTotal)} feed ${formatBytes(stats.bytes.feed)} json ${formatBytes(stats.bytes.json)} article ${formatBytes(stats.bytes.article)} img ${formatBytes(stats.bytes.images)}`,
    `Images RSS ${stats.images.realRss} hydrated ${stats.images.hydrated} placeholders ${stats.images.placeholders} broken ${stats.images.brokenFallbacks}`,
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
    `img ${state.activeImageLookups}`,
    `ph ${snapshot.placeholderPercent}%`
  ].join(" · ");
  perfDetails.innerHTML = `
    <span>fps <b>${snapshot.fps.toFixed(1)}</b> avg ${snapshot.fpsAvg.toFixed(1)} low ${snapshot.fpsLow.toFixed(1)}</span>
    <span>frame <b>${state.smoothedFrameMs.toFixed(1)}ms</b> avg ${snapshot.frameAvg.toFixed(1)} p95 ${snapshot.frameP95.toFixed(1)}</span>
    <span>nodes <b>${snapshot.visibleNodes}</b> lanes ${snapshot.visibleNodesByLane.join("/")}</span>
    <span>render <b>${snapshot.renderNow.toFixed(2)}ms</b> avg ${snapshot.renderAvg.toFixed(2)} p95 ${snapshot.renderP95.toFixed(2)}</span>
    <span>feeds <b>${stats.feedRequests.success}/${stats.feedRequests.total}</b> fail ${stats.feedRequests.failed} pending ${stats.feedRequests.pending}</span>
    <span>cache <b>${stats.cache.hits}</b> hit ${stats.cache.misses} miss ${stats.cache.stale} stale</span>
    <span>bytes <b>${formatBytes(snapshot.byteTotal)}</b> feed ${formatBytes(stats.bytes.feed)} article ${formatBytes(stats.bytes.article)} img ${formatBytes(stats.bytes.images)}</span>
    <span>images <b>${stats.images.realRss}</b> rss ${stats.images.hydrated} page ${stats.images.placeholders} ph ${stats.images.brokenFallbacks} broken</span>
    <span>reddit <b>${stats.reddit.items}</b> items ${stats.reddit.outbound} out ${stats.reddit.retained} kept</span>
    <span>${state.visualQuality} · images ${state.imageAssist ? "on" : "off"} · ${state.paused ? "paused" : "moving"} · pace ${snapshot.customPaces}</span>
  `;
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

async function mapWithConcurrency(items, limit, mapper, { onSettled } = {}) {
  const results = new Array(items.length);
  let cursor = 0;

  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;

      try {
        results[index] = { status: "fulfilled", value: await mapper(items[index], index) };
      } catch (reason) {
        results[index] = { status: "rejected", reason };
      }

      onSettled?.(items[index], results[index], index);
    }
  }

  const workerCount = Math.min(limit, items.length);
  await Promise.all(Array.from({ length: workerCount }, worker));
  return results;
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

function autoScroll(now = performance.now()) {
  const elapsed = state.lastFrameTime ? Math.max(1, Math.min(80, now - state.lastFrameTime)) : FRAME_TARGET_MS;
  state.smoothedFrameMs += (elapsed - state.smoothedFrameMs) * FRAME_SMOOTHING_ALPHA;
  const frameScale = Math.max(0.9, Math.min(1.06, state.smoothedFrameMs / FRAME_TARGET_MS));
  state.lastFrameTime = now;
  recordFrameSample(now, state.smoothedFrameMs);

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
      const bottom = motion.scrollBottom || updateLaneMetrics(index);
      if (bottom <= 0) return;

      const hoverBias = motion.actionHovering ? 0.16 : motion.pointerInside ? 0.58 : 1;
      const focusBias = index === state.activeLaneIndex ? 0.82 : 1;
      const autoPace = paceFromSlider(state.speed) * motion.laneDrift * focusBias * viewportAutoPaceScale();
      const persistentStep = (autoPace + motion.speedBias) * hoverBias;
      const releaseStep = motion.velocity * (motion.actionHovering ? 0.24 : 1);
      const targetStep = clampScrollStep(persistentStep + releaseStep);
      const easing = Math.abs(targetStep) > 4 ? 0.085 : 0.12;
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

      motion.lastProgrammaticScrollTime = now;
      track.scrollTop = motion.position;
      maybeRenderVirtualLane(index, now);
      fastScrolling = fastScrolling || Math.abs(step) >= FAST_SCROLL_THRESHOLD;
      motion.velocity *= 0.992;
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
  if (event.altKey || event.ctrlKey || event.metaKey || isTypingTarget(event.target)) return;

  if (event.key === " ") {
    event.preventDefault();
    setPaused(!state.paused);
    return;
  }

  if (event.key.toLowerCase() === "r") {
    event.preventDefault();
    showWhisper("Refreshing");
    loadFeeds({ force: true });
    return;
  }

  if ((MONSTERRA.modules || []).some((module) => module?.handleKey?.(event, moduleContext()))) return;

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

    track.addEventListener("scroll", () => {
      const now = performance.now();
      motion.position = track.scrollTop;
      if (motion.dragging || now - motion.lastProgrammaticScrollTime < 80) return;
      maybeRenderVirtualLane(index, now);
    }, { passive: true });

    track.addEventListener("wheel", (event) => {
      event.preventDefault();
      setActiveLane(index);
      setLaneSpeedBias(index, motion.speedBias + normalizedWheelDelta(event) * WHEEL_BIAS_SCALE, { announce: true });
    }, { passive: false });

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
      if (event.pointerType === "touch") return;
      setActiveLane(index);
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

    function releasePointer(event) {
      if (!motion.dragging || event.pointerId !== motion.pressId) return;
      motion.pressTarget=null;
      motion.pressId=null;
      motion.dragging = false;
      motion.position = track.scrollTop;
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
  if (!emojiGarden || reduceMotionQuery.matches || state.visualQuality === "smooth") return;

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

  if (state.visualQuality === "smooth") {
    return;
  }

  if (reduceMotionQuery.matches) {
    emojiGarden.textContent = generatePlantEmojis();
    return;
  }

  for (let index = 0; index < 10; index++) {
    window.setTimeout(growEmoji, index * 70);
  }

  state.emojiTimer = window.setInterval(growEmoji, 220);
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

refreshFeeds.addEventListener("click", () => {
  showWhisper("Refreshing");
  loadFeeds({ force: true });
});

qualityToggle?.addEventListener("click", () => {
  setVisualQuality();
});

imageAssistToggle?.addEventListener("click", () => {
  setImageAssist();
});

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
  const requested = normalizeFeedSetId(window.location.hash.replace(/^#/, ""));
  if (FEED_SETS.some((set) => set.id === requested) && requested !== state.selectedSetId) {
    selectFeedSet(requested, { persist: false });
  }
});

window.addEventListener("pagehide", () => {
  persistLaneSpeedBiases();
});

window.addEventListener("resize", () => {
  state.laneMotion.forEach((motion, index) => {
    if (motion.virtual) {
      relayoutVirtualItems(motion.virtual);
      renderVirtualLane(index, { force: true });
    }
    updateLaneMetrics(index);
  });
});

if (reduceMotionQuery.addEventListener) {
  reduceMotionQuery.addEventListener("change", startEmojiGarden);
} else if (reduceMotionQuery.addListener) {
  reduceMotionQuery.addListener(startEmojiGarden);
}

startEdition();
populateFeedSetSelect();
renderLanes(getSelectedFeedSet());
startWorldClocks();
startEmojiGarden();
loadFeeds();
autoScroll();
