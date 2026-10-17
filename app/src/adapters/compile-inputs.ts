/**
 * adapters/compile-inputs.ts —— 阶段 2 编译链的**三个输入文件**读取(适配层)
 *
 * 读三样东西(全部来自文件,**核心层不碰 IO**):
 * - **29 项清单**:`app/data/parameters.json`;
 * - **档案**:区块清单见 `team/spec-stage2-appendix.md` §5;
 * - **抽取留档**:证据字段表见附录 §4(四类条目)。
 *
 * ⚠️ 本层只做「**形状**」校验(类型对齐 ＋ 必需字段在不在);
 *   **业务判定**(quote 逐字命中、引用成立、T3–T7)全在核心层的 `compileChain` 里。
 */

import { readFileSync } from 'node:fs';
import type { ArchiveBlockId, ArchiveInput } from '../types/archive.js';
import type {
  AbstainReason,
  ConflictPattern,
  ConflictResolution,
  EvidenceDirection,
  EvidenceEntry,
  EvidenceSource,
  ExtractionRecord,
  ParameterSpec,
  RangeStatus,
} from '../types/evidence.js';

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function readJsonFile(path: string): unknown {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    throw new Error(`读不到文件:${path}(${describe(error)})`);
  }
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (error) {
    throw new Error(`不是合法 JSON:${path}(${describe(error)})`);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function needRecord(value: unknown, path: string, what: string): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new Error(`${path}:${what}必须是对象`);
  }
  return value;
}

function needString(source: Record<string, unknown>, key: string, path: string): string {
  const value = source[key];
  if (typeof value !== 'string' || value === '') {
    throw new Error(`${path}:字段 ${key} 必须是非空字符串`);
  }
  return value;
}

function optionalString(source: Record<string, unknown>, key: string): string | undefined {
  const value = source[key];
  return typeof value === 'string' ? value : undefined;
}

function stringOrNull(source: Record<string, unknown>, key: string): string | null {
  const value = source[key];
  return typeof value === 'string' && value !== '' ? value : null;
}

const RANGE_STATUSES: readonly RangeStatus[] = ['documented', 'band_only', 'undetermined'];
const DIRECTIONS: readonly EvidenceDirection[] = ['high', 'low'];
const ABSTAIN_REASONS: readonly AbstainReason[] = ['absent', 'unsupported', 'ambiguous'];
const CONFLICT_PATTERNS: readonly ConflictPattern[] = ['contradictory_direction', 'contradictory_strength'];
const RESOLUTIONS: readonly ConflictResolution[] = ['flagged_user', 'deferred'];

// ─────────────────────────── 29 项清单 ───────────────────────────

/** 读 `app/data/parameters.json`(29 项清单:标识符 / 量纲 / 取值范围 / 出处)。 */
export function readParametersFile(path: string): readonly ParameterSpec[] {
  const root = needRecord(readJsonFile(path), path, '根');
  const list = root['parameters'];
  if (!Array.isArray(list)) {
    throw new Error(`${path}:parameters 必须是数组`);
  }
  const specs = list.map((raw, index) => {
    const item = needRecord(raw, path, `parameters[${index}]`);
    const rangeRaw = item['range'];
    let range: readonly [number, number] | null = null;
    if (rangeRaw !== null && rangeRaw !== undefined) {
      if (!Array.isArray(rangeRaw) || rangeRaw.length !== 2) {
        throw new Error(`${path}:parameters[${index}].range 必须是 [下界, 上界] 或 null`);
      }
      const low = rangeRaw[0];
      const high = rangeRaw[1];
      if (typeof low !== 'number' || typeof high !== 'number') {
        throw new Error(`${path}:parameters[${index}].range 两端都必须是数值`);
      }
      range = [low, high];
    }
    const rangeStatusRaw = needString(item, 'rangeStatus', path);
    if (!RANGE_STATUSES.includes(rangeStatusRaw as RangeStatus)) {
      throw new Error(`${path}:parameters[${index}].rangeStatus 取值非法:${rangeStatusRaw}`);
    }
    const indexRaw = item['index'];
    if (typeof indexRaw !== 'number') {
      throw new Error(`${path}:parameters[${index}].index 必须是数值`);
    }
    return {
      index: indexRaw,
      group: needString(item, 'group', path),
      id: needString(item, 'id', path),
      name: needString(item, 'name', path),
      dimension: needString(item, 'dimension', path),
      range,
      rangeStatus: rangeStatusRaw as RangeStatus,
      source: needString(item, 'source', path),
    };
  });
  return specs;
}

