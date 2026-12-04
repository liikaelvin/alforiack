#!/usr/bin/env node
/**
 * app/scripts/gate.mjs —— **G4 门禁串联**（二十七步；任一步红 ⇒ exit 1；末行 `GATE PASS` / `GATE FAIL`）
 *
 * ## 它挡什么
 * 「三道门禁都造好了，但没人把它们串起来，于是谁都可以只跑绿的那一道交差」。
 * 本件是**唯一的完成口径执行器**：一次调用按固定顺序跑完
 *
 *   S1 `check-deps.mjs`（G3 依赖）→ S2 `tsc -p app/tsconfig.build.json`（构建）→
 *   S3 `check-routes.mjs`（G2 路由装配）→ **S3b `check-snapshot.mjs`（G5 断面完整性）** → S4 `smoke-chain.mjs`（G1 全链冒烟）
 *   → **S5 `check-model-routes`（模型路由配置自检，`app/data/model-routes.json`；M4 追加）**
 *   → **S6 `check-layers.mjs`（分层：模块之间禁止 import 实现；A1／h33 追加）**
 *   → **S7 `check-ui.mjs`（UI 首屏＋外壳页）** → **S8 `check-archive-switch.mjs`（换档案不重启）**
 *   → **S9 `check-memory-chain.mjs`（记忆块哈希链：追加不可改、断链必红；memory-v2 追加）**
 *   → **S10 `check-memory-record.mjs`（行式剧本：行类型即标签、追加不覆写）**
 *   → **S11 `check-memory-log-block.mjs`（提示词读法：块头行、7 天滚动窗口、无摘要句）**
 *   → **S12 `check-memory-reasoning.mjs`（思维链落料：不进台词、不给用户看）**
 *   → **S13 `check-memory-recall-window.mjs`（按块开窗：块键命中、预算、排序口径如实）**
 *   → **S14 `check-memory-score.mjs`（词元评分：同一输入同一排序；权重未定不许写死）**
 *   → **S15 `check-memory-recall-round.mjs`（按块开窗接进检索往返；没开检索就不改行为）**
 *   → **S16 `check-memory-record-e2e.mjs`（剧本真端到端：读 S4 冒烟那一轮的落盘，五类行齐全、不许批量重复）**
 *   → **S17 `check-memory-retrieval-slice.mjs`（检索切片兼容 `event` 形：真库 128/128 进切片）**
 *   → **S18 `h311-topic-store-check.mjs`（话题库持久化＋块链落盘：往返／重启／坏文件／块带分落盘）**
 *
 * 二十七步**各自**是独立判据（各有负控制、各有绝对路径读数）；本件不重写它们的任何判据，
 * 只做三件事：**顺序**、**退出码传播**、**末行一句话结论**。
 *
 * ## 判据（任一红即 exit 1）
 * - **G4.1 顺序固定**：S1→S2→S3→S3b→S4→S5→S6→S7→S8→S9→S10→S11→S12→S13→S14→S15→S16→S17→S18，不可重排、不可跳过。`--all` 只影响「红了之后是否继续」，
 *   不影响顺序；`--all` 下**仍以**「任一步红 ⇒ 整门红」为准。
 * - **G4.2 退出码传播**：每步以 `spawnSync` 的 `status` 为准；非 0 ⇒ 该步红。
 *   超时（`ETIMEDOUT`）与信号终止（`status===null`）**一律算红**，不许当绿。
 * - **G4.3 缺件即红**：`<root>/app/node_modules/typescript/lib/tsc.js`（或 `.pnpm` 里的同件）找不到
 *   ⇒ S2 直接红（不静默跳过、不调别的编译器顶替）。
 * - **G4.4 末行**：末行必须是 `GATE PASS` 或 `GATE FAIL`（唯一允许的两种结尾）；
 *   失败时上一行给出 `GATE FAIL at S<n> <name>`，再上一行给出该步的**原始退出码**。
 *   `GATE PASS` **只在二十七步全部 exit 0（且都真跑过）时**打印。
 * - **G4.5 不写真实运行态**：S3／S3b／S4 由本件显式指到 `_tmp/g4/route-run`、`_tmp/g4/snapshot-run`、
 *   `_tmp/g4/smoke-run`，真实 `app/runtime/*` 不被这三步写（S3b 的「新建断面」在副本里做，真盘断面只读）；
 *   S2 会写 `app/dist`（构建产物，见 RULES §2「改 app/src 当轮末尾自建」）。
 * - **G4.6 S5 模型路由配置自检（M4 追加，只读不写）**：读 `<root>/app/data/model-routes.json`，判**结构**与**额度必齐**：
 *   ①文件在、是合法 JSON、`kind==='model-routes'`；②`defaultRoute` 指向表内路由且仍为 `local-8089`（默认不变）；
 *   ③三条路由 `local-8089`／`cloud-deepseek`／`hybrid` 都在，`kind` 合法，`purposes` 非空；
 *   ④每条 `limits` 三处额度**必齐且为正整数**（`inputBudgetChars`／`reserveChars`／`maxReplyChars`），
 *   且 `limitsTier` 必须是 `local`／`cloud`；⑤`hybrid` 的 `compose.chat`／`compose.background` 指向已存在的路由，
 *   且其平坦字段（`endpoint`／`model`／`apiKeyEnv`／`limits`）与被组合的对话腿**逐字相等**。
 *   **`apiKeyEnv` 指向的环境变量是否存在：只报不判红**（本机可能没配；缺密钥是运行时的 `model-key-missing`，
 *   不是配置错误）。**只打印变量名与 PRESENT/ABSENT，绝不打印密钥值。**
 *   本步是**只读自检**：不碰网络、不写盘、不启动服务，故可放在链尾复用（不占真实运行态）。
 * - **G4.7 S6 分层门禁（A1／h33 追加，只读）**：跑 `<root>/app/scripts/check-layers.mjs --root <root>`，
 *   判据**不重写**：脚本自己的红线（模块↔模块、模块→潜意识库、潜意识库→模块、core 库→模块、
 *   扫描面内值 import `main.ts`）一条都不在本件复述；本件只传播它的退出码（非 0 ⇒ S6 红 ⇒ GATE FAIL）。
 *   `--root` 显式传给脚本，保证 `--root <副本>` 时 S6 扫的是**那个副本**，不是本件所在仓库。
 *   S6 只在尾部读源码、不写盘、不起服务。
 *
 * ## 负控制（`--neg-control`；证明本件**能红也能绿**，不是恒绿也不是恒红）
 * 在 `_tmp/g4/neg/` 下造**假根**（各含 `app/scripts/{check-deps,check-routes,check-snapshot,smoke-chain,check-layers}.mjs`
 * 与 `app/node_modules/typescript/lib/tsc.js` 的桩；桩只做两件事：往 `GATE_NC_MARK` 追加自己的步名、按预设退出码退出；
 * 另写一份**合法的** `app/data/model-routes.json` 供 S5 内联自检读），
 * 再用 `--root` 把**本件自己**跑上去，看它的结论是否随桩的退出码变：
 * - **NC-1 S1 红**：桩 S1 exit 1 ⇒ 必须 `GATE FAIL` exit 1，且 S2／S3／S3b／S4／S5／S6 **一个都没跑**（fail-fast 真停）。
 * - **NC-2 S3 红**：桩 S1／S2 绿、S3 exit 1 ⇒ 必须 `GATE FAIL` exit 1，且 S3b／S4／S5／S6 **没跑**、S2 **跑过**。
 * - **NC-3 全绿**：桩全 0 ＋ 合法路由表 ⇒ 必须 `GATE PASS` exit 0，且**二十七步按序全跑**。
 * - **NC-4 S3b 红**：桩 S1／S2／S3 绿、S3b exit 1 ⇒ 必须 `GATE FAIL` exit 1，且 S4／S5／S6 **没跑**
 *   （证明 S3b 这一步真的挂在链上，不是摆设）。
 * - **NC-5 S5 红**：桩 S1／S2／S3／S3b／S4 全绿、假根里的 `model-routes.json` **结构坏**（缺 `limits`）⇒
 *   必须 `GATE FAIL at S5 check-model-routes` exit 1，且 S5 **真跑过**（证明这一步也挂在链上、能红不是恒绿）。
 * - **NC-6 S6 红**：桩 S1–S5 全绿、桩 S6（check-layers）exit 1 ⇒ 必须 `GATE FAIL at S6 check-layers` exit 1，
 *   且 S6 **真跑过**（证明分层这一步挂在链尾、能红不是恒绿）。
 * - **NC-9 S9 红**：桩 S1–S8 全绿、桩 S9（check-memory-chain）exit 1 ⇒ 必须 `GATE FAIL at S9` exit 1，
 *   且 S9 **真跑过**（证明记忆块链这一步挂在链尾、能红不是恒绿）。
 * 二十七条都对（NC-1…NC-27）⇒ 打印 `GATE NEG CONTROL PASS` 且 exit 0；任一条不对 ⇒ 本件自身失效，exit 1。
 * 负控制**不碰真实仓库**（不改 `node_modules`、不跑真 tsc、不起真服务），可与其它门禁并行。
 *
 * ## 数的来源（不新造）
 * - 步骤超时：S1／S2／S3／S3b `600000ms`、S4 `900000ms`——只是**子进程看门狗**，不是判据阈值；
 *   取 600/900 的理由：产品侧 `ui-shell.ts` 的 `HOST_TURN_BUDGET_SECONDS = 600` 是单轮预算，S4 含一次真模型
 *   调用 + 真初始化，故留 1.5 倍余量。任何一步真跑到这个数＝挂死，判红是对的。
 * - 构建命令：`<node> <tsc.js> -p <root>/app/tsconfig.build.json`（与任务简报的构建口径同一份，不另立）。
 *
 * 用法（cwd 任意）：
 *   node app/scripts/gate.mjs                 # 串联二十七步；遇红即停（缺省 fail-fast）
 *   node app/scripts/gate.mjs --all           # 二十七步全跑（红了也继续），结论仍按「任一步红 ⇒ GATE FAIL」
 *   node app/scripts/gate.mjs --neg-control   # 只跑负控制（NC-1 … NC-22）
 *   node app/scripts/gate.mjs --root <dir>    # 指定工作区根（负控内部用；排障时也可指向副本）
 * 退出码：0＝门绿（且负控模式下二十七条都真红/真绿）；1＝任一步红，或本件自身失效。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(HERE, '..', '..');
const SELF = fileURLToPath(import.meta.url);
const argOf = (name, fallback = null) => {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 || process.argv[at + 1] === undefined ? fallback : process.argv[at + 1];
};
const hasFlag = (name) => process.argv.includes(`--${name}`);

const ROOT = path.resolve(argOf('root', DEFAULT_ROOT));
const ALL = hasFlag('all');
const NEG = hasFlag('neg-control');
const NEG_ROOT = path.join(ROOT, '_tmp', 'g4', 'neg');

const sha256 = (file) => {
  try {
    return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  } catch (e) {
    return `unreadable:${e.code || e.message}`;
  }
};
const statOf = (p) => {
  try {
    return fs.statSync(p);
  } catch {
    return null;
  }
};
const relTo = (p) => path.relative(ROOT, p).split(path.sep).join('/');

/**
 * 解析 tsc 入口（绝对路径）；先官方落点，再 `.pnpm` 里任一 `typescript@*` 落点。
 * 两处都找不到 ⇒ 返回 null，由 S2 判红（不找别的编译器顶替）。
 */
