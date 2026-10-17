# impl-miss-world9 —— 未见 211 · 世界（第九组）：三条「未见」落机检

> 单号：`miss-world9`｜写域：`app/src/core/world/**`、`app/selfcheck/check-miss-world9.mjs`、本件、`_tmp/miss-world9/**`｜**只改 world 侧**。
> 口径：只落**断言与负控制**，**不动任何数值**；被测件**一字未改**（本单**零源码改动**，见 §2）。
> 本件自陈：只报「改了什么／跑了什么／未决项」，**不下「无损失／无影响／等价」一类断言**（那属核验方）。
> 件内指纹（`sha256sum`，末次落盘）：
> - `app/selfcheck/check-miss-world9.mjs` ＝ `683e1909d1fffb395def304c7f3dde7c2910c5b8d39106ce81e69883eadfb8e0`
> - `_tmp/miss-world9/run-nc.mjs` ＝ `b6364b9a9588b7a78689568a21ba50aa32d8b556538eea346cdb911cb339d95d`
> - 本件**自身**的 sha256 **不内嵌**（自指必然变动）；复算命令见 §4。

---

## 0 · 未见性核对（动手前先检索，且**先质疑一轮**）

「未见」＝**盘上无既有落点**。先检索再选，被否掉的候选：

| 先被质疑的候选 | 检索 | 质疑结论 |
|---|---|---|
| 段时长式 `1 + floor(u*6) ∈ 1–6`（`世界系统.md` L411） | `grep -rl segmentDurationHours app/selfcheck/` | **已有落点**：`check-miss-world.mjs` W1a–W1e ⇒ **不选** |
| 段天气转移／矩阵 `#62` 未取值 ⇒ 真抛 | 同上 | **已有落点**：`check-miss-world.mjs` W2a–W2f ⇒ **不选** |
| 昼夜八段名／起始小时／边界探针（L522–L533） | `grep -rl daypartOf app/selfcheck/` | **已有落点**：`check-world-partial.mjs` P3a–P3e ⇒ **不选** |
| 子流派生 `createPrngForStep` 同 k 同结果 | 同上 | **已有落点**：`check-world-partial.mjs` P1a–P1d ⇒ **不选** |
| 一行锚点重建 `rebuildSegments`（L423／L424） | `grep -rl rebuildSegments app/selfcheck/` | **已有落点**：`check-miss-world2.mjs` A1–A4 ⇒ **不选** |
| 时间贯穿链／回滚判定 §2 三招 | `grep -rl detectRollback app/selfcheck/` | **已有落点**：`check-time-trace.mjs` NC3／NC4／NC5 ⇒ **不选** |

本单三条的未见性（**检索在动手前**）：

| 条 | 检索 | 动手前命中 |
|---|---|---|
| A 环境描述层「每种天气有一条**可读的**环境描述」（`世界系统.md` L477） | `grep -rl "ENV_DESCRIPTION_RULE\|assertWeatherDescriptions" app/selfcheck/` | **仅** `check-miss-world2.mjs`（B1–B4）；**规则句**（`ENV_DESCRIPTION_RULE`）**零命中** ⇒ 规则句与资产行对齐未被机检 |
| B 段时长式的**域名** `"dur"`（L411）／`"wx"`（L412）为常量＋区间端点对账 | `grep -rl "DUR_DOMAIN\|WX_STEP_DOMAIN" app/selfcheck/` | **零命中** ⇒ 两个域名字面量未被机检（W1 只测区间，测不到域名） |
| C `assertSegmentAnchor` 三字段守卫（`世界系统.md` L423；`世界预设库.md` L132） | `grep -rl assertSegmentAnchor app/selfcheck/` | **仅** `check-miss-world2.mjs`（只经 `rebuildSegments` 间接跑到 `k0`）；**`h₀` 非整数／`w₀` 非七名**两条失败通道**零命中** |

⇒ 三条都**不是**「已有落点换个说法」，而是**未被任何既有仪器读到的面**。

---

## 1 · 落了哪三条（断言＋负控制）

被测对象＝`app/dist/core/world/{env-description,segment,anchor,weather,world-seq}.js`（**与运行同源**的构建产物；`app/src/core/world/**` 由重建单统一重建 ⇒ **本单不自建 dist**，遵全批约束）。**直读源件**的另两单是第七／八组，本单走 dist 一面，与它们互补。

### A · 环境描述层：**每条天气一条可读描述** 一字不可少（L477）
- **A1** 规则句逐字对 L477（剥 Markdown 记号后**整句包含**）。
- **A2** 规则句**零数字**（资产只给措辞、不给数量文本）。
- **A3** 七条齐＋文本非空 ⇒ 不抛；取值即该条文本。
- **A4** 六条（缺一条）／八条（多一条）⇒ **各真抛**「每种天气必须有一条环境描述」。
- **A5** 换序 ⇒ 真抛「逐字同序」。
- **A6** 空串／纯空白 ⇒ **各真抛**「可读」。
- **A7** 未在册天气名 ⇒ 真抛「不在七名里」。

