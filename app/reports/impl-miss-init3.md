# impl-miss-init3 —— 未见211 · 初始化/日记(第三组):落三条结构实现

> 单号:`miss-init3`｜写域:`app/src/core/init/**`、`app/src/core/diary/**`、`app/selfcheck/check-miss-init3.mjs`、本件、`_tmp/miss-init3/**`
> 口径:只落**结构／闭集／声明面**,**不动数值**;资产未载处一律**由调用方给**或**明拒**,不发明默认值;纯函数,**无路由、无写盘 ⇒ 未新增写入口**。
> 本件自陈:**只报「改了什么／跑了什么／未决项」**,不下「无损失／无影响／等价／不影响别处」一类断言(那属核验方)。
> 绑定 Node:`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`(记 `$n`)。本工作区**不是 git 仓库**。

## 0 · 交付物与指纹(`sha256_16`,verifier 可自算)

| 文件 | 字节 | 行数 | 代码行¹ | sha256_16 |
|---|---|---|---|---|
| `app/src/core/init/naming-gate.ts`(新) | 2807 | 50 | 31 | 见 §4 末行 |
| `app/src/core/diary/emotion-backdrop.ts`(新) | 2738 | 46 | 29 | 见 §4 末行 |
| `app/src/core/diary/long-sleep.ts`(新) | 2210 | 37 | 21 | 见 §4 末行 |
| `app/src/core/diary/index.ts`(**追加** 4 行导出) | 988 | 35 | — | 见 §4 末行 |
| `app/selfcheck/check-miss-init3.mjs`(新) | 6958 | 144 | — | 见 §4 末行 |

¹「代码行」＝剔纯注释行与空行后的行数。
计法原样:`$n -e "const{readFileSync}=require('fs');const{createHash}=require('crypto');for(const p of process.argv.slice(1)){const b=readFileSync(p);console.log(b.length+'B '+createHash('sha256').update(b).digest('hex').slice(0,16)+'  '+p)}" <文件…>`

**未改**任何既有件:`app/src/core/init/sentinel-block.ts`／`app/src/core/diary/library.ts`／`app/src/types/memory.ts` **一字未动**。
**未新增写入口**:`check-code-health` ⑥ 实测 `条数=5;期望=5;清单=["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]`。
**未建 dist**:按全批约束,新增源件的 `dist` 由 `rebuild-gate3` 统一重建(见 §5-2)。

## 1 · 选条口径与「与历批不重复」核对(先查后写)

- 待处置清单:`app/reports/design-code-pending-master.md` 的 **IL 行**(初始化清单,`P 13／N 8`)与 **DY 行**(日记系统,`P 5／N 12`);来源片 `design-code-init-list.md`／`design-code-diary.md`。
- 选条口径(**本单自定,非所有者口径**):态＝**未见** ∧ **不需新取值**(数值要么由调用方给、要么本件不落) ∧ 落点在本单写域 ∧ **与历批不重复**。
- 不重复核对(逐条查过历批报告):
  - `miss-init`(第一条)落 `core/persona/**`(判据一／判据二／原型两件)⇒ 与 IL 无关;
  - `miss-init2`(第二条)落 IL 的 `L78` 种子／`L190~L202` 核心记忆表为空／`L151` 第一句话 ⇒ **本单不取这三条**;
  - `miss-world2` 落 `L37·L70` 锚点链、`miss-init-world` 落 §5.5.1 定界符哨兵块(`sentinel-block.ts` 已在,含「最后一对」口径)⇒ **本单不取 L284~L295,也不碰 `sentinel-block.ts`**;
  - `miss-diary`／`miss-diary2` 落 DY 的划掉／重开／批注(`L199~L203`、`L244`、`L488~L508`)与墙上切点(`L33`)、隐藏备份只追加(`L248·L266~L273`)、查阅权(`L693·L707`)⇒ **本单不取这六条**;
  - `miss-safety3` 已落 `core/protection/hidden-backup.ts` 的 **L625~L638 钥匙隔离**声明面 ⇒ **本单不取该条**(同一条不二次落点);
  - ⇒ 本单取 **IL `L340·L348`(§5.5.3 三条不许)**／**DY `L555~L565`(§9.7 情感底色分流)**／**DY `L102`(超过上限 ⇒ 收成一篇「长眠日记」)** 三条。

## 2 · 逐条:改前 → 改后 ＋ 依据(文件＋行号＋原样句)

### 条目 1｜§5.5.3「**三条不许**」的入库前声明面(**补** `core/init/naming-gate.ts`)

