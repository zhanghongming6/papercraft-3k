# 《纸艺三国：官渡》Antigravity + Gemini 开发规则

> 本文件由 Antigravity 自动作为常驻规则（always_on）加载。请严格遵守以下全部红线，切勿擅自越界。详细数值、公式与配表请按需读取根目录的 `SPEC.md`。

---

## 1. 架构与工程硬性红线

1. **逻辑与渲染彻底解耦（Headless Core）**：
   - `src/core/` 目录下严禁 `import` 任何 `three` 或 `react` 模块。
   - 禁止将战斗结算、寻路、士气计算或大地图状态写进 React 组件或 Three.js 的 `Mesh` 类中。
   - 使用 **原生 Three.js** 封装渲染管理器，严禁引入 React Three Fiber（R3F），避免高频战斗状态引发 React 重渲染。

2. **千人同屏渲染性能红线**：
   - 战场士兵、箭矢、旗帜**严禁使用 `SkinnedMesh` 或大量独立 `Mesh`**。
   - 必须全部使用 **`InstancedMesh` + 自定义 Vertex Shader** 驱动摇摆行军、攻击前倾与阵亡向后折倒（`foldAngle`）动画。
   - 2,000 人混战时，战场总 Draw Call 控制在 `30` 以内，目标维持 `60 FPS`。

3. **内存管理红线**：
   - 士兵数据（最高 4,096 人）必须使用 `TypedArray`（SoA 结构：`Float32Array` / `Uint8Array` / `Uint16Array`）存储于 `SoldierStore.ts`。
   - 严禁在 `requestAnimationFrame` 或 Fixed Timestep 战斗循环中频繁 `new` 对象、数组或向量，避免触发 JS 垃圾回收（GC）掉帧。

---

## 2. Antigravity + Gemini 协作纪律

1. **先出 Plan，确认后再写代码**：
   - 每次开始新阶段（Phase）或大改动前，必须先列出要创建/修改的文件清单与核心数据结构设计，**等待用户确认后再开始编写代码**。
2. **严格分阶段推进（禁止跨阶段偷跑）**：
   - 严格按照 `SPEC.md` 第 10 节的 Phase 1 → Phase 2 → Phase 3 → Phase 4 顺序开发。
   - 禁止在当前 Phase 顺手编写后续 Phase 的代码或进行无关重构。
3. **显式调用 Skill 规范**：
   - 编写纸艺材质、折叠弹出动画（`uFoldProgress`）、宣纸地形与微缩光照时，优先参考并应用 `/papercraft` Skill 规范。
   - 编写 `InstancedMesh`、自定义 Shader、阴影及性能优化时，优先参考并应用 `/threejs-skills` 规范，避免使用过时的 Three.js API。
4. **自检验收门禁**：
   - 每个 Phase 编码完成后，必须在终端运行 `npm run build` 检查 TypeScript 与 Vite 打包，确保**零编译报错**后再向用户汇报测试方法并暂停等待人工验收。

---

## 3. 启动开发的第一句提示词（直接复制发给 Antigravity）

```text
请先完整阅读根目录的 `GEMINI.md` 和 `SPEC.md`。
本次只执行 **Phase 1（千人纸艺战场渲染与移动底座）**，严禁提前编写 Phase 2 的战斗结算或大地图代码。
编写渲染层和 Shader 时请遵循 `/papercraft` 和 `/threejs-skills` 规范。

请按以下步骤执行：
1. 先列出 Phase 1 要创建的文件清单与 `SoldierStore` 的 TypedArray 字段设计，等待我确认后再开始写代码。
2. 确认后编写代码，确保 1,000 vs 1,000 纸艺士兵使用 `InstancedMesh` + 自定义 Vertex Shader 渲染，接入 `SpatialGrid` 防重叠、RTS 相机（WASD/滚轮俯仰切换）、左键框选与右键拖拽排阵。
3. 完成后运行 `npm run build` 验证无 TypeScript 编译错误，并告诉我如何启动本地预览测试。
```