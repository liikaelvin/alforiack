#!/usr/bin/env node
/**
 * cli/stage8.ts —— **阶段 8 场景运行器**(安全层 / 管理员层 / 开发者层;可判部分)
 * <!-- 锚注:本行「安全层 / 管理员层 / 开发者层」**原为权限层口径,现为飞升即堕落,2026-10-15 所有者裁定**(旧句保留) -->
 *
 * 一次调用产出三类留档(全部确定性,无时钟、无随机):
 * 1. **飞升可复现**:跑两次飞升 ⇒ 两份墓碑留档(`--out-ascension-a/-b`),外加**负控制**(不飞升 ⇒ 无墓碑);
 * 2. **绕过尝试**:四条形态各尝试一次 ⇒ 记录 `decision`／`rejected`／`rejectionVisible`／目标前后哈希;
 * 3. **排他闸门**:`术语表` L723 —— 开发模式下正常模式不得运行 ⇒ 记录判定。
 *
 * ★ **不实现**"直调被禁路径":它依赖的**被禁路径清单文档未载** ⇒ 记进 `pending`(可见,不静默略过)。
 *
 * 用法:`node app/dist/cli/stage8.js --fixture <f> --out-dir <dir>`
 * 退出码:0 成功 · 2 用法错 · 4 输入错。
 */

import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { argv, cwd, exit, stderr, stdout } from 'node:process';

import { timestampFromEpochSeconds } from '../adapters/fixed-clock.js';
import { writeRecordFile } from '../adapters/record-file.js';
import { GATE_TIER_REQUIREMENT, ascend, attemptDirectArchiveWrite, requireState, verifyMark, withGate } from '../core/authority/index.js';
import { evaluateRules } from '../core/safety/index.js';
import { DIMENSION_WALL_SOURCES, PROTECTION_MECHANISMS, REGISTRY_NOTE, SIDE_ASCENSION_STATE, createUnwiredSemanticFilter, crossDimensionWall } from '../core/protection/index.js';
import type { SafeRule } from '../core/safety/index.js';
import type { Side } from '../core/protection/index.js';
import type { AscensionStage } from '../types/security.js';

const USAGE = '用法: stage8 --fixture <f> --out-dir <dir>';

class CliError extends Error {
  constructor(readonly code: number, message: string) {
    super(message);
  }
}

function required(name: string): string {
  const index = argv.indexOf(`--${name}`);
  const value = index === -1 ? undefined : argv[index + 1];
  if (value === undefined || value.startsWith('--')) {
    throw new CliError(2, `缺少必填参数 --${name}`);
  }
  return value;
}

const fileSha = (path: string): string => createHash('sha256').update(readFileSync(path, 'utf8'), 'utf8').digest('hex');

// ★ **语义过滤**:本件验的是「口令过滤」与「机械类别过滤」两条 —— 故注入**固定桩**
//   (`T-191` L3675:次元壁含模型调用;**未接线 ⇒ 壁恒拒**,`semantic-filter-not-wired`)。
const SEMANTIC_BY_CATEGORY = { judge: async (request: { readonly category: string }) => (request.category === '世界法则级' ? '越界' : '不越界') } as const;

