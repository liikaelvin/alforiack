# C3 实现 2：CLI 三值扩面（`local|api|stub`）＋ API 最小骨架（**不真调云**）

口径：行数＝`ctx-probe`（`text.split(/\r?\n/).length`，UTF-8、LF）。前置＝`app/reports/task-c3-design-v2.md`（在盘）＋`app/reports/task-c3-harden.md`（在盘）。写域内改动＝2 件源码／检查件 ＋ `app/dist/**`（重建）；未写账本、未碰 `app/data`、未改 `main.ts`／`ui-api.ts`／`model-remote.ts`／`http-post.ts`。
取证时点＝2026-10-14 23:53–23:54（本地；`date "+%Y-%m-%d %H:%M:%S %z"` ⇒ `2026-10-14 23:54:44 +0800`）。**改前原件未另存**（`_tmp/c3-impl2/before/` 只放改后件做对照；**改前读数**取自 `task-c3-harden.md` §1 的行／B／指纹）。

## 0 · 一句话

`--model` 取值面＝**`local`|`api`|`stub`**，**默认仍 `stub`**；`api` ＝**最小骨架**（形状＋凭证读点），**两条分支都可见失败（exit 4）**、**绝不真调云端、绝不静默回退 stub、不落任何留档**；`--model local` 的本机测试路径**一字未动**；写入口仍逐字 **5 条**。

## 1 · 改了什么（**补**与**替换**分开写；改前→改后）

| # | 件 | 改前 行／B／指纹 | 改后 行／B／指纹 | 改动性质 |
|---|---|---|---|---|
| 1 | `app/src/cli/turn-local.ts` | 190／10156／`b9dd194a10c6f5b5`（＝c3-harden 终态） | **227**／13566／`12e69e7d637a53ba` | **替换**：`resolveModelKind` 返回类型＋`api` 分支＋未知值文案（`只接受 stub／local／api`）；常量 `USAGE`；模块级 `launched`→`localModel`（4 处，**纯改名**）。**补**：`API_CREDENTIAL_ENV_DEFAULT`（L43）／`resolveApiModel`（L71–85）／`assertApiWired`（L87–97）／文件头 6 行／调用行 L137–138 |
| 2 | `app/selfcheck/check-turn-model.mjs` | 153／11053／`5f28c8b7fd1ac996`（＝c3-harden 终态） | **181**／13940／`c0210059ae27da6f` | **补**：判据④ `apiUnwired`（形状＋断言＋真跑）／NC-4／`runApiUnwired`／`API_KEY_ENV_UNSET`／头注 2 段；`run()` **补**可选 `extraEnv`（省略 ⇒ 与既有三条判据同形）。**替换**：判据④→**⑤** 对比臂编号与文案 |
| 3 | `app/dist/**`（可再生） | `dist/cli/turn-local.js` 169／10082／`0603e00e7d7542e2` | 206／13309／`3eff721738c59cd8` | `$n node_modules/typescript/bin/tsc -p tsconfig.build.json`（cwd＝`app`）**重建**；134 份产物同源重编 |

**未动**（当场复算）：`app/src/cli/main.ts` 237／8081／`22601866d5492e48`；`app/src/adapters/ui-api.ts` 355／23709／`d48f98260e2a6568`（`WRITE_ACTIONS` L97 仍 5 条）。

## 2 · `--model api` 的最小形状（**读点＋形状；两条分支都 exit 4**）

| 形状字段 | 读点（**只读环境变量名／值，不落盘、不回显密钥**） | 缺省 |
|---|---|---|
| provider 名 | `DSH_API_MODEL_PROVIDER` | **无兜底** ⇒ 报 `<未设 DSH_API_MODEL_PROVIDER>` |
| 端点 | `DSH_API_MODEL_URL`＝**整条 URL**（与 `probe-local.ts --url` L14 同形） | **无兜底**（**不猜端点**） |
| 模型名 | `DSH_API_MODEL_NAME` | **无兜底** |
| 凭证**变量名** | `DSH_API_MODEL_KEY_ENV`（沿用 `model-remote.ts` L33／L57–59 的 `credentialEnvName` 先例） | `DSH_API_MODEL_KEY` |

