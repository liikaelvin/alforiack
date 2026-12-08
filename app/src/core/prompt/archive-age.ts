/**
 * core/prompt/archive-age.ts —— **档案里的日期/岁数**（纯函数，零 I/O）
 *
 * 从已退役的 `core/prompt/l0.ts` 原样搬来（`TASK-PROMPT-LEGACY-RETIRE` R3：规则不随退役丢）。
 * 唯一活口：`adapters/prompt-layers-wire.ts` 的「身份档案」块用它算**现在几岁**（创生日期 ＋ 创生年龄）。
 *
 * 口径（逐字沿用）：
 * - 现在岁数 ＝ 创生时年龄 ＋ 自创生至今的**整年数**（周年口径：到同月同日才算满一年）；
 * - 日期渲染成中文年月日（月日不补零）；
 * - `now` 早于创生日期 ⇒ 整年数按 0 计（不吐负数），不静默矫正（调用侧自己看）。
 */
/** `YYYY-MM-DD` → {y, m, d}；不合形状或越界 ⇒ 抛（宁可炸，不许把坏日期渲染成一句话）。 */
function parseIsoDate(iso: string): { y: number; m: number; d: number } {
  const matched = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(iso);
  if (matched === null) {
    throw new Error(`档案日期必须是 YYYY-MM-DD，收到 ${JSON.stringify(iso)}`);
  }
  const y = Number(matched[1]);
  const m = Number(matched[2]);
  const d = Number(matched[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) {
    throw new Error(`档案日期越界 ${JSON.stringify(iso)}`);
  }
  return { y, m, d };
}

/** 中文年月日：「某年某月某日」，月日不补零。 */
export function chineseDate(iso: string): string {
  const { y, m, d } = parseIsoDate(iso);
  return `${y}年${m}月${d}日`;
}

/**
 * 现在岁数 ＝ `ageAtBirth` ＋ 自 `bornAt` 至今的**整年数**（周年口径）。
 * 取 UTC 年月日：入参 `now` 的时区不影响岁数。
 */
export function nowAgeOf(bornAt: string, ageAtBirth: number, now: Date): number {
  const born = parseIsoDate(bornAt);
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth() + 1;
  const d = now.getUTCDate();
  let wholeYears = y - born.y;
  if (m < born.m || (m === born.m && d < born.d)) {
    wholeYears -= 1;
  }
  if (wholeYears < 0) {
    wholeYears = 0;
  }
  return ageAtBirth + wholeYears;
}

/** 秒级时刻 → 岁数（给只拿得到 `nowSeconds` 的调用方）；时刻必须是有限数，否则抛（不拿当前时间顶）。 */
export function nowAgeAt(bornAt: string, ageAtBirth: number, nowEpochSeconds: number): number {
  if (!Number.isFinite(nowEpochSeconds)) throw new Error(`档案岁数缺时刻（收到 ${String(nowEpochSeconds)}）：不拿当前时间顶`);
  return nowAgeOf(bornAt, ageAtBirth, new Date(nowEpochSeconds * 1000));
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const textOf = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/**
 * 〔TASK-PROMPT-LEGACY-RETIRE·R3〕**身份档案那几行**（原内联在 `adapters/prompt-layers-wire.ts` 里，
 * 随 l0 退役一并搬到这里）：生理性别／种族／外貌／创生日期／创生年龄／**现在几岁**（周年口径）。
 * 缺创生日期／创生年龄／本轮时刻 ⇒ 岁数那一格不写（不猜、不拿当前时间顶）。
 */
export function archiveIdentityLinesOf(fields: Readonly<Record<string, unknown>>, nowSeconds: number | undefined): readonly string[] {
  const bornAt = textOf(fields['bornAt']);
  const ageAtBirth = textOf(fields['ageAtBirth']);
  const hasDate = /^\d{4}-\d{2}-\d{2}$/u.test(bornAt);
  /* 〔2026-12-08 修〕年龄那一格可能是「20 岁」这种写法（建档页写进 identity 的就是它），
   * `Number('20 岁')` ＝ NaN ⇒ 提示词里出现过「现在是NaN岁」。这里先取数字：取不到就不写这一行。 */
  const ageNumber = /^\d+(?:\.\d+)?$/u.test(ageAtBirth) ? Number(ageAtBirth) : Number(/\d+(?:\.\d+)?/u.exec(ageAtBirth)?.[0] ?? '');
  const ageLine = bornAt === '' || ageAtBirth === '' || !hasDate || !Number.isFinite(ageNumber) || nowSeconds === undefined || !Number.isFinite(nowSeconds)
    ? ''
    : ((): string => { try { const age = nowAgeAt(bornAt, ageNumber, nowSeconds); return Number.isFinite(age) ? `现在是${String(age)}岁` : ''; } catch { return ''; } })();
  return [
    textOf(fields['sex']) ? `生理性别：${textOf(fields['sex'])}` : '',
    textOf(fields['race']) ? `种族：${textOf(fields['race'])}` : '',
    textOf(fields['appearance']) ? `生理外貌：${textOf(fields['appearance'])}` : '',
    bornAt === '' ? '' : `创生日期：${hasDate ? chineseDate(bornAt) : bornAt}`,
    ageAtBirth === '' ? '' : `创生年龄：${ageAtBirth}`,
    ageLine,
  ].filter((line) => line !== '');
}
