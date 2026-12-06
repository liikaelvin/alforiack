/**
 * core/init/snapshot-selfcheck.ts —— **断面自检（I2）**：读落盘物＋读侧现算补回，逐字段查「字段齐全」，缺项 ⇒ 抛错点名
 * 入参口径：落盘断面按设计只存输入／状态（`derive/slim.ts:26-34` `DERIVED_SNAPSHOT_BLOCKS`）⇒ 检前过 `applySnapshotView` 补回派生块（同 `adapters/snapshot-entry.ts:341 withSnapshotView`）；判据行一字不动。
 * 依据 `team/spec-snapshot.md` §二（断面形状）、`team/spec-preset-gen.md` §2（26 实值＋3 待定）。
 * 口径：① 期望条数／维度名／表项一律从既有模块现取（本件不写死数字，不复制数值）；
 * ② 只读（无文件写）；③ 任一项缺失／形状不符 ⇒ **抛**，报错里点名（不静默、不兜底、不以 0 冒充）。
 * 边界：`bits`／散文**不落盘**，故本件不从输入反推取值；`classId` 只校形状与轴位数一致。
 * 【H70 作废】原第 6 条「表达数值维」已作废（所有者裁定：不存在「表达维度」，六维非独立维度）；沿革见该处注释与 `app/reports/h70-retire-expression-dims.md`。
 */
import { applySnapshotView, readSnapshotRaw, SNAPSHOT_SCHEMA } from '../snapshot.js';
import { MEMORY_LIBRARY_SCHEMA } from '../persist/paths.js';
import type { MemoryLibraryReadIo } from './memory-library-io.js';
import { PRESET_AXIS_IDS, PRESET_GEN_VERSION, PRESET_PENDING_COUNT, PRESET_VALUE_COUNT } from './preset-gen.js';
import { initialEmotionIds } from './initial-emotion.js';
import { CIV_NAMES, NATURE_NAMES, shapeOf } from '../perception/world-shape.js';
import { SEED_SOURCES, type SeedSource } from './world-seed.js';

export interface SnapshotSelfcheckInput { readonly snapshotPath: string; readonly memoryPath: string }
/** 一条检查的结果：字段名 ＋ 读到的事实（报告与报错共用）。 */
export interface SelfcheckRow { readonly field: string; readonly detail: string }

const bag = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const num = (v: unknown): boolean => typeof v === 'number' && Number.isFinite(v);
const filled = (v: unknown): boolean => typeof v === 'string' && v.trim() !== '';
/** `名：理由` 两段都非空（pending／gaps 的同一条写法）。 */
const explained = (item: string): boolean => { const [name, reason] = item.split('：'); return filled(name) && filled(reason); };

/** 逐字段自检：全过 ⇒ 返回逐条读数；任一不过 ⇒ 抛（报错点名不过的字段与其实际内容）。
 *  〔deps-fix〕记忆库读口改为**显式注入**（`io.readMemoryLibrary`，产品实现＝`adapters/memory-store.ts`），
 *  本件不再 import 适配层；`memoryPath` 原文与读取时机不变（仍在同一行、同一顺序读一次）。 */
