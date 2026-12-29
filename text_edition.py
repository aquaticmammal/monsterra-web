"""Generate dry HTML from the same validated edition packet as the main reader.

No data fetching or browser runtime. Pages repeat the editorial lane ordering, not
a second ranking. Each lane is paginated; all published rows remain reachable.
"""
from datetime import datetime, timezone
from html import escape
from posixpath import relpath
from urllib.parse import urlencode

from collect import DATA_DESKS, limit_for, require, safe, sources

PAGE_SIZE = 30


def desk_file(sid, page=1):
    return f'text/{sid}/' + (f'page-{page}/' if page != 1 else '') + 'index.html'


def known_text_paths():
    """Only catalogued desks can produce files; bound page names by packet caps."""
    paths = {'text/index.html', 'text/latest.txt'}
    for spec in DATA_DESKS:
        pages = (limit_for(spec) + PAGE_SIZE - 1) // PAGE_SIZE
        paths.update(desk_file(spec['id'], page) for page in range(1, pages + 1))
    return paths


def directory(path):
    """Directory style links work on Pages and ordinary static HTTP servers."""
    return path.removesuffix('index.html').rstrip('/') or '.'


def local_link(current, target):
    origin = directory(current)
    return relpath(directory(target), origin) + '/'


def anchor(url, label, external=False):
    props = ' rel="noreferrer" referrerpolicy="no-referrer"' if external else ''
    return f'<a href="{escape(url, quote=True)}"{props}>{escape(label)}</a>'


def timestamp(t):
    dt = datetime.fromtimestamp(t, timezone.utc)
    return f'<time datetime="{dt.isoformat(timespec="seconds")}">{dt:%Y-%m-%d %H:%M} UTC</time>'


def document(title, body):
    # No stylesheet, scripts, icons, resources, forms, or inline runtime.
    # This early CSP also constrains the general site's broader header policy.
    return ('<!doctype html>\n<html lang="en"><head><meta charset="utf-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
            '<meta name="referrer" content="no-referrer">\n'
            '<meta http-equiv="x-dns-prefetch-control" content="off">\n'
            '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; base-uri \'none\'; form-action \'none\'">\n'
            f'<title>{escape(title)}</title></head>\n<body>\n<main>\n'
            + '\n'.join(body) + '\n</main>\n</body></html>\n')


def status(info, manifest, detailed=False):
    doc_checked = info['checked']
    if not doc_checked:
        return 'Unavailable: no verified edition for this desk.'
    freshness = info.get('freshness')
    if freshness == 'retained' or doc_checked < manifest['checked']:
        label = 'Retained from an earlier check'
    elif freshness == 'mixed':
        label = 'Mixed coverage'
    elif info['state'] == 'delayed':
        label = 'Delayed / partial coverage'
    else:
        label = 'Verified edition'
    if info['state'] == 'delayed' and label != 'Delayed / partial coverage':
        label += ' (delayed)'
    result = f'{label}; desk checked {timestamp(doc_checked)}.'
    if detailed and 'freshSourceCount' in info:
        result += (f' Sources represented: {info["freshSourceCount"]} fresh, '
                   f'{info["carriedSourceCount"]} carried from earlier checks.')
        missing = info.get('missingSources', [])
        if missing:
            # Keep large failed-source names from drowning the headline list.
            result += f' {len(missing)} configured sources failed and are unrepresented.'
    return result


def scope(manifest):
    kind = 'Dated archive (not live)' if manifest.get('archive') else 'Published edition'
    return f'{kind}; directory checked {timestamp(manifest["checked"])}.'


def navigation(current, info=None, page=1, pages=1):
    links = [anchor(local_link(current, 'text/index.html'), 'All text desks'),
             anchor(local_link(current, 'index.html'), 'Full visual reader'),
             *[anchor(local_link(current, f'topics/{name.lower()}/index.html'), name) for name in ('Palestine','Sudan','Cuba')]]
    if info and page > 1:
        links.append(anchor(local_link(current, desk_file(info['id'], page-1)), 'Previous headlines'))
    if info and page < pages:
        links.append(anchor(local_link(current, desk_file(info['id'], page+1)), 'Next headlines'))
    if info:
        links.append(f'Page {page} of {pages}')
    return '<nav aria-label="Reading navigation">' + ' | '.join(links) + '</nav>'


def story(row):
    sid, title, original, published, *_ = row
    publisher = sources[sid]
    require(safe(original, publisher), 'unexpected unsafe original in validated text edition')
    name, site = publisher['name'], publisher['site']
    attribution = anchor(site, name, external=True) if safe(site, publisher) else escape(name)
    actions = [anchor('https://web.archive.org/web/*/' + original, 'Archive', external=True)]
    language = publisher.get('language', 'en')
    if language.lower().split('-')[0] != 'en':
        translate = 'https://translate.google.com/translate?' + urlencode({
            'sl': language, 'tl': 'en', 'u': original,
        })
        actions.append(anchor(translate, 'Translate', external=True))
    return (f'<li>{anchor(original, title, external=True)}<br>\n'
            f'{attribution} | {timestamp(published)} | {" | ".join(actions)}</li>')


