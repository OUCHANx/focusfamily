"""Makes the letters students can choose (文字のきせかえ), the figures of the study clock (時計の数字) and the letters of places and moments. The family of the app itself, "FF Maru", is made by fonts.py.
     pip install fonttools brotli skia-pathops
     python3 tools/letters.py            downloads the sources once (npm packages, compared with a checksum) and writes assets/fonts/{look,clock,sign}/, letters.css, README.md and OFL-letters.txt
     python3 tools/letters.py small      the same without the looks (a few seconds): after new words in the story, the quests or on a sign
     python3 tools/letters.py check      no download: which signs of the story, the quests and the signs are missing in the files
   Every source is under the SIL Open Font License 1.1, read in the package itself. Changed files get names of their own that begin with "FF".
   What is done to every sign, so that no screen breaks when the letters change:
     size      kanji and kana as large as those of FF Maru, but a full-width sign stays exactly one em wide
     line      kanji stand in the same middle, 880 above and 120 below, as in FF Maru
     strokes   thin pens get a little more ink on each side (fat, in 1/1000 em)
     figures   all ten equally wide and at most .7 em, the colon in the middle of the figures, colon and space at most .34 em
     kana      of ほそペン stand closer together, as in a quick note (snug); もこもこ takes only its kana from a font of its own, everything else from two other looks
   Files of one look and weight, cut like FF Maru (tools/fonts/*.txt): a = first screens, b = the other words of the app, c01 ... = the next 1,500 kanji, n1, n2 = kanji of names (NAMES),
   k = kana that stand before those of another look, try = the few signs of its sample in the sheet.
   A sign that a look does not have comes from FF Maru."""
