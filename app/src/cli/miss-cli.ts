#!/usr/bin/env node
/**
 * cli/miss-cli.ts —— **只读呈现命令**：把 CLI/界面侧三条「只读面」印出来（写落点）。
 * 用法：`node app/dist/cli/miss-cli.js [--canvas <0|1|2|all>] [--out <f>]`；退出码 0 成功 · 2 用法错。
 * **零写入口**：本命令只读呈现，`available` 恒为空表、`writes` 恒 0；不发任何 POST／不起服务。
 */
import { writeFileSync } from 'node:fs';
import { argv, exit, stderr, stdout } from 'node:process';

import { CANVAS_NAMES, capabilityRows, poseCanvas, requestKinds } from './read-only-canvases.js';

const USAGE = '用法: miss-cli [--canvas <0|1|2|all>] [--out <f>]';
const flag = (name: string): string | undefined => {
  const index = argv.indexOf(`--${name}`);
  return index === -1 ? undefined : argv[index + 1];
};
try {
  if (argv.includes('--help')) {
    stdout.write(`${USAGE}\n`);
    exit(0);
  }
  const raw = flag('canvas') ?? 'all';
  const indexes = raw === 'all' ? CANVAS_NAMES.map((_, i) => i) : [Number(raw)];
  if (indexes.some((i) => !Number.isInteger(i))) {
    throw new Error(`--canvas 只能是 0/1/2/all，收到 ${raw}`);
  }
  const table = capabilityRows();
  const report = {
    note: 'CLI 侧只读呈现（U-06／B5／C3 第三类）；本命令可做的动作＝0、写入口＝0',
    canvases: indexes.map((i) => poseCanvas(i)),
    capabilityRows: table,
    requestKinds: requestKinds(),
    writes: [] as readonly string[],
  };
  const text = `${JSON.stringify(report, null, 2)}\n`;
  const out = flag('out');
  if (out === undefined) stdout.write(text);
  else writeFileSync(out, text, 'utf8');
  stdout.write(`[miss-cli] 面数=${String(report.canvases.length)}；动作数=0；写入口=0\n`);
  exit(0);
} catch (error) {
  stderr.write(`[miss-cli] ${error instanceof Error ? error.message : String(error)}\n`);
  exit(2);
}
