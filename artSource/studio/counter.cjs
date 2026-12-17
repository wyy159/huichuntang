// Static fixtures for the orthographic shop bake. World units: x, height, z toward the street.
const THREE = require('three');
const { RoundedBoxGeometry } = require('three/examples/jsm/geometries/RoundedBoxGeometry.js');
const { herbs } = require('../../tools/load-day.cjs');

module.exports = function counter(room) {
    // The source cabinet is built bottom up (hall.py), while the close-up counts
    // from the top left. Match label centres in the original cabinet's grid.
    const names = new Map(herbs.map(h => [h.slot, h.name]));
    const data = room.map(item => {
        const [color,p,i,text] = item;
        if (!text || color !== '482f28' || p[2] < -3.03 || p[2] > -2.86) return item;
        const col = Math.round((p[0]+5.2575)/.503);
        const row = 4-Math.round((p[1]-.49)/.386);
        return [color, p, i, names.get(row*6+col) ?? text];
    });

    function place(color, geometry, x,y,z, label='') {
        geometry.translate(x,y,z);
        const p = geometry.attributes.position;
        const indices = geometry.index ? Array.from(geometry.index.array) : Array.from({length:p.count},(_,i)=>i);
        data.push([color, Array.from(p.array), indices, label]);
    }
    function block(color,x,y,z,w,h,d,bevel=0) {
        const geo = bevel ? new RoundedBoxGeometry(w,h,d,1,bevel) : new THREE.BoxGeometry(w,h,d);
        place(color,geo,x,y,z);
    }
    const base='592b20w', frame='78321ew', panel='a9502dw', rim='bd6a3ew', gold='edb660m', brass='bf7a36m';
    const jade='16534a', ink='39322c', paper='ffedbf';
    const cz=-.12;
    block(base,0,.44,cz,2.96,.87,.825,.024);
    block(frame,0,.088,cz,3.10,.14,.95,.022);
    block(rim,0,.17,cz,3.045,.044,.907,.011);
    block(panel,0,.50,cz,2.99,.625,.85);
    for (const s of [-1,1]) {
        block(base,1.498*s,.50,cz,.025,.52,.677);
        block(panel,1.515*s,.50,cz,.022,.46,.61);
        const x=.737*s;
        block(frame,x,.50,.31,1.30,.564,.046,.022);
        block('9b472bw',x,.50,.339,1.225,.49,.022,.01);
        // Lacquer plaques edged with brass and nailed to the recessed panels.
        // Keep the lettering just above the first chair's projected backrest.
        const py=.588;
        block(base,x,py,.358,.99,.419,.055,.027);
        block(gold,x,py,.388,.943,.378,.019,.009);
        block(jade,x,py,.40,.898,.333,.017,.008);
        place('ffe5a1',new THREE.BoxGeometry(.66,.288,.001),x,py,.411,s<0?'交单':'取药');
        for (const k of [-1,1])
            place(gold,new THREE.IcosahedronGeometry(.028),x+k*.396,py,.412);
    }
    for (const x of [-1.456,0,1.456]) {
        block(frame,x,.51,.316,.120,.675,.099,.014);
        for (const y of [.228,.788]) block(brass,x,y,.325,.128,.074,.094,.01);
    }
    block(base,0,.85,cz,3.075,.106,.913,.015);
    block(brass,0,.913,cz,3.105,.025,.963);
    block('ae5632w',0,.97,cz,3.18,.102,1.02,.023);
    block('c07548w',0,1.022,cz,3.023,.012,.866);
    for (const s of [-1,1]) for (const k of [-1,1])
        block(brass,1.514*s,.975,cz+.447*k,.154,.086,.127,.013);

    // A seven-rod abacus. The beads are thick enough to separate after downsampling.
    const ax=-1.026, az=-.11;
    block('4a2720w',ax,1.047,az,.818,.042,.566,.012);
    block('d59353w',ax,1.071,az,.741,.018,.492);
    for (let i=0;i<7;i++) {
        const x=ax+.098*(i-3);
        block(gold,x,1.097,az,.016,.014,.5);
        const value=[0,2,1,4,3,1,0][i];
        for(let j=0;j<5;j++) {
            const z=j===4 ? (i%3===1?-.13:-.205) : j*.059-.046+(j<value?0:.083);
            const bead=new THREE.SphereGeometry(.045,8,4).scale(1,.83,.63);
            place(i===3?'a7351c':'54281c',bead,x,1.104,az+z);
        }
    }
    for(const s of [-1,1]) {
        block(frame,ax+.393*s,1.096,az,.046,.086,.56,.011);
        block(frame,ax,1.095,az+.264*s,.827,.083,.042,.01);
    }
    block(brass,ax,1.106,az-.087,.74,.063,.029);

    // Book of accounts, with a string binding, columns of ink and vermilion seal.
    const lx=-.212;
    block(jade,lx,1.046,-.15,.642,.032,.625,.009);
    block('e5b870',lx,1.089,-.15,.598,.058,.53);
    for (const s of [-1,1]) {
        block(paper,lx+s*.151,1.124,-.15,.288,.019,.528,.006);
        for(let j=0;j<4;j++) {
            const x=lx+s*(.052+.061*j);
            for(let k=0;k<3;k++)
                block(ink,x,1.135,-.318+k*.088,.015,.004,.073-.012*((j+2*k)%3));
        }
    }
    block('c83f20',lx+.19,1.137,.021,.079,.006,.079);
    // Green lacquer pickup tray with a light liner and a raised lip.
    const tx=.874;
    block('4a2518w',tx,1.05,cz,1.06,.045,.668,.021);
    block(gold,tx,1.08,cz,1.044,.021,.652,.009);
    block(jade,tx,1.107,cz,1.026,.046,.634,.015);
    block('f4d39a',tx,1.134,cz,.793,.008,.422);
    for(const s of [-1,1]) {
        block(jade,tx+.496*s,1.151,cz,.04,.075,.616,.014);
        block(jade,tx,1.148,cz+.297*s,.995,.070,.04,.012);
        for(const k of [-1,1]) block(gold,tx+.48*s,1.184,cz+.281*k,.065,.016,.067,.007);
    }
    return data;
};
