#!/usr/bin/env node
/**
 * cli/stage97.ts —— **收尾 + 闭环①**(`D3` 留档字段 ／ `Q-004＝A` 换算规则落地)
 *
 * - **① `D3` 状态进留档**(不只 stdout):「阶段 7 ＝ 暂缓·保留可选」写进 `poststage-d3-status.json`;
 * - **② `Q-004＝A`**:按 `values-proposal-g012 §3 第 6 条`实现 `offset = 符号 × k × strength × confidence`
 *   (`k ＝ 量程上限 / 2`),逐例给**输入／输出／值域来源／批准来源**,并给**性质读数**(符号、单调、乘子、钳制)。
 *
 * 用法:`node app/dist/cli/stage97.js --out-dir <dir> [--values <values-g012-approved.json>]`
 * 退出码:0 成功 · 2 用法错 · 4 输入错。
 */

import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { argv, exit, stderr, stdout } from 'node:process';

import { writeRecordFile } from '../adapters/record-file.js';
import { Q004_RULE_SOURCE, clampToRange, kFor, offsetOf } from '../core/connect/offset.js';
import type { EvidenceDirection, RangeAuthority } from '../core/connect/offset.js';

const USAGE = '用法: stage97 --out-dir <dir> [--values <values-g012-approved.json>]';

class CliError extends Error {
  constructor(readonly code: number, message: string) {
    super(message);
  }
}

try {
  if (argv.includes('--help')) {
    stdout.write(`${USAGE}\n`);
    exit(0);
  }
  const outIndex = argv.indexOf('--out-dir');
  const outDir = outIndex === -1 ? undefined : argv[outIndex + 1];
  if (outDir === undefined || outDir.startsWith('--')) {
    throw new CliError(2, '缺少必填参数 --out-dir');
  }
  const valuesIndex = argv.indexOf('--values');
  const valuesArg = valuesIndex === -1 ? undefined : argv[valuesIndex + 1];
  const valuesPath = valuesArg === undefined || valuesArg.startsWith('--') ? 'app/data/values-g012-approved.json' : valuesArg;
  mkdirSync(outDir, { recursive: true });

  // ─── ① D3 状态进留档(不只 stdout) ───
  writeRecordFile(join(outDir, 'poststage-d3-status.json'), {
    recordVersion: 1,
    item: 'D3(阶段 7 / DSH 适配器)',
    status: '暂缓 · 保留可选',
    reason: 'DSH 适配在文档里标为**可选**;产品最终不一定要跑在 DSH 里 ⇒ 暂缓,保留可选(spec-stage8 §1 / 本次收尾口径)',
    notDoing: ['不接 DSH', '不改宿主形态'],
    recordedAt: 'task-97(收尾)',
    note: '本条**必须有持久落点**(不只一次 stdout)⇒ 写入本留档,供事后复核',
  });

  // ─── ② Q-004＝A 换算规则 ───
  const valuesText = readFileSync(valuesPath, 'utf8');
  const values = JSON.parse(valuesText) as {
    tierMeaning: string;
    approvals: readonly { id: string; decision: string; source: string }[];
    rule: { formula: string; kDerivation: string; source: string; approvedBy: string };
    ranges: readonly (RangeAuthority & { readonly tier: string })[];
    rules?: readonly {
      readonly parameterId: string;
      readonly kind: string;
      readonly value: null;
      readonly tier: null;
      readonly tierApplicable: boolean;
      readonly ruleSource: string;
      readonly teamConstructed?: { readonly basis?: string; readonly priorClaimRetracted?: string; readonly definedBy?: string };
    }[];
    _counts?: { readonly initialParamCount: number; readonly numberedParamCount: number; readonly note: string };
  };
  if (!Array.isArray(values.ranges) || values.ranges.length === 0) {
    throw new CliError(4, 'R9:values.ranges 必须非空');
  }
  const approval = values.approvals.find((item) => item.id === 'Q-004');
  if (approval === undefined || approval.decision !== 'A') {
    throw new CliError(4, 'R9:数据文件里没有「Q-004＝A」的批准记录 ⇒ 拒绝落地(不得自定规则)');
  }

  const cases: readonly { readonly label: string; readonly direction: EvidenceDirection; readonly strength: number; readonly confidence: number }[] = [
    { label: '方向 +1／强度 1.0／置信 1.0', direction: 1, strength: 1, confidence: 1 },
    { label: '方向 −1／强度 1.0／置信 1.0', direction: -1, strength: 1, confidence: 1 },
    { label: '方向 +1／强度 0.5／置信 1.0(单调对照)', direction: 1, strength: 0.5, confidence: 1 },
    { label: '方向 +1／强度 1.0／置信 0.5(乘子对照)', direction: 1, strength: 1, confidence: 0.5 },
    { label: '方向 +1／强度 1.0／置信 0(下界)', direction: 1, strength: 1, confidence: 0 },
    { label: '方向 0／强度 1.0／置信 1.0(无方向)', direction: 0, strength: 1, confidence: 1 },
  ];
  const range = values.ranges[0];
  const results = cases.map((item) => ({ ...item, k: kFor(range), offset: offsetOf(item, range) }));

  const monotone = Math.abs(results[1].offset) <= Math.abs(results[0].offset) && Math.abs(results[2].offset) <= Math.abs(results[0].offset);
  const signFollowsDirection = results[0].offset > 0 && results[1].offset < 0 && results[5].offset === 0;
  const confidenceIsMultiplier = results[3].offset === results[0].offset / 2 && results[4].offset === 0;
  const clamped = clampToRange(range.rangeUpper * 2, range) === range.rangeUpper;

  writeRecordFile(join(outDir, 'stage97-q004.json'), {
    recordVersion: 1,
    approvals: values.approvals,
    rule: values.rule,
    ruleSource: Q004_RULE_SOURCE,
    tierMeaning: values.tierMeaning,
    rangeAuthority: values.ranges,
    rules: values.rules ?? [],
    counts: values._counts,
    kTrace: {
      derivation: 'rangeUpper / 2',
      approvedBy: approval.id + '=' + approval.decision,
      approvalSource: approval.source,
      valueUsed: kFor(range),
    },
    cases: results,
    properties: {
      signFollowsDirection,
      magnitudeMonotoneInStrength: monotone,
      confidenceAsMultiplier: confidenceIsMultiplier,
      clampedToRange: clamped,
    },
    note: '**逐项带来源**:规则(§3 第 6 条)／批准(Q-004＝A)／值域(变量列表 值域列,逐项给 tier)；**无其它自定常数**',
  });

  stdout.write(`[stage97] 留档 2 份 ⇒ ${outDir}\n`);
  stdout.write(`[stage97] D3 状态=暂缓 · 保留可选(已进留档)\n`);
  stdout.write(`[stage97] Q-004: k=${String(kFor(range))}(=量程上限/2, 批准 ${approval.decision});性质 符号=${String(signFollowsDirection)} 单调=${String(monotone)} 乘子=${String(confidenceIsMultiplier)} 钳制=${String(clamped)}\n`);
  exit(0);
} catch (error) {
  if (error instanceof CliError) {
    stderr.write(`[stage97] ${error.message}\n`);
    exit(error.code);
  }
  stderr.write(`[stage97] 未预期错误:${error instanceof Error ? error.message : String(error)}\n`);
  exit(1);
}
