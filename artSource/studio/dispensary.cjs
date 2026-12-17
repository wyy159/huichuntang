// Local prop pass before the orthographic bake. Keep the source .blend and
// workmesh intact. Coordinates follow hall.py (x, height, streetward z).
const THREE = require('three');

module.exports = function dispensary(source) {
    // The original workmesh has no object names. Restrict removal to the
    // tabletop, and only replace the old set if its ink marks are present.
    const onDesk = ([, p]) => p.every((v, i) =>
        i % 3 === 0 ? v >= -4.28 && v <= -1.72 :
        i % 3 === 1 ? v >= .905 && v <= 1.65 : Math.abs(v) <= .57);
    const room = source.map(item => {
        const [paint, p, indices, text] = item;
        if ((text === '诊' || text === '药') && p[2] > 5)
            return [paint, p, indices, p[0] < 0 ? '回' : '春'];
        return item;
    });
    if (!room.some(item => item[0] === '725347' && onDesk(item))) return room;
    const data = room.filter(item => !onDesk(item));
    function add(color, geometry, x, y, z) {
        geometry.translate(x, y, z);
        const p = geometry.attributes.position;
        const i = geometry.index ? Array.from(geometry.index.array) : Array.from({length:p.count}, (_, n) => n);
        data.push([color, Array.from(p.array), i, '']);
    }
    function block(color, x, y, z, w, h, d) {
        add(color, new THREE.BoxGeometry(w,h,d), x, y, z);
    }
    function rod(color, a, b, r) {
        const u = new THREE.Vector3(...a), v = new THREE.Vector3(...b);
        const axis = v.clone().sub(u), mid = u.lerp(v,.5);
        const geo = new THREE.CylinderGeometry(r,r,axis.length(),6);
        geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), axis.normalize()));
        add(color, geo, mid.x, mid.y, mid.z);
    }

    // Twin-pan balance. The cords and crossbeam are thick enough to survive
    // the 130 px/unit bake and phone downsampling.
    const brass = 'dca456m', bronze = '9c5e27m', rim = 'ffe08dm';
    const x = -3.84, z = -.04, base = .913;
    add(bronze, new THREE.CylinderGeometry(.127,.164,.056,16), x,base+.028,z);
    add(brass, new THREE.CylinderGeometry(.065,.125,.045,16), x,base+.077,z);
    rod(bronze, [x,base+.095,z],[x,base+.63,z],.026);
    rod(brass, [x-.292,base+.57,z],[x+.292,base+.57,z],.022);
    add(rim, new THREE.IcosahedronGeometry(.053), x,base+.63,z);
    for (const s of [-1,1]) {
        const cx = x + s*.268;
        const pan = new THREE.LatheGeometry([[0,.115],[.086,.118],[.15,.18],[.15,.198],[.132,.198],[.078,.149],[0,.148]].map(p=>new THREE.Vector2(...p)),16);
        add(brass, pan, cx,base,z);
        add(rim, new THREE.TorusGeometry(.147,.011,6,16).rotateX(Math.PI/2), cx,base+.191,z);
        for (let i=0; i<3; i++) {
            const a = Math.PI*2*i/3 + .23;
            rod('774b29', [cx,base+.57,z], [cx+.14*Math.cos(a),base+.197,z+.14*Math.sin(a)],.01);
        }
    }

    // Leave the work surface at the old palm target used by the Script clip.
    block('32645e', -3.04,.923,0,.908,.021,.795);
    block('ffe5af', -3.04,.939,-.025,.768,.011,.594);
    for(let j=0; j<14; j++) {
        const a = j*2.4, r = .056*Math.sqrt(j);
        const root = new THREE.CylinderGeometry(.066,.061,.027,8).scale(1,.95,.65)
            .rotateY(a).rotateZ(Math.sin(a)*.25);
        add(['cf7f34','e7a749','fac86c'][j%3], root, -3.04+r*Math.cos(a),.964+.046-j*.003,-.025+.72*r*Math.sin(a));
    }

    // Two paper-wrapped parcels, with folded flaps and knotted red cord.
    for(const s of [-1,1]) {
        const u = -2.2+s*.035, v = s*.218, cord = 'aa3926';
        block('e5af66', u,base+.1,v,.495,.2,.363);
        block('f9ce84', u,base+.2,v,.483,.03,.352);
        block('ffe5a7', u,base+.218,v-.046,.469,.012,.231);
        block(cord, u,base+.115,v,.032,.23,.374);
        block(cord, u,base+.115,v,.504,.232,.031);
        for (const side of [-1,1]) {
            const loop = new THREE.TorusGeometry(.05,.013,5,9).scale(1,.58,1).rotateX(1.16).rotateZ(.45*side);
            add(cord, loop, u+side*.049,base+.264,v);
        }
    }
    return data;
};
