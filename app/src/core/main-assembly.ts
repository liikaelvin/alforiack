/**
 * core/main-assembly.ts —— **装配自检**：requires 有提供者／provides 有人消费／每个 runner 非空；
 * 缺一格 ⇒ 拒启并点名（纯函数：不读盘、不读钟、不抛）。
 */
import type { SignalId } from './events.js';
import { carrierOfSignal } from './main-trigger-signals.js';

/* ══════════════════════════════════════════════════════════════════════════════════
 * `H33·A4` · **装配自检**（main 启动时核对 requires／provides／runner；缺 ⇒ 拒启并点名）
 *
 * ## 它挡什么
 * 所有者裁定「产品是链式的：所有启动与交接必须走 main；不准一个函数去关联另一个函数」。
 * 病根是「模块写了，但装配里没人接」——此前这种缺口**只在盘上静默**：`requires` 里的上游没人产出、
 * `emits` 出的信号没人听、`jobRunners` 里少一格（到期作业全 `unrun`，`h26` P0-1）。
 *
 * ## 三格判据（缺任何一格 ⇒ `createWiredMain` **当场抛**，不是警告）
 * 1. **`requires` 有提供者**：`cache:`／`emit:` 两个命名空间的每条需求，都必须有模块提供它。
 *    - `cache:<owner>`／`cache:<owner>.<field>` 的提供者＝在 `provides` 里**逐字声明过它**的模块；
 *      片区级的 `cache:<owner>` 另认**片区写手**（`id === owner`，因为 `patch.owner` 必须等于模块 id）。
 *      **字段级不认「id 撞上就算」**：模块还在、但没声明这一格 ⇒ 消费者仍算没人供（负控靠这条真红）；
 *    - `emit:<name>` 的提供者＝`provides` 里有这条的模块。
 * 2. **`provides` 有人消费**：同一条边从**产出方**看一遍。
 *    - `emit:<name>` ⇒ 承载信号（`carrierOfSignal`）上必须**挂着至少一个模块**（没人听＝发出去就掉地上），
 *      未知信号名同样算缺口；
 *    - `cache:` ⇒ 本链里没人 `require` 时不拒启，只记进 `terminal`：片区的读方可能**在仓外**
 *      （route／判据／人读盘），机器判不了「它在盘上没人要」；
 *      〔**此处缺依据、报回**：若判定方要求这一维也拒启，得先给出「哪些 provides 是终点」的登记表，本层不自造。〕
 *      **〔H51〕这条读数的两级分列**（只改读数，不改判定语义；`terminal` 仍是两级并集、仍不拒启）：
 *      - `regionTerminal`＝**整片区没人读**：该 `cache:<owner>.<field>` 的整片区 `cache:<owner>`
 *        在本链里一个整片区读者都没有（读方只可能在仓外）——`h50` 判定的「片区级零消费者」；
 *      - `fieldTerminal`＝**片区有人整片读、这一格没人逐字读**：`cache:<owner>` 有整片区读者，
 *        但没有任何模块 `requires` 这个 `.<field>`——`h50` 判定的「字段级零消费者」。
 *      为什么必须分两级：旧读法让整片区需求顶替逐字段需求（`cache:wall` 存在 ⇒ `cache:wall.decision`
 *      算已消费），于是「字段没人读」在启动自检里**结构性看不见**。分列只是把这条缝露出来，
 *      不新增白名单、不把任何一档塞进 `gaps`（塞进去＝`createWiredMain` 当场拒启＝造红）。
 * 3. **每个 runner 非空**：`JOB_RUNNER_KEYS`（＝调度器四件＋结算五件，由常量现取，不手写第二份）里的
 *    每一个键都必须是函数。少一格／不是函数 ⇒ 缺口，点名那个键。
 *
 * ## 不判的（如实记，不假装判过）
 * `signal:`／`turnSegments.`／`port:` 是**信号载荷**或**入口注入的能力口**，不是模块间交接；
 * 自由文字（`'sentence'`、`'app/data/*.json:…'` 这类）机器无法解析 ⇒ 只记进 `unaddressed` 计数，
 * 不当缺口。`port:` 缺注入的处置归 `modules/turn-chain.ts` 文件头的 A2 收窄口径（段自己点名 `missing`）。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** 一条装配缺口。`owner`＝模块 id（前两类）或 runner 键（第三类）。 */
