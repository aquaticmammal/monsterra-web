// Hosted Relay adapter. Desk navigation never subscribes a visitor to upstream feeds.
// Same-origin manifest -> allowlisted edition -> approved card links and optional photos.
let hostedManifest = null;
let currentEdition = null;
let currentEntry = null;
let shownDesk = "";
let lastGoodDesk = "";
let navigation = 0;
let manifestRequest = 0;
let refreshBusy = false;
let lastAttempt = 0;
let pendingEdition = null;
const snapshotCache = new Map();
const pendingSnapshots = new Map();
const objectRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const slug = value => typeof value === "string" && /^[a-z0-9][a-z0-9-]{0,95}$/.test(value);
const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const dataDesk = entry => entry?.state === "ready" || entry?.state === "delayed";
const safeString = (v, max) => typeof v === "string" && v.trim().length > 0 && (v.length <= max || (v.length <= 2*max && Array.from(v).length <= max));
const unixTime = v => Number.isSafeInteger(v) && v > 0 && v < 100000000000;
const cacheKey = entry => entry.id + ":" + (entry.sha256 || entry.checked);
const deskEntry = id => hostedManifest?.desks.find(desk => desk.id === id);
const moduleBox = () => document.querySelector("#hostedModule");
function badge(label, status, title = "") {
  const node = document.querySelector("#edition");
  if (node.textContent !== label) node.textContent = label;
  node.dataset.status = status;
  node.title = title;
}
function validPending() {
  if (!pendingEdition) return false;
  const latest = deskEntry(pendingEdition.d.desk);
  return dataDesk(latest) && currentEdition?.desk === pendingEdition.d.desk &&
    state.selectedSetId === latest.id && cacheKey(latest) === cacheKey(pendingEdition.entry) &&
    pendingEdition.d.checked >= currentEdition.checked && pendingEdition.d !== currentEdition;
}
function stampEdition(d, entry, offline = false) {
  const instant = new Date(d.checked * 1000);
  const age = Date.now() - instant.getTime();
  // Only the matching entry describes the packet actually on screen.
  const detail = !offline && entry?.checked === d.checked ? entry : null;
  const freshness = detail?.freshness;
  const delayed = freshness === "retained" || freshness === "mixed" || entry?.state === "delayed" || age > 3 * 3600000;
  const time = instant.toLocaleTimeString([], {hour:"numeric",minute:"2-digit"});
  const day = age > 20 * 3600000 ? instant.toLocaleDateString([], {month:"short",day:"numeric"}) + " " : "";
  const prefix = offline ? "Last good · " : hostedManifest.archive ? "Archive · " :
    freshness === "retained" ? "Retained · " : freshness === "mixed" ? "Partial · " : delayed ? "Delayed · " : "Checked ";
  const pending = validPending();
  const pendingHint = pending ? " · New ready" : "";
  const pendingInfo = pending ? " · New verified edition ready; reading position held until you leave the lane, resume, or check again with R." : "";
  const details = [(entry?.label || d.desk), "Showing edition checked " + instant.toLocaleString(),
    Object.keys(d.stories).length + " stories"];
  if (detail && Number.isSafeInteger(detail.freshSourceCount) && Number.isSafeInteger(detail.carriedSourceCount))
    details.push(detail.freshSourceCount + " newly checked sources · " + detail.carriedSourceCount + " carried sources");
  if (detail?.missingSources?.length)
    details.push("Missing source results: " + detail.missingSources.map(id => PUBLISHERS[id]?.name || id).join(", "));
  if (detail?.contentChanged === false) details.push("No content change since the preceding verified edition");
  if (detail?.contentChangeObservedAt) {
    details.push("Last content difference observed " + new Date(detail.contentChangeObservedAt * 1000).toLocaleString());
  }
  badge(prefix + day + time + (age > 3*3600000 ? " · "+Math.floor(age/3600000)+"h old" : "") + pendingHint, offline || delayed ? "delayed" : "ready",
    details.join(" · ") + pendingInfo);
}
function checkManifest(m) {
  if (!objectRecord(m) || m.version !== 1 || !unixTime(m.checked) ||
      !Array.isArray(m.desks) || !m.desks.length || m.desks.length > 128) throw Error("Invalid desk directory");
  const seen = new Set();
  for (const d of m.desks) {
    if (!objectRecord(d) || !slug(d.id) || seen.has(d.id) || !safeString(d.label,160) ||
        !safeString(d.group,90) || !["ready","delayed","unavailable","module"].includes(d.state) ||
        !Array.isArray(d.lanes) || d.lanes.length > 12 ||
        (dataDesk(d) && (!d.lanes.length || !unixTime(d.checked) || typeof d.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(d.sha256)))) {
      throw Error("Invalid screen entry");
    }
    // New collector metadata is additive; older manifests remain valid.
    if (d.freshness !== undefined && !["fresh","mixed","retained","unavailable"].includes(d.freshness)) throw Error("Invalid freshness state");
    for (const k of ["freshSourceCount","carriedSourceCount"]) {
      if (d[k] !== undefined && (!Number.isSafeInteger(d[k]) || d[k] < 0 || d[k] > Object.keys(PUBLISHERS).length)) throw Error("Invalid source count");
    }
    if (d.missingSources !== undefined && (!Array.isArray(d.missingSources) ||
      d.missingSources.length > Object.keys(PUBLISHERS).length ||
      new Set(d.missingSources).size !== d.missingSources.length ||
      !d.missingSources.every(id => typeof id === "string" && own(PUBLISHERS,id)))) throw Error("Invalid missing sources");
    if (d.contentChanged !== undefined && d.contentChanged !== null && typeof d.contentChanged !== "boolean") throw Error("Invalid content change");
    if (d.contentChangeObservedAt !== undefined && d.contentChangeObservedAt !== null &&
        (!unixTime(d.contentChangeObservedAt) || d.contentChangeObservedAt > m.checked)) throw Error("Invalid change observation");
    seen.add(d.id);
    for (const l of d.lanes) {
      if (!objectRecord(l) || !safeString(l.lane,180) || !/^#[a-f0-9]{3,8}$/i.test(l.accent) ||
          (l.sources !== undefined && (!Array.isArray(l.sources) || !l.sources.every(id => typeof id === "string" && own(PUBLISHERS,id))))) {
        throw Error("Invalid lane entry");
      }
    }
  }
  return m;
}
function installManifest(m) {
  hostedManifest = m;
  // A pending packet is valid only for the newest directory and current desk.
  if (!validPending()) pendingEdition = null;
  const screens = m.desks.map(entry => ({
    id:entry.id, label:entry.label, group:entry.group, entry,
    feeds:entry.lanes.map(l => ({
      lane:l.lane, accent:l.accent, sources:(l.sources || []).map(id => PUBLISHERS[id]),
      suppressSourceDividers:AGGREGATE_SCREEN_ORDER.includes(entry.id)
    }))
  }));
  const optionSignature = sets => JSON.stringify(sets.map(s => [s.id,s.group,optionLabel(s)]));
  const before = optionSignature(FEED_SETS);
  FEED_SETS.splice(0, FEED_SETS.length, ...screens);
  if (before !== optionSignature(FEED_SETS) || !feedSetSelect.options.length) populateFeedSetSelect();
  feedSetSelect.disabled = false;
  document.dispatchEvent(new Event("monsterra-desks"));
}
// Never trust a URL from JSON until its protocol and publisher-specific host match.
function approvedUrl(value, hosts, max) {
  if (typeof value !== "string" || !value.startsWith("https://") || value.length > max ||
      /[\\\u0000-\u0020]/.test(value) || !Array.isArray(hosts)) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port &&
      hosts.includes(url.hostname.toLowerCase()) ? value : "";
  } catch { return ""; }
}
// Match the collector's source-specific image path rules as a second line of
// protection. A shared CDN is not authority to load arbitrary tenant content.
function approvedPhoto(value, source) {
  if (!source || !approvedUrl(value,source.images,1500) ||
      /\/pixel|gravatar|\.svg|\.mp[34]|\.m3u8|\.mpd|\.pdf|tracking/i.test(value)) return "";
  try {
    const url = new URL(value), host = url.hostname;
    const path = decodeURIComponent(url.pathname);
    if (path.includes("\\") || path.split("/").includes("..")) return "";
    const paths = source.imagePaths;
    if (objectRecord(paths) && own(paths,host) &&
        (!Array.isArray(paths[host]) || !paths[host].some(prefix=>typeof prefix==="string" && path.startsWith(prefix)))) return "";
    if (host === "substackcdn.com") {
      const index = path.indexOf("/https://");
      if (index === -1) return "";
      const target = path.slice(index + 1);
      if (!approvedUrl(target,["substack-post-media.s3.amazonaws.com","substack-video.s3.amazonaws.com"],1800)) return "";
      if (!["/public/images/","/video_upload/post/"].some(prefix=>new URL(target).pathname.startsWith(prefix))) return "";
    }
    if (host === "npr.brightspotcdn.com" && url.searchParams.has("url")) {
      const targets = url.searchParams.getAll("url");
      if (targets.length !== 1 ||
          !approvedUrl(targets[0],["npr-production-npr.s3.us-east-1.amazonaws.com"],1800) ||
          !new URL(targets[0]).pathname.startsWith("/brightspot/")) return "";
    }
    return value;
  } catch { return ""; }
}
function checkEdition(d, expected) {
  if (!objectRecord(d) || d.version !== 1 || d.desk !== expected.id || !unixTime(d.checked) ||
      d.checked !== expected.checked || !objectRecord(d.sources) || !objectRecord(d.stories) ||
      !Array.isArray(d.lanes) || d.lanes.length !== expected.lanes.length || Object.keys(d.stories).length > 4320) throw Error("Mismatched edition");
  for (const [id,time] of Object.entries(d.sources)) {
    if (!own(PUBLISHERS,id) || !unixTime(time)) throw Error("Unknown source");
  }
  for (const [key,row] of Object.entries(d.stories)) {
    if (!/^[a-f0-9]{24}$/.test(key) || !Array.isArray(row) || row.length < 4 || row.length > 5) throw Error("Invalid story");
    const [sid,title,url,published,photo] = row;
    if (typeof sid !== "string" || !own(d.sources,sid) || !own(PUBLISHERS,sid) || !safeString(title,280) ||
        !unixTime(published) || !approvedUrl(url,PUBLISHERS[sid].hosts,1810)) throw Error("Invalid story link");
    if (photo && !approvedPhoto(photo,PUBLISHERS[sid])) row[4] = "";
  }
  for (const list of d.lanes) {
    if (!Array.isArray(list) || list.length > 2000 || list.some(key => !own(d.stories,key))) throw Error("Invalid lane stories");
  }
  return d;
}
async function fetchBytes(url, limit) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15000);
  state.stats.feedRequests.total += 1;
  state.stats.feedRequests.pending += 1;
  try {
    const response = await fetch(url,{cache:"no-cache",mode:"same-origin",credentials:"omit",redirect:"error",signal:ctl.signal});
    if (!response.ok || Number(response.headers.get("content-length")) > limit) throw Error("Edition unavailable");
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength > limit) throw Error("Edition too large");
    state.stats.bytes.json += bytes.byteLength;
    state.stats.feedRequests.success += 1;
    return bytes;
  } catch (err) {
    state.stats.feedRequests.failed += 1;
    throw err;
  } finally { clearTimeout(timer); state.stats.feedRequests.pending -= 1; }
}
const fromBytes = bytes => JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
function remember(key,doc) {
  snapshotCache.delete(key);
  snapshotCache.set(key,doc);
  while (snapshotCache.size > 8) snapshotCache.delete(snapshotCache.keys().next().value);
}
async function readSnapshot(entry, network = false) {
  if (!dataDesk(entry) || !slug(entry.id) || !hostedManifest?.desks.includes(entry)) throw Error("Unknown or unpublished desk");
  const key = cacheKey(entry);
  if (!network && snapshotCache.has(key)) { state.stats.cache.hits += 1; return snapshotCache.get(key); }
  if (pendingSnapshots.has(key)) return pendingSnapshots.get(key);
  state.stats.cache.misses += 1;
  const promise = (async () => {
    const raw = await fetchBytes("./editions/" + encodeURIComponent(entry.id) + ".json",8388608);
    if (globalThis.crypto?.subtle && entry.sha256) {
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",raw)),v => v.toString(16).padStart(2,"0")).join("");
      if (digest !== entry.sha256) throw Error("Edition and directory from different builds");
    }
    const doc = checkEdition(fromBytes(raw),entry);
    remember(key,doc);
    return doc;
  })();
  pendingSnapshots.set(key,promise);
  try { return await promise; } finally { pendingSnapshots.delete(key); }
}
async function loadModuleDesk(id) {
  const entry = typeof id === "string" && deskEntry(id);
  if (!entry || !dataDesk(entry)) throw Error("Desk not available");
  return readSnapshot(entry);
}
// Keep the collector's balanced order. Alternative sorting and the reader's
// authored depth choices apply only to the existing public aggregate packet.
function presentationLanes(d) {
  if (!AGGREGATE_SCREEN_ORDER.includes(d.desk)) return d.lanes;
  const base = ({all:540,"all-news-2":420,"all-all":900})[d.desk];
  const cap = Math.round(base * (state.aggregateDepth === "monster" ? 1.8 : state.aggregateDepth === "deep" ? 1.35 : 1));
  const count = d.lanes.length;
  if (state.aggregateMode === "balanced") {
    return d.lanes.map((list,i) => list.slice(0,Math.ceil((cap-i)/count)));
  }
  const merged = [...new Set(d.lanes.flat())];
  merged.sort((left,right) => {
    const a=d.stories[left], b=d.stories[right];
    const photo=state.aggregateMode === "image-rich" ? Number(!!b[4])-Number(!!a[4]) : 0;
    return photo || b[3]-a[3] || left.localeCompare(right);
  });
  const stripes=Array.from({length:count},()=>[]);
  merged.slice(0,cap).forEach((key,i)=>stripes[i%count].push(key));
  return stripes;
}
// A new collection timestamp does not necessarily mean changed headlines.
// Compare this reader's actually displayed packet, not the collector's
// preceding-build flag (the reader may have missed that build).
function sameEditionContents(a, b) {
  if (a === b) return true;
  if (!a || !b || a.desk !== b.desk || a.lanes.length !== b.lanes.length ||
      Object.keys(a.stories).length !== Object.keys(b.stories).length) return false;
  const equalList = (x,y) => Array.isArray(y) && x.length === y.length && x.every((v,i) => v === y[i]);
  return a.lanes.every((list,i) => equalList(list,b.lanes[i])) &&
    Object.entries(a.stories).every(([key,row]) => equalList(row,b.stories[key]));
}
function captureStoryFocus() {
  const active = document.activeElement;
  const selector = [".story", ".copy-original", ".copy-archive", ".copy-translate"].find(s => active?.matches(s));
  const card = selector && active.closest(".story-card");
  const lane = card?.closest(".feed-lane");
  const original = card?.querySelector(".story")?.dataset.originalUrl;
  if (!lane || !original || !active.href) return null;
  const candidates = [...lane.querySelectorAll(selector)].filter(a => !a.hidden &&
    a.href === active.href && a.closest(".story-card")?.querySelector(".story")?.dataset.originalUrl === original);
  if (candidates.length !== 1) return null; // Repeated ambiguous rows are not substitutes.
  return {index:Number(lane.dataset.feedIndex),selector,original,href:active.href};
}
function restoreStoryFocus(saved) {
  if (!saved || (document.activeElement && document.activeElement !== document.body)) return;
  const matches = [...(lanes[saved.index]?.querySelectorAll(saved.selector) || [])].filter(a => !a.hidden &&
    a.href === saved.href && a.closest(".story-card")?.querySelector(".story")?.dataset.originalUrl === saved.original);
  if (matches.length === 1) matches[0].focus({preventScroll:true});
}
function displayEdition(d, entry, { manual = false, offline = false, redraw = false } = {}) {
  if (d.desk !== state.selectedSetId || entry.id !== d.desk) return;
  const old = currentEdition?.desk === d.desk ? currentEdition : null;
  const latest = deskEntry(d.desk);
  // A deployment race, stale callback or clock cannot replace newer content.
  if (old && d.checked < old.checked) {
    stampEdition(old, currentEntry || latest, true);
    return;
  }
  if (!offline && !redraw && (!dataDesk(latest) || cacheKey(entry) !== cacheKey(latest) || d.checked !== latest.checked)) return;
  const sameLayout = old && JSON.stringify(currentEntry?.lanes) === JSON.stringify(entry.lanes);
  const unchanged = old && sameLayout && sameEditionContents(old,d);
  if (!manual && old && !unchanged &&
      (state.paused || state.laneMotion.some(m => m.dragging || nativeTouchActive(m)) || document.querySelector(".feed-track:hover,.feed-track:focus-within"))) {
    pendingEdition = {d,entry,offline};
    stampEdition(old, currentEntry);
    return;
  }
  // A user choosing an aggregate presentation is not asking to discard a
  // newer verified packet waiting in the background.
  if (!redraw) pendingEdition = null;
  const set = getSelectedFeedSet();
  if (!set) return;
  const same = !redraw && unchanged;
  if (!same) {
    // Explicit keyboard refresh may replace a focused story. Restore only an
    // exact action on the same surviving article and lane, without scrolling.
    const savedFocus = manual && sameLayout ? captureStoryFocus() : null;
    // Catalog layout changes also wait for the reading guard above.
    if (old && !sameLayout) renderLanes(set);
    const items = presentationLanes(d).map(list => list.map(key => {
      const [sid,title,url,published,photo] = d.stories[key];
      const src = PUBLISHERS[sid];
      return {
        source:src.name, sourceName:src.name, sourceVisual:sourceVisualFor(src), originalUrl:url,
        title,date:new Date(published * 1000), image:photo || "", hasRealImage:!!photo,imgSource:sid,
        imageStatus:photo ? "rss" : "placeholder",linkMode:"direct",language:src.language || "en"
      };
    }));
    const published = new Set();
    state.stories = items.flat().filter(story => !published.has(story.originalUrl) && published.add(story.originalUrl));
    state.stats.images.realRss = state.stories.filter(x => x.hasRealImage).length;
    state.stats.images.placeholders = state.stories.length - state.stats.images.realRss;
    items.forEach((stories,i) => {
      const lane = lanes[i], motion = state.laneMotion[i], feed = set.feeds[i];
      const pos = laneViewportPosition(motion,motion.track);
      const anchor = old && sameLayout && motion.virtual?.items.find(it => it.story && it.offset + it.height > pos);
      const offset = anchor ? pos - anchor.offset : 0;
      const bySource = [...new Set(stories.map(item => item.imgSource))];
      const diagnostics = {totalSources:bySource.length,successfulSources:bySource.length,failedSources:0,failedSourceNames:[],failedMessages:[]};
      // Some aggregate lanes derive their sources from the assembled snapshot.
      const visibleFeed = feed.sources.length ? feed : {...feed,sources:bySource.map(k => PUBLISHERS[k])};
      renderLane(lane,visibleFeed,{stories,title:feed.lane,diagnostics},{preserveScroll:!!old && sameLayout});
      const match = anchor && motion.virtual?.items.find(it => it.story?.originalUrl === anchor.story.originalUrl);
      if (match) {
        motion.position = Math.max(0, Math.min(motion.scrollBottom,match.offset + offset));
        applyAutonomousLanePosition(i,performance.now(),{force:true});
        renderVirtualLane(i,{force:true});
      }
    });
    updateTicker();
    restoreStoryFocus(savedFocus);
  }
  currentEdition = d; currentEntry = entry; shownDesk = d.desk; lastGoodDesk = d.desk;
  badgeBody("news");
  stampEdition(d,entry,offline);
}
function badgeBody(view) {
  document.body.dataset.hostedView = view;
  feedGrid.hidden = view !== "news"; moduleBox().hidden = view === "news";
}
function showIssue(title,reason,{retry = true,back = true} = {}) {
  badgeBody("status");
  const box = moduleBox(), section = document.createElement("article"), header = document.createElement("h2"), text = document.createElement("p");
  section.className = "desk-notice"; header.textContent = title; text.textContent = reason; section.append(header,text);
  const act = (label,fn) => { const b = document.createElement("button"); b.type="button"; b.textContent=label; b.onclick=fn; section.append(b); };
  if (retry) act("Check again",() => loadFeeds({force:true}));
  if (back && lastGoodDesk && lastGoodDesk !== state.selectedSetId && deskEntry(lastGoodDesk))
    act("Back to " + deskEntry(lastGoodDesk).label,() => selectFeedSet(lastGoodDesk));
  box.replaceChildren(section);
}
function clearDesk() {
  window.MonsterraModules?.unmount();
  state.laneMotion.forEach(clearLaneInteractionTimers);
  feedGrid.replaceChildren(); moduleBox().replaceChildren(); state.stories = []; state.laneMotion = []; lanes = [];
  state.virtualRenderMs = []; feedGrid.scrollLeft = 0; pendingEdition = null; currentEdition = null; currentEntry = null; shownDesk = "";
}
async function openHostedDesk(id,{refresh = false,manual = true,offline = false} = {}) {
  const entry = deskEntry(id);
  if (!entry) return;
  const token = ++navigation;
  const retained = currentEdition?.desk === id && shownDesk === id;
  const moduleAlready = !refresh && shownDesk === id && entry.state === "module";
  if (moduleAlready) return;
  if (!retained) clearDesk();
  state.selectedSetId = id; feedSetSelect.value = id;
  document.dispatchEvent(new Event("monsterra-desk"));
  const set = getSelectedFeedSet(); applyFeedGroup(set);
  document.querySelector("#aggregateTools").hidden = !AGGREGATE_SCREEN_ORDER.includes(id);
  document.querySelector("#aggregateMode").value = state.aggregateMode;
  document.querySelector("#aggregateDepth").value = state.aggregateDepth;
  document.title = set.label + " · Monsterra";
  if (entry.state === "module") {
    if (refresh) clearDesk();
    badgeBody("module");
    try {
      if (!window.MonsterraModules?.mount(entry.moduleId || id,moduleBox(),{manifest:hostedManifest,loadDesk:loadModuleDesk,publishers:PUBLISHERS}))
        throw Error("Module not installed");
      shownDesk = id; badge("Local screen","module",set.label); tickerText.textContent = set.label + " · Monsterra";
    } catch {
      showIssue(set.label,"This local screen could not open. Choose another screen or try again.");
      badge("Module unavailable","unavailable",set.label);
    }
    return;
  }
  if (!dataDesk(entry)) {
    if (retained) { stampEdition(currentEdition,entry,true); return; }
    tickerText.textContent = set.label + " · no published edition";
    showIssue(set.label,entry.reason || "This desk does not have a published edition yet. Other screens are available in the selector.");
    badge("Unavailable","unavailable",set.label); return;
  }
  if (!retained) {
    badgeBody("news"); renderLanes(set);
    lanes.forEach((lane,i) => setLaneStatus(lane,set.feeds[i],"Loading","Opening the published edition."));
    badge("Opening edition…","loading",set.label); tickerText.textContent = "Opening " + set.label + "…";
  }
  try {
    const d = await readSnapshot(entry,refresh && manual);
    if (token !== navigation || state.selectedSetId !== id) return;
    displayEdition(d,entry,{manual,offline});
  } catch (_err) {
    if (token !== navigation || state.selectedSetId !== id) return;
    if (retained) { stampEdition(currentEdition,entry,true); return; }
    const saved = [...snapshotCache.values()].reverse().find(doc => doc.desk === id);
    if (saved) { displayEdition(saved,entry,{manual:true,offline:true}); return; }
    showIssue(set.label,"This edition could not be loaded. Your other desks have not changed.");
    tickerText.textContent = set.label + " · edition unavailable";
    badge("Unavailable","unavailable",set.label);
  }
}
async function loadFeeds({force = false} = {}) {
  if (refreshBusy && !force) return;
  const request = ++manifestRequest, nav = navigation;
  refreshBusy = true; lastAttempt = Date.now();
  try {
    const m = checkManifest(fromBytes(await fetchBytes("./editions/index.json",2097152)));
    if (request !== manifestRequest) return;
    if (hostedManifest && m.checked < hostedManifest.checked) throw Error("Older directory");
    installManifest(m);
    const id = nav !== navigation && deskEntry(state.selectedSetId) ? state.selectedSetId : initialFeedSetId();
    if (id && location.hash !== "#" + id) history.replaceState(null,"","#" + id);
    const entry = deskEntry(id);
    if (!force && shownDesk === id && entry?.state === "module") return;
    if (!force && shownDesk === id && entry && dataDesk(entry) && currentEdition &&
       snapshotCache.get(cacheKey(entry)) === currentEdition) {
      currentEntry = entry;
      stampEdition(currentEdition,entry); return;}
    await openHostedDesk(id,{refresh:!!force,manual:!!force || !currentEdition});
  } catch (_err) {
    if (request !== manifestRequest) return;
    if (currentEdition) stampEdition(currentEdition,deskEntry(currentEdition.desk),true);
    else if (!hostedManifest) {
      badge("Directory unavailable","unavailable");
      tickerText.textContent = "Desk directory unavailable";
      showIssue("The desk directory is unavailable","The latest directory could not be loaded. Try again without leaving Monsterra.",{back:false});
    }
  } finally { if (request === manifestRequest) refreshBusy = false; }
}
function startEdition() {
  document.querySelector("#statsToggle").onclick=()=>togglePerfReadoutMode();
  const mode = document.querySelector("#aggregateMode"), depth = document.querySelector("#aggregateDepth");
  const change = () => {
    setAggregateSettings({mode:mode.value,depth:depth.value});
    if (currentEdition && AGGREGATE_SCREEN_ORDER.includes(currentEdition.desk)) {
      displayEdition(currentEdition,currentEntry || deskEntry(currentEdition.desk),{manual:true,redraw:true});
    }
  };
  mode.onchange = depth.onchange = change;
  const share = document.querySelector("#share");
  share.onclick = async () => {
    if (!deskEntry(state.selectedSetId)) return;
    const url = new URL("./#" + state.selectedSetId,location.href).href;
    try { await navigator.clipboard.writeText(url); showWhisper("Desk link copied"); }
    catch { window.prompt("Copy this desk link",url); }
  };
  const tick = () => {
    if (document.hidden) return;
    if (validPending()) {
      const pending = pendingEdition;
      displayEdition(pending.d,deskEntry(pending.d.desk),{offline:pending.offline});
    } else if (pendingEdition) {
      pendingEdition = null;
      if (currentEdition) stampEdition(currentEdition, currentEntry);
    }
    if (Date.now() - lastAttempt >= (hostedManifest ? 900000 : 60000)) void loadFeeds();
  };
  setInterval(tick,5000); document.addEventListener("visibilitychange",tick);
  document.body.classList.toggle("quiet",!state.imageAssist);
  void loadFeeds();
}

/* No fetch, timer, frame/touch/scroll handler, tracking, or game preloading. Native details works without JS. */
(()=>{const m=document.getElementById('gw-arcade-more');if(!m)return;
m.addEventListener('keydown',e=>{if(e.key==='Escape'&&m.open){e.stopPropagation();m.open=false;m.querySelector('summary').focus();}});
m.addEventListener('toggle',()=>{if(m.open)document.addEventListener('pointerdown',away);else document.removeEventListener('pointerdown',away)});
function away(e){if(!m.contains(e.target))m.open=false}
})();
