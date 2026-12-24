# Barakat Merge Worker (`barakat-game`)

Server side of docs/GAME.md: seeds, replay verification (`src/game/engine.ts`), weekly board, discount codes.

## Plan needed
A replay costs about 40-50 ms of CPU on average and up to about 130 ms for a long game (measured in Node on a
dev container, 300 bot games; Workers hardware will differ). The Workers **Free plan allows 10 ms**, so use
**Workers Paid**. Check `wrangler tail` CPU times after the first real games.

## Deploy (from `game-worker/`)
1. `npm install` in the repo root once, then `npx wrangler@4 login` (the Cloudflare account that hosts `barakat-rewards`).
2. `npx wrangler@4 d1 create barakat-game` and paste the printed `database_id` into `wrangler.toml`.
3. `npx wrangler@4 d1 execute barakat-game --remote --file=schema.sql`
4. Two long random secrets (`openssl rand -hex 32`), stored in a password manager:
   - `npx wrangler@4 secret put TOKEN_SECRET` (never change it: member refs are derived from it)
   - `npx wrangler@4 secret put ADMIN_KEY`
5. Check `[[services]]` names the Rewards Worker (`barakat-rewards`), then `npx wrangler@4 deploy`.
6. `curl https://barakat-game.<subdomain>.workers.dev/game/config` must show `"prizes_on":false`.
7. App build: `EXPO_PUBLIC_GAME=1` and `EXPO_PUBLIC_GAME_API=https://barakat-game.<subdomain>.workers.dev`.

## Turning prizes on
Only with a competition licence with fixed dates: set `LICENCE_NO`, `START_AT`, `END_AT`, `ENABLED="1"`,
`WEEKLY_PRIZE`, load codes (`make-codes.md`), exclude employees, then `deploy`. Outside the dates prizes switch
off by themselves. `TIERS` percent and minimum order are copied onto codes **when they are loaded**.

## Admin (header `X-Admin-Key`)
| Call | Body / query | Does |
|---|---|---|
| POST /admin/codes | `{tier, expires_at, codes[]}` (max 1000) | adds codes to the pool |
| GET /admin/winners | `?week=YYYY-MM-DD` | verified top 10 (prize-period games) + `review` (flagged) |
| POST /admin/clear | `{game_id}` | unflags; issues the held code |
| POST /admin/remove | `{game_id}` | removes a game; returns codes to disable in Shopify |
| POST /admin/exclude | `{member_id}` or `{ref}`, `reason` | employee: never ranks or wins |

Week = Sunday 00:00 Asia/Riyadh; a game counts in the week it **finishes**. Pick the winner after the week ends
and after reviewing flagged games.

## Finding the winner
The database holds only `ref` = first 32 hex chars of HMAC-SHA256(TOKEN_SECRET, member id). To match it, export
member ids from Rewards and run, with the secret in the environment:

    node -e 'const c=require("crypto");for(const id of process.argv.slice(1))console.log(id,c.createHmac("sha256",process.env.TOKEN_SECRET).update(id).digest("hex").slice(0,32))' 1 2 3

## Privacy
No token or mobile is stored. A first name is stored only while "show my name" is on. `DELETE /game/me`
removes scores and name; kept: this week's code claims, the exclusion flag, and empty game rows for up to 24 h
(removed at the member's next game), so deleting cannot reset limits.
