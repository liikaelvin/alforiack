/**
 * core/main-trigger-options.ts —— `triggers` 的**装配键集**：选项面、必填键清单（由类型断言钉死）、
 * 缺键／多键读数与「少传即红」的断言。
 */
import type { DiaryTriggerOptions } from './diary/trigger.js';
import type { CatchUpValues, DriftStep, LifecycleParams, ShockJudge } from './hibernate.js';
import type { SelfActConfig, IntentSnapshot, IntentTopic } from './self-act.js';
import type { ProactiveAxes, RateMemory } from './proactive-rate.js';
import type { DialogueCompose } from './main-dialogue-module.js';
import type { JobRunner, JobRunnerKey } from './main-job-types.js';
import type { TriggerModuleSpec } from './main-trigger-types.js';
import { SUPPORT_TRIGGER_WIRING_KEYS } from './support-catalog.js';

export interface TriggerWiringOptions {
  /** `lifecycle`（T2）：缺省**挂**（它只写自己片区、永不 emits）。 */
  readonly lifecycle?: boolean;
  /** `hibernate`（T6）：缺省**挂**；两个注入缝（漂移步／冲击判据）原样转发，没给就按 T6 的口径记 `undetermined`。 */
  readonly hibernate?: false | {
    readonly params?: LifecycleParams;
    readonly values?: CatchUpValues;
    readonly driftStep?: DriftStep;
    readonly shockJudge?: ShockJudge;
    readonly shockValues?: Readonly<Record<string, unknown>>;
    /**
     * `R2`：世界消息进对话链时**宿主给的绝对截止时刻**（epoch 秒；同 `user.said` 的 `deadlineEpochSeconds`）。
     * 不给 ⇒ 那一条 emit 不带这个键 ⇒ 对话链按「缺截止时刻」如实报错（本层不自造预算）。
     */
    readonly replyDeadlineEpochSeconds?: number;
  };
  /**
   * `R2`：**世界消息的对话模块**（登记归本层＝产品装配；出话体由入口注入，本层不产话）。
   * - `{compose}` ⇒ 登记模块 `dialogue`（`on:['world.said']`）：世界消息经 `dialogueRequestOf` 归一
   *   （与 `user.said` 逐字段同形），交给**同一个** `compose` 产出回应文本并写进片区 `dialogue`；
   * - `false` ⇒ 明确不登记（此时接线报告的 `worldReply.dialogueListeners` 为空，**如实报出**，不假装有人接）；
   * - **不给 ⇒ 建库时抛**（产品装配缺世界对话模块即是缺陷，不静默半接线）。
   */
  readonly dialogue?: false | { readonly compose: DialogueCompose };
  /**
   * `self-act`（T5）：**不给就不挂**（它要的 `config`／断面／话题都是调用方口径；
   * 其中 `topicRepeatWindowMinutes` 数据件里还没有 ⇒ 本层不自定）。
   */
  readonly selfAct?: false | {
    readonly config: SelfActConfig;
    readonly snapshot: () => IntentSnapshot;
    readonly topics: () => readonly IntentTopic[];
    /**
     * 〔B-33〕**时间腿**的输入（记忆面）。给了 ⇒ `decideIntent` 真算 `timeLeg`；
     * 不给 ⇒ 时间腿恒 0（＝「没有记忆可淡」这句事实，不是把腿删掉）。`#70②`「两条腿：情绪腿 ＋ 时间腿」。
     */
    readonly memory?: () => readonly RateMemory[];
    /** 〔B-39〕四根人格轴（缺 ⇒ `decideIntent` 抛；本层不按 0.5 顶）。 */
    readonly axes: () => ProactiveAxes;
  };
  /** 入口自己的模块（例：`turn`，它已由 `createSignalBridge` 登记在裸 `main` 上；这里给同形状时会撞 id 检查）。 */
  readonly extra?: readonly TriggerModuleSpec[];
  /**
   * `F2`：**日记的触发＋登记**（`core/diary/trigger.ts`）。
   * - 缺省 ⇒ **挂**（`app.open` 上判欠账与空闲，无论写没写都往片区 `diary` 落一条 `kind=diary`）；
   * - `false` ⇒ 明确不挂（此时 `app.open` 上**没有任何日记登记**，要自己承担）；
   * - 注入项（日切口径／写入体／空闲门槛／已写日期来源）原样转发；**没给的就按判不出／写不了如实登记**，
   *   本层不造默认值、不代它补写。
   */
  readonly diary?: false | DiaryTriggerOptions;
  /** 作业执行体（`job → 执行`）；没给的那个作业记 `unrun`。 */
  readonly jobRunners?: Partial<Record<JobRunnerKey, JobRunner>>;
}

