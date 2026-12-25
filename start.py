"""Serve the extracted project on loopback. Requires Python 3.8+."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from functools import partial
import argparse, webbrowser

class Web(SimpleHTTPRequestHandler):
    extensions_map = dict(SimpleHTTPRequestHandler.extensions_map)
    extensions_map.update({'.js':'text/javascript','.glb':'model/gltf-binary',
                           '.woff2':'font/woff2','.webp':'image/webp'})
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--no-browser',action='store_true')
    p.add_argument('--port',type=int,default=3000)
    p.add_argument('--view',choices=['nhaxe1','canteenfront','cuahang','condao','kvwing',
                   'gatebout','honbo','daya1','b5','sanhh1','hosen','gateb'],default='nhaxe1')
    args=p.parse_args()
    handler=partial(Web,directory=str(Path(__file__).resolve().parent))
    with ThreadingHTTPServer(('127.0.0.1',args.port),handler) as srv:
        url='http://127.0.0.1:%d/?view=%s'%(srv.server_port,args.view)
        print(url,'   Ctrl+C to stop',flush=True)
        if not args.no_browser: webbrowser.open(url)
        try:srv.serve_forever()
        except KeyboardInterrupt:pass

if __name__=='__main__': main()