import io, os, re, statistics, sys
import fonts as F
HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[1:]
OUT = F.OUT
# package: checksum of the file npm hands out, maker
E, S, M = "@expo-google-fonts/", "@fontsource/", "@fontpkg/"
PACKS = {
    E + "line-seed-jp-0.4.3": ("9742132a50b9b5c28771338c57d137cf6d6ba6e2bcdb77cc793ff2cb8be23f1c", "LINE Seed JP", "LINE / Fontrix / LY Corporation"),
    E + "biz-udpgothic-0.4.2": ("25b7863372a51cbed767be911076ebdaeaae9a687bcb57e052286f43416d9ea3", "BIZ UDPGothic", "Morisawa / TypeBank"),
    E + "kiwi-maru-0.4.2": ("d88cdc6697ef6a00011c5a38b6420cfcdd723565afe90780e9b4713051b13ea5", "Kiwi Maru", "Hiroki-Chan"),
    E + "zen-kurenaido-0.4.2": ("9e7c02f43d0d0415d5719eaca9a4bf061a3b0d2a4687f38f569869239001f448", "Zen Kurenaido", "Yoshimichi Ohira"),
    E + "hachi-maru-pop-0.4.1": ("99072e0660153491c2b49cb4ac9d4c47c0015327374a3085a699ddf01e8ce6a8", "Hachi Maru Pop", "Nonty.net"),
    E + "rocknroll-one-0.4.2": ("a1d5f4dc9dcd3d38d39443aa535da5803c68c84ae591a291906deed7bea55e69", "RocknRoll One", "Fontworks"),
    E + "mochiy-pop-one-0.4.1": ("9a902a2d8b9ae330c14516bcc643ad3879d9be0e0c89fa854cc2f2cd6daab363", "Mochiy Pop One", "FONTDASU"),
    E + "klee-one-0.4.2": ("f683da6e17f9c2b014909e9c00c4a5263390637af3ec4364814884c54209aaa8", "Klee One", "Fontworks"),
    E + "shippori-mincho-0.4.1": ("d00afd81ec367b5fd4d1a42d5695752c91faa1f7a5f14f3b0447814ff7af4316", "Shippori Mincho", "FONTDASU"),
    E + "zen-kaku-gothic-new-0.4.2": ("c854f854ad8dce5dea189818ebca47b443ed3c9a49419431ede9a194a7d98693", "Zen Kaku Gothic New", "Yoshimichi Ohira"),
    E + "wdxl-lubrifont-jp-n-0.4.2": ("3b1f0d9debb9fb9245d85ff6bdf930c129e33de85731459f6b46d91c0c0c517e", "WDXL Lubrifont JP N", "NightFurySL2001 / Kinutafontfactory"),
    E + "yomogi-0.4.2": ("080c21936b0812c1d04a7b13980ad65b879bce144773358c309c3bee0bc048a4", "Yomogi", "satsuyako"),
    E + "cherry-bomb-one-0.4.2": ("dd36bcf63a5e318c1638c7270859c07b8c17f293323e6e965e196937755ceaa3", "Cherry Bomb One", "さつやこ (Satsuyako)"),
    E + "kaisei-decol-0.4.2": ("2eeeb2ae332a2de692f49d5940bf8b56e872546bce989599eca076c035809fb6", "Kaisei Decol", "Font-Kai"),
    E + "zen-antique-soft-0.4.2": ("7047f866b76a5da8dd3720aebf4b408802f357018174b5f1b9174a99e4868621", "Zen Antique Soft", "Yoshimichi Ohira"),
    E + "kaisei-tokumin-0.4.2": ("46c2600be0037db2496791f00285fa22019ab981d5fe4b7400fe773f855319f9", "Kaisei Tokumin", "Font-Kai"),
    E + "kaisei-harunoumi-0.4.2": ("1c3e590f78fc15f164ee0d988b3b9aff23bddad630457a40459e0928a83f2ea3", "Kaisei HarunoUmi", "Font-Kai"),
    E + "yusei-magic-0.4.2": ("7a685aab468de769919593cd33521d8c9c8512d1eaf45530ef524e5437944fea", "Yusei Magic", "たぬき侍 (Tanukizamurai)"),
    E + "tsukimi-rounded-0.4.2": ("5341bdb4a9ab0283c00d9ed8ea35970d1c96cd77561711bd99e139773542daf9", "Tsukimi Rounded", "Takashi Funayama"),
    E + "zen-old-mincho-0.4.2": ("aa4d62b7ceab4b67a21fd171f1717ef567fe9d8d8dde7b1dcbeed34d590877f3", "Zen Old Mincho", "Yoshimichi Ohira"),
    "galmuri-2.40.3": ("7d6b2b8534d157dd5e4eb8e01145f7388c0383bed8a96f5ec719eaacf1f86816", "Galmuri11", "Lee Minseo (quiple)"),
    M + "chalk-jp-1.200.0": ("2704f6f0db4df13144c96894ed0bb6c3a5509689ddb299e575159a9934c9fdab", "Chalk JP", "Chalk project on Klee (Fontworks)"),
    M + "mrt-marukoias-beta-2.10.0": ("6abd478a919fce551d89bb78ebb85478c474f3ae741ef5117485ae80267df4cf", "MRT Marukoias", "あまずさ鴒 (RAPTORTYPE)"),
    S + "sniglet-5.3.1": ("a3b9b8265ff8e308d8f033a35f2a1016c78639ddd578e068efa1fee0d56acaf2", "Sniglet", "Haley Fiege, Brenda Gallo, Pablo Impallari"),
    S + "bebas-neue-5.3.1": ("abfcf46d161d95a1addd6c43a0b41dba7b4d60c0a5b3cb20dd7c0c1fd69d8550", "Bebas Neue", "Ryoichi Tsunekawa (Dharma Type)"),
    S + "tilt-neon-5.3.1": ("7f1d36fb93a3778c9bc4b1296ba6de3e177b5f11c379d7595f252347cf355089", "Tilt Neon", "Andy Clymer"),
    S + "fraunces-5.3.2": ("93b6602af519ef71ea1e94cffcaff1ee440eb95c13ab5982f0aa761b780f3f3a", "Fraunces", "Undercase Type"),
    S + "patrick-hand-5.3.1": ("38e86bec2ce0a2009fccd45765cbf37cf5bd0d39201a1ebf489ba28187849416", "Patrick Hand", "Patrick Wagesreiter"),
    S + "righteous-5.3.1": ("d41d7a4d242934dbe4f77b7a8d08e51e50e55de443fe76ac689251ed981fb69b", "Righteous", "Astigmatic"),
    S + "dseg7-classic-5.3.1": ("24f4f26c9936021bc8abd661371eee1cc097ecf71a4cfafa8fdbaeb33fe9a71e", "DSEG7 Classic", "keshikan"),
    S + "bagel-fat-one-5.3.1": ("8a5374ea934ad55455ab9db9fdc29014b1cd9d4e60bbc9e99a90030e10a8be60", "Bagel Fat One", "Kyungwon Kim, JAMO"),
    S + "caveat-5.3.1": ("e45d9c06d37a6c24f640e11e4986adb536160b4598ad5e452baa4e6b914583ec", "Caveat", "Impallari Type"),
    S + "jersey-10-5.3.1": ("5d4bd0e2fd81139df3025dba1ca8b607aada5720a2e54a3e847309167f16e528", "Jersey 10", "Sarah Cadigan-Fried"),
    S + "cormorant-infant-5.3.1": ("bc6e80ae1b587d4d60e53b7e8f89a893a8cfe9c0d39ed8fde7bf2d2795a14a01", "Cormorant Infant", "Christian Thalmann (Catharsis Fonts)"),
    S + "limelight-5.3.1": ("3cca932eb9663f726773bce8681d4d4d09b9fa12993146d146d287d57730cf01", "Limelight", "Nicole Fally, Eben Sorkin"),
    S + "bitcount-single-5.3.1": ("6b52d01ad7263affbf40401f3026b39b587c31d1a1aa988d5262ddaa9943d9a9", "Bitcount Single", "Petr van Blokland"),
    S + "caprasimo-5.3.1": ("9f50b9ad3ce7f46ca37115de120b5efe6e2abec0813a0b8bab58996f36d89412", "Caprasimo", "Phaedra Charles, Flavia Zimbardi"),
    S + "quicksand-5.3.1": ("75e06ea1b4d6625940d22805a55c71900b9105e90bb4db0dd1bced5057f5bd0b", "Quicksand", "Andrew Paglinawan"),
    S + "press-start-2p-5.3.1": ("49dbebda68050b2afb3042d99cd27ece46f7b127d3ce03df9fd9f4bf050ca471", "Press Start 2P", "CodeMan38"),
    S + "jua-5.3.1": ("30bb82005c0e660a263772f44475b0fd649ab3cb4a39762e32179b3848135494", "Jua", "Woowahan Brothers"),
    S + "share-tech-mono-5.3.1": ("dea6345ba6df0041378eceb2174cebed66e6f3140afb8bd9f7a39a5a1d3fb3a8", "Share Tech Mono", "Carrois Apostrophe"),
    S + "mali-5.3.1": ("4adfdd8f3bb42aaf264bec2826a4fc4a1baef6cf0858d4f2031f49f538c8d80a", "Mali", "Cadson Demak"),
}
# look: name on the screen, text (weights up to 600) and strong letters (from 601): (package, part of the file name, ink on each side, half a pixel to the right, kana closer together, how much wider).
# a dict: everything from the files of another look ("on"), only the kana from a font of their own.
# text None: FF Maru stays for sentences, only titles and buttons change
LOOKS = {
    "seed": ("すっきり", ("line-seed-jp", "400R", 0), ("line-seed-jp", "800E", 0)),
    "mirai": ("みらい", ("zen-kaku-gothic-new", "500M", 0), ("wdxl-lubrifont-jp-n", "400R", 4, 0, False, 1.2)),
    "ud": ("よみやすい", ("biz-udpgothic", "400R", 5), ("biz-udpgothic", "700B", 0)),
    "yume": ("ゆめみるまる", ("kiwi-maru", "400R", 6), ("kiwi-maru", "500M", 14)),
    "moko": ("もこもこ", {"on": "yume", "kana": ("hachi-maru-pop", "400R", 14)}, {"on": "pop", "kana": ("tsukimi-rounded", "700B", 9)}),
    "hoso": ("ほそペン", ("yomogi", "400R", 7, 0, True), ("yomogi", "400R", 17, 0, True)),
    "pen": ("さらさらペン", ("zen-kurenaido", "400R", 11), ("zen-kurenaido", "400R", 25)),
    "maruji": ("まるまる文字", "yume", ("hachi-maru-pop", "400R", 22)),
    "waku": ("わくわく", ("rocknroll-one", "400R", 0), ("rocknroll-one", "400R", 14)),
    "pop": ("ぽっぷ", None, ("mochiy-pop-one", "400R", 0)),
    "note": ("教科書", ("klee-one", "600S", 7), ("klee-one", "600S", 24)),
    "book": ("文庫本", ("shippori-mincho", "600S", 4), ("shippori-mincho", "800E", 6)),
    "dot": ("ゲーム", ("galmuri", "Galmuri11.ttf", 0), ("galmuri", "Galmuri11.ttf", 0, 42)),
}
# kanji of family and first names that are not among the kanji of the app and the 1,500 frequent ones: a name should not stand in two kinds of letters
NAMES = ("髙﨑栁德濵濱邉邊齋齊𠮷𠮟彅澤廣國榮龍瀧嶋嶌髙槗桒桺塚冨嵜凜煌琉琥珀瑛絆惺颯蒼"
         "槙槇葵茜菫蓮蘭莉茉莓苺萌椿楓柊柚梓檀杏李栞桐桂椎椋楠榎榛槻樺橘檜柳柿祐祢禎稔穣笙紗紘絢綾綸緋耀聡聖肇脩舜芙芹萱葛蔦蕗蝶諒輔辰迪遥遼邑郁醍醐錦鞠馨駿駒鮎鯉鳩鳳鴻鶴鷲鷹鷺麒麟麿黎黛"
         "丞乃之也亘亮伊伍佑伶侃侑倖倭偲允兎冴冶凌凪凱匡卯卿叡叶吾呂哉唄喬嘉圃尭堺奈奎宏宥寅峻嵐巳巴庄庵弘弥彗彦彬怜悌惇惟慧戊拳敦斐於旭昂昌昴晃晄晋晏晟晨智暉暢朋朔杜枕柏楊椰槍橙櫂欣毅汐沙洛洸洵浩渚湊湘湧漣澪瀬灯燎燦燿爽玖玲瑚瑞瑠瑶甫皐眸矢碧磯祁秀竣笹筑粋")
