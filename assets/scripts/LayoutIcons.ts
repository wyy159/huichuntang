import {Color,Graphics,Node} from 'cc';

// Small painted marks, kept as editable graphics so UI scaling never blurs the linework.
export function paintTool(button:Node,tool=button.name){
    const g=button.getChildByName('Icon')!.getComponent(Graphics)!;
    const c=(hex:string)=>new Color().fromHEX(hex);
    const gold='#ffcf76',ivory='#fff0c6',leaf='#a7e8b4',dark='#593323',clay='#db7548';
    const fill=(hex:string)=>g.fillColor=c(hex);
    const stroke=(hex:string,w:number)=>{g.lineWidth=w;g.strokeColor=c(hex)};
    function path(points:number[],hex=gold,w=2.2){
        stroke(hex,w);g.moveTo(points[0],points[1]);
        for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
        g.stroke();
    }
    function rect(x:number,y:number,w:number,h:number,hex:string,r=1){
        fill(hex);g.roundRect(x,y,w,h,r);g.fill();
    }
    function dot(x:number,y:number,r:number,hex=ivory){fill(hex);g.circle(x,y,r);g.fill()}
    function oval(x:number,y:number,w:number,h:number,hex:string){fill(hex);g.ellipse(x,y,w,h);g.fill()}
    g.clear();
    switch(tool){
        case 'Title':case 'LayoutButton':case 'Snap':
            for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++){
                const a=(x-y)*7,b=(x+y)*4.5;
                path([a-6,b,a,b+3.7,a+6,b,a,b-3.7,a-6,b],x===y?ivory:gold,1.4);
            }
            dot(0,0,2,ivory);break;
        case 'cabinet':
            rect(-18,-13,36,26,dark,3);rect(-19,12,38,3,gold);
            for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
                rect(i*11-4.9,j*7.6-3.3,9.8,6.6,clay);
                rect(i*11-3,j*7.6+.1,6,2.2,ivory);dot(i*11,j*7.6-1.5,1,gold);
            }
            rect(-18,-15,36,2,gold);break;
        case 'desk':
            rect(-18,-6,36,4.5,gold);rect(-16,-14,3,9,clay);rect(13,-14,3,9,clay);
            path([0,-2,0,15],ivory);path([-14,10,14,10],gold);
            for(const x of [-11,11]){
                path([x-5,2,x,10,x+5,2],ivory,1.4);
                oval(x,2,6,2,gold);
            }
            dot(0,13,2.4,gold);break;
        case 'stove':
            rect(-13,-14,26,12,clay,3);rect(-15,-5,30,3,gold);
            oval(0,-11,7,4,dark);oval(0,-10,3,3.5,gold);
            oval(0,4,12,7,leaf);rect(-13,6,26,3,ivory);rect(-8,10,16,2.7,gold);
            dot(0,14,2.5,gold);break;
        case 'seating':
            for(const x of [-10,10]){
                rect(x-7,-12,2.5,11,gold);rect(x+4.5,-12,2.5,11,gold);
                rect(x-8,-5,16,5,ivory);rect(x-2,0,4,12,clay);
                path([x-7,3,x-7,0,x+7,0,x+7,3],gold);
                path([x-8,12,x,10,x+8,12],gold,3);
            }break;
        case 'plant':
            for(const k of [-1,1]){
                path([0,-3,k*3,5,k*10,12,k*15,11],leaf,2.5);
                path([0,-2,k*7,4,k*14,4],leaf,2.5);
            }
            path([0,-1,-2,12],gold);dot(-2,12,3.5,ivory);dot(11,11,2.8,clay);
            oval(0,-8,9,7,'#6cc8b7');rect(-8,-5,16,3,ivory);
            rect(10,-10,10,2.5,gold);rect(14,-14,2.5,10,gold);break;
        case 'Turn':case 'Reset':
            stroke(ivory,2.5);g.arc(0,0,12,.22,5.21,false);g.stroke();
            path([5,9,12,3,16,11],gold,3);
            if(tool==='Reset')path([-6,0,0,5,6,0,5,0,5,-5,-5,-5,-5,0],gold,1.8);
            else rect(-4,-4,8,8,gold);break;
        case 'Stow':
            rect(-14,-13,28,13,gold);rect(-16,0,32,3,ivory);
            rect(-4,-6,8,2,dark);path([0,17,0,6,-5,11,0,6,5,11],ivory);break;
        case 'Route':
            path([-12,-10,6,-10,12,-4,6,2,-6,2,-12,8,-7,13,10,13],ivory);
            dot(-12,-10,4,leaf);dot(10,13,4,gold);break;
        case 'Undo':case 'Redo':{
            const d=tool==='Undo'?1:-1;
            path([-10*d,3,4*d,3,9*d,0,9*d,-5,4*d,-9,-2*d,-9],ivory);
            path([-3*d,10,-10*d,3,-3*d,-3],gold,2.6);break;
        }
    }
}
