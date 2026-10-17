#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""verifier 独立取证：把「真用过的工具名」按角色汇总，并检查该角色 allow 清单是否漏名。
数据源（全部只读）：
  1) C:/Users/lenovo/.dsh/storages/swarm/events.jsonl  —— task/agent-started 事件带 sessionId
  2) C:/Users/lenovo/.dsh/sessions/--C-...--/<sid>/session.v4.jsonl.zstd —— tool/call 事件带真实工具名
  3) team/tools/role-allowlists.json —— 待核的 allow 清单
  4) .dsh-swarm/dependency-board-run-*.md —— task→role 的官方映射（只在报告里引用，不在此脚本硬编码）
用法： python verify-role-usage-crosscheck.py <taskId>=<role> [<taskId>=<role> ...]
"""
import json
import os
import re
import sys
import zlib

EVENTS = r'C:/Users/lenovo/.dsh/storages/swarm/events.jsonl'
SESSROOT = r'C:/Users/lenovo/.dsh/sessions/--C-Users-lenovo-Documents-deepseek-harness-default-workspace--'
ALLOW = r'team/tools/role-allowlists.json'
MAGIC = b'\x28\xb5\x2f\xfd'


def read_zstd_frames(path):
    """会话日志是拼接的 zstd 帧流；必须逐帧解压，只解第一帧会严重少读。"""
    raw = open(path, 'rb').read()
    out = []
    off = 0
    while off < len(raw):
        idx = raw.find(MAGIC, off + 1)
        end = len(raw) if idx == -1 else idx
        try:
            out.append(zlib.decompress(raw[off:end], zlib.MAX_WBITS | 16))
        except Exception:
            # 退化：用 node 内置 zstd 已被证明可行，此处只报错
            raise
        off = end
    return b''.join(out)


def tool_calls(sid):
    p = os.path.join(SESSROOT, sid, 'session.v4.jsonl.zstd')
    if not os.path.exists(p):
        return None, 0, []
    text = read_zstd_frames(p).decode('utf-8', 'replace')
    calls = []
    for line in text.split('\n'):
        if not line.strip():
            continue
        try:
            j = json.loads(line)
        except Exception:
            continue
        if j.get('type') == 'tool/call':
            d = j.get('data') or {}
            if d.get('name'):
                calls.append(d['name'])
    return p, len(text), calls


def main():
    pairs = []
    for a in sys.argv[1:]:
        t, _, r = a.partition('=')
        pairs.append((t, r))
    events = [json.loads(l) for l in open(EVENTS, encoding='utf-8', errors='replace') if l.strip()]
    started = {}
    for e in events:
        if e.get('kind') == 'task/agent-started':
            started.setdefault(e.get('taskId'), []).append(e['data'].get('sessionId'))
    allow = json.load(open(ALLOW, encoding='utf-8'))['_lists']
    print('events lines=%d  task/agent-started=%d' % (len(events), sum(1 for e in events if e.get('kind') == 'task/agent-started')))
    for task, role in pairs:
        sids = started.get(task, [])
        print('--- %s (role=%s) sessions=%s' % (task, role, sids))
        allnames = {}
        for sid in sids:
            p, n, calls = tool_calls(sid)
            if p is None:
                print('    session %s: log not found' % sid)
                continue
            print('    session %s: declen=%d toolcalls=%d' % (sid, n, len(calls)))
            for c in calls:
                allnames[c] = allnames.get(c, 0) + 1
        lst = (allow.get(role) or {}).get('allow', [])
        used = sorted(allnames)
        missing = [u for u in used if u not in lst]
        print('    used=%s' % ','.join('%s:%d' % (k, allnames[k]) for k in sorted(allnames, key=lambda x: -allnames[x])))
        print('    allow(%d)=%s' % (len(lst), ','.join(lst)))
        print('    MISSING_from_allow=%s' % (missing if missing else '[]'))


if __name__ == '__main__':
    main()
