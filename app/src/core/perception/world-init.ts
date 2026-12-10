/**
 * core/perception/world-init.ts —— **两维标签 ＋ 种子 ⇒ 一条世界**（世界函数；纯函数）
 *
 * 依据（逐字）：`世界标签库.md` L264「**四 × 四,全部写出来。**」／L271–L286 十六格；
 * `世界预设库.md` L128「**同一个种子 + 同一对标签,必须得到同一个世界。**」／L138「**种子决定的是"具体值",不是"形状"。**」
 * ／L139「**形状来自两组标签;种子只在这些清单里做选择。**」；`team/spec-world-params.md` §4 两维**必填、无默认、不随机**。
 * 数据：权重与描述取 `app/data/world-library.json`（w1 产，内注逐字来自 `世界标签库.md` L28／L56／L85／L113 的
 * `climate` 七维表与 L271–L286）；下表由 `_tmp/w2/gen.mjs` 机械生成、`_tmp/w2/check.mjs` 逐条对账（同 `combo-table.ts` 做法）。
 * 口径：① 确定性子：不读时钟、不读随机、不读环境 ⇒ 同 `(nature,civ,seed)` 逐字同输出；
 * ② 种子**只改那一句变体修饰**，`nature`／`civ`／`weatherWeights` 不随种子动（L138／L139）；
 * ③ 空种子＝「留空」⇒ `seedSource:'random'`（原样回显 `''`；core **不产生**真随机），非空 ⇒ `'user'`（资产 L3「种子随机或者由用户填」）。
 */
import { WORLD_CIV_TYPES, WORLD_NATURE_TYPES } from '../compile/world.js';
import { createPrngForStep } from '../shared/prng.js';
import { WEATHER_NAMES } from '../shared/weather.js';
import type { WeatherWeight } from '../shared/weather.js';
/** 一条世界的产出（`seed` 原样回显；`weatherWeights` 序＝`WEATHER_NAMES`）。 */
export interface WorldInit {
  readonly nature: string;
  readonly civ: string;
  readonly seed: string;
  readonly seedSource: 'user' | 'random';
  readonly description: string;
  readonly weatherWeights: readonly WeatherWeight[];
}
/** 四类自然的 `climate` 七维权重（`世界标签库.md` L28／L56／L85／L113 逐字；名字序＝L26 表头）。 */
const CLIMATE: Readonly<Record<string, readonly number[]>> = {
  海洋性: [25, 25, 20, 18, 0, 7, 5],
  内陆平原: [45, 25, 12, 3, 5, 2, 8],
  高纬: [20, 20, 10, 5, 35, 3, 7],
  山地: [30, 20, 20, 15, 5, 5, 5],
};
/** 十六格的描述（`世界标签库.md` L271–L286；经 `app/data/world-library.json` 逐字取）。 */
const DESCRIPTIONS: Readonly<Record<string, string>> = {
  '海洋性×孤居': '灯塔：每天看同一片海;门内几乎无事',
  '海洋性×城市': '海边的公寓：外面辽阔,而窗对着别人的窗',
  '海洋性×乡镇': '渔村：海是背景,而人是近的',
  '海洋性×府邸': '临海的庄院：海在很远的地方,是景',
  '内陆平原×孤居': '荒原上的驿站：天地很大,而她只是一个点',
  '内陆平原×城市': '平原城市的公寓：什么都平,连远也一样',
  '内陆平原×乡镇': '平原上的独栋：最常见的日子',
  '内陆平原×府邸': '平原上的庄院：大而平,里面发生的事比外面多',
  '高纬×孤居': '雪原上的观测站：长夜;门外的变化比门内多',
  '高纬×城市': '寒带城市的小公寓：冷把人往屋里赶,而屋外有别人',
  '高纬×乡镇': '北地的村子：雪把路封住,而邻居就在隔壁',
  '高纬×府邸': '北地的旧宅：屋子替她挡住季节',
  '山地×孤居': '山上的哨所：视野最远,而路最少',
  '山地×城市': '山城的高层：山在窗外,人也在窗外',
  '山地×乡镇': '山坳里的房子：山把一切都挡掉一半',
  '山地×府邸': '山里的庄院：山是它的围墙',
};
/**
 * 种子变体修饰（**团队构造**：只是措辞、不含数值；资产未载"变体文案表"，不冒充原文）。一句一档，档数＝表长。
 * 域名 `desc` 亦属团队构造（写法同 `世界预设库.md` L134／L136 的域名）。
 */
const SEED_VARIANTS: readonly string[] = [
  '那天风从背面来',
  '那天很静,静得能听见远处',
  '那天光平,没有影子',
  '那天墙外有别人的动静',
];
/** 缺／非法 ⇒ **真抛点名**（不兜底、不取第一项）。 */
function assertDimension(value: unknown, allowed: readonly string[], name: string, id: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`缺${name}（${id}）：世界两维**必填、无默认**（team/spec-world-params.md §4）`);
  if (!allowed.includes(value)) throw new Error(`非法${name}（${id}）：「${value}」不在库内（只许 ${allowed.join('／')}）`);
  return value;
}
/** 两维 ＋ 种子 ⇒ 一条世界（纯函数：同输入 ⇒ 逐字同输出；种子只定那句变体修饰）。 */
export function worldOf(nature: string, civ: string, seed?: string): WorldInit {
  const n = assertDimension(nature, WORLD_NATURE_TYPES, '自然环境', 'env_nature');
  const c = assertDimension(civ, WORLD_CIV_TYPES, '人文环境', 'env_civ');
  if (typeof seed !== 'string') throw new Error('缺种子（seed）：世界函数要它来定变体修饰（不随机、不兜底）');
  const weights = CLIMATE[n];
  const base = DESCRIPTIONS[`${n}×${c}`];
  if (!weights || base === undefined) throw new Error(`十六格缺格：${n}×${c}（世界标签库.md L264「四 × 四,全部写出来」）`);
  const pick = createPrngForStep(seed, 0, 'desc').nextFloat();
  const variant = SEED_VARIANTS[Math.floor(pick * SEED_VARIANTS.length)];
  const weatherWeights: readonly WeatherWeight[] = WEATHER_NAMES.map((name, index) => ({ name, weight: weights[index] }));
  return { nature: n, civ: c, seed, seedSource: seed === '' ? 'random' : 'user', description: `${base}；${variant}`, weatherWeights };
}
