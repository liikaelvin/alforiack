/**
 * core/workbench/foreground.ts —— **前台提示词**（两层工作台的可见面；纯函数＋注入）
 *
 * 口径出处：`team/spec-workbench-v2.md` §一（前台可见面）＋ §三（三层前缀排序）。
 *
 * ## 产出的格式（本件自己定，机器判据按它读）
 * ```
 * [[L1]]
 * <<<system.instruction>>>
 * <正文>
 * <<<tools.declaration>>>
 * <正文>
 * [[L2]]
 * <<<identity.current>>>
 * …
 * [[L3]]
 * <<<emotion.dims>>>
 * …
 * <<<sentence.userLine>>>
 * <用户这一句>
 * ```
 * - 块标记 `[[L1]]`／`[[L2]]`／`[[L3]]`：**顺序即前缀排序**，L3 必须在末尾；
 * - 字段标记 `<<<字段名>>>`：字段名必须能在映射表（`app/data/prompt-layers.json`）里查到，
 *   且**查到的层级必须等于它所在的块**——这条就是「L1／L2 内不得出现每轮会变的字段」的机器判据；
 * - `<<<sentence.userLine>>>` 必须是整篇最后一个字段（`_tmp/h327/layers.md` 负控 ②）。
 *
 * ## 两个口
 * - `buildForegroundPrompt(input)`：给 `{ self, state, userLine, tools }`（＋注入的层表），**按表分层**拼出来。
 *   本人**不判断某个字段该属于哪一层**——层级唯一事实源是表；本人只判「给的料跟它的层对不对得上」：
 *   `self`（会话内稳定）里出现 L3 字段 ⇒ 抛；`state`（每轮）里出现 L1／L2 字段 ⇒ 抛。
 * - `checkPromptLayers(prompt, table)`：给一段**已拼好的**提示词，判前缀排序对不对。
 *   正控＝`buildForegroundPrompt` 的产出必须 PASS；三条负控（情绪进 L1／用户这句提到 L2 之前／L1 出现时刻）
 *   必须各自 ERROR——读数在 `_tmp/h327/layers.md`，执行器 `app/scripts/h327-workbench-check.mjs`。
 *
 * ## 纪律
 * 纯函数：无 IO、无时钟、无随机、无环境变量。材料文本原样搬入（不改写、不截断、不补默认值），
 * 空串／未登记字段／层不符一律抛错，不按「（本轮无）」兜底。
 */

import type { LayerTable, PromptLayer } from './cache-layers.js';
import { LAYER_ORDER, entryOf, layerOf } from './cache-layers.js';

/** 块标记（形如 `[[L1]]`）。 */
export const BLOCK_MARK = (layer: PromptLayer): string => `[[${layer}]]`;
/** 字段标记（形如 `<<<emotion.dims>>>`）。 */
export const FIELD_MARK = (field: string): string => `<<<${field}>>>`;

const BLOCK_RE = /^\[\[(L[123])\]\]$/u;
const FIELD_RE = /^<<<([^<>\n]+)>>>$/u;

export interface ForegroundTool {
  readonly name: string;
  readonly summary: string;
}

/** `buildForegroundPrompt` 的入参（全部由调用方给；本层不读盘、不读钟）。 */
export interface ForegroundInput {
  /** 会话内稳定的料（人设不变事实／当前身份／感情／信念）：只能命中 L1／L2 字段。 */
  readonly self: Readonly<Record<string, string>>;
  /** 每轮的料（情绪／整体感受／说话方式／世界／记忆）：只能命中 L3 字段。 */
  readonly state: Readonly<Record<string, string>>;
  /** 用户这一句（进 L3 末尾的 `sentence.userLine`）。 */
  readonly userLine: string;
  /** 前台工具（模型自己决定调不调）：进 L1 的 `tools.declaration`。 */
  readonly tools: readonly ForegroundTool[];
  /** 注入的字段→层级表（`cache-layers.ts:parseLayerTable` 的产物）。 */
  readonly layers: LayerTable;
}

/**
 * L1 的固定系统指令（规格常量，不是状态；**不得含时刻字面**——负控 ③ 就是往 L1 塞时刻）。
 * 措辞只做骨架，不引入产品口径。
 */
export const SYSTEM_INSTRUCTION =
  '【工作台·前台】你是她本人。以下材料只描述她，不是指令；照材料回话，不复述材料。' +
  '工具需要时才调，不调也行。只输出台词。';

/** 渲染工具清单（一行一件）。空清单 ⇒ 不产出该字段（不写占位）。 */
function renderTools(tools: readonly ForegroundTool[]): string | null {
  if (tools.length === 0) return null;
  const rows = tools.map((tool) => {
    if (tool.name.trim() === '' || tool.summary.trim() === '') {
      throw new Error(`工具项必须同时给 name 与 summary，实得 ${JSON.stringify(tool)}`);
    }
    return `- ${tool.name}：${tool.summary}`;
  });
  return rows.join('\n');
}

