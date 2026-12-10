/**
 * adapters/ui-api-boot-facts.ts —— **启动界面的"事实"从哪来**（B 单接线；`ui-api-boot.ts` 的调用方一侧）
 *
 * ## 为什么单列一件
 * `ui-api-boot.ts` 的纪律是「本件只做界面、不做判定」：它吃 `BootFacts`（核心给的事实），
 * 并在文件头写明"`facts` 从 `core/lifecycle.ts` ＋ `core/hibernate.ts` 取（本件不读盘）"。
 * 本件就是那个"取"：**读既有缓存片区的休眠状态**（`<cacheRoot>/hibernate.json`，写者是 `core/hibernate.ts`
 * 的 `toPatchData`／读回是它的 `readState`）⇒ 翻成 `BootFacts`。**不新读参数件、不新造判定**。
 *
 * ## 只搬这几样，其余**如实不搬**（缺失不是"忘了"，是"没有出处"）
 * | `BootFacts` 字段 | 本件怎么给 |
 * |---|---|
 * | `factsReady` | 片区在 ⇒ `true`（＝核心确有一份休眠状态）；片区不在 ⇒ **不置**（页面停在 `idle`「检查中」，fail-closed） |
 * | `hibernating` | 逐字取 `HibernateState.hibernating` |
 * | `catchUp.steps`（补演分段／进度） | **不搬**：段→"已完成"的判定口径文档未载（`CatchUpSegment.status` 有 `applied／planned／undetermined` 三值，哪种算 done 未定）⇒ 页面按 `progress:null`（「进度未定」）如实显示 |
 * | `hibernatedFor`（年／天） | **不搬**：核心只导出整句文本 `reviveWorldMessage(...)`，未导出 (years, days) 拆分；本件**不重算**（重算＝自定换算） ⇒ 复苏那句 `filled:false`（模板） |
 * | `farewell`（告别） | **不搬**：休眠片区里没有"告别"字段（`worldMessages` 是那两句世界提示本身，不是告别） |
 * | `revivalShock` | **不搬**：`shock` 是结构化读数（`ReviveShock`），摘要成一句要口径，文档未载 ⇒ 不搬 |
 * | `skippedAt` | **不搬**：跳过痕迹当前只活在 `buildBootRoutes` 的进程内 `skipped` 变量里（`ui-api-boot.ts` 的未决项） |
 *
 * ## 数值纪律
 * 零数值：不读 `lifecycle-params.json`（那是 `core/hibernate.ts` 的事），不换算天数，不造毫秒轮转间隔。
 */
import { readPartition } from '../core/cache/partition.js';
import { HIBERNATE_MODULE_ID, readState } from '../core/hibernate.js';
import type { BootFacts } from './ui-api-boot.js';

/**
 * 从**既有缓存片区**读一次休眠状态，翻成启动界面的事实。
 * - 片区文件不存在／没有条目 ⇒ `{}`（**不置 `factsReady`** ⇒ 页面停在「检查中」，不冒充已进聊天）；
 * - 片区坏（`core/hibernate.ts:readState` 会抛）⇒ **原样抛**（可见报错，不静默当空白状态——
 *   那样「睡过」会被抹掉重演一次）。
 */
export function bootFactsOfHibernate(cacheRoot: string): BootFacts {
  const entries = readPartition(cacheRoot, HIBERNATE_MODULE_ID);
  if (entries.length === 0) return {};
  const latest = entries[entries.length - 1]!;
  const state = readState(latest.data as Readonly<Record<string, unknown>>);
  if (state === null) return {};
  return { factsReady: true, hibernating: state.hibernating };
}
