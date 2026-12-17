"""Draw the Hui Chun Tang HUD sprites using Pillow only."""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / 'assets/resources/icons'
S = 6
ink, wood, amber, gold, light = '#472533','#a84b2d','#ee8d28','#ffd352','#fff49d'
jade, dark, mint, ivory = '#39c8a3','#137869','#a5ffcd','#fff6da'
red, scarlet, skin, hair = '#e94237','#ff8261','#ffce94','#523445'


def xy(args):
    return tuple(round(a*S) for a in args)


def oval(box, c, w=3, edge=ink):
    d.ellipse(xy(box), c, edge if w else None, round(w*S))


def box(coords, c, r=4, w=3, edge=ink):
    d.rounded_rectangle(xy(coords), r*S, c, edge if w else None, round(w*S))


def line(c, w, *points):
    d.line(xy(points), c, round(w*S), joint='curve')
    r = w/2
    for x,y in zip(points[::2], points[1::2]):
        oval((x-r,y-r,x+r,y+r),c,0)


def poly(c, *points, w=3, edge=ink):
    d.polygon(xy(points), c)
    if w:
        line(edge,w,*points,*points[:2])


def arc(coords,start,end,c,w):
    d.arc(xy(coords),start,end,c,round(w*S))


def sparkle(x,y,s):
    poly(ivory,x,y-s,x+s*.28,y-s*.24,x+s*.8,y,x+s*.26,y+s*.26,x,y+s,x-s*.26,y+s*.25,x-s*.8,y,x-s*.26,y-s*.24,w=1.6,edge=wood)


def coin():
    oval((7,12,87,92),amber,4)
    for x in range(23,77,9):
        line(wood,2,x,76,x-2,86-((x-48)/10)**2)
    oval((7,5,87,85),gold,4)
    arc((12,10,82,80),175,300,ivory,4)
    oval((20,18,74,72),amber,2.5,wood)
    oval((23,25,71,70),gold,0)
    box((31,29,63,61),light,5,2,wood)
    box((36,34,58,56),wood,2,3)
    box((39,39,55,53),(0,0,0,0),1,0)
    sparkle(76,16,11)
    sparkle(17,68,7)


def portrait(x,y,s,kind):
    def e(a,b,r,t,c,w=3):
        oval((x+(a-r)*s,y+(b-t)*s,x+(a+r)*s,y+(b+t)*s),c,w*s)
    def l(c,w,*p):
        line(c,w*s,*[v*s+(x if i%2==0 else y) for i,v in enumerate(p)])
    e(0,25,31,17,red if kind=='lost' else jade)
    l(ivory,5,-12,19,1,32,12,19)
    e(0,-26,13,11,hair)
    l('#906071',3,-8,-29,-4,-32,1,-32)
    l(ink,9,-11,-21,11,-21)
    l(gold,4,-11,-21,11,-21)
    e(0,-3,28,24,hair)
    for a in (-24,24): e(a,6,6,7,skin)
    e(0,5,24,20,skin)
    e(-1,3,21,17,'#ffe1b6',0)
    l(hair,8,-21,-4,-12,-8,-5,-15,6,-9,20,-5)
    l('#906071',3,-19,-11,-14,-16,-9,-17)
    for a in (-1,1):
        e(a*10,5,2.5,4,ink,0)
        e(a*15,11,4,2,scarlet,0)
        if kind=='lost': l(ink,3,a*15,-3,a*6,1)
    l(ink,2.6,-5,14,0,11 if kind=='lost' else 17,5,14)


def patients():
    portrait(65,38,.88,'guest')
    portrait(33,52,.99,'guest')


def lost():
    portrait(39,48,1,'lost')
    p=(61,54,76,54,76,45,92,61,76,77,76,68,61,68)
    poly(red,*p,w=4)
    line(scarlet,3,65,58,79,58,79,53)
    for a in (0,90,180,270): arc((67,9,87,29),a+8,a+82,red,6)


def staff():
    portrait(46,48,1.08,'staff')
    oval((59,53,91,85),jade)
    arc((63,57,87,81),170,280,mint,2)
    line(ivory,5,67,69,83,69)
    line(ivory,5,75,61,75,77)


def clock():
    oval((7,9,89,91),amber,4)
    oval((7,5,89,87),gold,4)
    arc((12,10,84,82),170,300,light,3)
    oval((17,15,79,77),ivory)
    arc((20,18,76,74),180,350,'#f5ce90',4)
    for x,y in ((0,1),(0,-1),(1,0),(-1,0)):
        line(wood,3,48+x*23,46+y*23,48+x*26,46+y*26)
    line(ink,6,48,29,48,46,62,54)
    oval((42,40,54,52),red,2)