export function snapshotSelfcheck(input: SnapshotSelfcheckInput, io: MemoryLibraryReadIo): readonly SelfcheckRow[] {
  const stored = readSnapshotRaw(input.snapshotPath);
  if (stored === null) throw new Error(`[snapshot-selfcheck] 断面不存在（${input.snapshotPath}）：初始化必须先落断面，不许自检通过`);
  const raw = applySnapshotView(stored);
  const preset = bag(raw['preset']), values = bag(preset['values']), world = bag(raw['world']);
  const character = bag(raw['character']), emotion = bag(character['emotion']), memory = bag(character['memory']);
  const presetPending = strings(preset['pending']), pending = strings(raw['pending']), classId = raw['classId'];
  const emoIds = initialEmotionIds(), emoPending = emoIds.filter((id) => presetPending.includes(id));
  const emoReal = emoIds.filter((id) => !presetPending.includes(id));
  const library = io.readMemoryLibrary(input.memoryPath), entries = library === null ? null : library.entries;
  const labelsKnown = NATURE_NAMES.includes(String(world['nature'])) && CIV_NAMES.includes(String(world['civ']));
  const shape = labelsKnown ? shapeOf(String(world['nature']), String(world['civ'])) : null;
  const weights = Array.isArray(world['weatherWeights']) ? (world['weatherWeights'] as unknown[]) : [];
  const rows: readonly (readonly [string, boolean, string])[] = [
    ['schema／at／turn', raw['schema'] === SNAPSHOT_SCHEMA && num(raw['at']) && num(raw['turn']), `${String(raw['schema'])}／at ${String(raw['at'])}／turn ${String(raw['turn'])}`],
    ['classId', typeof classId === 'string' && classId.length === PRESET_AXIS_IDS.length && /^[LR]+$/u.test(classId), `${String(classId)}（轴 ${String(PRESET_AXIS_IDS.length)} 位：${PRESET_AXIS_IDS.join('／')}）`],
    ['预设版本', preset['version'] === PRESET_GEN_VERSION && Object.keys(values).length === PRESET_VALUE_COUNT && presetPending.length === PRESET_PENDING_COUNT,
      `${String(preset['version'])}（期望 ${PRESET_GEN_VERSION}）／值 ${String(Object.keys(values).length)}／待定 ${String(presetPending.length)}`],
    ['预设值形状', Object.keys(values).length > 0 && Object.values(values).every((v) => num(v) || filled(v)) && presetPending.every((id) => !Object.prototype.hasOwnProperty.call(values, id)),
      `${String(Object.keys(values).length)} 项皆有限数或非空档名；待定项无值`],
    ['情绪（实＋待定）', emoReal.length > 0 && Object.keys(emotion).length === emoReal.length && emoReal.every((id) => num(emotion[id])) && emoPending.every((id) => !Object.prototype.hasOwnProperty.call(emotion, id)),
      `实 ${String(emoReal.length)} 维／待定 ${emoPending.length === 0 ? '无' : emoPending.join('／')}`],
    // 【已废 2026-11-01 · 所有者裁定】原此处的「表达数值维」判据（H69 补 4 条的第 3 条，H69 报告 §2 表第 3 行／§5）已作废：
    // 裁定原文要点——「不存在『表达维度』」；表达六维**非独立维度**，是重复概念、资产过期遗留。
    // 〔沿革订正 2026-11-01 · 所有者补充原话〕「当时的表达维确实存在。但后期，我发现这个层太薄了，没有意义，
    // 但是又不能取消，所以降级成提示词工程了。」⇒ 准确说法是**降级**，不是「从来不存在」：它曾经是一层独立维度，
    // 后因过薄降级为**提示词工程**（只活在给模型的「说话方式」那一段），不再作为计算维度、不再需要维度表校验。
    // 上一行「不存在」指**现在不是独立维度**，不否认历史。
    // 作废＝删断言，不改靶、不换成新判断；派生关系仍可查（下面只是指针，本处不含任何条件或取值）：
    // 当前值驱动 `core/expression-derivation.ts:22-29`；基线驱动 `:80-87`；称呼三路 `:183-196`；
    // 形状／来源类 `core/expression-dimensions.ts:80-92`、`:157-159`（D 五／I 一）；驱动源名表 `:196-202`。
    // 逐维来源行号与「非 emo_/aff_ 前缀 3 键」的如实标注见 `app/reports/h70-retire-expression-dims.md` §2。
    ['世界静态', shape !== null && world['nature'] === shape.nature && world['civ'] === shape.civ && filled(world['seed'])
      && SEED_SOURCES.includes(world['seedSource'] as SeedSource) && world['description'] === shape.description
      && JSON.stringify(weights) === JSON.stringify(shape.weatherWeights),
      `${String(world['nature'])}×${String(world['civ'])}／种子 ${String(world['seed'])}／${String(world['seedSource'])}／描述 ${filled(world['description']) ? '有' : '缺'}／权重 ${String(weights.length)} 项（与 16 表逐字比）`],
    ['记忆条数', library !== null && library.schema === MEMORY_LIBRARY_SCHEMA && entries !== null && num(memory['count'])
      && memory['count'] === entries.length && entries.every((entry) => filled(entry.id) && filled(entry.text)),
      `${entries === null ? '缺文件' : String(entries.length)} 条／断面记 ${String(memory['count'])}／schema ${String(library === null ? '缺' : library.schema)}`],
    ['pending 列表', pending.length > 0 && pending.every(explained) && presetPending.every((id) => pending.some((item) => item.startsWith(`preset.${id}：`))),
      `${String(pending.length)} 条（待裁 ${String(presetPending.length)} 项，逐条带理由）`],
  ];
  const bad = rows.filter(([, ok]) => !ok);
  if (bad.length > 0) throw new Error(`[snapshot-selfcheck] 断面缺项／不符（${String(bad.length)} 条）：${bad.map(([field, , detail]) => `${field}＝${detail}`).join('；')}`);
  return rows.map(([field, , detail]) => ({ field, detail }));
}
