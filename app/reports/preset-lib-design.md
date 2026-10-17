# 预设库结构设计：清单 · 字段 · 可加载数据形状

状态：设计（只设计不写码／不落数值／不新增写入口）｜写域：本件 ＋ `_tmp/preset-design/**`｜本件只报不改。锚注（2026-10-16）：2026-10-16 所有者重申：**建角色＝滑块＋散文框**；**预设＝类别基准＋滑块偏移**；‘只有两条轴’系**我方误记**，不得作依据。
读法：**预设 ＝ 一套「完整可用」的初始化包** —— 把入口① 的直选面、表 1 的初值位、入口② 的档案模板、入口③ 的记忆种子、说话方式、说明文字捆成一只；用户点一只即得一个可编译的初态。
**一名两义（先登记）**：《初始化清单》§3.2 的链「用户填种子 ──▶ 预设库 ──▶ 世界配置」里的「预设库」＝**世界预设库**（世界标签，见 `世界预设库.md` §五）；本单的「预设库」＝**人格预设包**。两义不同件，收口见 §四.1。
**值不落点值**：每只预设只给**位／档（低-中-高）＋依据**，区间与出处照引既有件（数值口径＝乙）。
**引用形（下游 UI 件照此）**：带行号的引用一律写成 `` `文件.md`:行号「引文」 ``（行号在反引号**外**、引文逐字）—— 库审计器 `app/selfcheck/check-citations.mjs` 只认这一形；写成 `` `文件.md:行号` `` 则**一条都验不到**（本件实测：改形前 9 条引用 0 条被登记）。根目录件（如《初始化清单》《世界预设库》）按**节号**引，不给行号。

## 一 · 预设清单（4 只可加载 ＋ 1 个扩容位）

| 预设 id | 名字 | 一句话人格（≤40 字） | 象限 anx／avo | 出生档 |
|---|---|---|---|---|
| `secure` | 安全型 | 她信你在，也敢靠你；情绪来得快也散得快。 | low／low | 待填 |
| `anxious` | 焦虑型 | 她总在确认你没走，一冷就想着是不是自己的错。 | high／low | 待填 |
| `avoidant` | 回避型 | 她习惯自己扛，靠太近就先撤半步。 | low／high | 待填 |
| `fearful` | 恐惧型 | 她既想被抱住又怕被抱住，两头都使劲。 | high／high | 待填 |

**不拆更多（3 条理由）**：① `app/reports/init-redesign.md`:26「唯一的判定处，且只有 4 个象限」——判定面只有 4 格，第 5 只预设没有可判定的归属；② 表达维／主动性维不落 29 项 —— `app/reports/init-redesign.md`:28「不是初始化产出」；切 16 格＝给框架常数造假自由度；③ 10 只命名原型是**作者侧词汇表**，`app/data/init-s3-prototypes.json:20`「不进查表、不参与距离」⇒ 只能进 §二⑥ 说明文字，不能各占一只数据预设。
**扩容位（登记不落数据）**：`(象限 4) × (表达维 2) × (主动性维 2) ＝ 16 格`，只作**说明文字分面**；一旦按格落 29 项初值，同象限内 4 格数据全同 ⇒ 先拍板（§四.7）。

## 二 · 每只预设的字段（逐字段：名称｜类型｜值域｜范例）