SAMPLE = "星空の下で、英単語を30個。"
# clock: name on the screen, package, weight. All: only 0-9 and the colon
CLOCKS = {
    "sarasara": ("さらさら", "quicksand", 600), "odango": ("おだんご", "jua", 400), "koguma": ("こぐま", "sniglet", 400),
    "oekaki": ("おえかき", "mali", 500), "sakura": ("さくらんぼ", "cherry-bomb-one", "400R"),
    "bagel": ("ベーグル", "bagel-fat-one", 400), "fude": ("ふでばこ", "patrick-hand", 400), "memo": ("メモ", "caveat", 600),
    "neon": ("ネオン管", "tilt-neon", 400),
    "furuhon": ("古書店", "fraunces", 600), "gin": ("銀の時計", "cormorant-infant", 600),
    "eiga": ("映画館", "limelight", 400), "kissa": ("レトロ喫茶", "caprasimo", 400),
    "eki": ("駅のホーム", "bebas-neue", 400), "uchu": ("宇宙船", "righteous", 400), "seimitsu": ("せいみつ", "share-tech-mono", 400),
    "digi": ("デジタル", "dseg7-classic", 700), "dot": ("ドット", "jersey-10", 400), "keiji": ("電光けいじ板", "bitcount-single", 500), "geki": ("ゲーム機", "press-start-2p", 400),
}
# the sign letters of a place (key of MAPS in js/app/seats.js): package, file, ink; and every word that stands in them on a card or on a sign in the picture
PLACES = {
    "grand": ("中央図書館", "kaisei-decol", "700B", 0), "class": ("放課後の教室", "klee-one", "600S", 12), "cafe": ("カフェ・よあけ", "zen-antique-soft", "400R", 0),
    "bloom": ("カフェ・ブルーム", "mochiy-pop-one", "400R", 0), "train": ("夜行列車ほしぞら号", "kaisei-tokumin", "800E", 0), "wa": ("和の自習室一歩", "kaisei-harunoumi", "700B", 0),
    "light": ("大灯台の展望室", "rocknroll-one", "400R", 0), "obs": ("天文台", "mrt-marukoias-beta", ".ttf", 12), "green": ("温室", "kiwi-maru", "500M", 14),
    "roof": ("屋上テラス", "yusei-magic", "400R", 0), "night": ("深夜の自習室24時間 ", "shippori-mincho", "700B", 6), "my": ("マイホーム", "tsukimi-rounded", "700B", 0),
}
KANA = "".join(chr(c) for r in ((0x3041, 0x3097), (0x30A1, 0x30FD)) for c in range(*r))
MARKS = "0123456789 、。，．・：；？！「」『』（）〜ー…―%％/:.,!?+-×★☆♪々Focusfamily"


def words(*files):
    out = ""
    for f in files:
        with open(os.path.join(F.ROOT, f), encoding="utf-8") as h:
            out += re.sub(r"/\*.*?\*/", "", h.read(), flags=re.S)
    return "".join(sorted({c for c in out if F.KANJI[0] <= c <= F.KANJI[1]}))


def said(*heads):
    """the kanji of the texts in index.html whose key begins with one of these"""
    with open(os.path.join(F.ROOT, "index.html"), encoding="utf-8") as h:
        out = "".join(re.findall(rf'^\t+(?:{"|".join(heads)})\w*:\s*"([^"]*)"', h.read(), flags=re.M))
    return "".join(sorted({c for c in out if F.KANJI[0] <= c <= F.KANJI[1]}))


def more(name):
    return "".join(F.signs(name))


