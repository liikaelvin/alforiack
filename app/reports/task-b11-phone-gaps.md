# task-b11-phone-gaps —— B11：手机端两处未载口径补机检断言（多网卡发现＋token 过期行为）

- 登记项：**B11**（出处 `team/dsh/remaining-work-20261015.md` L61）；本报告**不改 `team/**` 任何账本**。
- 被改文件：`app/selfcheck/check-lan-binding.mjs`（**只在末尾追加判据 ⑥⑦ 与负控制 NC4–NC7；①–⑤ 原样未动**）。
- **未改** `app/src/clients/mobile/token-store.ts`（行为清楚，无需动源；见下"为何不动 src"）。
- 备份：`_tmp/b11-bak/check-lan-binding.mjs.bak`、`_tmp/b11-bak/token-store.ts.bak`。

## 1. 改前 → 改后（文件／字节／行／sha256 前 16）

| 文件 | 改前 | 改后 |
| --- | --- | --- |
| `app/selfcheck/check-lan-binding.mjs` | 7055 B · 103 行 · `a3bc2f645581b225` | 20203 B · 293 行 · `a9fc4c8e275e391c` |
| `app/src/clients/mobile/token-store.ts` | 3078 B · 94 行 · `12f2e85ec961a58f` | **未动** · 3078 B · 94 行 · `12f2e85ec961a58f` |

行数口径＝`$n team/tools/ctx-probe.mjs <文件>`；sha256 前 16 位＝`sha256sum | cut -c1-16`。

## 2. 现状（改前读数）

命令：`"C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe" app/selfcheck/check-lan-binding.mjs`
退出码 0，末行原样：

```
[check-lan-binding] 判据：5/5 通过
[check-lan-binding] 负控制：把 0.0.0.0 伪造成放行 ⇒ FAIL（有效）；把公网地址写进 hosts ⇒ FAIL（有效）；**把私网地址从 hosts 删掉** ⇒ FAIL（有效）
```

结论：改前**没有**"多网卡枚举"这一条，也**没有**任何 token 过期断言（留档里只有 `tokenStore.storedValid/storedExpired` 两个由 smoke 写下的布尔，无检查件核它）。

## 3. 加了什么

### ⑥ 枚举多网卡（服务侧选地址口径）
- 候选集＝留档里**真实网卡读数** `lanBinding.rawInterfaces`（本机实况＝链路本地 `fe80::…`＋Teredo 隧道公网 IPv6 `2001:0:…`＋私网 IPv4 `10.65.50.240`＋环回 `127.0.0.1`/`::1` 混存）。
- 另**注入一份含公网地址的候选集**（`fe80::`／`2001:0:…`／**`203.0.113.9`**／`10.65.50.240`／`127.0.0.1(internal)`）。
- 断言：候选 ≥2 且**确有非私网候选混存**（否则本步判无效）；**选出的监听地址**必须 `isPrivateAddress(selected)===true` 且 ≠`0.0.0.0`／`::` 且 `isAllowedListenHost(selected)===true`；注入集同理；**实际监听地址**亦须落在私网集合里。
- **口径同源**：`isPrivateAddress`／`isAllowedListenHost`／`PRIVATE_PREFIXES` **直接 import `app/dist/adapters/local-service.js`**（服务侧唯一口径来源），本件**没有另写第二套前缀表**。选地址函数照抄 `src/cli/mobile-client-smoke.ts` L95–96（非 internal 的 IPv4 且私网 ⇒ 取第一条，否则回环）。

### ⑦ token 过期行为
- ① 未过期 ⇒ `load()` 取得到；并核 `expiresAtEpochSeconds=null` ＝ 不过期（**现状**，非新策略）。
- ② 已过期 ⇒ `load()` 返回 `null` **且存储已被清掉**。探测法＝**把时刻回拨到过期之前再取一次**（没清掉就该取回 token，清掉了仍是 `null`）；另核边界 `now === expiresAt` 按过期。
- ②-b（`--with-file-store`）文件实现：过期后 `load()` 返回 `null` **且盘上文件已被删**（`existsSync` 为假）。
- 实现来自 `app/dist/clients/mobile/token-store.js`（内存／文件两实现**原样调用**）。
- **不自行发明过期时长**：本件不设任何默认时长；固定时刻 `NOW=1700000000` 只是"此刻"读数基准，时长一律用 `±1` 相对量构造。

