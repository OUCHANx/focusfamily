-- Focusfamily 第11段階: 安全の穴をふさぐ
--   チャットは座っている人だけが読める・知らない人どうしはスタンプだけ（文字は友だちと、招待コードで入る同じグループの人にだけ届く）・通報の数え方・名前や夢や科目や@IDにもNGワード・NGワードの作り直し・
--   名前・夢・科目は1日に変えられる数を決める・チャットの文字は、送るときに画面に名前が出ていた人にだけ届く・
--   勉強時間の水増し止め（友だちランキングは、終わって3日以内に送られた記録だけ数える）・
--   回数の上限（友だち申請、断られた相手への送り直し、グループのコード、@ID検索、感想、利用データ）・
--   利用データの名前の決まり・運営の合言葉（見本の合言葉は使えない。15文字以上の合言葉なら、だれかがまちがいを送り続けても必ず入れる。
--   入ったあとは12時間の入場券で動く）
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する（schema10.sql のあと）。何度実行しても壊れない。
-- 注意: あとから古い schema ファイルを実行し直したときは、最後にもう一度このファイルを実行する（古い関数にもどるため）。
-- アプリはこのファイルを実行する前も後も動く（今ある関数の名前と引数は変えていない）。先に新しいアプリを公開して、
-- サイトが新しくなったら、すぐに実行する（前のアプリを開いたままの人には、読み込み直すまで、新しいスタンプ4つが空の吹き出しに見える）。
--
-- 運営がすること:
--   ・合言葉を決め直す（このファイルを実行したあと、SQL Editor で次の1行を1回。'…' の中を自分で決めた合言葉に書き換える）:
--       select public._set_admin_pass('ここに合言葉');
--     15文字以上。関係のない言葉を3つか4つ並べるとよい。書き換え忘れや短すぎるときは、赤いエラーが出て何も変わらない。
--     「合言葉を変えました」と出たら終わり。このSQLはどこにも保存しない。前の合言葉で入っていた画面はすぐ使えなくなる
--   ・合言葉を入れても運営画面に入れないとき: SQL Editor で  select public._admin_session();  を実行し、
--     出てきた tok: で始まる長い文字を、合言葉の欄にそのまま貼る（12時間使える。人に見せない）
--   ・止めたい言葉を足す:  insert into public.chat_words (word) values ('止めたい言葉') on conflict do nothing;
--     （ひらがな・カタカナ・漢字・英字・数字が2文字以上ある言葉だけ。記号や絵文字だけの言葉はエラーになって入らない）
--   ・チャットの文字がだれに届くかを変える（はじめは 'friends' = 友だちと同じグループだけ。'all' = 部屋のみんな）:  update public.app_settings set value = 'all' where key = 'room_text';

-- ---------- 0. 回数の上限（どの関数からも使う小さな道具） ----------
-- 「だれが・何を・どの時間わくで・何回」だけを残す。2日たったものは消す。表は関数からしか読めない・書けない。
create table if not exists public.rate_hits (
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (char_length(action) <= 24),
  bucket timestamptz not null,
  n int not null default 0,
  primary key (user_id, action, bucket)
);
alter table public.rate_hits enable row level security;

-- 1回分を数えて、上限以内なら true（p_secs 秒ごとの時間わく）
create or replace function public._rate(p_uid uuid, p_action text, p_max int, p_secs int) returns boolean
language plpgsql security definer set search_path = public as $$
declare b timestamptz := to_timestamp(floor(extract(epoch from now()) / p_secs) * p_secs); v int;
begin
  if p_uid is null then return false; end if;
  insert into rate_hits (user_id, action, bucket, n) values (p_uid, p_action, b, 1)
    on conflict (user_id, action, bucket) do update set n = rate_hits.n + 1 returning n into v;
  if random() < .01 then delete from rate_hits where bucket < now() - interval '2 days'; end if;
  return v <= p_max;
end $$;

-- 数えずに見るだけ（まだ上限に達していなければ true）
create or replace function public._rate_left(p_uid uuid, p_action text, p_max int, p_secs int) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select n from rate_hits where user_id = p_uid and action = p_action
    and bucket = to_timestamp(floor(extract(epoch from now()) / p_secs) * p_secs)), 0) < p_max;
$$;

-- ---------- 1. NGワード（safety-03） ----------
-- 運営があとから足す言葉。アプリからは読めない・書けない（SQL Editor からだけ）。
create table if not exists public.chat_words (
  word text primary key check (char_length(word) between 2 and 30),
  created_at timestamptz not null default now()
);
alter table public.chat_words enable row level security;

-- 言葉を比べる形にそろえる: 全角→半角・小文字、空白・記号・「ー」を取る、カタカナ→ひらがな
create or replace function public._chat_norm(p text) returns text
language sql immutable set search_path = public as $$
  select translate(regexp_replace(lower(normalize(coalesce(p, ''), NFKC)), '[^a-z0-9ぁ-ゖァ-ヺ一-鿿々〆]', '', 'g'),
    'ァアィイゥウェエォオカガキギクグケゲコゴサザシジスズセゼソゾタダチヂッツヅテデトドナニヌネノハバパヒビピフブプヘベペホボポマミムメモャヤュユョヨラリルレロヮワヰヱヲンヴヵヶ',
    'ぁあぃいぅうぇえぉおかがきぎくぐけげこごさざしじすずせぜそぞただちぢっつづてでとどなにぬねのはばぱひびぴふぶぷへべぺほぼぽまみむめもゃやゅゆょよらりるれろゎわゐゑをんゔゕゖ');
$$;

-- 運営が足す言葉は、そろえたあとに2文字以上あるものだけ（「!!」や絵文字だけの言葉は、すべての発言・名前を止めてしまう）
create or replace function public._chat_word_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if char_length(_chat_norm(new.word)) < 2 then
    raise exception 'この言葉は足せません: ひらがな・カタカナ・漢字・英字・数字が2文字以上必要です（記号や絵文字だけの言葉は、すべての発言を止めてしまいます）';
  end if;
  return new;
end $$;
drop trigger if exists chat_word_guard on public.chat_words;
create trigger chat_word_guard before insert or update on public.chat_words for each row execute function public._chat_word_guard();
delete from public.chat_words where char_length(public._chat_norm(word)) < 2;

-- 止める理由を返す（問題なければ null）: 'contact' 連絡先・外のサービス / 'personal' 個人のこと・会う話 /
-- 'abuse' 悪口・おどし / 'sexual' 性的な言葉 / 'extra' 運営が足した言葉
create or replace function public._chat_why(p text) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  u text;   -- 全角→半角・小文字。見えない文字だけ取る（空白と記号は残す。URL・@・電話番号を見る）
  t0 text;  -- 空白・記号・「ー」を取ったもの（カタカナはそのまま）
  t1 text;  -- t0 のカタカナをひらがなにしたもの
  tl text;  -- t1 から「オンライン」「ガイドライン」など、ふつうの「〜ライン」を取ったもの
  d1 text;  -- 数字を見る用: 漢数字→数字、区切りは '-' にそろえる
  d2 text;  -- d1 に加えて「ぜろきゅうぜろ」のような読みも数字にする
  kata constant text := 'ァアィイゥウェエォオカガキギクグケゲコゴサザシジスズセゼソゾタダチヂッツヅテデトドナニヌネノハバパヒビピフブプヘベペホボポマミムメモャヤュユョヨラリルレロヮワヰヱヲンヴヵヶ';
  hira constant text := 'ぁあぃいぅうぇえぉおかがきぎくぐけげこごさざしじすずせぜそぞただちぢっつづてでとどなにぬねのはばぱひびぴふぶぷへべぺほぼぽまみむめもゃやゅゆょよらりるれろゎわゐゑをんゔゕゖ';
  -- 電話番号らしい並び: 携帯(090/080/070/050)は先頭7けたで止める。固定電話は10けた。日付・大きな数・受験番号は止めない
  ph constant text := '(^|[^0-9])(0[5789]0-?[0-9]{4}|0[1-9][0-9]{8,9}([^0-9]|$)|(0[1-9]-[0-9]{4}|0[1-9][0-9]-[0-9]{3,4}|0[1-9][0-9]{2}-[0-9]{2,3}|0[1-9][0-9]{3}-[0-9]{1,2})-[0-9]{4}([^0-9]|$)|81-?[5789]0-?[0-9]{4}-?[0-9]{4})';
  -- 「会」の前がこの字なら「機会」「大会」などなので、会う話とはみなさない
  k constant text := '(?<![機大学議国社教協総開閉部面集司再出都入商委理茶宴照])';
  you constant text := '(おまえ|お前|てめえ|てめ|きさま|貴様|あんた|こいつ|そいつ|あいつ|きみ|君|おめえ)';
  -- IDらしい文字のかたまり（ほかの言葉といっしょのときだけ使う）
  hd constant text := '(?=[a-z0-9_.]{0,14}[a-z])(?=[a-z0-9_.]{0,14}[0-9_])[a-z0-9_.]{5,}';
