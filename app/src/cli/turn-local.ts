#!/usr/bin/env node
/**
 * cli/turn-local.ts —— **对话一轮：默认走真模型（懒代理 `http://127.0.0.1:8089`）**（`task-163`／C3／F1）
 *
 * ## `F1` 清桩（R-031：改前 → 改后）
 * - **改前**：不带 `--model` 或 `--model stub` ⇒ 桩工厂（`adapters/` 下的桩定义件；默认桩，C3「默认行为不变」）；
 *   `--model local` 才走本机端点。桩**是产品入口的默认路径**。
 * - **改后**：不带 `--model` ⇒ **真模型**（`cli/product-model.ts`，懒代理 8089，懒建）；
 *   `--model local` 仍是**显式**本机测试路径（进程内起停 `llama-server`，行为一字未改）；
 *   `--model api` 仍是**未接线**骨架（可见失败）；
 *   **`--model stub` ⇒ 用法错（退出 2）**：桩只许出现在负控制脚本（`app/scripts/f1-stub-negcontrol.mjs`）。
 * - **不改的**：`--deadline` 必填、留档字段形状、`--model local` 的起停与残留核对、退出码表。
 * - **已知红（不在本单写域）**：`app/selfcheck/check-turn-model.mjs` 判的就是「`--model stub` 逃生口」，
 *   本单按硬口径取消该逃生口 ⇒ 那份检查作废，需由写域含 `app/selfcheck/**` 的一单重写（见报告）。
 *
 * ## 口径（C3 回正：默认行为不变＝stub；见 `app/reports/task-c3-recon.md`）
 * ⇒ ⚠️ 上一条**已被 F1 订正**：默认不再是 stub；保留原文只为记录改前口径。
 * - **默认＝stub**：不带 `--model` 或 `--model stub` 走桩（**默认行为与 C3 之前一致**）；
 *   **`--model local` 才走本机端点**（**本地测试路径**，须显式给参数）；
 *   **`--model api`＝API 路线的最小骨架**（`task-c3-impl2`）：只做**读点＋形状**，
 *   **未接线**（**绝不真调云端**；未接线的路径报**未接线**，不许假装成功）；
 *   其他 `--model` 取值 ⇒ **用法错退出 2**（**绝不静默回退**）；
 * - 端点／模型文件来源：环境变量 `DSH_LOCAL_MODEL_SERVER`／`DSH_LOCAL_MODEL_GGUF` 覆盖，兜底为现状字面量；
 * - **复用既有接线**：`adapters/model-local-endpoint.ts`（`Llm`）＋ `adapters/http-post.ts`（产品自有 HTTP）；
 * - **单进程内起停** `llama-server`：起时**隐藏窗口**（规约第 19 条），**跑完必停**并核**残留 0**；
 * - **留档必须**：提示词 ＋ 原始应答 ＋ usage 落 `app/data/**`（文件名带时间戳）；
 * - **失败必须可见**：模型未起／端点不通／超时 ⇒ **报错退出或状态可见**，**绝不静默回退成 stub 冒充成功**。
 *
 * ## M15 留痕（**保留**，2026-10-15 所有者裁定；行号口径＝本段下文所标，2026-10-16 加 `--deadline` 后**整体 +8**）
 * - **本机模型就绪轮询**（`L172`／加参后 `L188`：每 `500ms`、上限 `240×`）为**「事件入口」内的等待**——
 *   它**只在「跑一轮」的触发边界内运行**（`--model local` 且本进程新起服务时的一段有界等待），
 *   **空闲期不运行**（不常驻、不自转、无背景钩子）；`L217`／加参后 `L238` 的收尾等待同理，只在同一边界内。
 * - 故其**不构成「在事件入口外读真实钟」**：本文件真实钟读点仅 `L146`／加参后 `L167`（各一次）。
 * - **本裁定＝保留**（不删、不改行为）；本段**只是把口径写进文件头**，**实现一行未改**。
 * - 与之相区别：**`runTurn` 的 `deadline` 预算不属本段**（不是等待、是**终点**）——原 `L194` 的 `+120`
 *   是**凭空造的固定步长**，2026-10-16 裁定后改由宿主 `--deadline` 给**绝对时刻**（见 `requiredDeadline` 注释）。
 *
 * 用法：
 *   node app/dist/cli/turn-local.js --turn "今天过得怎么样？" --deadline <绝对截止时刻(秒)> [--model stub|local|api] [--out-dir app/data]
 *        [--endpoint http://127.0.0.1:8085/v1/chat/completions] [--no-start] [--port 8085]
 * 环境变量（**只覆盖默认值；不把端点写进仓库**）：DSH_LOCAL_MODEL_SERVER · DSH_LOCAL_MODEL_GGUF
 * 环境变量（**`--model api` 的最小形状；只读变量名，不读、不落任何密钥**）：
 *   DSH_API_MODEL_PROVIDER · DSH_API_MODEL_URL（整条 URL）· DSH_API_MODEL_KEY_ENV（**凭证所在变量名**，省略 ⇒ `DSH_API_MODEL_KEY`）
 * 退出码：0 成功 · 2 用法错（含**缺／非法 `--deadline`**）· 4 失败（模型起不来／对话失败／未接线／缺凭据）
 */

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { argv, env, exit, stderr, stdout } from 'node:process';