# moment: package, file, ink, signs
VOICES = {
    "story": ("zen-old-mincho", "500M", 3, lambda: KANA + MARKS + words("js/story.js", "js/journey.js")),
    "note": ("zen-kurenaido", "400R", 14, lambda: KANA + MARKS + words("js/quests.js", "js/journey.js") + said("qk_", "q[A-Z]", "map[A-Z]") + more("note.txt")),
    "joy": ("mochiy-pop-one", "400R", 0, lambda: KANA + MARKS + said("rw") + more("joy.txt")),
    "board": ("chalk-jp", ".otf", 0, lambda: KANA + MARKS + more("board.txt")),
}
FIG_MAX = 700  # widest cell of a figure in a look, in 1/1000 em
UP, DOWN, MID, EM = F.UP, F.DOWN, 380, 1000
KANJI_H, KANA_H = .899, .855  # median height of kanji and kana of FF Maru, in em
DOTS = {
    "one": None,
    "heart": "M0 -88C-30 -58 -96 -14 -96 38C-96 74 -70 96 -42 96C-22 96 -8 84 0 66C8 84 22 96 42 96C70 96 96 74 96 38C96 -14 30 -58 0 -88Z",
    "star": None, "flower": None,
}


def tar(name):
    key = next(k for k in PACKS if k.split("/")[-1].rsplit("-", 1)[0] == name)
    if key not in tar.got:
        full, ver = key.rsplit("-", 1)
        p = os.path.join(F.TMP, key.replace("/", "_") + ".tgz")
        if not os.path.exists(p):
            os.makedirs(F.TMP, exist_ok=True)
            with F.urllib.request.urlopen(f"https://registry.npmjs.org/{full}/-/{full.split('/')[-1]}-{ver}.tgz") as r, open(p, "wb") as f:
                f.write(r.read())
        with open(p, "rb") as f:
            data = f.read()
        if F.hashlib.sha256(data).hexdigest() != PACKS[key][0]:
            sys.exit(f"{key}: not the expected file (checksum differs)")
        tar.got[key] = F.tarfile.open(fileobj=io.BytesIO(data))
    return key, tar.got[key]


tar.got = {}


def source(name, part):
    from fontTools.ttLib import TTFont
    k = (name, str(part))
    if k not in source.got:
        t = tar(name)[1]
        if isinstance(part, int):
            files = [f"package/files/{name}-latin-{part}-normal.woff2"]
        else:
            files = [n for n in t.getnames() if n.endswith((".ttf", ".otf")) and part in n and "Italic" not in n]
        source.got[k] = TTFont(io.BytesIO(t.extractfile(files[0]).read()))
    return source.got[k]


source.got = {}


def bounds(gs, g):
    from fontTools.pens.boundsPen import BoundsPen
    b = BoundsPen(gs)
    gs[g].draw(b)
    return b.bounds


def fit(font):
    """how much larger the signs have to be, and how far up, to stand like those of FF Maru"""
    cmap, gs, u = font.getBestCmap(), font.getGlyphSet(), font["head"].unitsPerEm
    box = lambda s: [b for b in (bounds(gs, cmap[ord(c)]) for c in s if ord(c) in cmap) if b]
    kanji, kana = box("国図東書題園間曜集館"), box("あおのまなわらたねほ")
    h = lambda bs: statistics.median(b[3] - b[1] for b in bs) / u
    kanji = kanji or kana
    size = (KANJI_H / h(kanji) * KANA_H / h(kana)) ** .5 if kana else KANJI_H / h(kanji)
    size = max(.9, min(1.1, size))
    mid = statistics.median((b[3] + b[1]) / 2 for b in kanji) / u
    return size * EM / u, MID - mid * size * EM


def draw(gs, g, m, fat=0, side=0, fine=.7):
    """one sign, moved and scaled by the matrix m, with more ink all round (fat) or to the right (side)"""
    from fontTools.pens.cu2quPen import Cu2QuPen
    from fontTools.pens.transformPen import TransformPen
    from fontTools.pens.ttGlyphPen import TTGlyphPen
    t = TTGlyphPen(None)
    if not fat and not side and hasattr(gs, "glyfTable"):
        from fontTools.pens.recordingPen import DecomposingRecordingPen
        r = DecomposingRecordingPen(gs)
        gs[g].draw(r)
        r.replay(TransformPen(t, m))
        return t.glyph()
    import pathops
    p = pathops.Path()
    gs[g].draw(TransformPen(p.getPen(glyphSet=gs), m))
    if len(list(p.segments)):
        p.simplify(fix_winding=True, keep_starting_points=False)
        if fat:
            q = pathops.Path(p)
            q.stroke(2 * fat, pathops.LineCap.ROUND_CAP, pathops.LineJoin.ROUND_JOIN, 4)
            q.convertConicsToQuads()
            p = pathops.op(p, q, pathops.PathOp.UNION, fix_winding=True)
        if side:
            for k in (side / 2, side):
                q = pathops.Path()
                gs[g].draw(TransformPen(q.getPen(glyphSet=gs), (m[0], m[1], m[2], m[3], m[4] + k, m[5])))
                p = pathops.op(p, q, pathops.PathOp.UNION, fix_winding=True)
        p.convertConicsToQuads()
    p.draw(Cu2QuPen(t, fine, reverse_direction=True))
    return t.glyph()


