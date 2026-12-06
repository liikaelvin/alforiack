/**
 * adapters/ui-api-wired-self-act.ts —— 自主行动（`triggers.selfAct`）的装配：三样输入各回真来源。
 *
 * 从 `ui-api-wired.ts` 按职责拆出：数据件读取、同话题窗三步取数、张力键指认与 `buildSelfActWiring`；
 * 判定与错误文案逐字未改（本件只搬装配，不新造数值）。
 */

import { readFileSync } from 'node:fs';

import { LIFECYCLE_PARAMS_FILE } from '../core/hibernate.js';
import { SNAPSHOT_FILE, readSnapshotRaw } from '../core/snapshot.js';
import { readDerivedSnapshot } from '../core/derive/derived-read.js';
import { selfActConfigOf, type IntentSnapshot, type IntentTopic, type SelfActConfig } from '../core/self-act.js';
import { PROACTIVE_CONFIG_FILE, PROACTIVE_MEMORY_FILE, proactiveAxesOfSnapshot, readMemoryRows } from './proactive-refresh.js';
import { rateMemoryOf } from './idle-wire.js';
import type { ProactiveAxes } from '../core/proactive-rate.js';
import type { TriggerWiringOptions } from '../core/main.js';
/* ══════════════════════════════════════════════════════════════════════════════════
 * `R3` · **自主行动（T5）的接线**：`selfAct` 不再是一个写死的 `false`
 *
 * ## 改前（缺陷）
 * `triggers.selfAct` 硬写 `false` ⇒ `core/main.ts` 不登记模块 `self-act` ⇒ **`intent` 信号永远产不出**，
 * 「自主行动可达」在真实入口上不成立（核验方 `V` ③ 的一半）。
 *
 * ## 改后（本段）
 * 三样输入**各回各的真来源**，装配时按真实能力决定挂不挂：
 * - `config`：`app/data/lifecycle-params.json`（`proactiveCooldownMinutes`）＋ `app/data/proactive-config.json`
 *   （率的两腿与 `heartbeat.rateFallback.threshold`）经 `core/self-act.ts:selfActConfigOf` 装出；
 * - `snapshot`：**每次判定现取**——经派生读口 `readDerivedSnapshot`（派生块现算、不落盘），供情绪偏离与矛盾张力；
 * - `topics`（料）：**每次判定现取**记忆库条目（`adapters/proactive-refresh.ts:readMemoryRows`，键 `entries`／`memories`），
 *   一条记忆＝一个话题；空库 ⇒ 空表 ⇒ `decideIntent` 给「无料可提」的原因（不编料）。
 *
 * ## ⚠️ 同话题窗（`topicRepeatWindowMinutes`）：数据件仍无条目 ⇒ 由**本入口注入**已授权的数（不新增数值）
 * `core/self-act.ts` 的 `topicRepeatWindowMinutes`（同话题窗口）**在 `app/data/lifecycle-params.json` 里没有条目**
 * （多份报告与 `team/spec-triggers.md:TRG-G02` 登记同一缺口；数据件写域不在本单）。但「自主行动可达」是所有者本批硬口径，
 * 而缺这一格曾使模块**根本不登记** ⇒ `intent` 在产品口径下产不出。故取数顺序写成三步、**每个数都有出处**：
 * 1. 调用方注入（自跑／仪器换值用）；
 * 2. `lifecycle-params.json` 的同名键（`{value,…}` 信封或裸数）——数据件补上后**自动优先**，本层不改；
 * 3. 同文件**已授权的** `proactiveCooldownMinutes`（本批派单硬口径「自主行动冷却 10 分钟」）⇒ 口径＝
 *    「同一话题在冷却窗内不重复」（`team/spec-proactive.md` §3 硬约束「同一件事不许重复主动提」的最保守落地）。
 *    **本层不发明任何数**：用的是数据件里已有的值；来源写进读数 `topicRepeatWindowMinutesSource`，别处不会误当所有者值。
 * 三步都取不到（数据件缺冷却键／非正数）⇒ 仍**不登记**并在 `reason` 里点名（不静默半接线、不拿别的数顶）。
 * ⚠️ 待所有者裁：`topicRepeatWindowMinutes` 的**独立**取值（长于冷却窗时为更紧的去重）。定了只改数据件键，不动代码。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** 自主行动判定要的三样（`config` 装配时定；`snapshot`／`topics` 每次判定现取）。 */
export interface SelfActSources {
  readonly config: SelfActConfig;
  readonly snapshot: () => IntentSnapshot;
  readonly topics: () => readonly IntentTopic[];
  /** 〔B-39〕四根人格轴（现取；缺 ⇒ 判定抛，不按 0.5 顶）。 */
  readonly axes: () => ProactiveAxes;
}

