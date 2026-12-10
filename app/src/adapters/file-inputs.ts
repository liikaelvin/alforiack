/**
 * adapters/file-inputs.ts —— **档案与状态从文件来**(适配层)
 *
 * 出处:`team/spec-stage1.md` §1:「状态从**文件**来:改状态不需要改代码」。
 * 这是**宿主侧动作**,所以它在适配层,不在核心层(spec §3 末行「阶段 1 不要求存储端口:
 * 状态从文件读属宿主侧动作」)。
 *
 * ★ 状态文件里的**表达六维用正式键名**(`变量定义` §3.1–§3.6;经 task-22 / L-19 转达),
 *   且**按形状分别校验**:句长是区间(两端)、称呼是三选一、其余四个是标量。
 *   六个正式键名**缺一不可**,旧占位键名会被直接拒绝。
 */

import { readFileSync } from 'node:fs';
import type {
  AddressFormChoice,
  ExpressionProfile,
  SentenceLengthInterval,
} from '../types/expression.js';
import type { ArchiveInput, StateInput } from '../types/injection.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readJsonFile(path: string): unknown {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    throw new Error(`读不到文件:${path}(${describe(error)})`);
  }
  try {
    // 去掉可能的 UTF-8 BOM(Windows 编辑器常见);JSON.parse 自己不认 BOM。
    return JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (error) {
    throw new Error(`不是合法 JSON:${path}(${describe(error)})`);
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** 数值表(情绪等自由形状用它):键→有限数值。 */
function parseNumberRecord(value: unknown, path: string, field: string): Readonly<Record<string, number>> {
  if (!isRecord(value)) {
    throw new Error(`${path}:${field} 必须是对象(键→数值)`);
  }
  const out: Record<string, number> = {};
  for (const [key, raw] of Object.entries(value)) {
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      throw new Error(`${path}:${field}.${key} 必须是有限数值`);
    }
    out[key] = raw;
  }
  return out;
}

/** **标量**维度:单一有限数值。 */
function parseScalar(value: unknown, path: string, name: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${path}:表达六维「${name}」必须是有限数值(标量)`);
  }
  return value;
}

/** **区间**维度(句长):两端都是有限数值,且下界 ≤ 上界。 */
function parseInterval(value: unknown, path: string, name: string): SentenceLengthInterval {
  if (!isRecord(value)) {
    throw new Error(`${path}:表达六维「${name}」必须是区间对象 {"min": 数值, "max": 数值}`);
  }
  const min = value['min'];
  const max = value['max'];
  if (typeof min !== 'number' || !Number.isFinite(min) || typeof max !== 'number' || !Number.isFinite(max)) {
    throw new Error(`${path}:表达六维「${name}」的 min / max 都必须是有限数值`);
  }
  if (min > max) {
    throw new Error(`${path}:表达六维「${name}」是区间,要求 min ≤ max(收到 ${min} > ${max})`);
  }
  return { min, max };
}

/**
 * **三路选择器**维度(称呼):只接受**权威选项名** ——「默认／直呼／防御式」。
 * ★ 旧的 `1|2|3` 序号**一律拒绝**(task-61:旧序号形式不得残留)。
 */
const ADDRESS_FORM_CHOICES = ['默认', '直呼', '防御式'] as const;

/** **三路选择器**维度(称呼):只能是三个权威选项名之一。 */
function parseSelector(value: unknown, path: string, name: string): AddressFormChoice {
  if (value === '默认' || value === '直呼' || value === '防御式') {
    return value;
  }
  throw new Error(
    `${path}:表达六维「${name}」是三路选择器,只能取 ${ADDRESS_FORM_CHOICES.join(' / ')}(收到 ${JSON.stringify(value)};` +
      '序号形式已废除 —— 值必须自带含义)',
  );
}

/** 状态文件里表达六维的**正式键名**(顺序即注入顺序,出处 `变量定义` §3.1–§3.6)。 */
const DIMENSION_NAMES = ['句长', '动作密度', '比喻温度', '自我暴露', '主动', '称呼'] as const;

/**
 * 解析表达六维。
 * ⚠️ 六个维度**缺一不可**(旧占位键名会让六个正式键名全部缺失 ⇒ 直接在这里被拒)。
 */
function parseExpression(value: unknown, path: string): ExpressionProfile {
  if (!isRecord(value)) {
    throw new Error(`${path}:expression 必须是对象,键为表达六维的正式键名(${DIMENSION_NAMES.join(' / ')})`);
  }
  const missing = DIMENSION_NAMES.filter((name) => value[name] === undefined);
  if (missing.length > 0) {
    const keys = Object.keys(value).join(', ');
    throw new Error(
      `${path}:expression 缺少维度 [${missing.join(', ')}];` +
        `必须用正式键名(${DIMENSION_NAMES.join(' / ')}),实际键:${keys === '' ? '(空)' : keys}`,
    );
  }
  return {
    sentenceLength: parseInterval(value['句长'], path, '句长'),
    actionDensity: parseScalar(value['动作密度'], path, '动作密度'),
    metaphorTemperature: parseScalar(value['比喻温度'], path, '比喻温度'),
    selfDisclosure: parseScalar(value['自我暴露'], path, '自我暴露'),
    initiative: parseScalar(value['主动'], path, '主动'),
    addressForm: parseSelector(value['称呼'], path, '称呼'),
  };
}

/** 读档案文件:`{ "persona": "..." }`。 */
export function readArchiveFile(path: string): ArchiveInput {
  const raw = readJsonFile(path);
  if (!isRecord(raw) || typeof raw['persona'] !== 'string') {
    throw new Error(`${path}:档案必须是 {"persona": string}`);
  }
  return { persona: raw['persona'] };
}

/**
 * 读状态文件:`{ "expression": { 六维正式键名… }, "emotion": {...} }`。
 * `expression` 必填(注入**有效**的那一块,六个维度缺一不可);
 * `emotion` 可选(注入**无效**,组装器会排除它)。
 */
export function readStateFile(path: string): StateInput {
  const raw = readJsonFile(path);
  if (!isRecord(raw)) {
    throw new Error(`${path}:状态必须是 JSON 对象`);
  }
  const expression = parseExpression(raw['expression'], path);
  if (raw['emotion'] === undefined) {
    return { expression };
  }
  return { expression, emotion: parseNumberRecord(raw['emotion'], path, 'emotion') };
}
