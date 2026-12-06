/**
 * core/perception/world-shape.ts —— **两维标签 ⇒ 世界的形状（表）**（纯函数·零数值自定）
 *
 * 依据（逐字）：所有者 2026-10-18「**表不是倒退。表是用来初始化世界，给世界定一个形状**」；
 * `世界标签库.md` L264「**四 × 四,全部写出来。**」／L269–L286 十六格／L13「集合不许增删」；
 * `世界系统.md` §1.1「世界系统与角色应该完全分开」⇒ 本件**零角色字段、零角色 import**；
 * `世界预设库.md` L75 水面「无」⇒「**潮汐那一条将从感知层抓取面上消失**」。
 * 数据来源：`description`／`weatherWeights` 逐字取自 `app/data/world-library.json` 16 条；
 * `events_nature`／`events_civ`／`water` 逐字取自 `世界标签库.md` §1.1–§1.4／§2.1–§2.4（世界侧，与角色无关）；逐条对账见 `_tmp/w1/check-shape.mjs`。
 */
import { WEATHER_NAMES } from '../shared/weather.js';
import type { WeatherWeight } from '../shared/weather.js';

/** 水面「有／无」（`世界标签库.md` L32／L60／L89／L117 四种原样）。 */
export type WaterPresence = '有' | '无';

/** 潮汐规则参数：水面存在与否 ＋ 该自然的原样描述（本件不换算成任何数值）。 */
export interface TideRules { readonly water: WaterPresence; readonly text: string }

/** 一条世界的**形状**（16 条之一；天气权重序＝`WEATHER_NAMES`）。 */
export interface WorldShape {
  readonly id: string;
  readonly nature: string;
  readonly civ: string;
  readonly description: string;
  readonly weatherWeights: readonly WeatherWeight[];
  /** `世界预设库.md` L112「事件池 = events_nature ∪ events_civ」的两面（交 `world-events.ts` 用）。 */
  readonly events_nature: readonly string[];
  readonly events_civ: readonly string[];
  readonly tideRules: TideRules;
}

interface NatureRow {
  readonly name: string;
  readonly weights: readonly number[];
  readonly water: WaterPresence;
  readonly waterText: string;
  readonly events: readonly string[];
  /** 序＝{@link CIVS}（`世界标签库.md` L271–L286 第 1–4／5–8／9–12／13–16 格）。 */
  readonly descriptions: readonly string[];
}

const NATURES: readonly NatureRow[] = [
  { name: '海洋性', weights: [25, 25, 20, 18, 0, 7, 5], water: '有', waterText: '有,而且很大。潮汐;波浪;反光。它的状态随天气变。', events: ['涨潮 / 退潮', '能见度骤降', '风把什么东西吹来', '水面出现生物', '极静'], descriptions: ['灯塔：每天看同一片海;门内几乎无事', '海边的公寓：外面辽阔,而窗对着别人的窗', '渔村：海是背景,而人是近的', '临海的庄院：海在很远的地方,是景'] },
  { name: '内陆平原', weights: [45, 25, 12, 3, 5, 2, 8], water: '无', waterText: '无。', events: ['起风', '霜', '有东西路过', '天色变得很开', '远处有烟'], descriptions: ['荒原上的驿站：天地很大,而她只是一个点', '平原城市的公寓：什么都平,连远也一样', '平原上的独栋：最常见的日子', '平原上的庄院：大而平,里面发生的事比外面多'] },
  { name: '高纬', weights: [20, 20, 10, 5, 35, 3, 7], water: '有', waterText: '有,且长时间是固体的。冰面的反光与水面不同。', events: ['水面结 / 化', '极光', '冰裂', '雪压坏什么', '白夜 / 极夜'], descriptions: ['雪原上的观测站：长夜;门外的变化比门内多', '寒带城市的小公寓：冷把人往屋里赶,而屋外有别人', '北地的村子：雪把路封住,而邻居就在隔壁', '北地的旧宅：屋子替她挡住季节'] },
  { name: '山地', weights: [30, 20, 20, 15, 5, 5, 5], water: '有', waterText: '有,但小;要么是流动的,要么是浅的。', events: ['雾从下面上来', '水声变了', '天光切换很快', '落了什么', '回声'], descriptions: ['山上的哨所：视野最远,而路最少', '山城的高层：山在窗外,人也在窗外', '山坳里的房子：山把一切都挡掉一半', '山里的庄院：山是它的围墙'] },
];

interface CivRow { readonly name: string; readonly events: readonly string[] }

/** 人文四类（序＝库序 `w01`–`w04`…；`civ_share` 不属本件口径，未纳入）。 */
const CIVS: readonly CivRow[] = [
  { name: '孤居', events: ['很长时间没有任何人文类事件', '一件日常用品不能用了', '来过又走了的痕迹', '一件不知谁写的东西'] },
  { name: '城市', events: ['别处的响动', '亮了又灭', '东西坏了', '停了', '送到门口的东西'] },
  { name: '乡镇', events: ['有人从附近经过', '别家在做某件事', '东西坏了', '送到门口的东西', '有东西被留下'] },
  { name: '府邸', events: ['东西坏了', '有东西被搬动过', '某间房里的事', '送到门口的东西', '一处她很久没进去的地方有变化'] },
];

/** 四类自然／四类人文的名字（序＝库序；供调用方列举，不含任何默认值）。 */
export const NATURE_NAMES: readonly string[] = NATURES.map((row) => row.name);
export const CIV_NAMES: readonly string[] = CIVS.map((row) => row.name);

/** 缺／非法 ⇒ **真抛点名**（不兜底、不取第一项）；两维**必填、无默认**。 */
function assertName(value: unknown, allowed: readonly string[], label: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`缺${label}：世界两维**必填、无默认**（世界标签库.md L264「四 × 四,全部写出来」）`);
  }
  if (!allowed.includes(value)) {
    throw new Error(`非法${label}：「${value}」不在库内（只许 ${allowed.join('／')}；世界标签库.md L264）`);
  }
  return value;
}

/** **两维 ⇒ 形状**（纯函数；同一对标签逐字同输出；非法两维真抛）。 */
export function shapeOf(nature: string, civ: string): WorldShape {
  const nName = assertName(nature, NATURE_NAMES, '自然环境');
  const cName = assertName(civ, CIV_NAMES, '人文环境');
  const ni = NATURES.findIndex((row) => row.name === nName);
  const ci = CIVS.findIndex((row) => row.name === cName);
  const n = NATURES[ni];
  const c = CIVS[ci];
  const description = n.descriptions[ci];
  if (n.descriptions.length !== CIVS.length || description === undefined) {
    throw new Error(`十六格缺格：${nName}×${cName}（世界标签库.md L264「四 × 四,全部写出来」）`);
  }
  if (n.weights.length !== WEATHER_NAMES.length) {
    throw new Error(`${nName} 的 weatherWeights 条数不等于 ${String(WEATHER_NAMES.length)}（世界标签库.md L13 集合不许增删）`);
  }
  return {
    id: `w${String(ni * CIVS.length + ci + 1).padStart(2, '0')}`,
    nature: nName,
    civ: cName,
    description,
    weatherWeights: WEATHER_NAMES.map((name, index) => ({ name, weight: n.weights[index] })),
    events_nature: [...n.events],
    events_civ: [...c.events],
    tideRules: { water: n.water, text: n.waterText },
  };
}
