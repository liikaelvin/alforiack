#!/usr/bin/env node
/**
 * app/scripts/h191-event-wire-check.mjs —— 〔H191·evw〕事件层接线的自验脚本（本单判据 ①–⑤ 逐条跑）。
 *
 * 用法：`node app/scripts/h191-event-wire-check.mjs`（cwd 任意；先跑 tsc 出 `app/dist`）。
 * 只读既有件、只写 `_tmp/h191/`（状态夹具）；不碰 `app/runtime/**`、不调模型、不读时钟。
 *
 * 夹具怎么来（**不猜**）：`h129-2577..2604` 的 28 句原文与 `t` 逐字取自 `_tmp/h158/corpus-A-final`，
 * 情景按 H176 的同一份 corpus 编号（`sc-0586` 装 2577–2592、`sc-0587` 装 2593–2604）写进 `Store.scenes`。
 * 本件只验**接线**（重放＋写回），情景判据归 `scene-scope.ts`（H176 已验收，本件不重判）。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const at = (p) => pathToFileURL(path.join(ROOT, 'app/dist', p)).href;
const { rebuildEventLayer } = await import(at('core/subconscious/event-wire.js'));
const { wireTurnEnd } = await import(at('core/subconscious/turn-write.js'));
const { readSubconsciousState } = await import(at('core/subconscious/state-file.js'));
const stateFile = await import(at('core/subconscious/state-file.js'));
const { nounFormsOf } = await import(at('core/subconscious/topic-index.js'));
const { posByForm, loadTokenDictionary } = await import(at('core/subconscious/token-dictionary.js'));
const { loadGrowthParams } = await import(at('core/memory/growth.js'));
const { decideSceneOpen, inferSceneScope } = await import(at('core/subconscious/scene-scope.js'));

const posOf = posByForm(loadTokenDictionary(path.join(ROOT, 'app/data/token-dictionary.json')));
const nounsOf = (text) => nounFormsOf([text], posOf);
const TMP = path.join(ROOT, '_tmp/h191');
fs.mkdirSync(TMP, { recursive: true });

let bad = 0;
const check = (name, ok, detail) => {
  if (!ok) bad += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` :: ${detail}`}`);
};
const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

// ── 语料：全库（21 批）按 id 排序；同 H176 的场次编号口径产出声景 id ──────────────────────
const dir = process.env.EVENT_CORPUS_DIR !== undefined ? process.env.EVENT_CORPUS_DIR : path.join(ROOT, '_tmp/h158/corpus-A-final');
const raw = [];
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.jsonl')).sort()) {
  for (const line of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) if (line.trim()) raw.push(JSON.parse(line));
}
let no = 0;
let prev = null;
const sentences = [];
for (const s of raw) {
  const sc = inferSceneScope(s.text, s.t, prev);
  const d = decideSceneOpen({ hasPrevious: prev !== null, dayBoundariesCrossed: 0, onlineResumed: false, sleptSince: false, sceneScope: sc });
  if (d.rule.startsWith('new-scene')) no += 1;
  sentences.push({ id: s.id, sceneId: `sc-${String(no).padStart(4, '0')}`, t: s.t, text: s.text, speaker: s.speaker });
  prev = { text: s.text, t: s.t };
}

/** 由句子清单造一份**旧库**状态（四键 Store：无 `events`／`expectations` 键；台账空）。 */
function legacyStateJson(list) {
  const scenes = [];
  const sceneOf = new Map();
  for (const s of list) {
    let scene = sceneOf.get(s.sceneId);
    if (scene === undefined) {
      scene = { id: s.sceneId, opensAt: s.t, marks: [], detailIds: [] };
      sceneOf.set(s.sceneId, scene);
      scenes.push(scene);
    }
    scene.detailIds.push(s.id);
  }
  return {
    schema: 'subconscious-state/v1',
    store: {
      details: list.map((s) => ({ id: s.id, text: s.text, t: s.t, speaker: s.speaker, senseGroupIds: [] })),
      senseGroups: [],
      points: [],
      scenes,
    },
    readability: { records: [], activatedThisDay: [] },
    settledAt: null,
  };
}

