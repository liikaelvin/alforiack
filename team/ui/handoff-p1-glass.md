# P1 屏玻璃样张 · 交件单

## 1. 文件

| 文件 | 用途 | 指纹 |
| --- | --- | --- |
| `team/ui/p1-glass.html` | **交付样张**（单文件，零第三方，零外链） | 8971 B / 260 行 / sha16 `be8a0023` |
| `team/ui/lg-we.html` | 同配方的对照版（加了失真实验残迹已清） | 10122 B / 280 行 |
| `team/ui/lg-map.png` | 已废弃（位移图，方案中止，勿接） | 150 B |

## 2. 配方（数值即规格，勿改写）

```
填充      rgba(255,255,255,0.45)          /* 暗壁纸 rgba(255,255,255,0.18) */
釉面      linear-gradient(180deg,
            rgba(255,255,255,0.16),
            rgba(255,255,255,0.05) 38%,
            rgba(255,255,255,0.02))
背滤      blur(16px) saturate(1.8) brightness(1.04) contrast(1.01)
阴影      inset 0 1px 0   rgba(255,255,255,0.32)
          inset 0 -1px 0  rgba(255,255,255,0.08)
          inset 0 0 0 1px rgba(255,255,255,0.30)
          0 12px 40px     rgba(0,0,0,0.12)
          0 0 0 1px       rgba(255,255,255,0.12)
```

来源：所有者正在使用的 `dsh-plugin-wallpaper-engine`（`profiles/desktop`）玻璃配方，
Lead 从其 `lib/client.js` 提取，经所有者确认「静态的效果很好」。

## 3. 交互

| 元素 | 反应 |
| --- | --- |
| `.card` | **零反应**（无 hover、无 active、无位移） |
| `.pill` hover | `filter: brightness(1.12)` |
| `.pill:active` | `transform: scale(0.985)` |
| 焦点 | `:focus-visible` 轮廓 |

## 4. 两套皮肤

`body[data-wall="light"|"dark"]` 控制。切换后玻璃 alpha 在 `.45` / `.18` 间切，
正文色在 `#17181c` / `#f2f5fa` 间切，壁纸色团换深色一档。

## 5. 已知边界（重要）

1. **不做畸变/折射**。已实测：`backdrop-filter: url(#svgFilter)` 在本机 Chromium
   不产生有效位移（只开关 url 的最大像素差 20，差 >20 的像素为 0）。
   WebGL 方案技术上可行（边缘平均差 46.5、中心 0），但**淡色模糊壁纸下人眼看不见**，
   已中止。
2. **背景必须有结构**。当前壁纸是模糊色块，玻璃的"通透感"主要来自
   `saturate(1.8)` 对底色的加浓，不来自折射。
3. 亮壁纸下整体偏浅，是 45% 白填充与淡壁纸共同结果，非缺陷。

## 6. 代码组接入点

- 玻璃面：`.card` / `.pill`，统一类名 `.glass`
- 皮肤开关：`body[data-wall]`
- 需替换为 token 时，把第 2 节的五个数值分别映射到语义 token
  （surface / sheen / blur-stack / shadow-stack），**不要**在组件里写裸值。

## 7. 未做

- 六态（默认/悬停/按下/焦点/禁用/加载）未出图
- 玻璃配方尚未落进 `team/ui/design-tokens.css` 的两套皮肤
- P2–P9 屏未做

## 8. 验证记录

```
grep 读数（p1-glass.html）:
  rgba(255,255,255,0.45)                                   1
  blur(16px) saturate(1.8) brightness(1.04) contrast(1.01) 3
  inset 0 0 0 1px rgba(255,255,255,0.30)                   3
  0 0 0 1px rgba(255,255,255,0.12)                         3
  brightness(1.12)                                         1
  scale(0.985)                                             2
  max-width: 620px                                         1
  .card:hover                                              0
  feDisplacementMap / url(# / feTurbulence / mask-composite / --lx / --px   全 0
  http / <script src= / <link                              0
```

截图：`_tmp/shot/p1_light.png`、`_tmp/shot/p1_dark.png`（2200×1800，@2x）
