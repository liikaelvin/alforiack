/**
 * core/model/stream.ts —— **流式的聚合与落盘闸**（M2；纯逻辑，无 IO、无定时器）
 *
 * ## 口径（任务简报 M2 原文）
 * 1. **片段只用于显示**：`display(fragment)` 立刻收到每一片，但**它拿到的只是文本片**；
 *    任何落盘物（小抄／加固／缓存）**不得**由片段拼出来就写。
 * 2. **聚合完整文本 ＋ 校验通过后才写**：片段在内存里攒成 `reading.text`；**先过闸**（结构判据 ＋ 调用方注入的业务校验）
 *    **再**调 `commit(reading)`。`commit` **至多一次**，且**只在闸全绿之后**。
 * 3. **断流抛错且不落任何记忆**：源抛错／收到 `error` 事件／**迭代结束却没见到 `done`** ⇒ 抛
 *    `model-stream-broken`；此时 `commit` **一次都没被调**，也不存在半截文本被写出去。
 *
 * ## 为什么闸在 core/model 而不在适配器
 * 「什么算一条可落盘的完整回复」是**业务判据**（与 `core/memory/atom.ts` 的 `validateSlip`、`core/cache/types.ts` 的 `assertEntry`
 * 同族），不是传输细节。传输（http／https、SSE 分帧）由 `adapters/**` 提供；本件只吃**事件流**，不碰 socket、不碰盘。
 *
 * ## 数值纪律
 * 本件**不含任何数值判据**：不设超时秒数、不设重试次数、不截断文本、不发明长度上限。
 * `maxReplyChars` 若由调用方从路由额度（`core/model/routes.ts` 的 `limitsOfLeg`）传入，只作**读数**
 * （`withinReplyBudget`），**不作为闸**——超了要截还是要拒没有依据，故不在本件裁定。
 *
 * ## 未决项（如实登记，不自行补齐）
 * - **在途超时**：本件不碰定时器（RULES／`team/spec-stage0.md` §5：core 零真实定时器；`ports/llm.ts` 裁决三）。
 *   绝对截止时刻的**发起前**检查仍由适配器做；「流到一半到点怎么办」全库未载，本件不发明，
 *   留给具备注入等待原语（`delay`）的调用方在源那一侧裁决。
 * - **`maxRetries`**：路由表里是 `null`（未载）⇒ 断流**不自动重试**（重试＝重跑整条流，且会重复显示）。
 * - **`done` 之后的帧**（本件显式裁定，见下节）：`runStream` 收到 `done` 即**停止拉取**（收尾），
 *   并**发出** `return()` 请求释放源、**不等它 settle**（否则挂死只是从 `next()` 挪到 `return()`）；
 *   `done` 之后若还有帧，本件**看不到**（故本件不判这条违例），该违例由解码器 `core/model/sse.ts` 判
 *   （它按到达序看见每一帧：`done` 之后的 delta 帧 ⇒ `error` 事件）。
 *   依据：服务端发完 `[DONE]` 可以不关连接（keep-alive／代理缓冲），若继续等下一帧，**已完整的回复既不落盘也不返回**，
 *   这才是真损失；而「`done` 之后还有片段」在合规 SSE 里不会出现，且丢弃它不改变已聚合文本的完整性。
 *   代价（如实登记）：读侧放弃了对「迟到帧」的判死——只有解码器层还留着这条检查。
 *
 * 失败码（`Error.code` 带码，与 `core/model/routes.ts` 同族）：
 * - `model-stream-broken`：断流（源抛错／`error` 事件／迭代结束却没见到 `done`）。
 * - `model-stream-invalid`：聚合通过不了校验（空回复／片段拼回与聚合不等／调用方校验失败——**含异步校验的拒绝**）。
 */

import type { Llm } from '../../ports/llm.js';
import type { LlmRequest } from '../../types/llm.js';

/** 断流（**不落任何记忆**）。 */
export const MODEL_STREAM_BROKEN = 'model-stream-broken';
/** 聚合校验不通过（同样不落盘）。 */
export const MODEL_STREAM_INVALID = 'model-stream-invalid';

/** 带失败码的流错误（`code` 由调用方照抄进信封；与 `ModelRouteError` 同用法）。 */
export class ModelStreamError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'ModelStreamError';
    this.code = code;
  }
}

