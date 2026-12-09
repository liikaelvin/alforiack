/**
 * core/cognition-store.ts —— **认知层**（语言经验：一个表述 → 它该怎么被认）
 *
 * 口径：`team/spec-cognition-layer.md`（v1，所有者裁定）。本件只做三件事：
 * - `normalize`：**归一化**（去标点／去空白 ＋ 繁简统一，最小映射表，**不引第三方库**）；
 * - `lookup`：**三级检索**（① 归一化精确 → ② 通配／前缀 → ③ 未命中），返回命中条目与命中方式；
 * - `patch`：**覆盖式** upsert（同 `id` 的旧条目被**替换**：层内不留旧版本、不追加、不并存）。
 *
 * 纪律（本件为**纯函数**，一行 I/O 都没有）：
 * - 不读盘、不写盘、不看时钟、不取随机数 ⇒ 同一入参逐位同一出参；
 * - 不接模型、不算情绪：条目里的 `effect` 是**写好的**（模型写，本件只读）；
 * - 层内不写「这句话的意思是……」，`read` 只写「他这么说时是什么意思（该怎么接）」（spec §二）。
 * - **审计不留在层内**（spec §四）：历史版本由外部轨迹记录，`patch` 之后旧条目直接不可见。
 *
 * 与 `core/cognition/**`（H78 四层结构／H94 材料）**不是同一个东西**：那套是「认知陈述／交集引用／槽位」，
 * 本件是「表述 → 读法」的语言经验表。名字相近，语义无关，互不 import。
 */

/** 条目类型（spec §五的清单，逐字）。**私人约定**只对该关系成立，`lookup` 需要 `audience` 才会给。 */
export const COGNITION_KINDS = [
  '典故/文学', '热梗', '口语省略/倒装', '方言/俚语', '谐音/错字', '拟声/语气词', '行业/专业词', '私人约定',
] as const;
export type CognitionKind = (typeof COGNITION_KINDS)[number];

/** 触发强度（spec §六）：强＝直接认定；弱＝只提高警觉（记 `cognitionWeakHint`，**不产生推动**）。 */
export const TRIGGER_STRENGTHS = ['strong', 'weak'] as const;
export type TriggerStrength = (typeof TRIGGER_STRENGTHS)[number];

/** `effect.emotion` 允许的键（＝`app/data/act-weights.json:acts[*]` 的键集合，本件不自立第二套口径）。 */
export const EMOTION_PUSH_DIMS = [
  'd_joy', 'd_sadness', 'd_acceptance', 'd_disgust', 'd_fear', 'd_anger', 'd_relief', 'surprise',
] as const;

/** 一个触发形式（`form` 可含通配：`{美|好}` 二选一、尾部 `*` 前缀通配）。 */
export interface CognitionTrigger {
  readonly form: string;
  readonly strength: TriggerStrength;
}

/** 进行为矩阵（`emotion`，直接给推动量）／只影响表达风格（`style`）／两者都有（spec §三）。 */
export interface CognitionEffect {
  readonly emotion?: Readonly<Record<string, number>>;
  readonly style?: string;
}

/** 一条认知（spec §三的形状，逐字段）。`privateWith` 只给 `kind='私人约定'` 用（spec §六⑤）。 */
export interface CognitionEntry {
  readonly id: string;
  readonly kind: CognitionKind;
  /** 一句人话：**他这么说时是什么意思**（不许写语义解释，spec §二）。 */
  readonly read: string;
  readonly tags: readonly string[];
  readonly triggers: readonly CognitionTrigger[];
  readonly effect: CognitionEffect;
  readonly source: 'model' | 'owner' | 'corpus';
  /** 覆盖写入的时间（epoch 秒）。 */
  readonly writtenAt: number;
  /** **私人约定**的归属：只对这个人成立（`kind` 非私人约定时不许给）。 */
  readonly privateWith?: string;
}

/** 认知层**状态**：只有当前认知（没有历史版本）。纯值，可由调用方自由持有／深拷贝。 */
export interface CognitionState {
  readonly entries: readonly CognitionEntry[];
}