def pack(name, glyphs, wide, licence, fea=""):
    """glyphs {sign: outline}, wide {sign: width} -> a small font file"""
    from fontTools.fontBuilder import FontBuilder
    from fontTools.pens.ttGlyphPen import TTGlyphPen
    order = [".notdef"] + [f"u{ord(c):X}" for c in sorted(glyphs)]
    fb = FontBuilder(EM, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap({ord(c): f"u{ord(c):X}" for c in glyphs})
    fb.setupGlyf({".notdef": TTGlyphPen(None).glyph(), **{f"u{ord(c):X}": g for c, g in glyphs.items()}})
    t = fb.font["glyf"]
    fb.setupHorizontalMetrics({".notdef": (EM, 0), **{f"u{ord(c):X}": (round(wide[c]), getattr(t[f"u{ord(c):X}"], "xMin", 0) or 0) for c in glyphs}})
    fb.setupHorizontalHeader(ascent=UP, descent=DOWN)
    fb.setupNameTable({"copyright": licence, "familyName": name, "styleName": "Regular", "fullName": name, "psName": name.replace(" ", ""), "licenseDescription": "SIL Open Font License 1.1, see OFL-letters.txt"}, mac=False)
    fb.setupOS2(sTypoAscender=UP, sTypoDescender=DOWN, usWinAscent=UP, usWinDescent=-DOWN)
    fb.setupPost(keepGlyphNames=False)
    if fea:
        from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
        addOpenTypeFeaturesFromString(fb.font, fea)
    # no time in the file: the same sources give the same bytes
    fb.font.recalcTimestamp = False
    fb.font["head"].created = fb.font["head"].modified = 3849000000
    fb.font.flavor = "woff2"
    b = io.BytesIO()
    fb.font.save(b)
    return b.getvalue()


def copyright_of(name):
    key, t = tar(name)
    for f in ("package/LICENSE_FONT", "package/dist/LICENSE.txt", "package/LICENSE"):
        if f in t.getnames():
            x = t.extractfile(f).read().decode("utf-8", "replace").replace("\r\n", "\n")
            if "SIL OPEN FONT LICENSE Version 1.1" not in x and "SIL Open Font License, Version 1.1" not in x:
                sys.exit(f"{key}: {f} is not the SIL Open Font License 1.1")
            head = re.split(r"\n\s*(?:This Font Software is|This font software is|-{10})", x)[0]
            return " ".join(head.split())
    f = next(source(name, p) for p in (".otf", ".ttf") if any(n.endswith(p) for n in t.getnames()))
    if "SIL Open Font License" not in f["name"].getDebugName(13):
        sys.exit(f"{key}: no licence in the file")
    return " ".join(f["name"].getDebugName(0).split())


class Face:
    """a source font, drawn sign by sign as the app needs it"""
    def __init__(self, name, part, fat=0, side=0, snug=False, wide=1):
        self.font, self.fat, self.side, self.snug, self.wide, self.who = source(name, part), fat, side, snug, wide, copyright_of(name)
        self.cmap, self.gs, self.u = self.font.getBestCmap(), self.font.getGlyphSet(), self.font["head"].unitsPerEm
        self.k, self.up = fit(self.font)
        self.done = {}
        fig = [self.box(c) for c in "0123456789"] if all(ord(c) in self.cmap for c in "0123456789") else []
        if fig:
            ink = max(b[2] - b[0] for b in fig) * self.k * wide + 2 * fat + side
            self.cell = max(ink + 24, min(640, max(self.gs[self.cmap[ord(c)]].width for c in "0123456789") * self.k * wide))
            self.thin = min(1, FIG_MAX / self.cell)  # figures much wider than those of FF Maru (630) push words off a phone
            self.cell *= self.thin
            self.fmid = statistics.median((b[1] + b[3]) / 2 for b in fig)
        # every sign one em wide: brackets that meet lose half of their empty space, as in FF Maru
        self.full = all(ord(c) in self.cmap and self.gs[self.cmap[ord(c)]].width > .98 * self.u for c in "、。」「（）")

    def box(self, c):
        return bounds(self.gs, self.cmap[ord(c)])

    def has(self, c):
        return ord(c) in self.cmap

    def sign(self, c):
        if c not in self.done:
            g = self.cmap[ord(c)]
            w, k, x, y = self.gs[g].width, self.k, 0, self.up
            h = k * self.wide
            if c in "0123456789" and hasattr(self, "cell"):
                b = self.box(c)
                h *= self.thin
                x, wide = (self.cell - self.side) / 2 - (b[0] + b[2]) / 2 * h, self.cell
            elif self.snug and c in KANA:
                b = self.box(c)
                wide = max(660, min(EM, (b[2] - b[0]) * k + 2 * self.fat + 120))
                x = wide / 2 - (b[0] + b[2]) / 2 * k
            elif w > .98 * self.u:
                x, wide = (EM - w * h) / 2 - self.side / 2, EM
            else:
                wide = min(EM, w * h)
                x = (wide - w * h) / 2
            if c in " :" and wide > 340:  # a gap as in FF Maru, not half a sign
                x, wide = x - (wide - 340) / 2, 340
            if c == ":" and hasattr(self, "fmid"):
                b = self.box(c)
                y += (self.fmid - (b[1] + b[3]) / 2) * k
            self.done[c] = draw(self.gs, g, (h, 0, 0, k, x, y), self.fat, self.side), wide
        return self.done[c]

    def file(self, name, chars):
        chars = [c for c in chars if self.has(c)]
        got = {c: self.sign(c) for c in chars}
        fea = ""
        if self.full:
            n = lambda s: "[" + " ".join(f"u{ord(c):X}" for c in s if c in got) + "]"
            if n(F.CLOSE) != "[]" and n(F.OPEN) != "[]":
                fea = f"languagesystem DFLT dflt; languagesystem latn dflt; languagesystem kana dflt; languagesystem hani dflt;\nfeature kern {{\npos {n(F.CLOSE)} {n(F.CLOSE + F.OPEN)} -{F.TRIM};\npos {n(F.OPEN)} {n(F.OPEN)} -{F.TRIM};\n}} kern;"
        return pack(name, {c: g for c, (g, _) in got.items()}, {c: w for c, (_, w) in got.items()}, self.who, fea)


class Pair:
    """the kana of one face, everything else from another: only for the sample in the sheet"""
    def __init__(self, kana, base):
        self.kana, self.base = kana, base

    def file(self, name, chars):
        got = {c: w.sign(c) for c in chars for w in [self.kana if c in KANA and self.kana.has(c) else self.base] if w.has(c)}
        return pack(name, {c: g for c, (g, _) in got.items()}, {c: w for c, (_, w) in got.items()}, self.kana.who + " " + self.base.who)


def write(f, data):
    p = os.path.join(OUT, f)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "wb" if isinstance(data, bytes) else "w", **({} if isinstance(data, bytes) else {"encoding": "utf-8"})) as h:
        h.write(data)
    return len(data) / 1000


