# Proportions (measured, standing; H = total height)

Target numbers live in `docs/character/model-sheet.json`; `sh tools/char-gate.sh` measures them.

| Measure | Target | Last gate (2026-11-30) |
|---|---|---|
| Heads tall | 1.9–2.3 | 2.30 |
| Head (with hair) width / height | 1.0–1.15 | 1.13 |
| Head width / torso width (mid-torso) | 1.8–2.4 | 2.16 |
| Legs (crotch → sole) / H | 0.20–0.28 | 0.252 |
| Silhouette IoU front (lab / world_gate) | ≥ 0.85, forms ≥ 0.90 | 0.895 / 0.891 |
| Silhouette IoU side | ≥ 0.80 | 0.886 / 0.874 |

Space conventions (three.js, Y up, face toward −Z):
- Head centre at y = 1.23 in seat space (torso group), 0.035 forward when standing; head radii 0.345 (x) · 0.36 up / 0.31 down · 0.32 deep, then head+hair × 1.045 (HEAD_SCALE).
- Body/hips in seat space (hem at 0.5). Standing lifts the torso 0.06.
- Arm pivot (shoulder) at (±0.19, 0.87), sleeve 0.333 long, rotated ±0.52 rad outward when standing; hand at −0.365.
- Leg pivot (±0.085, 0.46), leg 0.32 × 1.25, shoe sole on the floor.
- Face (atlas) window: x ±0.36, y −0.035 ± 0.38 around the head centre.
