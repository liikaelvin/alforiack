# 外部做法调研 · 插件运行时（热插拔生命周期／隔离边界／存档绑定）

- **编号**：`team/research/plugin-runtime-01.md` ｜ **任务**：task-9 ｜ **产出日**：2026-10-12
- **文件性质**：**团队新资产**（`team/research/**`）；**不是旧资产**，**不受 R-003 禁读限制**（依据 `team/external-ref-policy.md` §六 第 1 条：目录内文件头须作此声明）。
- **办法来源**：`team/external-ref-policy.md`（**L-45 已采纳为团队规范**）；引用效力见其 **§四**。
- **外部文献的地位**：**只作做法参照，不得当作本库权威判据**（L-45）。**判据只能由本库文档自己定。**
- **文献原文不进库**：本文件只存**结论 ＋ 出处 ＋ 等级**；"做法要点"一律是**转述**，不抄原段落。
- **本文件不做的事**：不裁定产品设计（"要不要这么办、算不算数"归 Lead／所有者，L-49）；不写"文献这么说所以我们对了"（`external-ref-policy` §六 第 4 条）。

---

## §0 · 检索口径（R-008）

- **检索日**：2026-10-12（本机 `date` 实测 **19:06:30**）。
- **工具**：`web_search` ＋ `web_fetch`（抓 HTTP 正文）。**来源全部在工作区之外**；本文件不使用本库任何文件作为外部做法的依据。
- **查询词（逐条登记）**：
  1. `VS Code extension activate deactivate dispose subscriptions lifecycle`
  2. `WordPress plugin activation deactivation hooks uninstall.php cleanup`
  3. `Eclipse OSGi bundle lifecycle Activator start stop uninstall`
  4. `Obsidian plugin onload onunload disable uninstall`
  5. `VS Code extension host process isolation extension sandbox`
  6. `Figma plugin sandbox iframe QuickJS realm isolation`
  7. `Chrome extension manifest v3 permissions host_permissions isolation`
  8. `capability based plugin isolation permission whitelist design`
  9. `OSGi bundle lifecycle states INSTALLED RESOLVED STARTING ACTIVE STOPPING UNINSTALLED`
  10. `Figma plugin sandbox iframe QuickJS access to DOM network documented`
  11. `Factorio save file required mods missing mods warning load`
  12. `RimWorld save mod list mismatch missing mods warning`
  13. `Minecraft save missing mods registry error load world`
  14. `Bethesda Skyrim save game content no longer present missing plugin warning`
  15. `RimWorld wiki save file mods list stored in save missing mod warning`
  16. `Obsidian unload plugin clear intervals registered resources memory leak`
  17. `Chrome extension permissions declare host_permissions optional permissions user consent`
  18. `Minecraft wiki loading world missing mods registry`
- **正文取到并用于方法条目的出处 URL**（**口径＝行项数**；重复 URL 只列一次）：**改前＝8 行项（原写「9 条」为计数误，本次一并更正）→ 改后＝9 行项**（新增 WordPress，见第 9 项）：
  1. `https://code.visualstudio.com/api/get-started/extension-anatomy`
  2. `https://code.visualstudio.com/api/advanced-topics/extension-host`
  3. `https://mintlify.wiki/obsidianmd/obsidian-api/concepts/plugin-lifecycle`
  4. `https://mintlify.wiki/obsidianmd/obsidian-api/api/component`
  5. `https://docs.osgi.org/javadoc/r4v401/org/osgi/framework/Bundle.html`
  6. `https://developers.figma.com/docs/plugins/how-plugins-run/`（原 `https://www.figma.com/plugin-docs/how-plugins-run/` 302 到此）
  7. `https://wiki.factorio.com/Mods`
  8. `https://www.gameserverkings.com/knowledge-base/minecraft/error-missing-mods-in-world/`
  9. `https://developer.wordpress.org/plugins/plugin-basics/activation-deactivation-hooks/`（**正文经该站 REST API 取到**，取件路径见 P1-8）
- **只取到 URL／标题、正文未取到**：见 **§6**（**2 条**）；**不计入方法条目**。
- **计数（口径＝本文件 §1～§3 的"方法条目"，不含 §6 的取件失败项）**：**条目 18→19**（task-18：原在 §6 的 **WordPress hooks** 复取成功 ⇒ 升【查到】并计入 §1 为 **P1-8**）；**【查到】17→18 ／【推断】1 ／【仅书目】0**；**无 URL 条目 0**。
- **等级定义（本文件内统一）**：
  - **【查到】**＝所引页面**正文已取到**，要点为转述；
  - **【推断】**＝正文未直接给出、由已取到的多处材料推得（R-012 下只能进推断栏）；
  - **【仅书目】**＝只有书目／URL、正文未取到。
