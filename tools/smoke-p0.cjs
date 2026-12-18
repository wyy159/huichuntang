// Node 24, Windows + Edge. 先构建 web-mobile，再运行 node tools/smoke-p0.cjs [截图目录]。
// 测试只点击场景按钮和推进 Hall.update，不直接改订单、库存、人物坐标或营业日。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');

const root = path.resolve(__dirname, '../build/web-mobile');
const types = {
    '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript',
    '.json': 'application/json', '.wasm': 'application/wasm', '.wav': 'audio/wav',
    '.png': 'image/png', '.jpg': 'image/jpeg',
};
let overrideSettings;
function serve(req, res) {
    if(overrideSettings && req.url==='/settings.json')
        return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(overrideSettings));
    if (req.url === '/favicon.ico') return res.writeHead(204).end();
    const file = path.resolve(root, '.' + req.url.split('?')[0]);
    if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
    fs.readFile(file, (err, data) => {
        if (err) return res.writeHead(404).end();
        res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }).end(data);
    });
}

async function until(label, check, timeout = 30000) {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
        const value = await check();
        if (value) return value;
        await wait(120);
    }
    throw Error('超时：' + label);
}

function protocol(socket, errors) {
    let id = 0;
    const pending = new Map();
    socket.onmessage = ({ data }) => {
        const msg = JSON.parse(data);
        const p = msg.params;
        if (msg.id) pending.get(msg.id)?.(msg);
        if (msg.method === 'Runtime.exceptionThrown')
            errors.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text);
        if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(p.type))
            errors.push(p.args.map(a => a.value ?? a.description).join(' '));
        if (msg.method === 'Log.entryAdded' && p.entry.level === 'error')
            errors.push(p.entry.text + ' ' + (p.entry.url || ''));
    };
    socket.onclose = () => {
        for (const finish of pending.values()) finish({ error: { message: 'Edge 连接中断' } });
    };
    return (method, params = {}) => new Promise((resolve, reject) => {
        const key = ++id;
        const timer = setTimeout(() => {
            pending.delete(key);
            reject(Error(method + ' 超时'));
        }, 30000);
        pending.set(key, ({ result, error }) => {
            clearTimeout(timer);
            pending.delete(key);
            if (error) reject(Error(method + ' ' + error.message));
            else resolve(result);
        });
        socket.send(JSON.stringify({ id: key, method, params }));
    });
}

// 在构建产物的页面上下文执行，使用同一套界面事件、寻路和人物状态机。
function inGame(check) {
    const cc = window.cc;
    const h = cc?.director?.getScene()?.getChildByName('Canvas')?.getComponent('Hall');
    const tap = node => {
        if (!node?.activeInHierarchy) throw Error('不可点击：' + node?.name);
        node.emit(cc.Node.EventType.TOUCH_END);
    };
    const tick = seconds => {
        for (let i = 0; i < seconds * 20; i++) {
            h.update(.05);
            if (h.guestRoots.filter(n => n.active).length > 3) throw Error('在店人数超出上限');
        }
    };
    const snapshot = () => {
        const { number, target, arrived, served, declined, closed, stock, cash } = h.day;
        const position = node => [node.position.x, node.position.z];
        return { number, target, arrived, served, declined, closed, stock: [...stock], cash,
            counts: [...h.day.counts], gross: h.day.gross, purchases: h.day.purchases,
            keeper: position(h.keeperRoot), helperPos: position(h.helperRoot),
            guests: Object.fromEntries(h.guests.filter(g=>g.order).map(g=>[g.order.serial,position(g.actor.root)])),
            stages: h.day.orders.map(o=>o.stage),
            slips: h.slips.filter(l => l.node.parent.active).map(l => l.string),
            ledger: h.ledgerPanel.active, action: h.action.string, hint: h.hint.string };
    };
    // 以真实交互推进至指定阶段。按帧检查成交位置，避免漏掉先收钱、后到柜台的错误。
    const drive = (stop, seconds=160) => {
        for(let i=0; i<seconds*2 && !stop(); i++){
            if(!h.menu && !h.day.closed && h.action.node.parent.activeInHierarchy) tap(h.action.node.parent);
            if(h.orderPanel.active){
                if(!h.draft || h.draft!==h.day.front)throw Error('柜台药单未按到店顺序打开');
                if(h.day.missing(h.draft).length){
                    if(h.acceptButton.active||!h.deferButton.active)throw Error('缺药时仍可接单');
                    tap(h.declineButton);tap(h.declineButton);
                }else tap(h.acceptButton);
            }
            if(h.cabinetView.node.active){
                if(h.day.staff)throw Error('伙计未接管抓药');
                const c=h.cabinetView;
                for(const id of h.day.active.items){
                    tap(c.drawers[id]);
                    for(let j=c.selected[id];j<h.day.active.need[id];j++)tap(c.herbHit);
                }
                tap(c.confirmButton);
            }
            for(let j=0;j<10 && !stop();j++){
                const served=h.day.served, order=h.day.active, cash=h.day.cash;
                tick(.05);
                if(h.day.served===served)continue;
                if(!order || order.stage!=='sold')throw Error('无有效药单却已收款');
                const popup=h.guests.find(g=>g.order===order)?.income;
                if(!popup?.root.activeInHierarchy || popup.amount.string!=='+'+(h.day.cash-cash))
                    throw Error('成交客人头顶的金额与实际入账不符 '+order.serial);
                const pos=snapshot(), guest=pos.guests[order.serial];
                const staff=h.day.staff===2?pos.helperPos:pos.keeper;
                if(!guest || Math.hypot(guest[0]-.29,guest[1]-1.28)>.2 || Math.hypot(staff[0]-.57,staff[1]+1.14)>.2)
                    throw Error('客人和交药人未同时抵达取药柜台 '+JSON.stringify(pos));
            }
        }
        return snapshot();
    };
    return check(h, tap, tick, snapshot, drive);
}

