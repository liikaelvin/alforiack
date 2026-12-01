/**
 * core/catchup/index.ts —— **补演器 ＋ 冬眠两条通知**（B-23；`DECISIONS #59`／`#60`）的对外面
 *
 * 一进来就能看到的三件事：
 * - {@link catchUp}：`catchUp(t1, t2, state)` —— 事后诸葛亮，把 `(t1, t2]` 快速捋一遍；
 * - {@link gateOfMoment}／{@link hasContent}：〔B-25／`DECISIONS #62`〕**内容闸**——每个检查点执行前先问
 *   「有没有该处理的内容」，没有 ⇒ 不做、记 `noop`（不写摘要、不写轮档、不进界面痕迹）；
 * - {@link settleBlank}：两条世界通知 ⇒ 判 `补演`／`冬眠`（**判时长只读载荷时间戳**）；
 * - {@link coarsenBlank}：冬眠的粗化结算（连续量闭式一次算、离散动作合并成一次「醒来整理」）。
 *
 * 纪律：本目录**不新增定时器**、不读钟、不读盘、不写盘（验收 ⑥ 用正则扫本目录，命中 0）。
 */

export * from './types.js';
export * from './schedule.js';
export * from './moments.js';
export * from './content.js';
export * from './continuous.js';
export * from './actions.js';
export * from './run.js';
export * from './blank.js';