def speaker(muted):
    box((4,31,32,65),amber,7,4)
    box((9,36,25,57),gold,4,0)
    line(light,3,13,39,13,49)
    poly(jade,23,32,46,14,52,15,53,81,46,82,23,64,w=4)
    poly(dark,25,56,49,69,49,80,25,63,w=0)
    line(mint,4,29,36,44,24)
    box((45,11,57,85),gold,6,3)
    line(light,2,50,18,50,46)
    if muted:
        for c,w in ((ink,12),(red,6)):
            line(c,w,67,37,87,59)
            line(c,w,67,59,87,37)
    else:
        for r in (19,33):
            for c,w in ((ink,11),(gold,5)):
                arc((53-r-w/2,48-r-w/2,53+r+w/2,48+r+w/2),-52,52,c,w)


def pack():
    poly(amber,10,37,23,24,70,24,85,37,82,77,71,85,22,85,13,78,w=4)
    poly('#ffc467',12,38,83,38,76,74,19,74,w=0)
    poly('#ffdf93',11,37,25,24,69,24,84,37,69,51,27,51,w=2,edge=wood)
    line(ivory,3,18,36,28,28,36,28)
    box((41,25,55,85),red,1,2)
    for x in (34,62):
        oval((x-12,10,x+12,31),red)
        oval((x-6,17,x+6,25),wood,1)
        line(scarlet,2,x-5,15,x,14)
    box((40,18,56,34),red,6)
    box((32,44,64,75),ivory,5,2.5)
    line(red,6,39,59,57,59)
    line(red,6,48,50,48,68)


def bowl():
    for x,y in ((27,15),(47,6),(67,12)):
        for c,w in ((ink,7),(ivory,3.5)):
            line(c,w,x,y,x-3,y+6,x+3,y+12,x,y+18)
    box((29,74,67,87),jade,5)
    poly(ivory,6,46,90,46,84,64,73,75,60,81,36,81,23,75,12,64,w=4)
    poly('#b6e8cf',13,59,32,70,54,71,76,60,86,52,82,63,72,73,59,79,37,79,24,73,w=0)
    arc((9,30,87,72),16,164,dark,4)
    oval((5,32,91,60),jade,3.5)
    oval((11,37,85,55),'#763327',2)
    arc((16,40,80,54),176,296,amber,3)
    oval((55,41,66,49),red,1.5)
    line(scarlet,1.5,59,44,62,44)
    line(ivory,3,21,63,28,70)


def patch():
    box((11,21,85,80),amber,7,4)
    box((11,16,85,75),ivory,7,3)
    for x in (9,76):
        box((x,14,x+11,78),'#f6c982',5,2.5)
        line(ivory,2,x+4,20,x+4,61)
    oval((26,24,70,68),hair,3)
    arc((31,29,65,63),176,268,'#bf8061',4)
    oval((47,29,52,33),skin,0)
    sparkle(68,63,9)


def wait():
    poly(ivory,20,16,76,16,72,33,56,48,72,63,76,80,20,80,24,63,40,48,24,33,w=4)
    poly('#ffaf39',28,31,68,31,48,48,w=0)
    line(amber,3,48,44,48,67)
    poly(gold,24,76,28,70,48,58,68,70,72,76,w=0)
    line(light,3,33,70,46,63)
    for y in (6,76):
        box((12,y,84,y+14),dark,6,3)
        line(jade,5,18,y+5,78,y+5)
        line(mint,2,20,y+4,42,y+4)


def slow():
    # A tortoise with an enamel shell.
    for x in (24,55): box((x-8,59,x+9,79),jade,8)
    poly(jade,5,48,26,56,23,66,10,60)
    line(ink,23,55,56,70,60,78,47)
    line(jade,17,55,56,70,60,78,47)
    oval((61,26,92,58),mint)
    oval((77,35,83,44),ink,0)
    oval((80,36,82,38),ivory,0)
    oval((69,44,76,48),scarlet,0)
    arc((79,41,92,52),78,160,ink,2)
    oval((12,16,69,67),dark,4)
    oval((17,20,62,58),jade,0)
    poly('#74e2a3',29,36,40,28,52,36,48,49,33,49,w=2.5,edge=dark)
    for a,b in (((40,28),(40,19)),((29,36),(18,33)),((52,36),(62,31)),((33,49),(25,57)),((48,49),(57,56))):line(dark,3,*a,*b)
    arc((20,23,58,58),192,253,mint,4)
    box((10,53,69,66),gold,6,3)
    line(light,2,17,58,49,58)


