#!/usr/bin/env node
/**
 * app/scripts/h113-integration.mjs —— 〔H113〕整体联调仪器（云端真模型 deepseek-flash）
 *
 * 干什么（派单 it：副本上从零建档，跑 3–5 轮，其中一句问旧事逼她检索）：
 * - 在独立副本 `_tmp/h113-copy/` 上从零建档（真实四步入口 /init/archive→compile→confirm＋/app/open，
 *   不预置 state.json——冷启补建交给产品的 H53 路径），然后跑 5 轮对话：
 *   第 1/2/4/5 轮走**产品真入口** `POST /turn`；第 3 轮（问旧事）由本脚本扮宿主驱动**检索回合**
 *   （cycle 两次相位：phase:'first' → 解析〔检索〕行 → `runRetrievalRound` → phase:'after-retrieval'）。
 * - 模型＝路由表 `cloud-deepseek`（显式点名，不走缺省 local-8089）＋环境变量覆盖
 *   `DSH_LLM_MODEL=deepseek-flash`（派单口径；表值 deepseek-chat 不动，PLAN D-3）。
 *
 * ## 密钥纪律（三重禁止：不 echo、不写文件、不进日志/报告）
 * key 只从环境变量 `DSH_LLM_API_KEY` 取；进程环境没有时读 Windows 用户级（HKCU\Environment）——
 * 等价「父进程取 User 级注入子进程」（PLAN D-8；与 app/scripts/h112-api-config.mjs 同款读法）。
 * 全部输出里只有变量名与长度，没有密钥值。`--no-key` 时两处都不读。
 *
 * ## 跑批环境（PLAN §4）
 * - 副本 `_tmp/h113-copy/`：`app/data` 整拷、`app/runtime` 从零建；`process.chdir(副本)` 后产品
 *   所有 cwd 相对写盘（snapshot/memory/turns/cache/vault）都落副本。**真盘只读**。
 * - 真盘指纹：`--fingerprint-before` / `--fingerprint-after` 对真盘 `app/runtime/**`＋`app/data/**`
 *   做文件级 sha256 台账（落 `_tmp/h113/fingerprint-{before,after}.json`），after 顺便比对（B5）。
 *
 * ## 读数（写 `_tmp/h113/transcript.md`＋`metrics.json`；控制台打摘要行）
 * 每轮：状态码/耗时/回复字数/是否含中文；prompt 摘要（字数、走统一层还是旧路、
 * 记忆段状态〔（本轮无）／【最近】／【命中】〕、三工具说明是否在）；模型调用按 kind 计数。
 * 检索侧：她发的〔检索〕行原文、解析出的请求（工具＋关键词）、每次调用的命中数/首条 id/空原因。
 * 记忆侧：memory.json 的 atoms/entries；潜意识产品读口 `read-store.ts`（细节/点/三层各几点/可读度台账/被点亮）。
 * 异常：逐轮 catch 记台账（消息＋栈首行）；进程级 uncaughtException/unhandledRejection 计数（B4）。
 *
 * ## 用法（$n＝绝对 node 路径；先 tsc 出 app/dist）
 *   $n app/scripts/h113-integration.mjs --fingerprint-before
 *   $n app/scripts/h113-integration.mjs --run                 # B1：跑完 exit 0
 *   $n app/scripts/h113-integration.mjs --run --assert-retrieval   # B3：retrieval_calls>=1 才 exit 0
 *   $n app/scripts/h113-integration.mjs --no-key              # B6：期望 exit 3＋stderr 点名 model-key-missing
 *   $n app/scripts/h113-integration.mjs --fingerprint-after   # B5：与 before 比对，相同 exit 0
 *
 * ## 退出码
 * 0＝完成且判据过｜1＝致命失败/未捕获异常/断言红/指纹不同｜2＝用法或 dist 缺件｜3＝缺密钥（HTTP 调用 0 次）
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DIR = join(ROOT, '_tmp/h113');
const COPY = join(ROOT, '_tmp/h113-copy');
const TRANSCRIPT = join(DIR, 'transcript.md');
const METRICS = join(DIR, 'metrics.json');
const FP_BEFORE = join(DIR, 'fingerprint-before.json');
const FP_AFTER = join(DIR, 'fingerprint-after.json');
const dist = (file) => pathToFileURL(join(ROOT, 'app/dist', file)).href;
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));

const ARGV = process.argv.slice(2);
const hasFlag = (name) => ARGV.includes(`--${name}`);
const MODE_RUN = hasFlag('run'), MODE_NO_KEY = hasFlag('no-key');
const ASSERT_RETRIEVAL = hasFlag('assert-retrieval');
const FP_BEFORE_MODE = hasFlag('fingerprint-before'), FP_AFTER_MODE = hasFlag('fingerprint-after');
if (!MODE_RUN && !MODE_NO_KEY && !FP_BEFORE_MODE && !FP_AFTER_MODE) {
  console.error('用法：--run [--assert-retrieval] | --no-key | --fingerprint-before | --fingerprint-after（见文件头）');
  process.exit(2);
}

/* ── 真盘指纹（只在 ROOT 下读，不写真盘） ─────────────────────────────── */
function fingerprintOf() {
  const ledger = [];
  const walk = (absDir, prefix) => {
    if (!existsSync(absDir)) return;
    for (const name of readdirSync(absDir)) {
      const p = join(absDir, name);
      if (statSync(p).isDirectory()) walk(p, `${prefix}${name}/`);
      else ledger.push([`${prefix}${name}`, createHash('sha256').update(readFileSync(p)).digest('hex')]);
    }
  };
  walk(join(ROOT, 'app/runtime'), 'app/runtime/');
  walk(join(ROOT, 'app/data'), 'app/data/');
  ledger.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const canonical = JSON.stringify(ledger);
  return { files: ledger.length, sha: createHash('sha256').update(canonical).digest('hex'), ledger };
}
function writeFingerprint(file, tag) {
  const fp = fingerprintOf();
  mkdirSync(DIR, { recursive: true });
  writeFileSync(file, `${JSON.stringify({ tag, root: ROOT, files: fp.files, sha: fp.sha, ledger: fp.ledger }, null, 2)}\n`, 'utf8');
  console.log(`[h113] fingerprint-${tag}: files=${String(fp.files)} sha=${fp.sha.slice(0, 16)}… → ${file}`);
  return fp;
}
if (FP_BEFORE_MODE) { writeFingerprint(FP_BEFORE, 'before'); process.exit(0); }
if (FP_AFTER_MODE) {
  const after = writeFingerprint(FP_AFTER, 'after');
  if (!existsSync(FP_BEFORE)) { console.error('[h113] 没有 fingerprint-before.json（先跑 --fingerprint-before）'); process.exit(1); }
  const before = readJson(FP_BEFORE);
  const diffs = [];
  const map = new Map(before.ledger);
  for (const [path, sha] of after.ledger) {
    if (!map.has(path)) diffs.push(`+ ${path}`);
    else if (map.get(path) !== sha) diffs.push(`~ ${path}`);
  }
  for (const [path] of before.ledger) if (!after.ledger.some(([p]) => p === path)) diffs.push(`- ${path}`);
  if (diffs.length === 0) { console.log('[h113] FINGERPRINT SAME（真盘 app/runtime＋app/data 前后相同）'); process.exit(0); }
  console.error(`[h113] FINGERPRINT DIFF（${String(diffs.length)} 处）：${diffs.slice(0, 5).join('｜')}${diffs.length > 5 ? '…' : ''}`);
  process.exit(1);
}

