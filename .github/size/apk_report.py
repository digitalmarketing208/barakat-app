#!/usr/bin/env python3
"""Sizes inside an APK: what each part costs in the file (compressed) and unpacked."""
import json, os, sys, zipfile
from collections import defaultdict

def group(n):
    if n.startswith('lib/'): return 'native libs ' + n.split('/')[1]
    if n.endswith('.dex'): return 'dex (Java/Kotlin)'
    if n == 'assets/index.android.bundle': return 'JS bundle'
    if n.endswith(('.ttf', '.otf')): return 'fonts'
    if n.startswith('assets/tryon-test/'): return 'try-on test photos'
    if n.endswith(('.task', '.tflite', '.tfl')) or 'mlkit' in n or n.endswith('.tflite.enc'): return 'ML models'
    if n.endswith(('.png', '.webp', '.jpg', '.jpeg', '.gif')): return 'images'
    if n.startswith('res/') or n == 'resources.arsc': return 'other resources'
    return 'other'

apk = sys.argv[1]
z = zipfile.ZipFile(apk)
g = defaultdict(lambda: [0, 0]); files = []
for i in z.infolist():
    k = group(i.filename); g[k][0] += i.compress_size; g[k][1] += i.file_size
    files.append((i.filename, i.compress_size, i.file_size))
out = {'apk_bytes': os.path.getsize(apk), 'groups': dict(sorted(g.items(), key=lambda x: -x[1][0])),
       'libs': sorted([f for f in files if f[0].startswith('lib/arm64-v8a/')], key=lambda f: -f[1]),
       'models': [f for f in files if group(f[0]) in ('ML models', 'try-on test photos')],
       'largest': sorted(files, key=lambda f: -f[1])[:25]}
json.dump(out, open(sys.argv[2], 'w'), indent=1)
print(apk, out['apk_bytes'])
for k, v in out['groups'].items(): print(f'{v[0]/1048576:8.2f} MB stored {v[1]/1048576:8.2f} MB unpacked  {k}')
for f in out['models']: print('model/test', f)