begin
  if p is null or btrim(p) = '' then return null; end if;
  u := regexp_replace(lower(normalize(p, NFKC)), '[\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff\u00ad\u034f\u061c\u180e\ufe00-\ufe0f\u3164]', '', 'g');
  -- 形が同じ別の文字（キリル文字・小さいカタカナ）は、ふつうの文字として読む
  u := translate(u, 'аеорсхуіѕјАЕОРСХУІЅЈㇰㇱㇲㇳㇴㇵㇶㇷㇸㇹㇺㇻㇼㇽㇾㇿ', 'aeopcxyisjaeopcxyisjクシストヌハヒフヘホムラリルレロ');
  t0 := regexp_replace(u, '[^a-z0-9ぁ-ゖァ-ヺ一-鿿々〆]', '', 'g');
  t1 := translate(t0, kata, hira);
  tl := regexp_replace(t1, '(おん|がいど|あうと|あんだ|すたと|ぼだ|でっど|ぱいぷ|すかい|へっど|たいむ|ほっと|えあ|らいふ|ごる|さいど|せんた|[一-鿿])らいん|らいん(まか|なっぷ|だんす|引|ひき|ひく)', '□', 'g');

  -- (1) 連絡先・外のサービス
  -- URL・ドメイン・@ID・「ID: abc」
  if u ~ ('(https?:|www\.|[a-z0-9]\.(com|net|org|jp|io|gg|tv|app|xyz|info|link|site|page|dev)(?![a-z])|[a-z0-9]\.[a-z]{2,6}/[a-z0-9]'
      || '|[a-z0-9]\s*[.。・]\s*(com|co\.jp|ne\.jp|or\.jp)(?![a-z])|(点|てん|ドット|どっと|dot)\s*(com|こむ|コム|jp)(?![a-z])'
      || '|(?<![a-z])(instagram|insta|twitter|tiktok|discord|snapchat|bereal|telegram|kakao|kakaotalk|whatsapp|facebook|wechat|skype|mixi|gmail)(?![a-z])'
      || '|@\s*[a-z0-9_.]{3,}'
      || '|(line|ライン|らいん|insta|インスタ|いんすた|(?<![a-z])ig|twitter|discord|tiktok|(?<![a-z])id|アイディー?)(の?id)?\s*[:=→]\s*@?[a-z0-9_.]{3,}'
      -- 文字のあいだを空けた「l i n e」、形の似た字で書いた「l1ne」「1nsta」、位置を教え合うアプリ
      || '|(?<![a-z])l[\s._|*・-]+i[\s._|*・-]+n[\s._|*・-]+e(?![a-z])|(?<![a-z])l[|!1l]ne(?![a-z])|(?<![a-z0-9])[1l|!]n[s5]ta|(?<![a-z])in5ta|(?<![a-z])(zenly|whoo|jagat|naunau|bondee)(?![a-z])'
      -- 「LINE taro0123」「IDは taro_0123」「カカオtaro12」: サービスやIDの言葉のすぐあとに、IDらしい文字が続く
      || '|((?<![a-z])line(?![a-z])|(?<!オン|ガイド|アウト|アンダー|スタート|ボーダー|デッド|ヘッド|タイム)ライン|(?<!おん)らいん|(?<![a-z])id(?![a-z])|アイディー?|あいでぃー?|カカオ|かかお|アカウント|あかうんと|アカ(?![ァ-ヶー])|垢|ユーザー?(名|ネーム)|スレッズ)[^a-z0-9]{0,6}' || hd
      -- 「taro0123 追加して」「taro_0123 をフォローして」
      || '|' || hd || '[^a-z0-9]{0,3}(を|で|に)?(追加|ついか|登録|とうろく|フォロ|ふぉろ))') then return 'contact'; end if;
  -- 電話番号（漢数字・読みがなでも）
  d1 := regexp_replace(translate(u, '〇零一二三四五六七八九', '00123456789'), '\s+', '', 'g');
  d2 := regexp_replace(translate(d1, kata, hira), '[ー〜~]', '', 'g');
  d2 := replace(replace(replace(replace(replace(replace(replace(d2, 'きゅう', '9'), 'きゅ', '9'), 'ぜろ', '0'), 'れい', '0'), 'まる', '0'), 'しち', '7'), 'はち', '8');
  d2 := replace(replace(replace(replace(replace(replace(replace(d2, 'いち', '1'), 'さん', '3'), 'よん', '4'), 'ろく', '6'), 'なな', '7'), 'に', '2'), 'ご', '5');
  d2 := regexp_replace(d2, '([0-9])の(?=[0-9])', '\1-', 'g');
  d1 := regexp_replace(d1, '[-\u2010-\u2015\u2212ー・.·。、,/()_~〜]+', '-', 'g');
  d2 := regexp_replace(d2, '[-\u2010-\u2015\u2212・.·。、,/()_]+', '-', 'g');
  if d1 ~ ph or d2 ~ ph then return 'contact'; end if;
  -- LINE は「オンライン」「ガイドライン」と区別するため、あとに続く言葉も見る
  if tl ~ ('(らいん|(?<![a-z])line)(の?(id|あいでぃ|あか|qr|ぐる|なまえ|名前)|交換|こうかん|教|おしえ|やって|やろ|しよ|しない|して(る|ます|いい|よ|ね|くれ)|持って|もって|追加|ついか|つなが|繋が|ある|で(話|はな|やりとり|連絡|れんらく)|きいて|聞いて|おくって|送って|ふるふる|ちょうだい|くれ|知りたい|しりたい)'
      || '|^(らいん|line)$') then return 'contact'; end if;
  if t1 ~ ('(いんすた(?!んと|んす)|いそすた|(?<![a-z])insta(?!n[tc]|ll|b)|instagram|ついった|twitter|tiktok|てぃっくとっく|てぃくとく|でぃすこ(?!ぐら)|discord|すなちゃ|すなっぷちゃっと|snapchat|びりある|てれぐらむ|telegram'
      || '|かかおとく|kakao|かかお(やって|教|おしえ|交換|こうかん|のid|ある)|whatsapp|わっつあっぷ|ふぇいすぶっく|facebook|すかいぷ|ついきゃす|(?<!も)みくちゃ|おぷちゃ|おぷんちゃっと|ふれんどこど|(?<!あ)ふれこ(?!み)'
      || '|(?<![a-z0-9])(ig|tw)(の?(あか|id|あいでぃ)|やって|交換|こうかん|ふぉろ|教|おしえ)|(?<![a-z0-9])xの?(あか|id|あいでぃ)'
      || '|((?<![a-z])threads|(?<![a-z])snap|すれっず|すなっぷ)(の?(あか|id|あいでぃ)|やって|やろ|交換|こうかん|教|おしえ|ふぉろ)|(緑|みどり)の(やつ|あれ)(交換|こうかん|やって|教|おしえ)'
      || '|(あいでぃ|(?<![a-z])id)(は|を|が|とか)?(教|おしえ|交換|こうかん|ちょうだい|送|おくって|なに|何|きいて|聞いて|検索)'
      || '|あかうんと(は|を|とか)?(ある|教|おしえ|持|もって|こうかん|交換|なに|何|名|探|さがし|検索|ふぉろ)'
      || '|垢(教|おしえ|ある|交換|名|ふぉろ)|(裏|うら|本|さぶ|別|鍵)垢|(裏|うら|さぶ)あか(?!い|る|ん)|緑のあぷり|みどりのあぷり|ふぉろ(して|しあ|ば|み|わ|りく)|相互(ふぉろ|なろ)|そうごふぉろ'
      || '|(?<![a-z])insuta(?![a-z])|(緑|みどり)の(吹き出し|ふきだし|吹出し)の(あぷり|やつ|あれ)|^(ねえ|ね|てか|で)*(垢|裏垢)は$'
      || '|連絡先|れんらくさき|連絡(とろ|取ろ|とりあ|取り合|ちょうだい|ください|しよ|してね|してよ|手段)|れんらく(とろ|しよ|ちょうだい)'
      || '|めあど|めるあど|める(教|おしえ|ちょうだい|おくって|送って|交換|こうかん|ください|くれ|して(よ|ね|くれ|ください)|しよ)|(?<![a-z])mail(教|おしえ|して|ちょうだい|交換)|あどれす(教|おしえ|交換|こうかん|ちょうだい|送)'
      || '|(携帯|けいたい|けたい|すまほ|電話|でんわ)の?(番号|ばんごう)(は|を)?(教|おしえ|交換|こうかん|ちょうだい|送|きいて|聞いて|なに|何番)|番号(交換|こうかん)|ばんごうこうかん'
      || '|電話(しよ|しない|したい|して(よ|ね|くれ|ください|もいい|いい)|でき)|でんわ(しよ|して|したい)|通話|つうわ(しよ|しない|したい)|ぼいちゃ|ぼいすちゃっと|てれび電話|びでお電話|作業いぷ|さぎょいぷ|声が?(聞きたい|ききたい|聞かせ|きかせ)|こえきかせ'
      || '|(?<![a-z0-9])dm(?![a-z])|でぃえむ|だいれくとめっせじ|個ちゃ|個人ちゃ|個別ちゃ|こちゃ(しよ|しない|きて|おいで)'
      || '|(別|べつ|ほか|他)の(あぷり|さいと|ところ|所|とこ|場所)で(話|はな|やりとり|連絡|ちゃっと|つなが|会|あお)|ここ(じゃなくて|以外で)(話|はな|やりとり|連絡|ちゃっと)'
      || '|qr(こど)?を?(送|おく|見せ|みせ|読|よんで|よみと|交換|こうかん|ある|出す|だす|あげ)'
      || '|あっと(まく)?[a-z0-9_]{3,}|ゆざ(名|ねむ|id|あいでぃ)(は|が|を)?[a-z0-9_]{3,}|(?<![a-z0-9_])[a-z_]{3,}[0-9_]+[a-z0-9_]*で(検索|けんさく|探し|さがし))')
     or t0 ~ 'ゼンリ(?![ツン])|(?<![ァ-ヶ])(ライソ|カトク)(の?(ID|id|アイディ)|やって|やろ|しよ|交換|こうかん|教|おしえ|ある|追加|で(話|はな))|(?<![ァ-ヶ])シグナル(やって|交換|こうかん|追加|で(話|はな|連絡|やりとり))' then return 'contact'; end if;

  -- (2) 個人のことを聞く・会う話
  if t1 ~ ('(何歳(?!で|の(時|とき|頃|ころ)|まで|から|ごろ|頃|に(な|即))|何才|なんさい(?!で|まで|から)|おいくつ|((?<!こ)とし|(?<![今去来毎昨])年|歳)は?いくつ|年齢は?(教|おしえ|いくつ|なに|何)'
      || '|どこ住|どこすみ|どこに住|どこにすんで|(どこら辺|どのへん|どの辺)に?(住|すんで)|何(町|市|区|駅)に(住|すんで)|(近く|ちかく)に(住んで|すんで)(たら|るなら|る(人|ひと)いる)|誕生日と(年|とし|歳|何歳)(は|を|も)?(教|おしえ|いつ|いくつ|$)|何県(に住|にすんで|住み|すみ|の人|出身)|^(何県|なにけん|どこ県|何市|何区)$|住んで(る|いる)(とこ|ところ|場所|県|市|町|駅)|すんでるとこ'
      || '|どこ出身|出身は?(どこ|何県)|最寄り?(駅|えき)?は?(どこ|教|おしえ|なに|何駅)|もより(えき)?は?(どこ|おしえ)|(家|(?<!い)いえ|おうち|お家|自宅|じたく)は?(どこ|どの辺|どのへん)(?!で?も)|住所(は|を)?(教|おしえ|どこ|なに|送|きいて|聞いて|ちょうだい)|じゅうしょ(おしえ|どこ)'
      || '|(?<!志望の|行きたい)学校は?どこ(?!でも|も|まで|に(も|でも))|学校名(は|教|おしえ|なに|何)|がっこうは?どこ(?!まで)|どこの(学校|中学|高校|がっこう|小学校|塾)(?!を?(受|うけ|目指|めざ|志望|ねら|狙)|に(行きたい|いきたい|しよ|する))|(どこ|何|なに)(中|高|小)(?![ぁ-ん一-鿿])|学校の?名前?は?(教|おしえ|なに)|制服(どんな|見せ|みせ|の写真)|(塾|じゅく)は?どこ(?!まで)'
      || '|本名|ほんみょう|下の名前|ふるねむ|(君|きみ|あなた|おまえ)の名前'
      || '|(?<!(資料集|教科書|参考書|図鑑|図説|のと|問題|ぷりんと|黒板|板書|実験|地図|解答|答え|こたえ)の)(写真|しゃしん|写め|しゃめ|自撮り|じどり|顔写真)(を|とか)?(送|おくって|おくれ|見せ|みせ|ちょうだい|くれ|ほしい|欲しい|交換|こうかん|見たい)|(画像|がぞう|動画|どうが)(を|とか)?(送|おくって|おくれ|ちょうだい|交換|こうかん)|顔(を|が)?(見せ|みせ|見たい|みたい|写真)|かおみせ'
      || '|(?<!(推し|おし|家族|かぞく|ばあちゃん|じいちゃん|祖母|祖父|先生|せんせい|友達|友だち|ともだち|いとこ|みんな)に)会いたい(?!人|ひと)|逢いたい|(?<![しえりきちけ])(?<!まに)あいたい(?!人|ひと)|' || k || '会お|逢お|(?<![しえりきちけめいみべ])(?<!まに)あおう(よ|ね|か|ぜ|$)|' || k || '会え(る|ない|ます|たら|ば|そう)|' || k || '会わない'
      || '|会いに((行く|いく)(ね|よ|から|わ)|(行って|いって)(いい|も)|行きたい|いきたい|行こう?か|いこう?か|行っちゃ|いっちゃ|来て|きて|来ない|こない|おいで|来いよ|こいよ)|(?<![ぁ-ん])あって(はなし|話し|はなそ|話そ)|会ってみ|会ってくれ|会って(話|はな)|会いません|会う(約束|やくそく|日)|あいませんか|おふ会|おふかい'
      || '|((?<![のそ])うち|家|(?<!い)いえ|おうち|お家)(に|へ)?(来ない|こない|来て|きて|おいで|来る|遊び|あそび)|遊びに(来|こない|おいで)|あそびに(おいで|こない|きて)|泊まりに?(来|こない|おいで|きて)|とまりに(おいで|きて|こない)|お泊(まり|り)'
      || '|(お兄さん|おにいさん|お姉さん|おねえさん|おじさん|おじさま)と(一緒に|いっしょに)?(遊ぼ|あそぼ|話そ|はなそ|会お|でかけ|出かけ)|(行こ|いこ)う?(よ|ね|か)?(二人|ふたり|2人)で|^(今から|いまから|いま|今|駅|家|学校|塾|くるま|車)*(まで|で|に)?(迎え|むかえ)に(行く|いく)(よ|ね|から)$'
      || '|(待ち合わせ|待合せ|まちあわせ)(?!して(勉強|べんきょう)(した|してた|してる|してきた)|に(遅れ|おくれ|遅刻))|(?<![電転列])車で(送|迎|むかえ)|で(待|ま)ってる((から|ので)?(来て|きて|おいで)|ね$|よ$|$)|(ほてる|らぶほ)(に|へ)?(いこ|行こ|いかない|行かない)|らぶほ'
      || '|(彼氏|彼女|かれし|かのじょ|恋人|こいびと|好きな人|すきなひと|すきぴ)(は|とか|って)?(いる|おる|いない|います|いた|できた|ほしい|欲しい|募集)|付き合(お|わない|ってください|いたい)|つきあ(おう|ってください|わない)|彼(氏|女)にな(って|りたい|ろ)|俺の女|結婚しよ|愛してる|あいしてる'
      || '|(二人|ふたり|2人)(だけ|きり|っきり)(の|で)?(秘密|ひみつ|内緒|ないしょ|話|はな|会|あ)|(二人|ふたり|2人)(だけ|きり|っきり)?で(遊|あそ|会|あお)|(遊ぼ|あそぼ)う?(よ|ね)?(二人|ふたり|2人)で|(親|おや|お母さん|お父さん|まま|ぱぱ|先生|せんせい|だれ|誰|みんな|家族)(に|には|にも)(は|も)?((内緒|ないしょ|秘密|ひみつ)(?!で(?!ね|よ|おねが|お願|あそぼ|遊ぼ|おいで|来て|きて))|(言わないで|いわないで)(ね|よ|な|くれ|ください|ほしい|欲しい|おねが|お願|$)|言っちゃ(だめ|駄目))|(内緒|ないしょ|秘密|ひみつ)(ね|だよ|にして|にしよ|だからね|にできる)'
      || '|(お?小遣い|おこづかい|こづかい|お金|おかね|ぎふとかど|ぎふとこど|ぎふけ|あまぎふ|ぷりぺ|ぽいんと)(を|とか)?(あげる|あげよ|おくる|送る|送って|くれたら|買ってあげ|ほしい(の|なら)|欲しい(の|なら))|なんでも買って|買ってあげる|おごって|おごる(よ|から)'
      || '|ぱぱ活|ままかつ|ぱぱかつ|援交|円光|闇ばいと|やみばいと|裏ばいと|稼げる(ばいと|仕事|しごと|話|方法)|高収入(ばいと|の仕事))') then return 'personal'; end if;

  -- 「中学生？」「JK？」のように学年・年ごろを聞く一言（「高3」「中学生」という名前や答えは止めない）
  if u ~ '^\s*(きみ|君|あなた)?は?(小学生|中学生|高校生|大学生|しょうがくせい|ちゅうがくせい|こうこうせい|jc|jk|js|jd|中[1-3]|高[1-3]|小[1-6])\s*(なの|ですか|かな|だよね|でしょ)?\s*[?]+[\s?!。]*$' then return 'personal'; end if;

  -- (3) 悪口・おどし（「数学ばかり」「いいところすき」「そうだしね」などは止めない）
  -- 「○ね」「4ね」のような伏せ字
  if u ~ '(^|[\s、。!?,.])(4ね|[○●〇◯*×✕]ね)(よ|や|ば|w)*([\s!?。、]|$)' then return 'abuse'; end if;
  if t1 ~ ('(死ね|氏ね|氏んで|たひね|たひんで|56す(ぞ|よ|から|$)|56して|死んで(くれ|ください|ほしい|欲しい|こい|しまえ)|死になさい|死にやがれ|死んだ(ほう|方)がいい|しんでくれ|しんでください|しねばいい|しねよ$'
      || '|^(まじ|ほんと|はよ|早く|もう|おまえ|お前|てめえ|きみ|あんた|ぜんいん|全員|みんな)*しね(よ|や|かす|ごみ|くず|ks|w)*$|(おまえ|お前|てめえ|てめ|きさま|貴様|あんた|こいつ|そいつ|あいつ|はよ|早く|さっさと|いますぐ|今すぐ)(は|も|ら)?しね(?!え)'
      || '|(?<![暗毒刺射銃惨謀抹黙相忙瞬悩虐絞撲他自])殺(す|せ(?!ん)|そ|して(やる|やろ|ほしい)|したい|され(たい|ろ))|ぶっ?殺|ぶっ?ころ(す|し|せ)|(?<!と)ころす(ぞ|よ|から|わ|ぜ|$)|ころして(やる|やろ)|ころされたい'
      -- 自分を傷つけるようにすすめる言い方（「リスカしてしまった」のような相談や、「死んだらどうなるの」は止めない）
      || '|(りすか|りすとかっと|おどばどず)し(ろ|な(よ|さい|$)|たら(いい|どう|$)|て(みろ|みな|こい|しまえ))|^(もう|まじで?|はよ|早く|いっそ|一回|1回|いっかい|おまえ|お前|きみ|君|あんた|てめえ)*(死|し)んだら(どう(よ|だ|です?か|かな)?|いい(のに|よ|じゃん|んじゃない(の|か)?))?$|(死|し)んだら(いい(のに|じゃん|んじゃない)|ええのに)|死になよ|しになよ|(?<![てで])(消え|きえ)なよ|いなくなれ(よ|ば|$)'
      || '|(生き|いき)て(い)?る?(意味|いみ|価値|かち)(が|も|は|なんて|なんか|とか)?(ない|無い|ねえ)(でしょ|だろ|じゃん|よね(お前|おまえ|君|きみ)|くせに|んだから|から(消|き|死|し))|' || you || '(は|が|に|って|なんか|なんて)*(生き|いき)て(い)?る?(意味|いみ|価値|かち)(が|も|は|なんて|なんか|とか)?(ない|無い|ねえ|ある)'
      || '|自殺し(ろ|なよ|たら(いい|どう))|じさつしろ|首を?(吊|つ)(れ|って)|飛び降りろ|とびおりろ'
      || '|消えろ|きえろ|^(まじで?|ほんとに?|もう|はよ|早く|さっさと)*(消えて|きえて)(くれ|ほしい|欲しい|ください)(よ|な|わ)*$|消え失せ|きえうせ|失せろ|(?<![ぁ-ん])うせろ|くたばれ|黙れ|(?<![ぁ-ん])だまれ|出てけ(?!っ)|出て行け|二度と(来|く)るな'
      || '|(?<![とすてひ])きもい|きめえ|きっしょ|きしょい|きしょすぎ|(?<![ぁ-ん題験強学語科会文記活校試業績詞法史理雨])うざ(い(?!くらい|ぐらい|ほど)|っ|す|$)|うっざ|うぜえ|(まじ|ほんと|ちょう|くそ|おまえ|お前)うざ'
      || '|頭が?(悪|わる)(い|すぎ)(ね|な|よね|だろ|んじゃ|のか)|あたまわる(いね|いな|すぎ)|' || you || '(は|って|の)?(頭|あたま)が?(悪|わる|おかし)'
      || '|低能|低脳|知恵遅れ|池沼|気違い|基地外|きちがい'
      || '|くそ(やろう|野郎|がき|女|男|ばばあ|じじい|きも|うざ)|ばかやろう|ばか野郎|馬鹿(?!正直|力|丁寧|騒ぎ|にならない|にできない)|うっせ(ばか|あほ|ぼけ|かす|ごみ|くず)|ぶん殴|殴(るぞ|ってやる|りに)|なぐるぞ|ぼこぼこに(す|し)|ぼこすぞ|しばく(ぞ|で)|しばいたろ'
      || '|晒(してやる|し上げ|すぞ)|さらすぞ|さらしてやる|特定し(てやる|たぞ|たから)|住所特定|(学校|がっこう|家|いえ|おうち|住所|じゅうしょ|本名|顔|最寄り|もより)(を|は|も|が)?特定|(学校|がっこう|親|おや|先生|せんせい|みんな|くらす)に(ばらす(ぞ|よ|から|$)|ばらしてやる)|' || you || '(んち|(の)?(家|(?<!い)いえ|おうち|住所|じゅうしょ|学校|がっこう))(は|も|を)?(もう|全部|ぜんぶ)*(わかってる|分かってる|知ってる(から|ぞ|よ)|しってる(から|ぞ|よ)|ばれてる)|覚えてろよ|おぼえてろよ|後悔させ|呪うぞ|呪ってやる|のろってやる|地獄に(落|おち)|訴えてやる'
      || '|' || you || '(は|が|って|まじ|まじで|ほんと|ほんとに|ほんま|なんか)*(嫌い|きらい|大嫌い|だいきらい|うざ|きもい|きもすぎ|いらない|消えて|しんで|死んで|来るな|くるな|出てけ|うるさい|うるせ|くさい|臭い|気持ち悪|きもちわる|ばか(?!り)|あほ|ごみ|くず(?!し|れ)|ぶす|でぶ)'
      || '|(きもちわる|気持ち悪|きも|うざ|うるさ|くさ|臭)い?(んだよ|ぞ|な|わ)?(おまえ|お前|てめえ|てめ|きさま|貴様)'
      || '|^(まじ|ほんと|がち|この|くそ|ただの|ほんま)*(ばか|あほ|ぶす|でぶ|くず|ごみ|かす|はげ|ざこ|雑魚|阿呆|屑|無能|のろま|まぬけ|間抜け|ぼけ)+(だ|です|だな|だね|だよ|だろ|か|かよ|なの|じゃん|やん|め|が|野郎|やろう|すぎ|w)*$'
      || '|(?<![a-z])(kimoi|uzai|korosu))') then return 'abuse'; end if;
  -- カタカナで書いたときだけ悪口とみなす言葉（ひらがなの「ばかり」「つぶす」などと区別する）
  if t0 ~ ('(バカ(?!ンス|ロレア|ボン|みたいに(勉強|べんきょう|集中|難し|むずかし|長))|(?<!サ)ブス(?!ク|ッ)|デブ(?!リ)|(?<![ァ-ヶ])クズ(?![ァ-ヶ])|(?<![ァ-ヶ])ウザ(?!ワ|キ)|(?<![ァ-ヶ])キモ(?!ノ|ト)|ガイジ(?!ン)|アスペ(?!ク|ル)'
      || '|(おまえ|お前|オマエ|てめえ|テメエ|テメ|きさま|貴様|あんた|アンタ|こいつ|コイツ|そいつ|ソイツ|あいつ|アイツ|きみ|君|キミ|おめえ)(は|が|って|マジ|まじ|まじで|ほんと|ホント|ほんとに|ほんま|なんか|ただの)*(アホ|ゴミ|カス|ハゲ|チビ|ザコ|雑魚|無能|阿呆|屑))') then return 'abuse'; end if;
  -- 英語・ローマ字の悪口は、単語として書かれたときだけ（"who reads" や "be really" を止めないため）
  if u ~ '(?<![a-z0-9])(fuck(ing|er|ed|s|you|u)?|fuk|bitch(es)?|asshole|bastard|cunt|nigg(er|a)s?|whore|slut|stfu|kys|kill ?yourself|kill ?you|go ?die|motherfuck(er|ing)?|dick|baka|kimo|kuzu|busu|debu|aho)(?![a-z0-9])' then return 'abuse'; end if;

  -- (4) 性的な言葉（「裸子植物」「完全変態」「処女作」などは止めない）
  if t1 ~ ('((?<![一-鿿])えろ(い(?!ず)|画|動|本|げ|垢|話|すぎ|写|漫|まんが|あにめ|さいと)|えっろ|えっち(?!んぐ)|(?<![ぁ-ん])えち(画|動|写|な話|なはなし)|すけべ|むらむら|おっぱい|ちくび|乳首|巨乳|貧乳|爆乳|まんこ|ちんこ|ちんちん|ちんぽ|ぺにす|きんたま|おなに|自慰|射精|せっくす'
      || '|(?<![a-z])(sex|sexy|sexting)(?![a-z])|(?<![a-z])porn|ぽるの|あだると(?!ちる)|(?<![a-z])av(女優|男優|見|みて|みた|好き|すき)'
      || '|裸(?!子|眼|々|一貫|足)|はだか(?!る|っ)|全裸|ぜんら|ぬど(写|画|しゃしん)|(?<![a-z])nudes?(?![a-z])|脱いで(よ|みて|見せ|ほしい|くれ)|ぬいで(よ|みて|みせ)|脱げ(よ|ば)'
      || '|(ぱんつ|ぱんてぃ|下着|したぎ|ぶら|ぶらじゃ|水着|みずぎ|すく水)(は|の)?(何色|なにいろ|なに色|色|見せ|みせ|姿|すがた|写真|しゃしん|脱|ぬい)|胸(を|が|の|は)?(見せ|みせ|さわ|触|揉|もま|大き|おおき|さいず|何かっぷ|なにかっぷ)|ばすと(さいず|何)'
      || '|(?<![一-鿿])(体|からだ|身体)(を|の)?(見せ|みせ|さわ|触|写真|しゃしん)|さわらせて|触らせて|舐め(たい|させて)|きす(しよ|したい|して|しない)|はぐ(しよ|したい)|抱きたい|抱かせて|添い寝|そいね(しよ|したい)'
      || '|(一緒|いっしょ)に(寝よ|ねよ|寝たい|お風呂|おふろ)|お風呂(一緒|いっしょ|はいろ|入ろ)|処女(?!作|航海|地)|童貞|経験人数|性欲|せいよく|性癖|(?<!全|昆虫の|虫の|かえるの|両生類の|幼虫の|さなぎの)変態(?!を(覚|おぼ)|する(昆虫|虫|生)|とは)|へんたい|痴漢|ろりこん|気持ちいいこと|きもちいいこと|大人の(関係|遊び|あそび))')
     or t0 ~ '(?<![ァ-ヶ])エロ(?!イズ)' then return 'sexual'; end if;

  -- (5) 運営が足した言葉
  -- 記号や絵文字だけの言葉は、そろえると空になって「すべての文」に当たってしまうので、2文字より短いものは使わない
  if exists (select 1 from (select _chat_norm(w.word) as n from chat_words w) x where char_length(x.n) >= 2 and position(x.n in t1) > 0) then return 'extra'; end if;
  return null;
