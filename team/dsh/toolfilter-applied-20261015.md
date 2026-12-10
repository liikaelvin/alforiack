# 工具收紧「落地 A」应用记录（duty-table.json · toolFilter.allow）

- 任务 `task-apply`｜时点 **2026-10-14 21:03 +0800**（本机 `Get-Date` 读数；批次台账口径日 = 2026-10-15）
- 依据：所有者授权「方式 A」；名单来源 `team/tools/role-allowlists.json`（唯一来源，未自创名字）；逐角色理由见 `team/dsh/toolfilter-plan-20261015.md` §3／§5
- **只动 `toolFilter`**：`model`／`reasoningEffort`／`maxTokens`／`persona`／`id`／`label`／`fallbacks`／`provider` 一字未改；顶层 `version`／`updatedAt`／`override` 未改
- **未碰**：`C:\Users\lenovo\.dsh\profiles\**`、`app/**`、资产正文、`team/spec-ui.md` §3
- **本批未重启宿主**（手改 JSON 需重启才生效，见下「生效条件」）

## 1 · 指纹（改前 → 改后）

| 项 | 改前 | 改后 |
|---|---|---|
| 路径 | `C:\Users\lenovo\.dsh\storages\swarm\duty-table.json` | 同 |
| sha256_16 | `d6cce39ae8f87754` | `1f89f2f81d673b29` |
| 字节 | 13,004 | 13,229 |
| 行数 | 238 | 266 |
| 取数 | `_tmp\ctx-probe.mjs`（node，exit 0） | 同 |

改前 sha256 全值 `d6cce39ae8f877549794f0d4d4be0761a55e61c781e2387fe7d918d89a97ecb5`（2026-10-14 21:03:18 读数）。

## 2 · 备份

