# impl-miss-init11 —— 未见211 · 初始化/人格（第十一组）：落三条结构实现

> 单号 `miss-init11`｜写域：`app/src/core/init/**`、`app/selfcheck/check-miss-init11.mjs`、本件、`_tmp/miss-init11/**`｜**只改初始化侧**。
> 口径：只落**名／形状／必填**，**不动数值**；凡文字逐字取自资产行，不新增、不派生；资产未裁处一律**真抛**。
> 本件自陈：只报「改了什么／跑了什么／未决项」，**不下**「无损失／无影响／等价」一类断言。
> 绑定 Node＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（记 `$n`）。本工作区**不是 git 仓库**。

## 0 · 交付物与指纹（sha256 前 16 位；行数＝按换行切）

| 文件 | 字节 | 行 | sha256_16 |
|---|---|---|---|
| `app/src/core/init/world-preset-spec-items.ts`（新） | 3638 | 52 | `a8f44c737b1972f1` |
| `app/src/core/init/day-zero-second.ts`（新） | 4173 | 61 | `dea415e3ef15858f` |
| `app/src/core/init/first-recall-triggers.ts`（新） | 3895 | 60 | `8f344da93d7bf735` |
| `app/selfcheck/check-miss-init11.mjs`（新） | 11934 | 182 | `7773789d804ea674` |

计法原样：`$n -e "const{readFileSync}=require('fs');const{createHash}=require('crypto');const b=readFileSync(process.argv[1]);console.log(b.length+' lines='+b.toString('utf8').split('\n').length+' sha256_16='+createHash('sha256').update(b).digest('hex').slice(0,16)+'  '+process.argv[1])" <文件>`

- **只新增、未改既有件**：`core/init/` 下 22 件既有件一字未动（本单只多出 3 件新件）；未触 `core/persona/**`、`core/memory/**`、`core/world/**`、`core/compile/**`、`adapters/**`、`app/data/**`、根 `*.md`。
- **未新增写入口**：机检件自打 W1「写入口= 5 条」。

## 1 · 落了哪三条（改前 → 改后 ＋ 依据原样句）

### 条目 1｜§5.3「世界预设库：先写规格」的五项问答面（新 `world-preset-spec-items.ts`）

- **依据**：`初始化清单.md` L243／L245／L247／L251–L255／L257（逐字见源件头注释）。
- **改前**：三态对账 `design-code-init-list.md` 的 27 行表**整段无 §5.3 行**（L243–L258 未被对账）；`app/src` 内 `怎么被种子选中`／`区域表的形状`／`天气集合的形状` **0 命中**。
- **改后**：`WORLD_PRESET_SPEC_RULE`（L245 逐字）＋ `WORLD_PRESET_SPEC_ITEMS`（L251–L255 五项逐字）＋ `WORLD_PRESET_SHAPE_PROVENANCE`（L257 出处）＋ `assertPresetSpecItems()`（条数 5／项名／内容逐字，各自真抛）。
- **未落**：字段值、预设库内容、种子→预设的映射算法（`core/world/**` 他单写域，本件不导入）。

### 条目 2｜§3.5「第 0 秒」：落基线＝第一天同一时刻 ＋ 两个待定项（新 `day-zero-second.ts`）

- **依据**：L143／L145／L147／L149／L152／L153（逐字见源件头注释）。
- **改前**：`init-checklist-layers.ts` 只登记了 §二 总表里「五 · 第 0 秒」的**行名**；L147 的「同一时刻」与 L152／L153 两行在 `app/src` 内**无落点**（对账表只对过 L151）。
- **改后**：`ZERO_SECOND_IDENTITY`（L147 逐字）＋ `DAY_ZERO_OPEN_ITEMS`（L152／L153 两项）＋ `assertSameSecond()`（两个时刻／空 ⇒ 真抛）＋ `assertDayOneStart()`（**资产未裁 ⇒ 任何入参真抛**）＋ `assertDayZeroOpenItems()`。
- **不重复**：L151「她开口说的第一句话」已由 `core/init/first-utterance.ts` 承接，本件未再登记。

### 条目 3｜§5.2 连带 2／3：「第一次想起」两边都行 ＋ 她的来历走同一套（新 `first-recall-triggers.ts`）