export interface AssemblyGap {
  readonly kind: 'require-unprovided' | 'provide-unconsumed' | 'runner-empty';
  readonly owner: string;
  readonly item: string;
  readonly detail: string;
}

/** 自检要看的一个**已登记**模块（只有声明面；`handle` 不进来）。 */
export interface AssemblyModuleDecl {
  readonly id: string;
  readonly requires: readonly string[];
  readonly provides: readonly string[];
  /** 这个模块实际挂在哪些**承载信号**上（`wireTriggerModule` 的折叠结果；判 `emit:` 有没有人听要用）。 */
  readonly carriers: readonly SignalId[];
}

/** runner 一格的读数（期望／真给了／缺了什么，逐项点名）。 */
export interface AssemblyRunnerReadout {
  readonly expected: readonly string[];
  readonly present: readonly string[];
  readonly missing: readonly string[];
  readonly notFunction: readonly string[];
  /** 给了但不在 `JOB_RUNNER_KEYS` 里的键（多传不判红，只报出来，防手滑拼错）。 */
  readonly unlisted: readonly string[];
}

/** 装配自检读数（`createWiredMain` 建库时算一次，`assembly()` 读回）。 */
export interface AssemblyReport {
  readonly modules: readonly string[];
  /** `cache:`／`emit:` 两类＝机器能判的交接面（另外两类计数见 `unaddressed`）。 */
  readonly handoff: {
    readonly requires: readonly string[];
    readonly provides: readonly string[];
    /** 有声明但**机器判不了**的条目（`signal:`／`turnSegments.`／`port:`／自由文字）：只报数，不拒启。 */
    readonly unaddressed: readonly { readonly module: string; readonly item: string }[];
  };
  /** `cache:` 产出里**本链没人 require** 的那些（读方可能在仓外）——只报，不拒启。＝下面两级并集。 */
  readonly terminal: readonly { readonly module: string; readonly item: string }[];
  /** 〔H51〕`terminal` 之一级：**整片区**在本链里没有整片区读者（读方只可能在仓外）。 */
  readonly regionTerminal: readonly { readonly module: string; readonly item: string }[];
  /** 〔H51〕`terminal` 之一级：整片区有读者、但**这一格字段**没有任何逐字读者（旧读法被片区级需求顶掉）。 */
  readonly fieldTerminal: readonly { readonly module: string; readonly item: string }[];
  readonly runners: AssemblyRunnerReadout;
  /** 非空 ⇒ 拒启（`assertAssembly` 抛）；空 ⇒ 装配齐。 */
  readonly gaps: readonly AssemblyGap[];
}

/** 交接面的命名空间（只有这两类是「装配方必须接通」的；其余不判，理由见上方 A4 段落）。 */
const HANDOFF_NAMESPACES: readonly string[] = ['cache', 'emit'];

/** 条目的命名空间（`cache:x` ⇒ `'cache'`；没有冒号 ⇒ `null`）。 */
function namespaceOf(item: string): string | null {
  const at = item.indexOf(':');
  if (at <= 0) return null;
  return item.slice(0, at);
}

/** `cache:<owner>`／`cache:<owner>.<field>` ⇒ `<owner>`（片区写手＝模块 id）。 */
function cacheOwnerOf(item: string): string {
  const rest = item.slice('cache:'.length);
  const dot = rest.indexOf('.');
  return (dot < 0 ? rest : rest.slice(0, dot)).trim();
}

