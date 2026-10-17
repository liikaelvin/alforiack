# C3 独立核验 v2（verifier 另写仪器；不采信被验方自检）

**判据原文（动手前冻结，逐条照抄本单；未加试／未换词／未改样本量）**：①**默认未变**：不带参数跑一轮 ⇒ exit 0、留档 `isStub=true`；**与实现前基线一致**（自己找基线依据：如 `c3-harden` 报告的"改后"读数）。②**三值可用**：`local`／`api`／`stub` 三个值各跑一次，记行为；**非法值必须 `CliError(2)`**（拿你自建负控制证伪）。③**API 不假成功**：`--model api` 在当前未接云的前提下**不得**写出"冒充成功"的留档（未接线就要可见失败或明确的未实现标记）。④**本地裸接入仍在**：`--model local` 自己起端点跑通，留档 `isStub=false`、`usage` 在场；**核端点确实是本机**（非公网）。⑤**红线**：写入口仍恰 5 条；无新增写路由；工作区无"接模型"脚本；跑完端口残留＝0。⑥ 抽核 `task-c3-impl2.md` 里 **≥2 条自陈读数**（指纹／行数／计数句）。
行数＝`ctx-probe`（`text.split(/\r?\n/).length`）。`$n`＝`C:\Users\lenovo\.dsh\…\node\bin\node.exe`（v24.21.0）。**未改被检件**。**实跑**＝我现跑；**推读**＝未重跑、只作对照。仪器全在 `_tmp/c3-verify2/`（`fp.mjs`·`lib.mjs`＋`pred.mjs`·`probe1..7-*.mjs`·`nc.mjs`），**不引用被验方脚本**，逐个 exit 0。
## 0 · 三态汇总

| # | 条 | 三态 | 一句依据 |
|---|---|---|---|
| ① | 默认未变 | **通过** | 现跑 exit 0；留档与**实现前在盘件**全文 diff 无差异（除时间戳／deadline 数字） |
| ② | 三值可用＋非法值 exit 2 | **通过** | 三值行为入表；`no-such-kind`／空串均 exit 2 且 0 留档；NC 13 行（9 条必红＋4 条正样本）全 PASS |
| ③ | API 不假成功 | **通过** | 三分支全 exit 4、新增留档 0 件、无 `isStub=true` 冒充件；端点点到活着的本机端点时**请求数 0** |
| ④ | 本地裸接入仍在 | **通过**（口径＝自起本机端点） | exit 0；`isStub=false`；`usage` 在场；应答＝本机 nonce。**真 `llama-server` 端到端＝未核** |
| ⑤ | 红线 | **通过** | 写入口 5 且逐字同基线；src 内 POST 字面量无新增；`RECONNECT_SCRIPTS=[]`；残留＝0 |
| ⑥ | 抽核自陈 | **通过** | 抽 11 条：复算相符 10 条、只到"未反证"1 条 |
## 1 · 被检件指纹（我的 `fp.mjs`；核后复算不变）

| 件 | 行／B／sha256_16（＝被验方自陈值） |
|---|---|
| `app/src/cli/turn-local.ts` | 227／13566／`12e69e7d637a53ba` |
| `app/selfcheck/check-turn-model.mjs` | 181／13940／`c0210059ae27da6f` |
| `app/dist/cli/turn-local.js` | 206／13309／`3eff721738c59cd8` |
| `app/src/cli/main.ts`（自称未动） | 237／8081／`22601866d5492e48` |
| `app/src/adapters/ui-api.ts`（自称未动） | 355／23709／`d48f98260e2a6568` |
| `app/src/adapters/http-post.ts`（自称未动） | 79／3238／`e0deeb7a57a94ffe` |
| `app/reports/task-c3-impl2.md` | 57／7055／`2fa5087abc23c24c` |
| `app/reports/task-c3-harden.md`（基线来源） | 66／8183／`2a360c692a8116ed` |

上表**前 6 行**的行／B／指纹与 `task-c3-impl2.md` 自陈值**逐字相符**；第 7 行（`http-post.ts`）本单只自陈"未改"、未给三项值，其指纹由本核验提供（另有 mtime 旁证）⇒ 该行按"未改"口径核对；第 8 行本单无自陈。mtime 旁证（本批时点 23:52–23:54）：`main.ts` 10-12T01:58、`ui-api.ts` 10-14T11:18、`http-post.ts` 10-13T04:58、`model-remote.ts` 10-12T06:32、`model-local-endpoint.ts` 10-12T13:35 ⇒ 均早于本批；`app/src` 下本批唯一被写件＝`turn-local.ts`（23:52）。
## 2 · ① 默认未变（实跑，`probe1-default.mjs`）

