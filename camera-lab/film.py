"""Side-by-side video: left = what the phone camera sees (mirrored like the screen), right = the try-on screen. python film.py <clip.mjpeg> <film dir> <out.mp4>"""
import sys, json, glob, cv2, numpy as np, subprocess, web_run, motion as MO
c, d, o = sys.argv[1:4]; F = web_run.split(c); m = json.load(open(c + '.json')); H = 720; p = None
for f in sorted(glob.glob(d + '/*.jpg')):
    t = int(f[-8:-4]) / 10; i = min(len(F) - 1, int(t * m['fps'])); a = cv2.flip(cv2.imdecode(np.frombuffer(F[i], np.uint8), 1), 1); b = cv2.imread(f); b = cv2.resize(b, (int(b.shape[1] * H / b.shape[0]) // 2 * 2, H)); s = max(H / a.shape[0], b.shape[1] / a.shape[1]); a = cv2.resize(a, None, fx=s, fy=s); x0 = (a.shape[1] - b.shape[1]) // 2; a = a[:H, x0:x0 + b.shape[1]]
    v = np.hstack([a, b]); cv2.putText(v, f"{m['phone']} | {m['scene']} | {MO.seg(t)} {t:4.1f}s", (8, H - 10), 0, .5, (0, 0, 0), 3, 16); cv2.putText(v, f"{m['phone']} | {m['scene']} | {MO.seg(t)} {t:4.1f}s", (8, H - 10), 0, .5, (255, 255, 255), 1, 16)
    if p is None: p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{v.shape[1]}x{v.shape[0]}', '-r', '10', '-i', '-', '-c:v', 'libx264', '-crf', '25', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', o], stdin=subprocess.PIPE)
    p.stdin.write(v.tobytes())
p.stdin.close(); p.wait()
