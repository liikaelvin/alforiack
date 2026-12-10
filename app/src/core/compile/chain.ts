/**
 * core/compile/chain.ts —— **真实编译链**:档案 → 证据 → 参数（确定性、离线、无定时器）
 *
 * 依据:`team/spec-stage2-appendix.md` §1(判定式)、§3(29 项清单)、§4(证据字段表)、§5(区块清单)、§6(处置映射)。
 *
 * ## 本文件**不产生任何数值**
 * 初始化产出要求「29 项数值」,但**数值合成规则(证据的方向/强度 → 具体数值)文档未载**,
 * 而 T2 依赖的原型预设 `p*` 又属 **G-008**(未载)。
 * ⇒ 按纪律「宁可不判,不可自定」:`ParameterProduction.value` **恒为 `null`**,
 *   并逐项写明 `valueReason`。
 *
 * ## 确定性
 * 同一份档案 ＋ 同一份**已记录的抽取留档** ＋ 同一份清单 ⇒ 逐位相同的产出
 * (无时间、无随机、无模型调用、无 IO;IO 在适配层)。
 */

import { fingerprintItems } from './compare.js';
import { canonicalize } from '../shared/fingerprint.js';
import { RULE_PARAM_IDS } from './scope.js';
import { isWorldParamId } from './world.js';
import { INTEGER_SEMANTICS, INTEGER_SEMANTICS_NOTE } from '../numeric/rounding.js';
import type { ArchiveBlockId, ArchiveInput } from '../../types/archive.js';
import type { CompileItem } from '../../types/compile.js';
import type {
  ArchiveCheck,
  CheckOutcome,
  ChainOutput,
  DegenerationMetric,
  EvidenceDirection,
  EvidenceEntry,
  EvidenceSource,
  ExtractionRecord,
  ParameterProduction,
  ParameterSpec,
  SupportEvidence,
} from '../../types/evidence.js';

/** 必需区块(缺 ⇒ 编译期直接拒绝)。 */
export const REQUIRED_BLOCKS: readonly ArchiveBlockId[] = ['trait', 'identity', 'notice_whitelist', 'address_terms'];
/** 可选区块(缺省＝空;**不许给默认值**)。 */
export const OPTIONAL_BLOCKS: readonly ArchiveBlockId[] = [
  'user',
  'drive',
  'safe_rules',
  'self_concept_seed',
  'baseline_seed',
];
/** 自由散文区块(给抽取器读;内部**不许出现任何数字** —— §2.7 第①条的可机检部分)。 */
export const FREE_TEXT_BLOCKS: readonly ArchiveBlockId[] = ['trait', 'identity', 'user', 'drive'];
/** 半结构化区块(一行一条,给代码读)。 */
export const STRUCTURED_BLOCKS: readonly ArchiveBlockId[] = ['notice_whitelist', 'address_terms', 'safe_rules'];
/** 三块文本产出的固定顺序(§2.5)。 */
export const TEXT_BLOCK_ORDER: readonly string[] = ['推演约束文本', '抓取白名单', '称呼词表'];

/** 数值合成未实现的原因(逐字用于产出项与报告)。 */
export const VALUE_UNDETERMINED_REASON = '数值合成规则文档未载;且 T2 依赖的原型预设属 G-008 ⇒ 不自造数值';

/**
 * 世界两维（`env_nature`／`env_civ`）**没有数值**的原因（`task-164`）。
 * ⚠️ 与 `VALUE_UNDETERMINED_REASON` **不是同一条理由**：这里的"没有值"是**文档明写不给默认值**
 * （`team/spec-world-params.md` §4：所有者裁「这是强制。用户必须挑」）——**不兜底、不随机、不填空**。
 */
export const WORLD_VALUE_REASON =
  '世界两维＝用户初始化时**选择**（S1b；`team/spec-world-params.md` §4：**强制必选、无默认值**）⇒ **文档未载任何出厂默认值**；本编译链**不自造、不兜底** ⇒ value 恒为 null';

/** 世界两维的**节号出处**（`ParameterProduction.ruleSource`；它们是枚举项、无数值格）。 */
export const WORLD_RULE_SOURCE = '世界参数组（team/spec-world-params.md §2／§4；枚举 4 值、无编号、无数值格）';

/** 证据类别排序(规范化 id 的生成顺序用)。 */
const KIND_RANK: Readonly<Record<EvidenceEntry['kind'], number>> = {
  support: 0,
  no_evidence: 1,
  conflict: 2,
  pair: 3,
};

/** 区块正文(缺省＝'';数组按行拼)。 */
export function blockText(archive: ArchiveInput, id: ArchiveBlockId | string): string {
  const block = archive.blocks[id as ArchiveBlockId];
  if (block === undefined) {
    return '';
  }
  return typeof block === 'string' ? block : block.join('\n');
}

/** 段落切分(空行分段;保持原文,不 trim/不改写)。 */
export function paragraphsOf(text: string): readonly string[] {
  return text.split(/\n{2,}/).filter((paragraph) => paragraph !== '');
}

