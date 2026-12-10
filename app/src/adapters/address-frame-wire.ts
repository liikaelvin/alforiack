/**
 * adapters/address-frame-wire.ts —— 〔R56／R57〕称呼的**接线点**（建档写、真轮次读）
 *
 * 归属（`team/spec-address-frame.md` §五／§七，逐条）：
 * ```
 * 用户的名字         ⇒ 已有用户侧字段 `archive.user_name`（只存两样之一；不另存）
 * 希望她怎么称呼      ⇒ 已有「你怎么称呼TA」标签（≤3 条，保留；落点＝`blocks.identity` 那一行）
 * 「TA是你的什么人」  ⇒ 档案区块 `relation_anchor`（标签式 ≤3 条；两侧都可空）
 * 「你是TA的什么人」  ⇒ **认知层**（建档时写成一条「他认为我是女仆」；不进档案、不进心云、不进桩）
 * ```
 *
 * 本件只做搬运，**不做判定**（不建库、不做越界检查）：
 * 1. {@link archiveWithFrame}：把「TA是你的什么人」并进 `POST /init/archive` 的 `blocks`（`relation_anchor`）；
 * 2. {@link writeIAmWhoAtArchive}：把「你是TA的什么人」写成认知层条目（落 `app/runtime/cognition.json` 的 `user` 槽位）；
 * 3. {@link addressFrameOf}：真轮次把**四样**取回来（两样已存的东西 ＋ 关系两侧）给表达层渲三行。
 */

import { writeJsonAtomic } from '../core/cache/atomic.js';
import { writeCognitionUnique } from '../core/cognition/index.js';
import { cognitionEntryOf, iAmWhoOfCognitionText, IAM_WHO_ENTRY_PREFIX, type AddressFields } from '../core/init/address-fields.js';
import type { ArchiveBlockId } from '../types/archive.js';
import { readFileSync } from 'node:fs';
import { DEAD_ARCHIVE_NAME, siblingPath } from './draft-store.js';
import { COGNITION_STORE_FILE, COGNITION_STORE_SCHEMA, cognitionStateOf, readCognitionFile } from './init-render.js';

/** 档案区块 id：关系锚点（「TA是你的什么人」）。 */
export const RELATION_ANCHOR_BLOCK: ArchiveBlockId = 'relation_anchor';

/** 认知层槽位：他的认知 ⇒ `user`（与 `init-render.ts:confirmOf` 的 `about` 同一套槽位名）。 */
export const IAM_WHO_SLOT = 'user';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * 把「TA是你的什么人」并进档案 `blocks`（**只加一格**；没填 ⇒ 原样返回，`blocks` 里连空数组都不出现）。
 * 调用方若已在 `blocks.relation_anchor` 给了值 ⇒ **抛**（两处来源并存会让人不知道哪份算数）。
 */
export function archiveWithFrame(blocks: Record<string, unknown>, fields: AddressFields): Record<string, unknown> {
  if (fields.taIsWho.length === 0) return blocks;
  if (blocks[RELATION_ANCHOR_BLOCK] !== undefined) {
    throw new Error(`[address-frame-wire] blocks 里已经有 ${RELATION_ANCHOR_BLOCK}：不许两处来源并存（要么走 body.relation.taIsWho，要么自己给区块）`);
  }
  return { ...blocks, [RELATION_ANCHOR_BLOCK]: [...fields.taIsWho] };
}

/** 建档写认知层的结果（幂等：同一条已在层里 ⇒ `skipped`，文件字节不变）。 */
export interface IAmWhoWriteReading {
  readonly written: boolean;
  readonly id: string | null;
  readonly text: string | null;
  readonly file: string;
  readonly slot: string;
  readonly reason?: string;
}

/**
 * 把「你是TA的什么人」写成认知层条目（`text` ＝「他认为我是女仆」，`mutability:'stance'` ⇒ 一念可改）。
 * 没填 ⇒ `written:false, id:null`（**不写空条目、不写占位**）。
 */
