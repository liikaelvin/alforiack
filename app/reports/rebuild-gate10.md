# 统一重建 dist ＋ 总闸 ＋ 单跑易红件（第十道）rebuild-gate10

本单只做构建与总闸：统一重建 app/dist、跑总闸、单跑易红件与新检件（check-owner-attribution／check-time-sweep／check-variable-classes）。
本单不改 src/、不改 selfcheck 脚本、不改数值、不新增写入口；**红则只报不改**（本次总闸 1 红，见 §2）。

## 1. 口径与命令（逐字，cwd＝工作区根）
捆绑 Node（记作 `$n`）：C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe
1. 构建：`& $n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json`
2. dist 一一对应：`& $n app/selfcheck/check-dist-sync.mjs`
3. 总闸：`& $n app/selfcheck/check-all.mjs`
4. 单跑：`& $n app/selfcheck/check-owner-attribution.mjs`；`& $n app/selfcheck/check-time-sweep.mjs`；`& $n app/selfcheck/check-variable-classes.mjs`
日志留档：_tmp/rebuild-gate10/ 下 tsc.log、dist-sync.log、check-all.log、owner.log、time-sweep.log、varclass.log、dist-before.txt、dist-after.txt、t0.txt、t1.txt

## 2. 读数（本单实跑，2026-10-16 22:36:39–22:37）
| 命令 | 退出码 | 读数 |
| --- | --- | --- |
| tsc -p app/tsconfig.build.json | **0** | 零诊断（tsc.log **0 行**），22:36:39→22:36:42 |
| check-dist-sync.mjs | **0** | 源 .ts=266；dist .js=266／.d.ts=266／.js.map=266；一一对应=true |
| check-all.mjs | **1** | total=116 passed=96 **failed=1** skipped=19；failures=[check-time-sweep.mjs code=1] |
| check-owner-attribution.mjs（单跑） | **0** | files=636 marked=498 traceable=460 whitelisted=28 exception=10 suspect=0；负/正控制 true true true true |
| check-time-sweep.mjs（单跑） | **1** | 判据 **7/8**：PASS ①②③⑤⑥⑦⑧；**FAIL ④**（标注引文与该行原文对不上）异常=[参数清单.md L316／L967／L971] |
| check-variable-classes.mjs（单跑） | **0** | 八源 mixed=**0**；NEGCTL 4/4 ok；D_ROSTER n=13 |

- 总闸汇总行（逐字，skipList 已截断）：
```
[check-all] {"total":116,"passed":96,"failed":1,"skipped":19,"exit":1,"failures":[{"file":"check-time-sweep.mjs","code":1,"error":""}],"skipList":[{"file":"check-all.mjs",...
```
- 三件新检件均**不在 skipList**（skipList 19 条已展开核对）；故 owner-attribution／variable-classes 的**退出码 0 是总闸内读数**，总闸唯一红＝time-sweep。
- owner-attribution 附报裸词层（裁定|原话，不含所有者）：命中 2034、指不到 484，脚本自注「仅对照，不作判据」。

## 3. 产物确认（本单写域 app/dist/**）
tsc 退出 0 后：dist 文件 **780→798（+18，无删除）**，新增恰为 6 件源 ×（.js／.d.ts／.js.map）＝arousal-timing-effects／emotion-memory-lines／shock-gain-shape（core/memory）＋consequence-closure／explicit-rule-entry／state-blind-judgment（core/protection）。
构建窗口内 dist 下 **798 件 mtime 全部落在本次窗口**（-newer t0＝798／798，-newer t1＝0）＝全量重发；窗口内 app/src/** 改动 0 件（本单只写 app/dist、app/reports/rebuild-gate10.md、_tmp/rebuild-gate10/）。

## 4. 与上一道对比（只报数字）
rebuild-gate9 载 **113／93／1／19**；本次 **116／96／1／19**（total＋3、passed＋3、failed 持平）。app/selfcheck/*.mjs 计数 116＝check-all 的 total；96＋1＋19＝116 闭合。
检件三件指纹（本单实算 sha256_16）：check-owner-attribution.mjs **92e6075671b12fd3**（12232B／127L）／check-time-sweep.mjs **653091fc27277c63**（12526B／138L）／check-variable-classes.mjs **dbfc2b82ec47cd5f**（5905B／93L）。

## 5. 未决项（只报不修）
- **唯一的红＝check-time-sweep（④）**。较 gate9（③④ 同红）变化：**③ 已转绿**（正文 sha256 与底本一致），④ 仍红且异常行同为参数清单.md L316／L967／L971。**因果与修法不由本单裁**，只报读数。
- 构建**不清 outDir**（tsconfig.build.json 无 clean），源被删则产物残留，靠 check-dist-sync 的孤儿口径兜；check-dist-sync 只核名字一一对应，**不查内容新旧**。
- 本报告不含「.md ＋ 行号 ＋ 引文」型引用（§ 中文件名一律不加反引号）；SEAL 已按 §6 口径复算，可离线复现。
- 本单未做任何「无损失／不影响别处／等价」断言——那属核验方。

## 6. 指纹
SEAL 口径沿用 rebuild-gate2..gate9：**SEAL 整行删除后全文的 sha256**，可离线复算。
SEAL = f4189a2120ed2dfd78e975c57759701d2d9aba33273e54475ff928c74f6af0fc  （本行之外全文 sha256；该输入 4821 B／47 行；本报告全文 4988 B／48 行）
SEAL 复算命令（逐字）：`node -e "const fs=require('fs'),c=require('crypto');const s=fs.readFileSync('app/reports/rebuild-gate10.md','utf8').split('\n').filter((_,i)=>i!==46).join('\n');console.log(c.createHash('sha256').update(Buffer.from(s,'utf8')).digest('hex'))"`
