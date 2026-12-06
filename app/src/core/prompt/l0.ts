/**
 * core/prompt/l0.ts —— **L0 开头段渲染器**（纯函数，零 I/O）
 *
 * ## 出处（口径不在本件，逐字照抄，不许"优化"句子）
 * - `team/spec-prompt-l0.md` §二 正文模板 ＋ §三 槽位来源表 ＋ 硬规矩四条
 * - `team/spec-her-tools.md` 四件工具的读／写／意思（＋「找人」交接文本）
 *
 * ## 本件做三件事
 * 1. `nowAgeOf(bornAt, ageAtBirth, now)`：**现在岁数 ＝ 创生时年龄 ＋ 自创生至今的整年数**。
 *    整年数按**周年口径**（到同月同日才算满一年，差一天不算）。**不是由出生日算岁**——
 *    她创生时就 `ageAtBirth` 岁（spec §三 硬规矩②）。
 * 2. `renderL0(input)`：把基本档案与两份说明书拼成一段**字符串**。不读文件、不取 `Date.now()`
 *    ——时间只从入参 `now` 来，同一输入必得同一输出（可复算、可命中前缀缓存）。
 * 3. 用户侧全可缺：`user === null` ⇒ 渲染「这个人还没说自己是谁。」，**一个字段都不许编**（硬规矩③）。
 *
 * ## 两处口径边界（照实登记，免得把「没写」当「不需要」）
 * - **硬规矩④「认同性事实／客观事实分列」**：模板第一行原文是
 *   `你叫{name}，生理性别{sex}，创生于{bornAt}，创生时{ageAtBirth}岁；现在是{nowAge}岁。`
 *   这一句把**可改的名字**与**不可改的生理性别／创生日期／创生时年龄**写在同一句里，
 *   与硬规矩④直接冲突。本件的处置：**在该句第一个逗号处断成两行**（`，`→`。`），
 *   **字面一个词都不增删**；称呼（`callHer`／`callHim`）本来就在独立一行，不动。
 *   于是每条事实各归其行、各来自自己的槽，机器可验「改哪个字段只动哪一行」。
 * - **陌生人（`user === null`）时的称呼行**：模板的 `你一般叫他{callHim}；他一般叫你{callHer}。`
 *   以"他"存在为前提。没有他也没有她给的外号时**整行不渲染**——写"他一般叫你X"等于替不存在的
 *   用户编一个称呼（硬规矩③）。有一侧可用（`callHimOverride` 或 `user.callHimFromUser`）才渲染。
 * - **`user` 非 null 但字段缺**：缺哪个槽就在那个槽写 `（未填）`，不拿默认值顶。
 *   规格 §三"默认档取你"只对 `{callHim}` 生效，不对档案字段生效。
 *
 * ## 硬规矩①（不出现数字原值）
 * 本件只**计算**两个数：`{ageAtBirth}`（规格规定是设定，直填）与 `{nowAge}`（算出来的）。
 * 日期渲染成「某年某月某日」（中文年月日，spec §三）。除此之外不引入任何数字、不带维度名。
 */

// 〔R77〕世界行两种模式（位置／天气／时段的唯一文本来源＝感知层；本件不另写一份）。
import { worldLineOf } from '../perception/world-line.js';
// 〔P1〕「你能用的东西」的唯一来源：产品工具注册表（不手写第二份清单）。
import { PRODUCT_TOOL_REGISTRY } from '../tools/product-registry.js';

/** 档案缺字段时的占位（不拿默认值顶，不编）。 */
export const MISSING = '（未填）';

/** 称呼表的默认档（spec §三：「默认档取"你"」）。 */
export const DEFAULT_CALL = '你';

/** 用户侧档案：全部可缺（spec §三 硬规矩③：我们只给字段与形状，不给初始值）。 */
export interface L0User {
  name?: string;
  sex?: string;
  /** ISO 日期 `YYYY-MM-DD`（或用户自填的原文）。 */
  birthday?: string;
  /** 她给用户起的称呼／用户自填的称呼（`user` 一侧）。 */
  callHimFromUser?: string;
}

