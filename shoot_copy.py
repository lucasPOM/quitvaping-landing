"""Serve a kit's site folder locally, run its checks in headless Chrome, save screenshots.
Usage: python3 shoot.py <app>"""
import sys, os, threading, http.server, functools, json, socketserver
from playwright.sync_api import sync_playwright
app = sys.argv[1]
root = '/workspace/quitvaping-landing/site'
shots = '/workspace/quitvaping-landing/shots'
os.makedirs(shots, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
Handler = functools.partial(Q, directory=root)
srv = socketserver.TCPServer(('127.0.0.1', 0), Handler); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{port}/'
import importlib.util
spec = importlib.util.spec_from_file_location('checks', f'/workspace/test_kits/{app}/tests/checks.py')
checks = importlib.util.module_from_spec(spec); spec.loader.exec_module(checks)
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
                        user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', accept_downloads=True)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('response', lambda r: r.status >= 400 and errors.append(f'{r.status} {r.url}'))
    result = checks.run(pg, base, shots, ctx, b)
    b.close()
srv.shutdown()
print(json.dumps({'app': app, 'errors': errors, 'result': result}, indent=1))
