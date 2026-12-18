import { Color, Graphics, Label, Node, Sprite, UITransform, view } from 'cc';
import { Badge } from './Badge';
import { Media } from './Media';

const hex = (s: string) => new Color().fromHEX(s);
const INK = '#452f20';
const CREAM = '#fff1cf';
const PAPER = '#f7e6c5';
// 给原有图标罩一层暖色环境光，降低贴纸感，和暖色场景更合
const WARM_ICON = new Color(247, 233, 213, 255);

type Look = { fs?: number; color?: string; bold?: boolean; width?: number; x?: number; y?: number };

/**
 * 运行时给 HUD 套上统一的“宣纸签 / 木牌匾额 / 朱印”视觉皮：
 * - 顶栏状态只读纸签（图标 + 数值）
 * - 功能入口收敛为右上角一排圆形纸签图标按钮
 * - 主操作木牌匾额化，说明文案缩成短句并按时隐藏
 * - 依据可视宽度把左右两组贴到安全边距，适配刘海屏与超宽屏
 * 不改动 Hall 里的业务逻辑属性（action / hint 等字符串仍由原逻辑维护）。
 */
export class HudSkin {
    static apply(hud: Node, media: Media, phase: Node): void {
        if (!hud || (hud as any).__skinned) return;
        (hud as any).__skinned = true;

        const find = (name: string): Node => hud.getChildByName(name)!;
        const labelOf = (n: Node, name = 'Label'): Label | null =>
            n?.getChildByName(name)?.getComponent(Label) ?? null;
        const setSize = (n: Node, w: number, h: number): void => {
            n?.getComponent(UITransform)?.setContentSize(w, h);
        };
        const paint = (n: Node, variant: string, radius: number, fill?: string): void => {
            const b = n?.getComponent(Badge);
            if (!b) return;
            b.variant = variant;
            b.radius = radius;
            b.shadow = true;
            b.bordered = true;
            if (fill) b.fill = hex(fill);
            b.redraw();
        };
        const look = (l: Label | null, o: Look): void => {
            if (!l) return;
            if (o.fs !== undefined) { l.fontSize = o.fs; l.lineHeight = Math.round(o.fs * 1.25); }
            if (o.color) l.color = hex(o.color);
            if (o.bold !== undefined) (l as any).isBold = o.bold;
            const ui = l.node.getComponent(UITransform);
            if (ui && o.width !== undefined) ui.setContentSize(o.width, ui.contentSize.height);
            if (o.x !== undefined || o.y !== undefined) {
                l.node.setPosition(o.x ?? l.node.position.x, o.y ?? l.node.position.y, 0);
            }
        };

        const decorated = (l: Label, key: string, x: number, size: number, y = 0): void => {
            media.icon(l, key, x, size, y);
            const sp = l.node.parent?.getChildByName('icon')?.getComponent(Sprite);
            if (sp) sp.color = WARM_ICON;
        };
        const tintExisting = (owner: Node): void => {
            const sp = owner.getChildByName('icon')?.getComponent(Sprite);
            if (sp) sp.color = WARM_ICON;
        };

        // ── 顶栏左侧：状态信息（只读） ──
        const phaseLbl = labelOf(phase);
        setSize(phase, 170, 46);
        paint(phase, 'plaque', 12);
        const sun = phase.getChildByName('SunMoon');
        if (sun) sun.setPosition(-58, 0);
        look(phaseLbl, { fs: 20, color: CREAM, bold: true, width: 118, x: 16, y: 0 });

        const cash = find('CashBadge');
        setSize(cash, 132, 46);
        paint(cash, 'paper', 12, PAPER);
        const cashLbl = labelOf(cash)!;
        look(cashLbl, { fs: 22, color: INK, bold: true, width: 88, x: 14, y: 0 });
        decorated(cashLbl, 'coin', -42, 30, 0);

        const served = find('ServedBadge');
        setSize(served, 112, 46);
        paint(served, 'paper', 12, PAPER);
        const servedLbl = labelOf(served)!;
        look(servedLbl, { fs: 20, color: INK, bold: true, width: 64, x: 16, y: 0 });
        decorated(servedLbl, 'patients', -34, 28, 0);

        // 营业中才出现的暂停/继续：圆形纸签图标钮
        const clock = find('DayBadge');
        setSize(clock, 46, 46);
        paint(clock, 'token', 23, '#f7e6c5');
        const clockLbl = labelOf(clock);
        if (clockLbl) {
            clockLbl.node.active = false;
            decorated(clockLbl, 'pause', 0, 26, 0);
        }

        // ── 右上角：纯图标功能入口 ──
        const iconButton = (name: string, key: string): Node => {
            const n = find(name);
            setSize(n, 46, 46);
            paint(n, 'token', 23, '#f7e6c5');
            const old = n.getChildByName('Icon');
            if (old) old.active = false;
            const l = labelOf(n);
            if (l) {
                l.node.active = false;
                decorated(l, key, 0, 27, 0);
            }
            return n;
        };
        const layoutBtn = iconButton('LayoutButton', 'desk');
        const stockBtn = iconButton('StockButton', 'cabinet');
        const hireBtn = iconButton('HireBadge', 'staff');
        const saveBtn = iconButton('SaveButton', 'check');

        const mute = find('MuteButton');
        setSize(mute, 46, 46);
        paint(mute, 'token', 23, '#f7e6c5');
        const muteLbl = labelOf(mute);
        if (muteLbl) muteLbl.node.active = false;
        tintExisting(mute);

        // 伙计在店时，图标右下角亮一颗金点
        const hireDot = new Node('HireDot');
        hireBtn.addChild(hireDot);
        hireDot.layer = hireBtn.layer;
        hireDot.addComponent(UITransform).setContentSize(14, 14);
        hireDot.setPosition(15, 15);
        const dg = hireDot.addComponent(Graphics);
        dg.fillColor = hex('#ffd25e');
        dg.circle(0, 0, 6); dg.fill();
        dg.lineWidth = 2; dg.strokeColor = hex('#7a3a1c');
        dg.circle(0, 0, 6); dg.stroke();
        hireDot.active = false;

        // ── 掌柜手记：一张可点的纸笺 ──
        const journal = find('JournalButton');
        setSize(journal, 228, 56);
        paint(journal, 'paper', 13, PAPER);
        const title = labelOf(journal, 'Title');
        const count = labelOf(journal, 'Count');
        const arrow = labelOf(journal, 'Arrow');
        const hint = labelOf(journal, 'Hint');
        if (title) { title.string = '手记'; look(title, { fs: 19, color: INK, bold: true, width: 80, x: -30, y: 12 }); }
        look(count, { fs: 16, color: '#8a6a48', bold: true, width: 66, x: 36, y: 12 });
        look(arrow, { fs: 24, color: '#6d4a30', bold: true, width: 22, x: 88, y: 0 });
        look(hint, { fs: 14, color: '#7a5c40', bold: false, width: 166, x: 17, y: -13 });

        const seal = new Node('Seal');
        journal.addChild(seal);
        seal.layer = journal.layer;
        seal.addComponent(UITransform).setContentSize(30, 30);
        seal.setPosition(-96, 0);
        seal.addComponent(Graphics);
        const sealBadge = seal.addComponent(Badge);
        sealBadge.variant = 'seal';
        sealBadge.fill = hex('#a73921');
        sealBadge.radius = 8;
        sealBadge.bordered = false;
        sealBadge.shadow = true;
        sealBadge.redraw();
        const sealText = new Node('Text');
        seal.addChild(sealText);
        sealText.layer = journal.layer;
        sealText.addComponent(UITransform).setContentSize(26, 26);
        const stl: any = sealText.addComponent(Label);
        stl.string = '记';
        stl.fontSize = 19;
        stl.lineHeight = 22;
        stl.color = hex('#fff2ce');
        stl.horizontalAlign = 1;
        stl.verticalAlign = 1;
        stl.overflow = 1;
        stl.isBold = true;

        // ── 小道消息：一条纸签提示 ──
        const morning = find('MorningSign');
        const news = morning?.getChildByName('StreetNews');
        if (news) {
            setSize(news, 480, 52);
            paint(news, 'paper', 15, PAPER);
            const stamp = news.getChildByName('Stamp');
            if (stamp) {
                stamp.setPosition(-182, 0);
                setSize(stamp, 86, 32);
                paint(stamp, 'seal', 9, '#a73921');
                const sl = stamp.getComponentInChildren(Label);
                look(sl, { fs: 15, color: CREAM, bold: true, width: 80, x: 0, y: 0 });
            }
            const rumor = labelOf(news, 'Rumor');
            look(rumor, { fs: 17, color: INK, bold: false, width: 352, x: 44, y: 0 });
        }

        // ── 底栏：次按钮（纸签）+ 主操作（木牌匾额） ──
        const market = find('MarketButton');
        setSize(market, 168, 46);
        paint(market, 'paper', 12, PAPER);
        const marketLbl = labelOf(market)!;
        look(marketLbl, { fs: 20, color: INK, bold: true, width: 108, x: 20, y: 0 });
        decorated(marketLbl, 'pack', -50, 28, 0);

        const action = find('ActionButton');
        setSize(action, 280, 58);
        paint(action, 'plaque', 16);
        const actionLbl = labelOf(action)!;
        look(actionLbl, { fs: 25, color: CREAM, bold: true, width: 256, x: 0, y: 0 });

        const tip = find('MorningTip');
        setSize(tip, 176, 34);
        paint(tip, 'paper', 16, PAPER);
        const tipLbl = labelOf(tip)!;
        look(tipLbl, { fs: 15, color: '#6d5843', bold: false, width: 128, x: 16, y: 0 });
        decorated(tipLbl, 'patch', -62, 20, 0);

        const hintNode = find('HintToast');
        setSize(hintNode, 360, 40);
        paint(hintNode, 'paper', 19, PAPER);
        const hintLbl = labelOf(hintNode)!;
        look(hintLbl, { fs: 18, color: INK, bold: false, width: 336, x: 0, y: 0 });

        const notice = find('NoticeToast');
        setSize(notice, 420, 40);
        paint(notice, 'paper', 19, PAPER);
        const noticeLbl = labelOf(notice)!;
        look(noticeLbl, { fs: 18, color: INK, bold: false, width: 400, x: 0, y: 0 });

        // 缩放简化：只留一颗“放大 / 还原”切换钮（ZoomOut / ZoomIn 在 ZoomControls 容器里）
        const zoomCtl = find('ZoomControls');
        const zoomIn = zoomCtl?.getChildByName('ZoomIn');
        if (zoomIn) zoomIn.active = false;
        const zoom = zoomCtl?.getChildByName('ZoomOut')!;
        setSize(zoom, 76, 34);
        paint(zoom, 'paper', 16, PAPER);
        const zoomLbl = labelOf(zoom)!;
        look(zoomLbl, { fs: 15, color: INK, bold: false, width: 70, x: 0, y: 0 });
        zoomLbl.string = '放大';

        // ── 安全区与响应式布局 ──
        const hintUi = hintLbl.node.getComponent(UITransform)!;
        const slips = hud.getChildByName('Slips');
        const slipNames = ['Slip1', 'Slip2', 'Slip3'];
        const slipRight = (): number | null => {
            let right: number | null = null;
            for (const name of slipNames) {
                const slip = slips?.getChildByName(name);
                if (!slip || !slip.activeInHierarchy) continue;
                const w = slip.getComponent(UITransform)?.width ?? 151;
                right = Math.max(right ?? -1e9, slip.position.x + w / 2);
            }
            return right;
        };
        let lastSig = '';
        const layout = (): void => {
            if (!hud.isValid) return;
            const width = view.getVisibleSize().width || 1280;
            const activeSlips = slipNames.map(n => (slips?.getChildByName(n)?.activeInHierarchy ? 1 : 0)).join('');
            const sig = `${Math.round(width)}|${activeSlips}`;
            if (sig === lastSig) return;
            lastSig = sig;

            const half = width / 2;
            const M = Math.max(78, Math.round(half * 0.13));
            const L = -half + M;
            const R = half - M;
            const topY = 318;

            // 顶栏左：日牌 + 现银 + 接待
            phase.setPosition(L + 85, topY, 0);
            cash.setPosition(L + 244, topY, 0);
            served.setPosition(L + 374, topY, 0);
            clock.setPosition(L + 461, topY, 0);

            // 顶栏右：五个图标钮（布置 / 药材簿 / 伙计 / 存档 / 音量）
            mute.setPosition(R - 23, topY, 0);
            saveBtn.setPosition(R - 75, topY, 0);
            hireBtn.setPosition(R - 127, topY, 0);
            stockBtn.setPosition(R - 179, topY, 0);
            layoutBtn.setPosition(R - 231, topY, 0);

            journal.setPosition(L + 114, 252, 0);

            market.setPosition(L + 84, -312, 0);
            tip.setPosition(L + 84, -264, 0);

            action.setPosition(R - 140, -310, 0);
            zoom.setPosition(R - 38, -252, 0);

            // 中间提示条：默认夹在采购钮与主按钮之间；营业中左下有三张药单时，
            // 让到药单右侧，避免与 Slip1~3 重叠。窄屏自动收窄。
            const gapLeft = L + 168 + 8;
            const gapRight = R - 280 - 8;
            const right = slipRight();
            const start = right === null ? gapLeft : Math.max(gapLeft, right + 12);
            const hw = Math.max(150, Math.min(380, gapRight - start));
            hintNode.setPosition((start + gapRight) / 2, -308, 0);
            setSize(hintNode, hw, 40);
            hintUi.setContentSize(hw - 24, 40);
            hintNode.getComponent(Badge)?.redraw();

            notice.setPosition(0, -246, 0);
            if (news) news.setPosition(0, 214, 0);
        };

        (hud as any).__hcRelayout = layout;
        layout();
        if (typeof window !== 'undefined') {
            const relayout = (): void => { try { layout(); } catch (e) { /* ignore */ } };
            window.addEventListener('resize', relayout);
            window.addEventListener('orientationchange', () => setTimeout(relayout, 120));
        }
    }

    /** 营业阶段药单出现/收起后调用：按当前可见药单重新摆放底部提示条。 */
    static relayout(hud: Node): void {
        const fn = hud?.isValid ? (hud as any).__hcRelayout : null;
        if (typeof fn === 'function') {
            try { fn(); } catch (e) { /* ignore */ }
        }
    }
}
