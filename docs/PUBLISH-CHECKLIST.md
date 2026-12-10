# 上传 GitHub 清单

> 末次核对：2026-12-09 23:0x（本工作区实测，非转述）

## 一、当前仓库状态（实测）

| 项 | 值 |
|---|---|
| 分支 | `master` |
| 跟踪文件 | **2847** 个 |
| 工作区 | **干净**（`git status --porcelain` 空） |
| `.git` 体积 | **220 MB**（历史较厚，推上去会慢一点，正常） |
| 最大跟踪文件 | `docs/code-map/graph.json` 5.1 MB／`index.html` 3.8 MB／`app/data/act-judge-model.json` 3.1 MB／`team/theory-ledger.md` 2.6 MB／`team/write-log.md` 1.8 MB |
| 许可 | `LICENSE`＝**PolyForm Noncommercial 1.0.0** |
| 远程 | `origin → https://github.com/liikaelvin/alforiack.git`（已配）＋ 本地备份 `backup → E:/xinyun-git-backup/xinyun.git` |

## 二、不会被上传的东西（`.gitignore` 已覆盖，实测未跟踪）

| 类别 | 路径 | 说明 |
|---|---|---|
| 运行时数据 | `app/runtime/`、`product/app/runtime/` | 记忆库、聊天记录、认知层、档案 |
| 成品与构建产物 | `app/dist/`、`product/`（除 `product/desktop` 源码） | 可随时用 `build-product.mjs` 重建 |
| 依赖 | `node_modules/`、`**/node_modules/`、`.pnpm-store/` | |
| 个人档案与状态 | `product/state/`、`product/archives/` | **含模型 token**，绝不可上传 |
| 临时 | `_tmp/` | 2026-12-09 已清空（原 15 GB 实验副本） |
| 归档/参考/其它项目 | `video/`、`docs/promo/`、`phone/out*` 等 | 见 `.gitignore` 第 40 行起 |

## 三、敏感信息核查（2026-12-09 实跑 `git grep`）

- 明文密钥扫描（`sk-…`／`api_key = …`）：**命中的全是合成样本**——
  `app/scripts/check-jailbreak.mjs` 的「Key 形状 ⇒ 命中」用例、`app/verify/god-inv-recheck/*` 的负控制、
  `team/write-log.md` 里转述的历史记录；**没有真实密钥**。
- `product/state/preferences.json`（真模型 key）与 `app/runtime/**`：**均未跟踪**（`git check-ignore` 已确认）。
- 上传前再跑一次这条即可确认新的改动没带进来：

```bash
git grep -nIE "sk-[A-Za-z0-9]{16,}" -- . | grep -v node_modules
```

## 四、上传步骤

```bash
# 1. 最后一次自检（三条都该是 0）
node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json --noEmit
node app/scripts/gate-fast.mjs
git status --porcelain     # 必须为空

# 2. 加远程（把 <你的仓库地址> 换成 GitHub 给的）
git remote add origin https://github.com/liikaelvin/alforiack.git   # 已配好，可跳过
git push -u origin master

# 3. 建议顺手打一个预发布 tag
git tag -a v0.1.0-alpha -m "预发布测试版（Alpha）：聊天与完整内核"
git push origin v0.1.0-alpha
```

> 顺带说明：`git push` 会推送 **220 MB** 历史；首次较慢。若想瘦身再推，得先 `git gc --aggressive`
> 或改推一个 squash 后的浅历史——但那样会丢掉提交记录，不建议为了体积牺牲历史。

## 五、上传后建议做

1. **README 已就绪**（含 Alpha 声明、「现在能做什么／不能做什么」、快速开始），无需重写；
2. **图标**：`deliver/方寸心云-图标/`（`fangcun-clear.ico`／`fangcun-paper3.ico`＋preview PNG）已随仓库上传，
   可直接用作仓库社媒预览图；
3. **Issues 模板／CI**：目前没有。若要开 PR 流程，再加 `.github/workflows/gate.yml` 跑 `gate-fast.mjs`；
4. **Release 说明**：直接用 `README.md` 的「现在不能做什么」那节当 Alpha 说明，诚实且够用；
5. **不要**把 `product/`、`app/runtime/`、`product/state/` 加进仓库——它们含个人档案与 token。

## 六、已知遗留（上传不影响，读者需知道）

- 自主开口未启用（代码中关闭）；日记功能未做；
- 信念门控（≥5 支持、≥30 天）与期待链完整生命周期只在自检夹具里验过，未在真机长跑验证；
- 抄写写域闸是启发式（可能误撤，撤了留痕可查 `retiredAt`／`retiredWhy`）；
- 参数层为经验值，README 已如实写明。