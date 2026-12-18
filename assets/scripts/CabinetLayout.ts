// 与 Overlay 共用 1280 × 720 设计坐标。场景生成器和两台相机都按这份布局定位。
export const drawerPitch=10;
// 与 artSource/cabinet/build.py 的开屉和药材烘焙角度一致。
export const openPitch=46;
export const paperCapacity=3;
// 翻页箭头嵌在纸托的铜把手上。透明热区向外延伸，内侧与退药区留出间隔。
export const arrowHitWidth=58;
export const countY=-27;
export const pileY=13;
export const prescriptionScale=1.1;
export const prescriptionY=146;
export const toolbarY=-292;
export const ribbonY=-76;
export const pull=74;
export function drawerCenter(slot:number){
    const x=(slot%6-2.5)*122,y=(2-Math.floor(slot/6))*90;
    return {x,y,front:y*Math.cos(drawerPitch*Math.PI/180)};
}

// Blender 导出的局部原点不一定在药堆中心。按实际观察角度计算投影外廓，
// 并保留最低点，避免切片埋入衬纸或整堆悬空。
export function scoopBounds(parts:{positions:number[]}[],angle:number){
    const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
    let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity,base=Infinity;
    for(const {positions:p} of parts){
        for(let k=0;k<p.length;k+=3){
            const x=p[k],y=p[k+1]*c-p[k+2]*s;
            left=Math.min(left,x);right=Math.max(right,x);
            bottom=Math.min(bottom,y);top=Math.max(top,y);
            base=Math.min(base,p[k+1]);
        }
    }
    return {x:(left+right)/2,y:(bottom+top)/2,w:right-left,h:top-bottom,base};
}

// 全开时，屉面上沿和衬纸后沿投影在屉面原点上方约 38 和 84 处。
// 用这段可见区域排布，把投影中心反算为沿屉底的深度。
const openAngle=openPitch*Math.PI/180;
const drawerRows=[
    [],
    [[0,61]],
    [[-23,61],[23,61]],
    [[0,70],[-21,52],[21,52]],
    [[-21,72],[21,72],[-21,50],[21,50]],
];
export function drawerPiles(parts:{positions:number[]}[]){
    const b=scoopBounds(parts,openPitch);
    const c=Math.cos(openAngle),s=Math.sin(openAngle);
    return drawerRows.map((row,count)=>{
        const maxHeight=count<=2?36:count===3?23:20;
        const scale=Math.min((count===1?62:41)/b.w,maxHeight/b.h);
        const y=15.7-b.base*scale; // 衬纸上表面为 15.5
        return row.map(([cx,cy])=>({
            x:cx-b.x*scale,y,
            z:(y*c+b.y*scale-cy)/s,
            scale,
            shadowX:cx+1,shadowZ:(15.6*c-cy+2)/s,
            rx:b.w*scale*.65,rz:b.h*scale*.62/s,
        }));
    });
}

export function cabinetLayout(width=1280,height=720,paged=false){
    const k=Math.min(width/1280,height/720);
    const w=width/k;
    const wide=Math.max(0,Math.min(1,(w-1280)/224));
    // 柜架宽 826，柜顶至底排拉屉共 616。优先保留上沿瓶罐与最下排的触摸空间。
    const scale=1.04+.05*wide;
    const column=346+46*wide;
    const gap=26+18*wide;
    const cabinetX=-(column+gap)/2;
    const cabinetY=-22;
    const sideX=(826*scale+gap)/2;
    const arrowX=column*313/650;
    const paperWidth=paged?2*arrowX-arrowHitWidth-6:column*.86;
    return {
        scale,cabinetX,cabinetY,sideX,column,arrowX,
        backX:cabinetX-357*scale,backY:cabinetY+273*scale+39,
        cellWidth:Math.floor(paperWidth/paperCapacity),
        orthoHeight:height/(2*k),
    };
}
export type CabinetLayout=ReturnType<typeof cabinetLayout>;