- **四类标注的使用说明（透明起见）**：凡"外部做法我们决定**不采用**"的，标 **自有** 并写明理由（源做法只作对照物）；**本文件【纠错】＝ 0 条**——没有发现可用一句事实性错误指认的文献内容，不为凑类别硬标。

---

## §1 · 第一块：运行中装／卸（热插拔）的成熟做法

### P1-1 装载与卸载是**一对显式入口**（disable／uninstall 也会走到卸载钩子）
- **做法要点（转述）**：扩展本体导出两个函数：一个在"激活事件"发生时执行装载，另一个在扩展被关闭／禁用／卸载前执行清理。官方说明里"清理"不是可选项的语义——凡需要在关闭、禁用或卸载时做动作，就用这个卸载函数。
- **出处**：VS Code Extension Anatomy `https://code.visualstudio.com/api/get-started/extension-anatomy`（"Extension Entry File"节）；Obsidian Plugin Lifecycle `https://mintlify.wiki/obsidianmd/obsidian-api/concepts/plugin-lifecycle`（`onload()`／`onunload()`／`onUserEnable()`）。
- **证据等级**：【查到】
- **与正典的关系**：**采纳**——"装卸配成一对显式钩子"直接可用；正典侧若只写"能装"，本条的贡献是把"卸"补成对称入口。
- **落点**：`team/spec-poststage.md`「功能模块隔离与插件环境」节（节名见 `team/INDEX.md` **L42**；**精确节号未核，见 §5 说明**）。
- **我们改了什么＋理由**：直接采纳，未改造。理由：与"手机 App 随时下载／随时卸载"的方向同向，不需要适配。

### P1-2 卸载要走**完整停止序列**，且"停不干净"也要继续停完
- **做法要点（转述）**：宿主的生命周期是一个显式状态机（已安装／已解析／启动中／活动中／停止中／已卸载）。停止一个活动的单元时按固定次序做：置"停止中"→ 通知监听者 → 调用该单元的停止钩子 → **反注册它登记过的服务** → **释放它占用的服务** → **移除它登记的监听者** → 置回"已解析"。**即使停止钩子抛异常，其余清理步骤仍必须执行完**，最后才把异常报出去。
- **出处**：OSGi `Bundle` `https://docs.osgi.org/javadoc/r4v401/org/osgi/framework/Bundle.html`（状态常量段、`stop()` 方法详述）。
- **证据等级**：【查到】
- **与正典的关系**：**采纳**——"停止序列固定、且异常不中断清理"可直接作为宿主实现的验收形态。
- **落点**：`team/spec-stage9.md`（阶段 9 规格：功能模块层，见 `team/INDEX.md` **L40**）＋ `team/spec-poststage.md`「功能模块隔离与插件环境」节。
- **我们改了什么＋理由**：直接采纳，未改造。

### P1-3 "登记即释放"：注册类调用统一进清理表，卸载时一次反注册
- **做法要点（转述）**：两套生态都把"注册"变成"登记到清理表"：一套在装载函数拿到的上下文里把所有可释放对象推进一个**订阅表**（数组），框架在停用时统一释放；另一套给组件基类一批"注册××"方法（注册事件、注册 DOM 事件、注册定时器、挂子组件／移子组件），并说明基类的生命周期负责**自动清理**。
- **出处**：VS Code Extension Anatomy（`context.subscriptions.push(disposable)`）`https://code.visualstudio.com/api/get-started/extension-anatomy`；Obsidian Component `https://mintlify.wiki/obsidianmd/obsidian-api/api/component`（`register()`／`registerEvent()`／`registerDomEvent()`／`registerInterval()`／`addChild()`／`removeChild()`）。
- **证据等级**：【查到】
- **与正典的关系**：**升华**（改造点见下）。
- **落点**：`team/spec-stage9.md`（宿主侧清理口径）＋ `team/spec-poststage.md` 同节。
- **我们改了什么＋理由**：**改造点＝"清理"不等于"抹掉痕迹"。** 外部做法把清理做成"静默反注册就结束"；本项目要的是**卸载后状态可复核**（哪一项被反注册、是否还有残留）——理由：本产品**没有读档重来**，任何"悄悄不见了"的东西都会与"发生过的事算数"冲突，所以清理必须留下可核对的记录，而不是只保证内存干净。**这是有意改造，不是原样照搬。**

