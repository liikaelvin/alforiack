# 任务派发单 · 协议：在途超时 ＋ 出站清单机检

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-PROTOCOL-TIMEOUT-EGRESS-20261206` |
| 日期 | 2026-12-07 |
| 派单 | Lead |
| 验收 | Lead（独立验收） |
| 性质 | 协议稳定性＋出站清单机检；不改数值/工具/模型配置 |

---

## 一 · 问题

### 1.1 产品非流式模型调用没有“在途超时”

设计口径（`team/spec-stage0.md` §5 模型端口行／`施工决策` §十四）：
**超时策略由核心定、由适配器执行；策略以绝对时刻下传；core 不碰定时器。**

现状：

- `core/tools/...` 与 `reply` 把 `LlmRequest.deadline`（绝对时刻）传下去；
- `adapters/model-remote.ts` **有**在途超时（到点 reject）；
- `adapters/model/sse-post.ts` **有**在途超时（到点 destroy）；
- **产品用的 `adapters/model-local-endpoint.ts` 只有“发起前”检查**（`:62`／`:142`），注释还写“在途超时待裁（同 model-remote）”——但 model-remote 有，产品这条没有。

⇒ 端点挂起不返回时，非流式调用会**一直等**，超过 deadline 也不报错；聊天/工具循环可能卡死。

### 1.2 出站清单没有机检

所有者 2026-12-06 明确：“要出本机的，一律走显式请求”。现在只有人工清单（`_tmp/checklist` 第九节），没有脚本能拦住“新加一个隐藏 fetch/外发”。

---

## 二 · 验收

### T. 在途超时

| # | 判据 |
|---|---|
| T1 | `model-local-endpoint.ts` 的 **`complete`（非流式）** 在到达 `request.deadline` 时**主动失败**（reject），错误名含“在途超时/截止”；能 abort 就 abort，至少不许无限等 |
| T2 | `stream` 路已有 `sse-post` 超时；确认仍生效，不回退 |
| T3 | 测试：假 `httpPost` 永不返回 ⇒ 在短 deadline 下 **reject**，不挂起；无未处理 rejection；这一轮的聊天/工具不卡死 |
| T4 | 定时器在**适配器**里，core 一行定时器都没有；`deadline` 仍是绝对时刻；不改 `LlmRequest` 形状 |
| T5 | 不改重试策略（仍是 null/未载）；不改模型路由/Key；不改工具/提示词 |

### E. 出站清单机检

| # | 判据 |
|---|---|
| E1 | 新增 `check-egress`（静态扫 `app/src` 与 `product/desktop` 的出站 URL／`fetch(`／`httpPost`／`https` 请求），输出**允许清单**：云模型、模型列表、open-meteo、ip-api（**HTTP 已由所有者接受**）、本机 127.0.0.1（本地模型/DSH 门铃）、体验计划（**本机文件、不发送**） |
| E2 | 清单外的新外发 ⇒ **红并点名**；负控：临时加一个隐藏 `fetch` ⇒ 必须红；不许真空通过 |
| E3 | 体验计划仍只写本机（`feedback.jsonl`／`experience.jsonl`），无 fetch；ip-api 的 HTTP 例外写进允许清单的 reason |
| E4 | 该检查接进 `gate-fast`（29→30 步）或作为独立 gate；新增步 <5s；文档/计数同步 |

### G. 门禁

| # | 判据 |
|---|---|
| G1 | `tsc` exit 0；`gate-fast` 全绿；`check-llm-tools`／`check-model-tools`／`check-handoff` 仍绿 |
| G2 | `app/data/**` 0 diff；写入口 5；档案不动；成品冒烟 |
| G3 | 不改数值/工具/模型配置；超时从“卡死”变“可见失败”属稳定性修复，不算行为回归 |

---

## 三 · 边界

1. 只修“在途超时”与“出站清单机检”；不碰重试/路由/Key/工具。
2. `ip-api` 的 HTTP 是**所有者已接受**的例外；机检要放行并写 reason，不重新翻案。
3. 体验计划只在本机；机检要证明它没有 fetch/上传。
4. 不手改 `product/**`（机检扫描可以，生成仍走 build-product）。

---

## 四 · 回报

1. 署名＝实际执行者；
2. T1/T3：假端点永不返回 ⇒ reject 的原始输出、耗时、错误名；abort 证据（若有）；
3. T2/T4：sse 超时仍在；core 无定时器的读数；
4. E1/E2：`check-egress` 允许清单、隐藏 fetch 负控原文、gate 步数；
5. G1/G2：`gate-fast`、`check-llm-tools`／`check-model-tools`／`check-handoff`、`app/data` 0 diff、成品冒烟；
6. `git show --stat` 与“动了哪些文件、为什么”。

---

## 五 · 风险

- 只在 adapter 里 `Promise.race` 而不 abort，底层连接可能继续占着；至少要 reject 可见失败，能 abort 就 abort。
- 超时错误要能进读数/界面，不要被工具循环吞掉。
- 出站机检最容易“扫不全”：`fetch`／`httpPost`／`https.request`／SSE 都要覆盖；负控必须证明它能抓到新外发。
- 别把 `127.0.0.1` 的本机请求误判成外发；允许清单按主机分流。
