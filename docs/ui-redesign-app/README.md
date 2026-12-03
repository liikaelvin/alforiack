# 方寸心云 UI 壳

双击 `index.html` 即可看。纯静态，不接后端，不会动现有产品档案。

## 演示流程

开屏 → 安全声明 → 模型设置 → 欢迎 → 建档 ①—⑥ → 对话页。

模型设置里的「获取模型」「测试并保存」是模拟请求；模型列表返回 `deepseek-chat` / `deepseek-reasoner`。

## 直接看某一页

在地址后面加参数：

- `?preview=legal`
- `?preview=model`
- `?preview=welcome`
- `?preview=onboard&step=1` 到 `step=6`
- `?preview=coach&coach=1` 到 `coach=3`
- `?preview=chat`
- `?preview=settings`

刷新会回到开屏，方便重看。
