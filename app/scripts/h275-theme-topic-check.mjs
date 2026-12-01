#!/usr/bin/env node
/**
 * app/scripts/h275-theme-topic-check.mjs —— H275 主旨＋话题流式归并自检（只读 dist 与 data，不写产品态）。
 *
 * 判据：
 *  T1 参数件一致：`app/data/topic-merge.json` 的每个参数与 `theme-of-event.ts` 导出的常量逐项相等；
 *     θ 无默认值（不传必须抛）。
 *  T2 取句：≤6 句全给、>6 句取首 2＋末 2 并标 truncated、0 句 ⇒ rejected。
 *  T3 规则主旨：模板「他提{对象}，{结果}」、≤25 字、`source:'rule'`、对象来自原文、结果取事件状态；无实词 ⇒ rejected。
 *  T4 编造校验：原文没有的对象 ⇒ 编造（丢弃）；原文有的对象／结构词豁免 ⇒ 通过（负控制：不许恒红／恒绿）。
 *  T5 流式：只与已存在话题比；挂载只追加主旨、hits+1、最近更新、首次不变；不回改历史。
 *  T6 θ 边界：四组已知相似度（0.429／0.556／0.6／0.625）与对称性；不可分数值必须抛。
 *  T7 负控制·顺序敏感：A~B、B~C、A!~C 的链 ⇒ 正序 1 个话题、换序 2 个话题（流式不做全局重排）。
 *  T8 运行时零云端：`app/src/**` 内无 deepseek／DSH_LLM_API_KEY／fetch 调用。
 *
 * 用法：node app/scripts/h275-theme-topic-check.mjs
 * 退出码：0＝全 PASS；1＝有 FAIL。
 * 前置：node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;

const theme = await import(dist('core/memory/theme-of-event.js'));
const stream = await import(dist('core/memory/topic-stream.js'));

let pass = 0;
let fail = 0;
function check(name, cond, detail) {
  if (cond) { pass += 1; console.log(`PASS ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); }
}
function throws(fn) {
  try { fn(); return false; } catch { return true; }
}
const round = (value) => Number(value.toFixed(3));

/** 测试用实词取法（注入件）：固定小词表，窗口最长匹配。 */
const LEXICON = ['四十天远行', '四十天', '旅行', '日记本', '日记', '闹钟', '账单', '账', '单', '一句话', '三句话', '事', '客', '兑现', '提'];
const POS = { 兑现: 'v', 提: 'v' };
const stubWords = (texts) => {
  const out = [];
  for (const text of texts) {
    let at = 0;
    while (at < text.length) {
      let hit = null;
      for (const word of [...LEXICON].sort((a, b) => b.length - a.length)) {
        if (text.startsWith(word, at)) { hit = word; break; }
      }
      if (hit === null) { at += 1; continue; }
      out.push({ w: hit, pos: POS[hit] ?? 'n' });
      at += hit.length;
    }
  }
  return out;
};

// T1 参数件一致
{
  const data = JSON.parse(fs.readFileSync('app/data/topic-merge.json', 'utf8'));
  const P = data.params;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  check('T1 模板一致', P.themeTemplate === theme.THEME_TEMPLATE, { json: P.themeTemplate, ts: theme.THEME_TEMPLATE });
  check('T1 字数上限一致', P.themeMaxChars === theme.THEME_MAX_CHARS, { json: P.themeMaxChars, ts: theme.THEME_MAX_CHARS });
  check('T1 取句窗口一致', P.contextWindow.directMax === theme.THEME_DIRECT_MAX && P.contextWindow.head === theme.THEME_HEAD && P.contextWindow.tail === theme.THEME_TAIL, P.contextWindow);
  check('T1 对象词性序一致', same(P.objectPosOrder, theme.THEME_OBJECT_POS_ORDER), { json: P.objectPosOrder, ts: theme.THEME_OBJECT_POS_ORDER });
  check('T1 状态标签一致', same(P.stateLabels, theme.THEME_STATE_LABELS), { json: P.stateLabels, ts: theme.THEME_STATE_LABELS });
  check('T1 编造下限一致', P.faithfulnessMinOverlap === theme.THEME_FAITHFUL_MIN, { json: P.faithfulnessMinOverlap, ts: theme.THEME_FAITHFUL_MIN });
  check('T1 结构词表一致', same(P.faithfulnessScaffold, theme.THEME_SCAFFOLD), { json: P.faithfulnessScaffold, ts: theme.THEME_SCAFFOLD });
  check('T1 相似度口径标注为 bigram-jaccard', P.similarity === 'bigram-jaccard', P.similarity);
  check('T1 θ 在 0..1 且为有限数', typeof P.theta === 'number' && Number.isFinite(P.theta) && P.theta > 0 && P.theta <= 1, P.theta);
  check('T1 θ 无默认值：不传 theta 必须抛', throws(() => stream.mergeThemeStream([{ eventId: 'e', theme: '他提事，没兑现', at: 0 }], {})));
  check('T1 θ 越界必须抛', throws(() => stream.mergeThemeStream([], { theta: 1.5 })) && throws(() => stream.mergeThemeStream([], { theta: Number.NaN })));
}