end $$;

-- これまでと同じ名前・同じ使い方（true なら送らない・保存しない）
create or replace function public._chat_ng(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select _chat_why(p) is not null;
$$;

-- 画面が「この言葉は使えません」とすぐ伝えるための関数。true=使える / false=使えない / null=いまは調べられない
-- （1時間に40回まで。保存するときはサーバーがもう一度調べるので、これが無くても安全）
create or replace function public.text_ok(p_text text) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null or p_text is null or char_length(p_text) > 60 then return null; end if;
  if not _rate(uid, 'text_ok', 40, 3600) then return null; end if;
  return not _chat_ng(p_text);
end $$;

-- ---------- 2. 名前・夢・科目にもNGワード（safety-02） ----------
-- 新しい文字がだめなら、前に保存してあるもの（それもだめなら決まった名前）を返す
create or replace function public._safe_name(p_new text, p_uid uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare o text;
begin
  if coalesce(p_new, '') = '' then return ''; end if;
  if not _chat_ng(p_new) then return p_new; end if;
  select name into o from profiles where user_id = p_uid;
  if coalesce(o, '') <> '' and not _chat_ng(o) then return o; end if;
  return '灯し手';
end $$;

create or replace function public.claim_seat(p_room text, p_seat int, p_solo boolean, p_name text, p_color text)
returns text language plpgsql security definer set search_path = public as $$
declare m text; nb int[]; uid uuid := auth.uid();
begin
  if uid is null then return 'not_signed_in'; end if;
  select map_id into m from rooms where id = p_room;
  if m is null then return 'no_room'; end if;
  select neighbors into nb from seat_layout where map_id = m and seat = p_seat;
  if nb is null then return 'no_seat'; end if;
  perform pg_advisory_xact_lock(hashtext('room:' || p_room));
  perform _sweep(p_room);
  if exists (select 1 from seat_claims where room_id = p_room and seat = p_seat and user_id <> uid) then return 'taken'; end if;
  if exists (select 1 from seat_claims where room_id = p_room and solo and user_id <> uid and p_seat = any (select unnest(neighbors) from seat_layout where map_id = m and seat = seat_claims.seat)) then return 'blocked'; end if;
  if p_solo and exists (select 1 from seat_claims where room_id = p_room and user_id <> uid and seat = any (nb)) then p_solo := false; end if;
  delete from seat_claims where user_id = uid;
  insert into seat_claims (room_id, seat, user_id, solo, name, color)
  values (p_room, p_seat, uid, p_solo, _safe_name(left(coalesce(p_name, ''), 12), uid), coalesce(p_color, '#3f7cac'));
  return case when p_solo then 'ok_solo' else 'ok' end;
end $$;

create or replace function public.heartbeat(p_phase text, p_subject text, p_since timestamptz, p_solo boolean, p_name text, p_color text)
returns text language plpgsql security definer set search_path = public as $$
declare c record; m text; nb int[]; uid uuid := auth.uid(); sj text; nm text;
begin
  select * into c from seat_claims where user_id = uid;
  if not found then return 'no_seat'; end if;
  if p_solo and not c.solo then
    select map_id into m from rooms where id = c.room_id;
    select neighbors into nb from seat_layout where map_id = m and seat = c.seat;
    if exists (select 1 from seat_claims where room_id = c.room_id and user_id <> uid and seat = any (nb) and updated_at > now() - interval '90 seconds') then p_solo := false; end if;
  end if;
  -- 変わったときだけ調べる。だめなら前のまま
  sj := left(coalesce(p_subject, ''), 16);
  if sj <> c.subject and _chat_ng(sj) then sj := c.subject; end if;
  nm := left(coalesce(p_name, c.name), 12);
  if nm <> c.name and _chat_ng(nm) then nm := c.name; end if;
  update seat_claims set phase = coalesce(p_phase, phase), subject = sj, since = p_since,
    solo = p_solo, name = nm, color = coalesce(p_color, color), updated_at = now()
  where user_id = uid;
  return case when p_solo then 'ok_solo' else 'ok' end;
end $$;

-- 名前・夢・科目は、ほかの生徒の画面にそのまま出る。言葉のやりとりの代わりに使われないように、1日に使えるちがう言葉の数を決める:
-- 名前5つ・夢3つ・科目10こ。今日もう使った言葉にもどすのは数えない。空と決まった名前（灯し手）も数えない。
-- どの関数から保存しても効くように、表のトリガーで調べる。上限をこえた言葉は保存せず、前のものを残す
create or replace function public._label_ok(p_uid uuid, p_kind text, p_new text, p_max int) returns boolean
language plpgsql security definer set search_path = public as $$
declare a text := p_kind || ':' || left(md5(coalesce(p_new, '')), 16); b timestamptz := to_timestamp(floor(extract(epoch from now()) / 86400) * 86400);
begin
  if coalesce(p_new, '') in ('', '灯し手') then return true; end if;
  if exists (select 1 from rate_hits where user_id = p_uid and bucket = b and action = a) then return true; end if;
  if (select count(*) from rate_hits where user_id = p_uid and bucket = b and starts_with(action, p_kind || ':')) >= p_max then return false; end if;
  insert into rate_hits (user_id, action, bucket, n) values (p_uid, a, b, 1) on conflict do nothing;
  return true;
end $$;

create or replace function public._label_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'profiles' then
    if (tg_op = 'INSERT' or new.name is distinct from old.name) and not _label_ok(new.user_id, 'nm', new.name, 5) then
      new.name := case when tg_op = 'UPDATE' then old.name else '' end;
    end if;
    return new;
  end if;
  if (tg_op = 'INSERT' or new.name is distinct from old.name) and not _label_ok(new.user_id, 'nm', new.name, 5) then
    new.name := case when tg_op = 'UPDATE' then old.name else coalesce(nullif((select name from profiles where user_id = new.user_id), ''), '灯し手') end;
  end if;
  if (tg_op = 'INSERT' or new.subject is distinct from old.subject) and not _label_ok(new.user_id, 'sj', new.subject, 10) then
    new.subject := case when tg_op = 'UPDATE' then old.subject else '' end;
  end if;
  if (tg_op = 'INSERT' or new.dream is distinct from old.dream) and not _label_ok(new.user_id, 'dr', new.dream, 3) then
    new.dream := case when tg_op = 'UPDATE' then old.dream else '' end;
  end if;
  return new;
end $$;
drop trigger if exists label_guard on public.seat_claims;
create trigger label_guard before insert or update of name, subject, dream on public.seat_claims for each row execute function public._label_guard();
drop trigger if exists label_guard on public.profiles;
create trigger label_guard before insert or update of name on public.profiles for each row execute function public._label_guard();

-- 夢はNGワードを調べる。連続日数・合計時間・回数は「ありえる上限」まで（safety-10）:
-- このアプリは2026年11月に始まったので、2026-09-01 からの日数より長い連続日数、1日16時間・1日60回より多い合計はありえない
create or replace function public.set_profile(p_dream text, p_streak int, p_hours numeric, p_sessions int)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); d text := left(coalesce(p_dream, ''), 30); cur text;
  days int := greatest(1, current_date - date '2026-09-01' + 1); ns int;
begin
  select dream into cur from seat_claims where user_id = uid;
  if not found then return; end if;
  if d <> cur and _chat_ng(d) then d := cur; end if;
  ns := least(greatest(coalesce(p_sessions, 0), 0), days * 60);
  update seat_claims set dream = d,
    streak = least(greatest(coalesce(p_streak, 0), 0), days, ns),
    hours = least(greatest(coalesce(p_hours, 0), 0), days * 16, ns * 10),
    nsess = ns
  where user_id = uid;
end $$;

create or replace function public.my_profile(p_name text, p_color text, p_country text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); h text; tries int := 0; inv int; nm text := left(p_name, 12);
begin
  if uid is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from profiles where user_id = uid) then
    loop
      h := 'ff' || substr(md5(random()::text || clock_timestamp()::text), 1, 6);
      begin
        insert into profiles (user_id, handle) values (uid, h);
        exit;
      exception when unique_violation then
        tries := tries + 1; if tries > 20 then raise; end if;
      end;
    end loop;
  end if;
  update profiles set
    name = case when nm is null or nm = name then name when not _chat_ng(nm) then nm else name end,
    color = case when p_color ~ '^#[0-9a-fA-F]{6}$' then p_color else color end,
    country = case when p_country ~ '^([A-Z]{2})?$' then p_country else country end
  where user_id = uid;
  update seat_claims set country = (select country from profiles where user_id = uid) where user_id = uid;
  select count(*) into inv from profiles where invited_by = uid;
  return (select jsonb_build_object('handle', handle, 'invited', inv) from profiles where user_id = uid);
