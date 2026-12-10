#!/usr/bin/env node
/**
 * 预览：从真实运行目录镜像出 TurnBase（不启服务、不写盘）。
 * 取料统一走 `adapters/prompt-layers-wire.ts`，不再维护第二套读取逻辑。
 *
 * 用法：
 *   node app/scripts/preview-prompt-layers.mjs [_tmp/rm-cut/app/runtime]
 */
import { buildPromptBlocksFromRuntime } from '../dist/adapters/prompt-layers-wire.js';
import { buildTurnBase } from '../dist/core/prompt/layers.js';

const root = process.argv[2] ?? '_tmp/rm-cut/app/runtime';
const result = buildPromptBlocksFromRuntime({ runtimeDir: root });
const base = buildTurnBase(result.blocks);

console.log(base.system);
console.log('\n===== 读数 =====');
console.log(JSON.stringify({
  chars: base.system.length,
  stableChars: base.stablePrefix.length,
  stableHash: base.stableHash,
  blocks: base.blocks.length,
  gaps: result.gaps,
}, null, 2));
