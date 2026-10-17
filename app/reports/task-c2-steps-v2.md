# task-c2-steps-v2 —— 隧道步骤 v2（照做即用）＋ 与走查报告逐条对账

- 本版＝把走查 `app/reports/task-c2-steps-review.md`（63 行）的缺步回填成可照做的步骤；被走查稿＝`app/reports/task-c2-cloudflared-steps.md`（74 行／sha256_16=`59bd876f3a1cdbe7`）。**本单不改草稿件一字**。
- 口径（派发，勿自创）：C2＝现成隧道；服务侧仍只绑本机／私网、必须鉴权，对外由隧道＋HTTPS 承担——出处 `team/spec-ui.md` L99（该件 sha256_16=`f0bdf1b8651ba77f`）／`team/HANDOVER.md` L127·L129。
- 行数＝`ctx-probe` 口径（`_tmp/ctx-probe.mjs`）。**实测**＝本单真跑；无出处者冠「团队构造 · 文档未载」。

## §0 先认四个词（照做前读一遍）
- `cmd`＝命令窗口：`Win+R` → 输 `cmd` → 回车。**管理员 cmd**＝开始菜单搜「终端」→ 右键 →「以管理员身份运行」；**本版用不到管理员**。
- 「窗口不许关」＝那个窗口一关，里面跑的东西就停。
- 端口＝服务在这台电脑上的门牌号；本版固定 `8123`，全程用它。
- 本机 `node` **不在 PATH**（实测：普通窗口里查不到 `node`）⇒ 下面凡写 `<node>` 的地方，都换成这支绝对路径：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`。

## §1 装 cloudflared（5 步）
1. 下载（官方直链，64 位 Windows）：`https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe`；或 `winget install --id Cloudflare.cloudflared`。
2. 把 exe 放进固定目录（例 `C:\Cloudflared\bin\`，自己建）。
3. 验：开 `cmd`（§0）→ 敲 `cd /d C:\Cloudflared\bin`，再敲 `cloudflared.exe --version`。**能打印版本号才算装好**（该目录不在 PATH ⇒ 不 `cd` 必报「不是内部或外部命令」；不想每次 `cd` 就把该目录加进 PATH）。
4. 步骤 3 报「找不到文件／不是内部或外部命令」＝十有八九被杀软拦了：开「Windows 安全中心 → 病毒和威胁防护 → 保护历史记录」→ 找到 `cloudflared.exe` → 允许；允许后**回步骤 3 再验一次版本号**。（本机 SakuraFrp 就是这样没的：`SakuraLauncher.exe` 已无、只剩 `SakuraLauncher.exe.sig` 512 B——转引自 `task-c2-cloudflared-steps.md` L14。）
5. 浏览器下载若弹「Windows 已保护你的电脑」(SmartScreen)：点「更多信息」→「仍要运行」；不敢点就改用步骤 1 的 `winget` 那条。

## §2 先把「家里的服务」跑起来（草稿 L36 缺的就是这一步）
1. 先用脚本里找出来的真命令**验一次服务能起**。先 `cd /d C:\Users\lenovo\Documents\deepseek-harness\default-workspace`（`app/data/...` 是相对路径，见 `app/src/cli/ui-shell.ts` L81），再敲：
   `<node> app/dist/cli/ui-shell.js --out-dir app/data --port 8123`
   出处＝`app/src/cli/ui-shell.ts` L30「用法：`node app/dist/cli/ui-shell.js --out-dir <dir> [--port N]`」／L57 `USAGE`／只绑本机＝同件 L125「host: '127.0.0.1',」。**实测**（`--out-dir` 只是留档目录，本单实测用的 `_tmp/c2-steps-v2/data`）：exit 0、耗时 339 ms，产物里 `service.listen={"address":"127.0.0.1","port":8123}`。
2. ⚠️ **但这条跑完就自己退了**（同件 L386「exit(smoke.allOk && smoke2.allOk && smoke3.allOk ? 0 : 4);」）——它是自测壳，不是长期服务 ⇒ 手机连不上。**这是走查报告也没写的缺口（本单新发现）**。
3. 要它**停住**才有的连（临时照做件，本单自写＋实测）：`<node> _tmp/c2-steps-v2/serve-keepalive.mjs --port 8123`
   - **实测读数**：`GET /pair/qr`→200（恰四键 `handshakePath,hosts,protocolVersion,serviceId`）／`GET /mobile`→200／`/init/world` 不带 Bearer→**401**／`POST /handshake` 不带配对码、配对码错→**401**、配对码对→200／`Ctrl+C` 后端口→000（真停）。
4. 这个窗口**不许关**；它打印的 `http://127.0.0.1:8123/` 就是 §3 要指的地方（端口固定 ⇒ 不用再猜端口，走查 #5 的死结到此为止）。
5. 长期做法（常驻入口做进软件、配对码不写死）＝**下一批统一登记**，本单不自裁改法。

