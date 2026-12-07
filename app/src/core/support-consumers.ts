/**
 * `core/support-consumers.ts` —— 〔H49·U1〕支持库的「**产出 → 消费者**」登记表 ＋ 纯判据
 *
 * ## 为什么有这个文件（U1 缺口原文）
 * `team/spec-support-graph.md` §5 U1：「`main` 里**没有**「产出→消费者」登记表（`checkAssembly` 只判
 * requires/provides 有没有人接，**不记落盘件的读者**）」＋ §6 第 1 条：「执行层拿它施工会各写一份」。
 * 所有者口径（`team/spec-main-boundary.md` §2／§3）：支持库＝main 的动作目录，「每个模块的产出落哪、谁消费」
 * 是 main **必须知道**的事；**加插件＝加支持库条目，不动执行层**。
 *
 * ⇒ 本文件就是那条「支持库条目」：**数据（登记表）＋ 判据（不读盘、不读钟、无副作用）**都在这里，
 * 装配层（`core/main.ts`）只加 import ＋ 一处调用。**不 import 任何模块／适配器实现**
 * （只 `import type` 一个联合类型，编译期要它把「加一格 kind 却漏登记」变成 `tsc` 红）。
 *
 * 唯一的 `throw` 是 {@link assertConsumers}：缺口表 → **一条** `Error` 一次带全（抛点只此一处，
 * 与 `main.ts:assertAssembly` 同手法；判据函数本身一个都不抛）。
 *
 * ## 登记什么、不登记什么（一格一判据，不设第二判据）
 * - **登记**：**落盘件**（`MainIoKind` 那一半，`core/main.ts:557` 的十格）——一个落点一条；
 * - **不登记**：`cache:<owner>`／`emit:<signal>` 的片区与信号边。那些边**仍只由** `checkAssembly` 判
 *   （`main.ts` 第 1／2 格＋`terminal` 读数）。理由：`terminal` 今天已有 4 条既存读数
 *   （`turn-segment-bodies.ts:324/330/331`、`modules/turn-chain.ts:387`），若本表再判一遍，等于**两处各判一半**
 *   并让既有装配当场拒启——那是把仓库变红来「补」一条登记，不是修问题。
 *
 * ## 判据（R1–R4；判据函数返回缺口表，抛点只有 `assertConsumers` 一处）
 * | 编号 | 判什么 | 红的样子 |
 * |---|---|---|
 * | R1 | 产出没有任何消费者 ⇒ 缺口（**装饰即报错**） | 点名产出 id ＋ 落点 ＋「谁都没接」 |
 * | R2 | 读者要读的产出不在登记表里（**悬空读**） | 点名读者 ＋ 它要的产出 id ＋ 读者锚点 |
 * | R3 | `kind` 覆盖闭合（**编译期**，见下方 `ARTIFACT_KIND_CLOSURE`）＋ 写点锚点（由 `app/scripts/h49-consumers.mjs` 逐条回读） | `tsc` 报 `缺登记` 并点名那个 kind／锚点不是写点 |
 * | R4 | `perRound: true` 的产出在**本条信号**里没有任何落盘收据 ⇒ 缺口（仅具名豁免） | 点名产出 id ＋「本条信号 seq=N 没写、也不在具名豁免里」 |
 *
 * 硬边界：**没有开关**（不读环境变量、不读配置、不接受 `strict: false`）；**不吞异常**（缺口拼成一条 `Error`
 * 一次带全，与 `main.ts:assertAssembly` 同手法）；**不新增写入口**（本文件只描述落点，不写盘）。
 */

import type { MainIoKind } from './main.js'; import { REQUEST_ARTIFACT_READERS } from './support-consumers-request.js';

/** 读者的类别：`code`＝仓内代码读它；`report`＝脚本／报表读它（**必须具名到路径**，不许写「人看」）。 */
export type ArtifactReaderKind = 'code' | 'report';

/**
 * 一个读者（**仓内**能指到 `文件:行` 的读者）。
 * `reads`＝它读的产出 id（可以读多份）；指向未登记的产出 ⇒ R2 悬空读。
 */
export interface ArtifactReader {
  readonly id: string;
  readonly kind: ArtifactReaderKind;
  /** 读者所在位置：`<仓内路径>:<行>`（R3 的锚点核对逐条回读它）。 */
  readonly anchor: string;
  readonly reads: readonly string[];
}

