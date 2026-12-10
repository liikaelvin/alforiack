#!/usr/bin/env node
/**
 * app/scripts/build-product.mjs —— **成品目录自动打包（一条命令、幂等、只加不减禁止）**
 *
 * ## 挡什么
 * `product/` 曾是 R100 **手工**打的；之后 B 系列（补演／空闲循环／痕迹面板／请求队列／时间剥离…）改了
 * `app/dist` 与 `app/data`，product 就落后了 —— 而它自己**不知道**自己落后。没有脚本，下次还会落后。
 * 本件把「打一次成品」落成**一条命令**：`node app/scripts/build-product.mjs`。
 *
 * ## 做的事（顺序固定，任一步失败 ⇒ 退出码非 0，打原文）
 * 1. **先构建**：`node <root>/app/node_modules/typescript/lib/tsc.js -p <root>/app/tsconfig.build.json`。
 *    **不许拿过期 dist 打包**：tsc 红 ⇒ 整脚本红，不镜像、不冒烟。
 * 2. **现算行号清单**（〔B-42〕）：`node app/scripts/gen-source-lines.mjs` ⇒ 写 `app/data/source-lines.json`。
 *    成品**不含 `app/src`**，而 `/init/profile` 的每条读数都带行号：开发期现读源码，成品只能读这份清单。
 *    这一步红了（签名串对不上）⇒ 整脚本红：宁可当轮不打，也不打一份行号编出来的成品。
 * 3. **运行必需件自查**（数据件清单见 `REQUIRED_DATA_FILES`、提示词清单见 `REQUIRED_PROMPT_FILES`，来源逐条登记在注释里；缺 ⇒ 点名报缺）。
 * 4. **镜像四样**（先清目标再拷 ⇒ **只加不减被机械排除**）：
 *    - `app/dist` → `product/app/dist`（整棵）
 *    - `app/data` → `product/app/data`（**排除** `*.md`／`*.mjs`／`*.bak`：R100 已证这些非数据件）
 *    - `team/ui` → `product/ui`（**只拷 3 页面 + 2 tokens css + components-glass.html**，不拷 `_render/`／`_snap/`／文档）
 *    - `prompts/*.md`（**仓库根**）→ `product/prompts/`（**全量、不维护白名单、保留文件名**）：
 *      成品要**独立**——信念链（`adapters/creed-config.ts:loadCreedPrompt`）与整理链
 *      （`core/memory/topic-agent.ts:loadTidyPromptBody`）都从 cwd 上溯取 `prompts/`；不把提示词打进去，
 *      成品只能靠"恰好坐在仓库里"摸到仓库那份 ⇒ 成品不自带料。`creed-*.v1.md` 三条是运行必需件（缺即红）。
 * 5. `product/node_modules` **只留 flexsearch**（既有那份；没有就从 `app/node_modules/flexsearch` 补）。
 * 6. `product/app/runtime` **清空**（只留空目录）。
 * 7. 写/更新 `product/package.json`（**只** name／version／type／dependencies(flexsearch)）与
 *    `product/README.md`（**含一行用法**：由脚本生成 ⇒ 干净重建后也在，不靠手工留）。
 * 8. **冒烟**：在产品目录里真起 `node app/dist/cli/serve.js`（随机端口、随机 token）⇒
 *    `GET /health` 就绪（退避轮询，总预算 60s）⇒ `GET /v1/models` ⇒ `GET /app/open` ⇒ 杀进程。任一步失败 ⇒ 红并打原文，
 *    冒烟日志留在 `_tmp/b10/smoke-<时间戳>.log`。**冒烟通过后再次清空 runtime**（成品交出去时是空的）。
 * 9. **对账**：各目录文件数／体积；与上次清单（`_tmp/b10/manifest.json`）比新增／删除／改动件数；写本次清单。
 *    对账里**点名 `source-lines.json`**（B-42：行号清单随 data 进成品，看不见就没打进去）。
 *
 * ## 不做什么（如实登记）
 * - 不拷 `app/src`／`app/scripts`／`app/reports`／`_tmp`／`team` 文档进 product（白名单 + 清空镜像，不是"顺手过滤"）。
 * - 不 `npm install`、不改 `~/.dsh`、不写 `app/runtime`（冒烟在 **product** 目录里写，且写完清掉）。
 * - 不把 tsc 换成别的编译器；不跳过 tsc；不"只加不减"。
 *
 * ## 用法
 * ```
 * node app/scripts/build-product.mjs        # 交付口径：tsc → 行号清单 → 镜像 → 冒烟 → 对账
 * ```
 * 退出码：0＝全绿；1＝任一步失败（tsc 红／缺必需件／镜像红／冒烟红）。先红先停，不做一半继续。
 */