function resolveTsc(root) {
  const direct = path.join(root, 'app', 'node_modules', 'typescript', 'lib', 'tsc.js');
  if (statOf(direct)?.isFile()) return direct;
  const pnpm = path.join(root, 'app', 'node_modules', '.pnpm');
  let names = [];
  try {
    names = fs.readdirSync(pnpm);
  } catch {
    return null;
  }
  for (const name of names.filter((n) => n.startsWith('typescript@')).sort()) {
    const candidate = path.join(pnpm, name, 'node_modules', 'typescript', 'lib', 'tsc.js');
    if (statOf(candidate)?.isFile()) return candidate;
  }
  return null;
}

/* ─────────────── S5 模型路由配置自检（M4；只读、内联、不碰网络/不写盘） ─────────────── */

const MODEL_ROUTE_IDS = ['local-8089', 'cloud-deepseek', 'hybrid'];
const MODEL_LIMIT_KEYS = ['inputBudgetChars', 'reserveChars', 'maxReplyChars'];
const MODEL_PURPOSES = ['chat', 'background'];
const MODEL_KINDS = ['local', 'cloud', 'composed'];
const isBag = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isPosInt = (v) => Number.isInteger(v) && v > 0;

/**
 * S5 判据：**结构 ＋ limits 必齐**。
 * `apiKeyEnv` 指向的环境变量是否存在：**只报不判红**（不打印任何密钥值，只打印变量名与 PRESENT/ABSENT）。
 * 返回 `{ ok, red, lines }`；`ok===false` ⇒ 该步红（exit 等效 1）。
 */
