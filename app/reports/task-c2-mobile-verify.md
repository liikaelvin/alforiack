# task-c2-mobile-verify —— 独立核验：C2 手机端双地址＋失败可见＋红线

**判据原文（动手前冻结，逐字照录，不加试不改样本量）**：
1. 复算被检件指纹，与 `task-c2-mobile.md` 自陈逐项比对。
2. **双地址可用**：自己造样本验证"在家用私网地址、在外用公网地址"两条都能被配置进去。
3. **失败可见**：故意指向一个不通的地址 ⇒ 客户端必须给**可见错误**、**不得静默回退成功**（拿自建负控制证伪）。
4. **红线**：写入口仍恰 5 条；无新增写路由；`check-mobile-client`／`check-all`／`check-code-health`／`check-dist-sync` 退出码。
5. 抽核自陈 **≥2 条**读数。

仪器（verifier 自写，**不引用被检方探针**）：`_tmp/c2-mobile-verify/` 下 `{verify-instr,guard-matrix,shell-nav,go-raw,pair-qr-live,write-routes,d3-stat}.mjs`。读数口径＝`ctx-probe`（`text.split(/\r?\n/).length`）。**推读与实跑分列**：下表与 §缺陷 全部为**实跑**读数；唯一一条推读已在 D3 标注并被实跑否定。

## 逐条三态

| # | 判据 | 三态 | 读数（带指纹） |
|---|---|---|---|
| 1 | 指纹比对 | **通过** | 我自己 sha256 复算 7 件，与自陈**逐项相等**：`index.html` 9e371b240ef313fc…／3519B／74L；`client.ts` 98190eca4ecd3eb7…／11247B／194L；`transport-fetch.ts` 3b9351f035f7dc3d…／3397B／62L；`ui-api-mobile.ts` 4389bf093d8cba49…／20246B／392L；`ui-api-mobile-samples.ts` cc715f774033a7f5…／2399B／45L；`ui-api-mobile-form.ts` 2b9787ad19f53d01…／3696B／56L；`task-c2-mobile.md` de46ec5657e32c6c…／7891B／47L（＝自陈 47 行 ≤80）。行数与自陈**逐件相等** |
| 2 | 双地址可用 | **部分通过** | **客户端侧全绿**：守卫矩阵 19 条＋构造期 2 条＋传输层 3 条，`不符项=0`（放行 `localhost`／`127.`／`192.168.`／`10.`／`172.16-31.`／`https://*.trycloudflare.com`／显式 `tunnelHosts`；仍拒 `0.0.0.0`／`::`／字面公网 IP／白名单外域名／`ftp://`／隧道域名走 http）。**但手机页两条面真机路径都断**（见下 §缺陷），故不给"通过" |
| 3 | 失败可见 | **通过** | 自建负控制：`fetch` 真 reject ⇒ `stat="出错了：读地址清单时网络不可达：fetch failed: ENETUNREACH（…）"`，日志首行 `"仍停在当前地址 http://10.65.50.240:8085；不自动回退到别的地址"`，`location.href` **未变**；页面脚本 `location.href` 赋值处数＝**0** ⇒ **无静默回退／无假成功**。负控制有效性：把 `showError` 阉成 no-op ⇒ 屏上错误**消失**（该红就红，检查判有效） |
| 4 | 红线 | **通过** | 真装配路由表：`POST 路由集=["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]`，条数＝5，与 `WRITE_ACTIONS`／`MOBILE_CLIENT_WRITES` **三集合互等**，`超出声明的新增写路由=[]`；`UNAUTH_ROUTES=["GET /pair/qr","GET /mobile"]` 恰 2 条。四检查退出码：`check-mobile-client`=0（5/5，负控制 2/2）、`check-code-health`=0（⑥ 写入口=5）、`check-dist-sync`=0、`check-all`=0（`{"total":38,"passed":28,"failed":0,"skipped":10,"exit":0}`） |
| 5 | 抽核自陈读数 | **通过** | 抽 3 条：① `phone/out/rolesim-v0-debug.apk` **16995 B**＋sha256 **28b4b3f902934198a8d75a8c789bd5c35198541dc93caba6d33b345ac13d5eeb**（自陈逐字相符）；② `phone/apk-src/assets/www/client.js` **8462 B**／sha256 592bcb68513637d0…，与 `app/dist/clients/mobile/client.js` **逐字节同**（自陈同）；③ `task-c2-mobile.md` 47 行（见 #1）。三条全对，未发现夸大 |

