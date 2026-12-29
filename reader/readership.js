/* Monsterra readership: aggregate counters only; no identity or history. */
(() => {
  "use strict";
  const OPT_OUT = "monsterra.readership.off";
  const ENABLED = document.querySelector('meta[name="monsterra-readership"]')?.content === "enabled";
  const API = "./api/readership/";
  const STATES = ["search","x","itch","reddit","mastodon","social","other","direct"];
  const CAMPAIGNS = ["x","itch","reddit","mastodon","newsletter","discord"];
  const GAME_DESKS = new Set(["lucky-lane","epiphyte-arcade","little-greenhouse"]);
  const ACTIONS = new Set(["headline","original","wayback","translate","refresh","pause","quality","share"]);
  const MAX_SENDS = 6;
  const batches = new Map();
  const milestones = new Set();
  let optedOut = true, started = false, visitAccepted = false, attached = false, controller = null;
  let sends = 0, timer = 0, activeSince = null, visibleMs = 0;
  let lastRead = 0, lastAttempt = 0;

  // Unknown/blocked storage and absent privacy contract fail closed.
  function readPreference() {
    try { return localStorage.getItem(OPT_OUT) === "1"; }
    catch { return true; }
  }
  optedOut = readPreference();
  function privacySignal() {
    return navigator.globalPrivacyControl === true || navigator.doNotTrack === "1" || window.doNotTrack === "1";
  }
  function stealth() {
    try { return typeof window.MonsterraPrivacy?.isStealth !== "function" || window.MonsterraPrivacy.isStealth() !== false; }
    catch { return true; }
  }
  function available() {
    return ENABLED && !optedOut && !readPreference() && !privacySignal() && !stealth();
  }
  function visible() { return document.visibilityState === "visible"; }
  function currentCounter() { return document.querySelector("#readershipDigits"); }
  function showCounter(result) {
    const node = currentCounter();
    if (!node) return;
    let label = "—";
    if (result?.status === "small") label = "<10";
    if (result?.status === "ready" && Number.isSafeInteger(result.count) && result.count >= 10 && result.count % 10 === 0)
      label = result.count > 999999 ? "999999+" : String(result.count).padStart(5,"0");
    if (node.textContent !== label) {
      node.replaceChildren(...Array.from(label, value => {
        const digit = document.createElement("span");
        digit.className = "readership-digit";
        digit.textContent = value;
        return digit;
      }));
    }
  }
  async function api(route, body, keepalive = false) {
    if (!available()) return null;
    const options = {credentials:"omit",referrerPolicy:"no-referrer",mode:"same-origin",redirect:"error",cache:"no-store",
      signal:controller?.signal};
    if (body) {
      options.method = "POST";
      options.headers = {"Content-Type":"application/json"};
      options.body = JSON.stringify(body);
      options.keepalive = keepalive;
    }
    try {
      // Last check just before sending; mode changes also abort earlier in-flight requests.
      if (!available()) return null;
      const response = await fetch(API+route, options);
      if (!response.ok || !available()) return null;
      return route === "today" ? await response.json() : {accepted:response.status === 204};
    } catch { return null; }
  }
  function broadReferral() {
    try {
      const host = new URL(document.referrer).hostname.toLowerCase();
      const on = domain => host === domain || host.endsWith("."+domain);
      if (on("t.co") || on("twitter.com") || on("x.com")) return "x";
      if (on("itch.io")) return "itch";
      if (on("reddit.com") || on("redd.it")) return "reddit";
      if (on("mastodon.social") || on("mastodon.online")) return "mastodon";
      if (["google.com","google.ca","bing.com","duckduckgo.com","search.yahoo.com","brave.com","startpage.com"].some(on)) return "search";
      if (["discord.com","discord.gg","bsky.app","facebook.com","youtube.com","twitch.tv","threads.net"].some(on)) return "social";
      if (host === location.hostname) return "direct";
      return "other";
    } catch { return "direct"; }
  }
  function takeCampaign() {
    try {
      const url = new URL(location.href);
      const requested = url.searchParams.getAll("from");
      if (requested.length === 1 && CAMPAIGNS.includes(requested[0])) {
        url.searchParams.delete("from");
        history.replaceState(history.state,"",url.pathname+url.search+url.hash);
        return requested[0];
      }
    } catch {}
    return "none";
  }
  function device() {
    const touch = matchMedia("(pointer:coarse)").matches;
    return touch ? (matchMedia("(max-width:720px)").matches ? "phone-like" : "tablet-like") : "desktop-like";
  }
  function browser() {
    const ua = navigator.userAgent;
    if (/Firefox|FxiOS/i.test(ua)) return "firefox";
    if (/Edg|Edge/i.test(ua)) return "edge";
    if (/Chrome|CriOS|Chromium/i.test(ua)) return "chromium";
    if (/Safari/i.test(ua)) return "safari";
    return "other";
  }
  async function refreshCounter() {
    if (!available() || !visible()) return;
    const time = Date.now();
    if (time-lastRead < 300000) return;
    lastRead = time;
    const result = await api("today");
    if (available()) showCounter(result);
  }
  async function startVisit() {
    if (started || !available() || !visible()) return;
    started = true;
    controller ??= new AbortController();
    const referral = broadReferral();
    const campaign = takeCampaign();
    const result=await api("visit",{referral:STATES.includes(referral)?referral:"other",campaign,device:device(),browser:browser()});
    visitAccepted=result?.accepted===true;
    if (available()) void refreshCounter();
  }
  function record(family,key) {
    if (!available() || !visitAccepted || sends >= MAX_SENDS || !key) return;
    const rowId = family+":"+key;
    const old = batches.get(rowId);
    if (!old && batches.size >= 12) return;
    const total = Array.from(batches.values()).reduce((sum,row)=>sum+row.n,0);
    if (total >= 24 || (old && old.n >= 5)) return;
    batches.set(rowId,{family,key,n:(old?.n||0)+1});
  }
  function tickVisible() {
    if (!available() || activeSince === null) return;
    const elapsed = Math.max(0,Math.min(performance.now()-activeSince,120000));
    visibleMs += elapsed;
    activeSince = visible() ? performance.now() : null;
    for (const [threshold,key] of [[60000,"minute"],[300000,"five-minutes"],[900000,"fifteen-minutes"]]) {
      if (visibleMs >= threshold && !milestones.has(key)) {
        milestones.add(key);
        record("engagement",key);
      }
    }
  }
  async function flush(final = false) {
    if (!available() || !visitAccepted || sends >= MAX_SENDS || !batches.size) return;
    if (!final && Date.now()-lastAttempt < 90000) return;
    const rows = Array.from(batches.values());
    batches.clear();
    sends++;
    lastAttempt = Date.now();
    // Deliberately never retry uncertain writes: loss is preferable to double counts.
    await api("counts",{rows},final);
  }
  function discardLocal() {
    controller?.abort(); controller = null;
    batches.clear(); visibleMs=0; activeSince=null;
    clearInterval(timer); timer=0;
    showCounter(null);
  }
  function resume() {
    if (!available() || !visible()) return;
    controller ??= new AbortController();
    activeSince ??= performance.now();
    void startVisit();
    void refreshCounter();
    if (!timer) timer = setInterval(() => {
      if (!available()) { discardLocal(); return; }
      if (!visible()) return;
      tickVisible(); void flush(); void refreshCounter();
    },30000);
  }
  // Source is selected from the public allowlisted registry. Titles, URLs, and search text never enter a payload.
  function sourceFor(target) {
    try {
      const name = target.closest(".story-card")?.querySelector(".story-meta .source")?.textContent;
      if (!name || typeof PUBLISHERS !== "object") return null;
      const matching = Object.entries(PUBLISHERS).filter(([,source]) => source.name === name && source.enabled === true);
      return matching.length === 1 ? matching[0][0] : null;
    } catch { return null; }
  }
  function click(event) {
    if (!available() || !event.isTrusted || event.defaultPrevented || !visible()) return;
    if (event.type === "auxclick" && event.button !== 1) return;
    if (event.type === "click" && event.button !== 0) return;
    const target = event.target.closest?.("a,button");
    if (!target) return;
    const action = target.matches(".copy-original") ? "original" : target.matches(".copy-archive") ? "wayback" :
      target.matches(".copy-translate") ? "translate" : target.matches(".story") ? "headline" :
      ({refreshFeeds:"refresh",pauseToggle:"pause",qualityToggle:"quality",share:"share"})[target.id];
    if (!action || !ACTIONS.has(action)) return;
    if (["original","wayback","translate","headline"].includes(action)) {
      if (target.hidden || !target.hasAttribute("href") || target.getAttribute("href") === "#") return;
      record("source",sourceFor(target));
    }
    record("action",action);
  }
  function refreshChoice() {
    const control = document.querySelector("#readershipOptOut");
    if (control) {
      control.checked = optedOut || privacySignal();
      control.disabled = privacySignal();
    }
    const info = document.querySelector("#readershipPrivacyState");
    if (info) info.textContent = stealth() ? "Stealth Mode is not counted." :
      privacySignal() ? "Your browser requests privacy; counting is disabled." :
      optedOut ? "Anonymous counting is off on this browser." :
      !ENABLED ? "Counting is not enabled in this build." : "Anonymous aggregate counting is on.";
  }
  function setup() {
    if (attached) return;
    attached=true;
    const button=document.querySelector("#readershipCounter"), panel=document.querySelector("#readershipPrivacy");
    button?.addEventListener("click",()=>{
      refreshChoice(); panel?.showModal?.();
    });
    document.querySelector("#readershipClose")?.addEventListener("click",()=>panel?.close());
    document.querySelector("#readershipOptOut")?.addEventListener("change",event=>{
      try {
        localStorage.setItem(OPT_OUT,event.target.checked?"1":"0");
        optedOut=readPreference();
      } catch { optedOut=true; }
      if (optedOut) discardLocal(); else resume();
      refreshChoice();
    });
    window.addEventListener("storage",event=>{
      if (event.key !== OPT_OUT && event.key !== null) return;
      optedOut=readPreference();
      if (optedOut) discardLocal(); else resume();
      refreshChoice();
    });
    window.addEventListener("monsterra:stealth",event=>{
      if (event.detail?.enabled !== false || stealth()) discardLocal();
      else resume();
      refreshChoice();
    });
    document.addEventListener("visibilitychange",()=>{
      if (!available()) { discardLocal(); return; }
      if (!visible()) { tickVisible(); activeSince=null; void flush(true); clearInterval(timer); timer=0; }
      else resume();
    });
    window.addEventListener("pagehide",()=>{
      if (!available()) { discardLocal(); return; }
      tickVisible(); activeSince=null; void flush(true); clearInterval(timer); timer=0;
    });
    window.addEventListener("pageshow",resume);
    document.addEventListener("click",click);
    document.addEventListener("auxclick",click);
    refreshChoice();
    resume();
  }
  // No event object, arbitrary text, destination or visitor ID crosses this interface.
  window.MonsterraReadership = Object.freeze({
    deskSelected(id) {
      if (typeof id !== "string" || !/^[a-z0-9-]{1,64}$/.test(id)) return;
      try {
        if (!FEED_SETS.some(desk=>desk.id===id)) return;
      } catch { return; }
      record("desk",id);
      if (GAME_DESKS.has(id)) record("game",id); // cabinet opens, not proven gameplay.
    }
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",setup,{once:true});
  else setup();
})();