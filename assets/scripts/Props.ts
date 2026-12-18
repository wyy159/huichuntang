import { Node, instantiate } from 'cc';
import type { Piece } from './Routes';

type Kind = 'pack' | 'bowl' | 'patch' | 'none';
type Point = [number, number, number];
type MeshData = { positions: number[], colors: number[], indices: number[] };
type Held = { root: Node, kinds: Partial<Record<Exclude<Kind, 'none'>, Node>>, kind: Kind };
const TAU = Math.PI * 2;

/** Small faceted meshes with baked lighting, matching the hall's unlit material. */
export class Shape {
    readonly data: MeshData = { positions: [], colors: [], indices: [] };

    tri(a: Point, b: Point, c: Point, color: number, light = true): void {
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const length = Math.hypot(nx, ny, nz);
        if (length < 1e-9) return;
        const shade = light ? .76 + .25 * Math.max(0, (-.48 * nx + .79 * ny + .37 * nz) / length) : 1;
        const rgb = [(color >> 16) & 255, (color >> 8) & 255, color & 255];
        for (const p of [a, b, c]) {
            this.data.indices.push(this.data.positions.length / 3);
            this.data.positions.push(...p);
            this.data.colors.push(...rgb.map(v => Math.min(1, v * shade / 255)), 1);
        }
    }

    quad(a: Point, b: Point, c: Point, d: Point, color: number, light = true): void {
        this.tri(a, b, c, color, light);
        this.tri(a, c, d, color, light);
    }

    box(x: number, y: number, z: number, w: number, h: number, d: number, color: number): void {
        const p: Point[] = [];
        for (const sy of [-1, 1]) for (const [sx, sz] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) {
            p.push([x + sx * w / 2, y + sy * h / 2, z + sz * d / 2]);
        }
        for (let i = 0; i < 4; i++) {
            const j = (i + 1) % 4;
            this.quad(p[i], p[j], p[j + 4], p[i + 4], color);
        }
        this.quad(p[4], p[5], p[6], p[7], color);
        this.quad(p[3], p[2], p[1], p[0], color);
    }

    /** Profiles may turn inward to form an open bowl with a visible inner wall. */
    lathe(x: number, y: number, z: number, rows: [number, number, number][], segments = 12, depth = 1): void {
        let previous: Point[] | undefined;
        for (const [dy, radius, color] of rows) {
            const ring: Point[] = [];
            for (let i = 0; i < segments; i++) {
                const a = i * TAU / segments;
                ring.push([x + radius * Math.cos(a), y + dy, z + radius * Math.sin(a) * depth]);
            }
            if (previous) for (let i = 0; i < segments; i++) {
                const j = (i + 1) % segments;
                this.quad(previous[j], previous[i], ring[i], ring[j], color);
            }
            previous = ring;
        }
    }

    ring(radius: number, width: number, color: number): void {
        for (let i = 0; i < 24; i++) {
            const a = i * TAU / 24, b = (i + 1) * TAU / 24;
            this.quad([Math.cos(a) * radius, 0, Math.sin(a) * radius],
                [Math.cos(b) * radius, 0, Math.sin(b) * radius],
                [Math.cos(b) * (radius + width), 0, Math.sin(b) * (radius + width)],
                [Math.cos(a) * (radius + width), 0, Math.sin(a) * (radius + width)], color, false);
        }
    }
}

/** Stove accessories share the moving fixture's local coordinates. */
export class Props {
    private readonly hearth=new Node('药炉动效');
    private readonly library: Node;
    private readonly templates: Record<Exclude<Kind, 'none'>, Node>;
    private readonly held = new Map<Node, Held>();
    private readonly flames: Node[] = [];
    private readonly steam: Node[] = [];
    private readonly counterItems: Record<Exclude<Kind,'none'>,Node>;
    private readonly serving: Node;
    private readonly servingSteam: Node[] = [];
    private readonly readyRing: Node;
    private wasReady = false;
    private feedbackStart = -100;

