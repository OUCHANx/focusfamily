"""Makes the letters of the app, the family "FF Maru" (all sources: SIL Open Font License 1.1, assets/fonts/OFL.txt), cut into small files so that a visitor loads only the signs that are on the screen.
     pip install fonttools brotli
     python3 tools/fonts.py          downloads the sources once (npm packages, compared with a checksum) and writes assets/fonts/ again
     python3 tools/fonts.py check    no download: which signs of the pages are in none of the two app files (they still show, from a later file)
   What the family is made of (weights 500 text, 700 strong, 800 titles and big numbers):
     M PLUS Rounded 1c    everything, except
     Nunito               the figures and the signs that stand with them (0-9 : . , + - − / %): round ends, every figure equally wide, so a running clock
                          stands still. Drawn between two of its weights until the strokes are as strong as the Japanese beside them; the colon is lifted to the middle.
     Zen Maru Gothic      every sign M PLUS Rounded does not have (1,983: rare kanji of names, old forms, some symbols)
   and what is repaired: signs stand in the middle of the line (880 above, 120 below), and where two signs like 」「 or 。」 meet, half of the empty space goes away (kern, works in every browser).
   Files per weight:
     a        kana, numbers, punctuation and the kanji of the first screens (tools/fonts/first.txt); index.html asks for these three at once
     b        the other kanji of the app's own words (tools/fonts/app.txt)
     c01 ...  the next 1,500 kanji by how often they are used (tools/fonts/rest.txt): names, goals and messages that students write
     d01 ...  every other sign of the family in the order of its number, so that one short range describes a file
   New words on the screen need no new run: a sign that is not in a or b is found in c or d. Add it to app.txt when many are missing (see check)."""
import hashlib, io, os, re, sys, tarfile, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT, LISTS, TMP = os.path.join(ROOT, "assets/fonts"), os.path.join(HERE, "fonts"), os.path.join(HERE, "build", "fonts")
NAME, FILE = "FF Maru", "ff-maru"
NPM = "https://registry.npmjs.org/@expo-google-fonts/"
PACKS = {
    "m-plus-rounded-1c-0.4.4": "273d6b5f5a4de023effb8192adfa898806545e6495f6ca062bc19f067eec76bb",
    "zen-maru-gothic-0.4.2": "dc433db87f2212fafb611c7b967c33aa2ca765e2b122fc1e194b2a609157da04",
    "nunito-0.4.2": "0587c2bb273575fcd9238db5ea4405a65cb4f7ae8fcadfbef059c1b16ef8e773",
}
MPLUS, ZEN, NUNITO = PACKS
COPYRIGHT = ["Copyright 2016 The Rounded M+ Project Authors.", "Copyright 2021 The M+ FONTS Project Authors (https://github.com/coz-m/MPLUS_FONTS)",
             "Copyright 2014 The Nunito Project Authors (https://github.com/googlefonts/nunito)", "Copyright 2021 The Zen Maru Gothic Authors (https://github.com/googlefonts/zen-marugothic)"]
# weight of the app: file of M PLUS Rounded, file of Zen Maru, two weights of Nunito and where between them the figures stand (more than 1 = a little heavier than the second)
WEIGHTS = {
    500: ("500Medium/MPLUSRounded1c_500Medium", "500Medium/ZenMaruGothic_500Medium", "600SemiBold/Nunito_600SemiBold", "700Bold/Nunito_700Bold", .15),
    700: ("700Bold/MPLUSRounded1c_700Bold", "700Bold/ZenMaruGothic_700Bold", "700Bold/Nunito_700Bold", "800ExtraBold/Nunito_800ExtraBold", .4),
    800: ("800ExtraBold/MPLUSRounded1c_800ExtraBold", "900Black/ZenMaruGothic_900Black", "800ExtraBold/Nunito_800ExtraBold", "900Black/Nunito_900Black", .75),
}
FIGURES, FIG_SCALE, FIG_MID = "0123456789:.,+-−/%", 1.05, 375  # 1.05: as high as the figures of M PLUS Rounded (750)
UP, DOWN = 880, -120
CLOSE, OPEN, TRIM = "、。，．」』）］｝】〉》〕", "「『（［｛【〈《〔", 460  # 500 would be the whole empty half
SLICE, RARE = 150, 220  # signs in one c file (about 30 kB) and in one d file (about 50 kB)
BASE = {chr(c) for r in ((0x20, 0x7F), (0xA0, 0x100), (0x2010, 0x2027), (0x3000, 0x3100), (0xFF01, 0xFF5F)) for c in range(*r)} | set("←↑→↓−×✕○●◎△▲▼□■☆★♪※々〆")
KANJI = ("\u4e00", "\u9fff")


