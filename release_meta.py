"""Software release identity. An edition refresh is data, not a code release."""
from datetime import datetime, timezone
from html import escape
import os
from pathlib import Path
import re
import subprocess

# Our display convention omits a zero *patch*: 1.1, 1.1.1, 2.0.
VERSION = re.compile(r'(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(?:\.([1-9][0-9]*))?(?:-preview\.([1-9][0-9]*))?')
COMMIT = re.compile(r'(?:[0-9a-f]{40}|[0-9a-f]{64})')


def version_key(value):
    match = VERSION.fullmatch(value) if isinstance(value, str) and len(value) <= 64 else None
    if not match:
        raise ValueError(f'invalid Monsterra software version: {value!r}')
    major, minor, patch, preview = match.groups()
    return int(major), int(minor), int(patch or 0), preview is None, int(preview or 0)


def source_identity(root):
    # Never attribute an exported source folder to an unrelated enclosing checkout.
    unknown = {'commit': None, 'workingTree': 'unknown'}
    if not (Path(root) / '.git').exists():
        return unknown
    def git(*args):
        return subprocess.run(['git', '--no-optional-locks', '-C', str(root), *args], check=True,
                              capture_output=True, text=True, timeout=5).stdout.strip()
    try:
        head = git('rev-parse', '--verify', 'HEAD')
        if not COMMIT.fullmatch(head):
            return unknown
        dirty = bool(git('status', '--porcelain', '--untracked-files=normal'))
        # The old, deliberately closed .gitignore won't show new release inputs
        # until first staged. Don't mistakenly label such a checkout clean.
        if not dirty:
            git('ls-files', '--error-unmatch', '--', 'build.py', 'release_meta.py', 'releases.json')
    except (OSError, subprocess.SubprocessError):
        return unknown
    return {'commit': head, 'workingTree': 'modified' if dirty else 'clean'}


def metadata(ledger, manifest, source):
    version, baseline, confirmed, notes = (ledger[k] for k in
        ('softwareVersion', 'lastConfirmed', 'confirmedReleases', 'notes'))
    v, b = version_key(version), version_key(baseline)
    if not isinstance(confirmed, dict) or baseline not in confirmed or b > v:
        raise ValueError('invalid confirmed stable baseline')
    for name, commit in confirmed.items():
        if not version_key(name)[3] or not isinstance(commit, str) or not COMMIT.fullmatch(commit):
            raise ValueError('invalid confirmed release')
    if not isinstance(notes, dict) or not {version, *confirmed} <= notes.keys():
        raise ValueError('missing current or confirmed release notes')
    for name, lines in notes.items():
        version_key(name)
        if not isinstance(lines, list) or not lines or not all(isinstance(x, str) and 0 < len(x.strip()) <= 300 for x in lines):
            raise ValueError('invalid release notes for '+name)
    return {'metadataSchema': 1, 'softwareVersion': version, 'channel': 'stable' if v[3] else 'preview',
            'stableBaseline': {'version': baseline, 'sourceCommit': confirmed[baseline]},
            'confirmedReleases': dict(confirmed),
            'source': source, 'notes': notes[version],
            'edition': {'checked': manifest['checked'], 'archive': manifest.get('archive', False)}}


def check_deploy(release, env=None):
    # Matches the existing edition.yml production publishing job. No effect on
    # local builds, test jobs, the schedule, or normal stable edition refreshes.
    env = os.environ if env is None else env
    if (env.get('GITHUB_ACTIONS') == 'true' and env.get('GITHUB_REF') == 'refs/heads/main'
            and env.get('GITHUB_JOB') == 'deploy' and release['channel'] != 'stable'):
        raise ValueError('preview software cannot be published by the production deploy job')


def release_head(release):
    rev = release['source']['commit']
    suffix = '+local' if release['source']['workingTree'] == 'modified' else ''
    return ('<meta name="monsterra-version" content="'+escape(release['softwareVersion'])+'">\n  '
            + ('<meta name="monsterra-revision" content="'+escape(rev+suffix)+'">\n  ' if rev else '')
            + '<link rel="help" href="about.html">\n  '
            + '<link rel="describedby" type="application/json" href="release.json">')


def about(release):
    date = datetime.fromtimestamp(release['edition']['checked'], timezone.utc)
    checked = date.strftime('%Y-%m-%d %H:%M:%S UTC')
    iso = date.isoformat(timespec='seconds')
    base, src = release['stableBaseline'], release['source']
    revision = (f'<code>{escape(src["commit"])}</code>' if src['commit'] else 'Unavailable (source without Git provenance)')
    if src['workingTree'] == 'modified':
        revision += ' plus local changes'
    edition = 'Dated archive: collection checked' if release['edition']['archive'] else 'News collection checked'
    notes = ''.join('<li>'+escape(x)+'</li>' for x in release['notes'])
    return f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>About this reader · Monsterra</title><link rel="icon" href="assets/favicon.svg">
<style>html{{color-scheme:dark;background:#10251c;color:#eff5e9;font:100%/1.55 system-ui,sans-serif}}
body{{max-width:38rem;margin:clamp(1rem,5vw,3rem) auto;padding:0 1rem}}h1{{line-height:1.15}}
dt{{color:#bbdabc;font-weight:650;margin-top:1em}}dd{{margin:0}}code{{overflow-wrap:anywhere}}
a{{color:#b6e9ce;text-underline-offset:.18em}}a:focus-visible{{outline:2px solid currentColor;outline-offset:3px}}</style>
</head><body><main><nav><a href="./">Back to the reader</a></nav><h1>About this reader</h1>
<dl><dt>Software release</dt><dd>Monsterra {escape(release['softwareVersion'])} ({release['channel']})</dd>
<dt>Source revision</dt><dd>{revision}</dd>
<dt>{edition}</dt><dd><time datetime="{iso}">{checked}</time></dd></dl>
<p>This is when the collector checked the desk directory, not when every story changed.
Each desk has its own check time. Refreshing the news does not change the software version.</p>
<h2>Release notes</h2><ul>{notes}</ul>
<p>Recorded stable baseline: {escape(base['version'])} at <code>{escape(base['sourceCommit'][:12])}</code>.</p>
<p><a href="text/">Text-only reader (no JavaScript)</a></p>
<p><a href="release.json">Machine-readable release details</a></p></main></body></html>
'''
