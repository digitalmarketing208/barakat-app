# Builds "Barakat Sans": Almarai (Arabic) + Outfit (Latin, digits, punctuation) in one family, so RN renders the
# design's Almarai/Outfit pairing without per-run font switching. Both fonts are OFL; the merged font is renamed.
import sys, os
from fontTools.ttLib import TTFont
from fontTools.ttLib.scaleUpem import scale_upem
from fontTools.merge import Merger
from fontTools import subset
SRC='/home/claude/uiux/assets/fonts'; OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True)
pairs={'Regular':('Almarai-Regular','Outfit-400'),'Medium':('Almarai-Regular','Outfit-500'),'Bold':('Almarai-Bold','Outfit-600'),'ExtraBold':('Almarai-ExtraBold','Outfit-600')}
LATIN=list(range(0x20,0x250))+[0x2013,0x2014,0x2018,0x2019,0x201C,0x201D,0x2022,0x2026,0x20AC,0x2122,0x2212,0x00D7,0x2192,0x2190,0x00B7]
for name,(ar,la) in pairs.items():
    a=TTFont(f'{SRC}/{ar}.ttf'); l=TTFont(f'{SRC}/{la}.ttf')
    if 'fvar' in l: 
        from fontTools.varLib.instancer import instantiateVariableFont
        l=instantiateVariableFont(l,{'wght':int(la.split('-')[1])})
    up=a['head'].unitsPerEm
    if l['head'].unitsPerEm!=up: scale_upem(l,up)
    # Outfit: keep Latin only
    o=subset.Options(); o.layout_features=['*']; o.name_IDs=['*']; o.notdef_outline=True; o.glyph_names=False
    s=subset.Subsetter(o); s.populate(unicodes=LATIN); s.subset(l)
    # Almarai: drop the Latin that Outfit provides (keep Arabic + its own punctuation not in Outfit)
    lu=set(l.getBestCmap().keys())
    keep=[u for u in a.getBestCmap().keys() if u not in lu]
    o2=subset.Options(); o2.layout_features=['*']; o2.name_IDs=['*']; o2.notdef_outline=True; o2.glyph_names=False
    s2=subset.Subsetter(o2); s2.populate(unicodes=keep); s2.subset(a)
    a.save('/tmp/_a.ttf'); l.save('/tmp/_l.ttf')
    m=Merger().merge(['/tmp/_a.ttf','/tmp/_l.ttf'])
    fam='Barakat Sans'
    for rec in m['name'].names:
        if rec.nameID in (1,16): rec.string=fam
        elif rec.nameID in (2,17): rec.string=name
        elif rec.nameID==4: rec.string=f'{fam} {name}'
        elif rec.nameID==6: rec.string=f'BarakatSans-{name}'
        elif rec.nameID==3: rec.string=f'BarakatSans-{name}-2.6'
    m.save(f'{OUT}/BarakatSans-{name}.ttf'); print(name, len(m.getBestCmap()), os.path.getsize(f'{OUT}/BarakatSans-{name}.ttf'))