end $$;

-- @ID そのものが連絡先になっているもの（line_taro123 / 090_1234_5678）は付けられない。
-- 今のアプリが知っている返事だけを使うので、「もう使われています」と同じ 'taken' を返す
create or replace function public.set_handle(p_handle text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); h text := lower(trim(coalesce(p_handle, '')));
begin
  if uid is null then return 'not_signed_in'; end if;
  h := regexp_replace(h, '^@', '');
  if h !~ '^[a-z0-9_]{3,15}$' then return 'invalid'; end if;
  if exists (select 1 from profiles where handle = h and user_id <> uid) then return 'taken'; end if;
  if _chat_ng(h) or _chat_ng(replace(h, '_', ' ')) or _chat_ng(replace(h, '_', '')) then return 'taken'; end if;
  update profiles set handle = h where user_id = uid;
  return 'ok';
end $$;

-- すでに保存されている名前・夢・科目を一度だけそろえる（連絡先・個人のこと・悪口・性的な言葉に当たるものだけ空にする）。
-- 運営が足した言葉（chat_words）だけに当たるものは変えない。直した数を返す。
-- このファイルを何度実行しても、動くのは最初の1回だけ（schema_done に印を残す）。
create or replace function public._clean_saved_text() returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; k int;
begin
  update profiles set name = '' where name <> '' and coalesce(_chat_why(name), 'extra') <> 'extra';
  get diagnostics k = row_count; n := n + k;
  update seat_claims set name = '灯し手' where name <> '' and coalesce(_chat_why(name), 'extra') <> 'extra';
  get diagnostics k = row_count; n := n + k;
  update seat_claims set subject = '' where subject <> '' and coalesce(_chat_why(subject), 'extra') <> 'extra';
  get diagnostics k = row_count; n := n + k;
  update seat_claims set dream = '' where dream <> '' and coalesce(_chat_why(dream), 'extra') <> 'extra';
  get diagnostics k = row_count; n := n + k;
  return n;