import { createHostHttpPost } from '../adapters/http-post.js';
import { readStateFile } from '../adapters/file-inputs.js';
import { createLocalEndpointModel } from '../adapters/model-local-endpoint.js';
// `F1`：默认路改真模型（懒代理 8089）；桩不再进本入口（只许在负控制脚本）。
import { createProductModel, PRODUCT_MODEL_ENDPOINT } from './product-model.js';
import { createPluginHost } from '../core/plugin/index.js';
import { openEvent } from '../core/event/entry.js';
import { runTurn } from '../core/turn.js';

const USAGE = '用法: turn-local --turn "<一句>" --deadline <绝对截止时刻(秒)> [--model local|api] [--out-dir app/data] [--endpoint <url>] [--no-start] [--port 8085]（缺省＝真模型·懒代理 127.0.0.1:8089；--model local＝本机测试路径；--model api＝API 最小骨架，未接线；--deadline 必填＝宿主给绝对时刻，服务端不自造预算；--model stub 已取消：桩只在负控制脚本里）';
const SERVER_FALLBACK = 'E:\\local-ai\\runtime\\llama-server.exe';
const MODEL_FALLBACK = 'E:\\local-ai\\models\\Qwen2.5-7B-Instruct-Q5_K_M.gguf';
/** **API 路线的凭证变量名**（`--model api` 未给 `DSH_API_MODEL_KEY_ENV` 时的读点；**只放变量名，不放密钥**）。 */
const API_CREDENTIAL_ENV_DEFAULT = 'DSH_API_MODEL_KEY';

class CliError extends Error {
  constructor(readonly code: number, message: string) {
    super(message);
  }
}

const flag = (name: string): string | undefined => {
  const index = argv.indexOf(`--${name}`);
  return index === -1 ? undefined : argv[index + 1];
};

/** `--deadline`（**绝对截止时刻，秒**）＝**宿主必须给**（`export-prompt.ts`／`probe-local.ts` 同口径的既有第三件）。
 *  ★ 2026-10-16 裁定「所有时间严格与现实同步」（`time-cleanup-verify.md` §1-2 真漏 1 处）：原写法
 *  `nowSeconds + 120` 是**凭空造 120 秒预算**（固定步长）——已删。超时秒数**文档未载 ⇒ 不发明默认值**
 *  （`core/turn.ts` `TurnInput.deadline` 同口径：core 收**宿主的绝对时刻**，由两时刻相减得预算）。
 *  缺参数或非正数 ⇒ **用法错退出 2**（可见失败，不静默兜底）。 */
function requiredDeadline(raw: string | undefined): number {
  const seconds = Number(raw);
  if (raw === undefined || !Number.isFinite(seconds) || seconds <= 0) {
    throw new CliError(2, '缺少或非法 --deadline：必须是正的绝对时刻(秒)（截止时刻由宿主给；不发明默认值）');
  }
  return seconds;
}

