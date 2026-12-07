#!/usr/bin/env node
/** app/scripts/init-first.mjs —— **I1：跑一次真初始化**，产出第一个断面＋记忆库（装配与自检在 `app/dist/cli/init-first.js`）。
 * 用法：`node app/scripts/init-first.mjs --in _tmp/i1/input.json [--out app/runtime] [--at <epoch 秒>] [--replace-memory]`
 * 〔H72〕可选 `--preset-products <file> [--preset-class <类>]`：把一份**预设产物**（区域／景观／天气三件）塞进草稿，
 *   由 `dist/adapters/draft-store.js` 的「确认」在任何写之前校验（守卫本体 `core/init/world-preset-products.ts`）。
 *   文件顶层带 `presets`（多预设）⇒ **必须**同时给 `--preset-class` 指定其一（不猜默认）；顶层就是三件 ⇒ 直接用。
 *   **不给该旗标 ⇒ 草稿里连键都没有**，产品默认路径逐字不变。本脚本不自造取值：给什么搬什么。
 * 出生基线：`--turns-dir` 缺省＝`app/runtime/turns`（锚定仓根，不跟随 `--out`），写 `0000.json`；目录自动建。
 * 输入（JSON）：`form`（档案表单 6 项）／`prose`（散文）／`bits`（10 轴 `L|R` 串，可带 `gains`）／
 *   `world`（`nature`／`civ`／`seed`／`seedSource`∈`user-entered|random`）／可选 `at`（**仅测试用**：钉住时钟，便于确定性比对）。
 * 落点：`<out>/snapshot.json`＋`<out>/memory.json`（`memory.json` 若不是 `memory-library/v1` ⇒ **先备份到 `--backup`** 再替换，
 *   需显式 `--replace-memory`，不静默覆盖别人的文件）；草稿与死档案落 `_tmp/i1/`（本单写域：`app/runtime` 只落那两件）。
 * 退出码 0＝两份文件落盘且断面自检全过；非 0＝抛错（缺项／两维非法／轴极性非法／自检不过）。
 */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, unlinkSync } from 'node:fs';
import { join, isAbsolute } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
// 本脚本所有路径都相对仓根解析；`chdir(仓根)` 让 `init-first.ts` 的默认 `turnsDir`（字面量 `app/runtime/turns`）
// 与调用时 cwd 无关（硬口径 1：默认写真实盘）。
process.chdir(ROOT);
const flag = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i === -1 ? fallback : process.argv[i + 1]; };
const has = (name) => process.argv.includes(`--${name}`);
const readJson = (file) => JSON.parse(readFileSync(join(ROOT, file), 'utf8').replace(/^\uFEFF/u, ''));
const ensure = (file) => mkdirSync(join(ROOT, file, '..'), { recursive: true });
const sha256 = (file) => createHash('sha256').update(readFileSync(join(ROOT, file))).digest('hex');
const inputFile = flag('in', '_tmp/i1/input.json');
const input = readJson(inputFile);
const outDir = flag('out', 'app/runtime');
const snapshotPath = join(outDir, 'snapshot.json');
const memoryPath = join(outDir, 'memory.json');
const draftPath = flag('draft', '_tmp/i1/draft.json');
const archivePath = flag('archive', '_tmp/i1/dead-archive.json');
const backupPath = flag('backup', '_tmp/i1/memory.before-init.json');
// 回合缓存目录（硬口径 1）：默认 `app/runtime/turns`（锚定本仓根，**不跟随 --out**）；目录由写侧自动建。
const turnsDir = flag('turns-dir', join(ROOT, 'app/runtime/turns'));
// 〔H72〕预设产物（可选）：读盘后**原样**透传；多预设文件须显式 --preset-class（不猜默认），缺旗标 ⇒ 不塞键。
const presetProductsFile = flag('preset-products', undefined);
const presetClass = flag('preset-class', undefined);
const readJsonAbs = (file) => JSON.parse(readFileSync(isAbsolute(file) ? file : join(ROOT, file), 'utf8').replace(/^\uFEFF/u, ''));
let presetProducts;
if (presetProductsFile !== undefined) {
  const doc = readJsonAbs(presetProductsFile);
  const presets = doc !== null && typeof doc === 'object' && !Array.isArray(doc) ? doc.presets : undefined;
  if (presets !== undefined && presets !== null && typeof presets === 'object') {
    const names = Object.keys(presets);
    if (typeof presetClass !== 'string' || presetClass === '') {
      throw new Error(`--preset-products 的文件含 ${names.length} 个预设（${names.join('／')}）：须同时给 --preset-class 指定其一（不猜默认）`);
    }
    if (!names.includes(presetClass)) throw new Error(`--preset-class ${presetClass} 不在该文件的预设里（${names.join('／')}）`);
    presetProducts = presets[presetClass];
  } else {
    presetProducts = doc; // 顶层就是三件的单预设文件
  }
}
const atEpochSeconds = Number(flag('at', input.at ?? Math.floor(Date.now() / 1000)));
if (!Number.isFinite(atEpochSeconds)) throw new Error(`--at 不是有限秒数：${String(flag('at', input.at))}`);