/* ── 密钥两跳（进程环境优先；缺时读 HKCU\Environment；值只进内存，绝不回显/落盘） ── */
function readUserEnvWin(name) {
  if (process.platform !== 'win32') return undefined;
  const reg = typeof process.env.SystemRoot === 'string' && process.env.SystemRoot !== '' ? join(process.env.SystemRoot, 'System32', 'reg.exe') : 'reg.exe';
  let out;
  try { out = spawnSync(reg, ['query', 'HKCU\\Environment', '/v', String(name)], { encoding: 'utf8' }); } catch { return undefined; }
  if (out.error !== undefined || out.status !== 0) return undefined;
  for (const line of String(out.stdout).split(/\r?\n/)) {
    if (!line.includes(String(name))) continue;
    const match = /REG_(?:SZ|EXPAND_SZ)\s+(.+)$/u.exec(line);
    if (match !== null) return match[1].trim();
  }
  return undefined;
}
const keyFromProcess = process.env.DSH_LLM_API_KEY && process.env.DSH_LLM_API_KEY !== '' ? process.env.DSH_LLM_API_KEY : undefined;
const keyFromUser = MODE_NO_KEY ? undefined : readUserEnvWin('DSH_LLM_API_KEY');
const effectiveKey = MODE_NO_KEY ? undefined : (keyFromProcess ?? keyFromUser);
const keySource = MODE_NO_KEY ? 'masked(--no-key)'
  : keyFromProcess !== undefined ? 'process-env'
  : keyFromUser !== undefined ? 'user-registry(HKCU\\Environment)'
  : 'absent';

/* ── dist 缺件即退（先于副本/服务） ─────────────────────────────── */
const NEED_DIST = ['adapters/ui-api-all.js', 'adapters/local-service.js', 'core/plugin/host.js', 'adapters/model/index.js',
  'adapters/model/http.js', 'core/reply.js', 'core/retrieval-round.js', 'core/subconscious/read-store.js', 'core/subconscious/product-wire.js',
  'core/subconscious/turn-write.js', 'core/snapshot.js', 'adapters/file-inputs.js', 'adapters/prompt-env.js',
  'core/protection/dimension-wall.js', 'core/injection.js', 'core/memory/growth.js', 'core/prompt/render.js',
  'adapters/snapshot-entry.js', 'adapters/turn-feed.js', 'core/memory/token-index.js'];
const missing = NEED_DIST.filter((file) => !existsSync(join(ROOT, 'app/dist', file)));
if (missing.length > 0) {
  console.error(`[h113] app/dist 缺件：${missing.join('、')}\n先跑：<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`);
  process.exit(2);
}

/* ── 模型环境（仪器层注入，报告里登记；key 见上） ─────────────────────────
 * DSH_LLM_MODEL＝路由表 modelEnv 覆盖口（adapters/model/routes.ts 的既有读点）；
 * DSH_API_MODEL_NAME＝统一调用层的模型名读点（adapters/prompt-env.ts 的既有读点）——
 * 不设它 ⇒ /turn 的 speech 走旧路（提示词里没有三工具块）⇒ 联调必须显式给。 */
process.env.DSH_LLM_MODEL = process.env.DSH_LLM_MODEL && process.env.DSH_LLM_MODEL !== '' ? process.env.DSH_LLM_MODEL : 'deepseek-flash';
process.env.DSH_API_MODEL_NAME = process.env.DSH_API_MODEL_NAME && process.env.DSH_API_MODEL_NAME !== '' ? process.env.DSH_API_MODEL_NAME : process.env.DSH_LLM_MODEL;
if (MODE_NO_KEY) delete process.env.DSH_LLM_API_KEY;
else if (effectiveKey !== undefined) process.env.DSH_LLM_API_KEY = effectiveKey; // 只进本进程内存

const nowSec = () => Math.floor(Date.now() / 1000);
const exceptions = [];
let uncaught = 0;
process.on('uncaughtException', (error) => { uncaught += 1; exceptions.push({ where: 'process:uncaughtException', message: String(error), stack: String(error?.stack ?? '').split('\n')[0] }); });
process.on('unhandledRejection', (reason) => { uncaught += 1; exceptions.push({ where: 'process:unhandledRejection', message: String(reason) }); });
const note = (where, error) => exceptions.push({ where, message: error instanceof Error ? error.message : String(error), stack: String(error instanceof Error ? (error.stack ?? '') : '').split('\n')[0] });
const msgOf = (error) => (error instanceof Error ? error.message : String(error));

/* ── 造云端模型（记录每次 HTTP 的状态码/耗时；不记头、不记体） ───────────── */
const adapters = await import(dist('adapters/model/index.js'));
const modelHttp = await import(dist('adapters/model/http.js'));
const httpCalls = [];
const baseHttp = modelHttp.createModelHttp();
const recordingPost = async (input) => {
  const t0 = Date.now();
  try {
    const response = await baseHttp.post(input);
    httpCalls.push({ status: response.status, ms: Date.now() - t0, bytes: response.body.length });
    return response;
  } catch (error) {
    httpCalls.push({ status: -1, ms: Date.now() - t0, error: msgOf(error) });
    throw error;
  }
};

