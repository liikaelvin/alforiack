/**
 * adapters/file-inputs.ts —— **档案与状态从文件来**(适配层)
 *
 * 出处:`team/spec-stage1.md` §1:「状态从**文件**来:改状态不需要改代码」。
 * 这是**宿主侧动作**,所以它在适配层,不在核心层(spec §3 末行「阶段 1 不要求存储端口:
 * 状态从文件读属宿主侧动作」)。
 *
 * ★ 状态文件里的**表达六维用正式键名**(`变量定义` §3.1–§3.6;经 task-22 / L-19 转达),
 *   且**按形状分别校验**:句长是区间(两端)、称呼是三选一、其余四个是标量。
 *   六个正式键名**缺一不可**,旧占位键名会被直接拒绝。
 */
import type { ArchiveInput, StateInput } from '../types/injection.js';
/** 读档案文件:`{ "persona": "..." }`。 */
export declare function readArchiveFile(path: string): ArchiveInput;
/**
 * 读状态文件:`{ "expression": { 六维正式键名… }, "emotion": {...} }`。
 * `expression` 必填(注入**有效**的那一块,六个维度缺一不可);
 * `emotion` 可选(注入**无效**,组装器会排除它)。
 */
export declare function readStateFile(path: string): StateInput;
