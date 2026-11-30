# External skills (audited 2026-11-30, read-only; nothing installed globally, no paid APIs)

| Source | License | Verdict | What we use |
|---|---|---|---|
| majidmanzarpour/blender-game-skills | MIT | **vendored** `world_gate.py`, `review_render.py` + LICENSE in `tools/vendor/blender-game-skills/` (only bpy/numpy, writes local files) | world-registered silhouette gate, band widths, blockout/forms thresholds, export/re-import checks, naming |
| droppedoutofcontext/claude-3d-character-skill | MIT | knowledge | part origins at joints, AO in vertex colours, separate reviewer loop (its local capture server is not used) |
| arjun988/blender-skills (chibi-style) | MIT | knowledge | chibi: 2–4 heads, head 40–60 % of height, no neck, stub feet, 3–6 hair clumps, low specular (the skill itself is a few lines; no blender-image-to-3d skill exists there) |
| laxmimerit/Claude-Skills character-image-to-3d | no license | knowledge only, own words | image → turnaround → blockout → compare loop; needs Blender MCP/GUI screenshots, so our headless lab replaces those steps |
| CloudAI-X/threejs-skills | MIT (targets r186) | knowledge | share materials, instanced colours, opaque + alphaTest, keep tonemapping/colorspace includes in custom shaders; some APIs differ from our r170 |
| ahujasid/mcp-for-blender | GPL-3.0 | not used | runs arbitrary Python in GUI Blender + telemetry; headless scripts are enough |
| wolffe/three.js-skills, fletcherholt/3dmodel-skill | MIT / none | reference only | WebGPU-focused / no license |
Full notes: `research_notes/character/skill-repos.md`, `skill-audit-2.md` (local, not committed).
