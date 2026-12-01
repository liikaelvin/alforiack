/**
 * adapters/memory-record-file.ts —— 〔memory-v2·N2〕**行式剧本的写盘口（唯一 I/O 点）**
 *
 * ⚠️ 命名说明：本件**不是** `adapters/record-file.ts`（那个是阶段-1 的证据记录口
 * `writeRecordFile`，与记忆无关）。§11.1 里写的「`core/memory/record.ts`」在 core 侧没有重名，
 * 但 adapters 侧的 `record-file.ts` 已被占用 ⇒ 记忆剧本的写口取 `memory-record-file.ts`。
 *
 * 形状与行文本的唯一出处是 `core/memory/record.ts`（纯函数）；本件只做一件事：
 * 把**已经拼好的行**追加进当天那份剧本 `app/runtime/records/<YYYY-MM-DD>.md`。
 *
 * ## 为什么写在 adapters（不写在 core）
 * `core/memory/**` 现在零 fs 写调用——`diary-write.ts` 文件头逐字写着 H37 的处置
 * 「本件**不再有任何 fs 写调用**（`mkdirSync`／`writeFileSync`／`renameSync` 三条已随 `fsWriteText` 搬进」
 * adapters。剧本是**运行时数据件**（与 `topic-store.json` 同级），所以写口与
 * `topic-store-file.ts` 一样落在 adapters。
 *
 * ## 纪律
 * - **追加，不覆写**：只往后接（剧本是历史；历史不许改）；
 * - **先建目录**：`app/runtime/records/`，`mkdirSync(recursive)` 幂等；
 * - **空行不进盘**：过滤掉空串后一条不剩 ⇒ 不建文件、返回 0 行（不落空文件）；
 * - **失败往上抛**：调用方决定这一轮怎么处置（`/turn` 的处置是「不让整轮 500」，见 `ui-api.ts`）。
 */
import fs from 'node:fs';
import path from 'node:path';

import { recordDayKeyOf, recordFileNameOf, workRecordLineOf, type RecordAppendReading } from '../core/memory/record.js';

/** 剧本目录（相对 cwd；与 `topic-store.json` 同一套相对路径口径）。 */
export const MEMORY_RECORD_DIR = 'app/runtime/records';

/** `appendRecordLines` 的入参。 */
export interface MemoryRecordWriteInput {
  /** 这一批行发生的时刻（epoch 秒）：只用于**选当天的文件**，不写进行文本。 */
  readonly atEpochSeconds: number;
  /** 已经拼好的行（`core/memory/record.ts` 的五个构造器给的成品；空串会被过滤掉）。 */
  readonly lines: readonly string[];
  /** 目录（缺省 `MEMORY_RECORD_DIR`；自检／夹具换盘用）。 */
  readonly dir?: string;
}

/** 追加一批行到当天剧本；返回这一次的读数（写了几行、落在哪个文件）。 */
export function appendRecordLines(input: MemoryRecordWriteInput): RecordAppendReading {
  const dir = input.dir ?? MEMORY_RECORD_DIR;
  const dayKey = recordDayKeyOf(input.atEpochSeconds);
  const file = path.join(dir, recordFileNameOf(dayKey));
  if (!Array.isArray(input.lines)) {
    throw new Error(`[memory-record-file] lines 须为数组：${JSON.stringify(input.lines)}`);
  }
  const lines = input.lines.filter((line) => typeof line === 'string' && line.trim() !== '');
  if (lines.length === 0) {
    // 一条都不剩 ⇒ 不建文件、不落空行（空剧本不算「记过了」）。
    return Object.freeze({ file, lines: 0, chars: 0 });
  }
  fs.mkdirSync(dir, { recursive: true });
  const text = `${lines.join('\n')}\n`;
  fs.appendFileSync(file, text, 'utf8');
  return Object.freeze({ file, lines: lines.length, chars: text.length });
}

/**
 * 〔memory-v2·R7〕**一批**工具行：同一批里同一个工具只写一行（去重）。
 *
 * 为什么要去重：抄写子智能体一次回**十条** `propose_entry` 是常事（实测 `_tmp/g4/route-run` 的剧本里
 * 一次落过 10 行一模一样的 `角色[工作：propose_entry]`）。§9.1 的「行」是**一条记忆**的粒度，
 * 不是「一次子请求」的粒度 ⇒ 同一批同一个工具标识只留一行，排序按首次出现（可复现）。
 *
 * 失败不抛（同 `tryRecordToolLine` 的理由：主流程已经成功了）。
 */
export function tryRecordToolLines(input: {
  readonly tools: readonly string[];
  readonly atEpochSeconds: number;
  readonly dir?: string;
}): RecordAppendReading | null {
  try {
    const seen = new Set<string>();
    const lines: string[] = [];
    for (const tool of input.tools) {
      if (seen.has(tool)) continue;
      seen.add(tool);
      lines.push(workRecordLineOf(tool)); // 空串／坏标识在这里抛 ⇒ 落到下面的 catch（整批不写）
    }
    return appendRecordLines({
      atEpochSeconds: input.atEpochSeconds,
      lines,
      ...(input.dir === undefined ? {} : { dir: input.dir }),
    });
  } catch {
    return null;
  }
}

/**
 * 〔memory-v2·R7〕**只记一行、不发页面块**的工具行（`handoff`／`propose_entry` 这类）。
 *
 * 为什么单独一支：§9.3 要的是「当轮剧本里留一行（带工具标识），不能只当页面动画」；
 * 它**没有**要求这些工具也变成页面上的动画块。`emitToolBlock` 是**页面**通道
 * （`turn-progress.ts` 的「只读、不写盘」纪律），所以这两件工具**不往页面加块**，
 * 只往剧本里写一行 —— 页面行为一个字不变，剧本里却留得下痕迹。
 *
 * **失败不抛**：调它的地方都是「主流程已经成功了」的收尾（找人已送出／抄写已落库），
 * 丢一行记录不该让那件事反过来判失败。失败 ⇒ 返回 `null`，由调用方决定要不要记读数。
 */
export function tryRecordToolLine(input: {
  readonly tool: string;
  readonly atEpochSeconds: number;
  readonly dir?: string;
}): RecordAppendReading | null {
  try {
    return appendRecordLines({
      atEpochSeconds: input.atEpochSeconds,
      lines: [workRecordLineOf(input.tool)],
      ...(input.dir === undefined ? {} : { dir: input.dir }),
    });
  } catch {
    return null;
  }
}
