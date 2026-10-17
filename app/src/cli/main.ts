/**
 * cli/main.ts —— **极简 CLI 宿主**(适配层)
 *
 * 出处:`team/spec-stage1.md` §1(宿主形态:**纯 CLI**;凭证来源:**环境变量**;
 * 核心语言:TypeScript)、§3(最小新增②:极简 CLI 宿主,适配层)。
 *
 * ★ **单进程、零 spawn、零真实定时器**(R-005 / R4):本文件只用 `node:process`
 *   的两个内置对象与 `node:fs`,不起任何子进程,也不读真实时间。
 *
 * ★ **阶段 1 不接线真实模型**(阶段 6):`--model` 只接受 `stub`;
 *   真模型接线时,凭证从**环境变量**读取 —— 本阶段**不读任何环境变量**(没有可接的模型)。
 *
 * 用法见 USAGE。退出码:0 成功 · 2 用法错 · 3 模型不支持 · 4 输入/组装错 · 1 其它。
 */

import { argv, exit, stderr, stdout } from 'node:process';

import { createFixedClock, timestampFromEpochSeconds } from '../adapters/fixed-clock.js';
import { readArchiveFile, readStateFile } from '../adapters/file-inputs.js';
import { writeRecordFile } from '../adapters/record-file.js';
import { createStubModel } from '../adapters/stub-model.js';
import { runTurn } from '../core/turn.js';

const USAGE = `极简 CLI 宿主(阶段 1:一句话进来 → 注入 → 一次模型调用 → 一句话出去)

用法:
  node app/dist/cli/main.js --archive <档案.json> --state <状态.json> \\
       --input "<一句话>" --now <epoch秒> --deadline <epoch秒> \\
       [--constraint "<约束>"] [--model stub] [--record <记录.json>] [--print-injection]

参数:
  --archive <path>   档案(人设)文件,JSON:{"persona": "..."}
  --state <path>     状态文件,JSON:{"expression": {...}, "emotion": {...}}
                     ★ expression 进注入(有效);emotion 不进注入(无效)
  --input <text>     进来的那一句话
  --now <epoch秒>    宿主给定时钟读数(固定时钟,**不读真实时间**)
  --deadline <epoch秒> 宿主给定截止时刻(绝对时刻;超时秒数文档未载 ⇒ 无默认值)
  --constraint <text> 同一约束(默认:只输出台词 —— 出处 team/spec-stage1.md §2)
  --model <name>     只支持 stub(真实模型接线属阶段 6)
  --record <path>    写证据记录(A/B 可用;C 不可用 —— spec §2 判定 D)
  --print-injection  把完整注入内容打到标准输出(便于逐字 diff)
  --help             打印本用法

退出码:0 成功 · 2 用法错 · 3 模型不支持 · 4 输入/组装错 · 1 其它错误`;

/** 带退出码的用法错误。 */
class CliError extends Error {
  readonly exitCode: number;
  constructor(exitCode: number, message: string) {
    super(message);
    this.exitCode = exitCode;
  }
}

