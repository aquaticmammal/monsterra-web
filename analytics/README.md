# Monsterra 1.3 — readership candidate (isolated, disabled)
This package is intentionally not wired into a Cloudflare deployment. It adds
a small counter and optional private dashboard, not a general-purpose tracker.
The site’s ordinary build prints a disabled meta flag. The reader is inert
until an explicitly authorized, non-fixture deployment enables the flag and
the Stealth privacy contract exists. The dashboard and Functions source sit
under analytics/deployment, outside the normal static build and root functions
directory. No live resources or credentials have been created.

## Before enabling (owner approval, separate from ordinary software publish)
- Review whether automatic anonymous aggregate counting as configured is
  appropriate for the intended audience and applicable privacy requirements.
  Never require a reader to click a permission/consent prompt to see news.
  If a particular metric needs consent, leave that metric uncollected.
- Use a dedicated D1 database and authenticate a separate owner-only dashboard
  Worker with Cloudflare Access. Set its expected issuer, application audience
  and owner's email through environment variables (never a repository secret
  or browser settings). Restrict Access to the one owner; verify alternate
  hostnames and previews cannot bypass that check. Enable the dashboard's
  daily retention cron on the separate Worker only after approval.
- Bind the D1 schema and enable the read/collector capability only on the
  intended production hostname. Set MONSTERRA_SITE_ORIGIN to the exact
  approved HTTPS Pages origin. Set MONSTERRA_READERSHIP_ENABLED=yes only
  after synthetic verification and approval. Configure the actual deployment
  route file from analytics/deployment/_routes.json; do not invoke a Function
  for static files. Keep production and synthetic/test databases separate.
- The deployment wrapper needs bundling from the isolated deployment folder
  with Functions and logic.mjs/catalog.mjs together. A correct Wrangler config
  with database binding references is deliberately not fabricated here.
  No changes to the existing Actions workflow are needed for tonight's test:
  coordinate the new deployment path and preview/production bindings before
  changing it. Preserve the two-hour refresh cadence.
- Keep Workers invocation logging, tracing and request logging off. Never log
  request bodies, headers, IP addresses, referrers, errors with request context,
  or Access tokens. Confirm Cloudflare account settings and provider metadata
  policies rather than promising infrastructure anonymity.
- Enable MONSTERRA_READERSHIP_ENABLE_BUILD=1 only in the approved real
  production build after all prerequisites. The build itself always disables
  analytics for fixture output. Set the deployment flag off to disable ingestion
  instantly and rebuild without the enable flag to remove client activity.
- The Pages Functions quota is shared with Workers, so preserve fail-open for
  the reader and reserve budget only for anonymous counters. Optional route-level
  rate binding is supported by the handler but not assumed available on Pages.
  The daily reserve is intentionally conservative. A malicious client may still
  flood public endpoints or manufacture counts; this is approximate analytics.
- Do not enable analytics if Stealth starts without zero requests. Use an
  actual network-capture test including reload, bfcache, tabs, retries, all desks,
  opt-out, GPC and DNT in real browsers. Never try to circumvent browser privacy.

## Counting definitions and privacy
One visible participating document arrival is counted at most once by its
JS lifetime. Reloads/new tabs can count separately; no unique or returning
visitors estimate. Clicks count deliberate activation, not publisher reading.
The device buckets are based on coarse pointer/viewport categories, not
physical device identity. The browser family is derived locally, not sent
as a full agent string. Foreground milestones are censored at 1/5/15 minutes,
not exact time and not proof of attention. Cabinet counts mean intentional
game-screen choices; do not call them gameplay starts. Stealth must suspend
all analytics and clear pending client counters. Switching out of Stealth
resumes counting without retrospectively sending activity. The first send
uses a single arrival with the two separate attribution categories, broad
device/browser groups and edge-provided continent. Only independent aggregate
rows are committed; no record ties those categories or events together.
Referring path and full query strings, titles and full story URLs never leave
the client. Per-story ranking is deliberately deferred; publisher totals
provide useful feedback without keeping sparse political reading records.
The fixed catalog maps public source IDs. Unrecognized and ambiguous source
names are dropped, not passed as free text. Update the catalog when sources
or screens change.

A weekly report omits small rows and rounds down to tens. Only completed
weeks are shown for geographic and content data, only completed days for
referral/campaign data, and the sitewide counter rounds down to tens using
a server snapshot per 15-minute slot. The owner cannot drill by person or
combine dimensions. These thresholds count events, not distinct persons:
aggregation is a privacy improvement, not a formal anonymity guarantee.
Current-day total is the same coarse view for both public and private. Up to
90 days of aggregate data are kept in primary storage (week buckets at the
boundary may be a little older). D1 Time Travel retains additional recovery
history on the free plan; account for this in any strict retention requirement.
No raw/hashed IP, cookie for identification, fingerprint, timestamp of an
individual action, session ID or local reading history is stored. The ordinary
reader has local read marks for UX; Stealth is responsible for stopping new
read marks and offering clear controls. Analytics opt-out preference is a
local yes/no flag only. GPC/DNT are checked on the client and server.
Third-party publisher links/images, hosts and network infrastructure have
their own privacy properties, so this is not a complete anonymity guarantee.

## Integration contract
The privacy workstream exposes synchronous MonsterraPrivacy.isStealth()
and emits monsterra:stealth with detail.enabled on changes. A missing or
failing privacy contract disables all analytics. The reader workstream may
call MonsterraReadership.deskSelected(id) on deliberate changed desk choices.
The delegated click listener records only trusted visible interactions,
never renders or auto-scrolling. Separate CSS and JS avoid changing motion code.
The public counter opens its own explanatory preferences dialog on deliberate
click; no automatic popup or prompt.

## Local-only validation
node --test analytics/tests/*.test.mjs
No network resource is created. The test suite uses in-memory SQLite and
synthetic browser/request metadata. Deploy configuration and remote authentication
are separate launch gates, not claimed as tested.

Primary references:
https://developers.cloudflare.com/pages/functions/pricing/
https://developers.cloudflare.com/pages/functions/routing/
https://developers.cloudflare.com/d1/platform/pricing/
https://developers.cloudflare.com/d1/platform/limits/
https://developers.cloudflare.com/workers/observability/logs/workers-logs/
https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/
