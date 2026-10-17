#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""verifier 独立重取工具名集合（不引用被验方脚本）。
用法:
  python verify-tools-20261015.py extract  <listTools.json>            # 从 spill 的 listTools 结果重取名字集合
  python verify-tools-20261015.py compare  <live.json> <known.json>    # 与 known-tools.json 比对（含 coverage 交叉核对）
  python verify-tools-20261015.py typo     <live.json> <known.json>    # 负控制：把一个真名改一个字符，必须被判为差异
只读，不写任何文件。
"""
import hashlib
import json
import sys


def sha16(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(65536), b''):
            h.update(b)
    return h.hexdigest()[:16]


def load_live(p):
    j = json.load(open(p, encoding='utf-8'))
    tools = j['data']['tools']
    return [t['name'] for t in tools], len(tools)


def load_known(p):
    j = json.load(open(p, encoding='utf-8'))
    names = [t['name'] if isinstance(t, dict) else t for t in j['tools']]
    return names, j


def cmd_extract(live):
    names, n = load_live(live)
    print('sha256_16(live dump) =', sha16(live))
    print('live count =', n)
    print('LIVE_NAMES=' + ','.join(sorted(set(names))))
    dup = [x for x in set(names) if names.count(x) > 1]
    print('live dup =', dup)


def cmd_compare(live, known):
    ln, n = load_live(live)
    kn, kj = load_known(known)
    ls, ks = set(ln), set(kn)
    print('sha256_16(live)  =', sha16(live))
    print('sha256_16(known) =', sha16(known))
    print('side L (live listTools) count =', n, 'unique =', len(ls))
    print('side K (known-tools.json) count =', len(kn), 'unique =', len(ks))
    print('only_in_K =', sorted(ks - ls))
    print('only_in_L =', sorted(ls - ks))
    print('K_not_in_L_count =', len(ks - ls), ' L_not_in_K_count =', len(ls - ks))
    # coverage 自洽性
    cov = kj.get('coverage', {})
    a = set(cov.get('onlyInA', []))
    b = set(cov.get('onlyInB', []))
    declared_onlyB = b
    actual_onlyL = ls - ks
    print('coverage.onlyInB 声明 =', sorted(declared_onlyB))
    print('coverage.onlyInB vs 实测 only_in_L 一致?', declared_onlyB == actual_onlyL)
    print('coverage.onlyInA 条数 =', len(a), '(无法在本机复现 A 源，仅登记)')


def cmd_typo(live, known):
    """负控制：在 live 侧把一个真名改一个字符，比对必须报出差异；另配正样本。"""
    ln, _ = load_live(live)
    kn, _ = load_known(known)
    ls, ks = set(ln), set(kn)
    # 正样本：原样比对，差异必须为空
    pos_only_l = ls - ks
    pos_only_k = ks - ls
    print('[pos] 原样 only_in_L =', sorted(pos_only_l), ' only_in_K =', sorted(pos_only_k))
    pos_ok = (len(pos_only_l) == 0 and len(pos_only_k) == 0)
    # 负样本：挑一个同时存在于两侧的真名，改一个字符
    common = sorted(ls & ks)
    victim = None
    for cand in common:
        if len(cand) > 3:
            victim = cand
            break
    if victim is None:
        print('[neg] 找不到可改的真名 ⇒ 负控制无效')
        return 1
    mutated = victim[:-1] + ('X' if victim[-1] != 'X' else 'Y')
    lm = set(ls)
    lm.discard(victim)
    lm.add(mutated)
    neg_only_l = lm - ks
    neg_only_k = ks - lm
    print('[neg] 把真名', repr(victim), '改为', repr(mutated))
    print('[neg] only_in_L =', sorted(neg_only_l))
    print('[neg] only_in_K =', sorted(neg_only_k))
    neg_ok = (mutated in neg_only_l) and (victim in neg_only_k)
    print('[result] 正样本通过 =', pos_ok, '｜ 负控制真报差异 =', neg_ok)
    return 0 if (pos_ok and neg_ok) else 1


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'extract':
        cmd_extract(sys.argv[2])
    elif mode == 'compare':
        cmd_compare(sys.argv[2], sys.argv[3])
    elif mode == 'typo':
        sys.exit(cmd_typo(sys.argv[2], sys.argv[3]))
    else:
        print(__doc__)
        sys.exit(2)
