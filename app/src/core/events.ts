/**
 * core/events.ts —— **信号清单**（A3「main 当神经」的第一半：只立形状，不含任何业务）
 *
 * ## 这是什么
 * 一回合要发生的事，全部先变成**一条信号**（`Signal`）：谁发的（`emitter`）、走哪条道（`lane`）、
 * 带什么载荷（`payload`）、编号与时刻（`trace`）。**信号里没有业务值**——它只说明「该谁动手了」。
 * 分派（谁听哪条信号）与执行（单写队列／游标／阻塞门）在 `core/main.ts`。
 *
 * ## 信号清单的取材（不自造段名）
 * 16 条段信号的名字**逐字照** `core/pipeline.ts:PIPE_SEGMENTS`（滑档…飞升；`team/PIPE-CHECK.md` §二 1→16），
 * 另加 3 条**生命周期**信号（`turn.open`／`turn.persist`／`turn.close`：入口开一轮／落盘／收一轮），
 * 再另加 2 条**空白通知**（`world.blank.begin`／`world.blank.end`：〔B-23／`DECISIONS #60`〕世界在
 * 「软件关闭 → 回来那一刻」几乎同时发的两条，各带自己的 `at` 时间戳）。
 * 段名与 `PIPE_SEGMENTS` 的一致性由 `_tmp/a3/selftest-a3.mjs` 逐条比对（防两边各写一份走样）。
 *
 * ## 本批边界（A3）
 * - **不实现业务**：本件没有一处算式、没有一处读写、没有默认业务值。
 * - **不自动串链**：骨架**不**保证 `s1 → s16` 自己往下走；下一段怎么来＝由上游模块 `emits` 出来，
 *   或由入口按 PIPE 顺序入队（两者都只是「把信号放进队列」）。谁发信号＝`SignalSpec.emitter` 如实记，
 *   本批**没有任何入队点被接线**（`note` 里逐条写「本批状态」）。
 * - **钟不在此读**：`trace.at` 由调用方给（`core/event/entry.ts` 的口径：钟只在事件入口读一次）。
 */

/** 行进道：本地串行（`local`）／云端（`cloud`，可并行——见 `core/main.ts` 的阻塞门）。 */
export type Lane = 'local' | 'cloud';

/**
 * 一条信号的「出身」：与缓存条目同形的 `trace`（`{trigger, at, seq}`，《参数与接口契约（原规格文件已删，以此处为准）》 §4 的落地面）。
 * `at`＝这条信号被**入队**的时刻（epoch 秒，由调用方给）；`seq`＝入队序号（单调，跨停机由游标续）。
 */
export interface CacheTrace {
  /** 谁触发的：入口名／模块 id／`replay`（重放）。自由串，只作留档，不参与判定。 */
  readonly trigger: string;
  /** 入队时刻（Unix epoch 秒）。 */
  readonly at: number;
  /** 入队序号（从 1 起单调递增；重启后从游标 `seq + 1` 续）。 */
  readonly seq: number;
}

/** 一条信号的全部形状（载荷是**不透明**的：本件不认任何业务键）。 */
export interface Signal {
  readonly id: SignalId;
  readonly trace: CacheTrace;
  readonly lane: Lane;
  readonly payload: Readonly<Record<string, unknown>>;
}

/** 信号条目（清单的一行）：只描述「这条信号是什么／谁发／走哪条道」，不描述「怎么算」。 */
export interface SignalSpec {
  readonly id: SignalId;
  /** 人读的名（段信号＝`PIPE_SEGMENTS` 的原字）。 */
  readonly title: string;
  /** 谁发这条信号（如实记；本批多数未接线，见 `note`）。 */
  readonly emitter: string;
  readonly lane: Lane;
  /** 本批状态与口径注记（**逐条写清「骨架里还没接线」**，免得看成业务已通）。 */
  readonly note: string;
}

/**
 * 信号清单的**唯一列表**（21 条＝16 段＋3 生命周期＋**2 条空白通知**〔B-23／`DECISIONS #60`〕）。
 * 顺序＝清单顺序，**不代表执行序**：执行序只由入队序（`Signal.trace.seq`）决定。
 */
export const SIGNAL_IDS = [
  'turn.open',
  's1.slide',
  's2.archive',
  's3.derive',
  's4.perceive',
  's5.appraise',
  's6.emotion',
  's7.affection',
  's8.memory-write',
  's9.memory-read',
  's10.forget',
  's11.expression',
  's12.world',
  's13.diary',
  's14.time',
  's15.safety',
  's16.ascension',
  'turn.persist',
  'turn.close',
  'turn.post',
  'creed.post',
  'world.blank.begin',
  'world.blank.end',
  'world.sleep',
  'world.wake',
] as const;