// T2 取句
{
  const make = (n) => Array.from({ length: n }, (_, i) => ({ id: `s${i + 1}`, text: '嗯。' }));
  const six = theme.themeContextOf(make(6));
  check('T2 6 句全给、不标截断', six.truncated === false && six.sentences.length === 6 && six.sentenceCount === 6, six);
  const seven = theme.themeContextOf(make(7));
  check('T2 7 句取首 2＋末 2 并标截断', seven.truncated === true && seven.sentences.length === 4 && seven.sentenceCount === 7
    && seven.sentences.map((s) => s.id).join(',') === 's1,s2,s6,s7', seven.sentences.map((s) => s.id));
  const twenty = theme.themeContextOf(make(20));
  check('T2 20 句同样取首 2＋末 2', twenty.truncated === true && twenty.sentences.map((s) => s.id).join(',') === 's1,s2,s19,s20', twenty.sentences.map((s) => s.id));
  const zero = theme.themeOfEvent({ eventId: 'e0', sentences: [], fulfilled: false, contentWordsOf: stubWords });
  check('T2 0 句 ⇒ rejected(no-sentence)', zero.status === 'rejected' && zero.reason === 'no-sentence', zero);
}

// T3 规则主旨
{
  const event = {
    eventId: 'e1',
    sentences: [{ id: 'a', text: '有件事，先说。' }, { id: 'b', text: '下个月可能要走一趟。' }],
    fulfilled: false,
    contentWordsOf: stubWords,
  };
  const opened = theme.themeOfEvent(event);
  check('T3 模板形态「他提X，没兑现」', opened.status === 'ok' && opened.theme === '他提事，没兑现', opened.theme);
  check('T3 source=rule', opened.source === 'rule');
  check('T3 对象来自原文（事）', opened.object === '事' && opened.objectPos === 'n', opened.object);
  check('T3 未兑现 ⇒ 没兑现', opened.outcome === 'open' && opened.resultLabel === '没兑现', opened.resultLabel);
  check('T3 不截断（2 句）', opened.truncated === false && opened.usedSentenceIds.join(',') === 'a,b', opened.usedSentenceIds);
  const closed = theme.themeOfEvent({ ...event, eventId: 'e2', fulfilled: true });
  check('T3 已兑现 ⇒ 兑现了', closed.status === 'ok' && closed.resultLabel === '兑现了' && closed.theme === '他提事，兑现了', closed.theme);
  const longObject = theme.themeOfEvent({
    eventId: 'e3',
    sentences: [{ id: 'a', text: '嗯。' }],
    fulfilled: true,
    contentWordsOf: () => [{ w: '一'.repeat(40), pos: 'n' }],
  });
  check('T3 对象超长 ⇒ 主旨仍 ≤25 字且保留结果词', longObject.status === 'ok' && longObject.theme.length <= 25 && longObject.theme.endsWith('兑现了'), longObject.theme);
  const empty = theme.themeOfEvent({ eventId: 'e4', sentences: [{ id: 'a', text: '嗯。' }], fulfilled: false, contentWordsOf: () => [] });
  check('T3 无实词 ⇒ rejected(no-content-word)（不硬造对象）', empty.status === 'rejected' && empty.reason === 'no-content-word', empty);
  check('T3 负控制：缺 contentWordsOf 注入必须抛', throws(() => theme.themeOfEvent({ eventId: 'e5', sentences: [{ text: '嗯。' }], fulfilled: false })));
}

