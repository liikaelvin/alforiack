/**
 * core/derive/archive-view.ts —— **「材料用全」四段（身份／外貌／性格／她叫你什么）的唯一出口**
 *
 * ## 为什么有本件（H54 的断开点）
 * 出话层 `core/reply.ts:renderArchiveMaterials` 原先只认**扁平键** `identity`／`appearance`／`traits`／`address`，
 * 而那套键只存在于**测试夹具** `app/data/fixtures/archive-complete.json`（该文件自述「测试数据、不被运行时读取」）。
 * 运行时真正递到出话层的档案是 **9 区块形状 `{ blocks }`**（`POST /init/archive` 写进会话：`adapters/ui-api.ts:376`；
 * 形状＝`types/archive.ts:ArchiveInput`）。两种形状**键名不同源** ⇒ 四行恒写
 * 「（缺依据：档案未提供）」（证据 `_tmp/h53/prompt/call-03.txt:43`–`:46`）。
 *
 * ⇒ 本件补的正是**缺的那一层归一化出口**：`{blocks} → 四段材料`。**档案源不动**
 * （`/turn` 仍读会话里本次建档写下的 `{blocks}`，不换成断面死档案 6 项——那会丢掉 persona 的区块来源）。
 *
 * ## 口径（**不新造字段、不复制表、不编内容**）
 * - `persona`：**现算**，走 `derive/live-persona.ts:personaOfArchive`（六字段形状逐字复用初始化那次编译、
 *   9 区块形状逐块拼接）；空/缺 ⇒ 那里抛业务错误并点名缺哪几项。
 * - `身份` ← `blocks.identity` **原文整段**（`compile/chain.ts:blockText`）。
 * - `性格` ← `blocks.trait` **原文整段**，**不切分、不改写**（数组里只放一段，就是区块全文）。
 * - `她可以怎么叫他` ← `blocks.address_terms`：**〔R54·G9 作废〕只给候选、不给判定**
 *   （`team/DECISIONS-xinyun.md` #39「该怎么叫不是软件决定的，是模型根据实际情况决定的（综合语义）」）。
 *   词表**三路原样随行、不猜哪一路是哪一个词**——理由：区块文件里 `address_terms` 只是「三路各一词」的**裸数组**
 *   （`compile/chain.ts:334` 只校验条数＝3），**不含路名**；路名只在规格的散文样例里出现
 *   （`档案编译规范.md:193`–`:195` 防御式／直呼／默认）。把下标硬映射成路名＝**编字段**，故不映射。
 *   ★ 改前这一行写的是「**档**｜称呼词表＝…」，档来自 `s11` 的 `profile.addressForm`（三路阈值判定的产出）；
 *   判定废止后**不再写档**（`addressForm` 字段保留在返回形状里，只作状态读数，**不进提示词**）。
 * - `外貌` ← 档案**只有一个可能出处**：`identity` 区块正文里的一行（`档案编译规范.md:83` 记
 *   「`identity`｜角色信息｜名字、身份、**外貌**、核心设定」）。找到 `外貌 = …`／`外貌：…` 行 ⇒ 取该行值原文；
 *   找不到 ⇒ **精确点名**「identity 区块无『外貌=』行」，**不写「档案未提供」、不编内容**。
 * - 缺项一律进 `missing[]`（`field` ＋ `reason`），由渲染方点名；**不给默认值**。
 *
 * 纯函数、零 IO、零 import 副作用；`blocks` 的读法只有 `chain.ts:blockText` 一处（本件不另写块表）。
 */
import { blockText } from '../compile/chain.js';
import { personaOfArchive } from './live-persona.js';
import type { ArchiveBlockId } from '../../types/archive.js';
import type { AddressFormChoice } from '../../types/expression.js';

/** 缺项的字段名（与四行一一对应）。 */
export type ArchiveViewField = 'identity' | 'appearance' | 'traits' | 'address';

/** 一项缺依据：**哪个字段** ＋ **确切原因**（原因由本件写死在这里，渲染方原样转述、不改写）。 */
export interface ArchiveViewMissing { readonly field: ArchiveViewField; readonly reason: string }

/** 四段材料（`persona` 之外的四行；`''`／`[]` ＝ 该字段没有来源或来源为空，原因见 `missing`）。 */
export interface ArchiveView {
  /** 现算出的 persona（`live-persona.ts:personaOfArchive` 的产出；非空，空则那里已抛）。 */
  readonly persona: string;
  /** `身份`：`blocks.identity` 原文整段（`''`＝该区块缺正文）。 */
  readonly identity: string;
  /** `外貌`：`identity` 区块里的「外貌=」行取值（`''`＝没有这一行／区块为空）。 */
  readonly appearance: string;
  /** `性格`：`blocks.trait` 原文整段；空 ⇒ `[]`（不切分、不改写）。 */
  readonly traits: readonly string[];
  /** `她可以怎么叫他`：**候选清单**（档案原序，档案未标路名）；词表缺失 ⇒ `''`。 */
  readonly address: string;
  /** 档案称呼词表（`blocks.address_terms` 原序；供渲染候选清单用；空 ⇒ `[]`）。 */
  readonly addressTerms: readonly string[];
  /**
   * 档（`s11` 的 `addressForm`）——**状态读数**，〔R54·G9 作废〕后**不进提示词**：
   * 称呼由模型按语义决定（DECISIONS #39），这里不再输出「判成哪一档」给人看以外的用途。
   */
  readonly addressForm: AddressFormChoice | null;
  /** 缺项清单（顺序＝四行顺序；**不写「档案未提供」**，只写确切来路）。 */
  readonly missing: readonly ArchiveViewMissing[];
  /** 档案实际形状（自验/报告读数）：`blocks`／`six-fields`（由 `personaOfArchive` 判）。 */
  readonly source: 'blocks' | 'six-fields';
  /** `你的名字`（只在档案**确实带**这一格时给；`{blocks}` 形状没有这一格 ⇒ `undefined`，不从 `blocks.user` 猜）。 */
  readonly userName: string | undefined;
}

