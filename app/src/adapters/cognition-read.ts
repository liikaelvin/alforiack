/**
 * adapters/cognition-read.ts —— 〔R69〕「查认知层」的**产品读口**（读盘 → core 纯函数 → 返回形状）
 *
 * ## 它补的是哪一格
 * R59 把「查认知层」的返回形状（`{self, aboutHim, work, notes, worldNudge?}`）写进了
 * `core/retrieval-tools.ts:readCognitionLayer`／`core/cognition/work-notes.ts`，但**产品路径上一个调用点都没有**
 * （R66 静态审查：(b)「便签 0 消费者」）。本件是那个调用点：把两份盘上状态读出来喂给它——
 * - 认知层槽位 `app/runtime/cognition.json`（`{schema, slots:{self,user,world}}`）：`self` 槽 → `self`，`user` 槽 → `aboutHim`；
 * - 认知层副状态 `app/runtime/cognition-side.json`（窗口＋便签，`adapters/cognition-side-store.ts`）：`work`／`notes`。
 *
 * ## `self` 的取法（不是「第一条」）
 * `self` 槽里的每一条都经 `core/cognition/self-view.ts:selfViewOfStatements` → `identity-current.ts:readCurrentIdentity`
 * 的只读投影取出原文，再用「；」连成一句、前置「你觉得自己是：」。**空槽 ⇒ `null`**（整行不渲染，不写「未填」）。
 *
 * ## 纪律
 * - **读口不写盘**：本件只有 `readFileSync`（经两个既有 store 的读函数），一个写入口都没有；
 * - 〔DECISIONS #81〕工作窗口已随工作块删除：本口只读便签与「她怎么看自己／怎么看他」；
 * - **坏文件 ⇒ 抛并点名**（两个 store 的既有口径，不静默当空库）；缺文件 ⇒ 空态（不是错误）；
 * - 便签**不过期**；便签满 20 ⇒ `worldNudge` 一句（世界提醒另列）。
 */
import { COGNITION_STORE_FILE, readCognitionFile } from './init-render.js';
import { cognitionSideFile, readSideFile } from './cognition-side-store.js';
import { readCognitionLayer, readCognitionPart, type CognitionPart } from '../core/retrieval-tools.js';
import type { CognitionReadView } from '../core/cognition/work-notes.js';
import { selfViewOfStatements, type SelfViewReading } from '../core/cognition/self-view.js';

/** 认知层文件缺省落点（与 `init-render.ts` 同一个常量，不另立路径）。 */
export { COGNITION_STORE_FILE };

/** `self` 槽 → 「她怎么看自己」（空槽 ⇒ `{self:null,line:null,ids:[]}`）。 */
export function selfViewOfFile(path: string = COGNITION_STORE_FILE): SelfViewReading {
  return selfViewOfStatements(readCognitionFile(path).slots['self'] ?? []);
}

/** `user` 槽 → 「她当前对他的评价」（逐条原文「；」连接；空槽 ⇒ `null`，不写占位）。 */
export function aboutHimOfFile(path: string = COGNITION_STORE_FILE): string | null {
  const rows = readCognitionFile(path).slots['user'] ?? [];
  if (rows.length === 0) return null;
  return rows.map((row) => row.text).join('；');
}

/** 一次「查认知层」的入参：`part` 要给就只取一块（`null`／缺省＝整份）。 */
export interface CognitionViewInput {
  readonly now: number;
  readonly part?: CognitionPart | null;
  /** 认知层槽位文件（缺省＝产品既有落点）。 */
  readonly cognitionPath?: string;
  /** 认知层副状态文件（缺省＝`app/runtime/cognition-side.json`）。 */
  readonly sidePath?: string;
}

/** 「查认知层」整份（照 `spec-her-tools.md:34-41` 的返回形状；`self`／`aboutHim` 现读认知层文件）。 */
export function cognitionViewOf(input: CognitionViewInput): CognitionReadView {
  const self = selfViewOfFile(input.cognitionPath ?? COGNITION_STORE_FILE);
  const aboutHim = aboutHimOfFile(input.cognitionPath ?? COGNITION_STORE_FILE);
  const side = readSideFile(input.sidePath ?? cognitionSideFile());
  return readCognitionLayer({
    side,
    now: input.now,
    self: self.self,
    aboutHim,
  });
}

/** 「查认知层」只取一块（`part` 必给；`notes` 另带 `worldNudge`）。 */
export function cognitionPartOfView(input: CognitionViewInput & { readonly part: CognitionPart }): Partial<CognitionReadView> {
  const self = selfViewOfFile(input.cognitionPath ?? COGNITION_STORE_FILE);
  const aboutHim = aboutHimOfFile(input.cognitionPath ?? COGNITION_STORE_FILE);
  const side = readSideFile(input.sidePath ?? cognitionSideFile());
  return readCognitionPart({ side, now: input.now, self: self.self, aboutHim }, input.part);
}

/** 工具口的**原始料**（`cognition.read` 用：core 纯函数现组视图，不在这里造形状）。 */
export interface CognitionSource {
  readonly side: ReturnType<typeof readSideFile>;
  readonly self: string | null;
  readonly aboutHim: string | null;
}

/**
 * 读两份盘上状态，交出 `cognition.read` 要的原始料（惰性调用：工具真被调了才读）。
 * 缺文件 ⇒ 空态；坏文件 ⇒ 两个 store 的既有口径照抛（不静默当空库）。
 */
export function cognitionSourceOf(input: { readonly cognitionPath?: string; readonly sidePath?: string } = {}): CognitionSource {
  const self = selfViewOfFile(input.cognitionPath ?? COGNITION_STORE_FILE);
  return {
    side: readSideFile(input.sidePath ?? cognitionSideFile()),
    self: self.self,
    aboutHim: aboutHimOfFile(input.cognitionPath ?? COGNITION_STORE_FILE),
  };
}