async function test(send, url, output) {
    for (const domain of ['Page', 'Runtime', 'Log']) await send(domain + '.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
    // 引擎初始化时检测触控能力。先启用触屏，再加载，确保后面触摸拖动是真实的触控事件。
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
    await send('Page.navigate', { url });
    async function run(check) {
        const r = await send('Runtime.evaluate', {
            expression: '(' + inGame + ')(' + check + ')', returnByValue: true, userGesture: true, awaitPromise: true,
        });
        if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
        return r.result.value;
    }
    async function shot(name) {
        await run(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))));
        const png = await send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(output, name + '.png'), Buffer.from(png.data, 'base64'));
    }

    await until('加载回春堂', async () => {
        try { return await run(h => h?.ready && h.hud.active && h.day.phase==='morning'); }
        catch (err) {
            // Page.navigate 刚返回时 about:blank 的旧上下文可能正在销毁。
            if (!/execution context|context with specified id/i.test(err.message)) throw err;
        }
    });
    await shot('morning');
    assert.ok(await run((h,tap,tick)=>{
        tick(100);
        return h.day.cash===100 && !h.day.arrived && h.day.phase==='morning';
    }));
    async function press(x,y){
        for(const type of ['mousePressed','mouseReleased'])
          await send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
    }
    await press(198,135);
    await until('打开掌柜手记',()=>run(h=>h.journalPanel.active),3000);
    await shot('journal');
    await run((h,tap,tick)=>{
        const d=h.day;
        if(h.journal.doneCount!==0||h.rumorLabel.string!==d.rumor.line||d.rumor.changed)throw Error('清晨消息或手记初始状态异常');
        for(let i=0;i<3;i++){
            tap(h.journalPanel.getChildByName('Chapter'+i));
            if(h.journal.chapter!==i)throw Error('手记未翻页');
        }
        tap(h.journalPanel.getChildByName('Back'));
    });
    await press(173,844);
    await until('打开药市',()=>run(h=>h.marketPanel.active),3000);
    await shot('market');
    await press(1220,462);
    assert.ok(await run(h=>h.market.delta[4]===2 && h.market.delta[5]===1 && h.day.cash===100),'点方笺备货');
    await shot('basket');
    await run((h,tap)=>{
        const click=name=>tap(h.marketPanel.getChildByName(name));
        click('Reset');
        for(let j=0;j<12;j++)click('Plus4');
        for(let j=0;j<12;j++)click('Plus5');
        click('Buy');
        if(h.day.cash!==100 || h.day.stock[4]!==0)throw Error('超额结算未阻止');
        click('Reset');
        [2,3,2,2,4,3].forEach((n,i)=>{for(let j=0;j<n;j++)click('Plus'+i)});
        click('Next');[0,1,4,5].forEach(i=>click('Plus'+i));
        click('Next');click('Plus1');click('Buy');click('Buy');
        if(h.day.cash!==7 || h.day.stock[13]!==1)throw Error('跨页进货异常 '+h.day.cash);
        click('Back');
    });
    await press(1231,844);
    await until('开门迎客',()=>run(h=>h.day.phase==='business'),5000);
    const idle = await run((h, tap, tick, snapshot) => {
        tick(120);
        return snapshot();
    });
    console.log('空等 120 秒', idle);
    assert.equal(idle.number, 1);
    assert.equal(idle.target, 7);
    assert.equal(idle.arrived,3);
    assert.equal(idle.slips.length,idle.arrived);
    assert.ok(!idle.closed && !idle.ledger && idle.served === 0 && idle.declined === 0);
    assert.ok(Array.isArray(idle.stock) && idle.stock.length >= 5 && idle.stock.every(n => n >= 0));
    const at=(point,x,z,label)=>assert.ok(point && Math.hypot(point[0]-x,point[1]-z)<.2,
        label+'，实际位置 '+JSON.stringify(point));
    const queue=(state,...serials)=>serials.forEach((serial,i)=>{
        at(state.guests[serial],-1.13-i*.98,1.28+i*1.05,serial+' 号未排在第 '+(i+1)+' 位');
    });
    queue(idle,1,2,3);
    at(idle.keeper,-.78,-1.14,'掌柜开店未站在接单处');
    await shot('hud');
    const blocked=await run((h,tap,tick,snapshot)=>{
        tap(h.guests.find(g=>g.order?.serial===2).tag.node.parent);
        tick(3);
        if(h.orderPanel.active || h.day.active)throw Error('队尾越过队首接单');
        return snapshot();
    });
    assert.deepEqual(blocked.stages,idle.stages);
    assert.deepEqual(blocked.stock,idle.stock);
    assert.equal(blocked.cash,idle.cash);
    queue(blocked,1,2,3);
    assert.ok(await run((h, tap, tick) => {
        tap(h.action.node.parent);tick(2);
        return h.orderPanel.active && h.draft?.serial===1;
    }), '柜台未打开一号客人药单');
    await shot('order');

    // 接单后先留在柜台，点百子柜引导后才行走。途中可以用键盘接管。
    const initialX = await run((h,tap)=>{
        tap(h.acceptButton);
        return h.keeperRoot.position.x;
    });
    const mouse = async (x,y)=>{
        for(const type of ['mousePressed','mouseReleased'])
            await send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
    };
    const pos=await run((h,tap,tick)=>{
        tick(4);
        if(h.walking||h.menu)throw Error('接单自动行走');
        return [h.keeperRoot.position.x,800+h.arrow.node.position.x*1.25,450-h.arrow.node.position.y*1.25];
    });
    assert.equal(pos[0],initialX);
    const accepted=await run((h,tap,tick,snapshot)=>snapshot());
    queue(accepted,2,3);
    at(accepted.guests[1],.29,1.28,'药包客人未移至取药处');
    await shot('guide');
    await mouse(pos[1],pos[2]);
    await until('点击柜子开始行走',()=>run(h=>h.walking),3000);
    const keyD = { key:'d', code:'KeyD', windowsVirtualKeyCode:68, nativeVirtualKeyCode:68 };
    await send('Input.dispatchKeyEvent',{type:'keyDown',...keyD});
    await until('掌柜接收键盘输入', ()=>run(h=>h.keys.size>0), 5000);
    const tookOver = await run((h,tap,tick)=>{
        const x=h.keeperRoot.position.x;
        tick(.25);
        return {walking:h.walking, start:x, end:h.keeperRoot.position.x};
    });
    await send('Input.dispatchKeyEvent',{type:'keyUp',...keyD});
    await until('松开方向键',()=>run(h=>!h.keys.size),5000);
    assert.ok(Number.isFinite(initialX)&&!tookOver.walking&&tookOver.end>tookOver.start,'键盘没有接管掌柜移动');
    await run((h,tap,tick)=>{
        tap(h.action.node.parent);
        tick(2.5);
        if(!h.cabinetView.node.activeInHierarchy)throw Error('未打开药柜');
    });
    // 在实际屏幕尺寸下，把 UI 节点的局部落点投影到浏览器的 CSS 像素。
    const cabinetPoint=(pick,index=0,dy=0)=>run(`h=>{
        const cc=window.cc,canvas=cc.game.canvas,rect=canvas.getBoundingClientRect();
        const node=(${pick})(h.cabinetView,${index});
        if(!node?.activeInHierarchy)throw Error('药柜节点不可点击 '+node?.name);
        const world=node.getComponent(cc.UITransform).convertToWorldSpaceAR(new cc.Vec3(0,${dy},0));
        const point=h.node.getComponent(cc.Canvas).cameraComponent.worldToScreen(world);
        if(!(point.x>=0&&point.x<canvas.width&&point.y>=0&&point.y<canvas.height))
            throw Error('药柜点击点超出画布 '+node.name);
        return [rect.left+point.x*rect.width/canvas.width,rect.bottom-point.y*rect.height/canvas.height];
    }`);
    const cabinetMouse=async (...args)=>mouse(...await cabinetPoint(...args));
    const stackAt=(c,j)=>c.stacks[j];
    const pileAt=j=>cabinetMouse(stackAt,j,13);
    // 逐页检查可见的模型、文字和退药热区，翻页时上一页不能残留药堆。
    const paperState=()=>run(h=>{
        const cc=window.cc,c=h.cabinetView;
        const ids=c.visibleIds;
        const multiple=c.selected.filter(n=>n>0).length>3;
        if(c.prevPage.active!==multiple||c.nextPage.active!==multiple)
            throw Error('纸托两侧箭头显隐与药味数不符');
        if(c.stacks.length!==3 || c.stacks.filter(n=>n.active).length!==ids.length || c.paperHint.node.active!==!ids.length)
            throw Error('包药纸空态或热区未更新');
        const total=c.model.paperPiles.flat().filter(n=>n.active).length;
        if(total!==ids.reduce((sum,id)=>sum+c.selected[id],0))throw Error('包药纸模型跨页残留');
        return ids.map((id,j)=>{
            const stack=c.stacks[j],label=c.counts[j].node;
            const width=c.stacks[0].getComponent(cc.UITransform).width;
            const x=(j-(ids.length-1)/2)*width*(ids.length===2?1.35:1);
            if(!stack.active || stack.parent!==c.paperHint.node.parent ||
                Math.abs(stack.position.x-x)>1e-6 || stack.position.y!==0 ||
                label.parent!==stack || label.position.x!==0 || label.position.y!==-27)
                throw Error('退药热区和份数未对齐 '+id);
            const units=c.model.paperPiles[id].filter(n=>n.active);
            const center=key=>{
                const values=units.map(n=>n.position[key]);
                return (Math.min(...values)+Math.max(...values))/2;
            };
            const dx=center('x')-x,dy=center('y')-13;
            if(units.length!==c.selected[id] || !(Math.hypot(dx,dy)<1e-6))
                throw Error('药堆未居中 '+id+' ('+dx+', '+dy+')');
            // 两套局部坐标一致时，仍可能因正交相机和 Overlay 的缩放差异出现屏幕偏移。
            const spot=stack.getComponent(cc.UITransform).convertToWorldSpaceAR(new cc.Vec3(0,13,0));
            const hit=h.node.getComponent(cc.Canvas).cameraComponent.worldToScreen(spot);
            const pile=cc.Vec3.transformMat4(new cc.Vec3(),new cc.Vec3(x,13,141),units[0].parent.worldMatrix);
            const image=c.model.camera.worldToScreen(pile);
            if(!(Math.hypot(hit.x-image.x,hit.y-image.y)<1))throw Error('药堆投影与退药热区不符 '+id);
            return [id,c.selected[id]];
        });
    });
    await wait(450);
    assert.deepEqual(await paperState(),[]);
    await shot('cabinet');
    // 1600 × 900 下实际点击四角药签和屉内药材和纸上药堆。
    for(const id of [6,11,0,3]){
        await cabinetMouse((c,i)=>c.names[i].node,id);
        await until('点击药签 '+id,async()=>await run(h=>h.cabinetView.opened)===id,3000);
        await wait(650);
        await cabinetMouse(c=>c.herbHit);
        assert.equal(await run(h=>h.cabinetView.selected.reduce((a,b)=>a+b,0)),1);
        if(id===6)await shot('flower');
        assert.deepEqual(await paperState(),[[id,1]]);
        await pileAt(0);
        assert.equal(await run(h=>h.cabinetView.selected.reduce((a,b)=>a+b,0)),0);
        await cabinetMouse(c=>c.trayFace);
        await until('推回药屉',()=>run(h=>h.cabinetView.opened===-1&&!h.cabinetView.model.tray.active),3000);
    }
    const trial=await run((h,tap)=>{
        const c=h.cabinetView;
        const before=h.day.stock.join();
        for(let id=0;id<30;id++){
            tap(c.drawers[id]); c.update(.4);c.update(.4);
            if(!c.model.tray.active || !c.model.contents[id].active || c.model.boxes[id].active)throw Error('药屉没有打开 '+id);
            tap(c.herbHit);
            if(c.model.piles[id].filter(n=>n.active).length!==Math.max(0,h.day.stock[id]-1))throw Error('内托余量错误');
            tap(c.confirmButton);
            if(!c.node.active || before!==h.day.stock.join())throw Error('错单扣库存');
            if(h.day.stock[id])tap(c.stacks[0]);tap(c.drawers[id]);c.update(.4);
        }
        tap(c.drawers[4]);tap(c.herbHit);
        return c.counts[0].string;
    });
    assert.ok(trial.includes('红枣'));
    await wait(550);await shot('dates');
    const six=[[0,2],[1,1],[6,1],[7,1],[4,4],[13,1]];
    await run((h,tap)=>tap(h.cabinetView.clearButton));
    for(let i=0;i<six.length;i++){
        await run(`(h,tap)=>{
            const c=h.cabinetView;
            tap(c.drawers[${six[i][0]}]);c.update(.4);
            for(let j=0;j<${six[i][1]};j++)tap(c.herbHit);
        }`);
        assert.deepEqual(await paperState(),six.slice(Math.floor(i/3)*3,i+1));
    }
    await run((h,tap)=>{const c=h.cabinetView;tap(c.trayFace);c.update(.4)});
    await shot('paper-page2');
    await run((h,tap)=>{
        const c=h.cabinetView;
        tap(c.drawers[10]);c.update(.4);tap(c.herbHit);
    });
    assert.deepEqual(await paperState(),[[10,1]]);
    await shot('paper-page3');
    await cabinetMouse(c=>c.nextPage);
    await until('纸上回到首页',()=>run(h=>h.cabinetView.sheet===0),3000);
    assert.deepEqual(await paperState(),six.slice(0,3));
    await cabinetMouse(c=>c.prevPage);
    await until('纸上从首页回到末页',()=>run(h=>h.cabinetView.sheet===2),3000);
    assert.deepEqual(await paperState(),[[10,1]]);
    await cabinetMouse(c=>c.prevPage);
    await until('纸上左翻到第二页',()=>run(h=>h.cabinetView.sheet===1),3000);
    assert.deepEqual(await paperState(),six.slice(3));
    await cabinetMouse(c=>c.prevPage);
    await until('纸上左翻到首页',()=>run(h=>h.cabinetView.sheet===0),3000);
    assert.deepEqual(await paperState(),six.slice(0,3));
    await cabinetMouse(c=>c.nextPage);
    await until('纸上右翻到第二页',()=>run(h=>h.cabinetView.sheet===1),3000);
    assert.deepEqual(await paperState(),six.slice(3));
    await pileAt(2); // 退回第二页最右侧的金银花，第三页唯一一味补到原处。
    assert.deepEqual(await paperState(),[...six.slice(3,5),[10,1]]);
    await pileAt(2);
    assert.deepEqual(await paperState(),six.slice(3,5));
    for(let n=3;n>=0;n--){
        await pileAt(1);
        assert.deepEqual(await paperState(),n?[[7,1],[4,n]]:[[7,1]]);
    }
    await pileAt(0); // 第二页清空，应自动回到首页并收起左右箭头。
    assert.deepEqual(await paperState(),six.slice(0,3));
    assert.ok(await run(h=>!h.cabinetView.prevPage.active&&!h.cabinetView.nextPage.active));
    await cabinetMouse(c=>c.counts[0].node); // 点击左端数量文字也退回对应药材。
    assert.deepEqual(await paperState(),[[0,1],...six.slice(1,3)]);
    await run((h,tap,tick)=>{
        const c=h.cabinetView;
        tap(c.clearButton);tap(c.drawers[0]);tap(c.herbHit);tap(c.herbHit);
        tap(c.backButton);tick(1);
        if(h.menu)throw Error('返回后自动重开');
        tap(h.action.node.parent);tick(1);
        if(!c.node.active||c.selected[0]!==2)throw Error('重开丢失份数');
        tap(c.drawers[1]);
    });
    await wait(600);await shot('peel');
    await run((h,tap)=>tap(h.cabinetView.herbHit));
    assert.deepEqual(await paperState(),[[0,2],[1,1]]);
    await shot('paper-pair');
    // 横屏触摸：屏幕缩放后，纸上模型和退药热区应仍然居中。
    await send('Emulation.setDeviceMetricsOverride',{width:896,height:414,deviceScaleFactor:1,mobile:true});
    await wait(500);
    await shot('paper-phone');
    const [pileX,pileY]=await cabinetPoint(stackAt,0,13);
    await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pileX,y:pileY}]});
    await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await until('横屏退回白芍',()=>run(h=>h.cabinetView.selected[0]===1),3000);
    assert.deepEqual(await paperState(),[[0,1],[1,1]]);
    await run((h,tap)=>{
        const c=h.cabinetView;
        tap(c.drawers[0]);tap(c.herbHit);tap(c.drawers[1]);c.update(.4);
    });
    await send('Emulation.setDeviceMetricsOverride',{width:1600,height:900,deviceScaleFactor:1,mobile:false});
    await wait(500);
    await pileAt(0); // 正开陈皮屉时退回白芍。
    assert.deepEqual(await paperState(),[[0,1],[1,1]]);
    await pileAt(1);
    assert.deepEqual(await paperState(),[[0,1]]);
    await run((h,tap)=>{
        const c=h.cabinetView;
        tap(c.drawers[0]);tap(c.herbHit);tap(c.drawers[1]);c.update(.4);
    });
    const early = await run((h,tap,tick)=>{
        const c=h.cabinetView;
        tap(c.herbHit);tap(c.confirmButton);
        if(h.day.active?.stage !== 'picked')throw Error('未完成百子柜取料');
        tap(h.action.node.parent);
        tick(.78);
        return {desk:h.keeperRoot.position, stage:h.day.active.stage,
            working:h.keeperRoot.getChildByName('BrushGrip')?.activeInHierarchy};
    });
    assert.equal(early.stage,'processing');
    assert.ok(early.working, '药匙动作未对准配药台');
    await shot('work');


    const placed=await run((h,tap,tick,snapshot,drive)=>drive(()=>h.exchangeUntil>0,8));
    assert.equal(placed.served,0,'托盘交接前已经收钱');
    assert.ok(await run(h=>h.props.counterItems.pack.activeInHierarchy),'药包不在取药托盘');
    await shot('tray');
    const firstSale=await run((h,tap,tick,snapshot,drive)=>drive(()=>h.day.served===1,8));
    assert.equal(firstSale.served,1,'第一单未在柜台交药');
    await shot('handoff');
    const boiling=await run((h,tap,tick,snapshot,drive)=>{
        const state=drive(()=>h.day.processing('stove')?.serial===3,40);
        if(h.day.orders[2]?.remaining!==20||h.day.active)throw Error('代煎没有独立计时 '+JSON.stringify(state));
        return state;
    });
    assert.equal(boiling.stages[2],'processing','第三单未开始代煎');
    at(boiling.guests[3],1.5,1.55,'代煎客人未在座椅等候');
    await shot('boiling');
    const keyA={key:'a',code:'KeyA',windowsVirtualKeyCode:65,nativeVirtualKeyCode:65};
    await send('Input.dispatchKeyEvent',{type:'keyDown',...keyA});
    await until('煎药中可移动',()=>run(h=>h.keys.size>0),3000);
    const away=await run((h,tap,tick,snapshot)=>{
        tick(.25);
        const pot=h.day.processing('stove');
        tap(h.journalButton);
        const left=pot.remaining;
        tick(25);
        if(pot.remaining!==left||h.journal.chapter!==2)throw Error('手记暂停或并行任务引导失败');
        return snapshot();
    });
    await send('Input.dispatchKeyEvent',{type:'keyUp',...keyA});
    assert.ok(away.keeper[0]<boiling.keeper[0]-.7,'掌柜被锁在药炉前');
    await run((h,tap)=>tap(h.journalPanel.getChildByName('Back')));
    await press(324,844); // 3 号仍在炉上，点第二张单接待 4 号。
    const two=await run((h,tap,tick,snapshot,drive)=>{
        tick(2);
        if(h.draft?.serial!==4)throw Error('点击药单后未在柜台接待四号 '+JSON.stringify(snapshot()));
        const pot=h.day.processing('stove'),before=pot.remaining;
        tick(.5);
        if(pot.remaining>=before)throw Error('看单时药炉被暂停');
        tap(h.acceptButton);
        if(h.day.jobs.length!==2||h.journal.completedOn[10]!==1)throw Error('并行任务未入手记');
        return drive(()=>!!h.day.processing('desk'),6);
    });
    assert.deepEqual(two.stages.slice(2,4),['processing','processing'],'炉、案同时制作');
    await shot('parallel');
    const sale4=await run((h,tap,tick,snapshot,drive)=>drive(()=>h.day.orders[3].stage==='sold',8));
    assert.deepEqual(sale4.stages.slice(2,4),['processing','sold'],'第四单应先交付');
    console.log('药炉工作中，四号先取药',sale4.stages);
    const stillBusy=await run((h,tap,tick,snapshot)=>{
        tap(h.action.node.parent);tick(2);
        if(h.draft?.serial!==5)throw Error('第五单未按次序接待');
        tap(h.acceptButton);tap(h.action.node.parent);tick(1.5);
        const c=h.cabinetView,pot=h.day.processing('stove');
        if(!pot||!c.node.active||!h.cabinetHeat.node.parent.active)throw Error('药柜内看不到炉火进度');
        tap(c.drawers[1]);tap(c.herbHit);
        tick(pot.remaining+1);
        if(h.day.active?.serial!==5||c.selected[1]!==1||!h.cabinetHeat.string.includes('煎好'))throw Error('煎好打断抓药');
        return snapshot();
    });
    assert.deepEqual(stillBusy.stages.slice(2,5),['ready','sold','accepted']);
    await shot('cabinet-ready');
    const pickup=await run((h,tap,tick,snapshot,drive)=>{
        tap(h.cabinetView.backButton);
        tap(h.slips[0].node.parent);
        if(h.day.active.serial!==3)throw Error('不能切回汤药');
        return drive(()=>h.exchangeUntil>0,8);
    });
    assert.equal(pickup.stages[2],'ready','掌柜到柜台前不得自动交货');
    at(pickup.guests[3],.29,1.28,'代煎客人未回柜台取药');
    await shot('pickup');
    await run((h,tap,tick,snapshot,drive)=>{
        drive(()=>h.cabinetView.node.active,6);
        if(h.day.orders[2].stage!=='sold'||h.day.active?.serial!==5||h.cabinetView.selected[1]!==1)
            throw Error('交付第三单后第五单抓药进度丢失 '+JSON.stringify(snapshot()));
    });
    const ledger = await run((h,tap,tick,snapshot,drive)=>drive(()=>h.ledgerPanel.active));
    console.log('首日结束', ledger);
    await shot(ledger.ledger ? 'ledger' : 'stalled');
    assert.ok(ledger.ledger && ledger.closed, '未进入日结');
    assert.equal(ledger.arrived, 7);
    assert.equal(ledger.served, 7);
    assert.equal(ledger.gross,132);
    assert.equal(await run(h=>h.day.profit),49);
    assert.equal(await run(h=>h.journal.doneCount),10,'首日应完成十项');
    assert.equal(ledger.declined, 0);
    assert.ok(ledger.counts.every(n => n > 0), '首日应实际交付全部三种商品');
    assert.equal(ledger.cash, idle.cash + ledger.gross);
    assert.ok(ledger.cash > idle.cash && ledger.stock.some((n, i) => n < idle.stock[i]));
    assert.ok(ledger.stock.every(n => n >= 0));

    await run((h,tap)=>tap(h.ledgerPanel.getChildByName('Detail')));
    await shot('details');
    await run((h,tap,tick)=>{
        tap(h.ledgerPanel.getChildByName('Transactions').getChildByName('Page'));
        tap(h.ledgerPanel.getChildByName('Back'));tick(8);
        if(h.menu||h.day.phase!=='evening')throw Error('闭店回铺失败');
    });
    await shot('evening');
    await run((h,tap,tick)=>{
        tap(h.action.node.parent);tap(h.ledgerPanel.getChildByName('Sleep'));tick(20);
        if(h.day.arrived!==1||h.day.phase!=='morning')throw Error('第二天清晨只应有早客一位');
        if(h.day.rumor.changed!==2||h.rumorLabel.string!==h.day.rumor.line)throw Error('今日消息未影响订单');
        if(h.journal.doneCount!==10)throw Error('手记记录未保留到次日');
    });
    await shot('early');
    await press(482,846);
    await until('打开早客药单',()=>run(h=>h.orderPanel.active),3000);
    await shot('early-order');
    await press(1095,657);
    await until('按早客药单采购',()=>run(h=>h.marketPanel.active),3000);
    await shot('early-market');
    await run((h,tap,tick)=>{
        if(h.market.delta[4]!==1 || h.day.phase!=='morning')throw Error('早客红枣缺量应为一份');
        const click=name=>tap(h.marketPanel.getChildByName(name));
        click('Reset');
        for(const id of [0,0,1,5,5])click('Plus'+id);
        click('Next');
        for(const id of [1,1,2])click('Plus'+id);
        click('Buy');
        click('Back');
        const early=h.day.front;
        tap(h.action.node.parent);
        if(h.day.front!==early||h.day.arrived!==1||h.day.arrivalRemaining!==h.freshRules.guestInterval)
            throw Error('开门后早客应保留原单，第二位使用后续间隔');
    });
    const next = await run((h, tap, tick, snapshot) => {
        // 清晨只有一位早客，留出另两位进店和排队的时间再约回队首。
        tick(2*h.freshRules.guestInterval+8);
        const before = snapshot();
        if(before.arrived!==3||before.stages.some(stage=>stage!=='waiting'))throw Error('次日队伍未排齐');
        tap(h.action.node.parent);
        tick(2);
        if(!h.orderPanel.active || h.draft?.serial!==1)throw Error('次日未从队首接单');
        return {before};
    });
    await shot('shortage');
    next.after=await run((h,tap,tick,snapshot)=>{
        if(h.acceptButton.active||!h.deferButton.active||h.marketButton.active)throw Error('营业缺货显示异常');
        tap(h.deferButton);
        if(h.day.deferred.length!==1)throw Error('约回失败');
        tick(h.day.arrivalRemaining+10);
        return snapshot();
    });
    console.log('次日约回一单', next.after);
    assert.equal(next.before.number, 2);
    assert.equal(next.before.target, 10);
    assert.equal(next.before.cash, ledger.cash-38);
    assert.equal(next.before.stock[4],0);
    assert.equal(next.after.stages[0],"deferred");
    assert.equal(next.after.declined, 0);
    assert.equal(next.after.served, 0);
    assert.equal(next.after.arrived, next.before.arrived + 1);
    assert.equal(next.after.cash, next.before.cash);
    assert.deepEqual(next.after.stock, next.before.stock);
    assert.ok(!next.after.closed && !next.after.ledger);
    queue(next.after,2,3,4);
    await shot('day2');

    // 雇抓药伙计，余款不足时不可直接升级。
    const junior = await run((h, tap, tick, snapshot, drive) => {
        tap(h.hireButton);
        tap(h.juniorBuyButton);
        if (h.day.staff !== 1) throw Error('招募失败');
        return drive(()=>h.day.served===1,20);
    });
    assert.equal(junior.served, 1, '伙计没有把药材送到工作台');
    assert.equal(junior.cash, ledger.cash - 100 + junior.gross - junior.purchases);
    await run((h,tap,tick) => {
        tap(h.hireButton); tap(h.seniorBuyButton); tick(4);
        if (h.day.staff !== 1) throw Error('现银不足却能进修');
        tap(h.offersBackButton);
        tap(h.stockButton);
        return true;
    });
    await shot('stock');
    await run((h,tap)=>tap(h.stockBackButton));
    const hired = await run((h,tap,tick,snapshot,drive)=>{
        return { ...drive(()=>h.ledgerPanel.active,220), state:h.day.active?.stage,
            helper:h.helperJob, staff:h.day.staff };
    });
    console.log('伙计、库存不足、混合日结', hired);
    await shot(hired.ledger ? 'second-ledger' : 'staff-stalled');
    assert.ok(hired.ledger && hired.closed && hired.purchases>0);
    // 小道消息可能改变最后几单。按实际生成的每张方子核算应成交数量。
    const expected=await run(h=>{
        const d=h.day,left=d.stock.map((n,i)=>n+d.consumed[i]);
        let sold=0;
        for(const o of d.orders.slice(1)){
            if(o.items.some(id=>left[id]<o.need[id]))continue;
            sold++;
            for(const id of o.items)left[id]-=o.need[id];
        }
        return sold;
    });
    assert.equal(hired.served,expected);
    assert.equal(hired.declined,9-expected);
    assert.equal(hired.cash,ledger.cash+hired.gross-hired.purchases-100);

    await send('Emulation.setDeviceMetricsOverride', { width: 896, height: 414, deviceScaleFactor: 1, mobile: true });
    await wait(450);
    await run((h,tap,tick)=>{
        tap(h.ledgerPanel.getChildByName('Sleep'));tick(2);
        tap(h.marketButton);
        if(!h.market.reserved || h.day.returns.length!==1)throw Error('未显示回头客');
        // 退清与随机订单相关的余货，确保下面只为预约单备货。
        for(let g=0;g<5;g++){
            for(let i=0;i<6;i++){
                const n=h.day.stock[h.market.group*6+i];
                for(let k=0;k<n;k++)tap(h.marketPanel.getChildByName('Minus'+i));
            }
            tap(h.marketPanel.getChildByName('Next'));
        }
        tap(h.marketPanel.getChildByName('Recipe0'));
    });
    await shot('reserved');
    const third = await run((h,tap,tick,snapshot)=>{
        tap(h.marketPanel.getChildByName('Buy'));tap(h.marketPanel.getChildByName('Back'));
        tap(h.action.node.parent);
        const d=h.day,{firstGuestDelay,guestInterval}=h.freshRules;
        if(d.arrived||d.arrivalRemaining!==firstGuestDelay)throw Error('预约首客应从开门开始等待');
        tap(h.clockButton);tick(5);
        if(d.arrived||d.arrivalRemaining!==firstGuestDelay)throw Error('暂停时进店倒计时仍在推进');
        tap(h.clockButton);
        while(d.arrivalRemaining>.050001){
            const left=d.arrivalRemaining;
            tick(.05);
            if(d.arrived||d.arrivalRemaining>=left)throw Error('首客提前进店或等待时间未减少');
        }
        tick(.05);
        if(d.arrived!==1||d.arrivalRemaining!==guestInterval)throw Error('预约首客到店后未开始后续间隔');
        if(!h.day.front.returning || h.day.front.recipe!==h.day.returns[0].recipe || h.day.missing(h.day.front).length)throw Error('回头客药单不一致');
        if(guestInterval>.1){
            tick(guestInterval-.1);
            if(d.arrived!==1)throw Error('第二位客人提前进店');
        }
        tick(guestInterval+8);
        tap(h.clockButton); const now=h.time; tick(5);
        if(!h.paused || h.time !== now) throw Error('暂停未生效');
        tap(h.clockButton);
        tap(h.zoomOut); tick(1);
        return {...snapshot(), staff:h.day.staff};
    });
    assert.equal(third.number,3);
    assert.equal(third.staff,1);
    await shot('wide');
    // 触摸操作走真正的画布坐标和命中测试链。
    const touch = async (type, x, y) => send('Input.dispatchTouchEvent', {
        type, touchPoints: type === 'touchEnd' ? [] : [{x,y}]
    });
    const click = async (x,y)=>{
        await touch('touchStart',x,y);
        await touch('touchEnd');
        await wait(220);
    };
    await click(448 + 345*414/720, 207 + 315*414/720);
    await run((h,tap,tick)=>tick(2));
    await shot('wide-order');
    assert.ok(await run(h=>h.orderPanel.active), '手机横屏下无法点开药单');
    await click(448 + 174*414/720, 207 + 155*414/720);
    assert.ok(await run(h=>!!h.day.active || h.day.served>0), '手机横屏下无法确认接单');
    await run((h,tap,tick,snapshot,drive)=>{
        drive(()=>h.day.served===1,25);
        if(!h.day.served)throw Error('预约单未交付');
        tick(4);tap(h.zoomIn);tap(h.zoomIn);tap(h.zoomIn);tap(h.zoomIn);tick(2)});
    await shot('wide-zoom');
    const walkStart = await run(h=>h.keeperRoot.position.x);
    const [tagX,tagY]=await run(h=>{
        const tag=h.guests.find(g=>g.order===h.day.front).tag.node.parent;
        return [448+tag.position.x*414/720,207-tag.position.y*414/720];
    });
    await touch('touchStart',tagX,tagY);
    await touch('touchMove',tagX+95,tagY);
    await until('触屏拖动',()=>run(h=>h.stick[0]>0),5000);
    await run((h,tap,tick)=>tick(.25));
    await touch('touchEnd');
    assert.ok(await run(h=>!h.orderPanel.active && !h.walking),'拖动气泡时误接单');
    assert.ok(await run(h=>h.keeperRoot.position.x)>walkStart,'触摸拖动未移动掌柜');
    await run((h,tap,tick)=>{
       tap(h.action.node.parent);tick(5);
       tap(h.declineButton); if(h.day.declined!==0)throw Error('未确认就婉拒');
       tap(h.declineButton); if(h.day.declined!==1)throw Error('婉拒失败');
    });

    // 有预约的第三日正常做完，第四日用早市进价接早客。
    const finished = await run((h,tap,tick,snapshot,drive)=>drive(()=>h.ledgerPanel.active,220));
    assert.ok(finished.ledger && finished.number===3 && finished.served===1 && finished.declined===9);
    await shot('phone-ledger');
    await click(448+155*414/720,207+249*414/720);
    await run((h,tap,tick)=>{
        tick(8);
        if(h.day.number!==4||h.day.phase!=='morning'||h.day.arrived!==1)throw Error('第四日早客');
        tap(h.morningTip.node.parent);
        if(!h.orderPanel.active)throw Error('早客药单');
        if(h.day.missing(h.draft).length){
            const before=h.day.cash,cost=h.draft.recipe.cost;
            tap(h.acceptButton);
            tap(h.marketPanel.getChildByName('Buy'));
            if(h.day.cash!==before-cost)throw Error('早市多扣款');
            tap(h.marketPanel.getChildByName('Back'));
            tap(h.morningTip.node.parent);
        }
        tap(h.acceptButton);
        if(h.day.phase!=='business'||!h.day.active||h.day.cash!==h.day.openingCash-h.day.purchases)throw Error('开门并接单');
    });
    // 通过测试服务器更换配置，再刷新实际 Web 构建。用户的配置文件始终不动。
    overrideSettings={加工费:{药包:2,香贴:3,代煎:4},制作秒数:{包药:6,装贴:4,煎药:45},经营:{首日客数:3},移动速度:{掌柜:3}};
    await send('Page.reload',{ignoreCache:true});
    await until('刷新价格',async()=>{
        try{return await run(h=>h?.ready&&h.day.number===1);}
        catch(e){if(/execution context|context with specified id/i.test(e.message))return false;throw e;}
    });
    assert.equal(await run((h,tap,tick,snapshot,drive)=>{
        tap(h.action.node.parent);tick(h.day.arrivalRemaining+5);
        const fee=h.day.front.fee;
        if(h.day.target!==3||h.journal.doneCount!==1)throw Error('刷新未重开或客数配置不生效');
        tap(h.action.node.parent);tap(h.acceptButton);
        const x=h.keeperRoot.position.x,z=h.keeperRoot.position.z;
        tap(h.action.node.parent);tick(.1);
        if(Math.abs(Math.hypot(h.keeperRoot.position.x-x,h.keeperRoot.position.z-z)-.3)>.001)throw Error('掌柜移速未刷新');
        drive(()=>!!h.day.processing('desk'),10);
        if(h.day.processing('desk')?.remaining!==6)throw Error('制作时长未刷新');
        return fee;
    }),16);
    console.log('刷新后春和散由 19 文改为 16 文，客数、移速及制作时长已生效');

}

