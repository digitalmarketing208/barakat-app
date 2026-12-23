# Usage: shot.py out_dir name=path[,lang] ...   Renders the Expo web app at 390x844 (device scale 2).
import asyncio, sys, json, os
from playwright.async_api import async_playwright
BASE=os.environ.get('APP_URL','http://localhost:8099')
async def main():
    out=sys.argv[1]; os.makedirs(out,exist_ok=True)
    async with async_playwright() as p:
        b=await p.chromium.launch(channel='chrome',args=['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
        for spec in sys.argv[2:]:
            name,rest=spec.split('=',1); parts=rest.split(','); path=parts[0]; lang=parts[1] if len(parts)>1 else 'ar'
            H=next((int(x[1:]) for x in parts[2:] if x.startswith('h')),844)
            ctx=await b.new_context(viewport={'width':390,'height':H},device_scale_factor=2,locale='ar-SA' if lang=='ar' else 'en-US')
            pg=await ctx.new_page()
            await pg.add_init_script("""(()=>{const L=%s;for(const k in L)try{if(localStorage.getItem(k)===null)localStorage.setItem(k,L[k])}catch(e){}})()"""%json.dumps(json.load(open(os.path.join(os.path.dirname(__file__),'seed.json'))).get(lang,{})))
            if os.environ.get('INIT'): await pg.add_init_script(open(os.environ['INIT']).read())
            await ctx.grant_permissions(['camera'])
            errs=[]
            pg.on('pageerror',lambda e:errs.append(str(e)[:300]))
            try:
                await pg.goto(BASE+path,wait_until='networkidle',timeout=90000)
            except Exception as e: errs.append('goto '+str(e)[:100])
            await pg.wait_for_timeout(int(os.environ.get('WAIT','3500')))
            for c in [x[2:] for x in parts[2:] if x.startswith('c:')]:
                try:
                    await pg.click(f'[data-testid="{c}"]',timeout=8000); await pg.wait_for_timeout(3500)
                except Exception as e: errs.append('click '+c)
            await pg.screenshot(path=f'{out}/{name}.png',full_page=False)
            if os.environ.get('DUMP'): print(await pg.evaluate("JSON.stringify(Object.fromEntries(Object.entries(localStorage).map(([k,v])=>[k,v.slice(0,80)])))"))
            print(name, 'ERR' if errs else 'ok', errs[:2])
            await ctx.close()
        await b.close()
asyncio.run(main())