def face(family, f, weight, chars=None):
    return f'@font-face{{font-family:"{family}";font-weight:{weight};font-display:swap;src:url({f}) format("woff2"){";unicode-range:" + F.ranges(chars) if chars else ""}}}'


def maru(chars, weight):
    """in which files of FF Maru these signs stand: {file: signs}"""
    with open(os.path.join(OUT, f"{F.FILE}.css"), encoding="utf-8") as h:
        css = re.findall(rf"font-weight:{weight};[^}}]*url\(([^)]+)\)[^}}]*unicode-range:([^}}]+)}}", h.read())
    out = {}
    for f, ranges in css:
        spans = [[int(x, 16) for x in (r.strip()[2:].split("-") * 2)[:2]] for r in ranges.split(",")]
        got = sorted(c for c in chars if any(a <= ord(c) <= b for a, b in spans))
        if got:
            out[f] = got
            chars = chars - set(got)
    first = sorted(chars & (F.BASE | set(F.signs("first.txt"))))  # the a files are named in the page, not in the style sheet
    return {**out, **({f"{F.FILE}-{weight}-a.woff2": first} if first else {})}


def looks(only=()):
    first = F.BASE | set(F.signs("first.txt"))
    second = [c for c in dict.fromkeys(F.signs("app.txt")) if c not in first]
    rest = [c for c in dict.fromkeys(F.signs("rest.txt")) if c not in first and c not in second]
    know = first | set(second) | set(rest)
    names = [c for c in dict.fromkeys(NAMES) if c not in know]
    parts = {"n2": names[30:], "n1": names[:30], **{f"c{i // F.SLICE + 1:02}": rest[i:i + F.SLICE] for i in range(0, len(rest), F.SLICE)}, "b": second, "a": sorted(first)}
    for f in os.listdir(os.path.join(OUT, "look")) if os.path.isdir(os.path.join(OUT, "look")) else []:
        if not only or re.split(r"[-.]", f)[0] in only:
            os.remove(os.path.join(OUT, "look", f))
    for key, (name, *two) in LOOKS.items():
        if only and key not in only:
            continue
        css, size, cover = [f"/* made by tools/letters.py: {name} */"], {}, {}
        for tag, what, weight in (("t", two[0], "1 600"), ("s", two[1], "601 1000")):
            if not what:  # a family without this weight would show its strong letters everywhere: the files of FF Maru stand in
                css += [face(f"FF {key}", f"../{F.FILE}-500-{part}.woff2", weight, chars) for part, chars in parts.items() if part[0] != "n"]
                cover[tag] = {c for part, chars in parts.items() if part[0] != "n" for c in chars}
                continue
            kana = what["kana"] if isinstance(what, dict) else None
            what = what["on"] if kana else what
            own = isinstance(what, tuple)
            k, w = (key, Face(*what)) if own else (what, Face(*LOOKS[what][1 if tag == "t" else 2]))
            cover[tag] = {c for chars in parts.values() for c in chars if w.has(c)}
            for part, chars in parts.items():
                chars = [c for c in chars if w.has(c)]
                f = f"{k}-{tag}-{part}.woff2"
                if own:
                    size[tag + part] = write(f"look/{f}", w.file(f"FF {key} {tag}", chars))
                css.append(face(f"FF {key}", f, weight, chars))
            if kana:  # later in the file goes before: these kana stand in front of those of the other look
                w = Pair(Face(*kana), w)
                chars = [c for c in KANA if w.kana.has(c)]
                size[tag + "a"] = write(f"look/{key}-{tag}-k.woff2", w.kana.file(f"FF {key} {tag}", chars))
                css.append(face(f"FF {key}", f"{key}-{tag}-k.woff2", weight, chars))
            if own or kana:
                write(f"look/{key}-{tag}-try.woff2", w.file(f"FF {key} {tag} try", sorted(set("".join(v[0] for v in LOOKS.values()) + SAMPLE + "1234567890:"))))
        # a sign that only the other weight has would stand there much too thin or too strong: FF Maru gives it
        for tag, other, weight, near in (("t", "s", "1 600", 500), ("s", "t", "601 1000", 700)):
            css += [face(f"FF {key}", f"../{f}", weight, chars) for f, chars in maru(cover[other] - cover[tag], near).items()]
        write(f"look/{key}.css", "\n".join(css) + "\n")
        s = lambda p: sum(v for k, v in size.items() if k[1:] == p)
        print(f"{key:8} a {s('a'):.0f} kB, b {s('b'):.0f} kB, all {sum(size.values()):.0f} kB")


def clock(name, weight):
    """0-9 and the colon: as large as a cell of 640 by 860 allows, in the middle of the line, all equally wide"""
    f = source(name, weight)
    cmap, gs = f.getBestCmap(), f.getGlyphSet()
    B = {c: bounds(gs, cmap[ord(c)]) for c in "0123456789:"}
    fig = [B[c] for c in "0123456789"]
    adv = [gs[cmap[ord(c)]].width for c in "0123456789"]
    ink, high = [b[2] - b[0] for b in fig], statistics.median(b[3] - b[1] for b in fig)
    same = max(adv) - min(adv) <= .004 * f["head"].unitsPerEm
    air = statistics.median((a - i) / 2 for a, i in zip(adv, ink))
    cell = adv[0] if same else max(max(ink) + 2 * max(air * .8, .035 * high), statistics.median(adv))
    k = min(860 / high, 640 / cell)
    cell *= k
    mid = (statistics.median(b[1] for b in fig) + statistics.median(b[3] for b in fig)) / 2
    G, W = {}, {}
    for c in "0123456789:":
        b = B[c]
        w = b[2] - b[0]
        if c == ":":
            W[c] = max(min(gs[cmap[58]].width, w + 2 * max(air, .07 * high)), w + .18 * high) * k
            y = MID - (b[1] + b[3]) / 2 * k
        else:
            W[c], y = cell, MID - mid * k
        x = W[c] / 2 - (b[0] + b[2]) / 2 * k if c == ":" or not same else 0
        G[c] = draw(gs, cmap[ord(c)], (k, 0, 0, k, x, y))
    return G, W