## §3 开隧道（对外的 HTTPS 入口）
1. 另开一个 `cmd`（§0）：`cloudflared tunnel --url http://127.0.0.1:8123`
2. 记下它打印的 `https://xxxx.trycloudflare.com`（**快隧道每次重开域名都变**）。
3. **自检（缺这步就别动手机）**：回到电脑用浏览器开 `https://xxxx.trycloudflare.com/mobile`；**能看到手机页＝隧道通**，看不到就先修隧道。
4. 跑隧道的窗口**全程不许关**（一关域名立刻失效）。
5. 要固定域名的「具名隧道」本版不写（它的前置环节已按口径 2 删掉）；不懂就跳过，快隧道够用。

## §4 手机端（先在浏览器试，再装 App）
1. 零安装先验：手机浏览器开 `https://xxxx.trycloudflare.com/mobile`；能开＝手机这条路通。
2. 用 App：打开 App → 在「电脑地址／隧道域名」框（`phone/apk-src/assets/www/index.html` L11）填**完整** `https://xxxx.trycloudflare.com` → 点「连上并打开」（同件 L14「<button id="go" class="primary">连上并打开</button>」）→ 打开的页面上有「配对码」框（`app/src/adapters/ui-api-mobile.ts` L102「<label>配对码 <input id="code" placeholder="电脑上显示的配对码"></label>」），把 §2.4 那个窗口打印的配对码手输进去。
3. **必须带 `https://`**：客户端内置白名单——`app/src/clients/mobile/client.ts` L89「export const TUNNEL_HOST_SUFFIXES: readonly string[] = ['.trycloudflare.com'];」，且同件 L102 明写隧道域名**只允许 `https`**；仍拒 `0.0.0.0`／`::`／字面公网 IP（同件 L101）。
4. 手上那支 APK 内嵌的是旧壳（会把 `https://` 改写成 `http://`，走查 §5②）⇒ 照 §4.2 填 https 可能跳到 http：本单不改 APK，先用 §4.1 浏览器那条路，或等手机端回修单的新包。

## §5 怎么停（跟软件同步启停，不做系统常驻）
1. 停隧道＝跑隧道那个窗口 `Ctrl+C`（或直接关窗口）；停服务＝跑服务那个窗口 `Ctrl+C`。域名／端口随即失效。
2. 「跟软件同步」＝你自己按这个顺序点：打开软件 → 开这两个窗口（§2.3 一个、§3.1 一个）→ 用完 → 把这两个窗口关掉。**不做**系统服务、**不做**开机自启、**不做**计划任务。
3. `cloudflared.exe service uninstall` 只对「装过系统服务」的机器成立；**本机现在没有任何隧道自启项**（草稿 §0 实测）⇒ 草稿 L52 那一步**整段跳过**，别为它去开管理员窗口。

## §6 三条安全要求：逐条写成成立＋「不做哪步就漏」
- **S1 只绑本机／私网｜成立（有护栏）**：做法＝照 §2 起服务（绑 `127.0.0.1`）。护栏＝`app/src/adapters/local-service.ts` L145「if (!isAllowedListenHost(config.host)) throw new Error(`拒绝监听该地址(只允许本机/私网):${config.host}`);」。
  - **不做哪步就漏**：改成绑 `0.0.0.0`／公网 IP ⇒ 被 L145 当场拒（口径＝`team/spec-ui.md` L99「**服务只绑本机（`127.0.0.1`）或私网段（局域网）**（`0.0.0.0`／公网直接暴露＝反例）」）；若改绑私网地址（如 `10.x`），§3.1 的隧道目标要同步改，否则隧道起得来但回 502。
