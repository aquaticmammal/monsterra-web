# Monsterra software releases

**1.1 is the owner's name for the second public software upload.** The recorded
baseline is `4d63f2f6064b01b97cdcd317518f180b8573e66a`. It has the full desk
switcher, 25 news desks and eight tools and games. This records the release that
was already online. A Git history of nine public commits is not the release
history, and an earlier upload's exact revision is not inferred here.

The tested Ocean preview **1.2-preview.1** was accepted for release as **1.2** on the original public address.
`releases.json` is the only source of the label. The two-hour collector, manual
news refreshes, commits, workflow runs, deployment retries and Cloudflare
uploads **never increment** it. A rollback does not consume a version number.

## What changed, and when?

Choose **Screen → Source Health → About this reader** (or open **about.html** directly). It shows software version, Git source
revision, and the UTC time the desk directory was checked. A dated fixture is
marked as an archive. The machine equivalent is **release.json**. On the reader
itself, the software label is also available in expanded diagnostics and as a
`monsterra-version` meta tag. The old
`version: 1` in edition JSON is a wire-format version, not the reader release.

Git provenance is obtained locally with no credentials. A clean checkout
identifies the build commit; a modified working tree explicitly says it has
local changes on top of that commit. A source export without Git says unknown
instead of borrowing a CI environment variable or claiming the last public
commit. The baseline is a separately recorded historical anchor, not a live
query to Cloudflare. News can change without a code change; conversely a
successful collection check is not proof that a story or a photograph changed.
Desk timestamps and source checks remain in the checked edition data.

## Bumping without surprises

- **1.1.1**: a backwards-compatible correction to 1.1.
- **1.2**: a new backwards-compatible reader capability or deliberately grouped
  feature release. Drop a zero patch in the display, so 1.2 means 1.2.0.
- **2.0**: a breaking reader/data or user-facing contract change. A changed
  edition schema is coordinated separately and retains its own schema number.
- **1.2-preview.1**, then **1.2-preview.2**: unreleased candidates for 1.2.
  A fixed candidate revision may be rebuilt against newer news.
- A person chooses the release number and writes the note in
  `releases.json`. Don't publish the preview as stable. Once accepted, set
  `softwareVersion` to the stable number and add a note describing only the
  changes that actually passed. Preview builds are refused by the existing
  GitHub Actions main-branch production deploy job; there is no new action,
  scheduled job, token, version service or tagging bot.
- Only **after** the existing process deploys and someone verifies the public
  version and matching source revision should a later bookkeeping commit append
  that version→SHA to `confirmedReleases` and move `lastConfirmed` to it. Never
  delete or reassign an older confirmed version. Keep its `notes` too. The map
  remains downloadable in `release.json` to identify older builds. This avoids a commit
  trying to contain its own not-yet-known SHA. Never assume that a successful
  build or push proves a public release. A preview itself is never treated as a live deployment.
- Keep the release ledger, implementation and tests in the release commit.
  This repository's deliberately closed `.gitignore` means **new** files
  need to be added explicitly; the supplied patch already tracks them. Do
  not loosen the repository allowlist to include generated editions or builds.

## Verify and roll back locally

Run the original offline suite and the independent version tests:

    python -B tests.py
    python -B -m unittest discover -s tests -p test_release_version.py

The version test builds through `build.py --fixture` in a temporary checkout,
compares repeated output, rechecks the same stories two hours later, and verifies the
original 25 edition files, 33-screen catalogue and 27 botanical assets. It does
not fetch feeds. Generation from `build.py` (normal builds) retains every
existing package validation and output boundary.

For the exact old reader at any time, in a clean checkout:

    git worktree add --detach ../Monsterra-1.1 4d63f2f6064b01b97cdcd317518f180b8573e66a

That opens the saved 1.1 software in a **new local directory**, without
resetting the working copy, changing a feed, moving a tag, or deploying. Pair
it with a separately saved edition packet to reproduce a particular news
edition. If this isolated version patch has been adopted as its own commit,
`git revert <version-commit>` reverses the release feature locally without
rewriting history. Rebuild in a clean output directory. Do not push or roll
back production as part of either operation.

## 1.3 release
1.3 keeps the recorded 1.2 rollback source at 3815a1972a50e571c1cf10903d0abd25b113f616. Only the exact approved exported playable game files, not original private input files, are included; Image River adds 14 credited archival photographs. The optional readership activation uses a separate gate and does not change edition timing. Confirmation of 1.3 follows verified production publication, never just a Git push.
