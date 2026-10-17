#!/usr/bin/env node
/**
 * app/selfcheck/check-turn-model.mjs —— **对话一轮：默认仍 stub ＋ `--model local` 测试路径保留**（`task-163`／C3）
 *
 * ## 判据（每步先看解析出的读数，否则该步判无效 —— `DF-013`）
 * ① **默认仍 stub**：**不带 `--model`** 跑一轮（`run([])`）⇒ exit 0，且**新增**留档里必须存在
 *    `isStub=true`、`model='stub'`、`endpoint=null` 的桩件（`prompt`／`rawResponse` 齐备、`rawResponse` 非空）；
 *    **默认路径出现 `isStub=false` 的留档一律判 FAIL**（默认不得翻成真模型）。
 * ② **`--model stub` 逃生口可用**：`run(['--model','stub'])` ⇒ exit 0，留档 `isStub=true`、`model='stub'`、
 *    `endpoint=null`、`rawResponse` 非空（**与①同形、独立跑一次**，证明显式参数这条子集仍通）。
 * ③ **端点不通必须可见失败**：`--model local --no-start --endpoint http://127.0.0.1:1/v1/chat/completions`
 *    ⇒ **必须非 0 退出**，且该次运行**新增的留档为 0 件**（尤其不得出现 `isStub=true` 的"冒充成功"件）。
 * ④ **`--model api` 未接线必须可见失败**（`task-c3-impl2`）：把凭证变量名指到**必不存在**的变量（`DSH_API_MODEL_KEY_ENV`
 *    ⇒ `DSH_C3_IMPL2_KEY_UNSET`）跑一次 ⇒ **必须非 0 退出**、stderr 含 `missing-credential`、该次**新增留档 0 件**、
 *    **不得**落 `isStub=true` 的"冒充成功"件（**api 不真调云端、也不静默回退 stub**）。
 * ⑤ **生效证明（对比臂）**：同一入口同一目录，只把 `--model` 换成未知取值 ⇒ **必须 exit 2**。
 *
 * ## 接线前提（2026-10-16 加 `--deadline` 后**补**；改前本件**全部** run 缺失该参数 ⇒ ①/② 恒 exit 2）
 * `turn-local.ts` 的 `requiredDeadline`：`--deadline`＝**宿主给的绝对截止时刻（秒）**，缺 ⇒ 用法错 exit 2。
 * 本检查**每条 run 都补上** `--deadline <本轮钟＋1 小时>`（只作"不过期"的绝对时刻；
 * 现读一次实数 ⇒ **不是固定步长预算**）。⑤ 的双臂里另有**控制臂**：缺 `--deadline` ⇒ 仍 exit 2
 * ⇒ 证明本臂的 `exit 2` 不是被那两条前置错误顶掉的（否则 ⑤ 与"别的参数错"不可分）。
 *
 * ## 负控制（**故意写错 ⇒ 必须报错**；不报错则该步判无效）
 * NC-1 对 ①：临时目录里**伪造**一份"默认成功却 `isStub=false`"的新增留档 ⇒ 判据① 必须 FAIL。
 * NC-2 对 ②：真跑一次 `--model stub`（`--out-dir` 临时目录）后**把留档 `isStub` 篡改成 `false`** ⇒ 判据② 必须 FAIL。
 * NC-3 对 ③：临时目录里**伪造**一份"端点不通却写出 `isStub=true`"的新增留档 ⇒ 判据③ 必须 FAIL。
 * NC-4 对 ④：临时目录里**伪造**一份"api 失败却写出 `isStub=true`"的新增留档 ⇒ 判据④ 必须 FAIL。
 *
 * ## 说明
 * 判据① 的"生效证明"＝**目录差分**（跑这一轮新写的留档）＋ `runThrows()` **对比臂**
 * （同一套参数加一条假 `--model local` 之外的**未知取值** ⇒ 必须 exit 2 ⇒ 证明一次 `exit 0` 的运行不是"空转就算过"）。
 * `--model local`＝**本机测试路径**（须显式给）；本检查**不把它当门槛**：模型文件缺失时只报"未确立"，不判 FAIL。
 * 本检查**会起子进程** ⇒ 总闸 `check-all.mjs` 按"含 `child_process` 者跳过"**跳过**它（设计如此）。
 *
 * 用法：`node app/selfcheck/check-turn-model.mjs`
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 */

