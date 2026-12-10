/**
 * `ui-api-stable-identity.ts` —— **稳定身份件**（只收初始化里不可变的生理事实）。
 */

// 〔数据层〕唯一写入口：写者鉴权 + 时刻由请求带 + 结构校验 + 原子落盘（`core/persist/store.ts`）。
import { writeDocument } from '../core/persist/store.js';

/** 稳定身份件：只收初始化里**不可变**的生理事实；name/self_claim 可改，不收。 */
export function stableIdentityOfBlocks(blocks: Record<string, unknown>): Record<string, string> | null {
  const identity = typeof blocks['identity'] === 'string' ? blocks['identity'] : '';
  const pick = (label: string): string | null => {
    const prefix = `${label}：`;
    const line = identity.split('\n').find((row) => row.startsWith(prefix));
    if (line === undefined) return null;
    const value = line.slice(prefix.length).trim();
    return value === '' ? null : value;
  };
  const out: Record<string, string> = {};
  const sex = pick('生理性别'); if (sex !== null) out['sex'] = sex;
  const race = pick('种族'); if (race !== null) out['race'] = race;
  const bornAt = pick('创生日期'); if (bornAt !== null) out['bornAt'] = bornAt;
  const age = pick('创生年龄'); if (age !== null) out['ageAtBirth'] = age;
  /* 外貌两种来源：独立区块 `appearance`，或 identity 散文里的「生理外貌：…」行。
   * 建档页填的是后者（实测：只填 identity 时 appearance 整段丢了）。 */
  const appearanceBlock = typeof blocks['appearance'] === 'string' && blocks['appearance'].trim() !== '' ? blocks['appearance'].trim() : null;
  const appearanceLine = pick('生理外貌') ?? pick('外貌');
  const appearance = appearanceBlock ?? appearanceLine;
  if (appearance !== null) out['appearance'] = appearance;
  return Object.keys(out).length === 0 ? null : out;
}

export function writeStableIdentity(blocks: Record<string, unknown>, at: number): void {
  const fields = stableIdentityOfBlocks(blocks);
  if (fields === null) return;
  const result = writeDocument({
    file: STABLE_IDENTITY_FILE,
    schema: 'stable-identity/v1',
    writers: ['system'],
    validate: (doc) => (typeof doc['fields'] === 'object' && doc['fields'] !== null ? null : 'fields 必须是对象'),
  }, { writer: 'system', at, action: 'replace', doc: { source: 'init/archive blocks.identity', fields } });
  if (!result.ok) throw new Error(result.reason ?? '未知原因');
}
export const STABLE_IDENTITY_FILE = 'app/runtime/identity.json';
