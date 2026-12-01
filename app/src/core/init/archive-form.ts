/**
 * core/init/archive-form.ts —— 死档案表单：**6 项不变量填空题 → 死档案 JSON**。
 * 事实源＝`app/data/archive-form.json`（键名／类型／上下限／示例都在那里，代码不复制）。
 * 硬口径：① 缺项／空串／纯空格／超长／过短／类型错／日期越界 ⇒ 抛错**点名**，不补默认值、不做隐式转换；
 * ② 日期上限＝**今天**（本地时区，取自本进程登记的钟；缺钟抛错点名），早于 minDate 或晚于今天一律抛错（滚轮无预选，前端将来做）；
 * ③ `toDeadArchive` 产出**深冻结**死档案；④ 未声明字段 ⇒ 抛；⑤ 会变的事实不进这里（进记忆）。
 */
import { readFileSync } from 'node:fs';

import { requireClockSource } from '../clock-holder.js';

export const ARCHIVE_FORM_FILE = 'app/data/archive-form.json'; export const ARCHIVE_FORM_SCHEMA = 'archive-form/v1';
export const DEAD_ARCHIVE_SCHEMA = 'dead-archive/v1'; export type FieldType = 'text' | 'enum' | 'date' | 'month';
export interface FieldSpec {
  readonly key: string; readonly label: string; readonly type: FieldType; readonly example: string;
  readonly minLen?: number; readonly maxLen?: number; readonly options?: readonly string[];
  readonly format?: string; readonly minDate?: string; readonly maxDate?: string;
  /** 选填字段：`false` ⇒ 缺省或空串放行（不按占位值顶）；缺省视为必填。 */
  readonly required?: boolean;
}
interface FormData { readonly schema: string; readonly fields: readonly FieldSpec[] }
/** 填好的表单（只含字段表声明过的键，值已 trim）；死档案＝`persona`（注入文本）＋`fields`（原值）。 */
export type ArchiveForm = Readonly<Record<string, string>>;
export interface DeadArchive { readonly schema: string; readonly persona: string; readonly fields: ArchiveForm }

function fail(message: string): never { throw new Error(`[archive-form] ${message}`); }
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
/**
 * 今天（本地时区）`YYYY-MM-DD`；月份粒度取前 7 位。
 *
 * 〔B-19·**收口**〕原来是零参 `new Date()`（自取系统钟）——那就是「两套时间」的第二套。
 * 现在读**本进程那一只钟**（`core/clock-holder.ts` ⇒ `createMain` 装的 `MainDeps.clock`）；**没登记就抛并点名**
 * `archive-form`，不取系统时间、不发明默认钟。
 *
 * 〔B-18 挂账与本波根因修复，如实登记〕B-18 试改时打红门禁 S3：`app/scripts/check-routes.mjs` 把 `config.clock`
 * 交给路由装配，但那份装配**不建 main**（无 `createWiredMain`）⇒ 没有登记的钟 ⇒ `POST /init/confirm` 500。
 * 本波修的是**装配根因**，不是把这里改回去：`check-routes.mjs` 拿到 `config.clock` 之后**也登记一次**
 * （`installClockSource(clock, 'check-routes')`，与 `createMain` 登记同一只钟同一口径）⇒ 「有钟在手、只是没经过 main」
 * 这一类调用方不再红。故这一格真的走端口了。
 */
