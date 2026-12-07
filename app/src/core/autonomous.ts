/**
 * core/autonomous.ts —— **自主说话总开关**（空闲循环 ＋ 主动开口）。
 *
 * 所有者 2026-12-07：「自主说话没完善。先注释掉。」
 * false ⇒：
 * - `GET /heartbeat` 不跳拍（不结算、不判断、不开口）；
 * - `core/modules/idle-cycle` 不跑循环（不写 idle turn／日记）；
 * - `adapters/proactive-open.ts:generateOpenings` 直接返回空（不调模型）。
 *
 * 恢复：改 true，并**先**把 `RULES_TEXT`／分层接进这两条（它们现在都不在新分层路径上，
 * 见 `TASK-JAILBREAK-S15` 的漏口）；否则等于把没防越狱规则的自主说话放回线上。
 */
export const AUTONOMOUS_SPEECH_ENABLED = false;

/** 停用理由（读数／日志原样用，不编别的说法）。 */
export const AUTONOMOUS_SPEECH_OFF_NOTE = '自主说话未完善，先停（所有者 2026-12-07）';
