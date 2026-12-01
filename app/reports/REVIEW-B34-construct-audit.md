# REVIEW-B34 · 构造值审计（哪些数把一个人固化了）

> 所有者标准（逐字）：「数可以有，但是绝不能让一个人固化成某个固定的样子。凡是涉及到因人而异的，都要换成函数，变成派生量。先看那些不符合。」
> 全文：`docs/CONSTRUCT-AUDIT.md`；证据（逐行代码、mtime、自验输出）：`_tmp/b34/evidence.md`。**本单只读、只写文档**：一个数没改、一段代码没改。

## 一 · 三类计数（11 件 / 87 个值行）

| 类 | 个数 | 说明 |
| --- | --- | --- |
| ① 人的形状（必须函数化） | **30** | 其中 27 个真要函数化；另 3 个特殊处置：2 个死键（删/补标）、1 个尺度（乘人即收敛） |
| ② 曲线形状（数经人弯曲，可保留） | **10** 行 | 覆盖 6 个 window-lines 常量 ＋ 32 对 settle 权重 ＋ 42 格幅度 ＋ 1 个端点外借，**每条都有行号** |
| ③ 世界/系统事实 | **47** | 时间／时区／上限／顺序／词表／量程／UI 节奏 |

分布：expectation ①19（最大一块）、proactive-config ①5、modulation-table ①3（已挂起）、window-lines ①2（死键）、affection-impulse ①1（尺度）。
**做对了的样板**：`window-lines.json` 六个常量全部乘人的量（承诺／易感度／恢复速度／静息），`act-matrix.json` 零数值旋钮。

## 二 · ① 清单摘要（按影响排序，形状全文在 §2）

1. 感情推动的**绝对尺度**（`affection-impulse` 锚 0.32032 × 1/10）：42 格共用，只乘他的力度不乘她的任何量。
2. 期待结账三系数（`trust.fulfillGain 0.006`／`missedLossExplicit 0.03`／`missedLossImplicit 0.012`）：同一件失约，对承诺高低两个人掉一样多。
3. 渴望两阶段八参数（`base 0.3`／`gainProtest 0.35`／`lossDespair 0.75`／`protestSpan 3`／`despairSpan 3`／…）：所有人都是「3 次转绝望」。
4. 开口闸 `rateFallback.threshold 0.60`：所有人同一把「要不要开口」的尺。
5. 心跳切点 `arousalUpTo 0.2/0.4/0.6/0.8`：所有人同一套档位切分（文件自认「五等分、无文档依据」）。
6. 记忆两条时间常数 `recallThreshold 2`／`halfLifeHours 24`。
7. 十维静息值 `resting` 全 0（gap 已自认真值须由人格给）。
8. 期待分量曲线六参数（`habitCount 3`／`explicitBase 0.6`／…）。
9. 兑现判定阈值 `fulfillOverlap 0.34`。
10. 时段调制三列（`baselineArousal −2…`，今日 amplitude 未载、#70⑥ 已挂起）。
11. 两个死键（`kVolatility 0.9`／`deadbandFloorRatio 0.2`：清账，不是函数化）。

## 三 · 一句话

**最该先函数化的三个**：① `affection-impulse` 的绝对尺度——一处乘子改完，42 格幅度全部随人变；
② `expectation.trust` 的失约降幅——`f(承诺, 易感度)` 正是所有者举的那个例子；③ `proactive-config` 的开口闸＋档位切点——它决定她「多主动」，今天全员同一把尺。

## 四 · 自验（脚本 + 负控，均在本单跑过）

- `_tmp/b34/check.mjs`：核对 §1 逐件计数与 §5 总账逐格相等、三类之和＝87、每件 ≥3 行有分类 ⇒ `PASS`（首轮曾报 4 处不一致，已按实际重数改正后转绿）。
- `_tmp/b34/check2.mjs`：把 §3 的 10 条 `文件:行号` **逐条打开**，确认那一行真的含「人的量/乘子」⇒ `PASS`；两条负控（把 356 改成 9999、把 146 改成 141）**都报红**，证明脚本是活的。首轮它抓出我自己两处行号写错（sediment 347→356、proactive-rate 97→104），已改。
- 写域：`git status --porcelain app/data app/src docs app/reports` 与开工前快照逐行 diff，**只多一行 `?? docs/CONSTRUCT-AUDIT.md`**；11 个数据件在 git 里是未跟踪文件（基线 87349b6 之后新建），故改用 mtime 举证——11 件 mtime 全部早于本单文档（本单文档 2026-11-24 20:02，最晚的数据件 18:46）。
- 与既有裁定对齐：#67／#68 ⇒ 时间类 47 个 ③ 里一个没混进 ①；#62 ⇒ 内容判据与词表全落 ③；#70⑦ ⇒ 只分层不代定价；#54 ⇒ 天气 7 行已无数值通路、不入账；#70⑥ ⇒ 时段调制判 ① 但今天不落地。
