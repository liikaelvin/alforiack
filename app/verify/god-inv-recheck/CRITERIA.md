# 判据冻结（动手前冻结；复核不得改判据、不得加试）
- 冻结时间：(UTC) 2026-10-15T15:19Z 之前，先于任何被检读取
- 被检产物：app/reports/god-block-invariants.md、app/reports/god-block-onepage.md
- 判据原文（逐字照抄派单，未增删一句）：
  1. LINE CAPS: wc -l for both files; report exact numbers and whether the caps hold (<=120 / <=60).
  2. CITATION INTEGRITY: for every INV row in the total table, the quoted 「原句」 must really occur in the cited source file at the cited line range (源件 at workspace root: 理论总纲.md / 世界系统.md / 刺激与接口.md / 定义层.md). Punctuation/whitespace/全半角 differences are acceptable; report each row where the quote does NOT land, with file+line.
  3. COUNT SELF-CONSISTENCY: the total table asserts "92 条＝机械 52／语义 39／待定 1" and source totals "理论 35 / 世界系统 26 / 刺激与接口 18 / 定义层 15 = 94". Recount independently from the file contents and report any mismatch with the stated numbers.
  4. ONEPAGE FIDELITY: every INV-xxxx cited in the onepage must exist in the total table, and the 机械/语义 label shown next to it must equal the total table's label for that id (report any mismatch or any cited id that is missing).
  5. Check for any leaked credentials (keys/tokens/passwords) in either artifact.
- 判据外不加试：不评审源清单自身正确性（派单明示 do NOT re-audit the sources' own correctness）。
- 三态结论：通过／不通过／无法判定；每步先断言解析条数>0，否则该步判无效（DF-013）。
