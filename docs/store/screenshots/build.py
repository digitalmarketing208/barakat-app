# Generates 6 store frames x (ar, en) as HTML, then PNG (1290x2796) with headless Chrome via Playwright.
# Run: python3 docs/store/screenshots/build.py   (phone UI is a stylised mock, replace with real captures when the build is ready)
import os, asyncio
D = os.path.dirname(os.path.abspath(__file__))
RED, MAROON, GOLD = '#DD1721', '#5B080B', '#DBC28A'
FR = [
 dict(k='home', ar=('تسوّق نظارتك بسهولة', 'طبية، شمسية، أطفال وعدسات لاصقة في مكان واحد'), en=('Shop your glasses with ease', 'Prescription, sun, kids and contact lenses in one place'), ui='home'),
 dict(k='lens', ar=('العدسات الأساسية مشمولة', 'اختر عدساتك أول ثم أضف وصفتك'), en=('Basic lenses included', 'Choose your lenses first, then add your prescription'), ui='lens'),
 dict(k='tryon', ar=('جرّبها قبل لا تشتريها', 'تجربة افتراضية بالكاميرا'), en=('Try them on first', 'Virtual try-on with your camera'), ui='tryon'),
 dict(k='insurance', ar=('استخدم تأمينك بخطوات واضحة', 'دليل خطوة بخطوة من الفحص للاستلام'), en=('Use your insurance step by step', 'A clear guide from eye test to pickup'), ui='ins'),
 dict(k='booking', ar=('احجز فحص نظر مجاني', 'في أقرب فرع لك'), en=('Book a free eye test', 'At your nearest branch'), ui='book'),
 dict(k='rewards', ar=('مكافآت البركات', 'نقاط على كل مشترياتك وباقات Plus وMax'), en=('Barakat Rewards', 'Points on every purchase, plus Plus and Max plans'), ui='rew'),
]
def ui(kind, ar):
    t = lambda a, e: a if ar else e
    card = lambda *x: f'<div class="c">{"".join(x)}</div>'
    if kind == 'home':
        return (f'<div class="hero">{t("تخفيضات حتى 70%","Sale up to 70%")}</div><div class="row">' + ''.join(f'<div class="chip">{n}</div>' for n in (t('طبية','Eyeglasses'),t('شمسية','Sun'),t('أطفال','Kids'),t('عدسات','Lenses'))) + '</div><div class="grid">' + '<div class="p"></div>'*4 + '</div>')
    if kind == 'lens':
        return card(f'<b>1. {t("اختر العدسات","Choose your lenses")}</b>', f'<div class="o on"><span>{t("عدسات أساسية","Basic lenses")}</span><i>{t("مشمولة","Included")}</i></div>', f'<div class="o"><span>{t("بلو كت","Blue Cut")}</span><em dir="ltr">+500</em></div>', f'<div class="o"><span>{t("حماية UV","UV protection")}</span><em dir="ltr">+249</em></div>', f'<b>2. {t("الوصفة الطبية","Your prescription")}</b>', f'<div class="o on"><span>{t("لدي وصفة","I have one")}</span></div>')
    if kind == 'tryon':
        return '<div class="face"><div class="gl"></div></div>'
    if kind == 'ins':
        return ''.join(card(f'<b>{i}. {s}</b>') for i, s in enumerate([t('جهّز بطاقتك وهويتك','Card and ID ready'),t('افحص نظرك','Eye test'),t('اختر الإطار والعدسات','Pick frame and lenses'),t('نتحقق من الموافقة','We check approval'),t('ادفع الفرق واستلم','Pay difference, collect')],1))
    if kind == 'book':
        return card(f'<b>{t("اختر الفرع","Choose branch")}</b>', '<div class="o on"><span>Riyadh</span></div>', '<div class="o"><span>Jeddah</span></div>', f'<b>{t("اختر الوقت","Choose time")}</b>', '<div class="row"><div class="chip on">10:00</div><div class="chip">11:00</div><div class="chip">12:00</div></div>')
    return '<div class="hero" style="background:linear-gradient(135deg,%s,%s)">%s</div>' % (RED, MAROON, t('بطاقة العضوية','Member card')) + card(f'<b>Plus</b><em>99</em>') + card(f'<b>Max</b><em>249</em>')