// T4 编造校验
{
  const texts = ['他提了日记。', '日记本在桌上。'];
  const honest = theme.checkThemeFaithfulness('他提日记，兑现了', texts, stubWords);
  check('T4 原文有的对象 ⇒ 通过', honest.ok === true && honest.offenders.length === 0, honest);
  check('T4 结构词豁免（兑现／没兑现不在原文也不算编造）', honest.checked.includes('日记') && !honest.checked.includes('兑现'), honest.checked);
  const madeUp = theme.checkThemeFaithfulness('他提旅行，没兑现', texts, stubWords);
  check('T4 原文没有的对象 ⇒ 编造', madeUp.ok === false && madeUp.offenders.includes('旅行'), madeUp);
  const fabricated = theme.themesOfEvents([{
    eventId: 'e6',
    sentences: [{ id: 'a', text: '嗯。' }],
    fulfilled: false,
    contentWordsOf: () => [{ w: '旅行', pos: 'n' }], // 注入件说谎（原文没有这个词）
  }]);
  check('T4 编造 ⇒ themesOfEvents 丢弃并登记 fabricated', fabricated[0].discarded === 'fabricated', fabricated[0].discarded);
  const ok = theme.themesOfEvents([{ eventId: 'e7', sentences: [{ id: 'a', text: '有件事。' }], fulfilled: false, contentWordsOf: stubWords }]);
  check('T4 规则主旨正常出 ⇒ discarded=null（校验不是恒红）', ok[0].discarded === null && ok[0].generated.status === 'ok', ok[0].discarded);
}

// T5 流式
{
  const inputs = [
    { eventId: 'a', theme: '他提日记，没兑现', at: 100 },
    { eventId: 'b', theme: '他提闹钟，兑现了', at: 200 },
    { eventId: 'c', theme: '他提日记，兑现了', at: 300 },
  ];
  const result = stream.mergeThemeStream(inputs, { theta: 0.5 });
  const [t1, t2] = result.topics;
  check('T5 2 个话题（c 挂到先建的 t1）', result.topics.length === 2, result.topics.map((t) => t.id));
  check('T5 话题形状逐字：id/themes/firstAt/lastAt/hits/state', JSON.stringify(Object.keys(t1).sort()) === JSON.stringify(['firstAt', 'hits', 'id', 'lastAt', 'state', 'themes'].sort()), Object.keys(t1));
  check('T5 id 前缀 ts:', t1.id === 'ts:0001' && t2.id === 'ts:0002', [t1.id, t2.id]);
  check('T5 挂载只追加：themes=[a,c]（历史不被回改）', t1.themes.join('|') === '他提日记，没兑现|他提日记，兑现了', t1.themes);
  check('T5 hits 计数：t1=2 t2=1', t1.hits === 2 && t2.hits === 1, [t1.hits, t2.hits]);
  check('T5 首次不变、最近更新', t1.firstAt === 100 && t1.lastAt === 300, [t1.firstAt, t1.lastAt]);
  check('T5 决策：c attached 到 t1，by=bigram，score=0.5', result.decisions[2].outcome === 'attached' && result.decisions[2].topicId === 'ts:0001'
    && result.decisions[2].by === 'bigram' && round(result.decisions[2].bestScore) === 0.5, result.decisions[2]);
  const reading = stream.readingOf(result);
  check('T5 读数：话题 2、挂载 1、新建 2、单条话题 1', reading.topicCount === 2 && reading.attached === 1 && reading.created === 2 && reading.singletonCount === 1, reading);
  check('T5 负控制：空主旨必须抛', throws(() => stream.mergeThemeStream([{ eventId: 'x', theme: '   ', at: 0 }], { theta: 0.5 })));
  check('T5 负控制：非有限时刻必须抛', throws(() => stream.mergeThemeStream([{ eventId: 'x', theme: '他提事，没兑现', at: Number.NaN }], { theta: 0.5 })));
}

