/**
 * core/init/act-data.ts —— 句行为判定／人格调制所需的**五个数据件的一次性装载**（初始化一侧）
 *
 * ## 为什么有这个文件（H242「main 侧去掉导入期 I/O」）
 * 改前：`core/act-judge.ts` 与 `core/act-modulate.ts` 在**模块导入期** `readFileSync('app/data/…')` 五个文件
 * （`act-judge-model.json`／`act-weights.json`／`act-persona.json`／`act-relation.json`／`parameters.json`）。
 * 而 `core/pipeline.ts` 从**段 5 的 act 档**用到这两个文件，`pipeline.ts` 又被 7 处（含 `adapters/entry-pipeline.ts`、
 * `adapters/ui-api.ts`）导入 ⇒ **任何进程一启动就要求 cwd＝工作区根 ＋ 5 个文件存在**，等于把初始化塞进了 main。
 *
 * 改后形状：初始化（main 之前，一次性）调 `loadActData(rootDir)` 读盘 ⇒ 得到一份**冻结**的 `ActData`；
 * main 侧（`core/act-judge.ts`／`core/act-modulate.ts`／`core/pipeline.ts`）**只吃对象、不读文件**。
 * 两个核心件因此在模块顶层**零 I/O**：`import` 它们不再触发任何文件读取。
 *
 * ## 纪律
 * - **只读**：本件只读那几个数据件（〔H263〕起六件），不写任何文件、不读环境、不看时钟。
 * - **缺项 ⇒ 抛错点名**（哪个文件／哪个键）：不按 0／空对象顶、不内置默认值、不静默回退。
 * - **不改数据件内容**：本件只负责「谁在什么时候读」，读到的值原样带出（含 `parameters.json` 里
 *   未标定区间的行——原样带出，交给 `act-modulate.ts` 既有的 `!(hi > lo)` 口径登记，逐字同改前）。
 * - 冻结：`ActData` 及其内容深冻结（调用方不得改一份共享数据；`ranges` 是 Map，冻结的是引用）。
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { assertActReadings, type ActReadingsFile } from '../act-feel.js';
import { assertAxisFile } from '../act-modulate.js';
import { normalizeActMatrix, type ActMatrixFile } from '../matrix-fn.js';

/** 〔R90〕矩阵数据件的路径（相对工作区根；与 `affection-impulse-wire.ts` 的 `app/data/…` 同一口径）。 */
export const ACT_MATRIX_FILE = 'app/data/act-matrix.json';

/* ───────────────────────── 数据件形状（与盘上 JSON 逐键对应）───────────────────────── */

export interface ActLinearModel {
  readonly classes: readonly string[];
  readonly weights: readonly (readonly number[])[];
  readonly biases: readonly number[];
}

/**
 * `app/data/act-judge-model.json`（char 1–3gram 哈希到 4096 桶 ＋ 多项逻辑回归）。
 *
 * 〔H262〕第四轴 **表达情绪**：`models.emotion`（七类：无／喜／悲／怒／惧／厌／惊）与前三格**同一套特征**、
 * 同一份桶表，所以仍在这一个文件里（同一份 `buckets`／`ngrams` 才保证四个头喂的是同一串特征）。
 * 缺这一格 ⇒ 装载即抛错点名（不按「无」顶、不跳过判定）。
 */
export interface ActJudgeModel {
  readonly version: string;
  readonly buckets: number;
  readonly ngrams: readonly number[];
  readonly models: Readonly<Record<'act' | 'force' | 'certainty' | 'emotion', ActLinearModel>> & {
    /**
     * 〔H264〕**有无言外之意**（二分类：`无`／`有`；输入＝上一轮她的话＋换行＋他这句）。
     * **可选**：旧数据件没有这一格 ⇒ 装载不报错，`act-judge.ts:judgeActWithContext` 按「无」处理
     * （＝与改前逐字相同；本件不替它编默认权重）。
     */
    readonly implicature?: ActLinearModel;
    /**
     * 〔H264〕**真意行为**（七分类，同一串特征、同一份桶表；只用 `has='有'` 的标注训）。
     *
     * 〔H265〕**本单不使用**（所有者裁定「只用第一级」：命中后交给感受层用极性去读，不猜具体行为）。
     * 数据保留以便将来第二级，代码侧**不再有任何读者**（`act-judge.ts:judgeActWithContext` 不查它）；
     * 数据件已标 `_unused.trueAct`。仍照旧校验形状：有则逐键校验、坏形状真抛。
     */
    readonly trueAct?: ActLinearModel;
  };
}

