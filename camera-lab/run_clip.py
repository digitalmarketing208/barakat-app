"""All phones for one rendered clip: python run_clip.py <clipdir> <outdir> [--phones a,b] [--film phone] [--real] [--engine-tag live]
Makes the phone videos, runs the website engine on each in lock-step, scores them, keeps screenshots. Skips what is already done."""
import argparse, json, os, sys, time, phone, web_run, score, traceback, cv2, numpy as np
FR = [l.split() for l in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'run/frames.txt')) if l.strip() and l[0] != '#']
def frame_for(person): d = dict(FR); return d.get(person, d['*'])
if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('clip'); a.add_argument('out'); a.add_argument('--phones', default=','.join(phone.PH)); a.add_argument('--film', default=''); a.add_argument('--real', action='store_true'); a.add_argument('--handle'); a = a.parse_args(); os.makedirs(a.out, exist_ok=True)
    T = phone.load(a.clip); print(T['person'], T['scene'], len(T['frames']), 'frames'); hd = a.handle or frame_for(T['person']); os.makedirs('work/mj', exist_ok=True)
    for pn in a.phones.split(','):
        k = f"{T['person']}_{T['scene']}_{pn}"; o = f'{a.out}/{k}.json'; mj = f'work/mj/{k}.mjpeg'
        if os.path.exists(o) and not a.film == pn: continue
        t = time.time()
        if not os.path.exists(mj): phone.make(a.clip, pn, mj)
        t1 = time.time()
        try:
            sh = f'{a.out}/shots/{k}'; os.makedirs(sh, exist_ok=True); fm = f'{a.out}/film/{k}' if a.film == pn else None
            if fm: os.makedirs(fm, exist_ok=True)
            r = web_run.lock(mj, hd, o, sh, fm); m, _ = score.summary(r); json.dump(m, open(f'{a.out}/{k}.score.json', 'w'), default=float); print(k, round(t1 - t), 's video', round(time.time() - t1), 's engine', m['fails'], {x: round(float(m[x]), 1) for x in ('width', 'scale_err', 'draw_err', 'bridge', 'lost') if x in m}, flush=True)
            if fm: film(k, mj, fm, f'{a.out}/{k}.mp4') if False else None
            if a.real and pn in ('iphone15', 'galaxy_a16'): web_run.run(mj, hd, f'{a.out}/{k}.real.json', secs=15, throttle=pn != 'iphone15', wait=False)
        except Exception: traceback.print_exc()
        if not a.film == pn: os.remove(mj)
