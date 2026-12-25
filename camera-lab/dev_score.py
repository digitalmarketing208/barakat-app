"""scores a lock-step log that came back from the emulator / simulator: python dev_score.py <log.json> <feed.mjpeg.json> <frame handle>"""
import json, sys, score, web_run
r = json.load(open(sys.argv[1])); r['meta'] = json.load(open(sys.argv[2])); r['spec'] = web_run.man()[sys.argv[3]]['spec']; r['handle'] = sys.argv[3]; m, _ = score.summary(r); print({k: (round(float(v), 2) if isinstance(v, float) else v) for k, v in m.items() if k != 'checks'})
