# CONTRIBUTING — 在这个仓库里干活之前

> 给人看，也给帮你改代码的助手看。产品是什么先看 [README.md](README.md)；这一份只讲**怎么在这里干活不出事**：地图、命令、硬约束、坑。

## 零、懒人版：只想让它跑起来

```bash
# ① 装依赖（只有两个包）
cd app && npm install && cd ..

# ② 一条命令出成品（编译 + 镜像 + 冒烟 + 对账）
node app/scripts/build-product.mjs

# ③ 双击启动
product\启动.bat
```

第一次运行会要你在 `product/state/preferences.json` 里填一个模型服务的 `baseUrl`／`model`／`apiKey`（照该文件里的示例填）。

### 只想改点东西，改哪？

| 你想改 | 只改这里 | 然后 |
|---|---|---|
| 她说话的规矩、语气、说法 | `prompts/*.md` + `app/src/adapters/prompt-layers-wire.ts` | `node app/scripts/build-product.mjs` → 重新双击 |
| 界面上的字、按钮、样式 | `team/ui/app.js`、`styles.css`（源码在 `team/ui`） | 同上 |
| 情绪/记忆/期待的算法 | `app/src/core/**` | `tsc` → `gate-fast` → `build-product` |
| 建档问卷、选项、称呼 | `team/ui/app.js` + `app/data/*.json` | `build-product` |
| 存档位置、档案切换 | `product/desktop/**` | 直接重开启动器 |

### 出错了先看这里

| 现象 | 多半是 | 怎么办 |
|---|---|---|
| `Cannot find module 'typescript'` | 没装依赖 | `cd app && npm install` |
| `gate-fast` 报「代码健康」 | 你让某个文件/函数变长了 | 看看 `app/selfcheck/code-health-baseline.json`，把逻辑拆出去 |
| 双击没反应、窗口闪一下 | 端口占用或后端没起来 | 看 `product/state/logs/main.log` 最后 20 行 |
| 页面打开但对话报错 | 模型服务没配好／key 过期 | 检查 `product/state/preferences.json` |
| `git diff` 里几百个文件全变、内容看着没变 | 行尾被改成 CRLF | `git checkout -- <目录>` 恢复 |

### 不懂代码也想用

不需要编译：到 GitHub 的 **Releases → v0.1.0-alpha** 下载 `Source code (zip)`，解压后按「零」里的三步做；或者直接用你已装好的那份成品，双击桌面快捷方式。

---

## 一、这是什么

「方寸心云」——跑在用户自己电脑上的虚构角色引擎。TypeScript 写核心，Windows 桌面启动器用 Node/Edge `--app` 开独立窗口。
产品形态是**单机**：核心链路 `说话 → 判行 → 情绪 → 表达 → 感情 → 记忆`，模型只在两处出现（说话、本地判行拿不准时兜底）。

## 二、先跑通三件事

```bash
# 1. 编译（tsc → app/dist）
node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json

# 2. 门禁（36 步；改完代码必须绿）
node app/scripts/gate-fast.mjs

# 3. 打成品（tsc → 镜像 data/ui/prompts → 冒烟 → 对账）
node app/scripts/build-product.mjs
```

依赖只有两个：`typescript`（dev）与 `flexsearch`（运行）。
`app/dist/`、`product/`、`app/runtime/` 都**不进版本库**，可随时重建。

## 三、目录地图

| 路径 | 是什么 |
|---|---|
| `app/src/core/` | 纯领域逻辑（无 I/O）：情绪、表达、记忆、期待链、信念、认知层 |
| `app/src/adapters/` | 适配层：文件读写、模型调用、HTTP 层接线、提示词装配 |
| `app/src/ports/` | 端口类型（core 不许反向 import adapters） |
| `app/scripts/` | 构建、门禁、迁移、自检驱动 |
| `app/selfcheck/` | 自检仪器（每件一个视角，`gate-fast` 会挨个跑） |
| `app/data/` | 数据件：参数、词表、预设、基线（**改动要谨慎，很多是标定过的**） |
| `prompts/` | 运行时提示词正文（分层提示词从这里读） |
| `team/ui/` | 前端源码（构建时按白名单镜像到 `product/ui`） |
| `product/desktop/` | 桌面启动器与档案切换（源码在本仓库；成品不入库） |
| `team/` | 工程规范、规格、决策记录 —— **自检会读它们**，改动前先搜引用 |
| `docs/legal/` | 用户须知与隐私声明（法务文案） |

## 四、硬约束（违反会直接把门禁打红）

1. **单文件 ≤ 400 行、单函数 ≤ 80 行**，且**棘轮**：`app/selfcheck/code-health-baseline.json` 里登记过的文件/函数，**只许变短，不许变长**。新超线会被拒绝；确实要超，得先在基线里登记并说明理由。
2. **显式 `any` = 0**。
3. **写完要能在干净克隆里跑通**：clone → `tsc` → `gate-fast` 必须 PASS。依赖 `team/` 文档的自检不少，别顺手删。
4. **绝不要 `build-product --fresh`**：会清空成品目录里的运行时镜像。
5. **不要提交**：`app/runtime/`、`product/`（除 `product/desktop` 源码）、`product/state/`、`product/archives/`、`node_modules/`、`_tmp/`。`.gitignore` 已经挡住，别用 `-f` 绕过。
6. **提示词改动要真机验证**：改 `prompts/*.md` 或分层提示词装配后，起一个副本服务（`PRODUCT_PORT` 指到别的端口、`PRODUCT_TOKEN` 自设、`MEMORY_RUNTIME=charter`），跑几轮真对话看输出，别只看单元测试。

## 五、改代码的推荐路径

1. 先读 `team/eng-standards.md`（编码规范）与相关 `team/spec-*.md`（该模块的规格）；
2. 改 core 里的纯逻辑 → 跑 `gate-fast`；
3. 改适配层/提示词 → 起副本服务做真机对话，抓 `PRODUCT_MODEL_DUMP=<path>` 看真实请求；
4. 交活前：`tsc` 0 错、`gate-fast` 36 步全绿、`build-product` 完成、`git status` 干净。

## 六、常见坑

- **路径**：Windows 上用 PowerShell 时路径是 `C:\...`；bash/MSYS 里才是 `/c/...`。
- **`.ps1` 必须带 BOM 存**（UTF-8 BOM + CRLF），否则 PowerShell 5.1 按 ANSI 读会把中文参数读坏。
- **JSON 读写**：数据件写盘要带 `\n` 结尾、保持 2 空格缩进，避免整文件 diff。
- **行尾**：如果 `git diff` 突然显示几百个文件全变，先跑 `git diff --ignore-cr-at-eol --stat` 确认是不是 CRLF 噪声，是就 `git checkout -- <dir>` 从索引恢复。
- **一次维护就要干净**：记忆/认知这类库，维护逻辑要么一次处理完，要么别开半截（历史教训：留下「只进不出」的垃圾条目）。

## 七、想改产品行为时先确认的三件事

1. 这是**她的判断**还是**代码的判断**？主观判断归模型，边界与写域归代码。
2. 这个改动**可回源**吗？引用/证据必须能在材料里找到，不许凭空。
3. 改完的**读数是给谁看的**？每个子系统都有读数文件（`app/runtime/*readings*.json`），新机制要留下可核对的一行。

## 八、交付纪律

- 一个提交只做一件事，message 写清「为什么改」而不只是「改了什么」；
- 门禁红着不要提交；
- 报告改动时给证据（命令输出、读数、真机输出），不要只给结论。