function checkModelRoutes(root) {
  const lines = [];
  const red = [];
  const say = (s) => lines.push(s);
  const ok = (s) => say(`✓ ${s}`);
  const bad = (s) => {
    red.push(s);
    say(`✗ ${s}`);
  };
  const file = path.join(root, 'app', 'data', 'model-routes.json');
  const st = statOf(file);
  say(`file ${path.resolve(file)} ${st ? `${st.size} B  sha256 ${sha256(file)}` : '（缺失）'}`);
  if (!st?.isFile()) {
    bad(`缺 ${relTo(file)}（模型路由表不在 ⇒ 三条路由无从列起）`);
    return { ok: false, red, lines };
  }
  let bag;
  try {
    bag = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    bad(`JSON 解析失败：${e.message}`);
    return { ok: false, red, lines };
  }
  if (!isBag(bag)) {
    bad('顶层不是对象');
    return { ok: false, red, lines };
  }
  if (bag.kind !== 'model-routes') bad(`kind 应为 "model-routes"，实得 ${JSON.stringify(bag.kind)}`);
  else ok(`kind=model-routes version=${JSON.stringify(bag.version ?? null)}`);

  const routes = isBag(bag.routes) ? bag.routes : null;
  if (routes === null) bad('缺 routes 对象（三条路由必齐）');
  const ids = routes === null ? [] : Object.keys(routes);
  const missing = MODEL_ROUTE_IDS.filter((id) => !ids.includes(id));
  if (missing.length > 0) bad(`缺路由：${missing.join('、')}（要求 ${MODEL_ROUTE_IDS.join('、')}）`);
  else ok(`三路由齐全：${MODEL_ROUTE_IDS.join(' / ')}`);

  if (typeof bag.defaultRoute !== 'string') bad('defaultRoute 必须是字符串（指向表内路由）');
  else if (routes !== null && !ids.includes(bag.defaultRoute)) bad(`defaultRoute="${bag.defaultRoute}" 不在 routes 里`);
  else if (bag.defaultRoute !== 'local-8089') bad(`defaultRoute="${bag.defaultRoute}"（口径：默认仍是 local-8089，不得改变）`);
  else ok('defaultRoute=local-8089（默认路由不变）');

  const keyNotes = [];
  if (routes !== null) {
    for (const id of ids) {
      const route = routes[id];
      const where = `routes["${id}"]`;
      if (!isBag(route)) {
        bad(`${where} 不是对象`);
        continue;
      }
      if (!MODEL_KINDS.includes(route.kind)) bad(`${where}.kind=${JSON.stringify(route.kind)}（应 ${MODEL_KINDS.join('／')}）`);
      const purposes = Array.isArray(route.purposes) ? route.purposes.filter((p) => MODEL_PURPOSES.includes(p)) : [];
      if (purposes.length === 0) bad(`${where}.purposes 缺失或不含 chat／background`);
      const limits = isBag(route.limits) ? route.limits : null;
      if (limits === null) bad(`${where} 缺 limits 对象（三处额度必齐）`);
      else {
        const gap = MODEL_LIMIT_KEYS.filter((k) => !isPosInt(limits[k]));
        if (gap.length > 0) bad(`${where}.limits 的 ${gap.join('／')} 缺失或不是正整数`);
        else ok(`${where}.limits 必齐（${MODEL_LIMIT_KEYS.map((k) => `${k}=${limits[k]}`).join(' ')}）`);
      }
      if (route.limitsTier !== 'local' && route.limitsTier !== 'cloud') bad(`${where}.limitsTier=${JSON.stringify(route.limitsTier)}（应 local／cloud）`);
      if (typeof route.stream !== 'boolean') bad(`${where}.stream 必须是布尔（是否流式）`);
      if (route.apiKeyEnv !== null && route.apiKeyEnv !== undefined && typeof route.apiKeyEnv !== 'string') {
        bad(`${where}.apiKeyEnv 必须是字符串或 null`);
      }
      if (route.kind === 'cloud' && (route.apiKeyEnv === null || route.apiKeyEnv === undefined)) {
        bad(`${where} 是云端路却没有 apiKeyEnv（缺密钥必须能点名）`);
      }
      // 密钥：只报不判红；只打印变量名与存在性，绝不打印值。
      if (typeof route.apiKeyEnv === 'string' && route.apiKeyEnv !== '') {
        const v = process.env[route.apiKeyEnv];
        const present = typeof v === 'string' && v.length > 0;
        keyNotes.push(`${id}:${route.apiKeyEnv}=${present ? 'PRESENT' : 'ABSENT'}`);
      }
    }
    // hybrid：结构＝两腿都指向已存在的路由；平坦字段须与对话腿逐字相等。
    const hybrid = isBag(routes.hybrid) ? routes.hybrid : null;
    if (hybrid !== null) {
      const compose = isBag(hybrid.compose) ? hybrid.compose : null;
      if (compose === null) bad('routes["hybrid"] 缺 compose 对象（按用途分腿）');
      else {
        for (const purpose of MODEL_PURPOSES) {
          const leg = compose[purpose];
          if (typeof leg !== 'string' || !ids.includes(leg)) bad(`routes["hybrid"].compose.${purpose}=${JSON.stringify(leg)} 不是表内路由`);
        }
        const chatLegId = compose.chat;
        const chatLeg = typeof chatLegId === 'string' && isBag(routes[chatLegId]) ? routes[chatLegId] : null;
        if (chatLeg !== null) {
          const pairs = [
            ['endpoint', hybrid.endpoint, chatLeg.endpoint],
            ['model', hybrid.model, chatLeg.model],
            ['apiKeyEnv', hybrid.apiKeyEnv, chatLeg.apiKeyEnv],
            ['limits', JSON.stringify(hybrid.limits), JSON.stringify(chatLeg.limits)],
          ];
          const diff = pairs.filter(([, a, b]) => a !== b).map(([k]) => k);
          if (diff.length > 0) bad(`routes["hybrid"] 的 ${diff.join('／')} 与对话腿 ${chatLegId} 不等`);
          else ok(`routes["hybrid"] 平坦字段逐字等于对话腿 ${chatLegId}（compose 亦指向表内路由）`);
        }
      }
    }
  }
  if (keyNotes.length > 0) {
    // 只报不判红：缺密钥是运行时 model-key-missing，不是配置错。
    say(`· apiKeyEnv 存在性（只报不判红）：${keyNotes.join('  ')}`);
  }
  return { ok: red.length === 0, red, lines };
}