export type SignalId = (typeof SIGNAL_IDS)[number];

/** 逐条登记（段名逐字照 `PIPE_SEGMENTS`；`emitter`／`note` 写实，不写「已接线」）。 */
export const SIGNAL_REGISTER: readonly SignalSpec[] = [
  {
    id: 'turn.open', title: '回合开始', emitter: '入口（`POST /turn` 等事件入口）', lane: 'local',
    note: '本批：无接线。入口若接，读一次钟（`core/event/entry.ts` 口径）再把 `at` 带进后续信号的 `trace`。',
  },
  {
    id: 's1.slide', title: '滑档', emitter: '入口／上游模块 emits', lane: 'local',
    note: '段 1（`core/init/s5-offset.ts:offsetForItem`）。本批：空桩，无处理器。',
  },
  {
    id: 's2.archive', title: '建档', emitter: '入口（初始化确认）', lane: 'local',
    note: '段 2（`core/compile/chain.ts:compileChain`）。本批：空桩，无处理器。',
  },
  {
    id: 's3.derive', title: '编译', emitter: '上游模块 emits', lane: 'local',
    note: '段 3（`core/compile/derived-current.ts:deriveCurrentValues`）。与 B1 的断面现算同源；本批：空桩。',
  },
  {
    id: 's4.perceive', title: '感知', emitter: '上游模块 emits', lane: 'local',
    note: '段 4（`core/perception/perceive.ts:perceive`）。缺依据整轮抛的旧口径不变；本批：空桩。',
  },
  {
    id: 's5.appraise', title: '评价', emitter: '上游模块 emits', lane: 'cloud',
    note: '段 5（`core/appraisal.ts:appraise`）——**唯一云端信号**（要走模型调用）。本批：空桩。',
  },
  {
    id: 's6.emotion', title: '情绪', emitter: '上游模块 emits', lane: 'local',
    note: '段 6（`core/segments/steps.ts:emotionDimStep` ＋ 数值层）。本批：空桩。',
  },
  {
    id: 's7.affection', title: '感情', emitter: '上游模块 emits', lane: 'local',
    note: '段 7（`core/segments/steps.ts:affectionOfEmotion`）。本批：空桩。',
  },
  {
    id: 's8.memory-write', title: '记忆写', emitter: '上游模块 emits', lane: 'local',
    note: '段 8（`core/memory/library.ts:writeMemory`）。落盘由持久层做，模块只交 patch；本批：空桩。',
  },
  {
    id: 's9.memory-read', title: '记忆读', emitter: '上游模块 emits', lane: 'local',
    note: '段 9（`core/memory/library.ts:retrieve`）。本批：空桩。',
  },
  {
    id: 's10.forget', title: '遗忘', emitter: '上游模块 emits', lane: 'local',
    note: '段 10（`core/memory/forgetting-state.ts`）。本批：空桩。',
  },
  {
    id: 's11.expression', title: '表达', emitter: '上游模块 emits', lane: 'local',
    note: '段 11（`core/segments/steps.ts:expressionProfileOf`）。本批：空桩。',
  },
  {
    id: 's12.world', title: '世界', emitter: '上游模块 emits', lane: 'local',
    note: '段 12（`core/perception/world-state.ts:worldAt`）。本批：空桩。',
  },
  {
    id: 's13.diary', title: '日记', emitter: '上游模块 emits', lane: 'local',
    note: '段 13（`core/diary/library.ts:writePresentDay`）。本批：空桩。',
  },
  {
    id: 's14.time', title: '时间', emitter: '上游模块 emits', lane: 'local',
    note: '段 14（`core/time.ts:DeltaT.between`）。本批：空桩。',
  },
  {
    id: 's15.safety', title: '安全', emitter: '上游模块 emits', lane: 'local',
    note: '段 15（`core/protection/input-screen.ts:screenInput`；语义墙已退役）。本批：空桩。',
  },
  {
    id: 's16.ascension', title: '飞升', emitter: '上游模块 emits', lane: 'local',
    note: '段 16（`core/authority/ascension.ts:ascend`）。本批：空桩。',
  },
  {
    id: 'turn.persist', title: '落盘', emitter: 'main（一轮段跑完后入队）', lane: 'local',
    note: '本批：**不自动入队**（谁写哪个文件归 C1／持久层；本件不落盘）。',
  },
  {
    id: 'turn.close', title: '回合收尾', emitter: '入口', lane: 'local',
    note: '本批：无接线。收尾动作（游标已逐条落）由入口决定。',
  },
  {
    id: 'turn.post', title: '回合之后（整理那一拍）', emitter: '入口（`POST /turn` 出话后由下一次 pump 处理）', lane: 'local',
    note: '〔调用链·turn.post〕把「时段收尾整理 ＋ 整理后信念链」从 `/turn` 的等待路径挪出去：`/turn` 只把排期写进信号载荷，'
      + '由**下一次 pump**（下一拍 `POST /turn` 开跑前那一拍）派给入口登记的模块（`adapters/ui-api.ts` 的 `turn.post`）⇒ '
      + '同时刻仍只有一个泵、无第二套调度。清单外没人能发它（`enqueue` 仍过 `signalSpecOf`）。',
  },
  {
    id: 'creed.post', title: '信念链（独立后台任务）', emitter: '入口（后台泵：`adapters/ui-api-wired.ts:startBackgroundPostTurn` 在整理那一拍之后按标记入队）', lane: 'local',
    note: '〔creed.post〕把信念链（征兆→推荐→选举→计票→升核心→成长）从**整理那一拍**拆出来，独立成后台任务：'
      + '整理只把「哪些桩待处理」写进 `state/creed-pending.json`（标记），本信号每拍读标记、**最多取 1 个桩**跑完整链并更新标记与读数；'
      + '待处理为空 ⇒ 该拍什么都不做（一次模型请求都不发）。成本闸：后台同一时刻只跑一个桩、每桩最多 3 次模型调用；'
      + '全局并发仍 2 且前台优先（`ui-api-wired.ts` 的 `MODEL_POST_CONCURRENCY_LIMIT` 机制不变）。清单外没人能发它（`enqueue` 仍过 `signalSpecOf`）。',
  },
  {
    id: 'world.blank.begin', title: '空白开始（上一次的时间戳）', emitter: '世界（软件关闭→回来那一刻，与 `world.blank.end` **几乎同时**发）', lane: 'local',
    note: '〔B-23／`DECISIONS #60`〕**载荷必带 `at`**（t1，epoch 秒整数）：「一个带着上一次的时间戳」。**不许靠事件先后推断时长**——判时长只读载荷（`core/absence/blank-settle.ts:blankGapOf`）。本批：清单里已登记；分派表注册归装配层（`main.ts`），本件不接线。',
  },
  {
    id: 'world.blank.end', title: '空白结束（当前时间戳）', emitter: '世界（同上，两条几乎同时到）', lane: 'local',
    note: '〔B-23／`DECISIONS #60`〕**载荷必带 `at`**（t2，epoch 秒整数）：「一个带着当前时间戳」。两条载荷之差 ≤ 5 天 ⇒ 补演；> 5 天 ⇒ 冬眠（粗化结算）。阈值在 `app/data/lifecycle-params.json:blankGapCoarsenDays`（标：所有者裁定 #60）。本批：清单里已登记；分派表注册归装配层。',
  },
  {
    id: 'world.sleep', title: '她睡了（世界侧事实）', emitter: '世界侧（DECISIONS #57「世界侧说她睡了，记忆侧只接收并记账」）', lane: 'local',
    note: '〔B-29 ⑦〕**这两个名字不是本单新造**：`core/absence/action.ts:SCHEDULE_SIGNALS`（`sleep:world.sleep`）作息记账（`core/absence/action.ts`）一直在用它们当「要发的信号名」，只是此前**没登记进清单**（于是谁也发不出来）。本批把既有名字登记进来：载荷带 `at`（那件事发生的时刻），处理器＝`core/modules/schedule-action.ts`（落一条动作留痕「去睡觉了。」），写口＝`adapters/absence-wire.ts:recordScheduleAction`。',
  },
  {
    id: 'world.wake', title: '她醒了（世界侧事实）', emitter: '世界侧（同上，`DECISIONS #57`）', lane: 'local',
    note: '〔B-29 ⑦〕同 `world.sleep`：既有名字（`core/absence/action.ts:SCHEDULE_SIGNALS` 的 `wake:world.wake`）登记进清单；处理器落「醒了。」。补演（`core/modules/blank.ts`）在「作息醒来」那一行过闸且执行时 emits 这一条——**世界说，记忆侧只记账**。',
  },
];

