# 剩余工作总表（remaining-work）· 2026-10-15

**这份是什么**：把"这个项目还剩哪些活"一次盘清，供 Lead 排一个连续批次（不再逐件派单）。
**性质**：团队侧**盘点件**（不是规格、不是裁定）。**本件为新建**；**本次未修改任何已有文件**（见末节声明）。

## 0 · 口径（三条，先读）

1. **每条都给「文件名＋行号」出处**；本文不整份抄正文。
2. **「文档载」与「推断」分开**：凡团队自己推的，单元格内一律冠「**推断：**」。
3. **凡带 `【窗口读数】` 的读数**＝本次只读实测；**实测期间工作区有活跃写者**（`app/src/adapters/ui-api.ts` mtime 18:42、`app/src/cli/ui-shell.ts` 18:42、`app/selfcheck/check-init-world.mjs` 18:44）⇒ 按 `team/tools/README.md` **规约第 25 条**记作**窗口观察，不得当回归判词**。

**取数时点**：2026-10-14T18:44+08:00（本机 `date` 实测；文档内事件日期沿用 2026-10-15 记法）。
**类型只有四种**：`代码`／`数值`／`设计`／`文档`。**环境类不单列**——只有四值，`C-2` 那类产品级环境约束**归入 `设计`**（依据：`team/design-gaps.md` L49 把 C 类定义为"产品级、卡在环境"）。

---

## 0.1 · 本次核实"确实已经闭了"的 5 件（**不要再排**）

| 原排队项 | 出处 | 本次实测（取数 2026-10-14T18:44） |
|---|---|---|
| `task-173` 拆 `mobilePageHtml` | `team/HANDOVER.md` L156 | **已闭**：`mobilePageHtml` 现居 `app/src/adapters/ui-api-mobile.ts` L149；`【窗口读数】` 全 `app/src` 单函数 >80 行名单里**已无它** |
| `task-177` 世界两维持久化 | `team/HANDOVER.md` L157 | **已闭**：新增 `app/src/adapters/world-persist.ts`／`world-store.ts`（文件头自述 `task-177`）；`GET /init/world` 改为"内存优先、落盘读回"（`app/src/adapters/ui-api.ts` L31–L35） |
| 第三件过时仪器 `check-mobile-package-prep.mjs` ②⑦ 基线 | `team/HANDOVER.md` L158 | **已修**：文件头新增 R-031 登记（②9→10、⑦新增集恰 2 条），mtime 18:41；**本次只读实跑＝6/6 PASS、`EXIT=0`** |
| 手机客户端缺 `/self/diary`、`/init/irreversible-notice` 两条只读方法 | `team/impl-readiness-init.md` L84 | **已闭**（`task-151`）：`app/src/clients/mobile/client.ts` L35 `MOBILE_CLIENT_READS` ＝ **11 条** |
| 资产侧标注两条（`文档索引.md` L277／`收束报告.md` L152） | `team/design-gaps.md` L178 | **已落**（`T-338`／`B-383`，所有者 2026-10-15 微信"同意"） |

---

## A · 现在就能干（无依赖）＝ **7 条**

**排序理由（一行）**：按"修完之后，产品从'能演示'变成'能长期用'"的贡献降序 —— 先修机器门（不然收口必红），再补数值与口径，最后回标文档。