### P1-4 卸载的资源回收：宿主负责移除单元**及其持久存储区**
- **做法要点（转述）**：卸载一个单元的步骤是：先按停止序列停掉（若正在活动）→ 置"已卸载"→ 通知卸载事件 → **移除该单元、以及宿主为它提供的持久存储区**。规范同时限定：被卸载对象是"僵尸"，只能被内省，不能再被使用。另有"更新"语义：更新前先停，装不上新版本时**恢复原版本**。
- **出处**：OSGi `Bundle`（`uninstall()` 与 `update()` 详述）`https://docs.osgi.org/javadoc/r4v401/org/osgi/framework/Bundle.html`。
- **证据等级**：【查到】
- **与正典的关系**：**采纳**——"卸载＝本体 ＋ 它为它保管的持久数据一起收走"是明确、可实现的形态；"更新失败恢复原版本"亦同。
- **落点**：`team/spec-stage9.md`（宿主与模块的持久数据归属）。
- **我们改了什么＋理由**：直接采纳"回收范围要写清"这一形态；**不采纳"无声收走"**（同 P1-3 理由）。

### P1-5 装载失败要**回滚到装载前状态**
- **做法要点（转述）**：启动一个单元时，若其启动钩子无效或抛异常，宿主必须把它**退回"已解析"状态**，并**反注册它已登记的服务、释放它已占用的服务、移除它已登记的监听者**，然后抛出失败异常；"更新"同理，装不上就恢复原版本。
- **出处**：OSGi `Bundle`（`start()` 步骤 8、`update()` 步骤 5）`https://docs.osgi.org/javadoc/r4v401/org/osgi/framework/Bundle.html`。
- **证据等级**：【查到】
- **与正典的关系**：**采纳**——"失败即回滚、且回滚有清单"可直接作为装载路径的判据形态。
- **落点**：`team/spec-stage9.md`（装载路径）。
- **我们改了什么＋理由**：直接采纳。**与 P1-3 的限制同读**：回滚的动作要能被事后核对。

### P1-6 惰性装载：不用的插件不装载
- **做法要点（转述）**：宿主允许扩展**声明激活条件**，并据此**惰性装载**——例如"某类文件被打开时才装载"，目的是不让扩展白白占用 CPU 与内存；官方把"不拖慢启动、不拖慢界面操作、不修改界面"列为宿主对扩展的约束目标。
- **出处**：VS Code Extension Host `https://code.visualstudio.com/api/advanced-topics/extension-host`（"Stability and Performance"节）；Extension Anatomy（Activation Events）。
- **证据等级**：【查到】
- **与正典的关系**：**采纳**（仅作参照做法；**是否采用属产品设计，不由本文件定**）。
- **落点**：`team/spec-poststage.md`「功能模块隔离与插件环境」节（**作为可选项登记，不写成要求**）。
- **我们改了什么＋理由**：未改造；**但加一条限制**：本项目里"惰性装载"是否与"她随时能感知到装的东西"兼容，属产品判断，**留给 Lead／所有者**。

### P1-7 **能不能真"卸掉代码"取决于运行时有没有隔离设施**（本条的判断性）
- **做法要点（转述＋归纳）**：有类加载器或独立执行宿主的生态，可以在不停整机的前提下把单元**真正停下并卸载**（状态机里存在"已卸载"这一终态）；而把插件当作一次性运行的脚本宿主，则用"本次运行结束"来收尾。⇒ 归纳：**"即时生效"在两个生态都成立，但"即时把代码从内存里拿走"只在有隔离设施的宿主里成立**；纯单进程脚本宿主通常只能做到"停用"，彻底卸载要等重启。
- **出处**：OSGi `Bundle`（`UNINSTALLED` 终态、`uninstall()`）`https://docs.osgi.org/javadoc/r4v401/org/osgi/framework/Bundle.html`；VS Code Extension Host（宿主可有 local／web／remote 多种运行时）`https://code.visualstudio.com/api/advanced-topics/extension-host`；Figma How Plugins Run（插件以一次运行收尾，宿主可代为关闭）`https://developers.figma.com/docs/plugins/how-plugins-run/`。
- **证据等级**：**【推断】**（三处正文都未直接写这句归纳）。
- **与正典的关系**：**自有**——这是我方据材料下的判断，不是外部结论；**登记供 Lead 裁，不写进正典正文**。
- **落点**：`team/spec-poststage.md`（若 Lead 采纳，宜写成"阶段 9 宿主需要的能力清单"）。
- **我们改了什么＋理由**：无改造对象；理由＝这条决定"即时生效"要落到哪一层（停用 vs 卸载），**不先定就得返工**。

