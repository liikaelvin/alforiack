# fix-time-leak-194 —— 修 `app/src/cli/turn-local.ts:194` 固定步长（`+120`）

本件只记本单（`leak-fix`）改了什么、怎么验的。**不自证「无影响」**——旁证读数照实列，结论留给核验方。

## 0 · 裁定原文与出处（按裁定修的依据）
- 出处 A：`app/reports/time-cleanup-verify.md` §1-2：
  「**真漏 1 处（固定步长·活代码·写域内）**：`app/src/cli/turn-local.ts:194`
  `{ archive: …, deadline: { __kind: 'timestamp', epochSeconds: nowSeconds + 120 } },`
  ——凭空造 120 秒预算 …… 位于 `app/src/**` ⇒ **属真实遗漏**，非写域外。」
- 出处 B：同件 §4：「**有无遗漏：部分通过**——活代码**真漏 1 处**（`turn-local.ts:194` 的 `+120`，
  自认未修，**属写域内**）」。
- 出处 C：`app/reports/time-cleanup.md` §4-5：「同一类固定步长 …… 本单**未动**（不擅自扩大战线）」。
- **为何不按「允许的入口内等待」保留**：那类是 **`L172` 起服务的健康轮询**（`500ms×240` 有界等待，
  已在文件头「M15 留痕」段登记，属**等待**）；`L194` 的 `+120` 是 `runTurn` 的**截止时刻预算（终点）**——
  不同轴。裁定只给了两条路：**去固定步长** 或 **改成明确可解释的等待**；它既不是等待，故走**去固定步长**。

## 1 · 改前 → 改后（改了什么：**替换**，不是叠加）
| 位点 | 改前 | 改后 |
| --- | --- | --- |
| `turn-local.ts` L194（现 L210） | `epochSeconds: nowSeconds + 120` | `epochSeconds: deadlineSeconds` |
| 参数面 | 无 `--deadline` | **新增必填** `--deadline <绝对截止时刻(秒)>` |
| 校验 | 无 | `requiredDeadline()`：缺参／非有限／`<= 0` ⇒ `CliError(2)`（用法错，可见失败） |
| 文件头 | `用法`／退出码／M15 段 | 补 `--deadline`；退出码 2 注明含缺 `--deadline`；M15 段补「与 `deadline` 预算相区别」一行＋行号漂移（+8） |

**同口径先例（照抄既有第三件，不自创形状）**：`app/src/cli/export-prompt.ts` L56–60 与
`app/src/cli/probe-local.ts` L56–59 都是 `required('deadline')` ＋ 「必须是正的绝对时刻(秒)」＋ `CliError(2)`；
`core/turn.ts` `TurnInput.deadline` 注释：「**截止时刻(绝对时刻,由宿主给定)**……超时秒数**文档未载** ⇒ **不发明默认值**」。
⇒ 本单**没有**发明任何秒数（既无用例值、也无兜底值），`120` 不再出现在可求值代码里。

## 2 · 自检 ＋ 负控制（**断言必须能真报错**）
自检件：`_tmp/leak-fix/assert-deadline.mjs`（**不属 `app/selfcheck`，不新增产品写入口**）。
口径：**剔注释后**再求值（文件头与 `requiredDeadline` 注释里**故意保留** `+ 120` 字样作留痕，非可求值代码）。

`$n _tmp/leak-fix/assert-deadline.mjs` ⇒ **exit 0**，逐行：
```
[assert-deadline] 真件：裸造步长=null；接宿主参数=true ⇒ PASS
[assert-deadline] NC-1 人造固定步长 ⇒ 命中 "nowSeconds + 120"（必须非 null）⇒ PASS
[assert-deadline] NC-2 抹掉宿主接线 ⇒ 组合断言 FAIL=true（必须 true）⇒ PASS
[assert-deadline] exit=0
```
- **NC-1（真报错）**：把 `epochSeconds: deadlineSeconds` 换回 `nowSeconds + 120`（临时副本
  `_tmp/leak-fix/mutant.ts`）⇒ 命中 `nowSeconds + 120` ⇒ 同一断言必然 FAIL。
- **NC-2（真报错）**：抹掉 `requiredDeadline(flag('deadline'))` 接线 ⇒ 组合断言 FAIL。
- **CLI 侧负控制（真报错）**：缺 `--deadline` ⇒ `exit=2`；`--deadline 0` ⇒ `exit=2`（下节原样）。