import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { request as httpRequest } from 'node:http';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');
const APP = join(ROOT, 'app');
const PRODUCT = join(ROOT, 'product');
const ARTIFACTS = join(ROOT, '_tmp', 'b10');

const TSCONFIG = join(APP, 'tsconfig.build.json');
const SMOKE_TOKEN = 'build-product-smoke-token';

/**
 * **运行必需件**（`app/data` 下；缺一件 ⇒ 起服务/首屏就崩，所以打包前点名）。
 * 清单来源（逐条，不在本件发明）：
 * - `app/src/cli/serve.ts` 的 `PRODUCT_STATE_FILE` / 三处 `readJsonFile`；
 * - `app/src/adapters/init-preset.ts:13` 的**顶层** `readFileSync('app/data/preset-axis.json')`
 *   （该模块经 `ui-api.js` → `buildAllRoutes` 载入 ⇒ 起服务时就执行）。
 */
const REQUIRED_DATA_FILES = [
  { file: 'app/data/prompt-demo-state-a.json', from: 'app/src/cli/serve.ts:PRODUCT_STATE_FILE（/turn 读它）' },
  { file: 'app/data/extraction.sample-recorded.json', from: 'app/src/cli/serve.ts:readJsonFile（启动装配）' },
  { file: 'app/data/parameters.json', from: 'app/src/cli/serve.ts:readJsonFile（启动装配）' },
  { file: 'app/data/stage5-run-a.json', from: 'app/src/cli/serve.ts:readJsonFile（启动装配）' },
  { file: 'app/data/preset-axis.json', from: 'app/src/adapters/init-preset.ts:13（模块顶层读，启动即执行）' },
  { file: 'app/data/source-lines.json', from: 'app/src/adapters/source-lines.ts:SOURCE_LINES_FILE（成品无 app/src ⇒ /init/profile 的每条读数行号只认这份清单，B-42）' },
];

/** `app/data` → product 的**排除**后缀（R100 已证非数据件；简报逐字列的三种）。 */
const DATA_EXCLUDE_SUFFIXES = ['.md', '.mjs', '.bak'];

/**
 * **提示词运行必需件**（`prompts/` 下；缺一件 ⇒ 信念链／整理链当场读不到）。
 * 清单来源（逐条）：
 * - `app/data/creed.json:prompts.recommend/elect/growth` 三条（`adapters/creed-config.ts:loadCreedPrompt` 读）；
 * - `core/memory/topic-agent.ts:TIDY_V19_PROMPT_PATH`（当前指向 `prompts/topic-merge.v22.md`；整理链读）。
 *   旧 `topic-merge.v19.md` 已归档到 `prompts/archive/`（只作回退锚点，不参与打包必需件）；
 * - `adapters/expectation-continuation-wire.ts:CONTINUATION_PROMPT_PATH`（期待独立链 §11.2 读；
 *   〔B6·YEL-8〕B5 漏登记，成品只能靠「仓库在旁边」摸到仓库那份 ⇒ 补进必需件清单）。
 * 复制本身是**全量**（不维护白名单：`prompts/*.md` 一件不落），这里只做**存在性点名**，不做筛选。
 */
const REQUIRED_PROMPT_FILES = [
  { file: 'prompts/creed-recommend.v1.md', from: 'app/data/creed.json:prompts.recommend（信念链②推荐）' },
  { file: 'prompts/creed-elect.v1.md', from: 'app/data/creed.json:prompts.elect（信念链③选举）' },
  { file: 'prompts/creed-growth.v1.md', from: 'app/data/creed.json:prompts.growth（信念链⑥成长）' },
  { file: 'prompts/topic-merge.v22.md', from: 'app/src/core/memory/topic-agent.ts:TIDY_V19_PROMPT_PATH（整理链；当前指向 v22）' },
  { file: 'prompts/expectation-continuation.v1.md', from: 'app/src/adapters/expectation-continuation-wire.ts:CONTINUATION_PROMPT_PATH（期待独立链 §11.2）' },
];

/** `team/ui` → product/ui 的**白名单**（新壳 4 件 + 2 tokens css + 组件稿 + 开发页）。 */
const UI_FILES = [
  'index.html',
  'favicon.ico',
  'app.js',
  'api.js',
  'styles.css',
  'debug.html',
  'dev.html',
  'design-tokens.css',
  'dsw-tokens.css',
  'components-glass.html',
];

const log = (line) => process.stdout.write(`${line}\n`);
const fail = (line) => {
  process.stderr.write(`${line}\n`);
};

/** 目录存在就先整棵删掉（镜像＝先清后拷；这是"只加不减"被机械排除的那一刀）。 */
function resetDir(dir) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
}

function walkFiles(dir, base = dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, base));
    else if (entry.isFile()) out.push({ path: full, rel: relative(base, full).split(sep).join('/'), bytes: statSync(full).size });
  }
  return out;
}

