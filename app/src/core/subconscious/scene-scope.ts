/**
 * core/subconscious/scene-scope.ts —— 〔H126·si〕分情景收进心云：情景标记与断开的**内部推导**（纯函数·零模型·不落盘）
 *
 * ## 〔H274·dp〕**已由时段取代（H274）**
 * 所有者裁定：「一天分成几个时段…连情景都不要了。」本件**不再参与事件切分链**：
 * `event-wire.ts:rebuildEventLayer` 已改为只吃 `Detail.t` 现算的时段键（`daypart.ts:daypartKeyOf`），
 * 切分器（`event-segmenter.ts`）的输入字段由 `sceneId` 改为 `daypartKey`。
 * 生产链上仍调用本件的只有 `ingest.ts`（把句子吸进 `Store.scenes`，服务睡眠／回忆等既有侧）；
 * **这是摘除点**：事件层不再 import 本件，情景 id 不再出现在事件表里。物理删文件不在本单（避免断依赖）。
 *
 * ## 口径出处（不新造）
 * - H126 派单（run-mw6268wn-fk7x，所有者裁定「切意群、分情景都是心云自己的事」）：
 *   写入不再要求调用方传 `scopes`；天光由 `t` 算、活动由 `text` 关键词粗判；
 *   跨日或相邻两条间隔 > 40 分钟 ⇒ 新情景；同一「活动＋天光」且未中断 ⇒ 同一情景。
 * - `PLAN-run-mw6268wn-k1ry.md`（架构审校，本 run 前置产出）：
 *   - D1：天光**复用** `core/world/daypart.ts` 的八段与 `DEFAULT_UTC_OFFSET_HOURS`，**不新造七段**；
 *   - D2：判定落本件（`ingest.ts` 已在 `check-code-health`「新超线」红单，不得更差）；
 *   - D5：内部现算的跨日与入参 `dayBoundariesCrossed` 是「或」的追加关系（两者都断，读数分别点名）。
 * - `t` 的单位＝**epoch 秒**（与 `dayboundary.ts` 文件头「绝对秒」同口径；产品态
 *   `app/runtime/subconscious/state.json` 实读 `t=1793440932`／`1793520068`）。
 *
 * ## 订正 H128（所有者裁定「分情景只按时间断」）：断开判据面收回「时间」〔旧文以本段为准〕
 * 依据＝`app/reports/h127-verify.md` 错 1／错 2：活动词表命中差异与天光整点边界把 5 分钟内的连续对话
 * 切成两朵云。活动／天光变化**不再开新云**，降为读数（`activityChanged`／`daypartChanged` 照算照回传、
 * `marks` 照写 `活动=`／`天光=`，只是**不参与判定**）。`SCENE_GAP_SECONDS`（40 分钟、严格大于）与
 * 「内部现算跨日」不动；`new-scene:scope-change` 保留在 `ingest.ts` 的联合类型里但**不再产生**。
 *
 * ## 断开判据面（先到先判；与 `ingest.ts` 文件头〔订正 H31〕〔订正 H83·dr〕〔订正 H128〕逐字兼容）
 * 无上一条 ⇒ 开新云；跨日（入参 `dayBoundariesCrossed > 0` **或** 内部现算）⇒ 开新云；
 * `sleptSince === true` ⇒ 开新云；`onlineResumed === true` ⇒ 开新云；
 * **〔H126·si 追加·仅内部推导路径（调用方没传 `scopes`）〕** 间隔 > `SCENE_GAP_SECONDS` ⇒ 开新云；
 * 都不成立 ⇒ 并入上一句所在的云。**断开的判据面只有时间（＋睡眠／在线翻转两条布尔事实）；
 * 活动/天光只进读数与 `marks`，不参与判定（〔订正 H128〕）。**
 * 调用方**传了 `scopes`** ⇒ 完全走旧路径（H126 追加的判据不参与；旧库／旧调用方逐字不变）。
 *
 * ## 团队构造·保底·待所有者裁（集中一处；PLAN §6，不写成「所有者裁定」）
 * 1. `SCENE_GAP_SECONDS`＝40×60：派单只给「> 40 分钟」，未给秒数口径与边界含否 ⇒ 取**严格大于**
 *    （2400 整＝同情景；PLAN §6-Q3）。若改 `≥` 只动 `gapOverLimit` 一个比较符，不改判据面。
 * 2. `ACTIVITY_KEYWORDS`：类别名（工作/吃饭/出门/休息/睡前/其他）逐字来自派单；**词表内容**是本件
 *    构造的保底表（PLAN §6-Q1），按表序命中即止、不猜、不调模型。
 * 3. 「活动或天光变化 ⇒ 断开」与 `ingest.ts` 文件头〔订正 H31〕「没有地点/活动变化」存在口径张力 ⇒
 *    〔H128·已裁〕所有者已裁：活动/天光**不参与断开**（见上「订正 H128」）；原 PLAN §6-Q1 选项 A 的
 *    保底实现随之失效，读数（`activityChanged`／`daypartChanged`）照留。
 *
 * ## 纪律
 * - 纯函数：不读时钟／环境／随机、不调模型、不落盘（仪器 `h126-scene-internal-check.mjs` 有结构断言）。
 * - 不静默：推导结论全部进 `SceneScopeReading` 读数回传（天光／活动／间隔秒／跨日／变化）；
 *   判据（`decideSceneOpen`）与读数分离，读数不参与判据。
 * - 天光／跨日的时区口径＝`world/daypart.ts` 的 `DEFAULT_UTC_OFFSET_HOURS`（`世界系统.md` L517「默认 UTC+8」），
 *   本件不自写时区、不自造整点边界。
 */

