// 在项目根目录运行 node --test tools/routes.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { waypoint, walkable } from '../assets/scripts/Routes.ts';

const entry = [-.48, 6], exit = [.6, 6];
const queue = [[-1.13, 1.28], [-2.11, 2.33], [-3.09, 3.38]];
const pickup = [.29, 1.28], chair = [1.5, 1.55];
const reception = [-.78, -1.14], delivery = [.57, -1.14];
const cabinet = [-4, -2.42], bench = [-3, -1.1], stove = [3.8, -2.13];

// 按 Hall.route 的方式逐帧寻路并限速，不能只验证第一段。客人可以走到街面或坐入椅中。
function walk(from, to, others, staff = false) {
    let [x, z] = from;
    const [tx, tz] = to;
    const step = (staff ? 5 : 2.6) / 20;
    const path = `${from} → ${to}`;
    for (let frame = 0; frame < 200; frame++) {
        const [nx, nz] = waypoint(x, z, tx, tz, others);
        const k = Math.min(1, step / (Math.hypot(nx - x, nz - z) || 1));
        x += (nx - x) * k;
        z += (nz - z) * k;
        assert.ok(Math.abs(x) >= 1.9 || z <= -.96 || z >= .72, `${path} 穿过柜台`);
        assert.ok(z<=4.12 || z>=5.4 || Math.abs(x)<=.89, `${path} 从灯箱外侧进出`);
        if (staff) assert.ok(walkable(x, z), `${path} 踏入家具范围 ${x},${z}`);
        for (const [a, b] of others) {
            assert.ok(Math.hypot(x - a, z - b) >= .579, `${path} 撞到 ${a},${b}`);
        }
        if (Math.hypot(tx - x, tz - z) < .1) return;
    }
    assert.fail(`${path} 停在 ${x},${z}`);
}

test('客人从街面走到队尾，队首接单或婉拒后其余客人依次补位', () => {
    for (const [i, target] of queue.entries()) {
        walk(entry, target, [reception, ...queue.slice(0, i)]);
    }
    walk(queue[0], exit, queue.slice(1));
    walk(queue[0], pickup, queue.slice(1));
    walk(queue[1], queue[0], [pickup, queue[2]]);
    walk(queue[2], queue[1], [pickup, queue[0]]);
});

test('代煎客人落座等候，做好后回到右侧取药位，再绕开队伍离店', () => {
    walk(queue[0], chair, queue.slice(1));
    walk(chair, pickup, queue.slice(0, 2));
    walk(pickup, exit, queue.slice(0, 2));
});

test('掌柜可从柜后往返各工作站，误走到柜前也能绕回柜后', () => {
    assert.equal(walkable(0, -.12), false);
    for (const station of [cabinet, bench, stove]) {
        for (const counter of [reception, delivery]) {
            walk(counter, station, queue, true);
            walk(station, counter, queue, true);
        }
    }
    walk(delivery, reception, queue, true);
    walk(pickup, delivery, queue, true);
});
