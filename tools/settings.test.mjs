import {test,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import rules from './load-day.cjs';
import {settings,applySettings,loadSettings,settingsSnapshot} from '../assets/scripts/Settings.ts';

const source=JSON.parse(readFileSync(new URL('../build-templates/web-mobile/settings.json',import.meta.url),'utf8'));
const baseline=structuredClone(settings);
afterEach(()=>assert.equal(applySettings({}),''));

test('试玩配置中每段均可解析，药材目录完整',()=>{
    assert.deepEqual(Object.keys(source.药材).sort(),Object.keys(baseline.herbs).sort());
    assert.equal(applySettings(source),'');
    assert.equal(settings.cash,source.经营.启动资金);
    assert.equal(settings.firstGuestDelay,source.经营.首客等待秒数);
    assert.equal(settings.guestInterval,source.经营.进店间隔秒数);
    assert.equal(settings.duration[2],source.制作秒数.煎药);
    assert.equal(settings.keeperSpeed,source.移动速度.掌柜);
    assert.equal(settings.herbs.白芍.initial,source.药材.白芍.初始库存);
    assert.equal(settings.herbs.白芍.cost,source.药材.白芍.进价);
    assert.equal(settings.hireFees[2],source.雇工.熟练伙计);
});

test('各项切换保持对象引用不变，缺省值不受上次读取影响',()=>{
    const ref=settings;
    const patch={
        移动速度:{掌柜:3.1,伙计:3.2,顾客:3.3,离店:3.4},
        制作秒数:{包药:0.6,装贴:0.9,煎药:45},
        加工费:{药包:2,香贴:4,代煎:0},
        经营:{启动资金:58,首日客数:4,每日客数:8,首客等待秒数:1.5,进店间隔秒数:4.25,小道消息影响单数:0,每味库存上限:15},
        雇工:{开放日:4,抓药伙计:72,熟练伙计:160,保留资产:12},
        药材:{白芍:{进价:3,初始库存:15}},
    };
    assert.equal(applySettings(patch),'');
    assert.equal(ref,settings);
    assert.deepEqual(settings,{
        keeperSpeed:3.1,helperSpeed:3.2,guestSpeed:3.3,exitSpeed:3.4,
        duration:[0.6,0.9,45],fees:[2,4,0],
        cash:58,firstGuests:4,guests:8,rumorBoost:0,stockLimit:15,
        firstGuestDelay:1.5,guestInterval:4.25,
        hireDay:4,hireFees:[0,72,160],reserve:12,herbs:{...baseline.herbs,白芍:{cost:3,initial:15}},
    });
    assert.equal(applySettings({经营:{启动资金:108}}),'');
    assert.deepEqual(settings,{...baseline,cash:108});
});

test('整份校验拒绝错误字段、类型、负值、容量冲突和倒挂的雇工价',()=>{
    assert.equal(applySettings({经营:{启动资金:39}}),'');
    const before=structuredClone(settings);
    for(const bad of [
        null, [], false, '100', {移动速度:null}, {经营:{首日客数:0}},
        {移动速度:{伙计:Infinity}}, {制作秒数:{煎药:'20'}}, {制作秒数:{包药:0}},
        {经营:{小道消息影响单数:0.4}}, {经营:{每日客数:99}}, {加工费:{香贴:-2}},
        {经营:{首客等待秒数:-1}}, {经营:{首客等待秒数:60.1}},
        {经营:{进店间隔秒数:'3'}}, {经营:{进店间隔秒数:61}},
        {药材:{白芍:{进价:1,初始库存:13}}}, {药材:{红枣:{价钱:8}}}, {药材:{未收录:{进价:9}}},
        {加工费:{药包:3},雇工:{抓药伙计:241}}, {制作时长:{}},
    ]){
        assert.ok(applySettings(bad),JSON.stringify(bad));
        assert.deepEqual(settings,before);
    }
});

test('进店间隔独立配置，读档保留剩余等待，旧营业档不重新倒计时',()=>{
    const {Day}=rules;
    const day=new Day();
    day.open();
    assert.equal(day.arrivalRemaining,3);
    day.elapseArrival(3);
    assert.ok(day.admit());
    assert.equal(day.arrivalRemaining,6);
    day.elapseArrival(1.25);
    const saved=day.snapshot();
    assert.equal(Day.restore(saved).arrivalRemaining,4.75);
    const legacy={...saved};
    delete legacy.arrivalRemaining;
    assert.equal(Day.restore(legacy).arrivalRemaining,0);
    for(const wait of [-1,6.01,Infinity])assert.throws(()=>Day.restore({...saved,arrivalRemaining:wait}));

    assert.equal(applySettings({经营:{首客等待秒数:0,进店间隔秒数:60}}),'');
    const cfg=settingsSnapshot();
    assert.equal(cfg.经营.首客等待秒数,0);
    assert.equal(cfg.经营.进店间隔秒数,60);
    const next=new Day();
    next.open();
    assert.equal(next.arrivalRemaining,0);
    assert.ok(next.admit());
    assert.equal(next.arrivalRemaining,60);
    next.elapseArrival(90);
    assert.equal(next.arrivalRemaining,0);
    assert.ok(next.admit());
    assert.equal(next.arrivalRemaining,60);
});

test('每次载入都请求最新 settings.json，损坏、404 与断网不覆盖当前参数',async t=>{
    let version=1;
    t.mock.method(globalThis,'fetch',async(url,opts)=>{
        assert.equal(url,'./settings.json');
        assert.equal(opts.cache,'no-store');
        if(version===3)return new Response('{bad');
        if(version===4)return new Response('',{status:404});
        if(version===5)throw Error('Offline');
        return Response.json({制作秒数:{煎药:version+10}});
    });
    assert.equal(await loadSettings(),'');
    assert.equal(settings.duration[2],11);
    version++;
    assert.equal(await loadSettings(),'');
    assert.equal(settings.duration[2],12);
    for(version=3;version<=5;version++){
        assert.ok(await loadSettings());
        assert.equal(settings.duration[2],12);
    }
});
