/**
 * adapters/openai-api.ts —— **把既有对话链包成 OpenAI 兼容端点**（run R24；适配层）
 *
 * ## 为什么有本件（所有者裁定逐字）
 * 「该落实到产品的要落实。同时这一轮你想办法在dsh里面构建出相应的部分。」
 * ⇒ 产品已有的那条链（`POST /turn` → `createSignalBridge` → `main.pump()` → `runTurnRound`：装状态
 * 〔断面＋感情＋记忆〕→ 表达层渲染两段 → 调底层模型 → 写回轮档/断面）**原样**对外提供成 OpenAI 形状，
 * 让 DSH 能把它当**一个 provider / 一个模型**用。
 *
 * ## 纪律（逐条落地，不是口号）
 * - **不新写一套说话逻辑**：本文件**零**说话实现——`turn` 是调用方注入的**同一个** `turnForOpenAi`
 *   （`adapters/ui-api.ts` 里对 `turnHandler` 的一层收窄），与 `POST /turn` 同一条链、同一份读数。
 * - **不改表达层与判据**：两段提示词仍由 `core/reply.ts`＋`core/expression/**` 渲染；本件只**回读**它们
 *   （`readings.reply.expressionPrompt`／`expressionGap`，R24 新加的两格只读读数）。
 * - **不发明截止时刻**：OpenAI 请求里没有"预算"这一格 ⇒ 由**宿主**（`cli/serve.ts`）给
 *   `deadlineSeconds`，本件只用它算绝对时刻（与 `/turn` 的 `deadlineEpochSeconds` 同口径）。
 * - **只读模型身份**：底层模型是谁从 `adapters/model/dsh-config.ts` 现读（读不到就如实写进读数，不猜）。
 *
 * ## 两条路由（本件唯一新增的 HTTP 面）
 * | 路由 | 作用 | 形状 |
 * |---|---|---|
 * | `GET /v1/models` | 列出本产品这一个模型 id | OpenAI `{object:'list', data:[{id, object:'model', …}]}` |
 * | `POST /v1/chat/completions` | 收 OpenAI 形状 ⇒ 走既有链 ⇒ 回 OpenAI 形状 | `choices[0].message.content` |
 *
 * ## 鉴权（**不新增未鉴权面**）
 * 两条路由**都要 `Authorization: Bearer <sessionToken>`**（`adapters/local-service.ts` 的既有鉴权，
 * `UNAUTH_ROUTES` 一字未动）。DSH 侧把同一个 token 写进 provider 的 `headers.Authorization` 即可。
 *
 * ## 非标准扩展（只增不改）
 * 响应里多一个 `product` 只读块：这次用的**表达层两段**原文／缺口、底层模型（id／端点／来源）、耗时。
 * OpenAI 客户端忽略未知字段 ⇒ 不影响兼容性；它是本单「必交读数」的落点。
 */

import type { ClockSource } from '../ports/clock.js';
import type { ServiceRoute } from './local-service.js';
import { resolveDshModelConfig } from './model/dsh-config.js';
import type { OpenAiTurnReadout } from './ui-api.js';

/** 表达层两段的**段名**（逐字取自 `core/expression/prompt-sections.ts`；本件只按它切分，不产一个字）。 */
const EXPRESSION_SECTION_NAMES = ['她此刻', '她和他之间'] as const;

/** 一轮对话的注入口（**唯一实现**由调用方给：`turnForOpenAi`）。 */
export type OpenAiTurnRunner = (input: {
  readonly sentence: string;
  readonly deadlineEpochSeconds: number;
}) => Promise<OpenAiTurnReadout>;

/** 造两条 OpenAI 兼容路由要什么（全部由宿主给，本件不兜默认值）。 */
export interface OpenAiRouteConfig {
  /** 本产品对外的模型 id（DSH provider 的 `models[].id`，由宿主定）。 */
  readonly modelId: string;
  /** 宿主给的每轮预算（秒）：绝对截止时刻＝读钟＋它（与 `/turn` 的 `deadlineEpochSeconds` 同口径）。 */
  readonly deadlineSeconds: number;
  readonly clock: ClockSource;
  /** **既有链**（`turnForOpenAi`）：本件不实现说话。 */
  readonly turn: OpenAiTurnRunner;
  /** 归属（OpenAI `owned_by`；可选，缺省＝`lan-anan`）。 */
  readonly ownedBy?: string;
}

