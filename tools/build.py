#!/usr/bin/env python3
"""Bouwt index.html (de website / app) uit src/app.html (de bron, ook gebruikt voor claude.ai).

Gebruik:  python3 tools/build.py
src/app.html bevat alleen de pagina-inhoud: <title>, lettertypen, <style>, opmaak en <script>.
Dit script voegt de <head> voor de losse website toe (app-icoon, manifest, viewport)
en de registratie van de service worker voor offline gebruik.
"""
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
HEAD = '<!doctype html>\n<html lang="nl">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover">\n<meta name="theme-color" content="#9F1D17">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="B&amp;C Go China">\n<link rel="manifest" href="manifest.json">\n<link rel="icon" type="image/png" sizes="32x32" href="favicon-32.png">\n<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png">\n<link rel="apple-touch-icon" href="apple-touch-icon.png">\n'
STANDALONE_STYLE = '<style>:root{padding-top:env(safe-area-inset-top,0px);color-scheme:light}body{margin:0;font-size:14px}img{max-width:100%}</style>\n</head>\n<body>\n'
TAIL = "<script>\nif('serviceWorker' in navigator){\n  const hadController=!!navigator.serviceWorker.controller;let reloaded=false;\n  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(hadController&&!reloaded){reloaded=true;location.reload()}});\n  window.addEventListener('load',()=>{navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(reg=>{\n    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')reg.update().catch(()=>{})});\n  }).catch(()=>{})});\n}\n</script>\n</body>\n</html>\n"

def build():
    src = (ROOT / 'src' / 'app.html').read_text(encoding='utf-8')
    src = src.replace('<meta name="claude:viewport-fit-sides" content="cover">\n', '', 1)
    i = src.index('<style>')
    out = HEAD + src[:i] + STANDALONE_STYLE + src[i:] + '\n' + TAIL
    (ROOT / 'index.html').write_text(out, encoding='utf-8')
    return out

if __name__ == '__main__':
    out = build()
    print('index.html gebouwd:', len(out.encode('utf-8')), 'bytes')