def dots(kind):
    """our own colons: two hearts, stars or flowers, one above the other"""
    import math, pathops
    from fontTools.pens.transformPen import TransformPen
    from fontTools.svgLib.path import parse_path
    from fontTools.pens.cu2quPen import Cu2QuPen
    from fontTools.pens.ttGlyphPen import TTGlyphPen
    p = pathops.Path()
    for y in (MID,) if kind == "one" else (MID + 150, MID - 150):
        pen = TransformPen(p.getPen(), (1.12, 0, 0, 1.12, 165, y))
        if kind == "heart":
            parse_path(DOTS["heart"], pen)
        elif kind == "star":
            a = [((100 if i % 2 == 0 else 52) * math.sin(i * math.pi / 5), (100 if i % 2 == 0 else 52) * math.cos(i * math.pi / 5)) for i in range(10)]
            pen.moveTo(a[0])
            for q in a[1:]:
                pen.lineTo(q)
            pen.closePath()
        elif kind == "one":
            r, h = 92, 92 * .5523
            pen.moveTo((r, 0))
            pen.curveTo((r, h), (h, r), (0, r))
            pen.curveTo((-h, r), (-r, h), (-r, 0))
            pen.curveTo((-r, -h), (-h, -r), (0, -r))
            pen.curveTo((h, -r), (r, -h), (r, 0))
            pen.closePath()
        else:
            for i in range(5):
                x0, y0, r = 52 * math.sin(i * math.tau / 5), 52 * math.cos(i * math.tau / 5), 42
                h = r * .5523
                pen.moveTo((x0 + r, y0))
                pen.curveTo((x0 + r, y0 + h), (x0 + h, y0 + r), (x0, y0 + r))
                pen.curveTo((x0 - h, y0 + r), (x0 - r, y0 + h), (x0 - r, y0))
                pen.curveTo((x0 - r, y0 - h), (x0 - h, y0 - r), (x0, y0 - r))
                pen.curveTo((x0 + h, y0 - r), (x0 + r, y0 - h), (x0 + r, y0))
                pen.closePath()
    p.simplify(fix_winding=True)
    if kind == "star":  # soft points
        q = pathops.Path(p)
        q.stroke(26, pathops.LineCap.ROUND_CAP, pathops.LineJoin.ROUND_JOIN, 4)
        q.convertConicsToQuads()
        p = pathops.op(p, q, pathops.PathOp.UNION, fix_winding=True)
    if kind == "flower":  # the open middle
        hole = pathops.Path()
        for y in (MID + 150, MID - 150):
            pen = hole.getPen()
            r, h = 24, 24 * .5523
            pen.moveTo((165 + r, y))
            pen.curveTo((165 + r, y + h), (165 + h, y + r), (165, y + r))
            pen.curveTo((165 - h, y + r), (165 - r, y + h), (165 - r, y))
            pen.curveTo((165 - r, y - h), (165 - h, y - r), (165, y - r))
            pen.curveTo((165 + h, y - r), (165 + r, y - h), (165 + r, y))
            pen.closePath()
        p = pathops.op(p, hole, pathops.PathOp.DIFFERENCE, fix_winding=True)
    t = TTGlyphPen(None)
    p.draw(Cu2QuPen(t, .7, reverse_direction=True))
    return pack(f"FF Colon {kind}", {":": t.glyph()}, {":": 330}, "Focusfamily")


def small():
    css = ["/* made by tools/letters.py: the figures of the clock, the letters of places and moments. Switched on by js/letters.js after the first picture; a file is only fetched when its letters are on the screen. */"]
    for d in ("clock", "sign"):
        for f in os.listdir(os.path.join(OUT, d)) if os.path.isdir(os.path.join(OUT, d)) else []:
            os.remove(os.path.join(OUT, d, f))
    total = 0
    for key, (_, name, w) in CLOCKS.items():
        G, W = clock(name, w)
        total += write(f"clock/{key}.woff2", pack(f"FF Clock {key}", G, W, copyright_of(name)))
        css.append(face(f"FF Clock {key}", f"clock/{key}.woff2", "1 1000", "0123456789:"))
    print(f"{len(CLOCKS)} clocks, {total:.0f} kB together")
    for kind in DOTS:
        write(f"clock/colon-{kind}.woff2", dots(kind))
        css.append(face(f"FF Colon {kind}", f"clock/colon-{kind}.woff2", "1 1000", ":"))
    for key, (text, name, part, fat) in PLACES.items():
        w = Face(name, part, fat)
        size = write(f"sign/{key}.woff2", w.file(f"FF Place {key}", sorted(set(text))))
        css += [face(f"FF Place {key}", f"sign/{key}.woff2", "1 1000", sorted(set(text))), f'[data-place="{key}"]{{font-family:"FF Place {key}",var(--font)}}']
        print(f"place {key:6} {size:.1f} kB")
    for key, (name, part, fat, text) in VOICES.items():
        w = Face(name, part, fat)
        chars = sorted({c for c in text() if w.has(c)})
        size = write(f"sign/{key}.woff2", w.file(f"FF Voice {key}", chars))
        css += [face(f"FF Voice {key}", f"sign/{key}.woff2", "1 1000", chars), f'[data-voice="{key}"]{{font-family:"FF Voice {key}",var(--font)}}']
        print(f"voice {key:6} {size:.1f} kB, {len(chars)} signs")
    write("letters.css", "\n".join(css) + "\n")
    papers()


