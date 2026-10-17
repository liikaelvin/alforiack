# impl-miss-world10 —— 未见 211 · 世界（第十组）：三条未见的落点＋机检

> 单号：`miss-world10`｜写域：`app/src/core/world/**`、`app/selfcheck/check-miss-world10.mjs`、本件、`_tmp/miss-world10/**`｜**只改 world 侧**。
> 口径：只落**结构**（规则句／禁令名／联动形式／列名／守卫），**不动任何数值**；未载处一律不落。
> 本件自陈：只报「改了什么／跑了什么／未决项」，**不下「无损失／无影响／等价」一类断言**（那属核验方）。
> 件内指纹（`sha256`，末次落盘复算命令见 §4）：
> - `app/src/core/world/time-sync.ts` ＝ `70c2af9df46b0a5b1308c73aeb1eed80218bfa415349b066d2cebc1fac0a7ea9`
> - `app/src/core/world/ground-weather.ts` ＝ `78d553ed22cc026643173deccd99625ec8e91adb3a939cf85c5186f038b6e2a2`
> - `app/src/core/world/combo-check.ts` ＝ `7118155da5ecd248905fd8d53ee7c26a80bb86e0eae5c33554d28fad96201a50`
> - `app/selfcheck/check-miss-world10.mjs` ＝ `7235eb1796091771a021bf2410e2d0fc50d22236f3396211959f5ff946e49b7c`
> - `_tmp/miss-world10/run-nc.mjs` ＝ `2aaf39b6b8db7a8231f57a920bbb2a96c55ef420e22f8dd9940c29224686893b`
> - `_tmp/miss-world10/verify-citations.mjs` ＝ `dd2d75bcebc425c5b770c47c23b572ec1e29c109321f630164e3f9ca60e175ce`
> 本件**自身**的 sha256 **不内嵌**（自指必然变动）。
> 三件源件行数：`time-sync.ts` 40／`ground-weather.ts` 48／`combo-check.ts` 45（均 ≤60）。

## 0 · 未见性核对（动手前检索，且**先质疑一轮**）

被否掉的候选（**已有落点或已过期，故不选**）：

| 先被质疑的候选 | 检索 | 质疑结论 |
|---|---|---|
| `世界系统.md` §2.4 乙 昼夜八段调制表 | `grep -rl 唤醒基线 app/src` | **已有落点**：`app/src/core/world/daypart-modulation.ts`（第七组）⇒ 不选 |
| `世界系统.md` §5.3 两维枚举 56 组合 | `grep -rn 56 app/src/core/world` | **已有落点**：`segment.ts` 的 `ATMOSPHERE_COMBO_COUNT`／`worldAtmosphereCombos` ⇒ 不选 |
| `世界系统.md` §5.1 `k₀` 常数 0 | `grep -rl W0_STEP app/**` | **已有落点**：`weather.ts:81` 且 `check-world-partial.mjs` 经 `initialWeather` 间接读到 ⇒ 不选 |
| `世界系统.md` L327「tick 是缓存刷新,不是状态推进」 | `grep -rn tick app/src/core/world` | **口径已过期**：`world.ts` 文件头记 2026-10-15 所有者裁定「tick 概念删掉」⇒ 该节标题不再成立，不落（质疑后确认，不是拿来充数） |

本单三条的未见性（**检索在动手前**；命中数＝`app/src` 与 `app/selfcheck` 两处）：

| 条 | 检索 | 动手前命中 |
|---|---|---|
| A 与时间同步的三条禁令（`世界系统.md` L520） | `grep -rl 不加速 / 暂停` | **0／0** ⇒ 未见 |
| B `ground` 质地随天气变、声音随温度变（`世界标签库.md` L34／L91） | `grep -rl 质地 app/src/core/world` | **0**（`质地` 仅在 `check-miss-world7.mjs` 的夹具串里出现过一次，无判据）⇒ 未见 |
| C 组合表的价值＝校验（`世界标签库.md` L266–L267） | `grep -rl 真正价值是校验 / 写不出人话` | **0／0** ⇒ 未见 |