/** `source` 指向的位置是否**存在**(区块存在;给了段号则段号也要存在)。 */
export function sourceLocation(archive: ArchiveInput, source: EvidenceSource): string | null {
  const text = blockText(archive, source.block);
  if (text === '') {
    return null;
  }
  if (source.paragraph === undefined) {
    return text;
  }
  const paragraphs = paragraphsOf(text);
  const paragraph = paragraphs[source.paragraph - 1];
  return paragraph === undefined ? null : paragraph;
}

/** 规范化后的证据条目(带代码生成的 id)。 */
export interface NormalizedEntry {
  readonly normalizedId: string;
  readonly entry: EvidenceEntry;
}

/**
 * **由代码生成规范化 `evidence_id`**(§4:不由模型自由编)。
 * 顺序:参数名 → 类别 → 原 id(于是「输入顺序变了、产出不变」)。
 * 同时把 C / D 类的 `evidence_refs` **重写**为规范化 id。
 */
export function normalizeEvidence(entries: readonly EvidenceEntry[]): readonly NormalizedEntry[] {
  const sorted = [...entries].sort((left, right) => {
    const byParameter = entryParameter(left).localeCompare(entryParameter(right));
    if (byParameter !== 0) return byParameter;
    const byKind = KIND_RANK[left.kind] - KIND_RANK[right.kind];
    if (byKind !== 0) return byKind;
    return originalId(left).localeCompare(originalId(right));
  });

  const idMap = new Map<string, string>();
  const counters: Record<string, number> = { support: 0, no_evidence: 0, conflict: 0, pair: 0 };
  const prefixed = sorted.map((entry) => {
    const kind = entry.kind;
    counters[kind] += 1;
    const n = String(counters[kind]).padStart(3, '0');
    const normalizedId = `${kind === 'support' ? 'ev' : kind === 'no_evidence' ? 'nb' : kind === 'conflict' ? 'cf' : 'pr'}-${n}`;
    idMap.set(originalId(entry), normalizedId);
    return { normalizedId, entry };
  });

  return prefixed.map(({ normalizedId, entry }) => {
    if (entry.kind === 'conflict') {
      return { normalizedId, entry: { ...entry, evidence_refs: entry.evidence_refs.map((ref) => idMap.get(ref) ?? ref) } };
    }
    if (entry.kind === 'pair') {
      return { normalizedId, entry: { ...entry, evidence_refs: entry.evidence_refs.map((ref) => idMap.get(ref) ?? ref) } };
    }
    return { normalizedId, entry };
  });
}

/** 条目自己的 id(support/no_evidence 用 `evidence_id`,conflict 用 `conflict_id`,pair 用 `pair_id`)。 */
function originalId(entry: EvidenceEntry): string {
  switch (entry.kind) {
    case 'support':
    case 'no_evidence':
      return entry.evidence_id;
    case 'conflict':
      return entry.conflict_id;
    case 'pair':
      return entry.pair_id;
  }
}

/** 条目归属的参数名;**D 类(成对记录)不归属到单个参数**,返回空串。 */
function entryParameter(entry: EvidenceEntry): string {
  return entry.kind === 'pair' ? '' : entry.parameter;
}

/**
 * **代理判据(已停用,仅留痕迹 —— 不得删除)**
 *
 * 曾用「自由散文区块内出现**任何数字**即报」。回查结论:`档案编译规范` §2.7 第①条(L219)
 * 禁的是「**29 项参数的取值**」(如「焦虑 = 0.x」式的写法),**不是任何数字** ⇒ 代理判据**过严**,
 * 已按原文精确化(见 `PARAM_VALUE_RULE` / `PARAM_VALUE_PATTERN`)。
 */
export const FREE_TEXT_NUMERIC_PROXY_LEGACY =
  '已停用的代理判据:自由散文区块内出现任何数字即报(过严)。回查后按 §2.7 第①条精确化(不得删此痕迹)。';

/** 现行判据(`档案编译规范` **§2.7 第①条**,L219):禁**29 项参数的取值**写法。 */
export const PARAM_VALUE_RULE =
  '§2.7 第①条:自由散文区块内**不得出现 29 项参数的取值**(「名称 = 数字」式写法,如「焦虑 = 0.x」)';

/** **可机检形式**:自由散文区块里出现「名称 = 数字」。 */
export const PARAM_VALUE_PATTERN = /(?:[\u4e00-\u9fa5]{1,12}|[A-Za-z_][A-Za-z0-9_]*)\s*[=＝]\s*-?\d+(?:\.\d+)?/;

/**
 * **T5(§2.8,L237/L258–267)**:档案里不许存在**能替代 29 项做事的文本**。
 *
 * ## 判定口径(**L-62**,取代此前"先定义注入清单"的路线)
 * 1. **文本单位**＝**一条 A 类证据条目的 `quote` 完整文本**
 *    (原文**未界定**粒度 —— 此为**最接近**的单位,**标推断**;该事实**留痕**);
 * 2. **关系**＝该 quote **整块／逐项相等**地出现在**产出侧的三块注入文本**里
 *    (**不取子串包含**;比对对象＝真正被注入的文本,而非枚举源区块);
 * 3. **辅以原文的操作判据(反事实检验)**:删掉该 quote,**29 项是否变化**;
 *    **会变 且 被原样注入 ⇒ 越界**。
 *
 * ⚠️ **已知限制**:反事实检验的范围**只是产出的可观测部分**
 * (覆盖类别 A/B/C、方向、证据集合、T6 缺口);**数值层待 G-012 落地后补做**。
 * ⇒ 不用「数值不变」这类**无法验证**的断言充数。
 */
