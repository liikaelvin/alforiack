# verify-partial-6b —— 复核 C 类第 6 条（`partial-6`）修复，独立核验

判据原文（动手前冻结，逐字）：**逐缺陷验真修／断言仍真报错／锚回主表仍成立；三态**
仪器（自写，不 import 被验方 `check-partial-6.mjs`／`_tmp/partial-6-fix/probe.mjs`）：`_tmp/verify-partial-6b/verify.mjs`，**49 行**，sha16 `9f99d2252581841e`，单进程只读零 spawn；**19/19 通过，exit 0**（命令：`"$N" _tmp/verify-partial-6b/verify.mjs`）。
判定对象＝`app/dist/core/world/update-order.js`（被验方自检的同一被测件），资产行文本另行独立读取 `世界系统.md`。

读数指纹（本次核验时刻自算，sha256 前 16 hex／行数＝换行计数）：
`src/core/world/update-order.ts` `159b35a555879532`／60｜dist 同名件 `a9bf6d3488b66428`／62｜`index.ts` `eec730c3ce425044`／358（前 334 行 sha16 `dcb0112928ce084e`）｜`selfcheck/check-partial-6.mjs` `24345b6c1cc4bb13`／131｜`_tmp/partial-6-fix/probe.mjs` `4af582be224ccd9d`／58｜`src/adapters/ui-api.ts` `a6e4c0cedd793729`／359｜`世界系统.md` `9a386f2f5b585f68`／948｜主表 `design-code-pending-master.md` `119d1e8a027bd169`／136｜`reports/partial-6-fix.md` `737756e1b70d6647`／62。

## 一、逐缺陷验真修 —— 通过

- **D1（引文非连续逐字）真修**：C1a 五步 quote 全是各自 source 某行的**连续子串**（0 miss）；C1c Step 3 写回单列为 `cache_world_cursor@L652`、quote **不含「；」**；C1b 负控＝把 quote 换回旧拼接型（照 `verify-partial-6.md` D1 原文形）⇒ 我的判据必红且点 `Step 3 quote 非逐字连续@L651/L652`。
- **D2（Step 3 读面代填）真修**：C2b Step 3 `reads=[]`；C2a 全表读／写面每项「名字在该行逐字＋行号在本步 source」（0 miss）；C2c 负控＝照 D2 原文填 `世界状态@L651／角色状态@L652` ⇒ 红且**逐项点名**（2 项）；C2d 断言层真报错：行号越界 ⇒ 抛「不许代填」，空名 ⇒ 抛「不代填」（两条报错文本不同）。
- **D3（空白名单被判错）真修**：C3a `noticedEvents(EV,[])` ⇒ `[]` 且不抛；同一判据喂**旧语义**（`[]` 即抛）必假 ⇒ 证明该判据不是恒真；C3b 未给白名单 ⇒ 真抛且点「不代填」；C3c 反空跑：给 `['a','c']` 仍过滤出 `a,c`。

## 二、断言仍真报错（旧判据不退化）—— 通过

自写 8 条负控全部真抛且各点自己节点（换位⇒「必须是 Step 3」／Step 2 多读⇒「只有两项」／缺「时间感知」⇒点 L651／不写回⇒「并写回」／带 token⇒「零 token」／砍四步⇒「恰 5 步」／缺行号⇒「trace 断开」／行号越界⇒「不许代填」）；正控：真表 `assertUpdateOrder()` 不抛、违例 0；反空跑：合法克隆违例 0。（C4a／C4b）

## 三、锚回主表仍成立 —— 通过

C5a 主表 **L77** 行内逐字含 `L631~L653︱P｜§8 更新顺序五步` 且落点栏 `/`；C5b 资产 L631／L634／L645／L648／L651／L652／L653／L654 **八行逐字**命中（含 L654「Step 5 模型推演（读断面）」）；C5c 五步首行号 `645/648/651/653/654` 递增、各步 `source ⊆ L631–L654`，且扩行后引文／出处判据仍全绿；C5d 主表止于 L653 而 Step 5 在 L654 ⇒ **既有偏差仍属实**，被验方只登记未改主表，与本批纪律相符。

## 四、附核（不属三判据，只报读数）

- 写入口仍 **5 条 POST**，`ui-api.ts` sha16 `a6e4c0cedd793729` 与别单基线同值 ⇒ 未碰；新件无 `node:fs`／子进程／写盘／`import` 记号。
- 构建真实性（只读法）：`tsc -p app/tsconfig.build.json --noEmit` ⇒ **exit 0**（1.9 s）；另重编到 `_tmp/verify-partial-6b/dist` 与 `app/dist` 对比 ⇒ **仅差 `//# sourceMappingURL` 一行**（`cmp` 退出 1 即此一行；62 行两件），其余逐字节同值 ⇒ dist 确由当前 src 产出。**未跑会重写 `app/dist` 的那条原命令**（超本单写域）。
- 被验方读数复跑（是"对照读数"，不作我的判据）：`check-partial-6.mjs` exit 0、`33/33 通过`；`probe.mjs` exit 0、`11/11 通过`。
- `index.ts` 行数：被验方记 347，现件 358 ⇒ 差 11 行＝并行单 C7 追加 L348–358；C6 追加块恰 L335–347（13 行）＝334＋13＝347，前 334 行逐字未改（`dcb0112928ce084e`）⇒ **读数可解释，非本单缺陷**。

## 五、残余／未核（如实记，不计缺陷）

1. 模块层 `updateOrderViolations` 对「拼接引文＋写回单列 L652」的违例数＝**0**（实测）：连续逐字只能由持有资产文本的自检件判，模块层不判——判据分层，被验方未声称模块能判。
2. 主表区间 `L631~L653` 漏 L654：仍只登记、未改主表。
3. **总闸 172 项未跑**（全量会重写他人产物、超本单写域）⇒ 本单只核本条。

**三态：通过**。原报 3 处缺陷（D1／D2／D3）均真修，未发现新缺陷（缺陷 **0 处**）；残余 3 条如上，不构成落回债的理由。
