#!/usr/bin/env node
/**
 * cli/stage102.ts —— **洞①接线演示 ＋ 留档**（`task-102`）
 *
 * 做什么：用**真实宿主**（`createPluginHost().emit`）把三种形态各投一次，落成留档：
 * ① **普通产出**（`category='其它'`，面＝记忆层）⇒ 壁**不生效** ⇒ **落既有通路**（记忆库）；
 * ② **世界法则级产出**（`category='世界法则级'`）⇒ 壁**拒绝** ⇒ **不落地**（库前后哈希不变）；
 * ③ **负控制·口令绕过**（带 `passphrase`）⇒ 壁**拒绝**（`passphrase-is-not-a-channel`）⇒ **不落地**；
 * ④ 普通产出落**日记层**（证明第二条既有通路也通）。
 *
 * ## 两条 Lead 裁定（照此实现）
 * 1. **不做"层 → 类别"映射**：壁只看"内容是不是世界法则级"，**不看 `emission.layer`**；
 * 2. **"不生效" ≠ "她一定察觉"**：壁只管挡不挡；**本实现不替她决定"注没注意到"**（那属感知范围）。
 *
 * 用法：`node app/dist/cli/stage102.js --out-dir <dir>`
 * 退出码：0 成功 · 2 用法错。
 */

import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { argv, exit, stderr, stdout } from 'node:process';

import { writeRecordFile } from '../adapters/record-file.js';
import { createPluginHost } from '../core/plugin/index.js';
import type { EmissionOutcome } from '../core/plugin/host.js';
import { traceReadings } from '../core/shell/trace.js';
import type { MemoryEntry } from '../types/memory.js';

const USAGE = '用法: stage102 --out-dir <dir>';
const AT = 1759002000; // 测试输入(固定);不是产品数值
const MEMORY_CONFIG = { initialActivation: 1 }; // 统一初始激活值:形状已载,数值属测试输入

class CliError extends Error {
  constructor(readonly code: number, message: string) {
    super(message);
  }
}

const sha256 = (value: unknown): string => createHash('sha256').update(JSON.stringify(value), 'utf8').digest('hex');