import { DEFAULT_UTC_OFFSET_HOURS, daypartOf, type DaypartName } from '../shared/daypart.js';
import type { SceneDecisionRule, SceneOpenKind } from './ingest.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底、不猜默认值）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

/* ───────── 团队构造·保底·待所有者裁（H126 派单第 2 条：常量集中一处） ───────── */

/**
 * 相邻两条的间隔断开阈值（秒；`t`＝epoch 秒）。派单「间隔 > 40 分钟 ⇒ 新情景」⇒ 40×60；
 * **严格大于**（2400 整＝同情景）。团队构造·保底·待所有者裁。
 */
export const SCENE_GAP_SECONDS = 40 * 60;

/** 活动类别的兜底落点（派单类别表「工作/吃饭/出门/休息/睡前」之外的全部落这里；不猜、不调模型）。 */
export const ACTIVITY_FALLBACK = '其他';

/** 一条活动规则：类别名＋关键词表（**词表内容＝团队构造·保底·待所有者裁**；类别名逐字来自 H126 派单）。 */
export interface ActivityRule {
  readonly activity: string;
  readonly keywords: readonly string[];
}

/** 活动关键词表（按表序**第一处命中**即定类，命中即止；全不命中 ⇒ `ACTIVITY_FALLBACK`）。 */
export const ACTIVITY_KEYWORDS: readonly ActivityRule[] = Object.freeze([
  Object.freeze({ activity: '工作', keywords: Object.freeze(['工作', '上班', '开会', '加班', '任务', '代码']) }),
  Object.freeze({ activity: '吃饭', keywords: Object.freeze(['吃饭', '早饭', '午饭', '晚饭', '早餐', '午餐', '晚餐', '外卖']) }),
  Object.freeze({ activity: '出门', keywords: Object.freeze(['出门', '上街', '购物', '买菜', '散步', '旅行']) }),
  Object.freeze({ activity: '休息', keywords: Object.freeze(['休息', '放松', '歇一歇', '躺着', '发呆']) }),
  Object.freeze({ activity: '睡前', keywords: Object.freeze(['睡前', '洗漱', '上床', '困了', '晚安']) }),
]);

/** 单位换算（不是阈值；与 `world/daypart.ts` 同款声明）。 */
const SECONDS_PER_HOUR = 3600;
const HOURS_PER_DAY = 24;

/** 活动粗判：表序第一处命中即定类；全不命中 ⇒ `ACTIVITY_FALLBACK`（不猜、不调模型）。 */
export function activityOf(text: string): string {
  if (typeof text !== 'string' || text.length === 0) {
    fail(`情景推导.text 须为非空串：${JSON.stringify(text)}`);
  }
  for (const rule of ACTIVITY_KEYWORDS) {
    if (rule.keywords.some((keyword) => text.includes(keyword))) return rule.activity;
  }
  return ACTIVITY_FALLBACK;
}

/** 本地日序（时区口径＝`world/daypart.ts` 的 `DEFAULT_UTC_OFFSET_HOURS`；用于「跨日」现算，不设阈值）。 */
function localDayIndex(epochSeconds: number): number {
  const shiftedHours = Math.floor(epochSeconds / SECONDS_PER_HOUR) + DEFAULT_UTC_OFFSET_HOURS;
  return Math.floor(shiftedHours / HOURS_PER_DAY);
}

/** 与上一条相关的输入（变化比较用；库里没有上一条 ⇒ `null`）。 */
export interface SceneScopePrevious {
  readonly text: string;
  readonly t: number;
}

/** 内部推导的读数（只读；判据在 `decideSceneOpen`，读数不参与判据）。 */
export interface SceneScopeReading {
  /** 内部推的情景标记（走既有 `marks`／`scopes` 通道；`名字=值` 与 `product-wire.ts:productScopesOf` 同形）。 */
  readonly marks: readonly string[];
  /** 天光（`world/daypart.ts` 八段，由 `t` 现算）。 */
  readonly daypart: DaypartName;
  /** 活动（关键词粗判；缺省 `ACTIVITY_FALLBACK`）。 */
  readonly activity: string;
  /** 与上一条的间隔秒（无上一条 ⇒ `null`）。 */
  readonly gapSeconds: number | null;
  /** 内部现算的跨日（无上一条 ⇒ `null`；与入参 `dayBoundariesCrossed` 是两个来源，读数分别点名）。 */
  readonly crossDay: boolean | null;
  /** 活动与上一条不同（无上一条 ⇒ `null`；〔H128〕**只作读数**，不参与断开）。 */
  readonly activityChanged: boolean | null;
  /** 天光与上一条不同（无上一条 ⇒ `null`；〔H128〕**只作读数**，不参与断开）。 */
  readonly daypartChanged: boolean | null;
  /** `gapSeconds > SCENE_GAP_SECONDS`（无上一条 ⇒ `false`：判据序里「无上一条」先断，轮不到间隔）。 */
  readonly gapOverLimit: boolean;
}

