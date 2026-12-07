#!/usr/bin/env node
/**
 * app/scripts/gate-fast.mjs —— **提交前的快速门禁**（不启服务、不调模型）
 *
 * 不是替代 `gate.mjs`：全量 27 步仍留给发版/大改。本件只跑「改代码后几十秒内能给出红绿」的那一组：
 *   tsc --noEmit → 依赖 → 分层 → 模型路由配置 → 九个 charter/期待自检 → 结构闸（代码体检＋dist 同步）
 *   → 支持库扩展点 ＋ 两个 scheduler 的边界 ＋ 装配断言 ＋ shared 纯度 ＋ 世界不变量（共 **36 步**；步数以 `steps.length` 现算，本行只作导读）
 *
 * 纪律：
 * - 任一步红 ⇒ 立即停、`GATE-FAST FAIL`、exit 1；
 * - 全部绿 ⇒ `GATE-FAST PASS`、exit 0；
 * - 不碰真实 `app/runtime/**`、不启动服务、不调模型（charter 自检只写 `_tmp/**`）。
 *
 * 用法：`node app/scripts/gate-fast.mjs`
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const NODE = process.execPath;
const script = (name) => path.join(ROOT, 'app', 'scripts', name);
const tsc = path.join(ROOT, 'app', 'node_modules', 'typescript', 'lib', 'tsc.js');

const steps = [
  { name: 'tsc --noEmit', args: [tsc, '-p', path.join(ROOT, 'app', 'tsconfig.build.json'), '--noEmit'], timeout: 180000 },
  { name: 'check-deps', args: [script('check-deps.mjs')], timeout: 60000 },
  { name: 'check-layers', args: [script('check-layers.mjs'), '--root', ROOT], timeout: 60000 },
  { name: 'check-prompt-layers', args: [script('check-prompt-layers.mjs')], timeout: 60000 },
  { name: 'check-prompt-layers-wire', args: [script('check-prompt-layers-wire.mjs')], timeout: 60000 },
  { name: 'check-stable-identity', args: [script('check-stable-identity.mjs')], timeout: 60000 },
  { name: 'check-memory-tamper', args: [script('check-memory-tamper.mjs')], timeout: 60000 },
  { name: 'check-prompt-log-v2', args: [script('check-prompt-log-v2.mjs')], timeout: 60000 },
  { name: 'check-prompt-system-single', args: [script('check-prompt-system-single.mjs')], timeout: 60000 },
  { name: 'check-charter-contract', args: [script('check-charter-contract.mjs')], timeout: 60000 },
  { name: 'check-charter-memory-write', args: [script('check-charter-memory-write.mjs')], timeout: 60000 },
  { name: 'check-charter-tidy-maintain', args: [script('check-charter-tidy-maintain.mjs')], timeout: 120000 },
  { name: 'check-charter-recall', args: [script('check-charter-recall.mjs')], timeout: 60000 },
  { name: 'check-charter-integration', args: [script('check-charter-integration.mjs')], timeout: 60000 },
  { name: 'check-charter-yellows', args: [script('check-charter-yellows.mjs')], timeout: 60000 },
  { name: 'check-charter-three-chains', args: [script('check-charter-three-chains.mjs')], timeout: 120000 },
  { name: 'check-charter-expectation-e2e', args: [script('check-charter-expectation-e2e.mjs')], timeout: 120000 },
  { name: 'check-expectation-continuation', args: [script('check-expectation-continuation.mjs')], timeout: 60000 },
  { name: 'check-clock-sources', args: [script('check-clock-sources.mjs')], timeout: 60000 },
  { name: 'check-persist-gateway', args: [script('check-persist-gateway.mjs')], timeout: 60000 },
  { name: 'check-model-tools', args: [script('check-model-tools.mjs')], timeout: 60000 },
  { name: 'check-llm-tools', args: [script('check-llm-tools.mjs')], timeout: 60000 },
  { name: 'check-persist-staging', args: [script('check-persist-staging.mjs')], timeout: 60000 },
  // 〔TASK-STRUCTURE-DEBT-20261206〕结构闸：代码体检（① 文件/② 函数棘轮＋③④⑤⑥⑦⑧）与 dist 一一对应。
  //   code-health 默认会把读数写回 `app/data/code-health.json`（入库件）⇒ 门禁里显式落到 `_tmp/`，
  //   免得每次跑门禁都把工作区弄脏。
  { name: 'check-code-health', args: [path.join(ROOT, 'app', 'selfcheck', 'check-code-health.mjs'), '--json', path.join(ROOT, '_tmp', 'code-health-gate.json')], timeout: 180000 },
  { name: 'check-dist-sync', args: [path.join(ROOT, 'app', 'selfcheck', 'check-dist-sync.mjs')], timeout: 60000 },
  // 〔TASK-SUPPORT-GAPS-20261206〕支持库扩展点与两个 scheduler 的边界：手跑的检查会烂，接进门禁。
  { name: 'check-support-extension', args: [script('check-support-extension.mjs')], timeout: 60000 },
  { name: 'check-scheduler-boundary', args: [path.join(ROOT, 'app', 'selfcheck', 'check-scheduler-boundary.mjs')], timeout: 60000 },
  // 〔TASK-REMEASURE-P0〕`createWiredMain` 轻量装配断言：lifecycle 在 turn.open 上恰 1 次＋双登记真拒。
  { name: 'check-wired-assembly', args: [path.join(ROOT, 'app', 'selfcheck', 'check-wired-assembly.mjs')], timeout: 60000 },
  // 〔TASK-INV034-SHARED〕`core/shared/**` 纯度闸（无 I/O／钟／随机／越界导入）。
  { name: 'check-shared-purity', args: [path.join(ROOT, 'app', 'selfcheck', 'check-shared-purity.mjs')], timeout: 60000 },
  // 〔TASK-PROTOCOL-REQUEST-20261207〕外部请求协议（R1–R7）与出站清单（T2）：都是新增机检。
  { name: 'check-request-protocol', args: [script('check-request-protocol.mjs')], timeout: 60000 },
  { name: 'check-outbound-inventory', args: [script('check-outbound-inventory.mjs')], timeout: 60000 },
  // 〔TASK-SUPPORT-REANCHOR-20261207〕支持库这半本检查单接进门禁（重锚后应恒绿；漂了当场红）。
  { name: 'h110-support-lib anchors', args: [script('h110-support-lib.mjs'), 'anchors'], timeout: 60000 },
  { name: 'h49-consumers', args: [script('h49-consumers.mjs')], timeout: 60000 },
  // 〔TASK-CHECKER-HYGIENE〕世界/时间侧不变量（INV-017/018/031-035/040；INV-034 已有三条真负控）。
// 〔TASK-JAILBREAK-S15〕防越狱分层：输入筛命中／误报控制／泄露顶掉／工具最小权限／system 硬规矩（脚本模型，<5s）。
  { name: 'check-jailbreak', args: [script('check-jailbreak.mjs')], timeout: 60000 },
  // 〔TASK-ABSENCE-DAY-COLLAPSE〕离线空窗：整日历日零事件判缺勤、连续多日合并一条（产品副本，约 5s）。
  { name: 'check-offline-absence', args: [script('check-offline-absence.mjs')], timeout: 120000 },
  { name: 'check-invariants-world', args: [path.join(ROOT, 'app', 'selfcheck', 'check-invariants-world.mjs')], timeout: 60000 },
];

const tail = (text, lines = 12) => text.trimEnd().split('\n').slice(-lines).join('\n');

let failed = 0;
const started = Date.now();
for (const step of steps) {
  const at = Date.now();
  const run = spawnSync(NODE, step.args, {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: step.timeout,
    maxBuffer: 16 * 1024 * 1024,
  });
  const ms = Date.now() - at;
  if (run.error !== undefined || run.status !== 0) {
    failed += 1;
    console.error(`FAIL ${step.name}（${ms}ms）${run.error === undefined ? '' : `｜${run.error.message}`}`);
    if (run.stdout !== null && run.stdout !== '') console.error(tail(run.stdout));
    if (run.stderr !== null && run.stderr !== '') console.error(tail(run.stderr));
    break;
  }
  const last = tail(run.stdout ?? '', 1);
  console.log(`PASS ${step.name}（${ms}ms）${last === '' ? '' : `｜${last}`}`);
}

const total = Date.now() - started;
if (failed > 0) {
  console.error(`\nGATE-FAST FAIL（${(total / 1000).toFixed(1)}s）`);
  process.exit(1);
}
console.log(`\nGATE-FAST PASS（${(total / 1000).toFixed(1)}s；${steps.length} 步）`);
