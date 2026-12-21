"""Gera o subconjunto da fonte Material Symbols Outlined a partir do pacote npm
material-symbols (sem depender do Google Fonts).

Uso: python3 scripts/build-icon-font.py <fonte-completa.woff2> <saida.woff2> nome1 nome2 ...

Mantém só as ligaduras pedidas, fixa GRAD=0, opsz=24 e wght=500 e preserva o
eixo FILL, para que font-variation-settings "FILL" 1 continue funcionando.
"""
import sys
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib import instancer

src, out, *names = sys.argv[1:]
font = TTFont(src)
cmap = font.getBestCmap()
rev = {g: c for c, g in cmap.items()}
wanted = set(names)
outputs = set()
found = set()
for lookup in font["GSUB"].table.LookupList.Lookup:
    for sub in lookup.SubTable:
        table = getattr(sub, "ExtSubTable", sub)
        if not hasattr(table, "ligatures"):
            continue
        for first, ligs in table.ligatures.items():
            for lig in ligs:
                text = "".join(chr(rev[n]) if n in rev else "" for n in [first, *lig.Component])
                if text in wanted:
                    outputs.add(lig.LigGlyph)
                    found.add(text)
missing = sorted(wanted - found)
if missing:
    print("Ícones inexistentes na Material Symbols:", ", ".join(missing))
    sys.exit(2)

opts = subset.Options()
opts.layout_closure = False
opts.layout_features = ["liga", "rlig", "calt", "ccmp"]
opts.flavor = None
opts.name_IDs = ["*"]
opts.notdef_outline = True
sub = subset.Subsetter(options=opts)
letters = "abcdefghijklmnopqrstuvwxyz0123456789_ "
sub.populate(text=letters, glyphs=sorted(outputs))
sub.subset(font)
font = instancer.instantiateVariableFont(font, {"GRAD": 0, "opsz": 24, "wght": 500})
font.flavor = "woff2"
font.save(out)
print(f"{len(found)} ícones")