/** 内部推导（纯函数）：`(text, t, 上一条的 text/t)` → 标记＋读数。 */
export function inferSceneScope(text: string, t: number, previous: SceneScopePrevious | null): SceneScopeReading {
  if (typeof t !== 'number' || !Number.isFinite(t)) {
    fail(`情景推导.t 须为有限数（epoch 秒）：${JSON.stringify(t)}`);
  }
  const daypart = daypartOf(t);
  const activity = activityOf(text);
  const marks = Object.freeze([`活动=${activity}`, `天光=${daypart}`]);
  if (previous === null) {
    return Object.freeze({
      marks,
      daypart,
      activity,
      gapSeconds: null,
      crossDay: null,
      activityChanged: null,
      daypartChanged: null,
      gapOverLimit: false,
    });
  }
  if (typeof previous.t !== 'number' || !Number.isFinite(previous.t)) {
    fail(`情景推导.previous.t 须为有限数（epoch 秒）：${JSON.stringify(previous.t)}`);
  }
  const gapSeconds = t - previous.t;
  return Object.freeze({
    marks,
    daypart,
    activity,
    gapSeconds,
    crossDay: localDayIndex(t) !== localDayIndex(previous.t),
    activityChanged: activityOf(previous.text) !== activity,
    daypartChanged: daypartOf(previous.t) !== daypart,
    gapOverLimit: gapSeconds > SCENE_GAP_SECONDS,
  });
}

/** `scopes` 三态分流：传了 ⇒ 原样＋`sceneScope=null`（旧路径逐字不变）；没传 ⇒ 内部推（读数非空）。 */
export function resolveSceneScopes(
  given: readonly string[] | undefined,
  text: string,
  t: number,
  previous: SceneScopePrevious | null,
): { scopes: readonly string[]; sceneScope: SceneScopeReading | null } {
  if (given !== undefined) return { scopes: given, sceneScope: null };
  const sceneScope = inferSceneScope(text, t, previous);
  return { scopes: sceneScope.marks, sceneScope };
}

/** 归属判定的输入事实（既有三条判据事实＋内部推读数；`sceneScope === null` ＝ 调用方传了 `scopes`）。 */
export interface SceneOpenFacts {
  /** 库里是否已有上一句（＝候选云是否存在）。 */
  readonly hasPrevious: boolean;
  readonly dayBoundariesCrossed: number;
  readonly onlineResumed: boolean;
  readonly sleptSince: boolean;
  readonly sceneScope: SceneScopeReading | null;
}

/** 归属判定的输出（`rule` 进 `SceneDecision`；`openKind` 进情景 id）。 */
export interface SceneOpenDecision {
  readonly rule: SceneDecisionRule;
  readonly openKind: SceneOpenKind;
}

/** 归属判定（先到先判；判据面见文件头「断开判据面」段；入参校验在调用方 `ingestSentence`）。 */
export function decideSceneOpen(facts: SceneOpenFacts): SceneOpenDecision {
  const scope = facts.sceneScope;
  if (!facts.hasPrevious) return { rule: 'new-scene:no-previous', openKind: 'open' };
  if (facts.dayBoundariesCrossed > 0 || scope?.crossDay === true) {
    return { rule: 'new-scene:cross-day', openKind: 'cross-day' };
  }
  if (facts.sleptSince) return { rule: 'new-scene:slept', openKind: 'slept' };
  if (facts.onlineResumed) return { rule: 'new-scene:online-resumed', openKind: 'online-resumed' };
  if (scope !== null && scope.gapOverLimit) return { rule: 'new-scene:gap', openKind: 'gap' };
  // 〔H128·订正〕活动/天光变化不再是断开理由（降为读数：activityChanged／daypartChanged 照回传，见文件头）。
  return { rule: 'join-scene', openKind: 'open' };
}

/* ───────── 自 `ingest.ts` 移驻（〔H126·si〕架构 D2：标记比较属情景侧；实现逐字未改） ───────── */

/** 两集合的共享项（升序）与并集规模；空集 ⇒ 都为 0。 */
export function compareMarks(
  a: readonly string[],
  b: readonly string[],
): { shared: readonly string[]; unionCount: number } {
  const setA = new Set(a);
  const setB = new Set(b);
  const shared = [...setA].filter((mark) => setB.has(mark)).sort();
  const union = new Set([...setA, ...setB]);
  return { shared: Object.freeze(shared), unionCount: union.size };
}

/** 按首次出现序求并集（`a` 在前；结果无重复）。 */
export function unionMarks(a: readonly string[], b: readonly string[]): readonly string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const mark of [...a, ...b]) {
    if (seen.has(mark)) continue;
    seen.add(mark);
    out.push(mark);
  }
  return out;
}
