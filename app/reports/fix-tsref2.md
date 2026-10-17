# fix-tsref2 — 修 ts-refs 最后 1 条 DRIFT

## 改动（仅引用，2 处，同一行号错）
文件：`team/spec-ui-answers.md`（73 行不变；未改任何 `.ts`）

| 位点 | 改前 | 改后 |
|---|---|---|
| :68 首列 | `` `ui-api-mobile.ts`:217 `civBox` `` | `` `ui-api-mobile.ts`:216 `civBox` `` |
| :68 说明 | `:217 现为 worldSelection() 内取 DOM` | `:216 现为 worldSelection() 内取 DOM` |
| :70 订正段 | `（第 217 行＝var civBox = …）` | `（第 216 行＝var civBox = …）` |

## 事实校验（实读）
- `app/src/adapters/ui-api-mobile.ts`:216 ＝ `var civBox = document.getElementById('env_civ');`（grep -n 命中）
- :218 ＝ `var civ = civBox !== null && civBox.value !== '' ? …`（使用点，非声明）
- :214 `function worldSelection() {`；:224 `function serverRefusalParts() {`（同件相邻引用未漂，未动）

## 读数
命令：`"$n" app/selfcheck/check-ts-refs.mjs`（$n＝捆绑 node）
改前：`读数：引用 9 条｜HIT 1｜DRIFT 1｜FAIL 0｜BARE 5｜AMBIG 2`，DRIFT 行为 `:68 → :217「civBox」 — 该行无符号；全文首现 L216`，EXIT=0。
改后：`读数：引用 9 条｜HIT 2｜DRIFT 0｜FAIL 0｜BARE 5｜AMBIG 2`，`:68 → app/src/adapters/ui-api-mobile.ts:216「civBox」 — 该行含符号`，EXIT=0；
加 `--strict`（DRIFT 也判红）同样 `DRIFT 0`，EXIT_STRICT=0。

## 指纹（sha256，改后）
- `team/spec-ui-answers.md` 22e643404bf1a5b27c0b8c23509f5bcf79143a63a025dc4bb4645aab9d97d0e1
- `app/src/adapters/ui-api-mobile.ts` 0f76e5b372a85d50e7e8e31ccadced8f3fb717ea97b01e44ce3d2706bc22247b（未改，对照）

## 边界
未新增写入口（仍 5 条）、未放宽判据、未改 `app/src/**`（故无需构建）。BARE 5／AMBIG 2 为改前既有状态，属判据内「只验行号」与「裸基名同名」，不在本次授权内处理。