| 编号 | 这件是什么（一句人话） | 类型 | 阻塞/触发条件 | 完成判据（可机检的一句话） |
|---|---|---|---|---|
| **A1** | **工程结构两处越线**：`adapters/ui-api.ts` **420 行**、`cli/ui-shell.ts` **418 行**均越 400（**都不在例外表**）；函数 `buildUiRoutes` **92 行**、`buildWriteRoutes` **107 行**越 80 且**不在债表**（＝②「新超线」）。`【窗口读数】`（出处：`team/eng-standards.md` L75＋§1.1 债表；`app/data/code-health.json` 上一次留档＝`债额=5`、`新超线=[buildUiRoutes,buildWriteRoutes]`） | 代码 | **无**（写者停手即可动） | `node app/selfcheck/check-code-health.mjs --json <临时路径>` **退出码 0**，原样行含 `越线=[]`、`新超线=[]`、`债额<=3` |
| **A2** | **按「乙」办的三组定值前置**：三个框架常数（`β_emo`／`β_aff`／`k`）、情绪十维衰减速率、记忆遗忘与成长参数 —— 所有者已裁「给区间＋标依据、**不填死点值**」（出处：`team/closure-pending-rulings.md` **L39–L41**；`team/design-gaps.md` L23–26；`team/pending-numbers.md` L63–64） | 数值 | **无**（裁已下，Lead 可自行办） | `node app/selfcheck/check-param-ranges.mjs` **退出码 0**，且 `param-ranges.ts` 条目数＝`PARAM_RANGE_TOTAL`（硬编码同步后） |
| **A3** | **世界门"专用拒绝码"口径二选一**（Lead 可自决）：**(a) 把 `world-required-{nature,civ,both}` 透出**，或 **(b) 明文写"HTTP 层用通用码＋reason"并配机检**（出处：`team/HANDOVER.md` **L159**；`team/theory-ledger.md` **L5654**） | 设计 | **无**（Lead 一句话可裁） | 选定后，`node app/selfcheck/check-init-world.mjs` 里**有一条断言对 HTTP 响应体核所选口径**（现状：该文件 **L333** 明写"错误信封里不带细分码，本判据按非 200＋必选字样核"） |
| **A4** | **文档回标 5 处"已闭但文档仍挂着"**：① `team/spec-plugin-permissions.md` **L107–L112**（L1"档位表未落代码"／L2"拒绝可见落点未定"仍写挂起 —— 实际已由 `task-133` 落代码＋`task-135` 独立复核 **6/0/0**，见 `team/impl-readiness-init.md` L70）；② `team/impl-readiness-init.md` **L84**（"手机端打包"行仍留"仍未做"，实际已闭）；③ `team/HANDOVER.md` **L156–L158**（三件排队项均已闭）；④ `team/closure-sweep.md` **L28／L56** ＋ `team/dsh/asset-digest-20261015.md` **L109／L121** 的 `C-2`"等所有者"（`team/closure-pending-rulings.md` **L36** 已记"所有者已裁：接受：装不上就装不上 ⇒ **已关闭**"）；⑤ `team/status.md` **L180**（"仍开着的口"仍含三洞＋世界组描述写法，均已闭） | 文档 | **无**（纯登记） | 五处各出现一行"已闭／已落地＋落地物指纹"，且 `node team/tools/ledger-index.mjs --check` **幂等** |
| **A5** | **收口必跑一次"总闸盲区"清单并留痕**（总闸按规则跳过的检查，收口时补跑）（出处：`team/eng-standards.md` **L71–L84** §4.1） | 代码 | **无**（须"没有写者在改树"的窗口，规约第 25 条） | 按 §4.1 名单逐件实跑，**每件给「命令＋退出码＋原样汇总行＋指纹」**，且 `check-all` 报 `failed=0`。**推断（本次只读静态枚举）**：`app/selfcheck` 共 **38** 件，其中含 `child_process`／`spawn` 或写操作的共 **12 件**＝`check-all`／`check-apk-build`／`check-init-world`／`check-stage1-loop`／`check-time-contract`／`check-turn-model`／`check-code-health`／`check-stage3b`／`check-stage4`／`convert-standard-sample`／`extract-real-model-record`／`import-graph`（上一版总闸留档 `skipped=7`） |
| **A6** | **数值缺口"余 19 条"＋上游 ⚠️60 项的逐条归口**（现状：本表列 30 条、余 19 条只在"余量"节给了集合名与抽样编号，未逐条点名）（出处：`team/pending-numbers.md` **L94–L99**、三集合表 L18–L22） | 数值 | **无**（同读者同口径补抽一轮） | 该节点名 **≥19 个 `#NN`**，且三集合口径句与 L18–L22 一致、`49`／`60`／`45` 不互换 |
| **A7** | **把本件挂进索引**（`team/INDEX.md` §1 加一行，§2 机器段走生成器）（出处：`team/HANDOVER.md` L116"索引与台账一致"） | 文档 | **无** | `node team/tools/ledger-index.mjs --check` **幂等**，且 §1 含 `dsh/remaining-work-20261015.md` 一行 |

---

## B · 等触发或等定值 ＝ **14 条**

**排序理由（一行）**：按"解掉它，产品从'界面能走'变成'她真的活着'"的贡献降序 —— 先世界与数值（决定她像不像、世界动不动），再设计缺口，最后是文档与零散挂起。

