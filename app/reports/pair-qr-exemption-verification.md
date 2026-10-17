# task-132 独立复核报告 · `/pair/qr` 未鉴权豁免（被检＝task-131 产物）

**判据（开单即冻结，本报告照抄，未改一字、未加试；I-001）**：
1. **未带 token** 请求 `GET /pair/qr` ⇒ **必须 200**；且 payload 键集 ⊆ {serviceId, hosts, handshakePath, protocolVersion}，内容里**无**配对码／token／疑似凭据。
2. 抽样其它路由**未带 token** ⇒ **仍必须 401**（至少 `GET /self/diary` 与 `GET /present/self` 各一次）。
3. 豁免清单**恰一条**（`UNAUTH_ROUTES = ['GET /pair/qr']`）。
4. **负控制必须真报错**：把 `/self/diary` 也加进豁免 ⇒ 必 FAIL；把配对码塞进 payload ⇒ 必 FAIL。
5. 服务端写入口**仍恰 5 条**、其它 0。
6. 三态结论；**每步先断言解析条数>0**（否则该步判无效，DF-013）；**推读与实跑分开标注**（DF-010）。

**被检三件指纹（开单冻结值 ＝ 本仪器自算；取数时间 2026-10-13 19:0x–19:1x 本机）**

| 被检件 | 开单冻结前缀 | 核验期间实际 | mtime | 判定 |
|---|---|---|---|---|
| `app/src/adapters/local-service.ts` | `acf5cab28dd208cd4` | `acf5cab28dd208cd4b50f…` | 18:38:50.119 | **未变** |
| `app/selfcheck/check-mobile-package-prep.mjs` | `372c9960e11f0cf71` | `372c9960e11f0cf71c780…` | 18:39:51.374 | **未变** |
| `app/src/adapters/ui-api.ts` | `da8606ff6418a80af` | **`5bf3660d5412b1282`** | **19:06:53.158** | **核验窗口内被改写**（见 §0） |

**仪器**：`app/verify/check-pair-qr-exemption.mjs`（同目录：本报告）。**不引**被验方 `check-mobile-package-prep.mjs`（未 import、未执行其任一部分）；运行期只 import `app/dist/**`，并要求自己证明 dist↔源码对应（CR0b）。单进程；服务在本进程内起停。

---

## 0 · 先讲一件事：一件被检产物的指纹在我手里变了（三态里这一条不写成「通过」）

- **现象**：开工时三件逐件等于开单冻结值（已记 mtime 基线）；核验进行中，`app/src/adapters/ui-api.ts` 于 **19:06:53** 被改写（`da8606ff6418a80af…` → `5bf3660d5412b1282…`），`app/dist/**` 于 **19:06:58** 整体重建，另有 `team/theory-ledger.md` 于 19:07:05 被写。**我的 CR0 因此当场判红**（这正是"若核验期间 mtime 变化就立刻停并报告"要抓的动作）。
- **是谁改的（有据、非推测）**：`team/write-log.md` 行 **`B-345`**（时间 `19:07:17`，`task-133`）自述修改了 `app/src/adapters/ui-api.ts`，理由＝`core/plugin/host.ts` 因 `task-133` 位移、`LANDS_ON` 的两条行号需订正，并记新值 **`5bf3660d5412b1282…`**（与我实测**逐字一致**）。**同批被它改动的 `host.ts` mtime＝19:06:21**，早于 ui-api.ts ⇒ 与自述顺序吻合。
- **改了什么（我实读现行盘面）**：`ui-api.ts` 现行 L85＝`{ endpoint: 'GET /plugins', file: 'app/src/core/plugin/host.ts', line: 180, symbol: 'listMounted' }`、L86＝`… line: 132, symbol: 'MountedPlugin' }`；`host.ts` 现行 L180 确为 `listMounted:`、L132 确为 `export interface MountedPlugin {`（**两值都对**）。即：**只在证据表的行号上动了 2 个数字**（改前 130／118）。文件大小 22858 B 与开单冻结值**相同**（改动为等长替换）。
- **对判据 1–5 有无影响**：**判据 1–5 的取值面里，`/pair/qr` 路径、`UNAUTH_ROUTES` 消费点、`PAIR_QR_FIELDS`、`buildPairRoutes`、`WRITE_ACTIONS`、五条写路由全部不在被改的 2 个数字里**；`local-service.ts`（豁免清单本体）**未动**。故本轮结论**按现行指纹复算后成立**，但**不等于**"开单冻结的那一版也成立"——**冻结指纹那一版已被覆盖、不可得，我不改判据、不装作已核**。
- **三态写法**：**「开单冻结指纹（`da8606ff…`）那一版」＝无法判定**（件已被覆盖）；**「现行指纹（`5bf3660d…`）」＝通过 5/5，负控制 2/2 真报错**（下表）。

