/**
 * ports。端口(接口)声明。
 * 没有实现 —— 不写逻辑。依赖禁令:本目录 **0 处可求值语句**(阶段 0 验收 A3;
 * 判定式见 `team/spec-stage0.md` §2.3)。
 *
 * **依据**:`施工决策.md` §六 的端口正典表(五条)+ §十四 的三条裁决。
 *
 * | 端口 | 状态 |
 * |---|---|
 * | `./clock.js` `ClockSource` | ✅ 已定(同步,已批) |
 * | `./scheduler.js` `Scheduler` | ⚠️ **最小形状已由团队裁定** —— 形状来源:**团队裁定 · 文档未载**(§六 只规定了职责;Lead 裁定 L-6;缺口 G-002) |
 * | `./store.js` `Store` | ⚠️ **按域分方法已定;各域载荷与签名待定** |
 * | `./llm.js` `Llm` | ✅ 已定(异步 · 单一失败模式 · `deadline` 传策略) |
 * | `IO` | **推迟**(理由见 `施工决策.md` §十四)—— **本目录里故意没有这个文件** |
 */

export type * from './clock.js';
export type * from './scheduler.js';
export type * from './store.js';
export type * from './llm.js';