export const T5_RULE =
  '§2.8 / T5:某条 A 类 quote 的**完整文本**以**整块／逐项相等**出现在**产出侧三块注入文本**中(**不取子串**) ⇒ 候选命中;' +
  '再以原文操作判据复核 —— 删掉该 quote,29 项是否变化;会变 且 被原样注入 ⇒ 越界';

/** 单位口径(**原文未界定粒度**,此为最接近的单位 ⇒ 推断)。 */
export const INJECTION_UNIT_NOTE =
  '文本单位＝一条 A 类证据的 quote 完整文本(**原文未界定粒度** ⇒ 此为最接近的单位,标**推断**;该事实留痕)';

/** 反事实检验的范围与已知限制(触发＝G-012 落地时用数值层重做)。 */
export const T5_COUNTERFACTUAL_SCOPE =
  '反事实检验范围＝产出的可观测部分(覆盖类别 A/B/C、方向、证据集合、T6 缺口);' +
  '数值层待数值合成规则(G-012)落地后补做 ⇒ 已知限制';

/** T5 的一条候选命中。 */
export interface T5Hit {
  readonly normalizedId: string;
  readonly parameter: string;
  readonly quote: string;
  /** 命中的是哪一个注入文本块的哪一项。 */
  readonly injectedAs: string;
  /** 反事实检验:删掉该 quote,29 项(可观测部分)是否变化。 */
  readonly changes29: boolean;
  readonly verdict: '越界' | '不越界';
}

/** 产出侧三块注入文本 → **整块 + 逐项**的文本集合(用于"整块／逐项相等"比对)。 */
export function injectionItems(textBlocks: readonly { readonly id: string; readonly text: string }[]): readonly { readonly block: string; readonly item: string }[] {
  const items: { block: string; item: string }[] = [];
  for (const block of textBlocks) {
    const whole = block.text.trim();
    if (whole !== '') {
      items.push({ block: block.id, item: whole });
    }
    for (const line of block.text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (trimmed !== '' && trimmed !== whole) {
        items.push({ block: block.id, item: trimmed });
      }
    }
  }
  return items;
}

/** 参数的**可观测快照**(反事实检验的比较对象;数值层当前为 null,故不在此列)。 */
function observableSnapshot(
  coverage: ReadonlyMap<string, Coverage>,
  entries: readonly NormalizedEntry[],
): ReadonlyMap<string, string> {
  const snapshot = new Map<string, string>();
  for (const [parameter, current] of coverage) {
    const directions = [...new Set(current.a.map((id) => supportDirection(entries, id)).filter((direction) => direction !== null))].sort();
    snapshot.set(parameter, `A${current.a.length}/B${current.b.length}/C${current.c.length}/dir:${directions.join(',')}`);
  }
  return snapshot;
}

/**
 * **T5**:候选命中 ＋ 反事实复核。
 * @param textBlocks 产出侧三块注入文本(**不是**源区块枚举)
 */
export function checkT5(
  textBlocks: readonly { readonly id: string; readonly text: string }[],
  entries: readonly NormalizedEntry[],
  registry: readonly ParameterSpec[],
): { readonly status: 'pass' | 'fail'; readonly detail: string; readonly findings: readonly string[]; readonly hits: readonly T5Hit[] } {
  const items = injectionItems(textBlocks);
  const before = observableSnapshot(computeCoverage(entries, new Set<string>(), registry), entries);
  const hits: T5Hit[] = [];
  const findings: string[] = [];

  for (const { normalizedId, entry } of entries) {
    if (entry.kind !== 'support') continue;
    const quote = entry.quote.trim();
    if (quote === '') continue;
    for (const item of items) {
      if (item.item !== quote) continue; // ★ 整块／逐项**相等**,**不取子串**
      const without = entries.filter((candidate) => candidate.normalizedId !== normalizedId);
      const after = observableSnapshot(computeCoverage(without, new Set<string>(), registry), without);
      let changes29 = false;
      for (const [parameter, snapshot] of before) {
        if (after.get(parameter) !== snapshot) {
          changes29 = true;
          break;
        }
      }
      const verdict: T5Hit['verdict'] = changes29 ? '越界' : '不越界';
      hits.push({ normalizedId, parameter: entry.parameter, quote, injectedAs: `${item.block}`, changes29, verdict });
      findings.push(
        `${normalizedId}(${entry.parameter}) 的 quote 与注入文本「${item.block}」逐项相等;反事实:删掉后 29 项(可观测部分)${changes29 ? '会变' : '不变'} ⇒ ${verdict}`,
      );
    }
  }

  const violations = hits.filter((hit) => hit.verdict === '越界').length;
  return {
    status: violations === 0 ? 'pass' : 'fail',
    detail:
      hits.length === 0
        ? `产出侧注入文本逐项 ${items.length} 条,与全部 A 类 quote **无相等命中**(${INJECTION_UNIT_NOTE})`
        : `候选命中 ${hits.length} 处,其中越界 ${violations} 处(${T5_COUNTERFACTUAL_SCOPE})`,
    findings: hits.length === 0 ? [] : findings,
    hits,
  };
}