| 编号 | 这件是什么（一句人话） | 类型 | 阻塞/触发条件 | 完成判据（可机检的一句话） |
|---|---|---|---|---|
| **B1** | **世界侧两个缺数**：`#62` **天气转移概率矩阵（7×7＝49 个数）**＋ `#65` **全局种子（一个整数）**（出处：`team/pending-numbers.md` **L65–L66**；`team/dsh/world-triage-20261015.md` L30／L109；`team/dsh/decision-world-seed-20261015.md` L66） | 数值 | **进入定值阶段**；`#65` 另需所有者给一个整数；"每世界种子"已由所有者裁「乙」并已落资产四处（`team/theory-ledger.md` L5765） | `app/data/parameters.json` 中 `#62`／`#65` 的 `rangeStatus` 不再为 `undetermined`，且 `node app/selfcheck/check-param-ranges.mjs` **退出码 0** |【B组矫正 2026-10-15 · 原写「天气转移概率矩阵 7×7＝49 个数」**经查为对资产的误读**（见 `app/reports/task-numB1-survey.md`，`47e05cd42ace1ff7`）：资产给的是七种天气**静态概率**（`世界系统.md` L454–L460＋`参数清单.md` L330）＋ `PRNG` 加权抽取（`世界系统.md` L411–L412），**无行和约束**。本标注只针对「7×7＝49 个数」这一段描述，不涉同行 `#65`（`#65` 与天气无关）；旧行文字与行号保留。】
| **B2** | **评价偏见权重矩阵 `w` 的 6×6＝36 元**（G-014）＋ **ASEM 权重矩阵**（`#21`）（出处：`team/pending-numbers.md` **L52–L53**；`team/design-gaps.md` **L16–L17**；`team/closure-pending-rulings.md` **L49–L50**） | 数值 | **要给 `appr_bias` 定值时**；`#21` 前置＝先补表头；`#29` 前置＝**先解 G-014** | `param-ranges.ts`（或参数表）出现 6×6 各元且 `node app/selfcheck/check-param-ranges.mjs` **退出码 0** |【B组矫正 2026-10-15 · 资产已载——待办描述已过期，待收窄（依据 `app/reports/task-B-group-triage.md` §汇总 L63＋§B2 ②；该件记 `team/spec-prereq-asem-bias.md` L15「已载：(事件类别 × 情绪维度) ⇒ 2 × 10」、L18「不再是"表头没有"」）。本行「`#21` 前置＝先补表头」为旧口径，只此片段已过期，非整行作废；旧行文字与行号保留。】
| **B3** | **原型预设值（每类 29 项）＋ 距离函数 `d` 及量纲处理**（G-008）（出处：`team/design-gaps.md` **L28**；`team/pending-numbers.md` **L32**） | 数值 | **当某机制必须知道"她属于哪一类"才能继续计算时**，由 Lead 主动提给所有者（乙路不依赖它） | `app/data/parameters.json` 出现逐类预设值且 `check-param-ranges.mjs` **退出码 0** |
| **B4** | **数值合成规则（方向／强度／置信 → 数值）**（G-012）—— 产物里世界两项现在仍是 `value=null`／`coverage=[]`（出处：`team/design-gaps.md` **L32**；`team/HANDOVER.md` **L145**） | 数值 | **当需要"三件→偏移"换算式时**，或所有者明确授权定值 | 产出留档中对应项 `value` **不再为 `null`**（由 `check-stage2-*` 类脚本核） |
| **B5** | **抽取稳定性两个刻度**（取样次数 `N`／三元组一致率阈值，G-010）＋ **T4-d 的 B 类比例下限**（PN-04）（出处：`team/pending-numbers.md` **L44–L45**；`team/design-gaps.md` **L29／L31**） | 数值 | **须判定"抽取是否稳定"／T4-d 必须判定时** | 参数表或规格中出现 `N` 与阈值条目，且对应检查 `退出码 0` |
| **B6** | **余 19 条数值缺口**（并入项，逐条归口＝`pending-numbers.md` 余量节）（出处：`team/closure-sweep.md` **L42**） | 数值 | **进入定值阶段** | `team/pending-numbers.md` 汇总表由"30 已列＋19 余量"改写为"**49 已列**" |
| **B7** | **长度预算（token／字数级上限）＝未载**（已载的只有"单次注入 ≤3 条"）（出处：`team/design-gaps.md` **L47** B-9；`team/impl-readiness-init.md` **L81** U3） | 数值 | **所有者定**，或**文档回流**；「条数 ≠ 长度」须同读 | `team/spec-context.md` 出现**数值级**上限条目，且其检查 `退出码 0` |
| **B8** | **世界预设库"多句叙事"**（U6：口径已裁取"字段级一句"，多句归"写库内容时"）（出处：`team/impl-readiness-init.md` **L83**；`team/spec-world-presets.md` §8） | 设计 | **开始写世界预设库内容时** | `team/spec-world-presets.md` §8 条目由 24 条扩到覆盖八类多句，且其 7 条负控制仍真报错 |【B组矫正 2026-10-15 · 资产已载——待办描述已过期，待收窄（依据 `app/reports/task-B-group-triage.md` §汇总 L63＋§B8 ②）。旧表述「描述层四项【未载】」只对 `世界预设库.md` 成立，内容实际在 `世界标签库.md`（`task-111` 已逐处改判）。本行「多句叙事」触发条件不变，仅标注旧表述过期；旧行文字与行号保留。】
| **B9** | **两版本说明书**（面向用户／面向开发者）**无承载文档**（B-1）；所有者已定「说明书最后再说」（出处：`team/design-gaps.md` **L39**；`team/closure-pending-rulings.md` **L37**） | 文档 | **进入"交付／说明"阶段** | 仓库出现两份承载件，且 `team/INDEX.md` §1 各一行 |
| **B10** | **U1：`世界系统.md` L63 那一带的"已被取代"标注**（只登记、未落手）。**本次只读实测：该文件仍无"已被取代"字样**（出处：`team/design-gaps.md` **L172**；`team/impl-readiness-init.md` **L79**） | 文档 | **Lead 决定后由有写域者落**（资产正文不改，只新增行；授权先例见 `team/design-gaps.md` L178） | `grep -c '已被取代' 世界系统.md` **≥1**，且该文件**行数只增不减** |
| **B11** | **手机端两处未载口径**：①**多网卡地址自动发现**（现由宿主给）；②**token 过期时长策略**（现默认 `null`＝不过期，"不自行给时长"）。**推断（非文档载）**：手机演示页只挂了 **6 条只读面**（`app/src/adapters/ui-api-mobile.ts` **L186–L212**：`/init/world`·`/init/radar`·`/present/self`·`/plugins`·`/pair/qr`·`/self/diary`），未挂 `/state/self`·`/init/type`·`/init/conversion`·`/init/compose`·`/init/irreversible-notice`（出处：`team/spec-mobile-client.md` **L71–L72**） | 设计 | **进入该功能实现时**／所有者定时长策略 | `node app/selfcheck/check-lan-binding.mjs` 增加"枚举多网卡"一条断言；`token-store` 过期行为有断言（现为"过期即 `null`"） |
| **B12** | **接线表类型层一致性判定**（D-1）＋ **旧工程三块未验**（D-4）（出处：`team/design-gaps.md` **L62／L65**） | 设计 | **需要该层判定时**／**需要旧工程结论时** | 出现一份类型层一致性判定件，且其检查 `退出码 0` |
| **B13** | **阶段 7（DSH 适配器）是否做**（出处：`team/closure-rulings.md` **L58** C8） | 设计 | **所有者定是否做** | 出现 `harness/` 侧适配件，**或**一条"不做"的裁定登记 |
| **B14** | **零散挂起项集合**：季节提示合成规则（A-3）／统一初始激活值（A-4）／管理员层时基归属（A-7）／依恋两坐标（G-028）／G-020·021·025·026·027（出处：`team/design-gaps.md` **L21–L22／L25／L104**；`team/closure-rulings.md` **L61–L65**） | 设计 | **各自阶段判定时**（A-3 阶段 4／A-7 阶段 8／G-028 要出逐类数值或坐标插值时） | 逐条在 `team/design-gaps.md` 有"已裁／已闭"标记 |

