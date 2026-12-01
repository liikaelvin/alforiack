/**
 * core/subconscious/product-wire.ts —— H12·W「产品入口真传 `deps.subconscious`」的**唯一取值处**
 *
 * ## 它补的是什么（`h11` 诊断已确认的根因，逐字）
 * > `ingest`／回合末写入的**产品调用点根本不存在**：`app/src` 全库只有 `core/subconscious/*` 与
 * > `core/pipeline.ts` 提到 `subconscious`，**没有任何产品入口给 `deps.subconscious`**。
 * ⇒ 20 轮 `/turn` 全 200，但库文件一个字没写（组 A/B 文件不存在）。
 *
 * `core/pipeline.ts` 的回合末写**早就写好了**（`wireTurnEnd`），缺的只是「谁把 `stateFile`／`scopes` 交进去」。
 * 本件就是那份**产品默认值**：把「落盘路径」「审计日志路径」「情境标记」按产品口径算出来，
 * 交给 `adapters/` 的入口（`ui-api.ts` 的 `/turn`）原样塞进 `PipelineDeps.subconscious`。
 *
 * ## 口径（不新造，逐条指出处）
 * - **落盘路径＝`app/runtime/subconscious/state.json`**：H6·W2 简报原文（`state-file.ts` 头注第 9 行同一串）；
 *   H12 简报第 3 条「落盘路径＝产品默认 `app/runtime/subconscious/state.json`，原子写」。
 * - **原子写**：不在这里做——`state-file.ts:writeSubconsciousStateAtomic` 是唯一实现（`.tmp`→`rename`→回读），
 *   本件**不复制**、不另写一份。
 * - **情境标记**（§四「情景＝引力」）：在场者／地点／活动／天光一律**从断面/世界取**，本件只读**已有的**字段
 *   （`core/snapshot.ts:WORLD_FIELDS` 的 `nature`／`civ`／`weather`／`daypart`／`section`），**一格都不编**。
 *   断面里没有的（在场者／地点／活动）⇒ **不产出标记**、不拿空串占位，缺依据见下 `PRODUCT_WIRE_MISSING_FACTS`。
 * - **写失败必须让回合报错**：本件不 catch 任何写错误；抛点仍在 `turn-write.ts`（`writeSubconsciousStateAtomic`
 *   失败 ⇒ `fail(...)`）⇒ 一路冒到 `/turn` 的 500。**静默吞掉就是这次事故的成因**（H12 简报第 4 条）。
 *
 * ## 缺口申报（`PRODUCT_WIRE_MISSING_FACTS`）——**不是「无影响」，是「无来源」**
 * 下面四格产品 `/turn` 手里**没有**合法来源，本件因此：
 * 1. **中断布尔**（离线归来／休眠复苏／跨日）：`/turn` 的入参没有这一格，`core/` 里也没有「上次相处到这次」的
 *    判定口径（阈值仓内无登记）⇒ 传 `false`，即「本轮不声明中断」。**这是申报的缺省，不是测出来的事实**；
 * 2. **日界数**：时区／日切口径仓内未定（`dayboundary.ts` 头注：日界数由调用方给）⇒ 传 `0`，即「本轮不声明跨日」；
 * 3. **在场者／地点／活动**：断面与状态文件都没有这三个字段的来源 ⇒ **不产出情境标记**（不是「没有人在场」）；
 * 4. **唤醒度 `arousal`**（W3 影子读取的必填入参，0–1 比例、**无默认值**）：产品状态里没有这一维 ⇒
 *    **不接 `shadowRead`**（不传即整段不做；不冒充「无涌现」，见 `pipeline.ts` 的 `SubconsciousWireDeps.shadowRead`）。
 *    〔H90·rw 订正〕**这条已改**：唤醒度改由管道现算（s3 的 `emo_arousal`）⇒ 本件接 `shadowRead` 但**不给**
 *    `arousal`；s3 也算不出时不调并记 `shadowReadNotRun`。上面那句旧口径保留作锚，口径以「订正」为准。
 * 这四条都写进 `app/reports/h12-wire.md`，口径归所有者／核验方。
 *
 * ## 纪律
 * - **零模型／零时钟／零魔数**：本件不调模型、不读时钟、不取随机；出现的常量只有**路径串**与**标记名**（数据）。
 * - **不 import 旧记忆系统**：本件只碰 `app/runtime/subconscious/**`（简报「旧件一行不改」）。
 */

import type { SubconsciousWireDeps } from '../pipeline.js';
import type { TurnSleepFacts } from './turn-write.js';

/** 产品默认的新系统状态文件（H6·W2 简报原文；也见 `state-file.ts` 头注）。 */
export const PRODUCT_SUBCONSCIOUS_STATE_FILE = 'app/runtime/subconscious/state.json';