/** 二十七步（顺序即判据 G4.1；脚本路径一律绝对） */
function buildSteps(root) {
  const script = (name) => path.join(root, 'app', 'scripts', name);
  const tsconfig = path.join(root, 'app', 'tsconfig.build.json');
  const tsc = resolveTsc(root);
  return [
    {
      id: 'S1',
      name: 'check-deps',
      why: 'G3 构建依赖检查',
      argv: [script('check-deps.mjs')],
      files: [script('check-deps.mjs')],
      timeoutMs: 600000,
    },
    {
      id: 'S2',
      name: 'tsc-build',
      why: '构建（tsconfig.build.json）',
      argv: tsc === null ? null : [tsc, '-p', tsconfig],
      files: tsc === null ? [tsconfig] : [tsc, tsconfig],
      timeoutMs: 600000,
      missing: `找不到 typescript/lib/tsc.js（应在 <root>/app/node_modules/typescript/lib/tsc.js 或其 .pnpm 落点；先修 S1）`,
    },
    {
      id: 'S3',
      name: 'check-routes',
      why: 'G2 路由装配断言',
      argv: [script('check-routes.mjs'), '--run-dir', '_tmp/g4/route-run'],
      files: [script('check-routes.mjs')],
      timeoutMs: 600000,
    },
    {
      id: 'S3b',
      name: 'check-snapshot',
      why: 'G5 断面完整性（真盘断面＋新建断面，缺输入即点名）',
      argv: [script('check-snapshot.mjs'), '--run-dir', '_tmp/g4/snapshot-run'],
      files: [script('check-snapshot.mjs')],
      timeoutMs: 600000,
    },
    {
      id: 'S4',
      name: 'smoke-chain',
      why: 'G1 全链冒烟',
      argv: [script('smoke-chain.mjs'), '--run-dir', '_tmp/g4/smoke-run'],
      files: [script('smoke-chain.mjs')],
      timeoutMs: 900000,
    },
    {
      id: 'S5',
      name: 'check-model-routes',
      why: '模型路由配置自检（结构＋limits 必齐；apiKeyEnv 存在性只报不判红）',
      inline: () => checkModelRoutes(root),
      files: [path.join(root, 'app', 'data', 'model-routes.json')],
      timeoutMs: 0,
    },
    {
      id: 'S6',
      name: 'check-layers',
      why: '分层门禁：模块之间禁止 import 实现（A1 判据，本件只传播退出码）',
      argv: [script('check-layers.mjs'), '--root', root],
      files: [script('check-layers.mjs')],
      timeoutMs: 600000,
    },
    {
      // 〔t-mx1p6yga-7rcpbx〕UI 判据：起静态页＋桩 API，用 Edge headless 打开页面，
      // 断首屏气泡／DSH 折叠条／外壳页入口；页面坏了在这里红，不再靠人双击发现。
      id: 'S7',
      name: 'check-ui',
      why: 'UI 首屏与外壳页（页面坏了必须在这里红）',
      argv: [script('check-ui.mjs')],
      files: [script('check-ui.mjs')],
      timeoutMs: 600000,
    },
    {
      // 〔t-mx1p6yga-7rcpbx〕D 方案判据：换档案＝换目录联接。迁移/切换/幂等/不搬文件/门铃落点跟随/索引，
      // 任何一条坏了都会让她的记忆串台——最难当场发现的那种错，所以在门禁里拦。
      id: 'S8',
      name: 'check-archive-switch',
      why: '换档案不重启（迁移＋联接切换＋指纹对账）',
      argv: [script('check-archive-switch.mjs')],
      files: [script('check-archive-switch.mjs')],
      timeoutMs: 600000,
    },
    {
      // 〔memory-v2·N4／t-mx2tu5jw-m0pn3q〕记忆块哈希链（`docs/memory-v2.md` §八-6 **硬要求**、§七-5 验收）：
      // 块形状／prevHash 接链／追加不可改／篡改必红 全在 `check-memory-chain.mjs` 里判（它自带 T10 负控）；
      // 本件只传播退出码。真库没有块时该步报读数不算红（v2 尚未落块），断言与负控照跑。
      id: 'S9',
      name: 'check-memory-chain',
      why: '记忆块哈希链（追加不可改；断链必红）',
      argv: [script('check-memory-chain.mjs')],
      files: [script('check-memory-chain.mjs')],
      timeoutMs: 600000,
    },
    {
      // 〔memory-v2·N2〕行式剧本：记录语法（五种行）＋追加不覆写＋空行不进盘。
      // 判据不重写：全在 `check-memory-record.mjs` 里（自带 T8 负控），本件只传播退出码。
      id: 'S10',
      name: 'check-memory-record',
      why: '行式剧本（行类型即标签；追加不覆写）',
      argv: [script('check-memory-record.mjs')],
      files: [script('check-memory-record.mjs')],
      timeoutMs: 600000,
    },
    {
      // 〔memory-v2·R1〕提示词读法：块头行取代摘要行、7 天滚动窗口、骨架不变（验收 §七-1）。
      id: 'S11',
      name: 'check-memory-log-block',
      why: '提示词读法换代（无摘要句；7 天窗口）',
      argv: [script('check-memory-log-block.mjs')],
      files: [script('check-memory-log-block.mjs')],
      timeoutMs: 600000,
    },
    {
      // 〔memory-v2·R6〕思维链落料：`reasoning_content` 只进 onReasoning／不进台词、不进显示；
      //   §9.3 硬需求 1 与 §10.6「思维链不给用户看」两条都在 `check-memory-reasoning.mjs` 里判。
      id: 'S12',
      name: 'check-memory-reasoning',
      why: '思维链落料（不进台词、不给用户看）',
      argv: [script('check-memory-reasoning.mjs')],
      files: [script('check-memory-reasoning.mjs')],
      timeoutMs: 600000,
    },
    {
      // 〔memory-v2·R9-part1〕按块开窗：块键命中／原文取料／预算（12 条·120 字）／排序口径如实标注。
      //   纯函数层（`core/memory/recall-window.ts`）；接进检索往返是下一步（R9-part2）。
      id: 'S13',
      name: 'check-memory-recall-window',
      why: '按块开窗（块键命中；预算；排序口径如实）',
      argv: [script('check-memory-recall-window.mjs')],
      files: [script('check-memory-recall-window.mjs')],
      timeoutMs: 600000,
    },
    {
      // 〔memory-v2·R5-part1〕词元评分：验收 §七-4「同一输入同一排序」的性质 + **权重没被写死**
      //   （`app/data/memory-score.json:weights` 仍是 null、加载器返回 pending）。权重由所有者定，代码里零默认值。
      id: 'S14',
      name: 'check-memory-score',
      why: '词元评分（可复现；权重未定不许写死）',
      argv: [script('check-memory-score.mjs')],
      files: [script('check-memory-score.mjs')],
      timeoutMs: 600000,
    },
    {
      // 〔memory-v2·R9-part2〕按块开窗接进检索往返：块键⇒原句、没给取料口⇒与改前逐字相同、
      //   空块给诚实回执、非块键不碰取料口。**产品路径仍没开检索**（开关等所有者一句话）。
      id: 'S15',
      name: 'check-memory-recall-round',
      why: '按块开窗接进检索往返（块键⇒原句；没开就不改行为）',
      argv: [script('check-memory-recall-round.mjs')],
      files: [script('check-memory-recall-round.mjs')],
      timeoutMs: 600000,
    },
    {
      // 〔memory-v2·A1〕**真端到端断言**：读 S4 冒烟真跑那一轮留下的剧本（`_tmp/g4/*-run/app/runtime/records/*.md`），
      //   断言五类行齐全、工具标识是原文、没有批量重复行、没有空行／行首空白。
      //   运行目录不存在 ⇒ 打印 SKIP 并 exit 0（不把「没跑过」当通过，也不当红）。
      id: 'S16',
      name: 'check-memory-record-e2e',
      why: '剧本真端到端（冒烟那一轮的落盘五类行齐全；不许批量重复）',
      argv: [script('check-memory-record-e2e.mjs')],
      files: [script('check-memory-record-e2e.mjs')],
      timeoutMs: 600000,
    },
    {
      // 〔memory-v2·R8〕检索切片兼容 `event` 形：真库 128 条里 82 条没有 `text`（正文在 `event`），
      //   改前进切片只有 46 条；本步断言「全部进切片」＋`event` 不是字符串时不猜 ＋ 负控制。
      id: 'S17',
      name: 'check-memory-retrieval-slice',
      why: '检索切片兼容 event 形（真库 128/128 进切片）',
      argv: [script('check-memory-retrieval-slice.mjs')],
      files: [script('check-memory-retrieval-slice.mjs')],
      timeoutMs: 600000,
    },
    {
      // 〔memory-v2·R2〕**话题库持久化自检（h311）进 gate**：往返逐字节相等、重启读回、坏文件语义、
      //   以及**块链真的落盘**（T6b：1 块、条目带 ref/peg/score/tokens、prevHash＝创世、读盘验链）。
      //   2026-12-01 它抓到过「rawRecords 白名单漏了 v7 ⇒ 原始记录被补空」的数据丢失 bug——那种 bug
      //   gate 原来的短链看不见，所以把它加进来。
      id: 'S18',
      name: 'h311-topic-store-check',
      why: '话题库持久化＋块链落盘（往返／重启／坏文件／块落盘）',
      argv: [script('h311-topic-store-check.mjs')],
      files: [script('h311-topic-store-check.mjs')],
      timeoutMs: 600000,
    },
    {
      // 〔memory-v2·R10〕**插队一句话（steer）**：她说着的时候用户可以插一句（DSH 语义）。
      //   本步断言队列语义／窗口语义／检索循环真的把它作为 user 消息追加进**下一次**调用，且没给就不动。
      id: 'S19',
      name: 'check-memory-steer',
      why: '插队一句话（steer）：追加进下一次调用、不打断、没给则流不变',
      argv: [script('check-memory-steer.mjs')],
      files: [script('check-memory-steer.mjs')],
      timeoutMs: 600000,
    },
    {
      // 〔memory-v2·R4〕**单跑直采等价**：`tidy-run.ts:singleRunOf` 与 `voteTidy([run])` 逐字段相等，
      //   并锁住 R3×R4 的那条冲突（voteTidy 拒空摘要、提示词 v22 一律空串 ⇒ 整理链只能走单跑）。
      id: 'S20',
      name: 'check-memory-tidy-run',
      why: '单跑直采等价（投票机退役前置）＋空摘要冲突',
      argv: [script('check-memory-tidy-run.mjs')],
      files: [script('check-memory-tidy-run.mjs')],
      timeoutMs: 600000,
    },
    {
      // 〔memory-v2·R3×R4〕**端到端**：桩模型按 v22 只回空摘要 ⇒ 整理不抛、库里 summary 是空串、
      //   块带 score/tokens 落盘、链自洽。前面各段是分片验，这一支是**整条链**（R3×R4 的冲突只有走全链才踩到）。
      id: 'S21',
      name: 'check-memory-tidy-v22-e2e',
      why: 'v22 空摘要端到端（整理→落库→落块→链）',
      argv: [script('check-memory-tidy-v22-e2e.mjs')],
      files: [script('check-memory-tidy-v22-e2e.mjs')],
      timeoutMs: 600000,
    },
    {
      // 〔memory-v2 覆盖版〕**旧库作废 ＋ v8 往返一条不丢**（旧 v6→v7 升级已退役：`plan-memory-v2-override.md` §六）。
      //   ① 旧版（v1／v6）文件 ⇒ 读口**明确点名拒绝**、文件字节逐字未改（不静默迁移／不清空）；
      //   ② v8 库读→写→再读，`rawRecords` 原句与条目一条不丢（第17轮那个白名单漏版本的数据丢失 bug 的同类判据）。
      id: 'S22',
      name: 'check-memory-store-upgrade',
      why: '旧库作废（明确点名＋文件原样）＋ v8 往返一条不丢',
      argv: [script('check-memory-store-upgrade.mjs')],
      files: [script('check-memory-store-upgrade.mjs')],
      timeoutMs: 600000,
    },
    {
      // 〔memory-v2 覆盖版·R1〕**打包**：输入行（带时刻）⇒ 区块 v8（level/mergedFrom）⇒ 追加链 ⇒ 索引记链引用。
      //   判据不重写（全在 `check-memory-pack.mjs`：块形状／同段只打一次／空段不落空块／旧格式行不认／哈希链自洽／负控）。
      id: 'S23',
      name: 'check-memory-pack',
      why: '打包（时段收尾 ⇒ 区块 v8 ⇒ 追加链 ⇒ 索引记链引用）',
      argv: [script('check-memory-pack.mjs')],
      files: [script('check-memory-pack.mjs')],
      timeoutMs: 600000,
    },
    {
      // 〔memory-v2 覆盖版·R9–R12〕**阶段遗忘 ＋ 周期合并**：5 天／30 天（挂桩／Like 走各自的档）、
      //   周期收尾合并成新区块（内容按序拼接、原块保留、mergedFrom 指向来源）。判据在 `check-memory-forget-merge.mjs`。
      id: 'S24',
      name: 'check-memory-forget-merge',
      why: '阶段遗忘（5/30 天）＋周期合并（新区块拼接、原块保留）',
      argv: [script('check-memory-forget-merge.mjs')],
      files: [script('check-memory-forget-merge.mjs')],
      timeoutMs: 600000,
    },
    {
      // 〔memory-v2 覆盖版·R4–R8〕**信念门 ＋ 期待链**：代码门（四条信号）→ 模型汇总该桩全部条目 →
      //   信念（替换留痕）；期待段点＝事件、30 天整链废弃、闭合＝信念请求条件＋完整挂桩。
      //   判据在 `check-memory-belief-expectation.mjs`（含「一条信号都没有 ⇒ 一次模型都不调」的负控）。
      id: 'S25',
      name: 'check-memory-belief-expectation',
      why: '信念门／汇总／替换留痕＋期待段点／闭合／过期',
      argv: [script('check-memory-belief-expectation.mjs')],
      files: [script('check-memory-belief-expectation.mjs')],
      timeoutMs: 600000,
    },
    {
      // 〔memory-v2 覆盖版·R13–R15〕**涌现／再记忆／串链**：三定位（条目／信念／段点）、
      //   再记忆只追加原文（带 `originRef` 账）、下次回忆沿链接串链、命中只记次数不加分。
      //   判据在 `check-memory-emergence.mjs`。
      id: 'S26',
      name: 'check-memory-emergence',
      why: '涌现三定位＋再记忆（只追加原文）＋串链（只连线不加分）',
      argv: [script('check-memory-emergence.mjs')],
      files: [script('check-memory-emergence.mjs')],
      timeoutMs: 600000,
    },
    {
      // 〔memory-v2 覆盖版·§2 数据流〕**全链端到端**：打包 → 整理挂桩 →（R3）索引 →（R6/R7）期待 →
      //   （R4/R5）信念 → 结账 →（R14）涌现 →（R15）再记忆 → 串链 →（R9）按块开窗走索引。
      //   夹具全在 `_tmp`（注入记录目录）；真实 `app/runtime/**`、`product/**` 一个字节不碰。三条负控在内。
      id: 'S27',
      name: 'check-memory-v2-e2e',
      why: '记忆 V2 全链端到端（打包→整理→索引→期待→信念→涌现→再记忆→开窗）',
      argv: [script('check-memory-v2-e2e.mjs')],
      files: [script('check-memory-v2-e2e.mjs')],
      timeoutMs: 900000,
    },
    /* 〔数据层〕写入口／草稿区／时钟／工具直通车（2026-12-04 新增；S28–S33） */
    {
      id: 'S28',
      name: 'check-persist-gateway',
      why: '唯一写入口：鉴权／时间／upsert／批量／单例／结构校验',
      argv: [script('check-persist-gateway.mjs')],
      files: [script('check-persist-gateway.mjs')],
      timeoutMs: 60000,
    },
    {
      id: 'S29',
      name: 'check-persist-staging',
      why: '草稿区：镜像／未提交不生效／坏条目整份拒绝',
      argv: [script('check-persist-staging.mjs')],
      files: [script('check-persist-staging.mjs')],
      timeoutMs: 60000,
    },
    {
      id: 'S30',
      name: 'check-clock-sources',
      why: '时钟来源：core 层零自取时钟（例外逐条登记）',
      argv: [script('check-clock-sources.mjs')],
      files: [script('check-clock-sources.mjs')],
      timeoutMs: 60000,
    },
    {
      id: 'S31',
      name: 'check-llm-tools',
      why: 'function calling 适配层：tools 请求体／tool_calls 回调',
      argv: [script('check-llm-tools.mjs')],
      files: [script('check-llm-tools.mjs')],
      timeoutMs: 60000,
    },
    {
      id: 'S32',
      name: 'check-model-tools',
      why: '工具直通车：权限／先读后写／真 port 落盘',
      argv: [script('check-model-tools.mjs')],
      files: [script('check-model-tools.mjs')],
      timeoutMs: 60000,
    },
    {
      id: 'S33',
      name: 'check-tool-turn',
      why: '工具回合：触发词／真执行／失败只进读数',
      argv: [script('check-tool-turn.mjs')],
      files: [script('check-tool-turn.mjs')],
      timeoutMs: 60000,
    },
  ];
}