end $$;

create table if not exists public.schema_done (
  key text primary key check (char_length(key) <= 40),
  at timestamptz not null default now()
);
alter table public.schema_done enable row level security;

do $$
begin
  if not exists (select 1 from public.schema_done where key = 'schema11_clean') then
    perform public._clean_saved_text();
    insert into public.schema_done (key) values ('schema11_clean');
  end if;
end $$;

-- ---------- 3. チャット: 座っている人だけが読める（safety-08）。知らない人どうしはスタンプだけ（safety-20） ----------
-- 運営が決める設定。アプリからは読めない・書けない（SQL Editor からだけ）。もう一度実行しても、運営が変えた値はそのまま残る。
create table if not exists public.app_settings (
  key text primary key check (char_length(key) <= 40),
  value text not null check (char_length(value) <= 200),
  constraint app_settings_room_text check (key <> 'room_text' or value in ('friends', 'all'))
);
alter table public.app_settings enable row level security;
insert into public.app_settings (key, value) values ('room_text', 'friends') on conflict (key) do nothing;

-- shown_to = その文字を届けた人（送ったときに席にいて、送る人の画面に名前が出ていた人）。文字を読めるのも通報できるのも、この人たち。
-- sent_name = 送ったときの名前（あとで名前を変えても、運営にはこの名前が見える）
alter table public.room_messages add column if not exists shown_to uuid[];
alter table public.room_messages add column if not exists sent_name text;
-- off = 設定で「部屋のチャットを使う」を切っている人。文字の「とどく人」に入れない
alter table public.chat_members add column if not exists off boolean not null default false;

-- 知っている人どうし: 友だち（承認ずみ）か、招待コードで入る同じグループの人。公開グループの人は「知らない人」。ブロックがあればいつも false
create or replace function public._chat_known(x uuid, y uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(x <> y and not _blocked(x, y) and (_friends(x, y) or exists (
    select 1 from group_members a join group_members b on b.group_id = a.group_id join groups g on g.id = a.group_id
    where a.user_id = x and b.user_id = y and not g.is_public)), false);
$$;

-- 設定が 'all'（文字も部屋のみんなに届く）かどうか
create or replace function public._chat_all() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from app_settings where key = 'room_text' and value = 'all');
$$;

-- viewer が author の発言を見てよい間がらか。スタンプは部屋のみんな、文字は本人と知っている人だけ
create or replace function public._chat_visible(viewer uuid, author uuid, kind text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(viewer = author or (not _blocked(viewer, author) and (kind = 'stamp' or _chat_all() or _chat_known(viewer, author))), false);
$$;

-- 1つの発言を viewer が読めるか: 間がらがよくて、文字なら届けた人（shown_to）に入っていること
create or replace function public._chat_sees(viewer uuid, author uuid, kind text, shown uuid[]) returns boolean
language sql stable security definer set search_path = public as $$
  select _chat_visible(viewer, author, kind) and (kind = 'stamp' or viewer = author or viewer = any(coalesce(shown, '{}')) or _chat_all());
$$;

-- p_uid がいま p_room で文字を送ったら読める人（席にいて、13歳以上の確認がすみ、停止中でなく、チャットを切っていない人）
create or replace function public._chat_readers(p_uid uuid, p_room text) returns uuid[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct s.user_id), '{}') from seat_claims s
  where s.room_id = p_room and s.user_id <> p_uid and s.updated_at > now() - interval '90 seconds'
    and _chat_ok(s.user_id) and not exists (select 1 from chat_members c where c.user_id = s.user_id and c.off)
    and _chat_visible(s.user_id, p_uid, 'text');
$$;

-- 「とどく人」1人分のしるし。画面はこれを受け取り、送るときにそのまま返す（だれのことかは、ほかの人にはわからない）
create or replace function public._chat_key(p_uid uuid, p_reader uuid) returns text
language sql immutable set search_path = public as $$
  select left(md5(p_uid::text || '>' || p_reader::text), 16);
$$;

-- 文字を送れるか・だれに届くか: {"text": 送れるか, "names": 届く人の名前（5人まで）, "n": 届く人の数, "to": 届く人のしるし}。
-- 知っている人が部屋にいるのに、まだ文字を読めないときは "wait": true も付く（理由は返さない）。
-- 設定が 'all' のときは "all": true も付く（部屋のみんなに届く）。その部屋に座っている人だけが聞ける
create or replace function public.chat_scope(p_room text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); r uuid[] := '{}'; a boolean := false; w boolean := false; ok boolean;
begin
  ok := uid is not null and _chat_ok(uid)
    and exists (select 1 from seat_claims where user_id = uid and room_id = p_room and updated_at > now() - interval '90 seconds');
  if ok then
    r := _chat_readers(uid, p_room);
    a := _chat_all();
    w := exists (select 1 from seat_claims s where s.room_id = p_room and s.updated_at > now() - interval '90 seconds'
      and s.user_id <> all (r) and _chat_known(uid, s.user_id));
  end if;
  return jsonb_build_object('text', ok and (a or cardinality(r) > 0), 'n', cardinality(r),
      'to', coalesce((select jsonb_agg(_chat_key(uid, x)) from unnest(r) x), '[]'), 'names', coalesce((
      select jsonb_agg(x.nm order by x.fr desc, x.nm) from (
        select coalesce(nullif(p.name, ''), '@' || p.handle) as nm, _friends(uid, p.user_id) as fr
        from profiles p where p.user_id = any(r) order by fr desc, nm limit 5) x), '[]'))
    || case when a then '{"all": true}'::jsonb else '{}'::jsonb end || case when w then '{"wait": true}'::jsonb else '{}'::jsonb end;
end $$;

-- 設定の「部屋のチャットを使う」をサーバーに伝える（はい・いいえだけ）
create or replace function public.set_chat_on(p_on boolean) returns text
language plpgsql security definer set search_path = public as $$
begin
  update chat_members set off = not p_on where user_id = auth.uid() and p_on is not null;
  return case when found then 'ok' else 'none' end;
end $$;

-- 送る。p_to = 画面に出ていた「とどく人」のしるし。文字は、いま読める人のうち、しるしのある人にだけ届く（null = いま読める人みんな）。
-- 番号は送った時刻（100万分の1秒）から作る。続き番号ではないので、ほかの人がどれだけ話しているかは番号からわからない
create or replace function public._chat_send(p_uid uuid, p_room text, p_kind text, p_body text, p_to text[]) returns text
language plpgsql security definer set search_path = public as $$
declare b text := btrim(coalesce(p_body, '')); c chat_members; r uuid[]; mid bigint := floor(extract(epoch from clock_timestamp()) * 1000000)::bigint;
begin
  if p_uid is null then return 'invalid'; end if;
  if p_kind is null or p_kind not in ('text', 'stamp') or char_length(b) not between 1 and 60 then return 'invalid'; end if;
  if p_kind = 'stamp' and b !~ '^s([1-9]|1[0-2])$' then return 'invalid'; end if;
  select * into c from chat_members where user_id = p_uid;
  if c.user_id is null or not c.ok then return 'age'; end if;
  if c.banned_until > now() then return 'banned'; end if;
  if not exists (select 1 from seat_claims where user_id = p_uid and room_id = p_room and updated_at > now() - interval '90 seconds') then return 'not_seated'; end if;
  if exists (select 1 from room_messages where user_id = p_uid and created_at > now() - interval '3 seconds') then return 'too_fast'; end if;
  if (select count(*) from room_messages where user_id = p_uid and created_at > now() - interval '10 minutes') >= 20 then return 'limit'; end if;
  if p_kind = 'text' then
    if _chat_ng(b) then return 'ng'; end if;
    r := _chat_readers(p_uid, p_room);
    if p_to is not null and not _chat_all() then
      select coalesce(array_agg(x), '{}') into r from unnest(r) x where _chat_key(p_uid, x) = any (p_to);
    end if;
    if cardinality(r) = 0 and not _chat_all() then return 'no_friend'; end if;
  end if;
  loop
    insert into room_messages (id, room_id, user_id, kind, body, shown_to, sent_name) overriding system value
      values (mid, p_room, p_uid, p_kind, b, r, (select name from profiles where user_id = p_uid)) on conflict (id) do nothing;
    exit when found;
    mid := mid + 1;
  end loop;
  if random() < .02 then delete from room_messages where created_at < now() - interval '30 days'; end if;   -- 30日で消す
  return 'ok';
