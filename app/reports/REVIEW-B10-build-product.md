# REVIEW-B10 · 成品打包脚本（一条命令、幂等、只加不减禁止）

> 脚本：`app/scripts/build-product.mjs`。用法：仓库根 `node app/scripts/build-product.mjs`。
> 读数原文：`_tmp/b10/build.md`（①②③）／`neg.md`（④）／`after.md`（①对账）＋ 各轮 `*.log`。

## 一 · 脚本做了什么（顺序固定，先红先停，任一失败 exit 非 0）

```
1 tsc      node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json（红 ⇒ 不镜像、不冒烟）
2 必需件    5 件数据件点名自查：serve 启动装配 3 件（extraction.sample-recorded / parameters /
           stage5-run-a）＋ /turn 用的 prompt-demo-state-a ＋ 模块顶层读的 preset-axis
3 镜像      app/dist→product/app/dist（整棵）；app/data→product/app/data（排除 *.md/*.mjs/*.bak）
4           team/ui→product/ui（白名单 6 件＝3 页面＋2 tokens css＋components-glass，不拷 _render/_snap/文档）
5 依赖      product/node_modules 只留 flexsearch（没有则从 app 以 dereference 拷实体，不重建 pnpm symlink）
6 runtime   清空（只留空目录）；冒烟跑完**再清一次**（交付时是空的）
7 交付件    写 product/package.json（只 4 格）＋ product/README.md（含用法行，脚本生成）
8 冒烟      随机空闲端口真起 product/app/dist/cli/serve.js ⇒ /health ⇒ /v1/models ⇒ /app/open ⇒ 杀进程；
           任一步红 ⇒ exit 1 并打服务原文末 25 行，日志留 _tmp/b10/smoke-<时间戳>.log
9 对账      各目录件数/体积；与 _tmp/b10/manifest.json 比新增/删除/大小变动
```

镜像一律走 `resetDir()`：**先把目标整棵删掉再拷** ⇒「只加不减」在物理上没有存活空间。

## 二 · 四份读数

| 验收 | 读数 |
|---|---|
| ① 干净跑 | 删 `product/` 全目录后一条命令 ⇒ **exit 0**；`/health 200 → /v1/models 200`（`data[1]`，`id=character-engine-default`）`→ /app/open 200`（`note` 49 字、`wiring` 在）；dist 0→2367／data 0→206（排除 7 件）／ui 6／node_modules 248／runtime 0；`find` 清点 **2829 件 21.10 MB** |
| ② 幂等 | 再跑一次 ⇒ exit 0；`find` 清点 **2829 → 2829**；两次「路径＋字节数」全量清单 `diff` **空**；对账「新增 0 件，删除 0 件，大小变动 0 件」；两轮都完整跑了冒烟 |
| ③ 增减同步 | 加 `app/data/zz-b10-probe.json`(28 B) ⇒ 207 件、对账「新增 1 件：app/data/zz-b10-probe.json」；删掉再跑 ⇒ 206 件、对账「删除 1 件」、product 里该件 `NO-GOOD`（已不存在） |
| ④ 缺件必红 | 移走 `preset-axis.json` ⇒ **exit 1**，原文 `[fail] 缺运行必需件：app/data/preset-axis.json（来源：app/src/adapters/init-preset.ts:13（模块顶层读，启动即执行））`；镜像一步没跑（product data 仍 206 件＝没半截覆盖）；事后恢复 40302 B／sha1 前 12 位 `db089ae7f8fb` |

⑤ `product/README.md:5` 有用法行 `node app/scripts/build-product.mjs`，由脚本生成 ⇒ ①删全目录重建后仍在。
⑥ 门禁：`tsc` exit 0；`check-layers` `violations: 0` `LAYERS PASS`；`gate.mjs` S1–S6 全 PASS ⇒ `GATE PASS` exit 0。

## 三 · 纪律抽查

- `product/` 内 `app/src`／`app/scripts`／`app/reports`／`_tmp`／`team`／`ui/_render`／`ui/_snap` 全 0 件。
- 写盘目标只有 `product/**` 与 `_tmp/b10/**`（逐条核 `writeFileSync/copyFileSync/cpSync/rmSync`）；**不写 `~/.dsh`**：冒烟只读 `~/.dsh/profiles/desktop/cordis.yml` 取模型口配置。
- 每轮冒烟后服务已杀（`node.exe` 里无 `serve.js`）；本机 bash 的 PATH 无 `node`，运行用 DSH runtime node v24.21.0 前置 PATH（脚本内部用 `process.execPath`，不依赖 PATH）。
- **未做负控的一处**：冒烟失败分支（打 `_tmp/b10/smoke-*.log` 路径＋服务原文末 25 行）只做了代码复核，未构造失败实测（④只负控了缺件这一条）。
- 已知小瑕（不影响判据）：对账 `(总计)` 只把 `package.json` 计进去、不含 `README.md`，故它显示 2828 而 `find` 数 2829；各目录件数与增删读数不受影响。

一句话：**`product/` 现在是「一条命令、跑两遍一模一样、源里少一件就红」的镜像，它自己会点出落后了哪几件。**
