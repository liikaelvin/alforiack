# 第 2 站 · `app/src/core/turn.ts` · 第 1 段（代码块）

- 站号：第 2 站（`app/src/core/turn.ts`，一次回合调了谁）；站序对齐 `team/CODE-WALK.md`。
- 本文件**只有第 1 段**：机械摘录 —— 逐字原文 ＋ `文件:起-止` ＋ 指纹。
- 第 2 段（干了什么）、第 3 段（对应理论）、第 4 段（一致性核验）由其他角色写，本文件不写、不解释、不评价。

## 摘录口径

- 行号＝源文件实际行号（1 起）；块内**逐字**，无截断、无改写、无重排。源文自带的 `…`（中文注释内）与 `...`（对象展开）照原样保留，**不是**省略。
- 共 20 块、覆盖 390 行（源文件 405 行；差额 15 行＝块间空行／文件末尾空行，未摘）；每块 ≤30 行。
- 块间空行属未摘录区（仅为切块方便），块内不含该空行。
- `sha256_16` ＝ 对该块**原文各行以 `\n` 连接（不含行尾换行符）**的 UTF-8 字节做 sha256，取前 16 位十六进制小写。
- 全文件 sha256 ＝ `a22563625582703e14674b2ac81844aab1c1149fb83ac1f351c9d1f7c03cbcd3`；总行数 ＝ 405。

## 索引

| 块 | 文件:起-止 | 行数 | sha256_16 |
|---|---|---|---|
| 1 | app/src/core/turn.ts:1-12 | 12 | `ca01fcddde49d751` |
| 2 | app/src/core/turn.ts:14-38 | 25 | `3e07c2a691ecc1e0` |
| 3 | app/src/core/turn.ts:40-63 | 24 | `913e901e8d02f33f` |
| 4 | app/src/core/turn.ts:65-71 | 7 | `2fd2d632b5b3c7c6` |
| 5 | app/src/core/turn.ts:73-88 | 16 | `37ca52410a140aec` |
| 6 | app/src/core/turn.ts:89-99 | 11 | `3c0627a7157dbaea` |
| 7 | app/src/core/turn.ts:101-127 | 27 | `c935afc92e135486` |
| 8 | app/src/core/turn.ts:129-154 | 26 | `1f3c22953f2e74af` |
| 9 | app/src/core/turn.ts:155-184 | 30 | `b506015bfce7f319` |
| 10 | app/src/core/turn.ts:185-198 | 14 | `107fd1f4b17e3bb3` |
| 11 | app/src/core/turn.ts:200-207 | 8 | `1347686dd778cdc0` |
| 12 | app/src/core/turn.ts:209-221 | 13 | `a340dad2cc3a9f44` |
| 13 | app/src/core/turn.ts:223-237 | 15 | `ba379fddfcfa3103` |
| 14 | app/src/core/turn.ts:239-256 | 18 | `1b2422ea89e45800` |
| 15 | app/src/core/turn.ts:257-271 | 15 | `2a103a6cf66dee6d` |
| 16 | app/src/core/turn.ts:273-296 | 24 | `76ce63eab210c607` |
| 17 | app/src/core/turn.ts:298-317 | 20 | `e73d34c8b08c05f1` |
| 18 | app/src/core/turn.ts:319-345 | 27 | `c258ef1e0d270aec` |
| 19 | app/src/core/turn.ts:347-374 | 28 | `d3bf6864a3e5c6e0` |
| 20 | app/src/core/turn.ts:375-404 | 30 | `824c619b8453c01c` |

### 块 1 · app/src/core/turn.ts:1-12（sha256_16=ca01fcddde49d751）

#### 1 代码块

```ts
/**
 * core/turn.ts —— **最小闭环编排**(核心侧)
 *
 * 一句话进来 → 注入 → 一次模型调用 → 一句话出去(`team/spec-stage1.md` §1)。
 *
 * 用到的端口:`Llm`(一次调用;异步;失败只有一种表示 = reject)与 `ClockSource`
 * (算截止时刻;core 定策略、适配器执行)—— 见 `team/spec-stage1.md` §3。
 * **不用**:定时端口(阶段 1 无按点任务)、存储端口(状态从文件读属宿主侧动作)。
 *
 * ★ 零真实定时器、零轮次计数:本文件的全部时间输入都来自 `ClockSource.now()` 与
 *   宿主给定的**绝对时刻**(`TurnInput.deadline`)。
 */
```