/** 命中方式（三级检索里前两级的落点；第三级是 `miss`）。 */
export type CognitionHitBy = 'exact' | 'wildcard' | 'prefix';

/** 命中：整条条目原样 ＋ 命中的那个触发形式（`form`／`strength`）＋ 命中方式。 */
export interface CognitionHit {
  readonly status: 'hit';
  readonly entry: CognitionEntry;
  readonly form: string;
  readonly strength: TriggerStrength;
  readonly hitBy: CognitionHitBy;
}

/** 未命中：`reason` 说明为什么（空句／没有触发形式中／私人约定被关系挡掉）。 */
export interface CognitionMiss {
  readonly status: 'miss';
  readonly reason: string;
  /** 因 `kind='私人约定'` 且关系不符而被挡掉的条目 id（**不静默**：读数能看到它存在但不是给他的）。 */
  readonly privateSkipped: readonly string[];
}

export type CognitionLookupResult = CognitionHit | CognitionMiss;

/* ─────────────────────────── 归一化 ─────────────────────────── */

/**
 * 繁简统一的最小映射表（**只用这一张表，不引第三方库**）。
 * 收录的都是常见繁／异体字；不在表里的字原样保留（漏映射如实登记在报告里，不假装全表）。
 */
const TRAD_TO_SIMP: Readonly<Record<string, string>> = Object.freeze({
  說: '说', 話: '话', 麼: '么', 這: '这', 們: '们', 個: '个', 嗎: '吗', 沒: '没',
  為: '为', 會: '会', 對: '对', 時: '时', 認: '认', 覺: '觉', 裡: '里', 裏: '里',
  東: '东', 愛: '爱', 記: '记', 錯: '错', 點: '点', 見: '见', 過: '过', 還: '还',
  眞: '真', 與: '与', 妳: '你', 聽: '听', 開: '开', 關: '关', 誰: '谁', 應: '应',
});

/** 通配语法里要**保留**的字符（归一化时不当作标点删掉）。 */
const PATTERN_CHARS = new Set(['{', '}', '|', '*']);

const isKept = (ch: string): boolean => /[\p{L}\p{N}]/u.test(ch);

/**
 * **归一化**（spec §六①）：小写化（拉丁）→ NFKC → 繁简统一 → **去标点与空白**。
 *
 * `keepPattern` 时保留 `{ } | *`（用于**触发形式**：通配语法不能被当标点删掉）；
 * 句子侧一律 `keepPattern=false`（句子里的花括号就是标点，删掉）。
 */
export function normalize(text: string, keepPattern = false): string {
  if (typeof text !== 'string') throw new Error(`认知层归一化：入参不是字符串（${typeof text}）`);
  let out = '';
  for (const ch of text.normalize('NFKC').toLowerCase()) {
    if (keepPattern && PATTERN_CHARS.has(ch)) { out += ch; continue; }
    if (!isKept(ch)) continue;
    out += TRAD_TO_SIMP[ch] ?? ch;
  }
  return out;
}

/* ─────────────────────────── 检索 ─────────────────────────── */

/** 句子归一化后的「段」：连续字母／数字／CJK 的一整段（归一化已去空白，故整句通常就是一段）。 */
function runsOf(normalized: string): readonly string[] {
  return normalized === '' ? [] : [normalized];
}

/** 一条触发形式是不是**通配式**（`{a|b}` 二选一或尾部 `*`）。 */
function isPattern(form: string): boolean {
  return form.includes('{') || form.includes('*');
}

/** `{美|好}` 的展开（支持多个组，逐个展开；不做嵌套语法之外的花样）。 */
function expandWildcard(form: string): readonly string[] {
  const open = form.indexOf('{');
  if (open === -1) return [form];
  const close = form.indexOf('}', open + 1);
  if (close === -1) throw new Error(`认知层触发形式「${form}」的通配花括号没有闭合（写在 patch 里的数据坏了）`);
  const head = form.slice(0, open);
  const body = form.slice(open + 1, close);
  const tail = form.slice(close + 1);
  const out: string[] = [];
  for (const alt of body.split('|')) for (const rest of expandWildcard(tail)) out.push(`${head}${alt}${rest}`);
  return out;
}

