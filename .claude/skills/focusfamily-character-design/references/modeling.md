# Modeling (Blender, headless)

- Build everything in `tools/blender/chibi.py`, run `Blender -b -P tools/blender/chibi.py -- assets/chibi.glb [preview.png|-] [stand.blend]`.
- Pick a method by part: lathe profiles (torso, hips, sleeves, legs) for clean round forms; deformed UV-spheres (head with superellipse + cheek/jaw functions, ears, hands, shoes); parametric locks for hair (see hair.md).
- Origins/pivots are part of the design: head-space parts around the head centre; arm/leg pivots at the joint (top); body in seat space. Then the same part works for seated instancing and the walker.
- Apply transforms; export GLB with `export_apply`, normals, active vertex colours, no materials (the app owns materials).
- Bake AO into vertex colours with a ray-cast pass (`bake_ao`): hair strength 0.32 with roots slightly darker; body parts 0.35; head 0 (the face is a texture).
- Decimate to budget at the end (hair 6k, head 3.6k, others 1.4k tris).
- Keep the v1 fallback (`assets/chars.glb`) loading if v2 fails.
- Image-to-3D generators were evaluated; not used (paid APIs / non-matching topology). Blender MCP not needed for this headless pipeline.