/**
 * **区块名的权威写法对照**(task-61 P1;★ **集中映射只此一处**)。
 * 口径:**内部标识符可保留**(不暴露给产出使用者),但**产出与文档一律用权威写法**。
 * 出处:`team/terminology-alignment.md` §4 #5／#6、§5 P1:`address_terms`→**称呼词表**、
 * `notice_whitelist`→**抓取白名单**。
 */
export const BLOCK_TERMS: Readonly<Record<string, string>> = {
  address_terms: '称呼词表',
  notice_whitelist: '抓取白名单',
};

/** 取区块的**权威写法**(映射不到时原样返回)。 */
export function blockTerm(id: string): string {
  return BLOCK_TERMS[id] ?? id;
}

/** 档案的机械校验(§2.3 必需区块、§2.7 第①条**按原文**、半结构化区块的形状)。 */
export function validateArchive(archive: ArchiveInput): ArchiveCheck {
  const findings: string[] = [];
  for (const id of REQUIRED_BLOCKS) {
    if (blockText(archive, id) === '') {
      findings.push(`必需区块缺失:${blockTerm(id)}`);
    }
  }
  for (const id of FREE_TEXT_BLOCKS) {
    const text = blockText(archive, id);
    if (text === '') continue;
    const hit = PARAM_VALUE_PATTERN.exec(text);
    if (hit !== null) {
      findings.push(`自由散文区块 ${id} 内出现参数取值写法「${hit[0].trim()}」—— ${PARAM_VALUE_RULE}`);
    }
  }
  const terms = archive.blocks['address_terms'];
  if (Array.isArray(terms) && terms.length !== 3) {
    findings.push(`称呼词表应为三路各一词,实际 ${terms.length} 条`);
  }
  return {
    title: '档案机械校验(必需区块 / §2.7① 参数取值写法 / 称呼三路)',
    status: findings.length === 0 ? 'pass' : 'fail',
    detail: findings.length === 0 ? '必需区块齐全,自由文本无参数取值写法,称呼词表三路' : `${findings.length} 项不满足`,
    findings,
  };
}

/** 单条 A 类的三项校验(T3 的①②③)。 */
export function validateSupport(entry: SupportEvidence, archive: ArchiveInput, registry: readonly ParameterSpec[]): readonly string[] {
  const findings: string[] = [];
  const location = sourceLocation(archive, entry.source);
  if (location === null) {
    findings.push(`source 指向不存在的区块/段:${entry.source.block}#${String(entry.source.paragraph ?? '-')}`);
  } else if (!location.includes(entry.quote)) {
    findings.push(`quote 未在 source 处逐字命中:${entry.quote}`);
  }
  if (!registry.some((spec) => spec.id === entry.parameter)) {
    findings.push(`parameter 不是已登记标识符:${entry.parameter}`);
  }
  if (entry.quote.trim() === '') findings.push('quote 为空');
  if (entry.rationale.trim() === '') findings.push('rationale 为空');
  if (entry.strength.trim() === '') findings.push('strength 为空');
  if (entry.confidence.trim() === '') findings.push('confidence 为空');
  return findings;
}

/** 一个参数的覆盖情况。 */
interface Coverage {
  readonly a: readonly string[];
  readonly b: readonly string[];
  readonly c: readonly string[];
}

function emptyCoverage(): Coverage {
  return { a: [], b: [], c: [] };
}

/** 逐参数求覆盖(A 只算**有效**的;B / C 原样)。 */
export function computeCoverage(
  entries: readonly NormalizedEntry[],
  invalidSupport: ReadonlySet<string>,
  registry: readonly ParameterSpec[],
): ReadonlyMap<string, Coverage> {
  const map = new Map<string, Coverage>();
  for (const spec of registry) {
    map.set(spec.id, emptyCoverage());
  }
  for (const { normalizedId, entry } of entries) {
    const parameterId = entryParameter(entry);
    if (parameterId === '') continue; // D 类不归属到单个参数
    const current = map.get(parameterId);
    if (current === undefined) continue;
    if (entry.kind === 'support') {
      if (!invalidSupport.has(normalizedId)) {
        map.set(parameterId, { ...current, a: [...current.a, normalizedId] });
      }
    } else if (entry.kind === 'no_evidence') {
      map.set(parameterId, { ...current, b: [...current.b, normalizedId] });
    } else if (entry.kind === 'conflict') {
      map.set(parameterId, { ...current, c: [...current.c, normalizedId] });
    }
  }
  return map;
}

/** 一次编译的**全部输入**(适配层读文件后交给核心)。 */
export interface CompileInputs {
  readonly archive: ArchiveInput;
  readonly extraction: ExtractionRecord;
  readonly registry: readonly ParameterSpec[];
  /** 独立集口径(32 = 29 ＋ 3 个框架常数)。 */
  readonly independentSetCount: number;
}

