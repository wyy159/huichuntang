// 与 Overlay 共用 1280 × 720 设计坐标。场景生成器和两台相机都按这份布局定位。
export const drawerPitch=10;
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