/**
 * 一条流上的事件（**唯一的输入形状**）。
 * - `delta`：一片文本（**只用于显示**，同时进内存聚合）。
 * - `done`：服务端明确说「本流到此为止」（缺它＝断流，不认作完成）。
 * - `error`：流级错误（携带 `code`／`message`；`runStream` 据此抛，不吞）。
 */
export type StreamEvent =
  | { readonly kind: 'delta'; readonly text: string }
  /**
   * 〔memory-v2·R6〕**思维链增量**（`delta.reasoning_content` 或等价字段）。
   * 与 `delta` 严格分开：**不进 `text`**（她说出口的话）、**不显示给用户**（§10.6「思维链不给用户看」）、
   * 只经 `RunStreamOptions.onReasoning` 交出去，由调用方落成 `角色[分析]` 行（§9.1）。
   */
  | { readonly kind: 'reasoning'; readonly text: string }
  | { readonly kind: 'done' }
  | { readonly kind: 'error'; readonly code: string; readonly message: string };

/** 显示回调收到的**一片**（只有片，没有任何落盘能力；对象已冻结）。 */
export interface StreamFragmentView {
  /** 片序号（0 起，按到达序）。 */
  readonly index: number;
  /** 这一片的文本。 */
  readonly text: string;
  /** 这一片的字数（`text.length`，与聚合的 `chars` 同一单位：UTF-16 码元）。 */
  readonly chars: number;
}

/** 显示回调（**边显示边攒**里的「显示」那一半；不许在这里写库）。 */
export type StreamDisplay = (fragment: StreamFragmentView) => void;

/** 聚合结果（**唯一可落盘的文本**）。 */
export interface StreamReading {
  /** 到达序的片段（只用于显示与对拍，**不是**落盘物）。 */
  readonly fragments: readonly string[];
  /** 片段数。 */
  readonly fragmentCount: number;
  /** 聚合文本字数（`text.length`）。 */
  readonly chars: number;
  /** **聚合全文**：落盘只用它，不用片段。 */
  readonly text: string;
  /** 自洽读数：`fragments.join('') === text`（构造成立故恒 `true`；对拍用）。 */
  readonly fragmentSumEqualsText: true;
  /** 相对调用方给的 `maxReplyChars` 的读数；未给 ⇒ `null`（**只报不判**）。 */
  readonly withinReplyBudget: boolean | null;
  /** 〔memory-v2·R6〕思维链字数（0 ⇒ 这一轮没收到 `reasoning`；落 `角色[分析]（缺）` 用）。 */
  readonly reasoningChars: number;
  /** 〔memory-v2·R6〕思维链全文（**只有文本，不含台词**；缺省空串）。 */
  readonly reasoningText: string;
}

/** 落盘回调（**只在闸全绿后**被调一次）。异步也允许（写盘是异步的）。 */
export type StreamCommit = (reading: StreamReading) => void | Promise<void>;

/**
 * 业务校验（失败即判 `model-stream-invalid`；本件不自带业务判据）。
 *
 * **同步抛／异步拒绝一律算失败**：返回 thenable 时本件 `await` 它（见 `runStream`），
 * 因此「校验没通过」永远先于 `commit`，且不会留下未处理的 Promise 拒绝。
 * （类型面允许 `async (reading) => { throw … }` 这种写法，所以闸必须按异步形状守。）
 */
export type StreamValidate = (reading: StreamReading) => void | Promise<void>;

export interface RunStreamOptions {
  /** 事件源（异步可迭代；由适配器提供 SSE／非流式包装均可）。 */
  readonly source: AsyncIterable<StreamEvent>;
  /** 显示回调（每片立刻调；缺省＝不显示）。 */
  readonly display?: StreamDisplay;
  /**
   * 〔memory-v2·R6〕**思维链回调**（每片 `reasoning` 立刻调；缺省＝丢弃，行为与改前逐字相同）。
   * 这里只交出去，**不落盘**（落 `角色[分析]` 行是调用方的事；本件不碰盘）。
   */
  readonly onReasoning?: (text: string) => void;
  /** 业务校验（在结构判据之后、`commit` 之前跑）。 */
  readonly validate?: StreamValidate;
  /** 落盘（闸全绿后**至多一次**；缺省＝不落盘）。 */
  readonly commit?: StreamCommit;
  /** 路由额度的回复上限（**只作读数**；不传 ⇒ `withinReplyBudget: null`）。 */
  readonly maxReplyChars?: number | null;
  /** 允许空回复（缺省 `false`：空回复判 `model-stream-invalid`）。 */
  readonly allowEmpty?: boolean;
}