function runOne(step) {
  const header = `[gate] ▶ ${step.id} ${step.name} —— ${step.why}`;
  console.log(header);
  // 内联步（S5：只读自检，不起子进程）：判据函数返回 { ok, red, lines }
  if (typeof step.inline === 'function') {
    if (process.env.GATE_NC_MARK) {
      try {
        fs.appendFileSync(process.env.GATE_NC_MARK, `${step.id}\n`);
      } catch {}
    }
    const t0 = Date.now();
    let out;
    try {
      out = step.inline();
    } catch (e) {
      out = { ok: false, red: [e.message], lines: [`✗ 自检自身抛错：${e.message}`] };
    }
    for (const l of out.lines ?? []) console.log(`[gate]   ${l}`);
    const ms = Date.now() - t0;
    const ok = out.ok === true;
    const note = ok ? 'exit 0' : `exit 1 ⇒ 判红（${(out.red ?? []).length} 处：${(out.red ?? []).slice(0, 3).join('；')}）`;
    console.log(`[gate] ◀ ${step.id} ${ok ? 'PASS' : 'FAIL'} ${note}（${(ms / 1000).toFixed(1)}s）`);
    return { step, code: ok ? 0 : 1, ok, note, ms, ran: true };
  }
  if (step.argv === null) {
    for (const f of step.files) console.log(`[gate]   file ${f} ${statOf(f) ? '' : '(缺失)'}`);
    console.log(`[gate] ◀ ${step.id} exit=- ${step.missing}`);
    return { step, code: null, ok: false, note: step.missing, ms: 0, ran: false };
  }
  for (const f of step.files) {
    const st = statOf(f);
    console.log(`[gate]   file ${path.resolve(f)}`);
    console.log(`[gate]        ${st ? `${st.size} B  sha256 ${sha256(f)}` : '（缺失）'}`);
  }
  console.log(`[gate]   cmd  "${process.execPath}" ${step.argv.map((a) => `"${a}"`).join(' ')}`);
  const t0 = Date.now();
  const res = spawnSync(process.execPath, step.argv, {
    cwd: ROOT,
    stdio: 'inherit',
    timeout: step.timeoutMs,
    env: process.env,
  });
  const ms = Date.now() - t0;
  const timedOut = res.error !== undefined && res.error !== null && res.error.code === 'ETIMEDOUT';
  const code = res.status;
  const ok = !timedOut && code === 0;
  const note = timedOut
    ? `超时（>${step.timeoutMs}ms）⇒ 判红`
    : code === null
      ? `无退出码（信号 ${res.signal ?? '?'}）⇒ 判红`
      : code === 0
        ? 'exit 0'
        : `exit ${code} ⇒ 判红`;
  console.log(`[gate] ◀ ${step.id} ${ok ? 'PASS' : 'FAIL'} ${note}（${(ms / 1000).toFixed(1)}s）`);
  return { step, code, ok, note, ms, ran: true };
}

