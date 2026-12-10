/**
 * core/main-trigger-wire.ts —— **按触发器名监听的模块 → main 可登记模块**（折叠／改名／过滤），
 * 以及「触发器名 → 模块 id」两张表与世界消息接线读数。
 */
import type { Signal, SignalId } from './events.js';
import type { Handler, HandlerOutput, RegisteredModule } from './main-contract.js';
import { WORLD_REPLY_SIGNAL } from './hibernate.js';
import { assertDialogueEmit, isDialogueEvent } from './main-dialogue.js';
import { carrierOfSignal, isTriggerSignalId, triggerNameOf, TRIGGER_SIGNAL_IDS, type TriggerSignalId } from './main-trigger-signals.js';
import type { TriggerModuleReport, TriggerModuleSpec, TriggerWiringReport } from './main-trigger-types.js';

/**
 * 把一个「按名字监听」的模块包成 main 能登记的模块：`on[]` 换成承载信号，`handle` 里按事件名过滤＋改名。
 * **不吞错**：未知名字在登记时当场抛（`carrierOfSignal`）；模块 handle 抛的错照样往上抛（由 `pump` 折成 `stopped='error'`）。
 */
export function wireTriggerModule(spec: TriggerModuleSpec): RegisteredModule {
  const carriers: SignalId[] = [];
  for (const name of spec.on) {
    const carrier = carrierOfSignal(name);
    if (!carriers.includes(carrier)) carriers.push(carrier);
  }
  if (carriers.length === 0) throw new Error(`模块「${spec.id}」的 on[] 为空：不监听任何信号的处理器不是处理器（不登记）`);
  const foldOutput = (output: HandlerOutput): HandlerOutput => {
    const emits = output.emits ?? [];
    // `R2`：对话链的入参**在入队前**就校验（缺正文／缺「谁说的」⇒ 当场抛，不排空回合）
    for (const emit of emits) assertDialogueEmit(spec.id, emit);
    return {
      ...(output.patch === undefined ? {} : { patch: output.patch }),
      emits: emits.map((emit) => {
        const carrier = carrierOfSignal(emit.id);
        if (carrier === emit.id) return emit;
        // 触发器名当 emits 用（例：T5 的 `intent`）⇒ 折到承载信号，名字进 payload.event（不丢、不改）
        return { id: carrier, trigger: emit.trigger ?? `emit:${spec.id}`, payload: { ...(emit.payload ?? {}), event: emit.id } };
      }),
    };
  };
  const handle: Handler = (context) => {
    const name = triggerNameOf(context.signal);
    // 两种监听写法都认：① 按**触发器名**（`hibernate` 的 `on=['app.open','app.close']`）；
    // ② 按**承载信号 id**（`lifecycle` 的 `on=['turn.open','turn.close']`——它自己按事件名分派）。
    const byName = name !== null && spec.on.includes(name);
    const byCarrier = spec.on.includes(context.signal.id);
    if (!byName && !byCarrier) return { patch: [], emits: [] };
    // 按名字监听的模块看到的是**触发器名**（它按名字判 `signal.id`）；按承载信号监听的模块看到原信号。
    const signal: Signal = byName ? { ...context.signal, id: name as unknown as SignalId } : context.signal;
    const output = spec.handle({ signal, cache: context.cache, now: context.now });
    return output instanceof Promise ? output.then(foldOutput) : foldOutput(output);
  };
  return {
    id: spec.id,
    on: carriers,
    requires: [...(spec.requires ?? [])],
    provides: [...(spec.provides ?? [])],
    handle,
  };
}

/** 建一张「触发器名 → 模块 id」的表（由各模块自己声明的 `on[]` 反推，不手写第二份）。 */
export function buildTriggerDispatch(specs: readonly TriggerModuleSpec[]): Readonly<Record<TriggerSignalId, readonly string[]>> {
  const table: Partial<Record<TriggerSignalId, string[]>> = {};
  for (const name of TRIGGER_SIGNAL_IDS) table[name] = [];
  for (const spec of specs) for (const name of spec.on) if (isTriggerSignalId(name)) table[name]!.push(spec.id);
  return table as Readonly<Record<TriggerSignalId, readonly string[]>>;
}

/** 建一张「触发器名 → 真分派模块 id」的表：该名字的承载信号上挂着谁（折后的 ids，含只按承载信号监听的模块）。 */
export function buildCarrierDispatch(registered: readonly TriggerModuleReport[]): Readonly<Record<TriggerSignalId, readonly string[]>> {
  const table: Partial<Record<TriggerSignalId, string[]>> = {};
  for (const name of TRIGGER_SIGNAL_IDS) {
    const carrier = carrierOfSignal(name);
    table[name] = registered.filter((row) => row.carriers.includes(carrier)).map((row) => row.id);
  }
  return table as Readonly<Record<TriggerSignalId, readonly string[]>>;
}

/**
 * `R2`：世界消息进对话链之后的接线读数（见 `TriggerWiringReport.worldReply`）。
 * `dialogueListeners` ＝ 承载信号上挂着的模块里，**声明了对话事件**的那些（它们会跑「出话」那一步）；
 * 声明「按承载信号监听」而不声明事件的模块（例：只 `on=['turn.open']` 的入口模块）本函数**不替它认**——
 * 它会不会出话由它自己判，本表不打包票（宁可报少，不报多）。
 */
export function worldReplyWiringOf(registered: readonly TriggerModuleReport[]): TriggerWiringReport['worldReply'] {
  const carrier = carrierOfSignal(WORLD_REPLY_SIGNAL);
  const listeners = registered.filter((row) => row.carriers.includes(carrier)).map((row) => row.id);
  const dialogueListeners = registered
    .filter((row) => row.carriers.includes(carrier) && row.listens.some((name) => isDialogueEvent(name)))
    .map((row) => row.id);
  return { event: WORLD_REPLY_SIGNAL, carrier, listeners, dialogueListeners };
}