/** 一次流的结果（闸的读数；`committed` 是**事实**，不是自陈）。 */
export interface StreamOutcome {
  readonly reading: StreamReading;
  /** `commit` 是否真被调过（断流／校验失败 ⇒ 恒 `false`）。 */
  readonly committed: boolean;
  /** 实际显示出去的片数。 */
  readonly displayed: number;
}

/** 断流统一抛法。 */
const broken = (detail: string): ModelStreamError => new ModelStreamError(MODEL_STREAM_BROKEN, `[model-stream] model-stream-broken：${detail}`);

/** 校验失败统一抛法。 */
const invalid = (detail: string): ModelStreamError => new ModelStreamError(MODEL_STREAM_INVALID, `[model-stream] model-stream-invalid：${detail}`);

/**
 * 跑一条流：**先显示、再聚合、过闸后才落盘**。
 *
 * 顺序即口径（不可调换）：
 * `delta` ⇒ 立刻 `display` ＋ 入聚合 → `done` ⇒ 停止拉取 → 结构判据 → 业务校验（await） → `commit` → 返回。
 * 任何一步红 ⇒ 抛（`model-stream-broken`／`model-stream-invalid`），**`commit` 未被调用**。
 */
export async function runStream(options: RunStreamOptions): Promise<StreamOutcome> {
  const fragments: string[] = [];
  const reasoningFragments: string[] = [];
  let displayed = 0;
  let sawDone = false;
  let settledByDone = false;
  const iterator = options.source[Symbol.asyncIterator]();
  try {
    for (;;) {
      let step: IteratorResult<StreamEvent>;
      try {
        step = await iterator.next();
      } catch (error) {
        // 源自己炸了＝断流（不吞、不把已收到的半截当完成）。
        throw broken(`事件源抛错（已收 ${String(fragments.length)} 片、${String(fragments.join('').length)} 字，按断流处理，不落盘）：${error instanceof Error ? error.message : String(error)}`);
      }
      if (step.done === true) break;
      const event = step.value;
      if (event.kind === 'done') {
        // 服务端说「到此为止」⇒ 读侧就此收尾（不再等下一帧，见文件头「`done` 之后的帧」）。
        sawDone = true;
        settledByDone = true;
        break;
      }
      if (event.kind === 'error') {
        throw broken(`服务端给出 error 事件（${event.code}）：${event.message}`);
      }
      // 〔memory-v2·R6〕思维链：**只进 reasoningFragments 与 onReasoning**，
      //   不进 `fragments`（不进台词）、不进 `display`（§10.6 不给用户看）。
      if (event.kind === 'reasoning') {
        if (typeof event.text !== 'string') throw broken('reasoning 事件的 text 不是字符串（按断流处理，不落盘）');
        if (event.text === '') continue;
        reasoningFragments.push(event.text);
        options.onReasoning?.(event.text);
        continue;
      }
      // delta
      if (typeof event.text !== 'string') throw broken('delta 事件的 text 不是字符串（按断流处理，不落盘）');
      const index = fragments.length;
      fragments.push(event.text);
      const frozen = Object.freeze({ index, text: event.text, chars: event.text.length });
      if (options.display !== undefined) {
        options.display(frozen);
        displayed += 1;
      }
    }
  } finally {
    // 无论收尾还是报错都通知源停止（`done` 之后不该再被拉）。
    // 错在源自己的 cleanup 里则吞掉——结论已定（上面已抛或已收齐），不让 cleanup 盖掉真正的失败码。
    if (typeof iterator.return === 'function') {
      if (settledByDone) {
        // `done` 之后**只发出**收尾请求、不等它 settle：否则「源不收尾」的挂死只是从 `next()` 挪到 `return()`。
        // 拒绝一律吞掉（同 settle 语义：结论已定）。
        try {
          void Promise.resolve(iterator.return(undefined)).catch(() => undefined);
        } catch {
          /* 同步抛也一样：结论已定 */
        }
      } else {
        try {
          await iterator.return(undefined);
        } catch {
          /* 结论已定，不覆盖 */
        }
      }
    }
  }

  if (!sawDone) throw broken(`流结束但没有 done（已收 ${String(fragments.length)} 片、${String(fragments.join('').length)} 字；按断流处理，不落盘）`);

  const text = fragments.join('');
  const reasoningText = reasoningFragments.join('');
  const reading: StreamReading = Object.freeze({
    fragments: Object.freeze([...fragments]),
    fragmentCount: fragments.length,
    chars: text.length,
    text,
    fragmentSumEqualsText: true as const,
    withinReplyBudget:
      options.maxReplyChars === undefined || options.maxReplyChars === null ? null : text.length <= options.maxReplyChars,
    reasoningChars: reasoningText.length,
    reasoningText,
  });

  // 结构判据①：片段拼回必须与聚合全文逐字相等（防「显示的是 A、落盘的是 B」）。
  if (reading.fragments.join('') !== reading.text) throw invalid('片段拼回与聚合全文不等（不许落盘）');
  // 结构判据②：空回复不许落盘（团队构造：空小抄无意义；调用方可显式放开）。
  if (options.allowEmpty !== true && reading.text.trim() === '') throw invalid('聚合全文为空（空回复不许落盘；确需放行请传 allowEmpty:true）');
  // 业务校验（调用方注入；同步抛与异步拒绝同判 invalid，带原消息）。
  // **必须 await**：`StreamValidate` 允许返回 thenable，若不 await，拒绝会绕过闸变成一条未处理拒绝，
  // 而 `commit` 早已发生——「校验通过才写」就被静默击穿了。
  if (options.validate !== undefined) {
    try {
      await options.validate(reading);
    } catch (error) {
      throw invalid(`业务校验不通过：${error instanceof Error ? error.message : String(error)}`);
    }
  }
  // 闸全绿 ⇒ 唯一一次落盘。
  if (options.commit !== undefined) await options.commit(reading);
  return Object.freeze({ reading, committed: options.commit !== undefined, displayed });
}

