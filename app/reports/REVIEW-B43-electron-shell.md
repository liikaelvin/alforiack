# REVIEW-B43 · 桌面独立窗口（Electron 借壳失败 ⇒ 改 Edge `--app` 起步）

> 依据：`team/DECISIONS-xinyun.md` #76（所有者选乙：Electron 壳）、#80（本单结论）。

## 一 · 先说结论

```
「借 DSH 的 Electron 运行时」这条路**技术上不可行**（三次对照实验，见 §二）
   ⇒ 已交付可用的「双击 = 独立窗口」：启动器 + 系统 Edge 的 --app 窗口（无地址栏、无标签页、独立任务栏图标）
   ⇒ Electron 换芯留待有了真 electron 运行时（本机 registry 不通）再换，换的只是「开窗口」那一段
```

## 二 · 三次对照实验（都是秒退、无输出、退出码 `-2147483645` = 0x80000003）

| # | 实验 | 结果 |
|---|---|---|
| 1 | 复制 `E:\AI` 运行时 ＋ 我们的 `resources/app`（目录形式） | 秒退，无日志 |
| 2 | 同上 ＋ 我手写的 `resources/app.asar`（`app/scripts/pack-asar.mjs` 生成） | 秒退，无日志 |
| 3 | **完整复制 1,015 MB** ＋ 最小 asar（2 个文件，main 只写一个标记） | 秒退，**连标记都没写** ⇒ main 未执行 |

⇒ 不是缺文件、不是 asar 格式错、不是 `OnlyLoadAppFromAsar` 保险丝（那个字符串在所有 Electron 里都有）。
**结论：该 exe 在 `E:\AI` 之外拒绝启动（路径绑定／启动器行为）。**

## 三 · 已交付的启动器（`product/启动.bat` → `product/desktop/launch.mjs`）

```
① 选空闲端口（8099 起顺延）
② 起后端 product/app/dist/cli/serve.js（用成品自带 node.exe），日志 → product/app/runtime/logs/main.log
③ 等 /health（20s）；不通 ⇒ 打印 E-BACKEND-DOWN ＋ 一句人话，退出（不白屏）
④ 起一个**只读静态页服务**（后端只给 API，不给页面；页面目录 product/ui）
⑤ 开 Edge --app 独立窗口：标题「心云」、1100×760、无地址栏／无标签页、独立 user-data-dir
⑥ 按**窗口标题**轮询判存活（不信子进程退出：Edge 会把手上的请求交给已有实例后自己退出）
   窗口消失 2 次采样 ⇒ 杀后端 ＋ 关静态服务 ⇒ 退出（不留僵尸）
```

## 四 · 实测读数（Lead 亲手跑）

```
窗口标题           心云（改前是 127.0.0.1_/ui/create.html —— 因为页面 404，见 §五）
端口               8099 后端 ／ 8100 页面服务，均监听
页面 create.html   HTTP 200 / 82,517 字节；<title>心云</title>
design-tokens.css  HTTP 200 / 5,676 字节
后端 /health       HTTP 200
关窗后             8099 空闲、8100 空闲、「心云」窗口消失
日志尾部           收尾：窗口已关闭 ／ 后端退出：code=null signal=SIGTERM
```

## 五 · 过程中的两个真实发现（都已修）

```
① 页面 404：后端**不提供页面**（只给 API）⇒ 窗口里原本是 404 页，标题才显示成 URL
   ⇒ 启动器加了一个静态页服务（只服务 product/ui，路径逃逸回 403）
② 进程退出 ≠ 窗口关闭：Edge 复用同 profile 的既有实例时，新进程立刻退出
   ⇒ 改成按窗口标题轮询
```

## 六 · 建档链的边界（如实登记）

```
经 API 实测：/init/archive 200 ／ /init/compile 200 ／ /init/profile 200
            /init/confirm 500 handler-failed
  原因原文：「[init-snapshot] 断面不存在（app/runtime/snapshot.json）：初始化必须先落骨架断面
            （POST /init/confirm 的提升）」
⇒ 建档的「草稿 → 确认」那一步依赖建档页产生的 draft（七屏 1–4 的 bits／gains），
  纯 API 客户端缺这一步；**页面里有这一步**，所以正常使用路径不受影响
⇒ 待办：若要让"纯命令行也能建档"，需要补 draft 的构造（未做，已登记）
```

## 一句话

**双击 `product/启动.bat` 现在会得到一个标题为「心云」的独立窗口，后端随开随起、关窗随停；Electron 换芯等真 electron 到位再换。**

---

## 七 · 端到端验收（Lead 亲手跑，2026-11-25）

按建档页**真实载荷**（`blocks`／`world`／`preset.bits`／`archive`／`prose` → compile → confirm）走一遍，再说话：

```
① /init/archive  ⇒ 200
② /init/compile  ⇒ 200
③ /init/confirm  ⇒ 200   initSnapshot.completed=true（initParams.written=false：本轮没走 /init/profile）
④ /init/state    ⇒ confirmed=true
⑤ /turn          ⇒ 200   她：「回来啦。\n\n路上顺利吗？」
```

**上一版报告里"纯 API 卡在 confirm"的结论已被推翻**：它需要的是 `archive`（死档案表单：name／self_claim／birthday／user_name／user_gender／user_birth_month）
与 `preset.bits` 一起进 draft。补上这两样即 200。

**过程中两个真实的坑（值得记）：**

```
① birthday 不许是未来日期（服务端按真实钟判：2026-11-26 > 今天 2026-11-25 ⇒ 抛）
② confirm 的错误信息很具体（「草稿缺 archive」「字段 birthday 日期越界」）—— 这正是 #78 说的
   "reason 进日志、用户面只给码"的价值：排查时看日志，用户面不被吓到
```

**至此 ③ 的验收项全部满足：双击 = 独立窗口（标题「心云」）／能建档／能对话／关窗无残留。**
