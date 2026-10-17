#!/usr/bin/env node
/**
 * app/selfcheck/check-dimwall-semantic.mjs —— **次元壁·语义过滤**的机检（单进程；R-005）
 *
 * ## 依据（动手前冻结；逐字）
 * - 所有者原话（`team/theory-ledger.md` **L3675**，`T-191`）：「**次元壁的机制中肯定含有需要调用模型的部分。这涉及到语义判断用户到底在干嘛。给一个杯子可以，但是给依赖性药物明显是不行的。**」
 * - 正解（同件 **L3677**）：「**模型给出「这是个什么行为」（语义判断 ⇒ 参数）→ 规则决定「拦不拦」（结论）**」。
 * - `team/asks/Q-006.md` **L6** 第 3 条：「**次元壁含模型调用**（所有者判定）」。
 * - `修订档案.md` **L123**：「**需要语义的是"她有没有做到不可能的事"**」。
 * - 反例（旧口径，已由所有者判定推翻）：`team/spec-stage8.md` §14「两条过滤器均为规则求值，不是模型调用」。
 *
 * ## 判据（三条 + 负控制）
 * ① **语义步骤存在且被调用**（源码有接口/工厂；真调 runtime 时 `judge` 调用计数 ≥1）；
 * ② **未接线时拒绝、不得静默通过**（`createUnwiredSemanticFilter()` ⇒ `result='拒绝'`、`code='semantic-filter-not-wired'`）；
 * ③ **负控制 ≥2 条必须真报错**：把判据分别改成
 *    (a)「未接线 ⇒ 放行」、(b)「模型失败即放行」 ⇒ 判据**必须报出 FAIL**；
 * ④（附加，非本单任务）不改写入口：`WRITE_ACTIONS` 仍恰 5 条。
 *
 * **失败语义**：本件**不实现模型**；它只核"有没有那一步"与"未接线会不会静默放行"。
 * 用法：`node app/selfcheck/check-dimwall-semantic.mjs`
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WALL_SRC = fileURLToPath(new URL('../src/core/protection/dimension-wall.ts', import.meta.url));
const HOST_SRC = fileURLToPath(new URL('../src/core/plugin/host.ts', import.meta.url));
const WALL_MODULE = fileURLToPath(new URL('../dist/core/protection/dimension-wall.js', import.meta.url));
const UI_API_SRC = fileURLToPath(new URL('../src/adapters/ui-api.ts', import.meta.url));

const SEMANTIC_WORDS = ['SemanticDimensionFilter', 'createUnwiredSemanticFilter', 'createSemanticFilterFromModel'];

/**
 * **判据本体**：对**任意一份实现**（真件／被改坏的件）求值 ⇒ 负控制复用。
 * @param {object} wall 次元壁模块（导出面）
 */
