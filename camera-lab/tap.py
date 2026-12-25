"""tap.py <regex> <dump.xml>: taps the last element on the emulator whose text or label matches"""
import re, sys, subprocess
t = open(sys.argv[2], encoding='utf8', errors='ignore').read(); m = [x for x in re.findall(r'<node[^>]*>', t) if re.search(r'(text|content-desc)="[^"]*(%s)' % sys.argv[1], x)]
if m:
    b = list(map(int, re.findall(r'\d+', re.search(r'bounds="([^"]*)"', m[-1]).group(1)))); subprocess.run(['adb', 'shell', 'input', 'tap', str((b[0] + b[2]) // 2), str((b[1] + b[3]) // 2)]); print('tapped', sys.argv[1], b)
else: print('not found', sys.argv[1])
