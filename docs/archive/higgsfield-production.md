# Higgsfieldでキャラを作るときの決まり（本番用）

（古い決まり。2026年12月に全部作り直したので、いまは使っていません。いまの作り方は `docs/character/people.md`。）

2026-12-05 決定。キャラの髪・服・小物をHiggsfield（Meshy / Tripo）で作るときは、この決まりに従う。
デザインのルールは `focusfamily-character-design`、作業の流れは `focusfamily-character-production` スキル。

## 1. 作り方の形：パーツ分け（今の仕組みのまま）

| 部分 | 作り方 | 理由 |
|---|---|---|
| 頭・体・腕・足・くつ | 今のBlender製（`build_character.py`）を使い続ける | 体の比率はモデルシートで合格済み。顔の表情テクスチャが乗る形になっている |
| 顔（目・口・まゆ・表情） | 今のまま、画面で描くテクスチャ | 表情を切り替えられる。AIの3Dに顔を入れると表情が変えられない |
| **髪** | **Higgsfieldで作る**（いちばん効果が大きい） | プログラムで作る髪は点数62.5で頭打ち |
| 服（トップス・全身服） | Higgsfieldで作る（髪のあと） | |
| 帽子・めがね・小物 | 必要なものだけHiggsfield | |

**やらないこと**
- 髪・服・顔が1つにくっついた「全身まるごと」のAIモデル：着せ替え・色替え・表情ができず、重い。
- AIの骨入れ（リギング）とAIのアニメ：アプリは腕・足・頭を回して動かしているので不要。クレジットの節約になる。

## 2. 生成の手順

1. **形の下絵**：Blenderで、髪のない今の頭（または体）を正面・横・後ろから撮る（無料）。
2. **デザイン画**：その頭に髪をのせた画像を、画像生成で作る（安い）。正面・横・後ろの3枚。人が見て選ぶ。
3. **3D化**：Meshy 7（複数画像→3D）またはTripo（複数視点→3D）。
   - 色・模様はつけない（`should_texture: false`）。白い形だけを作る。色はゲームの中で塗るので、髪色・服の色を自由に変えられる。クレジットも安くなる。
   - 左右対称：髪は `auto`、服は `on`。
   - ポーズ指定・骨・アニメはなし。
4. **Blenderで自動仕上げ**（スクリプトで毎回同じ処理をする）
   - 頭の型に合わせて、位置と大きさを合わせる。
   - 顔の部分にかかる髪を削る。前髪は、まゆより上で止める。
   - 三角形を減らす（下の上限まで）。
   - 影の色を頂点に焼き込む。
5. **検査**：`sh tools/char-gate.sh`（寸法）、画像だけを見る独立レビュー（点数）、スマホの速さ。
6. **アプリに入れる**：`assets/chibi.glb` に今の名前（`hair0`〜など）のまま入れる（`tools/build-assets.sh chibi` が作って小さくする。Blender で開くのは `tools/build/chibi.glb`）。保存データの番号を変えない。

## 3. 重さの上限（スマホで部屋に30人いる前提）

| パーツ | 三角形の上限 | ファイル |
|---|---|---|
| 髪1つ | 3,000 | 圧縮後 150KB 以下 |
| 服1つ | 2,500 | 150KB 以下 |
| 帽子・小物 | 1,200 | 60KB 以下 |
| 1人の合計 | 8,000 | — |

町で遠くにいる人は、今の軽い形のまま表示する。

## 4. 見た目をそろえるコツ

- 毎回、同じスタイル文を使う（2026-12-05 FocusTown・どうぶつの森を見直して決定）：
  `simple cute low-poly game asset like a soft vinyl toy; the hair is one solid helmet-like mass that hugs the round skull, shaped by 2 to 5 big smooth locks separated by a few shallow carved grooves; flat matte solid colour, no strands, no texture, no shine, no fabric texture on the clothes; clear readable silhouette even when tiny`
- 質感はつけない。ニットの編み目・布の模様・髪の毛すじは、遠くで見えず重くなるだけ。
- 角度・背景（白）・光を毎回同じにする。
- 髪は「細い毛」ではなく「大きなかたまり」。シルエットが遠くからでも分かること。
- 長い髪でも、肩幅の1.15倍まで。頭の後ろに段差を作らない（モデルシートの決まり）。

## 5. 守ること

- **オリジナル**：あつ森・FocusTownなど他の作品の画像を、3D化の元に入れない。元の画像は必ず自分たちのデザイン画にする。参考画像は `research_notes/character/refs/`（git管理外）だけに置く。
- **お金**：生成の前に、毎回クレジットの見積もりを出して、OKをもらってから作る。
- **権利**：2026-12-05に確認。Higgsfieldのヘルプ（「Who owns my generations」）と利用規約4.4では、生成物の所有権を主張せず、商用利用も制限していない。ただし、生成物をAIの学習に使うことは禁止。他人の権利を侵害しないことは自分たちの責任なので、元の画像は必ず自分たちのデザイン画にする。規約は変わることがあるので、大きく公開する前にもう一度見る。
- 生成した元データ（GLB）とプロンプトは `research_notes/character/higgsfield/`（git管理外）に残す。

## 6. 実際の手順（2026-12-05 の髪13種類で確定）

1. デザイン画（正面・横・後ろ）を `crop_views.py` で3枚に切る：`blender -b -P .claude/skills/focusfamily-character-production/scripts/crop_views.py -- sheet.png out/`
2. 3枚をアップロードして Meshy（`multi_image_to_3d`、`should_texture:false`、`target_polycount:12000`、`symmetry_mode:auto`）。約20クレジット。
3. `extract_hair.py` で頭に合わせて髪だけ切り出す：`blender -b -P .../extract_hair.py -- tools/build/chibi.glb meshy.glb out/`
   - 顔と耳の位置で大きさ・位置を合わせる → 頭にめりこむ髪を外へ押し出す → まゆより下の顔と耳を消す → 首の輪だけ切って体と分ける → 頭につながる部分だけ残す → 切り口をなめらかにする → 3,000三角形に減らす。
4. できた GLB を `tools/blender/genhair/<名前>.glb` に置き、`build_character.py` の `GEN` 表に部品名（`hairN`）を書く。ビルドで chibi.glb に入る。
5. AIが体とくっつけてしまう垂れた髪（三つ編み・ふたつ結び）は、頭の部分だけAIのものを使い、垂れた部分はBlenderで作って足す（`_braid`、`_tail`）。

## 7. 作る順番

1. 髪「ショート」1つで試す → 点数と重さを確かめる。
2. 合格したら、髪の残り（ボブ・ロング・くせ毛・三つ編み・ウェーブ・ぼさぼさ など）。
3. 服（パーカー・カーディガン・スタジャン・レインコート・宇宙服 など）。
4. 帽子・小物。
