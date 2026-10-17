# fix-stars2 —— 清内嵌 `<script>` 的 19 处 `**`

单：`fix-stars2`（run `run-mvbvkgha-ifph`，attempt `att-80814b99-7530-43e2-b3b2-879002366ccd`）
写域：`app/src/adapters/ui-api-mobile*.ts`、`app/reports/fix-mobile-stars.md`、`_tmp/fix-stars2/**`

## 1. 根因（复现）

渲染 `/mobile`（`mobilePageHtml({serviceId:'dsh-local-service',protocolVersion:'v0.1'})`）后按字面量子串 `**` 计数：

```
改前：bytes=18234 starstar=19
改后：bytes=18197 starstar=0
```

19 处全部落在**页面内嵌 `<script>` 的注释**里（不在字符串字面量里 ⇒ 原先只扫字符串字面量的机检看不见）。命中逐条（改前，行号为渲染后文档行号）：

| 渲染行（改前） | 该行内嵌脚本注释 | 命中数 |
| --- | --- | --- |
| L87 | `/* ★ 两份测试样例档案（task-160：内容**逐字**来自任务单；**团队构造**） */` | 4（两组粗体记号） |
| L90 | `/* ★ 拒绝语**以服务端为准**（C6）：这三个锚只用来**切服务端那段明文**… */` | 4 |
| L115 | `/* ★ 世界·场景（S1b）：task-164 做**必选门／可见拒绝**；task-172 起**随写档案落进会话**… */` | 4 |
| L124 | `/* ★ 拒绝语**以服务端为准**（C6）：不从页内自拟句子…` | 2 |
| L162 | `/** **常用字段直显**；原始 JSON 折叠到 details 里…` | 3（JSDoc 开括号 `/**` 自身 1 ＋ 粗体记号 2） |
| L251 | `/* 回修 D2（task-c2-mobile-fix）：真端点 GET /pair/qr 把 hosts 装在 **result** 里` | 2 |
| — | 合计 | **19** |

复核办法：逐一枚举渲染页中含 `**` 的行并打印（脚本见 §4）。关键一步：**`/**` 开括号自身就含字面子串 `**`**，所以「去掉 Markdown 粗体记号」后仍剩 1 处命中；把该行由 JSDoc `/** … */` 改为普通块注释 `/* … */`（内嵌脚本里 JSDoc 无任何语义）后才归零。

## 2. 改动（只动 1 个文件、6 行注释文本）

`app/src/adapters/ui-api-mobile.ts`（sha256 `0f76e5b372a85d50e7e8e31ccadced8f3fb717ea97b01e44ce3d2706bc22247b`）：

- 6 行内嵌脚本注释：删去 Markdown 粗体记号 `**`（19 − 1 = 18 处记号），中文文本一字未删；
- 其中 L162 那行原本是 JSDoc，同时把开括号 `/**` 改为普通块注释 `/*`（`/**` 自身含字面 `**`，即第 19 处）；
- **无任何可执行代码行改动**；未新增/删除函数、未改任何字符串内容、未改路由、未新增写入口（仍恰 5 条）。

## 3. 「内部注释是否该进客户端」的判断（如实申报，未擅自扩权）

这些注释是**内部工程说明**（任务号 `task-160`/`task-164`/`task-172`/`task-c2-mobile-fix`、口径、回修记录），随页面明文外泄给任何打开 `/mobile` 的客户端。**应当不进客户端**。但彻底删除会把本单从「去记号」变成「改页面输出内容」——属页面口径变更，超出本单授权（本单写的是「能去就去；不能则至少去 `**`」，且全批约束要求行为不变）。
**本单实际做的**：只去记号，保留文本（渲染字节 18234 → 18197）。
**留给上层的待决项**：是否把这批内嵌脚本注释整段移出页面输出（改后页面字节会再降），需口径裁定后再改。

## 4. 复核命令（均在本机实跑）

```
# 构建（末尾必跑）
node app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json   # exit=0

# 渲染计数（脚本 _tmp/fix-stars2/count-stars.mjs，从 app/dist 已编译模块取页）
node _tmp/fix-stars2/count-stars.mjs
#   → bytes=18197 starstar=0   exit=0

# 既有判据不回归
node app/selfcheck/check-mobile-client.mjs   # 判据 5/5 通过；两条负控制均真报错；exit=0
node app/selfcheck/check-refusal-copy.mjs    # 判据 4/4 通过（含 N1 服务端带 ** 必红）；exit=0
node app/selfcheck/check-init-world.mjs      # 判据 12/12 通过；exit=0
node app/selfcheck/check-dist-sync.mjs       # PASS 一一对应 true（283/283）；exit=0
```

`app/dist/adapters/ui-api-mobile.js` sha256 `57f6350e92f22fc744697bb63284d6d4fdd84092d388a7c95a2d8b1049c806e6`（同批重建，无窗口期）。

## 5. 未决 / 风险

- 未验证的：本单只核了 `/mobile` 一条页面；PC 壳页（`ui-shell`）与 APK 侧渲染未在本单范围内核。
- 判断项见 §3，需上层裁定后才可再动页面输出。