async function main() {
    assert.ok(fs.existsSync(path.join(root, 'index.html')), '请先构建 web-mobile');
    const edge = [process.env.EDGE_PATH, ...['ProgramFiles(x86)', 'ProgramFiles', 'LOCALAPPDATA']
        .map(key => path.join(process.env[key] || '', 'Microsoft/Edge/Application/msedge.exe'))]
        .find(file => file && fs.existsSync(file));
    assert.ok(edge, '未找到 Edge，请设置 EDGE_PATH');
    const output = process.argv[2] ? path.resolve(process.argv[2]) : fs.mkdtempSync(path.join(os.tmpdir(), 'hct-shots-'));
    fs.mkdirSync(output, { recursive: true });
    console.log('截图目录', output);
    const server = http.createServer(serve);
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'hct-edge-'));
    const errors = [];
    let browser, socket, send;
    try {
        server.listen(0, '127.0.0.1');
        await once(server, 'listening');
        const url = 'http://127.0.0.1:' + server.address().port + '/index.html';
        browser = spawn(edge, [
            '--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
            '--user-data-dir=' + profile, '--remote-debugging-port=0', '--use-angle=swiftshader',
            '--autoplay-policy=no-user-gesture-required', 'about:blank',
        ], { windowsHide: true, stdio: 'ignore' });
        await once(browser, 'spawn');
        // 只从本次新建的独立配置目录读取随机端口，不探测用户的浏览器。
        const portFile = path.join(profile, 'DevToolsActivePort');
        const page = await until('启动无头 Edge', async () => {
            if (browser.exitCode !== null) throw Error('Edge 提前退出 ' + browser.exitCode);
            if (!fs.existsSync(portFile)) return;
            const port = parseInt(fs.readFileSync(portFile, 'utf8'), 10);
            if (!port) return;
            const pages = await fetch('http://127.0.0.1:' + port + '/json/list').then(r => r.json());
            return pages.find(p => p.type === 'page' && p.url === 'about:blank');
        });
        socket = new WebSocket(page.webSocketDebuggerUrl);
        await once(socket, 'open');
        send = protocol(socket, errors);
        await test(send, url, output);
        assert.deepEqual(errors, [], '运行时或控制台异常');
        console.log('清晨备货、早客、柜台排队、抓药、交付、闭店账本、跨日预约、横屏测试通过');
    } finally {
        if (errors.length) console.error(errors.join('\n'));
        if (send && socket.readyState === WebSocket.OPEN) send('Browser.close').catch(() => {});
        if (browser?.pid && browser.exitCode === null) {
            await Promise.race([once(browser, 'exit'), wait(3000, undefined, { ref: false })]);
            if (browser.exitCode === null) browser.kill();
        }
        socket?.close();
        server.close();
        server.closeAllConnections();
        // 只清理本次 mkdtemp 创建的 Edge 缓存，绝不删除截图输出路径。
        if (path.dirname(profile) === path.resolve(os.tmpdir()) && path.basename(profile).startsWith('hct-edge-'))
            fs.rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
    }
}
main().catch(err => { console.error(err); process.exitCode = 1; });