/** `--model` 取值面（`F1`）：`undefined` ⇒ **真模型**（懒代理 8089，产品路径）；`local` ⇒ 本机测试路径（须显式给）；`api` ⇒ 最小骨架、未接线；
 *  `stub` ⇒ **用法错**（桩只许在负控制脚本里）；其他 ⇒ **用法错（绝不静默回退）**。 */
function resolveModelKind(raw: string | undefined): 'product' | 'local' | 'api' {
  if (raw === undefined || raw === '' || raw === 'product') return 'product';
  if (raw === 'local') return 'local';
  if (raw === 'api') return 'api';
  if (raw === 'stub') throw new CliError(2, 'stub 已取消：产品路径一律真模型（缺省＝懒代理 127.0.0.1:8089）；桩只许出现在负控制脚本 app/scripts/f1-stub-negcontrol.mjs');
  throw new CliError(2, `未知 --model 取值：${raw}（只接受 local／api；缺省＝真模型懒代理）`);
}

/** 本机模型路径：环境变量覆盖 ＋ **现状字面量兜底**（端点不写进仓库的另一半＝可覆盖）。 */
function resolveLocalModel(read: (name: string) => string | undefined): { server: string; model: string } {
  const server = read('DSH_LOCAL_MODEL_SERVER');
  const model = read('DSH_LOCAL_MODEL_GGUF');
  return { server: server === undefined || server === '' ? SERVER_FALLBACK : server, model: model === undefined || model === '' ? MODEL_FALLBACK : model };
}

/** `--model api` 的**最小形状**（`task-c3-impl2`；出处 `task-c3-design-v2.md` §2 的行 ＋ `model-remote.ts` L27–37／L57–59 的读点）。
 *  provider 名／端点 URL／模型名／凭证变量名都由**环境变量**给（与 `DSH_LOCAL_MODEL_*` 同一形态）；
 *  **只读变量名，不读、不落、不回显密钥本身**；**不给端点兜底字面量**（缺 ⇒ 调用方报出来，不猜）。 */
function resolveApiModel(read: (name: string) => string | undefined): { provider: string; url: string; model: string; credentialEnvName: string } {
  const provider = read('DSH_API_MODEL_PROVIDER');
  const url = read('DSH_API_MODEL_URL');
  const name = read('DSH_API_MODEL_NAME');
  const keyName = read('DSH_API_MODEL_KEY_ENV');
  return {
    provider: provider === undefined ? '' : provider,
    url: url === undefined ? '' : url,
    model: name === undefined ? '' : name,
    credentialEnvName: keyName === undefined || keyName === '' ? API_CREDENTIAL_ENV_DEFAULT : keyName,
  };
}

/** `--model api` 的**接线状态**：本轮＝**未接线**（`task-c3-design-v2.md` §1.3／§2「本环境不可跑」＋派单第 2 条「不得真实调用云端」）。
 *  **先按读点核凭证变量名**（同 `model-remote.ts` L57–59）：未设 ⇒ 报 `missing-credential`；设了 ⇒ 报**未接线**。
 *  **两条都不许假装成功**，也**绝不静默回退成 stub**。 */
function assertApiWired(namespace: { credentialEnvName: string; provider: string; url: string; model: string }, read: (name: string) => string | undefined): never {
  const credential = read(namespace.credentialEnvName);
  const shape = `provider=${namespace.provider === '' ? '<未设 DSH_API_MODEL_PROVIDER>' : namespace.provider};url=${namespace.url === '' ? '<未设 DSH_API_MODEL_URL>' : namespace.url};model=${namespace.model === '' ? '<未设 DSH_API_MODEL_NAME>' : namespace.model}`;
  if (credential === undefined || credential === '') {
    throw new CliError(4, `api 未接线：missing-credential（环境变量 ${namespace.credentialEnvName} 未设置；只读变量名、不读密钥本身）；形状=${shape}`);
  }
  throw new CliError(4, `api 未接线（本轮只做形状与读点，不真实调用云端；绝不假装成功）；形状=${shape}`);
}

