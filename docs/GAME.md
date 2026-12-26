# Barakat Merge / «ادمج البركات»
Merge-drop puzzle. Drop frames in the display case; two of a kind merge into a pricier one. The pile crossing the line ends the game.
Products: the whole home-brand range (678 real frames, src/game/pool.json, cut out by scripts/game-art/cut-pool.py and pack.py). No gamer editions and no orange lenses.
Each round src/game/lineup.ts picks ten: sorted by today's price, three Selfie frames, Selfie always on top, at most two of any other brand. Prices come from the offline catalogue (under 2 days old, sold-out frames left out); otherwise no price is shown.
The line-up is only pictures: the engine and the Worker use the ten sizes in src/game/frames.ts. Two top Selfie frames burst for a big bonus.

## Files
- `src/game/types.ts` contract (imports nothing; shared with the Worker)
- `src/game/engine.ts` pure deterministic engine (createGame, act, step, replay); tests in `tests/game.test.ts`
- `src/game/api.ts` client; `src/game/storage.ts` local best, missions, boosters
- `src/game/*.tsx` screen and art
- `game-worker/` Cloudflare Worker + D1

## Rules
- ON unless EXPO_PUBLIC_GAME=0 (`showGame` in src/config.ts); Saudi store only. Without EXPO_PUBLIC_GAME_API scores stay on the phone and all prize text is hidden.
- Free to play, never tied to a purchase. Guests play with a local best score; Barakat Rewards members get the weekly board and rewards.
- Discount: reaching a score tier gives a single-use code, once per tier per member per week. Weekly prize: the highest verified score wins (skill, no draw).
- Prizes stay off until LICENCE_NO is set on the Worker.
- Missions give a booster (max 1 cloth + 1 shake per game): try a frame on with the camera, save a frame to the wishlist, use the size finder. Never a purchase.
- Anti-cheat: the server gives the seed; the app sends only the inputs; the server replays them with the same engine and computes the score.

## Endpoints (Bearer = Rewards customer token)
GET /game/config (public) -> GameConfig
POST /game/start {game?: 'merge'|'lens'} -> StartResponse (default merge)
POST /game/finish {game_id, log} -> FinishResponse (the server replays with the engine of the started game)
GET /game/board?game=merge|lens (public, Bearer optional) -> BoardResponse (lens: `best` = right answers)
GET /game/me -> MeGameResponse (week_best = merge; week_bests per game)
POST /game/me {show_name} -> {ok}
DELETE /game/me -> {ok} (scores and name)
Admin (X-Admin-Key): POST /admin/clear {game_id} (release a held game), POST /admin/exclude {member_id|ref} (employees), POST /admin/codes {tier, expires_at, codes[]}, GET /admin/winners?week=YYYY-MM-DD&game=merge|lens, POST /admin/remove {game_id}
Week = Sunday 00:00 to Saturday 24:00, Asia/Riyadh.

## Lens Rush on the server (docs/LENS-GAME.md)
`config.lens_tiers` has the same tier ids as `tiers`, so one code per tier per member per week covers both games.
Bot simulation (average player, 75% knowledge, ~3 s a pick): median about 5,600 points, about 1 minute.
Lens Rush (scripts/lens-tune.ts, simulated): 10,000 = 5%, 30,000 = 10%, 50,000 = 15%. Average players reach about 29 / 1 / 0%, experts 97 / 75 / 21%. Levels are high because players learn the answers.


## Reward levels (bot simulation, 25 Dec 2026; recheck with real scores)
Casual play: median about 1.9 minutes, 80 drops. 1,600 = 5% (~40% of games), 2,100 = 10% from SAR 200 (~15%), 2,900 = 15% from SAR 400 (~4%). Replay of a long game: about 0.6 s of CPU.
`config.enabled` follows GAME_ONLINE; ENABLED only gates prizes. Boosters are client-side, so everyone could have both.

## Preview
`bash scripts/game-preview/export.sh && python3 scripts/game-preview/inline.py /tmp/barakat-game-preview/dist /tmp/index.html` gives one playable HTML file with sample data.