- **依据(原样句)**:
  - `初始化清单.md` **L348**「**★ 三条不许**(Lead 判):**不许出现第二套命名** · **不许新开一套前缀**(沿用 `emo_`/`aff_`/`appr_`/`exp_`/… 那套)· **不许为"凑满 29 个好看的名字"而造名。**」
  - `初始化清单.md` **L340**「**规则(Lead 判)**:★ **这一列不"拼","登"。** 标识符必须**能追到 `术语表.md` 的一行**;」
  - 形态口径承接同件 **L293**「**第 2 列为标识符,它必须唯一**」(既有件 `sentinel-block.ts` 已落该条,本件**只在形态面复用其语义**,不导入、不改它)。
- **未见记号**:设计片 `design-code-init-list.md` §三-3 记「**与 §5.5.3「不许出现第二套命名」直接冲突**,需所有者裁一次(本单只报不裁)」;`app/src` 内 `三条不许` 0 命中。
- **改后**:`BLOCK_IDENTIFIER_ROOTS = ['aff','appr','emo','exp','percept']`(＝**块内 29 行标识符的既用根集**,由资产直算,见 §3 读数)+
  `assertIdentifierConventions(ids, roots, source)` **四条真抛**:根集为空／`ids` 不是数组／根集外前缀／追不到出处／重复;
  `assertRegisteredNames(rows)` 走同一判据(每个标识符须带 `registeredAt`)。
- **未取值**:**无新取值** —— 三个入参全是**由调用方(夹具／资产解析方)给的名单**;本件**不含任何数值常量**,也不生成第二套名字(canonical 名单仍在资产／`术语表.md`)。

### 条目 2｜§9.7 **情感底色**分流(不是二选一)(**补** `core/diary/emotion-backdrop.ts`)

- **依据(原样句)**:`日记系统.md` **L555**「## 9.7 情感底色:不是二选一」/ **L557**「写完日记,她是**平静下来**、还是**更清晰 / 更强烈**?」/
  **L563**「| **高唤醒负面**(愤怒、恐惧) | **唤醒下降** → 平静 | 宣泄 |」/ **L564**「| **低唤醒负面 / 混合情绪** | 情绪更**清晰**(维度更明确) | 整理 |」/
  **L565**「| **正面情绪** | 略微**加强**(被记录下来更确凿) | 确认 |」。
- **未见记号**:设计片 `design-code-diary.md` 记「**未见**:设计件 L255 自认「**这是本模块与情绪系统之间唯一没接上的线**」」;`app/src/core` 内 `宣泄`／`整理`／`确认`(该义)0 命中。
- **改后**:`BackdropRule{tone,after,mechanism}`＋`WRITING_TONE_NAMES`(书写时情绪词表,取情绪十维既有名单)+`assertBackdropTable(rows)`(空表／词表外情绪名／缺列／同一条情绪列两遍 ⇒ **真抛**)+`backdropFor(tone, rows)`(表外 ⇒ **真抛**,不推定)。
- **未取值**:**无新取值** —— **几条分支、每条的机制名**全由 `rows`(调用方／资产表)给;「唤醒下降」一类**取值不在本件**。

### 条目 3｜补写上限之外那一支:**收成一篇「长眠日记」**(**补** `core/diary/long-sleep.ts`)

- **依据(原样句)**:`日记系统.md` **L102**「| 补写上限 | 单次最多 **7 天**;超过则合并为一篇「**长眠日记**」 |」(同件 **L415**／**L583** 同义表述)。
- **⚠️ 裁定影响(逐字对齐)**:同件 **L716–L736** 的「时间口径标注(2026-10-16 裁定)」把 **L415**／**L583** 标为「与『所有时间严格与现实同步』冲突,**不得作依据**」;
  **L102 不在该清单里** ⇒ 本件**只承 L102** 的形状,**不落那个数**(窗口由调用方给)。
- **未见记号**:设计片 `design-code-diary.md` 记「**未见**(检索词 `长眠\|longSleep\|longsleep`,范围 `app/src/**`,**0 命中**)」。
- **改后**:`consolidateGapBackfill(gapDates, windowDays)` ⇒ `{silentDates, consolidatedDates, longSleep}`:
  窗口未给／非正整数 ⇒ **真抛**;缺口日子乱序或重复 ⇒ **真抛**;超过窗口 ⇒ 逐日展开**只到窗口**、其余收进 `consolidatedDates`(**恰一篇**,`longSleep=true`)。
- **未取值**:**不写 `7`、不写任何默认窗口** —— 资产那个数由调用方显式声明;本件不含数值常量。

## 3 · 断言 ＋ 负控制(≥2,且**必须真报错**)

- 机检件 `app/selfcheck/check-miss-init3.mjs`:**正样本 9 条** ＋ **内联负控制 9 条**(每条断言对应动作**必须抛**;抛不出即 FAIL)。
  内联负控制:新开一套前缀／追不到出处／标识符重复／根集为空／**传字符串(会被逐字迭代⇒判据落空)**／发明情绪名／同一条情绪列两遍／窗口未给／缺口乱序。
