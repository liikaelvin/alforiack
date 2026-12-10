/**
 * core/cognition/material.ts —— **认知层当「解释模板」的那一段材料**（H94·cw2）
 *
 * ## 出处（口径不在本件）
 * - `team/spec-cognition.md` §1–§3：认知层与记忆层是**两个集合、中间有交集**；交集条目只存引用
 *   （`CognitionSelection { id, memoryId, role }`，**没有** `text`／`detail`），内容一律经记忆只读视图现取；
 *   「记忆管生死，认知管选用」⇒ 本件**只读**记忆（`MemoryReadView.get／ids`，签名上没有写入口）。
 * - `team/spec-cognition.md` §3「当前引用」（`current`：槽位 → `CognitionSelection.id`）＝本段的**唯一取材口**；
 *   本件**不读**独有部分（`statements`）——那是「规矩／模板／立场」，不是这一轮取用的交集材料（PLAN §5 T3）。
 * - 「当解释模板」＝把当前引用作为**材料**递进提示词，**不给结论**：产出一律是
 *   「条目原文 ＋ 角色（概念点／细节）」这种事实行，没有任何指令行、判断行。
 *
 * ## 三条纪律（判据见 `app/_tmp/h94cw2/cw2-check.mjs`）
 * 1. **只递材料不递结论**：每行要么是段头，要么是 `- [槽位／角色] 原文` 的事实行；
 *    本件不写「所以你应该…」「建议…」这类行（措辞＝**团队构造**，文档未载）。
 * 2. **空集 ⇒ `null`**：没有任何当前引用／槽位清单为空 ⇒ 本轮**没有这段材料**，
 *    **不写「（无认知）」占位**（与涌现那格的「（本轮无涌现）」不同——那是既有口径，不照搬到新键）。
 * 3. **缺注入即抛**：`CognitionState` 形状不对、视图缺 `get`／`ids`、槽位清单非法、声明的槽位没有当前引用、
 *    现取到的原文是空串 ⇒ 一律抛并**点名**，不静默跳过、不拿空串顶。
 *
 * ## 不做什么
 * - **不写记忆**：本件收的是 `MemoryReadView`；视图上若还带 `store`／`update`／`delete` 之类写入口 ⇒ 抛
 *   （`spec-cognition.md:44`「签名级事实」——认知侧只暴露 `MemoryReadView { get(id), ids() }`）。
 * - **不写认知状态**：`selectCurrent`／`writeCognitionUnique` 不在这里调用；状态由调用方持有（本层纯读）。
 * - **不含任何数值**：本件没有阈值、没有条数上限（文档未载 ⇒ 不自定）。
 */
import { readCognition, resolveCurrent, type CognitionState } from './index.js';
import type { MemoryReadView } from '../../types/cognition.js';

/** 段头（渲染形态，**团队构造**）：材料自带段头，调用方只搬字面（同涌现材料「不加子块头」的做法）。 */
export const COGNITION_SEGMENT_TITLE = '【认知】';
/**
 * 段头副行（**团队构造**）：只说「这是材料、不是结论」——是一个**关于材料性质的事实说明**，
 * 不是给模型的指令行（没有任何「所以／应该／必须」）。
 */
const SEGMENT_SUBTITLE = '认知材料（条目原文取自记忆侧；这些是材料，不是结论）';

/** 角色 → 中文名（逐字取 `spec-cognition.md` §2「概念点／细节两种角色」；不改冻结值 `'concept' | 'detail'`）。 */
const ROLE_TITLES: Readonly<Record<'concept' | 'detail', string>> = { concept: '概念点', detail: '细节' };

/** **记忆只读视图上不该出现的写入口**（出现即抛：有人把可写对象递进来了）。 */
const WRITE_METHODS = ['store', 'update', 'delete', 'remove', 'write', 'append'] as const;

/** 一段认知材料（材料正文＋它取用了哪些槽位／哪些记忆条目）。 */
export interface CognitionMaterial {
  /** 进提示词的那段正文（段头 ＋ 事实行；**原文照搬**，不改写、不模糊化）。 */
  readonly text: string;
  /** 本轮取用的槽位（顺序＝入参顺序；缺省时＝`current` 的键序）。 */
  readonly slots: readonly string[];
  /** 本轮读穿的记忆 id（去重后保序；供核验「只读、没写」用）。 */
  readonly memoryIds: readonly string[];
}

/** 入参：`state`＋只读视图；`slots` 缺省＝`state.current` 的键（**派生，不发明**）。 */
export interface CognitionMaterialDeps {
  readonly state: CognitionState;
  readonly view: MemoryReadView;
  readonly slots?: readonly string[];
}