/** 产品默认的回合末审计日志（JSONL，一行一轮；`turn-write.ts:appendWireLog` 的落点）。 */
export const PRODUCT_SUBCONSCIOUS_LOG_FILE = 'app/runtime/subconscious/wire.log';

/**
 * **产品入口没有来源的四格**（逐条留证；本件据此传缺省，并把缺口如实写进报告）。
 * 〔H31 订正·行尾锚注〕「四格」→ **六格**：追加「在线翻转」与「跨日进情景切分」两条（见下两条与 `ingest.ts` 订正 H31）。
 * 谁要补来源，改这里一处即可（改口径必须显式写「订正」）。
 */
export const PRODUCT_WIRE_MISSING_FACTS: readonly string[] = Object.freeze([
  '中断布尔（离线归来／休眠复苏／跨日）：/turn 入参无此格、仓内无判定阈值 ⇒ 传 false（＝本轮不声明中断）',
  '日界数（跨了几个日界）：时区／日切口径仓内未定 ⇒ 传 0（＝本轮不声明跨日）〔H96·sd 订正〕**日界已退出产品链**：这一格连同产品常量（`product-wire.ts` 里原先那个 `= 0` 的「日界数」导出）一并删除，产品侧**不再声明**日界数；结算触发＝长睡眠事件（`core/modules/due-settlement.ts:sleep-settle`），旧句保留作锚',
  '在场者／地点／活动：断面与状态文件都无来源 ⇒ 不产出这两类情境标记',
  '唤醒度 arousal（W3 影子读取的必填入参，无默认值）：产品状态里没有这一维 ⇒ 不接 shadowRead',
  '〔H90·rw 订正〕上面「不接 shadowRead」已被取代（旧句保留作锚）：唤醒度改由管道现算——`SubconsciousWireDeps.shadowRead.arousal` 变为可选，给了用它、没给用 s3 的 `emo_arousal`、两者都没有 ⇒ 不调 recall 并记 `shadowReadNotRun`（不冒充「无涌现」）',
  '〔H90·rw 订正〕产品侧仍**没有** arousal 的来源 ⇒ 本件传 `shadowRead: {}`（不传一个自造的数）；也不拿温度／天气等别的维去凑',
  // 〔H31 订正〕情景只按「在线 ＋ 时间」切（所有者裁定）⇒ 两条判据事实在产品侧同样没有来源：
  '在线翻转 onlineResumed（判据①：用户离线后重新上线）：/turn 入参没有「上次相处到这次是否离线过」⇒ 恒缺省 false（＝产品链上这条判据不发生，不是「用户一直在」）',
  '跨日 dayBoundariesCrossed 进情景切分（判据②）：产品缺省 0 ⇒ 产品链上跨日也不断情景（同属「来源缺」，不冒充「没跨过日」）',
  // 〔H92·sl 订正〕睡眠事实：结算轴换睡眠之后，产品侧同样**没有来源**——
  '睡眠事实（本次睡眠已过秒数 ＋ 段表／长睡眠判据／老资历判据／minMembers）：/turn 入参没有入睡时刻或本次睡眠时长，仓内也没有长睡眠阈值（`spec-clarity.md` L80「未定」；段表更未载）⇒ 不传 `sleep` 格 ⇒ 睡眠结算整段不发生（清理也因此不在产品链上发生；不是「没有可删的」）',
]);

/**
 * **中断布尔**的产品缺省＝`false`（＝本轮不声明中断）。**这是申报的缺省，不是测出来的事实**：
 * `/turn` 入参没有这一格，仓内也没有「上次相处到这次是否中断」的判定阈值（登记即造数）⇒ 见 `PRODUCT_WIRE_MISSING_FACTS` 第 1 条。
 * 唯一份：`productSubconsciousDeps` 与入口出话后的第二笔写都取这一个常量（两处不许分叉）。
 */
export const PRODUCT_WIRE_INTERRUPTED = false;

/**
 * 〔H96·sd〕**日界数这一格已从产品常量表里删除**。改前这里导出一个「日界数」常量（`= 0`，即「本轮不声明跨日」
 * 的申报缺省），由本件与 `adapters/ui-api.ts` 各传一次；该标识符在本文件已不存在（H96 前的名字见报告
 * `app/reports/h96-sleep-drives.md` 与 git 历史）。所有者裁定「睡眠替代日切」之后，产品侧**不再声明日界数**：
 * - 结算触发改成**长睡眠事件**（`core/modules/due-settlement.ts` 的 `sleep-settle` runner，
 *   事件源＝结算账本 `state.sleep` 的 `wokeAt`），日界不再进入结算轴；
 * - 断情景的判据②（`ingest.ts` 吃 `dayBoundariesCrossed`）在产品链上因此**不发生**——这与改前「传 0 ⇒ 不发生」
 *   的行为**同结果**，区别只在口径：改前是「申报的缺省 0」，现在是「产品不声明这一格」。
 * - 旧句保留作锚（见下 `PRODUCT_WIRE_MISSING_FACTS` 第 2 条）。
 */

