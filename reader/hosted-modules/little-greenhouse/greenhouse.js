
    (() => {
      const STORAGE_KEY = "littleGreenhouse.state.v1";
      const JOURNAL_KEY = "littleGreenhouse.journal.v1";
      const SLOT_COUNT = 12;
      const DAY_MS = 24 * 60 * 60 * 1000;

      const species = [
        { id: "monstera", label: "Windowleaf", accent: "#65c783", accent2: "#a9e8a9", flower: "#f0c46b" },
        { id: "fern", label: "Soft Fern", accent: "#4db47b", accent2: "#95e3a4", flower: "#8bd5ce" },
        { id: "clover", label: "Pocket Clover", accent: "#58b96f", accent2: "#b9ed93", flower: "#f0c46b" },
        { id: "cactus", label: "Patient Cactus", accent: "#6abb8f", accent2: "#b8d985", flower: "#f08b8b" },
        { id: "tulip", label: "Lamp Tulip", accent: "#5dae75", accent2: "#bde8a4", flower: "#f08b8b" },
        { id: "night", label: "Night Mint", accent: "#72c6bd", accent2: "#b898ff", flower: "#b898ff" }
      ];

      const notes = [
        "The quiet version also counts.",
        "Tiny care is still care.",
        "A plant does not apologize for growing slowly.",
        "Let the glass hold some warmth for you.",
        "Small rooms can still be worlds.",
        "Nothing here is measuring your worth.",
        "A leaf is a very patient flag.",
        "The garden is allowed to be unfinished.",
        "You can leave and come back. It will remember.",
        "A little green thing is rooting for you."
      ];

      const emptyLines = [
        "a small pot is waiting",
        "click to put a seed here",
        "room for one more tiny life",
        "the shelf has space",
        "a quiet corner"
      ];

      const garden = document.getElementById("garden");
      const toast = document.getElementById("toast");
      const journal = document.getElementById("journal");
      const clock = document.getElementById("clock");
      const date = document.getElementById("date");
      const moodNote = document.getElementById("moodNote");
      const statPlants = document.getElementById("statPlants");
      const statBlooms = document.getElementById("statBlooms");
      const statDew = document.getElementById("statDew");
      const statVisits = document.getElementById("statVisits");

      let state = loadState();
      let toastTimer = 0;

      function loadState() {
        try {
          const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
          const slots = Array.isArray(parsed.slots) ? parsed.slots.slice(0, SLOT_COUNT) : [];
          while (slots.length < SLOT_COUNT) slots.push(null);
          const visits = Number(parsed.visits || 0) + 1;
          const loaded = {
            slots,
            visits,
            dew: Number(parsed.dew || 0),
            lastVisit: Date.now()
          };
          saveState(loaded);
          return loaded;
        } catch {
          return {
            slots: Array.from({ length: SLOT_COUNT }, () => null),
            visits: 1,
            dew: 0,
            lastVisit: Date.now()
          };
        }
      }

      function saveState(next = state) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Local storage can be unavailable in strict private modes. The toy still runs.
        }
      }

      function hash(value) {
        return [...String(value)].reduce((acc, char) => ((acc << 5) - acc + char.charCodeAt(0)) | 0, 0);
      }

      function pick(list, seed) {
        return list[Math.abs(hash(seed)) % list.length];
      }

      function newPlant(index) {
        const chosen = species[(index + state.visits + Math.floor(Math.random() * species.length)) % species.length];
        const now = Date.now();
        return {
          id: `${chosen.id}-${now}-${index}`,
          kind: chosen.id,
          name: chosen.label,
          plantedAt: now,
          wateredAt: now,
          water: 74 + Math.floor(Math.random() * 22),
          sparkle: Math.floor(Math.random() * 1000)
        };
      }

      function plantAgeDays(plant, now = Date.now()) {
        return Math.max(0, (now - Number(plant.plantedAt || now)) / DAY_MS);
      }

      function waterLevel(plant, now = Date.now()) {
        const hours = Math.max(0, (now - Number(plant.wateredAt || now)) / 3600000);
        const base = Number(plant.water || 55);
        return Math.max(0, Math.min(100, base - hours * 2.8));
      }

      function stageFor(plant) {
        const water = waterLevel(plant);
        const age = plantAgeDays(plant);
        const bonus = water > 72 ? 1 : water > 36 ? 0.5 : 0;
        return Math.max(0, Math.min(4, Math.floor(age * 1.4 + bonus + 1)));
      }

      function speciesFor(kind) {
        return species.find((item) => item.id === kind) || species[0];
      }

      function messageFor(plant) {
        const water = waterLevel(plant);
        const stage = stageFor(plant);
        if (water < 18) return "thirsty, but not dramatic about it";
        if (stage >= 4) return "quietly becoming a whole little situation";
        if (stage >= 3) return "leafing out with unreasonable confidence";
        if (stage >= 2) return "getting the hang of existing";
        return "just beginning, which is plenty";
      }

      function render() {
        const now = Date.now();
        garden.innerHTML = "";
        state.slots.forEach((plant, index) => {
          const card = document.createElement("button");
          card.type = "button";
          card.className = `pot-card${plant ? "" : " empty"}`;
          card.setAttribute("aria-label", plant ? `Water ${plant.name}` : "Plant a seed");
          card.addEventListener("click", () => handlePotClick(index));

          if (!plant) {
            card.innerHTML = `<div class="empty-copy"><strong>Empty pot</strong>${pick(emptyLines, index + state.visits)}</div>`;
            garden.appendChild(card);
            return;
          }

          const type = speciesFor(plant.kind);
          const stage = stageFor(plant, now);
          const water = Math.round(waterLevel(plant, now));
          const growth = 0.62 + stage * 0.11;
          card.style.setProperty("--accent", type.accent);
          card.style.setProperty("--accent-2", type.accent2);
          card.style.setProperty("--flower", type.flower);
          card.style.setProperty("--water", `${water}%`);
          card.innerHTML = `
            <div class="plant-stage">
              <div class="sunbeam"></div>
              <div class="plant" data-kind="${type.id}" data-stage="${stage}" style="--growth:${growth.toFixed(2)}">
                <div class="stem"></div>
                <div class="leaf left"></div>
                <div class="leaf right"></div>
                <div class="leaf low-left"></div>
                <div class="leaf low-right"></div>
                <div class="bloom"></div>
              </div>
              <div class="pot"></div>
            </div>
            <div class="card-copy">
              <div class="card-topline"><span>${type.id}</span><span>${water}% dew</span></div>
              <h3 class="plant-name">${escapeHtml(plant.name)}</h3>
              <p class="plant-message">${messageFor(plant)}</p>
              <div class="meter" aria-hidden="true"><span></span></div>
            </div>
          `;
          garden.appendChild(card);
        });

        const planted = state.slots.filter(Boolean);
        const blooms = planted.filter((plant) => stageFor(plant, now) >= 3).length;
        statPlants.textContent = planted.length;
        statBlooms.textContent = blooms;
        statDew.textContent = Math.round(planted.reduce((sum, plant) => sum + waterLevel(plant, now), 0));
        statVisits.textContent = state.visits;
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

      function handlePotClick(index) {
        if (!state.slots[index]) {
          state.slots[index] = newPlant(index);
          showToast("A seed moved in.");
        } else {
          waterPlant(index);
        }
        saveState();
        render();
      }

      function waterPlant(index) {
        const plant = state.slots[index];
        if (!plant) return;
        plant.wateredAt = Date.now();
        plant.water = Math.min(100, waterLevel(plant) + 30);
        state.dew += 1;
        showToast(`${plant.name} got a little rain.`);
      }

      function plantFirstEmpty() {
        const index = state.slots.findIndex((slot) => !slot);
        const target = index >= 0 ? index : Math.floor(Math.random() * SLOT_COUNT);
        state.slots[target] = newPlant(target);
        saveState();
        render();
        showToast(index >= 0 ? "A new pot is awake." : "A plant was gently replaced.");
      }

      function waterAll() {
        let count = 0;
        state.slots.forEach((plant, index) => {
          if (!plant) return;
          waterPlant(index);
          count += 1;
        });
        saveState();
        render();
        showToast(count ? `Watered ${count} plants.` : "No plants yet. Plant one first.");
      }

      function mistRoom() {
        state.dew += 5;
        spawnDrifters(18);
        showToast("The glass fogged up in a friendly way.");
        saveState();
        render();
      }

      function clearGarden() {
        if (!confirm("Clear this little greenhouse?")) return;
        state.slots = Array.from({ length: SLOT_COUNT }, () => null);
        state.dew = 0;
        saveState();
        render();
        showToast("The shelves are clean and waiting.");
      }

      function exportGarden() {
        const payload = {
          app: "Little Greenhouse",
          exportedAt: new Date().toISOString(),
          state,
          note: journal.value
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = "little-greenhouse-backup.json";
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(link.href);
        showToast("Garden backup made.");
      }

      function showToast(text) {
        toast.textContent = text;
        toast.classList.add("show");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove("show"), 1900);
      }

      function spawnDrifters(count = 12) {
        for (let index = 0; index < count; index += 1) {
          const dot = document.createElement("span");
          dot.className = "drifter";
          dot.style.setProperty("--x", `${Math.random() * 100}vw`);
          dot.style.setProperty("--duration", `${9 + Math.random() * 12}s`);
          dot.style.setProperty("--delay", `${Math.random() * -8}s`);
          dot.style.background = pick(["#f0c46b", "#8bd5ce", "#75c986", "#fff7e8"], index + Date.now());
          document.body.appendChild(dot);
          setTimeout(() => dot.remove(), 21000);
        }
      }

      function updateClock() {
        const now = new Date();
        clock.textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
        date.textContent = now.toLocaleDateString([], {
          weekday: "long",
          month: "long",
          day: "numeric"
        });
        const noteIndex = Math.floor(now.getMinutes() / 6) % notes.length;
        moodNote.textContent = notes[noteIndex];
      }

      function loadJournal() {
        try {
          journal.value = localStorage.getItem(JOURNAL_KEY) || "";
        } catch {
          journal.value = "";
        }
        journal.addEventListener("input", () => {
          try {
            localStorage.setItem(JOURNAL_KEY, journal.value);
          } catch {
            // Storage is optional.
          }
        });
      }

      function toggleScreensaver() {
        document.body.classList.toggle("screensaver");
        showToast(document.body.classList.contains("screensaver") ? "Greenhouse is drifting." : "Welcome back.");
      }

      document.getElementById("plantSeed").addEventListener("click", plantFirstEmpty);
      document.getElementById("waterAll").addEventListener("click", waterAll);
      document.getElementById("mistRoom").addEventListener("click", mistRoom);
      document.getElementById("screensaver").addEventListener("click", toggleScreensaver);
      document.getElementById("exportGarden").addEventListener("click", exportGarden);
      document.getElementById("clearGarden").addEventListener("click", clearGarden);
      document.addEventListener("keydown", (event) => {
        if (event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement) return;
        if (event.key.toLowerCase() === "p") plantFirstEmpty();
        if (event.key.toLowerCase() === "w") waterAll();
        if (event.key.toLowerCase() === "m") mistRoom();
        if (event.key.toLowerCase() === "s") toggleScreensaver();
      });

      loadJournal();
      render();
      updateClock();
      spawnDrifters(10);
      let loops=[]; function active(){loops.forEach(clearInterval);loops=[];if(document.hidden)return;updateClock();loops=[setInterval(updateClock,20000),setInterval(render,45000),setInterval(()=>spawnDrifters(3),16000)];} document.addEventListener("visibilitychange",active); active();

      if (state.slots.every((slot) => !slot)) {
        [0, 2, 5].forEach((index) => {
          state.slots[index] = newPlant(index);
          state.slots[index].plantedAt -= (index + 1) * DAY_MS * 0.55;
        });
        saveState();
        render();
      }
    })();
  