/** 统一抛法（同仓风格：前缀标模块，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[cognition] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** `CognitionState` 形状校验（缺键／类型不对 ⇒ 点名抛；不返回修正副本）。 */
function requireState(value: unknown): CognitionState {
  if (!isRecord(value)) fail(`CognitionState 不是对象：${JSON.stringify(value)}`);
  if (!Array.isArray(value['statements'])) fail('CognitionState.statements 须为数组（独有部分；本件不读，只校验形状）');
  if (!Array.isArray(value['selections'])) fail('CognitionState.selections 须为数组（交集引用）');
  if (!isRecord(value['current'])) fail('CognitionState.current 须为对象（槽位 → CognitionSelection.id）');
  return value as unknown as CognitionState;
}

/** 记忆只读视图校验：**必须有** `get`／`ids`，**必须没有**写入口（§3「签名级事实」）。 */
function requireReadView(value: unknown): MemoryReadView {
  if (!isRecord(value)) fail(`MemoryReadView 不是对象：${JSON.stringify(value)}`);
  if (typeof value['get'] !== 'function') fail('MemoryReadView 缺 get(memoryId)（认知侧只读记忆的取字口）');
  if (typeof value['ids'] !== 'function') fail('MemoryReadView 缺 ids()（现有记忆 id）');
  for (const name of WRITE_METHODS) {
    if (typeof value[name] === 'function') fail(`记忆视图上出现了写入口 ${name}()：认知侧只收 MemoryReadView{get,ids}（spec §3「签名级事实」）`);
  }
  return value as unknown as MemoryReadView;
}

/** 槽位清单校验：非空串、不重复、非空数组（重复＝「挂错了」被藏起来，不静默去重）。 */
function requireSlots(value: readonly string[]): readonly string[] {
  if (!Array.isArray(value)) fail(`slots 须为数组：${JSON.stringify(value)}`);
  if (value.length === 0) fail('slots 给了就是空的：要么不给自己推导（缺省＝current 的键），要么给一条真槽位');
  const seen = new Set<string>();
  for (const [index, slot] of value.entries()) {
    if (typeof slot !== 'string' || slot.trim() === '') fail(`slots[${String(index)}] 须为非空串：${JSON.stringify(slot)}`);
    if (seen.has(slot)) fail(`slots 含重复槽位 ${JSON.stringify(slot)}（不静默去重）`);
    seen.add(slot);
  }
  return value;
}

/**
 * 组一段**认知材料**（只读记忆、只给材料）。
 *
 * - 槽位缺省＝`readCognition(state).current` 的键（派生，不自选槽位）；
 * - 每个槽位经既有 `resolveCurrent` **读穿**记忆取字（认知侧不留副本）；
 * - **空集**（没有任何当前引用）⇒ 返回 `null`；
 * - 声明的槽位在 `current` 里查无此项、原文是空串、角色值不认识 ⇒ 抛并点名（缺注入即抛）。
 */
export function buildCognitionMaterial(deps: CognitionMaterialDeps): CognitionMaterial | null {
  if (!isRecord(deps)) fail(`buildCognitionMaterial 的入参不是对象：${JSON.stringify(deps)}`);
  const view = requireReadView(deps.view);
  const state = requireState(deps.state);
  // 读一层（深拷贝）：既校验形状，也保证本件不碰调用方的状态对象。
  const reading = readCognition(state);
  const slots = deps.slots === undefined ? Object.keys(reading.current) : requireSlots(deps.slots);
  if (slots.length === 0) return null; // 空集 ⇒ 本轮没有这段材料（不写占位）

  const lines: string[] = [`${COGNITION_SEGMENT_TITLE}${SEGMENT_SUBTITLE}`];
  const memoryIds: string[] = [];
  for (const slot of slots) {
    const resolution = resolveCurrent(state, view, slot);
    if (resolution === null) {
      fail(`槽位 ${JSON.stringify(slot)} 没有当前引用（current 里查无此项）：要么 selectCurrent 先选，要么把该槽位从 slots 里去掉（缺注入即抛）`);
    }
    const text = resolution.text;
    if (typeof text !== 'string' || text.trim() === '') {
      fail(`槽位 ${JSON.stringify(slot)} 现取到的原文是空串（记忆 id ${JSON.stringify(resolution.memoryId)}）：不拿空串顶材料`);
    }
    const roleTitle = ROLE_TITLES[resolution.role];
    if (roleTitle === undefined) fail(`槽位 ${JSON.stringify(slot)} 的角色值不认识：${JSON.stringify(resolution.role)}（只认 concept／detail）`);
    lines.push(`- [${slot}／${roleTitle}] ${text}`);
    if (!memoryIds.includes(resolution.memoryId)) memoryIds.push(resolution.memoryId);
  }
  return Object.freeze({
    text: lines.join('\n'),
    slots: Object.freeze([...slots]),
    memoryIds: Object.freeze(memoryIds),
  });
}
