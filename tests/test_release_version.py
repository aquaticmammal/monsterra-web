"""Offline contract for the product version, distinct from an edition or its schema."""
import contextlib
import copy
import io
import json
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
from release_meta import about, check_deploy, metadata, source_identity, version_key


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
            for name in ('build.py','release_meta.py','releases.json','collect.py','sources.json'):
                shutil.copyfile(ROOT/name,root/name)
            shutil.copytree(ROOT/'reader',root/'reader')
            def make(packet):
                (root/'fixture-data.json').write_bytes(collect.json_bytes(packet))
                subprocess.run([sys.executable,'-B','build.py','--fixture'],cwd=root,check=True,
                               stdout=subprocess.PIPE,stderr=subprocess.PIPE)
                return {p.relative_to(root/'preview').as_posix():p.read_bytes() for p in (root/'preview').rglob('*') if p.is_file()}
            first=make(package)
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
            self.assertEqual({k for k in first if first[k]!=second[k] and not k.startswith('editions/')},
                             {'about.html','release.json'})
            self.assertEqual(fresh['confirmedReleases'],release['confirmedReleases'])
            # Conversely, new software can serve the very same news snapshot.
            ledger=copy.deepcopy(self.ledger)
            ver='99.0-preview.1'
            ledger['softwareVersion']=ver;ledger['notes'][ver]=['Offline code-only test.']
            (root/'releases.json').write_text(json.dumps(ledger),encoding='utf-8')
            changed=make(later)
            self.assertEqual(json.loads(changed['release.json'])['softwareVersion'],ver)
            self.assertEqual({k:v for k,v in second.items() if k.startswith('editions/')},
                             {k:v for k,v in changed.items() if k.startswith('editions/')})
            (root/'preview'/'outside-allowlist.txt').write_text('guard')
            with self.assertRaises(subprocess.CalledProcessError):make(package)


if __name__=='__main__':
    unittest.main()