export function writeIAmWhoAtArchive(fields: AddressFields, path = COGNITION_STORE_FILE): IAmWhoWriteReading {
  const entry = cognitionEntryOf(fields);
  if (entry === null) {
    return { written: false, id: null, text: null, file: path, slot: IAM_WHO_SLOT, reason: '「你是TA的什么人」没填 ⇒ 不写条目（不编、不占位）' };
  }
  const file = readCognitionFile(path);
  const state = cognitionStateOf(file, IAM_WHO_SLOT);
  if (state.statements.some((row) => row.id === entry.id)) {
    return { written: false, id: entry.id, text: entry.text, file: path, slot: IAM_WHO_SLOT, reason: `认知层槽位 ${IAM_WHO_SLOT} 已有 id=${entry.id}（同内容不重复落）` };
  }
  const next = writeCognitionUnique(state, { id: entry.id, text: entry.text, mutability: entry.mutability, basis: entry.basis });
  writeJsonAtomic(path, { schema: COGNITION_STORE_SCHEMA, slots: { ...file.slots, [IAM_WHO_SLOT]: next.statements } });
  return { written: true, id: entry.id, text: entry.text, file: path, slot: IAM_WHO_SLOT };
}

/** 真轮次要的入参（表达层渲三行的入参：两样已存的东西 ＋ 关系两侧）。 */
export interface AddressFrameReading {
  readonly taIsWho: readonly string[];
  readonly iAmWho?: string;
  /** 用户的名字（已有用户侧字段 `archive.user_name`；缺 ⇒ `undefined`，不编）。 */
  readonly userName?: string;
  /** 希望她怎么称呼（已有「你怎么称呼TA」标签；缺 ⇒ `undefined`，不编）。 */
  readonly desiredAddresses?: readonly string[];
  readonly notes: readonly string[];
}

/** 「你怎么称呼TA」在 `blocks.identity` 里的行首（与 `archive-view.ts:appearanceOf` 同一做法：识行不猜）。 */
/**
 * 候选句的来源行：**「她怎么称呼你：」**（她是「他：X（姓名）／Y（昵称）」里那个「他」可以用的名字）。
 * 旧行「你怎么称呼TA：」是反方向（用户→她），只作兼容兜底，不再当候选（2026-12-08 所有者：
 * 「你确定她不会管我叫宝宝小安？」——会，因为候选句读的正是她对自己的称呼）。
 */
const DESIRED_ADDRESS_LINE = /^[\s\-*]*她怎么称呼你\s*[=:：]\s*(.+)$/u;
const DESIRED_ADDRESS_LEGACY_LINE = /^[\s\-*]*你怎么称呼TA\s*[=:：]\s*(.+)$/u;

/** 一条标签里不许夹带的分隔符（标签式输入：一条一个名，别把整句塞进来）。 */
const DESIRED_ADDRESS_SPLIT = /[、／,，;；]/u;

/** 上限（spec §七：「你怎么称呼TA」标签 ≤3 条，保留）。 */

/**
 * 档案里的「她可以怎么叫你」：读 `blocks.identity` 的 **「她怎么称呼你：A、B、C」** 那一行
 * （`team/ui/app.js:archiveBlocksOf` 写它；不另建库、不另存一份）。
 * 缺行／空 ⇒ `undefined`。条数**不设上限**（2026-12-08）。
 * 旧行「你怎么称呼TA：」方向相反（用户→她），只作兼容兜底，读数里点名。
 */
export function desiredAddressesOfBlocks(blocks: unknown): { readonly addresses?: readonly string[]; readonly note: string } {
  if (!isRecord(blocks)) return { note: '档案没有 blocks ⇒ 取不到「你怎么称呼TA」那一行' };
  const identity = blocks['identity'];
  const text = typeof identity === 'string' ? identity : Array.isArray(identity) ? (identity as readonly unknown[]).filter((line): line is string => typeof line === 'string').join('\n') : '';
  if (text === '') return { note: '区块 identity 缺失或为空 ⇒ 取不到「你怎么称呼TA」那一行' };
  const rows = text.split(/\r?\n/u);
  /* 两遍扫：先认新行（她怎么称呼你），整块都没有才退回旧行（你怎么称呼TA，方向相反）。 */
  const pick = (re: RegExp): { readonly raw: string } | null => {
    for (const line of rows) {
      const hit = re.exec(line);
      if (hit !== null) return { raw: hit[1] };
    }
    return null;
  };
  const fresh = pick(DESIRED_ADDRESS_LINE);
  const legacyHit = fresh === null ? pick(DESIRED_ADDRESS_LEGACY_LINE) : null;
  const chosen = fresh ?? legacyHit;
  if (chosen === null) return { note: '区块 identity 里没有「她怎么称呼你：」那一行 ⇒ 当没填（不编）' };
  const all = chosen.raw.split(DESIRED_ADDRESS_SPLIT).map((name) => name.trim()).filter((name) => name !== '');
  if (all.length === 0) return { note: '「她怎么称呼你」那一行有行首但正文为空 ⇒ 当没填（不编）' };
  return {
    addresses: all, /* 〔2026-12-08〕不设条数上限（原先只取前 3 条） */
    note: `${fresh === null ? '「你怎么称呼TA」（旧行·方向相反，仅兼容）' : '「她怎么称呼你」'}：${String(all.length)} 条（${all.join('、')}；不设上限，全收）`,
  };
}

