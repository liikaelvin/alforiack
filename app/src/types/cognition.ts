/**
 * types/cognition.ts —— **认知层**的形状（纯类型；H78，不接链）
 *
 * 出处：`team/spec-cognition.md` §1–§6（两集合＋交集＋权限表＋三层可变性档）。
 * 所有者裁定（本单简报逐字）：「认知层与记忆层是**两个集合、中间有交集**：交集条目（概念点＋细节）
 * **只存一份**，两边引用」；「记忆管生死／认知管选用」。
 *
 * ⚠️ 本文件是**纯类型**：没有 `const`／`function`／`class`，没有可求值语句。
 * ⚠️ 本文件**不接产品链**：`app/src` 内除 `core/cognition/**` 三件外无引用（判据 C5）。
 * ⚠️ 交集条目**结构上就没有内容字段**（`text`／`detail`）——「只存一份」不靠纪律，靠形状（§2）。
 */

/**
 * **三层可变性档**（`team/spec-cognition.md` §4；可变性名＝所有者说法）。
 *
 * - `'objective'` 客观 **不可变**：一律拒写。依据【文档载】`术语表.md:432`
 *   「初始值｜**由档案给出**(只读)」。
 * - `'belief'` 信念 **慢改**：必须带单调递增的 `basisVersion`（判据为
 *   **【团队构造 · 文档未载】**，理由见 `spec-cognition.md` §4；不是所有者裁定）。
 * - `'stance'` 主观 **一念可改**：无附加条件。依据【文档载】`术语表.md:433`
 *   「之后｜**只有她能改**(她是作者)」。
 */
export type Mutability = 'objective' | 'belief' | 'stance';

/**
 * **认知层独有部分**的一条陈述（规矩／模板／立场）—— 记忆侧**没有**对应实体。
 *
 * 注意：**交集条目不是它**。交集条目走 `CognitionSelection`（只有引用、没有 `text`）。
 */
export interface CognitionStatement {
  /** 稳定 id（**不得**与任何 `CognitionSelection.id` 相同，见 §3 拒绝码）。 */
  readonly id: string;
  /** 陈述原文（仅独有条目有；交集条目的字一律从记忆侧读穿）。 */
  readonly text: string;
  /** 可变性档；写入门槛由它决定（§4）。 */
  readonly mutability: Mutability;
  /** 支撑点：本陈述所依据的记忆 id 列表（**引用**，不是副本）。 */
  readonly basis: readonly string[];
  /**
   * `belief` 档的**慢改证据**：本条依据的是该支撑的「第几版」。
   * 写入必须严格大于已有值（缺失／不递增 ⇒ 拒，`COG-REFUSE-BELIEF-SLOW-CHANGE`）。
   * 【团队构造 · 文档未载】—— 文档只给"初始只读／之后她能改"（`术语表.md:432`／`:433`）。
   */
  readonly basisVersion?: number;
}

/**
 * **交集条目**（`M ∩ C`）在认知侧的**全部**形态：只有引用，**没有内容**。
 *
 * ★ 「只存一份」的结构保证：本接口**不含** `text`／`detail`／`content` 任何内容字段，
 *   内容一律经 `MemoryReadView.get(memoryId)` 现取（判据 C2：认知侧序列化文本不含记忆原文）。
 * ★ 认知侧**没有**写它的路径：`writeCognitionUnique` 见到本类 id ⇒ 抛
 *   `COG-REFUSE-INTERSECTION-WRITE` 并点名（§3）。
 */
export interface CognitionSelection {
  /** 交集条目在认知侧的 id。 */
  readonly id: string;
  /** 指向记忆实体的 id（唯一的内容来源）。 */
  readonly memoryId: string;
  /** 交集里的两种角色：概念点／细节（第三形态【未载】，见 spec §7）。 */
  readonly role: 'concept' | 'detail';
}

/**
 * **当前引用**＝"选用"的落点：槽位（话题／用途）→ `CognitionSelection.id`。
 *
 * 切当前＝改这张表，**不动**记忆实体（判据 C1：切前切后记忆侧指纹逐字相同）。
 * 同形先例：`core/memory/creed-conflict.ts:18-22` 的 `active`／`standby` 取代式选择。
 */
export interface CognitionCurrent {
  readonly current: Readonly<Record<string, string>>;
}

/**
 * **记忆侧只读视图**（权限的签名级事实）：只有 `get`／`ids`，**没有** store／update／delete。
 *
 * ⇒「记忆管生死」在类型层面就成立：认知侧**拿不到**写记忆的入口（§3）。
 */
