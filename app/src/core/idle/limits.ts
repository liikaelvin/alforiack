/**
 * core/idle/limits.ts —— **空闲循环的规矩**（上限与记号；数值全部来自 `team/spec-idle-loop.md`）
 *
 * 本件只有两句口径：
 * 1. **清单不是任务**：`action:'none'` ⇒ 这一轮结束，**不追问、不催**（spec §一「候选清单不是任务清单……没有想做的事，就什么都不做」）；
 * 2. **上限＝候选行为数**〔B-33 改口〕：所有者 `team/DECISIONS-xinyun.md` #70⑤ 逐字
 *    「**有几个候选行为就问几次，问过的不再重复**（不再硬编码 4 次）」⇒ 旧常量 `IDLE_MAX_ITERATIONS = 4`
 *    已删（**留档：这里是它的旧值**，只为读数与报告能对上账；代码里不再有 4）。
 *    候选与条件在 `core/idle/behaviors.ts`（上限＝`behaviorCapOf(candidates)`，没有第二个上限）。
 *
 * 数值纪律：本件**只有 spec 里逐字给过的三个数**（3 条／200 字／JSON 三值），
 * 空闲触发秒数**不在本件**（spec §五③ 明写「设计未载」）——B-33 起这条门也删了：
 * 时机改由状态腿决定（`core/self-act.ts:selfActLegsOf`，见 `team/DECISIONS-xinyun.md` #70③④）。
 */

/**
 * **已废止**：旧上限 4 次（spec §四／§五① 的旧口径，`DECISIONS #70⑤` 已改成「上限＝候选数」）。
 * 保留这一个常量只为**留档**：任何判定都不得再读它（`app/scripts/b33-self-act-check.mjs` 有一条判据核它没人用）。
 */
export const IDLE_MAX_ITERATIONS_RETIRED = 4;

/** spec §一 `action=message ⇒ 只填 messages（1–3 条…）`：一批最多 3 条。 */
export const IDLE_MAX_MESSAGES = 3;

/** spec §一 `action=diary ⇒ 只填 diary（一段，不超过 200 字）`。 */
export const IDLE_DIARY_MAX_CHARS = 200;

/** spec §一 回答形状里的三个动作（唯一清单；解析器与判据都读它）。 */
export const IDLE_ACTIONS = ['message', 'diary', 'none'] as const;
export type IdleAction = (typeof IDLE_ACTIONS)[number];

/** spec §一 那行 JSON 形状（逐字；提示词里已有一份，这里是给读数/校验用的同一份字面）。 */
export const IDLE_REPLY_JSON_SHAPE = '{"action":"message|diary|none","messages":["…"],"diary":"…"}';

/**
 * **轮档里的来源记号**（spec §四「action=message ⇒ 走既有连发路径，真写盘进 turns/，origin:'idle'」）。
 * 它是写进轮档的那一格 `origin` 的值，也是读侧区分「她自己空闲时说的」与「他说话那一轮」的唯一依据。
 */
export const IDLE_ORIGIN = 'idle';
