"""Generate diffuse maps for the two sheets, then bake the Blender props.
From the Cocos project: python artSource/cabinet/desk.py [path to blender.exe]
Requires Pillow, numpy and a local Kai font. No font files are packaged with the game.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import math, numpy as np, random, os, subprocess, sys, shutil

HERE = Path(__file__).resolve().parent
S = 5
rng = np.random.default_rng(193)
random.seed(328)
def stock(w,h,base):
    """Long mulberry fibres, sizing mottles, lightly burnished edges."""
    W,H=w*S,h*S
    X,Y=np.arange(W)[None,:]/S,np.arange(H)[:,None]/S
    def grain(cols,rows,strength):
        return np.asarray(Image.fromarray(rng.normal(0,strength,(rows,cols)).astype('f')).resize((W,H)))
    v=grain(21,11,3.5)+grain(172,103,2.6)+grain(303,659,3)+rng.normal(0,4,(H,W))
    v-=np.exp(-np.minimum(X,w-X)/6)*18+np.exp(-np.minimum(Y,h-Y)/6)*15
    rgb=np.array(base)+v[:,:,None]*[.82,.96,1.15]
    img=Image.fromarray(np.clip(rgb,0,255).astype(np.uint8))
    ink=ImageDraw.Draw(img,'RGBA')
    for i in range(w*h//9):
        a,b=random.random()*W,random.random()*H
        u=random.uniform(-10,10)
        ink.line([(a,b),(a+u,b+random.uniform(-3,3)),(a+u*1.7,b+random.uniform(-5,5))],
                 random.choice([(150,105,51,70),(255,249,212,100)]),random.choice([1,1,2]))
    return img

def print_sheet(w,h,base,order):
    im=stock(w,h,base)
    d=ImageDraw.Draw(im,'RGBA')
    def p(x,y): return (round(S*(w/2+x)),round(S*(h/2-y)))
    def stroke(path,color,weight=.8):
        d.line([p(*q) for q in path],color,max(1,round(S*weight)),joint='curve')
    def dot(x,y,r,c):
        d.ellipse([p(x-r,y+r),p(x+r,y-r)],fill=c)
    def leaf(a,b,width,color,bend=0):
        x,y=a;u,v=b[0]-x,b[1]-y
        f=math.hypot(u,v)
        def edge(t,r):
            z=math.sin(t*math.pi)*(r*width+bend)
            return x+u*t-v/f*z,y+v*t+u/f*z
        path=[edge(t/18,1) for t in range(19)]+[edge(t/18,-1) for t in range(17,0,-1)]
        d.polygon([p(*q) for q in path],color)
        stroke([edge(t/18,0) for t in range(15)],(248,224,169,110),.52)
    def sprig(x,y,scale,sg,alpha):
        def pt(a,b):return x+sg*a*scale,y+b*scale
        col=(104,69,32,alpha)
        stroke([pt(0,0),pt(4,13),pt(12,26),pt(11,39),pt(16,53)],col,1.1*abs(scale))
        for a,b,c,e,k in [(3,10,25,16,3),(5,14,0,36,-4),(9,22,27,32,-2),(12,32,2,49,2),(11,37,24,47,-3),(14,47,13,63,1)]:
            leaf(pt(a,b),pt(c,e),scale*3.3,col,k*scale)
        for a,b in [(22,52),(27,54),(24,58)]:
            stroke([pt(14,45),pt(a,b)],col,.65)
            dot(*pt(a,b),abs(scale)*2.15,col)
    if order:
        red=(138,60,32,195)
        for inset,weight in [(0,1.3),(3.1,.47)]:
            x,y=112-inset,134-inset
            for a in (-1,1):
                for b in (-1,1):
                    stroke([(0,y*b),((x-11)*a,y*b),((x-11)*a,(y-11)*b),(x*a,(y-11)*b),(x*a,0)],red,weight)
                    if not inset:
                        stroke([((x-11)*a,(y-6)*b),((x-5)*a,(y-6)*b),((x-5)*a,(y-11)*b)],red,.9)
        def text(x,y,s,sz,color,weight=0):
            font=ImageFont.truetype(os.environ.get('KAI_FONT','C:/Windows/Fonts/simkai.ttf'),round(sz*S))
            r=d.textbbox((0,0),s,font=font)
            a,b=p(x,y)
            d.text((a-(r[2]+r[0])/2,b-(r[3]+r[1])/2),s,font=font,fill=color,stroke_width=weight,stroke_fill=color)
        for i,ch in enumerate('回春堂'):
            text((i-1)*35,103,ch,33,(59,39,24,255),2)
        for sg in (-1,1):
            stroke([(57*sg,102),(92*sg,102)],red,1.1)
            for i in [0,1,2]:
                x=sg*(61+8*i)
                for r in [-1,1]:
                    leaf((x,102),(x+10*sg,102+r*(8-i)),1.9,red,1)
            dot(94*sg,102,2.3,red)
        for y in (47,-41):
            stroke([(-96,y),(96,y)],red,1)
            stroke([(-96,y-2),(96,y-2)],red,.38)
        for y in [20,-18]:
            for x in range(-20,21,5):dot(x,y,.68,(96,48,30,164))
        sprig(-100,-117,.8,1,84)
        # Two-character pharmacy stamp, registered below the ruled ingredient list.
        d.rounded_rectangle([p(77,-66),p(100,-113)],radius=2*S,outline=(169,44,25,219),width=7)
        for ch,y in zip('藥單',[-79,-100]):text(88.5,y,ch,17,(159,37,23,222),1)
    else:
        # No frames or grid on wrapping paper. A pale maker's mark on the margin.
        sprig(-283,-53,1.05,1,38)
        sprig(282,42,-1.04,1,38)
    im.save(HERE/('prescription.png' if order else 'wrapping.png'))

if __name__=='__main__':
    print_sheet(250,294,(233,213,167),True)
    print_sheet(580,130,(229,209,166),False)
    exe=sys.argv[1] if len(sys.argv)>1 else shutil.which('blender') or r'F:\blender\blender.exe'
    subprocess.run([exe,'-b','--factory-startup','--python-exit-code','1','-P',str(HERE/'paper_props.py')],check=True)

