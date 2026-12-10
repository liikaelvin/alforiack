# 可执行验收命令（照抄用）

## ★ R-005（团队级，立即生效）：验收一律走单进程直接执行
**禁止使用测试运行器（`--test`）或任何会 spawn 子进程的测试框架。**
理由：本环境拒绝管道式子进程标准输入输出 —— 运行器自身为每个文件起子进程做隔离，会被拒（EPERM），**与测试内容无关**。
做法：**逐文件、单进程直接执行**（见第 4 节）；脚本自身也不得 spawn 子进程。
此规则对**全体成员**生效。

---

**环境事实**
- 本机 `node` 不在 PATH 上，必须用**捆绑 Node** 的绝对路径：
  `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`
- 捆绑 pnpm 入口：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\pnpm\bin\pnpm.mjs`
- **`app/` 自带 TypeScript 5.9.3**：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace\app\node_modules\typescript\lib\tsc.js`
  （**`app/` 的安装、类型检查、构建均不再引用 `harness/` 下任何路径** —— G-003 已解）
- 工作区根：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`
- 旧工程路径（第 6 节）**仅供档案官只读用途**，不是 `app/` 的构建入口。

---

## 1 · `app/` 依赖安装（**离线**，已实测可复现）

```
cd C:\Users\lenovo\Documents\deepseek-harness\default-workspace
& "C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe" "C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\pnpm\bin\pnpm.mjs" --dir app install --offline --frozen-lockfile
```
实测：删掉 `app/node_modules` 后重装 —— **退出码 0**，日志为 `reused 1, downloaded 0`（**纯离线**，不联网）。
- 依赖面：**只装 TypeScript 5.9.3**（`app/package.json` 的 `devDependencies` 仅此项）。
- ⚠️ 口径：离线解析依赖**不走 registry 元数据**，靠 `app/pnpm-lock.yaml` 里已写定的解析条目；该条目的 integrity 值取自同工作区旧工程的锁文件（一次性数据查取，命令本身不引用旧工程路径）。离线安装源＝本工作区 `.pnpm-store/`。

## 2 · `app/` 类型检查（已实测）

```
cd C:\Users\lenovo\Documents\deepseek-harness\default-workspace
& "<捆绑 Node 绝对路径>" "C:\Users\lenovo\Documents\deepseek-harness\default-workspace\app\node_modules\typescript\lib\tsc.js" --noEmit -p "C:\Users\lenovo\Documents\deepseek-harness\default-workspace\app\tsconfig.json"
```
实测：**退出码 0，错误 0**。
- **R-031 订正（`task-34`，2026-10-12）**：**改前**「清装后复跑同样为 0」→ **改后**「**2026-10-12 复测**（`dev-core`，`task-31`）：**exit 0、错误 0**（**口径＝`tsc --noEmit -p app/tsconfig.json`，在 `app/node_modules` 未被清装的当前状态**）。**『清装后复跑同样为 0』＝未复测**（`task-31` 未删 `node_modules`，如实标）——**原句保留为历史读数，引用须带上面口径与限制。**」

## 3 · `app/` 产出编译结果（已实测）

最小配置：`app/tsconfig.build.json`（继承 `app/tsconfig.json`、关闭 `noEmit`、开启 `declaration` 与 `sourceMap`、`outDir: dist`、`rootDir: src`）。
```
cd C:\Users\lenovo\Documents\deepseek-harness\default-workspace
& "<捆绑 Node 绝对路径>" "C:\Users\lenovo\Documents\deepseek-harness\default-workspace\app\node_modules\typescript\lib\tsc.js" -p "C:\Users\lenovo\Documents\deepseek-harness\default-workspace\app\tsconfig.build.json"
```
实测：**退出码 0，错误 0**；产物写入 `app/dist/`。
  - **R-031 订正（`task-34`，2026-10-12）**：**改前**「文件数随源码增长，当前为 11 个 `.js`」→ **改后**「**当前为 105 个 `.js`**（**口径＝`app/dist/**/*.js` 计数**；**实测于 2026-10-12**，同批 `tsc -p app/tsconfig.build.json` **exit 0**）。⚠️ **该数随源码增长会变，引用时须带取数时间与口径**——旧读数「11」已作废，**不得再引**。」
- `app/dist/` 依据 **L-9** 属**可再生构建产物**：可被构建重写、**不属交付物**、不得手工编辑。
- `app/package.json` 含 `"type": "module"`：**已实测**类型检查、构建、以及单进程运行产物（`node --input-type=module` 动态导入 `app/dist/core/time.js`，退出码 0）均通过。

## 4 · 单进程脚本验收（已实测）

写法要求：**单进程、不 spawn 子进程、不建子进程管道**。
```
cd C:\Users\lenovo\Documents\deepseek-harness\default-workspace
& "<捆绑 Node 绝对路径>" "<你的单进程验收脚本绝对路径>.mjs"
```
实测（当时的临时探针，现按 Lead 指令删除）：**退出码 7、标准输出 2 行** ⇒ 能执行 · 退出码可取 · 标准输出可被命令行读到（7 是探针故意设的非零值）。
运行 `app/` 产物时，`type: module` 下可直接以 ESM 方式导入。

## 5 · 单进程方式运行旧工程测试（已实测，仅档案官）

```
cd C:\Users\lenovo\Documents\deepseek-harness\default-workspace
& "<捆绑 Node 绝对路径>" "C:\Users\lenovo\Documents\deepseek-harness\default-workspace\harness\dist\<某测试文件>.js"
```
实测：**4 个文件全部退出码 0，合计 41 项通过、0 项失败**。
⚠️ 用测试运行器（`--test`）会被运行器的「每文件一个子进程」隔离挡住 ⇒ 报 EPERM。

## 6 · 旧工程类型检查（只读；**仅档案官**；不在 `app/` 的构建链上）

```
cd C:\Users\lenovo\Documents\deepseek-harness\default-workspace\harness
& "<捆绑 Node 绝对路径>" ".\node_modules\.pnpm\typescript@5.9.3\node_modules\typescript\lib\tsc.js" --noEmit -p tsconfig.typecheck.json
```
实测：**退出码 0，错误 0**。

---

## 7 · 读数口径总表（`task-34` 顺检，2026-10-12；**只登记，不改数值**）

**口径说明**：本节把本文件里**所有"会变的读数"**逐处列出（计数／行数／哈希／退出码／项数）。**原值一律不删**；**无取数时间或口径者在此补齐**，能复测的标「本会话（`task-31`）复测」，不能复测的标「未实测／历史读数，不可复现」。

| 位置（行号） | 读数（原值） | 口径 | 取数时间 | 本会话（`task-31`）复测？ |
|---|---|---|---|---|
| **L29–L30**（§1 离线安装） | 退出码 **0**；日志 `reused 1, downloaded 0` | `pnpm --dir app install --offline --frozen-lockfile`；**源＝`.pnpm-store/`**；依赖面只有 TS 5.9.3 | **文件未标**（历史实测） | **未复测**（未删 `app/node_modules`；**前置存在性**已核） |
| **L29** | 依赖面「只装 TypeScript 5.9.3」 | `app/package.json` 的 `devDependencies` | **文件未标** | **已核**（`task-31`：只有该项） |
| **L38–L39**（§2 类型检查） | 退出码 **0**、错误 **0** | `tsc --noEmit -p app/tsconfig.json`；**node_modules 未清装的状态** | **2026-10-12**（订正块） | **已复测**（exit 0）；**「清装后复跑」＝未复测** |
| **L48–L49**（§3 构建） | 退出码 **0**、错误 **0**；`app/dist` **105 个 `.js`** | `tsc -p app/tsconfig.build.json`；**计数口径＝`app/dist/**/*.js`** | **2026-10-12**（订正块） | **已复测**（exit 0；105） |
| **L51** | 动态导入 `app/dist/core/time.js` ⇒ 退出码 **0** | `node --input-type=module`（单进程） | **文件未标** | **未复测** |
| **L60**（§4） | 探针：退出码 **7**、标准输出 **2 行** | 临时探针（**已按 Lead 指令删除**）⇒ **不可复现** | **文件未标** | **不可复测（道具已删）** ⇒ **只作历史读数** |
| **L69**（§5 旧工程） | **4 个文件** 全退出码 **0**；合计 **41 项通过、0 项失败** | 旧工程 `harness/dist/*.js` 逐文件单进程跑；**仅档案官** | **文件未标** | **未复测**（我不读旧资产） |
| **L78**（§6 旧工程类型检查） | 退出码 **0**、错误 **0** | 旧工程 `tsconfig.typecheck.json`；**仅档案官**；**不在 `app/` 构建链上** | **文件未标** | **未复测**（我不读旧资产） |
| **L13–L15** | 路径事实（Node／pnpm／TS 三处绝对路径） | 非读数；可用**存在性检查**复核 | — | **已核存在性**（`task-31`：三处都在） |

**两条纪律（本节要传达的）**：① **凡读数必须带「口径 ＋ 取数时间」**，否则**引用者无法判断是否过期**；② **本文件里凡我未跑过的命令，一律标「未实测」，不得补编实测值**（`task-34` 硬约束）。
