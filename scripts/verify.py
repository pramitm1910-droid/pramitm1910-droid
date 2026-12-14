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