def signs(name):
    with open(os.path.join(LISTS, name), encoding="utf-8") as f:
        return [c for c in f.read() if not c.isspace()]


def check():
    known = BASE | set(signs("first.txt")) | set(signs("app.txt"))
    page = set()
    for f in ("index.html", "admin.html", "js/avatar.js"):
        with open(os.path.join(ROOT, f), encoding="utf-8") as h:
            page |= set(re.sub(r"/\*.*?\*/", "", h.read(), flags=re.S))
    miss = sorted(c for c in page if "\u4e00" <= c <= "\u9fff" and c not in known)
    print(f"{len(miss)} kanji of the pages come from the later files: {''.join(miss)}" if miss else "every kanji of the pages is in the app files")


def pack(name):
    p = os.path.join(TMP, name + ".tgz")
    if not os.path.exists(p):
        os.makedirs(TMP, exist_ok=True)
        with urllib.request.urlopen(f"{NPM}{name.rsplit('-', 1)[0]}/-/{name}.tgz") as r, open(p, "wb") as f:
            f.write(r.read())
    with open(p, "rb") as f:
        data = f.read()
    if hashlib.sha256(data).hexdigest() != PACKS[name]:
        sys.exit(f"{name}: not the expected file (checksum differs)")
    return tarfile.open(fileobj=io.BytesIO(data))


def ttf(tar, name):
    from fontTools.ttLib import TTFont
    return TTFont(io.BytesIO(tar.extractfile(f"package/{name}.ttf").read()), recalcTimestamp=False)


def shape(font, ch):
    """one sign as a list of simple outlines: points, on/off flags, ends"""
    glyf = font["glyf"]
    pts, ends, flags = glyf[font.getBestCmap()[ord(ch)]].getCoordinates(glyf)
    return [tuple(p) for p in pts], list(ends), list(flags)


def outline(pts, ends, flags):
    from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphCoordinates
    from fontTools.ttLib.tables import ttProgram
    g = Glyph()
    g.numberOfContours, g.endPtsOfContours = len(ends), ends
    g.coordinates, g.flags = GlyphCoordinates([(round(x), round(y)) for x, y in pts]), bytearray(flags)
    g.program = ttProgram.Program()
    g.program.fromBytecode(b"")
    return g


def put(font, name, g, wide):
    if name not in font["glyf"].glyphs:
        font.setGlyphOrder(font.getGlyphOrder() + [name])
    font["glyf"].glyphs[name] = g
    if g.numberOfContours:
        g.recalcBounds(font["glyf"])
    font["hmtx"][name] = (round(wide), g.xMin if g.numberOfContours else 0)


def pairs(font):
    """the distances M PLUS Rounded has between two Latin letters, and ours between Japanese punctuation"""
    cmap, have = font.getBestCmap(), font["GPOS"].table
    abc = {cmap[ord(c)]: c for c in "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"}
    got = {}
    for i in sorted({i for f in have.FeatureList.FeatureRecord if f.FeatureTag == "kern" for i in f.Feature.LookupListIndex}):
        for t in have.LookupList.Lookup[i].SubTable:
            t = getattr(t, "ExtSubTable", t)
            if t.LookupType != 2:
                continue
            for k, l in enumerate(t.Coverage.glyphs):
                if l not in abc:
                    continue
                if t.Format == 1:
                    for r in t.PairSet[k].PairValueRecord:
                        if r.SecondGlyph in abc:
                            got.setdefault((l, r.SecondGlyph), getattr(r.Value1, "XAdvance", 0) or 0)
                else:
                    row = t.Class1Record[t.ClassDef1.classDefs.get(l, 0)].Class2Record
                    for r in abc:
                        v = getattr(row[t.ClassDef2.classDefs.get(r, 0)].Value1, "XAdvance", 0) or 0
                        if v:
                            got.setdefault((l, r), v)
    n = lambda s: "[" + " ".join(cmap[ord(c)] for c in s if ord(c) in cmap) + "]"
    rules = [f"pos {a} {b} {v};" for (a, b), v in sorted(got.items()) if v]
    rules += ["subtable;", f"pos {n(CLOSE)} {n(CLOSE + OPEN)} -{TRIM};", f"pos {n(OPEN)} {n(OPEN)} -{TRIM};"]
    return "languagesystem DFLT dflt; languagesystem latn dflt; languagesystem kana dflt; languagesystem hani dflt;\nfeature kern {\n" + "\n".join(rules) + "\n} kern;"


