# 研定 · 世界与天气：应该怎么改（位点／形状／枚举对齐／守卫／判据）
> 档案官口径：**只给结论与出处，不搬正文**；引资产给「文件＋行号＋原样句」（≤1 句）。行数口径 `ctx-probe`。证据等级：**查到／未载／未转述**。**解释权在所有者**；本件无代码，只定「应该怎么做」。硬边界：**不得新增写入口**（仍恰 5 条）；不得整份读 >32K 件；**只改本件 §1–§4 列到的位点**。

## 1. 七种天气与静态概率

**资产（查到）**：`世界系统.md` L451「## 5.2 七种天气」；表列头 L452，七行 L454–460＝晴 35%／多云 25%／雨 15%／雾 10%／雪 5%／风暴 5%／阴 5%；第三列是角色实例，L462「**以下属于某个具体角色的实例,不是理论的一部分。**」；理论只要 L476「**理论只要求一件事:每种天气有一条可读的环境描述。**」。
**登记处（查到）**：`参数清单.md` L355「天气概率分布 晴 35% / 多云 25% / 雨 15% / 雾 10% / 雪 5% / 风暴 5% / 阴 5%」（#66·✅）。⇒ 本批只落**名字＋数值**；**环境描述不进本批**（属 L476，另裁）。
**位点／形状**：`app/src/core/world/weather.ts`（该文件已由 `core/world/index.ts:14–15` re-export；**不新增文件、不加写入口**）。形状＝**常量表＋字面量联合类型**（不是新 enum、不是 JSON）：
1. `WEATHER_NAMES`：`readonly ['晴','多云','雨','雾','雪','风暴','阴']` —— **顺序照 L454–460 逐行**。
2. `WEATHER_STATIC_PERCENT`：`Readonly<Record<WeatherName, number>>` ＝ 35/25/15/10/5/5/5。
3. `type WeatherName`：由 `WEATHER_NAMES` 推导的字面量联合（防 `string` 宽化）。
4. `WEATHER_SET_SIZE = 7`、`WEATHER_PERCENT_SUM = 100`：不变量常数（供 §3 守卫与 §4 判据引）。
5. `weatherStaticWeights(): readonly WeatherWeight[]`：把 2 映成现有 `WeatherWeight`（`name` 用**逐字中文名**）。

**与 `selectWeather` 对齐** —— 裁决：**签名一字不改**，`selectWeather(uniform: number, weights: readonly WeatherWeight[]): string`（**先 uniform、后 weights**；返回类别名）。依据（查到）：`core/world/world.ts:57–58` 两次调用皆 `(rng.nextFloat(), 调用方权重)`，`cli/world.ts:83–94` 的 `readWeights` 亦 `{name, weight}` ⇒ 改签名波及两处调用点，超批范围。故**新表只做「权重来源」，集合守卫放 §3，不动签名**。
**「行和／归一」必须保留**：`WEATHER_STATIC_PERCENT` 之和恒 ＝ 100 ＝ `total`，`selectWeather` 现有行为（`weather.ts:23–27` 累计 → `uniform * total` 比较）在 percent 直传下**与归一化等价**；`世界标签库.md` L12「`climate` 是七维权重(**未归一化,使用时按行归一**)」（查到）＝ 同一不变量在预设侧的写法。

**JSON 参数表** —— 裁决：**本批不动 `app/data/parameters.json`**（计数／枚举桶／hash 连锁，属另一批）。**若所有者要动**，键名与格式（**未载 ⇒ 未转述**，以下为建议、待裁）：`{"index":32,"group":"世界","id":"wx_…","name":"天气概率分布","kind":"enum","range":null,"rangeStatus":"documented","hasNumberedCell":false,"values":["晴:35","多云:25","雨:15","雾:10","雪:5","风暴:5","阴:5"],"source":"世界系统 L454–460 / 参数清单 L330"}`；且**必须同步** `selfcheck/check-param-ranges.mjs` 的枚举桶对账（该件 L3–4 记「`enum=2`…**三桶合计 31 ＝ 参数表项数**」）⇒ **加项就要加判据**，不许只改数。

## 2. 两维标签枚举（`nature_id`／`dwell_id`）

**资产（查到，逐行号）**：`世界标签库.md` L20 `nat_coast`／L50 `nat_inland`／L79 `nat_boreal`／L107 `nat_alpine`；L155 `dwell_city`／L191 `dwell_town`／L215 `dwell_solitary`／L240 `dwell_manor`。字段形态（查到）：`世界预设库.md` L57「`nature_id` / `name` | 标识符 + 给用户看的名字」、L83「`dwell_id` / `name` | 标识符 + 名字」。