---

## 1 · 判据逐条（「实跑」＝真起服务真发 HTTP；「推读」＝读盘文本／模块常量）

| # | 判据 | 结论 | 证据（本仪器原样读数） |
|---|---|---|---|
| 1 | 未带 token ⇒ `GET /pair/qr` 200 ＋ 键集 ⊆ 四键 ＋ 无凭据 | **通过**（实跑） | `口令未带 Authorization 头；实测 status=200`；`keys（解析数=4）=["serviceId","hosts","handshakePath","protocolVersion"]`；`⊆白名单=true；恰四键齐=true`；凭据词命中 `[]`；金丝雀命中 `[]`；值＝配置原值 `true` |
| 2 | 抽样其它路由未带 token ⇒ 仍 401（各一次） | **通过**（实跑） | `GET /self/diary=401｜GET /present/self=401`（解析数=2；拒绝码均 `"unauthenticated"`） |
| 3 | 豁免清单恰一条 | **通过**（推读 ＋ 运行期常量） | 源码 L32 原文：`export const UNAUTH_ROUTES: readonly string[] = ['GET /pair/qr'];`；`解析条目数=1`；`常量出现处=2 其中充当 includes 清单=1`；运行期读出 `["GET /pair/qr"]` |
| 4 | 负控制必真报错（加豁免／塞配对码） | **通过**（实跑 ＋ 对照冻结件） | 见 §2（两条负控制均判红，且各有正样本证明"该检查本来能绿"） |
| 5 | 写入口仍恰 5 条、其它 0 | **通过**（实跑 ＋ 装配表） | 五条＝`[["POST /init/archive",200],["POST /init/compile",500],["POST /init/confirm",200],["POST /init/restart",200],["POST /turn",500]]`；其它 6 条 POST：未带 token 位**全 401**／带 token 位**全 404**；装配表 POST 条目（解析数=5）＝五条写动作 |
| 6 | 每步解析数>0 ＋ 推读/实跑分标 | **通过** | 全部步骤已打印解析数（CR1=4 键／CR2=2 响应／CR3=1 条／CR4 注入后=6 键／CR5=5 条＋6 条对照＋5 条装配表）；**无一步为 0 ⇒ 无步骤判无效**；各条已标「实跑／推读」 |

**判据 5 的口径（防误读）**：带 token 时 `/init/compile`＝500、`/turn`＝500 —— 那是**业务侧按桩输入当场拒绝**（`archive` 未通过校验、`clock` 是桩），**不是"入口不存在"**；口径取"带 token ⇒ 请求真的到达处理器（非 401/404）"。**另**：服务端还有一条 `POST /handshake`（配对码换 token 的**鉴权路径**，local-service 内置），它**不属于**判据 5 说的"写入口／业务写动作"（五条＝初始化×4＋一轮对话），本报告按"业务写入口"口径计 5、其它 0。

---

## 2 · 负控制（必须真报错）与正样本

