# 方寸心云 · 图标交付

## 文件

| 文件 | 用途 | 说明 |
|---|---|---|
| `alforiack.ico` | **桌面、开始菜单**（推荐主用） | 纸底 · 三点渐变，上深下浅 |
| `alforiack-paper.ico` | 备选 | 纸底 · 平涂，无渐变 |
| `alforiack-clear.ico` | **任务栏** | 透明底，发梢外侧带一圈亮边 |
| `preview/` | 预览 | 三版 1024 原图 + 总览对照板 |
| `生成脚本.py` | 重跑用 | 换立绘或改参数后重新生成全套 |

三个 `.ico` 都内嵌 **16 / 24 / 32 / 48 / 64 / 128 / 256** 七档尺寸。

---

## 安装

### 1. 放进源目录（不要放 `product/`）

`product/` 是构建产物，手放会被下次构建覆盖。放到源目录：

```
ui/icon.ico
```

在 `app/scripts/build-product.mjs` 的镜像步骤里加一行，把它一起拷到 `product/ui/`。

### 2. 让快捷方式指向它

```powershell
$lnk = "C:\Users\lenovo\Documents\deepseek-harness\default-workspace\product\方寸心云.lnk"
$s = (New-Object -COM WScript.Shell).CreateShortcut($lnk)
$s.IconLocation = "C:\Users\lenovo\Documents\deepseek-harness\default-workspace\product\ui\icon.ico,0"
$s.Save()
```

改完要清一次图标缓存才立刻生效（否则可能仍是旧图标）：

```powershell
ie4uinit.exe -show
```

### 3. 任务栏版本

Windows 任务栏用的是进程图标。如果启动入口是 `.bat` → `wscript` → `node`，任务栏会显示 node 的图标，这时需要给启动器包一层带图标的 exe，或改用 `.lnk` 启动并在 `IconLocation` 里指定。这一步视你最终的启动方式而定。

---

## 设计参数（改的时候照这个来）

| 项 | 值 |
|---|---|
| 画布 | 正方，圆角半径 22.5%（256px 下 57px） |
| 构图 | 眼睛落在画布高度 40%，脸居中，下巴出画 |
| 渐变 | 顶部 `#cebca0` → 46% `#f0e7d5` → 底部 `#fffdf7` |
| 内描边 | 2px，`#cec4b2`（150/255 透明） |
| 柔光 | 径向，中心 (0.50, 0.66)，半径 0.62，白 40% |
| 四角压暗 | 0.14 |
| 小尺寸 | 16 / 24 / 32 以眼睛为锚点收紧构图后再降采样（1.18–1.40 倍） |

### 三条注意

1. **顶部不要再加深。** 她白色蕾丝头饰和背景亮度接近，抠图靠 0.955 的阈值加小洞闭合才分开；顶部压太深，蕾丝褶缝里会重新透出褐色。
2. **要更“上深”，加深四角而不是整条顶边。** 改 `vignette(S, 0.14)` 这个参数，角上的背景面积大，不会出细缝。
3. **16px 是单独收构图画的，不是等比缩。** 直接缩会把鳍耳和蝴蝶结糊掉。

---

## 重跑

```bat
python 生成脚本.py
```

脚本里需要改两处路径：

- `SRC`：立绘原图路径
- 输出目录：`HERE`（默认为脚本所在目录）

换一张立绘时，可能要微调三个数：`EYE_PY`（眼睛在源图里的 y 像素）、`FACE_CX`（脸的 x 像素）、`CROP_SIDE`（裁切边长）。这三个值决定构图，看着调即可。

---

## 来源说明

- 立绘：项目所有者提供
- 处理：`生成脚本.py`，纯 PIL + numpy + scipy，无外部服务
- 抠图：亮度分级（阈值 0.955）+ 连通域（只删连到边缘的背景）+ 局部平坦度判定 + 形态学闭运算补洞