### P1-8 「停用」与「卸载」是两件事：**临时数据** vs **永久数据**
- **做法要点（转述）**：插件有两个不同的钩子。**停用**时跑一个例程，清的是**临时数据**（缓存、临时文件与目录）；**永久删除**（插件选项、自定义表等）归**另一个钩子**。文档专门提示：这两个钩子常被混淆。
- **出处**：WordPress Plugin Handbook · Activation / Deactivation Hooks `https://developer.wordpress.org/plugins/plugin-basics/activation-deactivation-hooks/`。**取件路径（同源，R-038）**：原页正文被站点导航挤掉 ⇒ 改经**该站自己的 REST API** 取正文：`https://developer.wordpress.org/wp-json/wp/v2/plugin-handbook/10917?_fields=link,content`（由 `/wp-json/wp/v2/search?search=activation%20deactivation%20hooks` 定位；返回的 `link` 字段＝上述 canonical URL）。
- **正文关键句（逐字，1 句）**："On deactivation, plugins can run a routine to remove temporary data such as cache and temp files and directories."
- **证据等级**：【查到】（**task-18 复取结果：由 §6「未取到」升为方法条目 P1-8**）
- **与正典的关系**：**采纳**——"停用只清临时、永久删除另设一步"可作为"卸载时到底该动什么"的分类口径。
- **落点**：`team/spec-stage9.md`（宿主卸载清理口径）＋ `team/spec-poststage.md`「功能模块隔离与插件环境」节（与 P1-3／P1-4 同读）。
- **我们改了什么＋理由**：直接采纳分类口径。**该来源不背书什么**：它是**请求级宿主**（插件随请求装载），**不涉及"把代码从运行中的进程里即时卸下"**——不得用它支撑任何"进程内热卸载"主张。

---

## §2 · 第二块：插件与宿主核心的隔离边界

### P2-1 最小运行环境：沙箱里**不暴露宿主平台 API**
- **做法要点（转述）**：插件代码跑在一个**最小 JavaScript 环境**里，宿主明确**不向它暴露浏览器 API**（文档列举：网络请求、定时器、DOM 都不直接可用）；需要这些能力时，另开一个界面容器（iframe）去用，两边**只能靠消息传递**互通。网络访问还可按清单收紧：访问清单外域名会被拦下并报安全策略错误。
- **出处**：Figma How Plugins Run `https://developers.figma.com/docs/plugins/how-plugins-run/`（"Plugin environment"节）。
- **证据等级**：【查到】
- **与正典的关系**：**采纳**——"能力面按清单给、清单外一律不可用"可直接作为"隔离边界"的形态。
- **落点**：`team/spec-poststage.md`「功能模块隔离与插件环境」节；`team/spec-stage9.md`（api-surface 门）。
- **我们改了什么＋理由**：直接采纳。

### P2-2 分域：能力按域切开，域间只走**消息**
- **做法要点（转述）**：同一个插件被切成两个域——主线程域能读宿主文档（场景），但拿不到平台 API；界面域能拿平台 API，但读不到宿主文档；两个域**通过消息传递**交换数据。宿主也可以在插件运行期间随时让它结束。
- **出处**：Figma How Plugins Run `https://developers.figma.com/docs/plugins/how-plugins-run/`。
- **证据等级**：【查到】
- **与正典的关系**：**采纳**——"能力分域 ＋ 域间只走消息"是隔离边界的直接做法。
- **落点**：`team/spec-poststage.md` 同节。
- **我们改了什么＋理由**：直接采纳。

