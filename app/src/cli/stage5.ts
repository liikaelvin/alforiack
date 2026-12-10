/**
 * cli/stage5.ts —— **阶段 5 场景运行器**(适配层)
 *
 * 一次调用 ＝ 一次**离线场景**(假时钟驱动,零真实定时器):
 * ① 写入一条记忆 → 推进 `Δt` → **同一次检索**里取回它;
 * ② 按 **24h** 推进日历,逐个触发日记流程(触发计数可见);
 * ③ **事后推断**断档(触发时**不写**没来的日子)⇒ 三态可见;
 * ④ 补写一天,验证**痕迹仍在**;
 * ⑤ 边界:一次「重读」＝**追加一次用法时刻**(激活值随和式变化),**记忆条目数不变**;
 * ⑥ 写出留档(逐字节可比较)。
 *
 * 退出码:0 成功 · 2 用法错 · 4 输入错。
 */

import { readFileSync } from 'node:fs';
import { argv, exit, stderr, stdout } from 'node:process';

import { writeRecordFile } from '../adapters/record-file.js';
import { C_SECTION_IMPACT_NOTE, INJECTION_FORM_VERSION, TEAM_INVENTED_FIELDS_NOTE } from '../core/provenance.js';
import { diarySummary, dayKey, inferGaps, backfill as diaryBackfill, trigger24h } from '../core/diary/index.js';
import { TIMEZONE_SPLIT_STUB, GAP_TRACE } from '../core/diary/index.js';
import { markUsed, memoryCount, requireActivation, retrieve, writeMemory, THRESHOLD_KIND } from '../core/memory/library.js';
import type { DiaryEntry, DiaryTriggerRecord, Stage5RunRecord } from '../types/memory.js';

/** 「重读」观测点相对「使用时刻」的偏移(小时)—— 见 §⑤ 的脚本层口径注。 */
const REREAD_OBSERVATION_HOURS = 1;

const USAGE = `阶段 5 场景运行器(记忆 ＋ 日记;纯代码 · 零真实定时器)

用法:
  node app/dist/cli/stage5.js --fixture <场景夹具.json> [--record <留档.json>]

说明:
  --fixture  场景夹具(**测试输入 · 非产品数值**:阈值/初始激活值/半衰期/使用增益/日历/时区)
  --record   写出留档(逐字节可比较;两次独立进程应完全相同)
退出码:0 成功 · 2 用法错 · 4 输入错。`;

