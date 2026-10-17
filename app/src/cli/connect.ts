#!/usr/bin/env node
/**
 * cli/connect.ts —— **接通场景运行器**(编译产出 → 状态 → 注入;可先做部分)
 *
 * 四件(spec-connect §4):
 * 1. **数据流接线**:三段逐段落档(来源／去向／读数／**真 sha256**);
 * 2. **断面组装贯通**:初始值／更新值如何进入注入断面;
 * 3. **读数与留档**:状态 diff ＋ 注入 diff;
 * 4. **负控制**:同输入两次运行**逐字节相同**(本 CLI 跑一次写一份留档;两次比较由 check-connect / 调用方做)。
 *
 * ★ **红线**:不合成数值、不填数值(一律 `value: null` ＋ 待前置);缺产出**显式报错**。
 *
 * 用法:`node app/dist/cli/connect.js --state <f> --produced <f> --out <record.json>`
 * 退出码:0 成功 · 2 用法错 · 4 输入错。
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { argv, exit, stderr, stdout } from 'node:process';

import { writeRecordFile } from '../adapters/record-file.js';
import {
  CONNECT_PENDING,
  composeStateFromProduction,
  diffProfiles,
  diffSections,
  injectionSection,
  sectionContinuity,
} from '../core/connect/index.js';
import type { ProducedParameterRef } from '../core/connect/index.js';
import type { ExpressionProfile } from '../types/expression.js';
import type { ConnectRecord, FlowStage } from '../types/connect.js';

const USAGE = '用法: connect --state <f> --updated <f> --produced <f> --out <record.json>';

class CliError extends Error {
  constructor(readonly code: number, message: string) {
    super(message);
  }
}

function required(name: string): string {
  const index = argv.indexOf(`--${name}`);
  const value = index === -1 ? undefined : argv[index + 1];
  if (value === undefined || value.startsWith('--')) {
    throw new CliError(2, `缺少必填参数 --${name}`);
  }
  return value;
}

const sha256 = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex');

try {
  if (argv.includes('--help')) {
    stdout.write(`${USAGE}\n`);
    exit(0);
  }
  const statePath = required('state');
  const updatedPath = required('updated');
  const producedPath = required('produced');
  const outPath = required('out');

  const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
  let initialState: { expression?: ExpressionProfile };
  let updatedState: { expression?: ExpressionProfile };
  let producedRaw: readonly ProducedParameterRef[];
  try {
    initialState = readJson(statePath) as { expression?: ExpressionProfile };
    updatedState = readJson(updatedPath) as { expression?: ExpressionProfile };
    producedRaw = readJson(producedPath) as readonly ProducedParameterRef[];
  } catch (error) {
    throw new CliError(4, `输入文件错:${error instanceof Error ? error.message : String(error)}`);
  }
  if (!Array.isArray(producedRaw)) {
    throw new CliError(4, '产出文件必须是数组(编译产出项)');
  }

  // ─── ① 数据流接线(逐段:来源 → 去向 → 读数 → 真 sha256) ───
  const produceToState = composeStateFromProduction(producedRaw);
  const stages: FlowStage[] = [
    {
      id: 'stage-1-archive-to-production',
      from: '档案(只读)',
      to: '编译产出(29 项数值 ＋ 文本产出)',
      reading: `产出项 ${String(producedRaw.length)} 条;数值项 ${String(producedRaw.filter((item) => item.value === null).length)} 条**留空待 Q-004**`,
      sha256: sha256(JSON.stringify(producedRaw)),
    },
    {
      id: 'stage-2-production-to-state',
      from: '编译产出',
      to: '状态(初始值)',
      reading: `落位 ${String(produceToState.length)} 条;全部 value=null(合成规则待批)`,
      sha256: sha256(JSON.stringify(produceToState)),
    },
    {
      id: 'stage-3-state-to-injection',
      from: '状态',
      to: '注入断面(表达六维)',
      reading: `断面行数=${String(injectionSection(initialState).split('\n').length)}`,
      sha256: sha256(injectionSection(initialState)),
    },
  ];

  // ─── ② 断面贯通 ＋ ③ 读数 ───
  const continuity = sectionContinuity(initialState, updatedState);
  const stateDiff = diffProfiles(
    initial_state_expression(initialState, statePath),
    initial_state_expression(updatedState, updatedPath),
  );
  const injectionDiff = diffSections(continuity.initial, continuity.updated);

  const record: ConnectRecord = {
    recordVersion: 1,
    structureNote:
      '**接通(可先做部分)**;数值合成规则＝`Q-004` 待批 ⇒ 本留档**不含任何合成数值**;' +
      '各段读数带**真 sha256**(R-015)',
    stages,
    produceToState,
    sectionContinuity: continuity,
    stateDiff,
    injectionDiff,
    pending: CONNECT_PENDING,
  };
  writeRecordFile(outPath, record);
  stdout.write(`[connect] 留档=${outPath}\n`);
  stdout.write(`[connect] 段落=${String(stages.length)};状态 diff=${String(stateDiff.length)} 行;注入 diff=${String(injectionDiff.length)} 行\n`);
  stdout.write(`[connect] 待前置=${CONNECT_PENDING.map((item) => item.id).join(',')}\n`);
  exit(0);
} catch (error) {
  if (error instanceof CliError) {
    stderr.write(`[connect] ${error.message}\n`);
    exit(error.code);
  }
  stderr.write(`[connect] 未预期错误:${error instanceof Error ? error.message : String(error)}\n`);
  exit(1);
}

/** 取状态里的 expression(缺 ⇒ **显式报错**,不用默认值)。 */
function initial_state_expression(state: { expression?: ExpressionProfile }, path: string): ExpressionProfile {
  if (state.expression === undefined) {
    throw new CliError(4, `状态文件缺 expression 断面:${path}(不用默认值)`);
  }
  return state.expression;
}