/** 谁提供这一条（`cache:` 认「片区写手 id」与逐字声明；`emit:` 只认逐字声明）。没有 ⇒ `null`。 */
function providerOfAssembly(modules: readonly AssemblyModuleDecl[], item: string): string | null {
  const declarer = modules.find((module) => module.provides.includes(item));
  if (declarer !== undefined) return declarer.id;
  if (namespaceOf(item) === 'cache') {
    // 片区级 `cache:<owner>`：写手就是 id 为 `<owner>` 的模块（片区只能由它自己写，见 `patch.owner` 校验）。
    // **字段级 `cache:<owner>.<field>` 不认「id 撞上就算」**：模块还在、但没在 provides 里声明这一格
    // ⇒ 消费者照样没人供（A4 负控「删掉一条 provides」必须真红，靠的就是这一条）。
    const rest = item.slice('cache:'.length);
    if (!rest.includes('.')) {
      const writer = modules.find((module) => module.id === rest.trim());
      if (writer !== undefined) return writer.id;
    }
  }
  return null;
}

/**
 * **装配自检**（纯函数：不读盘、不读钟、不抛）。逐条算出缺口，由 `assertAssembly` 决定拒启。
 * 输入只三样：已登记模块的声明面、runner 表、runner 键表（键表由调用方给 `JOB_RUNNER_KEYS`，本函数不自立）。
 */
export function checkAssembly(input: {
  readonly modules: readonly AssemblyModuleDecl[];
  readonly runners: Readonly<Record<string, unknown>>;
  readonly runnerKeys: readonly string[];
}): AssemblyReport {
  const modules = input.modules;
  const gaps: AssemblyGap[] = [];
  const addressedRequires: string[] = [];
  const addressedProvides: string[] = [];
  const unaddressed: { module: string; item: string }[] = [];
  const terminal: { module: string; item: string }[] = [];
  const regionTerminal: { module: string; item: string }[] = [];
  const fieldTerminal: { module: string; item: string }[] = [];

  checkRequires(modules, gaps, addressedRequires, unaddressed);
  checkProvides(modules, gaps, addressedProvides, unaddressed, terminal, regionTerminal, fieldTerminal);
  const runners = checkRunnerSlots(input, gaps);

  return {
    modules: modules.map((module) => module.id),
    handoff: { requires: addressedRequires, provides: addressedProvides, unaddressed },
    terminal,
    regionTerminal,
    fieldTerminal,
    runners,
    gaps,
  };
}

/** 第 1 格：requires 有提供者（`cache:`／`emit:` 两个命名空间；其余只记 unaddressed，不拒启）。 */
function checkRequires(
  modules: readonly AssemblyModuleDecl[],
  gaps: AssemblyGap[],
  addressedRequires: string[],
  unaddressed: { module: string; item: string }[],
): void {
  for (const module of modules) {
    for (const item of module.requires) {
      const space = namespaceOf(item);
      if (space === null || !HANDOFF_NAMESPACES.includes(space)) {
        unaddressed.push({ module: module.id, item });
        continue;
      }
      addressedRequires.push(item);
      if (providerOfAssembly(modules, item) === null) {
        gaps.push({
          kind: 'require-unprovided',
          owner: module.id,
          item,
          detail: space === 'cache'
            ? `没有任何已登记模块写片区「${cacheOwnerOf(item)}」，也没人逐字声明提供它`
            : '没有任何已登记模块在 provides 里声明产出它',
        });
      }
    }
  }
}