## 3 · 回归读数（本单自跑，原样）
| 命令 | 退出码 | 原样尾行 |
| --- | --- | --- |
| `$n app/dist/cli/turn-local.js --turn "今天过得怎么样？" --deadline <墙上钟+120s> --out-dir _tmp/leak-fix/run1` | **0** | `[turn-local] 模型=stub;应答长度=48;usage=null;留档=…\_tmp\leak-fix\run1\turn-local-stub-2026-10-16T06-09-38-607Z.json` |
| 同上**去掉** `--deadline` | **2** | `[turn-local] 缺少或非法 --deadline：必须是正的绝对时刻(秒)（截止时刻由宿主给；不发明默认值）` |
| 同上 `--deadline 0` | **2** | 同上 |
| `$n app/selfcheck/check-all.mjs` | **1** | `[check-all] {"total":55,"passed":40,"failed":2,"skipped":13,…,"failures":[{"file":"check-eval-emo.mjs","code":1},{"file":"check-mem-three-quantities.mjs","code":1}]}` |
| `$n app/selfcheck/check-time-sweep.mjs` | **0** | `[check-time-sweep] 判据=8/8 通过；冲突行=129；文件=26` |
| `$n app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=150;dist .js=150;.d.ts=150;.js.map=150` / `PASS —— 一一对应=true` |
| `$n app/selfcheck/check-time-contract.mjs` | **0** | `[selfcheck] 5/5 通过 · 衰减量 = 0.229740` |
| `$n app/selfcheck/check-code-health.mjs` | **0** | `…写入口=5`（**写入口仍恰 5 条**） |
| `$n app/selfcheck/check-turn-model.mjs`（**非本单验收项，旁证**） | **1** | `[check-turn-model] 判据：5/9 通过`；FAIL ① ② ④ 与 NC-2（见 §4-①） |

- `check-all` **failed=2**：两条失败件是**本批他单**新加的（`check-eval-emo.mjs`／`check-mem-three-quantities.mjs`），
  非本单产物；brief 记的现状总闸是「53 项／40 过／0 失败／13 跳过」，本单读数与之**不可直接相减**（项数已 55）。
- `dist` 已重建（`tsc -p tsconfig.build.json` ⇒ exit 0）；`check-dist-sync` 一一对应通过。

## 4 · 未决项（照实申报，不代裁）
1. **`check-turn-model.mjs` 被本单改动打到**（`5/9`，改前基线 `9/9`）：该件 `run()`（L69）的 4 次调用
   **不带 `--deadline`** ⇒ ① ② ④ 因 `exit=2` FAIL，NC-2 因「无可篡改留档」失效。
   **该件不在本单写域**（写域＝`app/src/cli/turn-local.ts`／本件／`_tmp/leak-fix/**`）⇒ 本单**未改**。
   修法（**未执行**，供派单）：`check-turn-model.mjs` L69 的 `run()` 里补 `'--deadline', String(<宿主给的绝对时刻>)`
   ——与 `export-prompt.ts`／`probe-local.ts` 的调用口径同形。**是否需要**由所有者裁。
   （旁证：`check-all` **跳过** 含 `child_process` 的件 ⇒ 本件**不进总闸**的 failed 数。）
2. **口径归属未定**：`--deadline` 的**值**从哪来（操作者手给 / 上游脚本 / 配置项）**文档未载**，
   本单**只留必填入口、不留默认值**，不发明。
3. **未核项**：`app/dist/**` 的重建属本单产物（`check-dist-sync` 通过）；`app/verify/.task139-build/**` 旧产物
   照 `time-cleanup-verify.md` §1-3 仍**未纳入判据**，本单未动。

## 5 · 本单落盘件与指纹（sha256 全 64 位；另一份同内容在 `_tmp/leak-fix/fingerprints.txt`）
| 文件 | bytes | sha256 |
| --- | --- | --- |
| `app/src/cli/turn-local.ts` | 16477 | `5a1197a93d19cb5bde468d94c8c9dc8ca976115eefbc0965ee9cee3f2f7c0ec3` |
| `app/dist/cli/turn-local.js`（构建产物，`tsc` 重建） | 16206 | `8b8ba849b78ae1e26cc3cc9ae180ec39882afb82e70af06568d86d4a7f12c8e2` |
| `_tmp/leak-fix/assert-deadline.mjs`（自检件） | 2510 | `5a1dbbb9e447328855c998d934c972aac6391fff4db59f06377941d6da2c1bd0` |

**本件不自指指纹**（写进正文会改变该值）：`app/reports/fix-time-leak-194.md` 的 sha256 **不在此表内**。
指纹读数当刻 ＝ 上面这条命令跑完、本件定稿前；`turn-local.ts`／`dist`／自检件此后未再编辑。