- **外部否证(挖空判据 ⇒ 必须「静默通过」)4 条**:`--nc` 把三件源码文本里的判据分别改成 `… && false` 后**重跑同一探针**:
  `nc-根集`／`nc-登记出处`／`nc-情绪词表`／`nc-补写窗口` ⇒ **4/4 静默通过**(即四条判据都**承重**,不是恒绿仪器)。
- **踩坑如实记**:NC 探针首版用 `m.assertIdentifierConventions(...args)` 展开调用,报错信息出现「标识符「g」」——
  根因是**入参 `ids` 当时传的是字符串**,`for…of` 逐**字符**迭代,判据落在单字上;
  修法是**调用方一律传数组**,并在源码里加了 `if (!Array.isArray(ids)) throw`(即上面的「传字符串」负控制)。改正前的读数不采纳。

## 4 · 回归读数(命令 · 退出码 · 尾巴)

| 命令 | 退出码 | 尾巴 |
|---|---|---|
| `$n app/selfcheck/check-miss-init3.mjs` | **0** | `[check-miss-init3] failed=0(断言+负控制全过)`(9 正 + 9 内联负控全 PASS) |
| `$n app/selfcheck/check-miss-init3.mjs --nc` | **0** | `挖空后静默数=4(期望 4)`(如上 4 条) |
| `$n app/node_modules/typescript/lib/tsc.js -p app/tsconfig.json` | **0** | 无输出 |
| `$n app/selfcheck/check-all.mjs --filter miss-init3` | **0** | `{"total":89,"passed":1,"failed":0,"skipped":88}` ⇒ **未被跳过**(跳过≠通过) |
| `$n app/selfcheck/check-code-health.mjs` | 1 | ⑥ 写入口 `条数=5;期望=5`(PASS);① 行数越线在他人在写件(非本单) |
| `$n app/selfcheck/check-all.mjs` | 1 | `{"total":89,"passed":71,"failed":2,"skipped":16,"failures":[check-dist-sync.mjs, check-miss-emo3.mjs]}` |
| `$n app/selfcheck/check-dist-sync.mjs` | 1 | `源 .ts=211;dist .js=205`／缺失 6 件(本单 3 ＋ 并行单 3,见 §5-2) |

- **基线对照**:任务书基线 `87／71／0／16`;本单新增机检件 1 件(`total` 89 里另 1 件＝并行单 `check-miss-emo3.mjs` 骨架)。
  **`passed` 仍 71** —— 本单**只如实报读数**,对「本单新件是否算进闸门」由总闸统一算(上面 `--filter` 行＝它**在闸门内**)。
- 两件 FAIL 的**时序事实**(只报事实,不作因果断言):`check-miss-emo3.mjs` 自己写着骨架 `exit 2`(并行单产物);`check-dist-sync` 缺的 6 件里 3 件是**并行单新件**(`core/numeric/{appraisal-ranges,dominance-load,emotion-mapping}.ts`,mtime 同窗口),另 3 件是本单新件。
- 指纹(本单五件,末次改动后实读):

```
2807B 2531dab5863537da  app/src/core/init/naming-gate.ts
2738B a77db9b897206511  app/src/core/diary/emotion-backdrop.ts
2210B 3d5bde4ba5ac456a  app/src/core/diary/long-sleep.ts
 988B aeb92bb622efec18  app/src/core/diary/index.ts
6958B 4cf85cc7479de52a  app/selfcheck/check-miss-init3.mjs
```

## 5 · 未决项(只报,不自裁)

1. **两套命名并存是资产缺口,不是本单能裁的**:`design-code-init-list.md` §三-3 记「块内标识符(`exp_address_thr_*`／`percept_time_scale_*`／`aff_attach_*_rate`)可追 `术语表.md`;`app/data/parameters.json` 用团队自造名 ⇒ 逐位同名仅 17/29」。本件只落**判据面**,**不改任何名字、不动 `data/parameters.json`**;收口须所有者裁。
2. **`app/dist/**` 未由本单重建**(全批约束:由 `rebuild-gate3` 统一重建):当前 `dist` 缺 `core/init/naming-gate.{js,d.ts,js.map}`、`core/diary/{emotion-backdrop,long-sleep}.*`。本机检件**直接读 `.ts` 源**(`ts.transpileModule`),故不依赖 `dist`。
3. **§9.7 的写回动作未落**:L555–L565 只给**分流表**;「写回情绪」那一侧(设计件 L255 称"唯一没接上的线")属情绪侧,不在本单写域。
4. **长眠窗口那个数**:本件**不落常量**;`L415`／`L583` 已被 2026-10-16 裁定判为**不得作依据**,`L102` 未被该裁定列入 ⇒ 窗口只能由调用方／规格显式声明(与 `dayKeyAtWallCut` 同款处置)。
5. **未接线**:三条形态**未**接进 `/init/*` 或日记触发通路(那属 `adapters/**`／调度侧);本件也**未新增任何写入口**。