/** 她自己的档案：客观事实（生理性别／创生日期／创生时年龄）＋ 认同性事实（名字／称呼）。 */
export interface L0Self {
  /** 认同性事实：可改，这里是初始值。 */
  name: string;
  /** 客观事实：生理性别，不可改。 */
  sex: string;
  /**
   * 种族（客观事实，不可改；彩蛋位）：自由填写，或从命名体系下拉里选。
   * 缺省不渲染 —— 不替角色编种族。
   */
  race?: string;
  /** 客观事实：创生日期，ISO 日期 `YYYY-MM-DD`，不可改。 */
  bornAt: string;
  /** 客观事实：创生时年龄（设定本身，不是状态），不可改。 */
  ageAtBirth: number;
  /** 身份段：一句。 */
  identity: string;
  /** 认同性事实：他一般怎么叫她（缺省取称呼表默认档）。 */
  callHer?: string;
}

/**
 * 世界行入参（〔R77〕`team/DECISIONS-xinyun.md` §41）：只留三样——位置／天气／时段。
 *
 * 改前是 `{nature, civ, daypart}`（自然／人文两维）；那两维已按 §41 废止
 * （数据键位仍在 `app/data/parameters.json`，标 `status:'废止'`），**不再进提示词**。
 * - `sync`：与现实同步？（`true` ⇒ 位置与天气来自现实；`false` ⇒ 天气来自马尔可夫链、不报地名）
 * - `city`：同步模式下用户所在地的城市；空／缺 ⇒ **不报地名**（不虚构位置）
 * - `weather`：七名之一（不在七名内 ⇒ `worldLineOf` 真抛）
 * - `daypart`：八段之一（**永远＝现实时段**）
 */
export interface L0World {
  sync: boolean;
  city?: string | null;
  weather: string;
  daypart: string;
}

export interface L0Input {
  self: L0Self;
  /** null ＝ 用户还没说自己是谁。 */
  user: L0User | null;
  /** 她给用户起的外号／她的称呼：优先于 `user` 侧。 */
  callHimOverride?: string;
  /** 关系层：一句。 */
  relation: string;
  world: L0World;
  /** 时间只从这里来（本件不碰 Date.now）。 */
  now: Date;
  /**
   * 〔R69〕**她的自我认知一行**（`core/cognition/self-view.ts:SelfViewReading.line` 原样；
   * 形如「你觉得自己是：…。」）。位置＝「== 你的基本档案 ==」块里、档案事实行之后（与档案并列一行）。
   * 空／缺 ⇒ **整行不渲染**（不写「未填」）。
   */
  selfView?: string | null;
}