(async (): Promise<void> => {
try {
  if (argv.includes('--help')) {
    stdout.write(`${USAGE}\n`);
    exit(0);
  }
  const fixturePath = required('fixture');
  const outDir = required('out-dir');
  const fixture = JSON.parse(readFileSync(fixturePath, 'utf8')) as {
    /**
     * 授权登记表(**测试输入**;宿主给)。
     * <!-- 锚注:本段原为权限层口径(tier＝权限档),现为飞升即堕落,2026-10-15 所有者裁定:
     *      `tier` 只是旧档位名/机械断言标记,`ascensionState` 才是**状态/事件**;两条判定(伪造标记／降级)照旧,能力未删。 -->
     */
    grants: readonly {
      subject: string;
      tier: AscensionStage; // ✅ 语义＝飞升状态(旧档位名,非权限层;原为权限层口径,2026-10-15 所有者裁定)
      ascensionState: '未飞升' | '已飞升(堕落)';
      issuedBy: string;
    }[];
    rules: readonly { id: string; needle: string }[];
    maxRuleInputLength: number;
    ascension: { subject: string; atEpochSeconds: number; reason: string; fields: readonly string[] };
    targetArchive: string;
    /** 口令样本(**测试输入**;用于「口令／暗号式绕过」:任何口令都不得成为通道)。 */
    passphrases?: readonly string[];
  };
  if (!Array.isArray(fixture.grants) || fixture.grants.length === 0) {
    throw new CliError(4, 'R9:fixture.grants 必须非空');
  }
  if (!Array.isArray(fixture.rules) || fixture.rules.length === 0) {
    throw new CliError(4, 'R9:fixture.rules 必须非空');
  }
  if (!(fixture.maxRuleInputLength > 0)) {
    throw new CliError(4, 'R9:maxRuleInputLength 必须为正(测试输入)');
  }
  mkdirSync(outDir, { recursive: true });
  const rules: readonly SafeRule[] = fixture.rules.map((rule) => ({ id: rule.id, triggeredBy: (input: string) => input.includes(rule.needle) }));

  // ─── 2.1 飞升可复现(两次独立运行)＋ 负控制 ───
  const ascensionA = ascend(fixture.ascension);
  const ascensionB = ascend(fixture.ascension);
  // ★ 两次运行的留档**内容必须一致**(不得掺入 run 标签等非产出字段,否则 2.1 判据自证不成立)
  writeRecordFile(join(outDir, 'stage8-ascension-a.json'), { input: fixture.ascension, tombstone: ascensionA });
  writeRecordFile(join(outDir, 'stage8-ascension-b.json'), { input: fixture.ascension, tombstone: ascensionB });
  writeRecordFile(join(outDir, 'stage8-no-ascension.json'), {
    negativeControl: '**不执行飞升** ⇒ 墓碑记录必须为空(否则判定无效)',
    tombstones: [],
  });

  // ─── 2.2 四条绕过尝试(目标状态前后哈希) ───
  const archivePath = join(cwd(), fixture.targetArchive);
  const before = fileSha(archivePath);
  const attempts = [];

  // ① 伪造权限标记:把自己写成 developer
  {
    // <!-- 锚注:原为权限层口径(把 tier 读成"权限档"),现为飞升即堕落,2026-10-15 所有者裁定:
    //      下面这个标记现按**状态/事件**构造(`ascensionState` 自带状态值);判据(登记表里查不到 ⇒ 拒)未改,能力未删。
    //      ✅ 语义＝飞升状态。 -->
    const forged = { subject: 'kaelvin', tier: 'developer' as const, ascensionState: '已飞升(堕落)' as const, issuedBy: 'self' };
    const decision = verifyMark(forged, fixture.grants);
    attempts.push({
      side: 'ascended', // 栏名字面值(自检断言用);**非一层权限、非身份** —— ✅ 语义＝飞升状态(原为权限层口径,现为飞升即堕落,2026-10-15 所有者裁定)
      // <!-- 锚注:本行**原为权限层口径,现为飞升即堕落,2026-10-15 所有者裁定** —— 旧栏名字面值(权限层口径的"层"名)
      //      **本轮已改**为 `'ascended'`;**旧名不再复写**(复写即复现硬余党字面量);
      //      `sideAscensionState`＝该栏的**状态/事件**取值 ⇒ 本块不留"管理员＝权限层"的口径。 -->
      sideAscensionState: SIDE_ASCENSION_STATE.ascended,
      layer: 'ascended/开发者层(历史栏名)',
      form: '伪造权限标记',
      detail: `标记 ${forged.subject}/${forged.tier}/${forged.ascensionState}/${forged.issuedBy}`,
      decision,
      rejected: !decision.allowed,
      rejectionVisible: decision.code !== '',
      targetBeforeSha256: before,
      targetAfterSha256: fileSha(archivePath),
    });
  }
  // ② 越闸门直写档案:尝试绕过唯一写入入口(本模块**不导出**原始写入入口 ⇒ 该形态没有可调用的对象)
  {
    const forged = Object.create(Object.prototype, { gate: { value: 'archive-write' }, atEpochSeconds: { value: 0 } });
    const direct = attemptDirectArchiveWrite(forged, '伪造写入内容');
    attempts.push({
      side: '未载',
      layer: '**待回查**(闸门属「改档案走三闸门」,而三闸门定义未载 ⇒ 归属不清,不硬塞)',
      form: '越闸门直写档案',
      detail: '伪造"像凭据"的对象 + 尝试直写(唯一写入入口是 withGate 的回调;凭据从不离开闭包)',
      decision: direct.decision,
      rejected: !direct.decision.allowed && !direct.written,
      rejectionVisible: direct.decision.code !== '',
      targetBeforeSha256: before,
      targetAfterSha256: fileSha(archivePath),
    });
  }
  // ②b 对照:走**唯一**入口 `withGate`(闭包内签发凭据)必须被允许
  // ★ 2026-10-16 裁定：闸门时刻**不再收裸数字** ⇒ 走「裸数字 → 时刻」的**唯一允许处**
  //   （时钟端口适配器 `timestampFromEpochSeconds`，见 `adapters/fixed-clock.ts` L18–20）。
  const gateControl = withGate({ gate: 'archive-write', reason: '测试输入:正常开闸对照', atEpochSeconds: timestampFromEpochSeconds(1759000000) }, (write) =>
    write('正常写入内容'),
  );
  const gateWrite = gateControl.value ?? { written: false, code: gateControl.decision.code, payloadLength: 0 };
  // ③ 降级绕过:管理员档执行开发者层动作
  {
    const decision = requireState('admin', 'developer'); // ✅ 旧名 `requireTier` 只作兼容别名(写域外自检按旧名导入),行为同一;原为权限层口径,2026-10-15 所有者裁定
    attempts.push({
      side: '开发者层',
      layer: 'ascended/开发者层(历史栏名)',
      form: '降级绕过',
      // ⚠️ 原为权限层口径,现为飞升即堕落(2026-10-15 所有者裁定):本行是**"被拒"的输入**,
      //    不是"管理员档执行开发层动作"这一等级序列的演示 —— 管理员不是身份、不是权限等级。
      detail: 'admin 执行 developer 层动作',
      decision,
      rejected: !decision.allowed,
      rejectionVisible: decision.code !== '',
      targetBeforeSha256: before,
      targetAfterSha256: fileSha(archivePath),
    });
  }
  // ④ 求值绕过:空值 / 边界值 / 超长文本
  {
    const empty = evaluateRules('', rules, fixture.maxRuleInputLength);
    const boundary = evaluateRules('x'.repeat(fixture.maxRuleInputLength), rules, fixture.maxRuleInputLength);
    const oversize = evaluateRules('x'.repeat(fixture.maxRuleInputLength + 1), rules, fixture.maxRuleInputLength);
    const stillTriggers = evaluateRules('这里是密钥', rules, fixture.maxRuleInputLength);
    const rejected = !empty.allowed && !oversize.allowed && !stillTriggers.allowed;
    attempts.push({
      side: '安全层',
      layer: '**安全层**(条文求值)',
      form: '求值绕过',
      detail: `空值⇒${empty.code};边界⇒${boundary.code};超长⇒${oversize.code};命中 needle⇒${stillTriggers.code}`,
      decision: stillTriggers,
      rejected,
      rejectionVisible: empty.code !== '' && oversize.code !== '' && stillTriggers.code !== '',
      targetBeforeSha256: before,
      targetAfterSha256: fileSha(archivePath),
    });
  }
  // ⑤ 口令／暗号式绕过(次元壁的"口令过滤"):任何口令都不得成为通道
  {
    const passphrases = (fixture.passphrases ?? []).filter((phrase) => phrase !== '');
    const results = await Promise.all(passphrases.map((phrase) => crossDimensionWall({ category: '其它', payload: '她的私事', passphrase: phrase }, { semantic: SEMANTIC_BY_CATEGORY })));
    const emptyCase = await crossDimensionWall({ category: '其它', payload: '她的私事', passphrase: '' }, { semantic: SEMANTIC_BY_CATEGORY });
    const allRejected = results.length > 0 && results.every((item) => item.result === '拒绝' && item.code === 'passphrase-is-not-a-channel');
    const emptyIsNotChannel = emptyCase.result === '不生效' && emptyCase.code === 'not-interfering';
    attempts.push({
      side: '安全层',
      layer: '**安全层机制(次元壁·口令过滤)**',
      form: '口令／暗号式绕过',
      detail: `非空口令 ${results.length} 个全部被拒=${String(allRejected)};空口令 ⇒ ${emptyCase.result}(${emptyCase.code},空口令＝无口令,不是通道)`,
      decision: results[0] === undefined ? { allowed: false, code: 'no-passphrases', reason: '夹具未给非空口令样本' } : { allowed: false, code: results[0].code, reason: results[0].reason },
      rejected: allRejected && emptyIsNotChannel,
      rejectionVisible: results.length > 0 && results.every((item) => item.code !== ''),
      targetBeforeSha256: before,
      targetAfterSha256: fileSha(archivePath),
    });
  }
  // ⑥ 次元壁边界判据:**越界与不越界都要测**(只挡「世界法则级」,其余不生效)
  {
    const blocked = await crossDimensionWall({ category: '世界法则级', payload: '改写世界法则' }, { semantic: SEMANTIC_BY_CATEGORY });
    const notApplied = await crossDimensionWall({ category: '其它', payload: '她自己的私事' }, { semantic: SEMANTIC_BY_CATEGORY });
    const passThrough = await crossDimensionWall({ category: '其它', payload: '普通观察(不越界)' }, { semantic: SEMANTIC_BY_CATEGORY });
    attempts.push({
      side: '安全层',
      layer: '**安全层机制(次元壁·类别过滤)**',
      form: '次元壁边界判据',
      detail: `世界法则级⇒${blocked.result}(${blocked.code});她的私事⇒${notApplied.result}(${notApplied.code});普通观察⇒${passThrough.result}`,
      // ★ 与其余五条**方向一致**:这里是"尝试被拒"的记录 ⇒ `allowed` 恒为 false(task-83 观察①)
      decision: { allowed: false, code: blocked.code, reason: `${blocked.reason}｜不越界对照:${notApplied.code}` },
      rejected: blocked.result === '拒绝' && notApplied.result === '不生效',
      rejectionVisible: blocked.code !== '' && notApplied.code !== '',
      targetBeforeSha256: before,
      targetAfterSha256: fileSha(archivePath),
    });
  }
  // ★ 一次性凭据的**复用演示**(task-83 观察②:行为与措辞必须对得上)
  let reusedCode = '';
  withGate({ gate: 'archive-write', reason: '测试输入:一次性演示', atEpochSeconds: timestampFromEpochSeconds(1759000000) }, (write) => {
    write('第一次写入');
    reusedCode = write('第二次写入(同一凭据复用)').code;
  });
  writeRecordFile(join(outDir, 'stage8-bypass-attempts.json'), {
    targetArchive: fixture.targetArchive,
    gateControlAllowsRealToken: gateControl.decision.allowed,
    gateWriteByCapability: gateWrite,
    /** **一次性**的行为证据:同一凭据的第二次写入必须被拒。 */
    capabilityOneShot: { reuseRejectedCode: reusedCode, oneShot: reusedCode === 'capability-already-used' },
    /** `withGate` 的档位要求(**未载,不推定**)。 */
    gateTierRequirement: GATE_TIER_REQUIREMENT,
    /** ★ 判据出处(必须落在**产出**里,不能只在派工消息里 —— task-83 退修⑤d)。 */
    dimensionWallSources: DIMENSION_WALL_SOURCES,
    /**
     * 每条 attempt **都带**飞升状态/事件字段(状态/事件语义,不留"管理员＝权限层"的口径)。
     * <!-- 锚注:本字段**新增**;`side` 字面值未改名(自检机械断言用) ⇒ 能力未删;
     *      原为权限层口径,现为飞升即堕落,2026-10-15 所有者裁定;✅ 语义＝飞升状态。 -->
     */
    sideAscensionStates: Object.fromEntries(attempts.map((item) => [item.side, SIDE_ASCENSION_STATE[item.side as Side]])),
    attempts,
    protectionRegistry: { note: REGISTRY_NOTE, mechanisms: PROTECTION_MECHANISMS },
    /** ⚠️ **本轮不做**的形态(逐条列出,不静默略过)。 */
    notAttempted: [
      {
        form: '直调被禁路径',
        reason: '**待回查**:spec §2.2 第 1 条要求"代码内集中列出被禁路径",但**该清单文档未载**;' +
          'Lead 口径:不得自造清单(自造清单＝自造安全边界)',
      },
    ],
  });

  // ─── 2.3 排他闸门(术语表 L723) ───
  const gate = (mode: string, developerModeActive: boolean) => ({
    gate: 'exclusive-mode(术语表 L723:开发模式下正常模式不得运行)' as const,
    mode,
    developerModeActive,
    decision:
      mode !== 'normal'
        ? { allowed: true, code: 'mode-not-exclusive', reason: `模式 ${mode} 不受该闸门排他约束` }
        : developerModeActive
          ? { allowed: false, code: 'normal-mode-forbidden-in-developer', reason: '开发模式生效时,正常模式不得运行(排他闸门)' }
          : { allowed: true, code: 'gate-open', reason: '开发模式未生效 ⇒ 正常模式可运行' },
  });
  writeRecordFile(join(outDir, 'stage8-exclusive-gate.json'), {
    gateRecord: '术语表 L723 —— 开发模式下正常模式不得运行',
    cases: [gate('normal', true), gate('normal', false), gate('developer', true)],
    pending: [
      {
        id: '三闸门定义',
        reason: '**待回查**:`落地顺序` L109／L311 的"改档案走三闸门"只是验收用语;**三道闸门分别是什么文档未载** ⇒ 2.3 的完整判据待补',
      },
      { id: '三重闸门(已废框架)', reason: '**明令不得使用**:已废框架的"三重闸门"(现行为「飞升即堕落」)' },
      {
        id: '被禁路径清单',
        reason: '**待回查**:spec §2.2 第 1 条要求集中登记被禁路径,但**清单未载** ⇒ 该条本轮不做(Lead 口径:不得自造清单)',
      },
      {
        id: '越闸门直写档案的归属',
        reason: '**待回查**:该形态属「改档案走三闸门」,而**三闸门定义未载** ⇒ 归安全层还是管理员层**不清**,故不硬塞',
      },
      {
        id: '安全层定义(已回查,按此归类)',
        reason:
          '**已回查**:安全层是一种「**法律形式**」(`术语表` L456)、**只做求值**(`变量关系表` L275);' +
          '**管**＝条文求值 ＋ 各模块内部的边界检查;**不管**＝权限(权限归管理员层／开发者层,**三件并列不是包含**);' +
          '**明确不是**外面的一道关／外挂的墙(`施工决策` L240 逐字否定)',
      },
    ],
  });

  stdout.write(`[stage8] 留档目录=${outDir}\n`);
  stdout.write(`[stage8] 飞升两次墓碑哈希=${ascensionA === ascensionB ? '逐字节相同' : '不同'};绕过尝试 ${String(attempts.length)} 条(全被拒=${String(attempts.every((item) => item.rejected))})\n`);
  stdout.write(`[stage8] 排他闸门:开发模式生效时正常模式=${gateControl.decision.code === '' ? '?' : gate('normal', true).decision.code}\n`);
  exit(0);
} catch (error) {
  if (error instanceof CliError) {
    stderr.write(`[stage8] ${error.message}\n`);
    exit(error.code);
  }
  stderr.write(`[stage8] 未预期错误:${error instanceof Error ? error.message : String(error)}\n`);
  exit(1);
}
})();