- **S2 对外必须 HTTPS｜成立（照 §3·§4 做即成立）**：做法＝对外的门只有 §3.2 那条 `https://xxxx.trycloudflare.com`，手机端只填它。出处＝`team/spec-ui.md` L99「**③ 对外那层由隧道／HTTPS 承担**（手机在外面也能用；家里服务本身不出公网）」。
  - **不做哪步就漏**：手机端填 `http://` ⇒ 被客户端白名单拒（`client.ts` L102）；在外改填「家里局域网 IP:端口」＝明文 http，配对码与 token 在 WiFi 上网裸奔。
- **S3 必须鉴权｜成立（带两条自检）**：① 配对码用 §2.3 启动时**当场打印**的那个（每次启动随机）；**不要**用代码里写死的——`app/src/cli/ui-shell.ts` L58「const PAIRING_CODE = 'pair-ui-shell';」（＝走查 S3(b) 的缺口，本单用随机码绕开）。
  - ② 开完隧道**必做暴露面自检**（在电脑 `cmd` 里，两条都**应打印 401**）：`curl.exe -s -o NUL -w "%{http_code}" http://127.0.0.1:8123/init/world`；`curl.exe -s -o NUL -w "%{http_code}" -X POST -H "content-type: application/json" -d "{}" http://127.0.0.1:8123/handshake`（**实测 401／401**；带上正确配对码再发第二条 ⇒ 200）。③ 域名只给自己手机，别贴进群。
  - **不做哪步就漏**：免鉴权路由**恰两条**且会被隧道一起带到公网——`app/src/adapters/local-service.ts` L34「export const UNAUTH_ROUTES: readonly string[] = ['GET /pair/qr', 'GET /mobile'];」；不自检就不知道谁在裸奔；不换写死的配对码＝一层可猜的码（服务端全文无试错次数／限速，走查 §3·S3(b)）；不守 ③＝域名外泄后谁都能试。

## §7 三种失败情形（现象 → 怎么办）
| 情形 | 现象 | 怎么办 |
|---|---|---|
| 电脑关机／睡眠／服务窗口被关 | 手机打得开域名但转圈；隧道窗口回 `502`／`521` | 唤醒电脑 → 按 §2 重起服务 → **先在电脑上**开 `127.0.0.1:8123/pair/qr` 看到四键 JSON，再动手机 |
| 隧道掉线／隧道窗口被关／重启后域名变 | 手机报「域名不通／解析失败」（**与 502 要分得开**） | 重跑 §3.1 → 新域名重填手机（§4.2）→ 先按 §3.3 在电脑上验通 |
| 地址填错 | 白屏／停在原处／超时；填公网 IP 被客户端直接拒 | 在外＝完整 `https://xxxx.trycloudflare.com`（`https` 必须写出来）；在家＝`电脑私网IP:端口`（不带 `http://`）；别填 `0.0.0.0`／公网 IP |

- 三种都要能说清「断在哪一环」——`team/guide-phone-connect.md` L17「必须给出**可读原因**（哪一环断了），不能只说"连不上"」。**本版未做**真隧道连通实测（本机无 `cloudflared`，与走查 §5① 同）。

## §8 与走查报告逐条对账：补了 13 处
- 走查 §1 十条 → **10 处**：#1 PATH＝§1.3／#2 术语未解释＝§0／#3 Defender·SmartScreen＝§1.4–1.5／#4 没写怎么起服务＝§2.1／#5 端口死结＝§2.4／#6 无自检＋窗口不许关＝§3.3–3.4／#7 `config.yml` 跳步＝§3.5／#8 填哪个框＝§4.2／#9 旧壳 https→http＝§4.4／#10 管理员 CMD＋`service uninstall`＝§5.3。
- 走查 §2 的 **P11**（开隧道前做暴露面自检）→ **1 处**＝§6·S3②。
- 本单新发现 → **2 处**：① **本机 `node` 不在 PATH**（照抄起服务命令必报「不是内部或外部命令」）＝§0 末条；② **现有代码里没有能长期在跑的服务入口**（走查 P4 那条跑完 339 ms 自退）＝§2.2–2.3。
- 边界与自证：草稿 §2（L28–L32）整段未保留（口径 2；本版对应环节 **0 处 0 行**）；草稿件一字未改；未装、未启动任何隧道；未读任何凭据文件；未写台账。写域＝本报告＋`_tmp/c2-steps-v2/**`（自写取证件 `serve-keepalive.mjs`／`probe-serve.sh`）。