/** `app/data/act-weights.json`（推动量矩阵 ＋ 力度／确定性系数）。 */
export interface ActWeightsFile {
  readonly version: string;
  readonly forceFactor: Readonly<Record<string, number>>;
  readonly certaintyFactor: Readonly<Record<string, number>>;
  readonly acts: Readonly<Record<string, Readonly<Record<string, number>>>>;
}

/** D／E 矩阵的一根轴（逐维端值）。 */
export interface ActAxis {
  readonly id: string;
  readonly name: string;
  readonly param: string;
  readonly neutralAt?: number;
  readonly composition?: 'additive' | 'multiplicative';
  readonly lowEnd: Readonly<Record<string, Readonly<Record<string, number>>>>;
  readonly highEnd: Readonly<Record<string, Readonly<Record<string, number>>>>;
}

/**
 * `app/data/act-persona.json`／`act-relation.json`（同一形状）。
 *
 * 〔H262〕`rehashModifier`（旧 P7 宽恕的翻旧账加成表）随`rehash` 旁路一并**从形状里删掉**：
 * 数据件里已无此块（H259 移除），代码侧也不再有读者 ⇒ 装载时多出这一键会被忽略（不报错），
 * 但**没有任何代码会用它**——翻旧账由模型自己检索，软件不负责（所有者裁定）。
 */
export interface ActAxisFile {
  readonly version: string;
  readonly kind: string;
  readonly axes: readonly ActAxis[];
}

/** `app/data/parameters.json` 的一行（本件只取 `id`／`range` 两键）。 */
export interface ActParameterRow {
  readonly id: string;
  readonly range: readonly [number, number];
}

/**
 * **初始化产出物**：五个数据件读成的**一份不可变数据对象**。
 * 唯一构造口＝`loadActData(rootDir)`；`core/act-judge.ts`／`core/act-modulate.ts` 只收它、不自己读盘。
 */
export interface ActData {
  /** 装载时用的工作区根（读数用；不是相对路径的解析依据——解析已在装载时做完）。 */
  readonly root: string;
  readonly judge: ActJudgeModel;
  readonly weights: ActWeightsFile;
  readonly persona: ActAxisFile;
  readonly relation: ActAxisFile;
  /**
   * 〔H263〕**感受层的读法表**（`app/data/act-readings.json`：七行为 × **端点单值** `zero`）。
   *
   * 〔R91〕原先与 `zero` 并列的 `neg`／`pos` 两档已整档删除（依据所有者裁定「好。删掉就行」；删前原件
   * 归档 `_tmp/r91/attic/act-readings.json`，沿革写在数据件 `_meta.history` 里）。
   *
   * 装载时跑 `core/act-feel.ts:assertActReadings`：七行齐全、`zero` 七维齐全且在口径界内、
   * **`zero` 逐位等于 `weights.acts[act]`**（基线不许重估）、每行都有一句 `basis`；
   * 出现已删的 `neg`／`pos` 档键 ⇒ 装载即抛（死数据不许回潮）。
   * 不合格 ⇒ 装载即抛错点名（不等读数对不上才发现）。
   */
  readonly readings: ActReadingsFile;
  /**
   * 参数区间：`parameters[].id ⇒ range`。
   * **原样带出**：`parameters.json` 里有 5 行 `range: null`（未标定区间：`aff_drift_band`／`appr_asem_weight`／
   * `appr_bias`／`env_nature`／`env_civ`）；本件不把它们筛掉、也不补 0 区间——改前 `RANGE_OF` 同样原样放进去，
   * 由 `act-modulate.ts:axisPosition` 的既有口径处理（`!(hi > lo)` 登记「区间非法」／null 解构即抛）。
   * 这样「谁在什么时候读」变了，读数口径一字未改。
   */
  readonly ranges: ReadonlyMap<string, readonly [number, number] | null>;
  /**
   * 〔R90〕**矩阵数据件**（`app/data/act-matrix.json`：两条腿每一格读哪几维当前情感）。
   *
   * **可选**：文件不在 ⇒ 这一格**不出现**（`undefined`）⇒ 两条腿都不作用（感受层退回端点位 × 力度 × 确定性；
   * 感情步退回 #39 表值），s5／s7 读数各写明「未载」，`/turn` 不因缺件 500（沿 R81 对 #39 幅度表的同一口径）。
   * **文件在而形状坏 ⇒ 装载即抛**（`core/matrix-fn.ts:assertActMatrix` 点名，坏件不许冒充「未载」；
   * 出现 `threshold`／`weight`／`floor`／`curve` 一类键也在这里抛——不许加手感旋钮）。
   */
  readonly matrix?: ActMatrixFile;
}

