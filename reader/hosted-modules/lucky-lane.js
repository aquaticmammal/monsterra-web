export default function registerLuckyLaneModule(global) {
  const registry = global.MONSTERRA;
  if (!registry) return;

  const STORAGE_KEY = "worldstream.luckyLane";
  const SPIN_COST = 1;
  const STARTING_SEEDS = 24;
  const STARTING_JACKPOT = 44;
  const VISIBLE_ROWS = 3;
  const REEL_COUNT = 3;
  const AUTO_BATCH = 10;
  const AUTO_BIG_BATCH = 50;
  const AUTO_MEGA_BATCH = 150;
  const AUTO_MAX = 150;
  const REEL_SPIN_MS = 1320;
  const SYMBOLS = [
    { key: "clover", icon: "\u2618", label: "Clover", value: 7 },
    { key: "sprout", icon: "\u{1F331}", label: "Sprout", value: 5 },
    { key: "sun", icon: "\u{1F33B}", label: "Sun", value: 4 },
    { key: "bell", icon: "\u{1F514}", label: "Bell", value: 4 },
    { key: "moon", icon: "\u{1F319}", label: "Moon", value: 3 },
    { key: "coin", icon: "\u{1FA99}", label: "Coin", value: 3 },
    { key: "seven", icon: "7", label: "Seven", value: 8 },
    { key: "wire", icon: "\u{1F4F0}", label: "Wire", value: 2 },
    { key: "mushroom", icon: "\u{1F344}", label: "Mushroom", value: 4 },
    { key: "wave", icon: "\u{1F30A}", label: "Wave", value: 4 },
    { key: "spark", icon: "\u2728", label: "Spark", value: 5 },
    { key: "book", icon: "\u{1F4D6}", label: "Book", value: 3 }
  ];
  const PAYLINES = [
    { id: "top", label: "Canopy", cells: [[0, 0], [1, 0], [2, 0]] },
    { id: "mid", label: "Heart", cells: [[0, 1], [1, 1], [2, 1]] },
    { id: "bot", label: "Roots", cells: [[0, 2], [1, 2], [2, 2]] },
    { id: "diag-down", label: "Comet", cells: [[0, 0], [1, 1], [2, 2]] },
    { id: "diag-up", label: "River", cells: [[0, 2], [1, 1], [2, 0]] },
    { id: "col-left", label: "Left Vine", cells: [[0, 0], [0, 1], [0, 2]] },
    { id: "col-mid", label: "Middle Vine", cells: [[1, 0], [1, 1], [1, 2]] },
    { id: "col-right", label: "Right Vine", cells: [[2, 0], [2, 1], [2, 2]] }
  ];
  const GALLERY_IMAGES = [
    "assets/placeholders/real-clover-dew-autumn-leaves.jpg",
    "assets/placeholders/real-forest-stream-mossy-rocks.jpg",
    "assets/placeholders/real-wildflower-meadow-glasgow.jpg",
    "assets/placeholders/real-lichen-rock-texture.jpg",
    "assets/placeholders/real-fern-forest-floor-baikal.jpg",
    "assets/placeholders/real-lake-alpine-markleeville.jpg"
  ];
  const CHARM_EMOJIS = ["\u{1F331}", "\u{1F33F}", "\u{1F340}", "\u{1F33B}", "\u{1F319}", "\u2728", "\u{1FA99}", "\u{1F4F0}", "\u{1F40C}", "\u{1FAB2}"];
  const IDLE_MESSAGES = [
    "A tiny local cabinet for when the news needs a wink.",
    "No coins. No house. Just seeds and one unserious middle lane.",
    "The cabinet is listening to the wires and pretending to understand them.",
    "Spin gently. The little machine has feelings but no shareholders.",
    "The reels are botanical, unionized, and probably haunted.",
    "A houseplant with a gambling problem, but only pretend.",
    "The cabinet has never met a shareholder and intends to keep it that way.",
    "Three windows, nine omens, zero actual stakes."
  ];
  const MISS_MESSAGES = [
    "No payout. The wall keeps breathing.",
    "The reels shrugged politely.",
    "Nothing landed. The cabinet hums.",
    "A miss, but not an insult. Spin again when the soup says so.",
    "No win. A very small mushroom filed an objection."
    , "No payout. Please accept one fern."
    , "Miss. The cabinet blinks twice."
  ];
  const PAIR_MESSAGES = [
    "Pair: {symbol}. Green mercy.",
    "Two {symbol}s nodded.",
    "Pair: {symbol}. Tiny treat.",
    "Two {symbol}s. Felt table purr."
    , "Pair: {symbol}. Soft luck."
  ];
  const TRIPLE_MESSAGES = [
    "Triple {symbol}. Noticed.",
    "Three {symbol}s. Local luck.",
    "Triple {symbol}. Tiny parade.",
    "Three {symbol}s. Briefly magnificent."
    , "Three {symbol}s. Union band!"
  ];
  const GARDEN_MESSAGES = [
    "Garden line. Ridiculous and correct.",
    "Clover, sprout, sun. Whole mood.",
    "Garden line. Life voted yes.",
    "Tiny meadow under the reels."
  ];
  const SPINNING_MESSAGES = [
    "Reels turning. The middle lane is briefly unserious.",
    "The tiny cabinet shakes leaves out of its pockets.",
    "Rolling. Please stand clear of local enchantment.",
    "Nine windows are doing something suspicious.",
    "This is not a casino. It is a plant-powered nonsense engine."
    , "Calculating vibes. Please do not audit the clover."
  ];

  let state = null;
  let spinTimer = null;
  let stylesLoaded = false;

  function ensureStyles() {
    if (stylesLoaded || document.querySelector('link[data-monsterra-module="lucky-lane"], link[href$="modules/lucky-lane.css"]')) {
      stylesLoaded = true;
      return;
    }
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = new URL("lucky-lane.css",import.meta.url).href;
    link.setAttribute("data-monsterra-module", "lucky-lane");
    document.head.appendChild(link);
    stylesLoaded = true;
  }

  function cleanText(value) {
    return typeof value === "string" ? value.trim() : "";
  }

  function compactMessage(value) {
    const text = cleanText(value);
    if (!text) return "";
    return text
      .replace("The cabinet absolutely noticed you.", "Noticed.")
      .replace("Local luck has entered the chat.", "Local luck.")
      .replace("A tiny parade forms inside the cabinet.", "Tiny parade.")
      .replace("The machine becomes briefly magnificent.", "Briefly magnificent.")
      .replace("The compost fund returns 3 seeds.", "Compost +3.")
      .replace("The middle lane grew a whole mood.", "Whole mood.")
      .replace("A tiny green attendant blessed the reels and added a free spin.", "Blessed. Free spin.")
      .replace("The cabinet found eight emergency seeds under the felt.", "Emergency seeds +8.")
      .replace("Three windows, nine omens, zero actual stakes.", "Nine omens, zero stakes.");
  }

  function readStored() {
    try {
      return JSON.parse(global.localStorage.getItem(STORAGE_KEY) || "{}");
    } catch {
      return {};
    }
  }

  function writeStored(value) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    } catch {
      // Storage can be blocked under file privacy settings; Lucky Lane stays local.
    }
  }

  function symbolByKey(key) {
    return SYMBOLS.find((symbol) => symbol.key === key) || SYMBOLS[0];
  }

  function randomSymbol() {
    return SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)];
  }

  function randomMessage(messages, replacements = {}) {
    const template = messages[Math.floor(Math.random() * messages.length)] || "";
    return Object.entries(replacements).reduce((text, [key, value]) => {
      return text.replaceAll(`{${key}}`, value);
    }, template);
  }

  function randomColumn(centerKey = "") {
    const center = centerKey ? symbolByKey(centerKey).key : randomSymbol().key;
    return [randomSymbol().key, center, randomSymbol().key];
  }

  function randomGrid() {
    return Array.from({ length: REEL_COUNT }, () => randomColumn());
  }

  function normalizeGrid(value) {
    const fallback = randomGrid();
    if (!Array.isArray(value)) return fallback;
    if (Array.isArray(value[0])) {
      return value.slice(0, REEL_COUNT).map((column, index) => {
        const keys = column.slice(0, VISIBLE_ROWS).map((key) => symbolByKey(key).key);
        while (keys.length < VISIBLE_ROWS) keys.push(fallback[index]?.[keys.length] || randomSymbol().key);
        return keys;
      });
    }
    return value.slice(0, REEL_COUNT).map((key) => randomColumn(key));
  }

  function ensureState() {
    if (state) return state;
    const stored = readStored();
    const numberValue = (value, min, max, fallback) => {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? Math.max(min, Math.min(max, Math.round(parsed))) : fallback;
    };
    state = {
      seeds: numberValue(stored.seeds, 0, 999, STARTING_SEEDS),
      lastWin: numberValue(stored.lastWin, 0, 9999, 0),
      bestWin: numberValue(stored.bestWin, 0, 9999, 0),
      spins: numberValue(stored.spins, 0, 99999, 0),
      streak: numberValue(stored.streak, 0, 99, 0),
      jackpot: numberValue(stored.jackpot, STARTING_JACKPOT, 9999, STARTING_JACKPOT),
      bonusSpins: numberValue(stored.bonusSpins, 0, 99, 0),
      totalJackpots: numberValue(stored.totalJackpots, 0, 999, 0),
      lastMessage: compactMessage(stored.lastMessage) || randomMessage(IDLE_MESSAGES),
      reels: normalizeGrid(stored.reels),
      recentOutcomes: Array.isArray(stored.recentOutcomes)
        ? stored.recentOutcomes.map(cleanText).filter(Boolean).slice(-6)
        : [],
      lastLines: Array.isArray(stored.lastLines)
        ? stored.lastLines.map(cleanText).filter(Boolean).slice(0, 8)
        : [],
      autoSpinsPending: 0,
      spinning: false
    };
    return state;
  }

  function persist() {
    const current = ensureState();
    const { spinning, autoSpinsPending, ...safeState } = current;
    writeStored(safeState);
  }

  function clearTimers() {
    if (spinTimer) {
      global.clearTimeout(spinTimer);
      spinTimer = null;
    }
    if (state) state.spinning = false;
  }

  function createFeedSet(){return {id:"lucky-lane",feeds:[{lane:"Lucky Lane",moduleId:"lucky-lane",accent:"#d8b85b"}]};}
  function bulbFrameMarkup() {
    const bulbs = Array.from({ length: 24 }, (_, index) => {
      const angle = (index / 24) * Math.PI * 2;
      const x = 50 + Math.cos(angle) * 50;
      const y = 50 + Math.sin(angle) * 50;
      return `<span style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%;animation-delay:${(index * 0.08).toFixed(2)}s"></span>`;
    }).join("");
    return `<div class="slot-bulb-frame" aria-hidden="true">${bulbs}</div>`;
  }

  function createNode(ctx) {
    const current = ensureState();
    const root = document.createElement("section");
    root.className = "slot-machine";
    root.setAttribute("aria-label", "Lucky Lane local slot toy");
    root.innerHTML = `
      ${bulbFrameMarkup()}
      <div class="slot-seed-rain" aria-hidden="true"></div>
      <div class="slot-win-flash" data-slot-win-flash aria-live="polite"></div>
      <div class="slot-cabinet" data-slot-cabinet>
        <div class="slot-cabinet-top">
          <span class="slot-neon-sign">local luck</span>
          <h3>Lucky Lane</h3>
          <span data-slot-motto>house rule: clover + sprout + sun</span>
        </div>
        <div class="slot-marquee" aria-hidden="true"><span>free seeds are not legal tender / hydrate before jackpots / moon is wild / the house is a fern</span></div>
        <div class="slot-gallery" aria-hidden="true">
          ${GALLERY_IMAGES.map((image) => `<span class="slot-gallery-card" style="background-image:url('${image}')"></span>`).join("")}
        </div>
        <div class="slot-stats" aria-live="polite">
          <span><b data-slot-seeds>0</b> seeds</span>
          <span><b data-slot-free>0</b> free</span>
          <span><b data-slot-jackpot>0</b> jackpot</span>
          <span class="slot-last-stat"><b data-slot-last>0</b> last</span>
          <span><b data-slot-streak>0</b> streak</span>
          <span><b data-slot-crowns>0</b> crowns</span>
          <span><b data-slot-best>0</b> best</span>
        </div>
        <div class="slot-ribbon"><span>pairs pay / moon wild / full board jackpot / every seventh drought composts seeds</span></div>
        <div class="slot-stage">
          <div class="slot-line-overlay" aria-hidden="true">
            ${PAYLINES.map((line) => `<span class="slot-line slot-line-${line.id}" data-slot-line="${line.id}"></span>`).join("")}
          </div>
          <div class="slot-reels" aria-label="Lucky symbols">
            <div class="slot-reel" data-slot-reel="0"><div class="slot-reel-strip"></div></div>
            <div class="slot-reel" data-slot-reel="1"><div class="slot-reel-strip"></div></div>
            <div class="slot-reel" data-slot-reel="2"><div class="slot-reel-strip"></div></div>
          </div>
          <span class="slot-lever" aria-hidden="true"></span>
        </div>
        <p class="slot-message" data-slot-message></p>
        <div class="slot-lineboard" data-slot-lineboard aria-label="Winning lines"></div>
        <div class="slot-history" data-slot-history aria-label="Recent results"></div>
        <p class="slot-paytable">Clover and sprout triples add free spins. Garden line pays +21. Blessing costs 3 seeds and adds one free spin.</p>
      </div>
      <div class="slot-controls">
        <button type="button" data-slot-spin>Spin 1 seed</button>
        <button type="button" data-slot-auto-count="${AUTO_BATCH}">Auto ${AUTO_BATCH}</button>
        <button type="button" data-slot-auto-count="${AUTO_BIG_BATCH}">Auto ${AUTO_BIG_BATCH}</button>
        <button type="button" data-slot-auto-count="${AUTO_MEGA_BATCH}">Auto ${AUTO_MEGA_BATCH}</button>
        <button type="button" data-slot-bless>Bless reels</button>
        <button type="button" data-slot-stop>Stop</button>
        <button type="button" data-slot-reset>Fresh seeds</button>
      </div>
    `;
    root.querySelector("[data-slot-spin]").addEventListener("click", () => spin(root, ctx));
    root.querySelectorAll("[data-slot-auto-count]").forEach((button) => {
      button.addEventListener("click", () => queueAuto(root, Number(button.dataset.slotAutoCount) || AUTO_BATCH, ctx));
    });
    root.querySelector("[data-slot-stop]").addEventListener("click", () => stopAuto(root, ctx));
    root.querySelector("[data-slot-bless]").addEventListener("click", () => blessCabinet(root, ctx));
    root.querySelector("[data-slot-reset]").addEventListener("click", () => {
      state = {
        seeds: STARTING_SEEDS,
        lastWin: 0,
        bestWin: 0,
        spins: 0,
        streak: 0,
        jackpot: STARTING_JACKPOT,
        bonusSpins: 0,
        totalJackpots: 0,
        lastMessage: randomMessage(IDLE_MESSAGES),
        reels: randomGrid(),
        recentOutcomes: [],
        lastLines: [],
        autoSpinsPending: 0,
        spinning: false
      };
      persist();
      updateUi(root);
      ctx.showWhisper("Lucky Lane reset");
    });
    updateUi(root, current.reels);
    return root;
  }

  function spinDuration() {
    return REEL_SPIN_MS + Math.floor(Math.random() * 340);
  }

  function spinSequence(finalKeys, reelIndex, spinSeed) {
    const sequence = [];
    const loops = 12 + reelIndex * 4 + (spinSeed % 4);
    for (let index = 0; index < loops; index++) sequence.push(randomSymbol().key);
    sequence.push(...finalKeys.map((key) => symbolByKey(key).key));
    return sequence;
  }

  function renderReel(reel, finalKeys, { spinning = false, reelIndex = 0, spinSeed = 0 } = {}) {
    const visibleKeys = normalizeGrid([finalKeys])[0];
    const keys = spinning ? spinSequence(visibleKeys, reelIndex, spinSeed) : visibleKeys;
    const strip = reel.querySelector(".slot-reel-strip");
    strip.replaceChildren();
    keys.forEach((key) => {
      const item = document.createElement("span");
      const itemSymbol = symbolByKey(key);
      item.className = "slot-symbol";
      item.dataset.symbol = itemSymbol.key;
      item.textContent = itemSymbol.icon;
      item.title = itemSymbol.label;
      strip.appendChild(item);
    });
    strip.style.transition = "none";
    strip.style.transform = "translate3d(0, 0px, 0)";
    reel.classList.toggle("is-spinning", spinning);
    reel.dataset.symbol = visibleKeys[1];
    reel.title = visibleKeys.map((key) => symbolByKey(key).label).join(" / ");
    if (!spinning) return;
    global.requestAnimationFrame(() => {
      const symbolHeight = strip.firstElementChild?.getBoundingClientRect().height || 70;
      const finalOffset = -Math.max(0, keys.length - VISIBLE_ROWS) * symbolHeight;
      strip.style.transition = `transform ${Math.round(spinDuration() + reelIndex * 180)}ms cubic-bezier(.15,.75,.12,1)`;
      strip.style.transform = `translate3d(0, ${finalOffset}px, 0)`;
    });
  }

  function gridRows(grid) {
    const normalized = normalizeGrid(grid);
    return Array.from({ length: VISIBLE_ROWS }, (_, rowIndex) => {
      return Array.from({ length: REEL_COUNT }, (_, columnIndex) => normalized[columnIndex][rowIndex]);
    });
  }

  function updateUi(root, reelGrid = ensureState().reels, options = {}) {
    const current = ensureState();
    const reels = normalizeGrid(reelGrid);
    const spinning = Boolean(options.spinning || current.spinning);
    const spinSeed = Math.floor(Math.random() * 9999);
    const activeLineIds = new Set(options.activeLineIds || current.lastLines || []);
    root.querySelector("[data-slot-seeds]").textContent = String(current.seeds);
    root.querySelector("[data-slot-free]").textContent = String(current.bonusSpins);
    root.querySelector("[data-slot-jackpot]").textContent = String(current.jackpot);
    root.querySelector("[data-slot-last]").textContent = String(current.lastWin);
    root.querySelector("[data-slot-streak]").textContent = String(current.streak);
    root.querySelector("[data-slot-crowns]").textContent = String(current.totalJackpots);
    root.querySelector("[data-slot-best]").textContent = String(current.bestWin);
    root.querySelector("[data-slot-message]").textContent = compactMessage(current.lastMessage);
    root.querySelector("[data-slot-motto]").textContent = spinning
      ? randomMessage(SPINNING_MESSAGES)
      : `press S to spin | A for auto | ${current.spins} pulls`;

    const spinButton = root.querySelector("[data-slot-spin]");
    const stopButton = root.querySelector("[data-slot-stop]");
    const blessButton = root.querySelector("[data-slot-bless]");
    spinButton.disabled = spinning || (!current.bonusSpins && current.seeds < SPIN_COST);
    spinButton.textContent = current.bonusSpins > 0 ? `Free spin (${current.bonusSpins})` : `Spin ${SPIN_COST} seed`;
    stopButton.disabled = !spinning && current.autoSpinsPending <= 0;
    blessButton.disabled = spinning || current.seeds < 3;
    blessButton.textContent = current.seeds >= 3 ? "Bless reels" : "Need 3 seeds";
    root.querySelectorAll("[data-slot-auto-count]").forEach((button) => {
      const count = Number(button.dataset.slotAutoCount) || AUTO_BATCH;
      button.disabled = spinning || (!current.bonusSpins && current.seeds <= 0);
      button.textContent = current.autoSpinsPending > 0 ? `Queued ${current.autoSpinsPending}` : `Auto ${count}`;
    });

    root.dataset.slotState = spinning ? "spinning" : "idle";
    root.dataset.luckyMood = current.bonusSpins > 0 ? "lush" : current.jackpot >= 90 ? "hot" : "calm";
    root.querySelectorAll("[data-slot-reel]").forEach((reel, index) => {
      renderReel(reel, reels[index], { spinning, reelIndex: index, spinSeed });
    });
    root.querySelectorAll("[data-slot-line]").forEach((line) => {
      line.classList.toggle("is-active", activeLineIds.has(line.dataset.slotLine));
    });
    const history = root.querySelector("[data-slot-history]");
    history.replaceChildren(...current.recentOutcomes.slice().reverse().map((text) => {
      const item = document.createElement("span");
      item.className = "slot-history-chip";
      item.textContent = text;
      return item;
    }));
    const lineboard = root.querySelector("[data-slot-lineboard]");
    const lineEntries = options.lineEntries || [];
    lineboard.replaceChildren(...lineEntries.slice(0, 6).map((entry) => {
      const item = document.createElement("span");
      item.className = "slot-line-chip";
      item.textContent = `${entry.label} +${entry.win}`;
      return item;
    }));
    if (!lineEntries.length) {
      const idle = document.createElement("span");
      idle.className = "slot-line-chip is-idle";
      idle.textContent = "awaiting omen";
      lineboard.appendChild(idle);
    }
  }

  function gridKey(grid, columnIndex, rowIndex) {
    return normalizeGrid(grid)[columnIndex]?.[rowIndex] || SYMBOLS[0].key;
  }

  function resolveLine(keys) {
    const normalized = keys.map((key) => symbolByKey(key).key);
    const nonWild = normalized.filter((key) => key !== "moon");
    if (!nonWild.length) return { kind: "match", symbolKey: "moon", wildCount: normalized.length };
    if (nonWild.every((key) => key === nonWild[0])) {
      return { kind: "match", symbolKey: nonWild[0], wildCount: normalized.length - nonWild.length };
    }
    const counts = normalized.reduce((map, key) => map.set(key, (map.get(key) || 0) + 1), new Map());
    const pair = [...counts.entries()].find(([, count]) => count === 2);
    return pair ? { kind: "pair", symbolKey: pair[0], wildCount: 0 } : { kind: "miss", symbolKey: normalized[1], wildCount: 0 };
  }

  function lineWinAmount(symbolKey, line, lineResult) {
    const symbol = symbolByKey(symbolKey);
    if (lineResult.kind === "pair") return Math.max(1, Math.round(symbol.value * 0.45));
    if (line.id.startsWith("col")) return symbol.value + 2 + lineResult.wildCount;
    if (line.id.startsWith("diag")) return symbol.value + 3 + lineResult.wildCount;
    return symbol.value + lineResult.wildCount;
  }

  function evaluate(grid) {
    const rows = gridRows(grid);
    let win = 0;
    let bonusSpinsAwarded = 0;
    let jackpotWin = false;
    const activeLineIds = [];
    const lineEntries = [];
    PAYLINES.forEach((line) => {
      const keys = line.cells.map(([columnIndex, rowIndex]) => gridKey(grid, columnIndex, rowIndex));
      const lineResult = resolveLine(keys);
      if (lineResult.kind === "miss") return;
      const lineWin = lineWinAmount(lineResult.symbolKey, line, lineResult);
      win += lineWin;
      activeLineIds.push(line.id);
      lineEntries.push({ id: line.id, label: line.label, win: lineWin, symbolKey: lineResult.symbolKey });
      if (lineResult.symbolKey === "sprout" || lineResult.symbolKey === "clover") bonusSpinsAwarded += lineResult.kind === "match" ? 1 : 0;
    });

    const middle = rows[1].join("-");
    const gardenLine = middle === "clover-sprout-sun";
    if (gardenLine) {
      win += 21;
      bonusSpinsAwarded += 2;
    }

    const flat = rows.flat();
    const sameBoardKey = SYMBOLS.find((symbol) => flat.every((key) => key === symbol.key))?.key;
    if (sameBoardKey) {
      jackpotWin = true;
      win += ensureState().jackpot;
      bonusSpinsAwarded += 5;
    }

    const message = jackpotWin
      ? `Jackpot. Full ${symbolByKey(sameBoardKey).label} board.`
      : gardenLine
        ? randomMessage(GARDEN_MESSAGES)
        : win
          ? lineEntries.length === 1 && lineEntries[0].win <= 4
            ? randomMessage(PAIR_MESSAGES, { symbol: symbolByKey(lineEntries[0].symbolKey).label })
            : randomMessage(TRIPLE_MESSAGES, { symbol: symbolByKey(lineEntries[0].symbolKey).label })
          : randomMessage(MISS_MESSAGES);

    return { win, bonusSpinsAwarded, jackpotWin, activeLineIds, lineEntries, message };
  }

  function plantCharm(root, outcome) {
    if (global.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const charm = document.createElement("span");
    charm.className = "slot-charm";
    charm.textContent = outcome.win ? CHARM_EMOJIS[Math.floor(Math.random() * CHARM_EMOJIS.length)] : "\u00B7";
    charm.style.left = `${20 + Math.random() * 60}%`;
    charm.style.setProperty("--charm-drift", `${Math.round((Math.random() - 0.5) * 80)}px`);
    root.appendChild(charm);
    global.setTimeout(() => charm.remove(), 1700);
  }

  function burstSeeds(root, outcome) {
    const rain = root.querySelector(".slot-seed-rain");
    if (!rain || !outcome.win || global.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const count = Math.min(18, 5 + Math.floor(outcome.win / 4));
    for (let index = 0; index < count; index++) {
      const seed = document.createElement("span");
      seed.className = "slot-seed";
      seed.textContent = CHARM_EMOJIS[index % CHARM_EMOJIS.length];
      seed.style.left = `${Math.random() * 100}%`;
      seed.style.setProperty("--seed-drift", `${Math.round((Math.random() - 0.5) * 90)}px`);
      seed.style.animationDelay = `${(index * 0.035).toFixed(2)}s`;
      rain.appendChild(seed);
      seed.addEventListener("animationend", () => seed.remove(), { once: true });
    }
  }

  function flashWin(root, outcome) {
    const flash = root.querySelector("[data-slot-win-flash]");
    if (!flash) return;
    flash.textContent = outcome.win ? `+${outcome.win}` : "0";
    flash.classList.toggle("is-jackpot", Boolean(outcome.jackpotWin));
    flash.classList.add("is-showing");
    global.clearTimeout(flash._hideTimer);
    flash._hideTimer = global.setTimeout(() => {
      flash.classList.remove("is-showing", "is-jackpot");
    }, outcome.jackpotWin ? 2600 : 1900);
  }

  function flashOutcomeClass(root, outcome) {
    root.classList.toggle("is-winning", Boolean(outcome.win));
    root.classList.toggle("is-jackpot", Boolean(outcome.jackpotWin));
    global.clearTimeout(root._outcomeClassTimer);
    root._outcomeClassTimer = global.setTimeout(() => {
      root.classList.remove("is-winning", "is-jackpot");
    }, outcome.jackpotWin ? 2800 : 1500);
  }

  function recordOutcome(outcome, finalGrid) {
    const current = ensureState();
    const rowPreview = gridRows(finalGrid)[1].map((key) => symbolByKey(key).icon).join(" ");
    const entry = outcome.win ? `${rowPreview} +${outcome.win}` : `${rowPreview} miss`;
    current.recentOutcomes = [...(current.recentOutcomes || []).filter(Boolean), entry].slice(-6);
  }

  function blessCabinet(root, ctx) {
    const current = ensureState();
    if (current.spinning || current.seeds < 3) return;
    current.seeds -= 3;
    current.bonusSpins = Math.min(99, current.bonusSpins + 1);
    current.jackpot = Math.min(9999, current.jackpot + 3);
    current.lastMessage = "Blessed. Free spin.";
    current.recentOutcomes = [...(current.recentOutcomes || []), "\u2728 blessing +free"].slice(-6);
    persist();
    updateUi(root);
    plantCharm(root, { win: 3 });
    flashWin(root, { win: 3, jackpotWin: false });
    ctx.showWhisper("Reels blessed");
  }

  function queueAuto(root, count, ctx) {
    const current = ensureState();
    current.autoSpinsPending = Math.min(AUTO_MAX, Math.max(current.autoSpinsPending, 0) + count);
    updateUi(root);
    if (!current.spinning) spin(root, ctx);
  }

  function stopAuto(root, ctx) {
    ensureState().autoSpinsPending = 0;
    updateUi(root);
    ctx.showWhisper("Lucky auto stopped");
  }

  function spin(root, ctx) {
    const current = ensureState();
    if (current.spinning) return;
    const usingBonusSpin = current.bonusSpins > 0;
    if (!usingBonusSpin && current.seeds < SPIN_COST) {
      current.seeds = 8;
      current.lastMessage = "Emergency seeds +8.";
      persist();
      updateUi(root);
      return;
    }

    clearTimers();
    current.spinning = true;
    if (usingBonusSpin) {
      current.bonusSpins = Math.max(0, current.bonusSpins - 1);
    } else {
      current.seeds -= SPIN_COST;
      current.jackpot = Math.min(9999, current.jackpot + 1);
    }
    current.lastMessage = randomMessage(SPINNING_MESSAGES);
    const finalGrid = randomGrid();
    const outcome = evaluate(finalGrid);
    updateUi(root, finalGrid, { spinning: true, activeLineIds: outcome.activeLineIds, lineEntries: outcome.lineEntries });

    spinTimer = global.setTimeout(() => {
      if (!root.isConnected) {
        clearTimers();
        return;
      }
      spinTimer = null;
      current.spinning = false;
      current.reels = finalGrid;
      current.lastLines = outcome.activeLineIds;
      current.seeds = Math.max(0, Math.min(999, current.seeds + outcome.win));
      current.lastWin = outcome.win;
      current.bonusSpins = Math.min(99, current.bonusSpins + outcome.bonusSpinsAwarded);
      current.spins += 1;
      current.streak = outcome.win ? Math.min(99, current.streak + 1) : 0;
      current.bestWin = Math.max(current.bestWin, outcome.win);
      if (!outcome.win && current.spins > 0 && current.spins % 7 === 0) {
        current.seeds = Math.min(999, current.seeds + 3);
        current.lastMessage = `${outcome.message} Compost +3.`;
      } else {
        current.lastMessage = outcome.message;
      }
      if (outcome.jackpotWin) {
        current.jackpot = STARTING_JACKPOT;
        current.totalJackpots += 1;
      }
      recordOutcome(outcome, finalGrid);
      persist();
      updateUi(root, undefined, { activeLineIds: outcome.activeLineIds, lineEntries: outcome.lineEntries });
      flashOutcomeClass(root, outcome);
      plantCharm(root, outcome);
      burstSeeds(root, outcome);
      flashWin(root, outcome);
      ctx.showWhisper(outcome.jackpotWin ? `Jackpot +${outcome.win}` : outcome.win ? `Lucky +${outcome.win}` : "Lucky Lane");
      if (current.autoSpinsPending > 0 && root.isConnected) {
        current.autoSpinsPending = Math.max(0, current.autoSpinsPending - 1);
        updateUi(root, undefined, { activeLineIds: current.lastLines });
        if (current.autoSpinsPending > 0 || current.bonusSpins > 0) {
          global.setTimeout(() => {
            if (root.isConnected) spin(root, ctx);
          }, 360);
        }
      }
    }, spinDuration() + 520);
  }

  function render(laneElement, feed, ctx) {
    ensureStyles();
    laneElement.classList.add("is-slot-lane");
    const sourcePeek = laneElement.querySelector(".lane-source-peek");
    if (sourcePeek) {
      sourcePeek.textContent = "local";
      sourcePeek.title = "Local toy lane. No network requests. Left and right lanes keep the news moving.";
      sourcePeek.setAttribute("aria-label", sourcePeek.title);
    }
    const track = laneElement.querySelector(".feed-track");
    track.classList.add("slot-track");
    const motion = ctx.motionForLane(laneElement);
    if (motion) {
      motion.isStatic = true;
      motion.virtual = null;
      motion.scrollBottom = 0;
      motion.velocity = 0;
      motion.smoothStep = 0;
    }
    track.replaceChildren(createNode(ctx));
    ctx.applyLaneWarningState(laneElement, { totalSources: 0, successfulSources: 0, failedSources: 0 });
  }

  function handleKey(event, ctx) {
    if (ctx.selectedSetId() !== "lucky-lane") return false;
    const root = document.querySelector(".slot-machine");
    if (!root) return false;
    const key = event.key.toLowerCase();
    if (key === "s") {
      const button = root.querySelector("[data-slot-spin]");
      if (button instanceof HTMLButtonElement && !button.disabled) {
        event.preventDefault();
        button.click();
        return true;
      }
    }
    if (key === "a") {
      const button = root.querySelector(`[data-slot-auto-count="${AUTO_BATCH}"]`);
      if (button instanceof HTMLButtonElement && !button.disabled) {
        event.preventDefault();
        button.click();
        return true;
      }
    }
    if (key === "x") {
      const button = root.querySelector("[data-slot-stop]");
      if (button instanceof HTMLButtonElement && !button.disabled) {
        event.preventDefault();
        button.click();
        return true;
      }
    }
    return false;
  }

  registry.registerModule({
    id: "lucky-lane",
    createFeedSet,
    render,
    handleKey,
    destroy: clearTimers
  });
}