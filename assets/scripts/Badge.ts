import { _decorator, Color, Component, Graphics, UITransform } from 'cc';

const { ccclass, property, executeInEditMode, requireComponent } = _decorator;

/**
 * 圆角牌 / 按钮底板。
 *
 * 挂在带 UITransform + Graphics 的节点上，按节点尺寸绘制圆角矩形。
 * 编辑器中打开场景即可直接看到底色、投影和描边，改 Inspector 里的属性或
 * 拖动 UITransform 尺寸会立即重绘；运行时可调用 setFill() 改底色。
 * 原来的 tag() 画法（投影偏移 -3、金色描边、圆角公式）保持不变。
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

        g.clear();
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

    private makeSignature(ui: UITransform): string {
        const c = this.fill;
        return `${ui.contentSize.width}|${ui.contentSize.height}|${c.r}|${c.g}|${c.b}|${c.a}|${this.radius}|${this.shadow}|${this.bordered}`;
    }
}