/** 真实编译链。 */
export function compileChain(inputs: CompileInputs): ChainOutput {
  const { archive, extraction, registry } = inputs;
  // ★ `task-164`：**注册表分两段**（**不是放宽判据，是把判据的域写明**）——
  // ① **由档案推演的那一段**（＝附录 §3 的 **29 项**）：T3／T4／T5／T6／T7 的域就是它；
  // ② **世界两维枚举**（`env_nature`／`env_civ`）：**用户初始化时挑**（`team/spec-world-params.md` §4
  //    「强制。用户必须挑」），**不由档案推演、也没有证据能覆盖它** ⇒ **不进 ① 的域**。
  // ⚠️ 为什么必须分开：T6 的判据原文是「**无缺项（29 项每一项至少有 A / B / C 之一）**」
  //    —— 域本来就是那 29 项；若把 2 项枚举也算进去，**等于要求枚举项有档案证据**，
  //    那是**把判据改严**（且必然 FAIL），不是"项数跟随事实"。**条数一个没改**：26／3／2 三桶合计 31。
  const archiveRegistry = registry.filter((spec) => !isWorldParamId(spec.id));
  const archiveCheck = validateArchive(archive);
  const normalized = normalizeEvidence(extraction.entries);

  // ---- A 类逐条校验(T3) ------------------------------------------------------------
  const invalidSupport = new Set<string>();
  const t3Findings: string[] = [];
  const validSupportIds = new Set<string>();
  for (const { normalizedId, entry } of normalized) {
    if (entry.kind !== 'support') continue;
    const findings = validateSupport(entry, archive, archiveRegistry);
    if (findings.length === 0) {
      validSupportIds.add(normalizedId);
    } else {
      invalidSupport.add(normalizedId);
      for (const finding of findings) {
        t3Findings.push(`${normalizedId}(${entry.parameter}) 作废:${finding}`);
      }
    }
  }

  // ---- C / D 类的引用校验 ----------------------------------------------------------
  for (const { normalizedId, entry } of normalized) {
    if (entry.kind === 'conflict') {
      if (entry.evidence_refs.length < 2) {
        t3Findings.push(`${normalizedId} 冲突登记的证据引用少于两条`);
      }
      for (const ref of entry.evidence_refs) {
        if (!validSupportIds.has(ref)) {
          t3Findings.push(`${normalizedId} 的引用 ${ref} 不是有效的 A 类`);
        }
      }
    }
    if (entry.kind === 'pair') {
      if (entry.evidence_refs.length !== 2) {
        t3Findings.push(`${normalizedId} 成对记录必须恰好引用两条 A 类`);
      }
      const directions = entry.evidence_refs.map((ref) => supportDirection(normalized, ref));
      if (directions.some((direction) => direction === null)) {
        t3Findings.push(`${normalizedId} 的引用未指向有效 A 类`);
      } else if (new Set(directions).size !== 1) {
        t3Findings.push(`${normalizedId} 的两条 A 类 direction 不同向`);
      }
    }
  }

  const coverage = computeCoverage(normalized, invalidSupport, archiveRegistry);

  // ---- T6:无缺项（**域＝由档案推演的 29 项**；见函数开头 `archiveRegistry` 的口径块） -------------
  const uncovered = archiveRegistry.filter((spec) => {
    const current = coverage.get(spec.id) ?? emptyCoverage();
    return current.a.length + current.b.length + current.c.length === 0;
  });

  // ---- T7:无未决冲突 ---------------------------------------------------------------
  const deferred = normalized.filter(
    ({ entry }) => entry.kind === 'conflict' && entry.resolution === 'deferred',
  );

  // ---- T3 结论 ---------------------------------------------------------------------
  const t3: CheckOutcome = {
    id: 'T3',
    title: '证据链完整(每条 A 类:source 存在 · quote 逐字命中 · parameter 已登记)',
    status: t3Findings.length === 0 ? 'pass' : 'fail',
    detail:
      t3Findings.length === 0
        ? `${validSupportIds.size} 条 A 类全部有效`
        : `${invalidSupport.size} 条 A 类作废 / 引用不成立 ${t3Findings.length} 项`,
    findings: t3Findings,
  };

  // ---- T4:五条退化检查 ------------------------------------------------------------
  const degeneration = degenerationMetrics(normalized, validSupportIds, coverage, archiveRegistry);

  // ---- 三块文本产出(先算:T5 要拿"真正被注入的文本"来比) --------------------------
  const textBlocks = TEXT_BLOCK_ORDER.map((name) => ({ id: name, text: renderTextBlock(name, archive) }));

  // ---- T5(§2.8 / L-62):文本不得把参数的活干完 ------------------------------------
  const t5Check = checkT5(textBlocks, normalized, archiveRegistry);
  const dualUse = normalized.filter(({ entry }) => entry.kind === 'support' && entry.dual_use);
  const t5: CheckOutcome = {
    id: 'T5',
    title: '无「文本把参数的活干完」(§2.8:L-62 口径)',
    status: t5Check.status,
    detail: `${t5Check.detail};另有 dual_use 条目 ${dualUse.length} 条(已列出)`,
    findings: t5Check.findings,
  };

  const t6: CheckOutcome = {
    id: 'T6',
    title: '无缺项(29 项每一项至少有 A / B / C 之一)',
    status: uncovered.length === 0 ? 'pass' : 'fail',
    // 口径（`task-164`）：**域＝由档案推演的 29 项**（`archiveRegistry.length`）；世界两维枚举不在此域内。
    detail: uncovered.length === 0 ? `${String(archiveRegistry.length)} 项全部有有效覆盖` : `${uncovered.length} 项零覆盖`,
    findings: uncovered.map((spec) => `${spec.index} ${spec.id}(${spec.name}) 零覆盖`),
  };

  const t7: CheckOutcome = {
    id: 'T7',
    title: '无未决冲突(所有 C 类 resolution 不处于 deferred)',
    status: deferred.length === 0 ? 'pass' : 'fail',
    detail:
      deferred.length === 0
        ? 'C 类均已交用户(flagged_user)或不存在'
        : `${deferred.length} 条 C 类仍挂着 deferred`,
    findings: deferred.map(({ normalizedId, entry }) => `${normalizedId}(${entryParameter(entry)}) resolution=deferred`),
  };

  // ---- T1 / T2:仍在 G-008 挂起 -----------------------------------------------------
  const notExecuted = (id: 'T1' | 'T2', title: string): CheckOutcome => ({
    id,
    title,
    status: 'undetermined',
    detail: '本次未执行 —— 缺口 G-008:原型预设值与距离函数文档未载',
    findings: ['不得用自编原型数值或距离函数绕过(裁定 L-27 / task-29 范围 4)'],
  });
  const t1 = notExecuted('T1', '归属可分(∀q ∈ P \\ {p*}: d(v,p*) < d(v,q))');
  const t2 = notExecuted('T2', '偏移有界(d(v,p*) ≤ D_max 且不越定义边界)');

  // ---- 参数产出(数值恒为 null) ----------------------------------------------------
  // `task-164`：产出**遍历完整注册表（31 项）**——其中 29 项＝由档案推演（覆盖率来自证据），
  // 另 2 项＝世界两维枚举（**覆盖率恒为空**：它们由用户初始化时挑，**不由档案推演**）。
  const parameters: ParameterProduction[] = registry.map((spec) => {
    const isWorld = isWorldParamId(spec.id);
    const current = isWorld ? emptyCoverage() : (coverage.get(spec.id) ?? emptyCoverage());
    const classes: ('A' | 'B' | 'C')[] = [];
    if (current.a.length > 0) classes.push('A');
    if (current.b.length > 0) classes.push('B');
    if (current.c.length > 0) classes.push('C');
    const directions = current.a
      .map((id) => supportDirection(normalized, id))
      .filter((direction): direction is EvidenceDirection => direction !== null);
    const uniqueDirections = [...new Set(directions)];
    return {
      index: spec.index,
      group: spec.group,
      id: spec.id,
      dimension: spec.dimension,
      range: spec.range,
      rangeStatus: spec.rangeStatus,
      value: null,
      valueReason: isWorld ? WORLD_VALUE_REASON : VALUE_UNDETERMINED_REASON,
      // ★ 口径修正:aff_drift_band 是**规则/映射**(无编号、无数值格)⇒ 标 kind='rule'
      // ⚠️ **这里是「形态判定」,不是「计数」**:`kind` 只由**规则表**(`RULE_PARAM_IDS`)决定,
      //    与 `INITIAL_PARAM_COUNT`(31,项数)／`NUMBERED_PARAM_COUNT`(28,有编号项)**无关** ——
      //    本行既不增删项、也不改变任何计数口径(计数常量在 `./scope.js`)。
      // ★ `task-164`:世界两维同属**无编号、无数值格**(`parameters.json` 里 `hasNumberedCell=false`)
      //    ⇒ 复用同一个 `kind='rule'` 槽,`ruleSource` 指向世界参数组。
      //    ⚠️ **未新增第四种 `kind`**:`ParameterProduction.kind` 的类型联合在 `app/src/types/evidence.ts`
      //       （**不在本单写域**）；若 Lead 认为需要独立的 `enum` 取值,须另开一条写域再改。
      //    ★★ **Lead 裁定（`task-172`）＝「接受现状」**：**复用 `kind='rule'`**，但**语义是枚举**
      //       （4 值、无编号、无数值格），**不是规则/映射**；将来要独立 `kind='enum'` **须另立单**（涉 types/evidence.ts）。
      //       同一句同步写在 `app/data/parameters.json` 的 #30／#31 `kindNote` 里（两处一致）。
      kind: RULE_PARAM_IDS.includes(spec.id) || isWorld ? ('rule' as const) : ('number-cell' as const),
      ruleSource: RULE_PARAM_IDS.includes(spec.id)
        ? ('参数清单 §6.2' as const)
        : isWorld
          ? WORLD_RULE_SOURCE
          : null,
      coverage: classes,
      direction: uniqueDirections.length === 1 ? uniqueDirections[0] : null,
    };
  });

  // ---- 可比投影 ＋ 指纹 -----------------------------------------------------------
  const items: CompileItem[] = [
    ...parameters.map((parameter) => ({
      id: `param.${parameter.id}`,
      kind: 'parameter' as const,
      value: renderParameter(parameter),
      check: 'T6' as const,
    })),
    ...textBlocks.map((block) => ({ id: `text.${block.id}`, kind: 'text' as const, value: block.text, check: 'T3' as const })),
    ...normalized.map(({ normalizedId, entry }) => ({
      id: normalizedId,
      kind: 'evidence' as const,
      value: renderEvidence(entry),
      check: 'T3' as const,
    })),
  ];

  // ---- **冻结标记**(附录 §6:两类情形都必须带标记) --------------------------------
  // ① **"降级"类**:T3／T4／T5／T7 任一不通过;
  // ② **"未执行"类**:T1／T2 在第四项缺位时 ⇒ 附录 §6 明写「**只允许『未过校验的冻结』**」。
  //    ⇒ 依据 G-008,T1／T2 **当前恒为未执行** ⇒ **每一份产物都该带这条原因**。
  // ⚠️ **为什么这一条不能漏**:漏掉它,产物会**显得比实际更"过校验"**;
  //    而**欠标比多标危险** —— **多标会被质疑,欠标会被相信**。
  const t4Outcome: CheckOutcome = {
    id: 'T4',
    title: '无「平均值填满」退化(五条)',
    status: t4Status(degeneration),
    detail: t4Detail(degeneration),
    findings: degeneration.filter((metric) => metric.status === 'fail').map((metric) => `${metric.key} ${metric.symptom} —— ${metric.metric}`),
  };
  const freezeReasons: string[] = [];
  if (t1.status === 'undetermined' || t2.status === 'undetermined') {
    freezeReasons.push(
      'T1/T2:本次未执行(缺口 G-008:原型预设值与距离函数文档未载)⇒ 按附录 §6 只允许「未过校验的冻结」',
    );
  }
  if (t3.status === 'fail') {
    freezeReasons.push(`T3:证据链存在作废/引用不成立(${t3Findings.length} 项)`);
  }
  for (const metric of degeneration) {
    if (metric.status === 'fail') {
      freezeReasons.push(`T4-${metric.key}:${metric.symptom}(${metric.metric})`);
    }
  }
  if (t5.status === 'fail') {
    freezeReasons.push(`T5:存在越界文本(${t5Check.hits.filter((hit) => hit.verdict === '越界').length} 处)`);
  }
  if (t7.status === 'fail') {
    freezeReasons.push(`T7:存在未决冲突(${deferred.length} 条)`);
  }
  const freeze: ChainOutput['freeze'] = {
    status: freezeReasons.length === 0 ? '已过校验' : '未过校验的冻结',
    reasons: freezeReasons,
  };

  return {
    items,
    fingerprint: fingerprintItems(items),
    integerSemantics: { id: INTEGER_SEMANTICS, note: INTEGER_SEMANTICS_NOTE },
    freeze,
    parameters,
    textBlocks,
    checks: [
      t1,
      t2,
      t3,
      t4Outcome,
      t5,
      t6,
      t7,
    ],
    archiveCheck,
    degeneration,
    undetermined: buildUndeterminedList(),
    counts: { params: parameters.length, independentSet: inputs.independentSetCount },
  };
}

