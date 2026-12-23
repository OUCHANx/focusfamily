"""Makes the letters of the app: Zen Maru Gothic (SIL Open Font License 1.1, assets/fonts/OFL.txt) cut into small files, so that a visitor loads only the signs that are on the screen.
     pip install fonttools brotli
     python3 tools/fonts.py          downloads the three weights once (fixed revision, compared with a checksum) and writes assets/fonts/ again
     python3 tools/fonts.py check    no download: which signs of the pages are in none of the two app files (they still show, from a later file)
   Files per weight (500 text, 700 strong, 900 titles):
     a        kana, numbers, punctuation and the kanji of the first screens (tools/fonts/first.txt); index.html asks for these three at once
     b        the other kanji of the app's own words (tools/fonts/app.txt)
     c01 ...  the next 1,500 kanji by how often they are used (tools/fonts/rest.txt): names, goals and messages that students write
     d01 ...  every other sign of the font in the order of its number, so that one short range describes a file
   New words on the screen need no new run: a sign that is not in a or b is found in c or d. Add it to app.txt when many are missing (see check)."""
import hashlib, io, os, re, sys, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT, LISTS, TMP = os.path.join(ROOT, "assets/fonts"), os.path.join(HERE, "fonts"), os.path.join(HERE, "build", "fonts")
SRC = "https://raw.githubusercontent.com/google/fonts/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl/zenmarugothic/"
FILES = {
    500: ("ZenMaruGothic-Medium.ttf", "3cfdb98a13571ede17fcc769f5093a97c38b80a7b9b2ab754a26b4d822092b3b"),
    700: ("ZenMaruGothic-Bold.ttf", "fe24426b9c8b5523a0146a8235c8674eccf0493af354a53ec895c3596d9eb745"),
    900: ("ZenMaruGothic-Black.ttf", "6bd74fe76cd39ee0ec18775c3661d845343fb3f6f8fa09a3076638417baf741f"),
}
LICENCE = ("OFL.txt", "2a20cf7ce1909d8ee1e949095d340f7d7656705f7c810a2d6faf56800ad0cb3d")
SLICE, RARE = 150, 220  # signs in one c file (about 30 kB) and in one d file (about 50 kB)
BASE = {chr(c) for r in ((0x20, 0x7F), (0xA0, 0x100), (0x2010, 0x2027), (0x3000, 0x3100), (0xFF01, 0xFF5F)) for c in range(*r)} | set("←↑→↓−×○●◎△▲▼□■☆★♪※々〆")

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


def fetch(name, want):
    p = os.path.join(TMP, name)
    if not os.path.exists(p):
        os.makedirs(TMP, exist_ok=True)
        with urllib.request.urlopen(SRC + name) as r, open(p, "wb") as f:
            f.write(r.read())
    with open(p, "rb") as f:
        data = f.read()
    if hashlib.sha256(data).hexdigest() != want:
        sys.exit(f"{name}: not the expected file (checksum differs)")
    return data


def cut(data, chars):
    from fontTools import subset
    from fontTools.ttLib import TTFont
    font = TTFont(io.BytesIO(data), recalcTimestamp=False)
    o = subset.Options()
    o.hinting = False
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


def main():
    from fontTools.ttLib import TTFont
    ttf = {w: fetch(*f) for w, f in FILES.items()}
    has = set.intersection(*({chr(c) for c in TTFont(io.BytesIO(d)).getBestCmap()} for d in ttf.values()))
    a = (BASE | set(signs("first.txt"))) & has
    b = set(signs("app.txt")) & has - a
    order = [c for c in dict.fromkeys(signs("rest.txt")) if c in has and c not in a and c not in b]
    left = sorted(has - a - b - set(order))
    kanji, other = [c for c in left if KANJI[0] <= c <= KANJI[1]], [c for c in left if not KANJI[0] <= c <= KANJI[1]]
    cuts = [other] + [kanji[i:i + RARE] for i in range(0, len(kanji), RARE)]
    # the browser asks the last rule first, so the wide ranges of d stand first and only get what a, b and c do not have
    parts = {**{f"d{i:02}": set(x) for i, x in enumerate(cuts)}, **{f"c{i // SLICE + 1:02}": set(order[i:i + SLICE]) for i in range(0, len(order), SLICE)}, "b": b, "a": a}
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f.startswith("zen-maru"):
            os.remove(os.path.join(OUT, f))
    css = ["/* made by tools/fonts.py; Zen Maru Gothic, SIL Open Font License 1.1 (OFL.txt). The a files are named in index.html and admin.html. */"]
    for w, data in ttf.items():
        size = {}
        for k, chars in parts.items():
            f = f"zen-maru-{w}-{k}.woff2"
            woff = cut(data, chars)
            size[k] = len(woff) / 1000
            with open(os.path.join(OUT, f), "wb") as h:
                h.write(woff)
            if k != "a":
                css.append(f'@font-face{{font-family:"Zen Maru Gothic";font-weight:{w};font-display:swap;src:url({f}) format("woff2");unicode-range:{wide(chars) if k[0] == "d" and k != "d00" else ranges(chars)}}}')
        print(w, f"a {size['a']:.0f} kB ({len(a)} signs), b {size['b']:.0f} kB ({len(b)}), {len(size) - 2} more files {sum(size.values()) - size['a'] - size['b']:.0f} kB, largest {max(v for k, v in size.items() if len(k) > 1):.0f} kB")
    with open(os.path.join(OUT, "zen-maru.css"), "w") as h:
        h.write("\n".join(css) + "\n")
    with open(os.path.join(OUT, LICENCE[0]), "wb") as h:
        h.write(fetch(*LICENCE))


check() if sys.argv[1:] == ["check"] else main()
