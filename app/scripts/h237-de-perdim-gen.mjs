#!/usr/bin/env node
/**
 * app/scripts/h237-de-perdim-gen.mjs —— H237 单 B：把 D（性格）/E（关系）两张矩阵
 * 从「每轴每行为一个系数」改成「每轴每（行为 × 情绪维）一个系数」（672 格/张）。
 *
 * 规则（写死在本脚本，报告 `app/reports/h237-de-perdim.md` 逐条对应）：
 *  ① 一格填值需**同时**满足两条：
 *     (a) 该行为 b 在维 d 上确有推动量 —— 按 `ACT_PROFILE` 的结构画像（行为 ⇒ 它真正推动哪几维，
 *         从 `app/data/act-weights.json` 行的非零键读出，不用幅度阈值），并有数据守卫：画像里列了、
 *         而行里为 0 就抛错（不算「无作用」，算数据坏了）；
 *     (b) d ∈ 该轴的**治理维** `governedDims[axis]`（心理学口径：这根轴管哪几路情绪）。
 *  ② 填进去的数值**逐格沿用 v1 的该轴该行为的标度**（不重估幅度）⇒ 本单只改「落在哪一维」，不改「多强」。
 *  ③ `d_acceptance` 全表不填：H192 起不进情绪主链（`core/pipeline.ts` 组 delta7 时剔除）⇒ 死格。
 *  ④ `平` 全表不填：矩阵行全 0（平路不动），系数无处施加（判据③「平不动」因此**逐字成立**）。
 *  ⑤ 未填格 ⇒ 系数 1.0（无作用），既不参与插值也不参与求和；不写 0、不留 null。
 *
 * 用法（仓根）：node app/scripts/h237-de-perdim-gen.mjs [--check]
 *   --check ⇒ 只核对「按规则算出来的格数/取值」与盘上 v2 是否逐格一致，不写盘（退出码 0/1）。
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', '..');
const DATA = (f) => path.join(ROOT, 'app', 'data', f);
const OUT = path.join(ROOT, '_tmp', 'h237');
const CHECK = process.argv.includes('--check');

const ACTS = ['露', '给', '要', '挡', '攻', '退', '平'];
const DIMS = ['d_joy', 'd_sadness', 'd_acceptance', 'd_disgust', 'd_fear', 'd_anger', 'd_relief', 'surprise'];
const DIM_CN = {
  d_joy: '喜', d_sadness: '悲', d_acceptance: '接纳', d_disgust: '厌',
  d_fear: '惧', d_anger: '怒', d_relief: '舒缓', surprise: '惊讶',
};

/** 轴 ⇒ 治理维（心理学口径；两端共用同一集合——两端只是方向不同，管的还是同几路情绪）。 */
const GOVERNED = {
  // D：六性格轴
  P1: ['d_sadness', 'd_fear', 'd_anger', 'd_disgust', 'd_relief'], // 神经质＝负性情绪通路的放大/钝化
  P2: ['d_anger', 'd_disgust'],                                    // 宜人（反向＝攻击性）＝怒与厌
  P3: ['d_joy', 'surprise'],                                       // 外向＝正性外放与惊讶反应
  P4: ['d_joy', 'surprise', 'd_disgust'],                          // 开放＝新鲜/多样（喜、惊讶），闭塞易厌
  P5: ['d_fear', 'd_anger'],                                       // 尽责＝对差错的怕与对失序的怒
  P6: ['d_anger', 'd_fear', 'd_sadness'],                          // 独占＝被侵犯的怒、失去的惧与悲
  // E：六关系轴
  R1: ['d_fear', 'd_sadness', 'd_anger', 'd_relief'],              // 依恋焦虑＝怕被弃/悲/怒/被安慰即舒缓
  R2: ['d_fear', 'd_relief', 'd_sadness'],                         // 依恋回避＝亲密生惧、抽离即舒缓
  R3: ['d_joy', 'd_relief', 'd_sadness'],                          // 亲密＝喜、安稳、脆弱处的悲
  R4: ['d_relief', 'd_fear', 'd_joy'],                             // 承诺＝安稳为主，失信生惧、得证则喜
  R5: ['d_anger', 'd_fear', 'd_disgust'],                          // 信任＝怒/疑惧/厌（低信任让哄不动、好话生疑）
  R6: ['d_joy', 'd_sadness', 'd_anger', 'd_relief'],               // 渴望＝见面的喜、缺席的悲、落空的怒
};

