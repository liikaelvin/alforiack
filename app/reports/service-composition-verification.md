# 独立复核报告：统一服务组合（task-159 产物）—— task-161

**判据冻结版＝ Lead 动手前冻结的 ①–⑧（`task-161`）**；冻结六件指纹（**开单核对 ＝ 收尾复核，逐件一致**）：
`ui-api-all.ts`＝`d3862ce2c61da484e236…`／`ui-api.ts`＝`d19de15ac58e368b168d…`／`ui-shell.ts`＝`b1725a43c295d5fb1f75…`／`mobile-client-smoke.ts`＝`b9eba23f6787153f7929…`／`stage107.ts`＝`db89ea045b3637a47f91…`／`check-service-composition.mjs`＝`f6a3093f700a21385737…`
⇒ **核验窗口内未被改写**（第 20 条未触发）；并行单 `task-160` 的写域与本冻结集**交集为空**，实测亦无交集污染。
**仪器**：`app/verify/check-service-composition-161.mjs`（verifier 自建；**不引** `check-service-composition.mjs` 实现；不 spawn）。
**推读/实跑（DF-010）**：①③④ 为**源码级实跑解析**、② 为**实跑真打**、⑤⑧ 为**读命令行实跑输出**；**无推读**。**每步断解析数>0**（DF-013）。

## 0 · 结论行（三态）

| 判据 | 三态 | 原样读数 |
|---|---|---|
| **① `buildAllRoutes` 唯一权威组合** | **通过** | 各组（解析数）＝`{ui:8, write:5, self:3, pair:1, mobile:1}`（期望同）｜**合计=18**｜`/mobile` 在 ui 组＝**false**｜去重后**重复 path=[]** |
| **② 11 读＋5 写逐条真打** | **通过** | 解析数：读=**11**／写=**5**；**404=[]**（样本 `health=200, pair/qr=200, present/self=200, plugins=200, state/self=500, self/diary=500…`）——**401／500 不算 404** |
| **③ 免鉴权集恰两条** | **通过** | 解析数=**2**｜实测 `["GET /pair/qr","GET /mobile"]`（与期望逐条相同，不多不少） |
| **④ 三处启动器改用该组合** | **通过** | 使用 `buildAllRoutes` 的文件＝`["ui-shell.ts","mobile-client-smoke.ts","stage107.ts"]`（**3**）；**全量调用点＝4**：`ui-shell.ts:101`／`mobile-client-smoke.ts:99`／`mobile-client-smoke.ts:199(routes:[])`（**按设计不动的自测调用**）／`stage107.ts:100` |
| **⑤ 既有检查复算** | **通过** | `check-service-composition`＝**4/4 通过；组合路由=18 条**；负控制＝`不挂 self 组 ⇒ FAIL（有效）`、`把 /health 加进免鉴权 ⇒ FAIL（有效）` |
| **⑥ 两条新负控制真报错** | **通过** | `drop=mobile` ⇒ **① FAIL ＋ ③ FAIL**；`drop=self` ⇒ **② FAIL**（`404=["GET /self/diary"]`） |
| **⑦ 三态＋解析数＋推读/实跑** | **通过** | 全项三态；每步带解析数；无推读 |
| **⑧ 回归抽验** | **通过** | `tsc --noEmit -p app/tsconfig.json` ⇒ **EXIT=0** |

**判定数：通过 8／不通过 0／无法判定 0；负控制 2/2 真报错＋正样本 6/6 PASS。**

## 1 · 要点与口径

- **① 的"唯一权威"**：五组各自独立调用 builder 计数（不读组合文件的注释），再按 path 去重查重 ⇒ `mobile` 只在 mobile 组、`ui` 组不含 `/mobile`。
- **② 的 404 口径**：11 读＋5 写逐条**真打**（带 token）；未鉴权路由（`/pair/qr`、`/mobile`）返回 200、业务前置不满足者返回 500，**均不计入 404**；**404=[]** 即"声明面零缺失"。
- **④ 的"应＝3 真实＋1 自测"**：`mobile-client-smoke.ts:199` 是**按设计不动**的 `routes: []` 调用（其 host 为 `0.0.0.0`，属公网拒绝自测）。
- **⑤ 输出引用**：`app/verify/out/svc-comp-161/comp.txt`（实跑原样）；**⑧ tsc 输出**：`app/verify/out/svc-comp-161/tsc.txt`（末行 `EXIT=0`，行数=2）。

## 2 · 仪器自修登记（T-036）

- **本单未发现新的仪器缺陷**（首轮 real 6/6、两条负控制首轮即报错）。既有纪律照旧：**缺输入判「无效」**、**每步断解析数>0**、**字段口径以实读为准**。

## 3 · 效力边界与纪律

- **边界**：本报告**只对上表六件指纹成立**；六件若再变即须按 R-020 重跑（**本窗口内未变**）。**并行单 task-160 的写域与本冻结集交集为空**，实测无污染。
- **未做／未核**：**未改 `app/src/**`、未改 `phone/**`、未重建**、未改判据（I-001）；临时件只在 `app/verify/**`。
- **write-log（17b 单写者）**：**本单不自行追加**；登记内容另发 Lead／archivist-2。
- **分账**：不回改 task-158／159／160 的结论。
- **输出纪律**：只给数字／指纹／行号／原样输出行。
