// Lens Rush score spread by player skill: npx tsx scripts/lens-tune.ts
import { createLensGame, pick, stepLens } from '../src/lensgame/engine';
import { CUSTOMERS, LENSES } from '../src/lensgame/content';
let r = 7; const rnd = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; };
function round(seed: number, know: number, react: number) {
  const s = createLensGame(seed); let turn = -1, at = 0, guard = 0;
  while (!s.over && guard++ < 40000) {
    if (s.turn && s.turnNo !== turn) { turn = s.turnNo; at = s.turn.shownAt + Math.round((react + (rnd() + rnd() - 1) * react * 0.6) * 60); }
    if (s.turn && s.tick === at) {
      const ok = s.turn.tray.findIndex((i) => LENSES[i].id === CUSTOMERS[s.turn!.customer].answer);
      pick(s, rnd() < know ? ok : Math.floor(rnd() * s.turn.tray.length));
    }
    stepLens(s);
  }
  return s.score;
}
for (const [name, know, react] of [['novice', 0.55, 3], ['average', 0.75, 2.6], ['good', 0.88, 2.3], ['expert', 0.95, 2.1], ['master', 0.99, 1.8]] as const) {
  const v = Array.from({ length: 1500 }, (_, i) => round(i * 7919 + 1, know, react)).sort((a, b) => a - b);
  const share = (x: number) => (100 * v.filter((n) => n >= x).length / v.length).toFixed(1) + '%';
  console.log(name.padEnd(8), [0.1, 0.5, 0.85, 0.96].map((p) => v[Math.floor(p * v.length)]).join(' / '), '| >=10k', share(10000), '>=25k', share(25000), '>=40k', share(40000), '>=50k', share(50000), 'max', v[v.length - 1]);
}