/* ───────────────────────── 读盘 ＋ 逐键点名 ───────────────────────── */

function fail(where: string, why: string): never {
  throw new Error(`act-data：${where} ⇒ ${why}`);
}

function readJsonOf(rootDir: string, file: string): unknown {
  const abs = path.join(rootDir, 'app', 'data', file);
  let text: string;
  try {
    text = readFileSync(abs, 'utf8');
  } catch (error) {
    fail(`读不到数据件 app/data/${file}`, `root=${rootDir}；${error instanceof Error ? error.message : String(error)}`);
  }
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    fail(`app/data/${file} 不是合法 JSON`, error instanceof Error ? error.message : String(error));
  }
}

function objectOf(value: unknown, where: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) fail(where, '应为对象');
  return value as Record<string, unknown>;
}

function arrayOf(value: unknown, where: string): readonly unknown[] {
  if (!Array.isArray(value)) fail(where, '应为数组');
  return value;
}

function stringOf(value: unknown, where: string): string {
  if (typeof value !== 'string' || value.length === 0) fail(where, '应为非空字符串');
  return value;
}

function numberOf(value: unknown, where: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(where, '应为有限数');
  return value;
}

function numbersOf(value: unknown, where: string): number[] {
  return arrayOf(value, where).map((v, i) => numberOf(v, `${where}[${String(i)}]`));
}

function linearModelOf(value: unknown, where: string): ActLinearModel {
  const o = objectOf(value, where);
  const classes = arrayOf(o['classes'], `${where}.classes`).map((c, i) => stringOf(c, `${where}.classes[${String(i)}]`));
  const weights = arrayOf(o['weights'], `${where}.weights`).map((row, k) => numbersOf(row, `${where}.weights[${String(k)}]`));
  const biases = numbersOf(o['biases'], `${where}.biases`);
  if (weights.length !== classes.length) fail(`${where}.weights`, `行数 ${String(weights.length)} ≠ classes 数 ${String(classes.length)}`);
  if (biases.length !== classes.length) fail(`${where}.biases`, `长度 ${String(biases.length)} ≠ classes 数 ${String(classes.length)}`);
  return { classes, weights, biases };
}

function judgeOf(rootDir: string): ActJudgeModel {
  const o = objectOf(readJsonOf(rootDir, 'act-judge-model.json'), 'app/data/act-judge-model.json');
  const version = stringOf(o['version'], 'act-judge-model.json:version');
  const buckets = numberOf(o['buckets'], 'act-judge-model.json:buckets');
  if (!Number.isInteger(buckets) || buckets <= 0) fail('act-judge-model.json:buckets', `应为正整数（读到 ${String(buckets)}）`);
  const ngrams = numbersOf(o['ngrams'], 'act-judge-model.json:ngrams');
  if (ngrams.length === 0) fail('act-judge-model.json:ngrams', '空数组');
  const modelsRaw = objectOf(o['models'], 'act-judge-model.json:models');
  const models = {
    act: linearModelOf(modelsRaw['act'], 'act-judge-model.json:models.act'),
    force: linearModelOf(modelsRaw['force'], 'act-judge-model.json:models.force'),
    certainty: linearModelOf(modelsRaw['certainty'], 'act-judge-model.json:models.certainty'),
    // 〔H262〕第四轴表达情绪：**必给**（缺 ⇒ 抛错点名；不按「无」顶，也不跳过这一步判定）。
    emotion: linearModelOf(modelsRaw['emotion'], 'act-judge-model.json:models.emotion'),
    // 〔H264〕真意层两格：**可选**——旧数据件没有就不装（reader 按「无」处理，与改前逐字相同）。
    // 有则逐键校验（形状坏＝真抛，不按空模型顶）。
    ...(modelsRaw['implicature'] === undefined ? {} : {
      implicature: linearModelOf(modelsRaw['implicature'], 'act-judge-model.json:models.implicature'),
    }),
    ...(modelsRaw['trueAct'] === undefined ? {} : {
      trueAct: linearModelOf(modelsRaw['trueAct'], 'act-judge-model.json:models.trueAct'),
    }),
  };
  return { version, buckets, ngrams, models };
}