// 死档案不可改（`draft-store` 的既有口径）：先查，避免走完备份才发现确认不可重跑。
if (existsSync(join(ROOT, archivePath))) throw new Error(`死档案已存在（${archivePath}）：初始化只确认一次，换 --archive 到新路径再跑（不动既有死档案）`);
// 断面只属新用户：已有断面 ⇒ 拒绝（合并写会把旧角色的 derived／expression／appraisal／proactive／gates 带进「第一个断面」）。
if (existsSync(join(ROOT, snapshotPath))) {
  const keep = flag('backup-snapshot', '_tmp/i1/snapshot.after-previous.json');
  if (!has('reset-snapshot')) throw new Error(`${snapshotPath} 已存在：初始化只在没有断面时跑（已有断面⇒直接进对话）；确要重跑加 --reset-snapshot（旧断面先备份到 ${keep}）`);
  ensure(keep); copyFileSync(join(ROOT, snapshotPath), join(ROOT, keep)); unlinkSync(join(ROOT, snapshotPath));
  console.log(`备份：${snapshotPath} → ${keep}（${statSync(join(ROOT, keep)).size} B）`);
}
// `memory.json` 被别的形状占着（例如原型期 `memory/1` 的率记忆）⇒ 备份后替换；不静默覆盖。
if (existsSync(join(ROOT, memoryPath)) && readJson(memoryPath).schema !== 'memory-library/v1') {
  if (!has('replace-memory')) throw new Error(`${memoryPath} 已存在且 schema ≠ memory-library/v1（现 ${String(readJson(memoryPath).schema)}）：加 --replace-memory 后才替换（先备份到 ${backupPath}）`);
  ensure(backupPath); copyFileSync(join(ROOT, memoryPath), join(ROOT, backupPath));
  unlinkSync(join(ROOT, memoryPath));
  console.log(`备份：${memoryPath} → ${backupPath}（${statSync(join(ROOT, backupPath)).size} B）`);
}
for (const file of [snapshotPath, memoryPath, draftPath, archivePath]) ensure(file);

// 〔端到端模拟器〕init-first 的 archive-form 要读「今天」；产品路径由 createMain 装钟，
// 这个 CLI 沙盘自己装一只钉住的钟（不读真实墙钟，保证 --at 确定性）。
const { installClockSource } = await import(pathToFileURL(join(ROOT, 'app/dist/core/clock-holder.js')).href);
installClockSource({ now: () => ({ __kind: 'timestamp', epochSeconds: atEpochSeconds }) }, 'init-first-e2e');

