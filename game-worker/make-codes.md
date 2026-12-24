# Creating a batch of single-use codes

One batch per tier. Percent and minimum order must equal the tier in `TIERS`.

## In Shopify admin
1. Discounts → Create discount → **Amount off order** → method **Discount code**, title `GAME-T10`.
2. Value: percentage = tier percent. Minimum purchase amount = tier `min_order_sar` (none for 0).
3. Maximum uses: **limit total uses to 1 per code** and one use per customer. Set start and end dates.
4. Combinations: leave off.
5. A code typed by hand is only one code. For many single-use codes under one discount use the Admin API
   (a bulk-code app also works): `discountCodeBasicCreate` with `usageLimit: 1`, `appliesOncePerCustomer: true`,
   then `discountRedeemCodeBulkAdd(discountId, codes)` (up to 250 per call).
6. Make codes random so they cannot be guessed, e.g. for 200 of them:

       node -e 'const c=require("crypto"),A="ABCDEFGHJKMNPQRSTUVWXYZ23456789";for(let i=0;i<200;i++)console.log("BG10-"+Array.from({length:10},()=>A[c.randomInt(A.length)]).join(""))' > codes-t10.txt

7. Check in Shopify that the codes exist and that one of them shows a usage limit of 1.

## Load into the game
`expires_at` = the discount's end date. Keep the key and code files out of git.

    node -e 'const fs=require("fs");console.log(JSON.stringify({tier:"t10",expires_at:"2027-03-31T20:59:59Z",codes:fs.readFileSync("codes-t10.txt","utf8").split(/\s+/).filter(Boolean)}))' > batch.json
    curl -X POST "$GAME_API/admin/codes" -H "X-Admin-Key: $ADMIN_KEY" -H "Content-Type: application/json" --data @batch.json

The answer `{"ok":true,"added":200}` counts new codes; repeats are ignored. When a tier's pool is empty players
get no code (`code pool empty` in `wrangler tail`), so load enough for one per active member per week.
