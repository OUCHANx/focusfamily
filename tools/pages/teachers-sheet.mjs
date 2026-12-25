/* One A4 page to hand out. The code is drawn by js/qr.js from the address in site.config.json. */
export const dir = "teachers/sheet",
	bare = true,
	order = 31,
	title = "くばる紙",
	about = "Focusfamilyを生徒に紹介するときにくばる、QRコードつきの紙。",
	style = `main{text-align:center}
main .big{display:block;text-align:center}
main .steps{max-width:30rem;margin:var(--space-4) auto;text-align:left}
.qr{width:min(100%,17rem);margin:var(--space-4) auto var(--space-2)}
.qr svg{display:block;width:100%;height:auto}
.code{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:var(--space-2);margin-top:var(--space-5);font-weight:700}
.code i{width:2.4rem;height:3rem;border:2px solid var(--edge);border-radius:var(--r-s)}
.home{margin-top:var(--space-5);padding-top:var(--space-4);border-top:2px solid var(--line);text-align:left;font-size:var(--fs-3)}
@page{size:A4;margin:14mm}
@media print{.tip,footer,.top{display:none}main .big{margin-top:0}}`;

export const body = c => `
<p class="tip">ブラウザのメニューから「印刷」を選ぶと、下の紙だけが印刷されます。</p>
<h1 class="big">みんなで集中する、勉強の町<br>Focusfamily</h1>
<p>町の部屋に座って、みんなと静かに勉強するアプリです。</p>
<div class="qr">${c.qr(c.site.base, "Focusfamilyを開くQRコード")}</div>
<p>${c.esc(c.site.base.replace(/^https:\/\/|\/$/g, ""))}</p>
<ol class="steps">
<li>スマホのカメラでQRコードを読んで、開きます。</li>
<li>キャラクターを作ります。名前は、本名ではないニックネームにします。</li>
<li>「まず25分やってみる」を押すと、席に座って、タイマーがはじまります。</li>
</ol>
<p class="code"><span>グループの招待コード</span> ${"<i></i>".repeat(6)}</p>
<div class="home">
<p><b>おうちの人へ：</b>登録なし、カメラなし、マイクなし、広告なし。いまは無料で、お金を払うところはまだありません。知らない人とは決まった言葉のスタンプだけを送れます。チャットは13歳からで、オフにもできます。くわしいことは、アプリの「その他」のいちばん下にある「保護者の方へ」をごらんください。</p>
<p><b>やくそく：</b>名前や「夢」に、本名、学校名、住所、SNSのIDを書かない。招待コードをクラスの外の人に教えない。</p>
</div>
`;
