"""The public calendar in weekly columns, Sunday at the back."""
from datetime import date
from PIL import Image,ImageDraw,ImageFilter,ImageColor
def paint(folder,days,theme):
    dark=theme=='dark'
    w,h=1200,426
    bg,base,low,high=('#0b1020','#273146','#75acff','#3cf3cb') if dark else ('#f2f6fd','#cdd9ec','#4264d4','#008877')
    rgb=ImageColor.getrgb
    def mix(a,b,t):return tuple(round(x*(1-t)+y*t) for x,y in zip(a,b))
    off=(date.fromisoformat(days[0][0]).weekday()+1)%7
    dx=1070/((off+len(days)-1)//7)
    peak=max(1,max(n for _,n in days))
    blocks=[]
    for i,(day,n) in enumerate(days):
        col,row=divmod(i+off,7)
        x=99+col*dx-row*11
        y=154+col*dx*.137+row*16
        blocks.append((y,x,n,round(132*n/peak,3)))
    im=Image.new('RGB',(2*w,2*h),bg)
    glow=Image.new('RGBA',im.size)
    d=ImageDraw.Draw(glow)
    for y,x,n,z in blocks:
        if n:
            r=46+z/2
            d.ellipse((2*x-r,2*(y-z)-r,2*x+r,2*(y-z)+r),fill=(*rgb(high if n==peak else low),115 if dark else 60))
    glow=glow.filter(ImageFilter.GaussianBlur(44))
    im.paste(glow,mask=glow)
    d=ImageDraw.Draw(im,'RGBA')
    for y,x,n,z in sorted(blocks):
        def poly(*pts,c):d.polygon([(round(2*(x+a)),round(2*(y+b))) for a,b in pts],fill=c)
        l,t=dx*.458,dx*.137*.458
        a,b,c,e=(-l+5,-t-7.3),(l+5,t-7.3),(l-5,t+7.3),(-l-5,-t+7.3)
        cap=mix(rgb(low),rgb(high),(n/peak)**.65) if n else rgb(base)
        lift=lambda p:(p[0],p[1]-z)
        if n:
            for p,q,k in [(e,c,.57),(c,b,.35)]:
                poly(p,q,lift(q),lift(p),c=mix(rgb(bg),cap,k))
                for j in range(1,n) if n<22 else range(1,22):
                    v=z*j/min(n,22)
                    d.line([(round(2*(x+i)),round(2*(y+f-v))) for i,f in [p,q]],fill=(*cap,175),width=2)
        poly(*map(lift,[a,b,c,e]),c=cap)
    im.resize((w,h),Image.Resampling.LANCZOS).save(folder/f'year-{theme}.png')
    return blocks