/** 死档案落点（`draft-store.ts:DEAD_ARCHIVE_NAME` 的默认兄弟位置；确认那一步写，之后只读）。 */
export const DEAD_ARCHIVE_PATH = siblingPath('app/runtime/snapshot.json', DEAD_ARCHIVE_NAME);

/**
 * 用户的名字（**已有用户侧字段**，三级来源，逐级只读不编）：
 * ① `archive.user_name`；② `blocks.user` 的「名字：」行；③ **死档案** `app/runtime/dead-archive.json` 的 `fields.user_name`
 * （`/init/archive` 的会话档案只装 `{blocks}`，`body.archive` 的死档案落盘在死档案文件里 ⇒ 真轮次从这里取）。
 * 都缺 ⇒ `undefined`（候选里没有标「姓名」的那条，不编）。
 */
export function userNameOfArchive(archive: unknown, deadArchivePath = DEAD_ARCHIVE_PATH): { readonly userName?: string; readonly note: string } {
  if (isRecord(archive)) {
    const raw = archive['user_name'];
    if (typeof raw === 'string' && raw.trim() !== '') return { userName: raw.trim(), note: `用户的名字（archive.user_name）：「${raw.trim()}」` };
    const blocks = archive['blocks'];
    if (isRecord(blocks) && typeof blocks['user'] === 'string') {
      for (const line of (blocks['user'] as string).split(/\r?\n/u)) {
        const hit = /^[\s\-*]*名字\s*[=:：]\s*(.+)$/u.exec(line);
        if (hit !== null) return { userName: hit[1].trim(), note: `用户的名字（blocks.user 的「名字：」行）：「${hit[1].trim()}」` };
      }
    }
  }
  try {
    const raw: unknown = JSON.parse(readFileSync(deadArchivePath, 'utf8').replace(/^\uFEFF/u, ''));
    const fields = isRecord(raw) ? raw['fields'] : undefined;
    const name = isRecord(fields) ? fields['user_name'] : undefined;
    if (typeof name === 'string' && name.trim() !== '') return { userName: name.trim(), note: `用户的名字（死档案 ${deadArchivePath} 的 fields.user_name）：「${name.trim()}」` };
    return { note: `用户的名字：archive.user_name／blocks.user／死档案 ${deadArchivePath} 的 fields.user_name 都没有 ⇒ 候选里没有标「姓名」的那条（不编）` };
  } catch (error) {
    return { note: `用户的名字：archive.user_name 与 blocks.user 的「名字：」行都没有，死档案也读不出（${deadArchivePath}：${error instanceof Error ? error.message : String(error)}）⇒ 候选里没有标「姓名」的那条（不编）` };
  }
}

/** 档案区块里的「TA是你的什么人」（数组 ⇒ 逐项；字符串 ⇒ 一条）。**没有 ⇒ 空数组**（不编）。 */
export function taIsWhoOfBlocks(blocks: unknown): readonly string[] {
  if (!isRecord(blocks)) return [];
  const raw = blocks[RELATION_ANCHOR_BLOCK];
  if (raw === undefined || raw === null) return [];
  const list = typeof raw === 'string' ? [raw] : Array.isArray(raw) ? raw : [];
  return (list as readonly unknown[]).map((item) => (typeof item === 'string' ? item.trim() : '')).filter((item) => item !== '');
}

