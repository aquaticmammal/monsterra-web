export default function registerEpiphyteArcade(global) {
  const registry = global.MONSTERRA;
  if (!registry) return;

  const MODULE_ID = "epiphyte-arcade";
  const STYLE_ID = "epiphyte-arcade-styles";
  const SCRIPT_BASE = new URL(".",import.meta.url).href;
  const laneCleanups = new WeakMap();
  const activeCleanups = new Set();

  const glyphs = [
    { key: "sprout", icon: "\u{1F331}", label: "Sprout" },
    { key: "fern", icon: "\u{1F33F}", label: "Fern" },
    { key: "clover", icon: "\u{1F340}", label: "Clover" },
    { key: "sun", icon: "\u{1F33B}", label: "Sun" },
    { key: "wave", icon: "\u{1F30A}", label: "Wave" },
    { key: "moon", icon: "\u{1F319}", label: "Moon" },
    { key: "mushroom", icon: "\u{1F344}", label: "Mushroom" },
    { key: "spark", icon: "\u2728", label: "Spark" }
  ];

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const link = document.createElement("link");
    link.id = STYLE_ID;
    link.rel = "stylesheet";
    link.href = `${SCRIPT_BASE}epiphytes.css`;
    link.setAttribute("data-monsterra-module", MODULE_ID);
    document.head.appendChild(link);
  }

  function createFeedSet() {
    return {
      id: "epiphyte-arcade",
      label: "Epiphyte Arcade",
      group: "curiosity",
      feeds: [
        {
          lane: "Moss Match",
          accent: "#75c986",
          sources: [],
          url: "Local epiphyte module. No network requests.",
          site: "",
          moduleId: MODULE_ID,
          epiphyteGame: "match"
        },
        {
          lane: "Seed Rain",
          accent: "#f0c46b",
          sources: [],
          url: "Local epiphyte module. No network requests.",
          site: "",
          moduleId: MODULE_ID,
          epiphyteGame: "rain"
        },
        {
          lane: "Signal Vine",
          accent: "#8bd5ce",
          sources: [],
          url: "Local epiphyte module. No network requests.",
          site: "",
          moduleId: MODULE_ID,
          epiphyteGame: "signal"
        }
      ]
    };
  }

  function render(laneElement, feed, ctx) {
    ensureStyles();
    cleanupLane(laneElement);

    const track = laneElement.querySelector(".feed-track");
    const sourcePeek = laneElement.querySelector(".lane-source-peek");
    const motion = ctx.motionForLane?.(laneElement);

    laneElement.classList.add("epiphyte-lane");
    if (sourcePeek) {
      sourcePeek.textContent = "local";
      sourcePeek.title = "Local plug-in game. No feeds, no network, no timers until this screen is visible.";
      sourcePeek.setAttribute("aria-label", sourcePeek.title);
    }
    if (motion) {
      motion.isStatic = true;
      motion.virtual = null;
      motion.velocity = 0;
      motion.smoothStep = 0;
    }
    ctx.applyLaneWarningState?.(laneElement, { totalSources: 0, successfulSources: 0, failedSources: 0 });

    const root = document.createElement("section");
    root.className = `epiphyte-card epiphyte-${feed.epiphyteGame}`;
    root.innerHTML = shellMarkup(feed);
    track.replaceChildren(root);

    const cleanup = gameRenderer(feed.epiphyteGame)(root, ctx);
    if (typeof cleanup === "function") {
      laneCleanups.set(laneElement, cleanup);
      activeCleanups.add(cleanup);
    }
  }

  function shellMarkup(feed) {
    return `
      <div class="epiphyte-top">
        <p class="epiphyte-kicker">side piece / local only</p>
        <h3>${escapeHtml(feed.lane)}</h3>
        <p>${descriptionFor(feed.epiphyteGame)}</p>
      </div>
      <div class="epiphyte-stage" data-epiphyte-stage></div>
      <div class="epiphyte-status" data-epiphyte-status>Ready.</div>
    `;
  }

  function descriptionFor(kind) {
    if (kind === "match") return "Flip the little moss tiles. Match pairs with the least fuss.";
    if (kind === "rain") return "Catch falling seeds before they disappear into the mulch.";
    return "Repeat the glowing plant signal. A pocket Simon-says vine.";
  }

  function gameRenderer(kind) {
    if (kind === "match") return renderMatchGame;
    if (kind === "rain") return renderSeedRainGame;
    return renderSignalGame;
  }

  function renderMatchGame(root, ctx) {
    const stage = root.querySelector("[data-epiphyte-stage]");
    const status = root.querySelector("[data-epiphyte-status]");
    let deck = shuffle([...glyphs.slice(0, 6), ...glyphs.slice(0, 6)].map((item, index) => ({ ...item, id: `${item.key}-${index}` })));
    let open = [];
    let matched = new Set();
    let moves = 0;
    let locked = false;

    function draw() {
      stage.innerHTML = `
        <div class="moss-board">
          ${deck.map((card, index) => `
            <button class="moss-tile ${open.includes(index) || matched.has(card.key) ? "is-open" : ""}" data-index="${index}" aria-label="${card.label}">
              <span>${open.includes(index) || matched.has(card.key) ? card.icon : "\u2739"}</span>
            </button>
          `).join("")}
        </div>
        <div class="epiphyte-actions">
          <button data-reset-match>New moss</button>
        </div>
      `;
      status.textContent = `${moves} moves / ${matched.size} of 6 pairs`;
    }

    function reset() {
      deck = shuffle(deck);
      open = [];
      matched = new Set();
      moves = 0;
      locked = false;
      draw();
      ctx.showWhisper?.("Moss shuffled");
    }

    stage.addEventListener("click", (event) => {
      const resetButton = event.target.closest("[data-reset-match]");
      if (resetButton) {
        reset();
        return;
      }
      const tile = event.target.closest(".moss-tile");
      if (!tile || locked) return;
      const index = Number(tile.dataset.index);
      const card = deck[index];
      if (!card || open.includes(index) || matched.has(card.key)) return;
      open.push(index);
      if (open.length === 2) {
        moves += 1;
        const [a, b] = open;
        if (deck[a].key === deck[b].key) {
          matched.add(deck[a].key);
          open = [];
          if (matched.size === 6) ctx.showWhisper?.(`Moss cleared in ${moves}`);
        } else {
          locked = true;
          global.setTimeout(() => {
            open = [];
            locked = false;
            draw();
          }, 520);
        }
      }
      draw();
    });

    draw();
  }

  function renderSeedRainGame(root, ctx) {
    const stage = root.querySelector("[data-epiphyte-stage]");
    const status = root.querySelector("[data-epiphyte-status]");
    let score = 0;
    let misses = 0;
    let combo = 0;
    let running = false;
    let spawnTimer = 0;
    const seedTimers = new Set();

    stage.innerHTML = `
      <div class="rain-field" data-rain-field>
        <div class="rain-cloud">cloud union local 404</div>
      </div>
      <div class="epiphyte-actions">
        <button data-rain-start>Start</button>
        <button data-rain-stop>Pause</button>
        <button data-rain-reset>Reset</button>
      </div>
    `;
    const field = stage.querySelector("[data-rain-field]");

    function update() {
      status.textContent = `Seeds ${score} / missed ${misses} / combo ${combo}`;
    }

    function spawnSeed() {
      if (!running) return;
      const seed = document.createElement("button");
      seed.type = "button";
      seed.className = "falling-seed";
      seed.textContent = pick(glyphs).icon;
      seed.style.left = `${8 + Math.random() * 80}%`;
      seed.style.animationDuration = `${2.3 + Math.random() * 1.7}s`;
      field.appendChild(seed);

      const timeout = global.setTimeout(() => {
        seedTimers.delete(timeout); if (!seed.isConnected) return;
        seed.remove();
        misses += 1;
        combo = 0;
        update();
      }, 4200);
      seedTimers.add(timeout);

      seed.addEventListener("click", () => {
        seed.remove();
        global.clearTimeout(timeout);
        seedTimers.delete(timeout);
        combo += 1;
        score += 1 + Math.floor(combo / 5);
        update();
        if (combo && combo % 7 === 0) ctx.showWhisper?.(`Seed combo ${combo}`);
      }, { once: true });
    }

    function start() {
      if (running) return;
      running = true;
      spawnSeed();
      spawnTimer = global.setInterval(spawnSeed, 760);
      ctx.showWhisper?.("Seed rain");
    }

    function stop() {
      running = false;
      global.clearInterval(spawnTimer);
      spawnTimer = 0;
      ctx.showWhisper?.("Rain paused");
    }

    function reset() {
      stop();
      score = 0;
      misses = 0;
      combo = 0;
      field.querySelectorAll(".falling-seed").forEach((seed) => seed.remove());
      seedTimers.forEach((timer) => global.clearTimeout(timer));
      seedTimers.clear();
      update();
    }

    stage.addEventListener("click", (event) => {
      if (event.target.closest("[data-rain-start]")) start();
      if (event.target.closest("[data-rain-stop]")) stop();
      if (event.target.closest("[data-rain-reset]")) reset();
    });

    update();
    return () => {
      stop();
      seedTimers.forEach((timer) => global.clearTimeout(timer));
      seedTimers.clear();
    };
  }

  function renderSignalGame(root, ctx) {
    const stage = root.querySelector("[data-epiphyte-stage]");
    const status = root.querySelector("[data-epiphyte-status]");
    let level = 1;
    let step = 0;
    let sequence = makeSequence(level + 2);
    let showing = false;

    function draw() {
      stage.innerHTML = `
        <div class="signal-board">
          <div class="signal-sequence">
            ${sequence.map((item, index) => `<span class="${index < step ? "is-done" : ""}">${item.icon}</span>`).join("")}
          </div>
          <div class="signal-buttons">
            ${glyphs.slice(0, 5).map((item) => `<button data-signal="${item.key}" aria-label="${item.label}">${item.icon}</button>`).join("")}
          </div>
        </div>
        <div class="epiphyte-actions">
          <button data-show-signal>Show</button>
          <button data-new-signal>New vine</button>
        </div>
      `;
      status.textContent = `Level ${level} / step ${step + 1} of ${sequence.length}`;
    }

    function newRound(nextLevel = level) {
      level = nextLevel;
      step = 0;
      sequence = makeSequence(level + 2);
      draw();
    }

    function showSequence() {
      if (showing) return;
      showing = true;
      const buttons = [...stage.querySelectorAll("[data-signal]")];
      sequence.forEach((item, index) => {
        global.setTimeout(() => {
          const button = buttons.find((entry) => entry.dataset.signal === item.key);
          button?.classList.add("is-lit");
          global.setTimeout(() => button?.classList.remove("is-lit"), 260);
          if (index === sequence.length - 1) showing = false;
        }, index * 330);
      });
    }

    stage.addEventListener("click", (event) => {
      if (event.target.closest("[data-show-signal]")) {
        showSequence();
        return;
      }
      if (event.target.closest("[data-new-signal]")) {
        newRound(1);
        ctx.showWhisper?.("New vine");
        return;
      }
      const button = event.target.closest("[data-signal]");
      if (!button || showing) return;
      const expected = sequence[step];
      if (button.dataset.signal === expected.key) {
        button.classList.add("is-good");
        global.setTimeout(() => button.classList.remove("is-good"), 220);
        step += 1;
        if (step >= sequence.length) {
          ctx.showWhisper?.(`Signal vine ${level + 1}`);
          newRound(level + 1);
        } else {
          draw();
        }
      } else {
        button.classList.add("is-wrong");
        global.setTimeout(() => button.classList.remove("is-wrong"), 260);
        step = 0;
        draw();
        ctx.showWhisper?.("Signal reset");
      }
    });

    draw();
  }

  function makeSequence(length) {
    return Array.from({ length }, (_, index) => glyphs[(index * 3 + Math.floor(Math.random() * glyphs.length)) % 5]);
  }

  function shuffle(items) {
    const copy = items.slice();
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
    }
    return copy;
  }

  function pick(items) {
    return items[Math.floor(Math.random() * items.length)];
  }

  function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[char]));
  }

  function cleanupLane(laneElement) {
    const cleanup = laneCleanups.get(laneElement);
    if (typeof cleanup === "function") {
      cleanup();
      activeCleanups.delete(cleanup);
    }
    laneCleanups.delete(laneElement);
  }

  function destroy() {
    activeCleanups.forEach((cleanup) => {
      if (typeof cleanup === "function") cleanup();
    });
    activeCleanups.clear();
  }

  registry.registerModule({
    id: MODULE_ID,
    createFeedSet,
    render,
    destroy
  });
}