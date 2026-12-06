/**
 * core/main-self-act.ts —— `self-act` 模块：打开即起算冷却 ＋ 感情段后判是否开口（T5 的纯判定）。
 */
import {
  EMPTY_INTENT_STATE,
  decideIntent,
  intentEmitOf,
  type IntentSnapshot,
  type IntentState,
  type IntentTopic,
  type SelfActConfig,
} from './self-act.js';
import type { ProactiveAxes, RateMemory } from './proactive-rate.js';
import type { TriggerModuleSpec } from './main-trigger-types.js';

/** `self-act` 的片区名（＝模块 id ＝缓存片区）。 */export const SELF_ACT_MODULE_ID = 'self-act';

/** 片区数据 → 自主行动状态（缺档＝空白；形状坏 ⇒ 抛，不猜）。 */
function intentStateOf(raw: Readonly<Record<string, unknown>> | null): IntentState {
  if (raw === null) return EMPTY_INTENT_STATE;
  const lastIntentAt = raw['lastIntentAt'];
  if (!(lastIntentAt === null || (typeof lastIntentAt === 'number' && Number.isFinite(lastIntentAt)))) {
    throw new Error(`自主行动片区坏：lastIntentAt 必须是 null 或有限数（${JSON.stringify(lastIntentAt) ?? 'undefined'}）`);
  }
  const topics = raw['topics'];
  if (!Array.isArray(topics)) throw new Error(`自主行动片区坏：topics 必须是数组（${JSON.stringify(topics) ?? 'undefined'}）`);
  const rows = topics.map((row: unknown) => {
    if (row === null || typeof row !== 'object') throw new Error('自主行动片区坏：topics 里有一项不是对象');
    const topicKey = (row as Readonly<Record<string, unknown>>)['topicKey'];
    const at = (row as Readonly<Record<string, unknown>>)['at'];
    if (typeof topicKey !== 'string' || topicKey === '' || typeof at !== 'number' || !Number.isFinite(at)) {
      throw new Error(`自主行动片区坏：topics 项必须是 {topicKey:非空串, at:有限数}（${JSON.stringify(row)}）`);
    }
    return { topicKey, at };
  });
  return { lastIntentAt, topics: rows };
}

/** 自主行动状态 → 片区数据（只搬，不改）。 */
function toIntentData(state: IntentState, lastReason: string | null): Readonly<Record<string, unknown>> {
  return { lastIntentAt: state.lastIntentAt, topics: state.topics.map((row) => ({ topicKey: row.topicKey, at: row.at })), lastReason };
}

/** `self-act` 的模块本体（T5 的纯判定 ＋ 「打开后冷却起算」这一条硬口径）。 */
export function selfActModule(options: {
  readonly config: SelfActConfig;
  readonly snapshot: () => IntentSnapshot;
  readonly topics: () => readonly IntentTopic[];
  readonly memory?: () => readonly RateMemory[];
  /** 〔B-39〕四根人格轴（由装配点现取；缺 ⇒ 判定抛，不按 0.5 顶）。 */
  readonly axes: () => ProactiveAxes;
}): TriggerModuleSpec {
  return {
    id: SELF_ACT_MODULE_ID,
    // 名字监听：`app.open`（冷却起算，口径 0.7）＋ `s7.affection`（T1 §7：自主行动挂在感情段之后判）
    on: ['app.open', 's7.affection'],
    requires: ['app/data/lifecycle-params.json:proactiveCooldownMinutes', 'app/data/proactive-config.json:heartbeat.rateFallback.threshold', 'snapshot:character.emotion+emotionResting+derived', 'topics（调用方指认的料）'],
    provides: [`cache:${SELF_ACT_MODULE_ID}.lastIntentAt`, 'emit:intent'],
    handle({ signal, cache, now }) {
      const prior = intentStateOf(cache.read(SELF_ACT_MODULE_ID));
      const name = signal.id as unknown as string;
      if (name === 'app.open') {
        // 口径 0.7「打开后 10 分钟内不主动」：打开这一刻把冷却起点压在现在（冷却长度由数据件给，本层不写数）。
        const next: IntentState = { lastIntentAt: now, topics: [] };
        return { patch: [{ owner: SELF_ACT_MODULE_ID, data: toIntentData(next, `打开即起算冷却：lastIntentAt=${String(now)}（冷却 ${String(options.config.proactiveCooldownMinutes)} 分钟，来自数据件）`) }], emits: [] };
      }
      const decision = decideIntent({
        snapshot: options.snapshot(), topics: options.topics(), state: prior, now, config: options.config,
        axes: options.axes(),
        // 两条腿都要算（`#70②`）：记忆给不出 ⇒ 不传，时间腿恒 0（不拿别的数顶）。
        ...(options.memory === undefined ? {} : { memory: options.memory() }),
      });
      const emit = intentEmitOf(decision);
      const patch = [{ owner: SELF_ACT_MODULE_ID, data: toIntentData(decision.nextState, decision.reason) }];
      return emit === null
        ? { patch, emits: [] }
        : { patch, emits: [{ id: emit.id, trigger: emit.trigger, payload: { ...emit.payload } }] };
    },
  };
}
