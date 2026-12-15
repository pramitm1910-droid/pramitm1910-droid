"""Plot one star per active day. Dust in the background is decoration."""
from math import sin,cos,sqrt
from PIL import Image,ImageDraw,ImageFilter
import json,re
def render(base,days,stats):
    folder=base/'assets/orbit'
    dates=days[-91:]
    # Weeks run left to right. Alternate the vertical direction for continuity.
    stars=[]
    for i,(day,count) in enumerate(dates):
        if not count:continue
        week,row=divmod(i,7)
        track=row if week%2 else 6-row
        x=533+week*50+round(10*sin(i*1.51))
        y=round(80+track*34+27*sin(week*.7+1.4)+9*cos(i*2.3))
        stars.append((day,count,x,y))
    assert sum(s[1] for s in stars)==stats['contributions'] and len(stars)==stats['activeDays']
    assert all(15<x<1184 and 15<y<337 for _,_,x,y in stars)
    (folder/'stars.json').write_text(json.dumps(stars,indent=1)+'\n')
    for theme in ('dark','light'):
        from observatory import render as draw_map
        draw_map(folder,days,theme)
        from forms import FORMS
        for key in FORMS:
            draw_map(base/'docs/sky',days,theme,key)
        from towers import paint
        paint(folder,days,theme)
        dark=theme=='dark'
        im=Image.open(folder/f'field-{theme}.png').convert('RGB')
        halo=Image.new('RGBA',im.size)
        brush=ImageDraw.Draw(halo)
        points=[]
        for day,count,x,y in stars:
            r=2.5+min(6,sqrt(count)*1.5)
            color=(112,255,218) if dark else (19,63,183)
            brush.ellipse((x-1.45*r,y-1.45*r,x+1.45*r,y+1.45*r),fill=(*color,210))
            points.append((day,x,y,r))
        if points:
            halo=halo.filter(ImageFilter.GaussianBlur(6));im.paste(halo,mask=halo)
        d=ImageDraw.Draw(im,'RGBA')
        for p,q in zip(points,points[1:]):
            if p[0][:7]==q[0][:7]:
                d.line([p[1:3],q[1:3]],fill=(204,245,255,145) if dark else (30,58,135,175),width=2)
        def star(d,x,y,r,pulse):
            core=(255,255,248) if dark else (23,47,122)
            edge=(100,247,225) if dark else (62,70,193)
            halo=(19,42,77) if dark else (237,246,255)
            for dx,dy in [(1,0),(0,1)]:
                d.line((x-dx*r*2.1,y-dy*r*2.1,x+dx*r*2.1,y+dy*r*2.1),fill=edge,width=2)
            d.ellipse((x-r,y-r,x+r,y+r),fill=core,outline=halo,width=1)
            if pulse:d.ellipse((x-r-4,y-r-4,x+r+4,y+r+4),outline=edge,width=1)
        for day,x,y,r in points:star(d,x,y,r,False)
        im.save(folder/f'galaxy-{theme}.png')
        # A common palette and one four-second sweep, ending on the still image.
        pal=im.quantize(colors=250)
        frames=[]
        for j in range(41):
            frame=im.copy();d=ImageDraw.Draw(frame)
            for i,(_,x,y,r) in enumerate(points):
                power=max(0,1-abs(j-3-i*33/max(len(points)-1,1))/3)
                if power>0:star(d,x,y,r+power*4,True)
            frames.append(frame.quantize(palette=pal,dither=Image.Dither.NONE))
        frames[0].save(folder/f'galaxy-{theme}.gif',save_all=True,append_images=frames[1:],duration=100,disposal=1,optimize=False)
    readme=base/'README.md'
    text=(f"**{sum(n for _,n in days)} contributions** on **{sum(n>0 for _,n in days)} active days** · "
          f"[{days[0][0]} – {days[-1][0]}](docs/daily.json)")
    page,n=re.subn('<!-- constellation:start -->.*?<!-- constellation:end -->','<!-- constellation:start -->\n\n'+text+'\n\n<!-- constellation:end -->',readme.read_text(),flags=re.S)
    if n!=1:raise ValueError('Missing statistics marker')
    readme.write_text(page)
