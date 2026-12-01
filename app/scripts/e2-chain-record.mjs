#!/usr/bin/env node
/** app/scripts/e2-chain-record.mjs —— E2 建档链 **S1–S8 一次走链** ＋ 记录组装（纯计算，无写盘）
 * 一只预设（类 C1）× 样例档案 → S1 机检 → S2 编译（证据）→ S4 查表接线 → S7 落产出 → S8 雷达图摘录。
 * **只搬不算**：S5／S6 未实现 ⇒ 不产生偏移、不合成，29 行是「缺省值」不是「初始数值」。
 * 无时间戳／无随机／无模型调用 ⇒ 同输入必得同字节（写盘与比对在 `e2-chain-run.mjs`）。
 * `presetLibrary` 只作溯源：本件读 `s4Table`（其生成源），不直接读它。 */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const at = (path) => new URL(`../${path}`, import.meta.url).href;
const abs = (path) => join(ROOT, path);
const CLASS = 'C1';
const FILES = { archive: 'app/data/archive.sample.json', extraction: 'app/data/extraction.sample-recorded.json', parameters: 'app/data/parameters.json', s4Table: 'app/data/s4-defaults.json', presetLibrary: 'app/data/preset-library.json' };
const { compileChain, PRODUCTION_COUNT } = await import(at('dist/core/compile/index.js'));
const { readArchiveJsonFile, readExtractionFile, readParametersFile } = await import(at('dist/adapters/compile-inputs.js'));
const { s4ClassDefaults, wireS4Defaults } = await import(at('dist/core/init/s4-defaults.js'));
const { readS4Table } = await import(at('src/core/init/s4-defaults-load.mjs'));
const { PARAM_RANGE_BANDS, PARAM_RANGE_GAPS } = await import(at('dist/core/compile/param-ranges.js'));
const { groupViews } = await import(at('dist/adapters/radar-groups.js'));
const sha16 = (path) => createHash('sha256').update(readFileSync(abs(path))).digest('hex').slice(0, 16).toUpperCase();
/** 走一遍链（任何一步抛错都原样上抛，由判据脚本记为失败）。 */
export function run(classId = CLASS) {
  const output = compileChain({ archive: readArchiveJsonFile(abs(FILES.archive)), extraction: readExtractionFile(abs(FILES.extraction)), registry: readParametersFile(abs(FILES.parameters)), independentSetCount: PRODUCTION_COUNT });
  const s4 = s4ClassDefaults(readS4Table(), classId);
  const init = wireS4Defaults(output, s4);
  const groups = groupViews(PARAM_RANGE_BANDS, PARAM_RANGE_GAPS);
  const kind = (k) => output.items.filter((item) => item.kind === k).length;
  const hang = init.filter((row) => row.value === null).map((row) => row.index);
  const verdicts = output.checks.filter((c) => ['T3', 'T5', 'T6', 'T7'].includes(c.id)).map((c) => `${c.id}=${c.status}`).join('／');
  const steps = [
    { id: 'S1', name: '用户给出角色档案', status: 'done', detail: `档案机检 ${output.archiveCheck.status}（必需区块／§2.7①／称呼三路）；缺项 ${output.archiveCheck.findings.length}` },
    { id: 'S2', name: '抽取：档案 → 证据＋三件', status: 'done', detail: `证据项 ${kind('evidence')}；${verdicts}` },
    { id: 'S3', name: '判定她属于哪一类', status: 'given', detail: `未实现（G-008：原型集合与距离函数未载）⇒ 本记录用**给定类 ${classId}**，不是判定所得` },
    { id: 'S4', name: '查表：类型 → 29 项默认值', status: 'done', detail: `槽 ${s4.slots.length}；有值 ${init.length - hang.length}；挂起 ${hang.length}（idx ${hang.join('／')}，值仍 null）` },
    { id: 'S5', name: '换算：三件 → 偏移量', status: 'not-implemented', detail: '未实现（G-012／Q-004）⇒ 本记录无偏移量，不自造、不以 0 顶替' },
    { id: 'S6', name: '合成：默认值 ＋ 偏移 → 初始数值', status: 'not-implemented', detail: '未实现（G-019 钳制界未载）⇒ 29 行仍是**缺省值**，不是初始数值' },
    { id: 'S7', name: '落状态：编译产出', status: 'done', detail: `项 ${output.items.length}（参数 ${kind('parameter')}／文本 ${kind('text')}／证据 ${kind('evidence')}）；指纹 ${output.fingerprint}；冻结 ${output.freeze.status}` },
    { id: 'S8', name: '注入：状态 → 断面', status: 'excerpt', detail: `雷达图六组：${groups.map((g) => `${g.group}=${g.items.length}项`).join('／')}；位置一律「未定」` },
  ];
  return {
    _meta: { schema: 'e2-chain-run/1', chain: 'S1–S8', classId, generator: 'app/scripts/e2-chain-run.mjs（走链与记录组装在 e2-chain-record.mjs）', checker: 'app/scripts/e2-chain-check.mjs', deterministic: '无时间戳／无随机／无模型调用／无读盘顺序依赖 ⇒ 同输入必得同字节',
      boundary: '样例档案与样例抽取留档（非资产、非模型产出）⇒ 本记录证的是**本地程序段**可复现；AI 抽取段稳定性属另一条判据（G-010）' },
    inputs: Object.fromEntries(Object.entries(FILES).map(([key, path]) => [key, { path, sha256_16: sha16(path) }])),
    steps,
    archiveCheck: { status: output.archiveCheck.status, detail: output.archiveCheck.detail, findings: output.archiveCheck.findings },
    compile: { items: output.items.length, parameters: kind('parameter'), textBlocks: kind('text'), evidence: kind('evidence'), fingerprint: output.fingerprint, freeze: output.freeze,
      checks: output.checks.map((c) => ({ id: c.id, status: c.status, detail: c.detail })), undeterminedCount: output.undetermined.length, counts: output.counts },
    s4Defaults: { classId: s4.classId, slots: init.length, withValue: init.length - hang.length, hungIndices: hang, rows: init },
    radar: { groups: groups.map((g) => ({ group: g.group, items: g.items.length, position: '未定', indices: g.items.map((i) => i.index), zeroNote: g.zeroNote ?? null })),
      note: '位置一律未定：S6 未实现 ⇒ 无初始数值可画；六组按 app/data/parameters.json 的 group 字段，空组如实 0 项' },
  };
}
