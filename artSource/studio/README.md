# 回春堂 · 春日美术版

## 试玩与源文件

双击项目内的 Play.cmd，进入已构建的 web-mobile 版本。营业时可用 WASD 沿药铺的方向移动，触摸拖动按屏幕方向行走。右下角加减按钮调节远近。views 目录保留实机画面和手机横屏模拟截图。

| 要修改的内容 | 打开的 Blender 工程 | 游戏读取的资源 |
| --- | --- | --- |
| 当前可操控的掌柜 | `Physician.blend` | `physician.json` 和 `physician-skin.effect` |
| 伙计和五位客人 | `Company.blend` | `company.json` |
| 药铺、街面和花木 | `Spring.blend` | `spring.json` 和 `spring-paint.jpg` |
| 可布置家具与青瓷兰花 | `Spring.blend` 和桌面陈设脚本 | `spring.json` 中的 `fixtures` 与 `fixtures-paint.png` |

七位角色共用回春堂的衣襟、织边、腰带、袖口、布鞋和手部造型。客人按各自体型生成，并在 `Company.blend` 中配有骨架、绑定网格和 `Rest`、`Stride`、`Sit` 三个循环动作。`views/customer-cast.png` 是正面角色一览图。`company.json` 的 `profiles` 记录角色身高、含胸角度和步态系数，游戏以相同数据驱动分段模型姿态。

保存造型修改后，在本目录运行 Blender 的 `people.py` 更新 `.blend` 和游戏资源，再运行 `render_company.py` 生成一览图。传入 `Stride` 或 `Sit` 可预览对应姿势。

```powershell
& 'F:/blender/blender.exe' -b --factory-startup --python-exit-code 1 --python people.py
& 'F:/blender/blender.exe' -b Company.blend --python-exit-code 1 --python render_company.py
& 'F:/blender/blender.exe' -b Company.blend --python-exit-code 1 --python render_company.py -- Stride
```

| 角色 | 外观差异 |
| --- | --- |
| 老郎中 | 清瘦含胸，白须与银发，步频较缓 |
| 小学徒 | 身量轻巧，黄色短褂，步频轻快 |
| 中年男子 | 肩膀宽厚，棕橙色短褂 |
| 年轻女子 | 身形修长，粉色长褂 |
| 老年患者 | 身材略矮，银髯与圆眼镜，轻微含胸，步频较缓 |
| 小掌柜 | 腰腹较宽，紫色短褂 |
| 普通百姓 | 绿色布衣、竹笠，体态自然 |

游戏资源位于 `assets/resources/hall/`。旧版郎中仍保存在 `Company.blend` 和 `company.json` 中供对照。重建这组角色时，`people.py` 仍会读取 `doctor.json` 和 `cast.json`，请保留这两个输入文件。

## 单独精修掌柜

在 Blender 中打开 `Physician.blend`，从大纲视图选中骨架对象 `Physician`。在「摄影表」的「动作编辑器」里切换动作。按下表设置播放范围即可循环预览。每组动作还保留一帧与起始姿势相同的收尾帧，导出时自动跳过。

| 动作名 | 预览帧范围 | 游戏中的表现 |
| --- | --- | --- |
| `Rest` | 1–90 | 站立呼吸，轻微转头 |
| `Stride` | 1–16 | 快步行走，步频随实际移动距离变化 |
| `Carry` | 1–90 | 双手托药，行走时下半身继续迈步 |
| `Script` | 1–24 | 在配药台前停下，俯身分药 |

药匙、药碗和药包由游戏中的 `Props.ts` 创建。`Physician.ts` 按双手位置放置药具，按右手位置放置药匙。修改手臂长度或握姿后，在药铺里检查药匙与纸面、手掌与碗沿的位置。

**保留手工修改时，保存工程后只运行导出脚本。** 在 `artSource/studio/` 打开 PowerShell，运行下面的命令。

```powershell
& 'F:/blender/blender.exe' -b Physician.blend --python-exit-code 1 --python export_physician.py
```

导出会更新 `assets/resources/hall/physician.json`。用 Cocos Creator 重新构建 `Hall.scene` 的 `web-mobile` 版本，再打开 `Play.cmd` 查看变化。

导出器读取骨架直接下属的网格、顶点色 `Dye`、骨盆位移和各骨骼的局部旋转。请保留 16 根骨骼的名称和顺序，以及上表中的动作名。每个顶点绑定 1 至 2 根骨骼，权重合计为 1。模型总顶点数需少于 65,536。

## 美术流程

1. 在当前目录安装 package-lock.json 锁定的依赖，运行 npm ci。制作时使用 Blender 4.5 和 Cocos Creator 3.8.5。
2. 通过 Blender 的脚本编辑器，在保存过的 Spring.blend 中运行 export.py，生成 workmesh.json。用材质名的前六位十六进制数控制底色，末尾 w 表示木材，p 为地板，s 为石材，f 为织物，m 为釉面或金属，l 为透光。字牌另外保存 lettering 属性。
3. 在此目录运行 node light.cjs，生成场景的 spring.json 和 spring-paint.jpg。烘焙前由 dispensary.cjs 局部替换原桌面与门牌。现有 Spring.blend 和 workmesh.json 保留原始几何，修改相关区域时请对照 [P0 美术与场景规划](../../design/美术与场景规划-P0.md)。灯光、远景和轮廓按固定正交机位烘焙。镜头可以平移和缩放。若改角度，应更改 light.cjs 中的朝向并重新烘焙。要重画开场匾额，运行 node sign.cjs。两者使用 Windows 楷体。
4. 修改掌柜时按上面的「单独精修掌柜」导出。伙计和客人的外形由 people.py 生成，动作由 Hall.ts 控制。修改这组角色时，请把需要保留的造型变化同步回 people.py。
5. 用 Cocos Creator 打开 HuiChunTang3D，构建 Hall.scene 的 web-mobile 版本。

在本目录运行 `node light.cjs --runtime-only` 可以只更新游戏资源。脚本先补上桌面药具、固定柜台与药签，再由 [fixtures.cjs](fixtures.cjs) 拆出百子柜、配药台、药炉、候药席，复制一盆墙边兰花作为装饰。每组的四个方向单独烘焙，输出到 `fixtures-paint.png` 和 `spring.json`，空铺面与固定陈设使用 `spring-paint.jpg`。省略参数还会生成原铺参考图 `proof.png`。

拆分使用原模型的导出顺序、材质和坐标。修改集合、家具尺寸或中心时，同步更新拆分脚本、[占地与站位](../../assets/scripts/Routes.ts)、[落地阴影](../../assets/scripts/Furniture.ts)与[药炉动效](../../assets/scripts/Props.ts)。改变机位方向时还需同步修改 `Hall.ts` 和 `courtyard.effect` 中的投影方向。人物和界面沿用各自的材质。

## 从脚本重建

以下命令会覆盖 `Spring.blend`、`Company.blend` 和 `Physician.blend`。如有手工编辑，请先备份。只需重建掌柜时，单独运行含 `physician.py` 的一行即可。`hall.py` 会调用 `export.py`，`people.py` 会直接生成 `company.json`，`physician.py` 会调用 `export_physician.py`。

```powershell
npm.cmd ci
& 'F:/blender/blender.exe' -b --factory-startup --python-exit-code 1 --python hall.py
& 'F:/blender/blender.exe' -b --factory-startup --python-exit-code 1 --python people.py
& 'F:/blender/blender.exe' -b --factory-startup --python-exit-code 1 --python physician.py
node light.cjs
node sign.cjs
```
