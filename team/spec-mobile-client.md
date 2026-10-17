# 手机端客户端 v0：契约（`task-117`）

**性质**：**契约 ＋ 可跑的端到端客户端**。**本单不打包 APK/IPA**（本机无移动工具链）——只定"手机 App 与本机服务之间怎么说话"，并给出**一个现在就能跑的客户端实现**（`app/src/clients/mobile/client.ts`）。
**依据**：`app/src/adapters/ui-api.ts`（**8 条 GET／5 条 POST** 的真实路由）／`app/src/adapters/local-service.ts`（起停与鉴权）／`team/ui-interface-inventory.md`（接口清单）／`team/spec-ui.md` **§3 冻结判据（重冻版 `b7efcab8…`，`T-293`）**。
**边界**：**服务端接口语义只读不改**；**不引入新依赖**（无框架、无移动工具链）；单进程（R-005）。

---

## 1 · 配对与鉴权

| 步 | 请求 | 说明 |
|---|---|---|
| ① 配对 | `POST /handshake`，头 `x-pairing-code: <一次性配对码>` | 成功 ⇒ `200 {code:'ok', sessionToken}`；**配对码错 ⇒ `401 {code:'unauthenticated'}`** |
| ② 之后每个请求 | `Authorization: Bearer <sessionToken>` | **缺失／错 token ⇒ `401 {code:'unauthenticated'}`** |

**三条口径（与 C5 同源）**
1. **只连本机／局域网**：客户端 `baseUrl` 必须是 `http://127.0.0.1:PORT`／`localhost`／私网段——**客户端侧就拒**（`isLocalOrPrivateBaseUrl`，`app/src/clients/mobile/client.ts` **L71**）；服务端**只监听**本机／私网（`isAllowedListenHost`，`app/src/adapters/local-service.ts` **L38**），**`0.0.0.0`／`::` 构造即抛**。（**核过：与代码一致**，未改。）
2. **必须鉴权**（**R-031 改前→改后，`task-142`**）：
   - **改前（错）**：「**没有免鉴权路由**（连 `/health` 也要 Bearer；握手是唯一例外且要配对码）」——**与 `task-131` 之后的代码对不上**：那时起**免鉴权只读路由恰有一条**。
   - **改后（对）**：**除恰一条免鉴权只读路由 `GET /pair/qr` 外，其余一律**要 `Authorization: Bearer <sessionToken>`；**`GET /pair/qr` 只回白名单四键**（`serviceId`／`hosts`／`handshakePath`／`protocolVersion`）、**无凭据**（依据＝`app/src/adapters/local-service.ts` **L32** `UNAUTH_ROUTES = ['GET /pair/qr']`＋**L137** 的鉴权判断）。**握手**用**一次性配对码**（`POST /handshake`，其失败路径见 **L128**）。**新增免鉴权路由必须走 Lead 裁定＋登记**（**加一条就多一个未鉴权面**）。
3. **拒绝可见、且不留痕**：401 带**可见拒绝码** `code: 'unauthenticated'` ＋理由（`app/src/adapters/local-service.ts` **L138** 未鉴权／**L128** 配对码错），**服务层不写任何业务留档**（与 `core/protection/dimension-wall.ts` 的"拒绝可见"同源）。（**核过：与代码一致**，未改。）

**token 存放**：**只在客户端内存**（`client.ts` 的 `sessionToken`）；**不落盘、不进日志**。

---

## 2 · 接口清单（**8 条 GET ＋ 5 条 POST**；用途照登）

### 读（GET；**只呈现**）
| 路由 | 用途 |
|---|---|
| `GET /health` | 服务健康（**也要鉴权**；可作"带 token 通过"的正样本） |
| `GET /present/self` | **C1「她此刻的样子」**：表达断面＋痕迹＋当前装着的模块（**只读聚合**） |
| `GET /plugins` | **D2「装了什么看得见」**：逐项**名称＋是否启用**（可含版本号；**不展示插件内部细节**） |
| `GET /state/self?path=` | **B2**：状态读出（落到既有 `readStateFile`） |
| `GET /init/type` | **A3**：类型判定**未实现** ⇒ 如实申报"判不了＋缺什么"（`G-008`） |
| `GET /init/conversion` | **A5**：换算"**未做**"（`G-012`） |
| `GET /init/compose` | **A6**：合成"**未做**"（钳制界 `G-019` 未载） |
| `GET /init/irreversible-notice` | **A8**：不可逆提示（**只读常量**＋冻结件引用与哈希） |
| （另有）`GET /init/radar` | **A9／A4**：**图＋数据＋描述**；29 项按六组、只给"位置＋标签"（**不含内部区间数值**） |