// ─────────────────────────── 内部工具 ───────────────────────────

function supportDirection(entries: readonly NormalizedEntry[], id: string): EvidenceDirection | null {
  for (const item of entries) {
    if (item.normalizedId === id && item.entry.kind === 'support') {
      return item.entry.direction;
    }
  }
  return null;
}

function renderParameter(parameter: ParameterProduction): string {
  return [
    `idx=${parameter.index}`,
    `id=${parameter.id}`,
    `range=${parameter.range === null ? 'null' : canonicalize(parameter.range)}`,
    `rangeStatus=${parameter.rangeStatus}`,
    `value=null`,
    `coverage=${parameter.coverage.join('') === '' ? '-' : parameter.coverage.join('')}`,
    `direction=${parameter.direction ?? 'null'}`,
  ].join('|');
}

function renderEvidence(entry: EvidenceEntry): string {
  return canonicalize(entry);
}

function renderTextBlock(name: string, archive: ArchiveInput): string {
  if (name === '推演约束文本') {
    return [blockText(archive, 'identity'), blockText(archive, 'user')].filter((part) => part !== '').join('\n\n');
  }
  if (name === '抓取白名单') {
    const block = archive.blocks['notice_whitelist'];
    return Array.isArray(block) ? block.join('\n') : blockText(archive, 'notice_whitelist');
  }
  if (name === '称呼词表') {
    const block = archive.blocks['address_terms'];
    return Array.isArray(block) ? block.join('\n') : blockText(archive, 'address_terms');
  }
  return '';
}

