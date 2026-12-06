/**
 * core/world/context-brief.ts —— **世界状态 → 世界事实一行**（管道 12 的世界侧出口）
 *
 * ## 〔R77〕这一行已经换过了（`team/DECISIONS-xinyun.md` §41）
 * 改前：`世界(环境,不是她的状态):｜自然＝山地｜人文＝孤居｜它像＝…｜她的日子＝…｜天气＝…｜时段＝…`
 * —— 那一串把「她住在什么地方」写进了提示词（山地·孤居）。§41 裁定**取消自然／人文**：
 * 「世界简化到：存在性剥离。我们不虚构身体，不创造存在。」
 *
 * 改后：本件只落**世界事实**（天气／时段），**不再写自然／人文／它像／她的日子**，也**不写任何地名**
 * （位置属感知层那一行，见 `core/perception/world-line.ts`：同步＝是才报城市名；不同步则不报）。
 *
 * 数据键位（`nature`／`civ`／`like`／`dayNature`）**不删**（`app/data/parameters.json` 里
 * `env_nature`／`env_civ` 已标 `status:'废止'`），但**不再进 `section`**——即不再进提示词。
 *
 * ## 其余口径（不变）
 * - 天气：`w₀`＝`PRNG(种子, 0, "wx")` 在 `climate` 权重下抽（`世界预设库.md` L132／L134）；
 *   给了 `weatherOverride`（现实天气／马尔可夫链那一格）⇒ **用它**，不再抽。
 * - 时段：`世界系统.md` L526–L533 八段，由 `./daypart.ts:daypartOf` 现算（**永远＝现实时段**）。
 * - 权重**必须由调用方给**（`climate` 七维数值未载 ⇒ 本件不设默认权重）。
 * - 库外标签照旧**真抛**（`comboOf`／`assertWeatherVocabulary`），不兜底。
 */
import { comboOf } from './combo-table.js';
import { daypartOf } from './daypart.js';
import { initialWeather } from './weather.js';
import type { WeatherWeight } from './weather.js';

/** 世界状态的一次取样输入（两维＋种子＋事件真实时刻＋权重；权重由调用方给）。 */
export interface WorldBriefInput {
  /**
   * 自然维标签（`compile/world.ts` 的 `WORLD_NATURE_TYPES` 之一，逐字）。
   * 〔R77〕**已废止**：仍接受（数据键位不删）但**不进 `section`**；不给也行。
   */
  readonly nature?: string;
  /** 人文维标签（同上；〔R77〕已废止、不进 `section`）。 */
  readonly civ?: string;
  /** 种子（`w₀` 的 PRNG 起手值）。 */
  readonly seed: string;
  /** 事件真实时刻（Unix epoch 秒；时段由它定，不由调用次序定）。 */
  readonly atEpochSeconds: number;
  /** 天气权重（`climate` 七维；**数值未载 ⇒ 由调用方给**）。 */
  readonly weatherWeights: readonly WeatherWeight[];
  /** 〔R77〕天气的外部给定值（现实天气／马尔可夫链那一格）。给了 ⇒ 不再按种子抽 `w₀`。 */
  readonly weatherOverride?: string;
}

/** 世界状态：**对外只有两样事实**（天气／时段）＋两维的**留档字段**（已废止、不进 `section`）。 */
export interface WorldBrief {
  /** 〔已废止〕自然维（留档；判据可核「它没进 section」）。 */
  readonly nature: string;
  /** 〔已废止〕人文维（留档）。 */
  readonly civ: string;
  /** 〔已废止〕组合格「它像哪」（留档；不进 `section`）。 */
  readonly like: string;
  /** 〔已废止〕组合格「她的日子是什么性质」（留档；不进 `section`）。 */
  readonly dayNature: string;
  /** 当前天气（七名之一）。 */
  readonly weather: string;
  /** 当前时段（昼夜八段之一；**永远＝现实时段**）。 */
  readonly daypart: string;
  /** **一行世界事实**（进注入的 `world` 断面；〔R77〕只有天气与时段，无自然／人文、无地名）。 */
  readonly section: string;
}

/** 两维＋种子 ⇒ 世界状态 ＋ 一行世界事实（纯函数：同输入 ⇒ 逐字同产出）。 */
export function worldBriefOf(input: WorldBriefInput): WorldBrief {
  const nature = typeof input.nature === 'string' ? input.nature : '';
  const civ = typeof input.civ === 'string' ? input.civ : '';
  // 两维仍按库校验（库外标签照旧真抛），但结果只作**留档**，不拼进 `section`。
  const cell = nature === '' || civ === '' ? null : comboOf(nature, civ);
  const weather = input.weatherOverride ?? initialWeather(input.seed, input.weatherWeights);
  const daypart = daypartOf(input.atEpochSeconds);
  return {
    nature: cell === null ? nature : cell.nature,
    civ: cell === null ? civ : cell.civ,
    like: cell === null ? '' : cell.like,
    dayNature: cell === null ? '' : cell.dayNature,
    weather,
    daypart,
    section: `天气＝${weather}｜时段＝${daypart}`,
  };
}
