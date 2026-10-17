/**
 * core/memory/reconsolidation.ts —— **提取 → 可改写窗口（再巩固）**（资产 `记忆系统.md` L94–113）
 *
 * ## 出处（原样句）
 * - L100「**提取使记忆进入一个**可以被改写的窗口**（再巩固）**,在那个窗口里更新过的记忆,旧的恐惧反应可以不再出现」；
 * - L104「而我们的库里已经有了入口 —— 日记系统的重读与主动联想检索」；
 * - L112–113「★ 而『可改写窗口』这一条解释了库里一件事:为什么**重读**会同时刷新激活值**与**带来新情绪
 *   —— **因为重读不是『再看一遍』,是把它重新交回给评价层过一遍**」。
 * - 判定出处:`design-diff-memory.md` **#10**（缺失／修代码／中）；
 *   `design-code-pending-master.md` MEM 片「L100~L113︱N｜提取使记忆进入可改写窗口（再巩固）｜/」（落点 `/`）。
 *
 * ## 本条补的是什么（C 类 · 不必新取值）
 * 改前:`grep -rn -E "再巩固|reconsolidat" app/src/` ⇒ **0 命中** —— 「提取」与「改写」之间**没有任何状态**:
 *   `retrieve()` 只读出条目,`writeMemory()` 直接落库,**中间那次「交回评价层」没有落点**。
 * 现在:`ReconsolidationWindow` 是**该状态的唯一持有者**,`openFrom / applyWithin / close` 三动作齐备。
 *
 * ## 数值纪律（R9）:本文件**不含任何数值**
 * 「窗口」的**时长**文档未载(L100 只说「一个可以被改写的窗口」,没有长度)
 * ⇒ 载荷里**没有**过期时刻/时长字段;窗口的**关闭**由调用方显式 `close()`(**不自动过期** ——
 *   代码不发明一个未载的时长)。
 */

/** 一个**开着**的可改写窗口(只由 `openFrom` 产出;调用方拿不到其它造法)。 */
export interface ReconsolidationWindow {
  readonly entryId: string;
  /** 开启时刻(= 提取发生的时刻;本文件**只透传**,不用它算任何长度)。 */
  readonly openedAtEpochSeconds: number;
  /** 本次提取的触发来源(必须写明:资产 L104 给的入口是「重读 / 主动联想检索」)。 */
  readonly source: '重读' | '主动联想检索';
  /** 窗口里**当前的值** —— 每次 `applyWithin` 都返回**新的**窗口对象(不改旧对象)。 */
  readonly current: {
    readonly text: string;
    readonly activation: number;
  };
  /** 窗口里发生的**每一次**更新(只追加,不改已有项)。 */
  readonly updates: readonly { readonly atEpochSeconds: number; readonly text: string; readonly activation: number }[];
}

/** 一次窗口内更新的输入。 */
export interface ReconsolidationUpdate {
  readonly text: string;
  readonly activation: number;
  readonly atEpochSeconds: number;
  /**
   * 本次新值**是否确实经由评价通路**(资产 L108/L113:这条边「走的是评价通路,不是直连」)。
   * ⚠️ 布尔**不是数值**;`false` ⇒ **抛错**(把「绕开评价直接写」挡在门外)。
   */
  readonly viaAppraisal: boolean;
}

/** 窗口的来源必须来自资产 L104 列出的两个入口(=「现在没有第三个入口」). */
const REOPEN_SOURCES: readonly ReconsolidationWindow['source'][] = ['重读', '主动联想检索'];

/**
 * **开启**:一次**提取**使该条进入可改写窗口。
 *
 * - `source` 不在 L104 的两个入口里 ⇒ **抛错**(不许凭空多出第三条入口);
 * - `atEpochSeconds` 非有限数 ⇒ **抛错**;
 * - **反复提取**:在同一个窗口上再 `openFrom` ⇒ `updates` 保留、`openedAt` 更新为本次提取时刻
 *   (提取多次就是一个仍开着的窗口,不并成两个窗口 —— L100 只写了「提取使…进入窗口」)。
 */