- **未设凭证 ⇒ `missing-credential`**（错误原文含变量名，**不含密钥本身**）；**变量名已设 ⇒ 报"未接线"**。两条均 `CliError(4)`、**stderr 可见、退出 4**、**落档之前就失败 ⇒ 新增留档 0 件**。
- **不接 `model-remote.ts`、不起 http、不真调云端**（未实现路径报"未接线"，不假装成功）：`_tmp/c3-impl2/api-branches.mjs` 三分支实测见 §4。

## 3 · 回归命令＋退出码（均为**改后**终态现跑；读数不经管道）

| 命令（`$n`＝捆绑 node） | 退出码 | 末尾原样行 |
|---|---|---|
| `$n app/selfcheck/check-turn-model.mjs` | **0** | `[check-turn-model] 判据：9/9 通过（…；--model api＝未接线可见失败）`；`PASS ④ … exit=4;新增留档=[];stderr含missing-credential=true;冒充成功=[]` |
| `$n app/selfcheck/check-code-health.mjs` | **0** | `PASS ⑥ 写入口恰 5 条 — 条数=5;期望=5;清单=[…]`；`文件=134；函数=310；债额=3；新超线=[]` |
| `$n app/selfcheck/check-all.mjs` | **0** | `[check-all] {"total":38,"passed":28,"failed":0,"skipped":10,"exit":0,…}` |
| `$n app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=134;dist .js=134;.d.ts=134;.js.map=134` / `PASS —— 一一对应=true` |
| `$n _tmp/c3-impl2/api-branches.mjs`（本单另写脚本） | **0** | `分支1 … exit=4;新增留档=0;stderr="…missing-credential…"`；`分支2 … exit=4;…未接线…`；`分支3 … exit=4;…provider=deepseek…` |
| `tsc -p tsconfig.build.json`（cwd＝`app`） | **0** | 无输出 |
| 端口残留（pwsh，只读） | **0** | `llama-server进程数=0` / `8085/8086/8123/8124 监听数=0` |

判据④ 详读：`PASS  ④ --model api 未接线必须可见失败…  —  exit=4;新增留档=[];stderr含missing-credential=true;冒充成功=[]`；负控制 `NC-4 … 负控制报错=true`（**④ 的负控制真报错**）。既有 ①–③＋NC-1–3 仍全 PASS（默认仍 stub／stub 逃生口／端点不通可见失败）。

## 4 · 未决项（**不替所有者定**）

1. **`--model api` 的退出码无出处**：「未接线／缺凭据」本轮一律取 **4**（沿用本件头注既有 `4＝失败`；`main.ts` 的 `3＝模型不支持` 是阶段 1 入口的另一套）。**若所有者另有口径，改一处即可**（`assertApiWired` 两处 `CliError(4)`）。
2. **三个环境变量名待确认**：`DSH_API_MODEL_PROVIDER`／`DSH_API_MODEL_URL`／`DSH_API_MODEL_KEY_ENV`（＋兜底 `DSH_API_MODEL_KEY`）——派单只给了"形状与读点"，**变量名命名待定**（`task-c3-design-v2.md` §2 同载"待定"）。
3. **`baseUrl` vs 整条 URL**：本轮取**整条 URL**（同 `probe-local.ts --url` 先例）；「baseUrl＋路径拼装」**未实现**。
4. **不在本单范围**（照实登记）：`app/src/adapters/http-post.ts` 缺 `aborted`／`error` ⇒ 可达端点上 CLI **挂死**（`task-c3-harden.md` §2，本单未碰）；`main.ts` `--model` 仍只认 `stub`（`CliError(3)`，与"默认 stub"一致，本单未碰）；api 的**真接线**（`model-remote` 通路／https 客户端）**未做**。
5. **本单不得自证**："无损失／无影响／不影响别处"一类断言一律由核验方判；本单只报改动件、命令、退出码与读数。

## 5 · 盘面副作用

跑检查件在 `app/data/` 新写 `turn-local-*` 留档若干（**未删未改**；`app/data/` 不在本单写域）。复算件落 `_tmp/c3-impl2/`：`api-branches.mjs`（三分支实测）· `fp.mjs`（指纹复算）· `before/`（**只放改后 `turn-local.ts`**；**改前读数取自 `task-c3-harden.md` §1**）。行数登记：本件 `ctx-probe` 行数＝57（≤80）；sha256_16＝`991afa1a54234f07`（＝第 1–55 行逐字、UTF-8、LF、以 `\n` 结尾，不含本行）。
