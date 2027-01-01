#!/usr/bin/env python3
"""The letters of the titles, "FF Daimei": Kaisei Tokumin ExtraBold (Font-Kai, SIL Open Font License 1.1, @expo-google-fonts/kaisei-tokumin@0.4.2),
the family that also writes the names of the library and of the night train on their signs.

    python3 tools/titlefont.py      writes assets/fonts/title-a.woff2 (names of the places and of the pages in the bar), title-b.woff2 (the other kana, figures and marks) and title-c.woff2 (the other kanji)

Three files, because the first picture of the town shows one name only: the browser fetches a file when one of its signs is on the screen.
The ranges of a and b stand in js/app/app.css; this program prints them. c has the widest range and stands first there, so the other two win.

Only the signs that titles and names of places and chapters use; everything else falls back to the letters of the text.
The figures get one width, so that a running number does not jump."""
import io, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import letters as L
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
read = lambda f: open(os.path.join(ROOT, f), encoding="utf-8").read()
page = read("index.html")
app = "".join(read("js/app/" + f) for f in sorted(os.listdir(os.path.join(ROOT, "js/app"))) if f.endswith(".js"))
words = "".join(re.findall(r"<(?:h1|h2|h3|h4|strong|legend)[^>]*>([^<]*)<", page))
words += "".join(re.findall(r'"([^"\n]{1,16})"', read("js/journey.js").split("TITLE")[1][:6000]))
# short words of the program: titles, names, 時間 and 分
words += "".join(x for x in re.findall(r':\s*"([^"\n]{2,12})"', app) if re.search(r"[ぁ-ん一-龥ァ-ヶ]", x) and "。" not in x)
kana = "".join(map(chr, [*range(0x3041, 0x3097), *range(0x30A1, 0x30FD)]))
signs = set(words + kana + "0123456789:.,/+-−＋%！？!?・ー「」、。（）()〜 ") - set("\n\t")

font = L.source("kaisei-tokumin", "800ExtraBold")
o = subset.Options()
o.layout_features = ["kern", "palt", "vert"]
o.name_IDs = ["*"]
o.flavor = "woff2"
s = subset.Subsetter(o)
s.populate(unicodes=[ord(c) for c in signs])
s.subset(font)
cmap, hmtx, glyf = font.getBestCmap(), font["hmtx"], font["glyf"]
figs = [cmap[ord(c)] for c in "0123456789"]
wide = max(hmtx[g][0] for g in figs)
for g in figs:
    w, lsb = hmtx[g]
    d = (wide - w) // 2
    if d:
        glyf[g].coordinates.translate((d, 0))
        glyf[g].recalcBounds(glyf)
        hmtx[g] = (wide, lsb + d)
for r in font["name"].names:
    if r.nameID in (1, 4, 6, 16):
        r.string = "FFDaimei" if r.nameID == 6 else "FF Daimei"
LEAD = "キャラクターをつくろう 中央図書館 放課後の教室 カフェ・よあけ カフェ・ブルーム 夜行列車ほしぞら号 和の自習室 大灯台の展望室 天文台 温室 屋上テラス 深夜の自習室 マイホーム 町 記録 受験 設定 集中する"
have = {chr(c) for c in font.getBestCmap()}
lead = set(LEAD) & have
kana = {c for c in have - lead if ord(c) < 0x3100 or ord(c) > 0xFF00}
buf = io.BytesIO()
font.save(buf)


def ranges(signs):
    out, n = [], sorted(map(ord, signs))
    for c in n:
        if out and out[-1][1] == c - 1:
            out[-1][1] = c
        else:
            out.append([c, c])
    return ",".join(f"U+{a:X}" + (f"-{b:X}" if b > a else "") for a, b in out)


for name, part in (("a", lead), ("b", kana), ("c", have - lead - kana)):
    f = TTFont(io.BytesIO(buf.getvalue()))
    s = subset.Subsetter(o)
    s.populate(unicodes=[ord(c) for c in part])
    s.subset(f)
    f.flavor = "woff2"
    out = os.path.join(ROOT, f"assets/fonts/title-{name}.woff2")
    f.save(out)
    print(name, len(part), "signs", os.path.getsize(out), "bytes", ranges(part) if name != "c" else "U+4E00-9FFF")