/** 流式 `Llm`：既能按端口（`complete`）拿全文，也能边显示边攒（`completeStreaming`）。 */
export interface StreamingLlm extends Llm {
  /** 打开的是一条事件流（由适配器实现：SSE 分帧／非流式包成单片）。 */
  open(request: LlmRequest): AsyncIterable<StreamEvent>;
  /** 边显示边攒；闸全绿后才落盘。 */
  completeStreaming(request: LlmRequest, options?: Omit<RunStreamOptions, 'source'>): Promise<StreamOutcome>;
}

/**
 * 把「打开一条流」造成 `Llm`。
 * - `complete(request)`：**不显示、不落盘**地跑一遍流并返回聚合全文（对端口调用方透明；仍然要见到 `done`，
 *   因此断流一样 reject——端口裁决二「失败只有一种表示」）。
 * - `completeStreaming(request, options)`：边显示边攒，闸后落盘。
 *
 * 本件**不重试**（路由表 `maxRetries` 未载）：断流即 reject，重跑由调用方决定。
 */
export function createStreamingLlm(config: { readonly open: (request: LlmRequest) => AsyncIterable<StreamEvent> }): StreamingLlm {
  const completeStreaming = async (request: LlmRequest, options: Omit<RunStreamOptions, 'source'> = {}): Promise<StreamOutcome> =>
    runStream({ ...options, source: config.open(request) });
  return {
    open: (request: LlmRequest) => config.open(request),
    completeStreaming,
    async complete(request: LlmRequest): Promise<string> {
      const outcome = await completeStreaming(request);
      return outcome.reading.text;
    },
  };
}

/** 把**已经拿到的整段文本**包成一条合法流（非流式适配器接本件时的桥；仍是「一片」）。 */
export async function* singleShot(text: string): AsyncGenerator<StreamEvent> {
  yield { kind: 'delta', text };
  yield { kind: 'done' };
}
