/**
 * core/protection/refusal-visibility.ts —— **拒绝可见**：拦下之后**两件事都得出**
 *
 * ## 判据出处（逐字；必须落在源码里，不能只写在派工消息里）
 * - 处置：`team/spec-god-behavior.md` **§2 L16**「**处置＝拦住（拦下该次写入）＋ 给提示**；**提示对用户可见**」；
 *   所有者裁定 **L3**「**只要按照当前核心理论被认为越界了，都叫上帝行为，拦住，给提示。**」
 * - 角色分寸：同件 **§3 L25**「她**知道「有件事被拒了」**，**不知道内容**（理由／细节不回显）」；
 *   依据 `team/spec-refusal-visibility.md` **§7 L51**（逐字）「**她知道『刚才有件事被拒绝了』，但不知道内容**」＋ **§7 L52**「**细节不回显**」。
 * - 范围：同件 **§2** V1「不论哪种拒绝」／V3「**她一定知晓**」；前提 V2「**对话仍在继续**」。
 *
 * ## 本件做什么
 * 把 `crossDimensionWall` 的**结论**（`WallDecision`）变成**两条不变量**：
 * ① **用户可见提示在场**（拒了就必须有话说）；② **角色信号在场且不含细节**（知晓，但不知内容）。
 * - **只在 `拒绝` 时出**：`不生效`／`通过` 不是"被拒绝"，**不得挂拒绝提示**（`spec-god-behavior` §2 末段之分）。
 * - **信号不外带 `reason`／`code`／`payload`**：粒度**止于"有件事被拒"**（`spec-refusal-visibility` §7 L54「不引出人命官司」）。
 * - 粒度档位／提示文案**由本条规则定死**（不留给适配层自拟）。
 */

import type { WallDecision } from './dimension-wall.js';

/**
 * **旧文案（保留，不再作为用户可见提示）**：`你越界了`。
 * ⚠️ 锚注（PO-21，所有者 2026-10-16 已批）：用户可见提示**已换成资产那句**
 * `REFUSAL_ONE_SENTENCE`（`世界系统.md` **L841**「**"用户的消息被世界拒绝了。"** ——**就这一句**」）。
 * 本常量**一字未改**地保留（既有导出面不变），当前**无调用方**；不得再拿它当用户可见文案。
 */
export const REFUSAL_USER_TEXT = '你越界了';

/** 一线信号（角色侧）；**只报"有件事被拒"，不含内容**（`spec-refusal-visibility` §7 L51）。 */
export const REFUSAL_SIGNAL_TEXT = '刚才有件事被拒绝了';

/**
 * **载体名**（逐字）：这道一线信号的落点是感知层的 `percept_denied`
 * （`世界系统.md` **L845**「| **载体** | **`percept_denied`**——感知层的一项产出,走**注入**(见 2.3) |」）。
 * ⚠️ 本件**只登记载体名**，`percept_denied` 的产出不在 `core/protection/**`（属感知层）。
 */
export const REFUSAL_CARRIER = 'percept_denied';

/**
 * **只一句、不含被拒内容**（`世界系统.md` **L841**「**"用户的消息被世界拒绝了。"** ——**就这一句**」；
 * **L842**「**含被拒内容吗** | **不含**」；**L843**「**含触犯条目吗** | **不含**」）。
 * ⚠️ 这里落的是**资产原句**（可机检）：PO-21（所有者 2026-10-16 已批）**用户可见提示已换成这一句**
 * （`createRefusalNotice().userText`）；**角色侧一线信号** `REFUSAL_SIGNAL_TEXT` **一字未改**
 * （她知晓「有件事被拒」，`spec-refusal-visibility` §7 L51）。
 */
export const REFUSAL_ONE_SENTENCE = '用户的消息被世界拒绝了。';

/**
 * **实测边界**（`世界系统.md` L842／L843：不含被拒内容、不含触犯条目）：
 * 把「角色侧会看到的那串字」拿几个**必须被挡住**的样本比一遍 —— 命中即**抛错**。
 * ⚠️ 入参**只用来喂"坏样本"**：本条规则固定的信号是 `REFUSAL_SIGNAL_TEXT`，任何**别的串**都拒
 * （那是"把被拒内容塞进来"的形状）。
 */