const isObj = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** 区块正文（**唯一读法**＝`chain.ts:blockText`：数组按行拼、缺省 `''`）。 */
const textOf = (blocks: Record<string, unknown>, id: ArchiveBlockId): string => blockText({ blocks } as never, id);

/** `identity` 区块里「外貌=」那一行（`=`／`:`／`：` 皆可；行首可带 `-` 或空格）。没命中 ⇒ `''`（不猜、不编）。 */
const APPEARANCE_LINE = /^[\s\-*]*外貌\s*[=:：]\s*(.+)$/u;
const appearanceOf = (identity: string): string => {
  for (const line of identity.split(/\r?\n/u)) {
    const hit = APPEARANCE_LINE.exec(line);
    if (hit !== null) return hit[1].trim();
  }
  return '';
};

/** 称呼词表（半结构化区块：数组 ⇒ 逐项；字符串 ⇒ 一行一个）。空 ⇒ `[]`。 */
const addressTermsOf = (blocks: Record<string, unknown>): readonly string[] => {
  const raw = blocks['address_terms'];
  if (Array.isArray(raw)) return raw.filter((term): term is string => typeof term === 'string').map((term) => term.trim()).filter((term) => term !== '');
  if (typeof raw === 'string') return raw.split(/\r?\n/u).map((term) => term.trim()).filter((term) => term !== '');
  return [];
};

/**
 * **档案 → 四段材料**（`{blocks}` 或六字段形状都收；形状由 `personaOfArchive` 判）。
 * 缺 `blocks`（六字段形状）时四段**全部点名缺**：六字段表单（`app/data/archive-form.json` 6 项）本来就不含这四段
 * ——如实点名，不拿六字段之外的任何东西冒充。
 */
export function archiveViewOf(archive: unknown, options: { readonly addressForm?: AddressFormChoice } = {}): ArchiveView {
  const persona = personaOfArchive(archive);
  const bag = isObj(archive) ? archive : {};
  const blocksRaw = bag['blocks'];
  const blocks = isObj(blocksRaw) ? blocksRaw : null;
  const addressForm = options.addressForm ?? null;
  const userNameRaw = bag['user_name'];
  const userName = typeof userNameRaw === 'string' && userNameRaw.trim() !== '' ? userNameRaw.trim() : undefined;

  const missing: ArchiveViewMissing[] = [];
  if (blocks === null) {
    const why = '档案形状不是 9 区块（`{blocks}`）；六项初始化表单不含这一段（`app/data/archive-form.json` 的 fields 6 条）⇒ 无出处';
    missing.push({ field: 'identity', reason: why }, { field: 'appearance', reason: why }, { field: 'traits', reason: why }, { field: 'address', reason: why });
    return { persona: persona.persona, identity: '', appearance: '', traits: [], address: '', addressTerms: [], addressForm, missing, source: persona.source, userName };
  }

  const identity = textOf(blocks, 'identity').trim();
  if (identity === '') missing.push({ field: 'identity', reason: '区块 identity 有来源但正文为空（`档案编译规范.md:83` 记该区块含名字／身份／外貌／核心设定）' });

  const appearance = appearanceOf(identity);
  if (appearance === '') {
    missing.push({
      field: 'appearance',
      reason: 'identity 区块里检「外貌=」一行未命中（`档案编译规范.md:83` 记 identity 含「外貌」，但本次档案的 identity 正文没有这一行）⇒ 档案确无外貌内容可给，本件不编',
    });
  }

  const trait = textOf(blocks, 'trait').trim();
  if (trait === '') missing.push({ field: 'traits', reason: '区块 trait 有来源但正文为空（`档案编译规范.md:85` 记该区块是特质的唯一来源）' });

  const terms = addressTermsOf(blocks);
  let address = '';
  if (terms.length === 0) {
    missing.push({ field: 'address', reason: '区块 address_terms 有来源但正文为空（`档案编译规范.md` §2.2 记它是「三路各一词」，`compile/chain.ts:334` 校验条数＝3）' });
  } else {
    // 〔R54·G9 作废〕只给**候选**（三路词表原序）：档案里没有路名 ⇒ **不猜**哪一路是哪个词；
    // 也**不再写「哪一档」**（`addressForm` 是阈值判定的产物，判定已废止 —— DECISIONS #39）。
    address = `称呼候选（档案原序，档案未标路名）＝${terms.join('／')}`;
  }

  return {
    persona: persona.persona, identity, appearance,
    traits: trait === '' ? [] : [trait], address, addressTerms: terms, addressForm, missing, source: persona.source, userName,
  };
}
