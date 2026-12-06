/**
 * `ui-api-turn-core.ts` —— **1→16 段与出话前的一腿**（阶段 3）。
 *
 * 从 `runTurnRound` 按阶段搬出（判据与调用顺序一字未改）。
 */

// `U5`：入口接**公共编排** `runPipeline`（`core/pipeline.ts` 1→16 段）；本目录只组装入参、不取数值。
import { actDataOf, readPipelineBlocks } from './entry-pipeline.js';
// 〔R71·#39〕感情推动幅度表的装载口（入口侧读一次、校验一次，经 `deps.impulseTable` 交给 s7）。
// 〔R81·⑤〕产品路径改用 `impulseTableOrNull`：**文件不在 ⇒ 这一格不出传**（腿不启用、不陪葬整轮 /turn）；
// 文件在而形状坏 ⇒ 装载口照旧抛（坏表不冒充「未载」）。
import { impulseAxesOrGap, impulseTableOrNull } from './affection-impulse-wire.js';
// 〔DECISIONS #81〕认知层便签的落盘口。原来这里还取「窗口 → s5 自我行为事件」，随工作块一并删除。
// 〔R69〕认知层「她怎么看自己」读口（`app/runtime/cognition.json` 的 `slots.self` → 一行；空槽 ⇒ null）。
import { selfViewOfFile } from './cognition-read.js';
// 〔R67〕**语言经验表（认知层）的装载口**：表＝`app/runtime/cognition-lexicon.json`（不在则用出生自带的 seed），
//   两件工具（查说法／记说法）与本装配点读**同一张表**（不新建第二份存储）。
//   为什么在入口读：`core/pipeline.ts` 只吃对象、`main` 侧不读盘 ⇒ 读盘属装配侧（与 `actDataOf` 同一先例）。
import { loadLexiconLayer } from './lexicon-store.js';
import { runSnapshotTurn } from './snapshot-entry.js';
import { deliverAtEntry } from './deliver-entry.js';
import { SNAPSHOT_FILE, readSnapshot } from '../core/snapshot.js';
import { productSubconsciousDeps } from '../core/subconscious/product-wire.js';
import { MAIN_CACHE_ROOT } from './ui-api-wired.js';
// `U2`：统一调用层的装配侧接线（模型名／毫秒源／记录写口；本件只把入口已有的值递进去，不编名字）。
import { promptEnvOf } from './prompt-env.js';
// 〔R18〕表达层两段的断面取数口（静息值＋上轮十维）：/turn 是**唯一**接线点，取数在回合开始前一次。
import { expressionStateOfSnapshot } from './expression-state.js';
import { addressFrameOf } from './address-frame-wire.js';
import { advanceExpectations, expectationAxesOfSnapshot, recordPromises, EXPECTATION_MEMORY_FILE, type ExpectationAdvanceReading, type ExpectationRecordReading } from './expectation-wire.js';
import { createSemanticFilterFromModel } from '../core/protection/dimension-wall.js';
// 〔R77〕**世界行（位置／天气／时段）每轮按现实重算**：同步＝是 ⇒ 城市＋现实天气；不同步 ⇒ 种子＋马尔可夫链、不报地名
//   （`team/DECISIONS-xinyun.md` §41）。取数口只读盘（`wx-reality.json`／状态文件 `world.seed`·`world.sync`），**不触网**。
import { turnWorldLineOf } from './world-line-of-turn.js';
import { runTurn } from '../core/turn.js';
import { env, stderr } from 'node:process';
import { productSalienceWithKeyframes } from './salience-product.js';
import { judgeOnce } from './wall-judge-cache.js';
import { memoryWriteCharterEnabled } from './charter-memory-write-wire.js';
import { turnRoundSnapshotInputs } from './ui-api-turn-prep.js';
import type { TurnRoundState2 } from './ui-api-turn-prep.js';
import type { UiApiConfig } from './ui-api-config.js';