const today = (): string => {
  const at = new Date(requireClockSource('archive-form：表单日期上限「今天」').now().epochSeconds * 1000);
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${at.getFullYear()}-${p(at.getMonth() + 1)}-${p(at.getDate())}`;
};

const DATA = JSON.parse(readFileSync(ARCHIVE_FORM_FILE, 'utf8')) as FormData;
if (DATA.schema !== ARCHIVE_FORM_SCHEMA) fail(`字段表 schema 不是 ${ARCHIVE_FORM_SCHEMA}：${String(DATA.schema)}`);
export const FORM_FIELDS: readonly FieldSpec[] = DATA.fields;
const SPEC: ReadonlyMap<string, FieldSpec> = new Map(FORM_FIELDS.map((f) => [f.key, f]));
// 自检（fail loud）：表坏了当场停 —— 判据是「6 项不变量」＋「示例加引号并标可虚构」。键必须唯一。
if (FORM_FIELDS.length !== 6) fail(`字段数 ${FORM_FIELDS.length} ≠ 6（死档案只放 6 项不变量）`);
if (SPEC.size !== FORM_FIELDS.length) fail('字段表有重复键');
for (const f of FORM_FIELDS) if (!/「.+」/u.test(String(f.example)) || !String(f.example).includes('可虚构')) fail(`字段「${f.key}」的示例要加引号并标「可虚构」：${String(f.example)}`);
/** 单字段校验：类型错／空串／纯空格／过短／超长／日期越界 ⇒ 抛错点名（key＋label 一起点）。 */
function checkField(spec: FieldSpec, raw: unknown): string {
  const named = `${spec.key}（${spec.label}）`;
  // 选填字段（`required: false`）：缺省或空串 ⇒ 允许，返回空串（不按占位值顶）
  if (spec.required === false && (raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === ''))) return '';
  if (raw === undefined || raw === null) fail(`缺项「${named}」：必填，不许留空、不许跳过`);
  if (typeof raw !== 'string') fail(`字段「${named}」类型错：要字符串，实为 ${typeof raw} ${JSON.stringify(raw)}`);
  const text = raw.trim();
  if (text === '') fail(`字段「${named}」是空串／纯空格：必填`);
  if (spec.type === 'text') {
    const len = [...text].length;
    if (spec.minLen !== undefined && len < spec.minLen) fail(`字段「${named}」过短：${len} 字 < 下限 ${spec.minLen} 字`);
    if (spec.maxLen !== undefined && len > spec.maxLen) fail(`字段「${named}」超长：${len} 字 > 上限 ${spec.maxLen} 字`);
    return text;
  }
  if (spec.type === 'enum') {
    if (!spec.options || !spec.options.includes(text)) fail(`字段「${named}」类型错：只能是 ${(spec.options ?? []).join(' | ')}，实为 ${text}`);
    return text;
  }
  const isDate = spec.type === 'date';
  if (!new RegExp(`^\\d{4}-\\d{2}${isDate ? '-\\d{2}' : ''}$`, 'u').test(text)) fail(`字段「${named}」格式错：要 ${String(spec.format)}，实为 ${text}`);
  if (isDate) {
    const stamp = new Date(`${text}T00:00:00Z`);
    if (Number.isNaN(stamp.getTime()) || stamp.toISOString().slice(0, 10) !== text) fail(`字段「${named}」不是真实日期：${text}`);
  } else if (Number(text.slice(5, 7)) < 1 || Number(text.slice(5, 7)) > 12) fail(`字段「${named}」月份越界：${text}`);
  const upper = spec.maxDate === 'today' ? (isDate ? today() : today().slice(0, 7)) : String(spec.maxDate);
  if (spec.minDate !== undefined && text < spec.minDate) fail(`字段「${named}」日期越界：${text} < ${spec.minDate}`);
  if (text > upper) fail(`字段「${named}」日期越界：${text} > 今天（${upper}），未来日期一律抛错`);
  return text;
}

/** 校验整张表单：全过 ⇒ 冻结的字段对象；任一不过 ⇒ 抛错点名（不返回半成品）。 */
export function validateForm(input: unknown): ArchiveForm {
  if (!isObj(input)) fail(`表单不是对象：${JSON.stringify(input)}`);
  for (const key of Object.keys(input)) if (!SPEC.has(key)) fail(`未知字段「${key}」：不在 6 项里（死档案只收不变量，不静默丢、不搬运）`);
  const out: Record<string, string> = {};
  for (const spec of FORM_FIELDS) out[spec.key] = checkField(spec, input[spec.key]);
  return Object.freeze(out);
}

const deepFreeze = (v: unknown): void => { if (typeof v === 'object' && v !== null) { Object.freeze(v); for (const c of Object.values(v as Record<string, unknown>)) deepFreeze(c); } };

/** 表单 → **死档案 JSON**（深冻结）：`persona`＝一行一条的注入文本，`fields`＝原值。 */
export function toDeadArchive(form: unknown): DeadArchive {
  const fields = validateForm(form);
  const archive: DeadArchive = { schema: DEAD_ARCHIVE_SCHEMA, persona: FORM_FIELDS.filter((f) => fields[f.key] !== '').map((f) => `${f.label}：${fields[f.key]}`).join('\n'), fields };
  deepFreeze(archive);
  return archive;
}