现跑：`exit=0`；新增 `turn-local-stub-…-308Z.json`；`isStub=true;modelKind=stub;model=stub;endpoint=null;rawResponse长度=48;prompt 在场`。
基线（**在盘件，不是引述文字**）：`app/data/turn-local-stub-2026-10-14T15-46-07-338Z.json`＝实现前（c3-harden 终态 23:46）；`…2026-10-13T12-36-36-421Z.json`＝C3 之前。`SHAPE_EQUAL_HARDEN=true`／`SHAPE_EQUAL_OLDEST=true`；与前者**全文 diff**（归一 `timestamp`／`deadline` 数字）**无差异**⇒ 本批未改默认留档形状与内容。源码旁证（推读）：`resolveModelKind` 首行仍 `raw===undefined||raw==='stub'→'stub'`（L58），与 c3-harden §1.1 记的判定逐字一致。
## 3 · ② 三值／非法值（实跑，`probe2-values.mjs`；每次都显式 `--out-dir`）

- 不带 `--model`：`exit=0`，新增桩件 1 件，`isStub=true;modelKind=stub;endpoint=null`；`--model stub` 同形（另跑一次）。
- `--model local`（自起本机端点）：`exit=0`，新增 local 件 1 件，`isStub=false;endpoint=http://127.0.0.1:52210/…`。
- `--model api`（凭据变量未设）：`exit=4`，**新增留档 []**，stderr `api 未接线：missing-credential（环境变量 C3V2_UNSET_FAKE_VAR 未设置…）`。
- `--model no-such-kind`（**非法**）：**`exit=2`**、留档 []、stderr `未知 --model 取值：no-such-kind（只接受 stub／local／api）`；`--model ""`（**非法**）亦 **`exit=2`**、留档 []。
- [观察] 悬空 `--model`（末位无值）⇒ `exit=0`＋桩件 1 件（`modelKind=stub`，**未报用法错**，见 §8-2）；[观察] `local` 端点不通 ⇒ `exit=4`、留档 []、stderr `product-http-error(127.0.0.1:1) connect ECONNREFUSED`。
- **负控制**（`nc.mjs`，`NC_ALL_RED_AS_REQUIRED=true`）：判据函数抽进 `pred.mjs`，probe 与 NC **打同一条断言**。故意写错者必红：①`isStub=false` 桩件／`exit=4`；②非法值当 `exit=0`；③`isStub=true` 冒充件／`stderr` 空白／`exit=0`；④`usage=null`／应答非本机 nonce／`endpoint` 指公网。**正样本 4 条全绿**（NC-1c／2b／3d／4d）⇒ 判据能过，不是恒红。
## 4 · ③ API 不假成功（实跑，`probe3-api.mjs`）

- A 凭据变量名未设：`exit=4`／留档 []／冒充件 0／stderr `api 未接线：missing-credential（…只读变量名、不读密钥本身）；形状=…`。
- B 凭据已设＋`DSH_API_MODEL_URL` 指向**活着的本机端点**：`exit=4`／留档 []／冒充件 0／**该次对本机假端点请求数＝0**／stderr `api 未接线（本轮只做形状与读点，不真实调用云端；绝不假装成功）；形状=provider=deepseek;url=http://127.0.0.1:52221/…`。
- C 凭据已设＋端点不可达：`exit=4`／留档 []／冒充件 0／stderr 报**未接线**而非网络错 ⇒ 该路径根本没发 HTTP。
- 凭据卫生（`probe7-leak.mjs`）：假凭据值未回显 stderr、未落 `out-dir` 任何文件（`含凭据值文件数=0`）；核验期用的是运行时生成占位串，仓库内无像密钥的字面量。
## 5 · ④ 本地裸接入仍在（实跑，`probe4-local-ep.mjs`）

端点＝我**自己在本进程起的** OpenAI 兼容假端点（`listen(0,'127.0.0.1')`）⇒ `SERVER_BIND=127.0.0.1:52183`、`IS_LOOPBACK=true`，应答含 nonce `LOCAL-EP-NONCE-7f3a91c2`。CLI `--model local --no-start --endpoint http://127.0.0.1:52183/v1/chat/completions` ⇒ **`exit=0`**、`isStub=false;modelKind=local;usage={"inputTokens":7,"outputTokens":3}`、**`rawResponse===NONCE=true`**。locality 三读数：`HITS=[{"method":"POST","url":"/v1/chat/completions","remote":"127.0.0.1"}]`（对端地址）＋ `endpoint` 前缀 `http://127.0.0.1:` ＋ nonce 往返。仪器纪律：本条**必须用异步 `spawn`**；`spawnSync` 阻塞父进程事件循环 ⇒ 同进程托管的端点无法应答 ⇒ 假挂死（见 §8-4）。
## 6 · ⑤ 红线（实跑，`probe5-redline.mjs` ＋ 端口／进程查询）

