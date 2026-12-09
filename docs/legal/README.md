# docs/legal —— 源码公开发布前的两份文本

这是产品**首次启动「开始之前」那一屏**要用的两份文本，也就是界面里两个 `legal-block` 占位符的内容：

| 文件 | 用途 | 界面上对应 |
|---|---|---|
| `用户须知.md` | 使用条款／免责／AI 内容责任 | 「用户须知」块 |
| `隐私声明.md` | 数据落盘、联网情形、删除方式 | 「隐私声明」块 |
| `ui-legal.js` | 可直接粘进 `team/ui/app.js` 的屏幕版（HTML 片段） | 待接入 |

两份文本的措辞、默认值、路径全部按**当前代码与成品目录实测**写，不是通用模板。核对表见下文「事实依据」。

---

## 一、发布前必须补齐的占位符

正文里用【待填】标出，共五处：

1. ~~作者／维护者名称~~ **已填：KaElvin Lii**（2026-12-09）
2. ~~管辖法院~~ **已用通用表述：作者住所地有管辖权的人民法院**（2026-12-09；要写具体法院名可改）
3. ~~联系邮箱~~ **已填：873388746@qq.com**（2026-12-09）
4. **LICENSE**：已确定用 **PolyForm Noncommercial 1.0.0**（`LICENSE` 在仓库根目录，著作权人：KaElvin Lii）。它不是 OSI 开源许可，所以对外措辞是「源码公开／source-available」，不要写「开源」。作者保留另行授予商业许可的权利。
5. ~~生效日期~~ **已填 2026-12-09**（第一阶段发布日）。

> 说明：这两份是**技术性草稿**，不是法律意见。正式对外发布前，建议请执业律师按发布地法律审一遍，尤其「未成年人」「生成式 AI 标识」「责任限制」「跨境」四处——不同法域差异很大。

## 二、事实依据（改代码时请同步改声明）

| 声明里的说法 | 依据 | 改了要动哪 |
|---|---|---|
| 聊天记录只留最近 500 行 | `app/src/adapters/chat-log-wire.ts` 的 `CHAT_LOG_MAX_LINES` | 隐私声明 8.1、三、UI 版 |
| 定位 1 小时、天气 15 分钟 | `app/data/wx-refresh.json` 的 `locationTtlSeconds`／`weatherTtlSeconds` | 隐私声明 4.3 |
| 现实同步默认关（建档第③步可开） | `team/ui/app.js` 世界设置；关闭后 `wx-refresh.ts` 不发起任何请求 | 隐私声明 4、9 |
| 端口 8099／8100／8101、令牌 `product-local-token` | `app/src/cli/serve.ts`、`product/desktop/launch.mjs` | 隐私声明 4.5、5.4 |
| 体验改进计划默认关、只写本机 `experience.jsonl` | `app/src/adapters/ui-api-turn-report.ts`、`product-preferences.ts` | 隐私声明 3、4、11 |
| 反馈只写本机 `feedback.jsonl` | `app/src/adapters/ui-api-feedback.ts` | 隐私声明 3 |
| API Key 明文存 `state/preferences.json` | `app/src/adapters/product-preferences.ts` | 隐私声明 3、5 |
| 未配置时读 `~/.dsh` 的配置与凭据 | `app/src/adapters/model/dsh-config.ts` | 隐私声明 5.2 |
| 删档案 → `.trash/<编号>/` 留 30 分钟可恢复，过期真删 | `product/desktop/archive-trash.mjs`、`launch.mjs` 的 `__delete`／`__restore` | 隐私声明 8.2 |
| 无遥测／无自动更新 | 全树无统计 SDK、无 updater（`clipboard`／`getUserMedia`／`autoUpdater` 均零命中） | 隐私声明 2 |

**维护规则**：新增联网端点、新增落盘文件、改变默认值（TTL、端口、截断行数）、改变删除方式——这四类改动必须同时更新声明，否则文本就变成假话。

## 三、怎么接进界面（三步）

当前 `team/ui/app.js` 的 `legalView()` 里是两个空块：

```js
<div class="legal-title">用户须知</div><div class="legal-block"></div>
<div class="legal-title">隐私声明</div><div class="legal-block"></div>
```

1. 把 `ui-legal.js` 里的常量与 `legalText()` 函数粘到 `team/ui/app.js`（放在 `legalView()` 之前）。
2. 把上面两行替换为：

   ```js
   <div class="legal-title">用户须知</div><div class="legal-block">${legalText('user')}</div>
   <div class="legal-title">隐私声明</div><div class="legal-block">${legalText('privacy')}</div>
   ```

3. `team/ui/styles.css` 追加滚动样式（现有样式只有 `min-height:96px`，长文本不滚动会撑破弹层）：

   ```css
   .legal-block{max-height:220px;overflow:auto;padding:12px 14px;font-size:12.5px;line-height:1.75;color:var(--dim)}
   .legal-block h4{margin:12px 0 4px;font-size:12.5px;color:var(--ink)}
   .legal-block p{margin:0 0 8px}
   ```

4. 重建成品：`node app/scripts/build-product.mjs`（**不要手改 `product/`**，它每次构建整棵覆盖）。

`ui-legal.js` 是屏幕版：章节压缩、要点保留，与 `用户须知.md`／`隐私声明.md` 同源；改 md 后请同步改这个文件（或在接入时改成构建期注入，避免两份文本漂移）。

## 四、为什么这两份要写这么细

源码公开软件的「隐私声明」最常见的失效方式是：文本写「不上传任何数据」，代码里却有一个默认开启的天气请求和一个明文 Key 文件。本仓库的核对表就是为了让这一条可以被审阅——**声明里每个事实都能指到一行代码**。