/**
 * 一个**落盘产出**（一个落点一条；粒度是「落点」不是「kind」——`step`／`diary`／`memory` 各有多个落点）。
 */
export interface ProducedArtifact {
  readonly id: string;
  readonly kind: MainIoKind;
  /** 落点（模板可带 `<day>`／`<turn>`；同一文件两种 schema 时两条各自登记，见未决）。 */
  readonly landing: string;
  /** **真写点**锚点（`<仓内路径>:<行>`；该行必须含 `writeText('<kind>'` 一类真写调用，由自检脚本回读核）。 */
  readonly writeAnchors: readonly string[];
  /** 写它的模块／装配口名字（字符串，不 import；为空 ⇒ 「不知道谁写」，R1 会连带点名）。 */
  readonly producers: readonly string[];
  /** 读者 id（必须能在 `ARTIFACT_READERS` 里找到；找不到 ⇒ 缺口）。**空数组＝装饰产出**。 */
  readonly consumers: readonly string[];
  /** `true`＝每条**被处理**的信号都该产生该 `kind` 的一条落盘收据（R4 按这个判）。 */
  readonly perRound: boolean;
  /** 唯一合法的「本轮缺席」情形＋判据原文；`null`＝不许缺（缺了就红）。 */
  readonly mayBeAbsent: { readonly when: string; readonly judge: string } | null;
}

/* ══════════════════════════════════════════════════════════════════════════
 * §1 登记表
 * ══════════════════════════════════════════════════════════════════════════ */

/**
 * **读者表**（产出 id 的反向索引；ID 唯一，`anchor` 必须真能指到读的那一句）。
 *
 * 口径：`kind: 'report'` 只给**真的会去读这份落点**的脚本／报表用（`app/scripts/soak.mjs:294` 这种），
 * 不许写「人看」——那会把「没有读者」粉饰成「有读者」。
 */
export const ARTIFACT_READERS: readonly ArtifactReader[] = [...REQUEST_ARTIFACT_READERS,
  {
    id: 'main-boot-read-cursor',
    kind: 'code',
    anchor: 'app/src/core/main-pump.ts:99',
    reads: ['signals-cursor'],
  },
  {
    id: 'due-settlement-read-state',
    kind: 'code',
    anchor: 'app/src/core/modules/due-settlement.ts:637',
    reads: ['settlement-state'],
  },
  {
    id: 'soak-read-settlement-steps',
    kind: 'report',
    anchor: 'app/scripts/soak.mjs:294',
    reads: ['settlement-steps'],
  },
  {
    id: 'soak-read-settlement-diary',
    kind: 'report',
    anchor: 'app/scripts/soak.mjs:314',
    reads: ['settlement-diary-ledger'],
  },
  {
    id: 'memory-store-max-turn',
    kind: 'code',
    anchor: 'app/src/adapters/memory-store.ts:114',
    reads: ['turns'],
  },
  {
    id: 'slip-rebuild-from-turns',
    kind: 'code',
    anchor: 'app/src/core/cache/slip-rebuild.ts:62',
    reads: ['turns'],
  },
  {
    // ⚠️ **读者在，但结构上读不到**：调试页只认 `turn-*.json`，产品轮档落成 `<turn>.json`（纯数字）。
    // 如实登记（不删读者、不改名占位）；这一条是「读者坏了」，不是「没有读者」。
    id: 'debug-records-turn-files',
    kind: 'code',
    anchor: 'app/src/adapters/ui-api-debug-records.ts:30',
    reads: ['turns'],
  },
  {
    id: 'read-rate-memory',
    kind: 'code',
    anchor: 'app/src/adapters/proactive-refresh.ts:128',
    reads: ['memory-library'],
  },
  {
    id: 'due-settlement-read-memory',
    kind: 'code',
    anchor: 'app/src/core/modules/due-settlement.ts:748',
    reads: ['memory-library'],
  },
  {
    id: 'due-settlement-read-subconscious',
    kind: 'code',
    anchor: 'app/src/core/modules/due-settlement.ts:899',
    reads: ['subconscious-state'],
  },
  {
    id: 'heartbeat-read-snapshot',
    kind: 'code',
    anchor: 'app/src/adapters/heartbeat-tick.ts:76',
    reads: ['snapshot'],
  },
  {
    id: 'snapshot-read-entry',
    kind: 'code',
    anchor: 'app/src/core/snapshot.ts:77',
    reads: ['snapshot'],
  },
  /* ── 以下四条：**仓内既有读者＝0**，本单为「逐条回读落点」的启动自检登记读者（见报告「未决 U1-1」）── */
  {
    id: 'h49-selfcheck-read-rollback-evidence',
    kind: 'code',
    anchor: 'app/scripts/h49-consumers.mjs:156',
    reads: ['cursor-at-rollback'],
  },
  {
    id: 'h49-selfcheck-read-diary-text',
    kind: 'code',
    anchor: 'app/scripts/h49-consumers.mjs:156',
    reads: ['diary-text'],
  },
  {
    id: 'h49-selfcheck-read-wire-log',
    kind: 'code',
    anchor: 'app/scripts/h49-consumers.mjs:156',
    reads: ['subconscious-wire-log'],
  },
  {
    id: 'h49-selfcheck-read-shadow-log',
    kind: 'code',
    anchor: 'app/scripts/h49-consumers.mjs:156',
    reads: ['subconscious-shadow-log'],
  },
];