| 编号 | 注入 | 本仪器观测 | 判红？ |
|---|---|---|---|
| NC1 | 把 `GET /self/diary` 也加进豁免清单（**运行期**改 `UNAUTH_ROUTES`，再起新服务） | 注入后常量 `["GET /pair/qr","GET /self/diary"]`；未带 token `GET /self/diary=`**200**（正常须 401）；`/present/self` 仍 401（未被注入） | **是**（CR2 判红） |
| NC1-复原 | 复原为 `['GET /pair/qr']` 后再测 | `/self/diary=`**401**；新服务 `/pair/qr=`**200** | 复原有效 |
| NC2 | 把配对码（**本仪器自造金丝雀**，非真凭据）塞进 payload | 注入后 keys（解析数=6）＝四键＋`pairingCode`＋`token`；`⊆白名单=false`；凭据词命中 `["pairingcode","token"]`；金丝雀命中两条 | **是**（CR1 判红） |
| 正样本 | 干净 payload／干净留档 | 本仪器 CR1 通过；**从冻结件源码文本抽出的 `evaluate()`（原样注入其自身三个常量）**对干净样本 `解析数=6 全绿=true`，对"注入豁免加宽"判红、对"注入 payload"判红 | 证明该检查本来能绿、且能红 |

**结论**：两条负控制**都真报错** ⇒ 判据 1／2 所依赖的检查**有效**（不是"永远 PASS 的真空检查"，DF-013 反向核对）。

---

## 3 · 全过程其他读数（不属判据，如实登记）

- **CR0b（自证运行期代码＝被检源码）**：本仪器**自己调 tsc**（`node v24.21.0` ＋ `app/node_modules/typescript`）把源码重编译到临时目录（exit=0），再与 `app/dist/**` 逐字节比：`local-service.ts:IDENTICAL`／`ui-api.ts:IDENTICAL`（差异仅为 `--sourceMap` 产出的 `//# sourceMappingURL=…` 一行）；临时目录已清。⇒ **我 import 的 `dist` 就是被检源码的编译产物**，不是别处的旧副本。
- **未命中复核（DF-014）**：本仪器对"凭据痕迹"用**词表 ＋ 金丝雀**双路，并**把所用模式原文打进读数**：`/pairingcode|pairing_code|pairingcode|token|secret|bearer|credential|password|apikey|api_key/i`。干净 payload 两侧**都 0 命中**；为证明"0 命中≠模式太窄"，同一模式在注入样本上命中 2 词＋2 金丝雀。
- **未采用被验方读数**：本报告**没有**引用 `check-mobile-package-prep.mjs` 的自检输出做任何一条结论；它只被当作**被检对象**：我从它的**源码文本**抽出 `evaluate()` 用于正/负样本对照（不执行它的顶层流程、不 spawn 它）。
- **可重复性**：同一命令连跑两次，输出**逐行一致**（除 mtime 行）＝`IDENTICAL`，两次 exit=0。
- **未读资产**；**未改 `app/src/**`**；**未改判据／未加试**；写域仅 `app/verify/**`、`app/reports/**`、`team/write-log.md`。
- **边界自陈**：`hosts` 的内容由调用方给，本复核只核"键集与凭据痕迹"，不核"地址发现策略"；`/pair/qr` 的**暴露面**（仅本机/私网）属 `local-service` 的监听白名单，本轮只作旁证（未列入判据，故不加判）。

---

## 4 · 结论（三态）

| 口径 | 通过 | 不通过 | 无法判定 |
|---|---|---|---|
| **开单冻结指纹那一版**（`ui-api.ts＝da8606ff6418a80af`） | — | — | **1**（判据 1–5 全部：**该版已于 19:06:53 被 `task-133` 覆盖，不可得**） |
| **现行盘上指纹**（`local-service.ts＝acf5cab28dd208cd4`／`check-mobile-package-prep.mjs＝372c9960e11f0cf71`／`ui-api.ts＝5bf3660d5412b1282`） | **5**（判据 1、2、3、4、5） | **0** | **0** |

