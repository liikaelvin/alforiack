# 补核 D：第 37–49 份（impl-miss × 13）独立核验

**判据（动手前冻结，原文照抄本 run 六判据口径；未加试、未换词表、未改样本量）**：① 未新增写入口 ② 断言真报错（负控制必须真报错）③ 未动数值 ④ 引用逐字对齐（锚不回即报）⑤ 不重复 ⑥ 自跑 check-all。样本量＝第 37–49 份固定 13 件。核不到写「无法判定」。

## 0 报告路径＋指纹（sha256_16／字节；核验方现场自算）

```
本报告  app/reports/verify-catchup-d.md            （指纹见提交摘要，不嵌自指纹）
a5f4153d2023898a 16351  app/reports/impl-miss-safety6.md     ← 37
264b0b83333d3397 14570  app/reports/impl-miss-safety7.md     ← 38
82fa47d109a9439c 13848  app/reports/impl-miss-safety8.md     ← 39
feb0a1bca7d716dc  8789  app/reports/impl-miss-sense.md       ← 40
44d7065647541f43 11524  app/reports/impl-miss-world.md       ← 41
4089a9df08e6e6c6  9929  app/reports/impl-miss-world10.md     ← 42
f75428d329374492 10578  app/reports/impl-miss-world2.md      ← 43
f3f9c02221db0f39 12135  app/reports/impl-miss-world3.md      ← 44
ea014a1bff441779 12223  app/reports/impl-miss-world4.md      ← 45
8a737482e87d9ecd 14083  app/reports/impl-miss-world5.md      ← 46
8c683daee257adbd 16593  app/reports/impl-miss-world7.md      ← 47
70deeeb5756e753b 15744  app/reports/impl-miss-world8.md      ← 48
3944bf1889c58ec5  8793  app/reports/impl-miss-world9.md      ← 49
```

仪器（核验方自写，未用被验方脚本）：`_tmp/catchup-d/{verify2,adjudicate,codeanchor,dupnum,wiring,constcheck,nc}.mjs`＋`pos-sample.md`。

## 1 十三件三态

| # | 件 | ①写入口 | ④锚（直中/抽） | ⑤重名 | ⑥总闸+自检 | 三态 |
|---|---|---|---|---|---|---|
| 37 | safety6 | 5 条未增 | 19/23（4 为报告用语，非缺陷） | 0 | exit0；自检 rc=0，11 负控制全报出 | **通过** |
| 38 | safety7 | 同 | 16/20（4 同上） | 0 | exit0；rc=0（其当时记为红 3 项，现绿） | **通过** |
| 39 | safety8 | 同 | 19/31＋1 截断（11 中 9 为用语，**2 处非逐字**） | 0 | exit0；rc=0（本单未自跑总闸，我代跑） | **部分通过** |
| 40 | sense | 同 | 7/8（1 为用语） | 0 | exit0；rc=0 | **通过** |
| 41 | world | 同 | **5/14** | 0 | exit0；rc=0 | **部分通过** |
| 42 | world10 | 同 | 4/5（**1 处非逐字**） | 0 | exit0；rc=0 | **部分通过** |
| 43 | world2 | 同 | **5/14** | 0 | exit0；rc=0 | **部分通过** |
| 44 | world3 | 同 | 14/20（**1 漂移＋1 归属混用**） | 0 | exit0；rc=0 | **部分通过** |
| 45 | world4 | 同 | 20/24（**1 漂移**） | 0 | exit0；rc=0 | **部分通过** |
| 46 | world5 | 同 | 23/29（6 为继承文件误配） | 0 | exit0；rc=0（按行 pin，实读全对） | **通过** |
| 47 | world7 | 同 | 37/42（5 为误配；pending-master L74/78/81 实读在位） | 0 | exit0；rc=0 | **通过** |
| 48 | world8 | 同 | 17/24（**1 处代码锚偏位**，5 为「文件名.md」口径说明误配） | 0 | exit0；rc=0 但**总闸跳过其机检** | **部分通过** |
| 49 | world9 | 同 | 抽 6/6（仪器只抽到 2 锚，见 U3） | 0 | exit0；rc=0 | **通过**（抽样范围内） |

