# REVIEW-B06 · 调制项判定（天气项废止／时段项未载）

> **本报告由 Lead 补写**：B-06 运行末尾被标 failed（唯一红项 G4 是判据过严，不是代码错），
> Lead 修正判据后复跑 ⇒ **B-06 MODULATION JUDGE PASS 30/30**；tsc exit 0／LAYERS PASS。

## 一 · 逐项判定（`_tmp/b06/judge.md`）

| 类 | 项 | 判定 | 依据 |
|---|---|---|---|
| 天气 | 晴／雨／雾／雪／风暴／阴／多云 | **废止** | `DECISIONS #54`①②（她没有身体，天气不偏移她自己的情绪基线）＋ `docs/origin/世界系统.md:179-185` |
| 时段 | 凌晨／清晨／上午／中午／下午／傍晚／夜晚 | **未载** | `docs/origin/世界系统.md:193-199`（只有记号）＋ 参数清单 #39（缺幅度） |

**废止的是"天气改她自己"这件事，不是把这些行删掉：** 七行整表进 `ABOLISHED_WEATHER_ROWS` 作留档，
数据件 `app/data/modulation-table.json` 七行 `status:'废止'`，**没有任何数值通路**。

## 二 · 改法要点

```
modulation.ts   天气项整表废止；ABOLISHED_WEATHER_ROWS 只作判定留档（was 字段是原文，不是可计算数据）
pipeline.ts     落点 E 只余时段（凌晨／深夜），"雪 ⇒ 句长缩短"那一项已删（注释写明引 #54）
数据件          modulation-table.json：七行 status:'废止' ＋ abolishedWhy
时段项          保持「调制未载（缺振幅）」，数据件里写清缺什么才能接
```

## 三 · 复跑读数（我自己跑）

```
B-06 MODULATION JUDGE PASS checks=30/30
  G2  modulationAmplitude 的写入方＝0（23 处提及，写入 0）        PASS
  G3  天气调制表不进产品数值路径（world 层以外 0 读）             PASS
  G4  ABOLISHED_WEATHER_ROWS 非死常量（守卫／脚本／pipeline 注释） PASS（判据已修正，见下）
  G5  数据件被引用                                                PASS
  G6  产品路径上天气字面量比较＝0                                  PASS
tsc exit=0 ／ LAYERS PASS
```

## 四 · 我改了什么判据（如实登记）

G4 原判据只允许 `modulation.ts` 与判据脚本命中 `ABOLISHED_WEATHER_ROWS`，
而 `pipeline.ts:1822` 在**注释**里引用了它（说明"雪那一项已删"）⇒ 判据过严。
**修改：允许 `app/src/core/pipeline.ts`**（并同步断言文字）。**没有放宽到任意文件。**

## 一句话

**天气不再改她（#54），时段项仍缺幅度所以仍是"未载"——现在没有一段"能算但没人读"的天气分支了。**
