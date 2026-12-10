/**
 * adapters/checklist-wire.ts —— **检查单的装配侧**（唯一碰盘的检查单代码）〔B-29〕
 *
 * ## 分工
 * `core/checklist/checklist.ts` 是纯件：列清单／打勾／报警／轨迹，**零 I/O、零读钟**。
 * 本件只做三件事：
 * 1. **取料**：从 `WiredMain` 现取两份分派表（`wiring().dispatch`／`carrierDispatch`）与模块契约
 *    （`modules()`），从 `PumpReport`／`steps.jsonl` 现取这一轮的事实 —— 全部原样搬，不加工；
 * 2. **调纯件**（`checklistItemsOf` → `checklistOf`）；
 * 3. **落地**：一行 JSON 追加到 `app/runtime/trace/checklist.jsonl`（`.tmp` 不需要——追加一行一次 write）；
 *    红行同时经 `log` 报出去（**不许静默**：漏项只写文件不报，等于没有报警）。
 *
 * ## 为什么在装配层而不是 main 内
 * 检查单要的是「分派表 vs 实际跑了谁」这份**对照**，两样在装配层都拿得到（`wiring()`／`pump` 的 report）；
 * 放进 main 就要在 main 里加第二份「应该跑谁」的口径 —— 那正是简报禁止的「检查单里做判断」的反面。
 * main 的口径因此一字不动：它只管跑、发号、前移游标。
 *
 * ## 不做什么
 * 不读钟（`at`／`seq` 从信号上搬）、不改状态（不写缓存片区、不动游标）、不抛业务错
 * （漏项是**读数**，不是异常：调用方要不要因此拒绝，另案）。
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';

import { checklistItemsOf, checklistOf, checklistRecordOf, type ChecklistRun, type ChecklistSources } from '../core/checklist/checklist.js';
import { readStepTrace } from '../core/trace/step-trace.js';
import type { PumpReport, WiredMain } from '../core/main.js';
import type { Signal } from '../core/events.js';

/** 落地路径（工作区根相对，与 `steps.jsonl` 同一套相对口径）。 */
export const CHECKLIST_TRACE_FILE = 'app/runtime/trace/checklist.jsonl';

/** 本件要读的两份事实来源 ＋ 落地口（全部可注入：门禁／自跑指到 `_tmp/**`）。 */
export interface ChecklistWireConfig {
  /** 逐条 trace 的读点（缺省＝`core/trace/step-trace.ts:STEP_TRACE_FILE`）。 */
  readonly stepsFile?: string;
  /** 检查单轨迹的落点（缺省＝{@link CHECKLIST_TRACE_FILE}）。 */
  readonly file?: string;
  /** 红行报出去的口（缺省：不报——只落文件；产品装配给 `config.log`）。 */
  readonly log?: (line: string) => void;
}

/** 一次「起飞前清单 ＋ 落地打勾」的结果（装配层拿它决定报什么；不改 main 的行为）。 */
export interface ChecklistPass {
  readonly run: ChecklistRun;
  /** 这一条信号上**必须**的清单（起飞前的那份，未打勾；读数用）。 */
  readonly planned: readonly { readonly moduleId: string; readonly required: boolean }[];
}
const dirOf = (file: string): string => {
  const cut = Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\'));
  return cut <= 0 ? '.' : file.slice(0, cut);
};

/** 追一行（目录按需建；写失败**抛**——检查单落不下去是装配问题，不许静默当成没漏）。 */
function appendLine(file: string, line: string): void {
  const dir = dirOf(file);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  appendFileSync(file, `${line}\n`, 'utf8');
}

/** 一条已入队的信号（`seq`／`at` 都由 main／触发器给；本件只搬）。 */
export interface KnownSignal {
  readonly id: string;
  readonly trace: { readonly seq: number; readonly at: number };
}

/**
 * **造一张检查单桌**：绑定一只 main 的两份表（表在建库后不再变，取一次即够）。
 *
 * `main.wiring()` 每次调用都重算对象；本件只取它的 `dispatch`／`carrierDispatch` 与 `modules()`，
 * 不缓存 main 的任何行为（跑还是 main 跑）。
 */