// ─────────────────────────── 档案 ───────────────────────────

/** 读档案文件(`{"blocks": {...}}`)。区块形状:散文＝字符串,半结构化＝字符串数组。 */
export function readArchiveJsonFile(path: string): ArchiveInput {
  const root = needRecord(readJsonFile(path), path, '根');
  const blocksRaw = needRecord(root['blocks'], path, 'blocks');
  const blocks: Partial<Record<ArchiveBlockId, string | readonly string[]>> = {};
  for (const [key, value] of Object.entries(blocksRaw)) {
    if (typeof value === 'string') {
      blocks[key as ArchiveBlockId] = value;
    } else if (Array.isArray(value) && value.every((item) => typeof item === 'string')) {
      blocks[key as ArchiveBlockId] = value.map((item) => String(item));
    } else {
      throw new Error(`${path}:区块 ${key} 必须是字符串或字符串数组`);
    }
  }
  return { blocks };
}

// ─────────────────────────── 抽取留档 ───────────────────────────

function readSource(raw: unknown, path: string): EvidenceSource {
  const item = needRecord(raw, path, 'source');
  const paragraph = item['paragraph'];
  const sentence = item['sentence'];
  return {
    block: needString(item, 'block', path),
    ...(typeof paragraph === 'number' ? { paragraph } : {}),
    ...(typeof sentence === 'number' ? { sentence } : {}),
  };
}

/**
 * 读一条 **support** 条目（`task-121` 拆分：从 `readExtractionFile` 抽出；**只搬代码、行为不变**）。
 * 职责边界＝**只做本类条目的形状校验与建对象**；跨类分派在 `readExtractionFile` 里。
 */
function readSupportEntry(item: Record<string, unknown>, path: string, index: number): EvidenceEntry {
  const directionRaw = needString(item, 'direction', path);
  if (!DIRECTIONS.includes(directionRaw as EvidenceDirection)) {
    throw new Error(`${path}:entries[${index}].direction 只能是 high / low`);
  }
  const dual = item['dual_use'];
  return {
    evidence_id: needString(item, 'evidence_id', path),
    kind: 'support',
    parameter: needString(item, 'parameter', path),
    source: readSource(item['source'], path),
    quote: needString(item, 'quote', path),
    direction: directionRaw as EvidenceDirection,
    strength: needString(item, 'strength', path),
    confidence: needString(item, 'confidence', path),
    rationale: needString(item, 'rationale', path),
    dual_use: dual === true,
    ...(() => {
      const notes = optionalString(item, 'notes');
      return notes === undefined ? {} : { notes };
    })(),
  };
}

/** 读一条 **no_evidence** 条目（同上：只搬代码、行为不变）。 */
function readNoEvidenceEntry(item: Record<string, unknown>, path: string, index: number): EvidenceEntry {
  const reasonRaw = needString(item, 'abstain_reason', path);
  if (!ABSTAIN_REASONS.includes(reasonRaw as AbstainReason)) {
    throw new Error(`${path}:entries[${index}].abstain_reason 取值非法:${reasonRaw}`);
  }
  return {
    evidence_id: needString(item, 'evidence_id', path),
    kind: 'no_evidence',
    parameter: needString(item, 'parameter', path),
    abstain_reason: reasonRaw as AbstainReason,
    // FIX-001:B 类的可选 `notes` **保留**(不再丢弃)。
    ...(() => {
      const notes = optionalString(item, 'notes');
      return notes === undefined ? {} : { notes };
    })(),
  };
}

