/**
 * `ui-api-turn-prep.ts` —— **回合准备**（阶段 1–2：入参、时间快照、状态文件、断面输入）。
 *
 * 从 `runTurnRound` 按阶段搬出（判据与调用顺序一字未改）。
 */

import { readStateFile } from './file-inputs.js';
import { buildTurnFeed, readWindowFeedBody, readWorldFeedBody } from './turn-feed.js';
import { type EntryInitProducts } from './entry-pipeline.js';
// `snap-wire`（§五）：入口接**断面**——回合开始读 `app/runtime/snapshot.json` 作输入，回合结束把 `readings` 写回同一文件。
import { runSnapshotTurn, withSnapshotView } from './snapshot-entry.js';
// `w-deliver`：`/turn` 与 CLI 的**送达同形**——同一个 `deliverPending` 出处（字段＝`{at, text, memoryId}`、按 `at` 升序）。
import { deliverAtEntry } from './deliver-entry.js';
import { SNAPSHOT_FILE, readSnapshot, writeSnapshot } from '../core/snapshot.js';
import { gatedLlm } from './ui-api-wired.js';
import { initParamsOfSnapshot } from '../core/init/init-params.js';
// 〔R50〕**窗口统计的接线**：样本＝断面 `character.windowHistory`（每轮末追加一条），四量逐维调既有
//   `winMean／winFreq／winPeak／winRecovery`（`core/numeric/window-stats.ts`）；两根未载的线继续留 null。
import { readWindowHistory, windowReadingsOf } from './window-readings.js';
// 〔R110·B-37／E-1〕**沉淀腿的接线口**：窗口样本（与窗口读数**同源**：同一个 `readWindowHistory`）→
//   `samplesFromWindow` → `sedimentOf`（`windowDays`／权重取 `settle-map.json`，端点取 #39 幅度表）；
//   `nowMs`＝**本轮 `roundAt`**（#67）；缺窗口／缺映射件／缺端点 ⇒ 读数点名「沉淀无输入（缺 X）」，`settle` 交 `null`。
import { sedimentWireOf } from './sediment-wire.js';
// 〔R62〕**四根线＝四个函数**：自变量从断面现读（承诺／易感度／恢复速度／静息），算式在
//   `core/numeric/window-lines.ts`、常量在 `app/data/window-lines.json`（标「团队构造·待分布校准」）。
//   窗口判定 ⇒ 逐感情维「窗口统计值」⇒ §9.3 偏移量腿（`windowStat`）⇒ 感情出现**被事件推动**的 Δ。
import { affectionWindowStatOfSnapshot, windowLinesOfSnapshot } from './window-lines-wire.js';
import { baseBlocksOf } from '../core/numeric/base-layer.js';
// 〔R68〕**人格参数供给**：`initParams.personaAxes`（R50 落盘）⇒ 增益链吃的 `per_*`；缺就报缺、不拿中性值顶。
import { personaParamsOfInitAxes } from '../core/init/persona-params.js';
import { readSnapshotRaw } from '../core/snapshot.js';
// 〔R58〕**短期窗口＝未整理段**（边界＝断面 `character.lastTidyAt`）＋**时段收尾整理链的调用点**：
//   窗口取样走 `window-boundary.ts`；整理链接线走 `daypart-tidy-wire.ts`（`closeDaypartAndPersist`
//   此前在产品侧 0 调用点）。两件都只加「取样／调用」，算式与链内逻辑一行未改。
import { readTidyBoundary } from './window-boundary.js';
import { DEFAULT_CONSTRAINT } from '../core/injection.js';
// `U4-b`：出话改由**新链**（`runPipeline` 的读数 → 一次模型调用）；旧链 `runTurn` 只留作 `body.legacyTurn` 对照。
import { composeReplyFromReadings } from '../core/reply.js';
import { runTurn } from '../core/turn.js';
import { stderr } from 'node:process';
import { HANDOFF_REPLY_PREFIX } from '../core/handoff.js';
import { buildTurnReminder } from '../core/prompt/turn-reminder.js';
import { productSalienceWithKeyframes } from './salience-product.js';
import { installCognitionLexicon } from '../core/cognition-lexicon-holder.js';
import { backupAndTruncateTurns, RUNTIME_TURNS_DIR } from './turn-assembly.js';
import type { TurnRoundInput } from './ui-api-turn-types.js';
import type { UiWriteApiConfig } from './ui-api-config.js';
import { daypartTurnIndexOf } from './ui-api-turn-shared.js';