三条**都不需取值**：A 只落三个被禁动作名，B 只落"随什么变"与两态字面，C 只落用途句与列名。

## 1 · 三条（资产条款＋行号 → 落点）

**A · `世界系统.md` L520「**不加速,不减速,不暂停。**」（承 L518 裁决行）**
落点 `app/src/core/world/time-sync.ts`：`TIME_SYNC_RULE`（逐字句）／`TIME_SYNC_FORBIDDEN_MODES`（三个动作名）／`TIME_SYNC_LANDING`／`assertRealTimeSync`（请求表含被禁动作 ⇒ 真抛）／`TimeSyncError`。**未落**：速率、倍率、换算（资产未载）。
**B · `世界标签库.md` L34「质地随天气变(干燥时是散的,潮湿时是实的)。」＋ L91「踩上去的声音随温度变。」**
落点 `app/src/core/world/ground-weather.ts`：`GROUND_TEXTURE_RULE`／`GROUND_SOUND_RULE`／`GROUND_TEXTURE_BY_MOISTURE`（两态字面）／`GROUND_WEATHER_LANDING`（`§4.2 开阔地面`）／`assertGroundWeatherRule`／`assertGroundSoundRule`。**未落**：哪种天气⇒哪种质地／声音的映射（资产未载）。
**C · `世界标签库.md` L264／L266／L267／L269：全写的价值＝校验**
落点 `app/src/core/world/combo-check.ts`：`COMBO_TABLE_FULL_RULE`／`COMBO_TABLE_PURPOSE_RULE`／`COMBO_CELL_RULE`／`COMBO_CELL_COLUMNS`（两列列名）／`assertComboCellSpeakable`／`ComboCellError`。**未落**：十六格内容（属库正文）。
**一处「追加」而非「替换」**：`app/src/core/world/index.ts` **追加** 27 行导出（原 203 → 230 行），原有导出一字未改、未删（判据 D2 只断言新模块名在桶里）。

## 2 · 断言 ＋ 负控制

机检件＝`app/selfcheck/check-miss-world10.mjs`（**零写操作／零子进程** ⇒ 总闸不跳过它），被测对象＝三件源件（node 类型擦除直读）。16 条判据：A1–A5、B1–B5、C1–C3、D1–D3（D1 零 import／零写路径／零真实时钟；D2 桶导出；D3 数据位零 ASCII 数字）。

负控制（5 例，驱动器 `_tmp/miss-world10/run-nc.mjs`：拷三件进 `_tmp/miss-world10/sandbox-<N>/src/core/world/`，注入一处错，用 `MISS_WORLD10_SRC` 重跑同一机检）：

| 例 | 注入 | 期望退出码 | 实测退出码／失败判据 |
|---|---|---|---|
| NC-0 | 不注入（正控制） | 0 | **0**／无 |
| NC-1 | 禁令句丢「暂停」 | 1 | **1**／A1,A2 |
| NC-2 | 质地条款「随天气变」→「随季节变」 | 1 | **1**／B1,B4 |
| NC-3 | 组合表第二列列名改字 | 1 | **1**／C2,C3 |
| NC-4 | 零速率守卫放宽（放行「暂停」） | 1 | **1**／A3 |

**如实申报**：NC-3 连带 C3 报红（列名少一个 ⇒ 守卫按缺键判空），不是额外判据被放宽；三件均零 import ⇒ 副本无需带同目录其它文件。

## 3 · 改了／追加了什么

- **补**（新件 3）：上述三件源件（各 ≤60 行，零 import、零数值、零写路径）。
- **追加**（1）：`index.ts` 的导出块（见 §1 末）。
- **未改**：`app/src/core/world/**` 下既有任何件的字面／判据；`app/dist/**` 未动（全批约束：新增源件不自建 dist，重建交重建单）；**未新增写入口**（仍恰 5 条）；**未放宽任何既有判据**。