const PERSONA_BLOCKS_PATH = 'app/runtime/persona-blocks.json';

/** `persona-blocks.json` 的 `blocks` 段（缺文件／坏 JSON ⇒ `{}`：读不到当没填，不抛）。 */
function personaBlocksOf(file = PERSONA_BLOCKS_PATH): Record<string, unknown> {
  try {
    const raw: unknown = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
    const blocks = isRecord(raw) ? raw['blocks'] : undefined;
    return isRecord(blocks) ? blocks : {};
  } catch {
    return {};
  }
}

/**
 * 真轮次取四样：关系两侧读**档案区块**＋**认知层条目原文**（`text` 形如「他认为我是女仆」）；
 * 另两样读**已有字段**（用户的名字＝`archive.user_name`；希望她怎么称呼＝`blocks.identity` 的「你怎么称呼TA：」行）。
 * 都可缺（缺 ⇒ 表达层照 spec 写单边／「你们还不认识」／不写候选行）。
 */
export function addressFrameOf(archive: unknown, path = COGNITION_STORE_FILE): AddressFrameReading {
  const notes: string[] = [];
  const blocks = isRecord(archive) ? archive['blocks'] : undefined;
  /* 〔重启后的退路〕真轮次拿到的 `session.archive` 是**六字段断面**（没有 blocks），
   * 于是「TA是你的什么人」与「你怎么称呼TA」在重启后读不到。建档时这两样都随 `persona-blocks.json` 落了一份
   * （`relation_anchor` / `desired_addresses`）⇒ 这里退回它，不新增库、不新增写口。 */
  const persona = personaBlocksOf();
  const taIsWho = ((): readonly string[] => {
    const fromBlocks = taIsWhoOfBlocks(blocks);
    if (fromBlocks.length > 0) return fromBlocks;
    const fallback = persona['relation_anchor'];
    return Array.isArray(fallback) ? fallback.filter((row): row is string => typeof row === 'string' && row.trim() !== '') : [];
  })();
  notes.push(taIsWho.length === 0
    ? `档案区块 ${RELATION_ANCHOR_BLOCK}：没有（或空）⇒ 关系句只写认知层那一侧／「你们还不认识」`
    : `档案区块 ${RELATION_ANCHOR_BLOCK}：${String(taIsWho.length)} 条（${taIsWho.join('、')}）${taIsWhoOfBlocks(blocks).length === 0 ? '（来自 persona-blocks）' : ''}`);
  const file = readCognitionFile(path);
  const row = (file.slots[IAM_WHO_SLOT] ?? []).find((entry) => entry.id.startsWith(IAM_WHO_ENTRY_PREFIX));
  const iAmWho = row === undefined ? null : iAmWhoOfCognitionText(row.text);
  notes.push(row === undefined
    ? `认知层（${path} 槽位 ${IAM_WHO_SLOT}）：没有 ${IAM_WHO_ENTRY_PREFIX}* 条目 ⇒ 关系句不写「他认为你是他的…」`
    : `认知层条目：id=${row.id} text=「${row.text}」⇒ 关系句那一侧的词＝「${iAmWho ?? '（句式不符，取不出）'}」`);
  const nameReading = userNameOfArchive(archive);
  notes.push(nameReading.note);
  const desired = ((): { readonly addresses?: readonly string[]; readonly note: string } => {
    const fromBlocks = desiredAddressesOfBlocks(blocks);
    if (fromBlocks.addresses !== undefined) return fromBlocks;
    const fallback = persona['desired_addresses'];
    const list = Array.isArray(fallback) ? fallback.filter((row): row is string => typeof row === 'string' && row.trim() !== '') : [];
    return list.length === 0
      ? { note: `${fromBlocks.note}；persona-blocks.desired_addresses 也没有` }
      : { addresses: Object.freeze(list), note: `「你怎么称呼TA」读不到档案区块 ⇒ 退回 persona-blocks.desired_addresses（${list.join('、')}）` };
  })();
  notes.push(desired.note);
  return {
    taIsWho,
    ...(iAmWho === null ? {} : { iAmWho }),
    ...(nameReading.userName === undefined ? {} : { userName: nameReading.userName }),
    ...(desired.addresses === undefined ? {} : { desiredAddresses: desired.addresses }),
    notes,
  };
}
