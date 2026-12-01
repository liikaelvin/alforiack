/**
 * adapters/ui-api-init-extra.ts —— **B 单新增的两条只读路由**（一条调用口）：`GET /init/compose` ＋ `GET /init/state`
 *
 * ## 为什么单列一件
 * `ui-api.ts` 的 `buildUiRoutes` 被 `app/selfcheck/check-code-health.mjs` ② 盯着**单函数 ≤ 80 行**；
 * 把这两条路由的**装配**（配置对象、可选字段的展开）搬来这里，`buildUiRoutes` 只多**一行** `...buildInitExtraRoutes(config)`。
 * **语义一字未改**：两条路由的实现仍在 `./init-status.ts`（compose）与 `./init-state.ts`（state）。
 *
 * ## 写入口纪律
 * 两条**全是 `GET`**：`WRITE_ACTIONS` 一字未动（仍恰 5 条）；免鉴权集不变（这两条要 Bearer）。
 */
import { buildComposeRoute, type CompileReceipt } from './init-status.js';
import { buildInitStateRoute } from './init-state.js';
import type { InitSession } from './ui-api-world-types.js';
import type { ServiceRoute } from './local-service.js';

/** 这两条路由要的配置（＝`UiApiConfig` 的子集；`session` 可选，与 `buildUiRoutes` 一致）。 */
export interface InitExtraConfig {
  readonly session?: InitSession;
  readonly statePath: string;
  readonly draftPath?: string;
  readonly snapshotPath?: string;
}

/**
 * **编译回执**（`/init/compile` 写进会话；`/init/compose` 与 `GET /init/state` 读——**同一份**）。
 * 本单之前确认过的进程只留 `compileFingerprint`（没有 keys／bytes）⇒ 那两项如实 `null`，不出假读数。
 */
export function compileReceiptOf(session: InitSession | undefined): CompileReceipt | null {
  if (session === undefined) return null;
  const summary = session.compileSummary;
  if (summary !== undefined && summary !== null) return summary;
  return session.compileFingerprint === null ? null : { fingerprint: session.compileFingerprint, outputKeys: null, outputBytes: null };
}

/** 两条只读路由（`/init/compose`／`/init/state`）；顺序固定，便于读数比对。 */
export function buildInitExtraRoutes(config: InitExtraConfig): readonly ServiceRoute[] {
  const extra = {
    ...(config.draftPath === undefined ? {} : { draftPath: config.draftPath }),
    ...(config.snapshotPath === undefined ? {} : { snapshotPath: config.snapshotPath }),
  };
  const receipt = (): CompileReceipt | null => compileReceiptOf(config.session);
  return [
    // `B`：`/init/compose` **真实现**——把已编译结果组成「她将成为谁」的摘要。
    buildComposeRoute({ session: config.session, compileReceipt: receipt, ...extra }),
    // `B`：`/init/state`——确认后的**只读快照**（A 单 §4：confirm 后缺读回就缺这一条）。
    buildInitStateRoute({ session: config.session, statePath: config.statePath, compileReceipt: receipt, ...extra }),
  ];
}
