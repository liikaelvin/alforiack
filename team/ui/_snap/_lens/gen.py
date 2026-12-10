"""Generate candidate variants from the real artifact. Each variant gets:
   ':hover'->'.fx-hover', first pill carries fx-hover with pinned --lx/--ly.
   usage: python gen.py <src.html> <out.html> <mode> <lx> <ly>
   modes: route1 (drop mask) | route1_nofilter (drop mask + drop hover brightness)
          | ctrl_nolens (drop mask + backdrop-filter: none) | route2 (lens moved to .stage layer)
"""
import sys, io, re

src, out, mode, lx, ly = sys.argv[1:6]
s = io.open(src, encoding='utf-8').read()

s = s.replace('.pill:hover::before', '.pill.fx-hover::before')
s = s.replace('.pill:hover', '.pill.fx-hover')

MASK = """    mask: radial-gradient(circle, #000 62%, transparent 100%);
    -webkit-mask: radial-gradient(circle, #000 62%, transparent 100%);
"""

if mode in ('route1', 'route1_nofilter', 'ctrl_nolens'):
    assert MASK in s, 'mask lines not found'
    s = s.replace(MASK, '')
    if mode == 'route1_nofilter':
        s = s.replace('.pill.fx-hover,\n  .wall-btn:hover {\n    filter: brightness(1.12);\n  }',
                      '.wall-btn:hover {\n    filter: brightness(1.12);\n  }')
    if mode == 'ctrl_nolens':
        s = s.replace('    -webkit-backdrop-filter: url(#lens);\n    backdrop-filter: url(#lens);\n',
                      '    -webkit-backdrop-filter: none;\n    backdrop-filter: none;\n')
    s = s.replace('</style>', '.pill.fx-hover { --lx: %s; --ly: %s; }\n</style>' % (lx, ly))
    s = s.replace('<button type="button" class="pill glass" data-control-id="p1-create-role">',
                  '<button type="button" class="pill glass fx-hover" data-control-id="p1-create-role">')

elif mode == 'route2':
    # lens leaves the pill entirely: a sibling overlay inside .card, above the card's own
    # glass background but below the pill text -> it samples the card + page background only.
    s = s.replace(MASK, '')
    s = s.replace('''  .pill.fx-hover::before {''', '''  .lens-ov::before {''')
    io.open('/dev/null', 'w')
    raise SystemExit('route2 handled separately')

io.open(out, 'w', encoding='utf-8').write(s)
print('wrote', out, mode, lx, ly)