口径：①＝`ui-api.ts:112` 独立数得 `WRITE_ACTIONS` 恰 5 条（`a5f4…` 未变）＋ 19 新件零 fs／零 spawn；⑤＝19 新件导出名在 `app/src` 各只一处定义，重复 0；⑥＝`check-all.mjs` exit 0（total 128／passed 108／failed 0／skipped 20）＋ 12 支 `check-miss-*.mjs` 单跑 rc=0（world8 那支属 skipList，另计）。

## 2 锚不回清单（16 处）

行号漂移 13：world `:419→421`、`:421→422`、`:482→483`、`:500→501`×2；world2 `:476→477`、`:470→465`、`:502→505`、`:243→241`、`:254→253`；world3 `:121→122`；world4 `:244→255`（Δ11）；world8 代码锚 `segment.ts:96→95`。
非逐字 3：safety8 `墓碑.md:20`／`:138`（表行被写成「…｜不能」，原文 `| **不能** —— …`）；world10 `世界系统.md:520`（引作「加速／减速／暂停」，原文 `**不加速,不减速,不暂停。**`）。
另记 1（不计入 16）：world3 的 `:576` 落在 `世界预设库.md` 上下文里，真值在 `世界系统.md:576` —— 文件归属混用，非错行。

## 3 新债（4 项）

- **N1 判据弱化（承重）**：`check-miss-world.mjs` W1e／W2f／W3e 与 `check-miss-world2.mjs` A7／B6／C5 都是全文 `some()`／`has()` 搜索，标签却写「（`世界系统.md` L500）」⇒ **按行漂移抓不到**，正是上面 13 处漂移长期未被逮到的原因（两支机检／6 条判据）。其余 10 支机检为真按行 `pin()`／`assetLine()`。
- **N2 总闸跳过**：`check-miss-world8.mjs` 因「含写操作」进 `check-all` 的 `skipList` ⇒ 其 3 条判据不在总闸内（该件单跑 rc=0，我未跑，见 U2）。
- **N3 未接线**：19 新件中 18 件只被各自桶 `index.ts` import，产品侧零调用点（多件已在 §未决自陈「接线属别单」）；仅 `world/anchor.ts` 被 `cli/world.ts`、`core/event/entry.ts` 引用。
- **N4 写域外构建**：`impl-miss-sense` 自陈 `tsc` 重写了 `app/dist/**`（声明写域之外）；现 `check-dist-sync` 绿，属已覆盖。

## 4 自跑读数与负控制

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/selfcheck/check-all.mjs` | **0** | `{"total":128,"passed":108,"failed":0,"skipped":20,"exit":0,"failures":[]}` |
| `"$n" _tmp/catchup-d/nc.mjs` | **0** | 正样本 3 真 HIT；负样本 4 全 MISS（行号+1／引文改字／换文件／超界）＝`7/7 符合预期` |
| `"$n" _tmp/catchup-d/verify2.mjs pos-sample.md` | **0** | `anchors=3 {"HIT":3}`（通过通道成立） |
| `"$n" _tmp/catchup-d/verify2.mjs impl-miss-safety6.md --bump 1` | **1** | `{"MISS":23}`＝全部锚点+1 即全红（判据真能报错） |
| `"$n" _tmp/catchup-d/dupnum.mjs` | **0** | `missing=[] dup=0`；新件数值字面量全是行号引用（448／629／18／376…），无阈值／系数 |
| `wc -l` 19 新件 | **0** | 与报告自陈行数逐件相符（60/60/56/56/50/43/54/54/59/54/54/60/60/60/58…），无「行数口径差」 |

## 5 无法判定（3 项，不写成通过）

- **U1 既有取值是否真的未被改动**：本工作区非 git 仓库，给不出历史 diff；只能证「新件未引入任何系数／阈值」，不能证「既有值原样」。
- **U2 越写域与否／world8 机检内容**：mtime 不可证否；`check-miss-world8.mjs` 含写操作，我按约束**未执行**，其判据内容未独立复核。
- **U3 world9 的锚覆盖率**：该件行号写法省略文件名，机器只抽到 2 锚（我人读补抽 6 条全对：411／412／421／423／424／477），全量未核。

## 6 边界

未改任何被检件、未改 `app/src`／`app/selfcheck`／资产、未跑重建、未写账本；写域仅 `app/reports/verify-catchup-d.md` 与 `_tmp/catchup-d/**`。本件不下「无损失／无影响／等价」结论。

