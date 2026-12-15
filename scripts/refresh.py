"""Refresh the public snapshot. No token, external packages or private data."""
from html.parser import HTMLParser
from datetime import date,timedelta,datetime,timezone
from pathlib import Path
import subprocess,json,re
BASE=Path(__file__).resolve().parents[1]
USER='pramitm1910-droid'
def get(url):
    return subprocess.check_output(['curl','-q','-fsS','--retry','2','--max-time','30','-H','Accept-Language: en-US',url],text=True)
class Calendar(HTMLParser):
    def __init__(self):
        super().__init__()
        self.cells,self.values,self.key={},{},None
    def handle_starttag(self,t,attrs):
        a=dict(attrs)
        if t=='td' and 'data-date' in a:
            self.cells[a['id']]=date.fromisoformat(a['data-date'])
        if t=='tool-tip':self.key=a.get('for')
    def handle_data(self,data):
        if self.key:
            m=re.match(r'(No|[0-9,]+) contributions? on ',data.strip())
            if m:self.values[self.key]=int(m[1].replace(',','')) if m[1]!='No' else 0
    def handle_endtag(self,t):
        if t=='tool-tip':self.key=None

def collect():
    cal=Calendar()
    cal.feed(get('https://github.com/users/'+USER+'/contributions'))
    days={day:cal.values[k] for k,day in cal.cells.items()}
    end=max(days)
    today=datetime.now(timezone.utc).date()
    if not -1<=(today-end).days<=2:raise ValueError('Stale calendar')
    from collections import Counter
    if len(days)<365 or len(days)>372 or len(days)!=(end-min(days)).days+1 or any(n<0 for n in days.values()):
        raise ValueError('Incomplete calendar')
    calendar=[[d.isoformat(),days[d]] for d in sorted(days)]
    start=end-timedelta(days=90)
    series=[days[start+timedelta(days=i)] for i in range(91)]
    repos=[]
    for page in range(1,101):
        batch=json.loads(get(f'https://api.github.com/users/{USER}/repos?type=owner&per_page=100&page={page}'))
        if not isinstance(batch,list):raise ValueError('Repository list unavailable')
        repos+=batch
        if len(batch)<100:break
    if not repos or any(x['private'] or x['owner']['login']!=USER for x in repos):raise ValueError('Unexpected repository')
    if len({x['id'] for x in repos})!=len(repos):raise ValueError('Duplicate repository')
    return dict(calendar=calendar,languages=dict(sorted(Counter(x.get("language") or "Unclassified" for x in repos).items())),start=str(start),end=str(end),publicRepositories=len(repos),stars=sum(x['stargazers_count'] for x in repos),contributions=sum(series),activeDays=sum(x>0 for x in series),weekly=[sum(series[i:i+7]) for i in range(0,91,7)])
def graphic(s,dark):
    bg,ink,muted,grid,accent,peak=('#141621','#f5f4ff','#b6bbd4','#303343','#ac9fff','#71ead5') if dark else ('#f1f2fa','#191b30','#525876','#d7d9e8','#6455cc','#08766e')
    a=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 390" width="1120" height="390"><title>GitHub activity from {s["start"]} to {s["end"]}, {s["contributions"]} contributions</title><rect width="1120" height="390" rx="26" fill="{bg}"/>']
    def label(x,y,text,size,color,weight=400):
        a.append(f'<text x="{x}" y="{y}" font-family="Helvetica Neue,Arial,sans-serif" font-weight="{weight}" font-size="{size}" fill="{color}">{text}</text>')
    for i,(name,key) in enumerate([('Contributions','contributions'),('Active days','activeDays'),('Public repos','publicRepositories'),('Stars received','stars')]):
        label(42+263*i,77,s[key],54,ink,650)
        label(42+263*i,114,name,26,muted)
    w=s['weekly'];top=max(1,max(w))
    for i,n in enumerate(w):
        x=65+i*82
        y=303-round(126*n/top)
        if not max(w) or i!=w.index(top):label(x-7,273 if n<4 else y-14,n,24,muted)
        c=peak if n==top and n>0 else accent
        a.append(f'<g><title>Week {i+1} · {n}</title><path d="M{x} 303V{y}" stroke="{c}" stroke-linecap="round" stroke-width="15"/><circle cx="{x}" cy="{y}" r="{8 if n else 7}" fill="{c if n else grid}"/></g>')
    if max(w):
        x=max(44,min(946,65+w.index(top)*82-18))
        label(x,157,f'Peak  {top}',23,peak,600)
    label(42,358,s['start'],23,muted)
    label(382,358,'13 weeks of contributions',24,ink,500)
    label(947,358,s['end'],23,muted)
    return ''.join(a)+'</svg>\n'
if __name__=='__main__':
    data=collect()
    from daily_gate import cycle
    if data['end'] < cycle(datetime.now(timezone.utc)):
        raise ValueError('Public dates have not caught up to the current daily cycle')
    from art import generate
    calendar=data.pop('calendar')
    snapshot=dict(days=calendar,**data)
    generate(BASE,calendar)
    from constellations import render
    render(BASE,calendar,data)
    output={BASE/'docs'/'universe'/'data.js':'globalThis.ContourSnapshot='+json.dumps(snapshot,separators=(',',':'))+';\n',
            BASE/'docs'/'daily.json':json.dumps(snapshot,indent=2)+'\n',BASE/'docs'/'activity.json':json.dumps(data,indent=2)+'\n'}
    index=BASE/'docs'/'index.html'
    inline=json.dumps(data,separators=(',',':'))
    page,n=re.subn(r"data-series='[^']*'", "data-series='"+inline+"'",index.read_text())
    if n!=1:raise ValueError('Missing activity chart')
    output[index]=page
    for mode in ['light','dark']:
        output[BASE/'assets'/('activity-'+mode+'.svg')]=graphic(data,mode=='dark')
    for path,content in output.items():
        tmp=path.with_suffix('.tmp')
        tmp.write_text(content,encoding='utf-8')
        tmp.replace(path)
    print(data)