### P2-3 宿主把插件跑在**独立运行时**里，使插件不能拖慢或改动界面
- **做法要点（转述）**：宿主把扩展放进"扩展宿主"里跑，且存在多种运行时（本机 Node、浏览器 Web Worker、远程容器）；官方把"不让扩展影响启动速度、拖慢界面操作、修改界面"写成宿主的存在理由；扩展可声明偏向在哪一侧运行，宿主按配置与能力选址。
- **出处**：VS Code Extension Host `https://code.visualstudio.com/api/advanced-topics/extension-host`。
- **证据等级**：【查到】
- **与正典的关系**：**采纳**（形态）＋ **升华**（选址口径改造）。
- **落点**：`team/spec-poststage.md` 同节；`team/spec-ui.md` §6 C5（"本地界面"判定口径）——**该口径由 Lead 已裁，本文件只作参照，不改动它**。
- **我们改了什么＋理由**：**改造点＝本产品只要本机一侧。** 外部做法因为要覆盖远端／网页而有多套宿主选址；本产品已裁"进程在本机、窗口在本机、不监听对外端口"⇒ 选址维度**不适用**，只保留"插件不拖慢／不改动界面"这一层。理由：多出来的选址维度会把简单问题变成配置问题。

### P2-4 权限声明 ＋ 逐操作能力门
- **做法要点（转述）**：宿主对每个单元维护权限集合，并**逐个敏感操作**检查：启动／停止／卸载要"生命周期"权限，取元数据要"元数据"权限，取资源／装载类要各自权限；调用者没有相应权限时抛安全异常。文档还说明：单元与其内嵌资源属于同一个保护域（即资源不单独放行）。
- **出处**：OSGi `Bundle`（`hasPermission()`、`start()`／`stop()`／`uninstall()`／`getHeaders()`／`getResource()`／`loadClass()` 各自的 `SecurityException` 条件）`https://docs.osgi.org/javadoc/r4v401/org/osgi/framework/Bundle.html`。
- **证据等级**：【查到】
- **与正典的关系**：**采纳**——"按操作设门、默认拒"的形态可直接用；与 `manifests` 式"声明式权限清单"（浏览器扩展生态另有此路，正文未取到，见 §6）属同一族。
- **落点**：`team/spec-stage9.md`（api-surface 门）＋ `team/spec-poststage.md` 同节。
- **我们改了什么＋理由**：直接采纳形态；**权限清单的具体内容不在此定**（属设计，归 Lead／所有者）。

### P2-5 "只经一个接口面"：产出通过**注册**进入宿主，宿主可枚举
- **做法要点（转述）**：插件不直接改宿主内部状态，而是**注册**：一套生态通过服务注册表把能力登记进去，宿主可查"某单元登记了哪些服务／正在用哪些服务"；另一套要求把**能贡献什么**静态声明在清单里（贡献点），运行时再通过公开接口把函数绑到已声明的标识上。⇒ 共同点：**宿主看到的是"登记项"，不是插件的内部对象**。
- **出处**：OSGi `Bundle`（`getRegisteredServices()`／`getServicesInUse()`、服务反注册）`https://docs.osgi.org/javadoc/r4v401/org/osgi/framework/Bundle.html`；VS Code Extension Anatomy（Contribution Points ＋ `commands.registerCommand` 绑定到清单里的命令 id）`https://code.visualstudio.com/api/get-started/extension-anatomy`。
- **证据等级**：【查到】
- **与正典的关系**：**采纳**——与既有"api-surface 门"同向：**只经一个接口面交互 ＋ 登记可见**。
- **落点**：`team/spec-stage9.md`（api-surface 门）＋ `team/spec-poststage.md` 同节。
- **我们改了什么＋理由**：直接采纳。

### P2-6 代码级隔离（类加载器／包导出）在单进程同语言里**没有对应物**
- **做法要点（转述）**：那套生态给每个单元**自己的类加载器**，靠"导出包／导入包"的声明决定谁能看到谁；更新后旧包**仍对导入方可见**，直到显式刷新或整个框架重启。
- **出处**：OSGi `Bundle`（`RESOLVED` 的依赖条件含 `Export-Package`／`Import-Package`；`loadClass()` 用本单元类加载器；`update()` 中"旧包版本继续导出直到刷新或重启"）`https://docs.osgi.org/javadoc/r4v401/org/osgi/framework/Bundle.html`。
- **证据等级**：【查到】
- **与正典的关系**：**升华**——**改造点＝用"单一接口面"替代"类加载器隔离"**。
- **落点**：`team/spec-poststage.md` 同节（写明"我们不做类加载器级隔离"及其替代物）。
- **我们改了什么＋理由**：本产品的宿主是**同一进程、同一语言**的本地应用，没有类加载器这一层可用；若照抄"包级隔离"，只能做出形式上的空壳。**所以只保留"插件只能过那一个接口面"这一条**，把隔离强度落在**接口面与权限门**上。**改造理由：可执行性——在无类加载器的运行时里，包级隔离无法落地，写了就是名实不符（与"名实不符比没有更坏"同源）。**

