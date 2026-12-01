#!/usr/bin/env node
/**
 * app/scripts/fix-deps.mjs —— typescript「空包」自动修复（D1）
 *
 * ## 为什么需要它（真实故障）
 * `app/node_modules/typescript` 曾经是指向 `app/node_modules/.pnpm/typescript@<ver>/node_modules/typescript`
 * 的**空壳**：目录在、`lib/` 里 0 个文件。此时 `pnpm install` / `pnpm add --force` **都无效**
 * （pnpm 认定“已安装”，报 “Already up to date”），构建器 `tsc.js` 不存在，`gate` 的 S1 直接红。
 * 手工修法是：下 tarball → 解压 → 把 `package/` 落成**实体目录** `app/node_modules/typescript`。
 * 本脚本把手工步骤固化，`check-deps.mjs` 判红时打印的就是它。
 *
 * ## 它做什么（顺序即实现口径）
 *   0. 复验现状：`<root>/app/node_modules/typescript/lib` 文件数 ≥ `TS_LIB_MIN_FILES` 且 `lib/tsc.js` 非空
 *      ⇒ **已正常**，打印读数并 exit 0（**不下载、不改任何东西**，故可重复执行）。
 *   1. 删掉空壳/坏壳：`<root>/app/node_modules/.pnpm/typescript@<ver>`、
 *      `<root>/app/node_modules/.pnpm/typescript@<ver>/node_modules/typescript`、
 *      `<root>/app/node_modules/typescript`（符号链接直接摘链；目录递归删，删除前打印文件数）。
 *   2. 下 tarball：`https://registry.npmmirror.com/typescript/-/typescript-<ver>.tgz`
 *      （`<ver>` 取自 `<root>/app/package.json` 的声明，本脚本**不自行指定版本**；跟随 3xx 跳转）。
 *   3. `tar -xzf` 解压到 `<root>/_tmp/d1e/extract-<ver>`，把 `package/` **移动**成
 *      `<root>/app/node_modules/typescript`（实体目录，不是链接）。
 *   4. 复验：`lib/tsc.js` 存在且非空、`lib` 文件数 ≥ `TS_LIB_MIN_FILES`；任一不满足 ⇒ exit 1。
 *
 * ## 数的来源（不新造）
 * - `TS_LIB_MIN_FILES = 50`：与 `check-deps.mjs` 同一口径（本批任务简报 D1「lib/ 下文件数 ≥ 50，当前 125」）。
 * - 版本号：`<root>/app/package.json` 的 `devDependencies.typescript` / `dependencies.typescript` 声明。
 * - registry 地址：任务简报 D1 给出的 `https://registry.npmmirror.com/typescript/-/typescript-<ver>.tgz`。
 *
 * ## 用法（cwd 任意）
 *   node app/scripts/fix-deps.mjs              # 修真实仓库（正常时秒过，不动任何文件）
 *   node app/scripts/fix-deps.mjs --root=<dir> # 指定工作区根（负控/复核在副本上跑，不碰真实 node_modules）
 * 退出码：0＝已正常或已修好且复验通过；1＝修复失败（并打印失败读数与绝对路径）。
 */
import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(HERE, '..', '..');
const argOf = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit === undefined ? fallback : hit.slice(name.length + 3);
};
const ROOT = path.resolve(argOf('root', DEFAULT_ROOT));
const APP = path.join(ROOT, 'app');
const APP_PKG = path.join(APP, 'package.json');
const TS_DIR = path.join(APP, 'node_modules', 'typescript');
const TS_LIB = path.join(TS_DIR, 'lib');
const TSC_ENTRY = path.join(TS_LIB, 'tsc.js');
const CACHE_DIR = path.join(ROOT, '_tmp', 'd1e');
const MAX_REDIRECTS = 5; // 只是 HTTP 跳转次数上限，不是判据阈值

/** 与 check-deps.mjs 同一口径；来源见文件头「数的来源」。 */
const TS_LIB_MIN_FILES = 50;

const log = (msg) => console.log(`[fix-deps] ${msg}`);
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
const lstatOf = (p) => {
  try {
    return fs.lstatSync(p);
  } catch {
    return null;
  }
};

/** 目录下常规文件数（递归）；目录不在 ⇒ -1。与 check-deps.mjs 的 D1b 同算法。 */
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

