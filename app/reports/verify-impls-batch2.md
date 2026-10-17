# 核验报告：飞升／时间贯穿／调试页第二批（含空壳与放宽排查）

verifier: verify-impls2（独立核验，**不采用被验方自检结论**；仪器＝我自写的 `_tmp/verify-impls2/probe.mjs`）

## 判据（动手前冻结，原文照抄；未加试、未换词表、未改样本量）
1. `app/reports/verify-impls-batch2.md` 存在且非空（证据契约）。
2. 三项实现「是否真实现（不是空壳）」：逐项自读 spec／设计件后核代码，抽 ≥6 处回查行号。
3. 空壳三查：函数不生效／常量无人用／断言被放宽。
4. 自己跑 `check-all` 给退出码；负控制 ≥2（如把「管理员」判据改宽 ⇒ 必红）。

## 一、指纹（每条读数与当时指纹同引；sha256 前 16 位）
| 件 | 行数 | sha256_16 | 与被验方申报 |
|---|---|---|---|
| `app/src/core/authority/ascension-flow.ts` | 196 | `66b8d14b1d08c669` | 相符 |
| `app/src/core/world/time-trace.ts` | 255 | `2d4192869e64a612` | 相符 |
| `app/src/adapters/ui-api-debug-records.ts` | 114 | `ce4bcc5b7e7c614c` | 相符 |
| `app/src/adapters/ui-api-debug.ts` | 186 | `229c41bef5027686` | 相符 |
| `app/src/cli/debug-page.ts` | 169 | `b965246d1825c156` | 相符 |
| `app/selfcheck/check-{ascension,time-trace,debug-page}.mjs` | 195/242/115 | `608a0b4f7c3b7241`／`642de8ef1a86a01b`／`da4afc65ab3e38af` | 前两者相符 |
| 我的仪器读数 `_tmp/verify-impls2/probe.log` | 52 断言 | `5376e52fb1c02258` | — |

