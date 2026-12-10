"""Build test harness copies of lg-we.html:
   - ':hover' on .pill -> '.fx-hover' (so headless can force hover)
   - add fx-hover to first pill, pin --lx/--ly
   usage: python mkvariant.py <src.html> <dst.html> <lx> <ly>
"""
import sys, re, io

src, dst, lx, ly = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
s = io.open(src, encoding='utf-8').read()

# 1) .pill:hover -> .pill.fx-hover  (also .pill:hover::before)
s = s.replace('.pill:hover::before', '.pill.fx-hover::before')
s = s.replace('.pill:hover', '.pill.fx-hover')

# 2) pin lens position on the first pill via a class rule (no inline needed)
s = s.replace('</style>',
              f'.pill.fx-hover {{ --lx: {lx}; --ly: {ly}; }}\n</style>')

# 3) add fx-hover class to first .pill
s = s.replace('<button type="button" class="pill glass" data-control-id="p1-create-role">',
              '<button type="button" class="pill glass fx-hover" data-control-id="p1-create-role">')

io.open(dst, 'w', encoding='utf-8').write(s)
print('wrote', dst, 'lx=', lx, 'ly=', ly)