/**
 * **产出表**：一个落盘点一条。
 * 顺序＝自检读数的打印顺序（`state` → `step` → `diary` → `turn` → `memory` → 日志 → `snapshot` → 游标）。
 */
export const PRODUCED_ARTIFACTS = [
  {
    id: 'settlement-state',
    kind: 'state',
    landing: 'app/runtime/settlement/state.json（`<root>/state.json`，root＝注入的账本根）',
    writeAnchors: ['app/src/core/modules/due-settlement.ts:722'],
    producers: ['createMain.io.writeState', 'due-settlement.settle'],
    consumers: ['due-settlement-read-state'],
    perRound: false,
    mayBeAbsent: null,
  },
  {
    id: 'settlement-steps',
    kind: 'step',
    landing: 'app/runtime/settlement/steps.jsonl（`<root>/steps.jsonl`，追加语义）',
    writeAnchors: ['app/src/core/modules/due-settlement.ts:750'],
    producers: ['createMain.io.appendStep', 'due-settlement.appendStep'],
    consumers: ['soak-read-settlement-steps'],
    perRound: false,
    mayBeAbsent: null,
  },
  {
    id: 'settlement-diary-ledger',
    kind: 'diary',
    landing: 'app/runtime/settlement/diary/<day>.json（`<root>/diary/<day>.json`）',
    writeAnchors: ['app/src/core/modules/due-settlement.ts:773'],
    producers: ['createMain.io.writeDiaryLedger', 'due-settlement.diaryLedger'],
    consumers: ['soak-read-settlement-diary'],
    perRound: false,
    mayBeAbsent: null,
  },
  {
    id: 'diary-text',
    kind: 'diary',
    landing: 'app/runtime/diary/<day>.md（`<diaryDir>/<day>.md`）',
    writeAnchors: ['app/src/core/modules/due-settlement.ts:822'],
    producers: ['createMain.io.writeDiaryText', 'due-settlement.diaryText'],
    consumers: ['h49-selfcheck-read-diary-text'],
    perRound: false,
    mayBeAbsent: null,
  },
  {
    id: 'turns',
    kind: 'turn',
    landing: 'app/runtime/turns/<turn>.json（`<turnsDir>/<turn>.json`）',
    writeAnchors: ['app/src/core/main-io-build.ts:151'],
    producers: ['createMain.io.writeTurn', 'adapters/trace-store.installTurnLanding'],
    consumers: ['memory-store-max-turn', 'slip-rebuild-from-turns', 'debug-records-turn-files'],
    perRound: false,
    mayBeAbsent: null,
  },
  {
    id: 'memory-library',
    kind: 'memory',
    landing: 'app/runtime/memory.json（产品记忆库）',
    writeAnchors: ['app/src/core/modules/due-settlement.ts:835'],
    producers: ['due-settlement.memoryWrite'],
    consumers: ['read-rate-memory', 'due-settlement-read-memory'],
    perRound: false,
    mayBeAbsent: null,
  },
  {
    id: 'subconscious-state',
    kind: 'memory',
    landing: 'app/runtime/subconscious/state.json（潜意识层状态文件）',
    writeAnchors: ['app/src/adapters/ui-api-wired-signal-bridge.ts:102'],
    producers: ['subconscious/state-file.writeMemoryState（经 MainIo.writeText）'],
    consumers: ['due-settlement-read-subconscious'],
    perRound: false,
    mayBeAbsent: null,
  },
  {
    id: 'subconscious-wire-log',
    kind: 'wire-log',
    landing: 'app/runtime/subconscious/wire.log（一行一笔，追加语义）',
    writeAnchors: ['app/src/adapters/ui-api-wired-signal-bridge.ts:103'],
    producers: ['subconscious/turn-write.appendWireLog（经 MainIo.writeText）'],
    consumers: ['h49-selfcheck-read-wire-log'],
    perRound: false,
    mayBeAbsent: null,
  },
  {
    // ⚠️ **与 `subconscious-wire-log` 同一落点**：`core/pipeline.ts:481` 把同一个 `logFile` 交给影子读取
    //    （装配只给一份）；于是同一文件里混写两种 schema。两条产出因此**分 id 登记、落点相同**（如实记，不改名占位）。
    id: 'subconscious-shadow-log',
    kind: 'shadow-log',
    landing: 'app/runtime/subconscious/wire.log（与 `subconscious-wire-log` 同一文件，schema 不同）',
    writeAnchors: ['app/src/adapters/ui-api-wired-signal-bridge.ts:104'],
    producers: ['subconscious/shadow-read.appendShadowLog（经 MainIo.writeText）'],
    consumers: ['h49-selfcheck-read-shadow-log'],
    perRound: false,
    mayBeAbsent: null,
  },
  {
    id: 'snapshot',
    kind: 'snapshot',
    landing: 'app/runtime/snapshot.json（断面）',
    writeAnchors: ['app/src/adapters/ui-api-turn-handler.ts:238', 'app/src/adapters/ui-api-wired-bridge-modules.ts:58'],
    producers: ['adapters/ui-api-wired.snapshotWrite', 'adapters/ui-api.writeSnapshot（/turn 那一轮）'],
    consumers: ['heartbeat-read-snapshot', 'snapshot-read-entry'],
    perRound: false,
    mayBeAbsent: null,
  },
  {
    id: 'signals-cursor',
    kind: 'cursor',
    landing: 'app/runtime/signals/cursor.json（`<cursorFile>`，跨进程锁）',
    writeAnchors: ['app/src/core/main-pump.ts:125'],
    producers: ['createMain.advanceCursor'],
    consumers: ['main-boot-read-cursor'],
    // 每条**被处理**的信号最后一步都排一条游标写（`main.ts:advanceCursor` → `drainIo`）⇒ 这是唯一一条 perRound。
    perRound: true,
    mayBeAbsent: {
      when: '盘上游标已越过本条信号（别的进程已前移）；本条不重写游标',
      judge: 'core/main.ts:advanceCursor 的 `onDisk.seq > signal.trace.seq` 分支：采纳盘上的游标、不重写',
    },
  },
  {
    id: 'cursor-at-rollback',
    kind: 'cursor-rollback',
    landing: 'app/runtime/signals/cursor-at-rollback.jsonl（`<游标同目录>/cursor-at-rollback.jsonl`）',
    writeAnchors: ['app/src/core/main-pump.ts:120'],
    producers: ['createMain.advanceCursor（at 倒流时的证据行）'],
    consumers: ['h49-selfcheck-read-rollback-evidence'],
    perRound: false,
    mayBeAbsent: null,
  },
] as const satisfies readonly ProducedArtifact[];