| # | 组 | 字段名 | 类型 | 值域 | 范例 |
|---|---|---|---|---|---|
| 1 | ① 强制固定输入 | `inputs.options[]` | array(8) | `optionId` ∈ {A1,A2,A3,A4,B1,B2,C1,C2}；`band` ∈ {low,mid,high,null} | `{optionId:'A2',paramIds:['aff_attach_anx'],band:'high'}` |
| 2 | ① | `inputs.world` | object | `env_nature` ∈ 4 枚举；`env_civ` ∈ 4 枚举；`mustConfirm`＝true | `{env_nature:'高纬',env_civ:'孤居',mustConfirm:true}` |
| 3 | ① | `inputs.seed` | object | `source` ∈ {user-entered,random}；`value`:string\|null | `{source:'user-entered',value:null}` |
| 4 | ① | `inputs.startAt` | object | `date`＝`YYYY-MM-DD`\|null；`time`＝`HH:mm`\|null | `{date:null,time:null}` |
| 5 | ② 初值 | `initialValues.emotion[]` | array(10) | `paramId` ∈ `emo_joy`…`emo_distance` 十维；`band`；`value`＝null | `{paramId:'emo_joy',band:'high',value:null}` |
| 6 | ② | `initialValues.affect[]` | array(6) | `paramId` ∈ `aff_intimacy`∥`aff_commitment`∥`aff_trust`∥`aff_longing`∥`aff_attach_anx`∥`aff_attach_avo` | `{paramId:'aff_attach_avo',band:'low',value:null}` |
| 7 | ② | `initialValues.expressBaseline[]` | array(6) | `id` ＝ `exp_baseline_1`…`6`；`name` ∈ 六名；`value`＝null；`kind`＝`derived` | `{id:'exp_baseline_4',name:'自我暴露',value:null,kind:'derived'}` |
| 8 | ② | `initialValues.selfConcept` | object | `internalName`＝`self_concept`；`maxEntries` **恒 8**；`seedTextShape`:string | `{internalName:'self_concept',maxEntries:8,seedTextShape:'陈述句，每条一句'}` |
| 9 | ③ 死档案模板 | `archiveTemplate.blocks[]` | array(10) | `blockId` ∈ 十区块（必需 4／可选 6）；`text`:string（散文）；**禁含参数 id 与数值** | `{blockId:'trait',required:true,text:'{{她是谁：一句话}}'}` |
| 10 | ④ 初始记忆种子 | `memorySeeds.count` | integer | ≥0，**缺省 0** | `0` |
| 11 | ④ | `memorySeeds.items[]` | array(count) | `memoryClass` ∈ {autobiographical,about-user}；`activationRef`＝`constants.initialActivation`；`emotionFingerprint`＝null | `{memoryClass:'about-user',textShape:'她记得你的一件小事',activationRef:'constants.initialActivation',emotionFingerprint:null}` |
| 12 | ⑤ 说话方式／称呼 | `voice.styleNotes` | string[] | 散文，**非数** | `['话短，少用感叹号']` |
| 13 | ⑤ | `voice.addressTerms[]` | array | `term`:string；`when`:string | `[{term:'你',when:'默认'}]` |
| 14 | ⑤ | `voice.addressBands` | object | 键**只有** `exp_address_thr_anx`／`exp_address_thr_avo`／`exp_address_thr_emo`；值＝band | `{exp_address_thr_anx:'high',exp_address_thr_avo:'high',exp_address_thr_emo:'mid'}` |
| 15 | ⑥ 说明文字 | `doc.oneLine`·`doc.explain`·`doc.notFor`·`doc.sources[]` | string·string·string·string[] | 给人看；`sources` 逐条给 `文件:行` | `{oneLine:'…',explain:'…',notFor:'不适合开局即冲突的戏',sources:['app/reports/init-redesign.md:26']}` |

**三条硬不变量（真报错，不许静默兜底）**：Ⅰ `selfConcept.maxEntries ≡ constants.selfConceptMaxEntries ≡ 8`（逐只改即抛）；Ⅱ 全库**不许出现点值**：任何 `value` 字段非 null ⇒ 抛（`app/reports/init-redesign.md`:17「乙路只给区间、不给无依据的点值」）；Ⅲ `archiveTemplate` 正文出现 29 项参数 id 或数字 ⇒ 抛（`app/reports/init-redesign.md`:18「29 项取值一律不许出现」）。

## 三 · 可加载的数据形状（JSON 字段名与结构，不写产品代码）

