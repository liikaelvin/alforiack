#!/usr/bin/env node
/**
 * app/selfcheck/check-apk-build.mjs —— **APK 构建的机检**（`task-148`）
 *
 * ## 它做什么
 * 1. **跑一次构建**（默认；`--no-build` 可跳过）——`pwsh -NoProfile -File phone/build-apk.ps1`；
 * 2. 对产物 `phone/out/rolesim-v0-debug.apk` **逐条断言**（见下）。
 *
 * ## 七条判据（每步先断言解析数 >0，否则该步判无效 —— `DF-013`）
 * ① **APK 存在**；② **六条目齐**（`AndroidManifest.xml`／`resources.arsc`／`classes.dex`／
 * `assets/www/index.html`／`assets/www/client.js`／`assets/www/transport-fetch.js`）；
 * ③ **无反斜杠条目**（ZIP 条目名里不得出现 `\`）；④ **清单字段正确**（`aapt2 dump badging`：
 * `package: name='ai.dsh.rolesim'`＋可启动 Activity `ai.dsh.rolesim.MainActivity`＋`INTERNET` 权限）；
 * ⑤ **`classes.dex` 非空**；⑥ **`apksigner verify` 通过**；
 * ⑦ **内嵌 `client.js`／`transport-fetch.js` 与 `app/dist/clients/mobile/**` 逐字节一致**。
 *
 * ## 两条负控制（必须真报错）
 * - **NC1**：**反斜杠样本**（伪造一份含 `assets/www\client.js` 的条目表）⇒ ③ **FAIL**；
 * - **NC2**：**改一个字节的客户端样本**（伪造一份 client.js 内容）⇒ ⑦ **FAIL**。
 *
 * ## 说明（单进程口径）
 * 本检查**会起子进程**（跑构建脚本与 `aapt2`／`apksigner`——构建本身离不开工具链），
 * 因此总闸 `check-all.mjs` 按"含 `child_process` 者跳过"的既定规则**跳过**它（这是设计如此，不是漏跑）。
 *
 * 用法：`node app/selfcheck/check-apk-build.mjs [--no-build] [--apk <path>]`
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 */

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
/**
 * `task-154`：**检查构建到自己的独立目录**（`phone/out-check/`；**绝不写 `phone/out/`**）——
 * 原来它直接构建进 `phone/out/`，而那正是**被检产物的所在** ⇒ 复核窗口内"复核者自己"改写了被检件
 * （`task-152` 因此触发第 20 条、判「无法判定」，且**无法归因到某个写者**）。现在断言只针对**自己构建的那份**。
 */
const CHECK_OUT_DIR = join(root, 'phone', 'out-check');
const apkIndex = process.argv.indexOf('--apk');
const apkPath = apkIndex === -1 ? join(CHECK_OUT_DIR, 'rolesim-v0-debug.apk') : process.argv[apkIndex + 1];
const skipBuild = process.argv.includes('--no-build');
const bt = join(root, '.toolchain-phone', 'android-sdk', 'build-tools', '34.0.0');
const aapt2 = join(bt, 'aapt2.exe');
const apksigner = join(bt, 'apksigner.bat');
const jdkBin = join(root, '.toolchain-phone', 'jdk17.0.20_12', 'bin');

const REQUIRED_ENTRIES = ['AndroidManifest.xml', 'resources.arsc', 'classes.dex', 'assets/www/index.html', 'assets/www/client.js', 'assets/www/transport-fetch.js'];