/** T4 的五条退化检查:能算的算,缺阈值的**不判**。 */
export function degenerationMetrics(
  entries: readonly NormalizedEntry[],
  validSupportIds: ReadonlySet<string>,
  coverage: ReadonlyMap<string, Coverage>,
  registry: readonly ParameterSpec[],
): readonly DegenerationMetric[] {
  const validSupports = entries.filter(
    (item) => item.entry.kind === 'support' && validSupportIds.has(item.normalizedId),
  );
  const bCount = entries.filter((item) => item.entry.kind === 'no_evidence').length;
  const paramsWithOnlyA = registry.filter((spec) => {
    const current = coverage.get(spec.id) ?? emptyCoverage();
    return current.a.length > 0 && current.b.length === 0 && current.c.length === 0;
  }).length;

  const strengths = new Set(validSupports.map((item) => (item.entry.kind === 'support' ? item.entry.strength : '')));
  const confidences = new Set(validSupports.map((item) => (item.entry.kind === 'support' ? item.entry.confidence : '')));

  const quotes = validSupports.map((item) => (item.entry.kind === 'support' ? item.entry.quote : ''));
  const distinctQuotes = new Set(quotes).size;
  const counts = new Map<string, number>();
  for (const quote of quotes) {
    counts.set(quote, (counts.get(quote) ?? 0) + 1);
  }
  const maxShare = quotes.length === 0 ? 0 : Math.max(...counts.values()) / quotes.length;

  const total = entries.length;
  const ratio = total === 0 ? 0 : bCount / total;

  const hitA = bCount === 0 && paramsWithOnlyA === registry.length;
  const hitB = validSupports.length > 0 && (strengths.size <= 1 || confidences.size <= 1);

  return [
    {
      key: 'a',
      symptom: '29 项全部是 A 类、零个 B 类',
      status: hitA ? 'fail' : 'pass',
      metric: `B 类=${bCount};仅 A 覆盖的参数=${paramsWithOnlyA}/${registry.length}`,
      note: '',
    },
    {
      key: 'b',
      symptom: 'strength 与 confidence 的分布退化成单值',
      status: validSupports.length === 0 ? 'undetermined' : hitB ? 'fail' : 'pass',
      metric: `strength 档=${strengths.size};confidence 档=${confidences.size};有效 A 类=${validSupports.length}`,
      note: validSupports.length === 0 ? '没有有效 A 类,分布无从谈起' : '',
    },
    {
      key: 'c',
      symptom: 'A 类 quote 高度重复(少数几句支撑大部分项)',
      status: 'undetermined',
      metric: `不同 quote=${distinctQuotes}/${quotes.length};最大重复占比=${(maxShare * 100).toFixed(1)}%`,
      note: '「高度重复」的阈值文档未载 ⇒ 只给指标,不判',
    },
    {
      key: 'd',
      symptom: 'no_evidence 的比例低于一个下限',
      status: 'undetermined',
      metric: `no_evidence=${bCount}/${total}=${(ratio * 100).toFixed(1)}%`,
      note: '下限的数值文档未载(附录 §1.1 d 自述)⇒ 只给比例,不判',
    },
    {
      key: 'e',
      symptom: '每一条 rationale 都可以套到别的参数上(可替换性)',
      status: 'undetermined',
      metric: `rationale 条数=${validSupports.length}`,
      note: '可替换性需要判据,文档未给机械判据 ⇒ 不判',
    },
  ];
}

