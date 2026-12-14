"""One geometry pass per theme. SVG is the static master; GIF is a finite scan."""
from PIL import Image,ImageDraw
from datetime import date
def generate(base,days):
    for dark in (False,True):
        mode='dark' if dark else 'light'
        bg,basecolor,shade,mid,hi,top=('#121520','#242b40','#394169','#8071ec','#5bd5de','#9efcdf') if dark else ('#f1f2fa','#dbe0ef','#abb6ce','#6149bb','#0a868a','#00605e')
        for kind in ('skyline','aurora'):
            history=days
            if kind=='skyline':days=history[-91:]
            tall=kind=='skyline'
            w,h=1120,410 if tall else 220
            dest=base/'assets'/f'{kind}-{mode}'
            im=Image.new('RGB',(w*2,h*2),bg);d=ImageDraw.Draw(im)
            parts=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><title>{days[0][0]} to {days[-1][0]} · {sum(n for _,n in days)} contributions</title><rect width="100%" height="100%" fill="{bg}"/>']
            def poly(points,fill):
                d.polygon([(round(2*x),round(2*y)) for x,y in points],fill)
                parts.append('<polygon points="'+' '.join(f'{x:.1f},{y:.1f}' for x,y in points)+f'" fill="{fill}"/>')
            peak=max(1,max(n for _,n in days)); dots=[]
            start=0 if tall else (date.fromisoformat(days[0][0]).weekday()+1)%7
            cells=[(*divmod(i+start,7),day,n) for i,(day,n) in enumerate(days)]
            for col,row,day,n in sorted(cells,key=lambda v:v[0]+v[1]*3):
                parts.append(f'<g><title>{day} · {n}</title>')
                color=basecolor if not n else mid if n/peak<.32 else hi if n<peak else top
                if tall:
                    x=344+57*col-42*row;y=160+8*col+20*row
                    z=6+135*n/peak
                    a,b,c,e=[(x+dx,y+dy-z) for dx,dy in [(-7,-12),(44,-5),(7,12),(-44,5)]]
                    for p,q,paint in [(e,c,mid if n else shade),(c,b,shade if n else basecolor)]:
                        poly([p,q,(q[0],q[1]+z),(p[0],p[1]+z)],paint)
                    poly([a,b,c,e],color if n else shade)
                    if n:
                        for j in range(5,int(z)-1,6):
                            poly([(c[0]+2,c[1]+j),(b[0]-2,b[1]+j+2),(b[0]-2,b[1]+j+3),(c[0]+2,c[1]+j+1)],hi)
                    dots.append((x,y-z))
                else:
                    x,y=40+19.8*col,42+20*row
                    poly([(x,y),(x+17,y),(x+17,y+17),(x,y+17)],color)
                    dots.append((x+8,y+8))
                parts.append('</g>')
            svg=''.join(parts)+'</svg>\n'
            dest.with_suffix('.svg').write_text(svg)
            if tall:(base/'docs'/'art'/f'skyline-{mode}.svg').write_text(svg)
            img=im.resize((w,h),Image.Resampling.LANCZOS)
            img.save(dest.with_suffix('.png'))
            frames=[]
            for i in range(30):
                frame=img.copy();draw=ImageDraw.Draw(frame)
                for x,y in dots:
                    if abs(x-38*i)<21:draw.ellipse((x-3,y-3,x+3,y+3),fill=top)
                frames.append(frame)
            days=history
            frames.append(img)
            frames[0].save(dest.with_suffix('.gif'),save_all=True,append_images=frames[1:],duration=90,disposal=1)