// ── ZIP 中央目录读取（只读；不引第三方） ──────────────────────────────────────
function readZipEntries(buffer) {
  let eocd = -1;
  for (let i = buffer.length - 22; i >= 0 && i > buffer.length - 66_000; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x0605_4b50) {
      eocd = i;
      break;
    }
  }
  if (eocd === -1) throw new Error('不是 ZIP（找不到 EOCD）');
  const count = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  const entries = [];
  for (let index = 0; index < count; index += 1) {
    if (buffer.readUInt32LE(offset) !== 0x0201_4b50) throw new Error(`中央目录第 ${String(index)} 条签名不对`);
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const size = buffer.readUInt32LE(offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.slice(offset + 46, offset + 46 + nameLength).toString('utf8');
    entries.push({ name, method, compressedSize, size, localOffset });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

function readEntryData(buffer, entry) {
  const local = entry.localOffset;
  const nameLength = buffer.readUInt16LE(local + 26);
  const extraLength = buffer.readUInt16LE(local + 28);
  const start = local + 30 + nameLength + extraLength;
  const raw = buffer.slice(start, start + entry.compressedSize);
  return entry.method === 0 ? raw : inflateRawSync(raw);
}

/** 判据本体（对**任意一份"读数"对象**求值 ⇒ 负控制复用）。 */
function evaluate(reading) {
  const out = [];
  const push = (name, ok, detail) => out.push({ name, ok: Boolean(ok), detail });

  push('① APK 存在', reading.exists === true, `path=${reading.path}`);
  const names = Array.isArray(reading.entries) ? reading.entries.map((entry) => entry.name) : [];
  // **分层口径**（`task-154` ③）：**载荷条目**≠**总条目**（总条目＝载荷＋签名信封 3）
  const payload = names.filter((name) => !name.startsWith('META-INF/'));
  const envelope = names.filter((name) => name.startsWith('META-INF/'));
  const missing = REQUIRED_ENTRIES.filter((required) => !names.includes(required));
  push('② 载荷六条目齐（**分层口径**）', payload.length > 0 && missing.length === 0, `**载荷=${String(payload.length)}**;总条目=${String(names.length)}（签名信封 ${String(envelope.length)}）;缺=${JSON.stringify(missing)}`);
  const backslash = names.filter((name) => name.includes('\\'));
  push('③ 无反斜杠条目', names.length > 0 && backslash.length === 0, `反斜杠条目=${JSON.stringify(backslash)}`);
  push('④ 清单字段正确（包名／可启动 Activity／INTERNET）', reading.badging?.packageOk === true && reading.badging?.activityOk === true && reading.badging?.internetOk === true, `badging=${JSON.stringify(reading.badging)}`);
  const dex = (reading.entries ?? []).find((entry) => entry.name === 'classes.dex');
  push('⑤ classes.dex 非空', typeof dex?.size === 'number' && dex.size > 0, `classes.dex 大小=${String(dex?.size)}`);
  push('⑥ apksigner verify 通过', reading.verified === true, `verify=${String(reading.verified)}`);
  const compared = Array.isArray(reading.clientCompare) ? reading.clientCompare : [];
  push('⑦ 内嵌 client.js／transport-fetch.js 与 app/dist/clients/mobile/** 逐字节一致', compared.length === 2 && compared.every((item) => item.equal === true), JSON.stringify(compared));
  // ⑧（`task-154` ①）**载荷中不得出现 `*.bak`**（备份文件绝不进包）
  const bakEntries = payload.filter((name) => name.endsWith('.bak'));
  push('⑧ 载荷中无 `*.bak`（备份不进包）', payload.length > 0 && bakEntries.length === 0, `bak 条目=${JSON.stringify(bakEntries)}`);

  // ⑨⑩（`task-156`）**两页的硬口径**：薄壳＝只导航（无 fetch／无 module）＋可见失败面；手机页＝同源相对路径＋可见失败面
  const pages = reading.pages ?? {};
  const shell = String(pages.shellHtml ?? '');
  const page = String(pages.mobilePageSource ?? '');
  const shellHasOnerror = shell.includes('window.onerror');
  const pageHasOnerror = page.includes('window.onerror');
  push('⑨ 薄壳页：含 `window.onerror` ＋ **无 `fetch(`** ＋ **无 `type="module"`**', shellHasOnerror && !shell.includes('fetch(') && !shell.includes('type="module"'), `含 onerror=${String(shellHasOnerror)};含 fetch(=${String(shell.includes('fetch('))};含 module=${String(shell.includes('type="module"'))}`);
  const absoluteInPage = /https?:\/\//u.test(page);
  push('⑩ 手机页：含 `window.onerror` ＋ **无绝对基址（一律同源相对路径）**', pageHasOnerror && !absoluteInPage, `含 onerror=${String(pageHasOnerror)};含绝对基址=${String(absoluteInPage)}`);

  // ⑪⑫（`task-160`）**两份测试样例**：页上两个按钮＋当前选中标识；两份各 9 区块齐
  const sampleData = reading.pages?.samples ?? {};
  const archives = Array.isArray(sampleData.archives) ? sampleData.archives : [];
  const blockNames = Array.isArray(sampleData.blockNames) ? sampleData.blockNames : [];
  const notice = String(sampleData.notice ?? '');
  const buttons = ['jia', 'yi'].filter((id) => page.includes(`pickSample('${id}')`)).length;
  const indicator = page.includes('id="cur"') && page.includes(notice);
  push('⑪ 手机页含两个样例按钮（样例甲／样例乙）＋ 当前选中标识 ＋ 样例标注', buttons === 2 && indicator, `按钮=${String(buttons)}；含标识与标注=${String(indicator)}；标注="${notice}"`);
  const perSample = archives.map((sample) => ({ id: sample.id, blocks: Object.keys(sample.blocks ?? {}).length, missing: blockNames.filter((name) => !(name in (sample.blocks ?? {}))) }));
  push('⑫ 两份档案各 9 个区块齐（名字／性格／说话方式／时间／地点／动机／关系／边界／补充）', archives.length === 2 && blockNames.length === 9 && perSample.every((item) => item.blocks === 9 && item.missing.length === 0), `按份=${JSON.stringify(perSample)}`);

  return out;
}

// ── 真跑构建（可跳过） ────────────────────────────────────────────────────────
/** **PowerShell 解释器解析**（实测：Node 子进程的 PATH 里**没有 `pwsh`**，但 `powershell.exe` 可用）⇒ 逐个探测。 */
function resolveShell() {
  for (const candidate of ['pwsh', 'pwsh.exe', 'powershell.exe']) {
    const probe = spawnSync(candidate, ['-NoProfile', '-Command', '$PSVersionTable.PSVersion.Major'], { encoding: 'utf8' });
    if (probe.status === 0) return candidate;
  }
  return null;
}

if (!skipBuild) {
  const shell = resolveShell();
  if (shell === null) {
    console.error('[check-apk-build] 前置不满足：找不到可用的 PowerShell（试过 pwsh／pwsh.exe／powershell.exe）');
    process.exit(2);
  }
  // `-ExecutionPolicy Bypass`：**只对本次调用生效**（Windows PowerShell 5.1 默认策略会拦 .ps1；**不改系统策略**）
  const build = spawnSync(shell, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', join(root, 'phone', 'build-apk.ps1'), '-OutDir', CHECK_OUT_DIR], { encoding: 'utf8' });
  if (build.status !== 0) {
    console.error(`[check-apk-build] 前置不满足：构建失败（shell=${shell}; exit=${String(build.status)}; error=${String(build.error?.code ?? '-')}）\n${String(build.stdout ?? '').slice(-800)}\n${String(build.stderr ?? '').slice(-400)}`);
    process.exit(2);
  }
}

if (!existsSync(apkPath)) {
  console.error(`[check-apk-build] 前置不满足：找不到产物 ${apkPath}`);
  process.exit(2);
}
const apk = readFileSync(apkPath);
const entries = readZipEntries(apk);
if (entries.length === 0) {
  console.error('[check-apk-build] 前置不满足：ZIP 条目解析数=0 ⇒ 本轮判定无效（DF-013）');
  process.exit(2);
}

// ④ 清单：`aapt2 dump badging`
const badging = spawnSync(aapt2, ['dump', 'badging', apkPath], { encoding: 'utf8', env: { ...process.env, JAVA_HOME: join(root, '.toolchain-phone', 'jdk17.0.20_12'), PATH: `${jdkBin};${process.env.PATH ?? ''}` } });
const badgingText = String(badging.stdout ?? '');
const badgingReading = {
  packageOk: badgingText.includes("package: name='ai.dsh.rolesim'"),
  activityOk: badgingText.includes('ai.dsh.rolesim.MainActivity'),
  internetOk: /uses-permission: name='android\.permission\.INTERNET'/u.test(badgingText),
  parsedLines: badgingText.split('\n').length,
};

// ⑥ apksigner verify（`.bat` ⇒ 必须 `shell: true`，否则 Windows 下起不来）
const verify = spawnSync(apksigner, ['verify', '--print-certs', apkPath], { encoding: 'utf8', shell: true, env: { ...process.env, JAVA_HOME: join(root, '.toolchain-phone', 'jdk17.0.20_12'), PATH: `${jdkBin};${process.env.PATH ?? ''}` } });

// ⑦ 内嵌客户端 逐字节比对
const compares = ['client.js', 'transport-fetch.js'].map((name) => {
  const embedded = entries.find((entry) => entry.name === `assets/www/${name}`);
  if (embedded === undefined) return { file: name, equal: false, reason: 'APK 里没有该条目' };
  const inApk = readEntryData(apk, embedded);
  const onDisk = readFileSync(join(root, 'app', 'dist', 'clients', 'mobile', name));
  return { file: name, equal: Buffer.compare(inApk, onDisk) === 0, apkBytes: inApk.length, diskBytes: onDisk.length };
});

/** `task-156`／`task-160`：**由模块生成的**手机页 HTML 与样例数据（不扫 `.ts` 源码，免得被头注里的 `http://` 误报）。 */
const mobileModule = await (async () => {
  try {
    return await import(new URL('../dist/adapters/ui-api-mobile.js', import.meta.url).href);
  } catch (error) {
    console.error(`[check-apk-build] 前置不满足：读不到手机页模块（先跑 tsc）：${String(error.message)}`);
    process.exit(2);
  }
})();
const mobilePageHtmlText = mobileModule.mobilePageHtml({ serviceId: 'dsh-local-service', protocolVersion: 'v0.1' });
/** 两份样例 ＋ 区块名清单（`task-160`；**逐字**）。 */
const samples = { archives: mobileModule.SAMPLE_ARCHIVES ?? [], blockNames: mobileModule.SAMPLE_BLOCK_NAMES ?? [], notice: mobileModule.SAMPLE_NOTICE ?? '' };

const reading = {
  path: apkPath,
  exists: true,
  entries: entries.map((entry) => ({ name: entry.name, size: entry.size })),
  badging: badgingReading,
  verified: verify.status === 0,
  clientCompare: compares,
  /** `task-156`：两页源码（薄壳＝APK 内嵌页；手机页＝**由模块生成的实际 HTML**，不是 .ts 源码文本） */
  pages: {
    shellHtml: readFileSync(join(root, 'phone', 'apk-src', 'assets', 'www', 'index.html'), 'utf8'),
    mobilePageSource: mobilePageHtmlText,
    samples,
  },
};

const real = evaluate(reading);

// ─────────── 负控制（六条） ───────────
// NC1：反斜杠样本 ⇒ ③ FAIL
const nc1 = evaluate({ ...reading, entries: [...reading.entries, { name: 'assets/www\\client.js', size: 1 }] });
const nc1Fails = nc1.some((r) => !r.ok);
// NC2：客户端样本改一个字节 ⇒ ⑦ FAIL
const nc2 = evaluate({ ...reading, clientCompare: compares.map((item) => (item.file === 'client.js' ? { ...item, equal: false } : item)) });
const nc2Fails = nc2.some((r) => !r.ok);
// NC3（`task-154`）：往载荷里塞一个 `.bak` ⇒ ⑧ FAIL
const nc3 = evaluate({ ...reading, entries: [...reading.entries, { name: 'assets/www/client.js.bak', size: 1 }] });
const nc3Fails = nc3.some((r) => !r.ok);
// NC4（`task-156`）：薄壳页里塞 `fetch(` ⇒ ⑨ FAIL
const nc4 = evaluate({ ...reading, pages: { ...reading.pages, shellHtml: `${String(reading.pages.shellHtml)}\nfetch('/health');` } });
const nc4Fails = nc4.some((r) => !r.ok);
// NC5（`task-156`）：手机页里塞绝对基址 ⇒ ⑩ FAIL
const nc5 = evaluate({ ...reading, pages: { ...reading.pages, mobilePageSource: `${String(reading.pages.mobilePageSource)}\nconst base = 'http://10.65.50.240:8085';` } });
const nc5Fails = nc5.some((r) => !r.ok);
// NC6（`task-156`）：**去掉 `window.onerror`** ⇒ ⑨⑩ FAIL（防"静默失败"回归）
const nc6 = evaluate({ ...reading, pages: { shellHtml: String(reading.pages.shellHtml).replace('window.onerror', 'NOT_AN_ERROR_HANDLER'), mobilePageSource: String(reading.pages.mobilePageSource).replace('window.onerror', 'NOT_AN_ERROR_HANDLER') } });
const nc6Fails = nc6.some((r) => !r.ok);
// NC7（`task-160`）：**从某份样例里删掉一个区块** ⇒ ⑫ FAIL
const nc7 = evaluate({ ...reading, pages: { ...reading.pages, samples: { ...samples, archives: samples.archives.map((sample, index) => (index === 0 ? { ...sample, blocks: Object.fromEntries(Object.entries(sample.blocks).filter(([key]) => key !== '边界')) } : sample)) } } });
const nc7Fails = nc7.some((r) => !r.ok);

for (const r of real) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
const payloadCount = reading.entries.filter((entry) => !entry.name.startsWith('META-INF/')).length;
const envelopeCount = reading.entries.length - payloadCount;
console.log(`[check-apk-build] 判据：${String(real.filter((r) => r.ok).length)}/${String(real.length)} 通过；APK=${String(apk.length)} B；**载荷条目=${String(payloadCount)}**；**总条目=${String(reading.entries.length)}**（＝载荷 + 签名信封 ${String(envelopeCount)}）；构建目录=${CHECK_OUT_DIR}`);
console.log(
  `[check-apk-build] 负控制：反斜杠样本 ⇒ ${nc1Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `客户端改一字节样本 ⇒ ${nc2Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `**载荷里塞一个 .bak** ⇒ ${nc3Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `**薄壳页塞 fetch(** ⇒ ${nc4Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `**手机页塞绝对基址** ⇒ ${nc5Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `**去掉 window.onerror** ⇒ ${nc6Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `**样例里删掉一个区块** ⇒ ${nc7Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}`,
);

const failed = real.filter((r) => !r.ok).length;
process.exitCode = failed === 0 && nc1Fails && nc2Fails && nc3Fails && nc4Fails && nc5Fails && nc6Fails && nc7Fails ? 0 : 1;