### 块 2 · app/src/core/turn.ts:14-38（sha256_16=3e07c2a691ecc1e0）

#### 1 代码块

```ts
import { computeWindowStats } from './numeric/window-stats.js';
import { evaluateWindowDrift, isHelplessnessPattern } from './numeric/window-drift.js';
import { assembleInjection } from './injection.js';
import { deriveExpressionProfile, emotionStrengthOf } from './expression-derivation.js';
import type { AddressThresholds, ExpressionDerivationResult } from './expression-derivation.js';
import { worldBriefOf } from './perception/world-brief.js';
import type { WorldBrief, WorldBriefInput } from './perception/world-brief.js';
import { affectionStep, detectImpact } from './numeric/affection-impact.js';
import { loadAffectionState } from './numeric/affection-state.js';
import type { AffectionStepResult, ImpactFinding } from './numeric/affection-impact.js';
import { forgettingOfLibrary, loadForgettingCurve } from './memory/forgetting-state.js';
import type { LibraryForgetting } from './memory/forgetting-state.js';
import type { ForgettingCurve } from './numeric/mem-approved.js';
import type { MemoryEntry } from '../types/memory.js';
import { DeltaT } from './time.js';
import { createSemanticFilterFromModel, type SemanticDimensionFilter, type WallCategory } from './protection/dimension-wall.js';
import { gateUserTurn } from './protection/refusal-turn-gate.js';
import { REFUSAL_CARRIER } from './protection/refusal-visibility.js';
import type { ClockSource } from '../ports/clock.js';
import type { Llm } from '../ports/llm.js';
import type { WindowConfig, WindowLevels, WindowSample, WindowStats } from '../types/emotion.js';
import type { ArchiveInput, Injection, StateInput } from '../types/injection.js';
import type { LlmRequest } from '../types/llm.js';
import type { Resolved } from '../types/numeric.js';
import type { Timestamp } from '../types/time.js';
```

### 块 3 · app/src/core/turn.ts:40-63（sha256_16=913e901e8d02f33f）

#### 1 代码块

```ts
/** 一轮的**窗口样本输入**(相位 G 的输入侧;时基＝轮,`感情更新机制` L291–292)。 */
export interface TurnWindowInput {
  /** 本轮的**情绪逐维取值**(十维;窗口统计只取其中八维)。 */
  readonly emotionValues: Readonly<Record<string, number>>;
  /** 已有的历史样本(旧的在前;本轮样本由本文件追加)。 */
  readonly history: readonly WindowSample[];
  /**
   * **本回合事件的真实时刻**(秒;由**事件入口**给,如 `openEvent().at.epochSeconds`)。
   *
   * 2026-10-16 所有者裁定「**所有时间严格与现实同步**」:本层**不是时间来源**
   * ⇒ 原写法「上一轮 `atEpochSeconds + 1`」是**凭空造时刻**(`team/spec-stage1.md` B1
   * 「不许把次数当时戳」),**已删**。
   * **无事件时刻** ⇒ 调用方**不传 `window`** ⇒ 整个窗口步不跑
   * (本文件 L72 既有口径「不给 ⇒ 不跑…**不留占位数值**」),本层**不造**替身时刻。
   */
  readonly atEpochSeconds: number;
  /** 窗口配置(四组判定线未载 ⇒ 传 `null` ⇒ 结果 `undetermined`,不补默认值)。 */
  readonly config: WindowConfig;
  /**
   * 映射表的**判定线**(`WindowLevels`;**入参,不是硬编码** —— spec-fix-mememo §3 末条)。
   * 传 `null` ⇒ 漂移评估与无助形状**判不了**(`undetermined`),**不补默认线**。
   */
  readonly levels: WindowLevels | null;
}
```

