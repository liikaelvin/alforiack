/**
 * core/world/daypart.ts —— **昼夜八段**(墙上时刻 → 段名;**纯函数**)
 *
 * 依据(逐字):
 * - `世界系统.md` L517「| 时区 | 默认 UTC+8 |」
 * - `世界系统.md` L518「> **（所有者裁决 2026-10-15：时间一律与现实同步；具体实现以代码为准。）**」
 * - `世界系统.md` L522「## 6.2 昼夜八段」＋ L526–L533 八行范围表(凌晨 00:00–05:00 … 深夜 22:00–00:00)
 * - `世界系统.md` L535「### 落点:**见 2.4 乙**」
 *
 * ## 本件只落「时刻 → 段名」一件事(范围明确)
 * §2.4 乙 的**调制度量**(唤醒基线／句长／自我暴露)是**另一档**——`design-diff-world.md` #10／#14 记其
 * 「调倾向的承接形状未定,宜与情绪模块合裁」⇒ 本件**不落**这三列的数值,也不落任何调制函数。
 * 「段名」是**字符串类别**(像七种天气名那样),不是数值。
 *
 * ## 与「tick 已删」的关系
 * 本件**不引入任何节拍**:输入是**事件入口给的墙上时刻**(epoch 秒),输出是**该时刻落在哪一段**;
 * 没有自走路径、不读真实时钟(与 `./world.ts` 的「零真实时钟」一致)。
 */

/** 八段名(**逐字**、**同序**;＝ `世界系统.md` L526–L533 第一列)。 */
export const DAYPART_NAMES = ['凌晨', '清晨', '上午', '中午', '下午', '傍晚', '夜晚', '深夜'] as const;

/** 段名(由 `DAYPART_NAMES` 推导的**字面量联合**,防 `string` 宽化)。 */
export type DaypartName = (typeof DAYPART_NAMES)[number];

/** 各段的**起始小时**(左闭;＝ `世界系统.md` L526–L533 第二列逐行推出的整点)。 */
export const DAYPART_START_HOURS = [0, 5, 8, 11, 14, 17, 19, 22] as const;

/** 段数不变量(守卫用;＝ `DAYPART_NAMES.length`)。 */
export const DAYPART_SET_SIZE = DAYPART_NAMES.length;

/** 一小时＝3600 秒(单位换算,**不是**产品数值;`TICK_SECONDS` 已删,与本件无关)。 */
const SECONDS_PER_HOUR = 3600;

/** 时区偏移默认值(`世界系统.md` L517「默认 UTC+8」;单位＝小时)。 */
export const DEFAULT_UTC_OFFSET_HOURS = 8;

/** 一天的整小时数(钟面回绕用;不是产品数值)。 */
const HOURS_PER_DAY = 24;

/** 校验时区偏移是整数小时(不自行夹取／不自行换算:非整数小时即拒绝,R9)。 */
function assertOffset(utcOffsetHours: number): void {
  if (!Number.isFinite(utcOffsetHours) || !Number.isInteger(utcOffsetHours)) {
    throw new Error(`时区偏移必须是整数小时(世界系统.md L517「默认 UTC+8」),收到 ${String(utcOffsetHours)}`);
  }
}

/** 墙上**小时**(0–23):`epochSeconds` 按 `utcOffsetHours` 折算后取钟面整点。 */
export function hourOfDay(epochSeconds: number, utcOffsetHours: number = DEFAULT_UTC_OFFSET_HOURS): number {
  if (!Number.isFinite(epochSeconds)) throw new Error(`时刻必须是有限数,收到 ${String(epochSeconds)}`);
  assertOffset(utcOffsetHours);
  const shifted = Math.floor(epochSeconds / SECONDS_PER_HOUR) + utcOffsetHours;
  return ((shifted % HOURS_PER_DAY) + HOURS_PER_DAY) % HOURS_PER_DAY;
}

/**
 * **时刻 → 段名**(`世界系统.md` L522–L533):段＝最后一个「起始小时 ≤ 当前小时」的段;
 * 00:00–05:00 为**凌晨**(`DAYPART_START_HOURS[0] === 0` ⇒ 左闭区间自 0 起,**无空洞**)。
 */
export function daypartOf(epochSeconds: number, utcOffsetHours: number = DEFAULT_UTC_OFFSET_HOURS): DaypartName {
  const hour = hourOfDay(epochSeconds, utcOffsetHours);
  let index = 0;
  for (const [candidate, startHour] of DAYPART_START_HOURS.entries()) {
    if (hour >= startHour) index = candidate;
  }
  const name = DAYPART_NAMES[index];
  if (name === undefined) throw new Error(`段名缺失:下标 ${String(index)} 越界(八段名是常数,不许增删)`);
  return name;
}
