#!/usr/bin/env node
/**
 * app/scripts/check-deps.mjs —— G3 构建依赖检查（门禁 G3）
 *
 * 口径（任务简报 g3 / G3 + 本批 D1）：
 *   校验 `typescript/lib/tsc.js`、`flexsearch` 存在可用；缺则 exit 1，并给出修复命令。
 *   **typescript 的修复命令不再是 `pnpm add`**（实测无效：包壳在、内容被清空时 pnpm 认为已安装、
 *   报 “Already up to date”），改为自动修复脚本 `<root>/app/scripts/fix-deps.mjs`（下 tarball 解压成实体目录）。
 *   **只管在文件**不够：`<...>/typescript/lib/` 目录在但里面没文件（或文件数少于下限）也算红，
 *   判 `EMPTY`，与目录/包整个不在的 `MISSING` **分开报**。
 *   负控：临时改名/清空 ⇒ 必红（`--neg-control`）。
 *
 * 判据（每条都带**绝对路径**；任一红即 exit 1）：
 *   D1 tsc-pkg      `<root>/app/node_modules/typescript/package.json` 可解析，`version` 与 `<root>/app/package.json`
 *                   `devDependencies.typescript` 声明一致。
 *   D1b tsc-lib     `<root>/app/node_modules/typescript/lib/` 是目录且**文件数 ≥ TS_LIB_MIN_FILES**。
 *                   三种读数分开：`OK`（够）/ `EMPTY`（目录在、文件数为 0 或少于下限 —— 典型是
 *                   `.pnpm/typescript@<ver>` 被 pnpm 清空后只留壳）/ `MISSING`（目录或包根本不在）。
 *                   阈值只此一处：见 `TS_LIB_MIN_FILES`。
 *   D2 tsc-entry    `<root>/app/node_modules/typescript/lib/tsc.js` 是常规文件且非空
 *                   （该文件是 shim，真正的实现在同目录 `_tsc.js`，故下面 D3 必须真跑一次）。
 *   D3 tsc-usable   用当前 node 真跑 `<node> <tsc.js> --version`：exit 0 且输出 `Version <x.y.z>`，
 *                   且该版本与 D1 的安装版本一致。
 *   D4 fs-pkg       `flexsearch/package.json` 可从 `<root>/app/package.json` 解析（存在），`version` 与
 *                   `<root>/app/package.json` 的 `dependencies.flexsearch` 声明不冲突（声明是范围时只报读数）。
 *   D5 fs-usable    解析出的入口能 `import()`，取出 `Index` 构造器，建索引 → add → search 命中 ≥1 条。
 *
 * 修复命令（失败时打印，绝对路径）：
 *   typescript  : node "<root>/app/scripts/fix-deps.mjs"      （下 tarball → 解压 → 落成实体目录 → 复验）
 *   flexsearch  : pnpm add flexsearch@<声明范围> --store-dir <root>/.pnpm-store      （在 <root>/app 内执行）
 *
 * 用法（cwd 任意）：
 *   $n app/scripts/check-deps.mjs                # 检查真实仓库，只打印
 *   $n app/scripts/check-deps.mjs --report       # 另外写 app/reports/g3-deps.md（带指纹）
 *   $n app/scripts/check-deps.mjs --neg-control  # 负控：在 _tmp/g3/neg 副本里临时改名 ⇒ 两条必须真红
 *   $n app/scripts/check-deps.mjs --root=<dir>   # 指定工作区根（负控内部用；也可手工指向副本）
 *
 * 负控**不碰真实 node_modules**：并行门禁（G4 tsc 构建）正在用同一份依赖，改名真实目录会互相踩。
 * 做法是把真实的 `package.json` / `lib/` 整个 / flexsearch 入口**复制**进 `_tmp/g3/neg/`，在副本里改名/清空，
 * 再对副本跑同一套判据。副本里改名 ⇒ 必红；把名字改回来 ⇒ 必绿（证明红是改名造成的，不是副本本身坏了）。
 * 本批新增两条（D1）：`lib/` 整体改名 ⇒ D1b=MISSING；`lib/` 清空成空目录 ⇒ D1b=EMPTY（两者读数必须不同）。
 * 修复链的负控在 `app/scripts/fix-deps.mjs` 之外做：对同一副本跑 `fix-deps.mjs` ⇒ 必须恢复成 125 个文件（见 D1 报告）。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(HERE, '..', '..');
const argOf = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit === undefined ? fallback : hit.slice(name.length + 3);
};
const hasFlag = (name) => process.argv.includes(`--${name}`);

const ROOT = path.resolve(argOf('root', DEFAULT_ROOT));
const APP = path.join(ROOT, 'app');
const APP_PKG = path.join(APP, 'package.json');
const WRITE_REPORT = hasFlag('report');
const REPORT_PATH = path.join(APP, 'reports', 'g3-deps.md');
const NEG_DIR = path.join(ROOT, '_tmp', 'g3', 'neg');
const SPAN_MS = 180000; // 只是子进程超时保护，不是判据阈值

/**
 * D1b 判据阈值：`typescript/lib` 下文件数下限。
 * 来源：本批任务简报 D1「lib/ 下文件数 ≥ 50（当前 125）」——不是本脚本自定的数字。
 * 现状 125 个文件、空包 0 个文件，下限取 50 只用于区分「被清空」与「正常树」。
 */
