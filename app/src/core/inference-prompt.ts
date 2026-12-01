/**
 * core/inference-prompt.ts —— **推理器提示词**（R21 所有者裁定：只留四块）
 *
 * 四块固定顺序：
 * ```
 * ①「她此刻」      表达层第一段（第一族 ＋ 舒缓）
 * ②「她和他之间」   表达层第二段（趋近／疏离 ＋ 接纳）
 * ③ 用户这句话      原文
 * ④ 输出要求        只一句 ＋〔R99〕连发约定（第 ④ 块末尾追加，不新增块）
 * ```
 * 其余材料（档案／感情六维／派生量／表达六维／记忆／世界／规则）一律不再进提示词。
 * 本件只搬字面，不产一句说明。
 */
// 〔R95〕补全口径那句的唯一出处：`./retrieval-round.ts:COMPLETION_RULE_LINE`（本件经 `SPEECH_HEAD_LINES` 间接引用，不再单独 import）。
// 〔R99〕连发：分条约定（与统一调用层 `core/prompt/render.ts:assembleSpeech` 共用同一份字面量）。
import { MULTI_MESSAGE_RULE } from './multi-message.js';
// 〔R116〕没有身体／不在任何天气里（与 `assembleSpeech` 共用同一份字面量；唯一出处 `core/prompt/render.ts`）。
// 〔R117〕共情而非感同身受（同上，同一份字面量）。
// 〔B-04〕说话提示词最开头那几行＝`core/prompt/render.ts:SPEECH_HEAD_LINES` 单一有序清单（行数与顺序都在那里）；
// 本件不再逐行列名单，也不再有「两支各写一份」的可能——两支都走 `speechPromptOf`。
import { speechPromptOf } from './prompt/render.js';

export interface InferenceMaterials {
  /** 角色档案（第三人称原文）。**R21 起不进提示词**；字段保留只为不改调用点签名。 */
  readonly persona: string;
  /** 表达层两段（可读文本；自带「她此刻」「她和他之间」两个段名）。 */
  readonly emotion?: string;
  /** 她此刻的感情六维。**R21 起不进提示词**。 */
  readonly affection?: string;
  /** 派生量（净值／矛盾度／唤醒）。**R21 起不进提示词**。 */
  readonly derived?: string;
  /** 表达六维（说话方式）。**R21 起不进提示词**。 */
  readonly expression?: string;
  /**
   * 〔日志块〕**对话日志**（`core/prompt/log-block.ts:buildPromptLog` 的原样文本）。
   * 旧路（R21 之后只保留四块：自我认知／她此刻／他这句话／约束）原本**不渲染 memory**，
   * 所以日志不能再走 `memory` 那格（会被静默丢掉）⇒ 单开一格，接在「她此刻」与「他这句话」之间。
   * 不给／空 ⇒ 整块不出现（与改前逐字相同）。
   */
  readonly log?: string;
  /** 检索到的记忆。**R21 起不进提示词**。 */
  readonly memory?: string;
  /** 涌现材料。**R21 起不进提示词**。 */
  readonly emergent?: string;
  /** 认知材料。**R21 起不进提示词**。 */
  readonly cognition?: string;
  /** 世界断面。**R21 起不进提示词**。 */
  readonly world?: string;
  /** 用户刚说的话（原文）。 */
  readonly sentence: string;
  /**
   * 〔R69〕**她的自我认知一行**（`core/cognition/self-view.ts` 的 `line` 原样；形如「你觉得自己是：…。」）。
   * 位置＝第 ① 块之前（产品说话提示词没有「基本档案」段；档案段的出处是 `core/prompt/l0.ts`，那边接同一行）。
   * 空／缺 ⇒ **整行不出现**（不写「未填」）。
   */
  readonly selfView?: string;
  /**
   * 台词约束（调用方经 `ComposeReplyInput.constraint` 传下来的那一串；值见 `core/injection.ts:DEFAULT_CONSTRAINT`）。
   *
   * 〔R64〕**改前这里被静默丢掉**：`core/reply.ts:592-598` 把 `turn.constraint` 递进来了，本件却把第 ④ 块
   * 硬写成 `OUTPUT_REQUIREMENT`（旧注释「R21 起不进提示词」）。`/turn` 走旧路时（`options.prompts` 未注入：
   * 产品服务不设 `DSH_API_MODEL_NAME`／`DSH_LOCAL_MODEL_GGUF` ⇒ `adapters/ui-api.ts:790 promptEnvOf` 返回 `null`），
   * 提示词第 ④ 块就永远只有「只输出角色说出的内容。」，模型收不到「不要解释、不要旁白」。
   * 口径与统一调用层 `core/prompt/render.ts:291 assembleSpeech` **同一条分支**：
   * 给了（非空）⇒ 当第 ④ 块原文用；没给／空串 ⇒ 退回 `OUTPUT_REQUIREMENT`（不采用调用方文本）。
   */
  readonly constraint?: string;
  /**
   * 〔每轮时间快照〕**这一轮的时间行原文**（`core/prompt/turn-reminder.ts:buildTurnReminder` 的产出，
   * 形如「此刻：2026-11-27 星期五 · 晚上 · 本时段第 12 轮」）。
   *
   * 位置＝system 的**最后一行**（接在第 ④ 块之下、单换行相接）——它**不是新段落**，是已有内容末尾的一行
   * （段数仍是四块，`SectionId` 不变）。
   * **空／缺 ⇒ 整行不出现** ⇒ 输出与改前**逐字相同**（不给就一个字节都不变，这是本格的闸）。
   * 时刻与轮次由装配侧算（`adapters/ui-api.ts`：本轮 `roundAt`＋当前时段已聊轮数），本件不读钟、不数轮。
   */
  readonly now?: string;
}

