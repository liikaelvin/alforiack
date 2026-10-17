/**
 * core/memory/field-hosts.ts —— 记忆碎片九字段在**存储记录**上的宿主投影（资产 `记忆系统.md` L207–216 ＋ L227–229）
 *
 * ## 出处（原样句）
 * - L203「每条记忆以**记忆碎片**(Memory Fragment)形式存储:」；L207–216 表行共 10 行（见 `schema.ts` 的照录与「九 vs 十」计数口径说明）。
 * - L227「**一个在存储侧,一个在输入侧。**」；L228–229「原设计只写了情感强度,**重要性从未进入记忆**——／而它恰恰是"值不值得记"的判据。**现在补上。**」
 * - 判定出处：`design-code-memory.md` 表行「存储九个字段…**部分**」；`design-code-pending-master.md` MEM 片
 *   `L204~L215︱P｜存储九个字段…`。
 *
 * ## 本条补的是什么（C 类 · 不必新取值）
 * 改前：`schema.ts` 只有**字段名表**（字段⇄资产行号），`field-contract.ts` 只判「调用方**申报**的字段名集合」——
 *   两者都答不了「**这一条实际存储记录**上有哪些字段的宿主」。于是「缺哪几个字段」只能靠人读注释，
 *   代码里没有一处能把「表里要求的字段」与「记录上真有的键」对上。
 * 现在：`FIELD_HOSTS` 逐行投影（字段名 → 记录键），`judgeFragmentHosts()` 对**一条实际记录**给出
 *   「有宿主且有值／有宿主但本条未带／**根本没有宿主**」三态。第三态＝**缺口**，如实列名，**不悄悄补位**。
 *
 * ## 数值纪律（R9）
 * 本文件**不含任何数值**：字段名一律取自 `schema.ts`（其源头＝资产 L207–216）；`hostKey` 只是记录上的键名。
 *
 * ## 缺口（本文件不填、只登记）
 * `情感标签`／`情感强度`／`遗忘度`／`巩固级别` 四项在**存储记录上没有键**：记录形状在 `app/src/types/memory.ts`
 * （`MemoryEntry`），**不在本单写域** ⇒ 加字段宿主＝改该件，属**越界**。本文件把这条缺口变成机检读数
 * （`missingHosts` 恰这四项），不另立影子表（影子表会造「两处真相」）。
 */

import { MEMORY_FRAGMENT_FIELD_NAMES } from './schema.js';

/** 一个字段在存储记录上的宿主。 */
export interface FieldHost {
  /** 字段名（资产 L207–216 表首列原样字面）。 */
  readonly field: string;
  /** 记录上的键名；`null` ＝ **该字段在存储侧没有宿主**（缺口）。 */
  readonly hostKey: string | null;
  /** 无宿主的**具体原因**（有宿主时必须为 `null`；不许两者皆空 === 沉默）。 */
  readonly missingHostReason: string | null;
}

/** 依据声明（随产出报出）。 */
export const FRAGMENT_HOST_CONTRACT_NOTE =
  '字段宿主投影:schema.ts 的字段表(源＝记忆系统 L207–216)逐行对到存储记录的键;无宿主＝资产要求的字段在存储侧没有键(缺口如实列名);分列口径见 L227「一个在存储侧,一个在输入侧」';

/**
 * **九字段宿主投影表**（顺序＝`schema.ts` 的行序；不得增删行、不得改字段名）。
 *
 * ⚠️ `hostKey` 只在**有宿主**时给；`missingHostReason` 只在**无宿主**时给 —— 二者互斥（`assertFieldHostTable` 判）。
 */
export const FIELD_HOSTS: readonly FieldHost[] = [
  { field: '内容', hostKey: 'text', missingHostReason: null },
  { field: '类型', hostKey: 'memoryType', missingHostReason: null },
  {
    field: '情感标签',
    hostKey: null,
    missingHostReason: '存储记录上没有「情感标签」键(L209 要求「该事件的主导情绪」);记录形状在 types/memory.ts,不在本单写域',
  },
  {
    field: '情感强度',
    hostKey: null,
    missingHostReason: '存储记录上没有「情感强度」键(L210 要求 0–10);记录形状在 types/memory.ts,不在本单写域',
  },
  { field: '重要性', hostKey: 'importance', missingHostReason: null },
  { field: '关联标签', hostKey: 'associationTags', missingHostReason: null },
  { field: '时间戳', hostKey: 'createdAtEpochSeconds', missingHostReason: null },
  { field: '激活值', hostKey: 'activation', missingHostReason: null },
  {
    field: '遗忘度',
    hostKey: null,
    missingHostReason: '存储记录上没有「遗忘度」键(L215 要求 0–100 随时间上升);现有件只做读数与模糊判定(natural-forgetting.ts／oblivion.ts),记录形状在 types/memory.ts',
  },
  {
    field: '巩固级别',
    hostKey: null,
    missingHostReason: '存储记录上没有「巩固级别」键(L216 要求 普通/重要/核心);现有件只有值域校验(consolidation-level.ts)与上限键 retentionCeiling,记录形状在 types/memory.ts',
  },
];