/* ══════════════════════════════════════════════════════════════════════════
 * §2 R3 的编译期半边：kind 覆盖闭合
 *
 * `MainIoKind` 加一格而本表没登记 ⇒ **这里 tsc 报错并点名那个 kind**（`{ 缺登记: 'xxx' }` 不能赋 `{}`）。
 * 这是**类型层判据**，不是运行时开关：没有 `strict` 参数、没有环境变量、没有配置项能关掉它。
 * ══════════════════════════════════════════════════════════════════════════ */
type RegisteredKind = (typeof PRODUCED_ARTIFACTS)[number]['kind'];
type MissingKinds = Exclude<MainIoKind, RegisteredKind>;
/** 闭合读数（值恒 `{}`；漏登记时它的**类型**变成 `{ 缺登记: <那个 kind> }`，于是本行 tsc 红）。 */
export const ARTIFACT_KIND_CLOSURE: MissingKinds extends never ? Record<never, true> : { readonly 缺登记: MissingKinds } = {};

/* ══════════════════════════════════════════════════════════════════════════
 * §3 判据（纯函数：不读盘、不读钟、不抛；缺口以数据回交）
 * ══════════════════════════════════════════════════════════════════════════ */

export type ConsumerGapKind = 'no-consumer' | 'dangling-read' | 'unknown-consumer' | 'unjustified-exemption' | 'round-missing';