interface Options {
  readonly archive: string;
  readonly state: string;
  readonly input: string;
  readonly now: number;
  readonly deadline: number;
  readonly constraint: string;
  readonly model: string;
  readonly record: string | undefined;
  readonly printInjection: boolean;
  readonly help: boolean;
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** 极简参数解析:`--k v` 与布尔 `--k`。 */
function parseRaw(args: readonly string[]): Record<string, string | true> {
  const out: Record<string, string | true> = {};
  for (let i = 0; i < args.length; i += 1) {
    const token = args[i];
    if (!token.startsWith('--')) {
      throw new CliError(2, `无法识别的参数:${token}`);
    }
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

function needString(raw: Record<string, string | true>, key: string): string {
  const value = raw[key];
  if (typeof value !== 'string') {
    throw new CliError(2, `缺少参数 --${key}(见 --help)`);
  }
  return value;
}

function needEpochSeconds(raw: Record<string, string | true>, key: string): number {
  const text = needString(raw, key);
  const value = Number(text);
  if (!Number.isFinite(value)) {
    throw new CliError(2, `--${key} 必须是数值(epoch 秒),收到:${text}`);
  }
  return value;
}

function parseOptions(args: readonly string[]): Options {
  const raw = parseRaw(args);
  if (raw['help'] === true) {
    return {
      archive: '',
      state: '',
      input: '',
      now: 0,
      deadline: 0,
      constraint: '',
      model: 'stub',
      record: undefined,
      printInjection: false,
      help: true,
    };
  }
  return {
    archive: needString(raw, 'archive'),
    state: needString(raw, 'state'),
    input: needString(raw, 'input'),
    now: needEpochSeconds(raw, 'now'),
    deadline: needEpochSeconds(raw, 'deadline'),
    constraint: typeof raw['constraint'] === 'string' ? raw['constraint'] : '只输出台词',
    model: typeof raw['model'] === 'string' ? raw['model'] : 'stub',
    record: typeof raw['record'] === 'string' ? raw['record'] : undefined,
    printInjection: raw['print-injection'] === true,
    help: false,
  };
}

async function main(): Promise<number> {
  const opts = parseOptions(argv.slice(2));
  if (opts.help) {
    stdout.write(`${USAGE}\n`);
    return 0;
  }

  if (opts.model !== 'stub') {
    throw new CliError(
      3,
      `阶段 1 只支持 --model stub(收到:${opts.model});真实模型接线属阶段 6,` +
        '接线时凭证从环境变量读取(本阶段不读任何环境变量)',
    );
  }

  let archive;
  let state;
  try {
    archive = readArchiveFile(opts.archive);
    state = readStateFile(opts.state);
  } catch (error) {
    throw new CliError(4, `输入文件错:${describe(error)}`);
  }
  const clock = createFixedClock(opts.now);
  const stub = createStubModel();

  const result = await runTurn(
    { llm: stub, clock },
    {
      archive,
      state,
      sentence: opts.input,
      constraint: opts.constraint,
      deadline: timestampFromEpochSeconds(opts.deadline),
    },
  );

  stdout.write(`${result.response}\n`);
  if (opts.printInjection) {
    stdout.write(`--- injection(逐字)---\n${result.injection.text}\n--- end injection ---\n`);
  }

  if (opts.record !== undefined) {
    const first = stub.received[0];
    writeRecordFile(opts.record, {
      recordVersion: 1,
      evidenceSource: {
        A: 'proven-by-stub —— 两次运行(仅状态文件不同)的 injection.text / stubReceived.system 可逐字 diff',
        B: 'proven-by-stub —— stubReceived 由桩模型**自己**记录,不是 core 的自述',
        C: 'NOT-proven-by-stub —— C(回答差异)必须由真实模型的输出证明;桩的回显不同不构成 C 的证据(team/spec-stage1.md §2 判定 D)',
        D: '本记录来自桩模型侧:A、B 可用;C 不可用。',
      },
      model: { kind: 'stub', marker: '[STUB·非模型回答]' },
      inputs: {
        archivePath: opts.archive,
        statePath: opts.state,
        sentence: opts.input,
        constraint: opts.constraint,
      },
      clock: {
        nowEpochSeconds: result.startedAt.epochSeconds,
        deadlineEpochSeconds: result.deadline.epochSeconds,
        budgetSeconds: result.budget.seconds,
      },
      injection: {
        archive: result.injection.sections.archive,
        expression: result.injection.sections.expression,
        constraint: result.injection.sections.constraint,
        excluded: result.injection.excluded,
        text: result.injection.text,
      },
      requestSentToModel: {
        system: result.request.system,
        messages: result.request.messages,
        deadlineEpochSeconds: result.request.deadline.epochSeconds,
      },
      stubReceived: {
        system: first.system,
        messages: first.messages,
        deadlineEpochSeconds: first.deadline.epochSeconds,
      },
      response: result.response,
    });
  }

  return 0;
}

try {
  exit(await main());
} catch (error) {
  if (error instanceof CliError) {
    stderr.write(`[cli] ${error.message}\n`);
    exit(error.exitCode);
  }
  stderr.write(`[cli] 未预期错误:${describe(error)}\n`);
  exit(1);
}