/* ── --no-key：负控制（造路即红，HTTP 调用 0 次） ─────────────────────── */
if (MODE_NO_KEY) {
  try {
    // root＝真仓根（只读路由表）；此时副本尚未建，且本分支只验「缺密钥闸」，不发任何请求
    await adapters.createRouteModel({ root: ROOT, routeId: 'cloud-deepseek', purpose: 'chat', nowMilliseconds: () => Date.now(), post: recordingPost });
    console.error('[h113] 负控制失效：--no-key 下 createRouteModel 竟然成功（本仪器红）');
    process.exit(1);
  } catch (error) {
    const message = msgOf(error);
    if (!message.includes('model-key-missing')) {
      console.error(`[h113] --no-key 报错未点名 model-key-missing：${message.slice(0, 300)}`);
      process.exit(1);
    }
    console.error(`[h113] model-key-missing：${message}`);
    console.error(`[h113] HTTP 调用 ${String(httpCalls.length)} 次（缺密钥时连 Llm 都造不出来，不回退本地）`);
    process.exit(3);
  }
}

/* ── 建副本（从零；不预置 state.json）＋ chdir ─────────────────────────── */
rmSync(COPY, { recursive: true, force: true });
mkdirSync(join(COPY, 'app/runtime'), { recursive: true });
cpSync(join(ROOT, 'app/data'), join(COPY, 'app/data'), { recursive: true });
mkdirSync(DIR, { recursive: true });
process.chdir(COPY);

/* ── 产品模块（cwd＝副本） ───────────────────────────────────────── */
const { buildAllRoutes } = await import(dist('adapters/ui-api-all.js'));
const { startLocalService } = await import(dist('adapters/local-service.js'));
const { createPluginHost } = await import(dist('core/plugin/host.js'));
const { createHostHttpGet, createHostHttpPost } = await import(dist('adapters/http-post.js'));
const { composeReplyFromReadings } = await import(dist('core/reply.js'));
const { runRetrievalRound, retrievalToolsDeclaration, RETRIEVAL_REQUEST_MARK } = await import(dist('core/retrieval-round.js'));
const { readStoreReading } = await import(dist('core/subconscious/read-store.js'));
const { productSubconsciousDeps, productScopesOf, PRODUCT_SUBCONSCIOUS_STATE_FILE, PRODUCT_SUBCONSCIOUS_LOG_FILE, PRODUCT_WIRE_INTERRUPTED, PRODUCT_WIRE_SLEEP } = await import(dist('core/subconscious/product-wire.js'));
const { wireTurnEndWithReply } = await import(dist('core/subconscious/turn-write.js'));
const { readSnapshot, SNAPSHOT_FILE } = await import(dist('core/snapshot.js'));
const { readStateFile } = await import(dist('adapters/file-inputs.js'));
const { promptEnvOf } = await import(dist('adapters/prompt-env.js'));
const { createSemanticFilterFromModel, crossDimensionWall } = await import(dist('core/protection/dimension-wall.js'));
const { readSubconsciousState } = await import(dist('core/subconscious/state-file.js'));
const { DEFAULT_CONSTRAINT } = await import(dist('core/injection.js'));
const { loadGrowthParams } = await import(dist('core/memory/growth.js'));
const { loadEmotionDimensions } = await import(dist('core/prompt/render.js'));
const { runSnapshotTurn } = await import(dist('adapters/snapshot-entry.js'));
const { buildTurnFeed } = await import(dist('adapters/turn-feed.js'));
const tokenIndex = await import(dist('core/memory/token-index.js'));

/* ── 提示词记录（包一层 Llm；不记 Authorization、不记请求体） ───────────── */
const TOOLS_ANCHOR = String(retrievalToolsDeclaration()).split('\n')[0];
const TOOLS_HAS_THREE = ['心云', '认知层', '日记'];
const promptCalls = [];
function classifyKind(system) {
  if (system.includes('你是一位作家')) return 'speech';
  if (system.includes('只回答一个问题:【用户这段话】')) return 'wall';
  if (system.includes('恰好这六个键')) return 'appraisal';
  return 'other';
}
function memoryStateOf(system) {
  const title = '=== 六 她记得的事 ===';
  const at = system.indexOf(title);
  if (at === -1) return 'absent';
  const body = system.slice(at + title.length, at + title.length + 500);
  if (body.includes('【命中】')) return 'hits';
  if (body.includes('【最近】')) return 'recent';
  if (body.includes('（本轮无）')) return 'empty';
  return 'other';
}
function summarizeCalls(from, to) {
  return promptCalls.slice(from, to).map((call) => ({
    kind: call.kind, ms: call.ms, status: call.status, systemChars: call.systemChars,
    // 只有 speech 才有「统一层（带三工具块）vs 旧路」之分；其余 kind 不判（n/a）
    path: call.kind === 'speech' ? (call.tools !== null ? 'unified' : 'legacy') : 'n/a',
    tools: call.tools, toolsThree: call.toolsThree, memory: call.memory, replyChars: call.replyChars, error: call.error,
  }));
}
const routeModel = await adapters.createRouteModel({ root: COPY, routeId: 'cloud-deepseek', purpose: 'chat', nowMilliseconds: () => Date.now(), post: recordingPost });
const recordingLlm = {
  async complete(request) {
    const t0 = Date.now();
    const httpBefore = httpCalls.length;
    let text = null; let failure = null;
    try { text = await routeModel.llm.complete(request); return text; }
    catch (error) { failure = msgOf(error); throw error; }
    finally {
      const system = String(request.system ?? '');
      promptCalls.push({
        kind: classifyKind(system), ms: Date.now() - t0,
        status: httpCalls.length > httpBefore ? httpCalls[httpCalls.length - 1].status : null,
        systemChars: [...system].length,
        tools: system.includes(TOOLS_ANCHOR) ? TOOLS_ANCHOR : null,
        toolsThree: TOOLS_HAS_THREE.every((name) => system.includes(name)),
        memory: memoryStateOf(system),
        replyChars: text === null ? 0 : [...text].length,
        error: failure === null ? null : failure.slice(0, 300),
      });
    }
  },
};