def build(w, packs):
    """the whole family in one weight, before it is cut"""
    from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
    base, zen, thin, bold, at = WEIGHTS[w]
    font, rare = ttf(packs[MPLUS], base), ttf(packs[ZEN], zen)
    n = [ttf(packs[NUNITO], x) for x in (thin, bold)]
    font["glyf"].glyphs  # unpacked: signs are added
    cmap = dict(font.getBestCmap())
    fea = pairs(font)
    for ch in FIGURES:
        (p, ends, flags), (q, e2, f2) = shape(n[0], ch), shape(n[1], ch)
        if ends != e2 or len(p) != len(q):
            sys.exit(f"figure {ch}: the two weights do not fit")
        pts = [((x + (u - x) * at) * FIG_SCALE, (y + (v - y) * at) * FIG_SCALE) for (x, y), (u, v) in zip(p, q)]
        wide = [f["hmtx"][f.getBestCmap()[ord(ch)]][0] for f in n]
        ys = [y for _, y in pts]
        up = FIG_MID - (max(ys) + min(ys)) / 2 if ch in ":+-−" else 0
        put(font, cmap[ord(ch)], outline([(x, y + up) for x, y in pts], ends, flags), (wide[0] + (wide[1] - wide[0]) * at) * FIG_SCALE)
    more = {c: g for c, g in rare.getBestCmap().items() if c not in cmap}
    for c, g in more.items():
        pts, ends, flags = shape(rare, chr(c)) if rare["glyf"][g].numberOfContours else ([], [], [])
        cmap[c] = f"z{c:X}"
        put(font, cmap[c], outline(pts, ends, flags), rare["hmtx"][g][0])
    from fontTools.ttLib.tables._c_m_a_p import CmapSubtable
    tables = []
    for fmt, enc in ((4, 3), (12, 10)):
        t = CmapSubtable.newSubtable(fmt)
        t.platformID, t.platEncID, t.language = 3, enc, 0
        t.cmap = {c: g for c, g in cmap.items() if fmt == 12 or c < 0x10000}
        tables.append(t)
    font["cmap"].tables = tables
    for t in ("GSUB", "GPOS", "GDEF", "vhea", "vmtx", "VORG", "BASE", "DSIG", "fpgm", "prep", "cvt ", "gasp"):
        if t in font:
            del font[t]
    addOpenTypeFeaturesFromString(font, fea)
    font["hhea"].ascent, font["hhea"].descent, font["hhea"].lineGap = UP, DOWN, 0
    o = font["OS/2"]
    o.sTypoAscender, o.sTypoDescender, o.sTypoLineGap, o.usWinAscent, o.usWinDescent, o.usWeightClass = UP, DOWN, 0, UP, -DOWN, w
    font["name"].names = []
    for i, text in ((0, "M+, Nunito, Zen Maru Gothic Project Authors; see OFL.txt"), (1, NAME), (2, "Regular"), (4, f"{NAME} {w}"), (6, f"FFMaru-{w}"), (13, "SIL Open Font License 1.1")):
        font["name"].setName(text, i, 3, 1, 0x409)
    font["post"].formatType = 3
    b = io.BytesIO()
    font.save(b)
    return b.getvalue(), set(map(chr, cmap)), len(more)


def cut(data, chars):
    from fontTools import subset
    from fontTools.ttLib import TTFont
    font = TTFont(io.BytesIO(data), recalcTimestamp=False)
    o = subset.Options()
    o.hinting = False
    o.layout_features = ["kern"]
    o.name_IDs = [0, 1, 2, 4, 6, 13]
    s = subset.Subsetter(o)
    s.populate(unicodes=sorted(map(ord, chars)))
    s.subset(font)
    font.flavor = "woff2"
    b = io.BytesIO()
    font.save(b)
    return b.getvalue()


