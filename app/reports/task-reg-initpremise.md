# task-reg-initpremise · 改口径：数值由人格初始化推演（非全局常数）＋入账

- 单号：`reg-initpremise`｜run `run-mvaep5mo-58rq`｜档案官（本轮台账唯一写者）。
- 依据：所有者 2026-10-16 指正（**派单转述 ⇒ 逐字件本单未载**）——「**这个是从人格初始化的时候推演的吧**」（原问＝「得先定『她一下子高兴起来』到底多快」）／「**我们的那个初始化的数据库还没建立地说**」。
- 落文口径：**β 及同类数值由人格初始化推演（逐人格取值），不作全局常数**；**人格初始化数据库尚未建立**。

## 一·改动

1. **`team/theory-ledger.md`**：末尾追加整条 **`T-377`**（标题落第 **6949** 行；纯追加、旧行一字未改）。
   - 改前 `0fec4fc0faa687d4`／1071332 B／6948 行 → 改后 **`a11e39f0b3970ff4`／1074033 B／6961 行**（`ctx-probe` 口径，末行含空行）。
   - 旧行未改证据＝`cmp -n 1071332` 前缀逐字节 **`PREFIX-INTACT=true`**；备份 `_tmp/init-db-reg/bak/team_theory-ledger.md.pre-t377`。
2. **`app/reports/beta-derivable.md`**：末尾**追加一行**「本件按“全局常数”算得；2026-10-16 改口径：应作人格推演的函数，待初始化库建立后重算」（落第 **54** 行）。
   - `ccb621f47bb583e6`／5398 B／54 行 → **`65471300126c7c2f`／5576 B／55 行**；前缀 **`PREFIX-INTACT=true`**。
3. **`team/write-log.md`**：追加 **`B-418`**（＝读末号 `B-417` ＋ 1；落第 **730** 行）。
   - `e8f6056215157359`／826530 B／730 行 → **`6897932ccfdaf3f7`／829410 B／731 行**；前缀 **`PREFIX-INTACT=true`**。
4. **`app/reports/task-reg-initpremise.md`**（本件，新增）＋ `_tmp/init-db-reg/**`（`append.mjs`／`beta-append.txt`／`entry-t377.md`／`row-b418.md`／`bak/**`）。

## 二·证据

- `test -s app/reports/task-reg-initpremise.md` ⇒ `ARTIFACT_OK`、`exit 0`。（见 §四 命令原文）
- 三处写入均**只追加**，前缀完好由 `_tmp/init-db-reg/append.mjs` 当场打印 `PREFIX-INTACT=true`（改前备份逐字节比对）。

## 三·边界与残留

- **未改资产正文一字**（工作区根 `*.md` 一字未动）；未改 `app/src/**`／`app/verify/**`／`app/dist/**`／`app/data/**`；未碰他单写域；**未命中凭据类行段**。
- **残留（归所有者）**＝**人格初始化数据库尚未建立** ⇒ 现阶段 β 全部读数（含 `beta-derivable.md` 件内区间与建议值）**只作过渡备查、不作依据**，待库建立后重算。
- 账本一改行号即漂，引用前复算指纹与行号。

## 四·命令与输出

```
$ test -s app/reports/task-reg-initpremise.md && echo ARTIFACT_OK
ARTIFACT_OK   （exit 0）
```

- **权限声明**＝本单只有检索权与建议权，**解释权在所有者**。
