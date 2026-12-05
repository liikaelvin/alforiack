# dsh-xinyun-doorbell —— 门铃

> 不是 worker。它只做两件事：**把一句话以普通用户消息送进一个已存在的会话**；**取回那个会话最后一条回话**。
> 依据：`team/spec-work-detach.md` §二／§三 ＋ `team/DECISIONS-xinyun.md` #81。
> 所有者口径：「就像是她作为一个人在使用DSH」——她说的那句话到达那个会话的方式，与用户对它说话完全相同。

## 端点

| 方法 | 路径 | 入参 | 回执 |
|---|---|---|---|
| POST | `/handoff/say` | `{sessionId, text}` | `202 {accepted:true, baseline}`（`baseline`＝送话前那条回话的原文） |
| GET | `/handoff/reply?sessionId=` | — | `200 {reply, isNew}`（`isNew`＝与 baseline 不同 ⇒ 这才是这一轮新写的） |
| GET | `/handoff/debug` | — | 只报绑定与「有没有 token」，**不打印 token** |

缺 `sessionId`／`text` ⇒ `400`（不拿空 id 去敲别人的会话）；token 给了就必须带，否则 `401`。

## 为什么带 `baseline`

「会话最后一条回话」本身分不清是哪一轮写的。上一版 worker 就在这儿把**上一件活**当成**这一件**（实测 `elapsedMs=169`）。
所以送话前先记下当时那条的原文，取回话时与它比：一样 ⇒ `isNew:false`。

## 装之前：把占位符换成本机路径

`cordis.patch.yml` 里两行是**占位符**（`<产品目录>`），装到哪台机器就换成哪台的真实路径：

```yaml
callbackUrlFile: <产品目录>/product/state/window-url.txt   # 例：D:/xinyun/product/state/window-url.txt
handoffDir:      <产品目录>/app/runtime/handoff            # 例：D:/xinyun/app/runtime/handoff
```

**为什么不在代码里算出来**：这份文件是给 DSH 插件系统读的（不是产品自己读的），
它不知道产品装在哪；写死本机路径会让别人拷过去直接失效。所以给占位符 + 装时要改。

## 安装（**未执行，需所有者点头**）

1. ~~把本目录复制到 `~/.dsh/profiles/desktop/node_modules/dsh-xinyun-doorbell/`~~
   **2026-11-28 已复制**（只动这一个插件目录；`host.js`／`cordis.patch.yml`／`package.json` 与源同哈希，
   部署副本里的 `_check/sim.mjs` 实跑 `RESULT: ALL OK`）；
2. 在 profile 的 `package.json` 里加依赖与 bundle 选择（照 `dsh-wechat-plugin` 的写法）：
   ```json
   "dsh-xinyun-doorbell": "file:<本目录绝对路径>"
   ```
   并把它加进 `dsh.profile.bundles`；
3. 重载宿主（重启会断当前对话，挑时间）。

## 回滚

删掉 `node_modules/dsh-xinyun-doorbell` 目录、删掉 `package.json` 里那一行依赖与 bundles 里那一项，重载。

## 边界

- **不建会话**：`sessionId` 必须已经存在（用户提前指定）；
- **不设 preset**、不写协议、不产生人格、不碰她的数据、没有任务生命周期；
- 端口 `19390`（与已删除的 worker 19388／scribe 19389 都不重合）。
