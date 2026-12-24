# Barakat Merge / «ادمج البركات»
Merge-drop puzzle. Drop eyewear pieces in the display case; two equal pieces merge into the next one. The pile crossing the line ends the game.
Levels: 0 screw, 1 nose pad, 2 contact lens, 3 cleaning cloth, 4 glasses case, 5 round frame, 6 cat-eye, 7 aviator sunglasses, 8 gamer glasses (orange lens), 9 golden Barakat frame. Two golden frames burst for a big bonus.

## Files
- `src/game/types.ts` contract (imports nothing; shared with the Worker)
- `src/game/engine.ts` pure deterministic engine (createGame, act, step, replay); tests in `tests/game.test.ts`
- `src/game/api.ts` client; `src/game/storage.ts` local best, missions, boosters
- `src/game/*.tsx` screen and art
- `game-worker/` Cloudflare Worker + D1

## Rules
- Off unless EXPO_PUBLIC_GAME=1 (`showGame` in src/config.ts); Saudi region only.
- Free to play, never tied to a purchase. Guests play with a local best score; Barakat Rewards members get the weekly board and rewards.
- Discount: reaching a score tier gives a single-use code, once per tier per member per week. Weekly prize: the highest verified score wins (skill, no draw).
- Prizes stay off until LICENCE_NO is set on the Worker.
- Missions give a booster (max 1 cloth + 1 shake per game): try a frame on with the camera, save a frame to the wishlist, use the size finder. Never a purchase.
- Anti-cheat: the server gives the seed; the app sends only the inputs; the server replays them with the same engine and computes the score.

## Endpoints (Bearer = Rewards customer token)
GET /game/config (public) -> GameConfig
POST /game/start {} -> StartResponse
POST /game/finish {game_id, log} -> FinishResponse
GET /game/board (public, Bearer optional) -> BoardResponse
GET /game/me -> MeGameResponse
POST /game/me {show_name} -> {ok}
DELETE /game/me -> {ok} (scores and name)
Admin (X-Admin-Key): POST /admin/clear {game_id} (release a held game), POST /admin/exclude {member_id|ref} (employees), POST /admin/codes {tier, expires_at, codes[]}, GET /admin/winners?week=YYYY-MM-DD, POST /admin/remove {game_id}
Week = Sunday 00:00 to Saturday 24:00, Asia/Riyadh.

## Reward levels (bot simulation, 25 Dec 2026; recheck with real scores)
Casual play: median about 2,860 points, 2.5 minutes. 3,200 = 5% (~40% of games), 4,000 = 10% from SAR 200 (~15%), 4,700 = 15% from SAR 400 (~4%).
`config.enabled` follows GAME_ONLINE; ENABLED only gates prizes. Boosters are client-side, so everyone could have both.

## Preview
`bash scripts/game-preview/export.sh && python3 scripts/game-preview/inline.py /tmp/barakat-game-preview/dist /tmp/index.html` gives one playable HTML file with sample data.
