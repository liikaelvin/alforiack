/**
 * core/plugin —— **功能模块层(插件宿主)**(阶段 9)
 *
 * ★ **结构＝团队构造 · 文档未载**(spec-stage9 §5 阻塞 ①插件最小结构 ②挂载点与生命周期)
 *   ⇒ 登记为**待回流**;本目录只实现"撑起四条裁定"的最小宿主:
 *   ①声明层(可观察) ②可卸载 ③核心不在插件路径内 ④三条可机检。
 *
 * ⚠️ 与其他阶段目录同理:**不进 `core/index.js` 那口桶**。
 */

export {
  CORE_PATH_PREFIXES,
  CORE_UNINSTALL_FORMS,
  OBSERVATION_PROFILE,
  attemptCoreUninstalls,
  createPluginHost,
  shortHash,
  targetsCore,
} from './host.js';
export type { PluginHost } from './host.js';
export {
  CORE_TIME_BASE_COUNT,
  MOUNT_POINTS,
  NO_STATE_ON_STEP_QUOTE,
  assertMountPoints,
  assertNoStatefulStepAnchor,
  mountPointByPoint,
  mountPointViolations,
} from './mount-points.js';
export type { MountPoint } from './mount-points.js';
