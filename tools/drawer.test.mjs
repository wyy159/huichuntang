import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import rules from './load-day.cjs';
import {drawerPiles,openPitch,pull} from '../assets/scripts/CabinetLayout.ts';

const models=JSON.parse(readFileSync(new URL('../assets/resources/hall/herbs.json',import.meta.url),'utf8'));

test('开屉时每份药材都落在衬纸上，完整露出且可点击',()=>{
    const angle=openPitch*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    // build.py 的屉面高 85、厚 12，衬纸上表面高 15.5，后沿深 102。
    const lip=42.5*c+12*s,back=15.5*c+102*s;
    rules.herbs.forEach(({name},i)=>{
        const parts=models[i];
        const layouts=drawerPiles(parts);
        assert.equal(layouts.length,5);
        layouts.forEach((layout,k)=>{
            const label=name+' '+k+'份';
            assert.equal(layout.length,k,label);
            if(!k)return;
            let left=Infinity,right=-Infinity;
            for(const {x,y,z,scale} of layout){
                let base=Infinity;
                for(const {positions:p} of parts){
                    for(let j=0;j<p.length;j+=3){
                        const u=x+p[j]*scale,h=y+p[j+1]*scale,d=-z-p[j+2]*scale;
                        const v=h*c+d*s;
                        assert.ok(Math.abs(u)<50.5 && d>=14 && d<=102,label+' 超出衬纸');
                        assert.ok(v>lip+1 && v<back-1,label+' 被挡板遮挡');
                        assert.ok(Math.abs(v-pull+9)<34,label+' 超出取药热区');
                        left=Math.min(left,u);right=Math.max(right,u);
                        base=Math.min(base,h);
                    }
                }
                assert.ok(base>=15.5 && base<=16,label+' 未贴合衬纸');
            }
            assert.ok(Math.abs(left+right)<.01,label+' 没有居中');
        });
    });
});