---

## C · 必须所有者拍板（**只列，不展开**）＝ **5 条**

**排序理由（一行）**：按"不拍板就完全没有下一步"的阻塞强度降序 —— 发布与远程接入卡"交付"，真模型卡"她回答像不像她"，后两条是口径/开关。

| 编号 | 这件是什么（一句人话） | 类型 | 阻塞/触发条件 | 完成判据（可机检的一句话） |
|---|---|---|---|---|
| **C1** | **发布形态**（四件）：正式签名（发布密钥归所有者、不入仓库）／同签名才能覆盖升级／未知来源安装引导（MIUI·HyperOS、Android 14+）／若上架另需 AAB＋隐私政策（出处：`team/HANDOVER.md` **L132–L133**） | 设计 | **所有者定"发布渠道与密钥保管"**；未拍板前不动手 | 出现签名流水线脚本＋一份发布说明；`phone/out/*.apk` 由发布密钥签名且 `apksigner verify` 通过 |
| **C2** | **远程接入**（让手机在移动数据下也能连家里电脑）：三条路线＝甲自建中继／乙用户自备隧道／丙打洞；**甲·丙须先解冻 `spec-ui.md` §3 C5 判据**（出处：`team/design-remote-access.md` **L9–L40**；`team/HANDOVER.md` **L160**） | 设计 | **所有者选路线＋（甲/丙）批准解冻并重新冻结 C5** | 选定路线后：客户端出现对应连接方式，且 `spec-ui.md` §3 的 C5 有新的冻结指纹 |
| **C3** | **对话是否默认接真模型**（现默认 `stub` 占位回声；本地模型＝测试路径、可选 `--model local`；**云模型路线＝未实现**）（出处：`team/HANDOVER.md` **L160**；`team/theory-ledger.md` **L5521**） | 设计 | **所有者选路线**（本机 `E:` 盘本地模型／云 provider） | 默认模式下 `node app/selfcheck/check-turn-model.mjs` 断言 `isStub=false`，且产物出现真模型留档 |
| **C4** | **离线重装环境约束**（`C-2`：重装依赖本工作区 `.pnpm-store/`，缓存被清且无网络则装不起来）—— **⚠️ 口径冲突**：`team/closure-pending-rulings.md` **L36** 记"所有者已裁：**接受：装不上就装不上** ⇒ 已关闭"（同批留痕 `team/write-log.md` **L566** B-289），而 `team/closure-sweep.md` **L28／L56** 与 `team/dsh/asset-digest-20261015.md` **L109／L121** 仍记"等所有者／7 件之一" ⇒ **只列，待 Lead 认账以哪件为准** | 设计 | 已裁（L36）／文档未同步（L28） | `team/closure-sweep.md` 与 `asset-digest-20261015.md` 两处改标为"已关闭"后，本项消失 |
| **C5** | **UI（可视化窗口）开关时点** —— 所有者已给口径「**确认全部闭环了就先等，那边正在装插件给你们用**」；"等"期间＝不开工／不排队／不预热（出处：`team/closure-pending-rulings.md` **L54**；`team/closure-sweep.md` **L25**） | 设计 | **所有者开** | 解冻后 `team/spec-ui.md` §3 的 **C1–C7 逐条**有实跑读数 |

