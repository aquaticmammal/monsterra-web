# Monsterra

[A living newspaper in three columns](https://monsterra-news.pages.dev/). Swipe between lanes on a narrow screen, hover to slow a column, or use Space to pause. Open any headline to read the original reporting. The checked time belongs to the edition. Each story has its own publication date.

The reader opens on World; the Screen menu contains 25 news desks and eight tools and games. Publishers supply the headlines and photos. The reader loads photos directly from selected publisher image hosts with no referrer. Use Images to switch to the botanical backgrounds. No publisher photos or article bodies are stored in this repository; Image River’s separate dated visual archive includes credited public-domain NASA/NOAA photographs. Opening a publisher link takes you to their site.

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

Each run gathers direct feeds once for all readers. Old items expire after seven days. Failed sources can keep eligible stories for up to 24 hours from the last successful check. Insufficient coverage stops the update, leaving the last good publication in place.

The existing workflow checks main and preview branches; the preview checks hourly at minute 17 UTC, targeting roughly two-hour collection with recovery after a missed tick. Scheduled collections skip publication when coverage and content match until a four-hour heartbeat. Manual releases bypass this gate. GitHub scheduling is best effort. Deployments require Cloudflare Pages credentials in Actions secrets named CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN. Use the manual publish option first. Set the Actions variable AUTOPUBLISH to yes to allow scheduled deployments. Forks should set their own production URL and project name before enabling the workflow.

## Arcade and readership
The five approved hosted games use an immutable manifest of deployed HTML, scripts, fonts and source credits. No original input archive, QA capture or edition fixture is published. Other games link to itch.io. The archive and games are loaded on choice, not at newspaper startup.

Aggregate readership stays off unless the approved real-production switch is enabled. The separate owner dashboard is not part of the public reader.
