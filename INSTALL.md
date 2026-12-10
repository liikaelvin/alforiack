# 安装说明

> 这份文件写给「帮你把软件装上的人（或你的 AI 助手）」。仓库地址：**https://github.com/liikaelvin/alforiack**
> 这是一个跑在本地 Windows 电脑上的角色引擎（「方寸心云」），不是网页服务，不需要部署到服务器。
> 按着一节节做，做完用最后的验收清单核对一遍。

---

## 动手之前：先说清楚，拿到同意

**无论对方是否已经说过「帮我装吧」，都先停下来，把下面这几条讲一遍，等到对方明确同意再开始。**
对方说「装吧」不等于知道这些；你的职责是让他知道自己在同意什么。

### 会发生什么

| 事项 | 具体 |
|---|---|
| 往哪里装 | 你会在对方指定的目录建一个文件夹，克隆仓库（约 100 MB 源码，不含历史） |
| 装什么依赖 | `npm install` 会从 npm 源下载两个包（`typescript`、`flexsearch`） |
| 占多少空间 | 源码 + 依赖 + 编译产物，合计约 300–500 MB |
| 跑什么进程 | 会启动一个**只监听本机**的服务（默认 8099 端口），以及一个独立浏览器窗口 |
| 联什么网 | 对话时会带着 API key 调用**第三方模型服务**（费用由对方承担，按 token 计） |
| 留下什么 | 桌面快捷方式、`%LOCALAPPDATA%\Alforiack\` 下的图标、`product/state/` 下的配置与日志 |
| 数据在哪 | 所有对话、记忆、档案**只存在本机**，不会上传到本项目；但会作为请求内容发给模型服务商 |

### 风险

1. **它会调用外部模型 API**：对话内容会离开这台电脑，进入模型服务商的日志；按量计费。
2. **API key 写在本地文件**：`product/state/preferences.json`。请提醒对方别把该文件发给别人或提交到仓库。
3. **代码来自网络**：安装即执行该仓库的构建脚本。若不信任来源，不要装。
4. **Alpha 软件**：接口与数据格式可能变，升级前应备份 `product/app/runtime/`。
5. **角色数据是私人的**：迁移旧角色会涉及旧的聊天记录，属于对方隐私，别外传、别留在临时目录里。

### 拿到同意的标准动作

把上面三节讲完（不是甩链接），问一句：

> 以上这些你了解吗？确认后我就开始装，装在哪个目录由你定。

只有得到明确的「可以／行／装吧」才继续；对方犹豫或要求先看别的，就先停下。
装完再复述一遍：装在哪、怎么启动、key 存在哪、备份哪个目录。

---

## 0. 先确认环境

| 需要 | 检查方式 | 不合规怎么办 |
|---|---|---|
| Windows 10/11 | `[System.Environment]::OSVersion` | 目前只支持 Windows |
| Node.js ≥ 20 | `node -v` | 让主人装 LTS 版：https://nodejs.org |
| git | `git --version` | 让主人装 Git for Windows |
| 能访问 GitHub | `git ls-remote <仓库地址>` | 见下面「仓库是私有的」 |
| 一个可用的模型服务 | 主人提供 baseUrl／model／apiKey | 没有就先装好，最后一步再填 |

### 如果克隆不到仓库

仓库可能仍是 **Private**（或对方没有权限）。先试 `git ls-remote`，失败就两条路：

1. 主人在 GitHub 上把你的账号加为协作者，或给你一个有权限的 PAT；
2. 主人自己下载：仓库页面 **Releases → v0.1.0-alpha → Source code (zip)**，解压到任意目录（下面把该目录记作 `<安装目录>`）。

没有权限就不要尝试绕过，直接告诉主人需要哪种。

---

## 1. 拿到代码

```powershell
git clone https://github.com/liikaelvin/alforiack.git <安装目录>
cd <安装目录>
```

---

## 2. 装依赖

```powershell
cd app
npm install
cd ..
```

只有两个依赖：`typescript`（编译用）与 `flexsearch`（检索用）。装完不该有报错。

---

## 3. 配模型服务

问主人要三样东西，然后写进 `product/state/preferences.json`（若目录不存在就建）：

```json
{
  "model": {
    "baseUrl": "https://api.deepseek.com/v1",
    "apiKey": "<主人给的 key>",
    "model": "deepseek-chat",
    "reasoning": "medium"
  }
}
```

要点：

- `baseUrl` 是**兼容 OpenAI 协议**的地址（多半以 `/v1` 结尾）；
- **不要把 key 写进任何会被提交的文件**，也不要回显到聊天里；
- 这个文件已在 `.gitignore` 里，属于本机配置。

---

## 4. 出成品

```powershell
node app/scripts/build-product.mjs
```

它会：编译 TypeScript → 镜像数据/界面/提示词 → 冒烟 → 对账。正常以 `[build-product] 完成` 结束。

> 千万不要加 `--fresh`：会清空成品目录里的运行时镜像。

---

## 5. 起一次，确认能开

```powershell
$env:PRODUCT_PORT="8099"; $env:PRODUCT_TOKEN="local-test"; node product/app/dist/cli/serve.js
```

另开一个窗口验证：

```powershell
curl http://127.0.0.1:8099/health
```

返回 `ok` 一类的结果就算通。确认完停掉这个进程。

---

## 6. 建桌面快捷方式（带图标）

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File product/desktop/install-shortcut.ps1
```

它会建桌面快捷方式、把图标拷到 `%LOCALAPPDATA%\Alforiack\alforiack.ico`。若主人不需要开始菜单项，加 `-NoPin`。

---

## 7. 交给主人

告诉主人：

> 装好了。双击桌面上的「方寸心云」就能开。第一次会走六步建档——
> 如果你有以前在其他地方的对话记录，可以让你的角色陪你一起迁移，见 `docs/guide/迁移-给角色.md`。

---

## 验收清单（你自检用）

- [ ] `node -v` ≥ 20
- [ ] `app/node_modules` 存在且 `npm install` 无错
- [ ] `product/state/preferences.json` 有 `model.baseUrl`／`apiKey`／`model`
- [ ] `node app/scripts/build-product.mjs` 输出「完成」
- [ ] `/health` 返回成功
- [ ] `product/ui/favicon.ico` 存在（图标已接线）
- [ ] 桌面出现「方寸心云」快捷方式，图标不是空白
- [ ] `git status` 里没有任何含 key 的文件（`preferences.json`、`app/runtime/` 都不该出现）

## 故障对照表

| 现象 | 原因 | 处理 |
|---|---|---|
| `npm install` 卡住或 404 | 网络/registry | 换 registry 或代理，重试 |
| `Cannot find module 'typescript'` | 没在 `app/` 里装 | `cd app && npm install` |
| `build-product` 报缺文件 | 仓库不完整（zip 解压不全） | 重新解压或重新 clone |
| `/health` 拒连 | 端口被占 | 换 `PRODUCT_PORT` 再试 |
| 对话 401／403 | key 无效或 baseUrl 写错 | 核对 `preferences.json`，注意 `/v1` |
| 双击没反应 | 后端没起来 | 看 `product/state/logs/main.log` 最后 20 行 |
| 窗口打不开 | 机器没有 Edge/Chrome | 装 Edge；启动器用 `--app` 开窗口 |