/**
 * 行为 ⇒ 该行为真正推动的维（**结构画像**，从 act-weights 行「哪几维非零」读出，
 * 不用幅度阈值 ⇒ 不会被单 A 正在并行的符号／幅度重估带偏）。
 *  - `d_acceptance` 一律不收（H192 起不进主链 ⇒ 死格）；
 *  - `surprise` 只收**正向**推动的行为（给／挡／退 的 surprise 为负，进 pipeline 就被 0…1 口径界截成 0 ⇒ 死格）；
 *  - `平` 收空集（行全 0，平路不动）。
 */
const ACT_PROFILE = {
  露: ['d_sadness', 'd_fear', 'surprise'],
  给: ['d_joy', 'd_disgust'],
  要: ['d_fear', 'd_anger', 'surprise'],
  挡: ['d_disgust', 'd_anger'],
  攻: ['d_disgust', 'd_anger', 'surprise'],
  退: ['d_sadness', 'd_fear', 'd_anger', 'd_relief'],
  平: [],
};

const weights = JSON.parse(fs.readFileSync(DATA('act-weights.json'), 'utf8'));
/** 数据守卫：画像里的维在当前 act-weights 行必须**有推动量**（非 0；符号与幅度都不管）。 */
const SUBSTANTIVE = {};
for (const act of ACTS) {
  const row = weights.acts[act];
  if (row === undefined) throw new Error(`act-weights 缺行为行「${act}」`);
  SUBSTANTIVE[act] = new Set(ACT_PROFILE[act].filter((d) => typeof row[d] === 'number' && row[d] !== 0));
  const missing = ACT_PROFILE[act].filter((d) => !SUBSTANTIVE[act].has(d));
  if (missing.length > 0) throw new Error(`act-weights「${act}」行与画像不符：画像列了但行里为 0 ⇒ ${missing.join('/')}`);
}

/** 该轴该行为要填哪些维。 */
function filledDims(axisId, act) {
  const gov = GOVERNED[axisId];
  if (gov === undefined) throw new Error(`未登记治理维：${axisId}`);
  return DIMS.filter((d) => gov.includes(d) && SUBSTANTIVE[act].has(d) && d !== 'd_acceptance');
}