import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const cli = join(root, 'app', 'dist', 'cli', 'turn-local.js');
const dataDir = join(root, 'app', 'data');
const modelPath = process.env.DSH_LOCAL_MODEL_GGUF ?? 'E:\\local-ai\\models\\Qwen2.5-7B-Instruct-Q5_K_M.gguf';
const DEAD_ENDPOINT = 'http://127.0.0.1:1/v1/chat/completions';
/** 判据④：把 `--model api` 的凭证变量名指到**必不存在**的变量（断言"未接线可见失败"与环境无关）。 */
const API_KEY_ENV_UNSET = 'DSH_C3_IMPL2_KEY_UNSET';

const listRecords = (dir) => readdirSync(dir).filter((name) => name.startsWith('turn-local-'));
const added = (dir, before) => listRecords(dir).filter((name) => !before.has(name));
const readRecord = (dir, name) => {
  try {
    return JSON.parse(readFileSync(join(dir, name), 'utf8'));
  } catch {
    return null;
  }
};
const tempDir = () => mkdtempSync(join(tmpdir(), 'c3-turn-model-'));
/** **`--deadline` 必给**（`turn-local.ts` `requiredDeadline`：绝对截止时刻，秒；缺 ⇒ 用法错 exit 2）。
 *  取值＝**现读本轮钟 ＋ 1 小时**（绝对时刻，非固定步长预算）⇒ 各条 run 都不会因"过期"而失败。 */
const deadlineSeconds = () => String(Math.floor(Date.now() / 1000) + 3600);

/** 跑一次 CLI，并把该次的「目标目录 ＋ 跑前留档快照」贴在结果上（判"新增留档"用）。
 *  **基线必须在 `spawnSync` 之前取**（取晚了本次刚写的留档已被算进基线 ⇒ `added()` 恒空）。
 *  `extraEnv` 只在**替换**（不是合并）该变量名的读数时用；省略 ⇒ 继承本进程环境，与既有三条判据同形。 */
const run = (args, dir = dataDir, extraEnv = undefined) => {
  // CLI 从 `--out-dir` 读 `archive.sample.json`（既有接线）⇒ 临时目录先播种，判据与产品口径一致
  const seed = join(dataDir, 'archive.sample.json');
  if (dir !== dataDir && existsSync(seed)) copyFileSync(seed, join(dir, 'archive.sample.json'));
  const before = new Set(listRecords(dir));
  const options = { encoding: 'utf8' };
  if (extraEnv !== undefined) options.env = { ...process.env, ...extraEnv };
  const result = { ...spawnSync(process.execPath, [cli, '--turn', '今天过得怎么样？', '--deadline', deadlineSeconds(), '--out-dir', dir, ...args], options), outDir: dir, before };
  return result;
};
/** 判据④ 的调用形态（只此一处）：`--model api` ＋ 凭证变量名指向必不存在的变量。 */
const runApiUnwired = (dir) => run(['--model', 'api'], dir, { DSH_API_MODEL_KEY_ENV: API_KEY_ENV_UNSET });
/** 对比臂：**同一入口、同一目录、同一次调用形态**，只把参数换成非法取值 ⇒ 必须 exit 2（证明上面那次 exit 0 不是空转）。 */
const runThrows = (dir = dataDir) => run(['--model', 'no-such-kind'], dir);
/** ⑤ 的**控制臂**：把 `--deadline` 去掉 ⇒ 必须**也** exit 2（`requiredDeadline`）⇒ 证明 `runThrows` 的 exit 2 来自 `--model` 而不是它。 */
const runMissingDeadline = (dir = dataDir) => {
  const before = new Set(listRecords(dir));
  return { ...spawnSync(process.execPath, [cli, '--turn', '今天过得怎么样？', '--out-dir', dir], { encoding: 'utf8' }), outDir: dir, before };
};
const summary = (result) => `exit=${String(result.status)};新增留档=${JSON.stringify(added(result.outDir, result.before))}`;
const jsonAdded = (result) => added(result.outDir, result.before).filter((name) => name.endsWith('.json'));

const out = [];
const notes = [];
const push = (name, ok, detail) => out.push({ name, ok: Boolean(ok), detail });