## 缺陷（判据 2 判"部分通过"的依据；均为**真跑**读出，非推读）

- **D1 薄壳把带 scheme 的地址改坏**（`phone/apk-src/assets/www/index.html`，指纹 9e371b240ef313fc…）。把该文件 `<script>` **原文切片、一字未改**后真跑 `go()`：输入 `https://x-y.trycloudflare.com` ⇒ 导航目标 **`"https:/mobile"`**；输入 `http://10.6.5.2:8085` ⇒ **`"http:/mobile"`**；输入 `https://x-y.trycloudflare.com/tunnel` ⇒ `"https:/mobile"`。成因＝L53 `var target = (hasScheme ? raw.replace(/\/.*$/, '') : 'http://' + host) + '/mobile';` —— `raw.replace(/\/.*$/, '')` 在 `//` 的**第一个斜杠**处截断。⇒ 自陈所说「**你写的 scheme 就留着**」**与行为不符**：无 scheme 的私网地址可用（`10.65.50.240:8085 → http://10.65.50.240:8085/mobile`），**带 scheme 的两类地址全坏**——正是"在外面用公网地址"那条路。
- **D2 手机页地址清单取不到（hosts 路径与真端点信封不一致）**。真起服务真发请求：`GET /pair/qr` → HTTP 200，响应体 **`{"code":"ok","result":{"serviceId":"…","hosts":[…],"handshakePath":"/handshake","protocolVersion":"v0.1"}}`**（`hosts` 在 `result` 里，顶层 `hosts=undefined`）。而 `ui-api-mobile.ts` 指纹 4389bf093d8cba49… 的页面脚本 **L323** 是 `var hosts = parsed && parsed.hosts ? parsed.hosts : null;`（全文只有这一处取值，**无 `result.hosts` 兜底**）⇒ 真端点下必然走 L324 分支。页面真跑复现：`stat="出错了：读地址清单失败：HTTP 200（ok）"`、清单条目 `[]`。⇒ 自陈「新增『连接地址』段读 `/pair/qr` 的 `hosts`，逐个列成可点链接」在真端点上**列不出来**；把取值径改成 `result.hosts` 后同一仪器即 `双地址＝PASS`（`清单条目=["http://10.65.50.240:8085/mobile（当前地址；换地址请点别的）","https://a-b-c.trycloudflare.com/mobile"]`）。
- **D3（曾疑、已排除，照实记）** 我一度推读「清单读不到时 `stat` 会停在『读地址清单…』」。**实跑否定**：`hosts` 缺＋HTTP 200 时 `stat` 终态＝`"出错了：读地址清单失败：HTTP 200（ok）"`，日志首行＝`"地址清单没读到 ⇒ 仍停在当前地址 http://10.65.50.240:8085，不自动换"` ⇒ 两条失败路径都留可见错误，**不算缺陷**。

## 未核／核不到（不填死）

- 真隧道端点下的端到端可分辨性：**未实测**（本地无隧道程序／无公网），与自陈 §4 的"未核"一致；本报告不复述为"无影响"。
- 拆分两件（`ui-api-mobile-samples.ts`／`-form.ts`）「搬迁后产物逐字节不变」：**本单不判定**（自陈亦未申报）；只核到两件指纹／行数与自陈相符。
- 判据 2 我只核到"配置得进去＋守卫放行"，**未核**真机 APK 里点按的就绪度（无设备）。

---
**本报告指纹**：见最终交付摘要／任务 JSON（大小与 sha256 在**最后一次落盘之后**计算；报告内不自引指纹，避免自指漂移）；本文件 36 行 ≤80。被检件在我核验期间**改动数＝0**：7 件指纹全 `UNCHANGED`（`index.html` 9e371b240ef313fc…／`client.ts` 98190eca4ecd3eb7…／`transport-fetch.ts` 3b9351f035f7dc3d…／`ui-api-mobile.ts` 4389bf093d8cba49…／`-samples.ts` cc715f774033a7f5…／`-form.ts` 2b9787ad19f53d01…／`task-c2-mobile.md` de46ec5657e32c6c…）。证据契约：`app/reports/task-c2-mobile-verify.md` 存在且非空（EXISTS=true nonEmpty=true），契约命令 EXIT=0。
