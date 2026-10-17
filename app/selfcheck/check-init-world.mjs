#!/usr/bin/env node
/**
 * app/selfcheck/check-init-world.mjs —— **S1b「世界·场景」＋ C7 四步** 的机检（`task-164`；单进程；R-005）
 *
 * ## 判据（六条；**每步先断言"解析数 > 0"**，否则该步判无效 —— `DF-013`）
 * - **(a) 两页都含世界两维选项且必选**：手机页（由 `dist/adapters/ui-api-mobile.js` 现场渲染）
 *   与 PC 页（`app/data/ui-shell-view.html`，由跑一遍 `ui-shell --out-dir app/data` 产出）都必须有
 *   `data-dsh-world-section="1"` ＋ `data-dsh-world-required="1"` ＋ `id="env_nature"`／`id="env_civ"`
 *   且两个 `<select>` 带 **`required`** ＋ **可见拒绝**（`world-refusal` ＋「强制必选」字样）
 *   ＋ **8 个类型名逐字在场**（4 ＋ 4）。
 * - **(b) `app/` 内 `env_nature`／`env_civ` 命中 > 0**：扫 `app/src`／`app/data`／`app/selfcheck`
 *   （**排除本文件自身** —— 否则它靠自己的字面量自证，属空真）；且**三处指定文件各自 > 0**
 *   （`app/data/parameters.json`／`app/src/core/compile/world.ts`／`app/src/adapters/ui-api-mobile.ts`）。
 * - **(c) 手机页四步在场且有序**：`data-dsh-step="1".."4"` 按出现顺序严格递增，
 *   且每一步的标题里含该步名（**写档案 < 编译 < 看雷达图 < 同意**；`team/spec-ui.md` §3 C7）。
 * - **(c2)**（同口径加一条，PC 页）：PC 页的四步锚同样在场且有序。
 * - **(d) 「重来」入口在场**：两页都含 `/init/restart` ＋「重来」字样；PC 页留档里
 *   `initSteps.restart.afterConfirmCode === 'frozen-cannot-restart'`（**确认后拒绝，且拒绝可见**，按 `OQ-3`）。
 * - **(e) 世界门真的在生效（不是只写在页上）**：PC 页留档的 `world` 块里，三条"缺"的用例
 *   **都被拒**（`ok=false` ＋ 各自拒绝码）且"两维齐"为 `ok=true`。
 * - **(f)（`task-172`）两维真的落进会话/状态**：**三路读回**必须一致——留档 `selected`／`GET /init/world`
 *   的 `readBack`／确认时的回显；且两条"缺一维"在**服务端**也必须真被拒（非 200 ＋ 原因可见）。
 *   另加一条 **活链路**：本检查**自己起一次真实服务**（单进程、进程内 HTTP），写两维 → 读回 →
 *   断言"读回 ＝ 写进去的"，并断言两维各缺一侧都被服务端拒。**起不来 ⇒ (f) 直接 FAIL，不得空真通过**。
 * - **(g) 边界如实**：接线后 `wiringGap` 必须**已收窄**（不再写"未接入会话"）且**仍声明"不参与任何计算"**。
 * - **(h)**（`task-177`）**重启后仍读得回**：写的那一步与读的那一步是**两个进程**——
 *   子进程 A（`app/data/check-init-world-child.mjs --do confirm`）写档案（带两维）→ **`POST /init/confirm`**
 *   （＝落盘那一刻）→ 退出；父检查**自己读盘**核对既有状态文件里那个键；子进程 B（`--do readback`）
 *   **只读回**（它**没有任何内存会话** ⇒ 读到的一律来自**盘上状态文件**）。四处必须一致。
 *   ⚠️ 全部写入打在**本次检查自己的沙盒副本**上（`app/data/_check-init-world-sandbox/`，用完即删）；
 *   **真夹具 `app/selfcheck/fixtures/state-a.json` 只读、一字不改**。
 * - **(i)**（`task-177`）**不参与任何计算**：带 `world` 块／**摘掉** `world` 块／真夹具原件，三次
 *   `POST /init/compile` 的产物指纹**逐字相同**（三次各自换进程 ⇒ 也不是"同一进程缓存"）。
 * - **(j)**（`task-177`）**负控制三条真报错**：缺自然环境／缺人文环境／取值不在枚举内 ⇒ 服务端
 *   **非 200 ＋ 原因可见（含"必选"）**，且**被拒之后盘上没有 `world` 块**（没落盘）。
 * - **(j2)**（`task-182`／A3；所有者裁**采 (a)**）**细分拒绝码透出在 HTTP 响应体**：世界门因缺世界两维
 *   而拒绝时，响应体的既有错误信封 `{code, reason}` 里 `code`＝细分码——缺自然维⇒`world-required-nature`／
 *   缺人文维⇒`world-required-civ`／两维都缺⇒`world-required-both`（**`reason` 文案一字未改**）。
 *   核法：**逐条核 HTTP 响应体原文**（子进程回传的响应体 ＋ 本检查自己活链路那一次），共 4 处。
 *
 * ## 负控制（十一条，**必须真报错**；不报 ⇒ 本检查判无效）
 * - **NC1** 两页都**去掉必选**（摘 `data-dsh-world-required` ＋ 两个 `select` 的 `required`）⇒ (a) **FAIL**；
 * - **NC2** 把手机页的**雷达图挪到"同意"之后**（对调第 3／4 步锚）⇒ (c) **FAIL**；
 * - **NC3** 两页都**删掉「重来」入口**（`/init/restart` → `/init/noop`）⇒ (d) **FAIL**；
 * - **NC4** 删掉**一个世界类型名**（`府邸`）⇒ (a) **FAIL**；
 * - **NC5**（`task-172`）**把"落状态那一步"当成被注释掉**（会话读不回／活链路读回为空）⇒ (f) **FAIL**；
 * - **NC6**（`task-172`）**取值为空**（选到空串＝等于没选）⇒ (f) **FAIL**；
 * - **NC7**（`task-177`）**摘掉"确认时落盘"那一步**（新进程读回为空）⇒ (h) **FAIL**；
 * - **NC8**（`task-177`）**让世界混进计算**（伪造"带世界的指纹被改掉"）⇒ (i) **FAIL**；
 * - **NC9**（`task-177`）**缺一维没被拒**（伪造服务端放行 200）⇒ (j) **FAIL**；
 * - **NC10**（`task-182`）**细分码改错**（缺自然维那一次的响应体写成 `world-required-civ`）⇒ (j2) **FAIL**；
 * - **NC11**（`task-182`）**细分码改错**（两维都缺那一路写成 `world-required-nature`）⇒ (j2) **FAIL**。
 *
 * ## 正样本（R-035）
 * 真两页必须**全过**；且 (a) 里"类型名命中数＝4＋4"与 (b) 的"命中数 > 0"都是**非零断言**。
 *
 * ## 跑法（前置）
 * ```
 * <node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json    # 让 dist/ 是新的一版
 * <node> app/dist/cli/ui-shell.js --out-dir app/data                          # 产出 PC 页 ＋ 留档
 * <node> app/selfcheck/check-init-world.mjs
 * ```
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足（未构建／未跑 ui-shell）。
 */