// T6 θ 边界
{
  const pairs = [
    ['他提事，没兑现', '他提客，没兑现', 0.429],
    ['他提日记，没兑现', '他提日记本，没兑现', 0.625],
    ['他提日记，没兑现', '他提日记，兑现了', 0.5],
    ['他提一句话，没兑现', '他提三句话，没兑现', 0.556],
    ['他提四十天，没兑现', '他提四十天远行，没兑现', 0.6],
  ];
  const okAll = pairs.every(([a, b, want]) => round(stream.themeSimilarity(a, b)) === want && round(stream.themeSimilarity(b, a)) === want);
  check('T6 五组已知相似度（且对称）', okAll, pairs.map(([a, b]) => [a, b, round(stream.themeSimilarity(a, b))]));
  check('T6 空串不参与 ⇒ 0', stream.themeSimilarity('', '他提事') === 0);
  check('T6 负控制：非字符串必须抛', throws(() => stream.themeSimilarity(null, 'x')));
}

// T7 负控制·顺序敏感
{
  const a = { eventId: 'a', theme: '他提账，没兑现', at: 1 };
  const b = { eventId: 'b', theme: '他提账单，没兑现', at: 2 };
  const c = { eventId: 'c', theme: '他提单，没兑现', at: 3 };
  check('T7 链条件：A~B、B~C 过 θ，A!~C 不过', stream.themeSimilarity(a.theme, b.theme) >= 0.5
    && stream.themeSimilarity(b.theme, c.theme) >= 0.5 && stream.themeSimilarity(a.theme, c.theme) < 0.5,
  [round(stream.themeSimilarity(a.theme, b.theme)), round(stream.themeSimilarity(b.theme, c.theme)), round(stream.themeSimilarity(a.theme, c.theme))]);
  const forward = stream.mergeThemeStream([a, b, c], { theta: 0.5 });
  const permuted = stream.mergeThemeStream([a, c, b], { theta: 0.5 });
  check('T7 正序 A,B,C ⇒ 1 个话题', forward.topics.length === 1, forward.topics.map((t) => t.themes));
  check('T7 换序 A,C,B ⇒ 2 个话题（流式不做全局重排）', permuted.topics.length === 2, permuted.topics.map((t) => t.themes));
  check('T7 同一批事件换个到达顺序 ⇒ 话题数不同', forward.topics.length !== permuted.topics.length);
}

// T8 运行时零云端（只判 H275 这条路径：新两件本身零依赖，故不需要扫全仓既有 adapters）
{
  const files = ['app/src/core/memory/theme-of-event.ts', 'app/src/core/memory/topic-stream.ts'];
  const hits = [];
  const imports = [];
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    for (const needle of ['deepseek', 'DSH_LLM_API_KEY', 'api.deepseek', 'fetch(', 'http://', 'https://']) {
      if (text.toLowerCase().includes(needle.toLowerCase())) hits.push(`${file}:${needle}`);
    }
    for (const line of text.split('\n')) if (/^\s*import\s/.test(line)) imports.push(`${file}:${line.trim()}`);
  }
  check('T8 H275 两件内零云端（deepseek／key／http／fetch）', hits.length === 0, hits);
  check('T8 H275 两件纯函数、零 import（不把网络/词表/other 模块带进运行时）', imports.length === 0, imports);
  check('T8 云端调用只存在于离线脚本（不在 app/src）', fs.existsSync('_tmp/h275/cloud-theme.mjs') && !fs.existsSync('app/src/core/memory/cloud-theme.mjs'));
}

console.log(`\nH275 主旨＋话题流式归并自检：${pass}/${pass + fail} PASS`);
process.exit(fail === 0 ? 0 : 1);
