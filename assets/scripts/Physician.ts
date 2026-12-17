import { EffectAsset, gfx, Mat4, Material, Mesh, MeshRenderer, Node, Quat, utils, Vec3 } from 'cc';
import {pointAt, Piece} from './Routes';

type Sheet = {
    joints: [string, number, number, number, number][];
    p: number[]; n: number[]; w: number[]; c: number[]; i: number[];
    clips: Record<string, number[][]>;
};

const approach = (value: number, goal: number, dt: number, rate: number) =>
    goal + (value - goal) * Math.exp(-dt * rate);

class Sample {
    offset = new Vec3();
    rotation: Quat[];
    private start = new Quat();
    private end = new Quat();

    constructor(count: number) {
        this.rotation = Array.from({length: count}, () => new Quat());
    }

    read(clip: number[][], phase: number) {
        const t = (phase % 1) * clip.length;
        const f = Math.floor(t), k = t - f;
        const a = clip[f], b = clip[(f + 1) % clip.length];
        this.offset.set((a[0]*(1-k)+b[0]*k)/10000, (a[1]*(1-k)+b[1]*k)/10000, (a[2]*(1-k)+b[2]*k)/10000);
        for (let i = 0; i < this.rotation.length; i++) {
            const j = 3 + 4*i;
            this.start.set(a[j]/10000, a[j+1]/10000, a[j+2]/10000, a[j+3]/10000);
            this.end.set(b[j]/10000, b[j+1]/10000, b[j+2]/10000, b[j+3]/10000);
            Quat.slerp(this.rotation[i], this.start, this.end, k);
        }
    }

    blend(other: Sample, weight: number, upperBodyOnly = false) {
        if (weight < .0001) return;
        if (!upperBodyOnly) Vec3.lerp(this.offset, this.offset, other.offset, weight);
        for (let i = 0; i < this.rotation.length; i++) {
            if (upperBodyOnly && (i === 0 || i >= 10)) continue;
            const q = this.rotation[i];
            Quat.slerp(q, q, other.rotation[i], weight);
        }
    }
}

export class Physician {
    private readonly cloth = new Material();
    private readonly skin: Mat4[];
    private readonly pivot: Vec3[];
    private readonly handle: number;
    private readonly pose: Sample;
    private readonly layer: Sample;
    private readonly tray = new Node('Tray');
    private readonly scoop = new Node('BrushGrip');
    private readonly right = new Vec3();
    private readonly left = new Vec3();
    private readonly palmR = new Vec3(-.313,.778,.039);
    private readonly palmL = new Vec3(.313,.778,.039);
    private readonly displacement = new Vec3();
    private readonly relative = new Mat4();
    private readonly mesh: Mesh;
    private yaw = 0;
    private phase = 0;
    private gait = 0;
    private hold = 0;
    private workWeight = 0;
    private target = 0;
    private paper=[-3.04,-.025];
    private stoveYaw=Math.PI;
    placeStations(desk:Piece,stove:Piece) {
        this.paper=pointAt(desk,-.04,-.025);
        this.stoveYaw=Math.PI-stove.r*Math.PI/2;
    }

    constructor(private root: Node, private data: Sheet, shader: EffectAsset) {
        const count = data.joints.length;
        this.pose = new Sample(count);
        this.layer = new Sample(count);
        this.cloth.initialize({effectAsset: shader});
        this.handle = this.cloth.passes[0].getHandle('joints');
        this.skin = data.joints.map(() => new Mat4());
        this.pivot = data.joints.map(j => new Vec3(j[2]/10000,j[3]/10000,j[4]/10000));
        root.addChild(this.tray);
        root.addChild(this.scoop);
        const model = new Node('Physician');
        root.addChild(model);
        const colors: number[] = [];
        for (let j=0; j<data.c.length; j+=3) {
            colors.push(data.c[j]/255, data.c[j+1]/255, data.c[j+2]/255, 1);
        }
        const renderer = model.addComponent(MeshRenderer);
        this.mesh = utils.createMesh({
            positions: data.p.map(v => v/10000),
            normals: data.n.map(v => v/127),
            indices: data.i, colors,
            customAttributes: [{
                attr: new gfx.Attribute('a_influence', gfx.Format.RGB32F),
                values: data.w.map((v,i) => i%3 === 2 ? v/255 : v),
            }],
            minPos: new Vec3(-.9, -.18, -1),
            maxPos: new Vec3(.9, 2.2, 1.2),
        });
        renderer.mesh = this.mesh;
        renderer.setMaterial(this.cloth, 0);
        this.update(0,0,0,0,false,false);
    }