def stove():
    for x in (21,62): box((x,74,x+13,89),wood,3)
    box((15,44,81,83),wood,11,4)
    box((24,54,72,80),ink,10,0)
    poly(red,34,77,29,69,34,58,41,63,48,50,58,63,62,59,66,70,61,77,w=0)
    poly(gold,40,77,38,69,44,71,50,60,56,73,54,77,w=0)
    for x in (5,65): oval((x,21,x+26,42),gold,5)
    oval((15,13,81,56),dark,4)
    arc((22,18,70,49),133,189,mint,4)
    oval((38,5,58,21),gold)
    oval((15,13,81,29),jade)
    arc((21,16,75,28),189,275,mint,3)
    box((10,44,86,55),amber,5)
    line(gold,3,16,48,79,48)


def desk():
    for x in (14,66):
        box((x,50,x+16,86),wood,4)
        box((x,73,x+16,84),gold,2,2)
    box((17,49,79,67),wood,4)
    box((6,38,90,55),wood,4)
    poly('#e89351',6,41,16,25,80,25,90,41)
    line(gold,2,12,46,84,46)
    poly(ivory,19,38,27,24,61,24,53,38,w=2)
    box((20,21,30,39),skin,4,2)
    line(ink,10,42,31,62,8)
    line(gold,5,46,26,62,8)
    box((64,22,79,36),jade,4)
    oval((64,20,79,26),ink,1)


def cabinet():
    box((12,14,84,87),wood,4,4)
    for y in (22,42,62):
        for x in (17,39,61):
            box((x,y,x+18,y+17),'#dc7843',3,2)
            line(skin,1.6,x+4,y+3,x+14,y+3)
            oval((x+5,y+5,x+13,y+13),gold,1.6)
    box((6,7,90,20),dark,5)
    line(jade,3,12,12,84,12)
    box((8,81,88,90),amber,3)


def express():
    for x,y in ((17,30),(6,48),(14,66)):
        line(ink,10,x,y,42,y)
        line(gold,5,x,y,42,y)
    box((30,23,91,73),red,6,4)
    poly(scarlet,33,69,59,43,88,69,w=2)
    poly(ivory,32,28,89,28,61,54,w=3)
    oval((51,40,71,60),gold)
    oval((56,45,66,55),red,0)
    sparkle(78,19,10)


def symbol(p,base,mid,glint):
    top=[v if i%2==0 else v-4 for i,v in enumerate(p)]
    poly(base,*p,w=9)
    poly(mid,*top,w=8)
    poly(base,*p,w=0)
    poly(mid,*top,w=0)
    line(glint,3,*[48+(v-48)*.82 for v in top[:6]])


def pause():
    for x in (17,55):
        box((x,9,x+24,87),amber,8,4)
        box((x+4,13,x+20,76),gold,5,0)
        line(light,4,x+8,43,x+8,20,x+13,18)


def draw(name):
    global d
    canvas=Image.new('RGBA',(96*S,96*S))
    d=ImageDraw.Draw(canvas)
    icons[name]()
    crop=canvas.crop(canvas.getbbox())
    crop.thumbnail((88,88),Image.Resampling.LANCZOS)
    sprite=Image.new('RGBA',(96,96))
    sprite.paste(crop,((96-crop.width)//2,(96-crop.height)//2))
    path=OUT/(name+'.png')
    sprite.save(path)
    with Image.open(path) as test:
        assert test.size==(96,96) and test.mode=='RGBA'
        assert test.getchannel('A').getextrema()==(0,255)
        a,b,c,e=test.getbbox()
        assert min(a,b,96-c,96-e)>=4
        print(name, test.getbbox())


icons=dict(coin=coin,patients=patients,lost=lost,clock=clock,staff=staff,
           sound=lambda:speaker(False),mute=lambda:speaker(True),pack=pack,
           bowl=bowl,patch=patch,slow=slow,stove=stove,desk=desk,cabinet=cabinet,
           wait=wait,check=lambda:symbol((10,47,22,35,39,52,75,16,87,28,39,78),dark,jade,mint),
           express=express,star=lambda:symbol((10,37,36,33,48,10,60,33,86,37,67,56,72,82,48,70,24,82,29,56),amber,gold,light),
           pause=pause,play=lambda:symbol((21,83,21,13,82,48),dark,jade,mint))

if __name__=='__main__':
    OUT.mkdir(parents=True,exist_ok=True)
    for name in icons:
        draw(name)
