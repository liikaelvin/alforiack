/**
 * core/turn.ts —— **最小闭环编排**(核心侧)
 *
 * 一句话进来 → 注入 → 一次模型调用 → 一句话出去(`team/spec-stage1.md` §1)。
 *
 * 用到的端口:`Llm`(一次调用;异步;失败只有一种表示 = reject)与 `ClockSource`
 * (算截止时刻;core 定策略、适配器执行)—— 见 `team/spec-stage1.md` §3。
 * **不用**:定时端口(阶段 1 无按点任务)、存储端口(状态从文件读属宿主侧动作)。
 *
 * ★ 零真实定时器、零轮次计数:本文件的全部时间输入都来自 `ClockSource.now()` 与
 *   宿主给定的**绝对时刻**(`TurnInput.deadline`)。
 */
import { assembleInjection } from './injection.js';
import { DeltaT } from './time.js';
/** 跑一次完整闭环。 */
export async function runTurn(deps, input) {
    const startedAt = deps.clock.now();
    const budget = DeltaT.between(startedAt, input.deadline);
    const injection = assembleInjection(input.archive, input.state, input.constraint);
    const request = {
        system: injection.text,
        messages: [{ role: 'user', content: input.sentence }],
        deadline: input.deadline,
    };
    const response = await deps.llm.complete(request);
    return {
        startedAt,
        deadline: input.deadline,
        budget,
        injection,
        request,
        response,
    };
}