/** 现状复验：返回 {ok, state, libCount, tscSize}；state ∈ OK / EMPTY / MISSING。 */
function verify(root) {
  const lib = path.join(root, 'app', 'node_modules', 'typescript', 'lib');
  const tsc = path.join(lib, 'tsc.js');
  const libStat = statOf(lib);
  if (!libStat || !libStat.isDirectory()) return { ok: false, state: 'MISSING', lib, libCount: -1, tsc, tscSize: -1 };
  const libCount = countFilesRecursive(lib);
  const tscStat = statOf(tsc);
  const tscSize = tscStat && tscStat.isFile() ? tscStat.size : -1;
  const ok = libCount >= TS_LIB_MIN_FILES && tscSize > 0;
  return { ok, state: libCount >= TS_LIB_MIN_FILES ? 'OK' : 'EMPTY', lib, libCount, tsc, tscSize };
}

/** 声明版本（去掉 ^ / ~ / = 前缀，非 semver 求解）。 */
function declaredVersion(appPkg) {
  const raw = appPkg.devDependencies?.typescript ?? appPkg.dependencies?.typescript;
  if (typeof raw !== 'string' || raw.length === 0) return null;
  const v = raw.replace(/^[\^~=]+/, '').trim();
  return /^\d+\.\d+\.\d+/.test(v) ? v : null;
}

/** 删一个路径（符号链接/junction 只摘链，目录递归删）；返回读数行。 */
function removePath(p) {
  const st = lstatOf(p);
  if (!st) return `${p} 不存在（跳过）`;
  if (st.isSymbolicLink()) {
    fs.unlinkSync(p);
    return `摘掉链接 ${p}`;
  }
  if (st.isDirectory()) {
    const n = countFilesRecursive(p);
    fs.rmSync(p, { recursive: true, force: true });
    return `删除目录 ${p}（删前文件数=${n}）`;
  }
  fs.rmSync(p, { force: true });
  return `删除文件 ${p}`;
}

/** GET 跟随跳转，落盘到 dest。 */
function download(url, dest, redirectsLeft = MAX_REDIRECTS) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      { headers: { 'user-agent': 'dsh-fix-deps/1 (+typescript tarball repair)', accept: '*/*' }, timeout: 120000 },
      (res) => {
        const code = res.statusCode ?? 0;
        if (code >= 300 && code < 400 && res.headers.location && redirectsLeft > 0) {
          res.resume();
          const next = new URL(res.headers.location, url).href;
          log(`HTTP ${code} → 跟随跳转到 ${next}`);
          resolve(download(next, dest, redirectsLeft - 1));
          return;
        }
        if (code !== 200) {
          res.resume();
          reject(new Error(`HTTP ${code}（${url}）`));
          return;
        }
        const tmp = `${dest}.part`;
        const out = fs.createWriteStream(tmp);
        res.pipe(out);
        out.on('finish', () => {
          out.close(() => {
            fs.renameSync(tmp, dest);
            resolve({ url, bytes: fs.statSync(dest).size });
          });
        });
        out.on('error', reject);
        res.on('error', reject);
      },
    );
    req.on('timeout', () => req.destroy(new Error('下载超时')));
    req.on('error', reject);
  });
}

const runNode = (argv, cwd) => spawnSync(process.execPath, argv, { cwd, encoding: 'utf8', timeout: 300000 });

