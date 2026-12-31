# Monsterra

[A living newspaper in three columns](https://monsterra-news.pages.dev/). Swipe between lanes on a narrow screen, hover to slow a column, or use Space to pause. Open any headline to read the original reporting. The checked time belongs to the edition. Each story has its own publication date.

The reader opens on World; the Screen menu contains 25 news desks and eight tools and games. Publishers supply the headlines and photos. The reader loads photos directly from selected publisher image hosts with no referrer. Use Images to enter Stealth and stop loading publisher pictures. No publisher photos or article bodies are stored in this repository; Image River’s separate dated visual archive includes credited public-domain NASA/NOAA photographs. Opening a publisher link takes you to their site.

## 1.4 local preview

Open **Review Monsterra.cmd** alongside a checked dist directory on Windows, or run `python review_server.py --open`. The server binds only to loopback. A local build uses a snapshot, not a collector. Current publisher photos can still load on the wall. Light and Offline stay first-party until you explicitly leave the reader or request a publisher photo.

- **Hide** retains quick desk navigation and a pause button. **Show** restores the full toolbar. On small screens **•••** contains secondary tools. Rich off selects Smooth. The keyboard R command rechecks the published files, with no request to collect publishers.
- **Sources** opens the current lane with a search of publisher names and titles. Entire desk includes the deeper packet. Closing restores the pause state. Source Health shows desk dates and known coverage.
- **Light** at `/light/` uses ordinary HTML links, eight entries per lane per page. It never initializes games, readership or autoscroll. Publisher photos require confirmation, since the transfer is unknown. Its separate Image River album serves only the 14 approved thumbnails, each with a known size.
- **Offline** at `/offline/` loads a small catalog. Three presets and an advanced picker use verified same-origin packets. Prepared file size differs from input bytes. A browser can retain one opt-in headline copy. Storage is evictable, and it does not include photos. Open a downloaded file for real offline use. An archive lookup is a search for captures, not a claim that one exists.
- This is a **preview**. The existing production release check blocks preview deployment. Preserve the release ledger and review schedule and permissions before any future promotion.

### Local checks

Run `python tests_night.py`, `python tests.py`, `python -m unittest discover -s tests -p test_release_version.py` and `node --test analytics/tests/collector.test.mjs`. After a checked build, run `python tests/verify_packets.py`. With Playwright and desktop Chrome installed, run `node tests/night-browser.cjs` and `node tests/touch.cjs`. Run `node tests/cross-browser.cjs` and `node tests/reader-smoke.cjs` each with and without `--firefox`. Firefox uses its own headless BiDi driver. Browser evidence is written outside dist. The paint probe is diagnostic only. Its temporary CSS changes disappear with the test browser.

## Plain HTML text edition

Each build also creates a text-only reader at `/text/`, with every published news desk,
original headlines in their lane order (30 per lane per page), publisher links and
publication times in UTC. It needs no JavaScript, CSS, images, cookies or analytics.
It is generated from the same validated data as the visual reader on each publication;
reload to see the current published edition. Archive and Translate links go to external sites.

## Software version

The reader software release is **1.3**. A news refresh does not increment it.
See [software releases and local rollback](RELEASES.md) for the current
preview, or open `about.html` in a versioned build for its release and its
separate news collection time.

## Run locally

Use Python 3.11 or newer and curl. No accounts required for local use.

    python tests.py
    python collect.py
    python build.py
    python -m http.server 8080 --bind 127.0.0.1 --directory dist

Open http://127.0.0.1:8080/ in a browser. The optional check.cjs smoke test uses Playwright and installed Chrome. The local test deliberately takes the edition endpoint offline to verify recovery.

## Edition publishing

Each run gathers direct feeds once for all readers. Old items expire after seven days. Failed sources can keep eligible stories for up to 24 hours from the last successful check. World and the main desk retain their last good edition if coverage falls short. Other desks can resume partial updates after six hours if two lanes still have coverage. Palestine Only can move relevant Mondoweiss reports into an otherwise quiet Solidarity lane. This does not extend expiry dates.

The existing workflow checks main and preview branches; the production scheduler checks at minutes 17 and 47 UTC, targeting roughly two-hour collection. Both ticks and an optional manual `recovery` dispatch share the same publication lock and check the live directory before collecting. Recovery always respects AUTOPUBLISH and the 100-minute minimum age. After deployment the workflow compares the public directory and primary desk hashes against the actual build, retrying during propagation. Scheduled collections skip publication when coverage and content match until a four-hour heartbeat. Manual releases bypass this gate. GitHub scheduling is best effort. Deployments require Cloudflare Pages credentials in Actions secrets named CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN. Use the manual publish option first. Set the Actions variable AUTOPUBLISH to yes to allow scheduled deployments. Forks should set their own production URL and project name before enabling the workflow.

## Arcade and readership
The five approved hosted games use an immutable manifest of deployed HTML, scripts, fonts and source credits. No original input archive, QA capture or edition fixture is published. Other games link to itch.io. The archive and games are loaded on choice, not at newspaper startup.

Aggregate readership stays off unless the approved real-production switch is enabled. The separate owner dashboard is not part of the public reader.