---

## §3 · 第三块：存档绑定（本档启用了哪些插件、读档怎么对账）

> 前置说明：本块的外部材料来自**桌面单机游戏**（插件＝模组），其"存档"语义与本项目"档案"不完全对应；本块只登记**对账机制**的做法，**不据此判定本项目的档案语义**（后者属产品设计）。

### P3-1 存档记住"本档用过什么"，读档时**主动对账并给出一步修复**
- **做法要点（转述）**：读一个存档时若本机缺少该存档用过的模组（或模组设置被改过），游戏**主动提出"与存档同步模组"**；确认后自动下载并启用该存档用过的全部模组（含启动设置）；也提供手动入口："与存档同步"。**默认取最新版本**。
- **出处**：Factorio Wiki `https://wiki.factorio.com/Mods`（"Automatic mod sync for saves and multiplayer games"节）。
- **证据等级**：【查到】
- **与正典的关系**：**采纳**——"读档时对账 ＋ 给一步修复入口"是成熟做法，可直接作为形态。
- **落点**：`team/spec-poststage.md`（建议新节"存档与插件对账"；**该文件当前节名以磁盘为准，见 §5**）。
- **我们改了什么＋理由**：直接采纳形态；**具体修复动作（自动装回 vs 只提示）不在本文件定**（属设计）。

### P3-2 对账要**连版本一起对**，且要能"按原版"而不是"按最新"
- **做法要点（转述）**：同源文档区分两档：普通同步**默认用最新版本**；按住修饰键点击同步入口时，**改用与存档完全相同的版本**；联机场景则一律下载与服务器完全相同的版本。
- **出处**：Factorio Wiki `https://wiki.factorio.com/Mods`（同节）。
- **证据等级**：【查到】
- **与正典的关系**：**采纳**——"对账不只对名字，还要对版本；并且要有'照原样'这一档"。
- **落点**：`team/spec-poststage.md`（同 P3-1 的新节）。
- **我们改了什么＋理由**：直接采纳。**理由留给正典定**：是否强制版本一致属产品判断。

### P3-3 缺件时**先警告、先不破坏**，把"真正丢弃"推到下一次落盘
- **做法要点（转述）**：某加载器会把"数字注册号表"写进存档；下次读取时拿它与现装模组比对，缺项时明确报出"本档有 N 项缺失、这些项将在**下一次保存**时从存档中删除"。文档同时提示：**此刻存档尚未受损**、把缺的东西放回去还能全救；若要永久移除，先复制一份存档再启动。
- **出处**：GameServerKings Knowledge Base（第三方托管商文档）`https://www.gameserverkings.com/knowledge-base/minecraft/error-missing-mods-in-world/`（"What a World Actually Remembers"表与第 2 节）。
- **证据等级**：【查到】（正文已取到；**但属二手来源，非加载器官方文档**——采信时须降一档看，见 §5 的"来源层级"说明）。
- **与正典的关系**：**采纳**（形态）——"缺件不得当场静默改写；先报数、留恢复窗口"。
- **落点**：`team/spec-poststage.md`（同 P3-1 的新节）。
- **我们改了什么＋理由**：直接采纳形态。**理由**：本产品"没有读档重来"，所以**缺件时的默认动作不该是丢弃**，应先立于人前。

### P3-4 **反例**：静默丢弃未知内容——我们不采用
- **做法要点（转述）**：同一篇第三方文档记录：有的体系**不把模组清单写进存档**，缺件时只在日志里逐条"跳过未知 id"然后照常运行；结果是缺件对应的内容**直接消失**，且**一旦重新落盘就不可逆**；该文档还指出，其中一种加载器**连警告都不给**。
- **出处**：GameServerKings Knowledge Base `https://www.gameserverkings.com/knowledge-base/minecraft/error-missing-mods-in-world/`（"What a World Actually Remembers"表与第 3 节）。（**二手来源**。）
- **证据等级**：【查到】
- **与正典的关系**：**自有**（**明确不采用**该做法，取其反面登记）。
- **落点**：`team/spec-poststage.md`（同 P3-1 的新节，作为"不做成这样"的反例）。
- **我们改了什么＋理由**：**改造成"缺件必须显式对账、不得静默丢弃"**。理由：本产品的核心是"发生过的事算数、没有读档重来"；静默丢弃与这条直接冲突。**这是有意改造（拒绝源做法），故标自有并写明理由。**