### 写（POST；**只有 5 条**，见 §3）
| 路由 | 用途 | 归类 |
|---|---|---|
| `POST /init/archive` | 初始化①：**写档案** | **既定动作** |
| `POST /init/compile` | 初始化步骤：**编译**（本地程序） | 初始化内部 |
| `POST /init/confirm` | 初始化②：**确认**（确认后不可改） | **既定动作** |
| `POST /init/restart` | 初始化步骤：**重来**（**确认后拒绝**） | 初始化内部 |
| `POST /turn` | **对话一轮** | **既定动作** |

---

## 3 · C1「只呈现不操作」（客户端侧怎么保证）

- 客户端**只提供两个"写"方法**：`initArchive()`（写档案）／`initConfirm()`（确认）；另有 `initCompile()`／`initRestart()`（初始化内部步骤）与 `turn()`（对话一轮）——**与 5 条写入口一一对应，多一条都没有**（`MOBILE_CLIENT_WRITES`）。
- **呈现面（`presentSelf()`／`plugins()`）只读**：客户端**不提供**任何"改她的参数／状态／记忆／人格／规则"的方法；**呈现视图里不含任何写动作**（机检 ③）。
- **两条只读面补齐（`task-151`，R-031 改前→改后）**：**改前**＝客户端**没有**读日记、也没有读"不可逆提示"的方法（`phone/README.md` §5 曾把它列为已知缺口）；**改后**＝`diary()`→`GET /self/diary`＋`irreversibleNotice()`→`GET /init/irreversible-notice`（两条**都是 GET**），`MOBILE_CLIENT_READS` 同步为 **11 条**（改前 9 条 ＋`GET /pair/qr` ＋`GET /self/diary`）。**写方法集合仍恰 5 条**（机检 `check-mobile-client` ⑤直接读**已编译模块**的声明核这一条）。
- **不做时间线回看**（`OQ-1＝A`：界面只呈现「此刻的她」）。
- **界面不得新增写入口**（冻结件 §3 **C1**；本客户端不新增）。

---

## 4 · 打包成手机 App 还需要什么（**留给后续；本单不做**）

| # | 缺口 | 现状 | 归属 |
|---|---|---|---|
| 1 | **移动工具链**（Android／iOS SDK、签名、打包流水线） | **本机没有** | 需要环境（所有者／后续单） |
| 2 | **外壳与 UI 框架**（原生外壳／WebView 容器） | 本单只给**纯 TS 客户端**（传输注入 ⇒ 任何外壳都能嵌） | 后续单 |
| 3 | **配对码怎么到手机** | **已定（`task-129`）**：`GET /pair/qr`（**只读、未鉴权**）只回**白名单四字段**（`serviceId`／`hosts`／`handshakePath`／`protocolVersion`）；**配对码本体由 PC 侧窗口显示、手机手输**（扫码只为拿"往哪连"）。**理由**：在未鉴权读端点上回吐凭据＝把码公开给整个局域网。**将来要做"一次扫码即配对"⇒ 必须另设短时效一次性码并单独裁定** | **已定（Lead 裁定）** |
| 4 | **传输层**：`fetch`／原生 HTTP | **已补（`task-129`）**：`clients/mobile/transport-fetch.ts`（平台自带 `fetch`，**不引依赖**；与 node http 传输**并列**、靠注入切换）⇒ 八步已用 fetch 跑通并留档 | **已闭合** |
| 5 | **局域网可达性**：手机在另一台设备 ⇒ 需显式私网地址（服务端仍禁 `0.0.0.0`） | **已推进（`task-139`）**：服务端**支持绑定显式私网地址**（`192.168.*`／`10.*`／`172.16–31.*`；`0.0.0.0`／`::`／公网**仍拒**，构造期就抛）；`GET /pair/qr` 的 `hosts` 改为**填实际监听地址**（`hostsProvider` ⇒ 惰性取 `service.address()`，端口 listen 后才知）；机检 `check-lan-binding.mjs`＝**4/4＋两条负控制真报错**。**地址发现（自动枚举多网卡并挑可达）＝仍未载** ⇒ 现由宿主给 | **已推进；自动发现待后续** |
| 6 | **token 持久化与会话过期** | **已补抽象（`task-129`）**：`clients/mobile/token-store.ts`＝`TokenStore` 接口 ＋ **内存**／**文件**两实现；**过期即 `load()` 返回 `null` 并清掉**，过期 token 打服务**实测 401**。**过期时长策略＝未载**（默认 `null`＝不过期，**不自行给时长**） | **抽象已闭合；时长待所有者/后续单** |