/** 阶段 3／8：公共编排 1→16 段（出话前一腿）：交付、表达层、期待链开始、记忆 v2 涌现、1→16 段。 */
export async function turnRoundPipeline(args: { readonly state: TurnRoundState2 }) {
  let { config, sentence, deadlineEpochSeconds, body, turnLlm, feed, turnInput, snapshotFile, personaWire, initWire, snapshotRawBefore, windowStatWire, sedimentWire } = args.state;
  const deliverT0 = Date.now();
  const delivery = deliverAtEntry(config.clock);
  stderr.write(`[turn-phase] deliver=${String(Date.now() - deliverT0)}ms\n`);
  // ★ **U2 统一调用层接线（§3.6）**：模型名取自入口既有读点（`DSH_API_MODEL_NAME`／`DSH_LOCAL_MODEL_GGUF`；
  //   本配置里没有模型名字段，故不新增字段、不编名字）；毫秒源＝本入口的钟桥（`epochSeconds*1000`）；
  //   记录落 `config.cacheRoot ?? MAIN_CACHE_ROOT` 的 `prompts` 片区（与 `C1` 去重凭据同一个根）。
  //   模型名为空 ⇒ `null` ⇒ `semantic`／`compose` 两处各自原路照旧（与改前逐字相同）；
  //   `appraisal` 不跟它走（见下方 F1：`llm` 恒给、只有 `prompts` 可选）。
  const promptEnv = promptEnvOf({
    cacheRoot: config.cacheRoot ?? MAIN_CACHE_ROOT,
    nowMilliseconds: () => config.clock.now().epochSeconds * 1000,
  });
  // ★ **H12·W 回合末真接线（第 0 步：产品默认值）** ────────────────────────────────────────────
  // 情境标记**从断面取**（`天光`／`天气`／`断面`／`地点`／`聚落` —— 有哪格取哪格；在场者／地点／活动无来源 ⇒ 不造，
  // 缺口逐条写在 `core/subconscious/product-wire.ts:PRODUCT_WIRE_MISSING_FACTS` 与 `app/reports/h12-wire.md`）。
  // 读的是**本轮 runPipeline 将要读的同一份断面文件**（`config.snapshotPath ?? SNAPSHOT_FILE`），只读、不改。
  const wireWorld = readSnapshot(config.snapshotPath ?? SNAPSHOT_FILE, config.clock).world;
  // 〔R18〕**表达层两段的断面**：必须在 `runSnapshotTurn` 之前取——`prevLevels` 要的是**回合开始前**的当前值
  // （跑完那一轮断面已被写回；读晚了「上轮」就成了「本轮」）。取不到 ⇒ `gaps` 里点名，出话层把两段留空、回复照常。
  const expressionState = expressionStateOfSnapshot(config.snapshotPath ?? SNAPSHOT_FILE);
  /* 〔R56／R57〕**称呼三行**：关系两侧＋只存的两样（用户的名字／「你怎么称呼TA」标签）。—— 贯通链的最后一跳：
     关系锚点读**会话档案区块** `relation_anchor`；她那侧读**认知层条目原文**（`app/runtime/cognition.json`）；
     用户的名字读 `archive.user_name`；希望她怎么称呼读 `blocks.identity` 的「你怎么称呼TA：」行（已有字段，不另存）。
     都可缺 ⇒ 表达层照 spec 写单边／「你们还不认识」／不写候选行。取不到**不阻断**：读数记进 gaps。 */
  const addressFrameReading = addressFrameOf(config.session.archive ?? null);
  const addressFrameNotes = addressFrameReading.notes;
  const expressionStateWithAddress = {
    ...expressionState,
    addressFrame: {
      taIsWho: addressFrameReading.taIsWho,
      ...(addressFrameReading.iAmWho === undefined ? {} : { iAmWho: addressFrameReading.iAmWho }),
      ...(addressFrameReading.userName === undefined ? {} : { userName: addressFrameReading.userName }),
      ...(addressFrameReading.desiredAddresses === undefined ? {} : { desiredAddresses: addressFrameReading.desiredAddresses }),
    },
  };
  // 回合末第一笔（用户句）的入参：`stateFile`／`logFile`／`scopes` 全在这里，**真的塞进 `PipelineDeps.subconscious`**
  // （无它 ⇒ `core/pipeline.ts` 的 `deps.subconscious === undefined` 分支 ⇒ 写入口一次都不执行，这正是 h11 的根因）。
  const subconsciousWire = productSubconsciousDeps(wireWorld);
  // 〔DECISIONS #81〕原来这里每轮取「窗口 → s5 自我行为事件」；工作块摘出后这条路已删。
  // 〔R69〕**自我认知一行**（`team/spec-her-tools.md:34` 的 `self`；本单简报③）：每轮现读 `app/runtime/cognition.json`
  // 的 `slots.self`（经 `identity-current.ts:readCurrentIdentity` 的只读投影）⇒ 改了它，下一轮提示词就跟着变。
  // 空槽 ⇒ `null` ⇒ 整行不渲染（不写「未填」）。**读坏了不静默**：缺口写进本轮 `reply.gaps`，说话照常。
  let selfViewLine: string | null = null;
  let selfViewGap: string | null = null;
  try {
    selfViewLine = selfViewOfFile().line;
  } catch (error) {
    selfViewGap = `认知层自我认知读不出（${error instanceof Error ? error.message : String(error)}）⇒ 本轮提示词不带「你觉得自己是…」那一行（不写未填）`;
  }
  // 〔R67〕**语言经验表的装配点**（`core/pipeline.ts:1147` 的 `deps.cognitionLayer` 此前产品路径从不传 ⇒ 0 消费者）：
  // - 来源＝表文件（不在则 seed）；**空表 ⇒ 空层**（lookup 全 miss、读数一格不多、不报错、不造条目）；
  // - 坏条目 ⇒ `validateState` 装载期**抛并点名**（不默认弱、不静默跳过）；
  // - 每轮读一次（不是进程启动读一次）：她刚「记说法」写进表，这一轮就该能被 s5 查到。
  const lexiconLayer = loadLexiconLayer();
  const nowSeconds = config.clock.now().epochSeconds;
  // 〔R60·②〕**期待链：回合开始**——拿他这一轮的话判兑现（到期前他做了 ⇒ 满足；没做 ⇒ 未满足），
  //   再按期待台账算一次渴望（两阶段：抗议 → 绝望）。`status:'missing'`（一条期待都没有）⇒
  //   **不送驱动值**（s7 把 `aff_longing` 记进 `skipped`，理由「无可算输入」——不是 0）。
  //   〔R87〕同时**结账**：新定论（兑现／失约）⇒ 一笔信任位移送进 s7（`expectationTrust`）＋一条原始记录写进心云；
  //   只悬着 ⇒ 信任 Δ=0（不送），渴望照旧升。
  //   失败**不静默**：错误原文进本轮读数 `expectation.gap`（这条链不断整轮 `/turn`：回复照常出）。
  const expectationAt = nowSeconds * 1000;
  // 〔cutover〕charter 模式下期待**生产**只由新链负责；旧 wire 不再识别原话/摘要。
  const expectationCharterMode = memoryWriteCharterEnabled();
  // 〔B-38〕**19 个期待链参数由人格轴现算**：八根轴从本轮断面读（五根感情维＋三根性格轴）。
  //   缺轴 ⇒ 抛并点名，错误原文进下面的 `expectationGap`（缺轴不许按 0.5 顶、也不许断整轮 /turn）。
  const expectationAxesOf = (): Parameters<typeof advanceExpectations>[0]['axes'] => expectationAxesOfSnapshot(snapshotRawBefore);
  let expectationAdvance: ExpectationAdvanceReading | null = null;
  let expectationPromise: ExpectationRecordReading | null = null;
  let expectationGap: string | null = null;
  try {
    // ⓪ 他那句话里带承诺性措辞 ⇒ 记一条**明示**期待（先记账再判兑现：新承诺当轮还没到期，不会被当场判掉）。
    //   charter 模式下旧生产停写：新期待链是唯一生产，旧台账由链单向投影。
    if (!expectationCharterMode) {
      expectationPromise = recordPromises({ sentence, at: expectationAt, axes: expectationAxesOf() });
    }
    // 〔R87〕结账记忆的落点在这里**点明**（心云 `app/runtime/memory.json`）：不点明就一笔都不写
    // （自检／夹具直接调 `advanceExpectations` 时不会灌进真心云）。
    expectationAdvance = advanceExpectations({ sentence, at: expectationAt, axes: expectationAxesOf(), memoryFile: EXPECTATION_MEMORY_FILE });
  } catch (error) {
    expectationGap = `期待链（回合开始）失败：${error instanceof Error ? error.message : String(error)}`;
  }
  // 〔R81·⑤〕**缺表不许抛掉整个 /turn**：`impulseTableOrNull()` 只在「文件不在」时退成 `table:null`（合法的「未载」），
  //   下一格据此**不出传** ⇒ s7 的 `impulse.why` 写「幅度表未载」＋原话进 `gaps`；文件在而形状坏 ⇒ 它照旧抛。
  const impulseLoad = impulseTableOrNull();
  // 〔B-40〕**档宽的两根轴**（易感度 P1／承诺 `aff_commitment`）：档宽改派生量后，s7 的档数要按**她自己的档宽**算。
  //   缺轴（本工作区真断面没走过 `/init/profile` ⇒ 没有 `initParams.personaAxes.P1`）⇒ **两态**：不 500、不编中位人；
  //   缺口原话原样进本件读数 `affectionImpulse.axesWhy`，s7 的 `impulse.stepWidthWhy` 会如实点名「她的档宽未算」，不拿中位人冒充她。
  const impulseAxesLoad = impulseAxesOrGap(snapshotRawBefore);
  const pipeline = await runSnapshotTurn(
    // 段 15 的语义判据＝**同一份**产品模型端口（与 `runTurn` 里 `deps.semantic ?? createSemanticFilterFromModel(llm)` 同源）。
    // 断面文件＝调用方给的 `config.snapshotPath`（缺省＝既有 `SNAPSHOT_FILE`：不传就与改前逐字相同）——
    //   该字段本就是「断面文件」的注入点（见 `UiApiConfig.snapshotPath`），自测/换盘时不必再靠近真实断面。
    {
      clock: config.clock,
      // 〔档位表〕带关键帧库的那一份（适配层读语料建好；core 不读盘）
      salienceReading: productSalienceWithKeyframes(),
      // 〔计时〕段间耗时打到 stderr（只读数，不改行为）
      ...({ onSegmentTiming: (id: string, ms: number) => { stderr.write(`[pipe-seg] ${id}=${String(ms)}ms\n`); } } as unknown as Record<string, never>),
      semantic: (() => {
      const filter = createSemanticFilterFromModel(turnLlm, deadlineEpochSeconds, promptEnv ?? undefined);
      return {
        judge: async (request) => {
          stderr.write('[wall-judge] source=pipeline\n');
          return await judgeOnce(`wall:${request.payload}`, Date.now(), () => filter.judge(request));
        },
      };
    })(),
      ...(config.snapshotPath === undefined ? {} : { snapshotFile: config.snapshotPath }),
      // **U2**：段 5 的评价调用也走统一层（`deps.appraisal` 是既有槽位）。
      // **F1**：可选项只有 `prompts`（`core/pipeline.ts:450` 只在给了时才 spread）；`llm` 恒给——
      // 改前 env 无模型名（`promptEnv===null`）⇒ 整个 `appraisal` 槽位被摘掉 ⇒ s5 无 dims ⇒ s6 missing
      // ⇒ 回合缓存 `pushes`／`composed` 空 ⇒ `core/trace-store.ts:85` 写入校验抛 ⇒ `POST /turn` 500。
      appraisal: { llm: turnLlm, ...(promptEnv === null ? {} : { prompts: promptEnv }) },
      // **H12·W**：写入口真的接上（改前这一格被 `EntryPipelineDeps` 的类型 `Pick` 排除，产品链上从不执行）。
      subconscious: subconsciousWire,
      // 〔H93·cw〕觉醒度的注入**只穿透**：调用方给了才用（切点／边界／两保底时长／本轮测量值全由它给）。
      // 不给（产品默认）⇒ 上一行的 `Pick` 之外这一格缺席 ⇒ `core/pipeline.ts` 走 `not-injected`
      // ⇒ 出话层不判「回不回」⇒ 与改前逐字相同。本行**不填任何数**。
      ...(config.awareness === undefined ? {} : { awareness: config.awareness }),
      // 〔H94·cw2〕认知层的注入**只穿透**：调用方给了才用（`CognitionState`＋槽位全由它给）。
      // 不给（产品默认）⇒ 这一格缺席 ⇒ `core/pipeline.ts` 不产认知段 ⇒ 提示词与改前逐字相同。
      ...(config.cognition === undefined ? {} : { cognition: config.cognition }),
      // 〔H254〕初始化侧那两份值**只穿透**：给了才用（`entry-pipeline.ts:withInitProducts` 装进快照），
      // 不给 ⇒ 快照原样、段 6 的静息仍由 `preset-feed` 那条腿给 ⇒ 与改前逐字相同。本行不填任何数。
      ...(config.initProducts === undefined ? {} : { initProducts: config.initProducts }),
      // 〔R77〕**这一轮的世界行**：从盘上那条现实天气记录／状态文件的种子现算，再交回管道当 s4 的世界断面
      // ⇒ 提示词第七段「她所在之处」就是这一行（同步＝是含城市名与实际天气；不同步只有天气与时段两段）。
      // 〔R116〕**改前那种「她所处」的措辞已删**（`team/DECISIONS-xinyun.md` #54）：她不在任何天气里。
      // R77 原文留档在 `app/reports/REVIEW-R116-weather-clarify.md`。
      // 〔R117〕**人称改第三人称**（所有者逐字：「用户的位置和天气」）⇒ 世界行只描述用户：
      // 「用户的位置：<city>；用户的天气：<weather>；现在：<时段>」（见 `_tmp/r117/line.md`）。
      // 取数口永不抛；拿不到线（没有种子又没有记录）⇒ 返回 null ⇒ 不改写断面（不拿假值顶）。
      worldLine: (): string | null => {
        try {
          const reading = turnWorldLineOf({
            clock: config.clock,
            cacheRoot: config.cacheRoot ?? MAIN_CACHE_ROOT,
            statePath: config.statePath,
          });
          return reading.line === null ? null : reading.line.text;
        } catch {
          return null;
        }
      },
      // 〔R02〕**s5 走 act 档（产品口径）**：`team/spec-emotion-chain-v2.md` §1「句子先判成行为、行为直接查矩阵
      // 得推动量；评价六维在主链上标为过时」。改前这一格被 `EntryPipelineDeps` 的类型 `Pick` 排除 ⇒
      // `core/pipeline.ts:1048` 的 `if (deps.actDelta === true)` 在产品路径上恒假 ⇒ 判行／矩阵／感受／增益／期待
      // 五段一次都不执行（只有 `scripts/h237-*`／`h251-*` 仪器在跑）。此处**只开开关、装箱数据件**：
      // - `actData`：装载口＝`entry-pipeline.ts:actDataOf()`（懒加载一次；缺文件／形状不符 ⇒ 装载即抛）；
      // - 感受层的状态（`actFeel`）由 `runSnapshotTurn` 从断面组装（本行不填任何数）。
      actDelta: true,
      actData: actDataOf(),
      // 〔R71·#39〕**感情推动幅度表**（`app/data/affection-impulse.json`）：给了 ⇒ s7 用「本轮行为＋力度」
      // 查出该事件的逐感情维幅度，作为**又一条染色**落进 `affectionStep`（读数 `s7.value.step.impulse`）。
      // 装载即校验（缺事件／缺格／非有限数 ⇒ 抛并点名）；这条腿与「回归量／漂移量／冲击位移」并列，互不替代。
      // 〔R81·⑤〕**文件不在 ⇒ 这一格缺席**（`table:null`）：s7 记「幅度表未载」＋ gap，Δ 只剩回归／漂移腿。
      ...(impulseLoad.table === null ? {} : { impulseTable: impulseLoad.table }),
      // 〔B-40〕档宽的轴：**只在轴齐时**才传（缺轴 ⇒ 这一格缺席 ⇒ s7 按中位人那一档记档数并点名缺什么）。
      ...(impulseAxesLoad.axes === null ? {} : { impulseAxes: impulseAxesLoad.axes }),
      // 〔R67〕**语言经验表进评价层**：`core/pipeline.ts` 的 s5 在判行前先 `lookup` 一次——
      // 强命中 ⇒ 用该条的读数参与推动（有 `effect.emotion` 直接给推动量，只有 `style` 则压成 0 推动），
      // 弱命中 ⇒ 只记 `cognitionWeakHint`（**不产生推动**，既有口径不改）。
      cognitionLayer: lexiconLayer,
      // 〔R50·①〕**初始化参数接线**（读得到断面 `initParams` 才有这两格）：
      //   `dynamicsParams` ⇒ s6 走「按 Δt 的指数回落」那条分支（P1＝β 刚度、P2＝λ 回落、resting＝十维基线）；
      //   `initProducts` ⇒ 段 6 的静息与段 7 的感情基线用初始化侧那一份（逐维含人格端点表系数）。
      ...initWire,
      // 〔R68〕**增益的人格半边**（`deps.personaParams` ← `initParams.personaAxes`）：供上了才传；
      //   一项都没供上 ⇒ 不传这一格（增益链把四根性格轴逐条记成「参数 per_xxx 无值」，
      //   读数见 s5 的 `actPush.modulation.skipped`——**缺就报缺，不拿中性值顶**）。
      ...personaWire,
    },
    // `W5`：**世界形状**随 `feed` 进快照（形状⇒状态由 `worldAt` 每轮刷新；注入只收段 4 的感知文本）。
    // 〔R60〕驱动维的值（`aff_longing`）随快照进 s7：有值才传，缺（无可算输入）⇒ 一格不传。
    {
      ...turnInput,
      feed,
      // 〔R62〕**窗口判定 ⇒ 感情推动**（§9.3 偏移量腿的输入）：只有「持续偏高＋未被安抚」两条件在某一情绪维
      // 同时成立、且落到她的感情区间上时才有值；没有（或四根线缺参数）⇒ 一格不传（s7 的 `drift.applied=false`
      // 并带原话 gap，回归腿照旧）——不拿当前值／基线顶。
      ...(windowStatWire.stat === null ? {} : { windowStat: windowStatWire.stat }),
      // 〔R110·B-37／E-1〕**沉淀层的落点偏移**（六维）：算出了才传；缺输入（`settle:null`）⇒ 一格不传
      // ⇒ s7 的 `step.settle.applied=false` 并带原话「沉淀层没给这一轮的 settle」（目标仍是 `base`，不按 0 顶）。
      ...(sedimentWire.settle === null ? {} : { affectionSettle: sedimentWire.settle }),
      ...readPipelineBlocks(body?.pipeline),
      ...(expectationAdvance?.driverValues === null || expectationAdvance?.driverValues === undefined
        ? {}
        : { driverValues: expectationAdvance.driverValues }),
      // 〔R87〕**期待结账的信任位移**：有（新定论且位移非零）才传；没有（悬着／没结账）⇒ 一格不传
      // ⇒ s7 的 `step.expectation.applied=false` 并带原话「这一轮没有期待结账」（不按 0 顶）。
      ...(expectationAdvance?.trustDelta === null || expectationAdvance?.trustDelta === undefined
        ? {}
        : { expectationTrust: expectationAdvance.trustDelta }),
    },
  );

  return { ...args.state, delivery, promptEnv, wireWorld, expressionState, addressFrameReading, addressFrameNotes, expressionStateWithAddress, selfViewLine, selfViewGap, nowSeconds, expectationAt, expectationCharterMode, expectationAxesOf, expectationAdvance, expectationPromise, expectationGap, impulseAxesLoad, pipeline };
}

export type TurnRoundState3 = Awaited<ReturnType<typeof turnRoundPipeline>>;
