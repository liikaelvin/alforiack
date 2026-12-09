/**
 * adapters/scribe-inproduct.ts —— **抄写轮：产品内驱动**（不碰 DSH、不需要重启）
 *
 * 所有者 2026-11-28：「抄写跟 DSH 没有丝毫关系！」
 * 抄写只要三样：调模型、读表、提案；产品侧全都有 ⇒ 不走插件、不开第二实例。
 *
 * 循环：模型回工具请求行 → 产品解析＋校验＋落盘 → 把拒收原因回给模型 → 最多 3 轮。
 */

import { existsSync, readFileSync } from 'node:fs';

import type { Llm } from '../ports/llm.js';
import { entryGateOf } from '../core/memory/lexicon-maintain.js';
import { applyScribeRequests, parseScribeLines, type ScribeRequest } from './scribe-wire.js';

/** 出生自带的语言经验（表文件不在时以它为初始内容；与 `lexicon-store.LEXICON_SEED_FILE` 同值）。 */
export const SEED_FILE = 'app/data/cognition-seed.json';

/** 轮次上限（与规格一致：3 轮，防打转）。 */
export const SCRIBE_INPRODUCT_MAX_ROUNDS = 3;

export interface ScribeInProductDeps {
  readonly llm: Llm;
  /** 字典表文件（缺省 `app/runtime/cognition-lexicon.json`）。 */
  readonly tableFile: string;
  /** 毫秒源（入口的钟；不另读）。 */
  readonly nowMilliseconds: () => number;
  /** 读数出口。 */
  readonly log?: (line: string) => void;
}

export interface ScribeInProductReading {
  readonly rounds: number;
  readonly written: number;
  readonly rejected: readonly string[];
  readonly gap: string | null;
}

/**
 * 读当前表（坏文件 ⇒ 空表 + 原因，不吞错地说）。
 *
 * 〔2026-12-09 修〕**表文件不在时从 seed 起**：`lexicon-store.readLexiconTable` 的读法是
 * 「表在 ⇒ 读表；表不在 ⇒ 读 seed」，而抄写原来从**空表**起步 ⇒ 第一次落盘写出的表只含新提案，
 * 出生自带的 `app/data/cognition-seed.json`（10 条：今晚月色真美、鸡你太美…）从此读不到
 * （表文件一旦存在，seed 就再也不会被读了）。改成与读侧同一口径。
 */
function readEntries(tableFile: string): { readonly entries: readonly unknown[]; readonly gap: string | null } {
  if (!existsSync(tableFile)) {
    try {
      const seed = JSON.parse(readFileSync(SEED_FILE, 'utf8')) as { entries?: unknown };
      const entries = Array.isArray(seed.entries) ? seed.entries : [];
      return { entries, gap: null };
    } catch (error) {
      return { entries: [], gap: `出生自带的语言经验读不出：${error instanceof Error ? error.message : String(error)}` };
    }
  }
  try {
    const parsed = JSON.parse(readFileSync(tableFile, 'utf8')) as { entries?: unknown };
    const entries = Array.isArray(parsed.entries) ? parsed.entries : [];
    return { entries, gap: null };
  } catch (error) {
    return { entries: [], gap: `字典读不出：${error instanceof Error ? error.message : String(error)}` };
  }
}

/** 人名／事件这类「不该进表」的候选（用写域闸同一套判据，口径只一处）。 */
function suspectRowsOf(rows: readonly unknown[]): readonly string[] {
  const names = archiveNamesOf();
  const out: string[] = [];
  for (const raw of rows) {
    const row = raw as { forms?: unknown; kind?: unknown; read?: unknown; retiredAt?: unknown };
    if (typeof row.retiredAt === 'number') continue;
    const forms = Array.isArray(row.forms) ? row.forms.filter((f): f is string => typeof f === 'string') : [];
    if (forms.length === 0) continue;
    const why = entryGateOf({ forms, read: typeof row.read === 'string' ? row.read : '', names });
    if (why !== null) out.push(`${forms.join('／')}（${String(row.kind ?? '?')}）—— ${why}`);
  }
  return out;
}