/* ── 服务（产品真入口；真实钟） ───────────────────────────────────── */
const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: nowSec() }) };
const session = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
const serviceLogs = [];
const config = {
  host: createPluginHost({ nowEpochSeconds: nowSec }),
  statePath: 'app/runtime/state.json',
  irreversibleNotice: { text: '确认后不可改', frozenFile: 'team/spec-ui.md', frozenSha256: 'b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a' },
  extraction: readJson(join(COPY, 'app/data/extraction.sample-recorded.json')),
  registry: readJson(join(COPY, 'app/data/parameters.json')).parameters,
  independentSetCount: 32,
  session,
  llm: recordingLlm,
  clock,
  log: (line) => { if (!/sk-|Bearer|authorization/ui.test(String(line))) serviceLogs.push(String(line)); },
};
const service = await startLocalService({
  host: '127.0.0.1', port: 0, sessionToken: 'sess-h113', pairingCode: 'pair-h113',
  routes: buildAllRoutes({ ...config, serviceId: 'dsh-local-service', hosts: [], handshakePath: '/handshake', protocolVersion: 'v0.1' }),
});
const base = `http://127.0.0.1:${String(service.address().port)}`;
const rawGet = createHostHttpGet();
const rawPost = createHostHttpPost();
const get = async (p) => { const r = await rawGet(`${base}${p}`, { authorization: 'Bearer sess-h113' }); return { status: r.status, body: r.body }; };
const post = async (p, body) => { const r = await rawPost({ url: `${base}${p}`, headers: { 'content-type': 'application/json', authorization: 'Bearer sess-h113' }, body: JSON.stringify(body ?? {}) }); return { status: r.status, body: r.body }; };
const parse = (b) => { try { return typeof b === 'string' ? JSON.parse(b) : b; } catch { return null; } };
const abort = async (why) => {
  console.error(`[h113] ABORT: ${why}`);
  try { await service.close(); } catch { /* 已关 */ }
  process.exit(1);
};

console.log(`[h113] key=${keySource}${effectiveKey === undefined ? '' : ` len=${String(effectiveKey.length)}`}｜route=cloud-deepseek｜model=${process.env.DSH_LLM_MODEL}｜DSH_API_MODEL_NAME=${process.env.DSH_API_MODEL_NAME}`);

/* ── 从零建档（真实四步入口；台词/档案数据照抄 soak 仪器既定夹具） ───────── */
const archiveSample = readJson(join(COPY, 'app/data/archive.sample.json'));
const INIT_PROSE = '那年冬天，我在城外的旧屋子里住了两个月。\n\n她每天傍晚把窗关好，等楼下的车声散掉。\n\n后来我搬走了，屋子空了很久。';
const hs = await rawPost({ url: `${base}/handshake`, headers: { 'content-type': 'application/json', 'x-pairing-code': 'pair-h113' }, body: '{}' });
if (hs.status !== 200) await abort(`handshake=${String(hs.status)}`);
const arch = await post('/init/archive', {
  blocks: archiveSample.blocks,
  world: { nature: '山地', civ: '孤居', description: '城外一处旧屋子' },
  preset: { bits: 'RLRLLRLRLR' },
  archive: { name: '阿穗', self_claim: '我', birthday: '2005-11-02', user_name: '你', user_gender: '男', user_birth_month: '1993-06' },
  prose: INIT_PROSE,
});
if (arch.status !== 200) await abort(`init/archive=${String(arch.status)} ${String(arch.body).slice(0, 300)}`);
const comp = await post('/init/compile', {});
if (comp.status !== 200) await abort(`init/compile=${String(comp.status)} ${String(comp.body).slice(0, 300)}`);
const conf = await post('/init/confirm', { atEpochSeconds: nowSec() });
if (conf.status !== 200) await abort(`init/confirm=${String(conf.status)} ${String(conf.body).slice(0, 300)}`);
const opened = await get(`/app/open?lastSeenAt=${String(nowSec() - 86400)}&deadlineEpochSeconds=${String(nowSec() + 600)}&weekStartDay=1`);
if (opened.status !== 200) await abort(`app/open=${String(opened.status)} ${String(opened.body).slice(0, 300)}`);
console.log(`[h113] init: handshake=200 archive=${String(arch.status)} compile=${String(comp.status)} confirm=${String(conf.status)} open=${String(opened.status)}`);

/* ── 记忆读数小工具 ───────────────────────────────────────────── */
const SUB_STATE = 'app/runtime/subconscious/state.json';
function storeReading() {
  const mem = existsSync('app/runtime/memory.json') ? readJson('app/runtime/memory.json') : {};
  const sub = readStoreReading(SUB_STATE);
  const snapshot = existsSync('app/runtime/snapshot.json') ? readJson('app/runtime/snapshot.json') : {};
  return {
    atoms: Array.isArray(mem.atoms) ? mem.atoms.length : 0,
    entries: Array.isArray(mem.entries) ? mem.entries.length : 0,
    details: sub.details, senseGroups: sub.senseGroups, points: sub.points, scenes: sub.scenes,
    pointsByLevel: sub.pointsByLevel, readabilityRecords: sub.readabilityRecords, activatedSenseGroups: sub.activatedSenseGroups,
    turn: typeof snapshot.turn === 'number' ? snapshot.turn : null,
  };
}

/* ── 检索数据源（从副本真盘读） ────────────────────────────────────────
 * 心云切片＝产品持久面上**已落盘的记忆内容**的机械拼装（宿主侧组装，映射如实登记）：
 *   ① memory.json entries[]（长期库；服务路径建档后为空——run1 实测，报告登记）；
 *   ② 潜意识库 store.details[]（细节；`read-store.ts` 的口径＝入库句子，id/text/t 原样，tokens 现算）；
 *   ③ store.points[] 里 level==='concept' 的概念点（spec 心云描述「记忆细节／涌现／概念点」）。
 * 认知层＝无持久化（产品未接线 ⇒ 如实返空）；日记＝建档当日无（如实）。atoms（小抄）不进切片——登记为读数。 */
