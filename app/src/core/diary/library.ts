/**
 * core/diary/library.ts —— **日记库**(三态 · 24h 触发 · 事后推断断档 · 补写留痕)
 *
 * 出处:`team/spec-stage5.md` §2.2(24h 触发)、§2.3(断档定义与可见性)、§4(日记不得写记忆)。
 *
 * ## 【未见211·日记(第二组)】本文件新增的三条(骨架落在文件尾,不碰以上既有导出)
 * - **D4** 日切＝**墙上时刻**,切点由调用方声明 ⇒ `dayKey(..., splitHour)` 既有实现即落点,见文件尾注;
 * - **D5** 隐藏备份:**只追加、不可改、不参与推演**(`日记系统.md` L248／L266–267／§10 L611／L614);
 * - **D6** 管理员对日记备份**只能看(扫墓)、不能写**(同件 L693／L707「2026-10-15 所有者裁定」)。
 *   D5／D6 的载体类型只在本文件私有,**不进 `types/memory.ts`**(写域限制在 `core/diary/**`)。
 *
 * ## 三条已载语义,逐条落位
 * 1. **三态**:每日条目**有且仅有** 有内容／空白日／断档 之一;
 * 2. **作者不同**:有内容与空白日＝**她写的**;断档＝**系统事后推断的**(`inferred=true`);
 * 3. **断档不能实时记录**:⇒ `trigger24h()` **只处理她来的日子**;
 *    **她没来的日子在触发时什么都不写**;断档**只能**由 `inferGaps()` 事后补出。
 *    (「她不在,系统也可能不在」——所以当时根本无法记录。)
 * 4. **补写后痕迹仍在**:`backfill()` 把状态改成「有内容」,但 **`trace` 保留**。
 *
 * ⚠️ **按日切分的时区口径未载(待回查确认)** ⇒ 由夹具声明偏移,本文件不设默认值。
 */

import type { DiaryAuthor, DiaryEntry, DiaryState, DiarySummaryRow, DiaryTriggerRecord } from '../../types/memory.js';

/** 时区口径的桩标注。 */
export const TIMEZONE_SPLIT_STUB = '桩 · 时区口径未载(待回查确认)⇒ 由夹具声明偏移';

/** 断档痕迹文本(**补写后保留**)。 */
export const GAP_TRACE = '断档痕迹:该日她没来,由系统**事后推断**补出(非实时记录)';

/**
 * 把 epoch 秒按**夹具声明的时区偏移**切成 `YYYY-MM-DD`。
 *
 * ⚠️ **墙上切点（凌晨几点算新的一天）＝由调用方声明，本文件不设默认值**：
 * 出处要求「时基切点＝墙上时刻，默认凌晨 4 点，可配置」（`日记系统.md` L30／L510–519）；
 * 而**切点时刻本身未载** —— 本函数**不发明默认值**、不改 `TIMEZONE_SPLIT_STUB`：
 * `splitHour` **省略** ⇒ 按**本文件既有的等价写法 `0`**（＝切点本地零点＝改前行为，既有调用方一字不改）；
 * 要用墙上切点 ⇒ **调用方显式给**（如 4 须由夹具／规格声明，本文件不写这个数）。
 * 实现＝只把小时数往后移（`−splitHour`），不产生"整天差"。
 */