def text_dump(manifest, editions):
    # One plain-text download with unique canonical URLs; desk order follows
    # the catalog and the first appearance supplies the title/date.
    rows = {}
    labels = {}
    for info in manifest['desks']:
        data = editions.get(info['id'])
        if not data:
            continue
        labels[info['id']] = info['label']
        for lane in data['lanes']:
            for key in lane:
                row = data['stories'][key]
                item = rows.setdefault(row[2], (row, {}))
                item[1][info['id']] = None
    def clean(value):
        return ' '.join(value.split())
    def plain_time(value):
        return datetime.fromtimestamp(value, timezone.utc).strftime('%Y-%m-%d %H:%M UTC')
    kind = 'Dated archive (not live)' if manifest.get('archive') else 'Published edition'
    lines = ['Monsterra - All text desks', f'{kind}; directory checked {plain_time(manifest["checked"])}.',
             f'{len(rows)} unique original URLs. First published lane appearance supplies each headline.',
             'Desk membership may overlap. Reload to see the currently published edition.', '']
    for row, membership in rows.values():
        sid, headline, url, published, *_ = row
        lines.extend([clean(headline), clean(sources[sid]['name']) + ' | ' + plain_time(published),
                      'Desks: ' + '; '.join(clean(labels[d]) for d in membership), url, ''])
    return '\n'.join(lines)


def text_pages(package):
    """Pure generation step. Call only after validate_package succeeds."""
    manifest = package['manifest']
    editions = package['editions']
    entries = [i for i in manifest['desks'] if i['state'] != 'module']
    pages = {}
    index = 'text/index.html'
    body = [
        '<h1>Monsterra - Text edition</h1>',
        f'<p>{scope(manifest)}</p>',
        '<p>Headlines by desk. Plain HTML, no JavaScript, images or readership counting. '
        'Reload this page to check the currently published edition. '
        'The headline opens the original article; source, Archive and Translate links '
        'also leave Monsterra. External sites have their own privacy practices.</p>',
        '<p>' + anchor(local_link(index, 'index.html'), 'Full visual reader') + ' | ' +
        anchor('latest.txt', 'Download all headlines as plain text') + '</p>',
        '<p>Special coverage: ' + ' | '.join(anchor(local_link(index, f'topics/{name.lower()}/index.html'), name) for name in ('Palestine','Sudan','Cuba')) + '</p>',
    ]
    for group, label in [('news', 'News desks'), ('curiosity', 'Curiosity desks')]:
        body.extend([f'<h2>{label}</h2>', '<ul>'])
        for info in entries:
            if info['group'] != group:
                continue
            data = editions.get(info['id'])
            count = f'{sum(map(len, data["lanes"]))} headline entries. ' if data else ''
            body.append('<li>' + anchor(local_link(index, desk_file(info['id'])), info['label'])
                        + '<br>\n' + count + status(info, manifest) + '</li>')
        body.append('</ul>')
    body.append('<p>Interactive tools and games are available only in the full visual reader.</p>')
    pages[index] = document('Monsterra - Text edition', body)
    pages['text/latest.txt'] = text_dump(manifest, editions)

    for info in entries:
        sid = info['id']
        data = editions.get(sid)
        num = max(1, (max(map(len, data['lanes']), default=0) + PAGE_SIZE - 1) // PAGE_SIZE) if data else 1
        for page in range(1, num + 1):
            current = desk_file(sid, page)
            label = info['label']
            nav = navigation(current, info, page, num)
            body = [
                '<h1>Monsterra - ' + escape(label) + '</h1>',
                nav,
                f'<p>{scope(manifest)}<br>\n{status(info, manifest, detailed=True)}</p>',
            ]
            if not data:
                body.append('<p>No headlines available. Return to the desk index for another edition.</p>')
            else:
                body.append('<p>In the published lane order; up to 30 headlines per lane per page. '
                            'A story may appear in more than one lane. Headline dates are publication dates.</p>')
                start = (page-1)*PAGE_SIZE
                for lane, keys in zip(info['lanes'], data['lanes']):
                    stop = min(start+PAGE_SIZE, len(keys))
                    body.append('<section><h2>' + escape(lane['lane']) + '</h2>')
                    if start >= len(keys):
                        msg = 'No verified headlines in this lane.' if not keys else 'No further headlines in this lane.'
                        body.append(f'<p>{msg}</p>')
                    else:
                        body.append(f'<p>Headlines {start+1}-{stop} of {len(keys)}.</p>\n<ol start="{start+1}">')
                        body.extend(story(data['stories'][key]) for key in keys[start:stop])
                        body.append('</ol>')
                    body.append('</section>')
            body.append(nav)
            title = f'Monsterra - {label}' + (f' - Page {page}' if page > 1 else '')
            pages[current] = document(title, body)
    require(pages.keys() <= known_text_paths(), 'generated text page outside catalog bounds')
    return pages
