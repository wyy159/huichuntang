import { _decorator, Color, Component, Graphics, UITransform } from 'cc';

const { ccclass, property, executeInEditMode, requireComponent } = _decorator;

/**
 * 圆角牌 / 按钮底板。
 *
 * 挂在带 UITransform + Graphics 的节点上，按节点尺寸绘制圆角矩形。
 * 编辑器中打开场景即可直接看到底色、投影和描边，改 Inspector 里的属性或
 * 拖动 UITransform 尺寸会立即重绘；运行时可调用 setFill() 改底色。
 * 原来的 tag() 画法（投影偏移 -3、金色描边、圆角公式）保持不变。
 *
 * variant 提供与场景画风统一的几种材质：
 *   classic 传统深色牌（原样式）
 *   paper   宣纸签：暖米纸底、纸纤维、内阴影、墨褐细框
 *   plaque  木牌 / 匾额：厚金边、回纹角饰、漆面柔光
 *   seal    朱红印章
 *   token   圆形纸木徽章：外深木圈 + 内金线 + 柔和高光，用来装图标
 */
@ccclass('Badge')
@executeInEditMode(true)
@requireComponent(UITransform)
@requireComponent(Graphics)
export class Badge extends Component {
    @property({ type: Color, tooltip: '底板颜色（支持透明度）' })
    fill = new Color(0x17, 0x3f, 0x38, 0xff);

    @property({ tooltip: '圆角半径，0 表示按尺寸自动计算（与原 tag() 一致）' })
    radius = 0;

    @property({ tooltip: '是否绘制底部投影' })
    shadow = true;

    @property({ tooltip: '是否绘制金色描边' })
    bordered = true;

    @property({ tooltip: '底板样式：classic 传统深色牌 / paper 宣纸签 / plaque 木牌匾额 / seal 朱印 / token 圆形徽章' })
    variant = 'classic';

    private graphics: Graphics | null = null;
    private signature = '';

    protected onLoad(): void {
        this.graphics = this.getComponent(Graphics);
        this.redraw();
    }

    protected onEnable(): void {
        this.redraw();
    }

    protected update(): void {
        const ui = this.getComponent(UITransform);
        if (!ui) return;
        const sig = this.makeSignature(ui);
        if (sig !== this.signature) this.redraw();
    }

    /** 运行时切换底色，例如可购买 / 不可购买的招募按钮。 */
    setFill(color: Color | string): void {
        this.fill = typeof color === 'string' ? new Color().fromHEX(color) : color.clone();
        this.redraw();
    }