## 二、六项核结果（**实跑**：载入 `app/dist` 真产物 ＋ 我亲自跑 CLI；**推读**另标）
| # | 核验项 | 结论 | 回查行号＋原样句 |
|---|---|---|---|
| 1 | 飞升·触发判据与三闸门文本 **逐字** | 通过 | `ascension-flow.ts` L28 `export const ASCENSION_TRIGGER = '管理员';`；L37/39/41 三句＝§8.1 L92/93/94 逐字；我另测 7 条非整串（`我是管理员`／`管理員`／`admin`／`管理员权限`／`管理员。`／`管理 admin员`／空串）**误触发 0** |
| 2 | 飞升·冷静期＝调用方给值、边界 1799/1800 | 通过 | L129 `return atEpochSeconds - attempt.cooldownStartedAtEpochSeconds >= attempt.cooldownSeconds;`；我实跑 `early=cooldown-not-elapsed/grant=false`、`onTime=ascension-granted`、门②确认前不算满 |
| 3 | 飞升·取消＝拒绝＋权限面＝扫墓（无墓碑／无 `safe_frozen`／视图只读） | 通过 | L183 `attempt: Object.freeze({ ...attempt, phase: '已拒绝', askedGate: attempt.askedGate, cancellation }),`；L192 `if (action !== '扫墓') {`；三门取消皆 `ascension-denied`、`grant=undefined`、`'safe_frozen' in attempt=false`、写视图抛错 |
| 4 | 时间贯穿·处处留痕（M 五字段＋链可被**第三方哈希**独立重算） | 通过 | `time-trace.ts` L126 `` return `fnv1a64:${hash.hashBody( ``；L224 `const expected = entryHashOf(hash, entry, previous);`；我自写 FNV-1a＋自写规范化**独立重算逐条相同**（`自算首条=fnv1a64:900e41baba1dbd97 实存=同值`） |
| 5 | 时间贯穿·只增锚点＋回滚判定五型（正样本不误报） | 通过 | L158 `if (atEpochSeconds <= state.lastAppliedAnchorAt) return state;`；L203 `if (head !== state.chainHead) {`；L207 `if (lastAt < state.lastAppliedAnchorAt) {`；干净序列 `rolledBack=false`，五型篡改分别报 `chain-break`／`time-rewind`／`count-rewind`／`chain-head-mismatch`／`anchor-beyond-chain` |
| 6 | 调试页第二批·记录层只读收集＋L3 渲染＋CLI **真跑** | 通过 | `ui-api-debug-records.ts` L46 `const names = readdirSync(path, { withFileTypes: true })`；`cli/debug-page.ts` L37 `const READS = ['/present/self', …]`（7 条 GET）；L143 `writeFileSync(join(outDir, 'debug-page.html'), html, 'utf8');`；**我自跑** ⇒ exit 0、`GET=7（POST=0）；状态=200×7；记录层=stored 2 条`（2 条＝我自己造的夹具，坏 JSON 1 件如实计 unreadable）；我自解析产物 `writes=[]`、fetches 全 `GET … → 200`、页三层标题齐、`<h4>第 N 条` 恰 2 节 |

**推读（非实跑，明确标注）**：未通读 `app/src` 全库；未接线的结论来自「静态扫导入方 ＋ 我实跑 CLI」两项，未做整仓运行期调用图分析。

## 三、空壳三查（命中 6 例，如实列；均**只报告不修**）
| 查项 | 命中 | 证据 |
|---|---|---|
| 函数不生效 | **1 例＋1 附例** | ①`core/world/time-trace.ts` 在 `app/src` 内**导入方＝0**，且 `core/world/index.ts` 未再导出它（`含 time-trace=false`）⇒ 生产路径无调用方，只有 `check-time-trace.mjs` 跑它。②`ascension-flow.ts` 只被 `core/authority/index.ts` 再导出，唯一导入该 barrel 的 `cli/stage8.ts:23` 取用的是 `GATE_TIER_REQUIREMENT, ascend, attemptDirectArchiveWrite, requireState, verifyMark, withGate` ⇒ **无一飞升符号被取用**。两例均与设计件「落盘边界待所有者裁」同向，属**未接线**而非错实现 |
| 常量无人用 | **2 例＋1 备注** | ①`REFUSAL_DETAIL` 全仓出现 2 次（定义＋barrel 再导出），**无读取方**，`app/selfcheck` 也不引用。②`ASCENSION_COOLDOWN_PARAM` 同样 2 次、**无读取方**（§8.2 L108 要求「调值须回写 `参数清单.md` #80」，而参数名常量无人接线）。备注：`GATE1_TEXT` 值被机检断言逐字固定，但 `beginAscension` 的返回值里**不承载门①逐字文本**（`decision.reason='用户文本＝「管理员」三字'`）⇒ 门①文本只有常量、无行为出口 |
| 断言被放宽 | **3 例（低危，待所有者审）** | ①`check-debug-page.mjs` L60 出处判据 `/\.(?:ts\|md\|json)\b.*L\d\|键\s\|文件名/u` ⇒ 格内只要含「键 」或「文件名」即算「带出处」，与判据头条「每行都带**文件＋行号**出处」不完全一致。②`ascension-flow.ts` L99 `if (userText.replace(/[,\s]/gu, '') !== ASCENSION_TRIGGER) {` 与文件头自述「用**整串相等**，不做包含」不符：实为**剔 ASCII 逗号与空白后**整串相等（我实测 `' 管理员 '`⇒触发、`'管理员，'`⇒不触发）；`check-ascension.mjs` L59 已把 `' 管理员'` 固定为应触发 ⇒ 空白容忍被写成预期，比 §4 字面宽。③`check-debug-page.mjs` L102 负控制⑦只把 `// writeFileSync` **注释文本**串进源码再跑正则 ⇒ 验的是正则本身，不是收集器真实写入行为（行为级证据由我的 D·只读断言给：收集前后目录 4 件 sha256/mtime 全同） |

## 四、check-all 自跑读数（**我自己跑**，非引用）
- 命令：`<node> app/selfcheck/check-all.mjs`（`node`＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`）⇒ **exit 0**
- 尾行原样：`[check-all] {"total":49,"passed":36,"failed":0,"skipped":13,"exit":0,"failures":[],"skipList":[…]}`
- **只报不修**：skipList 里 `check-ascension.mjs`＝「含 child_process／spawn」、`check-debug-page.mjs`＝「含写操作（总闸不改盘）」⇒ **本批这两件机检不在总闸覆盖内**（`check-time-trace.mjs` 未被跳，计在 36 里）。

## 五、负控制（我自己做，4/4 真报错 ⇒ 对应断言有效）
| 编号 | 改坏点（在 `_tmp/verify-impls2/mut` 对 **dist 产物**做文本变异，不碰 `app/dist`） | 结果 |
|---|---|---|
| N1 | `!== ASCENSION_TRIGGER` → `.includes(ASCENSION_TRIGGER) === false`（判据放宽） | **A·非整串不得触发** 报红 ⇒ 有效 |
| N2 | `>= attempt.cooldownSeconds` → `>= 0`（取消冷却） | **A·冷却 1799s 拒** 报红 ⇒ 有效 |
| N3 | `if (entry.entryHash !== expected \|\| entry.prevFingerprint !== previous) {` → `if (false) {` | **T·NC1 篡改 ⇒ chain-break** 报红 ⇒ 有效 |
| N4 | `if (records.length === 0) {` → `if (false) {`（空目录也报 stored） | **D·有空目录 ⇒ stored=false** 报红 ⇒ 有效 |
正样本：同 52 条断言在真产物上 **全绿**（`[probe] 断言=52 失败=0`，exit 0）⇒ 四条负控制不是恒红。

## 六、待所有者审（只报不修）
1. **未接线**：`time-trace.ts` 无生产调用方、`core/world/index.ts` 不导出它；`ascension-flow.ts` 的导出无取用方 ⇒ 「落盘/接线」是否本批该做，归所有者（设计件 §4-② 原写「未裁」）。
2. **参数名常量无接线**：`ASCENSION_COOLDOWN_PARAM` 无人读 ⇒ §8.2 L108「调值须回写 `参数清单.md` #80」的落地位置待定。
3. **判据用词**：`ascension-flow.ts` 文件头「整串相等」与 L99 实码（剔逗号/空白）不一致，请裁定容差口径（含全角逗号 `，` 不在容差内）。
4. **无法判定**：`app/reports/god-block-invariants-v2.md`（74 行／`5997f552c84b6450`）**现已存在**，`impl-ascension.md` §4-4 声称「全仓 glob 无命中」**已过期**；飞升实现**未与该库对表**（该库 L30 INV-013「安全规则表只读，只有管理员可改」与 §8.3「管理员无写权限」是否相冲，我**判不了** ⇒ 无法判定）。
5. `check-debug-page.mjs` 判据②出处位含「键 」/「文件名」替代式；负控制⑦为文本级 ⇒ 是否收紧归该件作者。

## 七、结论
**通过**（三项皆真实现，非空壳）：六项核验全绿、我自写 52 条断言 52/52、4 条负控制**全部真报错**、`check-all` 自跑 **exit 0**（`failed=0`）。
**空壳/放宽各几例**：函数不生效 **1 例＋1 附例**；常量无人用 **2 例＋1 备注**；断言被放宽／弱 **3 例** —— 合计 6 例命中，全部**只报告不修**，其中 1 项（god-block 对表）**无法判定**。
