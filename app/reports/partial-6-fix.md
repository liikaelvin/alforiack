# partial-6-fix —— 修 C 类第 6 条（`世界系统.md` §八 更新顺序五步）的 3 处缺陷

依据：`app/reports/verify-partial-6.md` §五（三态＝部分通过，四条判据绿，缺陷 3 处：D1／D2／D3）。
写域：`app/src/core/**`、`app/selfcheck/check-partial-6.mjs`、本报告、`_tmp/partial-6-fix/**`（另：按简报第 3 条在改动末尾自己构建，故 `app/dist/**` 由 `tsc` 重写）。

## 〇、判据清单（**先冻结，再写码**；逐条可机检）

每条都写「机检怎么判」与「负控制怎么红」。

| # | 判据（对应缺陷） | 机检口径 | 负控制（必须真红） |
|---|---|---|---|
| C1 | **D1** Step 3 引文连续逐字 | 自检 P2b：`quote` 必须是其 `source` 列出某一行资产文本的**连续子串** | NC-D1：把 Step3 quote 换回旧的「…注意到的变化**；**并写回 cache_world_cursor」⇒ 必红且点 Step 3（实测红） |
| C2 | **D2** 读写面每项带出处行号且名字在该行逐字出现；未载 ⇒ 空数组 | 自检 P2c：`anchorName` ⊆ 资产 `anchorSource` 行文本，且 `anchorSource` ∈ 本步 `source`；另判 Step 3 `reads` 为空 | NC-D2：给 Step3 `reads` 塞 `世界状态@L651` ⇒ 资产逐字层必红；NC8：行号不在本步 `source` ⇒ 模块层真抛「不许代填」 |
| C3 | **D3** 空白名单合法，未给才抛 | 自检 P5b：`noticedEvents(EVENTS, [])` ⇒ `[]` 不抛；`noticedEvents(EVENTS)` ⇒ 真抛含「不代填」 | NC-D3 反空跑：`noticedEvents(EVENTS, ['a','c'])` 仍须 `a,c`；D3-b：未给必须抛 |
| C4 | 旧判据不退化 | 原 P1／P3／P4／P6／P7 保留且 PASS；NC1–NC7 仍真抛；NC10 合法样本违例 0 | —— |
| C5 | 不自证 | 只报读数（件数／行数／sha16／退出码），不写「无影响／等价」 | —— |

## 一、逐处：缺陷｜根因｜改法

**D1（低）Step 3 引文非连续逐字**
- 根因：`quote` 用一处「；」把资产 L651 与 L652 两行拼成一句，再把整串当"逐字引文"；旧 P2 只判 `quote.length > 0`，抓不到拼接。
- 改法：`quote` 只留 L651 整行内容（`感知层产出：环境描述 + 调制信号 + 时间感知 + 注意到的变化`，逐字连续）；写回独立成 `STEP3_WRITEBACK = { name:'cache_world_cursor', source:'L652' }` 放进 `writes`；模块违例改为要求 Step 3 写回项**恰标 L652**。自检新增 **P2b**（quote 必须是 `source` 某行的连续子串）与 **NC-D1**（拼接型必红）。

**D2（中）Step 3 读面代填**
- 根因：`reads:['世界状态','角色状态']` 在 L651–L652 无出处，且违例校验只查 Step 2 读面，Step 1／3／5 的读写面无出处校验 ⇒ 代填不可检。
- 改法：`reads`／`writes` 由 `string[]` 改为 **`Anchor{name,source}[]`**（每项自带资产行号）；Step 3 `reads` 置 `[]`（原句未载 ⇒ 不代填，与本件自订纪律一致）；每步 `source` 扩为**本步原句所占全部行（含子项行）**；模块违例新增「anchor.source 不在本步 source ⇒ 不许代填」与「空名 ⇒ 不代填」。自检新增 **P2c**（资产逐字）与 **NC-D2／NC8**。
- 附带形态变化（如实报）：Step 1 reads 拆为 `世界事件序号@L646／cache_world_cursor@L646／cache_attention@L647`，Step 5 reads 为 `断面@L654`；`app/src/core/world/index.ts` 尾行类型导出补 `Anchor`（其余 334 行字节未动，见 §二）。