/** 第 2 格：provides 有人消费（从产出方看同一条边；`cache:` 分片区级／字段级两级读者）。 */
function checkProvides(
  modules: readonly AssemblyModuleDecl[],
  gaps: AssemblyGap[],
  addressedProvides: string[],
  unaddressed: { module: string; item: string }[],
  terminal: { module: string; item: string }[],
  regionTerminal: { module: string; item: string }[],
  fieldTerminal: { module: string; item: string }[],
): void {
  for (const module of modules) {
    for (const item of module.provides) {
      const space = namespaceOf(item);
      if (space === null || !HANDOFF_NAMESPACES.includes(space)) {
        unaddressed.push({ module: module.id, item });
        continue;
      }
      addressedProvides.push(item);
      if (space === 'cache') {
        const owner = cacheOwnerOf(item);
        // 〔H51〕两级读者分开算，**不互相顶替**：
        //   整片区条目 `cache:<owner>`（无 `.`）只认整片区读者；字段条目 `cache:<owner>.<field>` 只认逐字读者。
        const regionItem = !item.slice('cache:'.length).includes('.');
        const exactReaders = modules.filter((other) => other.id !== module.id && other.requires.includes(item));
        const regionReaders = modules.filter((other) => other.id !== module.id && other.requires.includes(`cache:${owner}`));
        const consumed = regionItem ? regionReaders.length > 0 : exactReaders.length > 0;
        if (consumed) continue;
        const row = { module: module.id, item };
        terminal.push(row);
        // 整片区条目：整片区没人读 ⇒ 片区级；字段条目：整片区有读者 ⇒ 字段级，否则仍是片区级。
        if (regionItem || regionReaders.length === 0) regionTerminal.push(row);
        else fieldTerminal.push(row);
        continue;
      }
      const name = item.slice('emit:'.length).trim();
      let carrier: SignalId | null = null;
      try {
        carrier = carrierOfSignal(name);
      } catch {
        carrier = null;
      }
      if (carrier === null) {
        gaps.push({ kind: 'provide-unconsumed', owner: module.id, item, detail: '产出的名字既不是 SIGNAL_IDS 也不是 TRIGGER_SIGNAL_IDS 里的信号 ⇒ 无处可听' });
        continue;
      }
      const listeners = modules.filter((other) => other.carriers.includes(carrier));
      if (listeners.length === 0) {
        gaps.push({ kind: 'provide-unconsumed', owner: module.id, item, detail: `承载信号「${carrier}」上没挂任何模块 ⇒ 排出去没人接` });
      }
    }
  }
}

/** 第 3 格：每个 runner 非空（键表由调用方给；本函数不自立清单）。 */
function checkRunnerSlots(input: {
  readonly runners: Readonly<Record<string, unknown>>;
  readonly runnerKeys: readonly string[];
}, gaps: AssemblyGap[]): AssemblyRunnerReadout {
  const expected = [...input.runnerKeys];
  const present = expected.filter((key) => typeof input.runners[key] === 'function');
  const missing = expected.filter((key) => input.runners[key] === undefined);
  const notFunction = expected.filter((key) => input.runners[key] !== undefined && typeof input.runners[key] !== 'function');
  const unlisted = Object.keys(input.runners).filter((key) => !expected.includes(key));
  for (const key of missing) {
    gaps.push({ kind: 'runner-empty', owner: key, item: key, detail: '没注入执行体（这个键在 JOB_RUNNER_KEYS 里；缺 ⇒ 该作业到期恒 unrun，永远不跑）' });
  }
  for (const key of notFunction) {
    gaps.push({ kind: 'runner-empty', owner: key, item: key, detail: `给的不是函数（${typeof input.runners[key]}）⇒ 与没给同效` });
  }
  return { expected, present, missing, notFunction, unlisted };
}

/** 读数非空 ⇒ **拒启**并逐条点名（`Error` 一次带全，不逐条抛、不只报第一条）。 */
export function assertAssembly(report: AssemblyReport, where: string): void {
  if (report.gaps.length === 0) return;
  const lines = report.gaps.map((gap) => {
    if (gap.kind === 'require-unprovided') return `  · requires 无提供者：模块「${gap.owner}」要「${gap.item}」——${gap.detail}`;
    if (gap.kind === 'provide-unconsumed') return `  · provides 无人消费：模块「${gap.owner}」产出「${gap.item}」——${gap.detail}`;
    return `  · runner 空：键「${gap.item}」——${gap.detail}`;
  });
  throw new Error(
    `[main] 装配自检不通过：${where} **拒绝启动**（缺 ${String(report.gaps.length)} 项，不是警告）\n${lines.join('\n')}`,
  );
}