/**
 * 一条触发形式在**一个已归一化的句子**上的落点：`null`＝不中，否则给命中方式。
 *
 * - 通配式（含 `{a|b}` 或尾部 `*`）⇒ 展开成若干**字面前缀**，逐条按「段首对齐」判（`prefix`）；
 *   展开失败但字面出现在句中 ⇒ `wildcard`（通配能落在句中，不只是段首）。
 * - 单纯字面 ⇒ 段首对齐（`prefix`：该形式是句里某个更长表达的开头一段）或句中包含（同为 `prefix`，
 *   归一化后没有分隔符，「段中」与「段首」区分不出意义，本件按同一方式记，不编两套）。
 */
function hitByOf(form: string, sentence: string): CognitionHitBy | null {
  const runs = runsOf(sentence);
  const alts = isPattern(form) ? expandWildcard(form) : [form];
  let wildcardHit = false;
  for (const alt of alts) {
    const body = alt.endsWith('*') ? alt.slice(0, -1) : alt;
    if (body === '') continue;
    if (runs.some((run) => run.startsWith(body))) return 'prefix';
    if (sentence.includes(body)) {
      // 通配式落在句中 ⇒ 记 `wildcard`（不是纯字面前缀）；单纯字面落在句中 ⇒ 记 `prefix`。
      if (isPattern(form)) wildcardHit = true;
      else return 'prefix';
    }
  }
  return wildcardHit ? 'wildcard' : null;
}

/** 检索用的候选（一行一条触发形式；排序用）。 */
interface Candidate {
  readonly entry: CognitionEntry;
  readonly trigger: CognitionTrigger;
  readonly form: string;
  readonly hitBy: CognitionHitBy;
}

/** 同一档内：强 > 弱，形式长 > 短，最后按条目在层里的顺序（**输出稳定**，不靠 Map 顺序）。 */
function better(a: Candidate, b: Candidate | undefined): boolean {
  if (b === undefined) return true;
  const sa = a.trigger.strength === 'strong' ? 0 : 1;
  const sb = b.trigger.strength === 'strong' ? 0 : 1;
  if (sa !== sb) return sa < sb;
  if (a.form.length !== b.form.length) return a.form.length > b.form.length;
  return false;
}

/**
 * **三级检索**（spec §六；纯字符串、微秒级、无模型）：
 * ① 归一化**精确**（整句＝触发形式，含通配式整句匹配）→ ② **通配／前缀**（句中出现）→ ③ 未命中。
 *
 * `options.audience`：**私人约定**只在同一个人际关系里生效（spec §六⑤）——
 * `kind='私人约定'` 的条目仅当 `entry.privateWith === options.audience` 时参与检索；
 * 给不出 `audience` ⇒ 一条私人约定都不参与（不做泛化外推），被挡下的 id 记进 `privateSkipped`。
 *
 * 命中只返回**一条**（最强的那条）：一条认知可挂多个触发形式，命中任一即生效（spec §九①）。
 */