### B · 段时长式的**域名**是常量、区间是 L421 的「1–6 小时」
- **B1** `DUR_DOMAIN === 'dur'`（L411 逐字）、`WX_STEP_DOMAIN === 'wx'`（L412 逐字）、`wx.WX_DOMAIN === 'wx'`。
- **B2** 两域名互不相同（否则同一 `(种子,k)` 合成同一把钥匙）。
- **B3** `segmentDurationHours` 落 `[SEGMENT_HOURS_MIN, SEGMENT_HOURS_MAX]` 整小时，且**同 k 两次读数相等**（L415）。
- **B4** 区间端点逐字对 L421，两个域名字面量逐字对 L411／L412。

### C · 一行锚点三字段守卫（L423／L424；`世界预设库.md` L132）
- **C1** `k₀／h₀／w₀` 三字段逐字对 L423。
- **C2** `k₀` 只认常数 0（**不自定**）：0 不抛、1／−1 **各真抛**。
- **C3** `h₀` 须 ≥0 整数：0 不抛、1.5 真抛。
- **C4** `w₀` 只认七名：七名全不抛、未在册真抛。
- **C5** L424「最多几十次迭代」在位（该上限**未载** ⇒ 本件只钉措辞，不落常数）。

另含 **D 组**（同批 `world_seq` 面，5 条）：L241 规则句逐字、严格递增（并列／回退真抛）、空序列真抛、`cursor` 过滤语义、`cursor` 非整数／负数真抛、最大序号＝末条。

### 负控制（6 例，`_tmp/miss-world9/run-nc.mjs`）
把 `app/dist/core/world/` **整目录**拷进 `_tmp/miss-world9/sandbox-<N>/`，注入**一处**错，用 `MISS_WORLD9_DIST` 指向副本**重跑同一个机检**：

| 例 | 注入 | 期望退出码 | 实测 |
|---|---|---|---|
| NC-0 | 不注入（正控制） | 0 | 0，失败判据＝无 |
| NC-1 | 规则句丢「可读的」 | 1 | 1，失败判据＝A1 |
| NC-2 | 条数守卫 7→6 | 1 | 1，失败判据＝A3,A4,A5,A6,A7 |
| NC-3 | 域名 `dur`→`duration` | 1 | 1，失败判据＝B1,B4 |
| NC-4 | `k₀` 守卫放宽 | 1 | 1，失败判据＝C2 |
| NC-5 | `world_seq` 单调性判据被删 | 1 | 1，失败判据＝D2 |

**如实申报**：整目录拷贝是**为了让同目录内的相对 import（如 `weather.js → ./prng.js`）解析得到**；只拷目标件时副本里 `prng.js` 缺失 ⇒ 副本加载即报 `ERR_MODULE_NOT_FOUND`，那是**前置失败**而不是判据报红，不计入。

---

## 2 · 改了什么（「补」与「替换」不是同一件事）

**补**（新增 2 件，未替换任何既有文件）：
- `app/selfcheck/check-miss-world9.mjs`（181 行）—— 新仪器：23 条判据，**零写操作／零子进程**（⇒ 总闸不跳过它）。
- `_tmp/miss-world9/run-nc.mjs`（73 行）—— 负控制驱动器。

**一字未改**：`app/src/core/world/**` 下**任何源码件**（第九组是**机检单**，不是落源码单）；`app/dist/**` 未动（副本只写 `_tmp/**`）。
**未新增写入口**（本单不碰入口面）；**未放宽任何判据**（既有 8 条判据一字未动）。

---

## 3 · 未决项（如实申报）

1. **`app/selfcheck/check-all.mjs` 的 `--filter` 不识本轮新增件**：以 `--filter=world9` 调用会被它当成位置参数（实测报 `scandir '...--filter=world9'`）⇒ 核验时请**不带 filter**跑总闸。本单不改它（不在写域）。
2. **`check-dist-sync.mjs` 仍红**（`failed:1`）——属**重建单**口径（`app/src/core/world/**` 第八组新增件与 `app/dist` 的一一对应）；**本单不自建 dist**（全批约束），故**未修**。
3. 被测面是 `app/dist/**` ⇒ 源码若改而**未重建**，本机检读到的是**旧产物**（这正是第七组「直读源件」的互补理由）。
4. `区间分隔符`（U+2013）在**本单的机检里由码点构造**（`String.fromCharCode(0x2013)`），不写字面量 —— 因为写工具链上的字面量不保证与资产逐字同形；**如实申报**：这是一处**有意**的构造，判据本身仍是「逐字包含」。

---

## 4 · 跑了哪些命令与读数（复算）

| 命令 | 退出码 | 尾读数 |
|---|---|---|
| `node app/selfcheck/check-miss-world9.mjs` | 0 | `[check-miss-world9] total=23 failed=0` |
| `node _tmp/miss-world9/run-nc.mjs` | 0 | `[run-nc-world9] cases=6 bad=0` |
| `node app/selfcheck/check-all.mjs` | 0（总闸自身） | `total 120 passed 100 failed 1 skipped 19`；`world9 skipped? false`；`failures: check-dist-sync.mjs:1` |

指纹复算：
```
node -e "const{createHash}=require('crypto'),fs=require('fs');console.log(createHash('sha256').update(fs.readFileSync('app/selfcheck/check-miss-world9.mjs')).digest('hex'))"
node -e "const{createHash}=require('crypto'),fs=require('fs');console.log(createHash('sha256').update(fs.readFileSync('_tmp/miss-world9/run-nc.mjs')).digest('hex'))"
```