### 块 4 · app/src/core/turn.ts:65-71（sha256_16=2fd2d632b5b3c7c6）

#### 1 代码块

```ts
/** 相位 G 的**窗口产出**(只留可观测的读数,不留历史)。 */
export interface TurnWindowResult {
  readonly samples: readonly WindowSample[];
  readonly stats: Resolved<WindowStats>;
  readonly effects: Resolved<readonly { readonly target: string; readonly direction: 1 | -1 }[]>;
  readonly helplessness: Resolved<boolean>;
}
```

### 块 5 · app/src/core/turn.ts:73-88（sha256_16=37ca52410a140aec）

#### 1 代码块

```ts
/**
 * **管道 7 的上游情绪输入**（可选；`team/PIPE-CHECK.md` §二 第 7 行「冲击检测 → 感情六维 → 上限/巩固」）。
 * ⚠️ **本字段是调用方测试输入，不是产品真值**：产品侧的**上游情绪**（管道 5 评价 → 6 情绪）尚未接进
 * `runTurn`（`app/reports/turn-gap.md` 判 5／6 段「断」）⇒ 本轮情绪与静息值只能由**调用方给**；
 * 本件**不造**情绪来源。乙案（重排主链）接上 5／6 段后，本字段应改吃情绪段的出口。
 * 给了 ⇒ 轮内跑 `detectImpact`（冲击检测）→ `affectionStep`（六维一步），读数落 `TurnResult.affection`；
 * 不给 ⇒ 不跑（`undefined`），与改前逐字相同。
 */
export interface TurnAffectionInput {
  /** 本轮情绪十维取值（**调用方测试输入**；`emo_*` 十维，冲击＝取其中最大维）。 */
  readonly emotion: Readonly<Record<string, number>>;
  /** 情绪静息值（**调用方给**；仅用于在 S4 表里定类，本件不自选默认类）。 */
  readonly resting: Readonly<Record<string, number>>;
  /** 数据件路径覆盖（测试夹具用）；缺 ⇒ 读 `app/data/*`（cwd 须为工作区根）。 */
  readonly paths?: { readonly s4?: string; readonly approved?: string };
}
```

### 块 6 · app/src/core/turn.ts:89-99（sha256_16=3c0627a7157dbaea）

#### 1 代码块

```ts
/** 管道 7 的**感情读数**（六维一步前后 ＋ 冲击 ＋ 巩固交接量）。 */
export interface TurnAffectionResult {
  readonly classId: string;
  readonly current: Readonly<Record<string, number>>;
  readonly after: Readonly<Record<string, number>>;
  readonly changed: AffectionStepResult['changed'];
  readonly impact: ImpactFinding;
  readonly deltas: Readonly<Record<string, number>>;
  readonly consolidation: AffectionStepResult['consolidation'];
  readonly gaps: readonly string[];
}
```

### 块 7 · app/src/core/turn.ts:101-127（sha256_16=c935afc92e135486）

#### 1 代码块

```ts
/**
 * **管道 11 的派生入参**（可选；`team/PIPE-CHECK.md` §二 第 11 行「情绪＋感情＋派生量＋感知 → 六维」）。
 *
 * 给了（或 `state.emotion` 非空）⇒ 五标量与称呼由 `deriveExpressionProfile`
 * （`core/expression-derivation.ts`；公式不重写，等分权重＝团队构造·可调）从**上游取值**算，
 * 再交给 `assembleInjection` 渲染；读数落 `TurnResult.expression`。
 * **不给且 `state.emotion` 为空** ⇒ 仍渲染落盘六维（与改前逐字相同）。
 * ⚠️ **产品侧的上游来源仍缺**：情绪十维／派生量（净值·矛盾度·唤醒）／感情六维在 `readStateFile`
 *   那边只有 `expression`＋`emotion`（见 `app/reports/state` 夹具）⇒ 本轮先吃**调用方测试输入**，
 *   派生项的缺值逐条进 `gaps`（**不按 0 顶**）。
 */