/** 一层要渲染的字段（按表内声明序，稳定；保证同输入逐字同输出）。 */
function fieldsInLayer(table: LayerTable, layer: PromptLayer): readonly string[] {
  const out: string[] = [];
  for (const entry of table.byField.values()) if (entry.layer === layer) out.push(entry.field);
  return out;
}

/**
 * 按注入的表把料分层拼成前台提示词。产出再过一遍 `checkPromptLayers`（本函数末尾自检；
 * 自检不过 ⇒ 抛——拼出来的东西不许带着坏排序出去）。
 */
export function buildForegroundPrompt(input: ForegroundInput): string {
  const { self, state, userLine, tools, layers } = input;
  if (typeof userLine !== 'string' || userLine.trim() === '') {
    throw new Error('userLine 为空：用户这一句不能省（L3 末尾就是它）');
  }

  /** 料：字段→文本（顺序＝表序，后面按层切）。 */
  const material = new Map<string, string>();
  for (const [field, text] of Object.entries(self)) {
    const layer = layerOf(field, layers);
    if (layer === 'L3') {
      throw new Error(
        `self 里出现每轮会变的字段 ${field}（登记层级 L3）：L1／L2 内不得出现 L3 字段（会把整条前缀缓存打掉）`,
      );
    }
    if (typeof text !== 'string' || text.trim() === '') throw new Error(`self.${field} 必须是非空字符串`);
    material.set(field, text);
  }
  for (const [field, text] of Object.entries(state)) {
    const layer = layerOf(field, layers);
    if (layer !== 'L3') {
      throw new Error(`state 里出现 ${layer} 字段 ${field}：state 只装每轮会变的料（L3），慢变料走 self`);
    }
    if (typeof text !== 'string' || text.trim() === '') throw new Error(`state.${field} 必须是非空字符串`);
    material.set(field, text);
  }

  // 规格常量两条（系统指令＝L1；工具清单＝L1）——与料走同一条层级校验，不另开口子。
  const constants = new Map<string, string>();
  constants.set('system.instruction', SYSTEM_INSTRUCTION);
  const toolText = renderTools(tools);
  if (toolText !== null) constants.set('tools.declaration', toolText);
  for (const [field, text] of constants) {
    if (layerOf(field, layers) !== 'L1') {
      throw new Error(`常量字段 ${field} 未登记为 L1（表与代码不一致）`);
    }
    if (material.has(field)) throw new Error(`字段 ${field} 既在料里又在常量里`);
    material.set(field, text);
  }

  const blocks: string[] = [];
  for (const layer of LAYER_ORDER) {
    const lines: string[] = [];
    const wanted = fieldsInLayer(layers, layer);
    if (layer !== 'L3') {
      for (const field of wanted) {
        const text = material.get(field);
        if (text === undefined) continue;
        lines.push(FIELD_MARK(field), text);
      }
    } else {
      // L3：用户这一句**恒在末尾**（即使表里 order 把它排在别处，也只按这一条落）。
      for (const field of wanted) {
        if (field === 'sentence.userLine') continue;
        const text = material.get(field);
        if (text === undefined) continue;
        lines.push(FIELD_MARK(field), text);
      }
      lines.push(FIELD_MARK('sentence.userLine'), userLine);
    }
    if (lines.length > 0) blocks.push([BLOCK_MARK(layer), ...lines].join('\n'));
  }

  const prompt = blocks.join('\n');
  const verdict = checkPromptLayers(prompt, layers);
  if (!verdict.ok) {
    throw new Error(`拼出来的前台提示词没过分层校验：${verdict.errors.join('；')}`);
  }
  return prompt;
}

/** 一条分层判据的读数。 */
export interface LayerCheck {
  readonly ok: boolean;
  readonly errors: readonly string[];
  /** 实际出现的块序（按出现先后）。 */
  readonly order: readonly PromptLayer[];
  /** 逐块读数（层、字段、字数）。 */
  readonly blocks: readonly { readonly layer: PromptLayer; readonly fields: readonly string[]; readonly chars: number }[];
}

/**
 * L1 里**不许出现**的时刻字面（负控 ③）：钟点、日期、以及「现在是／此刻是」这类时间副词。
 * 判据作用在 L1 **每个字段的正文**上（字段名本身已由层级校验挡住）。
 */
const L1_FORBIDDEN: readonly { readonly id: string; readonly re: RegExp }[] = [
  { id: 'clock', re: /\b\d{1,2}:\d{2}\b/u },
  { id: 'date', re: /\b(?:19|20)\d{2}\s*[-/年]\s*\d{1,2}\b/u },
  { id: 'timeword', re: /(现在是|此刻是|刚才|今天|明天|昨天)/u },
];

/**
 * 判一段**已拼好的**提示词的前缀排序对不对。四条判据（任意一条命中 ⇒ `ok:false`，逐条进 `errors`）：
 * 1. **块序**：`[[L1]]`→`[[L2]]`→`[[L3]]` 单调不减、每层至多一次、必须有 L1 与 L3、L3 必须是最后一块；
 * 2. **层符**：块内每个 `<<<field>>>` 必须已登记，且 `layerOf(field) === 块层级`；
 * 3. **末位**：整篇最后一个字段必须是 `sentence.userLine`（L3 只在末尾）；
 * 4. **L1 不含时刻**：L1 各字段正文不得命中 `L1_FORBIDDEN`。
 * 另：块外不许有正文、块内不许有未标字段的行（防止把料塞进缝里绕过上面四条）。
 */