function t4Status(metrics: readonly DegenerationMetric[]): CheckOutcome['status'] {
  if (metrics.some((metric) => metric.status === 'fail')) return 'fail';
  if (metrics.some((metric) => metric.status === 'undetermined')) return 'undetermined';
  return 'pass';
}

function t4Detail(metrics: readonly DegenerationMetric[]): string {
  const failed = metrics.filter((metric) => metric.status === 'fail').length;
  const undetermined = metrics.filter((metric) => metric.status === 'undetermined').length;
  return `命中 ${failed} 条;未判 ${undetermined} 条(阈值/判据文档未载);已判通过 ${metrics.length - failed - undetermined} 条`;
}

/** 因**文档未载**而无法判定的部分(报告里单列)。 */
export function buildUndeterminedList(): readonly string[] {
  return [
    'T1 / T2:缺口 G-008:原型预设值与距离函数文档未载 —— 本次未执行',
    '数值本身:由档案推演的那 29 项的**数值合成规则**(方向/强度 → 数值)文档未载;世界两维(2 项)由用户挑、**文档明写无默认值** ⇒ 产出 `value` 一律为 null',
    'S-4 抽取稳定性:取样次数 N 与一致率阈值文档未载(G-010)⇒ 不判;AI 段的稳定性与本地程序的确定性是**两条不同判据**',
    'S-1 / S-3:留档里模型版本与解码设置为 null(样例记录非模型产出)⇒ 不判',
    'T4-c:quote「高度重复」的阈值文档未载 ⇒ 只给指标',
    'T4-d:no_evidence 比例下限的数值文档未载 ⇒ 只给比例',
    'T4-e:rationale 可替换性的判据文档未载 ⇒ 不判',
    '档案 §2.7 第②–⑦条:缺少可机检词表/判据 ⇒ 本轮不判(只判了第①条:自由文本无数字)',
  ];
}