function build(file, kind, extra) {
  // v1 从落盘备份读（`_tmp/h237/*.v1.json`）：`app/data/` 下的同名件自本单起已是 v2，
  // 重跑生成器不能拿 v2 当输入（会把自己的输出当基准，逐格沿用就断了）。
  const v1Path = path.join(OUT, file.replace(/\.json$/, '.v1.json'));
  if (!fs.existsSync(v1Path)) throw new Error(`缺 v1 备份：${v1Path}（本单第一跑前用 cp 落盘）`);
  const v1 = JSON.parse(fs.readFileSync(v1Path, 'utf8'));
  if (!String(v1.version).endsWith('/v1')) throw new Error(`v1 备份版本不对：${v1Path} ⇒ ${v1.version}`);
  const axes = [];
  const stats = { axes: {}, filled: 0, grid: 0, perAct: Object.fromEntries(ACTS.map((a) => [a, 0])), perDim: Object.fromEntries(DIMS.map((d) => [d, 0])) };
  for (const ax of v1.axes) {
    if (GOVERNED[ax.id] === undefined) throw new Error(`v1 里出现未登记轴：${ax.id}`);
    const mk = (endKey) => {
      const out = {};
      for (const act of ACTS) {
        const dims = filledDims(ax.id, act);
        if (dims.length === 0) continue;                     // 空对象＝该行为全维无作用
        const src = ax[endKey][act];
        if (typeof src !== 'number') throw new Error(`${file}:${ax.id}.${endKey}.${act} 缺 v1 端值`);
        out[act] = {};
        for (const d of dims) {
          out[act][d] = src;                                 // 逐格沿用 v1 标度
          stats.filled += 1;
          stats.perAct[act] += 1;
          stats.perDim[d] += 1;
        }
      }
      return out;
    };
    const lowEnd = mk('lowEnd');
    const highEnd = mk('highEnd');
    // basis 同键位，一格一句人话：v1 的行为级依据 ＋ 该维落地理由
    const mkBasis = (endKey, cells) => {
      const out = {};
      for (const [act, dims] of Object.entries(cells)) {
        out[act] = {};
        for (const d of Object.keys(dims)) {
          const v1why = ax.basis?.[endKey]?.[act];
          if (typeof v1why !== 'string') throw new Error(`${file}:${ax.id}.basis.${endKey}.${act} 缺 v1 依据`);
          out[act][d] = `${v1why}；本格落到「${DIM_CN[d]}」维：${ax.name}${endKey === 'lowEnd' ? '低端' : '高端'}对${DIM_CN[d]}这一路有治理作用，且「${act}」在该维确有推动量。`;
        }
      }
      return out;
    };
    stats.axes[ax.id] = { governedDims: GOVERNED[ax.id].map((d) => `${d}(${DIM_CN[d]})`), cells: Object.values(lowEnd).reduce((n, o) => n + Object.keys(o).length, 0) + Object.values(highEnd).reduce((n, o) => n + Object.keys(o).length, 0) };
    axes.push({
      id: ax.id, name: ax.name, param: ax.param,
      governedDims: GOVERNED[ax.id],
      lowEnd, highEnd,
      basis: { lowEnd: mkBasis('lowEnd', lowEnd), highEnd: mkBasis('highEnd', highEnd) },
      axisMeaning: ax.axisMeaning,
    });
  }
  const gridPerFile = v1.axes.length * 2 * ACTS.length * DIMS.length;
  stats.grid = gridPerFile;
  return {
    doc: {
      version: `${kind === 'D' ? 'act-persona' : 'act-relation'}/v2`,
      kind,
      _source: `${v1._source}；H237 单 B 改成「轴 × 端 × 行为 × 情绪维」逐维系数（生成器 app/scripts/h237-de-perdim-gen.mjs）`,
      _semantics: '逐维乘性放大：`增益_d = 1 + Σ_轴(系数_d − 1)`；`推动量_d = 基线_d × 增益_d`。系数 >1 放大该维推动量、<1 抑制；系数恒正 ⇒ **不改方向**（方向由行为矩阵 `act-weights.json` 的符号定，D/E 只调幅度）。**不设总闸**（v1 注释里的 [0.3, 2.0] 自本版作废）：极端人格/关系就该把某一维推到饱和。',
      _interp: '轴内按归一化轴位 t **逐格**线性插值：`c_d(t) = lowEnd[b][d] + t·(highEnd[b][d] − lowEnd[b][d])`，t＝(参数值−min)/(max−min)（区间读 app/data/parameters.json）。**未出现的格＝1.0（无作用）**，既不插值也不进求和；不写 0、不写 null。',
      _grid: `轴 ${v1.axes.length} × 2 端 × 7 行为 × 8 维 = ${gridPerFile} 格/张。本张填 ${stats.filled} 格、空 ${gridPerFile - stats.filled} 格。`,
      _fillRule: '① 该行为在该维确有推动量（`ACT_PROFILE` 结构画像：行为 ⇒ 它真正推动哪几维，读 act-weights.json 行的非零键；不用幅度阈值，免得被并行的符号/幅度重估带偏；画像列了而行里为 0 会抛错＝数据坏了）；② 该维属该轴的治理维 `governedDims`（心理学口径）。两条同时成立才填，填值逐格沿用 v1 该轴该行为端值（本单只改「落在哪一维」，不改「多强」）。',
      _notFilled: '不填的两类死格：`d_acceptance`（H192 起不进情绪主链，`core/pipeline.ts` 组 delta7 时剔除）与 `平`（矩阵行全 0，平路不动）。',
      _pairRule: '两端同一格沿用 v1 配对检查：方向相反或幅度比 max/min ≥ 1.5（逐格沿用 v1 端值 ⇒ v1 满足即满足）。',
      _shape: 'axes[].lowEnd / axes[].highEnd = {行为: {情绪维: 系数}}；`basis` 同键位，一格一句人话；`governedDims` 点名该轴治理哪几路情绪。',
      _stats: stats,
      ...extra,
      axes,
    },
  };
}

const files = [
  { file: 'act-persona.json', out: 'act-persona.v2.json', kind: 'D', extra: {} },
  { file: 'act-relation.json', out: 'act-relation.v2.json', kind: 'E', extra: {} },
];

let bad = 0;
for (const { file, out, kind, extra } of files) {
  const { doc } = build(file, kind, extra);
  if (CHECK) {
    const onDisk = JSON.parse(fs.readFileSync(DATA(file), 'utf8'));
    const same = JSON.stringify(onDisk) === JSON.stringify(doc);
    console.log(`${same ? 'PASS' : 'FAIL'} ${file} 与规则重算逐格一致（fill=${doc._stats.filled}／grid=${doc._stats.grid}）`);
    if (!same) bad += 1;
  } else {
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, out), `${JSON.stringify(doc, null, 2)}\n`, 'utf8');
    fs.writeFileSync(DATA(file), `${JSON.stringify(doc, null, 2)}\n`, 'utf8');
    console.log(`WROTE ${file}（v2）＋ _tmp/h237/${out}：fill=${doc._stats.filled}／grid=${doc._stats.grid} 空=${doc._stats.grid - doc._stats.filled}`);
  }
  console.log(JSON.stringify(doc._stats.perAct), JSON.stringify(doc._stats.perDim));
}
process.exit(bad === 0 ? 0 : 1);