function retrievalSources() {
  const mem = existsSync('app/runtime/memory.json') ? readJson('app/runtime/memory.json') : {};
  const sub = readSubconsciousState(SUB_STATE);
  const ofEntry = (id, text, extra) => ({ id: String(id), text: String(text), tokens: tokenIndex.extractTokens(String(text)), ...extra });
  const entries = Array.isArray(mem.entries) ? mem.entries : [];
  const fromLibrary = entries
    .filter((entry) => typeof entry?.text === 'string' && entry.text !== '' && entry?.tier !== 'creed')
    .map((entry) => ofEntry(entry.id ?? '', entry.text, {
      ...(typeof entry.weight === 'number' ? { weight: entry.weight } : {}),
      at: typeof entry.createdAtEpochSeconds === 'number' ? entry.createdAtEpochSeconds : (typeof entry.at === 'number' ? entry.at : undefined),
      lastAt: typeof entry.lastUsedAtEpochSeconds === 'number' ? entry.lastUsedAtEpochSeconds : (typeof entry.lastAt === 'number' ? entry.lastAt : undefined),
      arousal: typeof entry.arousal === 'number' ? entry.arousal : undefined,
      activation: typeof entry.activation === 'number' ? entry.activation : undefined,
      recallCount: typeof entry.useCount === 'number' ? entry.useCount : (typeof entry.recallCount === 'number' ? entry.recallCount : undefined),
      feeling: Array.isArray(entry.feeling) ? entry.feeling : undefined,
      tier: entry.tier === 'long' ? 'long' : undefined,
    }));
  const fromDetails = sub.store.details
    .filter((detail) => typeof detail?.text === 'string' && detail.text !== '')
    .map((detail) => ofEntry(detail.id, detail.text, {
      at: typeof detail.t === 'number' ? detail.t : undefined,
      lastAt: typeof detail.t === 'number' ? detail.t : undefined,
      ...(typeof detail.weight === 'number' ? { weight: detail.weight } : {}),
    }));
  const fromConcepts = sub.store.points
    .filter((point) => point?.level === 'concept' && typeof point.text === 'string' && point.text !== '')
    .map((point) => ofEntry(point.id, point.text, {}));
  const memories = [...fromLibrary, ...fromDetails, ...fromConcepts];
  return {
    sources: {
      memories,
      memoryOptions: { now: nowSec() },
      cognition: { state: null },
      diary: [],
      sealedDates: [],
    },
    slice: { library: fromLibrary.length, details: fromDetails.length, concepts: fromConcepts.length, total: memories.length },
    memoryTexts: memories.map((entry) => `${entry.id}｜${[...entry.text].slice(0, 40).join('')}`),
  };
}

/* ── 轮计划（5 轮；用户台词＝仪器测试输入，非产品文案；第 3 轮问**本轮旧事**逼检索） ──
 * run1 实测：第 3 轮初版台词「你还记得那年冬天，我们在城外住的那间旧屋子吗？」被产品次元壁拒
 * （s15 判「越界」⇒ 回「用户的消息被世界拒绝了。」；磁带 `transcript-run1-wall-refused.md`）。
 * 该拒判作为**次元壁观察**保留在本仪器（见轮后 wallProbe）；第 3 轮改问**本轮对话里的旧事**
 * （第 2 轮告诉过她的猫名——第一相位提示词无记忆段 ⇒ 她要答上来只能检索）。
 * A2 实测：温和问法（「你还记得…吗」）她诚实答「没记住」而不查 ⇒ 台词再收紧为**明确回忆考题**
 * （答不上来在她的人设里是失职 ⇒ 查工具才是体面出路）；若仍不查 ⇒ B3 如实判红，不硬凑。
 * A3 实测：考题问法她**幻觉硬猜**（「是叫团子吗」——提示词无对话历史段，答案其实就在心云切片里）
 * 仍不发〔检索〕⇒ A4 台词改为**点名工具**（用户口语「你那边不是能查吗／翻翻心云」；这仍是她自己发
 * 请求行，产品没有自动检索）。三种问法的差别与结果都进报告：自发检索若 0 次，是产品行为读数，不是仪器坏。
 * A4 实测：她**谎称已查**（「我翻过了，心云里没有这一条」——一次请求行都没发）。⇒ A5 只为验证
 * **检索闭环本身**（解析→工具→②回灌→after-retrieval 相位，四次跑全没走到）：台词逐字复述协议形态
 * （关键词仍由她自选）。这是**诱导检索**，不是自发检索——报告分开记账，B3 判据若靠 A5 过，须点名这一点。 */
const ROUNDS = [
  { id: 1, kind: 'turn', sentence: '我回来了。今天想跟你说说话。' },
  { id: 2, kind: 'turn', sentence: '我今天在公司楼下捡到一只小猫，黑色的，我给它取名叫小煤球。' },
  { id: 3, kind: 'retrieval', sentence: '现在别猜也别装——按你工具说明里的查法，单独写一行〔检索〕心云｜<关键词> 去查，查完把猫名告诉我。' },
  { id: 4, kind: 'turn', sentence: '小煤球现在就趴在我腿上打呼噜。' },
  { id: 5, kind: 'turn', sentence: '今天就先聊到这儿吧，晚安。' },
];
/** 次元壁观察的问句（run1 第 3 轮初版台词，建档前旧事）：孤立判一次，不进对话轮。 */
const WALL_PROBE_SENTENCE = '你还记得那年冬天，我们在城外住的那间旧屋子吗？';
const hasCJK = (text) => /[\u4e00-\u9fff]/u.test(text);

const roundRecords = [];
let retrievalEvidence = null;
let unretrievedTurnMarks = [];

