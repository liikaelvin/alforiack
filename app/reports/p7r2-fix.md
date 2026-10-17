# p7r2 —— partial-7 残余②：主表区间补到 L546

## 改动（替换，非新增）
- `app/reports/design-code-pending-master.md` L76：`L540~L544︱N｜§6.3 时间感知三层` → `L540~L546︱N｜§6.3 时间感知三层`（整份文件仅此一处字符不同；无新增行）。

## 依据
- `世界系统.md` 实测：L540＝`## 6.3 时间感知三层` 标题，三行表体在 L544／L545／L546；原区间上界 L544 漏掉 L545、L546（摘引三条层名只落到第一行）。
- 补丁与该债的既有抄本 `_tmp/p7-residual/master-copy.md` 逐行全等（diffLines=[]）。

## 自验（全部本人跑过，2026-10-17）
```
$node _tmp/p7r2/check.mjs
PASS R2a L76 区间可解析 —— L540~L546
PASS R2b 覆盖 L544–L546 —— covers=true
PASS R2c 资产 §6.3 表 = L544/L545/L546 —— true
PASS R2 判据总 —— 主表=19d84a424029c5b3 资产=9a386f2f5b585f68
exit=0
```
改前同一脚本：`FAIL R2b ... covers=false`，`exit=1`（脚本有判别力，非空转）。

```
$node app/selfcheck/check-master-anchor.mjs
[master-anchor] 报告级：锚上=29 未锚=55
[master-anchor] 主表=.../design-code-pending-master.md 行数=137 片=22 sha16=19d84a424029c5b3
[master-anchor] 报告=84 条目=184 锚上=56 锚不回=125 无法判定=3
[master-anchor] nc=6 failed=0 script_sha16=8a56b1eb3f2348c0
exit=0
```

## 未决／风险
- 上轮验方仪器 `_tmp/verify-p7r/verify.mjs` 的 J4 用字面 `L540~L544`、J5 断言 `sha16=119d1e8a027bd169`；本次改后这两条必红，属验方写域，需其同步改（本单未改）。
- 主表 sha16：`119d1e8a027bd169` → `19d84a424029c5b3`。
