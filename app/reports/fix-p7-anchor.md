# fix-p7-anchor —— check-partial-7 P3 行号锚 → 内容锚

## 报告路径与指纹
- 本报告：`app/reports/fix-p7-anchor.md`
- 改后检件：`app/selfcheck/check-partial-7.mjs`，143 行，sha256 `9dcdbe56b15a44cc2b9f558da677b60aa025e730974365a34dbffce0e9143e2f`
- 报告自身 sha256 见末行「报告指纹」（生成后回填，若与当前文件不符则以文件为准）。

## 改前 → 改后（只动锚定写法，判据强度不变）
- 改前（行号锚，已失效）：整串写死主表区间
  `master.includes('L540~L544︱N｜§6.3 时间感知三层（休眠感知／心跳节律／生命周期锚定）')`
  —— 主表那行刚被改到 `L540~L546`，字面量整体不再命中，P3 恒红。
- 改后（内容锚，唯一子串；行号只留在注释里）：
  `P3_ANCHOR = '§6.3 时间感知三层（休眠感知／心跳节律／生命周期锚定）｜src/'`，
  判定＝`hits === 1`（唯一性，比原先的 `includes` 更严，不是放宽）**且**命中行仍含 `︱N｜§6.3 时间感知三层`（保证命中的确实是那一类 N 行）。
- 文件头注释同步：主表行号降级为「行号仅作注释：当前约 L76」，说明区间会漂移、P3 只认内容锚。
- 未改动：P1/P2/P4–P9、NC1–NC11、负控制文本种类、退出码语义、写入口 5 条（P6）。

## 读数（本机实跑，捆绑 node）
1. `node app/selfcheck/check-partial-7.mjs` → exit **0**；`35/35 通过`；无 FAIL 行；`负控制报错文本种类=10/10`。
2. `node app/selfcheck/check-all.mjs` → exit **0**；`{"total":175,"passed":151,"failed":0,"skipped":24,"exit":0,"failures":[]}`。
3. 锚的负控制（`_tmp/fix-p7-anchor/nc-p3.mjs`，exit 0）：
   - 当前主表 hits=1（唯一命中）；
   - 把 `L540~L546` 改成 `L540~L549`（区间再漂移）→ hits 仍 1：不再因区间变化误红；
   - 把内容锚替换成占位 → hits=0：内容真丢时仍会红（修而不废）。
4. `grep has-old-line-anchor` → false：旧行号字面量已从检件中移除。

## 未决/风险（不自证）
- 锚点唯一性只对当前 `design-code-pending-master.md` 成立（实测 1 次命中）；若日后主表再出现第二处同串，P3 会红——这是有意保留的唯一性判据。
- 本次未构建 `app/src/**`（未改源码），`dist` 沿用现有产物；`check-dist-sync` 在总闸内为 PASS。

报告指纹（本文件正文 sha256，不含本行）：d95934b13566b6a1058341d624b17477442c020d7a5a15168a38223706bf7efe