/** 1) tsc：不许拿过期 dist 打包。用当前 node 跑仓库内的 tsc（不换编译器、不跳过）。 */
function build() {
  const direct = join(APP, 'node_modules', 'typescript', 'lib', 'tsc.js');
  let tsc = existsSync(direct) ? direct : null;
  if (tsc === null) {
    const pnpm = join(APP, 'node_modules', '.pnpm');
    if (existsSync(pnpm)) {
      for (const name of readdirSync(pnpm)) {
        if (!name.startsWith('typescript@')) continue;
        const candidate = join(pnpm, name, 'node_modules', 'typescript', 'lib', 'tsc.js');
        if (existsSync(candidate)) { tsc = candidate; break; }
      }
    }
  }
  if (tsc === null) {
    fail('[fail] 找不到 app/node_modules/typescript/lib/tsc.js（或其 .pnpm 落点）⇒ 不能构建，拒绝打包');
    return 1;
  }
  log(`[1/10] tsc -p ${relative(ROOT, TSCONFIG)}（${relative(ROOT, tsc)}）`);
  // stdio: inherit —— 编译器的原文直接给用户，不截断、不加壳。
  const result = spawnSync(process.execPath, [tsc, '-p', TSCONFIG], { cwd: ROOT, stdio: 'inherit' });
  if (result.error !== undefined) {
    fail(`[fail] tsc 起不来：${result.error.message}`);
    return 1;
  }
  if (result.status !== 0) {
    fail(`[fail] tsc 红（exit ${String(result.status)}）⇒ 不拿过期 dist 打包，停。`);
    return 1;
  }
  log('[1/10] tsc 绿');
  return 0;
}

/**
 * 2) 〔B-42〕行号清单：打包**前**现算 `app/data/source-lines.json`。
 * 为什么必须在镜像之前：成品不含 `app/src`，`/init/profile` 的每条读数行号只能读这份清单 ⇒
 * 清单必须是**本次源码**算的，且**随 `app/data` 一起进成品**（`mirrorData` 会把它拷过去）。
 * 生成器自己带判据（签名串查不到 ⇒ exit 1），本件只传播退出码，不改写它的判据。
 * 清单缺席**不会**让成品崩（运行时给 `line:null` ＋ `lineWhy`），但「成品行号全 null」是交付缺陷 ⇒ 这一步照样红。
 */
function genSourceLines() {
  log('[2/10] 行号清单：gen-source-lines.mjs（app/src 的签名串 ⇒ app/data/source-lines.json）');
  const script = join(APP, 'scripts', 'gen-source-lines.mjs');
  if (!existsSync(script)) {
    fail(`[fail] 找不到生成器：${relative(ROOT, script)}（成品行号清单只能由它现算）`);
    return 1;
  }
  const result = spawnSync(process.execPath, [script], { cwd: ROOT, stdio: 'inherit' });
  if (result.error !== undefined) {
    fail(`[fail] gen-source-lines 起不来：${result.error.message}`);
    return 1;
  }
  if (result.status !== 0) {
    fail(`[fail] gen-source-lines 红（exit ${String(result.status)}）⇒ 不拿编出来的行号打包，停。`);
    return 1;
  }
  log('[2/10] 行号清单已写');
  return 0;
}

/** 3) 运行必需件自查（缺 ⇒ 点名，不靠冒烟崩溃时猜）。 */
function checkRequired() {
  log('[3/10] 运行必需件自查');
  const missing = [
    ...REQUIRED_DATA_FILES.filter((item) => !existsSync(join(ROOT, item.file))),
    ...REQUIRED_PROMPT_FILES.filter((item) => !existsSync(join(ROOT, item.file))),
  ];
  if (missing.length > 0) {
    for (const item of missing) fail(`[fail] 缺运行必需件：${item.file}（来源：${item.from}）`);
    return 1;
  }
  ensurePs1Bom();
  log(`[3/10] 必需件齐（data ${String(REQUIRED_DATA_FILES.length)} 件 ＋ prompts ${String(REQUIRED_PROMPT_FILES.length)} 件）`);
  return 0;
}

/**
 * **成品里的 PowerShell 脚本必须是 UTF-8 带 BOM**。
 *
 * 病根（2026-12-04 实测）：`start.ps1` 是 UTF-8 无 BOM，而本机只有 PowerShell 5.1
 * （没有 `pwsh`）；5.1 对无 BOM 的 .ps1 按系统 ANSI（GBK）读，中文注释的字节把换行
 * 「吃」进双字节字符里，解析器看到的行号整体错位 13 行，报「括号不匹配」——
 * 用户双击就是「直接打不开」。加 BOM 后同一份文件 `Parser::ParseFile` 零错误。
 *
 * 编辑工具（含本仓的 write/edit）不会保留 BOM，所以放在打包这一步自愈：缺了补上，幂等。
 */
