# Monsterra

[A living newspaper in three columns](https://monsterra-news.pages.dev/). Swipe between lanes on a narrow screen, hover to slow a column, or use Space to pause. Open any headline to read the original reporting. The checked time belongs to the edition. Each story has its own publication date.

This edition covers West Asia, Palestine and international context. Publishers supply the headlines and photos. The reader loads photos directly from selected publisher image hosts with no referrer. Use Images to switch to the botanical backgrounds. No publisher photos or article bodies are stored in this repository. Opening a publisher link takes you to their site.

## Run locally

Use Python 3.11 or newer and curl. No accounts required for local use.

    python tests.py
    python collect.py
    python build.py
    python -m http.server 8080 --bind 127.0.0.1 --directory dist

Open http://127.0.0.1:8080/ in a browser. The optional check.cjs smoke test uses Playwright and installed Chrome. The local test deliberately takes the edition endpoint offline to verify recovery.

## Edition publishing

Each run gathers direct feeds once for all readers. Old items expire after seven days. Failed sources can keep eligible stories for up to 24 hours from the last successful check. Insufficient coverage stops the update, leaving the last good publication in place.

The workflow runs checks on main and every four hours. Deployments require Cloudflare Pages credentials in Actions secrets named CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN. Use the manual publish option first. Set the Actions variable AUTOPUBLISH to yes to allow scheduled deployments. Forks should set their own production URL and project name before enabling the workflow.