**逐字对齐表**（位点＝`app/src/core/compile/world.ts` 现 L24／L27 两常量）：

| 维·成员 | 资产 id（行号） | 现有名（现址） | 应改名 | 新增名 |
|---|---|---|---|---|
| 海洋性 | `nat_coast`（L20） | `WORLD_NATURE_TYPES[0]='海洋性'`（L24） | **不改**（L57 要求 `name` 给人看） | `WORLD_NATURE_IDS` |
| 内陆平原 | `nat_inland`（L50） | `'内陆平原'`（L24） | **不改** | 同上 |
| 高纬 | `nat_boreal`（L79） | `'高纬'`（L24） | **不改** | 同上 |
| 山地 | `nat_alpine`（L107） | `'山地'`（L24） | **不改** | 同上 |
| 城市 | `dwell_city`（L155） | `WORLD_CIV_TYPES[0]='城市'`（L27） | **不改** | `WORLD_CIV_IDS` |
| 乡镇 | `dwell_town`（L191） | `'乡镇'`（L27） | **不改** | 同上 |
| 孤居 | `dwell_solitary`（L215） | `'孤居'`（L27） | **不改** | 同上 |
| 府邸 | `dwell_manor`（L240） | `'府邸'`（L27） | **不改** | 同上 |

**形状**：新增 `WORLD_NATURE_IDS`／`WORLD_CIV_IDS`（`readonly string[]`，**顺序与现常量一一对应**＝表内行序）＋ 对照函数（如 `worldIdOf(dimension, index)`）；**`name`≡中文、`id`≡slug 两字段并存，互不替换**。依据：`compile/world.ts` L13「**类型名逐字照抄,不自拟、不改名**（R-012／OBS-011）」⇒ 改 8 个中文名即违此条；资产给的是 `nature_id`（L20），**参数 id `env_nature`／`env_civ` 是另一回事**（`compile/world.ts` L29–33 已自陈「**团队构造 · 文档未载**」），**不得混写**。

## 3. 守卫：「集合不许增删」怎么落成可机检断言

**资产（查到）**：`世界标签库.md` L13「**集合不许增删** —— 七种天气是世界系统 §5.2 的常数,**预设只改权重**。」**现状（查到）**：`weather.ts:19–23` 只断言「非空」（L20–22）＋「合计为正」（L24–26），**对类别集合不设防**。

**断言文本草案**（落在 `weather.ts` 内、`selectWeather` 内调用；纯函数无 IO）：
```ts
function assertWeatherVocabulary(weights: readonly WeatherWeight[]): void {
  if (weights.length !== WEATHER_SET_SIZE) throw new Error(`天气类别集合不许增删:应为 ${WEATHER_SET_SIZE} 种,收到 ${weights.length}`);
  const seen = weights.map((w) => w.name).join('|'), canon = WEATHER_NAMES.join('|');
  if (seen !== canon) throw new Error(`天气类别集合不许增删(名字或顺序):应逐字为 ${canon},收到 ${seen}`);
  const sum = weights.reduce((a, w) => a + w.weight, 0);
  if (!(sum > 0)) throw new Error(`天气权重合计必须为正,收到 ${sum}`);
}
```
要点：**① 条数＝7；② 名字逐字且顺序一致**（用 `join('|')` 比对，防「集合相等」掩盖顺序）；③ **空表仍先抛**（保 R9 语义）。「预设只改权重」⇒ **冻结名字集合与顺序、放行 `weight` 数值**（预设 `climate` 照 `世界标签库.md` L26–28 等给权重）。⚠️ **必须挂进调用链**（`selectWeather` 或 `world.ts:57` 调用前）；只定义不挂＝空壳 ⇒ 见 P4／NC-3。

## 4. 验收判据草案（可机检；**不得**「exit 0 就过」）

