# Each cell is one scoop of an ingredient, with its own mesh and projected lighting.
tilt=46;sw,sh=400,320;center=6;res=4
offset=[]
for i,c in enumerate(('ffe8b8','ed8123','fff3d7','dfa148','ae261b','f8df9f',
 'ffd131','509541','e34215','fbe4a9','c73559','b03b20',
 '9e431e','fbe270','71464d','deb36a','482320','fff1c4',
 'eebc68','778538','ffb212','c98a3f','a1501e',
 '536525','edbb52','e6ad65','ecd194','be822f','ac6329','ffda77')):
    group=str(i)
    X=(i%6-2.5)*66;Y=(i//6-2)*88;offset.append((X,Y))
    flower=i in (6,10,20)
    leaf=i in (7,14,19,23)
    for k in range(6 if flower else 12):
        a=k*2.399+i
        r=14*(k/(5 if flower else 11))**.5
        x=X+1.16*r*cos(a);y=Y+r*sin(a)
        z=1+6*(1-r/14)+rng.random()*2
        if flower:
            for j in range(9):
                t=j*tau/9+a
                ob=turn(c,x+4.8*cos(t),y+4.8*sin(t),z,[(0,1),(2,2.6),(4,2),(5,.4)],6)
                ob.scale.x=1.75;ob.rotation_euler=(0,-.5,t)
            turn('dc7616',x,y,z,[(1,3),(5,3),(6,1)],8)
        elif leaf or i in (13,17):
            ob=obj('叶',c,[(-10,0,2),(-5,4,0),(1,5,1),(7,3,2),(10,0,4),(5,-4,1),(-3,-5,2),(0,0,3)],
                [(j,(j+1)%7,7) for j in range(7)],(x,y,z))
            ob.rotation_euler=(.6*sin(a),.23*cos(a),a);ob.scale.y=.36 if i==13 else 1
        elif i in (1,12):
            pts=[]
            for j in range(11):
                t=j*.45
                for h in [0,7+sin(t*5)]:
                    for rad in [4,6]:
                        pts.append((rad*cos(t),rad*sin(t),h))
            fs=[]
            for j in range(0,40,4):
                fs.extend([(j,j+4,j+6,j+2),(j+1,j+3,j+7,j+5),(j+2,j+6,j+7,j+3)])
            ob=obj('卷皮',c,pts,fs,(x,y,z))
            ob.data.materials.append(mat('ffca72' if i==1 else 'c97e4d'))
            for p in ob.data.polygons:p.material_index=int(p.index%3!=1)
            ob.rotation_euler=(sin(a),.38,a)
        elif i in (2,26):
            ob=box(c,x,y,z+3,10,9,8,.65,'药丁');ob.rotation_euler=(sin(a)*.5,.25,a)
        elif i in (4,8,9,15,16,18,22):
            ob=turn(c+'g',x,y,z,[(0,2),(2,4.5),(6,5),(9,3.5),(10,1.5),(9.5,.8)],10)
            ob.scale.x=1.55 if i in (4,8,15,18) else 1
            ob.rotation_euler=(.34,.37,a)
            ob.data.materials.append(mat('56220e'))
            for p in ob.data.polygons:
                if p.index==1 or p.index>=42:p.material_index=1
        else:
            ob=turn('8e4820' if i!=11 else 'a62012',x,y,z,[(0,6),(3,6.7),(4,6),(4.4,4),(4.5,2)],10,'切片',False)
            ob.scale.x=1.55 if i in (5,21,24,29) else 1
            ob.rotation_euler=(.35*sin(a),.39*cos(a),a)
            ob.data.materials.append(mat(c if i!=11 else 'ffd594'))
            ob.data.materials.append(mat('a6591d' if i!=11 else '782418'))
            for p in ob.data.polygons:
                if p.index>=22:p.material_index=1
                if p.index==1:p.material_index=2