### 负控制（真报错）
NC4 选地址**不按私网筛**（取第一条非 internal IPv4）⇒ ⑥ 报错；NC5 把**实际监听地址换成公网** ⇒ ⑥ 报错；NC6 把**过期判定反过来**（过期反而取到）⇒ ⑦ 报错；NC7 **过期但不清**（返回 `null` 却留着值）⇒ ⑦ 报错（原 NC1–NC3 保留）。

## 4. 命令与退出码（均为本次改动之后的实跑）

| # | 命令 | 退出码 | 读数 |
| --- | --- | --- | --- |
| A | `$n app/selfcheck/check-lan-binding.mjs` | **0** | 判据 8/8 通过（跳过 1 条：⑦-b 需落盘，默认不跑） |
| B | `$n app/selfcheck/check-lan-binding.mjs --with-file-store` | **0** | 判据 9/9 通过；⑦-b 真跑 |
| C | `$n app/selfcheck/check-lan-binding.mjs --nc-report --with-file-store` | **0** | 10 条负控制 FAIL 行（见下 §5） |
| D | `$n app/selfcheck/check-lan-binding.mjs --record _tmp/b11-bak/record-public.json` | **1** | 判据 7/8；⑥ FAIL（端到端负控制） |
| E | `$n app/selfcheck/check-all.mjs --filter lan-binding` | **0** | `{"total":38,"passed":1,"failed":0,"skipped":37,"exit":0}` —— 仍能被**总闸**跑到 |

D 的留档＝`_tmp/b11-bak/mutate-record.mjs` 从真留档复制后**只改 `lanBinding.actualListen.address=203.0.113.9`**；**真留档 `app/data/mobile-client-smoke.fetch.json` 未被改动**（`sha256_16=2423019652979b2c`，`git status` 无输出）。

## 5. 原样输出行

A（⑥／⑦ 为本单新增）：

```
PASS  ⑥ **枚举多网卡**：多候选地址（链路本地／公网／私网混存）时选出的监听地址必须落在私网集合里（且非 `0.0.0.0`／`::`／公网）  —  候选=["fe80::d357:f604:1250:985b","10.65.50.240","::1","127.0.0.1","2001:0:14c9:d502:1c52:2ff2:8738:ec3d","fe80::1c52:2ff2:8738:ec3d"];其中非私网=["fe80::d357:f604:1250:985b","::1","127.0.0.1","2001:0:14c9:d502:1c52:2ff2:8738:ec3d","fe80::1c52:2ff2:8738:ec3d"];选出=10.65.50.240;注入样本选出=10.65.50.240;实际监听=10.65.50.240;判定实现=dist/adapters/local-service.js 的 isPrivateAddress／isAllowedListenHost
PASS  ⑦-① token **未过期** ⇒ `load()` 能取到（`expiresAtEpochSeconds=null` ＝ 不过期 ⇒ 亦取得到）  —  未过期取到=valid-token;不过期取到=never-expires
PASS  ⑦-② token **已过期** ⇒ `load()` 返回 `null` **且存储已被清掉**（回拨时刻再取仍为 `null`；`now === expiresAt` 亦按过期）  —  到期后取=null;回拨再取=null;边界 now===expiresAt=null
[check-lan-binding] 判据：8/8 通过（跳过 1 条）
```

B（第七条真跑）：

```
PASS  ⑦-b 文件实现：**过期后 `load()` 返回 `null` 且盘上文件已被删**  —  未过期取到=file-valid;落盘=true;过期取到=null;盘上仍在=false
[check-lan-binding] 判据：9/9 通过（跳过 0 条）
```

C（负控制**真报错**的原样行，节选 4 条）：