/**
 * 校验投影表与 `schema.ts` 的字段表**对齐**：
 * - 字段名**同序同集合**（少一行／多一行／改名／重复 ⇒ 抛错）；
 * - 有宿主 ⇒ `hostKey` 非空串且 `missingHostReason` 为 `null`；
 * - 无宿主 ⇒ `missingHostReason` 非空（**不许沉默地空着**）。
 */
export function assertFieldHostTable(rows: readonly FieldHost[] = FIELD_HOSTS): void {
  const names = rows.map((row) => row.field);
  if (names.length !== MEMORY_FRAGMENT_FIELD_NAMES.length) {
    throw new Error(`字段宿主投影必须与 schema.ts 同序同集合:期望 ${String(MEMORY_FRAGMENT_FIELD_NAMES.length)} 行,收到 ${String(names.length)} 行`);
  }
  for (const [index, expected] of MEMORY_FRAGMENT_FIELD_NAMES.entries()) {
    if (names[index] !== expected) {
      throw new Error(`字段宿主投影第 ${String(index + 1)} 行应为「${expected}」,收到「${String(names[index])}」`);
    }
  }
  for (const row of rows) {
    const hasHost = row.hostKey !== null;
    if (hasHost && (typeof row.hostKey !== 'string' || row.hostKey.length === 0)) {
      throw new Error(`字段「${row.field}」的宿主键不得为空串`);
    }
    if (hasHost && row.missingHostReason !== null) {
      throw new Error(`字段「${row.field}」已声明宿主 ⇒ 不得再带「缺宿主原因」(两者互斥)`);
    }
    if (!hasHost && (typeof row.missingHostReason !== 'string' || row.missingHostReason.trim().length === 0)) {
      throw new Error(`字段「${row.field}」无宿主 ⇒ 必须写明缺什么(不许沉默空着)`);
    }
  }
}

/** 一条**实际存储记录**的宿主判定（三态分列，不合并）。 */
export interface FragmentHostReport {
  /** 有宿主、且本条**带值**的字段。 */
  readonly hosted: readonly { readonly field: string; readonly hostKey: string; readonly hasValue: boolean }[];
  /** **根本没有宿主**的字段名（＝缺口，如实列名）。 */
  readonly missingHosts: readonly string[];
  /** 有宿主但**本条未带值**的字段名（≠ 没有宿主；不按「已带」处理）。 */
  readonly hostedWithoutValue: readonly string[];
  readonly contractNote: string;
}

/**
 * 判定一条存储记录带了哪些字段。
 * - 未知字段行（表外）由 `schema.ts` 的同一张表兜底：本函数只读 `FIELD_HOSTS`（已与 `schema.ts` 对齐）；
 * - 值为 `undefined`／`null` ⇒ **算「未带值」**（不按 0／空串顶）。
 */
export function judgeFragmentHosts(record: Readonly<Record<string, unknown>>): FragmentHostReport {
  assertFieldHostTable();
  const hosted: { field: string; hostKey: string; hasValue: boolean }[] = [];
  const missingHosts: string[] = [];
  const hostedWithoutValue: string[] = [];
  for (const row of FIELD_HOSTS) {
    if (row.hostKey === null) {
      missingHosts.push(row.field);
      continue;
    }
    const value = record[row.hostKey];
    const hasValue = value !== undefined && value !== null;
    hosted.push({ field: row.field, hostKey: row.hostKey, hasValue });
    if (!hasValue) hostedWithoutValue.push(row.field);
  }
  return { hosted, missingHosts, hostedWithoutValue, contractNote: FRAGMENT_HOST_CONTRACT_NOTE };
}