const PS1_FILES = ['product/desktop/start.ps1'];
const UTF8_BOM = Buffer.from([0xef, 0xbb, 0xbf]);
function ensurePs1Bom() {
  for (const rel of PS1_FILES) {
    const file = join(ROOT, rel);
    if (!existsSync(file)) continue;
    const raw = readFileSync(file);
    if (raw.subarray(0, UTF8_BOM.length).equals(UTF8_BOM)) continue;
    writeFileSync(file, Buffer.concat([UTF8_BOM, raw]));
    log(`[3/10] 补 UTF-8 BOM：${rel}（PowerShell 5.1 无 BOM 会按 GBK 读，脚本会「打不开」）`);
  }
}

/** 3a) app/dist → product/app/dist（整棵）。 */
function mirrorDist() {
  const src = join(APP, 'dist');
  const dst = join(PRODUCT, 'app', 'dist');
  if (!existsSync(src)) { fail(`[fail] 源目录不在：${relative(ROOT, src)}`); return 1; }
  const before = existsSync(dst) ? walkFiles(dst).length : 0;
  resetDir(dst);
  cpSync(src, dst, { recursive: true });
  const after = walkFiles(dst).length;
  log(`[4/10] dist：${String(before)} 件（旧）→ ${String(after)} 件（新）`);
  return 0;
}

/** 3b) app/data → product/app/data（排除 *.md／*.mjs／*.bak）。 */
/**
 * 〔世界状态〕`app/data` 里有一格是**运行态**，不是发布件：`prompt-demo-state-a.json` 的 `world` 块由
 * `POST /init/confirm` 写入（`persistWorldAtConfirm`）。整棵镜像会把它回滚成开发机那份
 * （实测：断面的 `world.seed=2661d974…`，这个文件里却是 `93847423…`，而提示词读的是这个文件）
 * ⇒ 用户挑了世界，下次打包就被悄悄换掉。这里在镜像前把它（以及同类的运行态件）收起来，镜像后再放回。
 */
const DATA_RUNTIME_FILES = ['prompt-demo-state-a.json'];

function mirrorData() {
  const src = join(APP, 'data');
  const dst = join(PRODUCT, 'app', 'data');
  if (!existsSync(src)) { fail(`[fail] 源目录不在：${relative(ROOT, src)}`); return 1; }
  const before = existsSync(dst) ? walkFiles(dst).length : 0;
  // 产品自己那份运行态（打包期间先寄存在内存里；没有就用仓库这份作初值）
  const kept = new Map();
  for (const name of DATA_RUNTIME_FILES) {
    const file = join(dst, name);
    if (existsSync(file)) kept.set(name, readFileSync(file));
  }
  resetDir(dst);
  let copied = 0;
  let skipped = 0;
  const copyTree = (from, to) => {
    for (const entry of readdirSync(from, { withFileTypes: true })) {
      const source = join(from, entry.name);
      const target = join(to, entry.name);
      if (entry.isDirectory()) { mkdirSync(target, { recursive: true }); copyTree(source, target); continue; }
      if (!entry.isFile()) continue;
      const excluded = DATA_EXCLUDE_SUFFIXES.some((suffix) => entry.name.toLowerCase().endsWith(suffix));
      if (excluded) { skipped += 1; continue; }
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(source, target);
      copied += 1;
    }
  };
  copyTree(src, dst);
  // 放回产品自己的运行态件（存在就覆盖仓库那份；不存在则保留仓库初值）
  for (const [name, content] of kept) {
    writeFileSync(join(dst, name), content);
    log(`[5/10] data：保留产品自己的运行态件 ${name}（不被仓库那份覆盖）`);
  }
  const after = walkFiles(dst).length;
  log(`[5/10] data：${String(before)} 件（旧）→ ${String(after)} 件（新；排除 ${String(skipped)} 件 *.md/*.mjs/*.bak）`);
  if (after !== copied) { fail(`[fail] 镜像不完整：拷了 ${String(copied)} 件，落地 ${String(after)} 件`); return 1; }
  return 0;
}

/** 3c) team/ui → product/ui（白名单六件）。 */
function mirrorUi() {
  const src = join(ROOT, 'team', 'ui');
  const dst = join(PRODUCT, 'ui');
  resetDir(dst);
  const missing = [];
  for (const name of UI_FILES) {
    const source = join(src, name);
    if (!existsSync(source)) { missing.push(name); continue; }
    copyFileSync(source, join(dst, name));
  }
  if (missing.length > 0) { fail(`[fail] team/ui 缺白名单件：${missing.join('／')}`); return 1; }
  log(`[6/10] ui：${String(UI_FILES.length)} 件（只拷页面／tokens／组件稿，不拷 _render／_snap／文档）`);
  return 0;
}