/** OpenAI `messages[]` 里本件认的形状（只取**最后一条 user** 的文本；其余原样不参与）。 */
interface ChatMessage {
  readonly role?: unknown;
  readonly content?: unknown;
}

/** 把一条 `content` 读成纯文本（字符串原样；分片数组只取 `type:'text'` 的 `text`，其余丢——不猜）。 */
function contentTextOf(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  const parts: string[] = [];
  for (const part of content) {
    if (typeof part !== 'object' || part === null) continue;
    const record = part as { readonly type?: unknown; readonly text?: unknown };
    if (record.type === 'text' && typeof record.text === 'string') parts.push(record.text);
  }
  return parts.join('');
}

/** 「用户这句话」＝`messages` 里**最后一条** `role:'user'` 的文本（OpenAI 形状的唯一口径；没有 ⇒ 抛）。 */
export function lastUserSentenceOf(body: unknown): string {
  const messages = (body as { readonly messages?: unknown } | null)?.messages;
  if (!Array.isArray(messages) || messages.length === 0) throw new Error('OpenAI 请求体缺 messages[]（本件只认最后一条 user 的那句话）');
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index] as ChatMessage | null;
    if (message === null || typeof message !== 'object') continue;
    if (message.role !== 'user') continue;
    const text = contentTextOf(message.content);
    if (text.trim() === '') throw new Error('最后一条 user 消息的 content 是空文本（本件不替它编一句）');
    return text;
  }
  throw new Error('messages[] 里没有 role=user 的消息（本件只把"用户这句话"喂给既有链）');
}

/** 把表达层两段原文按段名切成两条读数（切不出来 ⇒ `sections` 为空，原文照给，不改写）。 */
function sectionsOf(expressionPrompt: string): readonly { readonly name: string; readonly text: string }[] {
  if (expressionPrompt === '') return [];
  const found: { name: string; text: string }[] = [];
  for (let index = 0; index < EXPRESSION_SECTION_NAMES.length; index += 1) {
    const name = EXPRESSION_SECTION_NAMES[index] as string;
    const start = expressionPrompt.indexOf(name);
    if (start === -1) continue;
    const bodyStart = start + name.length;
    let end = expressionPrompt.length;
    for (const other of EXPRESSION_SECTION_NAMES) {
      if (other === name) continue;
      const at = expressionPrompt.indexOf(other, bodyStart);
      if (at !== -1 && at < end) end = at;
    }
    found.push({ name, text: expressionPrompt.slice(bodyStart, end).trim() });
  }
  return found;
}

/** 底层模型是谁（只读 DSH 配置；读不到 ⇒ 如实记 `error`，不猜端点／不猜名字）。 */
function modelReadingOf(): { readonly id: string | null; readonly endpoint: string | null; readonly source: string | null; readonly error: string | null; readonly profileFile: string | null } {
  try {
    const config = resolveDshModelConfig();
    return { id: config.model, endpoint: config.endpoint, source: config.baseUrlSource === config.modelSource ? config.baseUrlSource : `baseUrl:${config.baseUrlSource}/model:${config.modelSource}`, error: null, profileFile: config.profileFile };
  } catch (error) {
    return { id: null, endpoint: null, source: null, error: error instanceof Error ? error.message : String(error), profileFile: null };
  }
}

/** 请求是否要流式（`body.stream === true`；其余一律按非流式 JSON 回）。 */
function streamRequested(body: unknown): boolean {
  return (body as { readonly stream?: unknown } | null)?.stream === true;
}

/**
 * 造两条 OpenAI 兼容路由（`GET /v1/models`、`POST /v1/chat/completions`）。
 *
 * ⚠️ 本函数**不挂**鉴权豁免：两条都要 Bearer（`local-service.ts` 的既有口径）。
 */
