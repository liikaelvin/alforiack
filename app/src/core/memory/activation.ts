/**
 * core/memory/activation.ts —— **激活值** `B_i = ln( Σ t_j^(-d) )`(ACT-R 基础激活)
 *
 * ## 出处(直接量出,不用转述)
 * - `记忆系统.md` **L252–253**「`B_i = ln( Σ t_j^(-d) )`」；
 * - `记忆系统.md` **L256**「`t_j` = 第 j 次使用该记忆以来经过的时间;`d` = 衰减参数」；
 * - `记忆系统.md` **L258**「越频繁被使用、越近期被使用 → 激活值越高」；
 * - `记忆系统.md` **L244**「**激活值决定进不进上下文**」；L274「激活值超过阈值的记忆片段才会被检索」。
 *
 * ## 本轮改了什么(spec-fix-mememo §1 方案 A′)
 * 改前:激活值走**指数半衰**(一条以 **0.5 为底**的幂,半衰期作参数)——那是**另一件量的形状**:
 * 资产 L318 把「按艾宾浩斯曲线随时间上升」归给**遗忘度**。⇒ 本轮把激活值改成上式(幂律),
 * **半衰曲线不再出现在本文件、也不再接检索门**;遗忘度本身尚未接线(spec-fix-mememo §1 明确
 * 「半衰期**不是删掉,而是归位**」——归位动作＝交给遗忘度,属**后续**接线,见回报的未决项)。
 *
 * 负控制(旧式指数式)由**检查器自己**喂进判据(spec-fix-mememo §4 的 C3),不再由本文件提供 ——
 * 本文件里因此没有「0.5 为底的幂」这种字面。
 *
 * ## 数值纪律(R9)
 * `d`(`activationDecayExponent`)**只有符号、没有数值**(L256 原样句仅给「衰减参数」)
 * ⇒ 登记为 `mem.activation_decay_exponent`,由调用方传入;
 * **不给默认值**:缺了就 `undetermined`(绝不"缺了就悄悄换回指数式"——那会把 spec 要判的偏差藏起来)。
 */

import { requireNumber } from '../numeric/undetermined.js';
import type { Resolved } from '../../types/numeric.js';
import type { MemoryConfig, MemoryEntry } from '../../types/memory.js';

/**
 * **单条记忆在给定时刻的激活值**:`B_i = ln( Σ_j t_j^(-d) )`。
 *
 * - `t_j` ＝ **第 j 次使用以来的小时数**(`useEpochSeconds[j]` 到 `atEpochSeconds`);
 * - **每一次使用都进和式**(频繁 ⇒ 和式项多;近期 ⇒ 相应 `t_j` 小,即 L258 的两句话);
 * - `t_j <= 0`(某次使用在过去或**未来**)⇒ **抛错**:资产把 `t_j` 定义为「以来经过的时间」,
 *   未来时刻的 `t_j` 没有语义 ⇒ 拒收,不静默取整、也不加基线偏移。
 *
 * `d` 未传 ⇒ `undetermined`(`mem.activation_decay_exponent`)。
 */
export function activationAt(
  entry: Pick<MemoryEntry, 'useEpochSeconds' | 'activation'>,
  atEpochSeconds: number,
  config: Pick<MemoryConfig, 'activationDecayExponent'>,
): Resolved<number> {
  const exponent = requireNumber(config.activationDecayExponent, 'mem.activation_decay_exponent');
  if (exponent.status === 'undetermined') return exponent;
  if (entry.useEpochSeconds.length === 0) {
    throw new Error('激活值需要至少一次使用时刻(t_j 为空 ⇒ Σ 无项,R9:不发明基线)');
  }
  let sum = 0;
  for (const usedAt of entry.useEpochSeconds) {
    const hoursSinceUse = (atEpochSeconds - usedAt) / 3600;
    if (!(hoursSinceUse > 0)) {
      throw new Error(`第 j 次使用以来经过的时间必须为正,收到 ${String(hoursSinceUse)}h(时刻=${String(usedAt)})`);
    }
    sum += Math.pow(hoursSinceUse, -exponent.value);
  }
  if (!(sum > 0)) {
    throw new Error(`Σ t_j^(-d) 必须为正,收到 ${String(sum)}(R9:ln 的定义域)`);
  }
  return { status: 'resolved', value: Math.log(sum) };
}

/**
 * **一次「使用」之后**的新用法序列(旧序列 ＋ 本次时刻)。
 * 未来时刻(小于等于上一次)⇒ 抛错(序列必须**单调递增**,这是 `t_j` 能逐个算出来的前提)。
 */
export function useSequenceAfterUse(before: readonly number[], atEpochSeconds: number): readonly number[] {
  const last = before[before.length - 1];
  if (last !== undefined && !(atEpochSeconds > last)) {
    throw new Error(`使用时刻必须晚于上一次(${String(last)}),收到 ${String(atEpochSeconds)}`);
  }
  return [...before, atEpochSeconds];
}
