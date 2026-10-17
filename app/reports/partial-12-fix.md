# partial-12-fix —— 修 C12 的 D1（读数不实 14↔11）／D2（NC 编号失准）／D3（「多余行」无用例）

- 单号：`partial-12-fix`；执行：dev-core；写域：`app/src/core/world/**`、`app/selfcheck/check-partial-12.mjs`、本件、`_tmp/p12-fix/**`。
- 被修对象：`impl-partial-12.md`（102 行／`bf6cb3822307bb73`）与其仪器 `check-partial-12.mjs`；核验件 `verify-partial-12.md` 判「部分通过」，缺陷三处即 D1–D3。
- 捆绑 Node（下称 `$n`）：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`。

## 〇、写了什么（「补」与「替换」分开记）

1. **替换** `app/selfcheck/check-partial-12.mjs` 的负控制段：编号重排（D2）＋新增「多余行」专用例（D3）＋新增 P7（D1 从实际重算）。
2. **补** `_tmp/p12-fix/recompute-d1.mjs`（新，35 行）：D1 的独立重算脚本，全部读数由实际文件算，不写死行号／行数。
3. **补** 本件。
4. **未碰** `app/src/core/world/weather-modulation.ts`（60 行／`361226b8aa6475bc` 保持原样：三处缺陷都不在它里面）；**未碰** `app/src/core/world/index.ts`（369 行／`34f295df98f3867a` 与核验方读数一致）。

## 一、D1「桶追加 14 行」⇒ 真值 **11 行**（从实际重算）

- 口径：总行数（369）− 上一单 `impl-partial-7.md` 记录的基线行数（358）＝ **11**；另用**内容锚**独立算一次：从 `// **C 类第 12 条 \`partial-12\`**` 所在行（L359）起至 EOF 的非空行＝**11**（其中注释 1 行、`export {…}` 9 行、`export type` 1 行；块内 export 语句 2 条）。
- 复算命令与读数（`$n _tmp/p12-fix/recompute-d1.mjs`，exit 0）：
  `桶总行数=369；追加块锚行=L359`；`追加块非空行数=11`；`partial-7 记录的基线行数=358；按该基线差分=11`；`块内 export 行数=2`。
- 检件内已把该数**改成机读**：P7 两断言（内容锚唯一／追加块导出符号齐全：7 值＋1 型），并把实测行数打印为
  `[check-partial-12] 桶追加行数=11（内容锚 L359 → EOF 非空行；从实际重算，不写死）`——不再由散文复述。
- **「14」的三处复述在 `impl-partial-12.md`（L7／L31／L85 一带）与交接单里，属本单写域之外**，我**没有**改它；本件给出真值 11 与其复算依据，供记账方替换。
- 附：核验件称「`head -358` 的 sha16＝`eec730c3ce425044`，与 `impl-partial-7.md:92` 一致」。我今日重算 head-358 得 `8616b45beafe5805`（按行 `\n` 重接）／`ca2caf2f4bb16f75`（按原文件字节 `sed`），**两者都不等于 `eec730c3ce425044`**。⇒「既有 358 行一字未改」这条**我无法用内容哈希复核**（工作区非 git 仓、无基线副本），只报读数不表态；能确证的是行数差 11 与追加块内容。

## 二、D2「判据引用的 NC 编号与仪器不符」⇒ 仪器按冻结清单重排编号

`_tmp/partial-12/criteria-frozen.md`（20 行／`ce8c99858a89a4d3`，不在我写域，**未改**）写的指涉是：J5→NC5／NC6、J6→NC1–NC4／NC7、J7→NC8／NC9。改后仪器**实测编号**（`recompute-d1.mjs` 扫检件得 `NC1…NC14`，个数 14）与清单**逐条对齐**：