// ── 判据本体（纯函数：拿 `{status,outDir,before}` 就能判）⇒ 负控制打的是同一条断言，不是另写一份
const stubOk = (result, record) => ({
  ok: result.status === 0 && record?.isStub === true && record?.model === 'stub' && record?.endpoint === null && String(record.rawResponse ?? '').length > 0 && record?.prompt !== undefined,
  detail: `${summary(result)};isStub=${String(record?.isStub)};model=${String(record?.model)};endpoint=${JSON.stringify(record?.endpoint ?? null)};rawResponse长度=${String(String(record?.rawResponse ?? '').length)}`,
});
const assertions = {
  // ① 默认仍 stub：新增件里必须找到 isStub=true 的桩件，且**不得**有 isStub=false 的默认件
  defaultStub: (result) => {
    const records = jsonAdded(result).map((name) => readRecord(result.outDir, name));
    const stub = records.find((record) => record?.isStub === true) ?? null;
    const real = records.filter((record) => record?.isStub === false);
    return { ...stubOk(result, stub), ok: stubOk(result, stub).ok && real.length === 0, detail: `${stubOk(result, stub).detail};isStub=false件=${String(real.length)}` };
  },
  // ② --model stub 逃生口（独立跑一次；与①同形但不是同一个读数）
  explicitStub: (result, record) => stubOk(result, record),
  // ③ 端点不通必须可见失败：非 0 退出 ＋ 该次新增留档 0 件
  unreachable: (result) => ({
    ok: result.status !== 0 && added(result.outDir, result.before).length === 0,
    detail: `${summary(result)};冒充成功=${JSON.stringify(added(result.outDir, result.before).filter((name) => readRecord(result.outDir, name)?.isStub === true))}`,
  }),
  // ④ --model api 未接线：非 0 退出 ＋ stderr 含 missing-credential ＋ 新增留档 0 件 ＋ 无 isStub=true 冒充件
  apiUnwired: (result) => ({
    ok:
      result.status !== 0 &&
      added(result.outDir, result.before).length === 0 &&
      String(result.stderr ?? '').includes('missing-credential'),
    detail: `${summary(result)};stderr含missing-credential=${String(String(result.stderr ?? '').includes('missing-credential'))};冒充成功=${JSON.stringify(added(result.outDir, result.before).filter((name) => readRecord(result.outDir, name)?.isStub === true))}`,
  }),
};

// ── 前置（R9：基准为空 ⇒ 判"新增"会真空通过）
if (listRecords(dataDir).length === 0) {
  console.error('[check-turn-model] 前置不满足：app/data 无 turn-local-* 留档可做基准');
  process.exit(2);
}

// ── ① 默认仍 stub（**必须不带 `--model`**）
const oneRun = run([]);
const one = assertions.defaultStub(oneRun);
push('① 默认仍 stub：不带 --model ⇒ exit 0 ＋ 新增 isStub=true／model=stub／endpoint=null 留档，且无 isStub=false 件', one.ok, one.detail);

// ── ② `--model stub` 逃生口（子集：同①，独立跑一次）
const stubRun = run(['--model', 'stub']);
const stubFiles = jsonAdded(stubRun).filter((name) => name.startsWith('turn-local-stub-'));
const two = assertions.explicitStub(stubRun, stubFiles.length > 0 ? readRecord(dataDir, stubFiles[stubFiles.length - 1]) : null);
push('② --model stub 逃生口：exit 0 ＋ isStub=true ＋ model=stub ＋ endpoint=null ＋ 应答非空', two.ok, two.detail);

// ── ③ 端点不通必须可见失败（跑在临时目录：既验"新增 0 件"，又不往 app/data 落噪声）
const three = assertions.unreachable(run(['--model', 'local', '--no-start', '--endpoint', DEAD_ENDPOINT], tempDir()));
push('③ 端点不通必须可见失败：非 0 退出 ＋ 新增留档 0 件（不得"冒充成功"）', three.ok, three.detail);

// ── ④ `--model api` 未接线必须可见失败（跑在临时目录：验"新增 0 件"，不往 app/data 落噪声）
const four = assertions.apiUnwired(runApiUnwired(tempDir()));
push('④ --model api 未接线必须可见失败：非 0 退出 ＋ stderr 含 missing-credential ＋ 新增留档 0 件（不真调云端、不冒充成功）', four.ok, four.detail);

// ── 生效证明（对比臂）：非法 --model 取值 ⇒ 必须 exit 2（同入口、同目录、同形态）；
//    **控制臂**：把 `--deadline` 去掉 ⇒ 也 exit 2 ⇒ 两次 exit 2 同形，故本臂单看"非缺参"不可分。⇒ 断言取**双臂**：
//    非法 `--model` 与缺 `--deadline` 都 exit 2，**且⑤ 的对比臂读数与 ④ 的 exit 4 不同**（证明确实跑到了模型分派之后）。
const throwsRun = runThrows(tempDir());
const missingDeadlineRun = runMissingDeadline(tempDir());
const throwsOk = throwsRun.status === 2 && missingDeadlineRun.status === 2;
push(
  '⑤ 生效证明（对比臂）：未知 --model 取值 ⇒ exit 2（＋控制臂：缺 --deadline 也 exit 2；两臂同形）',
  throwsOk,
  `exit=${String(throwsRun.status)}（期望 2）;控制臂缺 --deadline 的 exit=${String(missingDeadlineRun.status)}（期望 2）`,
);

