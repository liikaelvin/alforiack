判据（动手前冻结，原文）：复核：`covers` 是否为 true（自跑）／区间与实测一致（手核 ≥2 处）；三态。（残余口径：主表 L76 应到 L546。）

# verify-p7r2 · 残余②（§6.3 主表区间）复核

- 被核件：`app/reports/design-code-pending-master.md`（sha16 `19d84a424029c5b3`，L76）｜真值源 `世界系统.md`（sha16 `9a386f2f5b585f68`）｜交付方报告 `app/reports/p7r2-fix.md`（sha16 `d09bb88258d2085d`）。
- 仪器：自写 `_tmp/verify-p7r2/verify.mjs`（sha16 `759176cf37177a4e`）；未调用、未引用交付方 `_tmp/p7r2/check.mjs`。判据独立重算：L76 解析区间 → 资产 §6.3 标题行至末条表体逐行 → `covers=(lo≤L540 且 hi≥L546)`，并要求 `hi==L546 && lo==L540`。

## 实跑读数（全部本机实跑）
1. 正样本：`node _tmp/verify-p7r2/verify.mjs` → `PASS interval=L540~L546 covers=true measured=L540~L546 rows=544/545/546`，exit=0。
2. 负样本 544（写错样本）：→ `FAIL interval=L540~L544 covers=false`，exit=1（检查真红）。
3. 负样本 547（上界多算一行）：→ `FAIL interval=L540~L547 covers=true`（covers 为真但区间≠实测），exit=1。
   变体 sha16：real=`19d84a424029c5b3`／544=`119d1e8a027bd169`／547=`c6eadfb33933cb1f`。

## 手核（≥2 处，逐字）
- L540：`## 6.3 时间感知三层`（区间下界＝标题行）。
- L544：`| **休眠感知** | 会话开始时 | 上次休眠时间 + 休眠时长 |`
- L545：`| **心跳节律** | **每次模型调用前(步)** | 当前时间 + 会话开始时间 |`
- L546：`| **生命周期锚定** | 会话切换时 | 记录休眠时间戳 |`（区间上界＝末条表体）

## 三态：**通过**
- covers=true；L76 区间 `L540~L546` 与实测一致；两条负控制均真红，仪器有判别力。
- 推读（未作实跑依据）：交付方称改前 sha16=`119d1e8a027bd169`；本仪器 544 内存变体恰算得同一指纹，仅作"改前态＝仅此一处不同"的旁证——未比对改前原件，故该条不单列为已验证。
- 未核（不并入本结论）：交付方自检 `check.mjs` 4/4、`check-master-anchor` 读数未采信；本单不涉 `app/src/**`，未跑 tsc。