function numberRecordOf(value: unknown, where: string): Record<string, number> {
  const o = objectOf(value, where);
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(o)) out[k] = numberOf(v, `${where}.${k}`);
  return out;
}

function weightsOf(rootDir: string): ActWeightsFile {
  const o = objectOf(readJsonOf(rootDir, 'act-weights.json'), 'app/data/act-weights.json');
  const version = stringOf(o['version'], 'act-weights.json:version');
  const forceFactor = numberRecordOf(o['forceFactor'], 'act-weights.json:forceFactor');
  const certaintyFactor = numberRecordOf(o['certaintyFactor'], 'act-weights.json:certaintyFactor');
  const actsRaw = objectOf(o['acts'], 'act-weights.json:acts');
  const acts: Record<string, Readonly<Record<string, number>>> = {};
  for (const [act, row] of Object.entries(actsRaw)) acts[act] = numberRecordOf(row, `act-weights.json:acts.${act}`);
  return { version, forceFactor, certaintyFactor, acts };
}

function axisFileOf(rootDir: string, file: string): ActAxisFile {
  const o = objectOf(readJsonOf(rootDir, file), `app/data/${file}`);
  const axes = arrayOf(o['axes'], `${file}:axes`).map((axis, i) => {
    const a = objectOf(axis, `${file}:axes[${String(i)}]`);
    const where = `${file}:axes[${String(i)}]`;
    const id = stringOf(a['id'], `${where}.id`);
    return {
      id,
      name: stringOf(a['name'], `${file}:axes[${String(i)}].name`),
      param: stringOf(a['param'], `${file}:axes[${String(i)}].param`),
      ...(a['neutralAt'] === undefined ? {} : { neutralAt: numberOf(a['neutralAt'], `${file}:axes[${String(i)}].neutralAt`) }),
      ...(a['composition'] === undefined ? {} : { composition: a['composition'] as ActAxis['composition'] }),
      lowEnd: objectOf(a['lowEnd'], `${file}:axes[${String(i)}].lowEnd`) as unknown as ActAxis['lowEnd'],
      highEnd: objectOf(a['highEnd'], `${file}:axes[${String(i)}].highEnd`) as unknown as ActAxis['highEnd'],
    } satisfies ActAxis;
  });
  return {
    version: stringOf(o['version'], `${file}:version`),
    kind: stringOf(o['kind'], `${file}:kind`),
    axes,
  };
}

function rangesOf(rootDir: string): ReadonlyMap<string, readonly [number, number] | null> {
  const o = objectOf(readJsonOf(rootDir, 'parameters.json'), 'app/data/parameters.json');
  const rows = arrayOf(o['parameters'], 'parameters.json:parameters');
  const ranges = new Map<string, readonly [number, number] | null>();
  rows.forEach((row, i) => {
    const r = objectOf(row, `parameters.json:parameters[${String(i)}]`);
    const id = stringOf(r['id'], `parameters.json:parameters[${String(i)}].id`);
    const raw = r['range'];
    // 未标定区间（`range: null`）**原样带出**：改前 `RANGE_OF` 也不筛、不补，交给 `act-modulate.ts:axisPosition`。
    if (raw === null) { ranges.set(id, null); return; }
    const range = arrayOf(raw, `parameters.json:parameters[${String(i)}].range`);
    if (range.length !== 2) fail(`parameters.json:parameters[${String(i)}].range`, `应为 [min, max] 两元或 null（读到长度 ${String(range.length)}）`);
    ranges.set(id, range as unknown as readonly [number, number]);
  });
  return ranges;
}

/**
 * 〔H263〕`app/data/act-readings.json`：**形状校验只做「是不是对象＋有 acts 对象」这两条**，
 * 逐行逐维的判据在 `core/act-feel.ts:assertActReadings`（单一判据来源，不在这里另抄一份）。
 */