/**
 * ══════════════════════════════════════════════════════════════════════════════════════════════
 * `X2` · **装配键集断言**（`M2`：`createSignalBridge` 的 `triggers` 少传 4 类键，全程静默）
 *
 * ## 为什么要有这一条
 * `M2` 的病根不是某处写错，而是**「没传」和「明确关掉」长得一样**：接口里每个键都标 `?`，
 * 于是 `triggers: { dialogue }` 这种半接线既过类型检查、也不报错——`jobRunners` 缺 ⇒ 到期作业全 `unrun`、
 * `selfAct` 缺 ⇒ T5 不挂、`diary` 缺 `writeDiary` ⇒ 只登记不写、`hibernate` 缺 `driftStep`／`shockJudge`
 * ⇒ 补演/冲击恒 `undetermined`，四条后果都只在深层的 notes／receipts 里露一点。
 *
 * ## 口径（三条，写死在这里，不按调用方口味调）
 * 1. **唯一来源＝上面的接口**：清单 `TRIGGER_WIRING_KEYS` 与 `keyof TriggerWiringOptions` 用**类型断言**
 *    钉死（`_TRIGGER_WIRING_KEYS_EXHAUSTIVE`）——接口里增删一个键而不同步改清单 ⇒ `tsc` 直接红。
 *    清单不是本层凭印象手写的第二份真相。
 * 2. **判的是「有没有交代」，不是「值好不好」**：键不存在、或值是 `undefined` ⇒ 记**没交代**；
 *    显式给 `false` ⇒ **算交代**（接口里 `false` 的语义本来就是「明确关掉」）。本层不替调用方补值、不造默认实现。
 * 3. **多传可、少传红**：不在清单里的键**不判红**（只作为 `unlistedTriggerKeys` 报出来，防拼错）；
 *    清单里的键少一个即红——`assertTriggerWiringKeys` 抛错并点名缺哪几个。
 *
 * ## 何时抛
 * `assertTriggerWiringKeys` 由调用方显式调用；`createWiredMain` 只在 `strictTriggers === true` 时当场抛。
 * **产品装配已开严格模式**：`adapters/ui-api-wired.ts:createSignalBridge` 把七个键逐条交代齐（没有实现体的
 * 显式给 `false`／`{}`），并传 `strictTriggers: true` ⇒ 产品三条生命周期路由建库时缺一个键就**当场抛**。
 * `strictTriggers` 的缺省仍是 `false`：本层不替调用方补值，也不替调用方定「该不该挂」；缺省路径只**如实报**
 * （`wiring().missingTriggerKeys`，随 `/tick`（外部路由名，未改）／`/app/open`／`/app/close` 三条路由的 `wiring` 块回交）。
 * ══════════════════════════════════════════════════════════════════════════════════════════════
 */

/** `triggers` 的必填键清单（**顺序即报告顺序**；内容由类型断言与接口钉死，见上）。
 *  〔H110〕**值改由支持库目录给**（`core/support-catalog.ts` 的 `SUPPORT_TRIGGER_WIRING_KEYS`，逐字同值且同序）；
 *  `type TriggerWiringKey` 与下面的 `_TRIGGER_WIRING_KEYS_EXHAUSTIVE` 类型断言一字未动。 */
export const TRIGGER_WIRING_KEYS: typeof SUPPORT_TRIGGER_WIRING_KEYS = SUPPORT_TRIGGER_WIRING_KEYS;
export type TriggerWiringKey = (typeof TRIGGER_WIRING_KEYS)[number];

/** 接口有、清单漏（增键未同步）：非 `never` ⇒ 下面那行类型断言编译不过。 */
type TriggerWiringKeyMissingFromList = Exclude<keyof TriggerWiringOptions, TriggerWiringKey>;
/** 清单有、接口没有（删键未同步／拼错）：同上。 */
type TriggerWiringKeyNotInInterface = Exclude<TriggerWiringKey, keyof TriggerWiringOptions>;
const _TRIGGER_WIRING_KEYS_EXHAUSTIVE:
  [TriggerWiringKeyMissingFromList, TriggerWiringKeyNotInInterface] extends [never, never] ? true : never = true;

/** 这一套 `triggers` 里**没交代**的必填键（空数组＝齐全）。纯读，不改传入对象。 */
export function missingTriggerWiringKeys(provided: TriggerWiringOptions | undefined): readonly TriggerWiringKey[] {
  const object: TriggerWiringOptions = provided ?? {};
  const missing: TriggerWiringKey[] = [];
  for (const key of TRIGGER_WIRING_KEYS) {
    if (object[key] === undefined) missing.push(key);
  }
  return missing;
}

/** 这一套 `triggers` 里给了、但**不在接口里**的键（多传不判红，只报出来）。 */
export function unlistedTriggerWiringKeys(provided: TriggerWiringOptions | undefined): readonly string[] {
  const declared = new Set<string>(TRIGGER_WIRING_KEYS);
  return Object.keys(provided ?? {}).filter((key) => !declared.has(key));
}

/** **少传即红**：缺一个键就抛，点名缺哪几个、已给哪些、怎么算「明确关掉」。 */
export function assertTriggerWiringKeys(provided: TriggerWiringOptions | undefined, where = 'createWiredMain'): void {
  const missing = missingTriggerWiringKeys(provided);
  if (missing.length === 0) return;
  const given = Object.keys(provided ?? {});
  const gaveText = given.length === 0 ? '（空）' : given.join('／');
  throw new Error(
    `${where} 的 triggers 少传键：${missing.join('／')}（必填键集＝${TRIGGER_WIRING_KEYS.join('／')}，`
      + `来源＝接口 TriggerWiringOptions；已给＝${gaveText}；要明确关掉请给 false，不要不传）`,
  );
}