### P3-5 依赖与不兼容要能**声明**，并据此拒绝放行
- **做法要点（转述）**：模组可声明"必须依赖谁"（宿主会自动带下载）、"可选依赖谁"（装了更强）、以及"与谁不兼容"；声明为不兼容的组合**阻止它们一起加载**。
- **出处**：Factorio Wiki `https://wiki.factorio.com/Mods`（"Dependencies"节）。
- **证据等级**：【查到】
- **与正典的关系**：**采纳**——"依赖与不兼容用声明表达，冲突在装载前拦下"。
- **落点**：`team/spec-stage9.md`（宿主装载前置检查）＋ `team/spec-poststage.md` 同节。
- **我们改了什么＋理由**：直接采纳形态；具体声明字段属设计，不在此定。

---

## §4 · 与正典的关系分布（计数＋口径）

- **口径**：按 §1～§3 的 **18→19** 条方法条目逐条统计（task-18 计入 **P1-8**），**一条一个标签**。
- **采纳 14→15 ／ 升华 2 ／ 自有 2 ／ 纠错 0**（合计 **18→19**；新增的 P1-8 归**采纳**）。
  - **升华 2 条**：P1-3（清理要留可复核痕迹）、P2-6（用接口面替代类加载器隔离）——**两条都附了改造理由**（见各条末栏）。
  - **自有 2 条**：P1-7（能否真卸载取决于隔离设施的判断）、P3-4（静默丢弃的反例处理）——**均写明理由**。
  - **纠错 0 条**：未发现可用一句事实性错误指认的文献内容，**不为凑类别硬标**。

---

## §5 · 落点汇总（"将进入哪份正典的哪一节"）

| 目标正典文档 | 节（以磁盘为准） | 本文件条目 | 备注 |
|---|---|---|---|
| `team/spec-stage9.md` | 「功能模块层」（文档名与主题见 `team/INDEX.md` **L40**） | P1-2、P1-3、P1-4、P1-5、**P1-8**、P2-1、P2-4、P2-5、P3-5 | 宿主装载／卸载／权限门／接口面 |
| `team/spec-poststage.md` | 「功能模块隔离与插件环境」（节名见 `team/INDEX.md` **L42**） | P1-1、P1-3、P1-6、**P1-8**、P2-1、P2-2、P2-3、P2-6、P3-1～P3-5 | 隔离边界 ＋ 存档对账 |
| `team/spec-poststage.md`（**建议新增**） | "存档与插件对账"（**当前磁盘上是否有此节，本文件未核**） | P3-1、P3-2、P3-3、P3-4 | **节号／节名由 Lead 或档案官指认后再落** |
| 不进正典正文 | —— | P1-7 | 判断性条目，**登记供 Lead 裁** |

**限制声明（R-012）**：**expert 未读该两份团队规格**（本轮边界；**非禁读**——团队规格≠旧资产，个人白名单口径偏保守，已由 Lead 记账）⇒ 该两份规格的**节号与措辞未核**；上表的文档名与主题节名**转引自 `team/INDEX.md` L40／L42**——凡需要落到具体节号，请 Lead／档案官指认后再由正典维护者落文。**本文件不声称已核对正典现有措辞。**
> **R-031 留痕（task-14）**：本句**改前**写作「`team/spec-stage9.md` 与 `team/spec-poststage.md` **不在 expert 白名单内（见 task-9 硬约束）**，本文件未读其正文」——该**理由与事实不符**（非禁读），已改写为现行表述；**事实本身（未读、未核节号）不变**。

**来源层级说明**：§3 的 P3-3／P3-4 引自**第三方托管商知识库**（非加载器官方文档）。**采信时按二手来源降一档看**；本文件不把它们当权威判据，仅作做法参照。

---

## §6 · 未取到／薄弱（对应证据记录里的「证据薄弱」节）

> 口径（R-011 的类推）：**"外部正文未取到"不等于"外部没有这种说法"**，**不得据此写"查无此做法"**。**本表不计条。**
> **计数（口径＝"正文未取到"的来源条目）**：**3→2 条**——WordPress 已复取成功、升【查到】并计入 §1 的 **P1-8**；余下 **Chrome／RimWorld** 两条仍在表内。表内**第 3、4 行**（OSGi 规范 PDF 未通读／本地未实测）属**薄弱说明**，**不是取件失败的来源条目**。