```
FAIL  [负控制：选地址不按私网筛（NC4 ⇒ ⑥ 报错）] ⑥ …  —  …;注入样本选出=203.0.113.9;实际监听=10.65.50.240;…
FAIL  [负控制：把选出的监听地址换成公网（NC5 ⇒ ⑥ 报错）] ⑥ …  —  …;实际监听=203.0.113.9;…
FAIL  [负控制：把过期判定反过来（NC6 ⇒ ⑦ 报错）] ⑦-① …  —  未过期取到=null;不过期取到=null
FAIL  [负控制：过期但不清（NC7 ⇒ ⑦ 报错）] ⑦-② …  —  到期后取=null;回拨再取=有值（⇒ 没清掉）;边界 now===expiresAt=null
```

C 的负控制汇总行（7 条全部有效）：

```
[check-lan-binding] 负控制：把 0.0.0.0 伪造成放行 ⇒ FAIL（有效）；把公网地址写进 hosts ⇒ FAIL（有效）；把私网地址从 hosts 删掉 ⇒ FAIL（有效）；选地址不按私网筛（NC4 ⇒ ⑥ 报错） ⇒ FAIL（有效）；把选出的监听地址换成公网（NC5 ⇒ ⑥ 报错） ⇒ FAIL（有效）；把过期判定反过来（NC6 ⇒ ⑦ 报错） ⇒ FAIL（有效）；过期但不清（NC7 ⇒ ⑦ 报错） ⇒ FAIL（有效）
```

D（端到端负控制，退出码 1）：

```
FAIL  ⑥ **枚举多网卡**：…实际监听=203.0.113.9;…
[check-lan-binding] 判据：7/8 通过（跳过 1 条）
```

## 6. 三态结论

| 项 | 结论 | 依据 |
| --- | --- | --- |
| ① 多网卡发现（选出的地址必须落在私网集合） | **确认成立** | 真实网卡混存下选出 `10.65.50.240`；注入含公网候选集选出 `10.65.50.240`（非 `203.0.113.9`）；NC4/NC5 真报错 |
| ② token 过期行为（过期即 `null` 且清掉） | **确认成立** | 内存实现：过期 ⇒ `null`，回拨时刻再取仍 `null`（＝已清掉）；文件实现：过期后盘上文件 `existsSync=false`（＝已删）；NC6/NC7 真报错 |
| ③ 过期时长策略 | **无法判定（口径未载）** | 简报与源文件均记"时长策略未载"；本件**不设默认时长**，只核 `null` ＝ 不过期这一现状。**缺**：所有者定的时长口径 |

## 7. 未决项 / 边界（如实申报，未自行放宽）

1. **"多私网并存时取哪一条"未载**：现实现（`mobile-client-smoke.ts` L96）取第一条；本件只断言"必须是私网"，**未**断言排序口径。
2. **手机演示页／WebView 侧的地址选择未覆盖**：可用留档只有服务侧 CLI 的 `rawInterfaces`／`actualListen`；客户端侧（`clients/mobile/client.ts` 的 `isLocalOrPrivateBaseUrl`）是**另一套 URL 判据**，本件未动、未断言。
3. **⑦-b 默认跳过**：文件实现要落盘。为不破坏总闸"只读、不改盘"口径（`check-all.mjs` 跳过含写操作文件者），该条只在加 `--with-file-store` 且 `_tmp/b11-bak/` 存在时真跑；默认输出 `SKIP`，**不计入判据分母**。
4. **`--nc-report`** 是新增的调试开关（把负控制真正报出的 FAIL 行原样打印）；不带它时输出与既有格式一致。
5. 本件**只加不改**：①–⑤ 判据原文、`PRIVATE_HOSTS`／`DENY_HOSTS` 常量、既有 NC1–NC3 一行未动；未改任何其它检查件；未改 `app/src/**`。
6. `_tmp/b11-bak/token-store-expiry-probe.json` 探针文件由文件实现自行 `unlink`，跑完**无残留**（`ls _tmp/b11-bak/` 无该文件）。