def page(f, lang):
    ar = lang == 'ar'; h, s = f[lang]
    return f'''<!doctype html><html lang="{lang}" dir="{'rtl' if ar else 'ltr'}"><meta charset=utf-8><style>
@font-face{{font-family:A;src:url(fonts/Almarai-Regular.ttf);font-weight:400}}@font-face{{font-family:A;src:url(fonts/Almarai-Bold.ttf);font-weight:700}}@font-face{{font-family:A;src:url(fonts/Almarai-ExtraBold.ttf);font-weight:800}}
*{{box-sizing:border-box;font-family:A}}body{{margin:0;width:1290px;height:2796px;background:linear-gradient(170deg,{RED} 0 46%,#fff 46%);overflow:hidden;position:relative}}
h1{{margin:0;padding:60px 90px 0;color:#fff;font-size:110px;line-height:1.3;font-weight:800;text-align:center}}p{{margin:30px 110px 0;color:#FBE3E4;font-size:52px;text-align:center;line-height:1.5}}
.lg{{display:block;width:760px;margin:110px auto 0}}
.ph{{position:absolute;left:215px;top:700px;width:860px;height:1900px;border-radius:110px;background:#fff;border:22px solid #1E1415;box-shadow:0 50px 120px rgba(59,2,4,.35);padding:60px 44px;overflow:hidden;background:#FAF8F4}}
.hero{{height:380px;border-radius:44px;background:{MAROON};color:#fff;font-size:80px;font-weight:800;display:flex;align-items:center;justify-content:center;margin-bottom:34px;border-bottom:10px solid {GOLD}}}
.row{{display:flex;gap:20px;margin:20px 0}}.chip{{padding:26px 40px;border-radius:99px;background:#fff;border:3px solid #ECE7DF;font-size:44px}}.chip.on{{background:{RED};color:#fff}}
.grid{{display:grid;grid-template-columns:1fr 1fr;gap:24px}}.p{{height:380px;border-radius:36px;background:#fff;border:3px solid #ECE7DF}}
.c{{background:#fff;border-radius:44px;padding:44px;margin-bottom:28px;font-size:52px;display:flex;flex-direction:column;gap:26px;box-shadow:0 14px 40px rgba(59,2,4,.08)}}b{{font-weight:800;color:{MAROON}}}
.o{{display:flex;justify-content:space-between;align-items:center;border:4px solid #ECE7DF;border-radius:30px;padding:30px;font-size:46px}}.o.on{{border-color:{RED};background:#FDECEC}}.o i{{font-style:normal;color:#1F9D55;font-weight:800}}.o em,.c>em{{font-style:normal;color:{RED};font-weight:800}}
.face{{height:1400px;border-radius:60px;background:linear-gradient(#e9d9c8,#c9a98b);position:relative}}.gl{{position:absolute;left:12%;right:12%;top:36%;height:200px;border:16px solid #1E1415;border-radius:90px;box-shadow:0 0 0 6px {RED}}}
</style><body><img class=lg src=brand/logo-lockup-white.png><h1>{h}</h1><p>{s}</p><div class="ph">{ui(f['ui'], ar)}</div></body></html>'''
async def main():
    from playwright.async_api import async_playwright
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1290, 'height': 2796})
        for i, f in enumerate(FR, 1):
            for lang in ('ar', 'en'):
                name = f'{i:02d}-{f["k"]}-{lang}'
                open(f'{D}/{name}.html', 'w', encoding='utf-8').write(page(f, lang))
                await pg.goto(f'file://{D}/{name}.html'); await pg.wait_for_timeout(300)
                await pg.screenshot(path=f'{D}/{name}.png')
        await b.close()
asyncio.run(main())