/** 一条缺口（点名到产出 id／读者 id，别只说「有缺口」）。 */
export interface ConsumerGap {
  readonly kind: ConsumerGapKind;
  /** 被点名的产出 id（`round-missing`／`no-consumer` 一定有；`dangling-read` 是**缺的那个** id）。 */
  readonly artifactId: string;
  /** 被点名的读者 id（`dangling-read`／`unknown-consumer` 有）。 */
  readonly readerId: string | null;
  readonly detail: string;
}

/** 自检读数（`app/scripts/h49-consumers.mjs` 逐条打印它）。 */
export interface ConsumerReport {
  readonly artifacts: readonly {
    readonly id: string;
    readonly kind: MainIoKind;
    readonly landing: string;
    readonly consumers: readonly string[];
    readonly perRound: boolean;
  }[];
  readonly readers: readonly { readonly id: string; readonly kind: ArtifactReaderKind; readonly anchor: string; readonly reads: readonly string[] }[];
  /** 非空 ⇒ 拒启（`assertConsumers` 抛）／自检脚本 `exit 1`。 */
  readonly gaps: readonly ConsumerGap[];
}

/**
 * **登记表完整性判据**（R1／R2／R3 的读侧半边）。纯函数。
 *
 * - R1：产出 `consumers` 为空 ⇒ `no-consumer`（点名 id／落点／谁写它）；
 * - R2：读者的 `reads` 指向未登记的产出 ⇒ `dangling-read`（点名读者＋锚点＋缺的产出 id）；
 * - R6（附带）：产出 `consumers` 里的 id 不在读者表里，或读者的 `reads` 里没有这条产出 ⇒ `unknown-consumer`。
 */
export function checkConsumers(input: {
  readonly artifacts: readonly ProducedArtifact[];
  readonly readers: readonly ArtifactReader[];
}): ConsumerReport {
  const gaps: ConsumerGap[] = [];
  const artifactIds = new Set(input.artifacts.map((item) => item.id));
  const readerById = new Map(input.readers.map((item) => [item.id, item]));

  for (const artifact of input.artifacts) {
    if (artifact.consumers.length === 0) {
      const who = artifact.producers.length === 0 ? '（登记表里连写它的口都没写）' : artifact.producers.join('／');
      gaps.push({
        kind: 'no-consumer',
        artifactId: artifact.id,
        readerId: null,
        detail: `落点「${artifact.landing}」（kind=${artifact.kind}，写它的：${who}）**谁都没接**——没有任何读者登记读它`,
      });
    }
    for (const readerId of artifact.consumers) {
      const reader = readerById.get(readerId);
      if (reader === undefined) {
        gaps.push({
          kind: 'unknown-consumer',
          artifactId: artifact.id,
          readerId,
          detail: `产出「${artifact.id}」登记了读者「${readerId}」，但读者表里没有这个 id（查不到它读哪一句）`,
        });
        continue;
      }
      if (!reader.reads.includes(artifact.id)) {
        gaps.push({
          kind: 'unknown-consumer',
          artifactId: artifact.id,
          readerId,
          detail: `读者「${readerId}」（${reader.anchor}）的 reads 里没有产出「${artifact.id}」⇒ 两边对不上（谁漏改了）`,
        });
      }
    }
  }

  for (const reader of input.readers) {
    for (const wanted of reader.reads) {
      if (!artifactIds.has(wanted)) {
        gaps.push({
          kind: 'dangling-read',
          artifactId: wanted,
          readerId: reader.id,
          detail: `读者「${reader.id}」（${reader.anchor}）要读产出「${wanted}」，但登记表里没有这条产出 ⇒ 读一个不存在的落点`,
        });
      }
    }
  }

  return {
    artifacts: input.artifacts.map((item) => ({
      id: item.id,
      kind: item.kind,
      landing: item.landing,
      consumers: [...item.consumers],
      perRound: item.perRound,
    })),
    readers: input.readers.map((item) => ({ id: item.id, kind: item.kind, anchor: item.anchor, reads: [...item.reads] })),
    gaps,
  };
}

