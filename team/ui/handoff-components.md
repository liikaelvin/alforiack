# 组件层 · 交件单

面向「代码组 UI 计划下来后直接填」的可复用零件，不是单屏稿。

## 1. 文件

| 文件 | 用途 | 指纹 |
| --- | --- | --- |
| `team/ui/design-tokens.css` | **token 层**，两套皮肤 | 6434 B / 172 行 / sha16 `2c6be3b2` |
| `team/ui/components-glass.html` | **组件样张**，十件道具 | 17572 B / 416 行 / sha16 `0feb4d81` |
| `team/ui/p1-glass.html` | 单屏示例（可删，仅作参考） | 8971 B / 260 行 |

## 2. token 结构

```
:root
  ├─ 第一层 raw      纸感色值 / 玻璃配方原始值（--raw-glass-*）
  ├─ 第二层 语义     纸感默认值（--bg --panel --ink --accent … --surface-*）
  └─ 第三层 尺度     字阶 / 间距 / 圆角 / 动效 / 状态幅度

body[data-skin="glass"]
  └─ 只覆盖「面」相关语义 token：--surface-fill / --surface-sheen /
     --surface-backdrop / --surface-shadow / --r-card / --accent 及状态色

body[data-skin="glass"][data-wall="dark"]
  └─ 填充压到 18%，文字转浅，状态色提亮
```

**玻璃配方固化为 token**（改这些等于改材质，需重新验收）：

```
--raw-glass-fill-light   rgba(255,255,255,0.45)
--raw-glass-fill-dark    rgba(255,255,255,0.18)
--raw-glass-blur         16px
--raw-glass-saturate     1.8
--raw-glass-brightness   1.04
--raw-glass-contrast     1.01
--raw-glass-sheen-a/b/c  0.16 / 0.05 / 0.02
--raw-glass-rim          0.30
--raw-glass-outline      0.12
```

## 3. 状态色

| 皮肤 | accent | ok | warn | danger |
| --- | --- | --- | --- | --- |
| 纸感 | `#8a6a3b` | `#4f7a56` | `#a06a24` | `#9c4a3c` |
| 玻璃·亮 | `#2563eb` | `#157f5a` | `#a8690b` | `#c33b4e` |
| 玻璃·暗 | `#5b8cff` | `#34a97e` | `#d09327` | `#e05a6b` |

## 4. 组件清单

`.ui-btn` ＋ 四型（`--primary` / `--glass` / `--ghost` / `--danger`）、
`.ui-input`、`.ui-card`、`.ui-seg`、`.ui-badge`、`.ui-alert`、
`.ui-menu`、`.ui-switch`、`.ui-check`、`.ui-range`。

强调一律用 **染色**（`color-mix(var(--panel) 62%, var(--accent))`），
与徽标、提示条、焦点环同一套语言。已与所有者确认保持染色，不改实心。

## 5. 怎么填一屏

1. 页面根上写 `data-skin`（纸感可省略）与 `data-wall`（仅玻璃用）
2. 结构用 `.ui-card` / `.ui-surface` 装内容，交互件用 `.ui-btn` / `.ui-pill` 等
3. **不要在页面里写任何裸色值或裸模糊值**，缺什么就往 token 层补
4. 卡片恒为静态：`.ui-card:hover` 显式置 `filter: none; transform: none`

## 6. 已知边界与缺口

**边界**
- 不做畸变/折射：`backdrop-filter: url(#svgFilter)` 在本机 Chromium 不产生有效位移
  （只开关 url 的最大像素差 20、差 >20 的像素 0）；WebGL 可行但淡色模糊壁纸下肉眼不可见，已中止
- 纸感皮肤下玻璃 token 为 `none`，组件自然降级为实色面板，**不需要** JS 判断设备

**缺口**
- 输入框错误态未做（蓝图 §5 另有统一「空态与错误」口径，等该阶段再补）
- 骨架屏只做了列表三行一种形态

**已补**
- 禁用态：六类控件（按钮、输入框、开关、复选框、滑块、分段控件），
  `opacity: var(--state-disabled-opacity)` ＋ `filter: var(--state-disabled-filter)`
  ＋ `cursor: not-allowed`，并显式清掉禁用态的 hover/active 变化。
  实测：`.ui-btn` / `.ui-input` / `.ui-switch`(label) / `.ui-check`(label) 均为
  `opacity 0.45`、`grayscale(1)`。
- 窄屏（≤640px）：`--sp-5/--sp-6/--r-card` 收窄，按钮通栏，容器内边距收到 `--sp-4`。
  用 iframe 精确模拟 390px 实测：`overflow = 0`，卡片正常换行。
- 加载态（U1 收尾）：`.ui-btn.is-loading`（`pointer-events: none`，右侧细环
  `ui-spin`，文字宽度不跳）、`.ui-skeleton`／`.ui-skeleton-list`（`ui-shimmer`
  亮带，`--state-loading-duration: 1200ms`）、`prefers-reduced-motion` 下动画全关。
  实测：`pointerEvents=none`、`::after animationName=ui-spin`、
  `.ui-skeleton animationName=ui-shimmer`。
- 六态总览（样张第 13 节）：同一颗按钮六态并排（默认/悬停/按下/焦点/禁用/加载），
  类名模拟，不动真实交互规则。

**六态对账（对应 ui-blueprint.md §4）**

| 态 | 实现 | 实测 |
| --- | --- | --- |
| 默认 | — | — |
| 悬停 | `filter: brightness(1.12)` | 样张第 01 节 |
| 按下 | `transform: scale(0.985)` | 样张第 01 节 |
| 焦点 | `:focus-visible` 描边＋外偏移 2px | 样张第 13 节 |
| 禁用 | `opacity .45` ＋ `grayscale(1)` | 已实测 |
| 加载 | `is-loading` ＋ `ui-spin` 细环 | 已实测 |

**测法注意事项**
- 无头 Edge 的窗口宽度有下限（实测约 468 CSS px），`--window-size=390` 不会真的变成 390。
  验证窄屏必须用 **iframe 固定 390px** 再看其内部 `documentElement`，否则会把
  「截图裁剪」误判成「布局溢出」。

## 7. 验证记录

```
design-tokens.css 三态解析（Edge 无头 dump-dom）
  纸感   : accent=#8a6a3b ok=#4f7a56 danger=#9c4a3c
  玻璃亮 : accent=#2563eb ok=#157f5a danger=#c33b4e
  玻璃暗 : accent=#5b8cff ok=#34a97e danger=#e05a6b

components-glass.html
  组件类名命中：primary 3 / glass 2 / ghost 3 / danger 3 / input 5 / card 5 /
                seg 10 / badge 7 / alert 8 / menu 5 / switch 8 / check 7 / range 6
  组件规则裸色值：0
  .ui-card:hover：0
  外链 / 第三方：0
```

截图：`_tmp/shot/comp_paper.png`、`_tmp/shot/comp_glass.png`、`_tmp/shot/cg_top.png`