export function createChecklistDesk(main: Pick<WiredMain, 'wiring' | 'modules' | 'dispatchTable'>, config: ChecklistWireConfig = {}) {
  const wiring = main.wiring();
  const sourcesBase: Omit<ChecklistSources, 'signal'> = {
    // 主分派表（`Main.dispatchTable()`）：信号 id → 该信号上登记的模块 id ⇒ 清单的**必须**项。
    dispatch: main.dispatchTable() as Readonly<Record<string, readonly string[]>>,
    // 只按承载信号监听的模块 ⇒ 清单的**可选**项（列出来、不计漏项）。
    carrierOnly: wiring.carrierOnly.map((row) => ({ id: row.id, carriers: [...row.carriers] as readonly string[] })),
    modules: main.modules(),
  };
  const stepsFile = config.stepsFile;
  const file = config.file ?? CHECKLIST_TRACE_FILE;
  const log = config.log;

  /** 本条信号的逐步 trace 行（文件不在 ⇒ 空集：耗时/条数写 `null`，不填 0）。 */
  const stepsOf = (seq: number) => readStepTrace(stepsFile).rows
    .filter((row) => row.seq === seq && row.step === 'handle')
    .map((row) => ({ module: row.module, ms: row.ms, wrote: row.wrote, error: row.error, at: row.at }));

  const one = (input: {
    readonly signalId: string;
    readonly seq: number | null;
    readonly at: number | null;
    readonly ranModules: readonly string[];
    readonly steps: readonly { readonly module: string; readonly ms: number; readonly wrote: number | null; readonly error: string | null }[];
    readonly pumpError: string | null;
    readonly skippedByCursor: boolean;
  }): ChecklistRun => {
    const run = checklistOf({
      items: checklistItemsOf({ ...sourcesBase, signal: input.signalId }),
      signal: input.signalId,
      seq: input.seq,
      at: input.at,
      actual: {
        ranModules: input.ranModules,
        steps: input.steps,
        pumpError: input.pumpError,
        skippedByCursor: input.skippedByCursor,
      },
    });
    try {
      appendLine(file, JSON.stringify(checklistRecordOf(run)));
    } catch (error) {
      // 落不下去 ⇒ 抛（装配问题不当读数吞掉）；但先把红行报出去，别让报警跟着一起丢。
      for (const alarm of run.alarms) log?.(`${alarm}（检查单落盘失败：${error instanceof Error ? error.message : String(error)}）`);
      throw error;
    }
    for (const alarm of run.alarms) log?.(`[checklist] ${alarm}`);
    return run;
  };

  return {
    /** 起飞前的那份清单（不落地、不打勾；读数用）。 */
    planOf(signalId: string): readonly { readonly moduleId: string; readonly required: boolean }[] {
      return checklistItemsOf({ ...sourcesBase, signal: signalId }).map((item) => ({ moduleId: item.moduleId, required: item.required }));
    },
    /**
     * **一次 pump 之后**：对**每一条处理过的信号**对照「分派表 vs 真跑了谁」打勾、落轨迹、报红；
     * 已入队但没进 `processed` 的信号（游标已越过）另记一行「整条跳过」。
     *
     * @param input.report pump 的回报（`null`＝pump 没跑起来 ⇒ 对已入队的信号逐条记「没跑」）
     * @param input.signals 本次入队的信号（用来发现「入队了但没处理」——游标已越过的那种）
     */
    close(input: { readonly report: PumpReport | null; readonly signals?: readonly KnownSignal[] }): readonly ChecklistRun[] {
      const report = input.report;
      const runs: ChecklistRun[] = [];
      const processed = report === null ? [] : report.processed;
      for (const row of processed) {
        const steps = stepsOf(row.seq);
        runs.push(one({
          signalId: row.id,
          seq: row.seq,
          at: steps[0]?.at ?? null,
          ranModules: [...row.modules],
          steps,
          pumpError: report === null ? null : report.error,
          skippedByCursor: false,
        }));
      }
      const stranded = (input.signals ?? []).filter((signal) => !processed.some((row) => row.seq === signal.trace.seq));
      for (const signal of stranded) {
        runs.push(one({
          signalId: signal.id,
          seq: signal.trace.seq,
          at: signal.trace.at,
          ranModules: [],
          steps: [],
          pumpError: report === null ? 'pump 没跑起来' : report.error,
          skippedByCursor: report !== null && report.error === null,
        }));
      }
      return runs;
    },
  };
}


/** 读侧：把 `checklist.jsonl` 里某条信号的轨迹原文取出来（证据件／判据用；坏行不吞）。 */
export function readChecklistTrace(file: string = CHECKLIST_TRACE_FILE): readonly ChecklistRun[] {
  if (!existsSync(file)) return [];
  const text = readFileSync(file, 'utf8');
  const rows: ChecklistRun[] = [];
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue;
    rows.push(JSON.parse(line) as ChecklistRun);
  }
  return rows;
}

/** 同 `readChecklistTrace`：只取某条信号（按 `signal` 名过滤）的那些行。 */
export function readChecklistTraceOf(signal: string, file: string = CHECKLIST_TRACE_FILE): readonly ChecklistRun[] {
  return readChecklistTrace(file).filter((run) => run.signal === signal);
}
