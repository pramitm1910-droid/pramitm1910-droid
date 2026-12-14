"""One point per public day in GitHub's Sunday-first week grid."""
from datetime import date
from math import sqrt, sin, pi
from random import Random
from PIL import Image, ImageDraw, ImageFont, ImageColor

W,H=1440,326
MONTHS='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split()
rgb=ImageColor.getrgb

def mix(a,b,t):
    return '#%02x%02x%02x'%tuple(round(x+(y-x)*t) for x,y in zip(rgb(a),rgb(b)))

def render(folder,days,theme):
    dark=theme=='dark'
    bg,ink,dot=('#080d1c','#f0f6ff','#8095bb') if dark else ('#f6f9ff','#102341','#7084a1')
    a,b=('#9488ff','#43efcf') if dark else ('#5e62df','#007783')
    start=(date.fromisoformat(days[0][0]).weekday()+1)%7
    dx=1316/((len(days)-1+start)//7)
    points=[]
    for i,(day,n) in enumerate(days):
        col,row=divmod(start+i,7)
        points.append((day,n,round(83+dx*col),69+row*35))
    active=[p for p in points if p[1]]
    peak=max([1]+[p[1] for p in active])
    svg=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img">',
         f'<title>Contribution map · {days[0][0]} to {days[-1][0]} · {sum(p[1] for p in active)} contributions</title>',
         '<desc>Weeks run left to right. Brighter, larger stars show higher counts. Lines join successive active dates within ten days in one month.</desc>',
         f'<rect width="{W}" height="{H}" fill="{bg}"/>']
    # The raster and vector versions share geometry. Supersample the still before animating.
    im=Image.new('RGB',(2*W,2*H),bg)
    d=ImageDraw.Draw(im,'RGBA')
    def glow(x,y,rx,ry,color,strength):
        ident='g'+str(len(svg))
        svg.append(f'<defs><radialGradient id="{ident}"><stop stop-color="{color}"/><stop offset=".45" stop-color="{color}" stop-opacity=".30"/><stop offset="1" stop-color="{color}" stop-opacity="0"/></radialGradient></defs><ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="url(#{ident})" opacity="{strength}"/>')
        mask=Image.radial_gradient('L').point([round(255*strength*(1-i/255)**2) for i in range(256)]).resize((4*rx,4*ry))
        im.paste(rgb(color),(2*(x-rx),2*(y-ry),2*(x+rx),2*(y+ry)),mask)
    def circle(x,y,r,c,alpha=1):
        d.ellipse((2*(x-r),2*(y-r),2*(x+r),2*(y+r)),fill=(*rgb(c),round(255*alpha)))
        svg.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" opacity="{alpha}"/>')
    def label(x,y,s):
        c=mix(bg,ink,.83)
        d.text((x*2,y*2),s,font=ImageFont.load_default(size=44),fill=c,anchor='mm')
        svg.append(f'<text x="{x}" y="{y+7}" fill="{c}" font-family="system-ui,sans-serif" font-size="22" text-anchor="middle">{s}</text>')
    # Very low-contrast dust is never drawn as a data star.
    for x,y,rx,ry,c,k in [(232,251,484,198,'#5541bf',.21),(515,169,318,128,'#433edc',.18),
                           (711,113,390,156,'#784bef',.21),(911,118,298,139,'#037cc6',.22),
                           (1230,214,410,198,'#2157cc',.29),(1397,129,180,242,'#14b2be',.21)]:
        glow(x,y,rx,ry,c,k if dark else round(k*.45,3))
    # A narrow, diffuse band adds depth behind the data without inventing stars.
    for j in range(29):
        cx=32+49*j
        cy=round(162+66*sin(j*.25+.86)+18*sin(j*.59))
        glow(cx,cy,118,round(40+12*sin(j*.44)),mix('#794be0','#259de5',j/28),.065 if dark else .032)
    dust=Random(31)
    for _ in range(430):
        x,y=dust.randrange(W),dust.randrange(H)
        d.point((2*x,2*y),fill=(*rgb(ink),55))
        svg.append(f'<circle cx="{x}" cy="{y}" r=".65" fill="{ink}" opacity=".19"/>')
    for row,name in [(1,'Mon'),(3,'Wed'),(5,'Fri')]:
        label(35,69+row*35,name)
    last=-100
    for i,(day,n,x,y) in enumerate(points):
        if (i==0 or (y==69 and int(day[-2:])<=7)) and x-last>=60:
            if not i and any(p[0][:7]!=day[:7] and p[3]==69 and p[2]-x<60 for p in points[1:21]):continue
            label(x,28,MONTHS[int(day[5:7])-1])
            last=x
    # One larger nebula for each active week. Density cannot saturate the sky.
    for x in sorted({p[2] for p in active}):
        week=[p for p in active if p[2]==x]
        cy=round(sum(p[3]*p[1] for p in week)/sum(p[1] for p in week))
        glow(x,cy,91,128,a,.23 if dark else .13)
    for day,n,x,y in active:
        v=sqrt(n/peak)
        glow(x,y,round(23+v*22),round(23+v*22),mix(a,b,v),.65 if dark else .32)
    for (prev,pn,px,py),(day,n,x,y) in zip(active,active[1:]):
        gap=(date.fromisoformat(day)-date.fromisoformat(prev)).days
        if day[:7]!=prev[:7] or gap>10:continue
        opacity=round(.75-.035*gap,3)
        c=mix(a,ink,.67)
        d.line((2*px,2*py,2*x,2*y),fill=(*rgb(c),round(255*opacity)),width=3)
        svg.append(f'<line x1="{px}" y1="{py}" x2="{x}" y2="{y}" stroke="{c}" opacity="{opacity}" stroke-width="1.5"/>')
    flashes=[]
    for day,n,x,y in points:
        svg.append(f'<g><title>{day} · {n}</title>')
        if n:
            v=sqrt(n/peak)
            c=mix(mix(a,b,v),ink,.26 if dark else .39)
            r=round(3.7+4.5*v,2)
            ray=round(8+4*v)
            pts=[(x,y-ray-2),(x+2,y-2),(x+ray,y),(x+2,y+2),(x,y+ray+2),(x-2,y+2),(x-ray,y),(x-2,y-2)]
            d.polygon([(2*u,2*w) for u,w in pts],fill=c)
            svg.append('<polygon fill="'+c+'" points="'+' '.join(f'{u},{w}' for u,w in pts)+'"/>')
            circle(x,y,r,c)
            circle(x,y,round(r*.57,2),ink)
            flashes.append((x,y,c,r))
        else:circle(x,y,2.55,dot,.83)
        svg.append('</g>')
    path=folder/f'map-{theme}'
    path.with_suffix('.svg').write_text('\n'.join(svg+['</svg>'])+'\n')
    still=im.resize((W,H),Image.Resampling.LANCZOS)
    palette=still.quantize(colors=256)
    still=still.quantize(palette=palette,dither=Image.Dither.FLOYDSTEINBERG).convert("RGB")
    frames=[]
    for t in range(37):
        frame=still.copy()
        brush=ImageDraw.Draw(frame,'RGBA')
        for i,(x,y,c,r) in enumerate(flashes):
            # A single sweep in chronological order. Never move or remove a date.
            phase=(t-4-28*i/max(1,len(flashes)-1))/4
            if abs(phase)>=1:continue
            intensity=sin((phase+1)*pi/2)**2
            length=round(9+intensity*6)
            for u,v in [(length,0),(0,length+2)]:
                brush.line((x-u,y-v,x+u,y+v),fill=(*rgb(ink),round(240*intensity)),width=1)
            s=r*(.57+.39*intensity)
            brush.ellipse((x-s,y-s,x+s,y+s),fill=ink)
        frames.append(frame.quantize(palette=palette,dither=Image.Dither.NONE))
    frames[0].save(path.with_suffix('.gif'),save_all=True,append_images=frames[1:],duration=110,disposal=1,optimize=False)
