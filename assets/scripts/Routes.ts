// 单位为米，+z 朝街面。预览使用独立的几何数据，只有应用布局才会更新营业中的坐标。
export type Point = [number,number];
export type Kind = 'desk'|'cabinet'|'stove'|'seating'|'plant';
export type Piece = {id:string,kind:Kind,x:number,z:number,r:number};
export type Layout = Piece[];
export type Rect = [number,number,number,number]; // xmin, xmax, zmin, zmax
export const names:Record<Kind,string> = {
    desk:'配药台',cabinet:'百子柜',stove:'药炉',seating:'候药席',plant:'兰花',
};

export function originalLayout():Layout {
    return [
        {id:'desk',kind:'desk',x:-3,z:0,r:0},
        {id:'cabinet',kind:'cabinet',x:-4,z:-3.475,r:0},
        {id:'stove',kind:'stove',x:3.8,z:-3.3,r:0},
        {id:'seating',kind:'seating',x:3.2,z:1.5,r:0},
    ];
}

// r 为顺时针四分之一转的次数。烘焙模型、药具、动画和寻路均使用此约定。
export function pointAt(p:Piece, dx:number, dz:number):Point {
    switch (p.r) {
        case 1:return [p.x-dz,p.z+dx];
        case 2:return [p.x-dx,p.z-dz];
        case 3:return [p.x+dz,p.z-dx];
        default:return [p.x+dx,p.z+dz];
    }
}

function box(p:Piece,left:number,right:number,back:number,front:number):Rect {
    const a=pointAt(p,left,back), b=pointAt(p,right,front);
    return [Math.min(a[0],b[0]),Math.max(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[1],b[1])];
}

// 上层是摆放占地，下层是含角色半径的行走禁区。地毯可踩，茶几、两张炉边小案不可穿过。
const extent:Record<Kind,Point> = {
    desk:[1.375,.625],cabinet:[1.8,.675],stove:[1.675,.75],seating:[2.5,.875],plant:[.5,.5],
};
const barrier:Record<Kind,Point> = {
    desk:[1.56,.86],cabinet:[2.045,.95],stove:[1.95,1.01],seating:[2.5,.74],plant:[.68,.68],
};
export function footprint(p:Piece):Rect {
    const [x,z]=extent[p.kind];
    return box(p,-x,x,-z,z);
}
export function rug(p:Piece):Rect|undefined {
    if(p.kind==='desk')return box(p,-1.795,1.795,-.917,.917);
    if(p.kind==='seating')return box(p,-2.617,2.597,-.957,.927);
    return undefined;
}

const counter:Rect=[-1.59,1.59,-.63,.39];
export const doorway:Rect=[-1.14,1.14,3.60,4.3];
const planters:Rect[]=[
    [-6.55,-5.81,-3.81,-3.06],[5.61,6.36,-3.81,-3.06],
    [-6.66,-6.06,3.63,4.23],[6.06,6.66,3.63,4.23],
];
const fixtures:Rect[]=[
    [-1.9,1.9,-.96,.72], ...planters.map(([a,b,c,d]):Rect=>[a-.28,b+.28,c-.28,d+.28]),
    // 进出街面只能穿过两盏灯箱之间的空隙。
    [-6.5,-.89,3.905,5.40],[.89,6.5,3.905,5.40],
];
const chairOffsets=[-1.7,0,1.7];
// 第一个点是掌柜的操作位，其余是伙计站位。候药席返回各把椅子的入口。
export function accessPoints(p:Piece):Point[] {
    switch(p.kind){
        case 'desk':return [pointAt(p,0,-1.1),pointAt(p,-.97,-1.18)];
        case 'stove':return [pointAt(p,0,1.17),pointAt(p,-.92,1.4)];
        case 'cabinet':return [pointAt(p,0,1.055),pointAt(p,-1.36,1.375)];
        case 'seating':return chairOffsets.map(x=>pointAt(p,x,.98));
        case 'plant':return [];
    }
}

