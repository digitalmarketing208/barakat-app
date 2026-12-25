# «وش عدسته؟» / Lens Rush
Fast learning game about Triano lenses. You see through the customer's eyes, then drag the right lens over the scene and it clears.
- 60-second round, 3 hearts, right answers add points and a little time, combos multiply, difficulty rises (more similar lenses, shorter limits).
- Every lens answered right 3 times unlocks its card in the «ألبوم العدسات» collection (local). Daily challenge = same seed for everyone that day.
- End of round: which lenses you mastered, what you missed and why, and a real next step (book the free eye test, lens guide). Never a medical promise.
- Files: src/lensgame/types.ts (contract), content.ts (lenses + customers, imports types only), engine.ts (pure, deterministic, replayable; also runs in the Worker), storage.ts, api via src/game/api.ts, *.tsx screens.
- Server: same Worker as Barakat Merge, `game: 'lens'`; own weekly board; discount codes share the weekly limit with Barakat Merge.
- Flag: EXPO_PUBLIC_GAME (same switch as Barakat Merge). Route 'LensGame'.

## Approved claims (nothing beyond these)
Source: project doc claude/kb-triano-lenses.md. Triano: Japanese lenses with German technology, exclusive to Barakat Optical. Never say where they are made. No Zeiss/Essilor/Nikon. No numeric distortion or myopia figures, no guaranteed adaptation, no "cures" or "prevents", no prices. Kids' myopia lens only after a specialist's assessment.