const TS_LIB_MIN_FILES = 50;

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
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

/**
 * 从已解析的入口文件往上找 `name` 的 package.json。
 * 不能直接 `require.resolve('<pkg>/package.json')`：flexsearch 的 `exports` 不导出 package.json
 * （`ERR_PACKAGE_PATH_NOT_EXPORTED`），那只说明 exports 表不全，不说明包缺失。
 */
function findPkgJsonFor(name, entry) {
  let dir = path.dirname(entry);
  for (;;) {
    const candidate = path.join(dir, 'package.json');
    try {
      const pkg = readJson(candidate);
      if (pkg.name === name) return candidate;
    } catch {
      /* 继续往上 */
    }
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

/** 从一个声明版本/范围里取出 install spec 用的部分（不做 semver 求解，只报读数）。 */
const declaredSpec = (v) => (typeof v === 'string' && v.length > 0 ? v : '<未在 app/package.json 声明>');

/** 目录下常规文件数（递归；不数目录本身，符号链接按文件算）。目录不在 ⇒ -1。 */
function countFilesRecursive(dir) {
  let n = 0;
  try {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const child = path.join(dir, e.name);
      if (e.isDirectory()) {
        const sub = countFilesRecursive(child);
        if (sub < 0) return -1;
        n += sub;
      } else {
        n += 1;
      }
    }
  } catch {
    return -1;
  }
  return n;
}

/** 修复命令（绝对路径；`--root` 缺省即本工作区根）。 */
const fixDepsCmd = (root) => `node "${path.join(root, 'app', 'scripts', 'fix-deps.mjs')}"`;

/* ───────────────────────────── 判据 ───────────────────────────── */
function runChecks(root) {
  const app = path.join(root, 'app');
  const appPkgPath = path.join(app, 'package.json');
  const items = [];
  const add = (id, ok, detail, hints = []) => items.push({ id, ok, detail, hints });

  let appPkg = null;
  try {
    appPkg = readJson(appPkgPath);
    add('D0 app-package', true, `${path.join(appPkgPath)} version=${appPkg.version ?? '(none)'}`);
  } catch (e) {
    add('D0 app-package', false, `${path.join(appPkgPath)} 读不了或不是合法 JSON: ${e.message}`, [
      `先修 <root>/app/package.json（合法 JSON，含 type=module）`,
    ]);
    return { root, items };
  }
  const declaredTs = appPkg.devDependencies?.typescript ?? appPkg.dependencies?.typescript;
  const declaredFs = appPkg.dependencies?.flexsearch ?? appPkg.devDependencies?.flexsearch;

  const tsPkgPath = path.join(app, 'node_modules', 'typescript', 'package.json');
  const tscEntry = path.join(app, 'node_modules', 'typescript', 'lib', 'tsc.js');
  let installedTs = null;

  /* D1 tsc-pkg */
  try {
    const pkg = readJson(tsPkgPath);
    installedTs = pkg.version;
    const declaredOk = typeof declaredTs === 'string' && declaredTs.replace(/^[\^~]/, '') === installedTs;
    add(
      'D1 tsc-pkg',
      declaredOk,
      `${tsPkgPath} version=${installedTs}；声明 devDependencies.typescript=${declaredSpec(declaredTs)}` +
        (declaredOk ? '（一致）' : '（与安装版本不一致 ⇒ 构建与声明脱钩）'),
      declaredOk
        ? []
        : [`先跑: ${fixDepsCmd(root)}   （重下 typescript@${declaredSpec(declaredTs)} 并落成实体目录；pnpm add 对空壳无效）`],
    );
  } catch (e) {
    add('D1 tsc-pkg', false, `${tsPkgPath} 缺失/不可解析: ${e.code || e.message}`, [
      `先跑: ${fixDepsCmd(root)}   （重下 typescript@${declaredSpec(declaredTs).replace(/^[\^~]/, '')} 并落成实体目录；pnpm add 对空壳无效）`,
    ]);
  }

  /* D1b tsc-lib —— 目录在不等于包在：数 lib 下文件数，EMPTY 与 MISSING 分开报 */
  const tsLibDir = path.join(app, 'node_modules', 'typescript', 'lib');
  const tsLibStat = statOf(tsLibDir);
  const tsLibCount = tsLibStat && tsLibStat.isDirectory() ? countFilesRecursive(tsLibDir) : -1;
  const tsLibStateFor = !tsLibStat
    ? 'MISSING'
    : !tsLibStat.isDirectory()
      ? 'MISSING'
      : tsLibCount >= TS_LIB_MIN_FILES
        ? 'OK'
        : 'EMPTY';
  add(
    'D1b tsc-lib',
    tsLibStateFor === 'OK',
    `${tsLibStateFor} ${tsLibDir} 文件数=${tsLibCount < 0 ? '(目录不在)' : tsLibCount}（下限 ${TS_LIB_MIN_FILES}）` +
      (tsLibStateFor === 'EMPTY'
        ? '；目录在但内容为空/不足 ⇒ typescript 包内容被清空（pnpm 空壳），不是「未安装」'
        : tsLibStateFor === 'MISSING'
          ? '；包目录整体不在 ⇒ 未安装'
          : ''),
    tsLibStateFor === 'OK'
      ? []
      : [`先跑: ${fixDepsCmd(root)}   （删空壳 → 下 tarball → 解压成 <root>/app/node_modules/typescript 实体目录）`],
  );

  /* D2 tsc-entry */
  const tscStat = statOf(tscEntry);
  add(
    'D2 tsc-entry',
    Boolean(tscStat && tscStat.isFile() && tscStat.size > 0),
    tscStat && tscStat.isFile()
      ? `${tscEntry} size=${tscStat.size} sha256=${sha256(tscEntry).slice(0, 12)}…`
      : `${tscEntry} 不存在或不是常规文件（stat=${tscStat ? 'not-file' : 'ENOENT'}）`,
    tscStat ? [] : [`未跑/已红：先跑 ${fixDepsCmd(root)}`],
  );

  /* D3 tsc-usable：真跑一次编译器入口 */
  let tscRun = null;
  if (tscStat && tscStat.isFile()) {
    const r = spawnSync(process.execPath, [tscEntry, '--version'], {
      cwd: app,
      encoding: 'utf8',
      timeout: SPAN_MS,
    });
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim();
    const m = /Version\s+(\d+\.\d+\.\d+)/.exec(out);
    tscRun = { status: r.status, out, version: m ? m[1] : null, error: r.error };
    const ok = r.status === 0 && tscRun.version !== null && (installedTs === null || tscRun.version === installedTs);
    add(
      'D3 tsc-usable',
      ok,
      `${process.execPath} ${tscEntry} --version ⇒ exit=${r.status} out=${JSON.stringify(out.slice(0, 120))}` +
        (ok ? '' : ` error=${r.error ? r.error.code || r.error.message : '(none)'}`),
      ok ? [] : [`先跑 ${fixDepsCmd(root)}`],
    );
  } else {
    add('D3 tsc-usable', false, '未跑：D2 已红（入口文件不在）', []);
  }

  /* D4 fs-pkg —— 从 app/package.json 解析，保证与 app 内解析结果一致 */
  const appRequire = createRequire(appPkgPath);
  let fsEntry = null;
  let installedFs = null;
  try {
    fsEntry = appRequire.resolve('flexsearch');
    const fsPkgPath = findPkgJsonFor('flexsearch', fsEntry);
    if (!fsPkgPath) throw Object.assign(new Error(`从 ${fsEntry} 向上找不到 name=flexsearch 的 package.json`), { code: 'ENOPKGJSON' });
    const pkg = readJson(fsPkgPath);
    installedFs = pkg.version;
    add('D4 fs-pkg', true, `${fsPkgPath} version=${installedFs}；入口 ${fsEntry}；声明 dependencies.flexsearch=${declaredSpec(declaredFs)}`);
  } catch (e) {
    add('D4 fs-pkg', false, `从 ${appPkgPath} 解析不到 flexsearch: ${e.code || e.message}`, [
      `在 ${app} 内执行: pnpm add flexsearch@${declaredSpec(declaredFs)} --store-dir ${path.join(root, '.pnpm-store')}`,
    ]);
  }

  /* D5 fs-usable：import 入口 → 建索引 → add → search 命中 */
  return importUsable(fsEntry).then((res) => {
    add('D5 fs-usable', res.ok, res.detail, res.ok ? [] : [`在 ${app} 内执行: pnpm add flexsearch@${declaredSpec(declaredFs)} --store-dir ${path.join(root, '.pnpm-store')}`]);
    return { root, items, appPkgPath, declaredTs, declaredFs, installedTs, installedFs, tscRun, fsEntry };
  });
}

async function importUsable(entry) {
  if (!entry) return { ok: false, detail: '未跑：D4 已红（入口解析不到）' };
  try {
    const mod = await import(pathToFileURL(entry).href);
    const Index = mod.Index ?? mod.default?.Index;
    if (typeof Index !== 'function') return { ok: false, detail: `${entry} 里没有 Index 构造器（keys=${Object.keys(mod).join(',')}）` };
    const idx = new Index();
    idx.add(1, 'hello world dependency check');
    idx.add(2, 'second document about tokens');
    const hits = idx.search('world');
    const hitCount = Array.isArray(hits) ? hits.length : hits ? 1 : 0;
    return {
      ok: hitCount >= 1,
      detail: `${entry} import ok；new Index().add×2 → search('world') 命中 ${hitCount} 条`,
    };
  } catch (e) {
    return { ok: false, detail: `${entry} import/实例化失败: ${e.code || e.message}` };
  }
}

/* ───────────────────────────── 输出 ───────────────────────────── */
function printResult(res) {
  const total = res.items.length;
  const passed = res.items.filter((i) => i.ok).length;
  console.log(`CHECK-DEPS root=${res.root}`);
  for (const it of res.items) console.log(`  [${it.ok ? 'PASS' : 'FAIL'}] ${it.id}  ${it.detail}`);
  const fails = res.items.filter((i) => !i.ok);
  if (fails.length) {
    const hints = [...new Set(fails.flatMap((f) => f.hints))];
    for (const h of hints) console.log(`  FIX ${h}`);
    console.log(`DEPS FAIL ${passed}/${total}`);
  } else {
    console.log(`DEPS PASS ${passed}/${total}`);
  }
  return fails.length === 0;
}

function fingerprint(res) {
  return {
    script: path.join(HERE, 'check-deps.mjs'),
    scriptSha256: sha256(path.join(HERE, 'check-deps.mjs')),
    tscEntrySha256: sha256(path.join(APP, 'node_modules', 'typescript', 'lib', 'tsc.js')),
    node: process.version,
    nodeExe: process.execPath,
    root: res.root,
  };
}

function renderReport(res) {
  const fp = fingerprint(res);
  const passed = res.items.filter((i) => i.ok).length;
  const lines = [
    '# G3 构建依赖检查报告',
    '',
    `- 生成时间：${new Date().toISOString()}`,
    `- 工作区根：\`${fp.root}\``,
    `- 检查脚本：\`${fp.script}\``,
    `- 脚本指纹 sha256：\`${fp.scriptSha256}\``,
    `- tsc.js 指纹 sha256：\`${fp.tscEntrySha256}\``,
    `- node：\`${fp.node}\`（\`${fp.nodeExe}\`）`,
    `- 复跑命令：\`"${fp.nodeExe}" "${fp.script}" --report\``,
    `- 结论：**${passed === res.items.length ? 'PASS' : 'FAIL'}** ${passed}/${res.items.length}`,
    '',
    '## 判据读数',
    '',
    '| # | 判据 | 结果 | 读数（绝对路径） |',
    '| --- | --- | --- | --- |',
    ...res.items.map((it, i) => `| ${i + 1} | ${it.id} | ${it.ok ? 'PASS' : 'FAIL'} | ${it.detail.replace(/\|/g, '\\|')} |`),
    '',
    '## 修复命令（失败时）',
    '',
    '```',
    `node "${path.join(res.root, 'app', 'scripts', 'fix-deps.mjs')}"   # typescript 空包/缺失（pnpm add 对空壳无效）`,
    `cd "${APP}" && pnpm add flexsearch@${declaredSpec(res.declaredFs)} --store-dir "${path.join(res.root, '.pnpm-store')}"`,
    '```',
    '',
    '## 负控',
    '',
    '`--neg-control`：把真实文件**复制**到 `_tmp/g3/neg/` 副本里，在副本内临时改名/清空，再对副本跑同一套判据。',
    '改名 ⇒ 必须 FAIL/exit 1；改回 ⇒ 必须 PASS/exit 0（证明红由改名造成）。负控不碰真实 `app/node_modules`（并行门禁正在用）。',
    '本批另加两条：`lib/` 整体改名 ⇒ `D1b` 非 `OK`；`lib/` 清空成空目录 ⇒ `D1b` = `EMPTY`（与 `MISSING` 分开报）。',
    '',
    ...negSection(res.root),
    '',
  ];
  return lines.join('\n');
}

/** 负控读数：有 _tmp/g3/neg-control.json 就嵌进报告，没有就写“未跑”。 */
function negSection(root) {
  const p = path.join(root, '_tmp', 'g3', 'neg-control.json');
  let data = null;
  try {
    data = readJson(p);
  } catch {
    return [`未跑（先执行 \`--neg-control\` 生成 \`${p}\`）`];
  }
  const rows = [
    `读数文件：\`${p}\`（at=${data.at}，结论 ${data.ok ? 'PASS' : 'FAIL'}）`,
    '',
    '| 场景 | 判据读数 | 进程 exit | tsc 判据 | flexsearch 判据 |',
    '| --- | --- | --- | --- | --- |',
    ...data.rows.map(
      (r) =>
        `| ${r.label} | ${r.pass ? 'PASS' : 'FAIL'} | ${r.exit} | ${r.tscOk ? 'PASS' : 'FAIL'} | ${r.flexsearchOk ? 'PASS' : 'FAIL'} |`,
    ),
  ];
  return rows;
}

/* ───────────────────────────── 负控 ───────────────────────────── */
function copyInto(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

async function negControl() {
  const rows = [];
  const realTsPkg = path.join(APP, 'node_modules', 'typescript', 'package.json');
  const appRequire = createRequire(APP_PKG);
  let realFsPkg = null;
  let realFsEntry = null;
  try {
    realFsEntry = appRequire.resolve('flexsearch');
    realFsPkg = findPkgJsonFor('flexsearch', realFsEntry);
    if (!realFsPkg) throw Object.assign(new Error('找不到 flexsearch/package.json'), { code: 'ENOPKGJSON' });
  } catch (e) {
    console.log(`NEG-CONTROL 无法准备夹具：flexsearch 解析失败 ${e.code || e.message}`);
    return { ok: false, rows };
  }

  // 干净重建夹具根目录
  fs.rmSync(NEG_DIR, { recursive: true, force: true });
  const fixApp = path.join(NEG_DIR, 'app');
  const fixTsDir = path.join(fixApp, 'node_modules', 'typescript');
  const fixLib = path.join(fixTsDir, 'lib');
  fs.mkdirSync(fixTsDir, { recursive: true });
  copyInto(APP_PKG, path.join(fixApp, 'package.json'));
  copyInto(realTsPkg, path.join(fixTsDir, 'package.json'));
  // lib/ 整个复制：D1b 数的是 lib 下文件数（下限 TS_LIB_MIN_FILES），只复制 tsc.js 会让基线自己就红。
  const realLib = path.join(APP, 'node_modules', 'typescript', 'lib');
  fs.cpSync(realLib, fixLib, { recursive: true });

  // flexsearch：按包的相对结构复制（入口 + package.json + 其所需目录），保留包内相对路径
  const fsPkgDir = path.dirname(realFsPkg);
  const fsPkgRelDir = path.join(fixApp, 'node_modules', 'flexsearch');
  copyInto(realFsPkg, path.join(fsPkgRelDir, 'package.json'));
  const fsEntryRel = path.relative(fsPkgDir, realFsEntry);
  const fsDistDir = path.join(fsPkgDir, 'dist');
  if (statOf(fsDistDir)?.isDirectory()) {
    fs.cpSync(fsDistDir, path.join(fsPkgRelDir, 'dist'), { recursive: true });
  } else {
    copyInto(realFsEntry, path.join(fsPkgRelDir, fsEntryRel));
  }

  const tscRenamed = path.join(fixLib, 'tsc.js.renamed');
  const tscOriginal = path.join(fixLib, 'tsc.js');
  const fsEntryInFix = path.join(fsPkgRelDir, fsEntryRel);
  const fsRenamed = `${fsEntryInFix}.renamed`;

  const SELF = path.join(HERE, 'check-deps.mjs');
  const runCase = async (label) => {
    const res = await runChecks(NEG_DIR);
    const tsOk = res.items.filter((i) => i.id.startsWith('D1') || i.id.startsWith('D2') || i.id.startsWith('D3')).every((i) => i.ok);
    const fsOk = res.items.filter((i) => i.id.startsWith('D4') || i.id.startsWith('D5')).every((i) => i.ok);
    const libItem = res.items.find((i) => i.id.startsWith('D1b'));
    const libState = /^(OK|EMPTY|MISSING)\b/.exec(libItem?.detail ?? '')?.[1] ?? '(none)';
    // 进程级读数：真起子进程跑本脚本，取 exit code（判据要求“缺则 exit 1”）
    const child = spawnSync(process.execPath, [SELF, `--root=${NEG_DIR}`], { encoding: 'utf8', timeout: SPAN_MS });
    const row = {
      label,
      pass: res.items.every((i) => i.ok),
      tscOk: tsOk,
      flexsearchOk: fsOk,
      libState,
      exit: child.status,
    };
    rows.push(row);
    return row;
  };

  const summary = {};
  try {
    // 1) 基线：副本未改名 ⇒ 必须全绿（否则红不能归因于改名）
    summary.baseline = await runCase('baseline: 副本未改名');
    // 2) 临时改名 tsc.js ⇒ 必须红（D2/D3）
    fs.renameSync(tscOriginal, tscRenamed);
    summary.tscRenamed = await runCase('neg: tsc.js → tsc.js.renamed');
    fs.renameSync(tscRenamed, tscOriginal);
    // 3) lib 整体改名 ⇒ D1b 必须非 OK（MISSING）
    fs.renameSync(fixLib, `${fixLib}.renamed`);
    summary.libMissing = await runCase('neg: lib/ → lib.renamed（MISSING）');
    fs.renameSync(`${fixLib}.renamed`, fixLib);
    // 4) lib 清空成空目录 ⇒ D1b 必须 = EMPTY（与 MISSING 分开报）
    fs.renameSync(fixLib, `${fixLib}.stash`);
    fs.mkdirSync(fixLib);
    summary.libEmpty = await runCase('neg: lib/ 清空成空目录（EMPTY）');
    fs.rmSync(fixLib, { recursive: true, force: true });
    fs.renameSync(`${fixLib}.stash`, fixLib);
    // 5) 临时改名 flexsearch 入口 ⇒ 必须红（D4/D5）
    fs.renameSync(fsEntryInFix, fsRenamed);
    summary.fsRenamed = await runCase('neg: flexsearch 入口 → *.renamed');
    fs.renameSync(fsRenamed, fsEntryInFix);
    // 6) 复原后 ⇒ 必须再次全绿
    summary.restored = await runCase('restored: 名字改回');
  } finally {
    // 夹具留着供复核查看；改名若中途异常，这里不隐藏，交给上面读数判定
  }

  const checks = [
    ['baseline 基线绿（exit 0）', summary.baseline?.pass === true && summary.baseline?.exit === 0],
    ['tsc.js 改名 ⇒ tsc 判据红', summary.tscRenamed?.tscOk === false],
    ['tsc.js 改名 ⇒ exit 1', summary.tscRenamed?.exit === 1],
    ['lib/ 整体改名 ⇒ D1b 非 OK', summary.libMissing?.libState !== 'OK'],
    ['lib/ 整体改名 ⇒ exit 1', summary.libMissing?.exit === 1],
    ['lib/ 清空 ⇒ D1b=EMPTY', summary.libEmpty?.libState === 'EMPTY'],
    ['lib/ 清空 ⇒ exit 1', summary.libEmpty?.exit === 1],
    ['EMPTY 与 MISSING 读数不同', summary.libEmpty?.libState === 'EMPTY' && summary.libMissing?.libState !== 'EMPTY'],
    ['flexsearch 入口改名 ⇒ flexsearch 判据红', summary.fsRenamed?.flexsearchOk === false],
    ['flexsearch 入口改名 ⇒ exit 1', summary.fsRenamed?.exit === 1],
    ['改回 ⇒ 再次全绿（exit 0）', summary.restored?.pass === true && summary.restored?.exit === 0],
  ];
  for (const [name, ok] of checks) console.log(`  [${ok ? 'PASS' : 'FAIL'}] NEG ${name}`);
  for (const r of rows)
    console.log(
      `  · ${r.label}: overall=${r.pass ? 'PASS' : 'FAIL'} exit=${r.exit} tsc=${r.tscOk ? 'PASS' : 'FAIL'} lib=${r.libState} flexsearch=${r.flexsearchOk ? 'PASS' : 'FAIL'}`,
    );

  const ok = checks.every(([, v]) => v);
  const outPath = path.join(ROOT, '_tmp', 'g3', 'neg-control.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(
    outPath,
    JSON.stringify({ at: new Date().toISOString(), fixture: NEG_DIR, script: path.join(HERE, 'check-deps.mjs'), rows, checks, ok }, null, 2),
  );
  console.log(`NEG-CONTROL ${ok ? 'PASS' : 'FAIL'} ${checks.filter(([, v]) => v).length}/${checks.length}  (${outPath})`);
  return { ok, rows };
}

/* ───────────────────────────── main ───────────────────────────── */
const main = async () => {
  if (hasFlag('neg-control')) {
    const { ok } = await negControl();
    process.exit(ok ? 0 : 1);
  }
  const res = await runChecks(ROOT);
  const ok = printResult(res);
  if (WRITE_REPORT) {
    fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
    fs.writeFileSync(REPORT_PATH, renderReport(res));
    console.log(`report ${REPORT_PATH} sha256=${sha256(REPORT_PATH)}`);
  }
  process.exit(ok ? 0 : 1);
};

main().catch((e) => {
  console.error(`CHECK-DEPS 崩溃: ${e?.stack || e}`);
  process.exit(1);
});