/** 档案里的人名（她／自称／对方）；读不到 ⇒ 空表（不猜）。 */
function archiveNamesOf(): readonly string[] {
  try {
    const raw: unknown = JSON.parse(readFileSync('app/runtime/draft.json', 'utf8').replace(/^\uFEFF/u, ''));
    const archive = (raw as { archive?: unknown }).archive;
    if (typeof archive !== 'object' || archive === null) return [];
    const box = archive as Record<string, unknown>;
    return [box['name'], box['self_claim'], box['user_name']].filter((value): value is string => typeof value === 'string' && value.trim() !== '');
  } catch {
    return [];
  }
}

/** 把表压成"可对照的最小面"（子智能体只需要看到有哪些对象、各有几条读法）。 */
function tableForPrompt(entries: readonly unknown[]): string {
  const rows = entries.map((raw) => {
    const row = raw as { forms?: unknown; kind?: unknown; readings?: unknown };
    const forms = Array.isArray(row.forms) ? row.forms.filter((f): f is string => typeof f === 'string') : [];
    const readings = Array.isArray(row.readings) ? row.readings.length : 0;
    return `${forms.join('／')}（${String(row.kind ?? '?')}，${String(readings)} 条读法）`;
  });
  return rows.length === 0 ? '（空表）' : rows.join('\n');
}

const SYSTEM = [
  '你在维护一张"语言经验表"（字典）：一条 = 一组等价说法 + 几句大白话读法。',
  '这张表是**从你们俩的日常对话里蒸馏**出来的：每次时段收尾看这一段，把"以后他再这么说、我要认得出"的说法抄下来。',
  '两类都算，别只抄一类：',
  '① **你自己本来就懂的说法**（通用梗、典故、谐音、空耳、方言、行业词）——抄它不是为了学意思（你本来就懂），',
  '   是为了**以后认得出**、也在份量上当真（表里的条目会被当成"这不是随口说的"）；',
  '② **你们之间约定过的说法**，或某个词**不常见的用法**（旁人听不懂、只有你们这么用）。',
  '不抄：直白平常的话、没有特殊用法的表达（抄了只会让表变胖、让"认得出"变糊）。',
  '- **不许收进这张表**：人名本身（你或他的名字、别人怎么叫你）、发生过的事（时间／地点／做过什么）、',
  '  以及任何"只有这一件事"的信息——那些归**记忆**，不归语言经验表。',
  '  只有当一个名字或说法**被当成暗号/梗在用**（换个语境也认得出），它才算这张表的东西。',
  '给你：现有表的简表、这一段对话、摘要（可能没有）。',
  '你只做两件事，用工具请求表达，每行一个 JSON，顶层只许一个键：',
  '{"propose_entry":{"forms":["说法1","说法2"],"kind":"私人约定|典故/文学|热梗|口语省略/倒装|方言/俚语|谐音/错字|拟声/语气词|行业/专业词","privateWith":"user","readings":[{"read":"这个说法指什么／出自哪／等于什么","basis":"依据（哪一句）"}],"effect":{"style":"被逗乐"}}}',
  '{"propose_revision":{"form":"已有说法","read":"新的读法","basis":"依据"}}',
  '{"propose_correction":{"form":"表里已有的一个说法","forms":["改后的说法1","说法2"],"read":"更正后的读法","basis":"为什么错"}}',
  '{"propose_retire":{"form":"表里已有的一个说法","why":"为什么该撤"}}',
  '规则（两个字段的读者不同，别混）：',
  '- forms 给机器看：评价层与分词器靠它认出「这是在玩梗／用暗号」，赋义词也由它派生来源；建新条目时按语言知识尽量写全：原话、简称、缩写、空耳、谐音、常见误写、同义变体、前半截；不臆造；',
  '- read 给模型看：**只写这个说法是什么意思**（指什么／出自哪／等于什么），主体是说法本身；',
  '  这是一本**不含主观判断的字典**：不写"我该怎么接""我该怎么做"，那是她自己的判断，不能替她做决定；',
  '  不写建议、不写做法；通用梗只说明它指什么，不科普出处；',
  '  禁止出现「他在…」「他想…」「他要…」这类描述他的行为/意图的句子（那会干扰判断）；',
  '- effect 只记**效果**（情绪推动 emotion／表达风格 style 的**描述**，如"被逗乐"），不是指令、不写"该怎么接"；',
  '- 同一说法再出现用 propose_revision（沿革，不覆盖）；允许矛盾，不做择一；',
  '- **表里的条目写错了**（forms 拼错、说法其实不是这个意思、把事实当成了说法）⇒ propose_correction；',
  '  `form` 必须是表里已有的说法（定位用），改后的说法写 `forms`，读法写 `read`——旧读法进沿革，不删；',
  '- **整条不该在这张表里**（人名、事件、只出现过一次的普通话）⇒ propose_retire；撤掉不删（留痕），但也**不再被认**；',
  '- 改和撤都只能针对**表里已有的说法**；定位不到会被拒（那就先 propose_entry 或什么都不做）；',
  '不许写时间；不许解释；没有可写的就一行都不输出。',
].join('\n');