1. **Chrome Extensions · Declare permissions**（**仍未取到正文**｜task-18 复取一次）
   - 期望来源（**不换**）：`https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions`
   - **取件失败路径（逐条）**：① 原域 `developer.chrome.com/.../declare-permissions` ⇒ **fetch failed**（两次）；② 同源镜像 `developer.chrome.google.cn/docs/extensions/develop/concepts/declare-permissions?hl=en` ⇒ **HTTP 200 但正文被站点导航挤掉**（另试 `hl=ko`、加锚点 `#declaring-permissions`、`?output=1`，结果相同）；③ 同域另一索引页 `developer.chrome.google.cn/docs/extensions/reference/manifest/permissions?hl=en` ⇒ **HTTP 404**。
   - 只登记：该页存在、主题是"声明权限"（"按操作设门"一族另有此路，见 P2-4 的备注）。**不计条**；**不得据此说"外部没有这种做法"。**
2. **RimWorld（存档与模组列表）**（**仍未取到正文**｜task-18 复取一次）
   - 期望来源（**不换**，R-038）：`https://github.com/pardeike/MOD-E`（原登记来源之一）＋原登记日文镜像 `https://wikiwiki.jp/rimwikijp/%EF%BC%AD%EF%BC%AF%EF%BC%A4`
   - **取件失败路径（逐条）**：① `github.com/pardeike/MOD-E` 与 `raw.githubusercontent.com/pardeike/MOD-E/master/README.md` ⇒ **fetch failed**；② 同域镜像 `rimworldwiki.com/wiki/Mods` 与 `rimworldwiki.com/api.php?action=parse&page=Mods&prop=wikitext&format=json` ⇒ **HTTP 403（机器人验证页）**；③ 官方论坛 `ludeon.com/forums/index.php?topic=31823.0` ⇒ **HTTP 403**；④ 日文镜像 `wikiwiki.jp/rimwikijp/ＭＯＤ` ⇒ **HTTP 403**。
   - **未换来源声明**：以上均属**原登记来源及其同源镜像／索引页**；**没有**改用 Steam 或其它 wiki 顶替（R-038）。**不计条**；**不得据此说"外部没有这种做法"。**
3. **OSGi 规范 PDF**：`https://docs.osgi.org/download/r4v401/r4.core.pdf` 等**未通读**；本文件只使用已取到正文的 javadoc 页。
4. **本地未实测**：本文件全部为文献转述，**未在本工作区做任何验证**（expert 不跑构建；外部文献亦不得作判据）。

---

## §7 · 本文件的自述边界

- **不构成判据**：本文件**不是**规格、不是验收依据；**外部文献不得当本库权威判据**（L-45）。凡与正典冲突，**以正典为准**。
- **不含原文段落**：所有"做法要点"为转述；页面名／接口名／字段名保留原写法只为可检索。
- **计数可复算**：条目 **18→19**＝§1 的 **7→8** ＋ §2 的 6 ＋ §3 的 5（task-18 计入 **P1-8**）；等级分布与关系分布见 §0／§4。

---

## §8 · 本轮更正留痕（task-18，R-031）

- **计数与等级（改前→改后）**：方法条目 **18→19**；§1 热插拔 **7→8**（新增 **P1-8**）；等级 **【查到】17→18／【推断】1／【仅书目】0**；关系 **采纳 14→15／升华 2／自有 2／纠错 0**；§6「未取到」**3→2 条**（**不计条**）；§0 出处 URL **8→9 行项**（口径＝行项数；原写「9 条」为计数误，一并更正）。
- **改动文件位置**：§0（出处清单＋2 处计数）／§1（新增 P1-8）／§4／§5（两条落点行各加 P1-8）／§6（WordPress 移出、Chrome 与 RimWorld 补「取件失败路径」）／§7／本 §8；**未整篇重写**。
- **性质说明**：WordPress 是**升档**（「未取到」→【查到】），不是新增一条来源；其正文经**同一文档的** REST 取件路径取得（canonical URL 由返回的 `link` 字段核对一致）⇒ **未换来源**（R-038）。
- **②③仍取不到**：**未删、未降级成"外部没有"**，只补取件失败路径（见 §6），**不计条**。
