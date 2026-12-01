/**
 * core/checklist/checklist.ts —— **检查单（支持库·最小版）**〔B-29〕
 *
 * ## 所有者确认的方案（逐字）
 * ```
 * 支持库  检查单：列"这一轮该做哪些事"、按序打勾、漏项报警、落地给轨迹（不写业务逻辑）
 * ```
 * 四件事，本件**只做这四件**，一句业务判断都没有：
 * 1. **列清单**「这一轮该做哪些事」——来源只有**分派表**（`main.ts:buildDispatch` 的 `id → [模块…]`）与
 *    承载别名表（`buildCarrierDispatch`，触发信号 → 折到承载信号上的模块）。清单 = 该信号上按名字登记的模块
 *    （**必须**）＋ 只经承载别名登记上来的模块（**可选**）。这两格都是既有结构，本件**不判谁重要**。
 * 2. **按序打勾**「谁／读了哪些片区／交了几条 patch／耗时」——三段都是既有读数：
 *    谁＝分派序（`PumpReport.processed[].modules`，与分派序同源）；patch 条数与耗时＝逐步 trace 行
 *    （`core/trace/step-trace.ts:StepRow` 的 `wrote`／`ms`）；片区＝模块契约 `requires` 里的 `cache:` 前缀
 *    （**声明面**，不是实读计数——本件不假装能看见「读了几次」）。
 * 3. **漏项报警**「清单里『必须』的一条都没跑 ⇒ 红并点名」——判据只有一条：
 *    `required && !ran`。红行点名到模块 id，**不许静默**（`alarms` 非空即红）。
 * 4. **落地轨迹**「一条信号的完整路径（含跳过项与原因）」——`trace` 是逐行文本：清单项、打勾/跳过的行、
 *    跳过原因（没跑＝分派表里有、`processed[].modules` 里没有；有错＝trace 行的 `error` 原文）。
 *
 * ## 纪律（逐条对简报）
 * - **不写业务逻辑**：本件没有一处「该不该整理／该不该开口」；没有阈值、没有默认值、没有状态判断；
 * - **不在检查单里做计算**：只搬既有读数（分派表、processed、StepRow、requires）。唯一的算术是
 *   「登记了但没有 ⇒ 漏」这一条集合差，不是业务量；
 * - **不读钟**（`clock.now()` 0 处；`at`／`seq` 由调用方从信号上搬来）、**不读盘、不写盘、不抛业务错**；
 * - **不改状态**：本件是纯函数，输入什么给什么；要不要红、红了怎么办归调用方（装配层只记日志与轨迹）。
 *
 * ## 与「检查单 vs main」的边界
 * main 只负责「按分派表跑处理器、单写队列、游标前移」；**它不知道自己漏没漏**（分派表里全员都跑过它才前移）。
 * 漏项只可能发生在两处：①信号被游标跳过（`seq <= cursor.seq`）⇒ 一个模块都没跑；②pump 中途抛错 ⇒
 * 后面的模块没跑。两种都由调用方把 `PumpReport`／`error` 原样交给本件，本件**照着事实**点红。
 */

/** 清单一项（「这一轮该做的一件事」）。 */
export interface ChecklistItem {
  readonly moduleId: string;
  /** `true`＝分派表按**该信号名**直接登记（必须）；`false`＝只经承载别名登记上来（可选）。 */
  readonly required: boolean;
  /** 该模块声明要读的片区（`requires` 里 `cache:` 前缀的那些；**声明面**，不是实读计数）。 */
  readonly declaredReads: readonly string[];
}

/** 一次打勾（一个模块这一轮的实际读数）。 */
export interface ChecklistMark {
  readonly moduleId: string;
  readonly ran: boolean;
  /** 本步墙钟耗时（毫秒；没有 trace 行 ⇒ `null`，不填 0）。 */
  readonly ms: number | null;
  /** 交了几条 patch（＝该步 trace 行的 `wrote`；没有 trace 行 ⇒ `null`）。 */
  readonly patches: number | null;
  /** 该步抛错原文（`null`＝没抛；没跑过也是 `null`，用 `ran` 区分）。 */
  readonly error: string | null;
  /** 没跑时的原因（原文，可复述；跑过 ⇒ `null`）。 */
  readonly skippedBecause: string | null;
}