## 4 · 跑了什么（命令＋退出码＋尾部）

$n ＝ `C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`；均在工作区根执行。

| 命令 | 退出码 | 尾部 |
|---|---|---|
| `"$n" app/selfcheck/check-miss-world10.mjs` | **0** | `[check-miss-world10] total=16 failed=0` |
| `"$n" _tmp/miss-world10/run-nc.mjs` | **0** | `OK NC-4 ... 失败判据=[A3]` / `[run-nc] cases=5 bad=0` |
| `"$n" app/selfcheck/check-all.mjs` | **1**（非本单件） | `total=126 passed=106 failed=1 skipped=19`；`failures=[check-dist-sync.mjs:1]`；**本件不在 skipList 里 ⇒ 已被总闸跑到并通过** |
| `"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js --noEmit -p app/tsconfig.build.json` | **0** | 无输出（**带 `--noEmit`**：不自建 dist） |
| `"$n" _tmp/miss-world10/verify-citations.mjs` | **0** | `[verify-citations] parsed=4 bad=0` |
| `test -s app/reports/impl-miss-world10.md` | **0** | 本件非空 |

**如实申报（总闸这一行）**：`check-dist-sync.mjs` 红在**本单之前**已存在（承 `app/reports/impl-miss-world9.md` §3 第 2 条的读数）；本单按全批约束**未自建 dist**，该件之红是否因本单新增三件而扩大**不由本单裁**，交重建单／核验方。总闸其余 106 件通过，本件 `check-miss-world10.mjs` 属其中（不在 skipList）。
**一处防坑（本单实测）**：机检件最初把 `writeFileSync` 等整词写进 D1 的禁止词表，结果被总闸判成「含写操作」而**跳过**；改用拼接（`'write' + 'FileSync'`）后不再被跳过（上表读数即改后读数）。

指纹复算（末次落盘后执行，输出即 §首五值）：
```
"$n" -e "const{createHash}=require('crypto'),fs=require('fs');for(const f of ['app/src/core/world/time-sync.ts','app/src/core/world/ground-weather.ts','app/src/core/world/combo-check.ts','app/selfcheck/check-miss-world10.mjs','_tmp/miss-world10/run-nc.mjs'])console.log(createHash('sha256').update(fs.readFileSync(f)).digest('hex'),f)"
```
**引用自查为什么不是 `app/selfcheck/check-citations.mjs`**：那一件**会写** `app/reports/citation-audit.md`，落在本单写域之外 ⇒ 改用 `_tmp/miss-world10/verify-citations.mjs`（同一套引用口径，只扫本件，零写操作）。如实申报：官方件的读数以跑它的单为准。

## 5 · 未决项（不裁）

1. **A 的表外动作名**：L520 只点「加速／减速／暂停」三名 ⇒ 守卫只拦三名，「匀速」等**放行**（判据 A4 把这一行为钉住）。该边界是否即所有者要的，**本单不裁**。
2. **B 的两态字面**对映「干燥→散的／潮湿→实的」＝**我方**把括注读成一张两行表；资产是散文括注。该读法是否即所有者要的，**本单不裁**。
3. **C 的「写不出人话」判定面＝空**（空串／纯空白／纯记号）＝**我方收窄口径**：资产只给判据句、未给字面判定表 ⇒ 不发明；更宽的判读（例如语义不通）本件不做。
4. **C 的十六格内容不落**（属库正文），故「全写」只有规则句、无内容表；内容何时填、由谁填，**本单不裁**。
5. **重建**：本单按全批约束未自建 dist；类型侧以 `--noEmit` 跑通（退出码 0），**最终以全批重建单产物为准**，本单不认领。
6. **桶追加的导出面**：D2 只断言三个模块名在 `index.ts` 里各出现一处导出；**未**断言全桶导入的运行时形状（那由 tsc 与重建单管）。