export function dayKey(epochSeconds: number, offsetHours: number, splitHour = 0): string {
  const shifted = new Date((epochSeconds + offsetHours * 3600 - splitHour * 3600) * 1000);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** 两个日期字符串之间相差的天数(`a` → `b`)。 */
export function daysBetween(a: string, b: string): number {
  const toMs = (date: string): number => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
  return Math.round((toMs(b) - toMs(a)) / 86_400_000);
}

/** 她来过的日子:24h 触发时写入「有内容」或「空白日」(**作者＝她**)。 */
export function writePresentDay(
  library: readonly DiaryEntry[],
  date: string,
  text: string,
): readonly DiaryEntry[] {
  if (library.some((entry) => entry.date === date)) {
    throw new Error(`${date} 已有条目 —— 每日条目有且仅有一条(不得重复写)`);
  }
  const state: DiaryState = text.trim() === '' ? '空白日' : '有内容';
  return [
    ...library,
    { date, state, author: '她', text, trace: '', inferred: false, backfilled: false },
  ];
}

/**
 * **24h 触发**:到点调用一次。
 * ★ **她没来的日子:什么都不写**(这就把「断档不能实时记录」写进了结构)。
 */
export function trigger24h(
  library: readonly DiaryEntry[],
  inputs: { readonly atEpochSeconds: number; readonly date: string; readonly sheCame: boolean; readonly text: string },
): { readonly library: readonly DiaryEntry[]; readonly record: DiaryTriggerRecord } {
  const base: DiaryTriggerRecord = {
    atEpochSeconds: inputs.atEpochSeconds,
    date: inputs.date,
    fired: true,
    outcome: '无记录(她没来 ⇒ 不实时记录)',
  };
  if (!inputs.sheCame) {
    return { library, record: base };
  }
  const next = writePresentDay(library, inputs.date, inputs.text);
  const written = next[next.length - 1];
  return { library: next, record: { ...base, outcome: written.state } };
}

/**
 * **事后推断断档**:对**已过去且没有任何条目**的日子,补出第三态
 * (**作者＝系统**,`inferred=true`,带痕迹)。
 */
export function inferGaps(
  library: readonly DiaryEntry[],
  pastDates: readonly string[],
): readonly DiaryEntry[] {
  const existing = new Set(library.map((entry) => entry.date));
  const inferred: DiaryEntry[] = pastDates
    .filter((date) => !existing.has(date))
    .map((date) => ({
      date,
      state: '断档' as DiaryState,
      author: '系统' as const,
      text: '',
      trace: GAP_TRACE,
      inferred: true,
      backfilled: false,
    }));
  return [...library, ...inferred].sort((left, right) => left.date.localeCompare(right.date));
}

/** **补写**:把断档日改成「有内容」,但 **`trace` 保留**(断档的证据仍在)。 */
export function backfill(
  library: readonly DiaryEntry[],
  date: string,
  text: string,
): readonly DiaryEntry[] {
  const target = library.find((entry) => entry.date === date);
  if (target === undefined) {
    throw new Error(`${date} 没有条目,无法补写`);
  }
  // 【C 类第三批 · 改动②】补写**只**受理「断档」日（`日记系统.md` L102／L413–417：补写＝补断档那几天）。
  // 改前：任何日都能进 ⇒ 拿「有内容」日调用会**静默覆写她写好的正文**（正文不可改，L543）。
  // 这里**不加新数值、不新增档位**：判据就是既有三态 `state`。
  if (target.state !== '断档') {
    throw new Error(`${date} 的条目状态是「${target.state}」,不是「断档」——补写只补断档日(正文不可改)`);
  }
  const trace = target.trace === '' ? GAP_TRACE : target.trace;
  return library.map((entry) =>
    entry.date === date
      ? { ...entry, state: '有内容', author: '她', text, trace, backfilled: true }
      : entry,
  );
}

/**
 * 【未见211·日记 D1】**「划掉」＝「有内容」上的一个标记,不是第四态**(`日记系统.md` L199–203)。
 * ★ 资产原样句:`L199`「**"划掉"不是第四态,是「有内容」上的一个标记。**」;
 *   `L202`「内容**被保留在系统中**,但标记为私密 + 划掉。」
 * ⇒ 守卫＝**只受理「有内容」**(划掉的是**她写的**文字;`空白日` 没有正文可划、`断档` 不是她的选择);
 *   `state` **保持不变**(不新增第四态、不动 `text`)。
 */
export function strikeEntry(library: readonly DiaryEntry[], date: string): readonly DiaryEntry[] {
  const target = library.find((entry) => entry.date === date);
  if (target === undefined) {
    throw new Error(`${date} 没有条目,无法划掉`);
  }
  if (target.state !== '有内容') {
    throw new Error(`${date} 的条目状态是「${target.state}」,不是「有内容」——「划掉」只能画在「有内容」上(不是第四态)`);
  }
  return library.map((entry) => (entry.date === date ? { ...entry, struck: true, private: true } : entry));
}

/**
 * 【未见211·日记 D2】**她可以在未来的某一天「重新打开」这段被划掉的文字**(`日记系统.md` L203)。
 * ⚠️ 资产只给了「重新打开」这一句,`L202` 的「私密标记」**与划掉并列而不由它派生**
 *   ⇒ 重开**只清 `struck`**,`private` **原样保留**(若要一并翻回去,是另一条待载条款)。
 */
export function reopenEntry(library: readonly DiaryEntry[], date: string): readonly DiaryEntry[] {
  const target = library.find((entry) => entry.date === date);
  if (target === undefined) {
    throw new Error(`${date} 没有条目,无法重新打开`);
  }
  if (target.struck !== true) {
    throw new Error(`${date} 的条目并没有被划掉,无法「重新打开」`);
  }
  return library.map((entry) => (entry.date === date ? { ...entry, struck: false } : entry));
}

/**
 * 【未见211·日记 D3】**重读可以留下一行批注**(`日记系统.md` L244、§9.3 L488–508)。
 * ★ 同件 L543「**已定 A**」＝「绝不改正文,只能批注」(L539–541)
 * ⇒ 本函数**追加** `annotations`,**一个字都不动 `text`**(正文保留＝「当时的她」,批注＝「现在的她」)。
 * ⚠️ 「一行」＝**每篇可多行**(§9.3 的示例是连着的几句);时刻由**调用方**给(不发明时间戳)。
 */
export function annotateEntry(
  library: readonly DiaryEntry[],
  date: string,
  annotation: { readonly atEpochSeconds: number; readonly text: string },
): readonly DiaryEntry[] {
  const target = library.find((entry) => entry.date === date);
  if (target === undefined) {
    throw new Error(`${date} 没有条目,无法批注`);
  }
  if (annotation.text.trim() === '') {
    throw new Error('批注不得为空(「一行批注」得真的有字)');
  }
  const kept = target.annotations ?? [];
  return library.map((entry) =>
    entry.date === date ? { ...entry, annotations: [...kept, annotation] } : entry,
  );
}

/**
 * 【管道 13 · 读回】摘要行的**读回视图**：既有 6 栏一字不改，**追加**三栏。
 * 类型只在本文件私有用交集扩（`types/memory.ts` 在写域外；手法同管道 12 的 `InjectionSectionsWithWorld`）
 * ⇒ 既有消费方（`/self/diary` 路由、`cli/stage5`、自检）无须改，读面直接得到正文。
 * - `readable`＝正文能不能给：依据 `日记系统.md` L188／L202「私密标记＝**是否愿意被 用户 看到(她自己决定)**」
 *   ⇒ `private === true` 即不给正文（**团队构造**：以该标记为唯一门，未载处不另设判据）；
 * - `text`＝正文：`readable` 为假时给空串（不是"没有正文"，是"这一篇不给你看"）；
 * - `struck`＝「划掉」标记（L199–203：**不是第四态**，正文保留在系统中）。
 */
export interface DiaryReadableRow extends DiarySummaryRow {
  readonly readable: boolean;
  readonly text: string;
  readonly struck: boolean;
}

/** 逐日条目摘要(产出可见性用)；**行内带正文**⇒ 写进去的日记读得回来（管道 13 出口）。 */
export function diarySummary(library: readonly DiaryEntry[]): readonly DiaryReadableRow[] {
  return [...library]
    .sort((left, right) => left.date.localeCompare(right.date))
    .map((entry) => {
      const readable = entry.private !== true;
      return {
        date: entry.date,
        state: entry.state,
        author: entry.author,
        inferred: entry.inferred,
        backfilled: entry.backfilled,
        trace: entry.trace,
        readable,
        text: readable ? entry.text : '',
        struck: entry.struck === true,
      };
    });
}

// ───────── 【未见211·日记(第二组)】D4 日切与巩固窗口 ─────────

/**
 * **D4 · 日切＝墙上切点,不是"她什么时候写"**(`日记系统.md` L30／L33)。
 * ★ 原样句:`L33`「所以"一天"的边界由**墙上时刻**决定,不由"她什么时候写"决定。」
 *
 * ## 它补的是什么(缺口先写下)
 * `dayKey()`(上方 L35)已把 `splitHour` 收成**显式参数**、并**不建默认值**;
 * 缺的是**一处可引用的口径**:切点时刻**资产未载**(旧文档给过一个默认值,
 * 但 `日记系统.md` L716–719 的 2026-10-16 裁定已把 L30／L33 那两句判为**不得作依据**)
 * ⇒ 本函数**只转发**,`hour` **不可省略**;要 4 点就由调用方／夹具声明 4。
 *
 * ⚠️ **「巩固窗口」不在本侧**:资产里唯一的「巩固」出口在**记忆系统**
 * (`日记系统.md` L525「喂给记忆系统作为**巩固信号**」;阈值＝`参数清单.md` #56–#58)
 * —— 那属记忆侧,本文件**不落、也不取值**。本单只落「日切」这半边。
 */
export function dayKeyAtWallCut(epochSeconds: number, offsetHours: number, hour: number): string {
  if (!Number.isFinite(hour)) {
    throw new Error('墙上切点时刻未载 ⇒ 必须由调用方／夹具显式声明,本文件不设默认值');
  }
  return dayKey(epochSeconds, offsetHours, hour);
}

// ───────── 【未见211·日记(第二组)】D5／D6 隐藏备份 ─────────

/** **D5 · 隐藏备份(副本)**的来源条款(逐字;`日记系统.md` L248)。 */
export const BACKUP_SOURCE = '日记系统.md L248:隐藏备份(副本)｜独立的加密存储｜每篇落盘时,只追加、不参与推演';
/** **D5 · 只追加**这条的性质(逐字;同件 L267「备份**只追加、不可改、加密**」)。 */
export const BACKUP_APPEND_ONLY = '只追加、不可改(`日记系统.md` L267、§10 L614「只追加,不可改」)';
/** **D6 · 管理员只读**的所有者裁定(逐字;同件 L707,含「旧设计残留不得作依据」)。 */
export const BACKUP_READ_ONLY = '日记系统.md L707:2026-10-15 所有者裁定——管理员对日记备份只能看(扫墓)、不能写';

/** 隐藏备份里的一条(载体**仅本文件私有**;写域限制在 `core/diary/**`)。 */
export interface DiaryBackupEntry {
  /** 被追加进备份的那一天(与活体日记同日期;`L611`「同一份内容的只追加副本」)。 */
  readonly date: string;
  /**
   * **只追加的副本**:正文、批注、划掉三类内容的快照。
   * ★ 键名逐个对上 `L611`「她的正文、批注、划掉」,本件**不自造语义**。
   */
  readonly content: {
    readonly text: string;
    readonly annotations: NonNullable<DiaryEntry['annotations']>;
    readonly struck: boolean;
  };
}

/** 追加一次的收据(不引入编号／计数 —— 那些资产未载)。 */
export interface DiaryBackupAppend {
  readonly backup: readonly DiaryBackupEntry[];
  readonly appendedDate: string;
}

/**
 * **D5 · 每篇日记落盘时,同步追加一份隐藏备份**(逐字:`L266`「每篇日记落盘时,同步追加一份隐藏备份」)。
 * ★ **只追加、不可改**(`L267`／`L614`)⇒ 同一天**绝不追加第二份**(否则就不是"副本"而是"新版本"了);
 *   **不动入参**(返回新数组);`content` **只读**填法,正文／批注／划掉一字不改。
 */
export function appendBackupEntry(
  backup: readonly DiaryBackupEntry[],
  entry: DiaryEntry,
): DiaryBackupAppend {
  if (backup.some((row) => row.date === entry.date)) {
    throw new Error(`${entry.date} 已在隐藏备份里 —— 备份只追加、不可改(同一份内容不追加第二次)`);
  }
  const row: DiaryBackupEntry = {
    date: entry.date,
    content: { text: entry.text, annotations: entry.annotations ?? [], struck: entry.struck === true },
  };
  return { backup: [...backup, row], appendedDate: entry.date };
}

/**
 * **D6 · 管理员对日记备份:只能看(扫墓)、不能写**(逐字:`L693`「**查阅**备份 ｜ **只有管理员**」
 * ＋`L707`「管理员对日记备份**只能看(扫墓)、不能写**」;`L706` 的「允许,但后果为终止」已过期、不得作依据)。
 *
 * ⚠️ **只裁"读"这一面**:资产**没有**写备份的既有条款(`L273` 的「谁写＝**系统**」
 * 记的是"备份由系统写"这件事,**不是**一条可求值的写权条款)⇒ 本函数**不发明写权判据**,
 * 未裁处一律 `未载`＋fail-closed,与 `core/authority/boundary.ts` 的 `UNDEFINED_CELL_POLICY` 同口径。
 */
export interface DiaryBackupReadVerdict {
  readonly allowed: boolean;
  readonly code: string;
  readonly reason: string;
}

export function backupReadVerdict(actor: '她' | '用户' | '飞升者'): DiaryBackupReadVerdict {
  if (actor === '飞升者') {
    return { allowed: true, code: 'admin-sweep-allowed', reason: '查阅备份只有管理员(L693／L707:只能看(扫墓)、不能写)' };
  }
  return {
    allowed: false,
    code: 'not-admin',
    reason: `备份「正常模式下无人」可读(L272／L615「她看不见」「正常模式可读吗＝否——加密」)⇒ ${actor} 不在可读之列`,
  };
}

export function backupWriteVerdict(actor: '她' | '用户' | '飞升者'): DiaryBackupReadVerdict {
  return {
    allowed: false,
    code: 'write-clause-undefined',
    reason: `备份由**系统**写(L273),资产未载"${actor}写备份"的条款 ⇒ fail-closed:未载即拒(本函数不发明写权)`,
  };
}

// ───────── 【未见211·日记(第三组)】D7 封存 · D8 销毁 · D9 Step 7 自我认知 ─────────

/** **D7 · 封存＝合取**:「情感强度降到很低 **且** 长期未被重读 → 标记"封存"(仍在系统中,但不再被主动检索)」
 * (`日记系统.md` L280 表行)＋同件 L284–285「**两处是同一个合取条件**——"低强度"指的是**重读那一刻重新评出的
 * 强度**,不是当初落盘时的强度。」＋`参数清单.md` L354／L654 #75「**合取**」；⚠️ 阈值待定(L354 末列「⚠️(形状已定,阈值待定)」／L560「阈值没定」)⇒ 两个合取项的真值**由调用方给**,本件不落阈值。 */
export interface DiarySealConjuncts { readonly longUnread: boolean; readonly strengthAtRereadLow: boolean }
export interface DiarySealVerdict { readonly sealed: boolean; readonly code: string; readonly reason: string }
export function sealVerdict(conjuncts: DiarySealConjuncts): DiarySealVerdict {
  if ('strengthAtWrite' in conjuncts) {
    throw new Error('封存判据取的是**重读那一刻重新评出的**强度(L285)⇒ 落盘时的强度不参与判据,不认这一项');
  }
  if (typeof conjuncts.longUnread !== 'boolean' || typeof conjuncts.strengthAtRereadLow !== 'boolean') {
    throw new Error('封存＝合取,两项必须各自显式给(L280「情感强度降到很低 **且** 长期未被重读」)⇒ 未载即拒');
  }
  return conjuncts.longUnread && conjuncts.strengthAtRereadLow
    ? { sealed: true, code: 'both-conjuncts', reason: '长期未重读 且 重读那一刻重评为低强度(参数清单.md #75 合取)' }
    : { sealed: false, code: 'not-conjunction', reason: '合取有一项不成立 ⇒ 不标记封存(L280 的箭头只有一个方向)' };
}

/** 封存**不改库本体**:它「仍在系统中,但不再被主动检索」(L280 括注)⇒ 只把封存日从可检索面里摘掉。 */
export function searchableEntries(library: readonly DiaryEntry[], sealedDates: readonly string[]): readonly DiaryEntry[] {
  return library.filter((entry) => !sealedDates.includes(entry.date));
}
/** **D8 · 销毁＝主动的、不可逆的删除,只有她能执行**(`日记系统.md` L281 表行;同件 L692
 * 「| **销毁**日记 | **只有她** | 那一篇没有了;**她还在** |」)。★ 与「划掉」相反(L199:划掉＝标记、正文保留)
 * ⇒ 把那一篇**从库里去掉**,本文件**不提供恢复入口**(不可逆)。 */
export interface DiaryDestruction { readonly library: readonly DiaryEntry[]; readonly destroyedDate: string }
export function destroyEntry(
  library: readonly DiaryEntry[],
  date: string,
  actor: '她' | '用户' | '飞升者',
): DiaryDestruction {
  if (actor !== '她') {
    throw new Error(`${actor} 不能销毁日记 —— L281「只有她能执行」／L692「销毁日记｜只有她」`);
  }
  if (!library.some((entry) => entry.date === date)) {
    throw new Error(`${date} 不在日记库里 —— 销毁是不可逆的删除(L281):没有第二个可销毁的对象,也没有恢复入口`);
  }
  return { library: library.filter((entry) => entry.date !== date), destroyedDate: date };
}

/** **D9 · Step 7 `self_concept`:只有她能改;形态＝一组陈述,每条带一个确信度**(`日记系统.md` L411
 * 「Step 7 更新自我认知表 `self_concept`(长期记忆第三张表;只有她能改)」;同件 L365 初值／L366 之后／L367 形态)。⚠️ 条数上限未载(`参数清单.md` L355 #76「**设上限**……⚠️(形状已定,数值待定)」)⇒ 本件**不落上限**。 */
export interface SelfConceptStatement { readonly statement: string; readonly confidence: number }
export function selfConceptWriteVerdict(actor: '她' | '用户' | '飞升者'): DiaryBackupReadVerdict {
  return actor === '她'
    ? { allowed: true, code: 'author-only', reason: '她是作者(L366「只有她能改」/ L411 Step 7)' }
    : { allowed: false, code: 'not-author', reason: `${actor} 不是作者 ⇒ 拒(L366「只有她能改」;L365 档案给的是只读初值)` };
}
export function assertSelfConceptStatements(rows: readonly SelfConceptStatement[]): readonly SelfConceptStatement[] {
  if (rows.length === 0) {
    throw new Error('自我认知不得为空 —— L367「形态 | 一组陈述」;L365 初值来自档案,之后逐篇(Step 7)更新');
  }
  for (const row of rows) {
    if (row.statement.trim() === '') throw new Error('自我认知的一条＝一个陈述(L367)⇒ 空陈述拒');
    if (!Number.isFinite(row.confidence)) throw new Error('每条带一个确信度(L367)⇒ 确信度须是有限数,本件不设默认值');
  }
  return rows;
}
