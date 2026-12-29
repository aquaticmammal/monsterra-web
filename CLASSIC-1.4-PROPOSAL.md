# Personal / Original 1.4 — release integration

The exact original 586-file workshop archive is pinned by SHA-256 and deployed
at /classic-archive/ as a dated fallback. It uses the collected edition
checked 2026-12-29 12:28:23 UTC (the same snapshot reviewed by the owner).
The original visual source is commit d1fbd7791b08a3c0a26d940c2ed20588030df039.

Every normal checked build creates /classic/ from that preserved archive and
the exact validated current edition directory, without another collection.
Classic uses the original visual JavaScript, CSS, markup and artwork; the
only generated HTML changes are production metadata/title and the publisher
image allowlist. The original edition parser is unchanged apart from its
generated publisher registry. The release metadata records source 1.4 and
the real newer checked edition timestamp. Text, Light, Offline and region
companion data stay current. Both Classic routes keep readership disabled;
the existing main reader's approved aggregate tracking remains unchanged.

If compatibility validation fails, the build aborts. No partial deploy can
replace the previous checked site. The original archive survives all builds.
The current reader links both routes from Reading room, and the Skins panel
links directly to the full Classic reader. Classic About links to the main
reader and archive; the original archive itself is byte-for-byte unchanged.

Normal GitHub Actions collection includes the verified edition and public
byline/excerpt metadata sidecars from the same collection in the deploy
artifact. Preview files and screenshot photo fixtures are not deployable
assets. The 25 desks, eight modules, schedule, privacy, and guards are retained.

Owner-approved release 1.5:
1. Apply the exact binary-safe release patch on the clean d1fbd779 base.
2. Push a validation branch and ensure its check succeeds. Merge/fast-forward
   main only with a verified lease; then use the existing manual workflow
   dispatch with publish=true to collect and deploy a checked edition.
3. Verify root /release.json reports stable 1.5 and current checked timestamp.
   Verify /classic/release.json reports 1.4 and the same timestamp;
   /classic-archive/release.json must remain dated and /classic-archive/
   remain unchanged. Check the actual root reader, Classic, and access routes.
4. Record the confirmed stable 1.5 commit only once live verification is done.
Rollback: retain d1fbd779 and the prior known-good Cloudflare Pages deployment.
A release rollback should return source and site to the same previous version;
do not disable the existing automatic updater or analytics infrastructure.
