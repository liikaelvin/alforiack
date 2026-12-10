#!/usr/bin/env node
/**
 * app/selfcheck/check-partial-10.mjs —— C 类「部分实现」第 10 条（`emo_arousal` 的三个消费者）机检
 * 单进程、零 spawn、只读。被测＝`app/dist/core/numeric/arousal-consumers.js`。
 *
 * **锚定写法（本批新规矩）**：对资产与主表一律用**内容锚**（唯一子串）检索；
 * 行号只出现在注释里，检件不断言行号。资产行号＝`派生量与动力学.md` L159（仅注释）。
 * 主表内容锚＝`唤醒的三个消费者：句长、动作密度、注意力焦点`（主表 `design-code-pending-master.md`）。
 */
const DIST = new URL('../../dist/', import.meta.url);
const ROOT = new URL('../../', import.meta.url);
const SRC = new URL('../../src/', import.meta.url);
const { readFileSync } = await import('node:fs');

let mod;
try {
  mod = await import(new URL('core/numeric/arousal-consumers.js', DIST).href);
} catch (error) {
  console.error(`[check-partial-10] 前置不满足：无法加载 dist（${String(error?.message ?? error)}）；先跑 tsc -p app/tsconfig.build.json`);
  process.exit(2);
}
const { AROUSAL_CONSUMER_COUNT, AROUSAL_CONSUMER_SENTENCE, AROUSAL_CONSUMERS, arousalConsumerOf, arousalConsumerViolations, assertArousalConsumers } = mod;

const results = [];
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail });
const throws = (fn) => {
  try {
    fn();
    return null;
  } catch (error) {
    return String(error?.message ?? error);
  }
};
const clone = (rows) => rows.map((row) => ({ ...row }));

// ── 内容锚：整行检索（不依赖行号） ────────────────────────────
const ASSET_ANCHOR = '它的三个消费者已经在用'; // 唯一子串；整行原文见模块 `AROUSAL_CONSUMER_SENTENCE`
const MASTER_ANCHOR = '唤醒的三个消费者：句长、动作密度、注意力焦点'; // 主表内容锚（不带行号）
const assetText = readFileSync(new URL('../派生量与动力学.md', ROOT), 'utf8');
const anchorHits = assetText.split('\n').filter((line) => line.includes(ASSET_ANCHOR));
const assetSentence = (anchorHits[0] ?? '').trim();
const masterText = readFileSync(new URL('reports/design-code-pending-master.md', ROOT), 'utf8');

// ── P1 恰 3 个 ＋ 名称逐字同序 ──────────────────────────────
const NAMES = ['句长', '动作密度', '注意力焦点'];
check('P1 恰 3 个消费者', AROUSAL_CONSUMERS.length === AROUSAL_CONSUMER_COUNT && AROUSAL_CONSUMER_COUNT === 3, `len=${String(AROUSAL_CONSUMERS.length)}/count=${String(AROUSAL_CONSUMER_COUNT)}`);
check('P1 名称逐字同序', AROUSAL_CONSUMERS.map((row) => row.name).join('/') === NAMES.join('/'), AROUSAL_CONSUMERS.map((row) => row.name).join('/'));

// ── P2 引文整段＝原句里的「名字(出处标签)」＋ 资产行号 ────────
check('P2 内容锚在资产里唯一（1 行命中）', anchorHits.length === 1, `hits=${String(anchorHits.length)}`);
check('P2 模块原句＝内容锚所在整行', AROUSAL_CONSUMER_SENTENCE === assetSentence && assetSentence.length > 0, `module=${AROUSAL_CONSUMER_SENTENCE}`);
for (const row of AROUSAL_CONSUMERS) {
  const segment = `${row.name}(${row.where})`;
  check(`P2 引文整段 ${row.name}`, row.quote === segment && assetSentence.includes(segment), `quote=${row.quote}`);
  check(`P2 资产行号 ${row.name}`, /^L\d+$/.test(row.source), row.source);
}

// ── P3 主表行按内容锚可检索（不绑行号） ─────────────────────
check('P3 主表行可检索（内容锚）', masterText.includes(MASTER_ANCHOR), 'master-hit');

// ── P4 行为：名册查询三命中 ─────────────────────────────────
check('P4 三名各命中', NAMES.every((name) => arousalConsumerOf(name).name === name), 'by-name');