/** 阶段 1／8：过场：入参解包 → 时间快照一行 → 状态文件 → 编辑／重生成备份闸 → 本轮的模型口与两路喂入。 */
export async function turnRoundPrelude(args: { readonly config: UiWriteApiConfig; readonly input: TurnRoundInput }) {
  const { config, input } = args;
  const { sentence, deadlineEpochSeconds, body, roundAt } = input;
  // 〔DECISIONS #81〕群聊：这句是**她去请教的那位**说的（门铃推回来的成品），不是用户说的。
  const fromTeacher = input.fromTeacher === true;
  /** 给她看的版本：教师回话加前缀（`（我找的人回话了）`），她自己知道这是谁说的。 */
  const sentenceForModel = fromTeacher ? `${HANDOFF_REPLY_PREFIX}${sentence}` : sentence;
  if (typeof roundAt !== 'number' || !Number.isFinite(roundAt)) throw new Error(`[turn] roundAt 必填（epoch 秒；时间只从触发器来，#67；收到 ${String(roundAt)}）`);

  // 〔① 时间快照〕这一轮的「此刻」一行：只在这里算一次（时刻＝roundAt，不读墙钟；轮次＝当前时段已聊轮数＋1）。
  const reminderTurnIndex = daypartTurnIndexOf(roundAt);
  const turnReminder = reminderTurnIndex === null
    ? buildTurnReminder({ at: roundAt * 1000 })
    : buildTurnReminder({ at: roundAt * 1000, turnIndex: reminderTurnIndex });
  // 〔分段计时〕把一轮的耗时摊开（只加读数，不改行为）。
  const phaseT0 = Date.now();
  const markPhase = (name: string): void => { stderr.write(`[turn-phase] ${name}=${String(Date.now() - phaseT0)}ms\n`); };

  // 〔唯一真值〕把带字典的档位表装进端口：零参数读也会拿到同一份（不再有「空表版本」）。
  installCognitionLexicon(() => productSalienceWithKeyframes());

  const state = readStateFile(config.statePath);
  // 〔④ 编辑／重生成／继续〕给了一个就按那个动作走：先把要重来的轮档备份再截断（不静默丢档）。
  {
    const pick = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null);
    const editOf = pick(body?.editOf);
    const regenerateOf = pick(body?.regenerateOf);
    const continueOf = pick(body?.continueOf);
    const fromTurn = editOf ?? regenerateOf ?? null;
    if (continueOf !== null) {
      // 继续生成要"把她已说出口的话当开头"，我们的模型口没有 prefill ⇒ 明说做不到，不假装能。
      throw new Error('[turn] 继续生成暂不支持：模型口没有 prefill（要等流式／prefill 落地）');
    }
    if (fromTurn !== null) {
      const truncated = backupAndTruncateTurns(RUNTIME_TURNS_DIR, fromTurn, 'product/state/turn-backups');
      stderr.write(`[turn-edit] fromTurn=${String(fromTurn)} 备份=${String(truncated.backedUp.length)} 删=${String(truncated.removed.length)} → ${truncated.backupDir}\n`);
    }
  }
  // 〔双泵·并发闸〕**前台一轮的模型调用走 `source:'turn'`**（前台优先；后台整理拿 `post`）。
  // 这一轮里模型调用是 2 段（请求段＋出话段、串行）⇒ 任一时刻只占 1 个并发位。
  const turnLlm = gatedLlm(config.llm, 'turn', config.log);
  const worldFeed = readWorldFeedBody(body?.world);
  const windowFeed = readWindowFeedBody(body?.window);
  // ★ **本单（甲案 S4）**：入口**喂真值**——世界两维读回（会话／状态文件）＋ 调用方种子／权重、
  //   窗口轮数 ＋ 状态文件里的情绪逐维；组装点在 `./turn-feed.ts`（本件只做一次拼装入参）。
  //   省略 `body.world`／`body.window` ⇒ 两样都 `undefined` ⇒ 与改前**逐字相同**（不跑那两步）。
  // 〔H39·FA·A③〕**这个时间戳是谁的钟（交代，不假装已收敛到 main）**：`atEpochSeconds` 取**入口钟**
  // （`config.clock`，本轮在这里读第一次），供 `turn-feed` 组窗口步／世界两维。它**不是** main 的 `now`
  // （`core/main.ts:pump()` 每条信号读的那个）——`/turn` 一轮里，入口钟与 main 的 `now` 是两个源。
  // 收敛办法＝把 pump 的 `now` 交给入口（`triggers.extra` 的 `turn` 模块拿到的是 `handle({now})`），但那要
  // 改 `runTurnRound` 的签名与它在 `turn` 模块里的调用点，且 `writeSnapshot`／`deliverAtEntry` 两处也要同一个
  // `now`（一处不漏才叫同源）⇒ 属**架构口径**，本单只登记（见报告 `h39-FA.md` ②6）。
  const feed = buildTurnFeed({
    statePath: config.statePath,
    // 〔R58〕断面文件（窗口边界 `character.lastTidyAt` 在这份里，不在状态文件里）。
    snapshotPath: config.snapshotPath ?? SNAPSHOT_FILE,
    session: config.session,
    state,
    atEpochSeconds: config.clock.now().epochSeconds,
    ...(worldFeed === undefined ? {} : { world: worldFeed }),
    ...(windowFeed === undefined ? {} : { window: windowFeed }),
  });
  const turnInput = {
    archive: config.session.archive as never,
    state,
    sentence,
    constraint: DEFAULT_CONSTRAINT,
    deadline: { __kind: 'timestamp' as const, epochSeconds: deadlineEpochSeconds },
    ...(feed.window === undefined ? {} : { window: feed.window }),
  };
  return { config, input, sentence, deadlineEpochSeconds, body, roundAt, fromTeacher, sentenceForModel, turnReminder, markPhase, state, turnLlm, windowFeed, feed, turnInput };
}

