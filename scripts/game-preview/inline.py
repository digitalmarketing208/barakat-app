#!/usr/bin/env python3
"""Packs the exported preview (dist/) into one self-contained HTML file: inline.py <dist> <out.html>"""
import base64, glob, os, re, sys
dist, out = sys.argv[1], sys.argv[2]
js = open(glob.glob(dist + '/_expo/static/js/web/*.js')[0], encoding='utf-8').read()
KEEP = ('Almarai_4', 'Almarai_7', 'Almarai_8', 'Ionicons', 'logo-', '-icon')
def data(m):
    p = m.group(1)
    if not any(k in p for k in KEEP) or not os.path.isfile(dist + p): return '"data:,"'
    mime = 'font/ttf' if p.endswith('.ttf') else 'image/png'
    return '"data:%s;base64,%s"' % (mime, base64.b64encode(open(dist + p, 'rb').read()).decode())
js = re.sub(r'"(/assets/[^"]+)"', data, js).replace('</script', '<\\/script').replace('<!--', '<\\!--')
html = '''<!DOCTYPE html><html lang="ar"><head><meta charset="utf-8"><title>ادمج البركات · Barakat Merge</title>
<meta name="claude:search" content="Playable preview of a merge-drop puzzle game for an eyewear app. Drop screws, lenses and frames into a dark display case; equal pieces merge until the golden frame. Arabic and English, with sample ranking, missions and discount codes. Similar to a Suika or watermelon merge game.">
<meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{height:100%;margin:0;background:#000}body{overflow:hidden}#root{display:flex;height:100%;flex:1}</style></head>
<body><div id="root"></div><script>''' + js + '</script></body></html>'
open(out, 'w', encoding='utf-8').write(html); print(out, len(html))