- **负控制**：2/2 **真报错**（NC1／NC2），另有正样本证明检查可绿。
- **步骤有效性**：无步骤解析数=0 ⇒ **无判无效步骤**。
- **最强的一句实话**：**"未带 token 也能读到往哪连、但读不到任何凭据；其余路由未带 token 一律 401；豁免恰一条；写入口仍恰 5 条"——这 5 条对现行指纹成立**；而**开单那一刻的那份 `ui-api.ts` 版本已经不在盘上，我不替它宣布通过**。
- **建议（给 Lead 的两条）**：① 判据 3 的"豁免清单本体"在 `local-service.ts`（本轮**全程未变**），下次复核可先把"会被并发改写"的件（`ui-api.ts` 这类**多任务共用**文件）单列，避免又一次"核到一半件被换"；② `ui-api.ts` 里 `LANDS_ON` 的**行号**是"会随时间过期"的证据形式（`task-133` 已因此改过一次），若要长期可核，宜改成"符号名为主、行号作提示"。

---

## 5 · 指纹清单（本仪器现算，供引用；引用请连口径一起引）

- 被检：`local-service.ts`＝`acf5cab28dd208cd4b50f27c9ae3252fd8739f75251574dd77acd88382e407c3`（7834 B／mtime 18:38:50.119）／`check-mobile-package-prep.mjs`＝`372c9960e11f0cf71c7807db3c54583dd859946a8e845031bf86881820a6f96b`（8056 B／18:39:51.374）／`ui-api.ts`＝`5bf3660d5412b12824edc8d015459e3ef1812710da91d4826f5ed21f7ee22881`（22858 B／**19:06:53.158**；开单冻结值 `da8606ff6418a80af448aa5ee42d9f7971982465248542801d64941011c02176`）。
- 运行期 `dist`：`local-service.js`＝`6ba4b10c11f99aa22b62db780127c048a5ce56263b5e871dab9918e652e6d0e7`（18:39:56.037）／`ui-api.js`＝`e31c569b0d60a533d624e50c977a0e86ab2f0427102ebad271ed8b4ebf03cdef`（19:06:58.914）。
- 仪器：`app/verify/check-pair-qr-exemption.mjs`（本仪器；SHA-256 见 §6）。
- 命令：`"C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe" app/verify/check-pair-qr-exemption.mjs`（exit=0；连跑两次逐行一致）。

## 6 · 自指指纹（写在最后，避免自指；L-58 同族口径）

- 本仪器 `app/verify/check-pair-qr-exemption.mjs` SHA-256＝`37c324d108215832673dab0aefdb2668f8f38d5d684a6c7d100ad183a43b9b8e`（24512 B）。
- 本报告 `app/reports/pair-qr-exemption-verification.md` —— **报告不自写自身哈希**（L-58 同族口径：写进去就变）。**落盘后另算值**记在 `team/write-log.md` 本单行（`B-346`）的收尾栏。

## 7 · 落盘后补记（仪器最终指纹 ＋ 报告最终指纹的口径）

- 本仪器（`app/verify/check-pair-qr-exemption.mjs`）最终 SHA-256＝`37c324d108215832673dab0aefdb2668f8f38d5d684a6c7d100ad183a43b9b8e`（24512 B）。
- 本报告**不自写自身哈希**（写进去就变）⇒ 报告最终 SHA-256 记在 `team/write-log.md` 本单行 **`B-346`** 的收尾栏（那里同时写它**取自哪个字节版本**：本条落盘后重算）。
- **补记**：报告最终 SHA-256 不写在本报告内**（写进去即变，L-58 同族）⇒ 见 `team/write-log.md` `B-346` 的**补记栏**；本报告**最终字节数见台账 `B-346` 补记栏**（写死在这里会立刻过期，故只给指针）。仪器最终值＝`37c324d108215832…`（24512 B，未被改动）。