    update(time: number, dt: number, dx: number, dz: number, held: boolean, portioning: boolean, atStove = false, atCounter = false) {
        const distance = Math.hypot(dx,dz);
        const moving = distance > .0001;
        const p = this.root.position;
        const [paperX,paperZ]=this.paper;
        const atDesk = portioning && !moving && !held && Math.hypot(paperX-p.x, paperZ-p.z) < 1.13;
        if (moving) this.target = Math.atan2(dx,dz);
        else if (atDesk) this.target = Math.atan2(paperX-p.x, paperZ-p.z);
        else if (atStove) this.target = this.stoveYaw;
        else if (atCounter) this.target = 0;
        const turn = this.target - this.yaw;
        this.yaw += Math.atan2(Math.sin(turn),Math.cos(turn)) * (1-Math.exp(-dt*18));
        this.root.setRotationFromEuler(0,this.yaw*180/Math.PI,0);
        this.phase = (this.phase + distance/1.93) % 1;
        this.gait = approach(this.gait, moving ? Math.min(1,distance/(dt*2.6)) : 0, dt, 19);
        this.hold = approach(this.hold, held ? 1 : 0, dt, 26);
        this.workWeight = approach(this.workWeight, atDesk ? 1 : 0, dt, 19);
        const clips = this.data.clips;
        this.pose.read(clips.Rest,time/3);
        if (this.gait > .0001) {
            this.layer.read(clips.Stride,this.phase);
            this.pose.blend(this.layer,this.gait);
        }
        if (this.hold > .0001) {
            this.layer.read(clips.Carry,time/3);
            this.pose.blend(this.layer,this.hold,true);
        }
        if (this.workWeight > .0001) {
            this.layer.read(clips.Script,time/.8);
            this.pose.blend(this.layer,this.workWeight);
        }
        // The export uses world-space rest pivots and local rotation deltas.
        for (let i=0; i<this.skin.length; i++) {
            const parent = this.data.joints[i][1], r = this.pose.rotation[i], c = this.pivot[i];
            Quat.normalize(r,r);
            Vec3.transformQuat(this.displacement,c,r);
            Vec3.subtract(this.displacement,c,this.displacement);
            if (parent < 0) Vec3.add(this.displacement,this.displacement,this.pose.offset);
            Mat4.fromRT(this.relative,r,this.displacement);
            if (parent < 0) Mat4.copy(this.skin[i],this.relative);
            else Mat4.multiply(this.skin[i], this.skin[parent], this.relative);
        }
        this.cloth.passes[0].setUniformArray(this.handle, this.skin);
        Vec3.transformMat4(this.right,this.palmR,this.skin[6]);
        Vec3.transformMat4(this.left,this.palmL,this.skin[9]);
        this.tray.setPosition((this.right.x+this.left.x)/2,(this.right.y+this.left.y)/2,(this.right.z+this.left.z)/2);
        this.scoop.setPosition(this.right);
        this.scoop.setRotationFromEuler(-22 + 5*Math.sin(15*time),0,14);
        this.scoop.active = atDesk && this.workWeight > .89;
    }

    destroy() {
        this.cloth.destroy();
        this.mesh.destroy();
    }
}
