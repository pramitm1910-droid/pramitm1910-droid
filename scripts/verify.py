"""Offline checks before committing generated artifacts. Never use credentials."""
from datetime import date
from pathlib import Path
from PIL import Image
import json,re,xml.etree.ElementTree as ET
root=Path(__file__).resolve().parents[1]
docs=root/'docs'
data=json.loads((docs/'daily.json').read_text())
days=data.pop('days')
assert 365<=len(days)<=372
assert all(isinstance(n,int) and n>=0 for _,n in days)
assert all((date.fromisoformat(y[0])-date.fromisoformat(x[0])).days==1 for x,y in zip(days,days[1:]))
assert data==json.loads((docs/'activity.json').read_text())
assert data==json.loads(re.search("data-series='([^']+)'",(docs/'index.html').read_text())[1])
assert {**data,'days':days}==json.loads((docs/'universe/data.js').read_text().split('=',1)[1].strip()[:-1])
assert list(data['weekly'])==[sum(v for _,v in days[i:i+7]) for i in range(len(days)-91,len(days),7)]
assert sum(data['weekly'])==data['contributions']
assert sum(n>0 for _,n in days[-91:])==data['activeDays']
assert sum(data['languages'].values())==data['publicRepositories']
assert data['start']==days[-91][0] and data['end']==days[-1][0]
for kind in ('aurora','skyline'):
    for theme in ('light','dark'):
        dest=root/'assets'/f'{kind}-{theme}'
        expected=days if kind=='aurora' else days[-91:]
        svg=dest.with_suffix('.svg')
        titles=ET.parse(svg).findall('.//{*}g/{*}title')
        assert sorted(i.text for i in titles)==[f'{d} · {n}' for d,n in expected]
        if kind=='skyline':assert svg.read_bytes()==(docs/'art'/svg.name).read_bytes()
        for suffix in ['.gif','.png']:
            with Image.open(dest.with_suffix(suffix)) as image:
                assert image.size==(1120,410 if kind=='skyline' else 220)
                if suffix=='.gif':
                    assert image.n_frames>20 and 'loop' not in image.info
                    for i in range(image.n_frames):image.seek(i);image.load()
                else:image.verify()
for page in (root/'README.md',docs/'index.html'):
    for ref in re.findall(r'(?:href="|src="|srcset="|\]\()([^)"]+)',page.read_text()):
        if not ref.startswith(('https://','#')):assert (page.parent/ref).is_file(),ref
print('Verified',len(days),'consecutive dates through',days[-1][0],sum(n for _,n in days),'contributions')
print('Verified both themes, all 12 generated skyline and heatmap assets, language totals, weekly counts and local links')
folder=root/'assets/orbit'
stars=json.loads((folder/'stars.json').read_text())
assert [s[:2] for s in stars]==[d for d in days[-91:] if d[1]]
assert len(set((s[2],s[3]) for s in stars))==len(stars)
assert f"**{sum(n for _,n in days)} contributions** on **{sum(n>0 for _,n in days)} active days**" in (root/'README.md').read_text()
for theme in ('light','dark'):
    for ext in ('gif','png'):
        with Image.open(folder/f'galaxy-{theme}.{ext}') as im:
            assert im.size==(1200,352)
            if ext=='gif':
                assert 'loop' not in im.info
                if stars:assert im.n_frames>1
                for i in range(im.n_frames):im.seek(i);im.load()
            else:im.verify()
print('Verified constellation dates, counts, stills and animated sequences')

for theme in ('light','dark'):
    with Image.open(folder/f'year-{theme}.png') as im:
        assert im.size==(1200,426)
        im.verify()
assert f'{days[0][0]} – {days[-1][0]}' in (root/'README.md').read_text()