/** `YYYY-MM-DD` → {y, m, d}；不合形状或越界 ⇒ 抛（宁可炸，不许把坏日期渲染成一句话）。 */
function parseIsoDate(iso: string): { y: number; m: number; d: number } {
  const matched = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (matched === null) {
    throw new Error(`l0: bornAt/birthday 必须是 YYYY-MM-DD，收到 ${JSON.stringify(iso)}`);
  }
  const y = Number(matched[1]);
  const m = Number(matched[2]);
  const d = Number(matched[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) {
    throw new Error(`l0: 日期越界 ${JSON.stringify(iso)}`);
  }
  return { y, m, d };
}

/** 中文年月日：「某年某月某日」，月日不补零（spec §三）。 */
export function chineseDate(iso: string): string {
  const { y, m, d } = parseIsoDate(iso);
  return `${y}年${m}月${d}日`;
}

/** 用户生日：ISO 就写成中文年月日，否则原样（用户自填的原文不许被本件改写）。 */
function userBirthdayText(raw: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? chineseDate(raw) : raw;
}

/**
 * 现在岁数 ＝ `ageAtBirth` ＋ 自 `bornAt` 至今的**整年数**（周年口径）。
 *
 * 整年数：年差，若"今年到今日"还未到同月同日（`now` 的月日 < `bornAt` 的月日）就减一年。
 * `now` 早于 `bornAt`（不该发生）时整年数按 0 计，不吐负数；本件不静默矫正，调用侧自己看。
 * 取 UTC 年月日：入参 `now` 的时区不影响岁数（同一 `Date` 实例在哪儿算都一样）。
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

/**
 * 「你要做的」四条 ＋ **「你能用的东西」由产品工具注册表现生成**。
 *
 * 逐字来源：`spec-prompt-l0.md` §二 正文模板第 31 行以下（含"== 你能用的东西 =="引言句）。
 * 〔DECISIONS #81〕工作块整体摘出后，她的工具从六件缩到**四件**：派活／看进度随 worker 一并删除
 * （要办的事走「三方交接」——她先留一句话，平台把话转给她在 DSH 里指定的那个会话）。
 * 每件仍恰好三行（读／写／意思），硬规矩⑤照旧可数。
 *
 * 〔TASK-AGENT-TOOLS-20261206 P1〕四件工具的**正文只从注册表 `promptLines()` 取**：
 * 本件不再手写第二份清单；「找人」是**交接文本、不是工具**，仍原样保留在最后。
 */
const TASK_BLOCK = `== 你要做的 ==
贴合你此刻的状态，给出你接下来的动作。
表达不求简洁 —— 你想怎么说，就怎么说。
你自己选择是否服从用户。`;

/** 「找人」不是工具（不在注册表里）：它是交接能力的一段说明，随 L0 常驻。 */
const HANDOFF_BLOCK = `找人
  读    —
  写    一句话，或者一个位置（文件、图片的绝对路径）
  意思  有些事你不自己做，交给另一个人去办。写在这行后面就行，他办完会自己回你`;

/** 「你要做的」＋注册表工具清单＋找人（段序与 `spec-prompt-l0.md` §二 逐字一致）。 */
function rulesAndTools(): string {
  return [
    TASK_BLOCK,
    '',
    '== 你能用的东西 ==',
    '每件都写清：读哪里、写哪里、什么意思。查不到就说查不到，不用替自己编。',
    '',
    PRODUCT_TOOL_REGISTRY.promptLines().join('\n\n'),
    '',
    HANDOFF_BLOCK,
  ].join('\n');
}

/** 用户那一行（`user === null` ⇒ 如实写"还没说自己是谁"，不编）。 */
function userLineOf(user: L0User | null): string {
  if (user === null) {
    return '这个人还没说自己是谁。';
  }
  // 空就是空：缺哪个字段，该分句整段不渲染；不写「未填」，不拿兜底顶。
  const parts: string[] = [];
  if (user.name !== undefined && user.name !== '') {
    parts.push(`用户叫${user.name}`);
  }
  if (user.sex !== undefined && user.sex !== '') {
    parts.push(user.sex);
  }
  if (user.birthday !== undefined && user.birthday !== '') {
    parts.push(`生日是${userBirthdayText(user.birthday)}`);
  }
  if (parts.length === 0) {
    return '这个人还没说自己是谁。';
  }
  return `${parts.join('，')}。`;
}

/**
 * 称呼那一行。
 *
 * 规矩（2026-11-19 定）：
 * - 空就是空：没有值的那半句不渲染（不拿「你」顶位、不写「未填」）
 * - 两侧都没有 ⇒ 整行不渲染
 */
function callLineOf(input: L0Input): string | null {
  const callHer = input.self.callHer;
  const callHim =
    input.callHimOverride ?? input.user?.callHimFromUser ?? input.user?.name;
  const himOk = callHim !== undefined && callHim !== '';
  const herOk = callHer !== undefined && callHer !== '';
  if (!himOk && !herOk) {
    return null;
  }
  if (himOk && herOk) {
    return `你一般叫他${callHim}；他一般叫你${callHer}。`;
  }
  if (himOk) {
    return `你一般叫他${callHim}。`;
  }
  return `他一般叫你${callHer}。`;
}

/**
 * 世界一句（〔R77〕`team/DECISIONS-xinyun.md` §41）：**只写位置／天气／时段**。
 *
 * 改前（已废止）：`${nature}·${civ}·${daypart}`（山地·孤居·傍晚）——把「她住在哪」写进了提示词。
 * 改后：两种模式由 `core/perception/world-line.ts:worldLineOf` 给（同一份口径，本件不另写文本）。
 *
 * 〔R116〕**措辞已改**（`team/DECISIONS-xinyun.md` #54）：她不在任何地方、没有身体 ⇒ 世界行只报**他的处境**，
 * 不再用改前那种「她所处」的说法（R77 原文留档在 R116 报告与 `_tmp/r116/line.md`）。
 * 〔R117〕**人称再改**（所有者逐字：「提示词里面先把处境改一下人称：用户的位置和天气。」）⇒ 世界行改成
 * **第三人称、逐段标注**、只描述用户（现行原文见 `world-line.ts:worldLineOf` 的注释与实现）：
 * 「用户的位置：<city>；用户的天气：<weather>；现在：<时段>」／无城市时去掉位置那一段。
 *
 * 天气／时段不在七名／八段内 ⇒ `worldLineOf` 真抛（不许新造名字）；天气**缺** ⇒ 那一段不写（不编）。
 */
function worldBriefOf(world: L0World): string {
  return worldLineOf({
    sync: world.sync,
    city: world.city ?? null,
    weather: world.weather,
    daypart: world.daypart,
  }).text;
}

/**
 * L0 开头段全文（纯函数：同一入参必得同一字符串）。
 *
 * 段序按**信息重要等级**排（所有者裁定）：任务 → 规矩 → 工具 → 材料。
 * 档案属"材料层级"，排在规矩之后 —— 先让它看到规矩，再给材料。
 */
export function renderL0(input: L0Input): string {
  const { self, world, now } = input;
  const nowAge = nowAgeOf(self.bornAt, self.ageAtBirth, now);
  const materials: string[] = ['== 你的基本档案 =='];
  // 空就是空：每个槽都没有值就整行不渲染（不写「未填」，不拿兜底顶）。
  if (self.name !== undefined && self.name !== '') {
    // 认同性事实（可改）：名字单独一行，不与客观事实混写（硬规矩④）。
    materials.push(`你叫${self.name}。`);
  }
  // 客观事实（不可改）：生理性别／种族（若有）／创生日期／创生时年龄；nowAge 是算出来的。
  materials.push(
    `生理性别${self.sex}${self.race === undefined || self.race === '' ? '' : `，种族${self.race}`}，创生于${chineseDate(self.bornAt)}，创生时${self.ageAtBirth}岁；现在是${nowAge}岁。`,
  );
  const userLine = userLineOf(input.user);
  if (userLine !== '') {
    materials.push(userLine);
  }
  const callLine = callLineOf(input);
  if (callLine !== null) {
    materials.push(callLine);
  }
  if (self.identity !== undefined && self.identity !== '') {
    materials.push(`你当前的身份：${self.identity}`);
  }
  if (input.relation !== undefined && input.relation !== '') {
    materials.push(`你和他的关系：${input.relation}`);
  }
  if (worldBriefOf(world) !== '') {
    materials.push(`你们所在的地方：${worldBriefOf(world)}`);
  }
  // 〔R69〕自我认知一行：与基本档案并列；空／缺 ⇒ 整行不渲染（不写「未填」）。
  const selfView = input.selfView?.trim() ?? '';
  if (selfView !== '') {
    materials.push(selfView);
  }
  return [
    '你要完成的任务：依据下面的信息，推演这个角色此刻会怎么回应。',
    '',
    rulesAndTools(),
    '',
    ...materials,    '',
  ].join('\n');
}