/** 一次 pump 的检查单（清单 ＋ 打勾 ＋ 报警 ＋ 轨迹）。 */
export interface ChecklistRun {
  readonly signal: string | null;
  readonly seq: number | null;
  readonly at: number | null;
  readonly items: readonly ChecklistItem[];
  readonly marks: readonly ChecklistMark[];
  /** 漏项：`required && !ran` 的模块 id（**空数组＝没漏**）。 */
  readonly missingRequired: readonly string[];
  /** 红行（漏项逐条一句，带模块 id 与原因；空数组＝绿）。 */
  readonly alarms: readonly string[];
  /** 落地轨迹（一条信号的完整路径：清单 → 打勾/跳过 → 结论）。 */
  readonly trace: readonly string[];
}

/** 清单的输入面：两份分派表 ＋ 模块契约（全部由 main 的 `wiring()`／`modules()` 原样搬来）。 */
export interface ChecklistSources {
  /** 信号名（`SignalId`；`null`＝这一次没有信号，例如入队前就失败）。 */
  readonly signal: string | null;
  /**
   * **主分派表**：信号 id → 该信号上登记的模块 id（`Main.dispatchTable()`／`core/main.ts:buildDispatch`）。
   * 这是「这一轮该做哪些事」的**唯一**来源：分派表里有谁，就列谁（必须）。
   */
  readonly dispatch: Readonly<Record<string, readonly string[]>>;
  /**
   * **只按承载信号监听的模块**（`WiredMain.wiring().carrierOnly`：`on[]` 里没有该信号名、
   * 但会被承载信号叫起来的那些）。它们在这一条信号上是**可选**——列出来但不计漏项。
   */
  readonly carrierOnly: readonly { readonly id: string; readonly carriers: readonly string[] }[];
  /** 模块契约（`main.modules()`：`{id, on, requires, provides}`）。 */
  readonly modules: readonly { readonly id: string; readonly requires: readonly string[] }[];
}

const isCacheRef = (ref: string): boolean => ref.startsWith('cache:');

/** 模块声明要读的片区（`requires` 里 `cache:` 前缀之后的部分；原样、不猜）。 */
function declaredReadsOf(modules: ChecklistSources['modules'], id: string): readonly string[] {
  const found = modules.find((module) => module.id === id);
  if (found === undefined) return [];
  return found.requires.filter(isCacheRef).map((ref) => ref.slice('cache:'.length));
}

/**
 * **列清单**：这一轮该做哪些事。
 *
 * - 必须 ＝ `dispatch[signal]`（分派表按信号名直接登记的那批）；
 * - 可选 ＝ `carrierDispatch[signal]` 里**不在** `dispatch[signal]` 的那些（只经承载别名登记上来）；
 * - 顺序＝必须先（分派表序），可选后（别名表序）；`signal === null` ⇒ 空清单（没有「这一轮」）。
 *
 * 没有默认值、没有补项：分派表里没有就**不列**（本件不发明第二个分派表）。
 */
export function checklistItemsOf(sources: ChecklistSources): readonly ChecklistItem[] {
  const signal = sources.signal;
  if (signal === null) return [];
  const required = sources.dispatch[signal] ?? [];
  const carried = sources.carrierOnly
    .filter((module) => module.carriers.includes(signal) && !required.includes(module.id))
    .map((module) => module.id);
  const items: ChecklistItem[] = [];
  for (const moduleId of required) items.push({ moduleId, required: true, declaredReads: declaredReadsOf(sources.modules, moduleId) });
  for (const moduleId of carried) items.push({ moduleId, required: false, declaredReads: declaredReadsOf(sources.modules, moduleId) });
  return items;
}

/** 打勾的输入面：pump 的事实（原样搬，不加工）。 */
export interface ChecklistActual {
  /** 本信号上**真跑过**的模块（`PumpReport.processed[].modules`，分派序）。 */
  readonly ranModules: readonly string[];
  /** 本信号的逐步 trace 行（`readStepTrace(...).rows` 里 `seq` 相同的那些；没有 ⇒ 空数组）。 */
  readonly steps: readonly { readonly module: string; readonly ms: number; readonly wrote: number | null; readonly error: string | null }[];
  /** pump 的止血原因（`PumpReport.error`；`null`＝没出错）。 */
  readonly pumpError: string | null;
  /** 本信号是不是被游标跳过（`seq <= cursor.seq`）——由调用方给事实，本件不自己算。 */
  readonly skippedByCursor: boolean;
}

/**
 * **逐条打勾 ＋ 漏项报警 ＋ 落地轨迹**。
 *
 * 判据（全部是「事实 vs 分派表」的集合关系，没有业务判断）：
 * - `ran`：模块在 `actual.ranModules` 里；
 * - 漏项：清单里 `required` 且没跑的（必须项），逐条点名；
 * - 报警：漏项 ≥1 ⇒ 每一漏项一行红；另外两种「一个都没跑」的情形也点名：
 *   被游标跳过（整信号没处理）、pump 出错（后面的模块没跑）。
 */
