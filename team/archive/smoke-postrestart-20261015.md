# 冒烟证据 · 重启后（2026-10-15）

- 用途：证明收紧 toolFilter.allow=[10–15] 并重启后，swarm 角色仍可读／跑命令／写。
- 当前时间（实测）：2026-10-14T21:13:41+08:00（本机 date）。
- 三步摘要：读＝state-snapshot.md 前 5 行取到（含标题行）；跑＝node _tmp/ctx-probe.mjs --big 退出码 0，汇总首行表头「文件 | 字节 | 行 | token粗估 | 占32K | 判读」；写＝本件落盘成功。三项全通过，无失败点。
- 角色与工具：档案官 archivist；实际用到 ops_inspect_local_file（读）、ops_bash（跑命令＋落盘写）、ops_glob（定位）。