/** 读一条 **conflict** 条目（同上：只搬代码、行为不变）。 */
function readConflictEntry(item: Record<string, unknown>, path: string, index: number): EvidenceEntry {
  const patternRaw = needString(item, 'pattern', path);
  const resolutionRaw = needString(item, 'resolution', path);
  if (!CONFLICT_PATTERNS.includes(patternRaw as ConflictPattern)) {
    throw new Error(`${path}:entries[${index}].pattern 取值非法:${patternRaw}`);
  }
  if (!RESOLUTIONS.includes(resolutionRaw as ConflictResolution)) {
    throw new Error(`${path}:entries[${index}].resolution 只能是 flagged_user / deferred`);
  }
  const refs = item['evidence_refs'];
  if (!Array.isArray(refs) || !refs.every((ref) => typeof ref === 'string')) {
    throw new Error(`${path}:entries[${index}].evidence_refs 必须是字符串数组`);
  }
  return {
    conflict_id: needString(item, 'conflict_id', path),
    kind: 'conflict',
    parameter: needString(item, 'parameter', path),
    evidence_refs: refs.map((ref) => String(ref)),
    pattern: patternRaw as ConflictPattern,
    resolution: resolutionRaw as ConflictResolution,
    // FIX-001:C 类的可选 `notes` **保留**(此前被丢弃)。
    ...(() => {
      const notes = optionalString(item, 'notes');
      return notes === undefined ? {} : { notes };
    })(),
  };
}

/** 读一条 **pair** 条目（同上：只搬代码、行为不变）。 */
function readPairEntry(item: Record<string, unknown>, path: string, index: number): EvidenceEntry {
  const refs = item['evidence_refs'];
  if (!Array.isArray(refs) || !refs.every((ref) => typeof ref === 'string')) {
    throw new Error(`${path}:entries[${index}].evidence_refs 必须是字符串数组`);
  }
  return {
    pair_id: needString(item, 'pair_id', path),
    kind: 'pair',
    evidence_refs: refs.map((ref) => String(ref)),
    dual_use: item['dual_use'] === true,
    ...(() => {
      const observable = optionalString(item, 'observable');
      return observable === undefined ? {} : { observable };
    })(),
  };
}

/** 读抽取留档文件(证据四类条目;字段表见附录 §4)。 */
export function readExtractionFile(path: string): ExtractionRecord {
  const root = needRecord(readJsonFile(path), path, '根');
  const extractorRaw = needRecord(root['extractor'], path, 'extractor');
  const entriesRaw = root['entries'];
  if (!Array.isArray(entriesRaw)) {
    throw new Error(`${path}:entries 必须是数组`);
  }

  const entries: EvidenceEntry[] = entriesRaw.map((raw, index) => {
    const item = needRecord(raw, path, `entries[${index}]`);
    const kind = needString(item, 'kind', path);
    if (kind === 'support') return readSupportEntry(item, path, index);
    if (kind === 'no_evidence') return readNoEvidenceEntry(item, path, index);
    if (kind === 'conflict') return readConflictEntry(item, path, index);
    if (kind === 'pair') return readPairEntry(item, path, index);
    throw new Error(`${path}:entries[${index}].kind 取值非法:${kind}`);
  });

  return {
    extractor: {
      model: stringOrNull(extractorRaw, 'model'),
      revision: stringOrNull(extractorRaw, 'revision'),
      temperature: typeof extractorRaw['temperature'] === 'number' ? extractorRaw['temperature'] : null,
      ...(() => {
        const note = optionalString(extractorRaw, 'note');
        return note === undefined ? {} : { note };
      })(),
    },
    entries,
  };
}