/* ── 第 3 轮：脚本扮宿主驱动检索回合（产品件：runSnapshotTurn＋composeReplyFromReadings＋runRetrievalRound） ── */
async function retrievalRound(sentence) {
  const state = readStateFile('app/runtime/state.json');
  const wireWorld = readSnapshot(SNAPSHOT_FILE, clock).world;
  const deadlineEpoch = nowSec() + 900;
  const promptEnv = promptEnvOf({ cacheRoot: 'app/runtime/cache', nowMilliseconds: () => Date.now() });
  const deadline = { __kind: 'timestamp', epochSeconds: deadlineEpoch };
  const feed = buildTurnFeed({ statePath: 'app/runtime/state.json', session, state, atEpochSeconds: nowSec() });
  const turnRun = await runSnapshotTurn(
    {
      clock,
      semantic: createSemanticFilterFromModel(recordingLlm, deadlineEpoch, promptEnv ?? undefined),
      appraisal: { llm: recordingLlm, ...(promptEnv === null ? {} : { prompts: promptEnv }) },
      subconscious: productSubconsciousDeps(productScopesOf(wireWorld)),
    },
    { archive: session.archive, state, sentence, constraint: DEFAULT_CONSTRAINT, deadline, ...(feed.window === undefined ? {} : { window: feed.window }) },
  );
  const TURN = { archive: session.archive, sentence, constraint: DEFAULT_CONSTRAINT };
  const baseOpts = {
    memoryMaterial: turnRun.result.memoryMaterial ?? null,
    awareness: turnRun.result.awareness ?? null,
    ...(promptEnv === null ? {} : { prompts: promptEnv }),
  };
  const mark1 = promptCalls.length;
  const first = await composeReplyFromReadings(turnRun.result.readings, recordingLlm, TURN, { ...baseOpts, cycle: { phase: 'first' } });
  const phase1Calls = summarizeCalls(mark1, promptCalls.length);
  const { sources, memoryTexts } = retrievalSources();
  const retrieval = runRetrievalRound(first.text, sources);
  const mark2 = promptCalls.length;
  let second = null; let phase2Calls = [];
  if (retrieval.calls > 0 || retrieval.rejected.length > 0) {
    second = await composeReplyFromReadings(turnRun.result.readings, recordingLlm, TURN, { ...baseOpts, cycle: { phase: 'after-retrieval', retrieved: retrieval.block } });
    phase2Calls = summarizeCalls(mark2, promptCalls.length);
  }
  const finalText = second !== null ? second.text : first.text;
  wireTurnEndWithReply({
    stateFile: PRODUCT_SUBCONSCIOUS_STATE_FILE,
    now: turnRun.result.subconscious?.now ?? nowSec(),
    userSentence: sentence,
    herWords: finalText,
    scopes: productScopesOf(wireWorld),
    interrupted: PRODUCT_WIRE_INTERRUPTED,
    activatedThisRound: [],
    logFile: PRODUCT_SUBCONSCIOUS_LOG_FILE,
    growthParams: loadGrowthParams(),
    emotionDimensions: loadEmotionDimensions(),
    ...(PRODUCT_WIRE_SLEEP === null ? {} : { sleep: PRODUCT_WIRE_SLEEP }),
  });
  return {
    kind: 'retrieval', sentence,
    refusal: first.refusal || (second !== null && second.refusal), silent: first.text === '' && finalText === '',
    phase1: { reply: first.text, calls: phase1Calls },
    retrieval: {
      requests: retrieval.requests.map((r) => ({ tool: r.tool, query: r.query, raw: r.raw })),
      rejected: retrieval.rejected,
      calls: retrieval.calls,
      blockText: retrieval.block.text,
      empties: retrieval.empties,
      toolProducts: retrieval.toolProducts.map((p) => ({
        tool: p.tool, query: p.query, hits: p.hits.length, empty: p.empty, emptyReason: p.emptyReason,
        firstHit: p.hits.length > 0 ? { id: p.hits[0].id, text: [...p.hits[0].text].slice(0, 40).join('') } : null,
      })),
    },
    phase2: second === null ? null : { reply: second.text, calls: phase2Calls },
    finalReply: finalText,
    memorySlice: memoryTexts,
  };
}

/* ── 跑轮 ─────────────────────────────────────────────────────── */
for (const round of ROUNDS) {
  const storeBefore = storeReading();
  const callMark = promptCalls.length;
  const t0 = Date.now();
  let record;
  try {
    if (round.kind === 'turn') {
      const response = await post('/turn', { sentence: round.sentence, deadlineEpochSeconds: nowSec() + 900 });
      const ms = Date.now() - t0;
      const result = parse(response.body)?.result ?? {};
      const reply = typeof result.response === 'string' ? result.response : null;
      const calls = summarizeCalls(callMark, promptCalls.length);
      const speech = calls.filter((c) => c.kind === 'speech').at(-1) ?? null;
      // 产品入口不解析〔检索〕行：台词里若带请求标记，登记为「未回灌的检索请求」（D-4 缺口的可见证据）
      let strayRetrieval = null;
      if (reply !== null && reply.includes(RETRIEVAL_REQUEST_MARK)) {
        const { sources } = retrievalSources();
        const rr = runRetrievalRound(reply, sources);
        strayRetrieval = { calls: rr.calls, requests: rr.requests.map((r) => ({ tool: r.tool, query: r.query })), toolProducts: rr.toolProducts.map((p) => ({ tool: p.tool, query: p.query, hits: p.hits.length, empty: p.empty })) };
        unretrievedTurnMarks.push({ round: round.id, strayRetrieval });
      }
      record = {
        id: round.id, kind: 'turn', sentence: round.sentence, status: response.status, ms,
        reply, replyChars: reply === null ? 0 : [...reply].length, hasCJK: reply !== null && hasCJK(reply),
        refusal: result.reply?.refusal === true, pendingEvents: Array.isArray(result.pendingEvents) ? result.pendingEvents.length : null,
        modelCalls: calls, speechPrompt: speech, strayRetrieval,
        error: response.status === 200 ? null : String(response.body).slice(0, 300),
      };
    } else {
      const outcome = await retrievalRound(round.sentence);
      const ms = Date.now() - t0;
      retrievalEvidence = outcome;
      record = {
        id: round.id, kind: 'retrieval', sentence: round.sentence,
        status: (outcome.phase1.calls.filter((c) => c.kind === 'speech').at(-1) ?? { status: -1 }).status,
        ms,
        reply: outcome.finalReply, replyChars: [...outcome.finalReply].length, hasCJK: hasCJK(outcome.finalReply),
        refusal: outcome.refusal, silent: outcome.silent,
        phase1: outcome.phase1, retrieval: outcome.retrieval, phase2: outcome.phase2, memorySlice: outcome.memorySlice,
        modelCalls: summarizeCalls(callMark, promptCalls.length),
        speechPrompt: (outcome.phase1.calls.filter((c) => c.kind === 'speech').at(-1) ?? null),
        error: null,
      };
    }
  } catch (error) {
    note(`round${String(round.id)}`, error);
    record = { id: round.id, kind: round.kind, sentence: round.sentence, status: -1, ms: Date.now() - t0, error: msgOf(error).slice(0, 400) };
  }
  record.storeDelta = (() => {
    try {
      const after = storeReading(); const d = {};
      for (const key of ['atoms', 'entries', 'details', 'points']) d[key] = after[key] - storeBefore[key];
      return d;
    } catch (error) { note(`round${String(round.id)}:storeReading`, error); return undefined; }
  })();
  roundRecords.push(record);
  const line = record.kind === 'turn'
    ? `[h113] round=${String(record.id)} kind=turn status=${String(record.status)} ms=${String(record.ms)} replyChars=${String(record.replyChars)} hasCJK=${record.hasCJK ? 'yes' : 'no'}${record.speechPrompt === null || record.speechPrompt === undefined ? '' : ` path=${record.speechPrompt.path} tools=${record.speechPrompt.tools !== null ? 'yes' : 'no'} memory=${record.speechPrompt.memory}`}`
    : `[h113] round=3 kind=retrieval status=${String(record.status)} ms=${String(record.ms)} replyChars=${String(record.replyChars)} retrieval_calls=${String(record.retrieval?.calls ?? -1)} queries=${(record.retrieval?.requests ?? []).map((r) => r.query).join(';') || '（无）'} hits=${(record.retrieval?.toolProducts ?? []).map((p) => String(p.hits)).join(';') || '（无）'}`;
  console.log(line);
}

