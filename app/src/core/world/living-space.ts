/**
 * 「未见211·世界（第五组）」B 条：§4.1 生活空间＝**一个整体**、位置不追踪。
 *
 * 出处（逐字，`世界系统.md` §4.1 L352–L370）：
 * - `:352`「## 4.1 生活空间:一个整体(**不细分位置**)」
 * - `:356`「| **屋内** | 室内分区(**具体有哪些房间见下方示例**) |」
 * - `:357`「| **过渡空间** | 连接屋内与外景的**过渡空间**,带固定家具(**具体见下方示例**) |」
 * - `:359`「> 【示例】以下属于某个具体角色的实例,不是理论的一部分。」
 * - `:368`「> **一处住所加一个过渡空间就是全部生活空间。她不能离开住所走到外面去。**」
 * - `:370`「**住所是一个整体空间。物品可以增减,位置不追踪。**」
 *
 * 本件只落**区域名单与两条禁令**：零 import、零数值、零写路径；
 * `:359` 的【示例】（洋房／卧室／阳台／吊椅…）**不是理论的一部分** ⇒ 一律**不落**。
 */

/** 理论侧区域名（`:356`／`:357` 第一列，**逐字同序**，去加粗标记）。 */
export const LIVING_ZONES = ['屋内', '过渡空间'] as const;

/** 区域名（字面量联合，防 `string` 宽化）。 */
export type LivingZone = (typeof LIVING_ZONES)[number];

/** 全部生活空间＝一处住所 ＋ 一个过渡空间（`:368` 逐字）。 */
export const ALL_SPACE_RULE = '一处住所加一个过渡空间就是全部生活空间。她不能离开住所走到外面去。';

/** 整体性 ＋ 位置不追踪（`:370` 逐字）。 */
export const WHOLE_SPACE_RULE = '住所是一个整体空间。物品可以增减,位置不追踪。';

/** 实例与理论的界线（`:359` 逐字）＝实例名不得入册。 */
export const EXAMPLE_DISCLAIMER = '【示例】以下属于某个具体角色的实例,不是理论的一部分。';

/** 归属校验的唯一失败通道（消息即原因）。 */
export class LivingSpaceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LivingSpaceError';
  }
}

/** 区域名必须是理论侧两项（`:356`／`:357`）；实例名（卧室／阳台…）⇒ 真抛（`:359`）。 */
export function assertLivingZone(zone: string): void {
  if (!(LIVING_ZONES as readonly string[]).includes(zone)) {
    throw new LivingSpaceError(
      `未知生活空间区域「${zone}」：理论侧只有 屋内／过渡空间（世界系统.md:356–357）；` +
        `实例名不入册（世界系统.md:359）`,
    );
  }
}

/** 生活空间**不得带位置**（`:352`「不细分位置」／`:370`「位置不追踪」）。 */
export function assertNoPositionTracking(space: Record<string, unknown>): void {
  for (const key of Object.keys(space)) {
    if (/位置|position|坐标|coord/i.test(key)) {
      throw new LivingSpaceError(
        `生活空间出现位置字段「${key}」⇒ 与「位置不追踪」相反（世界系统.md:352／:370）`,
      );
    }
  }
}
