# REVIEW-R106 根目录清垃圾（先列后删）

## 一、分类计数（基线 123 条 + 1 条中途到达 = 124 条，逐条落 `_tmp/r106/inventory.md`）
KEEP 45 ｜ GARBAGE 35 ｜ USERFILE 11 ｜ UNCLEAR 33 ｜ TEMP 0

## 二、删了什么（35 条，全部 0 引用，清单先写定于 `_tmp/r106/delete-list.md`）
单字母/空目录 `a` `b` `c`；`_verif_*` 验证残留 15 个（d1 d4 f2 h14 h196v h204v h206v h207v h208v h240v h30 h30b t5 t6 v4）；
`_tmp_*` 临时件 6 个（h142_probe／tg_probe／u4c×4）；误拼接名 `=` `=equalizer-apo-config.txt`；
零字节误写文件 8 个（`**v1` `**⚠️` `**上位件**：定稿件` `**定稿件读数**…` `**性质**…` `Q-001：按推荐。…` `用途：…` `规则：…`）；
Windows 保留名 `nul`（普通 `os.remove` 报 OSError 22，改用 `\\?\` 前缀删除，见 `rm_nul.py`）。
**实际删除 34+1=35 条**，与清单逐条对上（`delete-list.md` 46 行 = 35 删 + 11 挪，与"消失了什么"e2e 比对 EXACT 1:1 MATCH）。

## 三、挪了什么（11 条 USERFILE → `user-files/`，只挪不删）
`EqualizerAPO-fork-1.4.2-x64.exe` `EqualizerAPO-installer.exe` `EqualizerAPO-mg.exe` `VBCABLE_Driver_Pack46.zip`
`disable-nahimic.ps1` `eq-final-20261118-1614.txt` `eq-final-gentle.txt` `eq-selected-20261118-1616.txt`
`equalizer-apo-config.txt` `fxsound_setup.exe` `nahimic-disable.log`（合计 92,071,959 B）

## 四、待问清单（UNCLEAR 33 条，原地未动；判不准不删）
`_asar` `_models` `_out` `_ref` `_tools` `_verify` `_备份` `_杂项` `_sample.txt` `eqapo-rollback` `fetch.mjs`
`fh6-backup` `fh6-neckfx` `fh6-universal-radio.zip` `font-probe` `forgetting_curve_fit.py` `local-model-perf-card.png`
`maogai` `mousejump` `p-01.fixed.txt` `phone` `probe-asar.mjs` `probe-zstd.mjs` `prompts` `swarm-smoke-test.txt`
`theory` `归档` + 5 份 `*.md.bak`（世界系统／参数清单／变量关系表／收束报告／文档索引）
**特别待问**：`rife-ncnn-vulkan-20221029-windows.zip`（431,540,241 B）——不在 18:33 基线 123 条内，18:58 前出现；
`harness/rife_8x`／`rife_full`／`rife_test` 像是它的解压目标 ⇒ 疑为并行任务或用户正在用，故未挪未删。
另：`core/` 按 KEEP 保留（非空垃圾，内含 `core/workbench/README.md` 指针件，说明实现唯一在 `app/src/core/workbench/`），未按任务单"单字母目录"示例删。

## 五、五份读数
| 读数 | 内容 |
|---|---|
| `_tmp/r106/inventory.md` | 124 条全表（名称/类型/体积/最近修改/分类/判定依据） |
| `_tmp/r106/delete-list.md` | 待删 35 + 待挪 11（删前写定） |
| `_tmp/r106/refs.md` | 逐条引用检查；单字符名改"路径形状"正则；PUA 字符全库 0 命中 |
| `_tmp/r106/after.md` | ①条目数 ⑥product 零变化 ⑦剩余清单 |
| 门禁 | `node app/scripts/gate.mjs --all` ⇒ **GATE PASS**（exit 0，log `_tmp/r106/gate-verify.log`） |

## 六、验收对照
① 条目数 123 → **79**（`ls -A | wc -l` 两次）。② 删除清单 ↔ 实际删除 1:1。③ 35 条全 0 引用（本轮独立复跑：单字符路径正则 0、`\x{uf02a}` 0、`_verif_` 0、`_tmp_u4c|h142|tg` 0）。
④ `user-files/` 11 条见上。⑤ GATE PASS。⑥ `product/` 2660 文件 / 21,294,492 B，与 R105 逐项相同，manifest sha256 一致。
被删条目 0 个是 git 跟踪文件（`git ls-files` 比对 0 命中）⇒ 未删掉任何项目内容。