/**
 * **本轮（一条信号）落盘判据**（R4）。纯函数。
 *
 * 判据：`perRound: true` 的产出，在**本条信号**的落盘收据里必须有一条同 `kind` 的收据；
 * 否则只有两种情况不算缺口：①它的 `mayBeAbsent` 有具名判据，**且**调用方按那条判据给出了具名豁免；
 * ②没有 —— 那就红（点名产出 id 与 seq）。
 *
 * 反过来的**负控制面**：给了豁免却没有 `mayBeAbsent`（`unjustified-exemption`）也红 ⇒ 豁免不是万能挡箭牌。
 */
export function checkRoundReceipts(input: {
  readonly seq: number;
  readonly receipts: readonly { readonly kind: MainIoKind; readonly seq: number | null }[];
  /** 由运行态事实给出的具名豁免（产出 id；只准给 `mayBeAbsent !== null` 的那些）。 */
  readonly exemptions: readonly string[];
  readonly artifacts?: readonly ProducedArtifact[];
}): readonly ConsumerGap[] {
  const artifacts = input.artifacts ?? PRODUCED_ARTIFACTS;
  const gaps: ConsumerGap[] = [];
  const exempt = new Set(input.exemptions);
  const landedKinds = new Set(input.receipts.filter((item) => item.seq === input.seq).map((item) => item.kind));

  // ── 豁免先核：豁免本身要有依据（对**任何**被点名的产出生效，不因 `perRound:false` 而放过）──
  const byId = new Map(artifacts.map((item) => [item.id, item]));
  for (const id of input.exemptions) {
    const artifact = byId.get(id);
    if (artifact === undefined) {
      gaps.push({
        kind: 'unjustified-exemption',
        artifactId: id,
        readerId: null,
        detail: `豁免点名了产出「${id}」，但登记表里没有这条产出 ⇒ 豁免指错了地方`,
      });
      continue;
    }
    if (artifact.mayBeAbsent === null) {
      gaps.push({
        kind: 'unjustified-exemption',
        artifactId: artifact.id,
        readerId: null,
        detail: `产出「${artifact.id}」被给出了豁免，但它的登记里 mayBeAbsent=null（不许缺）⇒ 豁免没有依据`,
      });
    }
  }

  for (const artifact of artifacts) {
    if (!artifact.perRound) continue;
    if (exempt.has(artifact.id)) continue;
    if (landedKinds.has(artifact.kind)) continue;
    const why = artifact.mayBeAbsent === null
      ? '（登记为不许缺）'
      : `（登记里唯一的合法缺席情形：${artifact.mayBeAbsent.when}；判据：${artifact.mayBeAbsent.judge}——本条没有命中它）`;
    gaps.push({
      kind: 'round-missing',
      artifactId: artifact.id,
      readerId: null,
      detail: `本条信号 seq=${String(input.seq)} 一条 kind=${artifact.kind} 的落盘收据都没有，落点「${artifact.landing}」${why}`,
    });
  }
  return gaps;
}

/** 缺口表 → **一条** `Error`（一次带全，不只报第一条；与 `main.ts:assertAssembly` 同手法）。 */
export function assertConsumers(gaps: readonly ConsumerGap[], where: string): void {
  if (gaps.length === 0) return;
  const lines = gaps.map((gap) => {
    if (gap.kind === 'no-consumer') return `  · 产出无消费者：${gap.artifactId}——${gap.detail}`;
    if (gap.kind === 'dangling-read') return `  · 悬空读：读者「${gap.readerId ?? '?'}」→ 缺的产出「${gap.artifactId}」——${gap.detail}`;
    if (gap.kind === 'unknown-consumer') return `  · 读者对不上：「${gap.readerId ?? '?'}」／产出「${gap.artifactId}」——${gap.detail}`;
    if (gap.kind === 'unjustified-exemption') return `  · 豁免无依据：${gap.artifactId}——${gap.detail}`;
    return `  · 本轮该写没写：${gap.artifactId}——${gap.detail}`;
  });
  throw new Error(
    `[main] 产出→消费者登记不通过：${where} **停止**（缺 ${String(gaps.length)} 项，不是警告）\n${lines.join('\n')}`,
  );
}