import { readFileSync, readdirSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SELF = fileURLToPath(import.meta.url);

/** **独立硬编码的期望**（不从实现读；OBS-005／L-22 第 4 条）。 */
const EXPECTED_NATURE = ['海洋性', '内陆平原', '高纬', '山地'];
const EXPECTED_CIV = ['城市', '乡镇', '孤居', '府邸'];
const EXPECTED_STEPS = ['写档案', '编译', '看雷达图', '同意'];
const REQUIRED_HIT_FILES = ['app/data/parameters.json', 'app/src/core/compile/world.ts', 'app/src/adapters/ui-api-mobile.ts'];
const SCAN_DIRS = ['app/src', 'app/data', 'app/selfcheck'];
const SCAN_EXT = ['.ts', '.mjs', '.json', '.md', '.html'];
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git']);

// ── 读两页 ＋ PC 留档 ─────────────────────────────────────────────────────────
let mobileModule;
try {
  mobileModule = await import(new URL('../dist/adapters/ui-api-mobile.js', import.meta.url).href);
} catch (error) {
  console.error(`[check-init-world] 前置不满足：读不到手机页模块（先跑 tsc）：${String(error?.message ?? error)}`);
  process.exit(2);
}
const mobilePage = mobileModule.mobilePageHtml({ serviceId: 'dsh-local-service', protocolVersion: 'v0.1' });

const pcPagePath = join(ROOT, 'app', 'data', 'ui-shell-view.html');
const pcRecordPath = join(ROOT, 'app', 'data', 'ui-shell-session.json');
let pcPage;
let pcRecord;
try {
  pcPage = readFileSync(pcPagePath, 'utf8');
  pcRecord = JSON.parse(readFileSync(pcRecordPath, 'utf8'));
} catch (error) {
  console.error(
    `[check-init-world] 前置不满足：读不到 PC 页／留档（先跑 ui-shell）：${String(error?.message ?? error)}\n` +
      `  <node> app/dist/cli/ui-shell.js --out-dir app/data`,
  );
  process.exit(2);
}
if (mobilePage.length === 0 || pcPage.length === 0) {
  console.error('[check-init-world] 前置不满足：两页解析数 = 0 ⇒ 本轮判定无效（DF-013）');
  process.exit(2);
}

// ── (b) 扫 `app/` 里的 env_nature／env_civ 命中 ────────────────────────────────
function collect(dir) {
  const out = [];
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop();
    let entries;
    try {
      entries = readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) stack.push(full);
      } else if (entry.isFile() && SCAN_EXT.some((ext) => entry.name.endsWith(ext))) {
        out.push(full);
      }
    }
  }
  return out;
}