export interface MemoryReadView {
  /** 按 id 取记忆实体；不存在 ⇒ `null`（不兜底、不造空条目）。 */
  get(memoryId: string): { readonly id: string; readonly text: string } | null;
  /** 现有记忆 id（只读）。 */
  ids(): readonly string[];
}

/* ═══════════════════════════════════════════════════════════════════════════════════════════
 * 〔H107·c4〕**认知层四层结构**（旁挂维度；上面的三档可变性一字未改）
 *
 * 出处：`team/spec-cognition-todo.md:46-55`（所有者原话 ＋ 四层表）。
 * 层名逐字取该表 L50–55：客观自我认同／主观身份认同／主意识主动缓存／心云提供的抽象层。
 *
 * ★ 四层**不加在 `CognitionStatement` 上**：`spec-cognition-todo.md:8-9` 明写「认知层不分类」
 *   「条目之间的差别只有两样：来源 与 读写权限」⇒ 四层靠**来源／读写权限**区分，靠**各自的落点**
 *   区分，不靠给条目加分类字段（也不动 `spec-cognition.md` §6 的冻结字段集）。
 * ★ 本文件仍是**纯类型**：无 `const`／`function`／`class`。
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */

/** 四层的稳定键（层名是中文，键供代码分流；不替代中文名）。 */
export type CognitionLayerKey =
  | 'objective-self'
  | 'subjective-identity'
  | 'main-conscious-cache'
  | 'xinyun-abstract';

/** 第 1 层 **客观自我认同** 的一条：源自档案，**只读**（写 ⇒ 拒，`COG-REFUSE-OBJECTIVE-WRITE`）。 */
export interface ObjectiveIdentityEntry {
  /** 稳定 id（档案侧的标识；拒绝时点名它）。 */
  readonly id: string;
  /** 原文（**原文照搬**，不摘要、不改写）。 */
  readonly text: string;
}

/**
 * 第 2 层 **主观身份认同** 改写时的**交接件**：旧版原文原样交回调用方。
 *
 * ★ 认知层**不写记忆**（`spec-cognition.md:44`「签名级只读」）⇒「旧版成为一条记忆」这一步
 *   由**调用方**拿本件去写（写不写、写进哪张库，归调用方／产品入口）。
 */
export interface SupersededIdentity {
  /** 被改写条目的 id。 */
  readonly id: string;
  /** 改前原文（**逐字**，与改前条目 `text` 相同）。 */
  readonly text: string;
  /** 改写发生的绝对时刻（**由调用方给**；本层不取时钟、不设默认值）。 */
  readonly at: number;
}

/** 第 3 层 **主意识主动缓存** 的一条（工作台；模型调工具主动要记住的东西）。 */
export interface MainCacheEntry {
  /** 稳定 id（同一 id 再写＝覆盖）。 */
  readonly id: string;
  /** 原文（原文照搬）。 */
  readonly text: string;
  /** 写入的绝对时刻（**由调用方给**；本层不取时钟、不设默认值）。 */
  readonly at: number;
}

/** 第 3 层的内存态（本单无持久化；同 `core/cognition/index.ts:42-43` 的口径）。 */
export interface MainCacheState {
  /** 缓存条目（保写入顺序）。 */
  readonly entries: readonly MainCacheEntry[];
}

/**
 * 第 3 层写入的**调用方凭据**：写「主意识主动缓存」必须先证明「是主意识在写」。
 *
 * ★ 本接口**不自带**任何默认名单：`authorizedCallers` 由装配层登记后传进来；
 *   空名单 ⇒ 一律拒（fail-closed），不拿「没登记」当「全部允许」。
 */
export interface MainCacheGrant {
  /** 本次调用的调用方标识（非空串）。 */
  readonly caller: string;
  /** 装配层登记的授权名单（本层不发明、不预置、不兜底）。 */
  readonly authorizedCallers: readonly string[];
}

/** 第 4 层 **心云提供的抽象层** 的一条抽象（概念级）。 */
export interface XinyunAbstract {
  /** 稳定 id。 */
  readonly id: string;
  /** 抽象原文。 */
  readonly text: string;
}

/**
 * 第 4 层读接口的结果：**空必须带原因**（同 `retrieval-tools.ts:28` 的「空永远带原因」口径）。
 *
 * ★ `available === false` ⇒ `items` 必为空数组、`reason` 必为非空串（不编条目、不写占位条目）。
 */
export interface XinyunAbstractReading {
  /** 当前心云抽象源是否可用（产品侧今天恒 `false`：心云不产抽象）。 */
  readonly available: boolean;
  /** 抽象条目（不可用时为空数组）。 */
  readonly items: readonly XinyunAbstract[];
  /** 原因（不可用时点名「心云当前不产抽象」；可用时说明条目来自注入源）。 */
  readonly reason: string;
}
