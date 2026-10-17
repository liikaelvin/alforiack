# task-smoke-mask — 重启后最小冒烟（掩码下读/写/跑命令）
- 角色：档案官 archivist｜2026-10-14T22:40+08:00｜根＝C:\Users\lenovo\Documents\deepseek-harness\default-workspace
- 结论：**通过** —— 读／写／跑命令三样均在，未触发任何 deny 掩码。
- $n ＝ C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe

## 1 写（write 工具 → read 回读）
- 落盘：`_tmp/smoke-mask-20261015/mask-smoke.txt`（write 工具建文件，无退出码）
- 写入（本机 date 实测）：`mask smoke 2026-10-14T22:40:15+08:00`
- 回读（read，total 1 lines）：`1: mask smoke 2026-10-14T22:40:15+08:00`

## 2 读（ctx-probe 取指纹）
- 命令：`$n team/tools/ctx-probe.mjs team/dsh/state-snapshot.md`｜退出码：0
- 原样输出行：`team/dsh/state-snapshot.md | 字节=14074 | 行=113 | sha256_16=d4214f4940dcf5fc | token粗估=7037 | 占32K=21%`
- 指纹：字节=14074｜行=113｜sha256_16=d4214f4940dcf5fc

## 3 跑命令（ledger-index --check）
- 命令：`$n team/tools/ledger-index.mjs --check`｜退出码：0
- 原样输出行：`STAT ledgerHeadings=514 rows=514 noStatus=3 joinedTitles=0 groups=L=61,G=24,R=35,EXP=1,OBS=26,E=1,I=1,T=344,PN=0,K=0,FIX=1,其他=20`
- 另两行原样：`BLOCK lines=567 chars=42217`／`CHECK only（未写盘）；写盘后段内容不变（已幂等）`

## 本角色开工时看得到的工具名清单（可枚举）
- 来源：本会话 harness 声明的工具 schema，共 45 条。
- 文件：read／write／edit／glob／grep／read_image／ops_bash／ops_glob／ops_grep／ops_inspect_local_file／ops_replace／pwsh
- 协作：ask_agent／use_agent／subagent／subagent_fork／send_message／list_agents／interrupt_agent／job_list／job_output／job_kill／swarm_report／swarm_status／todo_write
- 状态：create_goal／get_goal／update_goal／exit_plan_mode／ask_user_question／present／skill／workflow
- 其它：context_lens_code／context_lens_log／cordis_inspect_list／cordis_inspect_query／dfy_visualize_render／load_workspace_dependencies／plugin_manager／recall／recall_pruned／list_pruned／web_fetch／web_search
- 三样本事对应条目在场：读=read＋ops_inspect_local_file＋grep；写=write＋edit；跑命令=ops_bash＋pwsh。

## 边界
- 仅写 `app/reports/task-smoke-mask.md` 与 `_tmp/smoke-mask-20261015/**`；未改 `app/src/**`、未改 `team/**` 账本（ledger-index 为 --check 只读）。未命中凭据类内容。