> 形如 **文件 → 断言 → 期望**。判据**动手前冻结**；**另写仪器**（新脚本，不复用被测者自检）；负控制**必须真报错**——`team/eng-standards.md` L54「**负控制不报错 ⇒ 该检查判无效**」。仪器建议位点：`app/selfcheck/check-world-weather.mjs`（新增·只读测量）＋负控制沙盒副本放 `_tmp/spec-world/`。
| # | 文件 | 断言 | 期望 |
|---|---|---|---|
| **P1** | `app/src/core/world/weather.ts` | `WEATHER_NAMES` 按序 `=== ['晴','多云','雨','雾','雪','风暴','阴']`（逐字逐位） | **7 项全等**；多／少／换序／繁简改写 ⇒ FAIL |
| **P2** | 同上 | `WEATHER_STATIC_PERCENT` 逐键 `=== {晴:35,多云:25,雨:15,雾:10,雪:5,风暴:5,阴:5}` | **7 个数值逐一全等**（非「和为 100 即过」） |
| **P3** | 同上 | `ΣWEATHER_STATIC_PERCENT === 100 === WEATHER_PERCENT_SUM`，且 `weatherStaticWeights()` 的 `name` 序＝P1 序 | 全等；`Σ≠100` ⇒ FAIL |
| **P4** | `weather.ts` ＋ `app/src/core/world/world.ts` | 守卫**真在生效**：以「6 名」「8 名」「7 名乱序」「`'晴 '`（尾空格）」调 `selectWeather` | **四种都抛错**且文本含「不许增删」；任一静默返回 ⇒ FAIL（空壳检测） |
| **P5** | `app/src/core/compile/world.ts` | `WORLD_NATURE_IDS===[nat_coast,nat_inland,nat_boreal,nat_alpine]`、`WORLD_CIV_IDS===[dwell_city,dwell_town,dwell_solitary,dwell_manor]`；且 `WORLD_NATURE_TYPES`／`WORLD_CIV_TYPES` **8 个中文名一字未改** | 3 数组逐一全等；改中文名 ⇒ FAIL |
| **P6** | 同上 | id↔name 一一对应、无重复（4＋4），且 `env_nature`／`env_civ` 未与 slug 混写 | `Set` 大小＝数组长度 |
| **P7** | `世界系统.md`＋`世界标签库.md` | 口径对账：P1 的 7 名＝`世界系统.md` L454–460 首列；P5 的 8 slug＝`世界标签库.md` L20/L50/L79/L107/L155/L191/L215/L240（**仪器直接读资产行**） | 0 差异 |
| **P8** | `app/data/parameters.json` | 本批未动计数与枚举桶：`parameters` 长度 ＝ 31、`env_nature`／`env_civ` 仍在、**无天气键** | 全等；若另批加项 ⇒ 与 `check-param-ranges.mjs` 一并重写（**不许只改数**） |
| **NC-1** | `_tmp/spec-world/` 沙盒副本 | 删一名（去「阴」）⇒ 跑 P1／P4 | **必须 FAIL**；不报错 ⇒ 判据无效 |
| **NC-2** | 同上 | 「雾」10 → 12（Σ=102）⇒ 跑 P2／P3 | **必须 FAIL** |
| **NC-3** | 同上 | 抽掉 `assertWeatherVocabulary` 的调用（只留定义）⇒ 跑 P4 | **必须 FAIL**（专抓空壳） |
| **NC-4** | 同上 | `WORLD_NATURE_IDS[2]` → `nat_borealX` ⇒ 跑 P5／P7 | **必须 FAIL** |

## 5. 禁止事项（执行者不许做）

1. **空壳／桩**：不得只定义 `assertWeatherVocabulary` 而不挂进调用链；不得 `return true`／空 `if`。**放宽断言**：不得把「7 项逐字全等」降为「长度 ≥1」「和为 100」「包含 7 名（无序）」；不得把 P4 的「四种都抛」降为一种。
2. **改判据**：不得改 `app/selfcheck/` 既有检查期望值来变绿（`check-param-ranges.mjs` L3–4 的 31／26／3／2 口径**冻结**）。**改资产**：不得改 `世界系统.md`／`世界标签库.md`／`参数清单.md` 任一行；要改口径**先找所有者裁**。
3. **超范围**：不得改 `selectWeather` 签名、不得新增写入口（**仍恰 5 条**）、不得动 `parameters.json`（除所有者另批）。**改名充数**：不得把 8 个中文名改成 slug 来「对齐」（`compile/world.ts` L13 禁）。
4. **自证**：仪器不得靠被测文件自己的字面量自证（须如 P7 直读资产行；参 `check-init-world.mjs` 的「排除本文件自身」做法）。

**结论行**：① 报告＝`app/reports/spec-fix-world.md`（指纹见交付回话）；② 要改＝`app/src/core/world/weather.ts`（名字表／概率表／守卫＝3 处）＋`app/src/core/compile/world.ts`（两维 id 常量／对照函数＝2 处）＝**2 文件 5 处**，另加只读仪器 `app/selfcheck/check-world-weather.mjs`（1 新增）；③ 判据＝**P1–P8 共 8 条 ＋ 负控制 4 条（NC-1～NC-4 必须真报错）**。