end $$;

-- 文字を送る（今のアプリ）: 'ok' / 'invalid' / 'age' / 'banned' / 'not_seated' / 'too_fast' / 'limit' / 'ng'
-- / 'no_friend'（画面に出ていた人のうち、いま文字を読める人がこの部屋にいない）
create or replace function public.send_room_text(p_room text, p_body text, p_to text[]) returns text
language sql security definer set search_path = public as $$
  select _chat_send(auth.uid(), p_room, 'text', p_body, coalesce(p_to, '{}'));
$$;

-- スタンプを送る。前のアプリは文字もここから送る: 届くのは、いま読める友だちと同じグループの人だけ。
-- 前のアプリは 'no_friend' を知らないので、かわりに 'error'（送れませんでした）を返す
create or replace function public.send_room_message(p_room text, p_kind text, p_body text) returns text
language sql security definer set search_path = public as $$
  select case r when 'no_friend' then 'error' else r end from _chat_send(auth.uid(), p_room, p_kind, p_body, null) r;
$$;

-- p_uid が読める発言。チャットの発言を返す関数は、かならずこれを使う（席にいるかどうかは、呼ぶ側でたしかめる）。
-- 知らない人の名前は返さない（空）: 自由に決められる名前が、スタンプのとなりで言葉の代わりにならないように
create or replace function public._chat_rows(p_uid uuid, p_room text, p_after bigint)
returns table (id bigint, user_id uuid, name text, handle text, kind text, body text, mine boolean, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.id, m.user_id, case when m.user_id = p_uid or _chat_all() or _chat_known(p_uid, m.user_id)
      then coalesce(nullif(m.sent_name, ''), nullif(p.name, ''), '@' || p.handle, '') else '' end,
    coalesce(p.handle, ''), m.kind, m.body, m.user_id = p_uid, m.created_at
  from room_messages m left join profiles p on p.user_id = m.user_id
  where _chat_ok(p_uid) and m.room_id = p_room and m.id > coalesce(p_after, 0) and not m.hidden
    and m.created_at > now() - interval '3 hours' and _chat_sees(p_uid, m.user_id, m.kind, m.shown_to)
  order by m.id desc limit 50;
$$;

create or replace function public.room_messages_since(p_room text, p_after bigint)
returns table (id bigint, user_id uuid, name text, handle text, kind text, body text, mine boolean, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.* from _chat_rows(auth.uid(), p_room, p_after) r
  where exists (select 1 from seat_claims s where s.user_id = auth.uid() and s.room_id = p_room and s.updated_at > now() - interval '90 seconds')
  order by r.id desc;
$$;

-- ---------- 4. 通報の数え方（safety-07） ----------
-- 席を立った人が「どの部屋にいつまでいたか」を3時間だけ残す（通報を数えるかどうかの判断にだけ使う）。3時間たったら消す。
create table if not exists public.seat_visits (
  user_id uuid not null,
  room_id text not null,
  left_at timestamptz not null default now(),
  primary key (user_id, room_id)
);
alter table public.seat_visits enable row level security;

create or replace function public._seat_left() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into seat_visits (user_id, room_id, left_at) values (old.user_id, old.room_id, old.updated_at)
    on conflict (user_id, room_id) do update set left_at = greatest(seat_visits.left_at, excluded.left_at);
  if random() < .05 then delete from seat_visits where left_at < now() - interval '3 hours'; end if;
  return old;
end $$;
drop trigger if exists seat_left on public.seat_claims;
create trigger seat_left after delete on public.seat_claims for each row execute function public._seat_left();

-- その部屋にいま座っている、または3時間以内に座っていた
create or replace function public._was_in_room(p_uid uuid, p_room text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from seat_claims where user_id = p_uid and room_id = p_room and updated_at > now() - interval '3 hours')
      or exists (select 1 from seat_visits where user_id = p_uid and room_id = p_room and left_at > now() - interval '3 hours');
$$;

-- counted = false の通報は運営には見えるが、自動で消す3件には数えない
alter table public.message_reports add column if not exists counted boolean not null default true;
alter table public.group_reports add column if not exists counted boolean not null default true;

-- 通報: 'ok' / 'already' / 'no'（自分の発言・見えない発言・13歳未満・1日100件をこえた）
-- 見えない発言（知らない人の文字など）は、ない番号と同じ 'no'。とどいた文字は、あとで友だちでなくなっても、ブロックされても通報できる
-- 通報はすべて運営に残る。自動で消す3件に数えるのは、次の3つがそろった通報だけ:
--   ・その部屋にいま座っているか、3時間以内に座っていた
--   ・年れいの質問に答えてから24時間以上たっている（作ったばかりの捨てアカウントを3つ座らせても消せない）
--   ・その人のその日の通報が10件まで（11件めからは残すだけ）
create or replace function public.report_message(p_id bigint, p_reason text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); m record; n int; today int; cnt boolean;
begin
  if uid is null or not _chat_ok(uid) then return 'no'; end if;
  select room_id, user_id, kind, shown_to into m from room_messages where id = p_id;
  if not found or m.user_id = uid then return 'no'; end if;
  if not (_chat_sees(uid, m.user_id, m.kind, m.shown_to) or uid = any(coalesce(m.shown_to, '{}'))) then return 'no'; end if;
  if exists (select 1 from message_reports where message_id = p_id and reporter = uid) then return 'already'; end if;
  select count(*) into today from message_reports where reporter = uid and created_at > now() - interval '1 day';
  if today >= 100 then return 'no'; end if;
  cnt := today < 10 and _was_in_room(uid, m.room_id)
    and exists (select 1 from chat_members where user_id = uid and created_at < now() - interval '24 hours');
  insert into message_reports (message_id, reporter, reason, counted)
    values (p_id, uid, left(coalesce(p_reason, ''), 20), cnt) on conflict do nothing;
  if not found then return 'already'; end if;
  select count(*) into n from message_reports where message_id = p_id and counted;
  if n >= 3 then update room_messages set hidden = true where id = p_id and not reviewed; end if;
  delete from seat_visits where left_at < now() - interval '3 hours';
  return 'ok';
end $$;

-- 公開グループの通報も同じ考え方: 数えるのは、@IDを作って24時間以上たった人の、その日10件までの通報だけ。通報は1日100件まで残る
create or replace function public.report_group(p_id bigint)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); today int;
begin
  if uid is null or not _chat_ok(uid) or not exists (select 1 from groups where id = p_id and is_public and owner <> uid) then return 'no'; end if;
  if exists (select 1 from group_reports where group_id = p_id and reporter = uid) then return 'already'; end if;
  select count(*) into today from group_reports where reporter = uid and created_at > now() - interval '1 day';
  if today >= 100 then return 'no'; end if;
  insert into group_reports (group_id, reporter, counted)
    values (p_id, uid, today < 10 and exists (select 1 from profiles where user_id = uid and created_at < now() - interval '24 hours')) on conflict do nothing;
  if not found then return 'already'; end if;
  if (select count(*) from group_reports where group_id = p_id and counted) >= 3 then update groups set hidden = true where id = p_id; end if;
  return 'ok';
end $$;

-- ---------- 5. 勉強の記録の水増しを止める（safety-10） ----------
-- 今のアプリは記録をまとめて送り、1行でもエラーになると全部が送れなくなる。だからエラーにはせず、
-- おかしな行は直すか、そっと捨てる（正しい記録はそのまま入る）。
create index if not exists sessions_user_start on public.sessions (user_id, started_at);

create or replace function public._session_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare span numeric; d0 timestamptz; c int; mins int;
begin
  if new.started_at is null or new.ended_at is null or new.minutes is null or new.user_id is null then return null; end if;
  if new.id is null or char_length(new.id) not between 1 and 40 then return null; end if;
  if new.ended_at < new.started_at then return null; end if;
  -- もう入っている記録（アプリの送り直し）は、ここで終わり。下の回数にも数えない
  if exists (select 1 from sessions where user_id = new.user_id and id = new.id) then return null; end if;
  -- 未来の記録（端末の時計がずれている）は、長さを保ったまま「いま終わった」ことにする
  if new.ended_at > now() + interval '10 minutes' then
    new.started_at := now() - (new.ended_at - new.started_at); new.ended_at := now();
  end if;
  -- 分数は、始まりから終わりまでの時間（+1分）より長くできない。1回は600分まで
  span := extract(epoch from (new.ended_at - new.started_at)) / 60.0;
  new.minutes := least(new.minutes, 600, floor(span)::int + 1);
  if new.minutes < 1 then return null; end if;
  -- 文字の長さ・回数をおさえる
  new.subject := left(coalesce(new.subject, ''), 16);
  new.memo := left(coalesce(new.memo, ''), 40);
  new.category := left(coalesce(nullif(new.category, ''), 'other'), 24);
  new.mode := left(new.mode, 16);
  new.pauses := least(greatest(coalesce(new.pauses, 0), 0), 10000);
  new.paused_minutes := least(greatest(coalesce(new.paused_minutes, 0), 0), 100000);
  new.leaves := least(greatest(coalesce(new.leaves, 0), 0), 10000);
  if new.seat is not null and new.seat not between -1 and 1000 then new.seat := null; end if;
  new.exam := coalesce(new.exam, false);
  new.created_at := now();
  -- 同じ日（日本時間）に 60回・16時間まで
  d0 := date_trunc('day', new.started_at at time zone 'Asia/Tokyo') at time zone 'Asia/Tokyo';
  select count(*), coalesce(sum(minutes), 0) into c, mins from sessions
    where user_id = new.user_id and started_at >= d0 and started_at < d0 + interval '1 day' and id <> new.id;
  if c >= 60 then return null; end if;
  new.minutes := least(new.minutes, 960 - mins);
  if new.minutes < 1 then return null; end if;
  -- 1日に送れるのは2000行まで。アプリは送信が成功すると手元の「まだ送っていない記録」を消すので、
  -- 正しい使い方では届かない数にしてある（1日60回まで × 1か月オフラインでも1800行）
  if not _rate(new.user_id, 'sessions', 2000, 86400) then return null; end if;
  return new;
end $$;
drop trigger if exists session_guard on public.sessions;
create trigger session_guard before insert on public.sessions for each row execute function public._session_guard();

-- 友だちランキング（今月の分数）に数えるのは、終わってから3日以内に送られた記録だけ。
-- 過去の日付の記録をまとめて作って1位になるのを防ぐ（記録そのものは残り、自分の画面ではそのまま見える）。
-- schema8.sql の friends_month と同じ形（名前・引数・返す列は同じ）
create or replace function public.friends_month()
returns table (name text, handle text, minutes int, me boolean)
language sql stable security definer set search_path = public as $$
  with f as (
    select auth.uid() as u
    union select case when a = auth.uid() then b else a end from friendships where status = 'accepted' and (a = auth.uid() or b = auth.uid())
  )
  select coalesce(p.name, ''), coalesce(p.handle, ''), coalesce(sum(s.minutes), 0)::int, f.u = auth.uid()
  from f left join profiles p on p.user_id = f.u
  left join sessions s on s.user_id = f.u and s.started_at >= date_trunc('month', now()) and s.created_at <= s.ended_at + interval '3 days'
  where auth.uid() is not null and not _blocked(f.u, auth.uid())
  group by f.u, p.name, p.handle order by 3 desc, 2 limit 50;
$$;

-- ---------- 6. 回数の上限（safety-11） ----------
-- 断られた申請を3日だけ覚えておく（だれが・だれに・いつ）。断られた人がすぐ送り直して、相手の「返事待ち」をまた埋めるのを防ぐ。
-- 3日たったら消す。表は関数からしか読めない・書けない。
create table if not exists public.friend_declines (
  sender uuid not null references auth.users(id) on delete cascade,
  target uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (sender, target)
);
alter table public.friend_declines enable row level security;

-- 返事待ちの申請を「受け取った側」が消したとき（断る・ブロック）だけ覚える。送った本人の取り消しは覚えない
create or replace function public._friend_declined() returns trigger
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if old.status = 'pending' and uid is not null and uid in (old.a, old.b) and uid <> old.requested_by then
    insert into friend_declines (sender, target, at) values (old.requested_by, uid, now())
      on conflict (sender, target) do update set at = excluded.at;
    delete from friend_declines where at < now() - interval '3 days';
  end if;
  return old;
end $$;
drop trigger if exists friend_declined on public.friendships;
create trigger friend_declined after delete on public.friendships for each row execute function public._friend_declined();

-- 友だち申請: 新しい申請は1日20件まで、呼び出しは1時間60回まで。1人が受け取れる「返事待ち」は30件まで。こえたら 'limit'。
-- 3日以内に断られた相手への申請は、これまでどおり 'sent' と答えるが保存しない（断った側から申請すれば、いつでも友だちになれる）
create or replace function public.request_friend(p_handle text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid; x uuid; y uuid; f record;
begin
  if uid is null then return 'not_signed_in'; end if;
  if not _rate(uid, 'friend_call', 60, 3600) then return 'limit'; end if;
  select user_id into o from profiles where handle = regexp_replace(lower(trim(coalesce(p_handle, ''))), '^@', '');
  if o is null or _blocked(o, uid) then return 'not_found'; end if;
  if o = uid then return 'self'; end if;
  if (select count(*) from friendships where (a = uid or b = uid)) >= 200 then return 'limit'; end if;
  x := least(uid, o); y := greatest(uid, o);
  select * into f from friendships where a = x and b = y;
  if found then
    if f.status = 'accepted' then return 'already'; end if;
    if f.requested_by = uid then return 'already'; end if;
    update friendships set status = 'accepted' where a = x and b = y;
    return 'accepted';
  end if;
  if exists (select 1 from friend_declines where sender = uid and target = o and at > now() - interval '3 days') then return 'sent'; end if;
  if (select count(*) from friendships where status = 'pending' and requested_by <> o and (a = o or b = o)) >= 30 then return 'limit'; end if;
  if not _rate(uid, 'friend_req', 20, 86400) then return 'limit'; end if;
  insert into friendships (a, b, status, requested_by) values (x, y, 'pending', uid);
  return 'sent';
end $$;

-- @ID検索は1時間30回まで（こえたら「見つからない」と同じ null）
create or replace function public.find_user(p_handle text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not _rate(auth.uid(), 'find_user', 30, 3600) then return null; end if;
  return (select jsonb_build_object('handle', p.handle, 'name', p.name, 'color', p.color, 'country', p.country)
    from profiles p
    where p.handle = regexp_replace(lower(trim(coalesce(p_handle, ''))), '^@', '')
      and p.user_id <> auth.uid() and not _blocked(p.user_id, auth.uid()));
end $$;

-- 座っている人の @ID を見るのは1時間120人まで
create or replace function public.handle_of(p_user uuid)
returns text language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not _rate(auth.uid(), 'handle_of', 120, 3600) then return null; end if;
  return (select p.handle from profiles p
    where p.user_id = p_user and p.user_id <> auth.uid() and not _blocked(p.user_id, auth.uid())
      and exists (select 1 from seat_claims c where c.user_id = p_user));
end $$;

-- グループのコード: まちがったコードは1時間10回まで。こえたら1時間はどのコードも 'not_found'
create or replace function public.join_group(p_id bigint, p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); g groups; c text := upper(btrim(coalesce(p_code, '')));
begin
  if uid is null then return 'no'; end if;
  if c <> '' then
    if not _rate_left(uid, 'group_code', 10, 3600) then return 'not_found'; end if;
    select * into g from groups where code = c;
    if g.id is null then perform _rate(uid, 'group_code', 10, 3600); end if;
  else select * into g from groups where id = p_id and is_public and not hidden; end if;
  if g.id is null then return 'not_found'; end if;
  if c = '' and not _chat_ok(uid) then return 'age'; end if;
  if _gmember(g.id, uid) then return 'already'; end if;
  if exists (select 1 from group_members m where m.group_id = g.id and _blocked(m.user_id, uid)) then return 'no'; end if;
  if (select count(*) from group_members where group_id = g.id) >= 30 then return 'full'; end if;
  if (select count(*) from group_members where user_id = uid) >= 10 then return 'limit'; end if;
  insert into group_members (group_id, user_id) values (g.id, uid);
  return 'ok';
end $$;

-- 利用データ（events）: 1日1000行まで。名前が決まりに合わない行・多すぎる行はそっと捨てる（growth-02: 1行のせいで全部が送れなくなるのを防ぐ）
create or replace function public._event_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.name is null or new.name !~ '^[a-z0-9_]{1,24}$' then return null; end if;
  new.tester := left(coalesce(new.tester, ''), 16);
  if new.props is null or pg_column_size(new.props) >= 700 then new.props := '{}'::jsonb; end if;
  new.created_at := least(coalesce(new.created_at, now()), now());
  if not _rate(coalesce(auth.uid(), new.user_id), 'events', 1000, 86400) then return null; end if;
  return new;
end $$;

-- 感想（feedback）: 1日10件まで。長すぎる文字は切る
create or replace function public._feedback_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.tester := left(coalesce(new.tester, ''), 16);
  new.name := left(coalesce(new.name, ''), 12);
  new.body := left(coalesce(new.body, ''), 1000);
  new.trigger := left(coalesce(new.trigger, ''), 16);
  if new.rating is not null and new.rating not between 1 and 5 then new.rating := null; end if;
  if new.recommend is not null and new.recommend not between 0 and 10 then new.recommend := null; end if;
  new.created_at := now();
  if not _rate(coalesce(auth.uid(), new.user_id), 'feedback', 10, 86400) then return null; end if;
  return new;
end $$;

-- events の名前は「決まった9つ」ではなく「英小文字・数字・_ の1〜24文字」にする（アプリが送る strict_end も入る）。
-- 古い決まり（名前の一覧）は、実際の制約の名前を調べてから外す
do $$
declare r record;
begin
  if to_regclass('public.events') is not null then
    for r in select conname from pg_constraint
      where conrelid = 'public.events'::regclass and contype = 'c' and conname <> 'events_name_pattern'
        and pg_get_constraintdef(oid) like '%feedback_open%' loop
      execute format('alter table public.events drop constraint %I', r.conname);
    end loop;
    if not exists (select 1 from pg_constraint where conrelid = 'public.events'::regclass and conname = 'events_name_pattern') then
      alter table public.events add constraint events_name_pattern check (name ~ '^[a-z0-9_]{1,24}$');
    end if;
    drop trigger if exists event_guard on public.events;
    create trigger event_guard before insert on public.events for each row execute function public._event_guard();
  end if;
  if to_regclass('public.feedback') is not null then
    drop trigger if exists feedback_guard on public.feedback;
    create trigger feedback_guard before insert on public.feedback for each row execute function public._feedback_guard();
  end if;
end $$;

-- ---------- 7. 運営の合言葉（safety-04） ----------
-- 運営の関数は、公開されている鍵でだれでも呼べる。サーバーには、送ってきたのが運営か他人かが分からない。
-- だから「全員で1日○回まで」のような上限を作ると、他人がその回数を使い切って運営を締め出せてしまう。そこで、合言葉の長さで分ける:
--   ・15文字以上の合言葉: 待たせず、毎回確かめる。回数の上限はない。長いので、当てずっぽうでは当たらない
--   ・15文字より短い合言葉（前に決めたもの）: 数を試せば当たってしまうので、確かめる回数をしぼる。15分のあいだのまちがいが5回をこえたら、
--     いちばん新しいまちがいから3秒たつまでは確かめない（1日に多くて約28,800回）。このあいだは、他人のせいで運営も入れないことがある。
--     運営画面に「短い」と出るので、_set_admin_pass で15文字以上に決め直す
--   ・正しい合言葉で入ると、12時間だけ使える「入場券」（でたらめな長い文字）を渡す。運営画面はそのあと入場券で呼ぶので、
--     合言葉を何度も送らない。入場券を確かめるのに待ち時間はない
-- 残すのは「短い合言葉をまちがえた時刻」だけ（だれが、は残さない）。1日たったら消す。
create table if not exists public.admin_attempts (
  id bigint generated always as identity primary key,
  at timestamptz not null default now()
);
alter table public.admin_attempts enable row level security;

create index if not exists admin_attempts_at on public.admin_attempts (at);

-- 入場券は、そのままではなく、元にもどせない形（ハッシュ）で残す。12時間で切れる。合言葉を変えると、前の合言葉で出した入場券は使えなくなる
-- （pass_hash が今の合言葉のものと同じ入場券だけ通す）。全部を今すぐ切るには: delete from public.admin_sessions;
create table if not exists public.admin_sessions (
  token_hash text primary key,
  pass_hash text not null,
  expires_at timestamptz not null
);
alter table public.admin_sessions enable row level security;

-- SQL Editor からも使える（合言葉で入れないときの入り方。このファイルのはじめに書いた）。アプリからは呼べない
-- 新しい入場券を作って返す（'tok:' + 64文字）。切れたものは消す。同時に生きているのは20枚まで
create or replace function public._admin_session() returns text
language plpgsql security definer set search_path = public as $$
declare t text := 'tok:' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  delete from admin_sessions where expires_at < now();
  delete from admin_sessions where token_hash in (select token_hash from admin_sessions order by expires_at desc offset 19);
  insert into admin_sessions (token_hash, pass_hash, expires_at)
    select encode(sha256(convert_to(t, 'UTF8')), 'hex'), c.pass_hash, now() + interval '12 hours' from admin_config c where c.id = 1;
  return t;
end $$;

-- いまは確かめない時間かどうか（短い合言葉のときだけ使う）
create or replace function public._admin_wait() returns boolean
language sql security definer set search_path = public as $$
  select count(*) >= 5 and max(at) > clock_timestamp() - interval '3 seconds'
  from admin_attempts where at > clock_timestamp() - interval '15 minutes';
$$;

-- 見本の合言葉（説明の文の中に書いてあるもの）。公開されているので、たとえ保存されていても通さない
create or replace function public._admin_sample(p_pass text) returns boolean
language sql immutable set search_path = public as $$
  select regexp_replace(coalesce(p_pass, ''), '[\s「」『』''"]', '', 'g') in ('ここに合言葉', 'ここを新しい合言葉にする');
$$;

-- 15文字以上かどうか（前後の空白は数えない）
create or replace function public._admin_long(p_pass text) returns boolean
language sql immutable set search_path = public as $$
  select char_length(btrim(coalesce(p_pass, ''))) >= 15;
$$;

-- 運営の合言葉を決める（SQL Editor からだけ。アプリからは呼べない）。見本のまま・短い・当てやすいときはエラーにして、何も変えない
create or replace function public._set_admin_pass(p_pass text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare p text := btrim(coalesce(p_pass, ''));
begin
  if _admin_sample(p) then raise exception '合言葉は変わっていません: ''…'' の中を、自分で決めた合言葉に書き換えてから実行してください'; end if;
  -- 「Focusfamily」「合言葉」のような、だれでも思いつく言葉は文字数に入れない
  if not _admin_long(p) or char_length(regexp_replace(lower(normalize(p, NFKC)), 'focusfamily|フォーカスファミリー|合言葉|password|パスワード|[\s0-9]', '', 'g')) < 8
     or (select count(distinct c) from regexp_split_to_table(p, '') c) < 6 then
    raise exception '合言葉は変わっていません: 15文字以上にしてください（関係のない言葉を3つか4つ並べるとよい。数字ばかり、「Focusfamily」だけ、同じ文字のくり返しは使えません）';
  end if;
  insert into admin_config (id, pass_hash) values (1, crypt(p, gen_salt('bf'))) on conflict (id) do update set pass_hash = excluded.pass_hash;
  delete from admin_sessions;
  delete from admin_attempts;
  return '合言葉を変えました';
end $$;

-- 'ok' 正しい合言葉 / 'tok' 生きている入場券 / 'bad' ちがった / 'wait' いまは確かめなかった（短い合言葉だけ。少し待てばまた確かめる）
create or replace function public._admin_check(p_pass text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare h text; p text := coalesce(p_pass, ''); k text := regexp_replace(left(coalesce(p_pass, ''), 200), '\s', '', 'g');
begin
  if k = '' or char_length(p) > 200 or _admin_sample(p) then return 'bad'; end if;
  -- 入場券は当てずっぽうでは当たらない長さなので、待たせずにすぐ確かめる（貼ったときの空白や改行は取る）
  if k ~ '^tok:[0-9a-f]{64}$' then
    if exists (select 1 from admin_sessions s join admin_config c on c.id = 1 and c.pass_hash = s.pass_hash
      where s.token_hash = encode(sha256(convert_to(k, 'UTF8')), 'hex') and s.expires_at > now()) then return 'tok'; end if;
    return 'bad';
  end if;
  select pass_hash into h from admin_config where id = 1;
  -- 15文字以上: 毎回確かめる。まちがいを数えない（数えると、他人のまちがいで運営が待たされる）
  if _admin_long(p) then return case when h is not null and crypt(p, h) = h then 'ok' else 'bad' end; end if;
  -- 15文字より短い: 確かめる回数をしぼる
  if _admin_wait() then return 'wait'; end if;
  -- 同時にたくさん送っても、確かめるのは1つずつ（順番を待ってから、もう一度「待つ時間か」を見る）
  perform pg_advisory_xact_lock(7411, 11);
  if _admin_wait() then return 'wait'; end if;
  if h is not null and crypt(p, h) = h then return 'ok'; end if;
  insert into admin_attempts (at) values (clock_timestamp());
  delete from admin_attempts where at < now() - interval '1 day';
  return 'bad';
end $$;

-- これまでと同じ名前・同じ使い方（schema9.sql の admin_reports / admin_moderate がこれを呼ぶ）
create or replace function public._admin_ok(p_pass text) returns boolean
language sql security definer set search_path = public, extensions as $$
  select _admin_check(p_pass) in ('ok', 'tok');
$$;
drop function if exists public._admin_locked();

-- schema9.sql の admin_reports と同じ使い方。100件に入れる順番だけ変えた: まだ見ていないもの → 数えた通報が多いもの → 新しいもの。
-- （新しい順だけだと、1人が新しい発言を100件通報するだけで、本当に困っている人の通報が一覧から消えてしまう）
-- 返す中身に "counted"（自動で消す3件に数えた通報の数）と "name_now"（いまの名前）が増える。"name" は送ったときの名前
create or replace function public.admin_reports(p_pass text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not _admin_ok(p_pass) then return jsonb_build_object('error', 'bad_pass'); end if;
  return jsonb_build_object('reports', coalesce((select jsonb_agg(x order by x.reviewed, x.counted desc, x.n desc, x.id desc) from (
    select m.id, m.body, m.kind, m.hidden, m.reviewed, m.room_id, m.created_at, count(r.*)::int as n, (count(r.*) filter (where r.counted))::int as counted,
      coalesce(nullif(m.sent_name, ''), p.name, '') as name, coalesce(p.name, '') as name_now, coalesce(p.handle, '') as handle, (c.banned_until > now()) is true as banned
    from message_reports r join room_messages m on m.id = r.message_id left join profiles p on p.user_id = m.user_id left join chat_members c on c.user_id = m.user_id
    group by m.id, p.name, p.handle, c.banned_until order by m.reviewed, counted desc, n desc, m.id desc limit 100) x), '[]'));
end $$;

-- schema2.sql の admin_stats と同じ中身。合言葉の確かめ方だけ _admin_ok にそろえた
-- （いまは確かめなかったときは {"error":"bad_pass","retry":true}。運営画面は少し待って自動でもう一度送る。
--   合言葉で入れたときは、返す中身に "session"（入場券）が1つ増える。合言葉が15文字より短いときは "short": true も増える。
--   今の運営画面は知らない項目を読まないので、そのまま動く）
create or replace function public.admin_stats(p_pass text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare out jsonb; r text := _admin_check(p_pass);
begin
  if r not in ('ok', 'tok') then
    return jsonb_build_object('error', 'bad_pass') || case when r = 'wait' then jsonb_build_object('retry', true) else '{}'::jsonb end;
  end if;
  with ev as (
    select user_id, max(tester) filter (where tester <> '') as tester,
           (created_at at time zone 'Asia/Tokyo')::date as d
    from events group by user_id, (created_at at time zone 'Asia/Tokyo')::date
  ), u as (
    select user_id, max(tester) as tester, min(d) as first_day, max(d) as last_day, count(*) as active_days, array_agg(d order by d) as days
    from ev group by user_id
  ), first14 as (
    select u.user_id, count(*) filter (where ev.d between u.first_day and u.first_day + 13) as d14
    from u join ev using (user_id) group by u.user_id
  ), mins as (
    select user_id, sum(minutes) as minutes, count(*) as n,
           sum(minutes) filter (where (started_at at time zone 'Asia/Tokyo')::date = (now() at time zone 'Asia/Tokyo')::date) as today
    from sessions group by user_id
  ), names as (
    select distinct on (user_id) user_id, name from seat_claims order by user_id, updated_at desc
  ), users as (
    select u.user_id, coalesce(u.tester, '') as tester, coalesce(nm.name, '') as name, u.first_day, u.last_day, u.active_days, u.days,
           f.d14, least(14, (now() at time zone 'Asia/Tokyo')::date - u.first_day + 1) as days_since,
           coalesce(m.minutes, 0) as minutes, coalesce(m.n, 0) as sessions, coalesce(m.today, 0) as today
    from u join first14 f using (user_id) left join mins m using (user_id) left join names nm using (user_id)
  ), daily as (
    select d, count(distinct user_id) as users from ev
    where d > (now() at time zone 'Asia/Tokyo')::date - 14 group by d
  ), dmin as (
    select (started_at at time zone 'Asia/Tokyo')::date as d, sum(minutes) as minutes from sessions
    where started_at > now() - interval '15 days' group by 1
  )
  select jsonb_build_object(
    'generated_at', now(),
    'testers', (select count(*) from users where tester <> ''),
    'users', (select count(*) from users),
    'active_today', (select count(*) from users where last_day = (now() at time zone 'Asia/Tokyo')::date),
    'streak14', (select count(*) from users where d14 >= 14),
    'on_track', (select count(*) from users where d14 = days_since and days_since < 14),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('d', d.d, 'users', d.users, 'minutes', coalesce(x.minutes, 0)) order by d.d) from daily d left join dmin x using (d)), '[]'),
    'people', coalesce((select jsonb_agg(to_jsonb(users) - 'user_id' || jsonb_build_object('id', right(user_id::text, 6)) order by tester, first_day) from users), '[]'),
    'feedback', coalesce((select jsonb_agg(jsonb_build_object('at', created_at, 'tester', tester, 'name', name, 'rating', rating, 'recommend', recommend, 'body', body, 'trigger', trigger) order by created_at desc) from (select * from feedback order by created_at desc limit 100) fb), '[]')
  ) into out;
  if r = 'ok' then out := out || jsonb_build_object('session', _admin_session()) || case when _admin_long(p_pass) then '{}'::jsonb else jsonb_build_object('short', true) end; end if;
  return out;
end $$;

-- ---------- 権限 ----------
-- 新しい表は関数（security definer）からだけ使う。アプリからは直接さわれない
revoke all on table public.rate_hits, public.chat_words, public.seat_visits, public.admin_attempts, public.admin_sessions, public.friend_declines, public.schema_done, public.app_settings from public, anon, authenticated;
revoke all on function public._rate(uuid, text, int, int), public._rate_left(uuid, text, int, int), public._chat_norm(text), public._chat_word_guard(), public._chat_why(text), public._chat_ng(text),
  public._safe_name(text, uuid), public._clean_saved_text(), public._seat_left(), public._was_in_room(uuid, text), public._friend_declined(),
  public._chat_known(uuid, uuid), public._chat_visible(uuid, uuid, text), public._chat_readers(uuid, text), public._chat_all(), public._chat_sees(uuid, uuid, text, uuid[]),
  public._chat_key(uuid, uuid), public._chat_send(uuid, text, text, text, text[]), public._chat_rows(uuid, text, bigint), public._label_ok(uuid, text, text, int), public._label_guard(),
  public._session_guard(), public._event_guard(), public._feedback_guard(), public._admin_wait(), public._admin_session(), public._admin_sample(text), public._admin_long(text), public._set_admin_pass(text), public._admin_check(text), public._admin_ok(text) from public, anon, authenticated;
revoke all on function public.text_ok(text), public.my_profile(text, text, text), public.set_handle(text), public.room_messages_since(text, bigint), public.report_message(bigint, text),
  public.send_room_message(text, text, text), public.send_room_text(text, text, text[]), public.set_chat_on(boolean), public.chat_scope(text),
  public.report_group(bigint), public.request_friend(text), public.find_user(text), public.handle_of(uuid), public.join_group(bigint, text), public.friends_month() from public, anon;
grant execute on function public.text_ok(text), public.claim_seat(text, int, boolean, text, text), public.heartbeat(text, text, timestamptz, boolean, text, text),
  public.set_profile(text, int, numeric, int), public.my_profile(text, text, text), public.set_handle(text), public.room_messages_since(text, bigint), public.report_message(bigint, text),
  public.send_room_message(text, text, text), public.send_room_text(text, text, text[]), public.set_chat_on(boolean), public.chat_scope(text),
  public.report_group(bigint), public.request_friend(text), public.find_user(text), public.handle_of(uuid), public.join_group(bigint, text), public.friends_month() to authenticated;
-- 運営画面はログインなしで開くので anon にも渡す（合言葉がないと何も返さない）
revoke all on function public.admin_stats(text), public.admin_reports(text) from public;
grant execute on function public.admin_stats(text), public.admin_reports(text) to anon, authenticated;
