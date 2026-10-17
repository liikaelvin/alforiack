# 独立核验报告 · task-verify-8（A3 世界门细分码 ＋ 结构读数 ＋ 登记）

- 核验者：verifier（task-verify-8），**只读**（未改 app/**、未改 team/**、未改任何被检文件）
- 取数时点：2026-10-14T19:2x–19:28+08:00（`date` 实测 `Wed Oct 14 19:28:13 2026`）
- 判据冻结（动手前）：**采 (a)** —— 世界门因缺世界两维而拒绝时，**HTTP 响应体里透出细分码** `world-required-nature`／`world-required-civ`／`world-required-both`（按缺哪一维区分），并保留既有 `reason` 文案；同时 `check-init-world.mjs` 增加一条**对 HTTP 响应体**核所选口径的断言。核验项＝简报 1–7 条，不加试、不换词表。
- 不采信被验方自检：以下每条读数均用**自写仪器**或**自跑既有检查**取得，未引用被验方脚本作判据。

## 被检件指纹（取数时点，本核验期间逐字未变）

| 文件 | sha256 前16 | 字节 | ctx-probe 行数 |
|---|---|---|---|
| `app/selfcheck/check-init-world.mjs` | `B3D0AFA087AE0CD5` | 47081 | 764 |
| `team/theory-ledger.md` | `EE30BDEBB04F3D74` | 887774 | 5876 |
| `team/INDEX.md` | `0291B29EB299E942` | 136723 | 711 |
| `team/write-log.md` | `0278DC510E15CF05` | 701159 | 674 |

（口径＝sha256 前 16 位大写 ＋ `ctx-probe` 行数口径。改动件 `app/src/adapters/world-refusal-code.ts` `553D38C666191974`／2773 B／47 行。）

## 1. 世界门细分码真在响应体里 —— **通过**

自写仪器 `_tmp/vfy-verify8-worldcode.mjs`：`startLocalService` ＋ `buildAllRoutes`（dist）真起服务，端口 **58416**，`POST /init/archive` 三造请求，读**响应体原文**：

- 两维都缺 → `status=500` `{"code":"world-required-both","reason":"世界两维必选（S1b）：**世界两维是强制必选、无默认值**（所有者裁：「这是强制。用户必须挑」）——缺：自然环境、人文环境。请各挑一类：…"`
- 缺自然维 → `status=500` `{"code":"world-required-nature","reason":"世界两维必选（S1b）：…——缺：自然环境。…"}`
- 缺人文维 → `status=500` `{"code":"world-required-civ","reason":"世界两维必选（S1b）：…——缺：人文环境。…"}`

`HITS {"world-required-nature":1,"world-required-civ":1,"world-required-both":1}`／`EACH_EXACTLY_ONCE true`；每路 `foreign=[]`（无串味）；`reasonHasRequired=true`（既有文案在）。**三码各命中一次** ⇒ 可采信。

## 2. 负控制（码改错必 FAIL）—— **通过（差分实证，自造，未引用对方脚本）**

`_tmp/vfy8-nc-worldcode.mjs`：同一服务装配 ＋ 同一探针，只把 `/init/archive` 那道门换成"**位置真实、取值故意错**"的变体（缺自然维那一路吐 `world-required-civ`），两路对打：

- 真门三路：`both/nature/civ` ＝ `world-required-both`／`world-required-nature`／`world-required-civ`，**全对**。
- 错码变体：`nature` 路 ＝ `world-required-civ` ⇒ **判据变红**；`both`／`civ` 两路与真门**逐字相同**（不连坐）。
- `JUDGE_DISCRIMINATES true`，exit 0 ⇒ 「按响应体核码」这件事**能分辨对错** ⇒ 可采信。

（首版变体的错码未过线＝我自造仪器自身的一个假阳性，已就地更正并重跑；更正后读数如上。）

## 3. 回归 —— **通过（自跑，原样行 ＋ exit 码）**

| 检查 | 原样汇总行 | exit |
|---|---|---|
| `check-init-world` | `[check-init-world] 判据：12/12 通过；两页解析数=10378／5985；命中总=59（文件 16 个）；活链路=ok`；负控制 11 条全「有效」 | 0 |
| `check-all` | `{"total":38,"passed":28,"failed":0,"skipped":10,"exit":0,"failures":[]}` | 0 |
| `check-local-service` | `四条：4/4 通过`；负控制 NC1–NC3 全（有效） | 0 |
| `check-mobile-client` | `判据：5/5 通过`；负控制 2 条（有效） | 0 |
| `check-ui-shell` | `判据：7/7 通过`；负控制 6 条（有效） | 0 |

## 4. 写入口仍恰 5、其它 0 —— **通过**

`check-code-health` ⑥ 原样行：`PASS — 条数=5;期望=5;清单=["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]`；`check-mobile-client` ② 亦给 `其它=[]`。

## 5. 结构读数复核 —— **通过**

单独跑（**未**写 `app/data/code-health.json`；输出重定向到 `_tmp/vfy8-code-health.json`）：

- ① `PASS — 文件=133;越线=[];例外表可读=true`
- ② `PASS — 函数=305;**债额=3**;新超线=[];陈旧例外=[]`
- ③④⑤⑥ 全 PASS（`any=[]`／`TODO=[]`／`core` 违例 `[]`／写入口 5）；`EXIT=0`

自算两个函数行数（自写 `_tmp/vfy8-fnlines2.mjs`，口径＝`function 名(` 到配对 `}`；**只认函数声明**，与工程既有"朴素配对"同类但独立实现）：

- `app/src/adapters/ui-api.ts` **`buildUiRoutes` 70 行**（L153–L222）
- `app/src/adapters/ui-api.ts` **`buildWriteRoutes` 44 行**（L231–L274）

⇒ 与登记 a 段「两个曾越线函数现 **70／44** 行」**复算一致**。

## 6. 登记 —— **通过**

- `## T-342` 在场（`team/theory-ledger.md` 第 **5833** 行），且含 **a**（结构清零读数，L5838 起）／**b**（A3 细分码，L5848 起）两块 ＋ c（写入与边界）。
- 机器段 `--check` 原样读数（`team/tools/ledger-index.mjs --check`，跑两次）：`STAT ledgerHeadings=509 rows=509 noStatus=3 joinedTitles=0 … T=339 …`／`BLOCK lines=562 chars=41669`／`CHECK only（未写盘）；写盘后段内容不变（已幂等）`；**两次逐字符相同**，exit 0；跑前跑后三本账指纹**未变**（证明 `--check` 未写盘）⇒ **幂等成立**。`INDEX.md` 机器段第 645 行 `| T-342 | … | 已登记 |`。
- 三本账指纹与登记/回报值**逐字相同**（见上表）；b 段所列 6 个改动件的 sha256 前 16 位、字节数、行数**本单当场复算全部一致**（`world-refusal-code.ts` `553D38C666191974`／2773 B／47；`ui-api.ts` `D48F98260E2A6568`／23709 B／355；`world-persist.ts` `2759D69EAF0B7CD4`／8899 B／157；`local-service.ts` `9919D93E70040DB7`／9819 B／224；`check-init-world.mjs` 改后 `B3D0AFA087AE0CD5`／47081 B／764，改前 `.bak` `26A15AA824E325A6`／40849 B；`check-init-world-child.mjs` `579723A3C4C50C65`／8701 B／169）⇒ 该段**未见不实**，可采信。

## 7. 负控制之二（不存在的条目号必报「核不到」）—— **通过**

自写 `_tmp/vfy8-lookup.mjs` ＋ 自造小台账正样本：

- 不存在号：`核不到：T-9999 在 team/theory-ledger.md 中无 \`## T-9999 \` 标题（扫描行数=5876）` → **exit 3**
- 正样本（同一仪器）：`查到：T-342 落 team/theory-ledger.md 第 5833 行` → **exit 0**
- 小台账隔离样本：不存在号 `T-999` → exit 3；既有号 `T-002` → exit 0

⇒ 回查仪器**真会报错**、且同一仪器在真实台账上能查到 ⇒ 可采信。

## 证据合同（自跑，原样）

- `& $n 'app\selfcheck\check-init-world.mjs'` → **exit 0**；尾部 `[check-init-world] task-182 世界门细分码（响应体）：缺自然维="{\"code\":\"world-required-nature\",…；缺人文维="{\"code\":\"world-required-civ\",…；两维都缺="{\"code\":\"world-required-both\",…；活链路两维都缺="{\"code\":\"world-required-both\",…`
- `Select-String -Path 'team\theory-ledger.md' -Pattern '## T-342' -Quiet` → **True／exit 0**
- 两件预期产物非空：`check-init-world.mjs` 47081 B；`theory-ledger.md` 887774 B

## 边界与未核项（照实）

- 我**未**在被检文件里改一个字节：三本账 ＋ 检查件 ＋ 源件指纹在核验前后一致；`check-init-world` 的写入全在其自建沙盒 `app/data/_check-init-world-sandbox/`，核验后该目录**不存在**（已复读）。
- 未复核项：b 段中标注"改前指纹未留档＝缺口"的三件（`world-persist.ts`／`local-service.ts`／`check-init-world-child.mjs` 的**改前**值）——**核不到**，本报告不对其改前值作任何判定。
- 本报告只判"能否采信"，不作验收通过之判（解释权在所有者）。
