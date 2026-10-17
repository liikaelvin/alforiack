# rebuild-gate2 —— 统一重建 dist ＋ 总闸（防红）

本单只做构建与总闸：**统一重建 `app/dist`**，再跑 `check-dist-sync` 与 `check-all`。
本单**不改任何 `src/` 源文件、不改任何 selfcheck 脚本**。

## 1. 为什么要"统一重建"这一单存在

全批约束第 4 条：**新增源文件的单不得自建 dist**——若 miss-world3／miss-mem3／miss-safety3
各自并发跑 `tsc`，会同时往同一个 `outDir` 写，产生并发冲突与半成品产物。
故 dist 只由本单**一次**生成，三单只提交 `src/`。

## 2. 环境与命令（逐字）

捆绑 Node（记作 `$n`）：

```
C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe
```

1. 构建（workspace 根）：

```
& $n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json
```

2. dist 一一对应：

```
& $n app/selfcheck/check-dist-sync.mjs
```

3. 总闸：

```
& $n app/selfcheck/check-all.mjs
```

## 3. 读数

| 命令 | 退出码 | 读数 |
| --- | --- | --- |
| tsc -p app/tsconfig.build.json | 0 | 无输出（零诊断） |
| check-dist-sync.mjs | 0 | 源 .ts=205；dist .js=205／.d.ts=205／.js.map=205；一一对应=true |
| check-all.mjs | 0 | total=87 passed=71 failed=0 skipped=16 exit=0 |

本批开工前的总闸现状为 **84 项／68 过／0 失败／16 跳过**；本次为
**87 项／71 过／0 失败／16 跳过**——total 与 passed 各 +3，failed 仍为 0，
新增的三条即 miss-world3／miss-mem3／miss-safety3 各自的机检脚本。
**跳过数 16 未变**，跳过清单逐条由 `check-all.mjs` 输出（自身递归 1 条、
含 `child_process`／`spawn` 5 条、含写操作 10 条）。

## 4. 九条本批新增模块的产物确认

`tsc` 后下列产物文件均存在（本单写域 `app/dist/**`）：

- `dist/core/world/preset-sides.js`（miss-world3 A）
- `dist/core/world/event-pool.js`（miss-world3 B）
- `dist/core/world/periodic.js`（miss-world3 C）
- `dist/core/memory/schema.js`（miss-mem3 A）
- `dist/core/memory/write-pipeline.js`（miss-mem3 B）
- `dist/core/memory/natural-forgetting.js`（miss-mem3 C）
- `dist/core/protection/no-route-removal.js`（miss-safety3 ①）
- `dist/core/protection/hidden-backup.js`（miss-safety3 ②）
- `dist/core/protection/death-archive-read-gate.js`（miss-safety3 ③）

## 5. 未决项

- **本单未清 `outDir`**：`app/tsconfig.build.json` 的 `outDir=dist` 未配 `clean`，
  构建不会删旧产物。本次 `check-dist-sync` 报"孤儿 0"，但其口径是"构建后核对"，
  **不能替代"构建前清目录"**。是否需要改成先删 `dist` 再构建，属于构建配置口径，
  本单不自行改（不在写域、且不是本单授权范围），**待所有者裁**。
- 本单**未验证**其余各批机检在"非总闸口径"（即多进程／写盘脚本）下是否通过——
  那些被 `check-all.mjs` 跳过，跳过不是通过。
- 本单只跑构建与总闸，未做任何"无损失／不影响别处"的断言——那属核验方。

## 6. 指纹

SEAL 口径（沿用 miss-safety3 的约定）：**SEAL 行之外全文的 sha256**。
故 SEAL 值在本行下方给出，其计算输入**不含**该行本身，可离线复算。

SEAL = 98814641b156df90afb3bfbe2058aa2f54a7be61cc76d1295a044b1391cd9ccf  （本行之外全文 sha256；报告大小 3298 B）