def ranges(chars):
    out = []
    for c in sorted(map(ord, chars)):
        if out and out[-1][1] == c - 1:
            out[-1][1] = c
        else:
            out.append([c, c])
    return ",".join(f"U+{a:X}" if a == b else f"U+{a:X}-{b:X}" for a, b in out)


def wide(chars):
    return f"U+{ord(min(chars)):X}-{ord(max(chars)):X}"


def jis():
    """every kanji of JIS level 1 and 2: names must never show an empty box"""
    out = set()
    for a in range(0x30, 0x75):
        for b in range(0x21, 0x7F):
            try:
                out.add(bytes((a + 0x80, b + 0x80)).decode("euc_jp"))
            except UnicodeDecodeError:
                pass
    return out


def main():
    packs = {n: pack(n) for n in PACKS}
    fonts = {w: build(w, packs) for w in WEIGHTS}
    has = set.intersection(*(x[1] for x in fonts.values()))
    if jis() - has:
        sys.exit("missing kanji of JIS level 1 or 2: " + "".join(sorted(jis() - has)))
    a = (BASE | set(signs("first.txt"))) & has
    b = set(signs("app.txt")) & has - a
    order = [c for c in dict.fromkeys(signs("rest.txt")) if c in has and c not in a and c not in b]
    left = sorted(has - a - b - set(order))
    kanji, other = [c for c in left if KANJI[0] <= c <= KANJI[1]], [c for c in left if not KANJI[0] <= c <= KANJI[1]]
    cuts = [other[i:i + RARE * 2] for i in range(0, len(other), RARE * 2)]
    first = len(cuts)
    cuts += [kanji[i:i + RARE] for i in range(0, len(kanji), RARE)]
    # the browser asks the last rule first, so the wide ranges of d stand first and only get what a, b and c do not have
    parts = {**{f"d{i:02}": set(x) for i, x in enumerate(cuts)}, **{f"c{i // SLICE + 1:02}": set(order[i:i + SLICE]) for i in range(0, len(order), SLICE)}, "b": b, "a": a}
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f.startswith(FILE):
            os.remove(os.path.join(OUT, f))
    css = [f"/* made by tools/fonts.py; {NAME} = M PLUS Rounded 1c, Nunito, Zen Maru Gothic, SIL Open Font License 1.1 (OFL.txt). The a files are named in index.html and admin.html. */"]
    for w, (data, _, more) in fonts.items():
        size = {}
        for k, chars in parts.items():
            f = f"{FILE}-{w}-{k}.woff2"
            woff = cut(data, chars)
            size[k] = len(woff) / 1000
            with open(os.path.join(OUT, f), "wb") as h:
                h.write(woff)
            if k != "a":
                css.append(f'@font-face{{font-family:"{NAME}";font-weight:{w};font-display:swap;src:url({f}) format("woff2");unicode-range:{wide(chars) if k[0] == "d" and int(k[1:]) >= first else ranges(chars)}}}')
        print(w, f"a {size['a']:.0f} kB ({len(a)} signs), b {size['b']:.0f} kB ({len(b)}), {len(size) - 2} more files {sum(size.values()) - size['a'] - size['b']:.0f} kB, largest {max(v for k, v in size.items() if len(k) > 1):.0f} kB, {len(has)} signs, {more} from Zen Maru")
    with open(os.path.join(OUT, f"{FILE}.css"), "w") as h:
        h.write("\n".join(css) + "\n")
    licence = packs[MPLUS].extractfile("package/LICENSE_FONT").read().decode("utf-8").replace("\r\n", "\n")
    with open(os.path.join(OUT, "OFL.txt"), "w", encoding="utf-8") as h:
        h.write(f'The files {FILE}-*.woff2 (family "{NAME}") are changed and cut copies of M PLUS Rounded 1c, Nunito and Zen Maru Gothic; tools/fonts.py says how.\n\n' + "\n".join(COPYRIGHT) + "\n" + licence[licence.index("\n\nThis Font Software"):])


if __name__ == "__main__":
    check() if sys.argv[1:] == ["check"] else main()