function geometry(layout:Layout) {
    const piece=(kind:Kind)=>layout.find(p=>p.kind===kind)!;
    const shelf=piece('cabinet'),desk=piece('desk'),pot=piece('stove'),bench=piece('seating');
    const [cabinet,helperHome]=accessPoints(shelf),[table,byDesk]=accessPoints(desk),[stove,byStove]=accessPoints(pot);
    const work={
        cabinet,desk:table,stove,byDesk,byStove,helperHome,
        stoveTag:pointAt(pot,.9,0),cabinetTag:pointAt(shelf,0,.475),
    };
    const blocked=fixtures.slice();
    for(const p of layout){
        if(p.kind==='seating')continue;
        const [x,z]=barrier[p.kind];
        blocked.push(box(p,-x,x,-z,z));
    }
    const chairs=chairOffsets.map(x=>{
        const q=pointAt(bench,x,.05);
        // 去掉 3.2 − 1.7 等小数运算的尾差，保留旧版精确的座位坐标。
        q[0]=Math.round(q[0]*1e6)/1e6;
        q[1]=Math.round(q[1]*1e6)/1e6;
        return q;
    });
    const entrances=accessPoints(bench);
    // 路过时绕开整个候药区。入座、起身时只让出相应座位正前方的空隙，保留靠背和茶几。
    const [w,d]=barrier.seating;
    const benchRect=box(bench,-w,w,-d,d);
    const benchParts=[
        ...blocked,box(bench,-w,w,-d,-.14),
        box(bench,-w,-2.05,-.14,d),box(bench,-1.35,-.35,-.14,d),
        box(bench,.35,1.35,-.14,d),box(bench,2.05,w,-.14,d),
    ];
    const openings=chairOffsets.map(x=>box(bench,x-.35,x+.35,-.14,d));
    blocked.push(benchRect);
    return {work,chairs,entrances,blocked,benchRect,benchParts,openings};
}
type Floor=ReturnType<typeof geometry>;
let room=geometry(originalLayout());
export const stations={
    ...room.work,
    reception:[-.78,-1.14] as Point,handoff:[.57,-1.14] as Point,pickup:[.29,1.28] as Point,
    queue:[[-1.13,1.28],[-2.11,2.33],[-3.09,3.38]] as Point[],
};
export const chairs:Point[]=room.chairs;
/** 兼容最初仅沿 x 轴排布的版本。旋转后的座位请使用 chairs。 */
export const seats=chairs.map(q=>q[0]);

export function applyLayout(layout:Layout):void {
    const next=geometry(layout);
    // Hall 会在模块初始化时解构各交互点，必须保留数组引用。
    function copy(dst:Point,src:Point){dst[0]=src[0];dst[1]=src[1];}
    for(const key of Object.keys(next.work) as (keyof typeof next.work)[])copy(stations[key],next.work[key]);
    next.chairs.forEach((q,i)=>{copy(chairs[i],q);seats[i]=q[0];});
    room=next;
}

const CLEARANCE = 0.58;
const CORNER = 0.025;
const EPS = 1e-7;
const length = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const inside = (p: Point, r: Rect) => p[0] > r[0] + EPS && p[0] < r[1] - EPS && p[1] > r[2] + EPS && p[1] < r[3] - EPS;
const inRoom = (p:number[]) => Math.abs(p[0])<=6.45 && p[1]>=-3.54 && p[1]<=6.9;
const inShop = (p:Point) => inRoom(p)&&p[1]<=3.88;
const open = (floor:Floor,q:Point) => inShop(q)&&!floor.blocked.some(r=>inside(q,r));
export function walkable(x:number,z:number) {return open(room,[x,z]);}

function obstacles(floor:Floor,from:Point,to:Point):Rect[] {
    if(!inside(from,floor.benchRect)&&!inside(to,floor.benchRect))return floor.blocked;
    return floor.benchParts.concat(floor.openings.filter(r=>!inside(from,r)&&!inside(to,r)));
}