export type TurnRoundState1 = Awaited<ReturnType<typeof turnRoundPrelude>>;

/** 阶段 2／8：断面输入：初始化参数（人格半边／基线）＋窗口样本与四根线 —— 都在回合开始前读一次。 */
export async function turnRoundSnapshotInputs(args: { readonly state: TurnRoundState1 }) {
  let { config, body, roundAt, windowFeed } = args.state;
  // 〔R50·①〕**从断面读回初始化参数**（顶层 `initParams`）：
  //   读得到 ⇒ 本轮把「初始化那一刻算出的那套人格参数」交给 s6 动力学（P1／P2 轴位＋静息十维）与段 6／7 的基线；
  //   读不到（旧断面／本次确认前没走 `/init/profile`）⇒ **一格不传**，行为与改前逐字相同（不拿 classId 现算一份）。
  //   ⚠️ 这两格原来是产品路径的**永久空档**：`config.initProducts`／`dynamicsParams` 全仓无人填（R49 `decay.md` §1）。
  const snapshotFile = config.snapshotPath ?? SNAPSHOT_FILE;
  const initParamsRead = initParamsOfSnapshot(snapshotFile);
  // 〔R68〕**人格半边**：增益链（`core/pipeline.ts:1234` 的 `deps.personaParams`）要的是 `per_*` 参数值，
  //   落盘的那一份是 `initParams.personaAxes`（`P1`…`P5` 轴位 t∈[0,1]）。对照表只有一处
  //   （`core/init/persona-params.ts` ← `preset-axis.json`）；**缺就报缺**：某项没有轴位就不供那一项，
  //   增益链会把它记成「参数 per_xxx 无值」，**不拿 0.5 中性值顶**（顶了「冷淡型」与「黏人型」就又推得一样多）。
  const personaSupply = personaParamsOfInitAxes(initParamsRead.params === null ? null : initParamsRead.params.personaAxes);
  const personaWire = Object.keys(personaSupply.params).length === 0 ? {} : { personaParams: personaSupply.params };
  const initWire = initParamsRead.params === null
    ? {}
    : {
      dynamicsParams: { axes: initParamsRead.params.personaAxes, resting: initParamsRead.params.resting },
      initProducts: { resting: initParamsRead.params.resting, affectionBase: initParamsRead.params.affectionBase } satisfies EntryInitProducts,
    };
  // 〔R50·②〕**窗口样本**（断面 `character.windowHistory`；还没跑过一轮 ⇒ 空数组 ⇒ 四量未定，缺省不当 0）。
  // 〔R58〕同一份原始断面里读**整理边界**（`character.lastTidyAt`）：本轮窗口只取「未整理段」。
  const snapshotRawBefore = readSnapshotRaw(snapshotFile);
  const windowHistoryBefore = readWindowHistory(snapshotRawBefore);
  const tidyBoundaryBefore = readTidyBoundary(snapshotRawBefore);
  // 〔R62〕**四根线＝四个函数**：自变量从断面现读（承诺／易感度／恢复速度／静息），常量只在
  //   `app/data/window-lines.json`。缺自变量 ⇒ `lineWire.set===null` ＋ 点名，窗口五量照旧 `undetermined`。
  const lineWire = windowLinesOfSnapshot(snapshotRawBefore);
  // 〔R62〕**回合开始时的窗口判定**（样本＝上一轮为止的未整理段；不含本轮）⇒ 逐感情维的「窗口统计值」。
  //   这是 §9.3 偏移量腿的输入：`(窗口统计值 − 当前值) × 0.03`，与回归腿（0.02）各落各的。
  const windowBeforeReadings = windowReadingsOf(windowHistoryBefore, {
    windowRounds: windowFeed?.windowRounds ?? null,
    windowHours: windowFeed?.windowHours ?? null,
    levels: windowFeed?.levels ?? null,
    boundary: tidyBoundaryBefore,
    ...(lineWire.set === null ? {} : { windowLines: lineWire.set }),
  });
  const affectionCurrentBefore = (() => {
    const character = snapshotRawBefore === null ? undefined : snapshotRawBefore['character'];
    const affection = typeof character === 'object' && character !== null && !Array.isArray(character) ? (character as Record<string, unknown>)['affection'] : undefined;
    if (typeof affection !== 'object' || affection === null || Array.isArray(affection)) return null;
    const out: Record<string, number> = {};
    for (const [dim, value] of Object.entries(affection as Record<string, unknown>)) if (typeof value === 'number' && Number.isFinite(value)) out[dim] = value;
    return out;
  })();
  const windowStatWire = affectionWindowStatOfSnapshot(windowBeforeReadings.verdicts, affectionCurrentBefore);
  // 〔R110·B-37／E-1〕**沉淀腿（一轮只算一次）**：① 窗口样本＝上面 `readWindowHistory(snapshotRawBefore)` 的**同一份**
  //   （与窗口读数同源，不另开存储）；② `samplesFromWindow`；③ `sedimentOf`（`windowDays`／权重取 `settle-map.json`、
  //   端点取 #39 表）；④ 交出的就是感情六维 `settle_d`，经快照 `affectionSettle` 落到 s7 的 `affectionStep`
  //   （目标 `base → base + settle_d`）。**nowMs＝本轮 `roundAt`**（#67：main 的 `handle({now})` 给的同一个数，
  //   本函数不另读钟）。缺窗口／缺 settle-map／缺端点 ⇒ `settle:null` ＋ 读数点名缺什么（不按 0 顶、不顶均衡）。
  const sedimentWire = sedimentWireOf(windowHistoryBefore, roundAt * 1000);
  // 〔R62〕**两层分离的比对面**：基线取「视图补全后的内存断面」（`runSnapshotTurn` 内部用的就是同一份视图，
  //   见 `snapshot-entry.ts:withSnapshotView`）——盘上不落 `character.affectionBase`，拿原始盘上件比会漏。
  const baseBeforeView = snapshotRawBefore === null
    ? null
    : baseBlocksOf(withSnapshotView(readSnapshot(snapshotFile, config.clock), snapshotRawBefore) as unknown as Record<string, unknown>);
  // ★ **U4-b（入口切换）**：先实跑公共编排 `runPipeline` 的 1→16 段（世界／窗口沿用上面已喂的真值；
  //   产品侧暂无来源的段输入由调用方经 `body.pipeline` 直通，不给 ⇒ 该段 `missing` 并写明缺哪项），
  //   再让**新链** `composeReplyFromReadings` 用它的读数**出话**。默认**不调**旧链 `runTurn`。
  //   `snap-wire`：改由**断面**驱动——读文件（缺＝初始断面）→ 跑 → 把 readings 写回该文件；`body.pipeline` 只覆盖显式给的段。
  // ★ **`w-deliver`**：回合开始＝一次观测——先**结算**（纯算、不调模型）再**交付**；字段与次序跟 CLI 用**同一个出处**
  //   （`entry-pipeline.ts` 的 `deliverPending`）⇒ 两入口同形；交付后清空＝甲案（不丢、不并、不改时间）。
  return { ...args.state, snapshotFile, initParamsRead, personaSupply, personaWire, initWire, snapshotRawBefore, windowHistoryBefore, tidyBoundaryBefore, lineWire, windowBeforeReadings, windowStatWire, sedimentWire, baseBeforeView };
}

export type TurnRoundState2 = Awaited<ReturnType<typeof turnRoundSnapshotInputs>>;