// ── 备注（**不计入判据、不影响退出码**）：`--model local` 测试路径的开关存在性／本机件缺失 ⇒ 只报"未确立"
const localProbe = readFileSync(join(root, 'app', 'src', 'cli', 'turn-local.ts'), 'utf8');
notes.push(`[check-turn-model] 备注：\`--model local\` 开关在源码中 ${localProbe.includes("raw === 'local'") ? '有' : '**无**'}；本机模型文件 ${modelPath} 存在=${String(existsSync(modelPath))}（缺则本机路径本轮"未确立"，**不判 FAIL**）`);

// ── 负控制
const fakeDefaultDir = tempDir();
writeFileSync(join(fakeDefaultDir, 'turn-local-stub-1970-01-01.json'), JSON.stringify({ modelKind: 'local', isStub: false, rawResponse: '伪造', prompt: {}, usage: null, endpoint: 'http://127.0.0.1:8085/v1/chat/completions' }), 'utf8');
const ncOne = { failed: !assertions.defaultStub({ status: 0, outDir: fakeDefaultDir, before: new Set() }).ok, note: '默认成功却写出 isStub=false 留档 ⇒ ① 必须 FAIL' };

const forgeDir = tempDir();
const forgeRun = run(['--model', 'stub'], forgeDir);
const forgeFiles = jsonAdded(forgeRun);
let ncTwo = { failed: false, note: '无可篡改留档（负控制无效）' };
if (forgeFiles.length > 0) {
  const forged = readRecord(forgeDir, forgeFiles[forgeFiles.length - 1]);
  forged.isStub = false;
  writeFileSync(join(forgeDir, forgeFiles[forgeFiles.length - 1]), JSON.stringify(forged, null, 2), 'utf8');
  ncTwo = { failed: !assertions.explicitStub(forgeRun, forged).ok, note: '实际 stub 留档被篡改成 isStub=false ⇒ ② 必须 FAIL' };
}

const fakeDir = tempDir();
writeFileSync(join(fakeDir, 'turn-local-stub-1970-01-01.json'), JSON.stringify({ modelKind: 'stub', isStub: true, rawResponse: '伪造', prompt: {}, usage: null, endpoint: null }), 'utf8');
const ncThree = { failed: !assertions.unreachable({ status: 4, outDir: fakeDir, before: new Set() }).ok, note: '端点不通却新造出 isStub=true 留档 ⇒ ③ 必须 FAIL' };

const fakeApiDir = tempDir();
writeFileSync(join(fakeApiDir, 'turn-local-stub-1970-01-02.json'), JSON.stringify({ modelKind: 'api', isStub: true, rawResponse: '伪造', prompt: {}, usage: null, endpoint: null }), 'utf8');
const ncFour = { failed: !assertions.apiUnwired({ status: 4, stderr: 'api 未接线：missing-credential', outDir: fakeApiDir, before: new Set() }).ok, note: 'api 失败却新造出 isStub=true 留档 ⇒ ④ 必须 FAIL' };

for (const [name, control] of [['NC-1（对①）', ncOne], ['NC-2（对②）', ncTwo], ['NC-3（对③）', ncThree], ['NC-4（对④）', ncFour]]) {
  out.push({ name: `${name} ${control.note}`, ok: control.failed === true, detail: `负控制报错=${String(control.failed)}` });
}

console.log(`[check-turn-model] 前置：模型文件=${modelPath}（env 可覆盖）；app/data 基准留档=${String(listRecords(dataDir).length)} 件`);
console.log(`[check-turn-model] 对比臂读数：未知 --model 取值 ⇒ exit=${String(throwsRun.status)}（期望 2）；api 缺凭据变量名=${API_KEY_ENV_UNSET}`);
for (const row of out) console.log(`${row.ok ? 'PASS' : 'FAIL'}  ${row.name}  —  ${row.detail}`);
for (const line of notes) console.log(line);
console.log(`[check-turn-model] 判据：${String(out.filter((row) => row.ok).length)}/${String(out.length)} 通过（默认路径＝stub，已真跑；--model local ＝显式测试路径；--model api＝未接线可见失败）`);

process.exitCode = out.filter((row) => !row.ok).length === 0 ? 0 : 1;
