# 回春堂 · 药铺经营版

[后续开发任务](design/回春堂后续开发任务.md) 包含建议开发顺序、各项完成标准及待定玩法。

双击 [Play.cmd](Play.cmd) 启动本地 Web 版，保持服务窗口打开。也可以运行 `node tools/preview.cjs --no-open` 后访问 [本地试玩](http://127.0.0.1:18737/index.html)。运行需要 Node.js，建议横屏。第一次进入直接从第 1 日清晨开始。已有存档时，点「继续经营」接着上次的进度玩。

## 经营存档

在药铺或闭店账本点「存档」，也可以按 **M**。打开存档面板时，营业和制作倒计时都会暂停。**本机有 1 个自动档和 3 个手动档。** 想保留某一天的开局，清晨先存入一个空的手动档，再去采购或布置药铺。

| 你想做什么 | 操作与结果 |
| --- | --- |
| 接着上次玩 | 启动时点「继续经营」，读取自动档。进退货结清、接单、交药、换日等关键变化会自动保存。等待来客或制作期间每 2 秒补存一次，页面转入后台时也会尝试保存。 |
| 回到之前的进度 | 在启动页或存档面板选择手动档读取。**确认读档后会覆盖自动档。** 想保留当前进度，可先另存到其他栏位。自动保存不会改写手动档。 |
| 整理手动档 | 可在存档面板写入、覆盖或删除手动档。覆盖和删除前会再次确认。 |
| 重新经营 | 选「重新开局」并确认覆盖自动档。新局从第 1 日开始，沿用当前甲乙两图和静音偏好，保留所有手动档。 |

读档后，清晨和营业中回到铺内，闭店后回到账本。当天的小道消息、客人顺序和预约不变，现银、库存、伙计、手记进度和已结算的收支都按存档恢复。各档还保留当时的经营参数和已保存的甲乙两图。

**营业中也能接着做。** 抓到一半的药材按单保留。读档后，下一位客人进店、配药台制作和药炉煎药都按存档中的剩余秒数继续，离线期间不计时。待取和正在煎的汤药各自保留客号，已取走的汤药可以直接交付。旧营业档没有进店计时，读档后首位新客无需额外等待。药市未结清的购物篮和布置界面未点「保存并启用」的改动不会写入存档。

存档只保存在当前浏览器的本站数据里，暂不支持云同步或导入导出。请用相同的浏览器和地址打开，换端口或把 `127.0.0.1` 改成 `localhost` 会看到另一组数据。自动档损坏时可从上一份有效备份恢复。**清除站点数据会一并删除存档和本机备份。**

## 网格建造

清晨备货或闭店后，点「布置药铺」或按 **B** 进入。闭店账本下方也有入口。营业中无法修改布局。

1. 选「乙图」预览另一种炉位。点左上角「代煎」或「包药与装贴」，比较两条路线与进入编辑时的步行距离。
2. 拖动百子柜、配药台、药炉、候药席，或从下方选中后点空地。点「转向」旋转 90°，用右侧方向键逐格微调。可在 0.25 米细格和 0.5 米大格之间切换。
3. 箭头标出操作面或入座方向，金点标出伙计站位。红叉标出冲突处。选中家具后点「就近摆放」，可在两米内寻找朝向相同的可用位置。
4. 点「保存并启用」保存甲乙两张图，以当前图营业。另一张允许保留待调草稿。退出时选「放弃并退出」会丢弃本轮对两图的修改。

可自由添加和收起最多六盆兰花。柜台、店门、原有墙边盆栽固定，四组必备家具要留在店内。详见[建造操作、快捷键和保存说明](design/网格建造系统.md)。

## 快速调参

用 `Play.cmd` 试玩时，修改 [settings.json](build-templates/web-mobile/settings.json) 里的数字，保存文件后**刷新网页并选「重新开局」**即可使用新参数，无需重新构建。「继续经营」和读取手动档都沿用存档里的参数。若旧版试玩服务仍在运行，先关掉旧窗口再双击 `Play.cmd`。

| 想调整的内容 | 配置位置 | 当前 Web 试玩配置 |
| --- | --- | --- |
| 人物走路快慢 | 移动速度 | 掌柜 4、伙计 4、顾客 2.6、离店 2.9 |
| 工作站耗时 | 制作秒数 | 包药 2.5 秒、装贴 2.5 秒、煎药 20 秒 |
| 每单毛利 | 加工费 | 药包 10 文、香贴 17 文、代煎 20 文 |
| 进店节奏 | 经营 | 首客等待秒数 3，进店间隔秒数 6，可分别调整 |
| 开局与每日需求 | 经营 | 启动资金 100 文，首日 7 位、次日起每日 10 位，小道消息影响 2 单，每味库存上限 12 份 |
| 招募时机与成本 | 雇工 | 第 2 日开放，抓药伙计 100 文、熟练伙计 240 文，保留资产 16 文 |
| 每味药的进价、开局赠量 | 药材 | 分别设置 30 味药的进价和初始库存 |

每单售价 = 实际耗药进价合计 + 该品类加工费。以当前 Web 配置为例，春和散用白芍两份和陈皮一份，成本 14 文，加上药包加工费 10 文，售价为 24 文。首日七单全部成交的毛利为 3 × 10 + 2 × 17 + 2 × 20 = 104 文。

Cocos 构建 Web 版时将配置复制到 `build/web-mobile/settings.json`。独立部署时使用部署目录中的配置。编辑器预览使用 [Settings.ts](assets/scripts/Settings.ts) 的内置默认值。Web 版缺少的字段采用默认值，配置读取或校验失败时整份回退。各字段的可填范围和示例见[调参指南](design/经营参数.md)。

## 每日经营

左上角显示天数和阶段。开门、收铺和次日清晨，阶段文字立即更新，院景、屋瓦和窗灯的光色逐渐变化，过渡期间可以照常操作。每天按客数推进，不限时，客人不会因等待离开。下文以当前 Web 试玩配置为例。

### 掌柜手记

点左上角「掌柜手记」查看四卷共 16 项任务。每卷有 4 项，点左侧卷名可切换。完成后自动记下日期，进度跨日保留。任务可以提前完成，无需依次解锁。

- **初掌药铺**记录进货、开门、抓药和首单交付。
- **三样手艺**记录药包、香贴、代煎的首次成交和收铺盘账。
- **渐有起色**记录累计成交十单、交付六种方笺、同时照看两单和招募伙计。
- **布置药铺**记录挪动家具、置一盆兰花、调整药炉位置和新炉位交付代煎。

### 清晨备货

- 首日有 100 文和前两单的基础用料。余款、存药和伙计跨日保留，空屉不会自动补货。
- 先看「小道消息」。首日按固定顺序教学，消息提示用量较大的药材。从第二天起，通常会有两张普通药单改为重复购买同一张方，增加消息所指药材的需求。预约和早客的方子保留，可调整的药单不足时影响更少。当天反复进出药市，消息保持不变。
- 药市用「走俏」标出需求增加的药材，用「留意」提示当天用量较大的药材。药名旁有 ↑，用到它的方笺会标红用料。闭店后可在账本核对它的总需求和实际售出份数。
- 点击「药材采购」，左页按进价进退货，每味上限 12 份。可以翻页混选，确认后整单结清。点「回药铺」会放弃未结清的清单。
- 右页有五册共 35 张游戏方笺。点一张可把这一单缺的药加入清单，并查看按早市进价算的单笔毛利。可配数按每张方单独计算，多张方共用库存。想多备几份可用左侧加减按钮。首日客人只用第一册，之后普通订单会从第一册和另一册中选方。回头客仍按原方取药。
- 偶数日若没有预约且当日名额多于一位，会有一位早客先到。点「查看早客药单」可去药市按方备货、请缺货的客人明日再来或婉拒。备齐后可直接开门接单。早客占一个当日名额。
- 有预约时先看「回头客」。点某张单会按到店顺序累计前面各单及本单的用量，补足缺口。超过七单时再点一次「回头客」翻页。

早期截图 · [清晨药铺](design/P0-daily/morning.png) · [按方采购](design/P0-daily/basket.png) · [早客问药](design/P0-daily/early-order.png) · [回头客备货](design/P0-daily/reserved.png)

### 开门营业

**点「开门迎客」后，首位客人默认等 3 秒开始进店，后续每位至少间隔 6 秒。** 有早客时保留原单，下一位从开门起等 6 秒。预约客人带原单优先到店。早客和预约都计入当天客数。

店内同时最多 3 位。客满时即使间隔已过，也要等有人离店。空出位置后每次只进一位，下一次间隔从这位客人进店时重新计算。客人在柜台左侧排队，点队首气泡或左下角对应客号的药单可查看方名、游戏内功用与份数。开门后无法进退货。缺药时可点「请明日再来」或二次确认婉拒，这两种处理都会计入已处理人数，不扣药、不收款。

**按排队顺序接单，已接的药单可换顺序制作和交付。** 点左下角的药单或客人头顶气泡切换，客号保持不变。点朱红按钮或按空格推进当前操作，WASD 或触摸拖动可接管走位。

1. **接单时预留药材。** 药材簿里的「留」表示已为在办药单预留的份数。新单只计算尚未预留的可用量，原单确认抓药后才扣库存。
2. **煎药时可以离开。** 药炉每次煎一单，默认 20 秒。掌柜可以继续接单、抓药或在配药台加工。首次上炉后，队首药材齐备时，手记会提醒你同时照看两单。
3. **看准客号取汤。** 上一碗煎好后可以留在炉边，空出的药炉可煎下一单。炉边同时标出待取客号和正在煎的客号、剩余秒数。点汤碗、待取提示或左下角对应药单即可去取汤。煎好后放着不会烧毁。
4. **送到柜台交药。** 药包、香贴在配药台各需 2.5 秒，操作时掌柜需留在台前。配药台操作和柜台交接结束后才能切单。成品送到柜台右侧，客人取走后入账。

当天客人全部到齐、手头只剩等炉时，可点「加速等汤 ×3」或按空格。再点一次恢复常速，煎好后自动恢复。暂停、切到后台、打开其他面板或读档时也会恢复常速。加速只影响这锅药的剩余时间。

#### 首日试一试两单并行

清晨选下面任一套采购量，确认进货后再开门。表中是开局库存之外要买的份数。

| 试玩目标 | 白芍 | 陈皮 | 茯苓 | 甘草 | 红枣 | 山药 | 共花费 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 只试前四单 | 0 | 0 | 0 | 1 | 3 | 1 | 20 文 |
| 做完首日七单 | 1 | 3 | 1 | 1 | 4 | 3 | 57 文 |

前两单交付后，把 3 号枣香饮送上药炉。趁煎药时点 4 号暖春包，接单、抓药、包药，先把药包交出去。等 3 号提示煎好，再取汤交药。

#### 暂停与雇工

查看药单或在百子柜抓药时，进店和煎药倒计时照常走。若进店时间已到，客人会等你回到铺内再进门。点「暂停营业」、打开手记、药材簿或存档面板时，两项计时都会暂停。

第二天起，手里没有在办药单时可点「伙计」招一人。抓药伙计会取料、送到工作站，熟练伙计还可取汤和交药。雇工一次付清，进修只补差价，支付后现银与存货进价合计需至少保留 16 文。

### 闭店经营

最后一位客人离店后打开账本。「经营概览」按品类对比收入，列出药材耗用、售药毛利、雇工费用和余货价值，并列出未成交药单中缺口较大的药材。「交易明细」逐单列出方名、用料、处置结果、收入和成本。可回铺走动、核对库存，再点「查看账本」和「歇业就寝」进入次日。

- 当日净利润 = 售药收入 − 实际耗药的早市成本 − 当日雇工支出。首日自带药材也按进价核算。未耗用的进货保留在柜中。
- 现银增减 = 售药收入 − 早市净进货款 − 当日雇工支出。期初现银加上增减额等于结余。

早期截图 · [缺货处理](design/P0-daily/shortage.png) · [闭店概览](design/P0-daily/second-ledger.png) · [交易明细](design/P0-daily/details.png) · [傍晚药铺](design/P0-daily/evening.png)

早期截图 · [柜前排队](design/P1-counter/hud.png) · [柜台交药](design/P1-counter/tray.png) · [代煎等候](design/P1-counter/boiling.png) · [横屏实机](design/P1-counter/wide.png)

[整体设计纲要 v0.2](design/回春堂整体设计纲要-v0.2.md) · [美术规范、工作站坐标与资源清单](design/美术与场景规划-P0.md)

## 百子柜与抓药

接单后点击箭头指向的百子柜。横屏时药柜在左，药单、包药纸和操作按钮在右。**本单还缺的药味，抽屉铜把手会略微亮起。** 取齐后把手恢复原色，退回药材后若份数不足会重新亮起。点药名拉开抽屉，点屉内药材取一份，点屉面收回。药单里的「1/2 份」表示已取一份、需要两份，取齐的药味变为绿色。

点包药纸上的药堆或份数可退回一份。每页最多三味，取到第四味会自动翻到新页。点纸托左右两侧的小箭头可循环翻页，退到三味以内时箭头自动收起。取错或多取的药味会标红，点「确认抓药」会翻到需要退药的那一页。核对通过后才扣库存。

**抓药时听到汤药煎好的提示音，可以点药单下方的煎好提示先去取汤。** 纸上已取的份数会暂存，之后点左下角原客号的药单，回到百子柜接着抓。中途点「回药铺」也会保留这张药单的抓药进度。

- [药单板和托盘模型](artSource/cabinet/PaperProps.blend) 已打包纸面材质。重新制作时从项目根目录运行 `python artSource/cabinet/desk.py <Blender可执行文件路径>`，使用 Blender 4.5、Pillow、NumPy 和系统楷体。可用环境变量 `KAI_FONT` 指定楷体路径。输出为 `assets/resources/hall/desk.json` 与 `desk-paint.png`。
- [柜面布局](assets/scripts/CabinetLayout.ts) 统一管理柜体比例、抽屉和右栏坐标。[场景生成脚本](tools/makeScene.cjs) 与[抓药面板](assets/scripts/Cabinet.ts) 共用这组尺寸。[模型脚本](assets/scripts/DrawerModel.ts) 在加载时分离药单和纸托网格，药堆与退药热区共享局部坐标。

## 代码入口

| 文件 | 当前职责 |
| --- | --- |
| [Settings.ts](assets/scripts/Settings.ts) | 读取和校验 Web 配置，为编辑器和缺省字段提供默认值。 |
| [SaveBook.ts](assets/scripts/SaveBook.ts) | 管理本机自动档、手动档和备份，读取时校验存档数据。 |
| [SavePanel.ts](assets/scripts/SavePanel.ts) 和 [saves.cjs](tools/saves.cjs) | 前者处理继续经营、存读档与重新开局，后者生成面板和确认框。 |
| [Day.ts](assets/scripts/Day.ts) | 营业阶段、客数、进店间隔、药材目录、预留与出库、各单进度、工作站计时、收支、早客与跨日预约。与引擎无关。 |
| [Rumor.ts](assets/scripts/Rumor.ts) | 每天生成一次消息和订单序列，保留回访客人与早客的方笺。 |
| [Journal.ts](assets/scripts/Journal.ts) 和 [journal.cjs](tools/journal.cjs) | 前者按经营进度更新目标、记录完成日，后者生成手记面板和左上角提示。 |
| [Books.ts](assets/scripts/Books.ts) 和 [books.cjs](tools/books.cjs) | 清晨药市、方笺、预约清单、利润账本与逐单明细。前者处理交互，后者生成可编辑面板。 |
| [Cabinet.ts](assets/scripts/Cabinet.ts) | 按药单分别保存未确认的抓药份数，显示可用库存，核对用量。 |
| [HearthView.ts](assets/scripts/HearthView.ts) | 炉边计时、取汤签、汤碗点按位置与百子柜内的煎药提示。 |
| [Hall.ts](assets/scripts/Hall.ts) | 绑定场景，处理接单和切单，调度排队、候药、掌柜与伙计分工、工作站、取汤、交付和日结。 |
| [LayoutEditor.ts](assets/scripts/LayoutEditor.ts) 和 [layout.cjs](tools/layout.cjs) | 建造面板、拖动和微调、操作面、冲突标记与路线比较。 |
| [LayoutBook.ts](assets/scripts/LayoutBook.ts) | 双图编辑、各自的撤销历史、启用与本机保存。 |
| [Furniture.ts](assets/scripts/Furniture.ts) 和 [fixtures.cjs](artSource/studio/fixtures.cjs) | 复用原铺网格，分离家具并烘焙四个方向，运行时加载、拾取、显示阴影和地格。 |
| [Routes.ts](assets/scripts/Routes.ts) | 家具占地、交互点、布局校验、手动走位与自动寻路。 |
| [Physician.ts](assets/scripts/Physician.ts) 和 [Props.ts](assets/scripts/Props.ts) | 掌柜骨骼动画、药匙、手持药具、炉火和蒸汽。原始模型资源名保留。 |
| [Badge.ts](assets/scripts/Badge.ts) 和 [Media.ts](assets/scripts/Media.ts) | 底板、图标、匾额、音效、静音状态。 |
| [makeScene.cjs](tools/makeScene.cjs) | 重建编辑器节点和 Inspector 绑定。改过场景后先看下方注意事项。 |

## 柜台与排队

[柜台脚本](artSource/studio/counter.cjs) 在配药台右边增加了柜台和取药托盘，并按 Day.ts 的 slot 同步百子柜远景药签。重新烘焙可在项目根目录用 Node 24 运行 `node artSource/studio/light.cjs`。当前柜台在烘焙阶段生成，原始 Spring.blend 中没有这个物件。

| 位置 | 世界坐标 (x, z) | 用途 |
| --- | --- | --- |
| 柜台中心 | (0, -0.12) | 宽 3.18，深 1.02。柜后通往药柜、配药台和药炉 |
| 交单 | 掌柜 (-0.78, -1.14)，客人 (-1.13, 1.28) | 当日客号保持不变，接单或婉拒后队伍补位 |
| 取药 | 交药人 (0.57, -1.14)，客人 (0.29, 1.28) | 成品落在右侧青漆托盘，双方到位才交接 |
| 原铺候药座 | (1.5, 1.55)、(3.2, 1.55)、(4.9, 1.55) | 每张已接药单分配一个空位，暂时切走的客人和等待代煎的客人可入座 |

柜台和排队位固定。其余站位由 [Routes.ts](assets/scripts/Routes.ts) 的 `accessPoints` 和 `geometry` 按家具中心、朝向换算。启用布局时，`applyLayout` 同步更新营业使用的 `stations` 和 `chairs`。

## Cocos 场景

- **场景里能看到完整节点树**，位置、尺寸、文字、颜色和底板样式都可以直接在编辑器里选中修改。
- **Hall.ts 通过 Inspector 上挂好的 `@property` 引用节点**，只负责运行时数据更新、动画和交互逻辑，不再创建静态 HUD / 面板。
- **3D 世界、角色挂点和 UI 弹窗都已挂载**；只有 Blender 导出的程序化网格、角色骨骼部件、贴图图标这类运行时资源在 `spawn()` 后生成。

直接用 Cocos Creator 3.8.5 打开项目，选择 `assets/scenes/Hall.scene` 即可在「层级管理器」看到下面的结构，场景视图里会直接显示 HUD 排版。

## 节点结构

```text
Hall (场景)
├─ World                         3D 世界（与 Canvas 平级，不要在编辑器里给它加缩放）
│  ├─ SpringCamera               院景正交相机（Camera 组件，位置/朝向/正交参数都在 Inspector）
│  ├─ Courtyard                  院景容器，运行时挂「院景」网格
│  ├─ HallMesh                   堂屋容器，运行时挂各批「回春堂」网格
│  ├─ Characters
│  │  ├─ Shopkeeper                  掌柜挂点
│  │  └─ Helper                  伙计挂点（默认隐藏，雇佣后显示）
│  ├─ Guests
│  │  ├─ Guest1 … Guest5         五位客人挂点（默认隐藏）
│  └─ Props                      炉火、蒸汽、药碗、手持药具的运行时容器
└─ Canvas                        UI 根（1280×720 设计尺寸，Canvas + Widget）
   ├─ Camera                     UI 相机（只清深度，叠在院景上）
   └─ Overlay                    整体缩放适配屏幕的 UI 根
      ├─ HUD                     营业界面总容器（默认在编辑器里显示）
      │  ├─ HintToast            底部提示文字
      │  ├─ GuideArrow           黄色引导箭头（Graphics）
      │  ├─ Slips / Slip1..3     按到店顺序显示的药单，点按可切单
      │  ├─ GuestTags / GuestTag1..5  客人头顶气泡（默认隐藏）
      │  ├─ CashBadge            现银
      │  ├─ ServedBadge          已处理人数
      │  ├─ StockButton          药材簿入口
      │  ├─ HireBadge            雇人 / 进修按钮
      │  ├─ MuteButton           静音按钮
      │  ├─ HelperTag            伙计状态气泡（默认隐藏）
      │  ├─ MorningSign / StreetNews / Rumor  清晨小道消息
      │  ├─ JournalButton        掌柜手记入口、完成数和提示
      │  ├─ LayoutButton         清晨和闭店时布置药铺
      │  ├─ SaveButton           经营存档入口
      │  ├─ MarketButton / MorningTip  采购、早客和盘点
      │  ├─ DayBadge             暂停和继续营业
      │  ├─ NoticeToast          短提示条（默认隐藏）
      │  ├─ ActionButton         查看下一张药单或前往工作站
      │  ├─ StoveTag             煎药客号、倒计时和进度条
      │  ├─ ReadySoup1..3        按客号分开的取汤签
      │  ├─ BowlTarget           跟随炉边汤碗的触摸区域
      │  ├─ HeldTag              掌柜手持物气泡（默认隐藏）
      │  └─ ZoomControls / ZoomOut、ZoomIn
      ├─ LoadingHint             加载提示牌（默认隐藏，编辑器里取消隐藏可单独调样式）
      ├─ Market                  早市采购与方笺
      ├─ Closing                 闭店账本、晨间消息回看与交易明细
      ├─ Journal                 手记卷目、任务进度和完成日期
      ├─ Layout                  铺面编辑、甲乙两图、里程、微调和确认框
      ├─ Saves                   继续经营、手动档与重新开局
      ├─ Phase                   左上角阶段和日月图标
      ├─ CabinetPanel            百子柜、抓药纸和煎药提示 CabinetHeat
      ├─ StockPanel              药材簿和当前库存
      ├─ OrderPanel              药单明细、接单、约回、婉拒
      └─ OffersPanel             招募面板：Backdrop、Card、Header、Junior、Senior、Footer、BackButton
```

> 默认隐藏的节点（`GuestTag1..5`、`HelperTag`、`NoticeToast`、`HeldTag`）在层级管理器里点节点右侧的勾就能在场景视图单独显示、调位置和样式；运行时会由 `Hall.ts` 重新控制显隐。

## 在编辑器里怎么改

| 想改什么 | 操作位置 |
| --- | --- |
| 牌子 / 按钮的底板颜色、圆角、投影、描边 | 选中节点，在 Inspector 的 **Badge** 组件里改 `fill`、`radius`（0 为自动）、`shadow`、`bordered`。编辑器会立即重绘 |
| 牌子大小 / 位置 | 改节点的 **UITransform** 尺寸或拖动位置；`Badge` 会自动按新尺寸重绘 |
| 文字内容 / 字号 / 颜色 / 粗细 | 展开节点，选中子节点 **Label**，改 Label 组件的 `String`、`Font Size`、`Color`、`Is Bold` |
| 面板内部布局 | 先激活 `Market`、`Closing`、`Journal`、`Layout`、`Saves`、`OffersPanel`、`OrderPanel`、`StockPanel` 等面板，再拖动其子节点 |
| 相机 / 院景视野 | 选中 `World/SpringCamera`，预览正交机位。运行时按 `Hall.layout()` 适配，若改方向需同步重新烘焙 |
| 角色初始站位 | 改 `Characters/Shopkeeper`、`Helper`、`Guests/Guest1..5` 的位置（运行时角色走动会覆盖） |

说明：

1. **Badge 组件**是新增的 `assets/scripts/Badge.ts`，它替代原来 `Hall.ts` 里的 `tag()` 画底板逻辑，投影、金色描边和圆角公式与原版一致，因此编辑器里看到的就是运行时的样子。
2. 节点下的 **Label** 子节点只负责显示文字。像现银、人数、提示语、账簿明细这些内容运行时会由脚本刷新，在编辑器里改长文本的换行/排版建议以字号、宽度和位置为主。
3. 牌子左侧的小图标（铜钱、客人、药柜、雇员、暂停、音量、药炉）由 `Media.icon()` 按 `assets/resources/icons/*.png` 在运行时生成，场景里没有对应的 Sprite 节点，这是正常现象；底下的 Label 位置已经为图标留好空位。
4. 当前版本 `Market`、`Closing`、`Journal`、`Layout`、`Saves`、`OffersPanel`、`OrderPanel`、`StockPanel` 在场景里默认隐藏，`HUD` 默认显示，方便一打开就看到整套营业界面。

## Hall.ts 的挂载关系

`Canvas` 上的 **Hall** 组件在 Inspector 里列出了所有挂载引用（部分属性带有中文 tooltip），不要手动清空，否则运行会取不到节点。主要对应关系：

| Hall 属性 | 场景节点 / 组件 |
| --- | --- |
| `world` / `cam` | `World` / `World/SpringCamera` 的 Camera |
| `courtyardRoot` / `hallRoot` / `propsRoot` | `World/Courtyard`、`World/HallMesh`、`World/Props` |
| `keeperRoot` / `helperRoot` / `guestRoots[]` | `World/Characters/Shopkeeper`、`Helper`、`World/Guests/Guest1..5` |
| `ui` / `hud` | `Canvas/Overlay` / `Overlay/HUD` |
| `loadingHint` / `loadingText` | `Overlay/LoadingHint` / 其 `Label` |
| `marketPanel` / `ledgerPanel` / `offersPanel` / `orderPanel` / `stockPanel` | `Overlay` 下 Market、Closing、OffersPanel、OrderPanel、StockPanel |
| `journalPanel` / `journalButton` | `Overlay/Journal` 与 `HUD/JournalButton` |
| `layoutPanel` / `layoutButton` | `Overlay/Layout` 与 `HUD/LayoutButton`。闭店入口为 `Overlay/Closing/Layout` |
| `savePanel` / `saveButton` | `Overlay/Saves` 与 `HUD/SaveButton`。闭店入口为 `Overlay/Closing/Save` |
| `rumorLabel` / `cabinetHeat` | `HUD/MorningSign/StreetNews/Rumor` 与 `CabinetPanel/Dispensing/CabinetHeat` 的 Label |
| `hint`、`status`、`score`、`hire`、`mute`、`helperTag`、`clock`、`notice`、`action`、`stockLabel`、`stove`、`post` | HUD 下对应牌子里的 `Label` |
| `readyTags[]` / `bowlTarget` | `HUD/ReadySoup1..3` 的文字和 `HUD/BowlTarget` |
| `slips[]` / `guestTags[]` | `HUD/Slips/Slip1..3` 的 Label、`HUD/GuestTags/GuestTag1..5` 的 Label |
| `arrow` | `HUD/GuideArrow` 的 Graphics |
| `hireButton`、`muteButton`、`clockButton`、`stockButton`、`zoomOut`、`zoomIn` | 对应牌子 / 按钮的根节点（点击事件绑在根节点上） |
| `orderItems[]` / `acceptButton` / `declineButton` / `deferButton` / `orderBackButton` | 药单的需求行和四个操作按钮 |
| `stockCells[]` / `stockBackButton` | 药材簿的 6 × 5 个单元格（按行排列）和返回按钮 |
| `openingMenu` / `marketButton` / `morningTip` | HUD 的晨间消息容器、采购按钮和早客提示 |
| `phaseLabel` / `phaseArt` | Phase 下的文字和日月图标 |
| `offersHeader`、`hireTitles[]`、`juniorBuy`、`seniorBuy`、`juniorBuyBadge`、`seniorBuyBadge`、`juniorBuyButton`、`seniorBuyButton`、`offersBackButton` | 招募面板内对应节点 / Label / Badge |

### 哪些东西仍然是运行时生成的

- `World/Courtyard/院景`、`World/HallMesh/回春堂` 的 Mesh：来自 `assets/resources/hall/*.json`，由 `Hall.buildHall()` 调用 `utils.createMesh` 生成，挂载容器已经在场景里。
- `World/HallMesh` 下的活动家具、落地影和铺面方格由 `Furniture.ts` 管理。家具共用 `fixtures-paint.png` 图集。
- `Shopkeeper` 通过 `Physician.ts` 和 `physician.json` 加载骨骼模型。`Helper`、`Guest1..5` 从 `company.json` 生成头、手、腿等部件。接触阴影在 `Hall.person()` 中生成。
- `World/Props` 下的炉火、蒸汽、药碗、汤好光环：`Props.ts` 运行时生成。
- `Media.icon()` 生成的 `icon` 子节点，以及 `GuideArrow` 每帧用 Graphics 画出的箭头形状。

## 重新生成场景（可选）

`assets/scenes/Hall.scene` 由脚本 `tools/makeScene.cjs` 生成，方便从零重建；**如果你已经在 Cocos Creator 里手工调整过场景，不要再运行生成器，否则会覆盖手工修改。**

```bash
node tools/makeScene.cjs
```

使用 Node.js 24，不需要编辑器。[load-day.cjs](tools/load-day.cjs) 在 Node 中加载 TypeScript 药材目录。运行生成器后会按脚本里的尺寸、颜色和层级重写 `Hall.scene`。

## 运行与构建

- 试玩：双击项目根目录的 `Play.cmd`（托管 `build/web-mobile`）。
- 重新构建：用 Cocos Creator 打开项目，构建 `platform = web-mobile`，起始场景选 `Hall.scene`；或用命令行：

```powershell
& 'E:\cocosCreator\Creator\3.8.5\CocosCreator.exe' --project 'F:\AI WorkSpace\回春堂-codex\HuiChunTang3D' `
  --build 'platform=web-mobile;startScene=70d59ae6-80ca-46e6-8fd3-cebee891a49c'
```

若终端继承了 `ELECTRON_RUN_AS_NODE=1` 导致 Creator 报 `bad option: --project`，先在当前 PowerShell 进程中清除相关变量再构建。

## 验证

项目 TypeScript 检查范围为 `assets/**/*.ts`。在 Creator 已生成 `temp/tsconfig.cocos.json` 的环境可运行 `tsc -p tsconfig.json --skipLibCheck`，跳过 Creator 引擎声明文件内部的类型冲突。

在项目根目录使用 Node 24 运行。第二项针对构建后的 Web 版，需本机有 Edge。它会启动独立的无头浏览器和临时本地服务并在测试后关闭，不使用日常浏览器配置。

```powershell
node --test tools/*.test.mjs
node tools/smoke-p0.cjs design/P1-operations
```

第一项运行 `tools` 下的规则和走位测试，包括库存、经营、排队寻路及配置校验。第二项实际加载 Web 场景，模拟多日采购、接单、制作、交付、缺货处理、招募、预约回访与横屏触摸，截图保存在 `design/P1-operations`。修改源码后需重新构建再验证。