export interface TurnExpressionInput {
  /** 上游取值（键名逐字：情绪十维／派生量 `emo_valence|emo_ambivalence|emo_arousal`／感情六维／`exp_self_disclosure`）。 */
  readonly upstream: Readonly<Record<string, number>>;
  /** `w_{D,k}`（幅度）；`null`／省略 ⇒ 等分权重 `1/|驱动集|`（团队构造·可调，非批准值）。 */
  readonly weights?: Readonly<Record<string, Readonly<Record<string, number>>>> | null;
  /** `appr_importance`（评价 → 动作密度；管道 5 未接 ⇒ 由调用方给）。 */
  readonly apprImportance?: number;
  /** 感知层落点 E 是否命中（雪／凌晨／深夜；偏移幅度未载 ⇒ 只给 0/1）。 */
  readonly perceptionLandingE?: boolean;
  /** 称呼三阈值（`I` 类人格参数）；省略 ⇒ 三路**判不了** ⇒ 称呼沿用基线（本层不发明阈值）。 */
  readonly addressThresholds?: AddressThresholds;
  /** 情绪强度（`exp_address_thr_emo` 的刻度）；省略 ⇒ `emotionStrengthOf(upstream)`（十维最大值）。 */
  readonly emotionStrength?: number;
  /** 熔断标志（`safe_breaker`；读表第六类）。真 ⇒ 六维＝基线（覆盖，短路上面的合成式）。 */
  readonly fuse?: boolean;
}
```

### 块 8 · app/src/core/turn.ts:129-154（sha256_16=1f3c22953f2e74af）

#### 1 代码块

```ts
/** 一次闭环的输入(两份输入 + 一句话 + 约束 + 宿主给的截止时刻)。 */
export interface TurnInput {
  /** 档案(人设) —— 第一份输入。 */
  readonly archive: ArchiveInput;
  /** 状态 —— 第二份输入(只变这一块,即可让注入不同)。 */
  readonly state: StateInput;
  /** 进来说的那一句话。 */
  readonly sentence: string;
  /** 约束(如「只输出台词」)。spec §2:三次实验用**同一约束**。 */
  readonly constraint: string;
  /**
   * **截止时刻(绝对时刻,由宿主给定)。**
   *
   * 为什么不收「秒数」:超时秒数**文档未载** ⇒ **不发明默认值**
   * (`team/spec-stage1.md` §5 第 1 条);而核心侧的一贯口径是
   * 「策略以**数据形式(绝对时刻)**下传」(`team/spec-stage0.md` §5 模型端口行)。
   * ⇒ 宿主给绝对时刻,core 由**两个时刻相减**得出预算(时间契约 B2 的唯一路径)。
   */
  readonly deadline: Timestamp;
  /**
   * **本轮的窗口样本**(可选)。给了 ⇒ `runTurn` 在收尾跑一次**相位 G 的窗口步**
   * (`computeWindowStats` ＋ `evaluateWindowDrift` ＋ `isHelplessnessPattern`),
   * 读数落在 `TurnResult.window`。
   * 不给 ⇒ 不跑(窗口结果 `undefined`),**不留占位数值**。
   */
  readonly window?: TurnWindowInput;
```

### 块 9 · app/src/core/turn.ts:155-184（sha256_16=b506015bfce7f319）

#### 1 代码块

```ts
  /**
   * **世界(环境)输入**(可选;管道 12)。给了 ⇒ 由**感知层**的门
   * (`./perception/world-brief.js`:两维＋种子＋事件时刻＋天气权重)算出世界状态,
   * 并以 `world` 断面进注入(`TurnResult.world` 留读数)。
   * 不给 ⇒ 不算、注入里无该断面(与改前逐字相同)。
   * ⚠️ 天气权重**由调用方给**(`climate` 七维数值未载,本层不设默认权重)。
   */
  readonly world?: WorldBriefInput;
  /**
   * **感情一步的上游情绪**（可选；管道 7）。⚠️ 见 `TurnAffectionInput`：**调用方测试输入**，
   * 产品侧无情绪来源（管道 5／6 未接）⇒ 本层只吃调用方给值、不造来源。
   * 不给 ⇒ 感情步不跑（`TurnResult.affection` 为 `undefined`）。
   */
  readonly affection?: TurnAffectionInput;
  /**
   * **记忆库快照**(可选;**管道 10 遗忘**;`team/PIPE-CHECK.md` §二 第 10 行「真实 Δt → 遗忘度上升 → 模糊态」)。
   * 给了 ⇒ 轮首按**真实 Δt**(条目 `createdAtEpochSeconds` → 本轮 `clock.now()`)逐条算遗忘度
   * (`memory/forgetting-state.ts` 的 `forgettingOfLibrary`;曲线取批准文件 `mem.forgetting_curve`)。
   * 读数只落 `TurnResult.forgetting`:**不改注入、不删条目**(注入无记忆断面位)。
   * 不给 ⇒ 不算(`TurnResult.forgetting` 为 `undefined`),与改前逐字相同。
   * ⚠️ 模糊阈值**由调用方给**(资产 L321 只写「(如 70)」＝举例,见 `memory/oblivion.ts`);
   *   缺 ⇒ 模糊判定 `undetermined` 原样上抛,**本层不补默认值**。
   */
  readonly forgetting?: {
    readonly library: readonly MemoryEntry[];
    /** 模糊阈值(缺 ⇒ 不判模糊,只给遗忘度数)。 */
    readonly threshold?: number;
    /** 曲线三参覆盖(测试/夹具用);缺 ⇒ 读批准文件。 */
    readonly curve?: ForgettingCurve;
  };
```

### 块 10 · app/src/core/turn.ts:185-198（sha256_16=107fd1f4b17e3bb3）

#### 1 代码块

```ts
  /**
   * **表达六维的派生入参**（可选；管道 11）。见 `TurnExpressionInput`：
   * 不给且 `state.emotion` 为空 ⇒ 注入仍渲染落盘六维（与改前逐字相同）。
   */
  readonly expression?: TurnExpressionInput;
  /**
   * **这条一句话的越界判定入口**（管道 15；`世界系统.md` L656「**用户连接角色世界的唯一通道**」）——
   * 每一句用户输入都先过次元壁（`crossDimensionWall`），过了才跑这一轮。
   * 省略 ⇒ 类别按「其它」、不带口令（＝普通一句话，仍要过壁）。
   * `passphrase`（口令／暗号）**一出现即被拒**：边界不是装饰（`档案编译规范` L221）。
   * ⚠️ 本字段**不是开关**：给不给，都要过壁；它只声明类别与口令。
   */
  readonly wall?: { readonly category?: WallCategory; readonly passphrase?: string };
}
```

### 块 11 · app/src/core/turn.ts:200-207（sha256_16=1347686dd778cdc0）

#### 1 代码块

```ts
/** 把本轮的十维取值折成**一个窗口样本**(轮号＝历史里下一轮;时基＝轮)。 */
function collectWindowSamples(input: TurnWindowInput): readonly WindowSample[] {
  const last = input.history[input.history.length - 1];
  const nextRound = last === undefined ? 1 : last.roundIndex + 1;
  // 时刻**由事件入口给**(2026-10-16 裁定):`nextRound` 是**轮序号**(用户回合＝事件,不是时间),
  // 而 `atEpochSeconds` 必须是**真实时刻** ⇒ 原 `last.atEpochSeconds + 1` 已删(凭空造时刻)。
  return [...input.history, { roundIndex: nextRound, atEpochSeconds: input.atEpochSeconds, values: input.emotionValues }];
}
```

### 块 12 · app/src/core/turn.ts:209-221（sha256_16=a340dad2cc3a9f44）

#### 1 代码块

```ts
/** 闭环依赖的两个端口(由宿主注入;core 只认接口,不认实现)。 */
export interface TurnDeps {
  /** 模型端口(阶段 1 由桩实现)。 */
  readonly llm: Llm;
  /** 时钟端口(阶段 1 由固定时钟实现;不读真实时间)。 */
  readonly clock: ClockSource;
  /**
   * **次元壁的语义判据**（「这是个什么行为」这个参数；`T-191`：壁**含模型调用**，模型只给参数）。
   * 省略 ⇒ 用**本轮的 `llm`** 现建一份（`createSemanticFilterFromModel`，即产品自己的模型端口）；
   * **没有"跳过判定"的分支**：判定失败／输出不成类 ⇒ `未载` ⇒ 壁拒（fail-closed）。
   */
  readonly semantic?: SemanticDimensionFilter;
}
```

### 块 13 · app/src/core/turn.ts:223-237（sha256_16=ba379fddfcfa3103）

#### 1 代码块

```ts
/**
 * **管道 15 的处置读数**（越界被拦）：① 用户可见那句＝资产原句（`世界系统.md` L841「就这一句」）；
 * ② 角色侧只有一线信号（`REFUSAL_SIGNAL_TEXT`）＋ 载体名（`percept_denied`，L845）；
 * **`reason`／`code`／`payload` 一律不在这里**（L842／L843「不含」；`spec-refusal-visibility` §7 L52「细节不回显」）。
 */