function main() {
  const steps = buildSteps(ROOT);
  console.log(`[gate] root=${ROOT}`);
  console.log(`[gate] node=${process.execPath} (${process.version})`);
  console.log(`[gate] 顺序=${steps.map((s) => s.id).join('→')} 模式=${ALL ? '--all（二十七步全跑）' : 'fail-fast（遇红即停）'}`);
  const results = [];
  let stoppedAt = null;
  for (const step of steps) {
    const out = runOne(step);
    results.push(out);
    // S1 红＝依赖可疑（典型：pnpm 空壳，`pnpm install`／`pnpm add --force` 都无效）。
    // 这里直接把唯一有效修法打印出来（RULES §10），省得有人猜、或拿 pnpm 空转掩盖故障。
    if (!out.ok && step.id === 'S1') {
      const fix = path.join(ROOT, 'app', 'scripts', 'fix-deps.mjs');
      console.log(`[gate] 提示 先修依赖再谈构建：node "${fix}"`);
      console.log('[gate]       （typescript 空壳/被清空时 pnpm install 与 pnpm add --force 均报 “Already up to date” 且无效；fix-deps 会删空壳→下 tarball→落成实体目录→复验）');
    }
    if (!out.ok && !ALL) {
      stoppedAt = step;
      // 未跑的步骤如实标注为「未跑」，不冒充绿
      for (const rest of steps.slice(steps.indexOf(step) + 1)) {
        results.push({ step: rest, code: null, ok: false, note: '未跑（前一步已红，fail-fast）', ms: 0, ran: false });
      }
      break;
    }
  }
  console.log('[gate] ── 矩阵 ──');
  for (const r of results) {
    console.log(`[gate]   ${r.step.id.padEnd(3)} ${r.step.name.padEnd(14)} ${String(r.ran ? r.code : '-').padEnd(4)} ${r.ok ? 'PASS' : 'FAIL'}  ${r.note}`);
  }
  const firstRed = results.find((r) => !r.ok);
  const pass = firstRed === undefined && results.every((r) => r.ran && r.ok);
  if (pass) {
    console.log('GATE PASS');
    return 0;
  }
  console.log(`[gate] 第一处红：${firstRed.step.id} ${firstRed.step.name}（${firstRed.note}）${stoppedAt ? '' : '；--all 下后续步已跑，见矩阵'}`);
  console.log(`GATE FAIL${firstRed.step.id ? ` at ${firstRed.step.id} ${firstRed.step.name}` : ''}`);
  return 1;
}

/* ───────────────────────── 负控制 ───────────────────────── */

const PAD = (tag, code) =>
  `// 门禁负控制桩：只记步名 + 按预设退出码退出（不碰真实仓库）\n` +
  `import fs from 'node:fs';\n` +
  `if (process.env.GATE_NC_MARK) fs.appendFileSync(process.env.GATE_NC_MARK, '${tag}\\n');\n` +
  `process.exit(${code});\n`;

/** 假根用的模型路由表（**合法**最小件：三路由＋limits 必齐＋hybrid 平坦字段＝对话腿）。 */
function fakeRouteTable(broken) {
  const cloud = {
    kind: 'cloud',
    purposes: ['chat'],
    endpoint: 'https://example.invalid/v1/chat/completions',
    model: 'fake-chat',
    apiKeyEnv: 'GATE_FAKE_KEY_ENV',
    limitsTier: 'cloud',
    limits: { inputBudgetChars: 6000, reserveChars: 1200, maxReplyChars: 400 },
    stream: true,
  };
  const local = {
    kind: 'local',
    purposes: ['chat', 'background'],
    endpoint: 'http://127.0.0.1:8089/v1/chat/completions',
    model: null,
    apiKeyEnv: null,
    limitsTier: 'local',
    limits: { inputBudgetChars: 1600, reserveChars: 400, maxReplyChars: 150 },
    stream: false,
  };
  const hybrid = {
    kind: 'composed',
    compose: { chat: 'cloud-deepseek', background: 'local-8089' },
    endpoint: cloud.endpoint,
    model: cloud.model,
    apiKeyEnv: cloud.apiKeyEnv,
    limitsTier: 'cloud',
    limits: { ...cloud.limits },
    stream: true,
    purposes: ['chat', 'background'],
  };
  if (broken) delete local.limits; // 负控制：limits 必齐被破坏 ⇒ S5 必须红
  return { kind: 'model-routes', version: 1, defaultRoute: 'local-8089', routes: { 'local-8089': local, 'cloud-deepseek': cloud, hybrid } };
}

function makeFakeRoot(dir, codes) {
  fs.rmSync(dir, { recursive: true, force: true });
  const scripts = path.join(dir, 'app', 'scripts');
  fs.mkdirSync(scripts, { recursive: true });
  fs.mkdirSync(path.join(dir, 'app', 'node_modules', 'typescript', 'lib'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'app', 'data'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'app', 'tsconfig.build.json'), '{}\n');
  fs.writeFileSync(path.join(dir, 'app', 'node_modules', 'typescript', 'lib', 'tsc.js'), PAD('S2', codes.S2));
  fs.writeFileSync(path.join(scripts, 'check-deps.mjs'), PAD('S1', codes.S1));
  fs.writeFileSync(path.join(scripts, 'check-routes.mjs'), PAD('S3', codes.S3));
  fs.writeFileSync(path.join(scripts, 'check-snapshot.mjs'), PAD('S3b', codes.S3b));
  fs.writeFileSync(path.join(scripts, 'smoke-chain.mjs'), PAD('S4', codes.S4));
  fs.writeFileSync(path.join(scripts, 'check-layers.mjs'), PAD('S6', codes.S6));
  fs.writeFileSync(path.join(scripts, 'check-ui.mjs'), PAD('S7', codes.S7 ?? 0));
  fs.writeFileSync(path.join(scripts, 'check-archive-switch.mjs'), PAD('S8', codes.S8 ?? 0));
  fs.writeFileSync(path.join(scripts, 'check-memory-chain.mjs'), PAD('S9', codes.S9 ?? 0));
  fs.writeFileSync(path.join(scripts, 'check-memory-record.mjs'), PAD('S10', codes.S10 ?? 0));
  fs.writeFileSync(path.join(scripts, 'check-memory-log-block.mjs'), PAD('S11', codes.S11 ?? 0));
  fs.writeFileSync(path.join(scripts, 'check-memory-reasoning.mjs'), PAD('S12', codes.S12 ?? 0));
  fs.writeFileSync(path.join(scripts, 'check-memory-recall-window.mjs'), PAD('S13', codes.S13 ?? 0));
  fs.writeFileSync(path.join(scripts, 'check-memory-score.mjs'), PAD('S14', codes.S14 ?? 0));
  fs.writeFileSync(path.join(scripts, 'h311-topic-store-check.mjs'), PAD('S18', codes.S18 ?? 0));
  fs.writeFileSync(path.join(scripts, 'check-memory-steer.mjs'), PAD('S19', codes.S19 ?? 0));
  fs.writeFileSync(path.join(scripts, 'check-memory-tidy-run.mjs'), PAD('S20', codes.S20 ?? 0));
  fs.writeFileSync(path.join(scripts, 'check-memory-tidy-v22-e2e.mjs'), PAD('S21', codes.S21 ?? 0));
  fs.writeFileSync(path.join(scripts, 'check-memory-store-upgrade.mjs'), PAD('S22', codes.S22 ?? 0));
  fs.writeFileSync(path.join(scripts, 'check-memory-pack.mjs'), PAD('S23', codes.S23 ?? 0));
  fs.writeFileSync(path.join(scripts, 'check-memory-forget-merge.mjs'), PAD('S24', codes.S24 ?? 0));
  fs.writeFileSync(path.join(scripts, 'check-memory-belief-expectation.mjs'), PAD('S25', codes.S25 ?? 0));
  fs.writeFileSync(path.join(scripts, 'check-memory-emergence.mjs'), PAD('S26', codes.S26 ?? 0));
  fs.writeFileSync(path.join(scripts, 'check-memory-v2-e2e.mjs'), PAD('S27', codes.S27 ?? 0));
  fs.writeFileSync(path.join(scripts, 'check-memory-recall-round.mjs'), PAD('S15', codes.S15 ?? 0));
  fs.writeFileSync(path.join(scripts, 'check-memory-record-e2e.mjs'), PAD('S16', codes.S16 ?? 0));
  fs.writeFileSync(path.join(scripts, 'check-memory-retrieval-slice.mjs'), PAD('S17', codes.S17 ?? 0));
  fs.writeFileSync(path.join(dir, 'app', 'data', 'model-routes.json'), `${JSON.stringify(fakeRouteTable(codes.routesBroken === true), null, 2)}\n`);
}

