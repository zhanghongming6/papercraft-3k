# 《纸艺三国：官渡》（Papercraft Total War: Guandu）

手工纸艺立体书风格的 3D **千人同屏即时战术（RTS）** + **官渡之战 20 节点三线回合制战略大地图** 网页游戏。  
基于 **原生 Three.js** 与开源 **[`xikhar/papercraft`](https://github.com/xikhar/papercraft)（MIT）** 纸艺引擎构建，逻辑层与渲染层彻底解耦。

---

## 开发进度（Development Progress）

### ✅ 已完成（Phase 1 → Phase 4 闭环 + 视觉/交互深度精修）

| 阶段 | 状态 | 核心内容 |
| :--- | :---: | :--- |
| **Phase 1：千人纸艺战场底座** | ✅ | `SoldierStore`（SoA `TypedArray`，上限 `4,096` 人）、`SpatialGrid` 零 GC 链表网格防重叠、4 大兵种 `InstancedMesh` + 自定义 Vertex Shader（摇摆行军/前倾/折倒 `foldAngle`）、RTS 相机（WASD/Q/E/滚轮俯仰映射）、左键框选与右键拖拽排阵 |
| **Phase 2：完整战斗结算与战术系统** | ✅ | 5 大阵型（常阵/龟甲阵/拒马阵/锋矢阵/散阵）、`ArrowPool` 抛物线箭雨、侧袭/背击判定、高地加成、长枪反骑兵、骑兵冲锋击退、1 Hz 士气与 `25m` 连环溃逃、袁军战术 AI、15 Hz 小地图与战后战报（含 MVP 破阵之星） |
| **Phase 3：武将单挑、音效与设置** | ✅ | 曹/袁 8 位武将（曹操/张辽/郭嘉/许褚、袁绍/颜良/文丑/张郃）、`22m` 士气光环、主动技能（含郭嘉 8s 火计区域）、演义单挑圈（`8.5m` 推开围观）、零资源 Web Audio 程序化音效、设置面板（兵力规模/阴影/移轴景深/音量，`localStorage` 持久化）与 3 步新手引导 |
| **Phase 4：官渡 12 节点大地图闭环** | ✅ | 12 节点官渡拓扑与经济系统、BFS 粮道补给判定、强行军（-30 粮走 2 格）、征兵/断粮损员/补员、3 大历史事件（白马解围 A/B、许攸来投揭秘乌巢、火烧乌巢）、袁军战略 AI 与战场战果双向回写 |
| **大地图主动出击与交互优化** | ✅ | 左侧常驻「我方军团」快捷切换栏、据点「主动出击」派兵按钮、军团「出击/行军指令」列表、防友军同格叠加、修复点选敌城覆盖选中军团问题、支持右键下令、放大命中判定并抬高迷雾据点光圈、占城/焚城铭牌实时重绘 |
| **战场全军出击指令** | ✅ | 顶部工具栏与兵牌栏新增 **`⚔ 全军出击 (F)`** 与 **`全选 (Ctrl+A)`**，支持从布阵阶段一键开战并自动锁定最近敌军冲锋/齐射 |
| **`xikhar/papercraft` 纸艺重构** | ✅ | 接入开源 `paperkit-3d.js` / `paperkit-2d.js` / `paper-motion.js`：纯哑光 `LAMBERT_PAPER` 着色器（`wrap = 0.3`、暖琥珀阴影渗漏 `#a0602c`）、`paperLights` + PCSS 接触硬化暖软阴影、默认开启 `PaperPost` 微距移轴景深与 ACES 暖调校色；大地图采用手绘宣纸舆图、`boxFold` 折盒古建、`platform` 镂空跨河桥、`layeredCard` 层叠山水与纸云、`crossCard` 十字插接松林与骑将棋子及 `hinge` 弹性过冲弹出；黄河水墨流波与动态行军/进攻箭头 Shader |
| **`game-battle-fx` 战斗特效池** | ✅ | 零 GC 双 `InstancedMesh` 特效池（仅 +2 Draw Call）：按移动距离扬起行军/骑兵烟尘、阵亡弹出方向性阵营纸屑、盾挡/单挑爆闪火星、郭嘉火计余烬、武将技能/战鼓扩散金环、轻微镜头震动（暂停冻结，切场/重开清理） |
| **Phase 5：体验精修、布阵重构与工程收尾** | ✅ | 真实主场景 Draw Call 统计（`DC 12–14`）、战役 `localStorage` 自动存档续玩与双点击重开、战场微操快捷键（`1–5` 按兵种快选/双击同兵种/`H` 坚守）、手动布阵重构（面敌防反拖/Alt 自由转向/Esc 取消/R 旋转/4 套一键布阵预设/半透明布阵区边框）、4 套据点战场氛围（原野/乌巢夜袭/黄河渡口/要塞高台）、程序化古琴/风声/战鼓氛围音、`three` 独立分包与 MIT `LICENSE` |
| **Phase 6：降发热性能调优 + 20 节点三线地图与锦囊营建** | ✅ | 半分辨率 `rtDof` + 跳过景深快路径、PCSS 采样减半、大地图静态阴影冻结、`BattleRenderer.markDirty()`、高刷屏智能限帧 + 后台暂停、`节能/均衡/高画质` 三档开关；官渡大地图扩充至 **20 节点三线格局**（新增西路偏师/东翼偏师、太行双隘与冀鲁粮镇）、4 选 1 据点营建（粮仓/市集/箭楼/马场）与 3 张纸艺锦囊计策（火计袭粮/伏兵断道/鼓噪犒军），袁军 AI 支持双线联动，存档升至 `version: 2` |
| **Phase 7：少文字 · 多图与 3D 动效升级** | ✅ | 新增自绘 SVG 图标/布阵与阵型简图/3 幅历史事件剪纸插画（`PapercraftIcons.tsx`）；大地图新增 **3D 折纸迷你建筑弹出**、**火袭跃动火焰**、**断道旋转红印**、**犒军金环波纹** 与 **军团棋子抛物线跳跃**；战场强化技能三层金环、单挑双色火花与骑兵风尘拖尾（+0 Draw Call） |
| **Phase 8：可交互纸艺战场地形 + 沙盒四图切换** | ✅ | 新增无头地形引擎 `BattleTerrain.ts`：**黄河渡口**（流动水墨河带 + 2 座木桥，涉水移速 `-38%`/冲锋 `-45%`/溅白蓝水花）、**伏兵密林**（箭伤 `-35%`/骑兵 `-20%`/飘落松叶）、**要塞壁垒**（3 段折纸木栅真实碰撞阻挡 + 宽门洞攻防）、**乌巢夜袭火堆**（跃动火星余烬）；沙盒布阵支持 2×2 缩略图卡一键切图，小地图实时同步绘制河道/桥/林/壁垒/火堆 |
| **Phase 9：双剧本战役（官渡 + 赤壁前哨）与静态几何合批** | ✅ | 抽象 `scenarios.ts` 实现 **`官渡之战`（20 节点）** 与 **`赤壁前哨`（16 节点）** 一键切换；新增周瑜/诸葛亮/黄盖/赵云/蔡瑁/夏侯惇/徐晃/曹仁 8 位武将与草船借箭/借东风/火烧连营剪纸插画事件；`CampaignRenderer` 安全销毁并弹出切换剧本；`SceneManager` 通过 `mergeStaticGeometries()` 与火焰 `InstancedMesh` 合批静物，进一步压低渡口/要塞/夜袭 Draw Call |
| **Phase 10：卷轴战报、分槽存档、地形徽章与武将剪纸大招横幅** | ✅ | 全部剧情/结局/战后战报统一为胡桃木卷轴宣纸样式（`ScrollFrame`）；双剧本独立 `localStorage` 存档槽（兼容旧档）；点选我军卡片平滑聚焦镜头、微调 `夏口` 避让河岸；战场/战报动态匹配剧本阵营名；新增左上地形规则徽章与 16 武将剪纸大招/单挑侧边横幅（+0 Draw Call） |
| **Phase 11：第三剧本「夷陵之战」、双剑过场、难度档位与分包优化** | ✅ | 新增 **`夷陵之战`（14 城密林地形）**、刘备/张飞/陆逊/吕蒙 4 名武将与 3 个夷陵历史事件；大地图开战新增 `0.72s` 纸艺双剑碰撞过场（点击可跳过）；设置面板升级为木轴卷轴并新增「普通/困难」战役难度；`vite.config.ts` 拆分 `three` / `react-vendor` / `papercraft` 独立分包 |
| **实机浏览器 QA 精修** | ✅ | 实测 `http://localhost:5174/` 与 `http://localhost:5175/` 无 JS/WebGL/Shader 报错；修复窄屏（`862px`）顶部按钮换行裁切、`TutorialOverlay` 重叠、阵营屋顶明度及铭牌遮挡问题、战鼓光环过大问题 |

### 🚧 后续可选 Roadmap（欢迎协作）

- [x] **战役存档与续玩**：`CampaignState` 持久化到 `localStorage`（`papercraft3k_campaign_v1`），支持刷新续玩与防误触重开。
- [x] **按据点切换战场氛围**：乌巢夜袭火光、延津/白马/阳武渡口水系、许昌/官渡/邺城要塞高台、原野昼战 4 套宣纸与光影预设。
- [x] **高频微操与手动布阵重构**：`1–5` 按兵种快选、双击兵牌选同兵种、`H` 坚守、`R/Shift+R` 旋转、`Alt` 自由转向、`Esc` 取消拖阵、4 套一键布阵预设。
- [x] **轻量背景氛围音**：`AudioManager.ts` 程序化风声 + 五声音阶古琴泛音 + 战场远鼓底噪。
- [x] **构建分包优化**：`vite.config.ts` `manualChunks` 拆分 `three` 独立 chunk，补充 MIT `LICENSE`。
- [x] **真实 Draw Call 统计**：`PaperPost.render()` 在全屏后期 pass 前记录 `lastSceneDrawCalls`。

---

## 技术栈（Tech Stack）

| 类别 | 技术 / 版本 | 说明 |
| :--- | :--- | :--- |
| 前端框架 | **React 19** | 仅用于 HUD / 浮层 UI，禁止承担高频战斗循环 |
| 类型系统 | **TypeScript 5.8** | 严格模式（`tsc --noEmit`） |
| 构建工具 | **Vite 6.2** | 快速 HMR 与生产构建 |
| 3D 渲染 | **原生 Three.js `0.174.0`** | **严禁引入 React Three Fiber (R3F)** |
| 状态管理 | **Zustand 5** | 节流同步核心快照至 React HUD |
| 样式 | **Tailwind CSS `4.0.9`** | 注意：锁定精确版本 `4.0.9` 以兼容 Node `v18.20.x`（`@tailwindcss/oxide@4.3+` 需要 Node `>= 20`） |
| 音频 | **Web Audio API** | 零外部音频资源，全程序化合成 |

---

## 使用的 Skills 与开源库

本项目在开发与重构中明确结合了以下开源项目与 Agent Skills：

1. **[`xikhar/papercraft`](https://github.com/xikhar/papercraft)（MIT License）**
   - 安装命令：`npx skills add xikhar/papercraft`
   - 已内置运行时模块至 `src/render/papercraft/`：
     - `paperkit-3d.js`（+ `paperkit-3d.d.ts`）：`paperTextures`、`paperMaterial`、`PAPER_LIGHT`、`makeCard`、`crossCard`、`boxFold`、`layeredCard`、`platform`、`hinge`、`paperLights`、`enableSoftShadows`、`PaperPost`
     - `paperkit-2d.js`（+ `paperkit-2d.d.ts`）：`paperSheet` 与分层卡纸 Canvas 拼贴绘制工具 `P`（`gradient`、`marks`、`innerShade`、`glow`）
     - `paper-motion.js`（+ `paper-motion.d.ts`）：`FlapSpring` 弹性过冲铰链动画
   - **Three.js `0.174.0` 适配说明**：`src/render/papercraft/paperkit-3d.js` 中对 `enableSoftShadows()` 做了 RGBA 深度解包适配（`unpackRGBAToDepth` + `BasicShadowMap` 分支挂钩），并将 `PaperPost` 的 `rtScene` 调整为 `samples: 0`，避免 WebGL2 多重采样 `depthTexture` 兼容警告。
2. **`threejs-*` Skills**（`threejs-materials` / `threejs-textures` / `threejs-shaders` / `threejs-lighting` / `threejs-performance` / `threejs-postprocessing`）
   - 规范色彩空间（`SRGBColorSpace` 与线性贴图区分）、`onBeforeCompile` 与 `customProgramCacheKey`、`InstancedMesh` 批处理、静态 `matrixAutoUpdate = false` 与资源 `dispose()`。
3. **`game-battle-fx` Skill**
   - 规范 `src/render/BattleFX.ts` 的零 GC 特效池、独立视觉随机流（与模拟 PRNG 隔离）、暂停/倍速/切场/重启生命周期。
4. **`hd-2d-style` Skill**
   - 指导微缩剧场斜俯视角、暖主光+冷轮廓光层次与移轴景深构图。

---

## 工程架构与硬性红线

详细协作规范见根目录 [GEMINI.md](./GEMINI.md)，数值/公式/配表见 [SPEC.md](./SPEC.md)。

```text
src/
├── core/                  # Headless 核心逻辑（严禁 import three 或 react）
│   ├── data/              # 兵种、阵型、武将、官渡 12 节点静态配表
│   ├── battle/            # SoldierStore(TypedArray), SpatialGrid, SquadSystem, CombatSystem, GeneralSystem, BattleAI, BattleWorld
│   └── campaign/          # MapGraph(BFS粮道), EventSystem, CampaignAI, CampaignState
├── render/                # 原生 Three.js 纸艺渲染与输入层
│   ├── papercraft/        # 开源 xikhar/papercraft (MIT) 运行时与 .d.ts 声明
│   ├── PaperMaterials.ts  # 哑光 LAMBERT_PAPER、士兵顶点动画、水墨河水与动态驿道 Shader
│   ├── SceneManager.ts    # 单 WebGLRenderer、paperLights、PCSS 软阴影、PaperPost 移轴镜头、战场环境
│   ├── BattleRenderer.ts  # 5 兵种/武将 InstancedMesh、旗帜、箭矢、火海、阵型预览
│   ├── BattleFX.ts        # 零 GC 粒子与光环池（仅 +2 Draw Call）
│   ├── CampaignRenderer.ts# 官渡 3D 立体书大地图（boxFold/crossCard/layeredCard/platform/hinge）
│   ├── InputController.ts # RTS 框选、右键拖拽排阵与快捷键
│   └── AudioManager.ts    # 程序化 Web Audio 音效合成
├── store/                 # Zustand 快照与动作桥接（useGameStore.ts）
└── ui/                    # React HUD、小地图、设置、新手引导、战后战报
```

### 硬性红线（Contribution Rules）
1. **`src/core/` 彻底解耦**：严禁引入 `three` 或 `react`。
2. **千人同屏零骨骼**：士兵、箭矢、旗帜、特效全部使用 `InstancedMesh` + 自定义 Vertex Shader，严禁 `SkinnedMesh` 或大量独立 `Mesh`，目标战场 Draw Call `< 30`。
3. **零 GC 内存结构**：士兵数据使用固定容量 SoA `TypedArray`（`MAX_SOLDIERS = 4096`），战斗主循环避免频繁创建临时对象/数组。
4. **单 `WebGLRenderer`**：大地图与战场共享同一个 `WebGLRenderer` 与 `paperMaps`，切换模式时互斥启用交互控制器。

---

## 本地运行与构建

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 类型检查与生产构建
npm run build

# 预览构建产物
npm run preview
```

---

## 操作说明

### 官渡大地图
- **左键点击**：选中己方军团 / 据点；点击高亮目标可直接行军或发起进攻
- **右键点击**：对可达高亮据点直接下达行军 / 进攻指令
- **左侧面板**：一键切换「我方军团」、开启「强行军（-30 粮走 2 格）」、点击「出击/行军指令」或「征募新军」
- **顶部栏**：点击「重开 → 确认重开?」可清空 `localStorage` 存档重新开局（刷新页面会自动续玩）
- **WASD / 方向键 / 鼠标中键拖拽**：平移地图；**滚轮**：缩放视角

### 千人纸艺战场
- **左键单击 / 拉框**：选中或框选己方方阵（按住 `Shift` 加选）；**双击兵牌**：选中同兵种全部存活部队并聚焦镜头
- **右键单击 / 按住拖动**：移动并拉伸阵型朝向（布阵期默认面北迎敌不误翻，按住 `Alt` 可自由转向；拖拽中按 `Esc` 取消）
- **`1–5`**：按兵种快选（1盾 / 2枪 / 3骑 / 4弓 / 5将，配合 `Shift` 加选）
- **`R` / `Shift+R`**：顺 / 逆时针 45° 旋转选中部队朝向；**布阵期预设**：`衡阵 / 包抄 / 固守 / 锋矢`
- **`H`**：坚守停步（停止追击并原地列阵）
- **`F`**：全军出击（布阵阶段会自动开战）
- **`Ctrl+A` / `Cmd+A`**：全选存活且未溃逃的我军部队
- **`Space`**：暂停 / 继续战术指令
- **WASD / 方向键**：平移镜头；**Q / E**：旋转镜头；**滚轮**：缩放并自动映射俯仰角
- **点击小地图**：快速跳转视角；右上角「设置」可调整兵力规模（`0.5x / 1x / 2x`）、阴影质量、移轴景深与音量
