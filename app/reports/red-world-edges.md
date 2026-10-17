# red-world-edges —— 红①（INV-034／035 单读边）实况与处置

单：`red-edges`（run `run-mvc2xmr4-lrlg`）｜写域：`app/src/cli/world.ts`、`app/src/core/world/**`、本件、`_tmp/red-edges/**`
状态：**未清（不是完成）** —— 违反边只有 1 条，但**落点不在写域内**，且与既有判据 `check-batch-safety` 的 BS-1 **硬相冲**。
本件只报事实与可复算读数；不写「无影响／等价」这类自证。改动一字未落 `app/src/**`（理由见 §4）。

---

## 1 · 判据原文与现盘读数（单跑，非总闸）

```
$ n app/selfcheck/check-invariants-world.mjs
FAIL  [INV-034／035] 读取边只有一条：只有感知层读世界（除托管侧 cli／adapters 外无人 import `core/world`）
  —  世界被消费于=["cli/world.ts -> core/world/index.js","core/perception/perceive.ts -> core/world/world.js","core/protection/safety-layer-speaks.ts -> core/world/miss-world18.js"];
     非感知层／非托管侧=["core/protection/safety-layer-speaks.ts -> core/world/miss-world18.js"];世界→角色=[]
[check-invariants-world] 判据：9/10 通过；failed=1
EXIT=1
```

判据算式（`check-invariants-world.mjs` L34-37／L45，**本单未改该件**，sha256 `ac4f112a…`）：取依赖图全部边，`target` 分类＝`world` 且 `from` 分类≠`world` ⇒ 记一条「世界被消费」；
再滤掉 `core/perception/**` 与 `adapters|cli/**` 两个前缀（托管侧），余者即违例。

## 2 · 全部读边清单（3 条，逐条定性）

| # | 边（from -> target） | from 分类 | 判据裁决 | 依据 |
|---|---|---|---|---|
| 1 | `cli/world.ts -> core/world/index.js` | `host`（`cli/`） | **豁免** | 判据原文「除托管侧 cli／adapters 外」⇒ 不必改。**简报里「含 cli/world.ts 等要改」这一句与判据文本不符**，此处只登记，不按简报改（改了反而多余） |
| 2 | `core/perception/perceive.ts -> core/world/world.js` | `perception` | **合法**（这正是「唯一那条读边」） | 判据要求 `consumers.some(起点 core/perception/)` |
| 3 | `core/protection/safety-layer-speaks.ts -> core/world/miss-world18.js` | `role` | **违例** | 唯一非感知／非托管侧读边 |

复算命令（自写仪器，只读、与判据同一个 `lib/import-graph.mjs`）：

```
$ n _tmp/red-edges/probe.mjs <abs>/app/src
consumers=["cli/world.ts -> core/world/index.js","core/perception/perceive.ts -> core/world/world.js","core/protection/safety-layer-speaks.ts -> core/world/miss-world18.js"]
stran=["core/protection/safety-layer-speaks.ts -> core/world/miss-world18.js"]
worldToRole=[]
INV-034/035 rule ok=false
```

## 3 · 改前 → 改后（唯一需要的实现改动，2 个 hunk，均**不在本单写域**）

**hunk 1 —— `app/src/core/protection/safety-layer-speaks.ts`（写域外；sha256 `dc3c88a1…`）**

改前（L19-23）：
```ts
import { SAFETY_LAYER_SILENT_UNLESS_FACED_RULE } from '../world/miss-world18.js';

/** **平时不出声**（L906）。⚠️ 权威登记位＝`core/world/miss-world18.ts`（`SAFETY_LAYER_SILENT_UNLESS_FACED_RULE`）；
 *  本件**只引用、不另写值**（一数据一登记）。 */
export const QUIET_RULE = SAFETY_LAYER_SILENT_UNLESS_FACED_RULE;
```
改后（删 import，值原位登记；**逐字未变**，仍与 `世界系统.md` L906 同串）：
```ts
/** **平时不出声**（L906 逐字）。权威登记位＝本件（`QUIET_RULE`）；
 *  `core/world/miss-world18.ts` 的同名登记为重复位（读边只许「感知层→世界」，故本件不再引用）。 */
export const QUIET_RULE = '平时只拦,不出声。';
```
- 为何**不破功能**（只陈述可核算的事实，不作「无影响」断言）：取值仍是同一逐字串 `平时只拦,不出声。`；`QUIET_RULE` 仍导出同名常量；该件其余导出（`SPEAKS_WHEN`／`NOT_A_CHARACTER`／`OPENING_OCCASIONS`／`OTHER_OPENING_OCCASIONS`／`SafetySpeaksVerdict`）一字不动。
- 影子树实测：`_tmp/red-edges/sim/src` 上照此改后
  - `tsc -p sim/tsconfig.build.json` ⇒ **TSC_EXIT=0**（0 行诊断）
  - 同一判据算式 ⇒ `stran=[]`、`INV-034/035 rule ok=true`