function readingsOf(rootDir: string): ActReadingsFile {
  const o = objectOf(readJsonOf(rootDir, 'act-readings.json'), 'app/data/act-readings.json');
  const acts = objectOf(o['acts'], 'act-readings.json:acts');
  return {
    version: stringOf(o['version'], 'act-readings.json:version'),
    _formula: stringOf(o['_formula'], 'act-readings.json:_formula'),
    acts: acts as unknown as ActReadingsFile['acts'],
    // 〔H265〕「说不清」那一格：**可选**——旧数据件没有就不装（`act-feel.ts:readingOf` 在命中时按抛错点名，
    // 不悄悄退回行为行）。有则逐行校验交给 `assertActReadings` → `assertImplicatureReadings`。
    ...(o['_implicature'] === undefined ? {} : {
      _implicature: o['_implicature'] as unknown as ActReadingsFile['_implicature'],
    }),
  };
}

/**
 * 〔R90〕`app/data/act-matrix.json`：**可选**数据件（矩阵＝当前情感的函数）。
 *
 * - **文件不在** ⇒ 返回 `undefined`（不抛、不造空表）：两条腿都不作用，读数写「未载」；
 * - **文件在** ⇒ 读 + `core/matrix-fn.ts:normalizeActMatrix`（先跑 `assertActMatrix`）：
 *   坏形状**照抛**并点名（坏件不许冒充「未载」）；`_meta.status` 与键名白名单也在那里核。
 */
function matrixOfOptional(rootDir: string): ActMatrixFile | undefined {
  const abs = path.join(rootDir, 'app', 'data', 'act-matrix.json');
  if (!existsSync(abs)) return undefined;
  const o = objectOf(readJsonOf(rootDir, 'act-matrix.json'), 'app/data/act-matrix.json');
  return normalizeActMatrix(o as unknown as ActMatrixFile);
}

/* ───────────────────────── 冻结 ───────────────────────── */function deepFreeze<T>(value: T): T {
  if (typeof value !== 'object' || value === null) return value;
  for (const v of Object.values(value as Record<string, unknown>)) deepFreeze(v);
  return Object.freeze(value);
}

/* ───────────────────────── 装载口（初始化一侧，一次性）───────────────────────── */

/**
 * 装载数据件 ⇒ 一份冻结的 `ActData`。
 *
 * 六件：`act-judge-model.json`／`act-weights.json`／`act-persona.json`／`act-relation.json`／`parameters.json`
 * ＋〔H263〕`act-readings.json`（感受层读法表；每格只有一个 `zero` 端点，逐位等于 `act-weights.json` 对应行，装载时校验）。
 * 〔R90〕另有**第七件（可选）**`act-matrix.json`（矩阵＝当前情感的函数）：不在 ⇒ `matrix` 一格不出现
 * （两条腿都不作用、读数写「未载」，不抛）。
 *
 * @param rootDir 工作区根（数据件按 `<rootDir>/app/data/<file>` 解析；不读 cwd、不读环境变量）
 * @throws 读不到／JSON 坏／缺键／形状不符 ⇒ 抛错点名（文件＋键），绝不回退默认值。
 */
export function loadActData(rootDir: string): ActData {
  if (typeof rootDir !== 'string' || rootDir.length === 0) fail('loadActData(rootDir)', 'rootDir 应为非空字符串（工作区根）');
  const judge = judgeOf(rootDir);
  const weights = weightsOf(rootDir);
  const persona = axisFileOf(rootDir, 'act-persona.json');
  const relation = axisFileOf(rootDir, 'act-relation.json');
  const ranges = rangesOf(rootDir);
  const readings = readingsOf(rootDir);
  // 〔H240·返工〕中值中性的结构校验（改前在 `act-modulate.ts` 模块顶层跑；现改在装载口跑，
  // 判据与错误原文一字未改——只是从「import 时」挪到「初始化装载时」）。
  assertAxisFile(persona, 'act-persona.json');
  assertAxisFile(relation, 'act-relation.json');
  // 〔H263〕感受层的读法表校验（〔R91〕每格只剩端点 `zero` 一档）：七行 × 七维齐全、`zero` 逐位等于 `weights.acts[act]`、每行有一句 basis。
  assertActReadings(readings, weights.acts);
  // 〔R90〕矩阵件（两条腿每一格读哪几维当前情感）：**可选**。文件不在 ⇒ 不装（`matrix` 一格不出现）；
  // 文件在而形状坏／出现手感旋钮键 ⇒ `normalizeActMatrix` 抛错点名（坏件不许冒充「未载」）。
  const matrix = matrixOfOptional(rootDir);
  return deepFreeze<ActData>({
    root: rootDir, judge, weights, persona, relation, ranges, readings,
    ...(matrix === undefined ? {} : { matrix }),
  });
}
