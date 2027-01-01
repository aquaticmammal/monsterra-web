"""Read-only local review server. No publishing, collection, analytics or shell calls."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import argparse
import json
import webbrowser

ROOT=Path(__file__).resolve().parent/'dist'
MIME={'html':'text/html; charset=utf-8','txt':'text/plain; charset=utf-8','json':'application/json',
      'js':'text/javascript','css':'text/css','jpg':'image/jpeg','svg':'image/svg+xml','webp':'image/webp',
      'otf':'font/otf','woff':'font/woff','woff2':'font/woff2','md':'text/plain; charset=utf-8'}

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_HEAD(self):self.read(False)
    def do_GET(self):self.read(True)
    def read(self,body):
        if self.headers.get('Host')!=self.server.address:
            return self.send_error(403)
        route=urlsplit(self.path).path
        if route.endswith('/'):route+='index.html'
        file=self.server.files.get(route)
        missing=file is None
        if missing:file=self.server.files.get('/404.html')
        if file is None or not file.is_file() or file.resolve()!=file:return self.send_error(404)
        content=file.read_bytes()
        self.send_response(404 if missing else 200)
        self.send_header('Content-Type',MIME[file.suffix[1:]])
        self.send_header('Content-Length',str(len(content)))
        headers=self.server.read_headers if route.startswith('/read/') else self.server.headers
        for key,value in headers.items():self.send_header(key,value)
        self.end_headers()
        if body:self.wfile.write(content)

def create(port=0):
    server=ThreadingHTTPServer(('127.0.0.1',port),Handler)
    server.address='127.0.0.1:'+str(server.server_port)
    server.headers={}
    block=server.headers
    for line in (ROOT/'_headers').read_text('utf8').splitlines():
        if line=='/read/*':block=server.read_headers=server.headers.copy()
        elif line.startswith('  ! '):block.pop(line.strip()[2:],None)
        elif line.startswith('  '):
            k,v=line.strip().split(': ',1)
            block[k]=v
    if not hasattr(server,'read_headers'):server.read_headers=block
    server.files={'/'+p.relative_to(ROOT).as_posix():p for p in ROOT.rglob('*')
                  if p.suffix[1:] in MIME and p.resolve()==p and p.is_file()}
    return server

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--open',action='store_true',help='Open local preview in default browser')
    parser.add_argument('--preview',action='store_true')
    args=parser.parse_args()
    if args.preview:ROOT=ROOT.with_name('preview')
    release=json.loads((ROOT/'release.json').read_bytes())
    with create(51628 if args.preview else 0) as server:
        address='http://'+server.address+'/'
        print('Monsterra',release['softwareVersion'],'- private local snapshot. Close this window to stop.')
        print(address,flush=True)
        if args.open:webbrowser.open(address)
        try:server.serve_forever()
        except KeyboardInterrupt:pass