class CliError extends Error {
  readonly exitCode: number;
  constructor(exitCode: number, message: string) {
    super(message);
    this.exitCode = exitCode;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function main(args: readonly string[]): number {
  const raw: Record<string, string | true> = {};
  for (let i = 0; i < args.length; i += 1) {
    const token = args[i];
    if (!token.startsWith('--')) throw new CliError(2, `无法识别的参数:${token}`);
    const key = token.slice(2);
    const next = args[i + 1];
    if (next === undefined || next.startsWith('--')) raw[key] = true;
    else {
      raw[key] = next;
      i += 1;
    }
  }
  if (raw['help'] === true || args.length === 0) {
    stdout.write(`${USAGE}\n`);
    return 0;
  }
  const fixturePath = raw['fixture'];
  if (typeof fixturePath !== 'string') throw new CliError(2, '缺少参数 --fixture(见 --help)');

  let fixture: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(readFileSync(fixturePath, 'utf8').replace(/^\uFEFF/, ''));
    if (!isRecord(parsed)) throw new Error('夹具必须是对象');
    fixture = parsed;
  } catch (error) {
    throw new CliError(4, `读不到/解析不了夹具(${error instanceof Error ? error.message : String(error)})`);
  }

  const memory = fixture['memory'];
  const timezone = fixture['timezone'];
  const days = fixture['days'];
  if (!isRecord(memory) || !isRecord(timezone) || !Array.isArray(days) || days.length === 0) {
    throw new CliError(4, '夹具必须含 memory / timezone / days(且 days 非空)');
  }
  const offsetHours = Number(timezone['offsetHours']);
  const startDate = String(fixture['startDate']);
  const config = {
    retrievalThreshold: Number(memory['retrievalThreshold']),
    initialActivation: Number(memory['initialActivation']),
    activationDecayExponent: Number(memory['activationDecayExponent']),
    usageBoost: Number(memory['usageBoost']),
  };
  const deltaHours = Number(memory['deltaHours']);
  const highThreshold = Number(memory['highThresholdNegativeControl']);
  if (!(config.activationDecayExponent > 0)) {
    throw new CliError(4, `R9:衰减参数 d 必须为正(记忆系统 L256 只给符号、数值未载 ⇒ 走夹具),收到 ${config.activationDecayExponent}`);
  }
  if (!(days.length > 0)) throw new CliError(4, 'R9:days 必须非空');

  // 起始时刻 ＝ 起始日**本地零点**(按夹具时区偏移;不读真实时钟)
  const startEpochSeconds =
    Date.UTC(Number(startDate.slice(0, 4)), Number(startDate.slice(5, 7)) - 1, Number(startDate.slice(8, 10))) - offsetHours * 3600;

  // ① 写入 → 推进 Δt → 同一次检索里取回
  const writtenText = '她说过的一件事。';
  let memoryLibrary = writeMemory([], { id: 'mem-001', text: writtenText, atEpochSeconds: startEpochSeconds }, config);
  const retrievalAt = startEpochSeconds + deltaHours * 3600;
  /**
   * **背景记忆进检索池**（`retrieve` 第 4 参）：触发词表＋裁定「高」对应的**数值**只从夹具读
   * （测试输入；代码里不落数、不给默认值）。夹具无 `background` ⇒ 不传（检索语义不变）。
   * `input` 绑定本轮写入正文——相关性判定必须针对真实进去的那句话。
   */
  const backgroundRaw = fixture['background'];
  const background = isRecord(backgroundRaw)
    ? {
        input: writtenText,
        triggers: (Array.isArray(backgroundRaw['triggers']) ? backgroundRaw['triggers'] : []).map((word) => String(word)),
        activation: Number(backgroundRaw['activation']),
      }
    : undefined;
  const retrieval = retrieve(memoryLibrary, retrievalAt, config, background);
  const highThresholdRetrieval = retrieve(memoryLibrary, retrievalAt, { ...config, retrievalThreshold: highThreshold }, background);

  // ② 24h 推进 ＋ 触发(她没来的日子:**不写任何东西**)
  let diary: readonly DiaryEntry[] = [];
  const triggers: DiaryTriggerRecord[] = [];
  let triggerCount = 0;
  days.forEach((dayRaw, index) => {
    if (!isRecord(dayRaw)) throw new CliError(4, `days[${index}] 必须是对象`);
    const at = startEpochSeconds + (index + 1) * 24 * 3600;
    const date = dayKey(at, offsetHours);
    const outcome = trigger24h(diary, {
      atEpochSeconds: at,
      date,
      sheCame: dayRaw['sheCame'] === true,
      text: typeof dayRaw['text'] === 'string' ? dayRaw['text'] : '',
    });
    diary = outcome.library;
    triggers.push(outcome.record);
    if (outcome.record.fired) triggerCount += 1;
  });
  const diaryBeforeInference = diarySummary(diary);

  // ②b **「未到点不触发」的直接观测段**(消费夹具的 `undueSegment`;在**独立**日记库上驱动)
  //     边界规则与 `days` 循环**同一套**:第 k 个边界在 `start + k·24h`。
  const segmentRaw = fixture['undueSegment'];
  if (!isRecord(segmentRaw)) {
    throw new CliError(4, 'R9:夹具必须含 undueSegment(「未到点不触发」的直接观测段)');
  }
  const segAdvanceHours = Number(segmentRaw['advanceHours']);
  const segContinueHours = Number(segmentRaw['continueToFirstBoundaryHours']);
  if (!(segAdvanceHours > 0) || !(segAdvanceHours < 24)) {
    throw new CliError(4, `R9:undueSegment.advanceHours 必须在 (0,24) 内,收到 ${segAdvanceHours}`);
  }
  if (!(segAdvanceHours + segContinueHours === 24)) {
    throw new CliError(4, `R9:续推应恰好补到首个 24h 边界(${segAdvanceHours}+${segContinueHours}≠24)`);
  }
  /** 在 [from, to] 内、按 `start + k·24h` 的规则,越过了哪些边界。 */
  const boundariesBetween = (fromEpochSeconds: number, toEpochSeconds: number): readonly number[] => {
    const crossed: number[] = [];
    let k = Math.floor((fromEpochSeconds - startEpochSeconds) / 86400) + 1;
    while (startEpochSeconds + k * 86400 <= toEpochSeconds) {
      crossed.push(k);
      k += 1;
    }
    return crossed;
  };
  let segmentDiary: readonly DiaryEntry[] = [];
  let segmentTriggerCount = 0;
  const segmentEnd = startEpochSeconds + segAdvanceHours * 3600;
  const segmentBoundaries = boundariesBetween(startEpochSeconds, segmentEnd);
  for (const k of segmentBoundaries) {
    const at = startEpochSeconds + k * 86400;
    const outcome = trigger24h(segmentDiary, { atEpochSeconds: at, date: dayKey(at, offsetHours), sheCame: true, text: '' });
    segmentDiary = outcome.library;
    segmentTriggerCount += 1;
  }
  const continuedBoundaries = boundariesBetween(segmentEnd, startEpochSeconds + 86400);
  let continuedTriggerCount = 0;
  for (const k of continuedBoundaries) {
    const at = startEpochSeconds + k * 86400;
    const outcome = trigger24h(segmentDiary, { atEpochSeconds: at, date: dayKey(at, offsetHours), sheCame: true, text: '' });
    segmentDiary = outcome.library;
    continuedTriggerCount += 1;
  }
  const undueSegmentResult = {
    declaredDurationHours: segAdvanceHours,
    boundariesCrossedInSegment: segmentBoundaries.length,
    triggerCountInSegment: segmentTriggerCount,
    diaryEntriesCreatedInSegment: segmentDiary.length - continuedTriggerCount,
    continuedHours: segContinueHours,
    boundariesCrossedAfterContinue: continuedBoundaries.length,
    triggerCountAfterContinue: continuedTriggerCount,
    note: '本段在**独立日记库**上驱动(不影响 days 的 4 次触发);续推段的触发用「她来了/空文本」的驱动性输入,属驱动选择、不是产品语义',
  };

  // ③ 事后推断断档(只用**已过去的日期**)
  const pastDates = days.map((_, index) => dayKey(startEpochSeconds + (index + 1) * 24 * 3600, offsetHours));
  diary = inferGaps(diary, pastDates);
  const diaryAfterInference = diarySummary(diary);

  // ④ 补写一天:状态变「有内容」,但**痕迹仍在**
  const backfillRaw = fixture['backfill'];
  let diaryAfterBackfill = diaryAfterInference;
  if (isRecord(backfillRaw)) {
    const offset = Number(backfillRaw['offsetDays']);
    const date = pastDates[offset];
    if (date !== undefined) {
      diary = diaryBackfill(diary, date, String(backfillRaw['text']));
      diaryAfterBackfill = diarySummary(diary);
    }
  }

  // ⑤ 边界:一次「重读」= **追加一次用法时刻**(激活值＝幂律和式 ⇒ 可观察),**条目数不变**
  const memoryCountBeforeReread = memoryCount(memoryLibrary);
  const activationBeforeReread = requireActivation(memoryLibrary, 'mem-001', retrievalAt, config);
  /**
   * ⚠️ 脚本层口径(**不是公式的**):资产把 `t_j` 定义为「第 j 次使用**以来**经过的时间」(L256),
   * 「刚用过的那一刻」⇒ `t_j = 0`,幂律项无定义(本实现拒收 ⇒ 抛错)。
   * 故「使用」记在 `retrievalAt`,而**观测/重读落在其后的一个固定时长上**(`t = 1h > 0`),
   * 这正是「隔一段能想起」的形状 —— **不给公式加任何基线偏移或小量**。
   */
  const rereadObservedAt = retrievalAt + REREAD_OBSERVATION_HOURS * 3600;
  memoryLibrary = markUsed(memoryLibrary, ['mem-001'], retrievalAt, config.usageBoost);
  const activationAfterReread = requireActivation(memoryLibrary, 'mem-001', rereadObservedAt, config);
  const memoryCountAfterReread = memoryCount(memoryLibrary);

  const record: Stage5RunRecord = {
    recordVersion: 1,
    memoryConfig: { ...config, thresholdKind: THRESHOLD_KIND },
    recallScenario: { writtenId: 'mem-001', deltaHours, retrieval },
    triggers,
    triggerCount,
    undueSegmentResult,
    diaryBeforeInference,
    diary: diaryAfterInference,
    diaryAfterBackfill,
    memoryCountBeforeReread,
    memoryCountAfterReread,
    activationBeforeReread,
    activationAfterReread,
    modelCallCount: 0,
    zeroTokenScope: '阶段 5 相关代码(core/memory/** ＋ core/diary/** ＋ 本 CLI);不含全 app/src 字面全集',
    shapeStatus: {
      timezoneSplit: TIMEZONE_SPLIT_STUB,
      consolidationThreshold: '桩 · 巩固门槛未载(待回查确认)⇒ 本轮不实现巩固判定',
      registeredAs: '阶段 5 收尾前必补转述/定值(阈值数值 · 时区口径 · 巩固门槛)',
    },
    teamInventedFields: TEAM_INVENTED_FIELDS_NOTE,
    injectionFormVersion: `${INJECTION_FORM_VERSION};${C_SECTION_IMPACT_NOTE}`,
    provenance: {
      inputs: '阈值/初始激活值/**衰减参数 d**/使用增益/日历/时区 ⇒ 全部来自夹具(**测试输入 · 非产品数值**)',
      notProductData: '本产出的输入均为测试输入;断档为**事后推断**的第三态,非实时记录',
    },
  };

  stdout.write(`[stage5] 阈值=${config.retrievalThreshold}(${THRESHOLD_KIND})\n`);
  stdout.write(`[stage5] Δt=${deltaHours}h ⇒ 检索召回 ${retrieval.recalled.length}/${retrieval.considered} 条;高阈值负控制召回=${highThresholdRetrieval.recalled.length}\n`);
  stdout.write(`[stage5] 24h 触发计数=${triggerCount};断档条数=${diaryAfterInference.filter((entry) => entry.state === '断档').length};补写后痕迹仍在=${diaryAfterBackfill.some((entry) => entry.trace !== '')}\n`);
  stdout.write(
    `[stage5] 未到点不触发(直接观测):段时长=${undueSegmentResult.declaredDurationHours}h ⇒ 越过边界=${undueSegmentResult.boundariesCrossedInSegment}、触发=${undueSegmentResult.triggerCountInSegment};续推 ${undueSegmentResult.continuedHours}h ⇒ 越过=${undueSegmentResult.boundariesCrossedAfterContinue}、触发=${undueSegmentResult.triggerCountAfterContinue}\n`,
  );
  stdout.write(`[stage5] 重读:激活 ${activationBeforeReread.toFixed(6)} → ${activationAfterReread.toFixed(6)};记忆条目数 ${memoryCountBeforeReread} → ${memoryCountAfterReread}\n`);
  stdout.write(`[stage5] 断档痕迹样例=${GAP_TRACE.slice(0, 24)}…\n`);
  if (typeof raw['record'] === 'string') writeRecordFile(raw['record'], record);
  return 0;
}

try {
  exit(main(argv.slice(2)));
} catch (error) {
  if (error instanceof CliError) {
    stderr.write(`[cli] ${error.message}\n`);
    exit(error.exitCode);
  }
  stderr.write(`[cli] 未预期错误:${error instanceof Error ? error.message : String(error)}\n`);
  exit(1);
}