/** 装配自主行动时可换的来源（只给自跑／测试换路径；产品装配用缺省值）。 */
export interface SelfActInjection {
  readonly memoryFile?: string;
  readonly snapshotFile?: string;
  readonly lifecycleParamsFile?: string;
  readonly proactiveConfigFile?: string;
  /**
   * 同话题窗口（分钟）——缺省走三步取数（见上「同话题窗」）：注入 → `lifecycle-params.json` 同名键 →
   * 同文件已授权的 `proactiveCooldownMinutes`（口径＝冷却窗内不重复同一话题）。
   */
  readonly topicRepeatWindowMinutes?: number;
}

/** 自主行动的接线读数（随 `/tick`／`/app/open`／`/app/close` 的 `wiring` 块回交）。 */
export interface SelfActWiringReadout {
  /** 是否登记了模块 `self-act`（`false` ⇒ `intent` 产不出，`reason` 写为什么）。 */
  readonly registered: boolean;
  readonly reason: string;
  /** 记忆库条目数（读不到 ⇒ `null`，不填 0 冒充空库）。 */
  readonly memoryRows: number | null;
  /** 本次用的同话题窗口（三步都取不到 ⇒ `null`）。 */
  readonly topicRepeatWindowMinutes: number | null;
  /** 这个窗从哪来（`null`＝没取到）——「数据件条目／入口推导」在读数里分开，不给后续核验留歧义。 */
  readonly topicRepeatWindowMinutesSource: string | null;
}

export const isPlainObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** 读一份数据件（缺／坏 JSON ⇒ 抛，不静默当空）。 */
export const readDataFile = (file: string): Record<string, unknown> => {
  let text: string;
  try {
    text = readFileSync(file, 'utf8').replace(/^\uFEFF/u, '');
  } catch (error) {
    throw new Error(`自主行动装配读不了数据件（${file}）：${(error as Error).message}`);
  }
  try {
    const parsed = JSON.parse(text) as unknown;
    if (!isPlainObject(parsed)) throw new Error('不是 JSON 对象');
    return parsed;
  } catch (error) {
    throw new Error(`自主行动装配读到坏数据件（${file}）：${(error as Error).message}`);
  }
};

/** 数据件的两种写法（裸数／`{value, source|gap}` 信封）⇒ 取数（缺 ⇒ `undefined`，不补）。 */
const unwrapValue = (raw: unknown): unknown => (isPlainObject(raw) ? raw['value'] : raw);

/**
 * 矛盾张力取哪个派生键：`core/self-act.ts` 明写「两种拼写都在仓里出现过」
 * （`compile/derived-current.ts` 用 `emo_ambivalence`，盘上断面用 `ambivalence`）⇒ 按**断面里实际有的那个**指认，
 * 两个都没有 ⇒ 抛（不猜键名、不以 0 顶）。
 */
const TENSION_DERIVED_KEYS = ['emo_ambivalence', 'ambivalence'] as const;

function tensionDerivedKeyOf(snapshotFile: string): string {
  const read = readDerivedSnapshot(snapshotFile);
  const derived = (read.snapshot.character as unknown as Record<string, unknown>)['derived'];
  if (!isPlainObject(derived)) {
    throw new Error(`断面 ${snapshotFile} 的 character.derived 读不到（矛盾张力要从它取；不以 0 顶、不猜键名）`);
  }
  const key = TENSION_DERIVED_KEYS.find((name) => typeof derived[name] === 'number');
  if (key === undefined) {
    throw new Error(`断面 ${snapshotFile} 的 character.derived 里没有 ${TENSION_DERIVED_KEYS.join('／')} 任一个（实有键：${Object.keys(derived).join('／')}）`);
  }
  return key;
}

/** 记忆库条目 → 料（一条记忆＝一个话题；`topicKey` 用条目 id，跨拍稳定）。 */
function topicsOf(memoryFile: string): readonly IntentTopic[] {
  return readMemoryRows(memoryFile).map((row): IntentTopic => ({
    topicKey: row.id,
    topicLabel: row.text === '' ? row.id : row.text,
    source: 'memory',
  }));
}

/** 同话题窗一格的取值 ＋ **出处**（`source` 进读数，不让人把入口推导误当数据件条目）。 */
interface WindowPick {
  readonly minutes: number;
  readonly source: string;
}

/**
 * 同话题窗的三步取数（见文件头「同话题窗」）：注入 → 数据件同名键 → 已授权的 `proactiveCooldownMinutes`。
 * **只搬数据件里已有的数**，不新增任何数值；三步都取不到 ⇒ `null`（调用方据此不登记并报原因）。
 */