// Open rectangle intersection. Corners sit slightly outside the expanded furniture.
function crosses(a: Point, b: Point, r: Rect): boolean {
    let lo = 0, hi = 1;
    for (let k = 0; k < 2; k++) {
        const d = b[k] - a[k], min = r[k * 2] + EPS, max = r[k * 2 + 1] - EPS;
        if (Math.abs(d) < EPS) {
            if (a[k] <= min || a[k] >= max) return false;
        } else {
            let t0 = (min - a[k]) / d, t1 = (max - a[k]) / d;
            if (t0 > t1) { const t = t0; t0 = t1; t1 = t; }
            lo = Math.max(lo, t0); hi = Math.min(hi, t1);
            if (lo >= hi) return false;
        }
    }
    return hi > EPS && lo < 1 - EPS;
}

/**
 * Return the next world-space [x,z] waypoint, called before each movement step.
 * others contains OTHER active actors [x,z], including the player, excluding self.
 * Move towards the result with a clamped step. Test arrival against [tx,tz],
 * not this intermediate waypoint. Never mutate the arguments or retain actor state.
 * Static footprints include actor clearance, matching Hall.player's table/chairs.
 * Reduce clearance only when a person occupies the goal or blocks all routes.
 * Exactly coinciding goals necessarily allow overlap.
 */
export function waypoint(x: number, z: number, tx: number, tz: number, others: number[][]): Point {
    if (![x, z, tx, tz].every(Number.isFinite)) return [Number.isFinite(x) ? x : 0, Number.isFinite(z) ? z : 6];
    const start:Point = [x, z], goal:Point = [tx, tz];
    if (length(start, goal) < 0.005) return goal;
    const rects = obstacles(room,start,goal);
    const actors = others.filter(p => p && Number.isFinite(p[0]) && Number.isFinite(p[1]) && inRoom(p))
        .map(p => [p[0], p[1], Math.min(CLEARANCE, length(goal, p))]);
    let path=route(start, goal, rects, actors);
    if(!path&&actors.length)path=route(start,goal,rects,[]);
    return path?.[1] ?? start;
}

// 营业中逐段行走，编辑时显示整条路径。二者共享同一套拐角、空间边界和碰撞规则。
function route(start: Point, goal: Point, rects: Rect[], actors: number[][]): Point[] | undefined {
    const allowed = inShop(start)&&inShop(goal) ? inShop : inRoom;
    const valid = (p: Point) => allowed(p) && !rects.some(r => inside(p, r)) && !actors.some(c => length(p, c) < c[2] - EPS);
    const visible = (a: Point, b: Point) => {
        if (!allowed(b)) return false;
        for (const r of rects) {
            if (inside(a, r)) {
                // Recover from a spawn slightly inside a furniture footprint.
                if (inside(b, r)) return false;
            } else if (crosses(a, b, r)) return false;
        }
        const dx = b[0] - a[0], dz = b[1] - a[1], dd = dx * dx + dz * dz;
        for (const c of actors) {
            const ax = a[0] - c[0], az = a[1] - c[1];
            const dot = ax * dx + az * dz;
            if (ax * ax + az * az < c[2] * c[2] - EPS) {
                // Existing overlap can escape only while separation increases.
                if (dot < -EPS) return false;
            } else {
                const t = dd > EPS ? Math.max(0, Math.min(1, -dot / dd)) : 0;
                if (Math.hypot(ax + t * dx, az + t * dz) < c[2] - EPS) return false;
            }
        }
        return true;
    };
    if(!valid(goal))return undefined;
    if(visible(start,goal))return [start,goal];

    const points: Point[] = [start, goal];
    const add = (p: Point) => { if (valid(p)) points.push(p); };
    for (const r of rects) {
        for (const a of [r[0] - CORNER, r[1] + CORNER])
            for (const b of [r[2] - CORNER, r[3] + CORNER]) add([a, b]);
    }
    for (const c of actors) {
        // Circumscribed octagon leaves every connecting edge outside the disc.
        const radius = (c[2] + 0.025) / Math.cos(Math.PI / 8);
        for (let i = 0; i < 8; i++) {
            const angle = i * Math.PI / 4;
            add([c[0] + radius * Math.cos(angle), c[1] + radius * Math.sin(angle)]);
        }
    }
    const n = points.length, costs = new Array<number>(n).fill(Infinity);
    const previous = new Array<number>(n).fill(-1), done = new Array<boolean>(n).fill(false);
    costs[0] = 0;
    // Dense Dijkstra is small here (usually fewer than 65 vertices). Visibility
    // is evaluated lazily, and the common unobstructed case returns above.
    for (let count = 0; count < n; count++) {
        let u = -1;
        for (let i = 0; i < n; i++) if (!done[i] && (u < 0 || costs[i] < costs[u] - EPS)) u = i;
        if (u < 0 || !Number.isFinite(costs[u])) break;
        done[u] = true;
        if (u === 1) break;
        for (let v = 1; v < n; v++) {
            if (done[v]) continue;
            const a = points[u], b = points[v], d = length(a, b);
            if (costs[u] + d >= costs[v] || !visible(a, b)) continue;
            // Keep the cost additive as the start moves along an edge. A
            // heading-dependent penalty can reverse the preferred route mid-step.
            const cost = costs[u] + d;
            if (cost < costs[v] - EPS) { costs[v] = cost; previous[v] = u; }
        }
    }
    if (!Number.isFinite(costs[1])) return undefined;
    const path:Point[]=[];
    for(let i=1;i>=0;i=previous[i])path.push(points[i]);
    return path.reverse();
}

