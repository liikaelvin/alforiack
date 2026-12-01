/**
 * core/ui-contract.ts —— **产品前后端之间的唯一契约**（`t-mx1p6yga-7rcpbx` 第 2 步）
 *
 * ## 为什么要它
 * 现状（所有者 2026-11-29「前端后端好像是割裂的」）：
 * 后端 `adapters/ui-api.ts`（约 3000 行路由）与前端 `team/ui/*.html`（单文件内联 JS）之间
 * **没有共享类型**：页面手写 18 条路径、手拼 body、手解 JSON ⇒ 改一处靠读代码对齐。
 *
 * 这一份把**最常用的两条**（`POST /turn`、`GET /chat/log`）的请求/响应形状收成 TS 类型：
 * - 后端：路由类型从这里取（编译期就能查）；
 * - 前端：`team/ui` 的 fetch 层今后按这份形状写（页面仍是 JS，但形状有唯一出处，可逐页迁移）；
 * - 自检：`app/scripts/check-ui-contract.mjs` 拿它跟页面里真写的字段对照（改漏了会红）。
 *
 * ## 纪律
 * - **只放形状**：不放业务规则、不读盘、不取钟（与 `core/**` 其余件同一条）；
 * - **字段名一字不改**：这是既有线上字段（`result.response`、`log.lines[*].who`…），改它等于改协议；
 * - 新增字段一律**可选**（老页面不传也能跑）。
 */

/** `POST /turn` 的请求体（页面与门铃都用这一条入口）。 */
export interface TurnRequestBody {
  /** 他说的那一句（必填；空 ⇒ 400）。 */
  readonly sentence: string;
  /** 绝对截止时刻（宿主给；本仓产品用 `now+600`／页面用 `now+120`）。 */
  readonly deadlineEpochSeconds: number;
  /**
   * 这句**是谁说的**：缺省 `user`（用户）；`teacher`＝门铃把她请教的那位的话推回来了
   * 〔DECISIONS #81〕（页面上记成第三个角色、并给她加“我找的人回话了”前缀）。
   */
  readonly from?: 'user' | 'teacher';
  /** 客户端去重用的唯一 id（不给 ⇒ 入口现造；同 id 的重发不跑第二轮）。 */
  readonly messageId?: string;
  /** 对照用：走旧链（只在切换前后对照时用）。 */
  readonly legacyTurn?: boolean;
}

/** `POST /turn` 响应里的 `result`（只列**页面真的读**的那几个；其余字段原样透传）。 */
export interface TurnResultShape {
  /** 她这一轮说出来的话（拆条后的几条用换行相接）。 */
  readonly response: string;
  /** 逐条呈现用（R99 拆条；无记号 ⇒ 一条）。 */
  readonly messages?: readonly string[];
  /** 去重命中 ⇒ `true`（这一轮没跑，回放上一轮）。 */
  readonly duplicate?: boolean;
  /** 服务商拒绝时给用户看的提示（她一个字都没说）。 */
  readonly refusalNotice?: string;
  /** 机读读数（形状随各段扩展，页面只透传／调试页读）。 */
  readonly readings?: Readonly<Record<string, unknown>>;
}

/** `GET /chat/log` 的一行（第三个角色 `teacher` 见 `core/handoff.ts`）。 */
export interface ChatLogLineShape {
  readonly at: number;
  readonly who: 'user' | 'her' | 'teacher';
  readonly text: string;
}

/** `GET /chat/log` 的 `result`（页面据此画历史＋挂“等着回话…”）。 */
export interface ChatLogResultShape {
  readonly lines: readonly ChatLogLineShape[];
  readonly gaps: readonly string[];
  readonly source: string;
  /** 她正在等谁回话（不在等 ⇒ `null`）。 */
  readonly handoffPending?: { readonly sessionId: string; readonly atEpochSeconds: number; readonly ageSeconds: number } | null;
  /** 等满超时只报一次（报过就把状态清掉）。 */
  readonly handoffExpired?: { readonly sessionId: string; readonly waitedSeconds: number; readonly timeoutSeconds: number };
}

/** 成功信封（本仓所有路由同形）。 */
export interface OkEnvelope<T> {
  readonly code: 'ok';
  readonly result: T;
}