function runGateOn(rootDir, markFile) {
  try {
    fs.rmSync(markFile, { force: true });
  } catch {}
  const res = spawnSync(process.execPath, [SELF, '--root', rootDir], {
    cwd: rootDir,
    encoding: 'utf8',
    timeout: 120000,
    env: { ...process.env, GATE_NC_MARK: markFile },
  });
  const out = `${res.stdout ?? ''}${res.stderr ?? ''}`.trimEnd();
  const lines = out.split(/\r?\n/).filter((l) => l.trim() !== '');
  const last = lines.at(-1) ?? '';
  const ran = fs.existsSync(markFile)
    ? fs.readFileSync(markFile, 'utf8').split(/\r?\n/).filter((l) => l.trim() !== '')
    : [];
  return { code: res.status, last, ran, out };
}

function negControl() {
  console.log(`[gate] 负控制：假根目录 ${NEG_ROOT}（桩步；不碰真实 node_modules／不起真服务）`);
  const cases = [
    {
      id: 'NC-1',
      title: 'S1 红 ⇒ GATE FAIL 且后续二十二步一个都没跑',
      codes: { S1: 1, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0 },
      wantLast: 'GATE FAIL',
      wantCode: 1,
      wantRan: ['S1'],
    },
    {
      id: 'NC-2',
      title: 'S3 红 ⇒ GATE FAIL，S2 跑过、S3b／S4／S5／S6 没跑',
      codes: { S1: 0, S2: 0, S3: 1, S3b: 0, S4: 0, S6: 0 },
      wantLast: 'GATE FAIL',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3'],
    },
    {
      id: 'NC-3',
      title: '二十七步全绿 ⇒ GATE PASS 且二十七步按序全跑',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 0, S8: 0, S9: 0, S10: 0, S11: 0, S12: 0, S13: 0, S14: 0, S15: 0, S16: 0, S17: 0, S18: 0, S19: 0, S20: 0, S21: 0, S22: 0, S23: 0, S24: 0, S25: 0, S26: 0, S27: 0 },
      wantLast: 'GATE PASS',
      wantCode: 0,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16', 'S17', 'S18', 'S19', 'S20', 'S21', 'S22', 'S23', 'S24', 'S25', 'S26', 'S27'],
    },
    {
      id: 'NC-4',
      title: 'S3b 红 ⇒ GATE FAIL，S3b 真跑过、S4／S5／S6 没跑（证明这一步挂在链上）',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 1, S4: 0, S6: 0 },
      wantLast: 'GATE FAIL',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b'],
    },
    {
      id: 'NC-5',
      title: 'S5 红（假根路由表 limits 必齐被破坏）⇒ GATE FAIL at S5，且 S1–S4 都跑过、S5 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, routesBroken: true },
      wantLast: 'GATE FAIL at S5 check-model-routes',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5'],
    },
    {
      id: 'NC-6',
      title: 'S6 红（桩 check-layers exit 1）⇒ GATE FAIL at S6，且 S1–S5 都跑过、S6 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 1 },
      wantLast: 'GATE FAIL at S6 check-layers',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6'],
    },
    {
      id: 'NC-7',
      title: 'S7 红（桩 check-ui exit 1）⇒ GATE FAIL at S7，且 S1–S6 都跑过、S7 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 1 },
      wantLast: 'GATE FAIL at S7 check-ui',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7'],
    },
    {
      id: 'NC-8',
      title: 'S8 红（桩 check-archive-switch exit 1）⇒ GATE FAIL at S8，且 S1–S7 都跑过、S8 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 0, S8: 1 },
      wantLast: 'GATE FAIL at S8 check-archive-switch',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7', 'S8'],
    },
    {
      id: 'NC-9',
      title: 'S9 红（桩 check-memory-chain exit 1）⇒ GATE FAIL at S9，且 S1–S8 都跑过、S9 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 0, S8: 0, S9: 1 },
      wantLast: 'GATE FAIL at S9 check-memory-chain',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9'],
    },
    {
      id: 'NC-10',
      title: 'S10 红（桩 check-memory-record exit 1）⇒ GATE FAIL at S10，且 S1–S9 都跑过、S10 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 0, S8: 0, S9: 0, S10: 1 },
      wantLast: 'GATE FAIL at S10 check-memory-record',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10'],
    },
    {
      id: 'NC-11',
      title: 'S11 红（桩 check-memory-log-block exit 1）⇒ GATE FAIL at S11，且 S1–S10 都跑过、S11 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 0, S8: 0, S9: 0, S10: 0, S11: 1 },
      wantLast: 'GATE FAIL at S11 check-memory-log-block',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11'],
    },
    {
      id: 'NC-12',
      title: 'S12 红（桩 check-memory-reasoning exit 1）⇒ GATE FAIL at S12，且 S1–S11 都跑过、S12 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 0, S8: 0, S9: 0, S10: 0, S11: 0, S12: 1 },
      wantLast: 'GATE FAIL at S12 check-memory-reasoning',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12'],
    },
    {
      id: 'NC-13',
      title: 'S13 红（桩 check-memory-recall-window exit 1）⇒ GATE FAIL at S13，且 S1–S12 都跑过、S13 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 0, S8: 0, S9: 0, S10: 0, S11: 0, S12: 0, S13: 1 },
      wantLast: 'GATE FAIL at S13 check-memory-recall-window',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12', 'S13'],
    },
    {
      id: 'NC-14',
      title: 'S14 红（桩 check-memory-score exit 1）⇒ GATE FAIL at S14，且 S1–S13 都跑过、S14 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 0, S8: 0, S9: 0, S10: 0, S11: 0, S12: 0, S13: 0, S14: 1 },
      wantLast: 'GATE FAIL at S14 check-memory-score',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12', 'S13', 'S14'],
    },
    {
      id: 'NC-15',
      title: 'S15 红（桩 check-memory-recall-round exit 1）⇒ GATE FAIL at S15，且 S1–S14 都跑过、S15 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 0, S8: 0, S9: 0, S10: 0, S11: 0, S12: 0, S13: 0, S14: 0, S15: 1 },
      wantLast: 'GATE FAIL at S15 check-memory-recall-round',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12', 'S13', 'S14', 'S15'],
    },
    {
      id: 'NC-16',
      title: 'S16 红（桩 check-memory-record-e2e exit 1）⇒ GATE FAIL at S16，且 S1–S15 都跑过、S16 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 0, S8: 0, S9: 0, S10: 0, S11: 0, S12: 0, S13: 0, S14: 0, S15: 0, S16: 1 },
      wantLast: 'GATE FAIL at S16 check-memory-record-e2e',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16'],
    },
    {
      id: 'NC-17',
      title: 'S17 红（桩 check-memory-retrieval-slice exit 1）⇒ GATE FAIL at S17，且 S1–S16 都跑过、S17 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 0, S8: 0, S9: 0, S10: 0, S11: 0, S12: 0, S13: 0, S14: 0, S15: 0, S16: 0, S17: 1 },
      wantLast: 'GATE FAIL at S17 check-memory-retrieval-slice',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16', 'S17'],
    },
    {
      id: 'NC-18',
      title: 'S18 红（桩 h311-topic-store-check exit 1）⇒ GATE FAIL at S18，且 S1–S17 都跑过、S18 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 0, S8: 0, S9: 0, S10: 0, S11: 0, S12: 0, S13: 0, S14: 0, S15: 0, S16: 0, S17: 0, S18: 1 },
      wantLast: 'GATE FAIL at S18 h311-topic-store-check',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16', 'S17', 'S18'],
    },
    {
      id: 'NC-19',
      title: 'S19 红（桩 check-memory-steer exit 1）⇒ GATE FAIL at S19，且 S1–S18 都跑过、S19 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 0, S8: 0, S9: 0, S10: 0, S11: 0, S12: 0, S13: 0, S14: 0, S15: 0, S16: 0, S17: 0, S18: 0, S19: 1 },
      wantLast: 'GATE FAIL at S19 check-memory-steer',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16', 'S17', 'S18', 'S19'],
    },
    {
      id: 'NC-20',
      title: 'S20 红（桩 check-memory-tidy-run exit 1）⇒ GATE FAIL at S20，且 S1–S19 都跑过、S20 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 0, S8: 0, S9: 0, S10: 0, S11: 0, S12: 0, S13: 0, S14: 0, S15: 0, S16: 0, S17: 0, S18: 0, S19: 0, S20: 1 },
      wantLast: 'GATE FAIL at S20 check-memory-tidy-run',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16', 'S17', 'S18', 'S19', 'S20'],
    },
    {
      id: 'NC-21',
      title: 'S21 红（桩 check-memory-tidy-v22-e2e exit 1）⇒ GATE FAIL at S21，且 S1–S20 都跑过、S21 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 0, S8: 0, S9: 0, S10: 0, S11: 0, S12: 0, S13: 0, S14: 0, S15: 0, S16: 0, S17: 0, S18: 0, S19: 0, S20: 0, S21: 1 },
      wantLast: 'GATE FAIL at S21 check-memory-tidy-v22-e2e',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16', 'S17', 'S18', 'S19', 'S20', 'S21'],
    },
    {
      id: 'NC-22',
      title: 'S22 红（桩 check-memory-store-upgrade exit 1）⇒ GATE FAIL at S22，且 S1–S21 都跑过、S22 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 0, S8: 0, S9: 0, S10: 0, S11: 0, S12: 0, S13: 0, S14: 0, S15: 0, S16: 0, S17: 0, S18: 0, S19: 0, S20: 0, S21: 0, S22: 1 },
      wantLast: 'GATE FAIL at S22 check-memory-store-upgrade',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16', 'S17', 'S18', 'S19', 'S20', 'S21', 'S22'],
    },
    {
      id: 'NC-23',
      title: 'S23 红（桩 check-memory-pack exit 1）⇒ GATE FAIL at S23，且 S1–S22 都跑过、S23 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 0, S8: 0, S9: 0, S10: 0, S11: 0, S12: 0, S13: 0, S14: 0, S15: 0, S16: 0, S17: 0, S18: 0, S19: 0, S20: 0, S21: 0, S22: 0, S23: 1 },
      wantLast: 'GATE FAIL at S23 check-memory-pack',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16', 'S17', 'S18', 'S19', 'S20', 'S21', 'S22', 'S23'],
    },
    {
      id: 'NC-24',
      title: 'S24 红（桩 check-memory-forget-merge exit 1）⇒ GATE FAIL at S24，且 S1–S23 都跑过、S24 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 0, S8: 0, S9: 0, S10: 0, S11: 0, S12: 0, S13: 0, S14: 0, S15: 0, S16: 0, S17: 0, S18: 0, S19: 0, S20: 0, S21: 0, S22: 0, S23: 0, S24: 1 },
      wantLast: 'GATE FAIL at S24 check-memory-forget-merge',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16', 'S17', 'S18', 'S19', 'S20', 'S21', 'S22', 'S23', 'S24'],
    },
    {
      id: 'NC-25',
      title: 'S25 红（桩 check-memory-belief-expectation exit 1）⇒ GATE FAIL at S25，且 S1–S24 都跑过、S25 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 0, S8: 0, S9: 0, S10: 0, S11: 0, S12: 0, S13: 0, S14: 0, S15: 0, S16: 0, S17: 0, S18: 0, S19: 0, S20: 0, S21: 0, S22: 0, S23: 0, S24: 0, S25: 1 },
      wantLast: 'GATE FAIL at S25 check-memory-belief-expectation',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16', 'S17', 'S18', 'S19', 'S20', 'S21', 'S22', 'S23', 'S24', 'S25'],
    },
    {
      id: 'NC-26',
      title: 'S26 红（桩 check-memory-emergence exit 1）⇒ GATE FAIL at S26，且 S1–S25 都跑过、S26 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 0, S8: 0, S9: 0, S10: 0, S11: 0, S12: 0, S13: 0, S14: 0, S15: 0, S16: 0, S17: 0, S18: 0, S19: 0, S20: 0, S21: 0, S22: 0, S23: 0, S24: 0, S25: 0, S26: 1 },
      wantLast: 'GATE FAIL at S26 check-memory-emergence',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16', 'S17', 'S18', 'S19', 'S20', 'S21', 'S22', 'S23', 'S24', 'S25', 'S26'],
    },
    {
      id: 'NC-27',
      title: 'S27 红（桩 check-memory-v2-e2e exit 1）⇒ GATE FAIL at S27，且 S1–S26 都跑过、S27 真跑过',
      codes: { S1: 0, S2: 0, S3: 0, S3b: 0, S4: 0, S6: 0, S7: 0, S8: 0, S9: 0, S10: 0, S11: 0, S12: 0, S13: 0, S14: 0, S15: 0, S16: 0, S17: 0, S18: 0, S19: 0, S20: 0, S21: 0, S22: 0, S23: 0, S24: 0, S25: 0, S26: 0, S27: 1 },
      wantLast: 'GATE FAIL at S27 check-memory-v2-e2e',
      wantCode: 1,
      wantRan: ['S1', 'S2', 'S3', 'S3b', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16', 'S17', 'S18', 'S19', 'S20', 'S21', 'S22', 'S23', 'S24', 'S25', 'S26', 'S27'],
    },
  ];
  const rows = [];
  let allOk = true;
  for (const c of cases) {
    const dir = path.join(NEG_ROOT, c.id.toLowerCase());
    makeFakeRoot(dir, c.codes);
    const got = runGateOn(dir, path.join(dir, 'ran.txt'));
    const red = [];
    if (!got.last.startsWith(c.wantLast)) red.push(`末行="${got.last}"（应 ${c.wantLast}）`);
    if (got.code !== c.wantCode) red.push(`exit=${got.code}（应 ${c.wantCode}）`);
    const wantRan = c.wantRan.join(',');
    const gotRan = got.ran.join(',');
    if (wantRan !== gotRan) red.push(`跑过的步=[${gotRan}]（应 [${wantRan}]）`);
    const ok = red.length === 0;
    allOk = allOk && ok;
    rows.push({ id: c.id, title: c.title, ok, red, last: got.last, code: got.code, ran: gotRan });
    console.log(`[gate] ${c.id} ${ok ? 'RED-AS-EXPECTED' : 'UNEXPECTED'} 末行="${got.last}" exit=${got.code} 跑过=[${gotRan}]`);
    if (!ok) for (const r of red) console.log(`[gate]   ✗ ${r}`);
    console.log(`[gate]   ${c.title}`);
  }
  console.log(`[gate] 负控矩阵：${rows.map((r) => `${r.id}=${r.ok ? 'ok' : 'BAD'}`).join(' ')}`);
  if (allOk) {
    console.log('GATE NEG CONTROL PASS（首步真红／中段真红／S3b 真红／S5 真红／S6 真红／S7 真红／S8 真红／S9 真红／S10 真红／S11 真红／S12 真红／S13 真红／S14 真红／S15 真红／S16 真红／S17 真红／S18 真红／S19 真红／S20 真红／S21 真红／S22 真红／S23 真红／S24 真红／S25 真红／S26 真红／S27 真红／二十七步真绿；结论随桩变）');
    return 0;
  }
  console.log('GATE NEG CONTROL FAIL（有负控制不符合预期 ⇒ 本件判据不可信）');
  return 1;
}

process.exit(NEG ? negControl() : main());