const window26 = sentences.filter((s) => {
  const n = Number(s.id.slice('h129-'.length));
  return s.id.startsWith('h129-') && n >= 2577 && n <= 2604;
});
const windowFile = path.join(TMP, 'state-window.json');
fs.writeFileSync(windowFile, `${JSON.stringify(legacyStateJson(window26), null, 2)}\n`);
const fullFile = path.join(TMP, 'state-full.json');
fs.writeFileSync(fullFile, `${JSON.stringify(legacyStateJson(sentences), null, 2)}\n`);

// ── ① 案例对齐：h129-2577..2604 重放 ⇒ 3 事件 ＋ 2 期待（与 H176 `_tmp/h176/events-window.json` 逐字对） ──
const legacy = readSubconsciousState(windowFile);
check('④ 旧库读入不抛（无 events 键）', legacy.store.events === undefined, `keys=${Object.keys(legacy.store).join(',')}`);
const windowReplay = rebuildEventLayer(legacy.store, { nounsOf });
const expected = JSON.parse(fs.readFileSync(path.join(ROOT, '_tmp/h176/events-window.json'), 'utf8'));
check('① 案例事件数＝3', windowReplay.reading.eventCount === 3, `events=${windowReplay.reading.eventCount}`);
check('① 案例期待数＝2', windowReplay.reading.expectationCount === 2, `expectations=${windowReplay.reading.expectationCount}`);
check('① 事件逐字对齐 H176', JSON.stringify(windowReplay.store.events) === JSON.stringify(expected),
  JSON.stringify(windowReplay.store.events).slice(0, 120));
console.log(`   events   = ${windowReplay.store.events.map((e) => `${e.id}[${e.sentenceIds[0]}..${e.sentenceIds.at(-1)}]`).join(' | ')}`);
console.log(`   expectations = ${windowReplay.store.expectations.map((x) => `${x.id}(${x.eventId})`).join(' | ')}`);

// ── ③ 不跨情景：逐事件 sceneId 唯一（违例 0） ────────────────────────────────────────
const sceneOfId = new Map();
for (const scene of legacy.store.scenes) for (const id of scene.detailIds) sceneOfId.set(id, scene.id);
let sceneViolations = 0;
for (const event of windowReplay.store.events) {
  const scenes = new Set(event.sentenceIds.map((id) => sceneOfId.get(id)));
  if (scenes.size !== 1 || [...scenes][0] !== event.sceneId) sceneViolations += 1;
}
check('③ 事件不跨情景（违例 0）', sceneViolations === 0, `violations=${sceneViolations}`);

// ── ④ 旧库兼容（写完事件数 > 0）＋ ⑤ 无新落盘字段（连跑两次，逐字相同） ─────────────────
// 仪器自装落盘口（`installSubconsciousIo`；本文件是仪器，用 node:fs 充当装配点写口）。
stateFile.installSubconsciousIo({
  writeMemoryState: (file, text) => {
    fs.writeFileSync(file, text, 'utf8');
    return { kind: 'memory', path: file, chars: text.length, seq: null };
  },
  appendWireLog: (file, text) => {
    fs.appendFileSync(file, text, 'utf8');
    return { kind: 'wire-log', path: file, chars: text.length, seq: null };
  },
  appendShadowLog: (file, text) => {
    fs.appendFileSync(file, text, 'utf8');
    return { kind: 'shadow-log', path: file, chars: text.length, seq: null };
  },
});
const wire = (sentencesIn) => wireTurnEnd({
  stateFile: windowFile,
  now: 1782490800,
  sentences: sentencesIn,
  interrupted: false,
  activatedThisRound: [],
  growthParams: loadGrowthParams(path.join(ROOT, 'app/data/growth-params.json')),
  eventNounsOf: nounsOf,
});
wire([]);
const first = readSubconsciousState(windowFile);
const hash1 = sha256(JSON.stringify({ events: first.store.events, expectations: first.store.expectations }));
check('④ 旧库重放后事件数 > 0', (first.store.events ?? []).length > 0, `events=${(first.store.events ?? []).length}`);
wire([]);
const second = readSubconsciousState(windowFile);
const hash2 = sha256(JSON.stringify({ events: second.store.events, expectations: second.store.expectations }));
check('② 幂等：两轮 events/expectations 逐字相同', hash1 === hash2, `sha256(1)=${hash1} sha256(2)=${hash2}`);