/** 条目表（按 id 取）；建表时校验：无重复、无缺项（缺 ⇒ 抛，不静默跳过）。 */
export const SIGNAL_SPEC_OF: Readonly<Record<SignalId, SignalSpec>> = (() => {
  const table: Partial<Record<SignalId, SignalSpec>> = {};
  for (const spec of SIGNAL_REGISTER) {
    if (table[spec.id] !== undefined) throw new Error(`信号清单重复登记：${spec.id}`);
    table[spec.id] = spec;
  }
  for (const id of SIGNAL_IDS) {
    if (table[id] === undefined) throw new Error(`信号清单缺条目：${id}（SIGNAL_IDS 与 SIGNAL_REGISTER 必须同集）`);
  }
  return table as Readonly<Record<SignalId, SignalSpec>>;
})();

/** 是不是清单里的信号（收窄用；未知串一律 false，不猜）。 */
export function isSignalId(value: unknown): value is SignalId {
  return typeof value === 'string' && (SIGNAL_IDS as readonly string[]).includes(value);
}

/** 按 id 取条目；不在清单 ⇒ 抛（带原串，便于定位是谁发了不存在的信号）。 */
export function signalSpecOf(id: string): SignalSpec {
  if (!isSignalId(id)) throw new Error(`未知信号：${JSON.stringify(id)}（不在 SIGNAL_IDS 里；不猜、不自动登记）`);
  return SIGNAL_SPEC_OF[id];
}