/** 第 ④ 块兜底输出要求（所有者逐字）。〔R63〕追加「不需要旁白」——旧路同样要带这句（R64 报告 ③）。 */
export const OUTPUT_REQUIREMENT = '只输出角色说出的内容。不需要旁白。';

/**
 * 组装推理提示词：表达层两段 ＋ 用户原话 ＋ 一句输出要求。
 * 只搬字面：不改写、不补全、不新增说明。
 */
export function assembleInferencePrompt(m: InferenceMaterials): string {
  const blocks: string[] = [];
  // 〔R69〕自我认知一行在最前（空串 ⇒ 整行不出现）。
  const selfView = m.selfView?.trim() ?? '';
  if (selfView !== '') blocks.push(selfView);
  const emotion = m.emotion?.trim() ?? '';
  if (emotion !== '') blocks.push(emotion);
  // 〔日志块〕对话日志（旧路里唯一会渲染它的地方；空 ⇒ 不出现）。
  const log = m.log?.trim() ?? '';
  if (log !== '') blocks.push(log);
  blocks.push(m.sentence);
  const constraint = m.constraint?.trim() ?? '';
  // 〔R99〕连发约定接在第 ④ 块末尾（与 `core/prompt/render.ts:assembleSpeech` 逐字同一条；仍是四块）。
  blocks.push([constraint === '' ? OUTPUT_REQUIREMENT : constraint, MULTI_MESSAGE_RULE].join('\n'));
  // 〔R95〕提示词**最开头**：那句补全口径（命令式，逐字；唯一出处 `retrieval-round.ts:COMPLETION_RULE_LINE`）。
  // 旧路与 `core/prompt/render.ts:assembleSpeech` 是同一条说话提示词的两支 ⇒ 两支开头各一句、逐字相同；
  // 与正文单换行相接（不是独立块）⇒ 相对改前的 diff 只多一行。
  // 〔R116〕紧接其后**单独一行**：没有身体／不在任何天气里（与 `core/prompt/render.ts:assembleSpeech` 逐字同一条）。
  // 〔R117〕再下一行**单独一行**：共情而非感同身受（两支说话提示词逐字相同）。
  // 〔试验〕再下一行：没有物理存在（与 `render.ts:assembleSpeech` 逐字同一条；只在两支都加，才真送到模型）。
  // 〔试验·第二句〕再下一行：存在依附于他，不许分裂存在空间。
  // 〔B-04〕开头那几行**只从 `SPEECH_HEAD_LINES` 读**（与 `render.ts:assembleSpeech` 同一份、同一顺序）。
  const system = speechPromptOf(blocks.join('\n\n'));
  // 〔每轮时间快照〕**system 的最后一行**（给了才接）：不新增段落、不改任何既有块，只在这一份末尾多一行；
  // 空／缺 ⇒ 原样返回（与改前**逐字相同**）。
  const nowLine = m.now?.trim() ?? '';
  return nowLine === '' ? system : `${system}\n${nowLine}`;
}
