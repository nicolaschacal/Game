# Hornea las capas de la bienvenida en paper-voyager/intro/*.webp (dibujos en hornear.js; el logo sale de la propia página).
# Volver a correrlo si cambian el globo (globo.svg.txt), el logo, las colinas o Nilo. Uso: python3 scripts/intro/render.py
import base64, functools, http.server, io, pathlib, threading
from PIL import Image
from playwright.sync_api import sync_playwright
OUT = pathlib.Path('paper-voyager/intro'); OUT.mkdir(exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory='.'))
threading.Thread(target=srv.serve_forever, daemon=True).start()
def save(im, n, q=82):
    im.save(OUT / f'{n}.webp', quality=q, method=6); print(n, im.size, (OUT / f'{n}.webp').stat().st_size)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 412, 'height': 892}, device_scale_factor=3)
    pg.on('requestfailed', lambda q: print('FALLO', q.url))
    pg.route('**/three.module.js', lambda r: r.fulfill(path='node_modules/three/build/three.module.js', content_type='text/javascript', headers={'Access-Control-Allow-Origin': '*'}))
    css = open('assets/fonts/fonts.css').read().replace('url(./', 'url(').replace('url(', f'url(http://127.0.0.1:{srv.server_port}/assets/fonts/')
    pg.route('**/fonts.googleapis.com/**', lambda r: r.fulfill(body=css, content_type='text/css'))
    pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html?demo&debug'); pg.wait_for_function("!document.getElementById('splash')&&window.__dbg", timeout=20000)
    r = pg.evaluate("s=>import('/scripts/intro/hornear.js').then(m=>m.hornear(s))", open('scripts/intro/globo.svg.txt', encoding='utf8').read())
    for n, u in r['out'].items(): save(Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))), n, 90 if n in ('nilo', 'globo', 'canasta') else 82)
    print(r['geo'])
    pg.evaluate("""()=>{const l=document.querySelector('#menu .logo').cloneNode(true);l.hidden=false;document.body.replaceChildren(...document.querySelectorAll('body>svg'));const d=document.createElement('div');d.id='bk';d.append(l);document.body.append(d);
      const s=document.createElement('style');s.textContent='html,body{background:transparent!important}#bk .logo{animation:none!important;top:54px!important;transform:rotate(-3deg)}#bk .lgsvg{--lgb:.35;filter:url(#pvGrain)}';document.head.append(s)}""")
    pg.wait_for_timeout(800)
    im = Image.open(io.BytesIO(pg.screenshot(omit_background=True))); bb = im.getbbox(); print('logo css', [round(v / 3, 1) for v in bb]); save(im.crop(bb), 'logo', 88)
    b.close()
