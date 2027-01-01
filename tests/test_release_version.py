"""Offline contract for the product version, distinct from an edition or its schema."""
import contextlib
import copy
import io
from html.parser import HTMLParser
import json
from urllib.parse import urlsplit
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import build
import collect
from text_edition import PAGE_SIZE, desk_file, known_text_paths, text_pages
from release_meta import about, check_deploy, metadata, source_identity, version_key
from topic_pages import known_topic_paths


class ReleaseVersion(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.ledger = json.loads((ROOT / 'releases.json').read_bytes())
        cls.base = {'version':cls.ledger['lastConfirmed'],
                    'sourceCommit':cls.ledger['confirmedReleases'][cls.ledger['lastConfirmed']]}
        cls.unknown = {'commit': None, 'workingTree': 'unknown'}

    def test_history_and_precedence(self):
        v = self.ledger['softwareVersion']
        self.assertGreaterEqual(version_key(v), version_key(self.base['version']))
        versions = ['1.1', '1.1.1', '1.2-preview.1', '1.2-preview.2', '1.2', '1.10', '2.0']
        self.assertEqual(versions, sorted(reversed(versions), key=version_key))
        for x in ('1', '1.01', '1.1.0', '1.1-preview.0', '1.2-DRAFT', '1.2-preview.2\n'):
            with self.subTest(x=x), self.assertRaises(ValueError):
                version_key(x)
        for change in ('missing-notes', 'preview-baseline', 'inconsistent-history', 'garbled-revision'):
            ledger = copy.deepcopy(self.ledger)
            if change=='missing-notes': ledger['notes'].pop(v)
            if change=='preview-baseline': ledger['lastConfirmed']='1.2-preview.1'
            if change=='inconsistent-history': ledger['softwareVersion']='0.9'
            if change=='garbled-revision': ledger['confirmedReleases'][ledger['lastConfirmed']]='yesterday'
            with self.subTest(change=change), self.assertRaises(ValueError):
                metadata(ledger, {'checked': 1}, self.unknown)

    def test_production_gate_does_not_confuse_refresh_with_release(self):
        env = {'GITHUB_ACTIONS':'true', 'GITHUB_REF':'refs/heads/main', 'GITHUB_JOB':'deploy'}
        with self.assertRaisesRegex(ValueError,'preview'):
            check_deploy({'channel':'preview'}, env)
        check_deploy({'channel':'preview'},{**env,'GITHUB_JOB':'check'})
        check_deploy({'channel':'preview'},{})
        check_deploy({'channel':'stable'},env)

    def test_provenance_clean_dirty_and_source_export(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            self.assertEqual(source_identity(root), self.unknown)
            def git(*args):
                return subprocess.check_output(['git','-C',d,*args], text=True).strip()
            git('init','--quiet')
            for n in ('build.py','release_meta.py','releases.json'): (root/n).write_text('initial\n')
            git('add','.')
            git('-c','user.name=Local test','-c','user.email=test@example.invalid',
                'commit','--quiet','-m','local test fixture')
            head = git('rev-parse','HEAD')
            self.assertEqual(source_identity(root),{'commit':head,'workingTree':'clean'})
            (root/'build.py').write_text('changed\n')
            self.assertEqual(source_identity(root),{'commit':head,'workingTree':'modified'})
            (root/'export').mkdir()
            self.assertEqual(source_identity(root/'export'),self.unknown)

    def test_release_notes_cannot_inject_markup(self):
        ledger = copy.deepcopy(self.ledger)
        ledger['notes'][ledger['softwareVersion']]=['<img src=x onerror=x>']
        html=about(metadata(ledger,{'checked':1800000000,'archive':True},self.unknown))
        self.assertIn('&lt;img',html)
        self.assertNotIn('<img',html)

    def test_real_build_fixed_edition_and_new_check(self):
        then = 1800000000
        rows = {sid:[['Local fixture '+str(i), v['site'].rstrip('/')+'/test-'+sid+'-'+str(i),
                       then-i,''] for i in range(8)] for sid,v in collect.sources.items() if v['enabled']}
        with contextlib.redirect_stdout(io.StringIO()):
            package=collect.assemble(rows,then,archive=True)
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            for name in ('build.py','release_meta.py','releases.json','collect.py','sources.json','text_edition.py','portable.py','reader_metadata.py','reader_policy.py','reading.py','topic_pages.py','classic_refresh.py','classic-baseline-sha256.json','classic-1.4-exact-archive.zip'):
                shutil.copyfile(ROOT/name,root/name)
            shutil.copytree(ROOT/'reader',root/'reader')
            def make(packet):
                (root/'fixture-data.json').write_bytes(collect.json_bytes(packet))
                subprocess.run([sys.executable,'-B','build.py','--fixture'],cwd=root,check=True,
                               stdout=subprocess.PIPE,stderr=subprocess.PIPE)
                return {p.relative_to(root/'preview').as_posix():p.read_bytes() for p in (root/'preview').rglob('*') if p.is_file()}
            first=make(package)
            expected={k for d in package['editions'].values() for k in d['stories']}
            self.assertEqual({f'read/{k}/index.html' for k in expected},{k for k in first if k.startswith('read/')})
            self.assertEqual(len([k for k in first if k.startswith('desk/')]),25)
            self.assertIn(b'og:title',first['read/'+min(expected)+'/index.html'])
            self.assertIn(b'room',first['room/index.html'])

            self.assertEqual(make(package),first)
            self.assertEqual(len(package['manifest']['desks']),33)
            self.assertEqual(len(package['editions']),25)
            self.assertEqual(len(build.ART),27)
            for name in build.ART:
                rel='assets/backdrops/'+name
                self.assertEqual(first[rel], (ROOT/'reader'/rel).read_bytes())
            self.assertEqual(first['editions/index.json'],collect.json_bytes(package['manifest']))
            for name,edition in package['editions'].items():
                self.assertEqual(first['editions/'+name+'.json'],collect.json_bytes(edition))
            release=json.loads(first['release.json'])
            self.assertEqual(release['softwareVersion'],self.ledger['softwareVersion'])
            self.assertEqual(release['stableBaseline'],self.base)
            self.assertEqual(release['source'],self.unknown)
            self.assertEqual(release['edition'],{'checked':then, 'archive':True})
            self.assertIn(b'name="monsterra-version"',first['index.html'])
            self.assertIn(b'href="about.html"',first['index.html'])
            self.assertIn(b'Machine-readable release details',first['about.html'])
            self.assertIn(b'Dated archive:',first['about.html'])
            # Reassemble valid collector output rather than forging a new time on
            # the previous directory. Volatile check/integrity fields may change
            # for every desk; unchanged editorial records do not bump software.
            with contextlib.redirect_stdout(io.StringIO()):
                later=collect.assemble(rows,then+7200,package['editions'],archive=True)
            for name,old in package['editions'].items():
                self.assertEqual(later['editions'][name]['stories'],old['stories'])
                self.assertEqual(later['editions'][name]['lanes'],old['lanes'])
            second=make(later)
            fresh=json.loads(second['release.json'])
            self.assertEqual(fresh['softwareVersion'],release['softwareVersion'])
            self.assertEqual(fresh['source'],release['source'])
            self.assertEqual(fresh['edition']['checked'],then+7200)
            self.assertEqual(set(first),set(second))
            data_prefixes=('desk/','editions/','text/','light/','offline/','field/','topics/',
                           'classic/editions/','classic/text/','classic/light/','classic/offline/','classic/topics/')
            self.assertEqual({k for k in first if first[k]!=second[k] and not k.startswith(data_prefixes)},
                             {'about.html','release.json','classic/about.html','classic/release.json'})
            original=json.loads((ROOT/'classic-baseline-sha256.json').read_bytes())
            import hashlib
            self.assertEqual({k.removeprefix('classic-archive/'):hashlib.sha256(v).hexdigest()
                              for k,v in second.items() if k.startswith('classic-archive/')},original)
            self.assertEqual(json.loads(second['classic/release.json'])['edition']['checked'],then+7200)
            self.assertEqual(json.loads(second['classic/release.json'])['softwareVersion'],'1.4')
            self.assertEqual(second['classic/editions/index.json'],second['editions/index.json'])
            self.assertEqual(second['classic/app.js'],second['classic-archive/app.js'])
            self.assertEqual(second['classic/edition.js'].split(b'\n',1)[1],second['classic-archive/edition.js'].split(b'\n',1)[1])
            self.assertTrue(all(first[k]!=second[k] for k in first if k.startswith('text/')))
            self.assertEqual({k:v for k,v in second.items() if k.startswith('text/')},
                             {k:v.encode('utf8') for k,v in text_pages(later).items()})
            self.assertEqual(fresh['confirmedReleases'],release['confirmedReleases'])
            # Conversely, new software can serve the very same news snapshot.
            ledger=copy.deepcopy(self.ledger)
            ver='99.0-preview.1'
            ledger['softwareVersion']=ver;ledger['notes'][ver]=['Offline code-only test.']
            (root/'releases.json').write_text(json.dumps(ledger),encoding='utf-8')
            changed=make(later)
            self.assertEqual(json.loads(changed['release.json'])['softwareVersion'],ver)
            self.assertEqual({k:v for k,v in second.items() if k.startswith(('editions/','text/','light/','offline/'))},
                             {k:v for k,v in changed.items() if k.startswith(('editions/','text/','light/','offline/'))})
            # A shorter verified packet must remove obsolete catalogued text
            # pages, not accidentally retain old headlines or delete extras.
            old_files = {k for k in second if k.startswith('text/') and '/page-' in k}
            self.assertTrue(old_files)
            with contextlib.redirect_stdout(io.StringIO()):
                short = collect.assemble({sid:items[:1] for sid,items in rows.items()},
                                         then+10800, archive=True)
            short_files = set(make(short))
            self.assertFalse((old_files - text_pages(short).keys()) & short_files)
            self.assertTrue(set(text_pages(short)) <= short_files)
            (root/'preview'/'outside-allowlist.txt').write_text('guard')
            with self.assertRaises(subprocess.CalledProcessError):make(package)


class TextEdition(unittest.TestCase):
    def test_plain_html_complete_safe_paginated_output(self):
        then = 1800000000
        title = '<script>alert("x")</script> & text'
        rows = {sid:[[title if i==0 else 'Local headline '+str(i),
                     v['site'].rstrip('/')+'/text-fixture-'+sid+'-'+str(i)+'?a=1&b=2',
                     then-i,''] for i in range(12)]
                for sid,v in collect.sources.items() if v['enabled']}
        with contextlib.redirect_stdout(io.StringIO()):
            package=collect.assemble(rows,then,archive=True)
        collect.validate_package(package,then,fixture=True)
        files=text_pages(package)
        self.assertLessEqual(files.keys(),known_text_paths())
        self.assertIn('Dated archive (not live)',files['text/index.html'])
        self.assertIn('&lt;script&gt;', ''.join(files.values()))
        self.assertIn('href="latest.txt"', files['text/index.html'])

        class Parser(HTMLParser):
            def __init__(self):
                super().__init__(convert_charrefs=True)
                self.links=[];self.headlines=[];self.in_list=False;self.first=False
            def handle_starttag(self, tag, attrs):
                attrs=dict(attrs)
                if tag in {'script','img','link','iframe','object','embed','form','video','audio','svg'}:
                    raise AssertionError('non-text element '+tag)
                if any(a.startswith('on') or a in ('src','style','srcset') for a in attrs):
                    raise AssertionError('runtime/resource attribute')
                if tag=='ol': self.in_list=True;self.headlines.append([])
                if tag=='li' and self.in_list: self.first=True
                if tag=='a':
                    self.links.append(attrs['href'])
                    if self.first:
                        self.headlines[-1].append(attrs['href']);self.first=False
            def handle_endtag(self,tag):
                if tag=='ol':self.in_list=False;self.first=False
        parsed={}
        from posixpath import normpath, dirname, join
        for file,html in files.items():
            if not file.endswith('.html'): continue
            p=Parser();p.feed(html);parsed[file]=p
            for link in p.links:
                if urlsplit(link).scheme:
                    self.assertEqual(urlsplit(link).scheme,'https')
                else:
                    if link.startswith('#'):continue
                    path=normpath(join(dirname(file),link.split('#')[0]))
                    if link.split('#')[0].endswith('/'):path=normpath(join(path,'index.html'))
                    self.assertTrue(path in files or path in ('index.html','offline/paper/index.html') or path in known_topic_paths(),(file,link,path))
            self.assertLessEqual(sum(map(len,p.headlines)),3*PAGE_SIZE)
        self.assertEqual(len([x for x in parsed if x.count('/')==2]),25)
        seen=set()
        for info in package['manifest']['desks']:
            data=package['editions'].get(info['id'])
            if not data:continue
            nth=max((len(lane)+PAGE_SIZE-1)//PAGE_SIZE for lane in data['lanes'])
            for i in range(nth):
                expected=[[data['stories'][key][2] for key in lane[i*PAGE_SIZE:(i+1)*PAGE_SIZE]]
                          for lane in data['lanes'] if lane[i*PAGE_SIZE:(i+1)*PAGE_SIZE]]
                self.assertEqual(parsed[desk_file(info['id'],i+1)].headlines,expected)
                seen.update(u for lane in expected for u in lane)
        dump=files['text/latest.txt']
        urls=[line for line in dump.splitlines() if line.startswith('https://')]
        self.assertEqual(set(urls),seen)
        self.assertEqual(len(urls),len(seen))

    def test_unavailable_and_retained_status(self):
        then=1800000000
        rows={sid:[['Headline '+str(i),v['site'].rstrip('/')+'/row-'+sid+'-'+str(i),then-i,'']
                   for i in range(8)] for sid,v in collect.sources.items() if v['enabled']}
        with contextlib.redirect_stdout(io.StringIO()):
            before=collect.assemble(rows,then)
            after=collect.assemble({},then+7200,before['editions'])
        collect.validate_package(after,then+7200)
        files=text_pages(after)
        self.assertIn('Retained from an earlier check',files[desk_file('world')])
        self.assertIn('desk checked ',files[desk_file('world')])
        with contextlib.redirect_stdout(io.StringIO()):
            empty=collect.assemble({},then,archive=True)
        collect.validate_package(empty,then,fixture=True)
        out=text_pages(empty)
        self.assertEqual(len(out),27)
        self.assertIn('Unavailable: no verified edition',out[desk_file('world')])
        self.assertIn('No headlines available.',out[desk_file('world')])


if __name__=='__main__':
    unittest.main()