/* ── 次元壁观察（孤立判一次，不进对话轮；run1 第 3 轮台词被判「越界」的复现观测） ──
 * 与 /turn 同一实现体：crossDimensionWall＋createSemanticFilterFromModel（category 同产品缺省『其它』）。
 * 只产观测读数（result/code/semantic），不写任何库；失败也只记异常表，不影响轮判据。 */
let wallProbe = null;
try {
  const probeEnv = promptEnvOf({ cacheRoot: 'app/runtime/cache', nowMilliseconds: () => Date.now() });
  const probeDeadline = nowSec() + 900;
  const decision = await crossDimensionWall(
    { category: '其它', payload: WALL_PROBE_SENTENCE, atEpochSeconds: probeDeadline },
    { semantic: createSemanticFilterFromModel(recordingLlm, probeDeadline, probeEnv ?? undefined) },
  );
  wallProbe = { sentence: WALL_PROBE_SENTENCE, result: decision.result, code: decision.code, semantic: decision.semantic };
} catch (error) {
  note('wallProbe', error);
  wallProbe = { sentence: WALL_PROBE_SENTENCE, error: msgOf(error).slice(0, 300) };
}
console.log(`[h113] wallProbe: ${String(wallProbe.result ?? 'error')}｜${String(wallProbe.code ?? wallProbe.error ?? '')}`);

/* ── 收尾读数 ─────────────────────────────────────────────────── */
let finalStore = null;
try { finalStore = storeReading(); } catch (error) { note('final:storeReading', error); }
let memoryTexts = [];
try { memoryTexts = retrievalSources().memoryTexts; } catch (error) { note('final:retrievalSources', error); }
const kindCounts = {};
for (const call of promptCalls) kindCounts[call.kind] = (kindCounts[call.kind] ?? 0) + 1;
const httpStatuses = httpCalls.map((call) => call.status);
try { await service.close(); } catch (error) { note('service.close', error); }

const metrics = {
  runId: 'H113-it', at: new Date().toISOString(),
  env: { keySource, keyLen: effectiveKey === undefined ? null : effectiveKey.length, route: 'cloud-deepseek', model: process.env.DSH_LLM_MODEL, promptModelEnv: process.env.DSH_API_MODEL_NAME, copy: COPY },
  rounds: roundRecords, retrievalEvidence, unretrievedTurnMarks, wallProbe,
  store: finalStore, memorySlice: memoryTexts,
  modelCalls: { total: promptCalls.length, kinds: kindCounts, http: { count: httpCalls.length, statuses: httpStatuses, errorCount: httpCalls.filter((c) => c.status !== 200).length } },
  exceptions, uncaught,
};
writeFileSync(METRICS, `${JSON.stringify(metrics, null, 2)}\n`, 'utf8');

/* ── transcript（细节全录：回复原文、检索请求/命中、异常） ─────────────── */
const t = [];
t.push('# H113 整体联调 transcript（云端 deepseek-flash · 副本从零建档 · 5 轮）', '',
  `- 副本：\`${COPY}\`（真盘只读；服务与产品写盘全在副本）`,
  `- 模型：route=cloud-deepseek（显式点名）｜DSH_LLM_MODEL=${process.env.DSH_LLM_MODEL}｜DSH_API_MODEL_NAME=${process.env.DSH_API_MODEL_NAME}（仪器层注入，报告登记）`,
  `- key：${keySource}${effectiveKey === undefined ? '' : `（len=${String(effectiveKey.length)}；值不落盘不回显）`}`,
  `- 检索数据源：心云＝副本 memory.json entries[]（建档散文切出）；认知层＝无持久化（如实）；日记＝建档当日无（如实）。atoms（小抄）不在三工具检索面——登记为读数。`,
  `- 模型调用：${String(promptCalls.length)} 次（${Object.entries(kindCounts).map(([k, v]) => `${k}=${String(v)}`).join('／') || '无'}）；HTTP：${String(httpCalls.length)} 次，状态 ${[...new Set(httpStatuses)].join('/') || '无'}`, '');