export function openFrom(
  source: ReconsolidationWindow['source'],
  extraction: { readonly entryId: string; readonly atEpochSeconds: number; readonly text: string; readonly activation: number },
  previous?: ReconsolidationWindow,
): ReconsolidationWindow {
  if (!REOPEN_SOURCES.includes(source)) {
    throw new Error(`再巩固窗口的入口只有「重读 / 主动联想检索」(资产 L104),收到 ${JSON.stringify(source)}`);
  }
  if (typeof extraction.entryId !== 'string' || extraction.entryId === '') {
    throw new Error(`提取的条目 id 不得为空(收到 ${JSON.stringify(extraction.entryId)})`);
  }
  if (!Number.isFinite(extraction.atEpochSeconds)) {
    throw new Error(`提取时刻必须是有限数(收到 ${String(extraction.atEpochSeconds)})`);
  }
  if (previous !== undefined && previous.entryId !== extraction.entryId) {
    throw new Error(`窗口属于 ${previous.entryId},不能拿 ${extraction.entryId} 的提取去续它(一条记忆一个窗口)`);
  }
  return {
    entryId: extraction.entryId,
    openedAtEpochSeconds: extraction.atEpochSeconds,
    source,
    current: { text: extraction.text, activation: extraction.activation },
    updates: previous === undefined ? [] : [...previous.updates],
  };
}

/**
 * **窗口内改写**:只有**开着**的窗口能被改写。
 * - `viaAppraisal !== true` ⇒ **抛错**(L108/L113:这条边「走的是评价通路,不是直连」);
 * - `atEpochSeconds` 早于开启时刻 ⇒ **抛错**(窗口之外的更新不属于本次再巩固);
 * - 非有限激活值 ⇒ **抛错**。
 */
export function applyWithin(window: ReconsolidationWindow, update: ReconsolidationUpdate): ReconsolidationWindow {
  if (update.viaAppraisal !== true) {
    throw new Error(
      `再巩固窗口内只接受经评价通路的更新(资产 L108「走的是评价通路,不是直连」)⇒ viaAppraisal 必须为 true;条目 ${window.entryId}`,
    );
  }
  if (!Number.isFinite(update.atEpochSeconds) || update.atEpochSeconds < window.openedAtEpochSeconds) {
    throw new Error(
      `更新时刻必须不早于窗口开启时刻(开启=${String(window.openedAtEpochSeconds)}),收到 ${String(update.atEpochSeconds)} —— 窗口外的改写不属于再巩固`,
    );
  }
  if (!Number.isFinite(update.activation)) {
    throw new Error(`更新后的激活值必须是有限数(收到 ${String(update.activation)})`);
  }
  return {
    ...window,
    current: { text: update.text, activation: update.activation },
    updates: [...window.updates, { atEpochSeconds: update.atEpochSeconds, text: update.text, activation: update.activation }],
  };
}

/** 关闭窗口 ⇒ 返回「窗口到底改了什么」的留档(窗口对象本身不返回值,故关闭动作必须留痕)。 */
export interface ReconsolidationOutcome {
  readonly entryId: string;
  readonly openedAtEpochSeconds: number;
  readonly closedAtEpochSeconds: number;
  readonly source: ReconsolidationWindow['source'];
  /** 窗口内更新次数(**观测值**,不是阈值)。 */
  readonly updateCount: number;
  /** 没被改动过的窗口(0 次更新)如实报出 —— 「提取了但没改写」是**一个合法的结果**。 */
  readonly changed: boolean;
  readonly updates: ReconsolidationWindow['updates'];
}

/** **关闭**:窗口期结束;`closedAtEpochSeconds` 早于开启时刻 ⇒ **抛错**(关闭不能先于开启)。 */
export function close(window: ReconsolidationWindow, closedAtEpochSeconds: number): ReconsolidationOutcome {
  if (!Number.isFinite(closedAtEpochSeconds) || closedAtEpochSeconds < window.openedAtEpochSeconds) {
    throw new Error(`关闭时刻不得早于开启时刻(开启=${String(window.openedAtEpochSeconds)}),收到 ${String(closedAtEpochSeconds)}`);
  }
  return {
    entryId: window.entryId,
    openedAtEpochSeconds: window.openedAtEpochSeconds,
    closedAtEpochSeconds,
    source: window.source,
    updateCount: window.updates.length,
    changed: window.updates.length > 0,
    updates: window.updates,
  };
}
