# 核验：甲已落实 ＋ 参数数值未动（verifier／独立仪器）

判据原文（动手前冻结，未加试、未换词）：**① 新增标注行到位且只增未改（抽 3 处对账）；② 参数表任何一个数值都没变（与上一版对账）；③ 裁定存档那行与所有者原话一致；④ 负控制至少 1 例真报错。** 证据契约：`test -s app/reports/fix-fear-tier-verify.md`。

**三态结论：通过**（①②③④ 全过；基线的来源限制见 §5，不影响「数值未动」的判定方向）。仪器＝我另写的 `_tmp/fix-fear-verify/verify.mjs`＋`reader.mjs`，**未调用**被验方 `_tmp/fix-fear/verify.mjs`。

## 1 三处对账（抽 3，逐处给位点＋原样句）
| # | 位点 | 现场原样句（截断） | 与改前副本对账 |
|---|---|---|---|
| 1 | `派生量与动力学.md` **L463** | `> （2026-10-15 裁定：**基础值不分档**；恐惧与悲伤等**共用同一基础值**，快慢由**反刍与调制**决定；见 `团队构造·文档未载`；存档 …` | 行级 multiset `missing=0 added=2`（新增本行＋1 空行）→ **只增** |
| 2 | `app/data/approved-values-stage3.json` **L26** | `"注(负性档)": "本档为**基础值**;本档内各情绪快慢差异由**反刍/调制**机制产生(2026-10-15 所有者裁定);裁定与依据行号见 …"` | JSON deep-diff `changed/removed=0 added=1`；原始行 multiset `missing=0 added=1` → **只增** |
| 3 | `team/dsh/worldview-rulings-20261015.md` **L52** | `## 六、裁定（甲）·情绪时长：**基础值同档**（2026-10-15）` | 行级 multiset `missing=0 added=13`；`diff` 块头 `@@ -48,3 +48,16 @@` → **只增** |

原位未受损（同件 L458／L459／L460／L461 四行逐字在位，`悲伤持续最久`／`一闪而过`／`内疚比羞耻久`／`反刍是时长的主要决定因素`）。新建载体 `app/data/note-negative-tier-20261015.md` 14 行 1298 字节在位。

## 2 参数数值有无被动 —— **没有**
- 整份 JSON deep-diff（递归全部键路径）：`changed/removed=0`，`ADDED` 仅 1 条＝`_meta.groupings.decay_分档.注(负性档)`。
- **数值叶子 31 个 → 31 个，逐值相同**（`identical=true`）；distinct＝`0.015/0.02/0.03/0.05/0.06/0.2/0.35/0.5/0.6/1/1.1/2.2/8/14/22/36`。**全文件没有任何数值变动，不止三档。**
- 三档键值＝`0.02 / 0.03 / 0.05`；id 数 3／3／4、去重后 10，与改前一致。
- `JSON.parse` 通过 ⇒ 新增键没破坏 JSON（RFC 8259 无注释，改为键＋外部载体，合法）。
- 产品读取器**实跑**（非被验方脚本）：`READER values=22/22 tier={"②":8,"③":14} provenanceFindings=0 notProposed=1`，exit 0。

## 3 裁定存档那行 vs 所有者原话
- §六 L54 原样：`- **裁定原文（所有者，逐字）**：`肯定是甲对`——**甲＝基础值同档、快慢由反刍与调制决定**（本轮简报转述）。`
- 「肯定是甲对」**逐字在位**（且我限定在 §六 段内校验，避免误命中 §一 同名小标题）；扩写部分被明确标注 **「本轮简报转述」**，未冒充原话 ⇒ **与所有者原话一致**。
- 标记 `团队构造·文档未载` 在位（承认是团队新建载体、不追认资产）。
- 非实质差异（照实报，不判缺陷）：被验方自检称「原 50 行→64 行」；我实测 `wc -l` **50→63**、`split('\n')` 段数 51→64（文件以换行结尾）。两种计数口径混用，内容无差。