function pickTopicRepeatWindow(
  injection: SelfActInjection,
  lifecycle: Readonly<Record<string, unknown>>,
): WindowPick | null {
  const usable = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;
  if (injection.topicRepeatWindowMinutes !== undefined) {
    if (!usable(injection.topicRepeatWindowMinutes)) return null;
    return { minutes: injection.topicRepeatWindowMinutes, source: '调用方注入（自跑／仪器）' };
  }
  const own = unwrapValue(lifecycle['topicRepeatWindowMinutes']);
  if (usable(own)) return { minutes: own, source: 'app/data/lifecycle-params.json 的 topicRepeatWindowMinutes' };
  const cooldown = unwrapValue(lifecycle['proactiveCooldownMinutes']);
  if (usable(cooldown)) {
    return {
      minutes: cooldown,
      source: '入口推导：app/data/lifecycle-params.json 的 proactiveCooldownMinutes（同话题窗数据件无条目 ⇒ 口径＝冷却窗内不重复同一话题；未新增数值）',
    };
  }
  return null;
}

/**
 * 装出 `triggers.selfAct`：能装则装（`value` 是模块选项），装不出则 `value=false` 并把原因写清。
 * **不抛**：数据件读不了／断面读不了都折成 `registered:false`＋`reason`（三条生命周期路由照常 200，
 * 缺口在 `wiring.selfAct` 里读得到，不静默）。
 */
export function buildSelfActWiring(injection: SelfActInjection = {}): {
  readonly value: TriggerWiringOptions['selfAct'];
  readonly readout: SelfActWiringReadout;
} {
  const memoryFile = injection.memoryFile ?? PROACTIVE_MEMORY_FILE;
  const snapshotFile = injection.snapshotFile ?? SNAPSHOT_FILE;
  const readMemoryCount = (): number | null => {
    try {
      return readMemoryRows(memoryFile).length;
    } catch {
      return null;
    }
  };
  try {
    const lifecycle = readDataFile(injection.lifecycleParamsFile ?? LIFECYCLE_PARAMS_FILE);
    const proactive = readDataFile(injection.proactiveConfigFile ?? PROACTIVE_CONFIG_FILE);
    const picked = pickTopicRepeatWindow(injection, lifecycle);
    if (picked === null) {
      return {
        value: false,
        readout: {
          registered: false,
          reason: '同话题窗取不到数（缺依据）：调用方没注入、app/data/lifecycle-params.json 没有 topicRepeatWindowMinutes、'
            + '同文件的 proactiveCooldownMinutes 也不是正数 ⇒ 自主行动模块不登记（不发明数值、不拿别的键顶替；补上同名键即自动优先）',
          memoryRows: readMemoryCount(),
          topicRepeatWindowMinutes: null,
          topicRepeatWindowMinutesSource: null,
        },
      };
    }
    const window = picked.minutes;
    const tensionKey = tensionDerivedKeyOf(snapshotFile);
    const config = selfActConfigOf({ lifecycle, proactive, topicRepeatWindowMinutes: window, tensionDerivedKey: tensionKey });
    return {
      value: {
        config,
        snapshot: (): IntentSnapshot => ({ character: readDerivedSnapshot(snapshotFile).snapshot.character }),
        topics: (): readonly IntentTopic[] => topicsOf(memoryFile),
        // 〔B-33〕时间腿的输入（记忆面）；`#70②`「两条腿：情绪腿 ＋ 时间腿」，不给就只有一条腿。
        memory: () => rateMemoryOf(memoryFile),
        // 〔B-39〕五个派生量的自变量：四根人格轴（缺 ⇒ 判定抛并点名，不按 0.5 顶）。
        axes: () => proactiveAxesOfSnapshot(readSnapshotRaw(snapshotFile)),
      },
      readout: {
        registered: true,
        reason: `已登记：张力键 ${tensionKey}；料＝记忆库 ${memoryFile} 的条目；同话题窗 ${String(window)} 分钟（来源：${picked.source}）`,
        memoryRows: readMemoryCount(),
        topicRepeatWindowMinutes: window,
        topicRepeatWindowMinutesSource: picked.source,
      },
    };
  } catch (error) {
    return {
      value: false,
      readout: {
        registered: false,
        reason: `自主行动装配失败（如实报，不静默半接线）：${error instanceof Error ? error.message : String(error)}`,
        memoryRows: readMemoryCount(),
        topicRepeatWindowMinutes: null,
        topicRepeatWindowMinutesSource: null,
      },
    };
  }
}

/**
 * `config.selfAct` 三态 → 接线（缺省＝按真实数据件装；`false`＝调用方明确关掉，读数写清）。
 * 与 `createSignalBridge` 原先内联的那段同语义；拆出来只为让建桥本体 ≤80 行。
 */
export function selfActWiringOf(injection: SelfActInjection | false | undefined): {
  readonly value: TriggerWiringOptions['selfAct'];
  readonly readout: SelfActWiringReadout;
} {
  if (injection === false) {
    return {
      value: false,
      readout: {
        registered: false,
        reason: '调用方显式关掉（createSignalBridge 的 selfAct:false）',
        memoryRows: null,
        topicRepeatWindowMinutes: null,
        topicRepeatWindowMinutesSource: null,
      },
    };
  }
  return buildSelfActWiring(injection ?? {});
}