export interface TurnRefusal {
  /** ① 用户可见提示（＝`REFUSAL_ONE_SENTENCE`）。 */
  readonly userText: string;
  /** ② 角色侧一线信号（只报「有件事被拒」，不含内容）。 */
  readonly signal: string;
  /** ② 信号的载体名（`percept_denied`）。 */
  readonly carrier: string;
  /** ② 的资产原句（就这一句）。 */
  readonly oneSentence: string;
}
```

### 块 14 · app/src/core/turn.ts:239-256（sha256_16=1b2422ea89e45800）

#### 1 代码块

```ts
/** 一次闭环的结果(把注入、请求、回答都留在外面,便于判定 A/B/D 取证)。 */
export interface TurnResult {
  /** 起始时刻(来自时钟端口)。 */
  readonly startedAt: Timestamp;
  /** 截止时刻(宿主给定,原样下传给模型端口)。 */
  readonly deadline: Timestamp;
  /** 预算 = 截止时刻 − 起始时刻(**由两时刻相减得出**)。 */
  readonly budget: DeltaT;
  /** 送给模型的注入内容。 */
  readonly injection: Injection;
  /** 实际下传给模型端口的请求。 */
  readonly request: LlmRequest;
  /** 模型侧的回答(阶段 1 来自桩)。**被拒时模型一次都没调**，此处放**用户可见那句**（同一处出口，下游照旧取这个字段）。 */
  readonly response: string;
  /** **管道 15 的处置**：放行 ⇒ `null`；被拒 ⇒ 两条都在场（用户可见那句 ＋ 角色侧信号，**无细节**）。 */
  readonly refusal: TurnRefusal | null;
  /** 相位 G 的**情绪窗口读数**(未给窗口输入 ⇒ `undefined`,不造占位)。 */
  readonly window: TurnWindowResult | undefined;
```

### 块 15 · app/src/core/turn.ts:257-271（sha256_16=2a103a6cf66dee6d）

#### 1 代码块

```ts
  /** **世界(环境)状态**(管道 12;未给 `input.world` ⇒ `undefined`,注入里也无该断面)。 */
  readonly world: WorldBrief | undefined;
  /** **遗忘读数**(管道 10;未给 `input.forgetting` ⇒ `undefined`,不造占位)。 */
  readonly forgetting: LibraryForgetting | undefined;
  /**
   * **感情一步读数**（管道 7；未给 `input.affection` ⇒ `undefined`，不造占位）。
   * 被拒的轮次也为 `undefined`：那句话没到她这里 ⇒ 感情不推进。
   */
  readonly affection: TurnAffectionResult | undefined;
  /**
   * **表达六维的派生读数**（管道 11；无上游 ⇒ `undefined`，注入仍渲染落盘六维）。
   * `profile` 就是**实际进注入**的那六维；`gaps` 原样上抛（缺依据项不按 0 顶）。
   */
  readonly expression: ExpressionDerivationResult | undefined;
}
```

### 块 16 · app/src/core/turn.ts:273-296（sha256_16=76ce63eab210c607）

#### 1 代码块

```ts
/** 一轮里**真跑**的那一步（模型调用 ＋ 可选相位 G 窗口步）。被拒时它**一次都不跑**。 */
async function modelStep(deps: TurnDeps, input: TurnInput, request: LlmRequest): Promise<{ response: string; window: TurnWindowResult | undefined }> {
  const response = await deps.llm.complete(request);

  // 相位 G 的**情绪窗口步**(可选):五量 ＋ 映射表 ＋ 无助形状;判定线未载 ⇒ 如实 `undetermined`。
  let window: TurnWindowResult | undefined;
  if (input.window !== undefined) {
    const samples = collectWindowSamples(input.window);
    const stats = computeWindowStats(samples, input.window.config);
    const levels = input.window.levels;
    const missingLevels: { readonly status: 'undetermined'; readonly reason: string } = {
      status: 'undetermined',
      reason: '判定线(WindowLevels)未由调用方给出 ⇒ 不补默认线(spec-fix-mememo §3)',
    };
    const usable = stats.status === 'resolved' && levels !== null;
    window = {
      samples,
      stats,
      effects: usable ? evaluateWindowDrift(stats.value, levels) : missingLevels,
      helplessness: usable ? isHelplessnessPattern(stats.value, levels) : missingLevels,
    };
  }
  return { response, window };
}
```

### 块 17 · app/src/core/turn.ts:298-317（sha256_16=e73d34c8b08c05f1）

#### 1 代码块

```ts
/** 感情一步（管道 7）：冲击检测 → 六维一步。初值／基线／区间与 θ／C／r／β／k 由
 *  `loadAffectionState` 按数据件（S4＋已批标量）取；类由调用方给的静息值定；**缺项真抛**（不按 0 顶）。 */