## 4 负控制（必须真报错）—— 9／9 红，正样本绿
| 负控制（故意写错） | 红色原因（我的仪器） | exit |
|---|---|---|
| 负性档值 0.02→0.021；其余档 0.03→0.031（两例） | FAIL json: only-additions (multiset) missing=1 | 1 |
| 负性档 id `emo_fear`→`emo_disgust` | 同上 missing=1／深比 changed=1 | 1 |
| JSON 只重排空格（值全不变） | 原始行 multiset missing=121 → 只有深比会漏 | 1 |
| 删掉 L463 标注行；删掉 §六 标题行（两例） | FAIL sites: 3 declared landing sites | 1 |
| 改 L461 旧行一字（方向一致→相反） | FAIL asset multiset missing=1 | 1 |
| 「肯定是甲对」→「肯定是乙对」×1 处 / ×全部（两例） | FAIL owner words vs archive | 1 |
| 读取器负控制：删 1 条值 | `已批准数值条数 = 21,预期 22(R9:条数不符即停)` | 1 |

正样本：`verify.mjs` → `ALL PASS`，exit 0；`reader.mjs real` → `READER-OK`，exit 0。矩阵脚本 `_tmp/fix-fear-verify/controls.sh` → `MATRIX_RC=0`。
**仪器自身的两处缺陷已修并留痕**：初版①上游 0.05 正则过严（上游写 `**0.05 / 单位时间**`）误报 FAIL；②负控制「改原话 1 处」曾漏检（文件两处提及，`includes` 仍命中）、两个 JSON 负控制曾以 `TypeError` 崩溃而红。修后重跑全矩阵，**每个负控制均由显式 FAIL 行致红**（崩溃式红不算证据）。

## 5 基线来源与限制（照实，不夸大）
- 无 git 仓库；`.pnpm-store/v11/projects/.ignored_*/` 影子树经 `stat` 验证与工作区**同 inode（硬链接镜像）**，**不是独立快照**，不得当基线。
- `_tmp/fix-fear/before/*` 是被验方制作的改前副本 ⇒ 我**未**将其作为唯一基线，另找独立锚：
  - `app/reports/source-vs-descendants.md` L44（**mtime 18:48:42**，早于改动 19:28 达 40 分钟）逐字引用旧 L25 ⇒ 旧值确为 `"负性档(0.02)": ["emo_sadness","emo_fear","emo_anger"]`；
  - `app/reports/owner-review-contradictions.md` L37（**mtime 18:59:23**）同句复引 ⇒ 两处独立互证；
  - 上游 `team/values-proposal-stage3.md`（10-12）L29／L30／L31 分别钉 0.05／0.02／0.03；
  - `…/verify/out/approved-values.poisoned.json`（**2026-10-12**）同三档键、同三值（中文 id 变体）——**支持性，非证明**（该件本身是「下毒」夹具）。
- 残留限制：**正性／其余两档**的「改前值」只有上游＋该夹具＋被验方副本三方一致，**无第三方时点快照**；负性档有上述时间戳早于改动的独立引用。故 §2 的「数值未动」结论方向可靠，唯「改前」这一侧并非全部由独立快照锁定。
- 另：本任务未授权改任何被检件，我**一字未改**（只写本报告与 `_tmp/fix-fear-verify/**`）。

## 6 读数指纹（每条读数对应下列 sha256，均为我实跑 `sha256sum` 所得）
| 文件 | 行／字节 | sha256（前 16） |
|---|---|---|
| `派生量与动力学.md` | 747／28984（改前 745／28764） | `002ecb03f8572323` |
| `app/data/approved-values-stage3.json` | 309／12026（改前 308／11750） | `bb814f6c0d79f7a9` |
| `team/dsh/worldview-rulings-20261015.md` | 63／6199（改前 50／4523） | `1dbf4247287beca8` |
| `app/data/note-negative-tier-20261015.md` | 14／1298（新建） | `4f545bc590d54b7a` |
| `app/reports/fix-fear-tier-jia.md`（被验方报告） | 61／5835 | `5bddd3fa92f71ce5` |
