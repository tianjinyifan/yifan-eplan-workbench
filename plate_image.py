"""Export the current mounting plate independently of viewport zoom."""
from PIL import Image,ImageDraw,ImageFont


def render_plate(p,out):
    w,h=p.get('plate') or (p['w']-50,p['h']-50)
    scale=min(5,9000/max(w,h), (35000000/(w*h))**.5)
    board=Image.new('RGB',(round(w*scale),round(h*scale)),'white')
    draw=ImageDraw.Draw(board)
    def font(px):return ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf',max(8,round(px*scale)))
    for d in sorted(p['items'],key=lambda t:-t['k']):
        if d['f']!=1:continue
        x,y,a,b=[round(d[k]*scale) for k in ['x','y','w','h']]
        fill={17:'#e2e9ee',18:'#cdd6df'}.get(d['k'],'#f4f7fa')
        draw.rectangle((x,y,x+a,y+b),fill=fill,outline='#456078',width=max(1,round(scale*.5)))
        if d['k']<17:
            draw.rectangle((x,y,x+a,y+min(b,round(4*scale))),fill='#386b9a')
        if d['k']>=17:continue
        tag=d['id'];ink='#142844';cx=x+a//2
        if d['w']<20:
            face=font(3.9);t=Image.new('RGBA',(round(face.getlength(tag))+5,round(scale*5)+4));ImageDraw.Draw(t).text((1,t.height/2),tag,anchor='lm',font=face,fill=ink);t=t.transpose(Image.Transpose.ROTATE_90);board.paste(t,(cx-t.width//2,y-t.height-2),t)
        else:
            below=d.get('plugInto') or y<scale*11
            draw.text((cx,y+b+scale if below else y-scale),tag,anchor='mt' if below else 'mb',font=font(min(9,d['w']*1.45/len(tag))),fill=ink)
    board.save(out,format='PNG',dpi=(scale*25.4,)*2)
