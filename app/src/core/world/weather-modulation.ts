/**
 * core/world/weather-modulation.ts —— `世界系统.md` §2.4 甲 **七种天气调制表**（结构：七行 × 三列，全逐字）
 * 出处（逐字）：表头「| 天气 | 调制 | **落点** | 实现方式 |」及其后七行（L177–L185 仅注释）。
 * 「集合不许增删」（`世界标签库.md` L13）⇒ 天气名一律取自 `WEATHER_NAMES`；表内**没有任何幅度** ⇒ 本件零数值。
 */
import { WEATHER_NAMES } from '../shared/weather.js';

/** 表头四列（资产原样）。 */
export const WEATHER_MODULATION_COLUMNS = ['天气', '调制', '落点', '实现方式'] as const;
/** 「落点」列出现过的四个字面（L179–L184）＋无调制时的 `——`（L185）。 */
export const MODULATION_LANDINGS = ['评价', '衰减', '评价 / 阈值', '基线 + 表达', '——'] as const;
/** 「多云」那行的调制列（L185 逐字）。 */
const NO_MODULATION = '无调制';
export interface WeatherModulation { readonly weather: string; readonly modulation: string; readonly landing: string; readonly how: string }
/** 七行，**次序＝资产表行序**（晴／雨／雾／雪／风暴／阴／多云；不等于 `WEATHER_NAMES` 的静态概率序）。 */
export const WEATHER_MODULATIONS: readonly WeatherModulation[] = [
  { weather: '晴', modulation: '正向敏感度提升', landing: '评价', how: '改输入(愉悦性判定偏移)' },
  { weather: '雨', modulation: '负面衰减速率降低', landing: '衰减', how: '改时间常数' },
  { weather: '雾', modulation: '对模糊信号的敏感度提升', landing: '评价 / 阈值', how: '改输入' },
  { weather: '雪', modulation: '唤醒基线降低 + 动作密度降低 + 句长缩短', landing: '基线 + 表达', how: '改目标值' },
  { weather: '风暴', modulation: '唤醒基线提升 + 主动行为减少', landing: '基线 + 表达', how: '改目标值' },
  { weather: '阴', modulation: '唤醒基线降低 + 自我暴露降低', landing: '基线 + 表达', how: '改目标值' },
  { weather: '多云', modulation: NO_MODULATION, landing: '——', how: '——' },
];
/** 行数不变量（＝`WEATHER_NAMES.length`，即资产「七种天气」）。 */
export const WEATHER_MODULATION_COUNT = WEATHER_NAMES.length;
/** 缺行／多余行／表外名／重复／落点未知／数字幅度／空列／无调制行错位 ⇒ 逐条具名（空数组＝合规）。 */
export function weatherModulationViolations(rows: readonly WeatherModulation[] = WEATHER_MODULATIONS): string[] {
  const out: string[] = [];
  const names = rows.map((row) => row.weather);
  if (rows.length !== WEATHER_MODULATION_COUNT) out.push(`天气调制表必须恰 ${String(WEATHER_MODULATION_COUNT)} 行（资产「七种天气」）⇒ 实得 ${String(rows.length)}`);
  for (const name of names) if (!(WEATHER_NAMES as readonly string[]).includes(name)) out.push(`「${name}」不是七种天气之一（集合不许增删）`);
  if (new Set(names).size !== names.length) out.push('天气调制表有重复登记的天气名');
  const missing = WEATHER_NAMES.filter((name) => !names.includes(name));
  if (missing.length > 0) out.push(`天气调制表缺行：${missing.join('／')}`);
  rows.forEach((row, index) => {
    const at = `第 ${String(index + 1)} 行「${row.weather}」`;
    if (!(MODULATION_LANDINGS as readonly string[]).includes(row.landing)) out.push(`${at} 的落点「${row.landing}」不在资产四值＋——之内`);
    if (row.modulation.length === 0) out.push(`${at} 的调制列为空（不代填）`);
    if (/\d/.test(row.modulation)) out.push(`${at} 的调制列出现数字：幅度资产未载 ⇒ 不许落成既成事实`);
    if (row.how.length === 0) out.push(`${at} 的实现方式为空（不代填）`);
    const idle = row.modulation === NO_MODULATION;
    if (idle && (row.landing !== '——' || row.how !== '——')) out.push(`${at} 写「${NO_MODULATION}」则落点与实现方式都须为 ——（L185）`);
    if (!idle && (row.landing === '——' || row.how === '——')) out.push(`${at} 有调制却把落点／实现方式留成 ——（L179–L184 六行都给了落点）`);
    if (idle && index !== rows.length - 1) out.push(`${at} 是无调制行，资产表里它在末行（L185）`);
  });
  return out;
}
/** 有违例就抛（R9：不真空通过）。 */
export function assertWeatherModulations(rows: readonly WeatherModulation[] = WEATHER_MODULATIONS): void {
  const violations = weatherModulationViolations(rows);
  if (violations.length > 0) throw new Error(`天气调制表违例 ${String(violations.length)} 条：${violations.join('；')}`);
}
/** 按天气名查一行；表外名抛，重复登记抛（不静默取第一行）。 */
export function weatherModulationOf(weather: string, rows: readonly WeatherModulation[] = WEATHER_MODULATIONS): WeatherModulation {
  const hits = rows.filter((row) => row.weather === weather);
  if (hits.length === 0) throw new Error(`「${weather}」不是七种天气之一（集合不许增删）`);
  if (hits.length > 1) throw new Error(`「${weather}」在天气调制表里重复登记 ${String(hits.length)} 次`);
  return hits[0];
}
