#!/usr/bin/env node
/**
 * app/verify/check-stage5-undue.mjs —— task-64 补核：`undueSegmentResult` 是否**作为产出读数**在场
 * 单进程；R-009 先断条数；负控制＝拿**旧留档（无该字段）**喂同一判定 ⇒ 必须报「缺字段」。
 * 退出码：0 = 主判定通过 **且** 负控制报出缺字段；1 = 否则。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const OUT = join(APP, 'verify', 'out');
const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  —  ${detail}`); };

/** 判定：留档里的 `undueSegmentResult` 是否为可用读数。返回 {ok, reason} */
function judge(record) {
  const u = record?.undueSegmentResult;
  if (u === undefined || u === null) return { ok: false, reason: '缺字段 undueSegmentResult' };
  const zero = u.declaredDurationHours < 24
    && u.boundariesCrossedInSegment === 0 && u.triggerCountInSegment === 0 && u.diaryEntriesCreatedInSegment === 0;
  const one = u.continuedHours === 24 - u.declaredDurationHours
    && u.boundariesCrossedAfterContinue === 1 && u.triggerCountAfterContinue === 1;
  if (!zero) return { ok: false, reason: `6h 段读数不符：${JSON.stringify(u)}` };
  if (!one) return { ok: false, reason: `续推段读数不符：${JSON.stringify(u)}` };
  return { ok: true, reason: JSON.stringify(u) };
}

const NEW = JSON.parse(readFileSync(join(OUT, 'rec-s5-4.json'), 'utf8'));
const OLD = JSON.parse(readFileSync(join(OUT, 'rec-s5-1.json'), 'utf8'));
if ((NEW.triggers ?? []).length === 0) { console.log('INVALID  task-64 补核 — triggers 解析 0 条 ⇒ 该轮判定为【无效】(R-009)'); process.exit(1); }
console.log(`GUARD    新留档 triggers=${NEW.triggers.length} 条／diary=${NEW.diary.length} 条；旧留档 triggers=${(OLD.triggers ?? []).length} 条（单位：条）⇒ 该轮有效`);

const jn = judge(NEW);
report('1 留档含 undueSegmentResult 且 6h ⇒ 0／续推 18h ⇒ 1（产出读数）', jn.ok, jn.reason);
report('3 既有 4 次触发与相邻 86400s 间隔不变',
  NEW.triggerCount === 4 && NEW.triggers.length === 4
  && NEW.triggers.slice(1).every((t, i) => t.atEpochSeconds - NEW.triggers[i].atEpochSeconds === 86400)
  && NEW.diary.length === OLD.diary.length,
  `triggerCount=${NEW.triggerCount}；间隔=${NEW.triggers.slice(1).map((t, i) => t.atEpochSeconds - NEW.triggers[i].atEpochSeconds).join(',')}；diary ${OLD.diary.length}→${NEW.diary.length}`);

// 负控制：旧留档（无该字段）喂同一判定 ⇒ 必须报「缺字段」
const jo = judge(OLD);
report('负控制 旧留档（无该字段）喂同一判定 ⇒ 报「缺字段」', jo.ok === false && /缺字段/.test(jo.reason), jo.reason);

console.log(`[summary] FAIL 项 = ${fails.length === 0 ? '无' : fails.join(' | ')}`);
process.exitCode = fails.length === 0 ? 0 : 1;