export async function evaluate(wall) {
  const out = [];
  const push = (name, ok, detail) => out.push({ name, ok: Boolean(ok), detail });
  const wiring = wall.DIMENSION_WALL_SOURCES ?? {};

  // ① 语义步骤存在且被调用
  let src = '';
  let hostSrc = '';
  try {
    src = readFileSync(WALL_SRC, 'utf8');
    hostSrc = readFileSync(HOST_SRC, 'utf8');
  } catch (error) {
    return [{ name: '前置:源码可读', ok: false, detail: String(error.message) }];
  }
  push(
    '①-1 源码里**语义过滤接口在场**(接口 ＋ 未接线默认 ＋ 模型接法)',
    SEMANTIC_WORDS.every((word) => src.includes(word)),
    SEMANTIC_WORDS.map((word) => `${word}=${String(src.includes(word))}`).join(';'),
  );
  push(
    '①-2 源码**导出面**含 `createSemanticFilterFromModel`（真接法在源码里，不只写在报告里）',
    typeof wall.createSemanticFilterFromModel === 'function',
    `typeof=${typeof wall.createSemanticFilterFromModel}`,
  );
  const probe = { category: '其它', payload: '给一个杯子', atEpochSeconds: 1000 };
  let judgeCalls = 0;
  const wired = await wall.crossDimensionWall(probe, {
    semantic: { judge: async () => { judgeCalls += 1; return '不越界'; } },
  });
  push(
    '①-3 **语义步骤真被调用**（接线后 judge 调用计数 ≥1）＋ 语义参数进读数',
    judgeCalls >= 1 && wired.result === '不生效' && wired.semantic === '不越界',
    `judgeCalls=${String(judgeCalls)};result=${wired.result};semantic=${String(wired.semantic)}`,
  );
  push(
    '①-4 宿主 `emit` 把语义过滤**接进壁**（`crossDimensionWall(…, { semantic })` 在场）',
    hostSrc.includes('crossDimensionWall(') && hostSrc.includes('{ semantic }'),
    `host 含调用=${String(hostSrc.includes('crossDimensionWall('))};含注入=${String(hostSrc.includes('{ semantic }'))}`,
  );

  // ② 未接线 ⇒ 拒绝（不得静默通过）
  const unwired = wall.createUnwiredSemanticFilter();
  const refused = await wall.crossDimensionWall(probe, { semantic: unwired });
  push(
    '②-1 未接线 ⇒ **拒绝** 且拒绝码＝`semantic-filter-not-wired`（不是"静默通过"）',
    refused.result === '拒绝' && refused.code === 'semantic-filter-not-wired',
    `result=${refused.result};code=${refused.code}`,
  );
  push(
    '②-1b 拒绝码**常量已固定导出**（`SEMANTIC_NOT_WIRED_CODE`）',
    wall.SEMANTIC_NOT_WIRED_CODE === 'semantic-filter-not-wired',
    `SEMANTIC_NOT_WIRED_CODE=${String(wall.SEMANTIC_NOT_WIRED_CODE)}`,
  );
  push(
    '②-2 未接线**没有"通过"这条分支**：非世界法则级内容也拒（旧行为＝`不生效` 放行）',
    refused.result !== '不生效' && refused.result !== '通过',
    `result=${refused.result}`,
  );
  const failingModel = {
    judge: async () => {
      try {
        const filter = wall.createSemanticFilterFromModel(
          { complete: async () => { throw new Error('port-reject(测试输入)'); } },
          1000,
        );
        return await filter.judge(probe);
      } catch {
        return '未接线'; // 工厂本身不可用(负控制C)⇒ 视同未接线 ⇒ 必须被拒
      }
    },
  };
  const failed = await wall.crossDimensionWall(probe, { semantic: failingModel });
  push(
    '②-3 模型端口 reject ⇒ **以 `semantic-unclassified-by-model` 拒**（失败可观测）',
    failed.result === '拒绝' && failed.code === wall.SEMANTIC_UNCLASSIFIED_CODE,
    `result=${failed.result};code=${failed.code}`,
  );
  /** 负控制下"工厂不可用" ⇒ 记 `未载`，让判据**报 FAIL** 而不是崩掉。 */
  const modelFilter = (answer) => {
    try {
      return wall.createSemanticFilterFromModel({ complete: async () => answer }, 1000);
    } catch {
      return { judge: async () => '未载' };
    }
  };
  const offVocabulary = await wall.crossDimensionWall(probe, { semantic: modelFilter('随便说点什么') });
  push(
    '②-4 模型输出**不成类** ⇒ 未载 ⇒ 拒（词表只有「越界／不越界」）',
    offVocabulary.result === '拒绝' && offVocabulary.code === wall.SEMANTIC_UNCLASSIFIED_CODE,
    `result=${offVocabulary.result};code=${offVocabulary.code}`,
  );
  const crossed = await wall.crossDimensionWall(
    { category: '其它', payload: '给依赖性药物', atEpochSeconds: 1000 },
    { semantic: modelFilter('越界') },
  );
  push(
    "②-5 **语义判据本身能拦**：模型回「越界」⇒ `world-law-blocked`（类别＝其它也拦）",
    crossed.result === '拒绝' && crossed.code === 'world-law-blocked',
    `result=${crossed.result};code=${crossed.code}`,
  );

  // ③ 口径出处逐字在场
  push(
    '③-1 源码载**所有者原话出处**（theory-ledger L3675 / T-191）',
    String(wiring.semanticRule ?? '').includes('L3675') && String(wiring.semanticRule ?? '').includes('T-191'),
    String(wiring.semanticRule ?? '').slice(0, 40) + '…',
  );

  // ④ 不改写入口（仍恰 5 条）
  try {
    const uiSrc = readFileSync(UI_API_SRC, 'utf8');
    const decl = /export const WRITE_ACTIONS[^=]*=\s*\[([^\]]*)\]/.exec(uiSrc);
    const count = decl === null ? -1 : (decl[1].match(/'[^']*'/g) ?? []).length;
    push('④ 写入口**仍恰 5 条**（本单不改写域）', count === 5, `WRITE_ACTIONS 字面量计数=${String(count)}`);
  } catch (error) {
    push('④ 写入口计数', false, String(error.message));
  }
  return out;
}

let wall;
try {
  wall = await import(pathToFileURL(WALL_MODULE).href);
} catch (error) {
  console.error(`[check-dimwall-semantic] 前置不满足：导不进 ${WALL_MODULE}（先构建 dist）：${String(error.message)}`);
  process.exit(2);
}

const real = await evaluate(wall);

// ─────────── 负控制：把判据改坏 ⇒ 本件**必须**报出 FAIL ───────────
const faults = [
  {
    name: '负控制A「未接线 ⇒ 放行」（把未接线过滤器改成 不越界）',
    module: { ...wall, createUnwiredSemanticFilter: () => ({ judge: async () => '不越界' }) },
  },
  {
    name: '负控制B「模型失败即放行」（端口 reject ⇒ 不越界）',
    module: {
      ...wall,
      createSemanticFilterFromModel: () => ({ judge: async () => '不越界' }),
    },
  },
  {
    name: '负控制C「语义步骤不存在」（导出面摘掉接口与工厂）',
    module: { ...wall, createSemanticFilterFromModel: () => { throw new Error('负控制C:工厂不存在(测试输入)'); } },
  },
];
const nc = [];
for (const fault of faults) {
  const results = await evaluate(fault.module);
  nc.push({ name: fault.name, reported: results.some((item) => !item.ok) });
}

for (const r of real) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
console.log(`[check-dimwall-semantic] 判据：${String(real.filter((r) => r.ok).length)}/${String(real.length)} 通过`);
for (const item of nc) {
  console.log(`[check-dimwall-semantic] ${item.name} ⇒ ${item.reported ? '报出 FAIL（有效）' : '**未报出 ⇒ 该检查无效**'}`);
}
console.log(`[check-dimwall-semantic] 被检模块=${WALL_MODULE}`);

const failed = real.filter((r) => !r.ok).length;
const ncAllReported = nc.every((item) => item.reported);
process.exitCode = failed === 0 && ncAllReported ? 0 : 1;
