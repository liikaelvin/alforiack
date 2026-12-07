/**
 * core/support-consumers-request.ts —— 〔TASK-PROTOCOL-REQUEST-20261207〕**请求协议的两条读者登记**
 *
 * 抽成单独文件是为了不动 `support-consumers.ts` 的既有行数（它在 400 行棘轮登记里）。
 * 由 `support-consumers.ts` 展开进 `ARTIFACT_READERS`。
 */
import type { ArtifactReader } from './support-consumers.js';

export const REQUEST_ARTIFACT_READERS: readonly ArtifactReader[] = [
  {
    /* 〔请求协议·S3〕**提示词渲染**在出话前等记忆库版本对齐（`/turn` 出话层；等不到只记 gap、不阻断）。
     * 这就是「情绪/情感/记忆 → 提示词渲染」那条版本边的落地读者。 */
    id: 'prompt-render-waits-memory-version',
    kind: 'code',
    anchor: 'app/src/adapters/ui-api-turn-reply.ts:68',
    reads: ['memory-library'],
  },
  {
    /* 〔请求协议·R5〕**审计读数**：`/request` 每次派发一行（actor/id/ok/code/waited/idempotent），进 stderr。 */
    id: 'request-audit-stderr',
    kind: 'report',
    anchor: 'app/src/adapters/request-route.ts:60',
    reads: ['memory-library'],
  },
];