def papers():
    """who made the letters: the list for people and the licence with all copyright lines"""
    use = {}
    add = lambda n, where: use.setdefault(n, []).append(where)
    for k, (label, *two) in LOOKS.items():
        for x in two:
            x = x["kana"] if isinstance(x, dict) else x
            if isinstance(x, tuple) and f"look/{k}" not in use.get(x[0], []):
                add(x[0], f"look/{k}")
    for k, v in CLOCKS.items():
        add(v[1], f"clock/{k}")
    for k, v in PLACES.items():
        add(v[1], f"sign/{k}")
    for k, v in VOICES.items():
        add(v[0], f"sign/{k}")
    label = lambda w: {"look": LOOKS, "clock": CLOCKS, "sign": PLACES}[w.split("/")[0]].get(w.split("/")[1], ({"story": "物語", "note": "ともるのメモ", "joy": "ごほうび", "board": "黒板"}.get(w.split("/")[1]),))[0].split("24")[0].replace("一歩", "")
    rows, lines = [], []
    for n in use:
        key = tar(n)[0]
        rows.append(f"| {PACKS[key][1]} | {PACKS[key][2]} | `{'@'.join(key.rsplit('-', 1))}` | " + ", ".join(f"{label(w)} (`{w}`)" for w in use[n]) + " |")
        lines.append(f"{PACKS[key][1]}: {copyright_of(n)}")
    write("README.md", f"""# The letters in this folder

Made by `tools/fonts.py` (FF Maru) and `tools/letters.py` (everything else); do not edit the files by hand. All sources are free under the **SIL Open Font License 1.1**: commercial use, changing and giving on are allowed, the licence and the copyright lines have to stay beside the files (`OFL.txt` for FF Maru, `OFL-letters.txt` for the others). The licence was read in the package named in the third column or inside the font file. Our files are changed copies (other size, strokes, figures, only some signs), so they carry names of our own that begin with "FF"; no reserved font name is used.

| Original | Maker | Source (npm) | Our name on the screen (file) |
|---|---|---|---|
| M PLUS Rounded 1c, Nunito, Zen Maru Gothic | The M+ FONTS, Nunito and Zen Maru Gothic Project Authors | `@expo-google-fonts/…`, see `tools/fonts.py` | まるもじ (`ff-maru-…`): the standard |
""" + "\n".join(rows) + """

Two of them come from an unofficial collection on npm (`@fontpkg`), because no official package has such letters: Chalk JP (chalk) and MRT Marukoias (letters like a constellation). Their licence was read inside the font file.
The colons `clock/colon-heart`, `-star`, `-flower` and `-one` are our own drawings.

Folders: `look/` letters for the whole app (`name-t-…` sentences, `name-s-…` titles and buttons; `a`, `b`, `c…` as for FF Maru, `n1`, `n2` kanji of names, `k` kana that stand before those of another look, `try` the sample in the sheet), `clock/` figures of the study clock, `sign/` places and moments. How they were chosen: `docs/design/typography.md`.
""")
    text = tar("kiwi-maru")[1].extractfile("package/LICENSE_FONT").read().decode("utf-8").replace("\r\n", "\n")
    write("OFL-letters.txt", "The files in look/, clock/ and sign/ are changed and cut copies of the fonts named below; tools/letters.py says how, README.md which file comes from which.\n\n" + "\n".join(lines) + "\n" + text[text.index("\n\nThis Font Software"):])
    print(f"{len(rows)} sources")


def check():
    from fontTools.ttLib import TTFont
    bad = 0
    for key, text in [*((k, v[0]) for k, v in PLACES.items()), *((k, v[3]()) for k, v in VOICES.items())]:
        have = TTFont(os.path.join(OUT, "sign", key + ".woff2")).getBestCmap()
        miss = "".join(sorted({c for c in text if ord(c) not in have and c not in "―ゕゖ★☆"}))
        if miss:
            bad += 1
            print(f"{key}: not in the file: {miss}")
    print("run: python3 tools/letters.py small" if bad else "every sign of the places, the story and the quests is there")
    sys.exit(bool(bad + law()))


def law():
    """every file names its maker and the licence inside and in the two papers, and carries no reserved name"""
    read = lambda f: open(os.path.join(OUT, f), encoding="utf-8").read()
    paper, list_ = read("OFL.txt") + read("OFL-letters.txt"), read("README.md")
    text = "PREAMBLE" in read("OFL.txt") and "PREAMBLE" in read("OFL-letters.txt")
    kept = {x.strip().lower() for x in re.findall(r"""(?<!no )Reserved Font Names?:? ["'“‘]?([A-Z][\w ]*?)["'”’.]""", paper)} - {"font", "holder"}
    wrong = [] if text else ["the text of the licence is missing"]
    n = 0
    for d, _, files in os.walk(OUT):
        for f in sorted(x for x in files if x.endswith(".woff2")):
            n += 1
            own = f.startswith("colon-")
            names = TTFont_names(os.path.join(d, f))
            called = [names.get(i, "") for i in (1, 3, 4, 6, 16)]
            if any(x and not x.startswith("FF") for x in (called[0], called[2], called[3])):
                wrong.append(f"{f}: the name does not begin with FF: {called}")
            wrong += [f"{f}: reserved name {k}" for k in kept for x in called if re.search(rf"\b{re.escape(k)}\b", x.lower())]
            if not own and not ("SIL Open Font License" in names.get(13, "") and names.get(0)):
                wrong.append(f"{f}: no licence or maker inside")
            stem = f"{os.path.basename(d)}/{re.split('[-.]', f)[0]}"
            if not own and not f.startswith(F.FILE) and f"`{stem}`" not in list_:
                wrong.append(f"{f}: not in README.md")
    for who in re.findall(r"^\| ([^|]+) \| [^|]+ \| `@?[^`]+@[\d.]+`", list_, flags=re.M):
        if f"\n{who}: " not in paper:
            wrong.append(f"{who}: no copyright line in OFL-letters.txt")
    print("\n".join(wrong) if wrong else f"{n} files: maker and licence inside, in the list and in the licence text; none carries a reserved name ({', '.join(sorted(kept))})")
    return len(wrong)


def TTFont_names(path):
    from fontTools.ttLib import TTFont
    return {r.nameID: r.toUnicode() for r in TTFont(path, lazy=True)["name"].names}


if __name__ == "__main__":
    if argv[:1] == ["check"]:
        check()
    elif argv and argv[0] in LOOKS:
        looks(argv)
    else:
        if argv[:1] != ["small"]:
            looks()
        small()
