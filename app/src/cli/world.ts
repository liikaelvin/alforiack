/**
 * cli/world.ts —— **世界推进 CLI**(适配层;阶段 4)
 *
 * 一次调用 ＝ **一次世界推进**:读**最小默认锚点(测试输入)** ＋ **窗口夹具(测试输入)**,
 * 跑完观测窗口,写出**留档**(逐字节可比较)。
 *
 * ★ **零 token 的运行时证据**:本进程持有一个**模型探针**(实现 `Llm` 的计数壳),
 *   但它**不交给世界** —— 世界 API 不接受任何模型端口;
 *   跑完后把 `probe.count`(预期 0)**写进留档**(spec §2.1:计数必须可见)。
 *   ⚠️ 该计数的证明力**限于**「世界侧没有接线」,与静态扫描共同成立(报告如实写明)。
 *
 * 退出码:0 成功 · 2 用法错 · 4 输入错。
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { argv, exit, stderr, stdout } from 'node:process';

import { writeRecordFile } from '../adapters/record-file.js';
import { advanceEventChain } from '../core/event/anchor.js';
import { runWorld } from '../core/world/world.js';
import type { WeatherWeight } from '../core/world/world.js';
import type { WorldAnchor } from '../types/world.js';

const USAGE = `世界推进(阶段 4;纯代码 · 零模型调用)

用法:
  node app/dist/cli/world.js --anchor <锚点.json> --fixture <窗口夹具.json> [--record <留档.json>]

说明:
  --anchor   最小默认锚点(**团队构造物 · 测试输入**;只用其 seed)
  --fixture  事件窗口夹具(**测试输入 · 非产品数值**:eventEpochSeconds / 权重 / 初始锚点时刻)
  --record   写出世界留档(逐字节可比较;两次独立进程应完全相同)

退出码:0 成功 · 2 用法错 · 4 输入错。`;

class CliError extends Error {
  readonly exitCode: number;
  constructor(exitCode: number, message: string) {
    super(message);
    this.exitCode = exitCode;
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function parseOptions(args: readonly string[]): Record<string, string | true> {
  const out: Record<string, string | true> = {};
  for (let i = 0; i < args.length; i += 1) {
    const token = args[i];
    if (!token.startsWith('--')) throw new CliError(2, `无法识别的参数:${token}`);
    const key = token.slice(2);
    const next = args[i + 1];
    if (next === undefined || next.startsWith('--')) {
      out[key] = true;
    } else {
      out[key] = next;
      i += 1;
    }
  }
  return out;
}

function needPath(raw: Record<string, string | true>, key: string): string {
  const value = raw[key];
  if (typeof value !== 'string') throw new CliError(2, `缺少参数 --${key}(见 --help)`);
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
  } catch (error) {
    throw new CliError(4, `读不到/解析不了 ${path}(${describe(error)})`);
  }
}

/**
 * 读**事件到达的真实时刻序列**（原为 `windowTicks` 的「多少个 tick」；2026-10-15 所有者裁定删 tick）。
 * R9:空序列即停(不自行造一个时刻);元素必须是有限数。
 */
function readEventTimes(source: Record<string, unknown>, path: string): readonly number[] {
  const raw = source['eventEpochSeconds'];
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new CliError(4, `${path}:eventEpochSeconds 必须是非空数组(R9:事件为空即停,不自行造时刻)`);
  }
  return raw.map((entry, index) => {
    if (typeof entry !== 'number' || !Number.isFinite(entry)) {
      throw new CliError(4, `${path}:eventEpochSeconds[${index}] 必须是有限数(真实 epoch 秒)`);
    }
    return entry;
  });
}

function readWeights(source: Record<string, unknown>, key: string, path: string): readonly WeatherWeight[] {
  const raw = source[key];
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new CliError(4, `${path}:${key} 必须是非空数组(R9:权重为空即停)`);
  }
  return raw.map((entry, index) => {
    if (!isRecord(entry) || typeof entry['name'] !== 'string' || typeof entry['weight'] !== 'number') {
      throw new CliError(4, `${path}:${key}[${index}] 必须是 {name, weight}`);
    }
    return { name: entry['name'], weight: entry['weight'] };
  });
}

function main(args: readonly string[]): number {
  const raw = parseOptions(args);
  if (raw['help'] === true || args.length === 0) {
    stdout.write(`${USAGE}\n`);
    return 0;
  }
  const anchorPath = needPath(raw, 'anchor');
  const fixturePath = needPath(raw, 'fixture');
  const anchorText = (() => {
    try {
      return readFileSync(anchorPath, 'utf8');
    } catch (error) {
      throw new CliError(4, `读不到锚点 ${anchorPath}(${describe(error)})`);
    }
  })();
  const anchorRaw = readJson(anchorPath);
  const fixtureRaw = readJson(fixturePath);
  if (!isRecord(anchorRaw) || !isRecord(fixtureRaw)) {
    throw new CliError(4, '锚点与夹具都必须是 JSON 对象');
  }
  const anchorNode = anchorRaw['anchor'];
  if (!isRecord(anchorNode) || typeof anchorNode['seed'] !== 'string') {
    throw new CliError(4, '锚点必须形如 {"anchor": {"seed": string, ...}}');
  }
  const anchor: WorldAnchor = {
    seed: anchorNode['seed'],
    opaque: isRecord(anchorNode['opaque']) ? anchorNode['opaque'] : {},
  };
  // **原为 tick、现为事件驱动（2026-10-15 所有者裁定）**:窗口不再按「多少个 tick」给,
  // 而是由**事件到达的真实时刻序列**声明;锚点链在这里（**宿主侧**）推,
  // 「Δt 只能由两时刻相减得出」这条约束仍只有一条路（`core/event/anchor.ts` → `DeltaT.between`）。
  const eventEpochSeconds = readEventTimes(fixtureRaw, fixturePath);
  const initialEpochSeconds = fixtureRaw['initialEpochSeconds'];
  if (typeof initialEpochSeconds !== 'number') {
    throw new CliError(4, 'fixture.initialEpochSeconds 必须是数(初始锚点时刻)');
  }
  const events = advanceEventChain(initialEpochSeconds, eventEpochSeconds);

  // ★ 模型探针:**不交给世界**(世界 API 不接受模型端口)⇒ 计数恒 0;写进留档使其"可见"。
  const probe = { count: 0, complete: async (): Promise<string> => { probe.count += 1; return ''; } };

  const record = runWorld({
    anchor,
    events,
    weatherWeights: readWeights(fixtureRaw, 'weatherWeights', fixturePath),
    eventWeights: readWeights(fixtureRaw, 'eventWeights', fixturePath),
    anchorSha256: createHash('sha256').update(anchorText, 'utf8').digest('hex'),
    modelCallCount: probe.count,
  });

  stdout.write(
    `[world] 事件=${String(record.eventCount)} · 窗口总 Δt=${String(record.elapsedWindowSeconds)}s · 末个事件 Δt=${String(events[events.length - 1].elapsedSeconds)}s · 天气取值=${record.weatherValueSet.join('/')} · 模型调用计数=${record.modelCallCount}\n`,
  );
  stdout.write(`[world] ${record.windowDeclaration}\n`);
  if (typeof raw['record'] === 'string') {
    writeRecordFile(raw['record'], record);
  }
  return 0;
}

try {
  exit(main(argv.slice(2)));
} catch (error) {
  if (error instanceof CliError) {
    stderr.write(`[cli] ${error.message}\n`);
    exit(error.exitCode);
  }
  stderr.write(`[cli] 未预期错误:${describe(error)}\n`);
  exit(1);
}