export function lookup(
  state: CognitionState,
  text: string,
  options?: { readonly audience?: string },
): CognitionLookupResult {
  const sentence = normalize(text);
  const privateSkipped: string[] = [];
  const tiers: Candidate[][] = [[], []];
  if (sentence !== '') {
    for (const entry of state.entries) {
      /* 〔2026-12-09〕**撤掉的条目一律不认**：抄写轮用 `propose_retire` 把它标成 `retiredAt`（留痕、不删文件），
       * 检索侧必须跳过，否则"撤了还照样命中"——那就不是撤。 */
      if (typeof (entry as unknown as { retiredAt?: unknown }).retiredAt === 'number') continue;
      if (entry.kind === '私人约定' && (options?.audience === undefined || entry.privateWith !== options.audience)) {
        privateSkipped.push(entry.id);
        continue;
      }
      for (const trigger of entry.triggers) {
        const form = normalize(trigger.form, true);
        if (form === '') continue;
        // ① 归一化**精确**：整句就是这条触发形式（含「整句即通配式」的情形，例如句＝`今晚月色真好` 对 `今晚月色真{美|好}`）。
        // ① 归一化**精确**：整句就是这条触发形式（通配式按展开后的字面比，`*` 尾当零长处理）。
        const wholeHit = isPattern(form)
          ? expandWildcard(form).some((alt) => sentence === alt.replace(/\*$/u, ''))
          : sentence === form;
        if (wholeHit) { tiers[0].push({ entry, trigger, form, hitBy: 'exact' }); continue; }
        // ② 通配／前缀：句**中**出现（spec §六②）。
        const by = hitByOf(form, sentence);
        if (by === null) continue;
        tiers[1].push({ entry, trigger, form, hitBy: by });
      }
    }
  }
  for (const tier of tiers) {
    let best: Candidate | undefined;
    for (const cand of tier) if (better(cand, best)) best = cand;
    if (best !== undefined) {
      return {
        status: 'hit', entry: best.entry, form: best.trigger.form,
        strength: best.trigger.strength, hitBy: best.hitBy,
      };
    }
  }
  return {
    status: 'miss',
    reason: sentence === '' ? '空句（归一化后没有字符）⇒ 无可检索' : '三级检索全不中（精确／通配／前缀）',
    privateSkipped,
  };
}

/* ─────────────────────────── 写入：覆盖式 ─────────────────────────── */

/** `patch` 的产出：**新状态**（旧状态不改）＋ 被覆盖掉的 id（没覆盖就是空表）。 */
export interface CognitionPatchResult {
  readonly state: CognitionState;
  readonly overwritten: readonly string[];
}

function assertEntry(entry: CognitionEntry): void {
  const bad = (what: string): never => { throw new Error(`认知层 patch 拒收：${what}`); };
  if (entry === null || typeof entry !== 'object') bad('条目不是对象');
  if (typeof entry.id !== 'string' || entry.id.trim() === '') bad('id 必须是非空字符串');
  if (!(COGNITION_KINDS as readonly string[]).includes(entry.kind)) bad(`kind「${String(entry.kind)}」不在清单内（${COGNITION_KINDS.join('／')}）`);
  if (typeof entry.read !== 'string' || entry.read.trim() === '') bad(`条目 ${entry.id} 的 read 为空（要写「他这么说时是什么意思」）`);
  if (!Array.isArray(entry.tags)) bad(`条目 ${entry.id} 的 tags 不是数组`);
  if (!Array.isArray(entry.triggers) || entry.triggers.length === 0) bad(`条目 ${entry.id} 没有触发形式`);
  for (const trigger of entry.triggers) {
    if (typeof trigger.form !== 'string' || trigger.form.trim() === '') bad(`条目 ${entry.id} 有空的触发形式`);
    if (!(TRIGGER_STRENGTHS as readonly string[]).includes(trigger.strength)) {
      bad(`条目 ${entry.id} 的触发形式「${trigger.form}」strength 非 strong／weak`);
    }
  }
  const effect = entry.effect;
  if (effect === null || typeof effect !== 'object') bad(`条目 ${entry.id} 的 effect 不是对象`);
  if (effect.emotion !== undefined) {
    if (typeof effect.emotion !== 'object' || effect.emotion === null) bad(`条目 ${entry.id} 的 effect.emotion 不是对象`);
    for (const [dim, value] of Object.entries(effect.emotion)) {
      if (!(EMOTION_PUSH_DIMS as readonly string[]).includes(dim)) bad(`条目 ${entry.id} 的 effect.emotion 有未知维「${dim}」`);
      if (typeof value !== 'number' || !Number.isFinite(value)) bad(`条目 ${entry.id} 的 effect.emotion.${dim} 不是有限数`);
    }
  }
  if (effect.style !== undefined && typeof effect.style !== 'string') bad(`条目 ${entry.id} 的 effect.style 不是字符串`);
  if (effect.emotion === undefined && effect.style === undefined) bad(`条目 ${entry.id} 的 effect 既没 emotion 也没 style（推不动也没风格，写了等于没写）`);
  if (!['model', 'owner', 'corpus'].includes(entry.source)) bad(`条目 ${entry.id} 的 source「${String(entry.source)}」不在 model／owner／corpus`);
  if (typeof entry.writtenAt !== 'number' || !Number.isFinite(entry.writtenAt)) bad(`条目 ${entry.id} 的 writtenAt 不是数（epoch 秒）`);
  if (entry.kind === '私人约定' && (typeof entry.privateWith !== 'string' || entry.privateWith === '')) {
    bad(`条目 ${entry.id} 是私人约定却没有 privateWith（私人约定必须绑定关系，spec §六⑤）`);
  }
  if (entry.kind !== '私人约定' && entry.privateWith !== undefined) {
    bad(`条目 ${entry.id} 的 kind 不是私人约定却给了 privateWith（私人约定不外推，普通条目也不许冒充）`);
  }
}