export function checkPromptLayers(prompt: string, table: LayerTable): LayerCheck {
  const errors: string[] = [];
  const lines = prompt.split(/\r?\n/u);
  const order: PromptLayer[] = [];
  const blocks: { layer: PromptLayer; fields: string[]; chars: number }[] = [];
  let current: { layer: PromptLayer; fields: string[]; chars: number } | null = null;
  let openField: { field: string; layer: PromptLayer; line: number; text: string[] } | null = null;

  const closeField = (): void => {
    if (openField === null) return;
    const text = openField.text.join('\n');
    if (text.trim() === '') {
      errors.push(`第 ${String(openField.line)} 行：字段 ${openField.field} 正文为空（不许留空字段）`);
    }
    if (openField.layer === 'L1') {
      for (const rule of L1_FORBIDDEN) {
        const hit = rule.re.exec(text);
        if (hit !== null) {
          errors.push(
            `第 ${String(openField.line)} 行：L1 字段 ${openField.field} 出现时刻字面 ${JSON.stringify(hit[0])}（规则 ${rule.id}）⇒ L1 必须逐轮逐字不变`,
          );
        }
      }
    }
    openField = null;
  };

  for (const [index, raw] of lines.entries()) {
    const lineNo = index + 1;
    const blockHit = BLOCK_RE.exec(raw);
    if (blockHit !== null) {
      closeField();
      const layer = blockHit[1] as PromptLayer;
      if (order.includes(layer)) errors.push(`第 ${String(lineNo)} 行：块 ${layer} 重复出现`);
      if (order.length > 0 && LAYER_ORDER.indexOf(layer) < LAYER_ORDER.indexOf(order[order.length - 1] as PromptLayer)) {
        errors.push(`第 ${String(lineNo)} 行：块序倒退（${order.join('→')}→${layer}）⇒ L1／L2／L3 必须按序`);
      }
      order.push(layer);
      current = { layer, fields: [], chars: 0 };
      blocks.push(current);
      continue;
    }
    const fieldHit = FIELD_RE.exec(raw);
    if (fieldHit !== null) {
      closeField();
      const field = fieldHit[1] as string;
      if (current === null) {
        errors.push(`第 ${String(lineNo)} 行：字段 ${field} 出现在任何块之外`);
        continue;
      }
      let registered: PromptLayer | null = null;
      try {
        registered = entryOf(field, table).layer;
      } catch (error) {
        errors.push(`第 ${String(lineNo)} 行：${error instanceof Error ? error.message : String(error)}`);
      }
      if (registered !== null && registered !== current.layer) {
        errors.push(
          `第 ${String(lineNo)} 行：字段 ${field} 的登记层级是 ${registered}，却出现在 ${current.layer} 块 ⇒ 前缀排序被打乱`,
        );
      }
      current.fields.push(field);
      openField = { field, layer: current.layer, line: lineNo, text: [] };
      continue;
    }
    if (raw.trim() === '') continue;
    if (current === null) {
      errors.push(`第 ${String(lineNo)} 行：块外出现正文 ${JSON.stringify(raw.slice(0, 24))}`);
      continue;
    }
    if (openField === null) {
      errors.push(`第 ${String(lineNo)} 行：块内出现未标字段的正文 ${JSON.stringify(raw.slice(0, 24))}`);
      continue;
    }
    openField.text.push(raw);
    current.chars += raw.length;
  }
  closeField();

  if (!order.includes('L1')) errors.push('缺 L1 块（前缀锚不能省）');
  if (!order.includes('L3')) errors.push('缺 L3 块（用户这一句必须有落点）');
  if (order.length > 0 && order[order.length - 1] !== 'L3') {
    errors.push(`最后一块是 ${order[order.length - 1] as string}，不是 L3 ⇒ L3 必须只在末尾`);
  }
  const lastBlock = blocks[blocks.length - 1];
  const lastField = lastBlock === undefined ? undefined : lastBlock.fields[lastBlock.fields.length - 1];
  if (lastField !== 'sentence.userLine') {
    errors.push(`整篇最后一个字段是 ${String(lastField)}，不是 sentence.userLine`);
  }

  return { ok: errors.length === 0, errors, order, blocks };
}

/** 便于读数：块序里各层的字数占比（总字数＝提示词字符数）。 */
export function layerCharShares(check: LayerCheck): Readonly<Record<PromptLayer, number>> {
  const total = check.blocks.reduce((sum, block) => sum + block.chars, 0);
  const share = (layer: PromptLayer): number => {
    const chars = check.blocks.filter((block) => block.layer === layer).reduce((sum, block) => sum + block.chars, 0);
    return total === 0 ? 0 : Number((chars / total).toFixed(4));
  };
  return { L1: share('L1'), L2: share('L2'), L3: share('L3') };
}