/**
 * 跑一轮抄写（产品内，**不派 HTTP**）。调用方不要 await 在对话等待路径上。
 */
export async function runScribeInProduct(
  deps: ScribeInProductDeps,
  materials: { readonly dialogue: readonly string[]; readonly summary: string | null },
): Promise<ScribeInProductReading> {
  const read = readEntries(deps.tableFile);
  const rejectedAll: string[] = [];
  let written = 0;
  let rows = read.entries;
  for (let round = 1; round <= SCRIBE_INPRODUCT_MAX_ROUNDS; round += 1) {
    const suspects = suspectRowsOf(rows);
    const prompt = [
      `【现有表】\n${tableForPrompt(rows)}`,
      suspects.length === 0 ? '' : `【疑似不该在这张表里的条目（请核对，确认是就 propose_retire；不是就留一句 why 不用管）】\n${suspects.join('\n')}`,
      `【这一段对话】\n${materials.dialogue.join('\n')}`,
      `【这一段摘要】\n${materials.summary ?? '（没有）'}`,
      rejectedAll.length === 0 ? '' : `【上一轮被拒的原因】\n${rejectedAll.join('\n')}`,
    ].filter((part) => part !== '').join('\n\n');
    let answer: string;
    try {
      answer = await deps.llm.complete({
        system: SYSTEM,
        messages: [{ role: 'user', content: prompt }],
        deadline: { __kind: 'timestamp', epochSeconds: Math.floor(deps.nowMilliseconds() / 1000) + 120 },
      });
    } catch (error) {
      return { rounds: round, written, rejected: rejectedAll, gap: `模型调用失败：${error instanceof Error ? error.message : String(error)}` };
    }
    const parsed = parseScribeLines(answer);
    if (parsed.requests.length === 0) {
      deps.log?.(`[scribe] 第 ${String(round)} 轮没有提案（坏行 ${String(parsed.errors.length)}）`);
      return { rounds: round, written, rejected: rejectedAll, gap: parsed.errors.length === 0 ? null : parsed.errors.map((e) => e.reason).join('；') };
    }
    const state = { schema: 'cognition-store/v1', slots: { self: [], user: [], world: [] }, entries: rows } as never;
    const applied = applyScribeRequests(state, parsed.requests as readonly ScribeRequest[], {
      nowSeconds: Math.floor(deps.nowMilliseconds() / 1000),
      tableFile: deps.tableFile,
    });
    written += applied.applied.entries.length + applied.applied.revisions.length;
    rejectedAll.push(...applied.rejected.map((row) => row.reason));
    rows = readEntries(deps.tableFile).entries;
    if (applied.wrote) deps.log?.(`[scribe] 第 ${String(round)} 轮落盘：新增 ${String(applied.applied.entries.length)}／沿革 ${String(applied.applied.revisions.length)}／改 ${String(applied.applied.corrections.length)}／撤 ${String(applied.applied.retired.length)}`);
    if (applied.rejected.length === 0) return { rounds: round, written, rejected: rejectedAll, gap: null };
  }
  return { rounds: SCRIBE_INPRODUCT_MAX_ROUNDS, written, rejected: rejectedAll, gap: rejectedAll.length === 0 ? null : '达到轮次上限仍有被拒请求' };
}