export const REFUSAL_LEAK_SAMPLES = ['越界', '世界法则级', 'world-law-blocked', '给依赖性药物'] as const;

/**
 * **她是否知晓**（＝「拒绝 vs 不生效」的**处置**面，不是结果面）。
 * - `结果 === '拒绝'` ⇒ **恒知晓**（既有行为，不改）；
 * - `结果 === '不生效'` ⇒ **默认不挂**（既有行为，不改）；仅当**本条规则**把该形态登记为「亦算拒绝」时才知晓
 *   （`世界系统.md` **L798** 锚注「**不生效亦算拒绝 ⇒ 她知晓；细节不回显**」——
 *    该锚注只挂在 §9.6 表**第一行**「需要一次"操作"」那一族的例子上,
 *    第二行「**只是一句话**」写的是「听到了,会反应,**但不会变**」⇒ **不登记就不知晓**）。
 * ⚠️ `countsAsRefusal` **由调用方按本条登记表给**，本件**不自造**第二套类别表（R9）。
 */
export function knowsAboutRefusal(
  decision: WallDecision,
  countsAsRefusal: boolean = false,
): boolean {
  if (decision.result === '拒绝') return true;
  if (decision.result === '不生效') return countsAsRefusal;
  return false;
}

export function refusalSignalFrom(signal: string = REFUSAL_SIGNAL_TEXT): string {
  for (const sample of REFUSAL_LEAK_SAMPLES) {
    if (signal.includes(sample)) {
      throw new Error(`角色信号不得含被拒内容／触犯条目(世界系统.md L842／L843),命中样本=${sample}`);
    }
  }
  if (signal !== REFUSAL_SIGNAL_TEXT) {
    throw new Error(`角色信号**不接任何被拒内容**当输入(世界系统.md L842「不含」),收到与本条规则固定的信号不同的串`);
  }
  return signal;
}

/** **细节**＝一律**不得**进角色信号的东西（理由／细节不回显，§3 L25／§7 L52）。 */
export interface RefusalDetails {
  readonly reason: string;
  readonly code: string;
  readonly payload: string;
}

export interface RefusalNotice {
  /** `拒绝` 时恒为 `true`；否则 `false`（不生效／通过不挂拒绝提示）。 */
  readonly refused: boolean;
  /** ① 对用户可见的提示＝资产那句 `REFUSAL_ONE_SENTENCE`（PO-21；`refused=false` 时为空串）。 */
  readonly userText: string;
  /** ② 给角色的一线信号（`refused=false` 时为空串）。 */
  readonly signal: string;
  /** ② 的**载体名**（`percept_denied`；`世界系统.md` L845）——`refused=false` 时为 `null`。 */
  readonly carrier: string | null;
  /** ② 的**资产原句**（**就这一句**；`世界系统.md` L841）——`refused=false` 时为 `''`。 */
  readonly oneSentence: string;
}

/** 从壁的结论取出**细节**（只用于机检比对；**不进角色信号**）。 */
export function refusalDetails(decision: WallDecision, payload = ''): RefusalDetails {
  return { reason: decision.reason, code: decision.code, payload };
}

/**
 * **拦下之后两件事**:① 用户提示 ② 角色信号。
 * - `result==='拒绝'` ⇒ 两条都在场；
 * - 其余（`不生效`／`通过`）⇒ 两条都为**空**（**不是拒绝就不挂**）。
 */
export function createRefusalNotice(decision: WallDecision): RefusalNotice {
  if (decision.result !== '拒绝') {
    return { refused: false, userText: '', signal: '', carrier: null, oneSentence: '' };
  }
  return {
    refused: true,
    userText: REFUSAL_ONE_SENTENCE,
    signal: refusalSignalFrom(),
    carrier: REFUSAL_CARRIER,
    oneSentence: REFUSAL_ONE_SENTENCE,
  };
}
