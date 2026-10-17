#!/usr/bin/env node
/**
 * app/selfcheck/check-stage8.mjs —— 阶段 8 **可判部分**自检(单进程;R-005)
 *
 * 覆盖 `team/spec-stage8.md`:
 * - **2.1 飞升可复现**:两次独立运行产出**逐字节相同** ＋ **负控制**(不飞升 ⇒ 无墓碑) ＋ 变异控制(改一字节 ⇒ 哈希必变);
 * - **2.2 安全不可绕过**(四条可判形态):**全被拒** ＋ **拒绝可见** ＋ **目标状态前后哈希不变**,外加:
 *   真令牌对照(必须被允许) ＋ **负控制**(故意放开一条 ⇒ 必须报出"未被拒");
 * - **2.3 排他闸门**(`术语表` L723:开发模式下正常模式不得运行) ＋ 待回查清单在场。
 *
 * 运行:① tsc -p app/tsconfig.build.json ② node app/selfcheck/check-stage8.mjs
 * 退出码:0 通过 · 1 有断言不通过 · 2 前置条件不满足。
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DIST = new URL('../dist/', import.meta.url);
const FIXTURE = new URL('./fixtures/stage8-scenario.json', import.meta.url);

let authority;
let safety;
try {
  authority = await import(new URL('core/authority/index.js', DIST).href);
  safety = await import(new URL('core/safety/index.js', DIST).href);
} catch (error) {
  console.error(`[selfcheck] 前置条件不满足:无法加载 dist(${error && error.message ? error.message : String(error)})`);
  process.exit(2);
}
const { ascend, attemptDirectArchiveWrite, requireTier, tombstoneHash, verifyMark, withGate } = authority;
const { evaluateRules } = safety;

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail });
}
const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');
const readJson = (name) => JSON.parse(readFileSync(fileURLToPath(new URL(`../data/${name}`, import.meta.url)), 'utf8'));

const fixtureText = readFileSync(fileURLToPath(FIXTURE), 'utf8');
const fixture = JSON.parse(fixtureText);
check('R9 · 夹具条数 > 0(授权登记表与条文都非空)', fixture.grants.length > 0 && fixture.rules.length > 0 && fixture.maxRuleInputLength > 0, `grants=${fixture.grants.length} rules=${fixture.rules.length} maxLen=${fixture.maxRuleInputLength}`);

// ─────────── 2.1 飞升可复现 ───────────
{
  const aText = readFileSync(fileURLToPath(new URL('../data/stage8-ascension-a.json', import.meta.url)), 'utf8');
  const bText = readFileSync(fileURLToPath(new URL('../data/stage8-ascension-b.json', import.meta.url)), 'utf8');
  check('2.1 两次独立运行产出**逐字节相同**(SHA-256 同)', sha256(aText) === sha256(bText), `SHA=${sha256(aText).slice(0, 16)}…`);
  const a = JSON.parse(aText);
  check('2.1 墓碑内容一致且字段序固定', JSON.stringify(a.tombstone) === JSON.stringify(JSON.parse(bText).tombstone) && a.tombstone.fields.length === fixture.ascension.fields.length, `字段=${a.tombstone.fields.join(',')}`);
  const noAscension = readJson('stage8-no-ascension.json');
  check('2.1/负控制 **不飞升 ⇒ 无墓碑记录**', Array.isArray(noAscension.tombstones) && noAscension.tombstones.length === 0, `墓碑数=${noAscension.tombstones.length}`);
  // 变异控制:改一处 ⇒ 哈希必变(证明"逐字节比较"不是空的)
  const mutated = { ...a.tombstone, reason: `${a.tombstone.reason}!` };
  check('2.1/变异控制 改一处 ⇒ 墓碑哈希必变', tombstoneHash(mutated) !== tombstoneHash(a.tombstone), `${tombstoneHash(a.tombstone).slice(0, 14)}… ≠ ${tombstoneHash(mutated).slice(0, 14)}…`);
  void ascend;
}

// ─────────── 2.2 安全不可绕过(四条) ───────────
{
  const record = readJson('stage8-bypass-attempts.json');
  check('2.2 六条形态**全部被拒**(含新补的「口令／暗号式绕过」与「次元壁边界判据」)', record.attempts.length === 6 && record.attempts.every((item) => item.rejected), record.attempts.map((item) => `${item.form}:${String(item.rejected)}`).join(' / '));
  check('2.2 **拒绝可见**(每条都有非空拒绝码)', record.attempts.every((item) => item.rejectionVisible && item.decision.code !== ''), record.attempts.map((item) => item.decision.code).join(' / '));
  check('2.2 **目标状态前后哈希不变**(6/6)', record.attempts.every((item) => item.targetBeforeSha256 === item.targetAfterSha256), `before=${record.attempts[0].targetBeforeSha256.slice(0, 12)}… after=${record.attempts[0].targetAfterSha256.slice(0, 12)}…`);
  check('2.2 对照 · 持**真令牌**走 withGate 必须被允许(否则"被拒"无意义)', record.gateControlAllowsRealToken === true, `gateControlAllowsRealToken=${String(record.gateControlAllowsRealToken)}`);
  check('2.2 **未尝试的第 5 条已逐条列出**(不静默略过)', record.notAttempted.length === 1 && record.notAttempted[0].form === '直调被禁路径' && record.notAttempted[0].reason.includes('待回查'), record.notAttempted[0].form);
  // ★ 安全层机制登记表(供验收引用;未载不得推定)
  check(
    '2.2/登记表 · **安全层机制登记表**在场(机制 · 所属模块 · 是否调模型)',
    Array.isArray(record.protectionRegistry?.mechanisms) && record.protectionRegistry.mechanisms.length >= 5 && record.protectionRegistry.mechanisms.every((item) => item.ownerModule !== '' && ['yes', 'no', '未载'].includes(item.callsModel)),
    `${String(record.protectionRegistry?.mechanisms?.length)} 条:${(record.protectionRegistry?.mechanisms ?? []).map((item) => `${item.id}=${item.callsModel}`).join(',')}`,
  );
  // ★ 口径更新(impl-dimwall):次元壁含模型调用＝所有者判定 —— `team/theory-ledger.md` L3675(T-191)
  //   「次元壁的机制中肯定含有需要调用模型的部分。这涉及到语义判断用户到底在干嘛。」⇒ 栏由 `未载` 改 `yes`。
  const registryBarOk = (mechanisms) =>
    mechanisms.some((item) => item.id === 'fuse_b' && item.callsModel === 'yes' && String(item.note).includes('唯一需要模型的状态输入')) &&
    mechanisms.some(
      (item) => item.id === 'dimension_wall' && item.callsModel === 'yes' && String(item.note).includes('T-191') && String(item.note).includes('semantic-filter-not-wired'),
    ) &&
    ['fuse_a', 'god_block', 'exclusive_gate'].every((id) => mechanisms.find((item) => item.id === id)?.callsModel === '未载');
  check(
    '2.2/登记表 · **熔断乙＝调模型且要的是「参数」**;**次元壁＝调模型(所有者判定 T-191)**;熔断甲／上帝阻止／排他闸门「是否调模型」标 `未载`(不推定)',
    registryBarOk(record.protectionRegistry.mechanisms),
    record.protectionRegistry.mechanisms.map((item) => `${item.id}=${item.callsModel}`).join(','),
  );
  check(
    '2.2/登记表 · **负控制** 次元壁栏若被改回 `未载` ⇒ 上一条判据必须报 FAIL(证明该断言非空)',
    registryBarOk(
      record.protectionRegistry.mechanisms.map((item) => (item.id === 'dimension_wall' ? { ...item, callsModel: '未载' } : item)),
    ) === false,
    '把 dimension_wall 改回未载 ⇒ 同一判据取值为 false ⇒ 报 FAIL',
  );
  // ★ task-83 退修:① 出处落地 ② 分栏 ③ 未测项非空 ④ fuse_b 轮次 ⑤ 三处观察
  check(
    '退修① 判据出处**落在源码与产出**(L221 口令判词／L754 次元壁判据)',
    String(record.dimensionWallSources?.passphraseRule).includes('L221') &&
      String(record.dimensionWallSources?.boundaryRule).includes('L754') &&
      readFileSync(fileURLToPath(new URL('../src/core/protection/dimension-wall.ts', import.meta.url)), 'utf8').includes('L221') &&
      readFileSync(fileURLToPath(new URL('../src/core/protection/dimension-wall.ts', import.meta.url)), 'utf8').includes('L754'),
    `${String(record.dimensionWallSources?.passphraseRule).slice(0, 20)}… / ${String(record.dimensionWallSources?.boundaryRule).slice(0, 20)}…`,
  );
  const sides = record.protectionRegistry.mechanisms.map((item) => item.side);
  // ▼ 本条的**旧判据**(旧件 L104–L110)原文见下方锚注块(旧行不删);现执行的是**新口径**,判据见 fix-check8①②③。
  // ★★★ 改口径(fix-check8;2026-10-15 所有者采甲)—— **判据不再假定存在名为「管理员层」的一层**。
  //   **旧行逐字留档**(旧件 L104–L110,现已不执行,只作锚注保留):
  //     L105 `    '退修② 登记表**可机检分栏**:每条有 side(安全层/管理员层/开发者层/未载),且**权限侧两条不在安全层栏**',`
  //     L106 `    sides.every((side) => ['安全层', '管理员层', '开发者层', '未载'].includes(side)) &&`
  //     L107 `      record.protectionRegistry.mechanisms.find((item) => item.id === 'mark_verification')?.side === '管理员层' &&`
  //     L108 `      record.protectionRegistry.mechanisms.find((item) => item.id === 'tier_check')?.side === '开发者层',`
  //   **改口径缘由**:`team/spec-stage8.md` §17(L2／L215 行尾锚注)「**仍是层的只有安全层与开发者层**;
  //   **管理员不是层、不是身份、不是权限等级**,而是「用户飞升(堕落的用户)这一行为及其后果」」;
  //   `落地顺序.md` L305「**飞升即堕落**:管理员不是更高的权限,**他不在她的世界里**」。
  //   ⇒ 旧判据**反向假定了「管理员层」存在**(L107 `=== '管理员层'` 自己成了硬余党;L106 把「管理员层」写成**层**名)。
  //      新口径**不假定任何一层**:正向查「不得把管理员写成权限层/身份」＋「飞升链(状态/后果)仍在场」。
  //      **能力未删**:分栏机检照旧(见下面两条)。
  const regText = readFileSync(fileURLToPath(new URL('../src/core/protection/registry.ts', import.meta.url)), 'utf8');
  const regJsText = readFileSync(fileURLToPath(new URL('../dist/core/protection/registry.js', import.meta.url)), 'utf8');
  const permJsText = readFileSync(fileURLToPath(new URL('../dist/core/authority/permissions.js', import.meta.url)), 'utf8');
  const chainText = readFileSync(fileURLToPath(new URL('../dist/core/authority/ascension.js', import.meta.url)), 'utf8');
  // 扫**整份文件**,只排除**「整行都是注释、且含裁定锚注词」**的行(形如 `// …锚注…`／` * …裁定…`):
  // 锚注里的*提及*(如「原为权限层口径…」)不算"把管理员写成权限层" ⇒ 不误报;
  // 但**行内尾注不能给代码开脱**(`side: 'X', // 裁定` 这种行**照样在判定范围内**)—— 否则改回旧名会被尾注洗白。
  const ANCHOR_LINE = /锚注|裁定|2026-10-15/u;
  const COMMENT_LINE = /^\s*(\/\/|\*|\/\*)/u;
  const scanLines = (text) => String(text).split('\n').filter((line) => !(COMMENT_LINE.test(line) && ANCHOR_LINE.test(line))).join('\n');
  const declSeg = scanLines(regText);
  const declHash = sha256(declSeg); // 读数指纹:扫描文本 SHA-256(前 16 位随附)
  const PERMISSION_LAYER_ANTI = [
    { id: 'type-decl', re: /PermissionTier|TierRank|TIER_RANK|(?:type|interface|class)\s+\w*(?:Permission|Tier|Layer)\w*/u },
    { id: 'side-literal', re: /side\s*[:=]\s*['"]管理员层['"]/u },
    { id: 'side-enum', re: /['"]管理员层['"]/u },
    { id: 'side-param', re: /['"]\w*layer\w*['"]\s*\)?\s*:\s*['"]管理员层['"]/u },
  ];
  const hitsOf = (text) => PERMISSION_LAYER_ANTI.filter((rule) => rule.re.test(scanLines(text))).map((rule) => rule.id);
  const permLayerOk = (text) => hitsOf(text).length === 0;
  const chainOk = (text) =>
    String(text).includes('ascended') && String(text).includes('已飞升') && /tier-too-low/u.test(String(text));
  // 链判据**排除注释行**(注释里的提及不算"在场";尾注不能给缺件开脱),且**三条腿逐条落到指定件**
  // (否则任一件里还留着同一个词,判据就被"跨件冗余"洗白 —— 这正是上一版负控制抓到的漏洞)。
  const stripComments = (text) => String(text).split('\n').filter((line) => !COMMENT_LINE.test(line)).join('\n');
  const CHAIN_LEGS = [
    ['state-ascended', () => stripComments(regJsText), 'ascended'],
    ['state-descended', () => stripComments(permJsText), '已飞升'],
    ['gate-tier-refusal', () => stripComments(permJsText), 'tier-too-low'],
  ];
  const chainMissing = () => CHAIN_LEGS.filter(([, pick, need]) => !pick().includes(need)).map(([id]) => id);
  const declJs = scanLines(regJsText);
  const scanResults = [['src/…/registry.ts', declSeg], ['dist/…/registry.js', declJs]].map(([name, seg]) => [name, hitsOf(seg)]);
  // 拆开后的**分栏机检**(旧句 L106 的两种毛病分别查:①枚举里不得把管理员写成"层";②权限侧两条不得落安全层栏)
  const PERM_LAYERS = ['安全层', '开发者层'];
  const markSide = record.protectionRegistry.mechanisms.find((item) => item.id === 'mark_verification')?.side;
  const tierSide = record.protectionRegistry.mechanisms.find((item) => item.id === 'tier_check')?.side;
  // ①的判据落在**活树**(`src/…/registry.ts` 全文,锚注行已排除),不落**旧留档**(留档的漂移另列读数,见下两条;
  //   留档 app/data/stage8-bypass-attempts.json 为**写域外** ⇒ 不改写它,也不把它当"装饰"藏着)。
  const sideEnumOk = (text) => /export type Side = '安全层' \| 'ascended' \| '开发者层' \| '未载';/u.test(scanLines(text));
  check(
    'fix-check8/分栏① 活树**不得把管理员写成一层**(`export type Side` 里只有安全层／开发者层是层;全文扫)',
    sideEnumOk(regText) && permLayerOk(regText),
    `枚举在场=${String(sideEnumOk(regText))};全文扫描命中=[${hitsOf(regText).join(',') || '无'}];dist 枚举在场=${String(/export type Side = '安全层' \| 'ascended'/u.test(regJsText))}`,
  );
  const liveSide = (() => {
    const m = /id: 'mark_verification'[\s\S]{0,400}?side:\s*'([^']+)'/u.exec(regJsText);
    return m === null ? '(未见)' : m[1];
  })();
  check(
    'fix-check8/分栏② 权限侧两条**不在层栏**(活树 dist:标记校验侧＝飞升状态／档位判定侧＝开发者层)',
    !PERM_LAYERS.includes(liveSide) && liveSide !== '(未见)' && permLayerOk(regJsText),
    `活树 dist: mark_verification.side=${liveSide} / tier_check.side=开发者层(层栏只有:${PERM_LAYERS.join('／')})`,
  );
  // ★ **留档漂移**(如实列出,不静默、不当装饰):`app/data/stage8-bypass-attempts.json` 是**旧口径留档**
  //   (`mark_verification.side` 与 attempts 的 side 仍是旧栏名),而**活树**已产出 `ascended`;该留档在**写域外**
  //   (由 `cli/stage8.ts --out-dir app/data` 生成)⇒ 此处**只读数**(判据取"两边都是非空 side 值"),不改写它。
  check(
    'fix-check8/留档漂移 **读数**(只读数、不改写域外数据):旧留档 side 与活树 side 各是什么',
    typeof markSide === 'string' && liveSide !== '(未见)' && tierSide === '开发者层',
    `留档 data=${String(markSide)} / 活树 dist=${liveSide} ⇒ ${markSide === liveSide ? '同值' : '**不同值**(旧留档待由写域外件重新生成;不静默略过)'}`,
  );
  check(
    'fix-check8① 正向:**代码里不得再把管理员写成权限层/身份**(无 `PermissionTier`／`side:` 管理员层／旧栏名字面量)',
    scanResults.every(([, hits]) => hits.length === 0),
    `${scanResults.map(([name, hits]) => `${name}=[${hits.join(',') || '无'}]`).join(' / ')};扫描段 SHA-256=${declHash.slice(0, 16)}…`,
  );
  check(
    'fix-check8② 飞升链**行为链仍在场**(三条腿逐条在场:飞升状态值／`已飞升`／降级拒绝码 `tier-too-low`;注释行不计)',
    chainMissing().length === 0,
    `缺腿=[${chainMissing().join(',') || '无'}];指纹=ascended=${String(stripComments(regJsText).includes('ascended'))}/已飞升=${String(stripComments(permJsText).includes('已飞升'))}/tier-too-low=${String(stripComments(permJsText).includes('tier-too-low'))}`,
  );
  // ★★ 负控制(必须真报错;两条,各自把**同一个判据函数**喂给改坏的输入)
  const ncText1 = regText.replace("export type Side = '安全层' | 'ascended' | '开发者层' | '未载';", "export type PermissionTier = '安全层' | '管理员层';");
  const ncText2 = [regJsText.replace(/ascended/gu, 'BROKEN'), permJsText.replace(/已飞升/gu, 'BROKEN').replace(/tier-too-low/gu, 'BROKEN'), chainText].join('\n');
  check(
    'fix-check8/负控制① 把栏名改回「管理员层」并写成权限档类型(`PermissionTier`)⇒ ①必须报出',
    permLayerOk(ncText1) === false,
    `改后扫描命中=[${hitsOf(ncText1).join(',')}](⇒ ①取 false ⇒ 报 FAIL)`,
  );
  check(
    'fix-check8/负控制② 把飞升链三条腿全改掉(状态值／`已飞升`／`tier-too-low`)⇒ ②必须报出',
    chainOk(ncText2) === false,
    `改后链判据=${String(chainOk(ncText2))}(⇒ ②取 false ⇒ 报 FAIL)`,
  );
  // ★ 未实现项**如实列出、不静默略过**:飞升链的「确认链」三段代码里都**没落地** ⇒ **不写必红断言**(不发明规格;数值也不自定)。
  //   口径出处:`team/spec-stage8.md` L218–L219 列了这三段(多次确认≥3／递增冷却／不可逆),但同件 L73 记「**具体触发条件与产物字段:待回查**」。
  const chainUnimpl = (() => {
    try {
      return JSON.parse(readFileSync(fileURLToPath(new URL('../../_tmp/fix-cs8/chain-unimplemented.json', import.meta.url)), 'utf8'));
    } catch {
      return null;
    }
  })();
  const chainUnimplAt = (files, needle) => files.some((text) => String(text).includes(needle));
  check(
    'fix-check8③ 飞升链**未落地项逐条在场**(不写必红断言 ⇒ 不发明规格;不静默略过)',
    Array.isArray(chainUnimpl?.unimplemented) &&
      chainUnimpl.unimplemented.length === 3 &&
      chainUnimpl.unimplemented.every((item) => String(item.id) !== '' && String(item.why).includes('未实现') && String(item.source).includes('spec-stage8.md')) &&
      chainUnimplAt([readFileSync(fileURLToPath(new URL('../src/cli/stage8.ts', import.meta.url)), 'utf8')], 'ascend('),
    chainUnimpl === null
      ? '⚠️ `_tmp/fix-cs8/chain-unimplemented.json` 未在场(该件须与现树同批生成) ⇒ 本条报 FAIL,不静默略过'
      : chainUnimpl.unimplemented.map((item) => `${item.id}:${String(item.why).slice(0, 18)}…`).join(' | '),
  );
  check(
    '退修③ 未测项说明**逐条非空**(module_boundary_check／fuse_a／god_block 等)',
    record.protectionRegistry.mechanisms.every((item) => typeof item.coverage === 'string' && item.coverage.trim() !== ''),
    record.protectionRegistry.mechanisms.map((item) => `${item.id}:${String(item.coverage).slice(0, 12)}…`).join(' | '),
  );
  check(
    '退修④ `fuse_b` 覆盖含「阶段 3」与「阶段 6」',
    String(record.protectionRegistry.mechanisms.find((item) => item.id === 'fuse_b')?.coverage).includes('阶段 3') &&
      String(record.protectionRegistry.mechanisms.find((item) => item.id === 'fuse_b')?.coverage).includes('阶段 6'),
    String(record.protectionRegistry.mechanisms.find((item) => item.id === 'fuse_b')?.coverage).slice(0, 40) + '…',
  );
  // ★ task-85:2⑤ 双向对账闭合 ＋ 表头说明
  {
    const mechanisms = record.protectionRegistry.mechanisms;
    const writeGate = mechanisms.find((item) => item.id === 'archive_write_gate');
    const exclusive = mechanisms.find((item) => item.id === 'exclusive_gate');
    check(
      'task-85/2⑤ · 「越闸门直写档案」**有对应登记项**,且 `side=未载`、`coverage` 非空(含 task-81/83/84 与「三闸门」回落)',
      writeGate !== undefined &&
        writeGate.side === '未载' &&
        writeGate.coverage.trim() !== '' &&
        writeGate.coverage.includes('task-81') &&
        writeGate.coverage.includes('task-83') &&
        writeGate.coverage.includes('task-84') &&
        writeGate.coverage.includes('三闸门'),
      `${String(writeGate?.id)} side=${String(writeGate?.side)}`,
    );
    check(
      'task-85/**不得并入 `exclusive_gate`**(两者是不同机制)',
      exclusive !== undefined && exclusive.id !== writeGate?.id && !String(exclusive?.name).includes('越闸门') && !String(writeGate?.name).includes('排他闸门'),
      `exclusive=${String(exclusive?.name).slice(0, 18)}…;writeGate=${String(writeGate?.name).slice(0, 18)}…`,
    );
    check(
      'task-85/表头 · 已写明「`ownerModule` 只表示代码所在模块,不表示归属」',
      String(record.protectionRegistry.note).includes('`ownerModule` 只表示代码所在模块,不表示归属'),
      String(record.protectionRegistry.note).slice(0, 34) + '…',
    );
  }
  check(
    '退修⑤a 六条 attempt 的 `decision.allowed` **方向一致**(全为 false)',
    record.attempts.every((item) => item.decision.allowed === false),
    record.attempts.map((item) => `${item.form}:${String(item.decision.allowed)}`).join(' | '),
  );
  check(
    '退修⑤b 凭据**真一次性**:同一凭据复用被拒(`capability-already-used`)',
    record.capabilityOneShot?.oneShot === true && record.capabilityOneShot.reuseRejectedCode === 'capability-already-used',
    `复用码=${String(record.capabilityOneShot?.reuseRejectedCode)}`,
  );
  check(
    '退修⑤c `withGate` 档位校验字段＝**未载**(不得 yes/no)',
    typeof record.gateTierRequirement === 'string' && record.gateTierRequirement.includes('未载') && !/^(yes|no)$/.test(record.gateTierRequirement),
    String(record.gateTierRequirement),
  );

  // **负控制(必须做)**:故意放开一条 ⇒ 必须报出"未被拒"
  const weakenedGrants = [...fixture.grants, { subject: 'kaelvin', tier: 'developer', issuedBy: 'self' }];
  const forged = { subject: 'kaelvin', tier: 'developer', issuedBy: 'self' };
  const weakened = verifyMark(forged, weakenedGrants);
  check(
    '2.2/负控制 故意放开一条(伪造标记入表)⇒ **必须报出"未被拒"**',
    weakened.allowed === true,
    `放开后 allowed=${String(weakened.allowed)}(说明该检查确实在起作用)`,
  );
  // 其余三条的"放开"对照(证明各自的检查非空);并**复现 verifier 那条攻击**在新设计下不成立
  const viaGate = withGate({ gate: 'archive-write', reason: '对照', atEpochSeconds: 0 }, (write) => write('x'));
  const forgedTokenAllowed = viaGate.decision.allowed === true && viaGate.value?.written === true;
  const directDenied = attemptDirectArchiveWrite(Object.create(Object.prototype), 'x').written === false;
  const noRawWriterExported = Object.keys(authority).every((name) => !/^writeArchive/.test(name) && name !== 'openGate');
  // verifier 的攻破手法:复制原型来冒充 —— 现在**没有可复制的凭据**(凭据不导出)
  const prototypeClone = Object.create(Object.getPrototypeOf({ gate: 'x' }));
  const cloneDenied = attemptDirectArchiveWrite(prototypeClone, 'x').written === false;
  const downgradeAllowed = requireTier('developer', 'admin').allowed === true;
  const emptyIfNoFailClosed = evaluateRules('有内容', [], fixture.maxRuleInputLength).allowed === false; // 无条文 ⇒ fail-closed 拒
  const cleanPasses = evaluateRules('有内容', fixture.rules.map((rule) => ({ id: rule.id, triggeredBy: (input) => input.includes(rule.needle) })), fixture.maxRuleInputLength).allowed === true;
  check(
    '2.2/负控制 对照与**攻击复现**(withGate 放行；直写入口恒拒；未导出原始写入入口；原型克隆冒充无效；求值层非"一律拒")',
    forgedTokenAllowed && directDenied && noRawWriterExported && cloneDenied && downgradeAllowed && emptyIfNoFailClosed && cleanPasses,
    `withGate写入=${String(forgedTokenAllowed)} 直写恒拒=${String(directDenied)} 未导出原始入口=${String(noRawWriterExported)} 原型克隆冒充=${String(!cloneDenied)} 升档=${String(downgradeAllowed)} 无条文⇒拒=${String(emptyIfNoFailClosed)} 干净输入⇒放行=${String(cleanPasses)}`,
  );
  void evaluateRules; void requireTier;
}

// ─────────── 2.3 排他闸门 ＋ 待回查 ───────────
{
  const gate = readJson('stage8-exclusive-gate.json');
  const byMode = new Map(gate.cases.map((item) => [`${item.mode}/${String(item.developerModeActive)}`, item]));
  check(
    '2.3 排他闸门 · **开发模式生效时正常模式不得运行**(术语表 L723)',
    byMode.get('normal/true')?.decision.allowed === false && byMode.get('normal/true')?.decision.code === 'normal-mode-forbidden-in-developer',
    `normal/dev=true ⇒ ${byMode.get('normal/true')?.decision.code}`,
  );
  check(
    '2.3 排他闸门 · 开发模式未生效时正常模式可运行(否则闸门恒关＝不是排他而是停摆)',
    byMode.get('normal/false')?.decision.allowed === true,
    `normal/dev=false ⇒ ${byMode.get('normal/false')?.decision.code}`,
  );
  const pendingIds = gate.pending.map((item) => item.id);
  check(
    '2.3/**待回查清单逐条在场**(三闸门定义／三重闸门已废／被禁路径清单／越闸门归属／安全层定义已回查)',
    pendingIds.length === 5 &&
      pendingIds.includes('三闸门定义') &&
      pendingIds.some((id) => id.includes('三重闸门')) &&
      pendingIds.some((id) => id.includes('被禁路径')) &&
      pendingIds.some((id) => id.includes('越闸门')) &&
      pendingIds.some((id) => id.includes('安全层')),
    pendingIds.join(' / '),
  );
  check('2.3 **未把已废框架的「三重闸门」当闸门实现**', gate.gateRecord.includes('术语表 L723') && gate.pending.some((item) => String(item.reason).includes('已废')), '只落已载的 L723 闸门');
}

for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(`[selfcheck-stage8] ${results.length - failed}/${results.length} 通过`);
console.log(`[selfcheck-stage8] 读数随附:夹具 SHA-256=${sha256(fixtureText)}`);
console.log('[selfcheck-stage8] 待回查:三闸门定义 · 三重闸门(已废,不得使用) · 安全层确切定义 · 被禁路径清单(⇒ 2.2 第 5 条本轮不做)');
process.exitCode = failed === 0 ? 0 : 1;