---

## 4.1 · **手机怎么试连**（给所有者；`task-139`）

> **一句话**：**在手机浏览器里打开 `http://<PC 的私网 IP>:<端口>/pair/qr`**——**能看到一段"四键 JSON"（`serviceId`／`hosts`／`handshakePath`／`protocolVersion`）就说明"局域网这条路通了"**。

- **PC 侧要先做**：把服务**绑到私网地址**（不是 `127.0.0.1`，否则手机连不上）；**`0.0.0.0` 一律不给绑**（C5：只本机或局域网、不对外网暴露）。
  - ⚠️ **本机若没有私网 IPv4，就绑不了私网**——那是**网络环境问题**，不是代码问题（留档会如实写 `privateIpsOnHost: []`）。**❌ 本条前提在本机不成立（`task-145` 就地改标，`R-031`）**——**已由 `task-144`／`task-141` 更正**：**本机有私网 IPv4 `10.65.50.240`**（**真绑已实测**：`bind-ok(10.65.50.240:63306)`；`hosts` 已列出它、八步 E2E 就在该私网地址上真跑）；**`privateIpsOnHost: []` 是上游一次环境读数、已被证伪** ⇒ **本条仍作"若…则…"的条件句成立，但不要拿它当本机现状**。
- **手机上要能通**：手机与 PC 在**同一局域网**（同一 WiFi）＋ 该端口**没被防火墙挡**（本库不管防火墙：**允许/拒绝由系统与路由器决定**）。
- **看到什么算通**：**HTTP 200 ＋ 上面那段 JSON**（**未鉴权也能读**——这是它唯一的豁免；**其它路由仍要 token**）。看到 `401` ⇒ 你打开的不是这条路径；看到超时 ⇒ 局域网/防火墙那一层没通。
- **⚠️ 这不是交付形态**：**一次性可达性验证**用（浏览器只是"能连"的最简探针）；**交付形态仍是"手机装配套 App 连本机服务"**（C5）。**浏览器访问**在冻结判据里属**不通过**那一档（§3 C5：需要浏览器访问的公开网页服务）。

---

## 5 · 本轮实测（`task-117`）

- **端到端**：`node app/dist/cli/mobile-client-smoke.js --out-dir app/data` ⇒ **exit 0**；八步全 **200**：`pair／initArchive／initCompile／initRadar／initConfirm／turn／presentSelf／plugins`；留档 `app/data/mobile-client-smoke.json`。
- **机检**：`node app/selfcheck/check-mobile-client.mjs` ⇒ **exit 0（4/4）**；**两条负控制都真报错**（客户端多一条写入口 ⇒ FAIL；把"去 token"读数伪造成 200 ⇒ FAIL）。
- **两条读数**：**无 token ⇒ 401**；**baseUrl 白名单**：`127.0.0.1` 放行、**`0.0.0.0` 被拒**。
- **不声称**：**"抽取稳定"／"默认值已定"**（G-010／Q-011 仍未定）；也**不声称**"手机 App 已可用"（§4 六条缺口仍在）。