export function checklistOf(input: {
  readonly items: readonly ChecklistItem[];
  readonly signal: string | null;
  readonly seq: number | null;
  readonly at: number | null;
  readonly actual: ChecklistActual;
}): ChecklistRun {
  const { actual } = input;
  const marks: ChecklistMark[] = [];
  const trace: string[] = [];
  const missingRequired: string[] = [];
  const alarms: string[] = [];

  trace.push(`信号 ${input.signal ?? '（无信号）'}｜seq=${input.seq === null ? '（无）' : String(input.seq)}｜at=${input.at === null ? '（无）' : String(input.at)}｜清单 ${String(input.items.length)} 项（必须 ${String(input.items.filter((item) => item.required).length)}／可选 ${String(input.items.filter((item) => !item.required).length)}）`);
  if (actual.skippedByCursor) trace.push('跳过整条信号：游标已越过（seq ≤ cursor.seq）⇒ 本信号上的模块一个都没跑（分派表里仍有它们）');
  if (input.items.length === 0) trace.push('清单为空：分派表在这一条信号上没有登记任何模块（不发明处理器）');

  for (const item of input.items) {
    const ran = actual.ranModules.includes(item.moduleId);
    const step = ran ? actual.steps.find((row) => row.module === item.moduleId) : undefined;
    const skippedBecause = ran
      ? null
      : actual.skippedByCursor
        ? '游标已越过该信号（整条没处理）'
        : actual.pumpError !== null
          ? `pump 在本步之前/处出错（原文：${actual.pumpError}）`
          : '分派表登记了、本信号的处理记录里没有它（没跑）';
    const mark: ChecklistMark = {
      moduleId: item.moduleId,
      ran,
      ms: step === undefined ? null : step.ms,
      patches: step === undefined ? null : step.wrote,
      error: step === undefined ? null : step.error,
      skippedBecause,
    };
    marks.push(mark);
    const tier = item.required ? '必须' : '可选';
    const reads = item.declaredReads.length === 0 ? '（未声明要读的片区）' : item.declaredReads.join('／');
    if (ran) {
      const err = mark.error === null ? '' : `｜**抛错**：${mark.error}`;
      trace.push(`  [勾] ${item.moduleId}（${tier}）｜读片区（声明面）${reads}｜patch ${String(mark.patches ?? '（无 trace 行）')} 条｜耗时 ${mark.ms === null ? '（无 trace 行）' : `${String(mark.ms)}ms`}${err}`);
      continue;
    }
    trace.push(`  [漏] ${item.moduleId}（${tier}）｜读片区（声明面）${reads}｜原因：${String(skippedBecause)}`);
    if (item.required) {
      missingRequired.push(item.moduleId);
      alarms.push(`红｜必须处理器没跑：${item.moduleId}（信号 ${input.signal ?? '（无）'}／seq ${input.seq === null ? '（无）' : String(input.seq)}）——原因：${String(skippedBecause)}`);
    }
  }

  const stray = actual.ranModules.filter((id) => !input.items.some((item) => item.moduleId === id));
  for (const id of stray) trace.push(`  [补记] ${id}：跑了但不在清单里（分派表与处理记录不同源 ⇒ 如实记，不据此判漏）`);

  trace.push(missingRequired.length === 0
    ? `结论：绿（必须 ${String(input.items.filter((item) => item.required).length)} 项全部跑到；可选项不计入漏项）`
    : `结论：**红**（漏 ${String(missingRequired.length)} 项必须：${missingRequired.join('／')}）`);

  return { signal: input.signal, seq: input.seq, at: input.at, items: input.items, marks, missingRequired, alarms, trace };
}

/** 轨迹降成一行 JSON（落 jsonl 用；键序固定，值原样）。 */
export function checklistRecordOf(run: ChecklistRun): Readonly<Record<string, unknown>> {
  return {
    signal: run.signal,
    seq: run.seq,
    at: run.at,
    items: run.items.map((item) => ({ moduleId: item.moduleId, required: item.required, declaredReads: [...item.declaredReads] })),
    marks: run.marks.map((mark) => ({ moduleId: mark.moduleId, ran: mark.ran, ms: mark.ms, patches: mark.patches, error: mark.error, skippedBecause: mark.skippedBecause })),
    missingRequired: [...run.missingRequired],
    alarms: [...run.alarms],
    trace: [...run.trace],
  };
}
