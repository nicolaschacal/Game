# Splash nativo: captura la pantalla de carga del juego (fondo + logo, sin barra) a 2732x2732 y la reparte en
# assets/, Android (todas las densidades, vertical y horizontal) e iOS. Como el splash web escala con el lado mayor
# de la pantalla (--spz), igual que la imagen nativa en «aspect fill», al pasar de una a otra no hay salto.
# Uso: npm run build && (cd www && python3 -m http.server 8765) &  luego  python3 scripts/iconos/splash.py
import asyncio, glob, os
from playwright.async_api import async_playwright
from PIL import Image
CHROME = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME) if CHROME else await p.chromium.launch()
    pg = await b.new_page(viewport={'width': 844, 'height': 844}, device_scale_factor=2732/844)
    await pg.add_init_script("Object.defineProperty(document,'fonts',{value:{ready:new Promise(()=>{}),load:()=>Promise.resolve([])}});sessionStorage.setItem('pv.launched','1')")
    await pg.goto('http://localhost:8765/', wait_until='commit'); await pg.wait_for_timeout(1500)
    await pg.add_style_tag(content="#splash .load{display:none!important}#splash{z-index:999!important;opacity:1!important}")
    await pg.wait_for_timeout(300)
    await pg.locator('#splash').screenshot(path='/tmp/nat_splash.png')
    await b.close()
asyncio.run(main())
src = Image.open('/tmp/nat_splash.png').convert('RGB').resize((2732, 2732), Image.LANCZOS)
def cover(w, h):
  s = max(w, h); im = src.resize((s, s), Image.LANCZOS); x, y = (s - w) // 2, (s - h) // 2
  return im.crop((x, y, x + w, y + h))
for f in ['assets/splash.png', 'assets/splash-dark.png']: src.save(f)
for f in glob.glob('android/app/src/main/res/drawable*/splash.png') + glob.glob('ios/App/App/Assets.xcassets/Splash.imageset/*.png'):
  w, h = Image.open(f).size; cover(w, h).save(f)
print('splash listo')