    constructor(world: Node, mesh: (parent: Node, data: any, name: string) => Node) {
        this.library = new Node('药具共享模板');
        world.addChild(this.library);
        this.library.active = false;

        const pack = new Shape();
        pack.lathe(0, -.11, 0, [[-.16, 0, 0xc79150], [-.14, .12, 0xc79150],
            [-.06, .21, 0xe1ae69], [.10, .18, 0xf0c983], [.17, .065, 0xe3b16d], [.19, 0, 0xcc9253]], 4, .83);
        pack.box(0, -.08, .133, .034, .32, .02, 0x9a3e2e);
        pack.box(0, -.08, -.133, .034, .32, .02, 0x9a3e2e);
        pack.box(0, .078, 0, .034, .016, .24, 0x9a3e2e);
        pack.box(0, -.075, .145, .13, .115, .014, 0xffedba);
        pack.box(0, -.075, .155, .018, .07, .012, 0x91402c);
        pack.box(0, -.072, .156, .065, .014, .014, 0x91402c);
        for (const s of [-1, 1]) {
            pack.lathe(s * .05, .10, 0, [[-.013, .025, 0x903f29], [.025, .049, 0xb45232], [.05, .014, 0x903f29]], 6, .44);
        }

        const bowl = new Shape();
        bowl.lathe(0, 0, 0, [[-.07, 0, 0x125748], [-.07, .095, 0x125748],
            [-.035, .11, 0x247c67], [.015, .17, 0x328d75], [.12, .225, 0x4ba88b],
            [.137, .229, 0xf2d69a], [.142, .205, 0xffedbf], [.10, .194, 0xead4a0],
            [.025, .12, 0xc9b17d]], 16);
        bowl.lathe(0, 0, 0, [[.102, 0, 0x713c20], [.102, .192, 0x713c20]], 16);
        bowl.box(.04, .104, .045, .095, .005, .018, 0xb77b35);
        bowl.box(-.06, .105, -.04, .045, .006, .025, 0x987242);

        const patch = new Shape();
        patch.box(0, 0, 0, .36, .035, .29, 0xf4d79e);
        patch.box(0, .02, 0, .29, .013, .23, 0xffebbd);
        patch.lathe(0, .03, 0, [[0, 0, 0x38271d], [0, .096, 0x38271d], [.012, .095, 0x533522], [.018, 0, 0x533522]], 12, .82);
        for (const s of [-1, 1]) {
            patch.box(s * .155, .033, 0, .035, .035, .29, 0xe3bd7e);
            patch.box(s * .157, .055, 0, .027, .012, .28, 0xffe5ab);
        }
        this.templates = {
            pack: mesh(this.library, pack.data, '手持药包'),
            bowl: mesh(this.library, bowl.data, '手持药碗'),
            patch: mesh(this.library, patch.data, '手持膏贴'),
        };

        // 柜台右侧青漆托盘。底部与烘焙台面高度对齐。
        const onTray=(kind:Exclude<Kind,'none'>,y:number)=>{
            const n=instantiate(this.templates[kind]);
            world.addChild(n);
            n.name='柜台交药-'+kind;
            n.setPosition(.874,y,-.12);
            n.active=false;
            return n;
        };
        this.counterItems={pack:onTray('pack',1.40),bowl:onTray('bowl',1.21),patch:onTray('patch',1.16)};

        world.addChild(this.hearth);
        const flame = new Shape();
        flame.lathe(0, 0, 0, [[0, 0, 0xff7134], [.025, .085, 0xff7134],
            [.13, .06, 0xffa33a], [.28, 0, 0xffdc70]], 5, .56);
        flame.lathe(0, 0, .028, [[.015, 0, 0xffd75d], [.04, .045, 0xffe69b], [.17, 0, 0xfff2b9]], 5, .5);
        const fireTemplate = mesh(this.library, flame.data, '炉火模板');
        for (let i = 0; i < 5; i++) {
            const node = instantiate(fireTemplate);
            this.hearth.addChild(node);
            node.name = '动态炉火' + i;
            node.setPosition((i - 2) * .135, .235, .725);
            node.active = false;
            this.flames.push(node);
        }

        // Opaque ivory wisps work with Hall's existing vertex-color material.
        const puff = new Shape();
        puff.lathe(0, 0, 0, [[-.055, 0, 0xc3d9c7], [-.035, .045, 0xc3d9c7],
            [.02, .055, 0xe5ead1], [.065, 0, 0xf7efd7]], 7, .7);
        const steamTemplate = mesh(this.library, puff.data, '蒸汽模板');
        for (let i = 0; i < 7; i++) {
            const node = instantiate(steamTemplate);
            this.hearth.addChild(node);
            node.name = '锅盖蒸汽' + i;
            node.active = false;
            this.steam.push(node);
        }

        // The serving stand is modelled with the hearth in Spring.blend.
        this.serving = instantiate(this.templates.bowl);
        this.hearth.addChild(this.serving);
        this.serving.name = '可领取汤碗';
        this.serving.setPosition(1.17, .82, .07);
        this.serving.active = false;
        for (let i = 0; i < 3; i++) {
            const node = instantiate(steamTemplate);
            this.serving.addChild(node);
            node.name = '汤碗热气' + i;
            this.servingSteam.push(node);
        }
        const ring = new Shape();
        ring.ring(.28, .035, 0xffd66a);
        this.readyRing = mesh(this.hearth, ring.data, '汤好提示光环');
        this.readyRing.setPosition(1.17, .756, .07);
        this.readyRing.active = false;
    }

    placeHearth(stove:Piece) {
        this.hearth.setPosition(stove.x,0,stove.z);
        this.hearth.setRotationFromEuler(0,-90*stove.r,0);
    }

    // 复用汤碗的世界坐标，药炉挪位和转向后仍能点到碗。
    get servingPosition(){return this.serving.worldPosition}

