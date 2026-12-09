/**
 * product/desktop/control-origin.mjs —— **启动器控制口的跨源闸**（纯函数，零 I/O）
 *
 * ## 为什么要有
 * 控制口（`__new`／`__switch`／`__delete`／`__restore`／`__rename`／`__sessions`）能改档案目录，地址在
 * `127.0.0.1:<控制端口>`。改前它对所有来源回 `access-control-allow-origin: *`，且预检在业务之前
 * 无条件 204 ⇒ 用户开着心云时，**任意网页**都能 `fetch('http://127.0.0.1:<控制口>/__archives')`
 * 读到档案列表，再 `POST /__delete` 把档案删掉（现在先留 30 分钟可恢复，见 `archive-trash.mjs`，但人已经吓一跳）。
 *
 * ## 口径
 * - 页面本身只有一个源：窗口开的是后端地址（`http://127.0.0.1:<后端端口>/`），控制口是跨源调用；
 *   控制口自己的地址也放行（本机浏览器直接打开时同源）。
 * - 只认 `127.0.0.1` 与 `localhost` 两种写法，只认这两个端口。
 * - **非浏览器客户端**（curl／脚本）不带 `Origin` ⇒ 放行（本机工具链要用）。
 * - 浏览器带来了别的 `Origin`（任何网站，含 `null`）⇒ 预检直接 403、POST 直接 403。
 */

/** 放行的来源集合（两个端口 × 两种写法）。 */
export function allowedOriginsOf(input) {
  const backend = `http://127.0.0.1:${String(input.backendPort)}`;
  const control = `http://127.0.0.1:${String(input.controlPort)}`;
  return new Set([
    backend,
    backend.replace('127.0.0.1', 'localhost'),
    control,
    control.replace('127.0.0.1', 'localhost'),
  ]);
}

/** 请求带来的 `Origin`（没有 ⇒ `null`；`Origin: null` 按字符串 `'null'` 处理，不放行）。 */
export function originOf(req) {
  const value = req?.headers?.origin;
  return typeof value === 'string' && value !== '' ? value : null;
}

/** 这个来源放不放行。 */
export function originAllowed(origin, allowed) {
  return origin !== null && allowed.has(origin);
}

/** 回给这个请求的 CORS 头：放行才回（且回具体来源，不回 `*`），否则一个都不回。 */
export function corsHeadersFor(req, allowed) {
  const origin = originOf(req);
  if (!originAllowed(origin, allowed)) return {};
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-headers': 'content-type',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
  };
}

/**
 * 这个请求该不该拒：
 * - 预检：来源不放行就拒（403）；
 * - 改档类 POST：来源不放行就拒；不带 Origin 的放行（本机工具链）。
 */
export function blockedByOrigin(req, allowed) {
  const origin = originOf(req);
  if (origin === null) return false;
  if (originAllowed(origin, allowed)) return false;
  return req?.method === 'OPTIONS' || req?.method === 'POST';
}