const overlaps=(a:Rect,b:Rect)=>a[0]<b[1]-EPS&&a[1]>b[0]+EPS&&a[2]<b[3]-EPS&&a[3]>b[2]+EPS;
const required:Kind[]=['cabinet','desk','stove','seating'];
function complete(layout:Layout) {
    return required.every(kind=>layout.some(p=>p.kind===kind&&p.id===kind));
}

// 指出哪一块地或哪个站位需要调整。编辑器可直接把冲突位置投影到铺面。
export type Conflict = {area?:Rect,points?:Point[]};
const center=([a,b,c,d]:Rect):Point=>[(a+b)/2,(c+d)/2];
function intersection(a:Rect,b:Rect):Rect {
    return [Math.max(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.min(a[3],b[3])];
}

/** 空字符串表示可以营业。只读取草稿，失败时保留原来的站位和通路。 */
export function validateLayout(layout:Layout,conflict?:Conflict):string {
    const problem=(text:string,...points:Point[])=>{
        if(conflict)conflict.points=points;
        return text;
    };
    const overlap=(text:string,a:Rect,b?:Rect)=>{
        const area=b?intersection(a,b):a;
        if(conflict)conflict.area=area;
        return problem(text,center(area));
    };
    if(conflict){conflict.area=undefined;conflict.points=undefined}
    if(!Array.isArray(layout)||layout.some(p=>!p)||!complete(layout))return '请摆齐四件必备家具';
    const ids=new Set<string>();
    for(const p of layout){
        if(!Number.isFinite(p.x)||!Number.isFinite(p.z)||!Number.isInteger(p.r)||p.r<0||p.r>3)
            return '家具位置或朝向无效';
        const known=p.kind==='plant' ? /^plant[1-6]$/.test(p.id) : required.indexOf(p.kind)>=0&&p.id===p.kind;
        if(!known)return '家具编号无效';
        if(ids.has(p.id))return '同一件家具不能重复放置';
        ids.add(p.id);
    }
    const boxes=layout.map(footprint);
    for(let i=0;i<layout.length;i++){
        const p=layout[i],rect=boxes[i],name=names[p.kind];
        // 原先靠墙的百子柜有柜檐，炉背也略超出木板。仅背对后墙时允许贴合。
        const rear=p.r===0&&p.kind==='cabinet'?-4.18:p.r===0&&p.kind==='stove'?-4.06:-4;
        if(rect[0]<-6.75||rect[1]>6.75||rect[2]<rear||rect[3]>4)return overlap(name+'超出铺面',rect);
        if(overlaps(rect,doorway))return overlap('请留出店门前的红毯',rect,doorway);
        if(overlaps(rect,counter))return overlap(name+'与柜台重叠',rect,counter);
        const pot=planters.find(b=>overlaps(rect,b));
        if(pot)return overlap(name+'碰到了墙边的盆栽',rect,pot);
        for(let j=0;j<i;j++){
            if(overlaps(rect,boxes[j]))return overlap(name+'与'+names[layout[j].kind]+'重叠',rect,boxes[j]);
        }
    }
    const desk=layout.find(p=>p.kind==='desk')!,bench=layout.find(p=>p.kind==='seating')!;
    const red=rug(desk)!,green=rug(bench)!;
    if(overlaps(red,green))return overlap('配药台和候药席的地毯重叠',red,green);
    for(const mat of [red,green]){
        if(mat[0]<-6.81||mat[1]>6.81||mat[2]<-4.06||mat[3]>4.18)return overlap('地毯超出铺面',mat);
        if(overlaps(mat,doorway))return overlap('地毯挡住了入口',mat,doorway);
    }

    const floor=geometry(layout),s=floor.work;
    const {reception,handoff,pickup,queue}=stations;
    const stops:[Point,string][]=[
        [reception,'柜台接单处'],[handoff,'柜台交药处'],[pickup,'客人取药处'],
        [queue[0],'队首'],[queue[1],'第二个排队位'],[queue[2],'队尾'],
        [s.cabinet,'百子柜前'],[s.helperHome,'伙计待命处'],
        [s.desk,'配药台操作位'],[s.byDesk,'配药台送药位'],
        [s.stove,'药炉操作位'],[s.byStove,'药炉送药位'],
    ];
    for(let i=0;i<stops.length;i++){
        const [q,name]=stops[i];
        if(!inShop(q))return problem(name+'超出铺面，请换个朝向',q);
        if(!open(floor,q))return problem(name+'被挡住了',q);
        for(let j=0;j<i;j++){
            if(length(q,stops[j][0])<CLEARANCE-EPS)return problem(name+'离'+stops[j][1]+'太近',q,stops[j][0]);
        }
    }
    // 用营业中的同一张可见图检查通道。顾客与伙计会移动，布置时只考虑固定障碍。
    for(const [q,name] of stops){
        if(q!==reception&&!route(reception,q,floor.blocked,[]))return problem('到'+name+'的路不通',q);
    }
    for(let i=0;i<floor.chairs.length;i++){
        const approach=floor.entrances[i],seat=floor.chairs[i];
        if(!open(floor,approach)||!route(pickup,seat,obstacles(floor,pickup,seat),[]))
            return problem('第 '+(i+1)+' 把候药椅前需留出通道',approach);
    }
    if(!route([-.48,6],queue[0],floor.blocked,[])||!route(pickup,[.6,6],floor.blocked,[]))
        return problem('进出店门的路不通',center(doorway));
    return '';
}

/** 从柜台出发，经百子柜和所选工作站回到交药处。只算步行，不估算取药或等候时长。 */
export function workPath(layout:Layout,via:'stove'|'desk'):Point[] {
    if(!complete(layout))return [];
    const floor=geometry(layout);
    const stops=[stations.reception,floor.work.cabinet,floor.work[via],stations.handoff];
    if(!stops.every(q=>open(floor,q)))return [];
    const path:Point[]=[[stops[0][0],stops[0][1]]];
    for(let i=1;i<stops.length;i++){
        const leg=route(stops[i-1],stops[i],floor.blocked,[]);
        if(!leg)return [];
        for(let j=1;j<leg.length;j++)path.push([leg[j][0],leg[j][1]]);
    }
    return path;
}
export function routeLength(path:Point[]):number {
    if(!path.length)return Infinity;
    let total=0;
    for(let i=1;i<path.length;i++)total+=length(path[i-1],path[i]);
    return total;
}