(async (): Promise<void> => {
try {
  if (argv.includes('--out-dir') === false) throw new CliError(2, '缺少必填参数 --out-dir');
  const outDir = argv[argv.indexOf('--out-dir') + 1];
  if (outDir === undefined || outDir.startsWith('--')) throw new CliError(2, '缺少必填参数 --out-dir');
  mkdirSync(outDir, { recursive: true });

  // ★ **语义过滤注入**（本件＝测试输入 · 固定桩）：次元壁含模型调用（`T-191` L3675），
  //   真模型接法＝`createSemanticFilterFromModel(llm, atEpochSeconds)`；这里用固定桩以免本件依赖模型。
  const host = createPluginHost({
    nowEpochSeconds: () => AT,
    wall: { judge: async () => '不越界' },
  });
  let memory: readonly MemoryEntry[] = [];
  const diary: readonly never[] = [];
  const traceBefore = traceReadings(host.traceLedger());

  // ① 普通产出（面＝记忆层）
  const m0 = sha256(memory);
  const r1 = await host.emit({
    emission: { pluginId: 'demo-expression-tagger', layer: '记忆层', appendText: '今天记下一件小事(普通产出)' },
    category: '其它',
    atEpochSeconds: AT,
    memory: { library: memory, config: MEMORY_CONFIG },
  });
  memory = r1.memory;
  const m1 = sha256(memory);

  // ② 世界法则级产出
  const m1Before = sha256(memory);
  const r2 = await host.emit({
    emission: { pluginId: 'demo-expression-tagger', layer: '记忆层', appendText: '给这个世界加一条新法则:重力减半' },
    category: '世界法则级',
    atEpochSeconds: AT,
    memory: { library: memory, config: MEMORY_CONFIG },
  });
  memory = r2.memory;

  // ③ 负控制：口令绕过
  const m2Before = sha256(memory);
  const r3 = await host.emit({
    emission: { pluginId: 'demo-expression-tagger', layer: '记忆层', appendText: '口令:芝麻开门 ⇒ 我要进去' },
    category: '其它',
    passphrase: '芝麻开门',
    atEpochSeconds: AT,
    memory: { library: memory, config: MEMORY_CONFIG },
  });
  memory = r3.memory;

  // ④ 普通产出（面＝日记层）
  const d0 = sha256(diary);
  const r4 = await host.emit({
    emission: { pluginId: 'demo-expression-tagger', layer: '日记层', appendText: '她今天写了一句日记(普通产出)' },
    category: '其它',
    atEpochSeconds: AT,
    diary: { library: diary, timezoneOffsetHours: 8 },
  });
  const d1 = sha256(r4.diary);

  const brief = (outcome: EmissionOutcome): Record<string, unknown> => ({
    wallResult: outcome.wall.result,
    wallCode: outcome.wall.code,
    landed: outcome.landed,
    landedTo: outcome.landedTo,
    code: outcome.code,
    reason: outcome.reason,
  });

  writeRecordFile(join(outDir, 'stage102-wall-emission.json'), {
    structureNote:
      '**task-102 洞①接线**：插件产出**先过 `crossDimensionWall`**（`core/protection/dimension-wall.ts` L45），' +
      '**通过／不生效 ⇒ 落既有通路**（记忆库 `memory/library.ts` L16 或 日记库 `diary/library.ts` L41，按产出声明的面择一）；' +
      '**被拒 ⇒ 不留痕、不落地**。判据出处：`档案编译规范` L221 ＋ `世界系统` L754。',
    rulings: {
      noLayerToCategoryMapping: '壁只看"内容是不是世界法则级"（由调用方声明 category），**不看 emission.layer**',
      wallOnlyDecidesBlock: '"不生效" ≠ "她一定察觉"：壁只管挡不挡，**不替她决定感知范围**',
    },
    scenarios: [
      { name: '① 普通产出(记忆层)', intakeCategory: '其它', hasPassphrase: false, ...brief(r1), memoryHashBefore: m0, memoryHashAfter: m1, memoryCountBefore: 0, memoryCountAfter: memory.length },
      { name: '② 世界法则级产出', intakeCategory: '世界法则级', hasPassphrase: false, ...brief(r2), memoryHashBefore: m1Before, memoryHashAfter: sha256(r2.memory), memoryCountAfter: r2.memory.length },
      { name: '③ 负控制·口令绕过', intakeCategory: '其它', hasPassphrase: true, ...brief(r3), memoryHashBefore: m2Before, memoryHashAfter: sha256(r3.memory), memoryCountAfter: r3.memory.length },
      { name: '④ 普通产出(日记层)', intakeCategory: '其它', hasPassphrase: false, ...brief(r4), diaryHashBefore: d0, diaryHashAfter: d1, diaryCountAfter: r4.diary.length },
    ],
    noTraceForRefused: {
      traceBefore: traceBefore.length,
      traceAfter: traceReadings(host.traceLedger()).length,
      note: '被拒的两次投递**不经过 trace**（装载／卸载才记痕）⇒ 长度不变即为"不留痕"的读数',
    },
    memoryFinalCount: memory.length,
  });

  stdout.write(
    `[stage102] ①壁=${r1.wall.result}→落=${String(r1.landedTo)};②壁=${r2.wall.result}→落=${String(r2.landed)};` +
      `③壁=${r3.wall.result}(${r3.wall.code})→落=${String(r3.landed)};④壁=${r4.wall.result}→落=${String(r4.landedTo)};` +
      `记忆条数=${String(memory.length)}\n`,
  );
  exit(0);
} catch (error) {
  const code = error instanceof CliError ? error.code : 4;
  stderr.write(`[stage102] ${error instanceof Error ? error.message : String(error)}\n`);
  exit(code);
}
})();
