# 阶段 6 接线段 更新版验收（verifier）· task-79

> # ⚠️ 留痕（顶部）
> **`task-74` 的「七项通过」只对旧版本有效，新版本下不自动延续** —— 本报告即按**更新版**（`wiring.ts`／`sources.ts`／`model-remote.ts`／`prompt-instance-v2.json`）**按新哈希重新取样**得出。
> **口径（Lead 裁定）**：**本地那套判定式 ＝ 延迟 ≤ 10 秒（单一条件）** ⇒ 延迟合格即 `通过`；**成本只属 API 那套**。**不得因「成本未载」把整条锁成「无法判定」。**

**环境（R-020）**：Node v24.21.0（未变）。**R-009**：`GUARD 夹具样本 n=5 条 ⇒ 有效`。
**命令／退出码**：`app/verify/check-stage6-v2.mjs`（**我方独立脚本**，自建桩＋注入时钟＋注入 httpPost/delay）→ **0**（`FAIL 项 = 无`）；`tsc --noEmit` → **0**；回归 `check-stage6`(19/19)／`stage5`／`stage4`／`stage3b`／`import-graph` → **全 0**。

**1 · 本地判定语义三态 — 通过（三态均实测）**：默认 `LOCAL_THRESHOLDS` ⇒ **`通过`**（`p95=200ms ≤ 10000`，理由行写明「本地那套只判延迟 ⇒ 判定式无成本项」）；压低上限 50ms ⇒ **`不通过`**；`null` ⇒ **`无法判定`**。三态互不相同 ✓。
**2 · `REMOTE_THRESHOLDS === null` — 通过**；`LOCAL_THRESHOLDS={criteria:'latency-only', p95LatencyMsMax:10000}`，`kind` 带「**Lead 裁定，来源含 Lead 解读标注，所有者可更正**」✓。
**3 · 远端 4 条 — 通过**：成功（注入 `httpPost` ⇒ 文本＋usage 7/3）／截止过期（`deadline-exceeded(发起前即已过期)`）／缺凭证（`missing-credential(环境变量 … 未设置)`）／**注入式在途超时**（永不 resolve 的 `httpPost` ＋ 注入 `delay` ⇒ `deadline-exceeded(在途超时:已到绝对截止时刻)`）；源码级**无全局定时器/时钟直调**。
**4 · 其余复跑 — 通过**：`wiring.ts` 毫秒源注入、**数值阈值不内嵌该文件**（集中在 `sources.ts`）；读留档**不 spawn**；两条来源俱在；**待办 5 条**（真触发执行／API 阈值／本地真 spawn 接入／远端凭证／超时(注入式)），**不含「成本上限」**，且**未把待办写成判定结论**；`prompt-instance-v2.json` 含 `injection-form-v2` ＋ `6 称呼=默认`（**无旧序号**）；失败语义（强制失败⇒计数 1＋`fail→baseline`、空调用⇒抛错）✓；**判定逻辑哈希** `diary/library.ts 144049da…`／`memory/library.ts dd84f08e…` 一字不差。

**四条负控制（实测有效）**：① **无阈值 ⇒ `无法判定`**（未判通过）；② **文本含"错误/失败"但端口成功 ⇒ 不判失败**（`failureCount=0`）；③ **源码内嵌硬编码阈值 ⇒ 我方检测器报出**；④ **把「成本未载」并回判定式 ⇒ 报出** —— **我方独立验证方式**：**同一份数据**下，本地单条件 ⇒ `通过`，而把它换成 `latency-and-cost + tokensPerCallMax:null` 的合取式 ⇒ `无法判定` ⇒ **两者可区分**（**不采信 dev-core 的断言，自己构造、自己比**）。

**待前置／待办（逐条列出，不得沉默略过）**
| 项 | 状态 | 卡点 |
|---|---|---|
| 真触发执行 | **未做（待前置）** | 需真模型留档（expert `task-75` 进行中）⇒ 本轮仍只验桩上 `fail→baseline` |
| API 阈值 | **待办** | 待真接入时定 ⇒ `REMOTE_THRESHOLDS = null` |
| 本地真 spawn 接入 | **待办** | 本轮用「读留档」；真 spawn 留到真接入轮（R6 只约束验收脚本） |
| 远端凭证 | **未做（待前置）** | 本机外网不通 ＋ 凭证格式未载 |
| 超时（注入式） | **已落地（留痕）** | 我实测在途超时走注入 `delay` 生效；非阻塞项 |

**无法判定**：真实模型下的延迟/成本达标（无通路）；**API 路只能交付读数，不得宣布"可接受"**。
**哈希指针**：`team/write-log.md` 本轮行；本报告取样版本 —— `wiring.ts`＝`AE27173F…`、`sources.ts`＝`3914AAD2…`、`model-remote.ts`＝`54F7C319…`、`prompt-instance-v2.json`＝`44D1D0C6…`。**未发现申报不符**（0 处）。
