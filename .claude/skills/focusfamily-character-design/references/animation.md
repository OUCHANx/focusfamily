# Animation (rigid parts, no skeleton — cheap enough for 100 instanced people)

- Walker (`makeAvatar().tick`): walk weight eases in/out (10/s); legs ±0.62 rad, arms ∓0.5 rad around the A-pose; torso bob 0.03 + lean 0.07; head sway; idle breathing (3.6 s period, ±0.8 % scale), arm sway, look-around every 6–12 s, blink 120 ms every 2–6 s (20 % double). `quiet` mode = blink only (town renders on demand and schedules a frame for each blink).
- Seated (index.html update loop, 8 Hz in HQ): breathing, blink, writing hand, typing (laptop), page turn every 14 s (readers), head tilt 0.13 while focusing, stretch arms up 2.6 s every ~38 s on break (eyes closed), hop + happy face on reward.
- Reduced motion / light mode: no life motion.
- Never animate faster than the study mood allows; nothing loops in the user's eye line while focusing.