function affectionStepOf(input: TurnAffectionInput): TurnAffectionResult {
  const state = loadAffectionState(input.resting, input.paths ?? {});
  const impact = detectImpact({
    emotion: input.emotion, theta: state.theta, capC: state.capC,
    anxiety: state.current['aff_attach_anx'] as number, avoidance: state.current['aff_attach_avo'] as number,
    shift: null, rise: null, steps: null, // #37／#38 调制形状与 #39 幅度表未载 ⇒ 不调制、不换算档数
  });
  if (impact.status !== 'resolved') throw new Error(`冲击检测未定:${impact.reason}(不按 0 顶)`);
  const step = affectionStep({
    current: state.current, base: state.base, bounds: state.bounds, regressionRate: state.regressionRate,
    beta: state.beta, gain: state.gain, impact: impact.value, push: null,
  });
  if (step.status !== 'resolved') throw new Error(`感情六维一步未定:${step.reason}(不按 0 顶)`);
  return {
    classId: state.classId, current: state.current, after: step.value.after, changed: step.value.changed,
    impact: impact.value, deltas: step.value.impact?.deltas ?? {}, consolidation: step.value.consolidation, gaps: step.value.gaps,
  };
}
```

### 块 18 · app/src/core/turn.ts:319-345（sha256_16=c258ef1e0d270aec）

#### 1 代码块

```ts
/**
 * 管道 11：**上游取值 → 六维**（`core/expression-derivation.ts`，合成式不重写）。
 *
 * 上游 ＝ `state.emotion`（状态文件自带的那份；情绪十维／派生量）**被** `input.expression.upstream`
 * **覆盖叠加**（显式入参优先）。**上游为空 ⇒ `undefined`** ⇒ 调用方仍用落盘六维（改前逐字相同）。
 * 熔断（`fuse` 真）⇒ 六维＝**基线**（`spec-expression-derivation` §3「覆盖，短路合成式」），不跑派生。
 */
