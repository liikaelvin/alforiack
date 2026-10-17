# 独立复核报告：本机服务＋鉴权＋八条端点（F1–F8）—— task-110

**判据冻结版＝ F1–F8（Lead 动手前冻结，`task-110`）**；被检产物指纹（本单实测，R-015）：
`adapters/local-service.ts`＝`c3bc8f3a…`／`adapters/ui-api.ts`＝`808558d8…`／`core/plugin/host.ts`＝`0af95e84…`（三者与 dev-core 通知一致）；冻结件 `team/spec-ui.md`＝**`b7efcab8e411db1f…`**（前缀＝重冻版要求值 ✓）。
**仪器**：`app/verify/check-ui-api-service.mjs`（verifier 自建；**不引** `check-local-service.mjs`；**单进程**：服务在本进程内 `startLocalService()` 起、`node:http` 直连）。
**复跑**：`node app/verify/check-ui-api-service.mjs --mode=real`（0 全过／1 有 FAIL／3 无效）。
**实跑 vs 推读（DF-010）**：F1／F2／F3／F5 为**实跑**（真起真调）；F4 为**实跑逐行读源码**；**无推读**。

## 0 · 结论行（三态）

| 判据 | 三态 | 原样读数（≤3 行） |
|---|---|---|
| **F1** 只监听本机/私网 | **通过** | `0.0.0.0:被拒 :::被拒`；真实 `address=127.0.0.1 port=62729` |
| **F2** 鉴权四态 | **通过** | `无凭证=401 错配对码=401 正确配对码=200＋token同=true 带token=200` |
| **F3** 八条端点 | **通过** | `P=200 D=200 S=200 I:radar=200 I:type=200 I:conversion=200 I:compose=200 I:irreversible-notice=200`；失败项 `[]`；冻结件 SHA 前 8＝`b7efcab8` |
| **F4** 只转发不新写规则 | **通过** | `LANDS_ON` 逐行核对 9/9 命中（含 symbol）；无自造业务逻辑 |
| **F5** 拒绝不留痕 | **通过** | 同一实例 trace 长度：被拒请求前后 `1→1` |
| **F6** 回归 | **通过** | `tsc=0 · dist-sync=0 · check-plugin-trace=0 · check-wall-emission=0 · check-stage9=0` |
| **F7** 负控制 | **通过** | 三条**全部真报错**（见 §2） |
| **F8** 不越界声称 | **通过** | 扫 `stage107` 留档：非否定式越界句 `0` |

**判定数：通过 8／不通过 0／无法判定 0；负控制 3/3 真报错＋正样本 7/7 PASS。**
**端口残留**：服务由本进程内起、`close()` 后进程退出 ⇒ 复核 `netstat` 命中 `0`（旧端口无监听）。

## 1 · 逐条要点

- **F1**：`0.0.0.0`／`::` **在构造期即抛错**（不是"起来后再拦"）⇒ 不可能误暴露公网。
- **F2**：`POST /handshake` 带 `x-pairing-code`；对码错 ⇒ 401（`code:unauthenticated`）；对码对 ⇒ 200＋`sessionToken`；`Authorization: Bearer <token>` ⇒ 200。
- **F3 逐条**：`/present/self` 只读聚合（无 `onClick/setter/mutat` 痕迹）／`/plugins` 每项 `{id,enabled}` 且**与宿主 `listMounted()` 逐项一致**／`/state/self` 200／`/init/radar` **六组**、每项 `position=null`＋`label`、**无 `low/high` 键、数值只出现 index**／`/init/type` `status=undetermined`＋`gap`、**不含判定**／`/init/conversion`＝`not-done`／`/init/compose`＝`not-done`／`/init/irreversible-notice` 的 `frozenSha256` **＝实测冻结件 SHA 且前缀 `b7efcab8`**。
- **F4**：`LANDS_ON` 9 行逐行读源码该行、断言含 `symbol` ⇒ **9/9 命中**（如 `host.ts:130 listMounted`、`param-ranges.ts:52 PARAM_RANGE_BANDS`）。
- **F4 正面旁证**：把状态样本换成**内部键名**的旧文件时，`/state/self` 返回 **500 且 reason＝业务侧校验原文**（`expression 缺少维度…必须用正式键名`）⇒ 证明**服务层没有替业务编规则、只把业务失败原样透出**。

## 2 · 负控制（3/3 真报错）＋ 正样本

| 用例 | 注入 | 预期 | 实测 |
|---|---|---|---|
| NC-public | 注入"放行 0.0.0.0/::" | F1 FAIL | **FAIL** exit=1 |
| NC-plugins | **独立期望侧**多一个幽灵插件（服务侧不变） | F3 `/plugins=宿主` FAIL | **FAIL** exit=1 |
| NC-line | 把 `LANDS_ON` 首行行号 +1（造假） | F4 FAIL | **FAIL**：`presentation.ts:25 ∌ presentExpression`，exit=1 |
| 正样本（R-035） | 真实件 | 全过 | `[summary] mode=real 项=7 PASS=7 FAIL=0` |

## 3 · 仪器自修登记（T-036：脚本问题 ≠ 产品回归）

1. **F5 首版＝真空 PASS**：我最初用一个**服务并未使用**的 host 测 trace（`0→0` 恒等）。改法＝**同一服务实例**围绕被拒请求前后测量。
2. **NC-plugins 首版打不响**：我改的是**服务侧同一真相源** ⇒ 两端必然一致 ⇒ 负控制假阴性。改法＝让**独立期望侧**多一项（服务侧不动）。
3. **样本未满足被测端点契约**：首版 `statePath` 用了内部英文键名的 `connect-state-initial.json` ⇒ `/state/self` 500。**这不是脚本 bug 也不是产品缺陷**，而是**样本选择错误**；改用 `app/selfcheck/fixtures/state-a.json`（正式键名）。口径：**样本必须先满足被测端的输入契约，否则会把 4xx/5xx 读成产品缺陷**。

## 4 · 效力边界与纪律

- **边界**：本报告只对 §0 所列指纹成立；**被检文件一变即须重跑**（R-020）。
- **未做／未核**：未改 `app/src/**`、未改 `team/**` 规格、未改判据（I-001）、未读资产；**未采用 dev-core 的自报读数**（`check-local-service` 4/4 等我未引为结论依据）。
- **分账**：不回改 task-106／107 结论。
- **F8**：**"接口齐全"只在本单判据内成立**；本报告**不**据此声称"抽取稳定""默认值已定""UI 可以开工"。
- **输出纪律**：本报告只给数字、指纹、行号与原样输出行（每项 ≤3 行），未倒大日志。
