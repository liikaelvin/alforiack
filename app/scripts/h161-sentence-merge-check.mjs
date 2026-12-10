#!/usr/bin/env node
/**
 * app/scripts/h161-sentence-merge-check.mjs —— **RETIRED by H168**（不静默删除：本件保留为退役登记）
 *
 * H161 的 8 条不回归点全部测的是 `layers.ts:growSameSceneSentences` 的「并入优先」判据
 * （member-covered／scene-touch／成员数最少宿主…）。H168 把整句层换成**事件点**
 * （`app/src/core/subconscious/event-points.ts:growSceneEvents`），那套判据连同实现一起退役，
 * 旧断言在新语义下**没有对应对象**（不是「不想测」，是判据本身没了）。
 *
 * 替代关系（逐条见 `app/reports/h168-event-points.md` §3）：
 *   C1 新建正当性          → h168 C1／C4（起承合与日常兜底都要真的出点）
 *   C2 member-covered      → 无对应：事件点不再「并入既有整句点」（每云事件由成员集派生）
 *   C3 幂等                → h168 C5（重算两次 ⇒ id 集逐字相同、读数 exists）
 *   C4 created             → h168 C1
 *   C5 选择序（成员数最少）→ 无对应：不再有「多宿主择优」
 *   C6 不限情景            → 无对应：事件只在云内切（`describeSceneEvents` 按 `Scene.detailIds`）
 *   C7 共享细节            → h168 C3（每云 ≤5 ＋ 被挤掉的成员并入幸存事件，覆盖不丢）
 *   C8 触点相交不许并      → 无对应：不再按触点并点
 *
 * 本件现在只做一件事：**证明旧判据真的退役了**（旧导出不存在），防止有人悄悄把两套实现又接回去。
 * 用法：node app/scripts/h161-sentence-merge-check.mjs；退出码 0＝退役状态正确。
 */
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const layers = await import(dist('core/subconscious/layers.js'));
const eventPoints = await import(dist('core/subconscious/event-points.js'));

const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`);
}

check('旧整句层生长函数已退役（layers.growSameSceneSentences 不存在）', typeof layers.growSameSceneSentences === 'undefined');
check('旧并入读数枚举已退役（layers.SENTENCE_MERGE_WHYS 不存在）', typeof layers.SENTENCE_MERGE_WHYS === 'undefined');
check('事件点生长函数在位（event-points.growSceneEvents）', typeof eventPoints.growSceneEvents === 'function');

const failed = results.filter((entry) => !entry.ok);
console.log(`\nH161 SENTENCE-MERGE CHECK RETIRED BY H168 ${failed.length === 0 ? 'PASS' : 'FAIL'} ${results.length - failed.length}/${results.length}`);
process.exit(failed.length === 0 ? 0 : 1);