async function main() {
  log(`root=${ROOT}`);
  log(`node=${process.execPath} (${process.version})`);
  log(`script=${fileURLToPath(import.meta.url)} sha256=${sha256(fileURLToPath(import.meta.url))}`);

  let appPkg;
  try {
    appPkg = JSON.parse(fs.readFileSync(APP_PKG, 'utf8'));
  } catch (e) {
    log(`FAIL 读不了 ${APP_PKG}: ${e.message}`);
    return 1;
  }
  const version = declaredVersion(appPkg);
  if (version === null) {
    log(`FAIL ${APP_PKG} 没声明可用的 typescript 版本（devDependencies.typescript=${JSON.stringify(appPkg.devDependencies?.typescript)}）`);
    return 1;
  }
  const pnpmPkgDir = path.join(APP, 'node_modules', '.pnpm', `typescript@${version}`);
  const pnpmInner = path.join(pnpmPkgDir, 'node_modules', 'typescript');
  log(`声明版本 typescript@${version}（来自 ${APP_PKG}）`);

  /* 0. 现状复验 */
  const before = verify(ROOT);
  log(`现状 state=${before.state} lib 文件数=${before.libCount} tsc.js size=${before.tscSize}（下限 ${TS_LIB_MIN_FILES}）路径 ${before.lib}`);
  if (before.ok) {
    log(`ALREADY-OK 已满足判据，不下载、不改动任何文件（可重复执行）`);
    const v = runNode([before.tsc, '--version'], APP);
    log(`INFO ${before.tsc} --version ⇒ exit=${v.status} out=${JSON.stringify(`${v.stdout ?? ''}${v.stderr ?? ''}`.trim().slice(0, 80))}`);
    return 0;
  }
  log(`需修复（state=${before.state}；pnpm add/install 对空壳无效，故走 tarball 替换）`);

  /* 1. 删空壳 */
  log(`步骤 1/4 删除空壳：${pnpmPkgDir} / ${pnpmInner} / ${TS_DIR}`);
  for (const p of [pnpmInner, pnpmPkgDir, TS_DIR]) log(`  · ${removePath(p)}`);

  /* 2. 下 tarball */
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const tgz = path.join(CACHE_DIR, `typescript-${version}.tgz`);
  const url = `https://registry.npmmirror.com/typescript/-/typescript-${version}.tgz`;
  log(`步骤 2/4 下载 ${url} → ${tgz}`);
  try {
    const got = await download(url, tgz);
    log(`  · 下载完成 bytes=${got.bytes} sha256=${sha256(tgz)}`);
  } catch (e) {
    log(`FAIL 下载失败: ${e.message}`);
    log(`FAIL 现状：${TS_DIR} 已删除、tarball 未取到 ⇒ typescript 现在不可用；网络恢复后重跑本脚本即可`);
    return 1;
  }

  /* 3. 解压 + 落成实体目录 */
  const stage = path.join(CACHE_DIR, `extract-${version}`);
  fs.rmSync(stage, { recursive: true, force: true });
  fs.mkdirSync(stage, { recursive: true });
  log(`步骤 3/4 tar -xzf ${tgz} -C ${stage}`);
  // Windows 上实测（_tmp/d1e/tar-probe.mjs 三种写法）：GNU/msys tar 既会把 `-f C:\...` 的盘符当
  // `host:file`，也不认 `-C C:\...` 里的反斜杠。可用的组合只有：**归档用相对名 + cwd = 归档所在目录**，
  // `-C` 用正斜杠路径。
  const posixPath = (p) => p.split(path.sep).join('/');
  const tar = spawnSync('tar', ['-xzf', path.basename(tgz), '-C', posixPath(stage)], {
    cwd: path.dirname(tgz),
    encoding: 'utf8',
    timeout: 300000,
  });
  log(`  · tar exit=${tar.status}${tar.error ? ` error=${tar.error.code || tar.error.message}` : ''}`);
  if (tar.status !== 0) {
    log(`FAIL 解压失败 stderr=${JSON.stringify((tar.stderr ?? '').trim().slice(0, 300))}`);
    return 1;
  }
  const pkgDir = path.join(stage, 'package');
  const stagedLib = path.join(pkgDir, 'lib');
  const stagedCount = countFilesRecursive(stagedLib);
  log(`  · 解压出 ${pkgDir}；其 lib 文件数=${stagedCount}`);
  if (stagedCount < TS_LIB_MIN_FILES) {
    log(`FAIL tarball 里 lib 文件数 ${stagedCount} < 下限 ${TS_LIB_MIN_FILES} ⇒ tarball 不可信，不落盘`);
    return 1;
  }
  fs.rmSync(TS_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(TS_DIR), { recursive: true });
  try {
    fs.renameSync(pkgDir, TS_DIR);
  } catch {
    fs.cpSync(pkgDir, TS_DIR, { recursive: true });
    fs.rmSync(pkgDir, { recursive: true, force: true });
  }
  log(`  · 落成实体目录 ${TS_DIR}（isSymbolicLink=${lstatOf(TS_DIR)?.isSymbolicLink() ?? 'missing'}）`);

  /* 4. 复验 */
  const after = verify(ROOT);
  log(`步骤 4/4 复验 state=${after.state} lib 文件数=${after.libCount}（下限 ${TS_LIB_MIN_FILES}）tsc.js size=${after.tscSize} 路径 ${after.tsc}`);
  if (!after.ok) {
    log(`FAIL 复验未通过：${after.tsc} 缺失/为空，或 lib 文件数 ${after.libCount} < ${TS_LIB_MIN_FILES}`);
    return 1;
  }
  const v = runNode([after.tsc, '--version'], APP);
  log(`INFO ${after.tsc} --version ⇒ exit=${v.status} out=${JSON.stringify(`${v.stdout ?? ''}${v.stderr ?? ''}`.trim().slice(0, 80))}`);
  log(`FIXED typescript@${version} 已恢复为实体目录；下一步跑 node "${path.join(ROOT, 'app', 'scripts', 'check-deps.mjs')}" 复验`);
  return 0;
}

main()
  .then((code) => process.exit(code))
  .catch((e) => {
    console.error(`[fix-deps] 崩溃: ${e?.stack || e}`);
    process.exit(1);
  });