    /** 按当前节点尺寸与属性重画。 */
    redraw(): void {
        const g = this.graphics ?? this.getComponent(Graphics);
        const ui = this.getComponent(UITransform);
        if (!g || !ui) return;
        this.graphics = g;
        const w = ui.contentSize.width;
        const h = ui.contentSize.height;
        if (w <= 0 || h <= 0) return;
        const r = this.radius > 0
            ? Math.min(this.radius, Math.min(w, h) / 2)
            : (w === h ? h / 2 : Math.min(w > 300 ? 14 : 12, h * 0.26));
        this.signature = this.makeSignature(ui);

        const variant = this.variant || 'classic';
        g.clear();

        if (variant === 'paper') {
            // 宣纸签：暖米纸底 + 纸纤维 + 下缘内阴影 + 墨褐细框
            if (this.shadow) {
                g.fillColor = new Color(74, 44, 24, 74);
                g.roundRect(-w / 2, -h / 2 - 3, w, h, r);
                g.fill();
            }
            g.fillColor = this.fill;
            g.roundRect(-w / 2, -h / 2, w, h, r);
            g.fill();
            // 纸纤维：几道很淡的横向短纹
            g.lineWidth = 0.8;
            g.strokeColor = new Color(150, 112, 72, 26);
            for (let i = 0; i < 4; i++) {
                const y = -h / 2 + h * (0.22 + 0.18 * i);
                const x0 = -w / 2 + w * (0.07 + 0.06 * (i % 2));
                const len = w * (0.34 + 0.08 * ((i + 1) % 3));
                g.moveTo(x0, y);
                g.lineTo(Math.min(w / 2 - 6, x0 + len), y);
                g.stroke();
            }
            // 下缘内阴影，让纸片有一点厚度
            g.lineWidth = 2.4;
            g.strokeColor = new Color(120, 80, 46, 30);
            g.roundRect(-w / 2 + 1.2, -h / 2 + 1.2, w - 2.4, h - 2.4, Math.max(0, r - 1.2));
            g.stroke();
            // 暖白细高光
            g.lineWidth = 1;
            g.strokeColor = new Color(255, 247, 226, 92);
            g.roundRect(-w / 2 + 3.4, -h / 2 + 3.4, w - 6.8, h - 6.8, Math.max(0, r - 3));
            g.stroke();
            // 墨褐外框
            g.lineWidth = 1.8;
            g.strokeColor = new Color(107, 74, 46, 232);
            g.roundRect(-w / 2, -h / 2, w, h, r);
            g.stroke();
        } else if (variant === 'plaque') {
            // 木牌 / 匾额：重投影 + 漆面柔光 + 底部暗角 + 内侧金线 + 回纹角饰 + 厚金边
            if (this.shadow) {
                g.fillColor = new Color(38, 20, 12, 125);
                g.roundRect(-w / 2, -h / 2 - 5, w, h, r);
                g.fill();
            }
            g.fillColor = this.fill;
            g.roundRect(-w / 2, -h / 2, w, h, r);
            g.fill();
            // 上部漆面柔光
            g.fillColor = new Color(255, 236, 196, 26);
            g.roundRect(-w / 2 + 4, -h / 2 + 4, w - 8, Math.max(5, h * 0.32), Math.max(0, r - 4));
            g.fill();
            // 底部暗角
            g.lineWidth = 3;
            g.strokeColor = new Color(24, 14, 8, 60);
            g.roundRect(-w / 2 + 1.5, -h / 2 + 1.5, w - 3, h - 3, Math.max(0, r - 1.5));
            g.stroke();
            // 内侧金线
            g.lineWidth = 1;
            g.strokeColor = new Color(255, 231, 176, 135);
            g.roundRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10, Math.max(0, r - 4));
            g.stroke();
            // 四角回纹小饰
            if (w >= 120 && h >= 42) {
                const L = 9;
                const inset = 10;
                g.lineWidth = 1.4;
                g.strokeColor = new Color(255, 226, 160, 150);
                for (const sx of [-1, 1]) {
                    for (const sy of [-1, 1]) {
                        const cx = sx * (w / 2 - inset);
                        const cy = sy * (h / 2 - inset);
                        g.moveTo(cx - sx * L, cy);
                        g.lineTo(cx, cy);
                        g.lineTo(cx, cy - sy * L);
                        g.stroke();
                    }
                }
            }
            // 厚金边
            g.lineWidth = 2.4;
            g.strokeColor = new Color(255, 216, 131, 255);
            g.roundRect(-w / 2, -h / 2, w, h, r);
            g.stroke();
        } else if (variant === 'seal') {
            // 朱红印章：小圆角、内圈浅金线
            if (this.shadow) {
                g.fillColor = new Color(60, 20, 12, 80);
                g.roundRect(-w / 2, -h / 2 - 2, w, h, r);
                g.fill();
            }
            g.fillColor = this.fill;
            g.roundRect(-w / 2, -h / 2, w, h, r);
            g.fill();
            g.lineWidth = 1.2;
            g.strokeColor = new Color(255, 226, 170, 115);
            g.roundRect(-w / 2 + 2.5, -h / 2 + 2.5, w - 5, h - 5, Math.max(0, r - 2));
            g.stroke();
            g.lineWidth = 1.4;
            g.strokeColor = new Color(110, 34, 20, 220);
            g.roundRect(-w / 2, -h / 2, w, h, r);
            g.stroke();
        } else if (variant === 'token') {
            // 圆形纸木徽章：柔和投影 + 暖米底 + 内凹阴影 + 金线 + 深木外圈
            if (this.shadow) {
                g.fillColor = new Color(60, 34, 18, 88);
                g.roundRect(-w / 2, -h / 2 - 3, w, h, r);
                g.fill();
            }
            g.fillColor = this.fill;
            g.roundRect(-w / 2, -h / 2, w, h, r);
            g.fill();
            // 内凹下缘阴影
            g.lineWidth = 3;
            g.strokeColor = new Color(110, 74, 42, 48);
            g.roundRect(-w / 2 + 1.5, -h / 2 + 1.5, w - 3, h - 3, Math.max(0, r - 1.5));
            g.stroke();
            // 左上柔和高光点
            g.fillColor = new Color(255, 250, 232, 72);
            g.circle(-w * 0.16, h * 0.2, w * 0.13);
            g.fill();
            // 内部金线
            g.lineWidth = 1.2;
            g.strokeColor = new Color(201, 152, 84, 195);
            g.roundRect(-w / 2 + 3.6, -h / 2 + 3.6, w - 7.2, h - 7.2, Math.max(0, r - 3.6));
            g.stroke();
            // 深木外圈
            g.lineWidth = 2.4;
            g.strokeColor = new Color(112, 72, 42, 240);
            g.roundRect(-w / 2, -h / 2, w, h, r);
            g.stroke();
        } else {
            // 传统样式（面板、气泡等沿用）
            if (this.shadow) {
                g.fillColor = new Color(43, 24, 19, 95);
                g.roundRect(-w / 2, -h / 2 - 3, w, h, r);
                g.fill();
            }
            g.fillColor = this.fill;
            g.roundRect(-w / 2, -h / 2, w, h, r);
            g.fill();
            if (this.bordered) {
                g.lineWidth = 1.6;
                g.strokeColor = new Color(255, 217, 147, 170);
                g.roundRect(-w / 2, -h / 2, w, h, r);
                g.stroke();
            }
        }
    }

    private makeSignature(ui: UITransform): string {
        const c = this.fill;
        return `${ui.contentSize.width}|${ui.contentSize.height}|${c.r}|${c.g}|${c.b}|${c.a}|${this.radius}|${this.shadow}|${this.bordered}|${this.variant || 'classic'}`;
    }
}
