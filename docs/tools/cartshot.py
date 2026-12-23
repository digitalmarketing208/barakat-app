import asyncio, json, os
from playwright.async_api import async_playwright
BASE='http://localhost:8099'
async def main():
    seed=json.load(open('seed.json'))['ar']
    async with async_playwright() as p:
        b=await p.chromium.launch(channel='chrome',args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2)
        pg=await ctx.new_page()
        await pg.add_init_script("(()=>{const L=%s;for(const k in L)try{if(localStorage.getItem(k)===null)localStorage.setItem(k,L[k])}catch(e){}})()"%json.dumps(seed))
        await pg.goto(BASE+'/products/blue-beat-bb1427-92-sunglasses',wait_until='networkidle',timeout=120000); await pg.wait_for_timeout(7000)
        await pg.screenshot(path='/tmp/v26-raw/sun-pdp.png')
        try:
            await pg.click('[data-testid="pdp-add"]',timeout=8000); await pg.wait_for_timeout(6000)
        except Exception as e: print('add fail',e)
        await pg.screenshot(path='/tmp/v26-raw/after-add.png')
        await pg.goto(BASE+'/cart',wait_until='networkidle',timeout=120000); await pg.wait_for_timeout(7000)
        await pg.screenshot(path='/tmp/v26-raw/11-cart.png'); await pg.screenshot(path='/tmp/v26-raw/23-cart-upsell.png')
        await b.close()
asyncio.run(main())
