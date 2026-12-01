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
import type { ArchiveInput } from '../types/archive.js';
import type { ExtractionRecord, ParameterSpec } from '../types/evidence.js';
/** 读 `app/data/parameters.json`(29 项清单:标识符 / 量纲 / 取值范围 / 出处)。 */
export declare function readParametersFile(path: string): readonly ParameterSpec[];
/** 读档案文件(`{"blocks": {...}}`)。区块形状:散文＝字符串,半结构化＝字符串数组。 */
export declare function readArchiveJsonFile(path: string): ArchiveInput;
/** 读抽取留档文件(证据四类条目;字段表见附录 §4)。 */
export declare function readExtractionFile(path: string): ExtractionRecord;