export function buildOpenAiRoutes(config: OpenAiRouteConfig): readonly ServiceRoute[] {
  const ownedBy = config.ownedBy ?? 'lan-anan';
  return [
    {
      method: 'GET',
      path: '/v1/models',
      // ⚠️ `raw:true`：**不套服务层的 `{code:'ok',result:…}` 信封**——OpenAI 客户端要求顶层就是 `{object,data}`
      //    （`local-service.ts` 的 `raw` 分支只发 handler 返回的字符串；信封结构对既有路由仍逐字不变）。
      raw: true,
      contentType: 'application/json; charset=utf-8',
      handler: () => JSON.stringify({
        object: 'list',
        data: [{
          id: config.modelId,
          object: 'model',
          created: config.clock.now().epochSeconds,
          owned_by: ownedBy,
          // 非标准只读标注：这是**产品链**的模型 id，不是底层权重名（底层是谁见 `/v1/chat/completions` 的 `product.model`）。
          product: { kind: 'product-character', note: '本 id 由 `adapters/openai-api.ts` 提供：请求进来后走产品既有对话链，底层模型由 DSH 配置决定' },
        }],
      }),
    },
    {
      method: 'POST',
      path: '/v1/chat/completions',
      // ⚠️ 同上：顶层必须是 OpenAI 形状（`choices[0].message.content`），不套产品信封。
      raw: true,
      contentType: 'application/json; charset=utf-8',
      handler: async (request) => {
        const startedAt = Date.now();
        const sentence = lastUserSentenceOf(request.body);
        // 截止时刻＝宿主给的预算 ＋ 此刻（不发明步长：`deadlineSeconds` 由 `cli/serve.ts` 显式传入）。
        const deadlineEpochSeconds = config.clock.now().epochSeconds + config.deadlineSeconds;
        const round = await config.turn({ sentence, deadlineEpochSeconds });
        const elapsedMs = Date.now() - startedAt;
        const model = modelReadingOf();
        const created = config.clock.now().epochSeconds;
        const id = `chatcmpl-${round.messageId === '' ? String(created) : round.messageId}`;
        // ⚠️ 不写 `usage`：产品链没有 token 计数口径，本件不发明数字（OpenAI 该字段可选）。
        // 非标准只读块 `product`：两段提示词原文／缺口、底层模型、耗时（OpenAI 客户端忽略未知字段）。
        const product = {
          note: 'R24：本响应由产品既有链产出（/turn 同一条 turnHandler）；下面是这一轮的只读读数',
          elapsedMs,
          model,
          // 「这次用的是哪两段提示词」＝表达层两段（`她此刻`／`她和他之间`），原文逐字回交。
          expression: {
            present: round.readings.reply.expressionPrompt !== '',
            prompt: round.readings.reply.expressionPrompt,
            sections: sectionsOf(round.readings.reply.expressionPrompt),
            gaps: round.readings.reply.expressionGap,
          },
          reply: {
            refusal: round.readings.reply.refusal,
            used: round.readings.reply.used,
            gaps: round.readings.reply.gaps,
            source: round.replySource,
            duplicate: round.duplicate,
          },
          messageId: round.messageId,
          deadlineEpochSeconds,
        };
        const payload = {
          id,
          object: 'chat.completion',
          created,
          model: config.modelId,
          choices: [{
            index: 0,
            message: { role: 'assistant', content: round.response },
            // 「没出话」也照样 `stop`（内容为空是**产品口径**：拒绝／睡着不回，正文见 `product.refusal`）。
            finish_reason: 'stop',
          }],
          product,
        };
        if (streamRequested(request.body)) {
          // 〔R24〕`stream:true` ⇒ **SSE**（DSH 的 provider 会按流式收；不实现这一支，GUI 里就用不了）。
          // 产品链是**一次算完**的（不是逐 token 生成）⇒ 这里按"一个 delta 装全文"发（不假装逐 token）。
          const chunk = (delta: unknown, finishReason: string | null, extra: unknown): string =>
            `data: ${JSON.stringify({ id, object: 'chat.completion.chunk', created, model: config.modelId, choices: [{ index: 0, delta, finish_reason: finishReason }], ...(extra === null ? {} : { product: extra }) })}\n\n`;
          return [
            chunk({ role: 'assistant' }, null, null),
            chunk({ content: round.response }, null, null),
            chunk({}, 'stop', product),
            'data: [DONE]\n\n',
          ].join('');
        }
        return JSON.stringify(payload);
      },
      // 同一 path 按 `body.stream` 回两种 Content-Type（`local-service.ts` 的 `contentTypeOf`）。
      contentTypeOf: (request) => (streamRequested(request.body) ? 'text/event-stream; charset=utf-8' : 'application/json; charset=utf-8'),
    },
  ];
}