# Validate all dates, including zeroes, independently of the renderer.
import math
offset=(date.fromisoformat(days[0][0]).weekday()+1)%7
weeks=(offset+len(days)-1)//7
coords=[(round(83+1316*((offset+i)//7)/weeks),69+35*((offset+i)%7)) for i in range(len(days))]
lit=[i for i,(_,n) in enumerate(days) if n]
expected=[(*coords[i],*coords[j]) for i,j in zip(lit,lit[1:]) if j-i<=10 and days[i][0][:7]==days[j][0][:7]]
assert 'celestial-dark-map.gif' in (root/'README.md').read_text() and 'skyline' not in (root/'README.md').read_text().lower()
for theme in ('light','dark'):
    tree=ET.parse(folder/f'map-{theme}.svg')
    groups=tree.findall('./{*}g')
    assert len(groups)==len(days)
    for group,(day,n),(x,y) in zip(groups,days,coords):
        assert group.find('{*}title').text==f'{day} · {n}'
        point=group.find('{*}circle')
        assert (int(point.get('cx')),int(point.get('cy')))==(x,y)
        assert (group.find('{*}polygon') is not None)==bool(n)
        radius=3.7+4.5*math.sqrt(n/max(c for _,c in days)) if n else 2.55
        assert abs(float(point.get('r'))-radius)<.006
    assert [tuple(int(line.get(k)) for k in ('x1','y1','x2','y2')) for line in tree.findall('./{*}line')]==expected
    assert 15<=len(tree.findall('./{*}text'))<=16
    gif=folder/f'map-{theme}.gif'
    assert gif.stat().st_size<2000000
    with Image.open(gif) as im:
        assert im.size==(1440,326) and 'loop' not in im.info
        if lit:assert im.n_frames>1
        initial=im.convert('RGB').tobytes()
        duration=0
        for i in range(im.n_frames):
            im.seek(i)
            im.load()
            duration+=im.info.get('duration',0)
        assert duration<=5000 and initial==im.convert('RGB').tobytes()
        print(theme,len(lit),'stars,',len(expected),'links,',im.n_frames,'frames,',duration,'ms')

from forms import FORMS
import hashlib
for key in FORMS:
    for mode in ('light','dark'):
        total=0
        for kind,size in [('hero',(1200,404)),('map',(1440,326)),('worlds',(1200,292))]:
            asset=docs/'sky'/f'{key}-{mode}-{kind}'
            tree=ET.parse(asset.with_suffix('.svg'))
            assert (int(tree.getroot().get('width')),int(tree.getroot().get('height')))==size
            assert not tree.findall('.//{*}script')
            if kind=='map':
                groups=tree.findall('./{*}g')
                assert [g.find('{*}title').text for g in groups]==[f'{day} · {n}' for day,n in days]
                for g,(x,y),(_,n) in zip(groups,coords,days):
                    pt=g.find('{*}circle')
                    assert (int(pt.get('cx')),int(pt.get('cy')))==(x,y)
                    assert (g.find('{*}polygon') is not None)==bool(n)
                    assert abs(float(pt.get('r'))-(3.7+4.5*math.sqrt(n/max(v for _,v in days)) if n else 2.55))<.006
                links=[]
                for line in tree.findall('./{*}polyline'):
                    if line.get('stroke-width')!='1.4':continue
                    pts=line.get('points').split()
                    links.append(tuple(float(i) for v in [pts[0],pts[-1]] for i in v.split(',')))
                assert links==expected
            else:
                assert tree.find('{*}image').get('{http://www.w3.org/1999/xlink}href').startswith('data:image/jpeg;base64,')
            gif=asset.with_suffix('.gif')
            total+=gif.stat().st_size
            with Image.open(gif) as im:
                assert im.size==size and 'loop' not in im.info
                duration=0
                unique=set()
                for i in range(im.n_frames):
                    im.seek(i)
                    duration+=im.info['duration']
                    unique.add(hashlib.sha256(im.convert('RGB').tobytes()).digest())
                assert 0<duration<5000 and len(unique)>5
        print(key,mode,'verified 3 GIFs and 3 stills,',total,'animated bytes')