写入口：`WRITE_ACTIONS` 在第 **97** 行＝`["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]`，`WRITE_COUNT=5`、`WRITE_EXACT_5=true`（与 c3-harden §4 记的清单逐字相同；`ui-api.ts.bak` L95 同 5 条 ⇒ 无新增）。
无新增写路由：扫 `app/src/**/*.ts`（134 件）POST 字面量全集＝`["/admin/write","/handshake","/init/archive","/init/compile","/init/confirm","/init/restart","/turn","/v1/chat/completions"]`；多出三项逐一落位——`/admin/write`＝`mobile-client-smoke.ts` L150 **负控制夹具**；`/handshake`＝`local-service.ts` L155 配对鉴权特例（不在 `config.routes` 写动作集）；`/v1/chat/completions`＝**出站**端点路径非产品路由。⇒ 产品写路由＝5，本批未增。
工作区无"接模型"脚本：机械标记（`cordis.yml`／`cordis.patch.yml`／`profiles/desktop`／`local-qwen`／`providers.json` ∩ `llama-server`／`chat/completions`／`local-llm`）⇒ **`RECONNECT_SCRIPTS=[]`**；`app/tools/local-llm exists=false`（合 `team/HANDOVER.md` L138 的 B-329 红线）。另 12 个只命中"服务标记"的脚本＝产品自身 dist 与 `app/verify/**` 旧件，逐条列出受检，**均非接 DSH 路由件**。
端口残留＝0：`llama-server` 进程数 **0**；8085／8086／8087／8123／8124＋本次 3 个临时端口（52183／52210／52221）**监听数 0**（全机 LISTENING＝19 供对照）。
## 7 · ⑥ 抽核 `task-c3-impl2.md` 自陈（抽 11 条）

- 1–4 行／B／指纹 8 项（`turn-local.ts` 227／13566／`12e69e7d637a53ba`；检查件 181／13940／`c0210059ae27da6f`；dist 206／13309／`3eff721738c59cd8`；报告 57／7055／`2fa5087abc23c24c`）⇒ §1 逐条同，**对**。
- 5 **改前** `turn-local.ts` 190／10156／`b9dd194a10c6f5b5`、检查件 153／11053／`5f28c8b7fd1ac996` ⇒ 与 `c3-harden.md` §1 表**逐字相同**（**推读**：原件未另存，不可重跑），**对（同源）**。
- 6–7 `check-turn-model.mjs` exit 0／判据 9/9；`PASS ④ … exit=4;新增留档=[];stderr含missing-credential=true;冒充成功=[]` ⇒ 我重跑：exit 0、12 行全 PASS、该原样行**一字不差**，**对**。
- 8 `check-code-health.mjs`：`⑥ 条数=5;期望=5`、`文件=134;函数=310;债额=3;新超线=[]` ⇒ 重跑同（`PASS ⑥`＋`PASS ② 函数=310;债额=3;新超线=[]`），**对**。
- 9 `check-dist-sync.mjs`：`134/134/134/134`、`一一对应=true` ⇒ 重跑同两行、exit 0，**对**。
- 10–11 "未动 `main.ts`／`ui-api.ts`／`http-post.ts`" ⇒ 指纹＋mtime 双证，**对**；"`--model local` 路径一字未动" ⇒ 原件未存、**逐字比对未做**，只到"未反证"，**部分**。

被验方检查件重跑输出留档：`_tmp/c3-verify2/out-check-turn-model.txt`／`out-check-code-health.txt`／`out-check-dist-sync.txt`。
## 8 · 无法判定／应更正（不给"无影响"式结论）

1. **无法判定**：真 `llama-server.exe`＋真 GGUF 的 `--model local` 端到端（本轮只到"产品接线＋自起本机假端点"；真机件在盘，本核验未起）。
2. **观察（不计入 ②）**：悬空 `--model`（末位无值）⇒ 取到 `undefined` ⇒ 落回默认 stub（exit 0），**未报用法错**；判据原文只覆盖"非法值"，故不作为 ② 的失分项，仅登记。
3. **无法判定**：字面意义的"`--model local` 源码一字未动"（改前原件未落盘）。
4. **应更正前置件读数（不判产品缺陷）**：`task-c3-harden.md` §2「CLI 在可达端点上永不返回／挂死」＝**仪器假象**。依据：其 `_tmp/c3-harden/iso.mjs` 在**同进程**托管假端点却用 `spawnSync` 起 CLI ⇒ 父进程事件循环阻塞 ⇒ 端点 handler 永不执行 ⇒ 必然超时。我改异步 `spawn` 打同形态端点：exit 0、用时 <1s、留档正常（§5）；打不可达端点亦正常 exit 4（§3）。⇒ 其"`http-post.ts` 缺 `aborted` 处理导致挂死"这一**归因未被我复现**；该文件本轮未改动，其健壮性另有待裁项，**不在本单判**。
5. **未核**：`main.ts` 仍只认 `stub`（`CliError(3)`）与 `turn-local.ts` 三值口径是否统一 ⇒ 所有者待裁。
6. **盘面副作用（我造成，照实登记、未删）**：`app/data/` 新增 `turn-local-*` **8 件**（23:57:06×3／23:57:07／23:57:08／23:58:29／23:58:30／23:58:44；来源＝首轮探针漏带 `--out-dir` ＋ 重跑被验方检查件）；`app/data/` **不在本单写域**，交账本单裁定清理；后续探针已全部显式 `--out-dir _tmp/c3-verify2/runs/`，复跑后 `app/data` 无新增。
7. **本单不得自证**：只报仪器、命令、退出码与读数；"无损失／无影响"类断言由他人判。
