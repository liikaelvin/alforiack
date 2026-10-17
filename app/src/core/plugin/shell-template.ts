/**
 * core/plugin/shell-template.ts —— **功能模块声明的空壳(十行模板)**的机验形态
 *
 * 出处(原样句):`功能模块.md` L276「## 8.4 空壳(以后照着填)」/ L279–L288 十字段 /
 * L248「**每个插件必须交一张这样的表。字段不可省。**」/ L282「core | dsh | other」/
 * L285「fact | notice_material」/ L287「keep | archive | drop」/
 * L257「⚠️ **这一栏出现核心状态量 = 拒绝挂载**」/ L288「← 核心必须仍能跑」。
 * ⚠️「哪些标识符是核心状态量」**由调用方传入** ⇒ `未取值`;本文件**不含任何数值**。
 */

/** 十行次序＝§8.4 L279–L288;`values` 空 ⇒ 散列字段(不判枚举)。 */
export interface ShellField {
  readonly field: string;
  readonly values: readonly string[];
  readonly quote: string;
}

// `字段|枚举|原样取值` 十行,L279–L288 行序;`-` ＝ 散列字段(原样句是 `(待填)` / `[ ]`)。
const SHELL_ROWS =
  'id|-|(待填);name|-|(待填);version|-|(待填);host_capability|core,dsh,other|core | dsh | other;' +
  'reads|-|[ ];writes|-|[ ];supplies|fact,notice_material|fact | notice_material;' +
  'mount_points|on_turn,on_tick,on_event|[ ];unmount_policy|keep,archive,drop|keep | archive | drop;' +
  'failure_mode|-|(待填)';

export const SHELL_FIELDS: readonly ShellField[] = SHELL_ROWS.split(';').map((row) => {
  const [field = '', values = '-', quote = ''] = row.split('|');
  return { field, values: values === '-' ? [] : values.split(','), quote };
});

/** 一条声明(**调用方给**;本文件不代拟内容)。`forbiddenWrites` ＝ 调用方点名的核心状态量。 */
export interface ShellDeclaration {
  readonly fields: Readonly<Record<string, string | readonly string[]>>;
  readonly forbiddenWrites: readonly string[];
}

export interface ShellFinding {
  readonly field: string;
  readonly kind: 'missing' | 'out-of-enum' | 'core-state-write' | 'failure-mode-empty';
  readonly why: string;
}

/** 十行里缺了哪几行。 */
export function missingShellFields(fields: ShellDeclaration['fields']): readonly string[] {
  return SHELL_FIELDS.filter((i) => fields[i.field] === undefined).map((i) => i.field);
}

/** 枚举外的取值(散列字段跳过)。 */
export function outOfEnumFields(fields: ShellDeclaration['fields']): readonly ShellFinding[] {
  const out: ShellFinding[] = [];
  for (const i of SHELL_FIELDS) {
    if (i.values.length === 0) continue;
    const v = fields[i.field];
    if (v === undefined || typeof v !== 'string' || i.values.includes(v)) continue;
    out.push({ field: i.field, kind: 'out-of-enum', why: `「${v}」不在「${i.quote}」内` });
  }
  return out;
}

/** 判据二(承重墙):`writes` 出现核心状态量 ⇒ 拒;`failure_mode` 不许空。 */
export function shellViolations(decl: ShellDeclaration): readonly ShellFinding[] {
  const out: ShellFinding[] = [...outOfEnumFields(decl.fields)];
  const w = decl.fields['writes'];
  if (Array.isArray(w)) {
    for (const id of w) {
      if (decl.forbiddenWrites.includes(id)) out.push({ field: 'writes', kind: 'core-state-write', why: `「${id}」是核心状态量 ⇒ 拒绝挂载` });
    }
  }
  const f = decl.fields['failure_mode'];
  if (f === undefined || f === '' || f === '(待填)') {
    out.push({ field: 'failure_mode', kind: 'failure-mode-empty', why: '它坏掉时核心还能不能跑 —— 必须能' });
  }
  return out;
}

/** **缺行 或 有违例** ⇒ 抛错(四类各自真报错)。 */
export function assertShellDeclaration(decl: ShellDeclaration): void {
  const missing = missingShellFields(decl.fields);
  const bad = shellViolations(decl);
  if (missing.length > 0 || bad.length > 0) {
    throw new Error(`shell-template: missing=[${missing.join(',')}] findings=[${bad.map((b) => b.field + '/' + b.kind).join(',')}]`);
  }
}
