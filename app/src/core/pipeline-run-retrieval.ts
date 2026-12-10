/**
 * core/pipeline-run-retrieval.ts —— **记忆读侧**：段 9 的检索（先算，理论顺序「记忆在评价之前」）、W3 影子读取（回合首）、
 * 涌现材料、`arousalNow` 与读侧材料（〔H268〕默认不组）。只读，不写状态、不改台账。
 */

import { assembleMemoryMaterial } from './memory/inject.js';
import { retrieve } from './memory/library.js';
import { shadowRead } from './subconscious/shadow-read.js';
import { emergentMaterialOf } from './subconscious/emergent-material.js';
import { loadRetentionParams } from './numeric/retention-params.js';
import { productSalienceReading } from './salience-wire.js';
import type { SubconsciousWireDeps, PipelineDeps } from './pipeline-types-input.js';
import type { PipelineSnapshot } from './pipeline-types-result.js';
import { readSideMaterialOf } from './pipeline-readside.js';
import type { PipelineRunState } from './pipeline-run-state.js';

export function retrievalStep(S: PipelineRunState, deps: PipelineDeps, snap: PipelineSnapshot): void {
  // 段 9 的检索**先算**：理论顺序「记忆在评价之前」（`变量定义.md` L49）⇒ 评价材料要带「检索到的记忆」。
  // 检索只吃快照（库／时刻／配置／背景池），不依赖任何上游段产出 ⇒ 上移不改语义，段 9 复用同一份结果。
  S.rc = snap.recall; S.retr = snap.retrieval;
  // 段 9 的第 4 参：背景记忆检索池（`input` 绑定本轮句子；缺 ⇒ 不改检索语义）。
  const bg = snap.background === undefined ? undefined : { ...snap.background, input: snap.sentence };
  S.found = S.rc === undefined || S.retr === undefined ? undefined : { retrieval: retrieve(S.rc.library, S.rc.atEpochSeconds, S.retr, bg), library: S.rc.library, retr: S.retr, at: S.rc.atEpochSeconds };
  // 段 5 评价（v4・**七个数**）：〔H190〕七数优先由本机服务（`deps.appraisalDeltaLocal`）给，旧 `deps.appraisalDelta`
  // 是**预录回复**的兼容口（本件从不自己拼提示词、从不联网到云端）；解析失败只让**这一段**记 missing（点名原文），
  // 不冒泡吞掉其它段读数（不补 0、不猜数）；本地服务失败且无预录回复 ⇒ 整轮 reject（见上）。
  // **读侧总装（每轮一次）**：材料只在这里组一份 —— 「说话」（`PipelineResult.memoryMaterial`）吃这一份。
  // 第 4 参＝本轮**唤醒**（v4＝`max(九维)`，见上；取不到则退回 s3 现算的 `emo_arousal` 行，仍无 ⇒ 不给）。
  // s3 没算出「唤醒」这一行 ⇒ 不给（`undefined`），不按 0 顶、不拿别的维凑。
  const arousalNow = S.arousal10
    ?? (S.s3Now.status === 'missing'
      ? undefined
      : S.s3Now.rows.find((row) => row.id === 'emo_arousal' && row.status === 'computed')?.value ?? undefined);
  // ── **W3 读取侧接线（〔H90·rw〕移到 s3 之后）** ────────────────────────────────
  // 判据全在 `core/subconscious/shadow-read.ts`（点亮／扩散／窗口／交叉确认／可读度过滤都在 `recall.ts`）；
  // 这里只把**本轮这句话**当线索递过去。读取侧**只读**（不写状态、不改台账），唯一副作用是追加一行日志。
  // **次序**：`recall` 的 `arousal` 是必填的，而它只能由 s3 现算（`arousalNow`）——改前在 s3 之前调，
  // 产品链上根本没有唤醒度可给 ⇒ 整段不跑。现在：调用方显式给了 `arousal` 就用它，否则用 `arousalNow`；
  // **两者都没有 ⇒ 不调**，把原因记在 `shadowReadNotRun`（**不冒充「无涌现」**，也不拿别的维凑）。
  // 日志落点沿用 `logFile`（缺即抛：影子对照的产出只有日志，没落点＝静默）。
  const shadowWire = deps.subconscious?.shadowRead;
  
  
  
  if (shadowWire === undefined) {
    // 整格没给：与改前逐字相同（不做影子读取），也不是缺口 ⇒ 不记原因。
  } else if (shadowWire.arousal === undefined && arousalNow === undefined) {
    S.shadowNotRun = 'W3 影子读取未跑：deps.subconscious.shadowRead.arousal 未给，且本轮 s3 没算出 emo_arousal（唤醒度无来源 ⇒ 不调 recall，不冒充「无涌现」）';
  } else {
    const wire = deps.subconscious as SubconsciousWireDeps;
    if (wire.logFile === undefined) {
      throw new Error('[pipeline] W3 影子读取没有日志落点：deps.subconscious.logFile 未给（影子对照的产出只有日志，不静默）');
    }
    // 〔H139〕注入面：给了 `mErosion` 就用它（调用方显式优先，原行为）；没给 ⇒ **装配侧读好曲线参数交下去**，
    // 由 `shadowRead` 在体内体检＋拼注入面。数据件只在本层读（同 `growthParams: loadGrowthParams()`），子库层不自读。
    // 〔H99·F-07 → H139 订正〕「没走 m」的原因**改由读数派生**（下面一行）：写死的「未注入」会与体检不过的原因相反。
    S.shadowReading = shadowRead({
      stateFile: wire.stateFile, now: S.at, clue: snap.sentence,
      arousal: shadowWire.arousal ?? (arousalNow as number), logFile: wire.logFile,
      ...(shadowWire.mErosion === undefined
        // 〔H150·mw〕合并词的定档查口与档表**同一份读数**（`productSalienceReading()` 只取一次缓存）：
        // 档表查不到的意群再问「主体名词的档」（本体 `core/memory/compound-tier.ts:resolveCompoundTier`）。
        ? {
          retentionParams: loadRetentionParams(),
          salience: (deps.salienceReading ?? productSalienceReading()).salience,
          compoundTierOf: (deps.salienceReading ?? productSalienceReading()).compoundTierOf,
        }
        : { mErosion: shadowWire.mErosion }),
    });
    S.mErosionNotRun = S.shadowReading.mErosion.notRunReason ?? undefined;
  }
  // 涌现 ⇒ 一段材料（**只递字面**；空窗口 ⇒ 显式标记）。没跑读取 ⇒ `null` ⇒ 材料里不出现该段（不静默冒充）。
  S.emergentMaterial = emergentMaterialOf(S.shadowReading);
  // ── 〔H268〕**心云工具化：静默默认** ──────────────────────────────────────────────
  // 改前：每轮无条件 `readSideMaterialOf(...)`（装配三段材料），而说话侧根本不读（`core/reply.ts:56-58`）⇒ 白做。
  // 改后：**不装配**；`memoryMaterial` 恒 `null`，只有旧调用点显式写 `deps.assembleMemoryMaterial === true` 才组那一份。
  // 「要不要出声」只由两个出口决定（检索由上层问；冲击下面每轮算一次），与材料装配无关。
  S.memoryMaterial = deps.assembleMemoryMaterial === true
    ? readSideMaterialOf(snap.sentence, S.at, deps.readSide, arousalNow, S.emergentMaterial, deps.cognition)
    : null;
}
