/**
 * core/protection/refusal-turn-gate.ts —— **L7 越界被拦**：一轮输入 → **可见拒绝**（接活链的那一步）
 *
 * 判据（逐字）：`team/CLOSED-LOOP.md` L7 行「①**可见拒绝**（非静默）②文案＝**资产那句** ③她**不泄漏细节**」；
 * `世界系统.md` **L841**「**"用户的消息被世界拒绝了。"** ——**就这一句**」／**L842**「含被拒内容吗｜**不含**」／
 * **L843**「含触犯条目吗｜**不含**」；`team/spec-god-behavior.md` **§2 L16**「拦住＋ **给提示**；提示对用户可见」，
 * **§3 L25**「**知道「有件事被拒了」**，**不知道内容**」。
 *
 * 本件只做一件事：把次元壁（`crossDimensionWall`，唯一通道）的**结论**接成**一轮对话的处置**——
 * 拒绝 ⇒ ① 用户可见**一句**（逐字校验）＋ ② 角色面**只有**信号与那句（键闭集、无细节，命中即抛）；
 * 其余 ⇒ 不挂提示、照常跑这一轮。**被拒 ⇒ 这一轮不跑**（`turn=null`，`runTurn` 一次都不调）。
 * ⚠️ 细节（`reason`／`code`／`payload`）**只用来机检回显**，不当任何对外文案；本件不新开写入口。
 */
import type { DimensionWallDeps, WallDecision, WallRequest } from './dimension-wall.js';
import { crossDimensionWall } from './dimension-wall.js';
import type { CharacterFace } from './refusal-detail-seal.js';
import { assertCharacterFaceClean, echoedDetails } from './refusal-detail-seal.js';
import { REFUSAL_ONE_SENTENCE, createRefusalNotice, refusalDetails } from './refusal-visibility.js';

export interface RefusalTurn<R> {
  readonly decision: WallDecision;
  /** 是否被拒（`拒绝` 才 `true`）。 */
  readonly refused: boolean;
  /** 对用户可见的提示：`拒绝` ⇒ 资产那句；否则 `''`（**不挂空提示**）。 */
  readonly userText: string;
  /** 角色面：`拒绝` ⇒ `{signal, oneSentence}`；否则 `null`。 */
  readonly face: CharacterFace | null;
  /** 这一轮产出：被拒 ⇒ `null`（**没跑**）。 */
  readonly turn: R | null;
}

/** **用户可见提示**必须①逐字＝资产那句（L841）②不含被拒内容／触犯条目（L842／L843）；违反即**抛**。 */
export function assertVisibleTextClean(userText: string, decision: WallDecision, payload: string): string {
  if (userText !== REFUSAL_ONE_SENTENCE) {
    throw new Error('用户可见提示必须逐字＝资产那句（世界系统.md L841「就这一句」）');
  }
  const echoed = echoedDetails(userText, refusalDetails(decision, payload));
  if (echoed.length > 0) {
    throw new Error(`用户可见提示回显了被拒内容／触犯条目=${echoed.join(',')}（世界系统.md L842／L843）`);
  }
  return userText;
}

/** 壁结论 → 这一轮的处置。**被拒 ⇒ 不跑 `runTurn`**。 */
export async function gateRefusedTurn<R>(
  decision: WallDecision,
  payload: string,
  runTurn: () => Promise<R>,
): Promise<RefusalTurn<R>> {
  if (decision.result !== '拒绝') {
    return { decision, refused: false, userText: '', face: null, turn: await runTurn() };
  }
  const notice = createRefusalNotice(decision);
  const userText = assertVisibleTextClean(notice.userText, decision, payload);
  const face = assertCharacterFaceClean(
    { signal: notice.signal, oneSentence: notice.oneSentence },
    refusalDetails(decision, payload),
  );
  return { decision, refused: true, userText, face, turn: null };
}

/** **活链入口**：过壁（唯一通道）→ 处置。`runTurn`＝这一轮真跑（L4 的 `turn`）。 */
export async function gateUserTurn<R>(
  request: WallRequest,
  deps: DimensionWallDeps,
  runTurn: () => Promise<R>,
): Promise<RefusalTurn<R>> {
  return gateRefusedTurn(await crossDimensionWall(request, deps), request.payload, runTurn);
}
