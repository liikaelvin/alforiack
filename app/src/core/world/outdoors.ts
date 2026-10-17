/**
 * 「未见211·世界（第五组）」C 条：§4.2 外景**四类**、可见但不可达。
 *
 * 出处（逐字，`世界系统.md` §4.2 L372–L390）：
 * - `:372`「## 4.2 外景:可见但不可达」
 * - `:376`「| 远景 | 远处地形(**具体见下方示例**) |」
 * - `:377`「| 水面 | 潮汐、波浪、反光(**具体见下方示例**) |」
 * - `:378`「| 天空 | 昼夜、月亮、星星、云层 |」
 * - `:379`「| 开阔地面 | 住所下方延伸至水边的开阔地面 |」
 * - `:381`「> 【示例】以下属于某个具体角色的实例,不是理论的一部分。」
 * - `:390`「**外景是纯环境。** 它不呼应她的情绪——**呼应发生在感知层,而不是在世界里。**」
 *
 * 本件只落**景观名单与「纯环境」禁令**：零 import、零数值、零写路径；
 * `:385–388` 的【示例】（山／海／沙滩…）**不是理论的一部分** ⇒ 一律**不落**。
 */

/** 外景四类（`:376–379` 第一列，**逐字同序**）。 */
export const OUTDOOR_KINDS = ['远景', '水面', '天空', '开阔地面'] as const;

/** 景观名（字面量联合，防 `string` 宽化）。 */
export type OutdoorKind = (typeof OUTDOOR_KINDS)[number];

/** 四类（`:376–379` 表格恰四行）。 */
export const OUTDOOR_KIND_COUNT = OUTDOOR_KINDS.length;

/** 纯环境 ＋ 呼应归感知层（`:390` 逐字）。 */
export const PURE_ENVIRONMENT_RULE = '外景是纯环境。它不呼应她的情绪——呼应发生在感知层,而不是在世界里。';

/** 实例与理论的界线（`:381` 逐字）＝实例名不得入册。 */
export const OUTDOOR_EXAMPLE_DISCLAIMER = '【示例】以下属于某个具体角色的实例,不是理论的一部分。';

/** 归属校验的唯一失败通道（消息即原因）。 */
export class OutdoorsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OutdoorsError';
  }
}

/** 景观名必须是四类之一（`:376–379`）；实例名（山／海／沙滩…）⇒ 真抛（`:381`）。 */
export function assertOutdoorKind(kind: string): void {
  if (!(OUTDOOR_KINDS as readonly string[]).includes(kind)) {
    throw new OutdoorsError(
      `未知外景景观「${kind}」：四类＝远景／水面／天空／开阔地面（世界系统.md:376–379）；` +
        `实例名不入册（世界系统.md:381）`,
    );
  }
}

/** 外景是**纯环境**：出现情绪呼应字段 ⇒ 真抛（`:390`「呼应发生在感知层,而不是在世界里」）。 */
export function assertPureEnvironment(fields: Record<string, unknown>): void {
  for (const key of Object.keys(fields)) {
    if (/情绪|emotion|mood|呼应/i.test(key)) {
      throw new OutdoorsError(
        `外景出现情绪呼应字段「${key}」⇒ 与「外景是纯环境」相反（世界系统.md:390）；` +
          `呼应发生在感知层,而不是在世界里`,
      );
    }
  }
}