---

## 附 · 计数与对账

- **A＝7 条／B＝14 条／C＝5 条，合计 26 条。**
- **本次实测"已闭"另计 5 件**（见 §0.1），**不计入 26**。
- **与旧口径的关系**：`team/HANDOVER.md` **L156–L161** 的"仍未做"清单为 **11 项**（排队 4＋等所有者 3＋等定值或触发 4）⇒ 本次**核销 3 项**（`task-173`／`task-177`／第三件过时仪器），**拆细**排队的"世界门专用拒绝码"（→A3），**并把"等定值或触发"一行展开为 B1–B14**。
- **旧总账口径**（`team/closure-sweep.md` **L90**）＝仍未闭环 **24** 条（挂起 17／等所有者 7，分母 33）；`team/dsh/asset-digest-20261015.md` **L111** 同。**两处与本次的关系**：其"等所有者 7"里 `#16`（离线重装）与 `#20`（退出码）按更新件已分别"已关闭／已转内部惯例"（`team/closure-pending-rulings.md` **L36／L38**）⇒ 见 **A4④** 与 **C4**。
- **阻塞"产品能用了"的条目**：**A1／A5（机器门）+ C1（发布形态）** 三条；其余 23 条**均带触发条件或归属**，不到条件不会挡路。

---

**本次读了哪些文件**（只列名，均按段/grep，未整份读 >32K 件）：`team/HANDOVER.md`、`team/closure-sweep.md`、`team/closure-rulings.md`、`team/closure-pending-rulings.md`、`team/impl-readiness-init.md`、`team/design-gaps.md`、`team/eng-standards.md`、`team/pending-numbers.md`、`team/status.md`、`team/NEXT-LEAD-PROMPT.md`、`team/spec-mobile-client.md`、`team/spec-plugin-permissions.md`、`team/design-remote-access.md`、`team/dsh/asset-digest-20261015.md`、`team/dsh/handoff-asset-annotations-20261015.md`、`team/dsh/decision-world-seed-20261015.md`、`team/dsh/world-triage-20261015.md`、`team/INDEX.md`、`team/theory-ledger.md`、`team/write-log.md`（后两件**仅按关键词命中行段**）、`世界系统.md`、`落地顺序.md`（各只读数行）。

**未改任何文件的声明**：本次**未修改任何已有文件**；**未写 `team/write-log.md`**；**未改资产正文**（根目录 `*.md`／`归档/**`／`_备份/**`）；**未碰 `app/**`**；**未改 `team/spec-ui.md` §3 冻结文本**。**本次唯一新增＝本文件**。所有 `app/**` 读数均为**只读实测**（`check-mobile-package-prep.mjs` 为只读仪器，实跑后 `8085/8123/8124/8099` 端口残留 **0**）。