/**
 * 入队请求：`seq` 不给 ⇒ 由 `core/main.ts` 按游标补（`seq` 只给重放用）；`at` 不给 ⇒ 取本轮 `roundAt`。
 * 〔B-30〕`roundAt` **必填**：main 内不读钟（#67「时间就是从触发器给的」）⇒ 这一轮的时刻由调用方给。
 */
export interface EnqueueRequest {
  readonly id: string;
  readonly trigger: string;
  readonly payload?: Readonly<Record<string, unknown>>;
  /** 显式序号（仅重放用）：必须为正整数；不给 ⇒ 取「上一个序号＋1」。 */
  readonly seq?: number;
  /**
   * 〔B-30〕**本轮的时刻**（epoch 秒）：触发器这一拍读到的那一次钟（＝这一轮跑在「什么时候」）。
   * **必填**；缺／非有限数 ⇒ `main.enqueue` 当场抛并点名（不拿系统钟或 `at` 兜底）。
   * 用途：`at` 不给时的信号时刻缺省（`request.at ?? roundAt`）。
   */
  readonly roundAt: number;
  /** 本条信号自己发生的时刻（epoch 秒，可早于 `roundAt`）：不给 ⇒ 取 `roundAt`（main 不再读钟）。 */
  readonly at?: number;
}

/**
 * 造一条信号：校验 id 在清单里、`seq` 为正整数、`at` 为有限数；`lane` **只由清单给**（调用方不可改道）。
 * 载荷缺省＝空对象（**不是**业务默认值：本件不认载荷里的任何键）。
 */
export function signalOf(request: { readonly id: string; readonly trigger: string; readonly seq: number; readonly at: number; readonly payload?: Readonly<Record<string, unknown>> }): Signal {
  const spec = signalSpecOf(request.id);
  if (!Number.isInteger(request.seq) || request.seq <= 0) throw new Error(`信号序号必须为正整数：${String(request.seq)}（${spec.id}）`);
  if (typeof request.at !== 'number' || !Number.isFinite(request.at)) throw new Error(`信号时刻必须为有限数（epoch 秒）：${String(request.at)}（${spec.id}）`);
  if (typeof request.trigger !== 'string' || request.trigger.trim() === '') throw new Error(`信号必须写清触发者（trigger）：${spec.id}（留档用，不许空）`);
  return { id: spec.id, trace: { trigger: request.trigger, at: request.at, seq: request.seq }, lane: spec.lane, payload: request.payload ?? {} };
}

/**
 * **信号队列**（先进先出）：只管排队与取队头，不判重、不排序、不设上限。
 * 「emits 重新排队」＝处理器产出的信号**追加到队尾**（`push`），因此排在本次已入队的所有信号之后。
 */
export interface SignalQueue {
  readonly push: (signal: Signal) => void;
  readonly shift: () => Signal | undefined;
  readonly size: () => number;
  readonly toArray: () => readonly Signal[];
}

export function createSignalQueue(): SignalQueue {
  const items: Signal[] = [];
  return {
    push: (signal) => { items.push(signal); },
    shift: () => items.shift(),
    size: () => items.length,
    toArray: () => [...items],
  };
}
