#!/usr/bin/env node
/**
 * cli/connect.ts —— **接通场景运行器**(编译产出 → 状态 → 注入;可先做部分)
 *
 * 四件(spec-connect §4):
 * 1. **数据流接线**:三段逐段落档(来源／去向／读数／**真 sha256**);
 * 2. **断面组装贯通**:初始值／更新值如何进入注入断面;
 * 3. **读数与留档**:状态 diff ＋ 注入 diff;
 * 4. **负控制**:同输入两次运行**逐字节相同**(本 CLI 跑一次写一份留档;两次比较由 check-connect / 调用方做)。
 *
 * ★ **红线**:不合成数值、不填数值(一律 `value: null` ＋ 待前置);缺产出**显式报错**。
 *
 * 用法:`node app/dist/cli/connect.js --state <f> --produced <f> --out <record.json>`
 * 退出码:0 成功 · 2 用法错 · 4 输入错。
 */
export {};
