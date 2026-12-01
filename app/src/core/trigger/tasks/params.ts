/**
 * core/trigger/tasks/params.ts —— **阈值取用**（只从数据件的 `params` 取，缺即抛，不补默认值）
 *
 * 五个任务判定件共用这一处：数值永远从 `app/data/trigger-config.json` 的那一格来，
 * 代码里不出现第二个间隔／时点／时区数。缺键、非数、越界 ⇒ 抛（消息带任务 id 与键名）。
 */

/** 取一个**正有限数**参数（缺／非数／≤0 ⇒ 抛）。 */
export function positiveParam(params: Readonly<Record<string, number>>, key: string, where: string): number {
  const value = params[key];
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new Error(`${where}.params.${key} 必须是正的有限数：${JSON.stringify(value) ?? 'undefined'}（不补默认值，见 app/data/trigger-config.json）`);
  }
  return value;
}

/** 取一个**整数**参数并要求落在 `[min, max]`（闭区间；不合格 ⇒ 抛）。 */
export function integerParamIn(
  params: Readonly<Record<string, number>>,
  key: string,
  where: string,
  min: number,
  max: number,
): number {
  const value = params[key];
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${where}.params.${key} 必须是 [${String(min)}, ${String(max)}] 内的整数：${JSON.stringify(value) ?? 'undefined'}（不补默认值）`);
  }
  return value;
}