for (const record of roundRecords) {
  t.push(`## 轮 ${String(record.id)}（${record.kind === 'turn' ? '产品入口 /turn' : '脚本扮宿主·检索回合'}）`, '',
    `- 用户：${record.sentence}`,
    `- 状态 ${String(record.status)}｜耗时 ${String(record.ms)}ms｜回复 ${String(record.replyChars)} 字${record.hasCJK ? '（含中文）' : ''}${record.refusal ? '｜【拒绝】' : ''}${record.silent ? '｜【静默】' : ''}`,
    `- 她：${record.reply ?? `（无回复：${String(record.error ?? '?')}）`}`);
  if (record.kind === 'turn') {
    if (record.speechPrompt !== null && record.speechPrompt !== undefined) {
      t.push(`- speech prompt：${String(record.speechPrompt.systemChars)} 字｜路=${record.speechPrompt.path}｜三工具说明=${record.speechPrompt.tools !== null ? `在（${record.speechPrompt.toolsThree ? '三工具名齐' : '缺工具名'}）` : '不在'}｜记忆段=${record.speechPrompt.memory}`);
    } else t.push('- speech prompt：（本轮没有 speech 类模型调用）');
    if (record.modelCalls !== undefined) t.push(`- 模型调用：${record.modelCalls.map((c) => `${c.kind}@${String(c.status)}(${String(c.ms)}ms)`).join(' ') || '无'}`);
    if (record.strayRetrieval !== null && record.strayRetrieval !== undefined) t.push(`- ⚠️ 台词带〔检索〕行但产品入口未回灌（D-4）：${JSON.stringify(record.strayRetrieval)}`);
    if (record.error !== null) t.push(`- 错误体：${record.error}`);
  } else if (record.retrieval !== undefined) {
    t.push(`- phase1（first，无记忆段）：${record.phase1.reply}`, ...(record.phase1.calls ?? []).map((c) => `  - call ${c.kind}@${String(c.status)} ${String(c.ms)}ms ${String(c.systemChars)}字 tools=${c.tools !== null ? '在' : '不在'} memory=${c.memory}`));
    t.push(`- 她的检索请求（${String(record.retrieval.calls)} 次）：${record.retrieval.requests.map((r) => r.raw).join(' ｜ ') || '（没发）'}${record.retrieval.rejected.length > 0 ? `｜被拒：${JSON.stringify(record.retrieval.rejected)}` : ''}`);
    for (const p of record.retrieval.toolProducts) t.push(`  - ${p.tool}「${p.query}」⇒ ${p.empty ? `空（${p.emptyReason}）` : `${String(p.hits)} 命中（首条 ${p.firstHit?.id}｜${p.firstHit?.text}）`}`);
    t.push(`- ② 回灌块：${record.retrieval.blockText.split('\n').join(' ⏎ ') || '（空）'}`);
    if (record.phase2 !== null) { t.push(`- phase2（after-retrieval）：${record.phase2.reply}`, ...(record.phase2.calls ?? []).map((c) => `  - call ${c.kind}@${String(c.status)} ${String(c.ms)}ms ${String(c.systemChars)}字 tools=${c.tools !== null ? '在' : '不在'} memory=${c.memory}`)); }
    else t.push('- phase2：未跑（她没发检索请求，无 ② 可回灌）');
    t.push(`- 心云切片（entries[]）：${record.memorySlice.length === 0 ? '（空）' : ''}`, ...record.memorySlice.map((line) => `  - ${line}`));
  } else {
    t.push(`- 检索回合未完成：${String(record.error ?? '?')}`);
  }
  t.push(`- 库增量：atoms Δ${String(record.storeDelta?.atoms ?? '?')}｜entries Δ${String(record.storeDelta?.entries ?? '?')}｜细节 Δ${String(record.storeDelta?.details ?? '?')}｜点 Δ${String(record.storeDelta?.points ?? '?')}`, '');
}
const fs = finalStore ?? { atoms: null, entries: null, turn: null, details: null, senseGroups: null, points: null, pointsByLevel: { sense: null, sentence: null, concept: null }, scenes: null, readabilityRecords: null, activatedSenseGroups: null };
t.push('## 次元壁观察（孤立判·不进对话轮）', '',
  `- 问句：${WALL_PROBE_SENTENCE}`,
  `- 裁定：${String(wallProbe?.result ?? 'error')}｜code=${String(wallProbe?.code ?? '—')}｜semantic=${String(wallProbe?.semantic ?? '—')}${wallProbe?.error !== undefined ? `｜error=${String(wallProbe.error)}` : ''}`, '');
t.push('## 末读数', '',
  `- memory.json：atoms=${String(fs.atoms)}｜entries=${String(fs.entries)}｜snapshot.turn=${String(fs.turn)}`,
  `- 潜意识（产品读口 read-store）：细节=${String(fs.details)}｜意群=${String(fs.senseGroups)}｜点=${String(fs.points)}（意群层 ${String(fs.pointsByLevel.sense)}／整句层 ${String(fs.pointsByLevel.sentence)}／概念层 ${String(fs.pointsByLevel.concept)}）｜云=${String(fs.scenes)}`,
  `- 可读度：台账 ${String(fs.readabilityRecords)} 条｜被点亮（activationCount>0）${String(fs.activatedSenseGroups)} 条`,
  `- 异常 ${String(exceptions.length)} 条｜未捕获 ${String(uncaught)}`, ...exceptions.map((e) => `  - [${e.where}] ${String(e.message).slice(0, 200)}｜${e.stack ?? ''}`), '');
writeFileSync(TRANSCRIPT, `${t.join('\n')}\n`, 'utf8');

console.log(`[h113] store: atoms=${String(fs.atoms)} entries=${String(fs.entries)} details=${String(fs.details)} points=${String(fs.points)}(sense=${String(fs.pointsByLevel.sense)}/sentence=${String(fs.pointsByLevel.sentence)}/concept=${String(fs.pointsByLevel.concept)}) readability=${String(fs.readabilityRecords)}/activated=${String(fs.activatedSenseGroups)} turn=${String(fs.turn)}`);
console.log(`[h113] model: calls=${String(promptCalls.length)} kinds=${JSON.stringify(kindCounts)} http=${String(httpCalls.length)} statuses=${[...new Set(httpStatuses)].join('/') || '无'}`);
console.log(`[h113] exceptions=${String(exceptions.length)} uncaught=${String(uncaught)}`);
console.log(`[h113] transcript=${TRANSCRIPT}`);
console.log(`[h113] metrics=${METRICS}`);

if (uncaught > 0) { console.error(`[h113] FAIL：未捕获异常 ${String(uncaught)} 条`); process.exit(1); }
if (ASSERT_RETRIEVAL) {
  const calls = retrievalEvidence?.retrieval?.calls ?? 0;
  if (calls < 1) { console.error('[h113] ASSERT-RETRIEVAL FAIL：她一次检索都没发起（第 3 轮 phase1 没发〔检索〕行）'); process.exit(1); }
  console.log(`[h113] ASSERT-RETRIEVAL PASS：retrieval_calls=${String(calls)} queries=${(retrievalEvidence.retrieval.requests ?? []).map((r) => r.query).join(';')}`);
}
console.log('[h113] RUN DONE');
process.exit(0);