    onCounter(kind:Kind) {
        for(const id of ['pack','bowl','patch'] as const)this.counterItems[id].active=id===kind;
    }

    /** Reuse the original Script action and palm pivot to portion the herbs. */
    addScoop(actor: Node, mesh: (parent:Node,data:MeshData,name:string)=>Node): void {
        const grip = actor.getChildByName('BrushGrip');
        if (!grip) return;
        const scoop = new Shape();
        scoop.lathe(0,0,0,[[-.143,.014,0xb77937],[-.09,.017,0xdca456],[-.083,.02,0xffd785],
            [-.072,.02,0xefb14a],[.125,.018,0x713a28],[.139,.023,0xdca456],[.15,0,0xe9ca86]],8);
        scoop.lathe(0,0,.055,[[-.171,0,0xad7131],[-.17,.03,0xad7131],[-.139,.06,0xdca456],
            [-.132,.06,0xffdf98],[-.132,.052,0xffdf98],[-.157,.026,0xe8ac5e],[-.16,0,0xbd8539]],10,1.3);
        mesh(grip,scoop.data,'分药匙');
    }

    /** Calling every frame is safe. Meshes are cloned only on first use per actor/kind. */
    hold(actor: Node, kind: Kind): void {
        if (!actor.isValid) return;
        let held = this.held.get(actor);
        if (!held && kind === 'none') return;
        if (!held) {
            const hand = actor.getChildByName('rightArm');
            const root = new Node('手持药具');
            (actor.getChildByName('Tray') || hand || actor).addChild(root);
            const stature = hand ? Math.max(.5, Math.min(1.5, hand.position.y / 1.042)) : 1;
            root.setScale(stature, stature, stature);
            if (hand) root.setPosition(.098 * stature, -.536 * stature, .253 * stature);
            held = { root, kinds: {}, kind: 'none' };
            this.held.set(actor, held);
        }
        if (kind !== 'none') {
            const arm = actor.getChildByName('rightArm');
            if (arm) held.root.setRotationFromEuler(-arm.eulerAngles.x, 0, 0);
        }
        if (held.kind === kind) return;
        if (held.kind !== 'none') held.kinds[held.kind]!.active = false;
        held.kind = kind;
        held.root.active = kind !== 'none';
        if (kind === 'none') return;
        if (held.root.parent?.name === 'Tray') {
            held.root.setPosition(0,kind==='pack'?.18:kind==='patch'?.04:.025,.015);
        }
        let item = held.kinds[kind];
        if (!item) {
            item = instantiate(this.templates[kind]);
            held.root.addChild(item);
            held.kinds[kind] = item;
        }
        item.active = true;
    }

    /** time is elapsed seconds. ready controls the bowl waiting beside the hearth. */
    update(time: number, burning: boolean, ready: boolean): void {
        if (!Number.isFinite(time)) return;
        if (ready !== this.wasReady) this.feedbackStart = time;
        this.wasReady = ready;
        for (let i = 0; i < this.flames.length; i++) {
            const node = this.flames[i];
            node.active = burning;
            if (!burning) continue;
            node.setScale(.85 + .15 * Math.sin(time * 13 + i * 2),
                .85 + .3 * Math.sin(time * 11 + i * 1.7), 1);
            node.setRotationFromEuler(0, 0, Math.sin(time * 9 + i) * 9);
        }
        for (let i = 0; i < this.steam.length; i++) {
            const node = this.steam[i];
            node.active = burning;
            if (!burning) continue;
            const phase = ((time * .48 + i / this.steam.length) % 1 + 1) % 1;
            const scale = Math.sin(phase * Math.PI) * (1 + phase * .8);
            node.setPosition(Math.sin(time * 1.7 + i) * (.035 + phase * .1),
                1.79 + phase * .72, Math.cos(i * 2.4) * .075);
            node.setScale(scale, scale * 1.25, scale);
        }
        this.serving.active = ready;
        if (ready) {
            this.serving.setPosition(1.17, .82 + Math.sin(time * 3) * .012, .07);
            for (let i = 0; i < this.servingSteam.length; i++) {
                const phase = ((time * .65 + i / 3) % 1 + 1) % 1;
                const scale = Math.sin(phase * Math.PI) * .55;
                this.servingSteam[i].setPosition(Math.sin(time * 2 + i) * .05, .17 + phase * .3, 0);
                this.servingSteam[i].setScale(scale, scale, scale);
            }
        }
        const elapsed = time - this.feedbackStart;
        const collecting = !ready && elapsed >= 0 && elapsed < .65;
        this.readyRing.active = ready || collecting;
        const size = collecting ? 1 + elapsed * 1.8 : 1 + Math.sin(time * 4) * .1;
        this.readyRing.setScale(size, 1, size);
        this.readyRing.setPosition(1.17, collecting ? .756 + elapsed * .7 : .756, .07);
        for (const [actor, held] of this.held) {
            if (!actor.isValid || !held.root.isValid) this.held.delete(actor);
        }
    }
}