- world 侧**不需要**删同名导出：`check-miss-world18` 的 D1／D3 直接读 `core/world/miss-world18.ts`（`mw.SAFETY_LAYER_SILENT_UNLESS_FACED_RULE`），删了会连带打红红②的判据；且 world→world 的自引不构成读边。

**hunk 2 —— `app/selfcheck/check-batch-safety.mjs` 的 BS-1 `quietRef` 子句（写域外；sha256 `4d4bb754…`）**
现文要求三件事同时为真：`M1` 内有 `export const QUIET_RULE = SAFETY_LAYER_SILENT_UNLESS_FACED_RULE;`、`M1` 内有 `from '../world/miss-world18.js'`、world 件里该常量＝`平时只拦,不出声。`。
其中「`M1` 内必须有 `from '../world/miss-world18.js'`」**正是 INV-034／035 判为违例的那条边** ⇒ 两条判据不可同时为真。影子树实测（两组对照）：

```
A) 原 BS-1 × 补丁后 M1：FAIL BS-1 … 原话对行=false …            EXIT_A=1
B) 重锚 BS-1 × 补丁后 M1：[check-batch-safety] 判据:3/3 通过     EXIT_B=0
   负控制 A/B/C … 13 条仍全部「报出 FAIL(有效)」 ⇒ 强度未降
```
重锚建议（**仍是「逐字＋对行」，不放宽**）：把
`F[M1].includes('…= SAFETY_LAYER_SILENT_UNLESS_FACED_RULE;')` ＋ `F[M1].includes("from '../world/miss-world18.js'")`
换成 `readStr(M1,'QUIET_RULE') === '平时只拦,不出声。' && lineHas(世界系统.md, 906, '平时只拦,不出声。')`。
（此 hunk 属**判据订正**，按 RULES §1「实现方与核验方跑同一份」与「不许改判据变绿」，须由裁方落，我不落。）

## 4 · 为什么本单没有落改（写域边界，不是推诿）

- 违例边的**两端**：`from` ＝ `core/protection/**`（写域外）、`target` ＝ `core/world/**`（写域内）。
- 判据按 **specifier 的路径**分类，`target` 只要落在 `core/world/` 就判 world；**改动 `core/world/**` 的任何内容（改名／转发／删件）都不能消掉这条边**：删 `miss-world18.ts` 会让 `M1` 的 import 断链 ⇒ `tsc` 红；加转发只会新增 world→role 边（判据另有 `worldToRole` 必须为空）。
- 因此唯一落点＝`M1` 的 import 那一行，**在写域外**；且随之必须订正 BS-1（判据，须裁）。
- 按派单「do not modify files outside this list」与「越界前先问」，本单停在写域边界，把可复算的补丁与验证留在 `_tmp/red-edges/`。

## 5 · 复现物（`_tmp/red-edges/`）

| 件 | 作用 |
|---|---|
| `probe.mjs` | 复刻 INV-034／035 算式（同一 lib），跑任意 `src` 根 |
| `sim/src` | 影子树（照 §3 hunk 1 改过的 M1），`sim/tsconfig.build.json` 已 `tsc` **0** |
| `bs1-probe.mjs` | 只读复刻 BS-1 `quietRef` 子句，对现盘／影子树各求值：`true`／`false` |
| `sim/selfcheck/check-batch-safety.mjs` | 重锚后的 BS-1（影子验证用，**不是**对 `app/selfcheck` 的改动） |
| `a.log`／`b.log` | 上面 A／B 两组读数原文 |

## 6 · 未决（须裁方拍）

1. **写域**：是否把 `app/src/core/protection/safety-layer-speaks.ts`（2 hunk）纳入本单写域，或改派归属。
2. **判据**：BS-1 是否按 §3 hunk 2 重锚（订正理由＝「权威登记位从 world 移到 protection，读边归零」，非放宽）。
3. 简报里「cli/world.ts 也要改」与判据原文（托管侧豁免）不符 —— 只登记，未改。

## 7 · 指纹（sha256）

- `app/src/core/protection/safety-layer-speaks.ts` = `dc3c88a163586f2aabb00e7f3ae50954e7bf0f22d2a48e6561c5f17a5155d153`
- `app/src/core/world/miss-world18.ts` = `f64d6f1a2ea65f76ec2c1bb1e51301e547c4cf8e1c0dc9222a6c265fcce022b5`
- `app/selfcheck/check-invariants-world.mjs` = `ac4f112aba8d81aa65d0e95f50e7257b4122ad1fb0771d6a4642cb6f6ca9d279`
- `app/selfcheck/check-batch-safety.mjs` = `4d4bb7545fe867d7e18cc7f2c76d26e5d5dcebb6ac804f472d3334c838dbca19`
- `app/selfcheck/lib/import-graph.mjs` = `d781622259285210f9f2a04d1d9b759a4efb33d02465641e517db93f0b6ef92e`
- 本单对 `app/src/**`、`app/selfcheck/**` 的写操作：**0 处**（`app/reports/red-world-edges.md` 与 `_tmp/red-edges/**` 除外）。

读数时钟：`date` 实测 2026-10-17 15:3x｜Node = `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`
