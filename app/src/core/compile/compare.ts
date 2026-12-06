/**
 * core/compile/compare.ts —— **两次编译的一致性比较**(spec §2 的 A / B / C / D)
 *
 * 四条判据(全部来自可读 spec §2):
 * - **A 比较层级**:数值级**逐位**一致(29 项逐项相同)＋ 产出级**指纹**一致;
 * - **B 浮点口径**:`零容差` —— 本文件**没有任何 epsilon/近似比较**,只用 `Object.is`
 *   与「十进制表示」双重相等(G-007,我方裁定,L-25 冻结);
 * - **C 输出顺序**:**项序必须稳定**,顺序变化即使值相同也判不通过;
 * - **D 差异呈现**:不一致时逐项给出 项名 / 两次取值 / 归属 / 处置。
 */

import { canonicalize, fingerprintOf } from '../shared/fingerprint.js';
import type { CheckId, ComparisonResult, CompileItem, CompileOutput, DiffEntry, Disposition, ItemValue } from '../../types/compile.js';

/**
 * 产出级指纹:覆盖**全部产出项**(29 项数值 ＋ 三块文本 ＋ 证据集合 —— spec §3「指纹口径」)。
 * ★ 一次性算好、随产出一起留档,比较时**只比较指纹字符串**,不重算。
 */
export function fingerprintItems(items: readonly CompileItem[]): string {
  return fingerprintOf(items);
}

/**
 * 差异处置:**按归属检查**映射(附录 §6 转述的 `档案编译规范` §5.5 失败矩阵)。
 * - **T1 / T2 / T6** ⇒ `硬拒`(拒绝编译);
 * - **T3 / T4 / T5 / T7** ⇒ `挂起`(允许降级 —— 单条作废 / 带报告冻结);
 * - `unattributed` ⇒ `挂起`,并在报告里作为**待裁**登记(不自造映射)。
 */
export function dispositionFor(check: CheckId): Disposition {
  if (check === 'T1' || check === 'T2' || check === 'T6') {
    return '硬拒';
  }
  return '挂起';
}

/** 取值的稳定文本形式(与指纹用的规范化口径一致,便于逐字核对)。 */
export function renderValue(value: ItemValue): string {
  return canonicalize(value);
}

/** 两个取值是否**逐位**相同(零容差)。 */
export function sameValue(left: ItemValue, right: ItemValue): boolean {
  if (typeof left === 'number' && typeof right === 'number') {
    // 双保险:数值相等(Object.is 区分 -0/NaN)且十进制表示一致(舍入方式一致)。
    return Object.is(left, right) && canonicalize(left) === canonicalize(right);
  }
  return canonicalize(left) === canonicalize(right);
}

/**
 * 比较两次编译的产出。
 * ★ 本函数**只比较,不修正、不挑选**:任何差异都原样进入 `diffs`。
 */
export function compareCompilations(runA: CompileOutput, runB: CompileOutput): ComparisonResult {
  const idsA = runA.items.map((item) => item.id);
  const idsB = runB.items.map((item) => item.id);
  const orderStable =
    idsA.length === idsB.length && idsA.every((id, index) => id === idsB[index]);

  const byIdB = new Map<string, CompileItem>();
  for (const item of runB.items) {
    byIdB.set(item.id, item);
  }

  const orderedIds: string[] = [...idsA];
  for (const id of idsB) {
    if (!orderedIds.includes(id)) {
      orderedIds.push(id);
    }
  }

  const diffs: DiffEntry[] = [];
  let numericBitwiseEqual = true;

  for (const id of orderedIds) {
    const itemA = runA.items.find((item) => item.id === id);
    const itemB = byIdB.get(id);
    if (itemA === undefined || itemB === undefined) {
      diffs.push({
        itemId: id,
        kind: 'missing',
        runA: itemA === undefined ? '(缺失)' : renderValue(itemA.value),
        runB: itemB === undefined ? '(缺失)' : renderValue(itemB.value),
        check: itemA?.check ?? itemB?.check ?? 'unattributed',
        disposition: dispositionFor(itemA?.check ?? itemB?.check ?? 'unattributed'),
      });
      continue;
    }
    if (itemA.kind !== itemB.kind || !sameValue(itemA.value, itemB.value)) {
      if (itemA.kind === 'number' && itemB.kind === 'number') {
        numericBitwiseEqual = false;
      }
      diffs.push({
        itemId: id,
        kind: itemA.kind === itemB.kind ? itemA.kind : 'missing',
        runA: renderValue(itemA.value),
        runB: renderValue(itemB.value),
        check: itemA.check ?? itemB.check ?? 'unattributed',
        disposition: dispositionFor(itemA.check ?? itemB.check ?? 'unattributed'),
      });
    }
  }

  const fingerprintEqual = runA.fingerprint === runB.fingerprint;
  return {
    identical: fingerprintEqual && orderStable && numericBitwiseEqual && diffs.length === 0,
    fingerprintEqual,
    numericBitwiseEqual,
    orderStable,
    diffs,
  };
}

/** 把比较结果渲染成**逐项**可读文本(spec §2 D:不得只给「不一致」)。 */
export function renderComparison(result: ComparisonResult): string {
  const head = [
    `指纹一致=${result.fingerprintEqual}`,
    `数值逐位一致=${result.numericBitwiseEqual}`,
    `顺序稳定=${result.orderStable}`,
    `总判据=${result.identical ? '通过' : '不通过'}`,
  ].join(' · ');
  if (result.diffs.length === 0) {
    return `${head}\n(无差异项)`;
  }
  const lines = result.diffs.map(
    (diff) =>
      `  项名=${diff.itemId} | 第一次=${diff.runA} | 第二次=${diff.runB} | 归属=${diff.check} | 处置=${diff.disposition}`,
  );
  return [head, `差异项 ${result.diffs.length} 条:`, ...lines].join('\n');
}

/** 归属缺省值的显式常量(供回报与测试引用,避免各处硬写字符串)。 */
export const UNATTRIBUTED: CheckId = 'unattributed';