// ── P5 真名册零违例 ＋ 不断言失败 ───────────────────────────
check('P5 真名册违例 0 条', arousalConsumerViolations().length === 0, JSON.stringify(arousalConsumerViolations()));
check('P5 assert 对真名册不抛', throws(() => assertArousalConsumers()) === null, 'no-throw');

// ── P6 写入口仍恰 5 条 ＋ 新件写盘符号 0 ────────────────────
const uiApi = readFileSync(new URL('adapters/ui-api.ts', SRC), 'utf8');
const writeActions = /^export const WRITE_ACTIONS.*?=\s*\[([^\n]*)\]/m.exec(uiApi);
const writeCount = writeActions === null ? -1 : (writeActions[1].match(/'POST /g) ?? []).length;
check('P6 写入口仍恰 5 条', writeCount === 5, `写入口=${String(writeCount)}`);
const mine = readFileSync(new URL('core/numeric/arousal-consumers.ts', SRC), 'utf8');
check('P6 新件写盘符号 0', !/node:fs|writeFileSync|appendFileSync|mkdirSync/.test(mine), 'no-write');

// ── 负控制（必须真抛错，且点中该条） ───────────────────────
const nc1 = throws(() => assertArousalConsumers(clone(AROUSAL_CONSUMERS).slice(0, 2)));
check('NC1 砍成 2 个 ⇒ 抛且点「恰 3 个」', nc1 !== null && nc1.includes('恰 3 个'), `msg=${nc1}`);
const nc2 = throws(() => { const rows = clone(AROUSAL_CONSUMERS); [rows[0], rows[1]] = [rows[1], rows[0]]; assertArousalConsumers(rows); });
check('NC2 次序对调 ⇒ 抛且点「名称或次序」', nc2 !== null && nc2.includes('名称或次序'), `msg=${nc2}`);
const nc3 = throws(() => { const rows = clone(AROUSAL_CONSUMERS); rows[2].where = '8.9'; rows[2].quote = '注意力焦点(8.9)'; assertArousalConsumers(rows); });
check('NC3 出处标签改写 ⇒ 抛且点「不在原句里」', nc3 !== null && nc3.includes('不在原句里'), `msg=${nc3}`);
const nc4 = throws(() => { const rows = clone(AROUSAL_CONSUMERS); rows[0].quote = '句长(3.1)、动作密度(3.2)'; assertArousalConsumers(rows); });
check('NC4 引文拼接 ⇒ 抛且点「必须整段」', nc4 !== null && nc4.includes('必须整段'), `msg=${nc4}`);
const nc5 = throws(() => arousalConsumerOf('呼吸'));
check('NC5 表外名 ⇒ 抛且点「不是 emo_arousal 的消费者」', nc5 !== null && nc5.includes('不是 emo_arousal 的消费者'), `msg=${nc5}`);
const nc6 = throws(() => arousalConsumerOf('句长', [...clone(AROUSAL_CONSUMERS), clone(AROUSAL_CONSUMERS)[0]]));
check('NC6 重复登记 ⇒ 抛且点「重复登记」', nc6 !== null && nc6.includes('重复登记'), `msg=${nc6}`);
const nc7 = throws(() => { const rows = clone(AROUSAL_CONSUMERS); rows[1].source = ''; assertArousalConsumers(rows); });
check('NC7 缺资产行号 ⇒ 抛且点「trace 断开」', nc7 !== null && nc7.includes('trace 断开'), `msg=${nc7}`);
const nc9 = arousalConsumerViolations([]);
check('NC9 空名册 ⇒ 报「恰 3 个」', nc9.some((line) => line.includes('恰 3 个')), JSON.stringify(nc9));

// ── NC8 负控制的负控制：合法克隆必须零违例（防「一律报错」假阳性） ──
const good = clone(AROUSAL_CONSUMERS);
check('NC8 合法克隆违例 0（反空跑）', arousalConsumerViolations(good).length === 0 && throws(() => assertArousalConsumers(good)) === null, 'violations=0');

const failed = results.filter((row) => !row.ok);
for (const row of results) console.log(`${row.ok ? 'PASS' : 'FAIL'} ${row.name} —— ${row.detail}`);
const messages = [nc1, nc2, nc3, nc4, nc5, nc6, nc7];
console.log(`[check-partial-10] 负控制报错文本种类=${String(new Set(messages).size)}/7`);
console.log(`[check-partial-10] ${results.length - failed.length}/${results.length} 通过`);
process.exit(failed.length === 0 ? 0 : 1);
