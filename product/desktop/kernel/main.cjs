/**
 * 心云的窗口内核（Electron 主进程）—— 只做「开一个没有浏览器外壳的窗口」这一件事
 *
 * 用法（由 `launch.mjs` 调用）：
 *   kernel/electron.exe kernel/main.js "http://127.0.0.1:<页面端口>/app.html?api=…&token=…"
 *
 * 为什么不用系统 Edge 的 `--app`：
 *   Edge 会把自己的登录同步框、首次运行、扩展等带到窗口里（实测：一个「我们现在正在你的所有设备上同步你的浏览数据」
 *   的模态把页面挡在后面，看起来就是白屏）；而且要用户机器上必须有 Edge。
 *   这里用随成品带走的 Electron 内核：窗口里只有心云这一页，没有地址栏、没有标签页、没有登录框。
 *
 * 规矩：
 *   1. 只加载传进来的那一个地址；不注入脚本、不开 nodeIntegration（页面仍是普通网页）。
 *   2. 窗口大小/位置：`XINYUN_WINDOW_SIZE`（`宽,高`）×`XINYUN_WINDOW_POS`（`x,y`）；都不给 ⇒ 主屏居中偏上。
 *   3. 窗口关掉 = 退出本进程（`launch.mjs` 靠进程退出判定「她那边该收尾了」）。
 *   4. 不读写任何运行态文件，不碰后端（后端由 `launch.mjs` 管）。
 */
const { app, BrowserWindow, Menu, screen } = require('electron');

/**
 * 验收用：`XINYUN_USER_DATA=<目录>` ⇒ 这一次跑用独立 profile（不碰用户平时的 localStorage）。
 * 平时不给 ⇒ 走 Electron 缺省的 userData。自动化验收靠它做到「每次都从没同意过声明的状态开始」。
 */
const userDataDir = process.env.XINYUN_USER_DATA;
if (typeof userDataDir === 'string' && userDataDir.trim() !== '') {
  app.setPath('userData', userDataDir.trim());
}

const url = process.argv[2];
if (typeof url !== 'string' || url === '') {
  console.error('[kernel] 缺页面地址（第一个参数）⇒ 不起窗口');
  app.exit(2);
}

// 验收用：`XINYUN_DEBUG_PORT=8102` ⇒ 开一个只绑本机的调试口，供 DOM 层自动化读写页面。
// 平时不给就不开（用户面上什么都不多）。
const debugPort = Number(process.env.XINYUN_DEBUG_PORT);
if (Number.isFinite(debugPort) && debugPort > 0) {
  app.commandLine.appendSwitch('remote-debugging-port', String(debugPort));
  app.commandLine.appendSwitch('remote-debugging-address', '127.0.0.1');
}

/** `宽,高` → 两个正整数（缺省 1000×700）。 */
function sizeOf(text) {
  const parts = String(text ?? '').split(',').map((item) => Number(item.trim()));
  const width = Number.isFinite(parts[0]) && parts[0] >= 480 ? Math.round(parts[0]) : 1000;
  const height = Number.isFinite(parts[1]) && parts[1] >= 380 ? Math.round(parts[1]) : 700;
  return { width, height };
}

/** `x,y` → 位置；不合法 ⇒ `null`（那就用主屏居中偏上）。 */
function positionOf(text) {
  if (typeof text !== 'string' || text.trim() === '') return null;
  const parts = text.split(',').map((item) => Number(item.trim()));
  if (!Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) return null;
  return { x: Math.round(parts[0]), y: Math.round(parts[1]) };
}

const size = sizeOf(process.env.XINYUN_WINDOW_SIZE);
let mainWindow = null;

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  const area = screen.getPrimaryDisplay().workArea;
  const asked = positionOf(process.env.XINYUN_WINDOW_POS);
  const x = asked === null ? Math.round(area.x + (area.width - size.width) / 2) : asked.x;
  const y = asked === null ? Math.round(area.y + area.height * 0.08) : asked.y;

  mainWindow = new BrowserWindow({
    width: size.width,
    height: size.height,
    x,
    y,
    minWidth: 720,
    minHeight: 520,
    title: '心云',
    autoHideMenuBar: true,
    backgroundColor: '#f6f5f2',
    show: false,
    webPreferences: {
      // 页面只是普通网页：不开 node、不注入预加载脚本、放到沙箱里跑
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      spellcheck: false,
    },
  });
  mainWindow.setMenuBarVisibility(false);
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('closed', () => { mainWindow = null; app.quit(); });
  mainWindow.loadURL(url);
});

app.on('window-all-closed', () => app.quit());
