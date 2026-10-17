# verify-partial-10 —— 核验 C 类第 10 条（内容锚）
判据原文（开工前冻结，逐字）：先播其判据清单 → 评完整性；内容锚是否真能锚（手核 ≥2）；未新增写入口；三态。

## 〇 被验方判据清单（逐字回放；源 `_tmp/partial-10/criteria-frozen.md`，21 行，sha16 `f049c14f9526a31f`）
- J1 消费者**恰 3 个**，名称逐字同序 `句长/动作密度/注意力焦点`；个数常量＝原句「三个」
- J2 每行 `quote` 整段＝原句里的 `名字(出处标签)`，出处标签逐字 `3.1`／`3.2`／`三部分架构 8.2`；每行带资产行号
- J3 **内容锚唯一**：原句在资产里恰 1 次命中；主表行按 `唤醒的三个消费者：句长、动作密度、注意力焦点`（**不带行号**）可检索
- J4 行为：`arousalConsumerOf` 三名各命中；表外名抛「不是 … 消费者」；重复登记抛「重复登记」
- J5 真名册 `arousalConsumerViolations` ＝ 0 且 `assert` 不抛；坏形状（条数≠3／次序对调／出处标签改写／引文拼接／缺行号）**各自具名**抛错
- J6 **反空跑**：合法克隆必须 0 违例；空名册必须报「恰 3 个」
- J7 写入口仍**恰 5 条**；新件写盘符号 0
- J8 构建 exit 0；`app/dist` 与源一一对应

## 一 完整性
- 8 条各带可执行验证（J1–J7 落 `check-partial-10.mjs` 的 P/NC 子项，J8 落 tsc＋dist-sync）；覆盖名称/标签/引文、双内容锚、行为抛错、反空跑、写入口、构建/dist，够判本交付物中心命题。
- 口径差（被验方已自述，非隐瞒）：J2 的「资产行号」机检只核形状 `/^L\d+$/`，不断言值＝159（手核补：该句确在资产 L159）；J3 主表判据是全文 `includes`，不是「该行」定位（当前主表锚恰 1 处）；J1「常量＝原句『三个』」不可机检（只核 3）。
- 覆盖缺口（不影响本单结论）：不核名册与真实调用点一致、不核可达性/桶导出（impl §六-3/4 已如实记，未写成已通过）。

## 二 内容锚手核（≥2，均实跑）
- 手核 1 资产唯一性：`grep -c '它的三个消费者已经在用' 派生量与动力学.md` → `1`，在第 159 行；该行与模块常量全等（我的仪器 B）。文件 sha16 `75848f56f7c45837`。
- 手核 2 主表可检索：`grep -o '唤醒的三个消费者：句长、动作密度、注意力焦点' app/reports/design-code-pending-master.md | wc -l` → `1`（第 56 行 DD 片，行号仅注释）。文件 sha16 `19d84a424029c5b3`。
- 手核 3 行漂移抗性：主表副本前置 3 行垃圾后内容锚仍命中（我的仪器 J 绿）。
- 手核 4 断锚必红（用其检件本身验，不采信自检）：镜像件删主表锚 → `FAIL P3 主表行可检索（内容锚）—— master-hit`，24/25，exit 1；改写资产锚行 → `FAIL P2 模块原句＝内容锚所在整行`，23/25，exit 1。
- 检件断言不含行号：`grep -n 159 app/selfcheck/check-partial-10.mjs` → 仅第 7 行注释。

## 三 写入口
- `WRITE_ACTIONS` 逐字 5 条 POST（我的仪器 H：n=5）；`app/src/adapters/ui-api.ts` sha16 `a6e4c0cedd793729`，mtime 2026-10-16 23:09（本条开工前，未碰）。
- 新件写盘符号 0（仪器 I）；`core/numeric/index.ts` 未加桶导出（grep `arousal` 仅既有 vad 的 `arousal,` 于第 74 行）。

## 四 读数（实跑／推读分列；指纹＝核验当时）
- 实跑 我的仪器 `_tmp/verify-partial-10/verify.mjs`（36 行，sha16 `2186a3ede7e4b5ea`）：**15/15、exit 0**，含 5 条负控全红。仪器自证伪：dist 副本 count 3→4 → 3 FAIL、exit 1。
- 实跑 其检件 `app/selfcheck/check-partial-10.mjs`（sha16 `39c3186221ff8b84`）：**25 PASS/0 FAIL、负控文本 7/7、exit 0**。
- 实跑 `tsc -p app/tsconfig.build.json --noEmit`：**exit 0**；`find app/dist -newer marker`＝0 件（未污染产物；只证可编译，不证 dist 未过期）。
- 实跑 `check-dist-sync.mjs`：`源 .ts=375;dist .js=375;.d.ts=375;.js.map=375`、PASS、exit 0。
- 推读 未重跑 `check-code-health.mjs`（会写 `app/data/**`，出我的写域）；其 ⑥ 的两对象已由仪器 H/I 直接复核一致，但「其 exit 0」本身未核。
- 指纹核对：impl `5279b07ea555aff7`（11331 B/96 行）、criteria `f049c14f9526a31f`（21 行）、源 `9abba316f71501c8`（58 行）、检件 `39c3186221ff8b84`（103 行）、dist `2bef5ea5c095c87e`（52 行）——与 impl §六 自报**全一致**。
- 时序：criteria-frozen mtime 14:40:39.157 早于源 14:40:57.873（18.7 s），pre-measure.txt 14:40:43.230 ⇒ 清单确在写码前冻结。
- 更正项 impl §六-7：`pre-measure` 计全部 `.ts`（当日 375＝374 非 d.ts＋1 d.ts），`check-code-health`/`dist-sync` 排除 `.d.ts`（现 376 全部＝375 非 d.ts）——＋1 自洽，无需「同期另有件进出」。

## 五 三态
**通过**（8 条判据全绿；内容锚双向可证伪；写入口仍 5；构建/dist 绿）。保留：`check-code-health exit 0`＝推读；pre-measure「改前 0 命中」＝历史留痕不可复跑（mtime 佐证成立）；「先骨架后补行为」过程不可回溯。