**D3（中）空白名单被判错**
- 根因：`noticedEvents` 对 `[]` 直接抛，把"什么都没注意到"判成错；旧 NC8 把该行为固化成期望。
- 改法：只对**未给**白名单（`undefined`／非数组）抛「不代填」；给空数组 ⇒ 按 L647 过滤语义返回 `[]`（依据资产 L123「若无则空」、L270「她今天没有抬头」）。自检 **P5b** 双向判，**NC-D3** 反空跑，旧 NC8 改写为「行号不在本步 ⇒ 抛」。

## 二、自跑读数（最终改动之后跑的）

**构建**（改动末尾执行，简报指定命令）
`& $n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` ⇒ **exit 0**（无输出）

**被验方自检** `app/selfcheck/check-partial-6.mjs`（131 行 / sha16 `24345b6c1cc4bb13`）
`"$N" app/selfcheck/check-partial-6.mjs` ⇒ **exit 0**，`[check-partial-6] 33/33 通过`（旧 26 条 → 33 条：新增 P2b／P2c×2／P5b×2／NC-D1／NC-D2／NC-D3／NC10，删旧 NC8 语义并改写）
尾行读数：`PASS NC-D1 引文跨行硬拼「；」必须红且点 Step 3 —— misses=Step 3 quote 非逐字连续@L651／L652`｜`PASS NC-D2 … misses=Step 3「世界状态」@L651；Step 3「角色状态」@L652`｜`PASS NC10 合法样本 quote/anchor misses 必须各 0（反空跑） —— q=0 a=0`

**独立探针** `_tmp/partial-6-fix/probe.mjs`（58 行 / sha16 `4af582be224ccd9d`；不 import 被验脚本）
`"$N" _tmp/partial-6-fix/probe.mjs` ⇒ **exit 0**，`[probe-partial-6] 11/11 通过`，其中负控制 4 条（D1-b 拼接引文、D2-b 代填读面、D2-d 行号越界、D3-b 未给白名单）全部真红且各点自己的节点，正控／反空跑 D2-e／D3-a／D3-c 通过。

**件指纹（sha256 前 16 hex＝本批口径；行数＝换行计数）**

| 件 | sha16 | 行数 |
|---|---|---|
| `app/src/core/world/update-order.ts` | `159b35a555879532` | 60 |
| `app/src/core/world/index.ts` | `87d555a7b23ab054` | 347 |
| `app/dist/core/world/update-order.js` | `a9bf6d3488b66428` | 62 |
| `app/selfcheck/check-partial-6.mjs` | `24345b6c1cc4bb13` | 131 |
| `_tmp/partial-6-fix/probe.mjs` | `4af582be224ccd9d` | 58 |

**`index.ts` 只动尾行**：前 334 行字节 sha16 仍＝`dcb0112928ce084e`（＝`verify-partial-6.md` 记的既有基线），仅第 347 行类型导出行补 `Anchor`。

## 三、未决／如实记

- **未跑总闸**（172 项）：全量会重写他人产物，超出本单写域；本单只跑本单自检＋独立探针。
- **公共形态是破坏性变更**：`reads`／`writes` 由 `string[]` → `Anchor[]`，`STEP3_WRITEBACK` 为新导出，`noticedEvents` 第二参变可选。全 `app/src` 内 `update-order` 的引用仅 `core/world/index.ts` 的再导出（已核 grep：无其他消费者），但**跨单消费者是否还有未知调用点，本单未核**。
- **未改主表**：主表 L77 区间 `L631~L653` 漏 Step 5 所在 L654，属 `verify-partial-6` §二已登记的偏差，本单按批纪律不就地改主表，只登记。
- `_tmp/partial-6-fix/probe.mjs` 的资产逐字判据与自检 P2c 同口径（都读 `世界系统.md` 行文本），二者非完全独立的两套判据——独立性由「不 import 被验脚本、自写断言」提供，不宣称更强。
