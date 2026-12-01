# 版本库使用说明（心云）

> 2026-12-01 建立。此前仓库只有一个 2026-10-16 的基线快照（`87349b6`），
> 之后到 12-01 的全部工作没有历史；本文件说明从此以后怎么用，避免又回到"改了什么不知道、坏了退不回"。

## 一、收什么、不收什么

**收**（产品范围内）：

- `app/`：`src`、`data`、`scripts`、`selfcheck`、`verify`、`reports`、`testkit`、`viz`、`package.json`、`pnpm-lock.yaml`、两份 tsconfig
- `team/`、`docs/`、`prompts/`、`theory/`
- `phone/` 源码（apk 源、build 脚本；`out/` 不收）
- `dsh-plugins/`（角色引擎插件源码）
- `product/desktop/*.mjs`、`product/desktop/_check/`、`product/desktop/handoff-plugin/`、`product/启动.bat`
- 根目录的中文设计文档、`AGENTS.md`

**不收**（`.gitignore` 是唯一权威）：

- `product/` 其余部分：成品、`archives/`（个人档案）、`state/`（含登录 token）、`runtime/`、`kernel/`、`app/dist`、`app/runtime`
- 构建产物：`app/dist`、`app/.h*-dist-before/`
- 临时/归档/参考/其它项目：`_tmp`、`_verify`、`_asar`、`_out`、`_ref`、`_tools`、`_models`、`_备份`、`archive`、`归档`、`_杂项`、`.toolchain-phone`、`user-files`、`harness`、`dsh-docs`、`maogai`、`fh6-*`、`mousejump`、`font-probe`、`eqapo-rollback`、`lan-anan-plugin`
- 大文件与杂项：`*.zip`、`*.log`、`*.tmp`、`*.bak`、`app/verify/out/`、`team/ui/_snap/`、`app/data/turn-local-*`

**改范围**：只改 `.gitignore`；改完 `git status` 复核，确认没有把大文件或 token 带进来。

## 二、第一次快照

- 提交：`snapshot: 2026-12-01 现状（记忆 v2 代码完成、成品未重建）`
- 标签：`snapshot-2026-12-01`
- 之前的基线：`87349b6`（2026-10-16），可用来做"十月中旬 vs 现在"的大对比，但它不是一路开发的历史。

## 三、日常用法（三条）

1. **看改了什么**
   ```bash
   git status
   git diff --stat        # 未暂存的改动
   git diff --cached --stat  # 已暂存、下次提交会包含的
   ```

2. **存档**（每完成一件就做一次）
   ```bash
   git add -A
   git commit -m "一句话说清这次做了什么"
   ```

3. **动风险大的改动前先留名**
   ```bash
   git tag 改前-<这件事>
   ```

4. **提交后同步到 E 盘镜像**（另一块独立硬盘）
   ```bash
   git sync        # 等价于 git push --mirror backup
   ```

## 四、回退

| 想做什么 | 命令 |
|---|---|
| 看历史 | `git log --oneline` |
| 退回**一个文件** | `git checkout <提交或tag> -- <路径>` |
| 找回误删的文件 | `git checkout <tag> -- <路径>` |
| 整棵树退回某个点 | `git reset --hard <tag>`（**会覆盖未提交的改动**，先 `git status`） |
| 看某次提交改了什么 | `git show <提交>` |

> `reset --hard` 是唯一会动你工作区文件的命令；执行前先说清回到哪个点、会覆盖什么。

## 五、注意事项

1. **不要把 `product/` 的运行时、档案、token 收进来**：它们是个人数据，且体积以 GB 计。
2. **不要改 `core.autocrlf`**：当前是 `true`（由 DSH 自带的 git 配置给），改了会出现"全库都改了"的假差异。
3. **DSH 每轮会对工作区做快照（`git add`）**，与手动提交不冲突；提交前用 `git status` 看清暂存了什么。
4. **备份是镜像，不是自动同步**：本机 commit 后记得 `git sync`；E 盘那个裸库坏了不影响本机，反之亦然。
5. **提交信息用一句话说清"改了什么/为什么"**，不要写"update"。