/**
 * 〔R67〕**装载期校验**：读盘／注入进来的**整层**也过 `assertEntry` 那一套形状判据。
 *
 * 为什么需要它：`patch` 只校验**要写的那一条**；而「从存储装载成 `deps.cognitionLayer`」这条路
 * 会把**盘上已有的每条**都带进评价层。坏条目（缺 `effect`／`strength` 认不出／id 重复）如果被静默收下，
 * 后面 `lookup` 要么永不命中、要么把「强」当「弱」——**不许默认弱**，也不许跳过。
 * ⇒ 任一条坏就**抛并点名**（第几条／哪个 id ＋ `assertEntry` 的原文原因）。
 *
 * 纯函数、零 I/O：只判形状，不读盘、不写盘。
 */
export function validateState(state: CognitionState, where = '认知层'): void {
  if (state === null || typeof state !== 'object' || !Array.isArray(state.entries)) {
    throw new Error(`${where}装载失败：状态不是 {entries:[…]}（读到 ${typeof state}）`);
  }
  const seen = new Set<string>();
  state.entries.forEach((entry, index) => {
    try {
      assertEntry(entry);
    } catch (error) {
      const id = entry !== null && typeof entry === 'object' ? String((entry as { id?: unknown }).id) : String(entry);
      throw new Error(`${where}装载失败：第 ${String(index + 1)} 条（id=「${id}」）形状坏了 —— ${error instanceof Error ? error.message : String(error)}`);
    }
    if (seen.has(entry.id)) throw new Error(`${where}装载失败：id「${entry.id}」在层里出现两次（表以 id 为键，重复即坏）`);
    seen.add(entry.id);
  });
}

/**
 * **覆盖式 upsert**（spec §四／§九②）：同 `id` 的旧条目**被替换**——
 * 新状态里那个 id 只剩**一条**（新条目），旧条目连痕都不留（不是标记删除、不是追加版本）。
 * 其它条目**逐字照旧、顺序不动**（新条目落在被替换的那一格；全新 id 追加在末尾）。
 *
 * 纯函数：入参 `state` 一个字节都不改，返新对象。形状坏了 ⇒ **抛并点名**（不静默收下一条坏认知）。
 */
export function patch(state: CognitionState, entry: CognitionEntry): CognitionPatchResult {
  assertEntry(entry);
  const entries: CognitionEntry[] = [];
  const overwritten: string[] = [];
  let placed = false;
  for (const prev of state.entries) {
    if (prev.id === entry.id) {
      if (!placed) { entries.push(entry); placed = true; overwritten.push(prev.id); }
      continue; // 同一 id 若在层里出现了多次（坏状态）⇒ 一并消失，只留新的一条
    }
    entries.push(prev);
  }
  if (!placed) entries.push(entry);
  return { state: { entries }, overwritten };
}

/** 读一层里的某个 id（**没有就是没有**，不给替身）；`patch` 后用它证明旧条目真的消失了。 */
export function findById(state: CognitionState, id: string): CognitionEntry | undefined {
  return state.entries.find((entry) => entry.id === id);
}

/** 一层的 id 清单（顺序＝层内顺序；审计／演示用）。 */
export function idsOf(state: CognitionState): readonly string[] {
  return state.entries.map((entry) => entry.id);
}