const disk = JSON.parse(fs.readFileSync(windowFile, 'utf8'));
const stateKeys = Object.keys(disk).sort().join(',');
const storeKeys = Object.keys(disk.store).sort().join(',');
check('⑤ 状态文件键集不变（恰四键）', stateKeys === 'readability,schema,settledAt,store', stateKeys);
check('⑤ Store 键集＝既有可选键集（无新增）',
  storeKeys === 'details,events,expectations,points,scenes,senseGroups,topics', storeKeys);

// ── 注入缺失 ⇒ 抛并点名（不自造空实现） ──────────────────────────────────────────────
let thrown = null;
try { rebuildEventLayer(legacy.store, {}); } catch (error) { thrown = String(error && error.message); }
check('注入缺失 ⇒ 抛并点名 事件层.nounsOf', thrown !== null && thrown.includes('事件层.nounsOf'), thrown ?? 'no-throw');

// ── 规模对齐：全库重放（H176 验收的 685） ───────────────────────────────────────────
const fullLegacy = readSubconsciousState(fullFile);
const t0 = Date.now();
const fullReplay = rebuildEventLayer(fullLegacy.store, { nounsOf });
const fullMs = Date.now() - t0;
console.log(`   全库重放：sentences=${fullReplay.reading.replayedSentenceCount} skipped=${fullReplay.reading.skippedWithoutSceneCount} events=${fullReplay.reading.eventCount} expectations=${fullReplay.reading.expectationCount} ms=${fullMs}`);
check('规模：全库事件数＝685（H176 验收数，逐数对齐）', fullReplay.reading.eventCount === 685,
  `events=${fullReplay.reading.eventCount} expectations=${fullReplay.reading.expectationCount}`);

// ── 导出：全库事件（供主旨微调造数据；只导出，不改切分逻辑） ─────────────────────────
{
  const byId = new Map(fullLegacy.store.details.map((d) => [d.id, d]));
  const dump = {
    eventCount: fullReplay.reading.eventCount,
    expectationCount: fullReplay.reading.expectationCount,
    events: fullReplay.store.events.map((ev) => ({
      id: ev.id,
      sceneId: ev.sceneId,
      state: ev.state,
      startAt: ev.startAt,
      endAt: ev.endAt,
      topicKey: ev.topicKey ?? null,
      sentenceCount: ev.sentenceIds.length,
      text: ev.sentenceIds.map((sid) => {
        const d = byId.get(sid);
        if (d === undefined) throw new Error(`导出：事件 ${ev.id} 的句子 ${sid} 不在 details 里`);
        return { id: sid, t: d.t, speaker: d.speaker, text: d.text };
      }),
    })),
    expectations: fullReplay.store.expectations ?? [],
  };
  const outFile = path.join(ROOT, '_tmp/h195/events-full.json');
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, `${JSON.stringify(dump)}
`, 'utf8');
  console.log(`   已导出 ${dump.events.length} 个事件 ⇒ ${outFile}`);
}

console.log(bad === 0 ? 'H191 EVENT WIRE PASS' : `H191 EVENT WIRE FAIL (${bad})`);
process.exit(bad === 0 ? 0 : 1);
