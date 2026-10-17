#!/usr/bin/env node
/**
 * cli/stage133.ts —— **逐层档位（洞③）演示 ＋ 留档**（`task-133`）
 *
 * 做什么：对**五层**各投两次——
 * ① **档位内请求**（该层允许的种类）⇒ 应被**接受**（过壁后落既有通路或"该面无通路"）；
 * ② **超档位请求**（借另一层的种类）⇒ 应被**拒**且**拒绝可见**（`code = not-your-layer`，语义＝"这不归插件管"）。
 *
 * **不改既有语义**：`requestKind` 是**追加的可选字段**（不传 ⇒ 老路径照走）。
 *
 * 用法：`node app/dist/cli/stage133.js --out-dir <dir>`
 * 退出码：0 成功 · 2 用法错。
 */

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { argv, exit, stderr, stdout } from 'node:process';

import { writeRecordFile } from '../adapters/record-file.js';
import { WRITE_ACTIONS } from '../adapters/ui-api.js';
import { createPluginHost } from '../core/plugin/index.js';
import { LAYER_CAPABILITIES, LAYER_REQUEST_KINDS } from '../core/plugin/layer-capabilities.js';
import type { PluginLayer } from '../core/plugin/api-surface.js';

const USAGE = '用法: stage133 --out-dir <dir>';
const AT = 1759007000; // 测试输入（固定）
const LAYERS: readonly PluginLayer[] = ['表达层', '记忆层', '日记层', '世界层', '感知层'];

class CliError extends Error {
  constructor(readonly code: number, message: string) {
    super(message);
  }
}

const count = (value: string, kind: string): string => value;
void count;

(async (): Promise<void> => {
try {
  if (argv.includes('--help')) {
    stdout.write(`${USAGE}\n`);
    exit(0);
  }
  const outIndex = argv.indexOf('--out-dir');
  const outDir = outIndex === -1 ? undefined : argv[outIndex + 1];
  if (outDir === undefined || outDir.startsWith('--')) throw new CliError(2, '缺少必填参数 --out-dir');
  mkdirSync(outDir, { recursive: true });

  // ★ **语义过滤注入**（测试输入 · 固定桩）：次元壁含模型调用（`T-191` L3675）⇒ 不接线则壁恒拒，
  //   本件测的是**层档位**，故注入固定桩使壁这一支不干扰读数。
  const host = createPluginHost({ nowEpochSeconds: () => AT, wall: { judge: async () => '不越界' } });
  const table = LAYER_CAPABILITIES as Readonly<Record<string, readonly string[]>>;
  const intakes: Record<string, unknown>[] = [];

  for (const layer of LAYERS) {
    const allowed = table[layer] ?? [];
    const inTier = allowed[0] ?? '呈报';
    // 借一个**别的层**的种类当"超档位"样本（保证它不在本层档位里）
    const overTier = LAYER_REQUEST_KINDS.find((kind) => !allowed.includes(kind)) ?? '呈报';
    const mk = (kind: string) => ({
      emission: { pluginId: 'demo-layer-plugin', layer, appendText: `[${layer}] 请求「${kind}」` },
      category: '其它' as const,
      requestKind: kind,
      atEpochSeconds: AT,
      ...(layer === '记忆层' ? { memory: { library: [], config: { initialActivation: 1 } } } : {}),
      ...(layer === '日记层' ? { diary: { library: [], timezoneOffsetHours: 8 } } : {}),
    });
    const accepted = await host.emit(mk(inTier));
    const refused = await host.emit(mk(overTier));
    intakes.push({
      layer,
      tier: allowed,
      inTier: { requestKind: inTier, accepted: accepted.landed || accepted.code === 'no-existing-passage-for-layer', code: accepted.code, capability: accepted.capability ?? null },
      overTier: { requestKind: overTier, landed: refused.landed, code: refused.code, reason: refused.reason, capability: refused.capability ?? null },
    });
  }

  const refusals = intakes.map((item) => ({
    layer: String(item['layer']),
    requestKind: String((item['overTier'] as { requestKind?: unknown }).requestKind ?? ''),
    landed: (item['overTier'] as { landed?: unknown }).landed === true,
    code: (item['overTier'] as { code?: unknown }).code ?? null,
    visibleReason: String((item['overTier'] as { reason?: unknown }).reason ?? ''),
  }));

  writeRecordFile(join(outDir, 'stage133-layer-capabilities.json'), {
    structureNote:
      '**task-133 洞③：逐层能力档位落代码**（依据 `team/spec-plugin-permissions.md` §7.1 第 74–78 行：层语义＝有据／档位＝团队构造）。' +
      '**拒绝语义＝「这不归插件管」**，与次元壁的「这不能在这里发生」**分开**（同件 §7.3 第 93 行）。',
    layerCount: LAYERS.length,
    requestKinds: LAYER_REQUEST_KINDS,
    capabilityTable: table,
    intakes,
    refusals,
    refusalCode: 'not-your-layer',
    /** ② 的读数：**服务端写入口仍恰 5 条**（本单**不新增**写入口）。 */
    serverWrites: WRITE_ACTIONS,
    boundary: '`requestKind` 是**追加的可选字段**；不传 ⇒ 老路径照走（未改既有语义）。',
  });

  stdout.write(
    `[stage133] 层=${String(LAYERS.length)};档位内接受=${String(intakes.filter((item) => (item['inTier'] as { accepted?: unknown }).accepted === true).length)}/${String(LAYERS.length)};` +
      `超档位可见拒绝=${String(refusals.filter((item) => item.code === 'not-your-layer' && item.landed === false).length)}/${String(LAYERS.length)};写入口=${String(WRITE_ACTIONS.length)}\n`,
  );
  exit(0);
} catch (error) {
  const code = error instanceof CliError ? error.code : 4;
  stderr.write(`[stage133] ${error instanceof Error ? error.message : String(error)}\n`);
  exit(code);
}
})();
