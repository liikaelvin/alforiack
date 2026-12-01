#!/usr/bin/env node
/**
 * cli/model-turn.ts —— **统一模型路的一轮**：`--model cloud|local`（**缺省＝local**）
 * 同一端口／同一调法（`adapters/model-route.ts` → `ports/llm.ts`）；**启动探活**（本地 `/health`、云端 `/v1/models`），
 * 不通／缺凭证 ⇒ 退出 4，**绝不退回桩**；`--model stub` ⇒ 退出 2；时间由 `--now`／`--deadline` 注入（不读真实钟）。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { argv, env, exit, stderr, stdout } from 'node:process';

import { createHostHttpGet, createHostHttpPost } from '../adapters/http-post.js';
import { readStateFile } from '../adapters/file-inputs.js';
import { createModelRoute, probeModelRoute, resolveModelKind } from '../adapters/model-route.js';
import type { ModelKind, ModelRouteConfig } from '../adapters/model-route.js';
import { DEFAULT_CONSTRAINT } from '../core/injection.js';
import { runTurn } from '../core/turn.js';

const USAGE =
  '用法: model-turn：--now <此刻(秒)> --deadline <绝对截止时刻(秒)> --turn "<一句>" [--model cloud|local] [--out-dir app/data] [--endpoint <url>] [--port 8085]（缺省＝local；桩模型已禁用）';
const API_CREDENTIAL_ENV_DEFAULT = 'DSH_API_MODEL_KEY';
const LOCAL_PORT_DEFAULT = 8085; // 与本仓既有 CLI 同一字面量；端点仍可由 --endpoint 覆盖
const LOCAL_MODEL_FALLBACK = 'Qwen2.5-7B-Instruct-Q5_K_M'; // 与本仓既有 CLI 同一字面量

class CliError extends Error {
  constructor(readonly code: number, message: string) { super(message); }
}

const flag = (name: string): string | undefined => {
  const index = argv.indexOf(`--${name}`);
  return index === -1 ? undefined : argv[index + 1];
};
/** 正的绝对时刻（秒）；缺或非法 ⇒ 用法错（**不发明默认值**）。 */
function requiredEpoch(raw: string | undefined, name: string): number {
  const seconds = Number(raw);
  if (raw === undefined || !Number.isFinite(seconds) || seconds <= 0) throw new CliError(2, `缺少或非法 --${name}：必须是正的绝对时刻(秒)`);
  return seconds;
}
/** `--model` 取值面：缺省＝local；`cloud|local` 直通；桩／其他 ⇒ **用法错退出 2**（不静默回退）。 */
function resolveKind(raw: string | undefined): ModelKind {
  try {
    return resolveModelKind(raw);
  } catch (error) {
    throw new CliError(2, error instanceof Error ? error.message : String(error));
  }
}
/** `--model cloud`：**只从环境变量读，不给兜底字面量**（缺 ⇒ 探活前点名报错）。 */
function cloudConfig(): { url: string; model: string; credentialEnvName: string } {
  const keyName = env['DSH_API_MODEL_KEY_ENV'];
  const credentialEnvName = keyName === undefined || keyName === '' ? API_CREDENTIAL_ENV_DEFAULT : keyName;
  return { url: env['DSH_API_MODEL_URL'] ?? '', model: env['DSH_API_MODEL_NAME'] ?? '', credentialEnvName };
}

try {
  if (argv.includes('--help')) {
    stdout.write(`${USAGE}\n`);
    exit(0);
  }
  const sentence = flag('turn') ?? '';
  if (sentence === '') throw new CliError(2, '缺少必填参数 --turn');
  const nowSeconds = requiredEpoch(flag('now'), 'now');
  const deadlineSeconds = requiredEpoch(flag('deadline'), 'deadline');
  const kind = resolveKind(flag('model'));
  const outDir = flag('out-dir') ?? 'app/data';
  const port = Number(flag('port') ?? LOCAL_PORT_DEFAULT);
  const cloud = kind === 'cloud' ? cloudConfig() : undefined;
  const url = cloud?.url ?? flag('endpoint') ?? `http://127.0.0.1:${String(port)}/v1/chat/completions`;
  const model = cloud?.model ?? LOCAL_MODEL_FALLBACK;
  const config: ModelRouteConfig = {
    url,
    model,
    ...(cloud === undefined ? {} : { credentialEnvName: cloud.credentialEnvName }),
    httpPost: createHostHttpPost(), httpGet: createHostHttpGet(),
    nowMilliseconds: () => nowSeconds * 1000, readEnv: (name: string) => env[name], // 宿主注入的时钟（由 --now 换算）
  };
  mkdirSync(outDir, { recursive: true });
  // ★ **启动探活**（建路之前）：不可达／缺凭证 ⇒ 可见失败（**不退回桩**）。
  try {
    await probeModelRoute(kind, config);
  } catch (error) {
    throw new CliError(4, `启动探活失败：${error instanceof Error ? error.message : String(error)}`);
  }
  const llm = createModelRoute(kind, config);
  const clock = { now: () => ({ __kind: 'timestamp' as const, epochSeconds: nowSeconds }) };
  const archive = JSON.parse(readFileSync(join(outDir, 'archive.sample.json'), 'utf8')) as { blocks: Record<string, unknown> };
  const state = readStateFile('app/selfcheck/fixtures/state-a.json');
  const deadline = { __kind: 'timestamp' as const, epochSeconds: deadlineSeconds };
  const result = await runTurn({ llm, clock }, { archive: archive as never, state: state as never, sentence, constraint: DEFAULT_CONSTRAINT, deadline });
  const stamp = new Date(nowSeconds * 1000).toISOString().replace(/[:.]/gu, '-');
  const recordPath = join(outDir, `model-turn-${kind}-${stamp}.json`);
  const record = { structureNote: '**统一模型路**：同一 `Llm` 端口；启动探活；不退回桩。', modelKind: kind,
    endpoint: url, model, isStub: false, at: nowSeconds, timestamp: stamp, prompt: { constraint: DEFAULT_CONSTRAINT, sentence },
    rawResponse: result.response };
  writeFileSync(recordPath, JSON.stringify(record, null, 2), 'utf8');
  stdout.write(`[model-turn] 路=${kind};应答长度=${String(result.response.length)};留档=${recordPath}\n`);
  exit(0);
} catch (error) {
  const code = error instanceof CliError ? error.code : 4;
  stderr.write(`[model-turn] ${error instanceof Error ? error.message : String(error)}\n`);
  exit(code);
}