/**
 * 〔H92·sl〕**本轮睡眠事实**的产品取值：`null`＝产品链上**没有**已确认的睡眠事实。
 *
 * 它是「睡眠事实」这一格的**唯一注入口**（`adapters/ui-api.ts` 出话后那一笔写只从这里取）：
 * - 产品 `/turn` 既没有入睡时刻，也没有「本次睡眠已过多少秒」，`app/data/**` 里也没有段表／长睡眠判据
 *   （两者**文档未载**，见 `sleep-rhythm.ts:SLEEP_RHYTHM_PENDING`）⇒ 这里**只能**是 `null`；
 * - `null` ⇒ `wireTurnEndWithReply` 不传 `sleep` 格 ⇒ 结算走原路、清理整段不发生（＝与改前逐字相同）。
 * - **不许**在这里填一个自造的数来「先把睡眠跑起来」：那就是登记即造数（`numeric/undetermined.ts` L5–L11）。
 */
export const PRODUCT_WIRE_SLEEP: TurnSleepFacts | null = null;

/** 断面世界块里**本件会读**的几格（`core/snapshot.ts:SnapshotWorld` 的子集；只读、不改）。 */
export interface ProductSceneFields {
  readonly nature?: string | undefined;
  readonly civ?: string | undefined;
  readonly weather?: string | undefined;
  readonly daypart?: string | undefined;
  readonly section?: string | undefined;
}

/** 一格标记：名字＋断面/世界里的原值（**原样搬，不改写、不截断、不猜**）。 */
function markOf(name: string, value: string | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : `${name}=${trimmed}`;
}

/**
 * **情境标记**（§四）：从断面/世界**已有的**几格生成，缺哪格就不产出哪一格（不拿空串占位、不编在场者）。
 * 顺序固定（地点→聚落→天光→天气→断面），同一份输入逐字同输出（纯函数）。
 */
export function productScopesOf(world: ProductSceneFields | undefined): readonly string[] {
  if (world === undefined || world === null) return Object.freeze([]);
  const marks = [
    markOf('地点', world.nature),
    markOf('聚落', world.civ),
    markOf('天光', world.daypart),
    markOf('天气', world.weather),
    markOf('断面', world.section),
  ].filter((mark): mark is string => mark !== null);
  return Object.freeze(marks);
}

/**
 * **产品默认的 `deps.subconscious`**（回合末那笔写入的入参）。
 *
 * - `stateFile`／`logFile`＝上面的两个产品默认路径（相对路径由**进程 cwd** 解析；`smoke-chain` 等门禁件
 *   都是 `process.chdir(副本根)` 后再跑，故不会写真实 `app/runtime/**`，见 `app/scripts/smoke-chain.mjs:117`）；
 * - `scopes`＝`productScopesOf(world)`；
 * - `herWords: null`：**回合末时她还不会说话**——回复在 `runPipeline` **之后**由 `core/reply.ts` 出。
 *   她的话由入口在出话之后走同一个写入口补上（`turn-write.ts:wireTurnEndWithReply`），
 *   同一轮两次写都按 `(text, t, speaker)` 去重，用户句不会重复入库；
 * - `interrupted: false`：见 `PRODUCT_WIRE_MISSING_FACTS` 第 1 条（**申报的缺省**）。
 * - **〔H96·sd〕不再给 `dayBoundariesCrossed`**：日界已退出产品链（该格在 `SubconsciousWireDeps` 上已改可选），
 *   结算触发＝长睡眠事件，见 `core/modules/due-settlement.ts` 的 `sleep-settle` runner。
 * - **〔H90·rw〕接上 `shadowRead`**（唤醒度由管道现算，本件**不给** `arousal` ⇒ 管道用 s3 的 `emo_arousal`）：
 *   读取侧只读（不写状态、不改台账），涌现文本经 `subconscious/emergent-material.ts` 进「说话」侧材料。
 *   缺 `logFile` ⇒ 管道抛（影子读取的产出只有日志，没落点＝静默）⇒ 这两条路径恒同时给。
 */
export function productSubconsciousDeps(world: ProductSceneFields | undefined): SubconsciousWireDeps {
  return Object.freeze({
    stateFile: PRODUCT_SUBCONSCIOUS_STATE_FILE,
    herWords: null,
    scopes: productScopesOf(world),
    interrupted: PRODUCT_WIRE_INTERRUPTED,
    logFile: PRODUCT_SUBCONSCIOUS_LOG_FILE,
    // 〔H90·rw〕**唤醒度不在这里给**（产品无来源）：空对象＝「交给 s3 现算」；给了数才是调用方显式值。
    shadowRead: Object.freeze({}),
  });
}