- **依据**：L231／L236／L237（逐字见源件头注释）。
- **改前**：连带 1（L235）在对账表第 25 行标「已实现」；**连带 2／3（L236／L237）未被对账**，`app/src` 内 `两边都行`／`她自己无端想起` **0 命中**。`first-recall-route.ts` 落的是 L222–L223 的**路与步序**，不含触发侧与来历定性。
- **改后**：`FIRST_RECALL_WIDTH`（L236 逐字「两边都行」）＋ `FIRST_RECALL_TRIGGERS`（①②两条）＋ `ORIGIN_AS_RECALLED_FACT`（L237 逐字）＋ `assertRecallTriggers()`（只留一侧／多造一条／对调 ⇒ 真抛）＋ `assertOriginNotTrauma()`。
- **未落**：阈值、衰减式子（`core/numeric/**`／`core/memory/**` 他单写域）；「阈下」只作文字登记，不给数。

## 2 · 跑了什么（命令 ＋ 退出码 ＋ 尾部读数）

1. 自验（正样本＋负控制真报错＋引用逐字面＋写入口）：

```
$n app/selfcheck/check-miss-init11.mjs
→ A1 规格项=5；项名=字段／怎么被种子选中／区域表的形状／景观表的形状／天气集合的形状
  B1 …待定项=她知道这是第一天吗／日记的第一次触发
  C1 宽度=两边都行；触发=①②
  Q1 引用逐字面命中 17/17
  PASS Q-nc 改字引文（L236 两边都行→只有用户问到才算）⇒ 不命中（比对器会红）
  W1 写入口= 5 条
  [check-miss-init11] failed=0（断言 15 条负控制真报错）
退出码 0
```

2. 负控制模式（挖空判据 ⇒ 应静默通过，证明判据承重）：

```
$n app/selfcheck/check-miss-init11.mjs --nc
→ 6 条挖空点全部「静默通过」
  [check-miss-init11 --nc] 挖空后静默数=6（期望 6）
退出码 0
```

3. 构建（改了 `app/src/**`，末尾自跑）：

```
$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
BUILD_EXIT=0（无输出）
→ dist 新出 world-preset-spec-items / day-zero-second / first-recall-triggers 的 .js／.d.ts／.js.map
```

4. 总闸（只读件串行）：

```
$n app/selfcheck/check-all.mjs
→ {"total":143,"passed":119,"failed":1,"skipped":23,"exit":1,
   "failures":[{"file":"check-miss-mem12.mjs","code":1,"error":""}]}
$n app/selfcheck/check-all.mjs --filter miss-init11
→ {"total":143,"passed":1,"failed":0,"skipped":142,"exit":0}
退出码 0
```

- `total=143`（基线简报记 139）＝并行单新增了若干 `check-miss-*.mjs`（`ls` 观测量：`check-miss-mem12.mjs` mtime 12:41，与其它并行单同批）。
- 唯一失败件 `check-miss-mem12.mjs` **不在本单写域**（记忆侧另一位实现者的件），本单**未读、未改、不接管**；不据此下任何「与我无关」之类的结论，只如实登记总闸读数。

## 3 · 未决项（不自裁，只挂账）

1. **§5.3 的五项只有"要回答什么"，没有答案**：`字段`／`怎么被种子选中` 等五项在资产里是**问题**，具体规格（字段集、映射规则）资产未给 ⇒ 本件只登记问题面。接上 `core/world/**` 需资产先裁。
2. **「第一天」从哪一刻起算（L153 末句）资产未裁**：本件以 `assertDayOneStart()` **恒真抛**把这项待裁显式化；等资产裁了再改该处，不预设默认起算点。
3. **L153 的「24 小时后」只作文字登记**：`core/diary/library.ts` 另有 `trigger24h` 实现（他单写域），本件**不导入、不对齐**，两者是否同一口径**未核**（属核验方）。
4. **§5.2 连带 2／3 的阈值/衰减未落**：L236「落到阈下」无数值，本件不给数、不派生。
5. **`design-code-init-list.md` 的 27 行表未更新**（该文件不在本单写域）：§5.3 整段与 L152／L153、L236／L237 仍在该表里"无行"，需有写域的单补对账。