- `C:\Users\lenovo\.dsh\storages\swarm\duty-table.json.bak-20261014-210322`（13,004 B，sha256 `D6CCE39AE8F877549794F0D4D4BE0761A55E61C781E2387FE7D918D89A97ECB5` = 与改前逐字节一致）
- 注：与计划件 §5 建议的备份目录（`dsh-admin\backup-desktop-profile\`）不同——本任务书写域只到 `storages\swarm\**`，故按任务书要求备份到**同目录**（`.bak-<yyyyMMdd-HHmmss>`）。

## 3 · 改前闸（必做，全 exit 0）

命令：`node team\tools\check-toolfilter.mjs --all` ⇒ **11 份清单全「合法」、非法 0 份、exit 0**（known-tools.json 90 名／16,281 B／`f8ac59e003189314`）。

## 4 · 逐角色 allow 条数（改后实测，`ConvertFrom-Json` 读回）

role | allow 条数 | toolFilter 键
---|---|---
architect | 14 | `allow`
dev-core | 15 | `allow`
verifier | 14 | `allow`
archivist | 15 | `allow`
expert | 16 | `allow`
integrator | 14 | `allow`
wordsmith | **2** | `allow`
builder | 14 | `allow`
reviewer | 14 | `allow`

**9 / 9 全部只有 `allow` 键**：未写 `deny`，**也未写 `deny: []`**（空数组会被 swarm 拒绝启动）。

写法：`{"allow": [...]}`；缩进沿用现文件 2 空格。
写入脚本 `team/dsh/apply-toolfilter-20261015.mjs` 内置两道中止自检：① 现文件必须逐字节等于 `JSON.stringify(obj,null,2)+"\n"`；② 除 `toolFilter` 外逐键比对必须完全相同；③ 输出形态必须只含 `allow` 且非空。dry-run 先过再 commit。

## 5 · 改后自验（全 exit 0）

1. `Get-Content -Raw | ConvertFrom-Json` ⇒ 成功（`version=1`，roles 9 个）
2. 逐角色 `toolFilter.allow.Count` ⇒ 上表 9 行，与 `role-allowlists.json` 逐一对得上
3. 逐角色 `node team\tools\check-toolfilter.mjs --allow <该角色 14/15/… 名>` ⇒ **9 次全 exit 0**
4. `node _tmp\ctx-probe.mjs <duty-table.json>` ⇒ 13,229 B／266 行／`1f89f2f81d673b29`（exit 0）

## 6 · 静态省钱估算（**估算，非实测**）

基线：口径 A（最全的一次请求体）**87 名 / 104,594 B / 2026-10-14T05:39:36.485Z**（`known-tools.json.sources[0]`）。

role | 收录 n | Σschema 字节 | vs 87 名省字节 | ≈token（字节/4） | ≈token（字节/2）
---|---|---|---|---|---
architect | 14 | 13,132 | 91,462 | 22,866 | 45,731
dev-core | 15 | 12,243 | 92,351 | 23,088 | 46,176
verifier | 14 | 13,104 | 91,490 | 22,873 | 45,745
archivist | 15 | 15,305 | 89,289 | 22,322 | 44,645
expert | 16 | 14,453 | 90,141 | 22,535 | 45,071
integrator | 14 | 11,520 | 93,074 | 23,269 | 46,537
wordsmith | 2 | 962 | 103,632 | 25,908 | 51,816
builder | 14 | 11,611 | 92,983 | 23,246 | 46,492
reviewer | 14 | 12,503 | 92,091 | 23,023 | 46,046
**均值/角色** | — | **11,648** | **92,946** | **≈23,236** | **≈46,473**

- 体积来源：`known-tools.json.tools[].bytes`（`bytesSource=live-listTools`），**无缺体积项**；故未启用「均值 1,202 B/工具」的兜底估法。
- 与批次目标「约 21.6k token/请求」同量级（/4 口径 22.3k–25.9k；wordsmith 因 `stripTools:true` 实际收益未必成立）。
- **两条口径都给**：字节/4 = 代理自身口径（`instr.stdout.log` 的 `TOOLS ... ~N tok`，本机件 `团队分工.md:219` 的 26,149 同源）；字节/2 = 本任务书口径。
- **限制**（照实）：① 87 名时代的 104,594 B 含 20 个来源 A 独有名字，若改后请求本来也不带它们，真实降幅**小于**本表；② 这是**字节折算推断**，不是实测 token 读数（§4 M-a／M-b 的改后实测本批未跑，需所有者批准临时改 `lazy-config.json` 属别处写域）。

## 7 · 生效条件与回退（原样可跑）

**生效条件**：手改 `duty-table.json` **须重启宿主**才生效（`plugin-ops.md:45`，转述未复测）；且 `toolFilter` 对**已存在**的子代理无效，只对**新建**子代理施加 ⇒ 验证要起**新** run。本批**未重启、未起 run**。

**回退（复制粘贴即可）**
```powershell
Copy-Item -LiteralPath 'C:\Users\lenovo\.dsh\storages\swarm\duty-table.json.bak-20261014-210322' -Destination 'C:\Users\lenovo\.dsh\storages\swarm\duty-table.json' -Force
```
回退后自检：`(Get-FileHash 'C:\Users\lenovo\.dsh\storages\swarm\duty-table.json' -Algorithm SHA256).Hash` 必须等于 `D6CCE39AE8F877549794F0D4D4BE0761A55E61C781E2387FE7D918D89A97ECB5`（不等 ⇒ 回退没干净）；随后重启宿主。

## 8 · 三态结论

- **已验（改后实测）**：文件可解析；9/9 只有 `allow` 且条数与名单一致；9 次校验脚本 exit 0；改后指纹/字节/行数；备份与改前逐字节一致；`toolFilter` 外字段零改动（脚本逐键比对）
- **未验（照实）**：真实 token 节省（只有字节折算）；重启后的运行时行为；未跑运行时负控制（要真起 run）
- **核不到**：「手改需重启」仅转述 `plugin-ops.md:45`，本批不复测

## 9 · 本批落盘件

| 路径 | 作用 |
|---|---|
| `C:\Users\lenovo\.dsh\storages\swarm\duty-table.json` | 被改件（改后 `1f89f2f81d673b29`） |
| `C:\Users\lenovo\.dsh\storages\swarm\duty-table.json.bak-20261014-210322` | 改前备份 |
| `team/dsh/apply-toolfilter-20261015.mjs` | 写入脚本（dry-run/commit 双模，带中止自检） |
| `team/dsh/estimate-toolfilter-savings-20261015.mjs` | 只读估算脚本（§6 数表出处） |
| `team/dsh/toolfilter-applied-20261015.md` | 本件 |