const hits = {};
let totalHits = 0;
let scannedFiles = 0;
for (const dir of SCAN_DIRS) {
  for (const file of collect(join(ROOT, dir))) {
    if (file === SELF) continue; // 自身排除（否则靠自己的字面量自证 ⇒ 空真）
    let text;
    try {
      text = readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    const count = [...text.matchAll(/env_nature|env_civ/gu)].length;
    if (count === 0) continue;
    scannedFiles += 1;
    totalHits += count;
    hits[relative(ROOT, file).split(sep).join('/')] = count;
  }
}

// ── 判据本体（对**任意一份读数**求值 ⇒ 负控制可复用） ─────────────────────────
function pageReading(page) {
  return {
    section: String(page).includes('data-dsh-world-section="1"'),
    requiredMarker: String(page).includes('data-dsh-world-required="1"'),
    selects: /id="env_nature"/u.test(String(page)) && /id="env_civ"/u.test(String(page)),
    requiredAttr:
      /id="env_nature"[^>]*\brequired\b/u.test(String(page)) && /id="env_civ"[^>]*\brequired\b/u.test(String(page)),
    refusal: String(page).includes('world-refusal') && /强制必选/u.test(String(page)),
    natureHit: EXPECTED_NATURE.filter((type) => String(page).includes(type)),
    civHit: EXPECTED_CIV.filter((type) => String(page).includes(type)),
    restartEntry: String(page).includes('/init/restart') && String(page).includes('重来'),
  };
}

function stepPositions(page) {
  return [1, 2, 3, 4].map((step) => String(page).indexOf(`data-dsh-step="${String(step)}"`));
}

function stepsOrdered(page) {
  const positions = stepPositions(page);
  if (positions.some((position) => position < 0)) return false;
  for (let index = 1; index < positions.length; index += 1) {
    if (!(positions[index - 1] < positions[index])) return false;
  }
  // 每一步的标题里必须含该步名（防"有锚没内容"）
  const text = String(page);
  return EXPECTED_STEPS.every((label, index) => {
    const start = positions[index];
    const end = index === positions.length - 1 ? start + 120 : positions[index + 1];
    return text.slice(start, end).includes(label);
  });
}

function evaluate(reading) {
  const out = [];
  const push = (name, ok, detail) => out.push({ name, ok: Boolean(ok), detail });

  const worldPageOk = (page) =>
    page.section && page.requiredMarker && page.selects && page.requiredAttr && page.refusal && page.natureHit.length === 4 && page.civHit.length === 4;

  push(
    '(a) 两页都含世界两维选项且**必选**（含 4＋4 类型名、可见拒绝）',
    worldPageOk(reading.mobile) && worldPageOk(reading.pc),
    `手机页=${JSON.stringify({ ...reading.mobile, natureHit: reading.mobile.natureHit.length, civHit: reading.mobile.civHit.length })};PC 页=${JSON.stringify({ ...reading.pc, natureHit: reading.pc.natureHit.length, civHit: reading.pc.civHit.length })}`,
  );

  const requiredHitOk = REQUIRED_HIT_FILES.every((file) => (reading.hits[file] ?? 0) > 0);
  push(
    '(b) `app/` 内 `env_nature`／`env_civ` 命中 > 0（且三处指定文件各自 > 0）',
    reading.totalHits > 0 && requiredHitOk,
    `命中文件数=${String(reading.scannedFiles)};总命中=${String(reading.totalHits)};逐文件=${JSON.stringify(reading.hits)};缺=${JSON.stringify(REQUIRED_HIT_FILES.filter((file) => (reading.hits[file] ?? 0) === 0))}`,
  );

  push(
    '(c) 手机页四步**在场且有序**（写档案 < 编译 < 看雷达图 < 同意）',
    stepsOrdered(reading.mobileRaw),
    `锚位=${JSON.stringify(stepPositions(reading.mobileRaw))}`,
  );
  push('(c2) PC 页四步**在场且有序**（同口径）', stepsOrdered(reading.pcRaw), `锚位=${JSON.stringify(stepPositions(reading.pcRaw))}`);

  const restartRecord = reading.pcRecord?.initSteps?.restart ?? {};
  push(
    '(d) 「重来」入口在场（两页都有 `/init/restart`；PC 留档记「确认后拒绝」且拒绝可见）',
    reading.mobile.restartEntry && reading.pc.restartEntry && restartRecord.afterConfirmCode === 'frozen-cannot-restart' && restartRecord.afterConfirmVisible === true,
    `手机页=${String(reading.mobile.restartEntry)};PC 页=${String(reading.pc.restartEntry)};留档 code=${String(restartRecord.afterConfirmCode)};可见=${String(restartRecord.afterConfirmVisible)}`,
  );

  const worldRecord = reading.pcRecord?.world ?? {};
  const refusals = Array.isArray(worldRecord.refusalWhenMissing) ? worldRecord.refusalWhenMissing : [];
  const refusalsOk =
    refusals.length === 3 &&
    refusals.every((item) => item?.ok === false && typeof item?.code === 'string' && item.code.startsWith('world-required')) &&
    worldRecord.acceptedWhenComplete?.ok === true &&
    worldRecord.required === true &&
    worldRecord.combos === 16;
  push(
    '(e) 世界门**真的在生效**（三条"缺"都被拒＋两维齐通过＋16 组合）',
    refusalsOk,
    `拒绝用例=${JSON.stringify(refusals.map((item) => item?.code))};两维齐=${String(worldRecord.acceptedWhenComplete?.ok)};组合=${String(worldRecord.combos)}`,
  );

  // (f)（`task-172`）**接线**：两维**真的落进会话/状态**了吗 —— 三路**读回**必须一致，且**实跑拒绝**在服务端也成立。
  const selected = worldRecord.selected ?? {};
  const readBack = worldRecord.readBack ?? {};
  const carry = worldRecord.carry ?? {};
  const echo = worldRecord.echoAtConfirm ?? {};
  const live = reading.live ?? {};
  const liveReadBack = live.readBack ?? {};
  const wireOk =
    worldRecord.wiredIntoSession === true &&
    typeof selected.nature === 'string' && selected.nature !== '' &&
    typeof selected.civ === 'string' && selected.civ !== '' &&
    readBack.stored === true &&
    readBack.status === 200 &&
    readBack.nature === selected.nature &&
    readBack.civ === selected.civ &&
    echo.nature === selected.nature &&
    echo.civ === selected.civ &&
    carry.writeStatus === 200 &&
    // **服务端**对"缺一维"必须真的拒（非 200）＋原因可见 —— 门不能只在页上
    Number(carry.missingNature?.status) >= 400 &&
    Number(carry.missingCiv?.status) >= 400 &&
    /强制必选|必选/.test(String(carry.missingNature?.reason ?? '')) &&
    /强制必选|必选/.test(String(carry.missingCiv?.reason ?? '')) &&
    // **活链路**（本检查自己起服务实跑一遍）：读回 = 写进去的
    live.ok === true &&
    live.readBackStored === true &&
    live.readBackNature === live.wroteNature &&
    live.readBackCiv === live.wroteCiv &&
    live.refusedMissingNature >= 400 &&
    live.refusedMissingCiv >= 400;
  push(
    '(f) 两维**真的落进会话/状态**（三路读回一致：留档 selected／`GET /init/world`／确认回显 ＋ 本检查**实跑活链路**读回；两条"缺一维"在**服务端**也真被拒）',
    wireOk,
    `wired=${String(worldRecord.wiredIntoSession)};selected=${JSON.stringify(selected.nature)}×${JSON.stringify(selected.civ)};` +
      `留档读回=${JSON.stringify(readBack.nature)}×${JSON.stringify(readBack.civ)}(stored=${String(readBack.stored)});确认回显=${JSON.stringify(echo.nature)};` +
      `服务端拒绝 status=${String(carry.missingNature?.status)}/${String(carry.missingCiv?.status)};` +
      `活链路写入=${JSON.stringify(live.wroteNature)}×${JSON.stringify(live.wroteCiv)} 读回=${JSON.stringify(live.readBackNature)}×${JSON.stringify(live.readBackCiv)} 拒绝=${String(live.refusedMissingNature)}/${String(live.refusedMissingCiv)}`,
  );

  // (g) **边界如实**：接线后 `wiringGap` 必须**收窄**（不再是"未接入会话"）且**仍声明不参与任何计算**；
  //     并用**实跑**证明"不参与计算"不是空话：摘掉承载后编译指纹**逐字不变**。
  const gap = String(worldRecord.wiringGap ?? '');
  push(
    '(g) 边界如实：`wiringGap` 已收窄（不再写"未接入会话"）且**仍声明"不参与任何计算"**（并以"摘掉承载后产物指纹逐字不变"实跑佐证）',
    gap !== '' && !/未接入会话/.test(gap) && /不参与任何计算/.test(gap) && worldRecord.fingerprintUnaffected === true && live.fingerprintUnaffected === true,
    `gap 长度=${String(gap.length)};含"未接入会话"=${String(/未接入会话/.test(gap))};含"不参与任何计算"=${String(/不参与任何计算/.test(gap))};留档标=${String(worldRecord.fingerprintUnaffected)};` +
      `活链路指纹 带世界=${String(live.fingerprintWithWorld)}／摘掉=${String(live.fingerprintWithoutWorld)}（相同=${String(live.fingerprintUnaffected)}）`,
  );

  // ── `task-177` 新判据（三条）：**真重启仍读得回** ／ **不参与计算**（参数**两值**） ／ **负控制真报错** ──
  // (h) **重启后仍能读回**：写的那一步（`do=confirm`）与读的那一步（`do=readback`）是**两个进程**；
  //     读回那一次**没有任何内存会话** ⇒ 读到的一律来自**既有 `statePath` 这份文件**。
  const rt = reading.runtime ?? {};
  const rc = rt.confirm ?? {};
  const rb = rt.readBack ?? {};
  const fb = rt.file?.block ?? null;
  const restartOk =
    rc.childStatus === 0 &&
    rt.sandboxStartsPristine === true &&
    rc.wroteStatus === 200 &&
    rc.confirmStatus === 200 &&
    rc.persistedReadBackVerifies === true &&
    rc.persistedKey === 'world' &&
    rc.persistedPathIsSandbox === true &&
    rc.echoNature === RUNTIME_NATURE &&
    rc.echoCiv === RUNTIME_CIV &&
    fb !== null &&
    fb.nature === RUNTIME_NATURE &&
    fb.civ === RUNTIME_CIV &&
    rb.childStatus === 0 &&
    rb.status === 200 &&
    rb.stored === true &&
    rb.source === 'state-file' &&
    rb.nature === RUNTIME_NATURE &&
    rb.civ === RUNTIME_CIV;
  push(
    '(h)（`task-177`）**重启后仍读得回**：随既有 `/init/confirm` 落进既有 `statePath`；**换一个进程** `GET /init/world` 读回同值（该进程**无内存会话** ⇒ 只能来自盘）',
    restartOk,
    `写进程：confirm=${String(rc.confirmStatus)} 落盘键=${String(rc.persistedKey)} 回读校验=${String(rc.persistedReadBackVerifies)} 落盘目标=沙盒副本(${String(rc.persistedPathIsSandbox)})；` +
      `父检查自己读盘：world.nature=${JSON.stringify(fb?.nature)} world.civ=${JSON.stringify(fb?.civ)}；` +
      `另一个进程读回：status=${String(rb.status)} stored=${String(rb.stored)} source=${String(rb.source)} 值=${JSON.stringify(rb.nature)}×${JSON.stringify(rb.civ)}；子进程错=${String(rc.childError ?? '')}`,
  );

  // (i) **不参与任何计算**：两值（带 world 块）× 缺省值（同一份状态摘掉 world 块）× 真夹具原件 —— 三次编译的产物指纹**逐字相同**。
  const fp = rt.fingerprints ?? {};
  const independenceOk =
    typeof fp.withWorldFingerprint === 'string' &&
    fp.withWorldFingerprint !== '' &&
    fp.withWorldFingerprint === fp.withoutWorldFingerprint &&
    fp.withWorldFingerprint === fp.fixtureOriginal &&
    fp.worldRunStatus === 0 &&
    fp.plainRunStatus === 0 &&
    fp.freshRunStatus === 0;
  push(
    '(i)（`task-177`）世界两维**不参与任何计算**：带世界／摘掉世界／真夹具原件，三次 `POST /init/compile` 的产物指纹**逐字相同**',
    independenceOk,
    `带世界=${String(fp.withWorldFingerprint)}；摘掉=${String(fp.withoutWorldFingerprint)}；真夹具原件=${String(fp.fixtureOriginal)}；三进程退出码=${String(fp.worldRunStatus)}/${String(fp.plainRunStatus)}/${String(fp.freshRunStatus)}`,
  );

  // (j) **负控制**：缺自然环境／缺人文环境／取值不在枚举内 —— 三条都在**既有的写档案那道门**上真被拒（非 200 ＋ 原因可见），且**没有任何一条落盘**。
  const neg = rt.negative ?? {};
  // `task-182`／A3（所有者裁**采 (a)**）：世界门因缺世界两维而拒绝时，**HTTP 响应体里透出细分码**
  // `world-required-nature`／`world-required-civ`／`world-required-both`（按缺哪一维区分）；
  // **`reason` 文案一字未改**（本判据仍核"非 200 ＋ 必选字样"）。
  // 口径：细分码在既有错误信封的**既有 `code` 字段**上（**不新造信封**）。
  // ⚠️ 本判据的 `code` 断言**不写死** `handler-failed`：世界门拒绝时它是细分码（`task-182`／A3）；
  //   写死就等于把"服务层认得出细分码"这件事从门里排除掉（那种检查在改后必然 FAIL，是过期的口径）。
  const negEntryOk = (entry) => Number(entry?.status) >= 400 && /^[a-z][a-z0-9-]*$/u.test(String(entry?.code ?? '')) && /必选/u.test(String(entry?.reason ?? ''));
  const negativeOk =
    negEntryOk(neg.missingNature) &&
    negEntryOk(neg.missingCiv) &&
    negEntryOk(neg.illegalValue) &&
    neg.fileWorldAfterRefusals === false;
  push(
    '(j)（`task-177`）**负控制三条真报错**：缺自然环境／缺人文环境／取值不在枚举内 ⇒ 服务端非 200 ＋ 原因可见，且**一条都没落盘**',
    negativeOk,
    `缺自然环境=${String(neg.missingNature?.status)}/${String(neg.missingNature?.code)}；缺人文环境=${String(neg.missingCiv?.status)}/${String(neg.missingCiv?.code)}；` +
      `非法取值（不在 4 类里）=${String(neg.illegalValue?.status)}/${String(neg.illegalValue?.code)}；被拒后盘上有没有 world 块=${String(neg.fileWorldAfterRefusals)}；` +
      `原因样例=${JSON.stringify(String(neg.missingNature?.reason ?? '').slice(0, 60))}`,
  );

  // (j2)（`task-182`／A3）**细分拒绝码真的在 HTTP 响应体里**：三条路逐条核**响应体原文**——
  //   缺自然维 ⇒ `world-required-nature`；缺人文维 ⇒ `world-required-civ`；两维都缺 ⇒ `world-required-both`。
  //   核的是**响应体**（子进程回传的 `attemptedBody` 原文），不是进程内纯函数的返回值、也不是别处的留档。
  /** 响应体原文里**逐字**含该码。（用 JSON 里带引号的形态，避免子串误匹配。） */
  const bodyHasCode = (entry, code) => String(entry?.body ?? '').includes(`"${code}"`) && entry?.code === code;
  const detailCodesOk =
    bodyHasCode(neg.missingNature, 'world-required-nature') &&
    bodyHasCode(neg.missingCiv, 'world-required-civ') &&
    bodyHasCode(neg.missingBoth, 'world-required-both') &&
    bodyHasCode(liveRefusalBoth, 'world-required-both');
  push(
    '(j2)（`task-182`／A3）**细分拒绝码透出在 HTTP 响应体**：缺自然维⇒`world-required-nature`／缺人文维⇒`world-required-civ`／两维都缺⇒`world-required-both`（**逐条按响应体原文核**，共 4 处：三条负控制 ＋ 本检查自己的活链路）',
    detailCodesOk,
    `缺自然维=${JSON.stringify(String(neg.missingNature?.body ?? '').slice(0, 46))}⇒code=${String(neg.missingNature?.code)}；` +
      `缺人文维=${JSON.stringify(String(neg.missingCiv?.body ?? '').slice(0, 46))}⇒code=${String(neg.missingCiv?.code)}；` +
      `两维都缺=${JSON.stringify(String(neg.missingBoth?.body ?? '').slice(0, 46))}⇒code=${String(neg.missingBoth?.code)}；` +
      `活链路两维都缺=${JSON.stringify(String(liveRefusalBoth?.body ?? '').slice(0, 46))}⇒code=${String(liveRefusalBoth?.code)}`,
  );

  return out;
}

// ── (f) 的**活链路**：本检查**自己起一次真实服务**（单进程、进程内 HTTP），跑「写 → 读回 → 两维缺一侧拒绝」 ──
// 口径：这是**实跑**证据（不是读别人留档）；起不来或跑不完 ⇒ (f) 直接判 FAIL（不得空真通过）。
const LIVE_TOKEN = 'sess-init-world';
const LIVE_CODE = 'pair-init-world';
const LIVE_NOW = 1759013000;
const live = { ok: false, skipped: null, wroteNature: null, wroteCiv: null, readBackNature: null, readBackCiv: null, readBackStored: false, refusedMissingNature: 0, refusedMissingCiv: 0 };
/** `task-182`／A3：**活链路**上"两维都缺"那一次的响应（`status`／`code`／**响应体原文**）。 */
let liveRefusalBoth = { status: null, code: '', body: '', reasonHasRequired: false };
try {
  const { buildAllRoutes } = await import(new URL('../dist/adapters/ui-api-all.js', import.meta.url).href);
  const { startLocalService } = await import(new URL('../dist/adapters/local-service.js', import.meta.url).href);
  const { createPluginHost } = await import(new URL('../dist/core/plugin/index.js', import.meta.url).href);
  const { createStubModel } = await import(new URL('../dist/adapters/stub-model.js', import.meta.url).href);
  const readJson = (rel) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8'));
  const session = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
  const service = await startLocalService({
    host: '127.0.0.1',
    port: 0,
    sessionToken: LIVE_TOKEN,
    pairingCode: LIVE_CODE,
    routes: buildAllRoutes({
      host: createPluginHost({ nowEpochSeconds: () => LIVE_NOW }),
      statePath: join(ROOT, 'app', 'selfcheck', 'fixtures', 'state-a.json'),
      irreversibleNotice: { text: '（检查用）确认后不可改', frozenFile: 'team/spec-ui.md', frozenSha256: 'test' },
      session,
      extraction: readJson('app/data/extraction.sample-recorded.json'),
      registry: readJson('app/data/parameters.json').parameters,
      independentSetCount: 32,
      llm: createStubModel(),
      clock: { now: () => ({ __kind: 'timestamp', epochSeconds: LIVE_NOW }) },
      serviceId: 'dsh-local-service',
      hosts: [],
      handshakePath: '/handshake',
      protocolVersion: 'v0.1',
      diaryLibrary: [],
      memoryLibrary: [],
      memorySourceNote: '（检查用）不读记忆库',
      memoryConfig: { initialActivation: 1, retrievalThreshold: 0, halfLifeHours: 24, usageBoost: 1 },
      activationAtEpochSeconds: LIVE_NOW,
      relationStage: { status: 'undetermined', current: null, reason: '（检查用）', gap: '-', landsOn: '-' },
      recentLimit: 5,
    }),
  });
  const base = `http://127.0.0.1:${String(service.address()?.port ?? 0)}`;
  const headers = { 'content-type': 'application/json', authorization: `Bearer ${LIVE_TOKEN}` };
  const blocks = readJson('app/data/archive.sample.json').blocks;
  const post = async (path, body) => {
    const response = await fetch(`${base}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
    return { status: response.status, text: await response.text() };
  };
  const get = async (path) => {
    const response = await fetch(`${base}${path}`, { headers: { authorization: `Bearer ${LIVE_TOKEN}` } });
    return { status: response.status, text: await response.text() };
  };
  // ① 缺自然环境 ⇒ 服务端拒绝
  live.refusedMissingNature = (await post('/init/archive', { blocks, world: { nature: null, civ: '城市', description: '' } })).status;
  // ② 缺人文环境 ⇒ 服务端拒绝
  live.refusedMissingCiv = (await post('/init/archive', { blocks, world: { nature: '山地', civ: null, description: '' } })).status;
  // ②′（`task-182`／A3）**两维都缺** ⇒ 服务端拒绝，且**响应体里**要能逐字读到 `world-required-both`
  //    （这条是"活链路"那一份：与子进程、与进程内纯函数都无关）。
  const refusedBothRaw = await post('/init/archive', { blocks, world: { nature: null, civ: null, description: '' } });
  const refusedBothParsed = (() => {
    try {
      return JSON.parse(refusedBothRaw.text);
    } catch {
      return null;
    }
  })();
  liveRefusalBoth = {
    status: refusedBothRaw.status,
    code: String(refusedBothParsed?.code ?? ''),
    body: String(refusedBothRaw.text ?? '').slice(0, 400),
    reasonHasRequired: /必选/u.test(String(refusedBothParsed?.reason ?? '')),
  };
  // ③ 两维齐 ⇒ 落会话；④ 读回必须逐字等于写进去的
  live.wroteNature = '高纬';
  live.wroteCiv = '府邸';
  const wrote = await post('/init/archive', { blocks, world: { nature: live.wroteNature, civ: live.wroteCiv, description: '（活链路）' } });
  const readBackRaw = await get('/init/world');
  const parsed = JSON.parse(readBackRaw.text);
  const value = parsed?.result?.world ?? parsed?.world ?? null;
  live.readBackStored = value !== null && value !== undefined;
  live.readBackNature = value?.nature ?? null;
  live.readBackCiv = value?.civ ?? null;
  live.ok = wrote.status === 200 && readBackRaw.status === 200;
  live.note = `写 status=${String(wrote.status)};读回 status=${String(readBackRaw.status)};会话里的 stored=${String(parsed?.result?.stored ?? parsed?.stored)}`;
  // ⑤ **"不参与任何计算"的硬证据**：把承载摘掉再编译一次，产物指纹必须**逐字相同**
  const fpWith = JSON.parse((await post('/init/compile', {})).text)?.result?.fingerprint ?? null;
  session.world = null;
  const fpWithout = JSON.parse((await post('/init/compile', {})).text)?.result?.fingerprint ?? null;
  live.fingerprintWithWorld = fpWith;
  live.fingerprintWithoutWorld = fpWithout;
  live.fingerprintUnaffected = typeof fpWith === 'string' && fpWith !== '' && fpWith === fpWithout;
  await service.close();
} catch (error) {
  live.skipped = String(error?.message ?? error).slice(0, 200);
}

// ══════════════════════════════════════════════════════════════════════════════
// `task-177` **世界两维持久化** 的实跑证据（**真重启**）：判据 (h)／(i)／(j) 的读数全在这里取。
// ══════════════════════════════════════════════════════════════════════════════
// 口径（三条，别读成别的）：
// 1. **不新增写入口**：落盘发生在**既有** `POST /init/confirm` 里；本段**只调既有 5 条路由**。
// 2. **不新建状态文件**：下面所有写入都打在**本次检查自己的沙盒副本**上
//    （真夹具 `app/selfcheck/fixtures/state-a.json` **只读、一字不改**；沙盒用完即删）。
// 3. **"重启后仍读得回"必须跨进程**：子进程（`app/data/check-init-world-child.mjs`）只干一步就退，
//    读回的那一次**没有任何内存会话** ⇒ 读到的一律来自**盘上状态文件**。
const CHILD = join(ROOT, 'app', 'data', 'check-init-world-child.mjs');
const SANDBOX = join(ROOT, 'app', 'data', '_check-init-world-sandbox');
const FIXTURE_STATE = join(ROOT, 'app', 'selfcheck', 'fixtures', 'state-a.json');
const RUNTIME_NATURE = '高纬';
const RUNTIME_CIV = '府邸';
const runtime = { sandbox: SANDBOX, wrote: 0, failures: [] };

/** 跑子进程一步；**绝不抛**（跑不起来 ⇒ 如实记 `error`，判据自会 FAIL，不空真通过）。 */
function runChild(sandboxPath, doWhat, extra = []) {
  try {
    const result = spawnSync(process.execPath, [CHILD, '--state', sandboxPath, '--do', doWhat, ...extra], { encoding: 'utf8', timeout: 120000 });
    const text = String(result.stdout ?? '').trim().split(/\r?\n/u).filter((line) => line !== '').pop() ?? '';
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
    return { ok: (result.status ?? 1) === 0 && parsed !== null, status: result.status, parsed, stderr: String(result.stderr ?? '').slice(0, 200) };
  } catch (error) {
    return { ok: false, status: null, parsed: null, stderr: String(error?.message ?? error).slice(0, 200) };
  }
}

let fileWithWorld = null;
let fileWithoutWorld = null;
let fileFresh = null;

/** 盘上那份状态文件里有没有 `world` 块（**读盘**，不借子进程的嘴）。 */
function fileHasWorldKey(path) {
  try {
    const doc = JSON.parse(readFileSync(path, 'utf8'));
    return doc['world'] !== undefined;
  } catch {
    return null;
  }
}

/**
 * 造一份**出厂态**沙盒副本（**没有** `world` 块）。
 * ⚠️ 必须显式摘掉：真夹具 `state-a.json` **可能已经带着**上一轮 `ui-shell` 落的 `world` 块
 * （壳的 `statePath` 就指着它）——若直接拷贝，"落盘前就已有该键"会让 (h) 与 (j) **空真通过**。
 */
function makePristineCopy(path) {
  const doc = JSON.parse(readFileSync(FIXTURE_STATE, 'utf8'));
  delete doc['world'];
  writeFileSync(path, `${JSON.stringify(doc, null, 2)}\n`, 'utf8');
  return path;
}

try {
  rmSync(SANDBOX, { recursive: true, force: true });
  mkdirSync(SANDBOX, { recursive: true });
  fileWithWorld = makePristineCopy(join(SANDBOX, 'state-with-world.json'));
  fileFresh = makePristineCopy(join(SANDBOX, 'state-fresh.json'));
  fileWithoutWorld = makePristineCopy(join(SANDBOX, 'state-without-world.json'));
  runtime.fixtureHadWorldBlock = fileHasWorldKey(FIXTURE_STATE);
  runtime.sandboxStartsPristine = fileHasWorldKey(fileWithWorld) === false && fileHasWorldKey(fileFresh) === false && fileHasWorldKey(fileWithoutWorld) === false;

  // ── 判据 (h)：**真重启**仍读得回 ──────────────────────────────────────────────
  // ① 进程 1：写档案（带两维）→ **`POST /init/confirm`**（＝落盘那一刻）→ 退。
  const writer1 = runChild(fileWithWorld, 'confirm', ['--nature', RUNTIME_NATURE, '--civ', RUNTIME_CIV]);
  // ② 父检查**自己**读盘（不借子进程的嘴）：既有状态文件里那个键到底写没写进去。
  let fileBlock = null;
  try {
    const doc = JSON.parse(readFileSync(fileWithWorld, 'utf8'));
    fileBlock = doc['world'] ?? null;
    runtime.wrote = doc['world'] === undefined ? 0 : 1;
  } catch (error) {
    runtime.failures.push(`读沙盒落盘文件失败：${String(error?.message ?? error)}`);
  }
  // ③ 进程 2（**新的一个进程**）：只 `GET /init/world` 读回 —— **没有任何内存会话**。
  const reader2 = runChild(fileWithWorld, 'readback');
  const readBack2 = reader2.parsed ?? {};
  runtime.confirm = {
    childStatus: writer1.status,
    wroteStatus: writer1.parsed?.wroteNatures ?? null,
    confirmStatus: writer1.parsed?.confirmStatus ?? null,
    persistedReadBackVerifies: writer1.parsed?.persisted?.readBackVerifies ?? null,
    persistedKey: writer1.parsed?.persisted?.key ?? null,
    persistedPathIsSandbox: writer1.parsed?.persisted?.path === fileWithWorld,
    echoNature: writer1.parsed?.confirmEcho?.nature ?? null,
    echoCiv: writer1.parsed?.confirmEcho?.civ ?? null,
    childError: writer1.parsed?.error ?? writer1.stderr,
  };
  runtime.carriedInSessionInWriter = writer1.parsed?.readBackStored ?? null;
  runtime.readBack = {
    childStatus: reader2.status,
    status: readBack2.readBackStatus ?? null,
    stored: readBack2.readBackStored ?? null,
    source: readBack2.readBackSource ?? null,
    nature: readBack2.readBackWorld?.nature ?? null,
    civ: readBack2.readBackWorld?.civ ?? null,
    fingerprint: readBack2.fingerprint ?? null,
    childError: readBack2.error ?? reader2.stderr,
  };
  runtime.file = { path: fileWithWorld, block: fileBlock };
  // ── 判据 (i)：世界**不参与任何计算**（两次编译的产物指纹**逐字相同**）────────────────
  const worldRun = runChild(fileWithWorld, 'readback'); // 状态文件**带** world 块
  const plainRun = runChild(fileWithoutWorld, 'readback'); // 同一份状态、**摘掉** world 块
  const freshRun = runChild(fileFresh, 'readback'); // 真夹具原件（从未确认过）
  runtime.fingerprints = {
    withWorld: worldRun.parsed?.fingerprint ?? null,
    withoutWorld: plainRun.parsed?.fingerprint ?? null,
    fixtureOriginal: freshRun.parsed?.fingerprint ?? null,
    worldRunStatus: worldRun.status,
    plainRunStatus: plainRun.status,
    freshRunStatus: freshRun.status,
    withWorldFingerprint: worldRun.parsed?.fingerprint ?? null,
    withoutWorldFingerprint: plainRun.parsed?.fingerprint ?? null,
  };
  // ── 判据 (j)：**负控制**（三条都必须**真报错**）───────────────────────────────
  const refuseNature = runChild(fileFresh, 'refuse', ['--bad', 'missing-nature']);
  const refuseCiv = runChild(fileFresh, 'refuse', ['--bad', 'missing-civ']);
  const refuseIllegal = runChild(fileFresh, 'refuse', ['--bad', 'illegal-value', '--nature', '海底城', '--civ', RUNTIME_CIV]);
  /** `task-182`／A3：**两维都缺**那一路（`world-required-both`）。 */
  const refuseBoth = runChild(fileFresh, 'refuse', ['--bad', 'missing-both']);
  const refused = (run) => ({
    status: run.parsed?.attemptedStatus ?? null,
    code: run.parsed?.attemptedCode ?? null,
    reason: String(run.parsed?.attemptedReason ?? '').split('\n').join(' ').slice(0, 120),
    /** **HTTP 响应体原文**（截断 400 字符）——细分码判据核的就是这一串（`task-182`）。 */
    body: String(run.parsed?.attemptedBody ?? ''),
  });
  runtime.negative = {
    missingNature: refused(refuseNature),
    missingCiv: refused(refuseCiv),
    missingBoth: refused(refuseBoth),
    illegalValue: refused(refuseIllegal),
    /** **被拒之后盘上那份状态文件里有没有 `world` 块**（负控制也要核"没落盘"）。 */
    fileWorldAfterRefusals: fileHasWorldKey(fileFresh),
  };
} catch (error) {
  runtime.failures.push(String(error?.message ?? error).slice(0, 200));
}

const reading = {
  mobile: pageReading(mobilePage),
  pc: pageReading(pcPage),
  mobileRaw: mobilePage,
  pcRaw: pcPage,
  pcRecord,
  hits,
  totalHits,
  scannedFiles,
  live,
  /** `task-177`：真重启／指纹／负控制的读数（见上面那段）。 */
  runtime,
};
const real = evaluate(reading);

/** 沙盒用完即删（**真夹具只读**；删不掉只记一行，不改结论）。 */
try {
  rmSync(SANDBOX, { recursive: true, force: true });
} catch (error) {
  console.log(`[check-init-world] 沙盒清理失败（不影响判据）：${String(error?.message ?? error)}`);
}

// ── 负控制（四条） ────────────────────────────────────────────────────────────
const stripRequired = (page) =>
  String(page)
    .replace('data-dsh-world-required="1"', 'data-dsh-world-required="0"')
    .replace(/(id="env_nature"[^>]*?)\s+required\b/u, '$1')
    .replace(/(id="env_civ"[^>]*?)\s+required\b/u, '$1');
const swapSteps34 = (page) =>
  String(page)
    .replace('data-dsh-step="3"', 'data-dsh-step="TMP"')
    .replace('data-dsh-step="4"', 'data-dsh-step="3"')
    .replace('data-dsh-step="TMP"', 'data-dsh-step="4"');
const dropRestart = (page) => String(page).replace(/\/init\/restart/gu, '/init/noop');
const dropType = (page) => String(page).replace(/府邸/gu, '（缺）');

const nc1 = evaluate({ ...reading, mobile: pageReading(stripRequired(mobilePage)), pc: pageReading(stripRequired(pcPage)) });
const nc1Fails = nc1.some((row) => !row.ok);
const nc2 = evaluate({ ...reading, mobileRaw: swapSteps34(mobilePage) });
const nc2Fails = nc2.some((row) => !row.ok);
const nc3 = evaluate({ ...reading, mobile: pageReading(dropRestart(mobilePage)), pc: pageReading(dropRestart(pcPage)) });
const nc3Fails = nc3.some((row) => !row.ok);
const nc4 = evaluate({ ...reading, mobile: pageReading(dropType(mobilePage)), pc: pageReading(dropType(pcPage)) });
const nc4Fails = nc4.some((row) => !row.ok);
// NC5（`task-172`）：**把"落状态那一步"当成被注释掉** ⇒ 会话里读不回、活链路读回为空 ⇒ (f) 必须 FAIL
const nc5 = evaluate({
  ...reading,
  pcRecord: {
    ...reading.pcRecord,
    world: { ...(reading.pcRecord?.world ?? {}), selected: { nature: '山地', civ: '孤居', description: '' }, readBack: { status: 200, stored: false, nature: null, civ: null, description: null }, echoAtConfirm: null, carry: { ...(reading.pcRecord?.world?.carry ?? {}), writeStatus: 200 } },
  },
  live: { ...live, readBackStored: false, readBackNature: null, readBackCiv: null, wroteNature: '高纬', wroteCiv: '府邸' },
});
const nc5Fails = nc5.some((row) => !row.ok);
// NC6（`task-172`）：**取值为空**（选了个空串 ⇒ 等于没选） ⇒ (f) 必须 FAIL
const nc6 = evaluate({
  ...reading,
  live: { ...live, wroteNature: '', wroteCiv: '', readBackNature: null, readBackCiv: null },
});
const nc6Fails = nc6.some((row) => !row.ok);
// NC7（`task-177`）：**摘掉"确认时落盘"这一步**（新进程读回空） ⇒ (h) 必须 FAIL
const nc7 = evaluate({
  ...reading,
  runtime: { ...runtime, file: { path: runtime.file?.path ?? null, block: null }, readBack: { ...(runtime.readBack ?? {}), stored: false, source: 'none', nature: null, civ: null } },
});
const nc7Fails = nc7.some((row) => !row.ok);
// NC8（`task-177`）：**让世界混进计算**（指纹被世界改掉） ⇒ (i) 必须 FAIL
const nc8 = evaluate({
  ...reading,
  runtime: { ...runtime, fingerprints: { ...(runtime.fingerprints ?? {}), withWorldFingerprint: 'fnv1a64:0000000000000000' } },
});
const nc8Fails = nc8.some((row) => !row.ok);
// NC9（`task-177`）：**缺一维/非法值没被拒**（服务端放行 ⇒ 200） ⇒ (j) 必须 FAIL
const nc9 = evaluate({
  ...reading,
  runtime: { ...runtime, negative: { ...(runtime.negative ?? {}), missingNature: { status: 200, code: null, reason: '' } } },
});
const nc9Fails = nc9.some((row) => !row.ok);
// NC10（`task-182`／A3）：**把细分码改错**（缺自然维那一次的响应体写成 `world-required-civ`）⇒ (j2) 必须 FAIL
const nc10 = evaluate({
  ...reading,
  runtime: {
    ...runtime,
    negative: {
      ...(runtime.negative ?? {}),
      missingNature: { ...(runtime.negative?.missingNature ?? {}), code: 'world-required-civ', body: String(runtime.negative?.missingNature?.body ?? '').split('world-required-nature').join('world-required-civ') },
    },
  },
});
const nc10Fails = nc10.some((row) => !row.ok);
// NC11（`task-182`／A3）：**把两维都缺那一路的码改错**（写成 `world-required-nature`）⇒ (j2) 必须 FAIL
const nc11 = evaluate({
  ...reading,
  runtime: {
    ...runtime,
    negative: {
      ...(runtime.negative ?? {}),
      missingBoth: { ...(runtime.negative?.missingBoth ?? {}), code: 'world-required-nature', body: String(runtime.negative?.missingBoth?.body ?? '').split('world-required-both').join('world-required-nature') },
    },
  },
});
const nc11Fails = nc11.some((row) => !row.ok);
const negativeControlValid = nc1Fails && nc2Fails && nc3Fails && nc4Fails && nc5Fails && nc6Fails && nc7Fails && nc8Fails && nc9Fails && nc10Fails && nc11Fails;

for (const row of real) console.log(`${row.ok ? 'PASS' : 'FAIL'}  ${row.name}  —  ${row.detail}`);
console.log(
  `[check-init-world] 判据：${String(real.filter((row) => row.ok).length)}/${String(real.length)} 通过；两页解析数=${String(mobilePage.length)}／${String(pcPage.length)}；` +
    `命中总=${String(totalHits)}（文件 ${String(scannedFiles)} 个）；活链路=${live.ok === true ? 'ok' : `**未跑通** ${String(live.skipped)}`}`,
);
console.log(
  `[check-init-world] 负控制：去掉必选 ⇒ ${nc1Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `雷达图挪到同意之后 ⇒ ${nc2Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `删掉重来入口 ⇒ ${nc3Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `删掉一个世界类型名 ⇒ ${nc4Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `**落状态那步被注释掉** ⇒ ${nc5Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `**取值为空** ⇒ ${nc6Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `**摘掉确认时落盘那一步** ⇒ ${nc7Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `**让世界混进计算（指纹被改）** ⇒ ${nc8Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `**缺一维没被拒** ⇒ ${nc9Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `**细分码改错（缺自然维写成 civ）** ⇒ ${nc10Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `**细分码改错（两维都缺写成 nature）** ⇒ ${nc11Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}`,
);
console.log(
  `[check-init-world] task-177 真重启：写进程 confirm=${String(runtime.confirm?.confirmStatus)} 落盘键=${String(runtime.confirm?.persistedKey)}；` +
    `另一个进程读回 status=${String(runtime.readBack?.status)} stored=${String(runtime.readBack?.stored)} source=${String(runtime.readBack?.source)} ` +
    `值=${JSON.stringify(runtime.readBack?.nature)}×${JSON.stringify(runtime.readBack?.civ)}；` +
    `指纹 带世界=${String(runtime.fingerprints?.withWorld)}／摘掉=${String(runtime.fingerprints?.withoutWorld)}／原件=${String(runtime.fingerprints?.fixtureOriginal)}；` +
    `沙盒=${SANDBOX}（真夹具只读，未改）`,
);
console.log(`[check-init-world] PC 页=${pcPagePath}`);
// `task-182`／A3：细分拒绝码的**原样证据**（响应体原文摘录 ＋ 该响应体的 `code`）。
console.log(
  `[check-init-world] task-182 世界门细分码（响应体）：缺自然维=${JSON.stringify(String(runtime.negative?.missingNature?.body ?? '').slice(0, 52))}；` +
    `缺人文维=${JSON.stringify(String(runtime.negative?.missingCiv?.body ?? '').slice(0, 52))}；` +
    `两维都缺=${JSON.stringify(String(runtime.negative?.missingBoth?.body ?? '').slice(0, 52))}；` +
    `活链路两维都缺=${JSON.stringify(String(liveRefusalBoth?.body ?? '').slice(0, 52))}`,
);

const failed = real.filter((row) => !row.ok).length;
process.exitCode = failed === 0 && negativeControlValid ? 0 : 1;