/** 健康探测（**只探测、不起服务**）；非 200 就当没就绪。 */
async function probeHealth(port: number): Promise<boolean> {
  try {
    const response = await fetch(`http://127.0.0.1:${String(port)}/health`, { signal: AbortSignal.timeout(1500) });
    return response.status === 200;
  } catch {
    return false;
  }
}

/** **残留进程数**（只读查询；`tasklist`／`Get-Process` 是查询不是测试运行器）。 */
async function llamaCount(): Promise<number> {
  return new Promise<number>((resolve) => {
    const probe = spawn('powershell.exe', ['-NoProfile', '-Command', '(Get-Process llama-server -ErrorAction SilentlyContinue | Measure-Object).Count'], { windowsHide: true });
    let out = '';
    probe.stdout?.on('data', (chunk: string) => {
      out += chunk;
    });
    probe.on('exit', () => {
      const value = Number.parseInt(out.trim(), 10);
      resolve(Number.isFinite(value) ? value : -1);
    });
  });
}

try {
  if (argv.includes('--help')) {
    stdout.write(`${USAGE}\n`);
    exit(0);
  }
  const sentence = flag('turn') ?? '';
  if (sentence === '') throw new CliError(2, '缺少必填参数 --turn');
  const modelKind = resolveModelKind(flag('model'));
  const deadlineSeconds = requiredDeadline(flag('deadline'));
  const outDir = flag('out-dir') ?? 'app/data';
  const port = Number(flag('port') ?? 8085);
  const endpoint = flag('endpoint') ?? `http://127.0.0.1:${String(port)}/v1/chat/completions`;
  const noStart = argv.includes('--no-start');
  const localModel = resolveLocalModel((name) => env[name]);
  // ── `--model api`＝**最小骨架**：解析形状 ＋ 按读点核凭证 ⇒ **未接线**（**不真调云端**；落档之前就失败）
  if (modelKind === 'api') assertApiWired(resolveApiModel((name) => env[name]), (name) => env[name]);
  mkdirSync(outDir, { recursive: true });

  // ── **事件入口**：原为 tick、现为事件驱动（2026-10-15 所有者裁定）
  //    一次对话轮＝一次事件 ⇒ **只读一次真实钟**（`openEvent` 体里 `clock.now()` 恰好一次）；
  //    锚点持久化字段未定（状态文件里**没有** `lastAppliedAnchor`）⇒ 这里传 `null`，
  //    `elapsed` 记**未定**（null，不是 0）——**不自行填一个默认间隔**。
  const opening = openEvent({ now: () => ({ __kind: 'timestamp' as const, epochSeconds: Math.floor(Date.now() / 1000) }) }, null);
  const nowSeconds = opening.at.epochSeconds;
  const clock = { now: () => ({ __kind: 'timestamp' as const, epochSeconds: nowSeconds }) };

  // ── 本机模型：能连则连／不能连则起（**隐藏窗口**；**单进程内起停**）
  let server: ReturnType<typeof spawn> | null = null;
  const before = await llamaCount();
  if (modelKind === 'local' && !noStart) {
    const alreadyUp = await probeHealth(port);
    if (!alreadyUp && !existsSync(localModel.model)) {
      throw new CliError(4, `模型文件缺失：${localModel.model}（起服务前检查；**不进入轮询、不写留档、不退回 stub**）`);
    }
    if (!alreadyUp) {
      const logs = mkdtempSync(join(tmpdir(), 'dsh-llama-'));
      server = spawn(
        'powershell.exe',
        ['-NoProfile', '-Command', `Start-Process -FilePath '${localModel.server}' -ArgumentList '-m','${localModel.model}','-ngl','99','-c','4096','--host','127.0.0.1','--port','${String(port)}' -RedirectStandardOutput '${join(logs, 'out.log')}' -RedirectStandardError '${join(logs, 'err.log')}' -WindowStyle Hidden`],
        { windowsHide: true, stdio: 'ignore' },
      );
      // 等健康（最多 120s＝240×500ms）；起不来 ⇒ **可见失败**（不许退回 stub）
      let ready = false;
      for (let attempt = 0; attempt < 240; attempt += 1) {
        if (await probeHealth(port)) {
          ready = true;
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
      if (!ready) throw new CliError(4, `本机模型未就绪：${localModel.server} 在 ${String(port)} 上 120s 内没起来（可见失败；**不退回 stub**）`);
    }
    stdout.write(`[turn-local] 本机模型已就绪：${endpoint}（${alreadyUp ? '复用已在线端点' : '本进程新起'}；--model local 显式指定）\n`);
  }

  try {
    // ── 跑一轮：`local` ⇒ 既有 `Llm` 接线（本机 8085，显式）；其余（缺省＝`product`）⇒ **真模型口**（懒代理 8089）。
    //    **桩不在本入口的取值面上**（`--model stub` ⇒ 用法错；桩只许在负控制脚本里）。
    const llm = modelKind === 'local'
      ? createLocalEndpointModel({ url: endpoint, model: 'Qwen2.5-7B-Instruct-Q5_K_M', httpPost: createHostHttpPost(), nowMilliseconds: () => Date.now() })
      : createProductModel({ nowMilliseconds: () => Date.now() });
    const archive = JSON.parse(readFileSync(join(outDir, 'archive.sample.json'), 'utf8')) as { blocks: Record<string, unknown> };
    // 状态用**既有适配器**读（`readStateFile` 会做形状规范化；直接 `JSON.parse` 会缺字段）
    const state = readStateFile('app/selfcheck/fixtures/state-a.json');
    const result = await runTurn(
      { llm, clock },
      { archive: archive as never, state: state as never, sentence, constraint: '只输出台词', deadline: { __kind: 'timestamp', epochSeconds: deadlineSeconds } },
    );

    const usage = typeof (llm as unknown as { takeUsage?: () => unknown }).takeUsage === 'function' ? (llm as unknown as { takeUsage: () => unknown }).takeUsage() : null;
    const stamp = new Date().toISOString().replace(/[:.]/gu, '-');
    const recordPath = join(outDir, `turn-local-${modelKind}-${stamp}.json`);
    writeFileSync(
      recordPath,
      JSON.stringify(
        {
          structureNote: '**C3／F1：对话一轮**。缺省＝**真模型**（懒代理 127.0.0.1:8089）；`--model local`＝**显式本地测试路径**。**失败不静默回退**；桩已不在本入口（负控制脚本里才有）。',
          modelKind,
          endpoint: modelKind === 'local' ? endpoint : PRODUCT_MODEL_ENDPOINT,
          model: modelKind === 'local' ? 'Qwen2.5-7B-Instruct-Q5_K_M' : (env['DSH_LOCAL_MODEL_GGUF'] ?? '（取自端点 /v1/models 首项）'),
          prompt: { constraint: '只输出台词', sentence },
          rawResponse: result.response,
          usage,
          isStub: false,
          timestamp: stamp,
        },
        null,
        2,
      ),
      'utf8',
    );
    stdout.write(`[turn-local] 模型=${modelKind};应答长度=${String(result.response.length)};usage=${JSON.stringify(usage)};留档=${recordPath}\n`);
  } finally {
    // ── **跑完必停**（并核残留）
    if (server !== null) {
      spawn('powershell.exe', ['-NoProfile', '-Command', 'Get-Process llama-server -ErrorAction SilentlyContinue | Stop-Process -Force'], { windowsHide: true, stdio: 'ignore' });
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  }

  if (modelKind === 'local' && !noStart) {
    const after = await llamaCount();
    stdout.write(`[turn-local] 残留进程：before=${String(before)} after=${String(after)}\n`);
    // 复用**已在线**的端点（`before !== 0`）⇒ 不杀它，也不许拿它判残留
    if (server !== null && after > before) throw new CliError(4, `跑完仍有残留 llama-server 进程（before=${String(before)} after=${String(after)}）`);
  }
  exit(0);
} catch (error) {
  const code = error instanceof CliError ? error.code : 4;
  stderr.write(`[turn-local] ${error instanceof Error ? error.message : String(error)}\n`);
  exit(code);
}