/** 3d) `prompts/*.md`（仓库根）→ `product/prompts/`（**全量**，不维护白名单，保留文件名）。 */
function mirrorPrompts() {
  const src = join(ROOT, 'prompts');
  const dst = join(PRODUCT, 'prompts');
  if (!existsSync(src)) { fail(`[fail] 源目录不在：${relative(ROOT, src)}`); return 1; }
  const names = readdirSync(src, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.md'))
    .map((entry) => entry.name)
    .sort();
  if (names.length === 0) { fail(`[fail] ${relative(ROOT, src)} 下一个 *.md 都没有 ⇒ 成品将不自带任何提示词，拒绝打包`); return 1; }
  resetDir(dst);
  for (const name of names) copyFileSync(join(src, name), join(dst, name));
  const after = walkFiles(dst).length;
  if (after !== names.length) { fail(`[fail] 提示词镜像不完整：拷了 ${String(names.length)} 件，落地 ${String(after)} 件`); return 1; }
  // 存在性点名（运行必需件必须在这批里；不另做白名单筛选）
  const copied = new Set(names);
  const missing = REQUIRED_PROMPT_FILES
    .map((item) => item.file.replace(/^prompts\//u, ''))
    .filter((name) => !copied.has(name));
  if (missing.length > 0) { fail(`[fail] 提示词镜像缺运行必需件：${missing.join('／')}`); return 1; }
  log(`[7/10] prompts：${String(after)} 件（全量 *.md，保留文件名；必需件 ${String(REQUIRED_PROMPT_FILES.length)} 条都在）`);
  return 0;
}

/** 4) product/node_modules 只留 flexsearch（既有那份优先；没有就从 app 补）。 */
function pruneNodeModules() {
  const dst = join(PRODUCT, 'node_modules');
  mkdirSync(dst, { recursive: true });
  const removed = [];
  for (const entry of readdirSync(dst, { withFileTypes: true })) {
    if (entry.name === 'flexsearch') continue;
    rmSync(join(dst, entry.name), { recursive: true, force: true });
    removed.push(entry.name);
  }
  const flexDst = join(dst, 'flexsearch');
  let note = '既有';
  if (!existsSync(flexDst)) {
    const flexSrc = join(APP, 'node_modules', 'flexsearch');
    if (!existsSync(flexSrc)) { fail('[fail] flexsearch 既不在 product 也不在 app/node_modules ⇒ 成品不可用'); return 1; }
    // pnpm 下 `app/node_modules/flexsearch` 是符号链接；成品要**自包含**，故 dereference 拷实体文件
    // （Windows 上 cpSync 默认重建 symlink 会 EPERM —— 这正是"干净重建"跑出来的真实故障）。
    cpSync(flexSrc, flexDst, { recursive: true, dereference: true });
    note = '从 app 补拷';
  }
  log(`[8/10] node_modules：只留 flexsearch（${note}）${removed.length > 0 ? `；删掉 ${removed.join('／')}` : ''}`);
  return 0;
}

/**
 * 5) runtime：**默认保住她的档案**。
 *
 * 改前：无条件清空（`resetDir`）。后果（2026-11-25 实测）：用户刚建好的档被一次打包抹掉，
 *       而且每次打包都会抹 ⇒ 看起来像"建档从来没存下来"。
 * 现在：默认**原样保留** runtime；只有显式 `--fresh`（要交一个干净成品）才清空。
 * 冒烟会在 runtime 里写痕迹 ⇒ 冒烟前后各做一次"快照＋复原"，不靠清空来收尾。
 */
const RUNTIME = join(PRODUCT, 'app', 'runtime');
const KEEP_FILES = ['snapshot.json', 'dead-archive.json', 'draft.json', 'memory.json', 'memory-library.json', 'cognition.json'];

function snapshotRuntime() {
  const keep = {};
  for (const name of KEEP_FILES) {
    const file = join(RUNTIME, name);
    if (existsSync(file)) keep[name] = readFileSync(file);
  }
  return keep;
}

function restoreRuntime(keep) {
  for (const [name, bytes] of Object.entries(keep)) {
    writeFileSync(join(RUNTIME, name), bytes);
  }
  return Object.keys(keep).length;
}

function clearRuntime() {
  const fresh = process.argv.includes('--fresh');
  if (!fresh) {
    log(`[9/10] runtime：保留（未加 --fresh ⇒ 不动她的档案；现有 ${KEEP_FILES.filter((n) => existsSync(join(RUNTIME, n))).length} 个状态件）`);
    return 0;
  }
  resetDir(RUNTIME);
  log(`[9/10] runtime：清空（--fresh，只剩空目录 ${relative(ROOT, RUNTIME)}）`);
  return 0;
}

/** 6) package.json：只写这四格（不搬 app/package.json 的 scripts/devDeps）。 */
function writePackageJson() {
  const pkg = {
    name: 'alforiack-product',
    version: '0.0.0',
    type: 'module',
    dependencies: { flexsearch: '^0.8.212' },
  };
  writeFileSync(join(PRODUCT, 'package.json'), `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');
  log('[9/10] package.json：name／version／type／dependencies(flexsearch)');
  return 0;
}

/**
 * 6b) README.md：**由脚本生成**（不是"顺手留一份"）。
 * 理由：验收①是「删掉 product/ 全目录 ⇒ 一条命令重建」—— 手工留的 README 那一步就没了，
 * 而「成品里有一行用法」本身是交付物，必须跟着构建走。内容只覆盖用法／起服务／页面／环境变量。
 */
function writeReadme() {
  const body = [
    '# alforiack 成品（product/）',
    '',
    '本目录由脚本生成，**不要手改**：改动会被下一次构建整棵覆盖（镜像＝先清后拷）。',
    '',
    '- 打包／更新：`node app/scripts/build-product.mjs`（在仓库根跑：先 tsc，再镜像 dist／data／ui／prompts，再冒烟，最后对账）',
    '- 起服务：`cd product && PRODUCT_PORT=8123 PRODUCT_TOKEN=product-local-token node app/dist/cli/serve.js`',
    '- 页面：**由后端自己发**（同一进程、同一端口）——双击 `product/启动.bat`，窗口地址就是 `http://127.0.0.1:<端口>/`。',
    '- 模型配置：窗口里填「接口地址 + API Key + 模型」（任意 OpenAI 兼容服务），落 `product/state/preferences.json`；不填则用本机 DSH 已配好的模型。',
    '- 环境变量：`PRODUCT_PORT`（端口，缺省 8099）／`PRODUCT_TOKEN`（Bearer token，缺省 product-local-token）／`PRODUCT_MODEL_TARGET`（模型口目标，缺省走 DSH 配置）。',
    '',
  ].join('\n');
  writeFileSync(join(PRODUCT, 'README.md'), body, 'utf8');
  log('[9/10] README.md：写入用法一行（node app/scripts/build-product.mjs）');
  return 0;
}

/** 取一个当前空闲的随机端口（listen 0 → 读 port → 关）。 */
function freePort() {
  return new Promise((resolvePort, rejectPort) => {
    const server = createServer();
    server.once('error', rejectPort);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address !== null ? address.port : 0;
      server.close(() => (port > 0 ? resolvePort(port) : rejectPort(new Error('拿不到空闲端口'))));
    });
  });
}

/** 一次 HTTP GET（返回 status＋body 原文；超时算失败）。 */
function httpGet(port, path) {
  return new Promise((resolveGet) => {
    const req = httpRequest(
      { host: '127.0.0.1', port, path, method: 'GET', headers: { authorization: `Bearer ${SMOKE_TOKEN}` }, timeout: 60_000 },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => resolveGet({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') }));
      },
    );
    req.on('timeout', () => { req.destroy(new Error('请求超时（60s）')); });
    req.on('error', (error) => resolveGet({ status: 0, body: `transport-error: ${error.message}` }));
    req.end();
  });
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** 7) 冒烟：真起服务 → /health 就绪 → /v1/models → /app/open → 杀进程。 */
async function smoke() {
  const port = await freePort();
  const logFile = join(ARTIFACTS, `smoke-${new Date().toISOString().replace(/[:.]/gu, '-')}.log`);
  mkdirSync(ARTIFACTS, { recursive: true });
  const lines = [];
  const record = (chunk) => {
    const text = chunk.toString('utf8');
    lines.push(text);
    writeFileSync(logFile, lines.join(''), 'utf8');
  };
  log(`[10/10] 冒烟：起服务 product/app/dist/cli/serve.js（127.0.0.1:${String(port)}）；日志 ${relative(ROOT, logFile)}`);

  const child = spawn(process.execPath, [join('app', 'dist', 'cli', 'serve.js')], {
    cwd: PRODUCT,
    env: { ...process.env, PRODUCT_PORT: String(port), PRODUCT_TOKEN: SMOKE_TOKEN },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', record);
  child.stderr.on('data', record);
  let exited = false;
  child.on('exit', () => { exited = true; });

  const stop = async () => {
    if (!exited) {
      child.kill();
      for (let i = 0; i < 30 && !exited; i += 1) await sleep(100);
      if (!exited) {
        // Windows 兜底：强杀整棵树（不打扰其它进程）。
        spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
        await sleep(300);
      }
    }
  };

  const reportFailure = async (why) => {
    await stop();
    fail(`[fail] 冒烟红：${why}`);
    fail(`[fail] 冒烟日志：${relative(ROOT, logFile)}`);
    const tail = lines.join('').trim().split(/\r?\n/u).slice(-25).join('\n');
    if (tail !== '') fail(`[fail] 服务原文（末 25 行）：\n${tail}`);
    return 1;
  };

  /* 就绪：**退避轮询** /health（`TASK-MODEL-REASONING·T1`）。
   * 旧写法是"每 100ms 一次、150 次＝15s 死线"——机器一忙/首次预热稍慢就随机红。
   * 现在：起点 100ms、×1.5 退避、封顶 1s，总预算 60s；服务进程退出则立刻停。 */
  const READY_BUDGET_MS = 60_000;
  const readyDeadline = Date.now() + READY_BUDGET_MS;
  let healthy = false;
  let wait = 100;
  while (!exited && Date.now() < readyDeadline) {
    const health = await httpGet(port, '/health');
    if (health.status === 200) { healthy = true; break; }
    await sleep(wait);
    wait = Math.min(1000, Math.round(wait * 1.5));
  }
  if (!healthy) {
    return await reportFailure(exited ? '服务进程已退出（起不来）' : '60s 内 /health 没就绪（退避轮询）');
  }

  const steps = [
    { name: 'GET /v1/models', path: '/v1/models', check: (body) => {
      const parsed = JSON.parse(body);
      const data = parsed?.data;
      if (!Array.isArray(data) || data.length === 0) throw new Error('/v1/models 的 data 不是非空数组');
      return `data[${String(data.length)}] 首项 id=${String(data[0]?.id ?? '(无)')}`;
    } },
    { name: 'GET /app/open', path: '/app/open', check: (body) => {
      const parsed = JSON.parse(body);
      // 服务层信封：`{code:'ok', result:{...}}`；兼容直接给正文的装配（顶层）。
      const payload = typeof parsed?.result === 'object' && parsed.result !== null ? parsed.result : parsed;
      if (typeof payload?.note !== 'string' || payload.note === '') throw new Error('/app/open 响应缺 note');
      if (payload?.turnRefused === true) throw new Error('/app/open 被判 turnRefused');
      return `note 长度 ${String(payload.note.length)}；wiring 块${payload.wiring === undefined ? '缺' : '在'}`;
    } },
  ];
  for (const step of steps) {
    const res = await httpGet(port, step.path);
    if (res.status !== 200) {
      return await reportFailure(`${step.name} ⇒ HTTP ${String(res.status)}；响应原文前 400 字：${res.body.slice(0, 400)}`);
    }
    let detail;
    try { detail = step.check(res.body); } catch (error) {
      return await reportFailure(`${step.name} ⇒ 200 但内容不合：${error instanceof Error ? error.message : String(error)}；原文前 400 字：${res.body.slice(0, 400)}`);
    }
    log(`[10/10] ${step.name} ⇒ 200（${detail}）`);
  }
  await stop();
  log(`[10/10] 冒烟通过（三步：/health 200 → /v1/models 200 → /app/open 200）；服务已杀；日志 ${relative(ROOT, logFile)}`);
  return 0;
}

/** 读上次清单（存在才读；不存在 ⇒ null＝首次，无基线可比）。 */
function readManifest() {
  const file = join(ARTIFACTS, 'manifest.json');
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function writeManifest(files) {
  mkdirSync(ARTIFACTS, { recursive: true });
  const file = join(ARTIFACTS, 'manifest.json');
  writeFileSync(file, `${JSON.stringify({ generatedAt: new Date().toISOString(), files }, null, 0)}\n`, 'utf8');
  return file;
}

/** 8) 对账：各目录文件数／体积；与上次清单比新增／删除／改动。 */
function reconcile(previous) {
  const dirs = [
    ['app/dist', join(PRODUCT, 'app', 'dist')],
    ['app/data', join(PRODUCT, 'app', 'data')],
    ['ui', join(PRODUCT, 'ui')],
    ['prompts', join(PRODUCT, 'prompts')],
    ['node_modules', join(PRODUCT, 'node_modules')],
    ['app/runtime', join(PRODUCT, 'app', 'runtime')],
  ];
  log('');
  log('=== 对账（product/） ===');
  const current = {};
  let totalFiles = 0;
  let totalBytes = 0;
  for (const [name, dir] of dirs) {
    const files = existsSync(dir) ? walkFiles(dir) : [];
    let bytes = 0;
    for (const item of files) {
      bytes += item.bytes;
      current[`${name}/${item.rel}`] = item.bytes;
    }
    totalFiles += files.length;
    totalBytes += bytes;
    log(`  ${name.padEnd(12)} ${String(files.length).padStart(5)} 件  ${(bytes / 1024 / 1024).toFixed(2)} MB`);
  }
  const pkgBytes = existsSync(join(PRODUCT, 'package.json')) ? statSync(join(PRODUCT, 'package.json')).size : 0;
  totalFiles += 1;
  totalBytes += pkgBytes;
  log(`  ${'(总计)'.padEnd(12)} ${String(totalFiles).padStart(5)} 件  ${(totalBytes / 1024 / 1024).toFixed(2)} MB（含 package.json ${String(pkgBytes)} B）`);

  // 〔B-42〕行号清单必须在对账里**看得见**（成品无 app/src ⇒ 行号全靠它；看不见＝没打进去）。
  const lineKey = 'app/data/source-lines.json';
  if (!(lineKey in current)) {
    log(`  source-lines.json  **不在**（${lineKey} 没进成品 ⇒ 成品 /init/profile 的行号会退成 null＋lineWhy）`);
  } else {
    let reading = `${String(current[lineKey])} B`;
    try {
      const doc = JSON.parse(readFileSync(join(PRODUCT, lineKey), 'utf8'));
      const files = Object.keys(doc).filter((key) => key !== 'generatedAt' && key !== 'source');
      const needles = files.reduce((sum, file) => sum + Object.keys(doc[file] ?? {}).length, 0);
      reading += `；generatedAt=${String(doc.generatedAt)}；source=${String(doc.source)}；${String(files.length)} 个文件／${String(needles)} 条行号`;
    } catch (error) {
      reading += `；**读不动**（${error instanceof Error ? error.message : String(error)}）`;
    }
    log(`  source-lines.json  在（${lineKey}，${reading}）`);
  }

  // 〔提示词〕成品**自带 prompts/**：信念链与整理链都从这里取料（缺 ⇒ 成品靠在仓库里才跑得起来）。
  const promptKeys = Object.keys(current).filter((key) => key.startsWith('prompts/'));
  if (promptKeys.length === 0) {
    log('  prompts/  **不在**（成品不自带提示词 ⇒ 信念链②推荐 ENOENT、整理链要靠上溯摸到仓库那份）');
  } else {
    const missingPrompt = REQUIRED_PROMPT_FILES
      .map((item) => item.file)
      .filter((key) => !(key in current));
    log(`  prompts/  在（prompts/，${String(promptKeys.length)} 件；必需件${missingPrompt.length === 0 ? '齐' : `**缺** ${missingPrompt.join('／')}`}）`);
  }

  if (previous === null || typeof previous.files !== 'object' || previous.files === null) {
    log('  与上次相比：无上次基线（首次打；本次清单已写入 _tmp/b10/manifest.json）');
  } else {
    const before = previous.files;
    const beforeKeys = Object.keys(before);
    const currentKeys = Object.keys(current);
    const added = currentKeys.filter((key) => !(key in before));
    const removed = beforeKeys.filter((key) => !(key in current));
    const changed = currentKeys.filter((key) => key in before && before[key] !== current[key]);
    log(`  与上次相比（基线 ${String(previous.generatedAt ?? '(无时间)')}）：新增 ${String(added.length)} 件，删除 ${String(removed.length)} 件，大小变动 ${String(changed.length)} 件`);
    if (added.length > 0) log(`    新增：${added.slice(0, 10).join('／')}${added.length > 10 ? ' …' : ''}`);
    if (removed.length > 0) log(`    删除：${removed.slice(0, 10).join('／')}${removed.length > 10 ? ' …' : ''}`);
    if (changed.length > 0) log(`    变动：${changed.slice(0, 10).join('／')}${changed.length > 10 ? ' …' : ''}`);
  }
  writeManifest(current);
  log('=== 对账结束 ===');
  log('');
  return 0;
}

async function main() {
  mkdirSync(ARTIFACTS, { recursive: true });
  log(`[build-product] 根：${ROOT}`);
  log(`[build-product] 成品：${PRODUCT}`);

  if (build() !== 0) process.exit(1);
  if (genSourceLines() !== 0) process.exit(1);
  if (checkRequired() !== 0) process.exit(1);

  const previous = readManifest();
  if (mirrorDist() !== 0) process.exit(1);
  if (mirrorData() !== 0) process.exit(1);
  if (mirrorUi() !== 0) process.exit(1);
  if (mirrorPrompts() !== 0) process.exit(1);
  if (pruneNodeModules() !== 0) process.exit(1);
  clearRuntime();
  if (writePackageJson() !== 0) process.exit(1);
  if (writeReadme() !== 0) process.exit(1);

  const keptBeforeSmoke = snapshotRuntime();
  if ((await smoke()) !== 0) process.exit(1);
  // 冒烟会在 runtime 里写痕迹：把他的东西原样放回（不清空整目录，否则连档案一起没了）
  restoreRuntime(keptBeforeSmoke);
  reconcile(previous);

  log('[build-product] 完成：product/ 已是当前 dist＋data＋ui＋prompts 的镜像。');
}

await main();