| 判据（frozen） | 清单所指 | 仪器实际断言（改后） |
|---|---|---|
| J5 七名命中／表外名抛／重复登记抛 | NC5／NC6 | NC5 查询表外名→「不是七种天气」；NC6 查询遇重复→「重复登记」 |
| J6 数字幅度／未知落点／缺行／多余行／名字不在七名 | NC1–NC4／NC7 | NC1 出现数字；NC2 不在资产四值；NC3 缺行（6 行，点「实得 6」）；NC4 多余行（8 行，点「实得 8」）；NC7 不是七种天气 |
| J7 合法克隆零违例／空表报「恰七行」 | NC8／NC9 | NC8 合法克隆违例 0；NC9 空表→「恰 7 行」＋「实得 0」 |
| 清单外扩展形状（顺排，不改上面编号） | — | NC10 七行内重名；NC11 实现方式空；NC12 无调制行给落点；NC13 有调制行留 `——`；NC14 无调制行不在末位 |

改后**不再有任何静默映射**：`P4`＝J5 的「七名各命中」、`P5`＝J6 的「真表零违例＋assert 不抛」，检件头注释也写死了这套编号口径。

## 三、D3「多余行无专用 NC」⇒ 新增 NC4，与「缺行」分列

- NC3（缺行）：`clone().slice(0, 6)`，断言报错同时含「恰 7 行」与「**实得 6**」。
- NC4（多余行）：7 行＋1 行（8 行），断言报错含「**实得 8**」，与缺行**两个独立用例、两条独立断言**，不再共用同一句文本。
- 顺带把 NC10 改成「七行内重名（非多余行）」（`rows[1].weather='晴'`），使它与 NC4 的报错文本不同：负控制文本实测 **14/14 互异**（原为 11/11）。

## 四、命令与退出码（全部在最终改动之后自跑）

| # | 命令（原样） | exit | 末尾读数 |
|---|---|---|---|
| 1 | `$n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | **0** | 无输出（干净构建） |
| 2 | `$n app/selfcheck/check-partial-12.mjs` | **0** | `桶追加行数=11…`；`负控制报错文本种类=14/14`；`41/41 通过`（改前 37/37） |
| 3 | `$n app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=377;dist .js=377;.d.ts=377;.js.map=377`；`PASS —— 一一对应=true` |
| 4 | `$n app/selfcheck/check-all.mjs` | **0** | `{"total":178,"passed":151,"failed":0,"skipped":27,"exit":0,"failures":[]}` |
| 5 | `$n _tmp/p12-fix/recompute-d1.mjs` | **0** | 见 §一（桶 369、追加块 11、锚 L359、NC1–NC14） |

## 五、指纹（重算脚本输出，非手抄）

| 件 | 行 | 字节 | `sha256_16` |
|---|---|---|---|
| `app/src/core/world/index.ts` | 369 | — | `34f295df98f3867a` |
| `app/src/core/world/weather-modulation.ts` | 60 | 5182 | `361226b8aa6475bc` |
| `app/selfcheck/check-partial-12.mjs`（改后） | 138 | 11407 | `e94aaecfec3a9fd1` |
| `_tmp/partial-12/criteria-frozen.md`（未改） | 20 | 2118 | `ce8c99858a89a4d3` |

（本报告自身不自指指纹：写入正文即改变自身指纹。）

## 六、未决项（**不自证**：不声称「无损失／无影响／等价」）

1. **D1 的两处散文（`impl-partial-12.md` 与交接单）不在我写域**，真值 11 只落在本件与检件 P7；是否回填由记账方／该件所有者定。
2. **`check-partial-12.mjs` 仍被总闸跳过**（skipList 里「含写操作（总闸不改盘）」，因 P6 来源行含 `writeFileSync` 字面）：178／151／0 的计数不含本检件；单跑 exit 0。
3. **检件 138 行**（改前 116）：超出本批「≤50 行」的建议值——那是给新模块的；仪器件按既有仪器量级（`check-partial-10.mjs` 103 行）。如实记，未获豁免。
4. **「既有 358 行未改」无法复核**：hash 重算与 `impl-partial-7.md:92` 记录不一致（`8616b45beafe5805`／`ca2caf2f4bb16f75` vs `eec730c3ce425044`），无 VCS 基线，只报读数。
5. `app/dist/**` 在写域外，`weather-modulation.ts` 未改故其 dist 产物不变；本次 `tsc` 按全量 outDir 重写，属既有流程。
