# Client spec: "FocusFamily｜キャラクターデザイン・着せ替え仕様 v1.0" (Notion, 2026-11-30) — PRIMARY design target
Source: https://app.notion.com/p/FocusFamily-v1-0-42898528104081eead52e70526407e38 (private; concept images base-design.png and skin-lineup.png saved locally in research_notes/character/refs/notion/, not committed).
The concept images are generated concepts, not 3D assets: match their shape language, not pixels.

## Body (H = 100, sole to top of hair)
head incl. hair: height 53, width 55–58 (wide ellipse, round cheeks and chin, enough depth) · torso: height 27, width 30–36, pear shape (narrow shoulders, round belly) · legs+shoes: 20, short and thick, round toes · arms 21–24, fuller at the upper arm, thinner at the wrist · hands Ø 8–10 mittens, small thumb · shoes 6–8 high with a thick sole · neck exposure 0–2.
Measured on the concept front view (compare_character.py): 1.95 heads, head w/h 1.11, legs .18.
Current build (FF_LEG .26, FF_HS 1.08): 1.87 heads, head w/h 1.07, legs .17.

## Face
Slightly flattened front, cheeks to chin one surface. Eyes vertical ovals: width 9–12 % of head width, height 14–18 % of head height, ratio 1.4–1.6, centres 30–35 % of head width apart, 63–68 % down from the top of the hair. Ivory white, dark-brown iris, small highlight; no protruding eyeballs (texture). Small round nose, short U mouth, pale horizontal cheeks, short curved brows.
Expressions: Neutral, Smile, Excited, Focused, Surprised, Sleepy → js/chibi.js EXPR open/calm/happy/focus/surprised/sleepy (+blink).

## Hair
Cap + flat leaf/petal locks layered on it; 4–6 fringe locks; sides and back follow the head; elliptic section, thickness changes root→tip; rounded tips; shallow boundaries; a springy tuft for character. No sphere clusters, no helmet. → build_character.py `leaf_short()` (other three styles still use the lobe method — convert next).

## Clothes, colour, light
Clothes are separate meshes: oversized, round shoulders, thick collar/cuffs/hem, a little slack; patterns as textures. Colours (sRGB, roughness): skin #F5C99F .70, cheeks #EDA083, hair #8B583C/#65432F .80, eyes #503628 .45, sweater #82945E/#6D7D50 .95, trousers #E8D3B4 .85, shoes #79523D .75, sole #F1E4CC .90; metalness 0. Big soft key light from above, weak fill, soft contact shadow; check day and night.

## Avatar system (slots)
base · skinTone · face · hair (+ hat-safe variant) · top/bottom · fullBody (exclusive with top/bottom) · shoes · headwear/eyewear · neck/back/faceAccessory · handheld · preset (set of item IDs). Item = {id, slot, asset, anchor, hide[], conflicts[], palette[], unlock}. Save as item IDs + colours with a version; no gender restriction.

## Order of work (spec §7)
1 base head/body/rig → 2 renders front/45/side/back/face vs concept → 3 after base approval: Bookworm, Kitty Cozy, Little Orbit first, then the other 7 → 4 Idle/Blink/Walk/Sit/Read/Write/Type shared → 5 GLB + perf measurement → 6 keep .blend/GLB/scripts/renders/reviews.
First Skin Collection: Bookworm, Moonlight, Kitty Cozy, Campus Beat, Sleepy Star, Forest Scout, Little Orbit, Spellbound, Color Studio, Rainy Hop.
