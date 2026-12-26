#!/usr/bin/env python3
"""Packs the exported preview (dist/) into one self-contained HTML file: inline.py <dist> <out.html> [merge|lens]"""
import base64, glob, io, os, re, sys
dist, out = sys.argv[1], sys.argv[2]
LENS = sys.argv[3:] == ['lens']
js = open(glob.glob(dist + '/_expo/static/js/web/*.js')[0], encoding='utf-8').read()
KEEP = ('BarakatSans', 'Ionicons', 'logo-', '-icon', '/game/frames/')
def data(m):
    p = m.group(1)
    if not any(k in p for k in KEEP) or not os.path.isfile(dist + p): return '"data:,"'
    mime = 'font/ttf' if p.endswith('.ttf') else 'image/webp' if p.endswith('.webp') else 'image/png'
    raw = open(dist + p, 'rb').read()
    if '/game/frames/' in p:  # the whole range is 9 MB: smaller copies keep the page under the size limit
        from PIL import Image
        im = Image.open(io.BytesIO(raw)); buf = io.BytesIO(); k = 300 / im.width
        im.convert('RGBa').resize((300, round(im.height * k)), Image.LANCZOS).convert('RGBA').save(buf, 'WEBP', quality=62, alpha_quality=75); raw = buf.getvalue()
    return '"data:%s;base64,%s"' % (mime, base64.b64encode(raw).decode())
js = re.sub(r'"(/assets/[^"]+)"', data, js).replace('</script', '<\\/script').replace('<!--', '<\\!--')
html = '''<!DOCTYPE html><html lang="ar"><head><meta charset="utf-8"><title>ادمج البركات · Barakat Merge</title>
<meta name="claude:search" content="Playable preview of a merge-drop puzzle game for an eyewear app. Drop real photographed eyewear frames into a white display case; two of the same brand merge into the next brand, up to Selfie. Arabic and English, with sample ranking, missions and discount codes. Similar to a Suika or watermelon merge game.">
<meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{height:100%;margin:0;background:#000}body{overflow:hidden}#root{display:flex;height:100%;flex:1}</style></head>
<body><div id="root"></div><script>''' + js + '</script></body></html>'
if LENS:
    html = html.replace('ادمج البركات · Barakat Merge', 'وش عدسته؟ · Lens Rush', 1)
    html = re.sub(r'(name="claude:search" content=")[^"]*', r'\1Playable preview of a fast lens-matching game for an eyewear app. See a scene through a customer\'s eyes, such as night glare or a blurred menu, then drag the right lens over it until it clears. Arabic and English, with a collectible lens album, daily challenge and sample ranking.', html, count=1)
open(out, 'w', encoding='utf-8').write(html); print(out, len(html))