function expressionOf(input: TurnInput): ExpressionDerivationResult | undefined {
  const upstream = { ...(input.state.emotion ?? {}), ...(input.expression?.upstream ?? {}) };
  if (Object.keys(upstream).length === 0) return undefined;
  if (input.expression?.fuse === true) {
    return {
      profile: input.state.expression,
      addressRoute: { hit: 3, reason: '熔断标志为真 ⇒ 六维＝基线（覆盖，不跑合成式）' },
      gaps: ['熔断期间六维＝基线（理论总纲 L631）⇒ 上游取值不参与合成'],
    };
  }
  return deriveExpressionProfile({
    baseline: input.state.expression,
    weights: input.expression?.weights ?? null,
    upstream,
    apprImportance: input.expression?.apprImportance,
    perceptionLandingE: input.expression?.perceptionLandingE,
    addressThresholds: input.expression?.addressThresholds,
    emotionStrength: input.expression?.emotionStrength ?? emotionStrengthOf(upstream),
  });
}
```

### 块 19 · app/src/core/turn.ts:347-374（sha256_16=d3bf6864a3e5c6e0）

#### 1 代码块

```ts
/** 跑一次完整闭环。**先过次元壁，再跑这一轮**（管道 15）。 */
export async function runTurn(deps: TurnDeps, input: TurnInput): Promise<TurnResult> {
  const startedAt = deps.clock.now();
  const budget = DeltaT.between(startedAt, input.deadline);

  // 管道 12:世界状态只经**感知层的那一条门**取(本层不 import `core/world/**`);
  // 不给 `world` ⇒ 不算、注入里无该断面(与改前逐字相同)。
  const world = input.world === undefined ? undefined : worldBriefOf(input.world);
  // 管道 10:真实 Δt → 遗忘度(时刻取时钟端口,不另造时刻);读数只落 `TurnResult.forgetting`。
  const forgetting =
    input.forgetting === undefined
      ? undefined
      : forgettingOfLibrary(
          input.forgetting.library,
          startedAt.epochSeconds,
          input.forgetting.curve ?? loadForgettingCurve(),
          input.forgetting.threshold,
        );
  // 管道 11:五标量＋称呼由**上游取值**派生(不给上游 ⇒ 仍渲染落盘六维,逐字不变)。
  const expression = expressionOf(input);
  const injectedState = expression === undefined ? input.state : { ...input.state, expression: expression.profile };
  const injection = assembleInjection(input.archive, injectedState, input.constraint, world?.section);

  const request: LlmRequest = {
    system: injection.text,
    messages: [{ role: 'user', content: input.sentence }],
    deadline: input.deadline,
  };
```

### 块 20 · app/src/core/turn.ts:375-404（sha256_16=824c619b8453c01c）

#### 1 代码块

```ts

  // ── **管道 15**：世界↔角色**唯一通道**（`世界系统.md` L656）。语义那一问走模型（`T-191`），
  //     拦不拦由规则定；**被拒 ⇒ `modelStep` 一次都不跑**（不是"跑完再改口"）。
  const gated = await gateUserTurn(
    {
      category: input.wall?.category ?? '其它',
      payload: input.sentence,
      atEpochSeconds: input.deadline.epochSeconds,
      ...(input.wall?.passphrase === undefined ? {} : { passphrase: input.wall.passphrase }),
    },
    { semantic: deps.semantic ?? createSemanticFilterFromModel(deps.llm, input.deadline.epochSeconds) },
    () => modelStep(deps, input, request),
  );

  // 管道 7:感情一步(**上游情绪＝调用方测试输入**,产品侧无来源;被拒的句子不推进感情)。
  const affection = gated.turn === null || input.affection === undefined ? undefined : affectionStepOf(input.affection);
  const base = { startedAt, deadline: input.deadline, budget, injection, request, world, forgetting, affection, expression };
  if (gated.turn === null) {
    // 被拒：模型一次都没调；`response`＝**用户可见那句**（下游照旧取这一字段）＋ 角色面只有信号。
    const face = gated.face;
    const refusal: TurnRefusal = {
      userText: gated.userText,
      signal: face === null ? '' : face.signal,
      carrier: REFUSAL_CARRIER,
      oneSentence: face === null ? '' : face.oneSentence,
    };
    return { ...base, response: gated.userText, window: undefined, refusal };
  }
  return { ...base, ...gated.turn, refusal: null };
}
```