const mod = await import(pathToFileURL(join(ROOT, 'app/dist/cli/init-first.js')).href);
const run = mod.runFirstInit({
  form: input.form, prose: input.prose, bits: [...String(input.bits ?? '')], gains: input.gains,
  world: input.world, atEpochSeconds, snapshotPath, memoryPath, draftPath, archivePath, turnsDir,
  ...(presetProducts === undefined ? {} : { presetProducts }),
});
const P = run.promotion;
console.log(`断面：${run.snapshotPath}（${statSync(join(ROOT, run.snapshotPath)).size} B，sha256 ${sha256(run.snapshotPath)}）`);
console.log(`记忆：${run.memoryPath}（${statSync(join(ROOT, run.memoryPath)).size} B，sha256 ${sha256(run.memoryPath)}）`);
console.log(`死档案：${run.archivePath}（6 项表单；persona ${P.archive.personaChars} 字符）`);
// 〔H72〕预设产物读数（`null`＝本单没给 --preset-products，产品默认路径）；只报守卫回执的条数，不回显取值。
console.log(`预设产物：${P.presetProducts === null ? '未提供（null）' : `${P.presetProducts.products} 件／区域 ${P.presetProducts.regionParts} 件（已过 assertPresetProducts）`}${presetClass === undefined ? '' : `｜测试档类＝${presetClass}`}`);
// 出生基线（硬口径 1／3）：落点**从文件读**核对，不信返回值；返回的路径可能是绝对路径（默认 `turnsDir` 由脚本给绝对），
// 故先用 `isAbsolute` 判断，避免 `join(ROOT, 绝对路径)` 拼出假路径导致「明明写了却读成缺」。
const t0 = run.turnZeroPath, t0Abs = isAbsolute(t0) ? t0 : join(ROOT, t0), t0Exists = existsSync(t0Abs), t0Doc = t0Exists ? JSON.parse(readFileSync(t0Abs, 'utf8')) : {};
console.log(`出生基线：${t0Abs}（存在 ${String(t0Exists)}，${t0Exists ? `${statSync(t0Abs).size} B` : '缺'}，sha256 ${t0Exists ? createHash('sha256').update(readFileSync(t0Abs)).digest('hex') : '—'}）｜turn=${String(t0Doc.turn)}｜指纹 ${String(t0Doc.snapshotFingerprint)}｜键 ${Object.keys(t0Doc).join(',')}`);
console.log(`classId＝${P.classId}｜${P.version}｜实值 ${run.values} 项｜待定 ${run.presetPending.length} 项（${run.presetPending.join('／')}）`);
console.log(`情绪：${run.emotionDims} 维有值｜待定 ${run.emotionPending.length} 维（${run.emotionPending.join('／') || '无'}）｜表达六维：无值（逐维进 pending）`);
// `H1`：断面**两份值**的读数**只从文件读**（不看 `run` 的返回值）：静息值／当前值、感情基线／当前 —— 字段名取模块常量，不手写键名。
const twoValues = await import(pathToFileURL(join(ROOT, 'app/dist/core/init/snapshot-emotion.js')).href);
const onDisk = readJson(snapshotPath), diskCharacter = onDisk.character ?? {};
const dims = (field) => Object.keys(diskCharacter[field] ?? {}).length;
console.log(`断面两份值（读盘 ${snapshotPath}）：${twoValues.EMOTION_RESTING_FIELD}=${dims(twoValues.EMOTION_RESTING_FIELD)} 维／emotion=${dims('emotion')} 维｜${twoValues.AFFECTION_BASE_FIELD}=${dims(twoValues.AFFECTION_BASE_FIELD)} 维／affection=${dims('affection')} 维`);
console.log(`世界：${run.world.nature}×${run.world.civ}｜种子 ${run.world.seed}（${run.world.seedSource}）｜天气 ${run.world.weather}｜时段 ${run.world.daypart}`);
console.log(`记忆条数：${run.memories}（散文切出 ${run.memories} 条事件；未成事件的段落 ${run.leftovers} 段）｜pending ${run.pending.length} 条｜gaps ${(readJson(snapshotPath).gaps ?? []).length} 条`);
console.log(`自检 ${run.checks.length}/${run.checks.length} 过：`);
for (const line of run.checks) console.log(`  ${line}`);