```json
{
  "_meta": { "schema": "preset-lib/1", "quadrants": 4, "valueForm": "band-only" },
  "constants": { "selfConceptMaxEntries": 8, "initialActivation": null,
                 "emotionFingerprintAtInit": null, "activationStatus": "数值待标定" },
  "presets": [{
    "id": "secure", "nameZh": "安全型",
    "oneLine": "她信你在，也敢靠你；情绪来得快也散得快。",
    "quadrant": { "anxBand": "low", "avoBand": "low" },
    "inputs": { "options": [ { "optionId": "A1", "paramIds": ["aff_attach_avo"], "band": "low" } ],
                "world": { "env_nature": null, "env_civ": null, "mustConfirm": true },
                "seed": { "source": "user-entered", "value": null },
                "startAt": { "date": null, "time": null } },
    "initialValues": { "emotion": [ { "paramId": "emo_joy", "band": "high", "value": null } ],
                       "affect": [], "expressBaseline": [],
                       "selfConcept": { "internalName": "self_concept", "maxEntries": 8, "seedTextShape": "陈述句" } },
    "archiveTemplate": { "blocks": [ { "blockId": "trait", "required": true, "text": "…" } ] },
    "memorySeeds": { "count": 0, "items": [] },
    "voice": { "styleNotes": [], "addressTerms": [], "addressBands": {} },
    "doc": { "oneLine": "…", "explain": "…", "notFor": "…", "sources": [] }
  }],
  "flavorNames": [ { "id": "…", "nameZh": "…", "quadrant": "secure", "role": "作者侧词汇表" } ]
}
```

**形状校验（照本件即可机检）**：① `presets` 恰 4 只、`id` 四值不重、`quadrant` 与 id 一一对应（对齐 `app/data/init-s3-prototypes.json:16`–`19`）；② `inputs.options` 恰 8 条且 `optionId` 覆盖 A1–C2（`team/spec-init-options.md`:41「她敢不敢依赖你」…C2）；③ `archiveTemplate.blocks` 恰 10 条、必需 4 条 `required:true`。

## 四 · 需所有者拍板（7 条）

| # | 一句话 | 两选一／给值范围 | 不裁会阻塞什么 |
|---|---|---|---|
| 1 | 「预设库」一名两义：世界标签库（《初始化清单》§3.2 链）↔ 人格预设包（本单） | 甲：本单为准，世界标签库另设名（建议「世界标签库」）；乙：一只包＝世界＋人格合体 | 库文件名与 UI 组交接对象；两组同时施工会撞名 |
| 2 | 预设给 8 条固选项的**档**，与「强制必选、无默认值」的关系（`app/reports/init-db-A-input.md`:26「强制必选、无默认值」） | 甲：预设＝**推荐档**，用户仍须逐条确认；乙：预设＝**直落档**，点预设即跳过问卷 | 入口① 的界面步数（4 步是否保留）与预设"可用"的含义 |
| 3 | 世界两维 `env_nature`／`env_civ` 与种子，预设能否给值 | 甲：只给推荐＋`mustConfirm:true`；乙：预设直接落值 | 预设能否"一键可跑"；不定则 §二#2 恒 null |
| 4 | 表达六维基线（`exp_baseline_1`…`6`）：预设只给 `kind:'derived'` 标记、不直给数 | 甲：同意（`app/reports/init-redesign.md`:60「表达六维基线不在其中」）；乙：允许预设直给 | 若直给＝手调派生量，与既有"派生量不入可选面"口径相冲 |
| 5 | 初始记忆种子缺省 0 ↔ 所有者「每种预设对应的数据都写好」（`app/reports/init-redesign.md`:54 记「所有初始条目同一个值」） | 甲：缺省 0，预设只给**形状**；乙：每只预设定 N 条默认记忆（N 给值） | 表 3 建库行数；不定则"完整可用"缺一块 |
| 6 | 字段名收口：29 项序号↔编号错位＋两套命名前缀（`app/reports/init-redesign.md`:30 记 `addr_threshold_anx/avo`，块内记 `exp_address_thr_*`） | 甲：一律用《初始化清单》§5.5.2 块那套；乙：用 `param-ranges.ts` 那套 | §二#5–#7、#14 的字段名；两套并存会写坏 id |
| 7 | 扩容位 16 格是否本批就留字段（表达维／主动性维不落 29 项） | 甲：本批只落 4 只，16 格只进说明文字；乙：本批落 16 只 | §一 预设只数与 `presets[]` 长度（4 或 16） |

本件不写自指指纹；正文指纹与复算件见 `_tmp/preset-design/readings.txt`。
