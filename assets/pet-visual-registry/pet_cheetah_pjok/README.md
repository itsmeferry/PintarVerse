# Citah Lari — Visual Identity Record

- Pet ID: `pet_cheetah_pjok`
- Display name: Citah Lari
- Subject: PJOK
- Visual status: Starter (Lv. 1–2) `r2` rendered & awaiting owner approval (Lv. 3–15 locked)
- Approval status: pending owner review
- Active render archive: `revisions/citah-lari-starter-lv1-r2/`
- Previous archive (immutable): `revisions/citah-lari-starter-lv1-r1/`

## Identity preservation rules

1. Keep this pet's species identity, silhouette, face language, signature palette, and characteristic details consistent across the app.
2. Do not borrow another pet's defining silhouette or milestone accessories.
3. Any proposed evolution must remain recognizable as this same pet.
4. Store every actual production-render revision in a new immutable revision folder; never overwrite previous captures.
5. Include the source commit SHA and milestone level in each manifest.
6. AI concept art may be used for exploration only; it must never be labeled as an actual PintarVerse render.
7. Do not mark the pet visually locked until its actual render set is reviewed and explicitly approved by the owner.

## Revision history

- `citah-lari-starter-lv1-r2` (Lv. 1–2 Starter, base `3d96758` — current, awaiting owner review):
  - GLB: `revisions/citah-lari-starter-lv1-r2/citah-lari-starter-lv1.glb` (`8,333,008` bytes / `7.95 MB`)
  - SHA-256: `6b964594855bbff1043180226b82b099fc027f6f824230611e26c481980fd488`
  - Bounds: `0.7126 × 0.9071 × 1.1150 m`, `minY: 0.0020 m`
  - Rig & Geo: `21` joints, `16` meshes, `16` materials, `29` textures, `84,049` verts / `31,032` tris, `multiBoneRatio: 0.5725`, `morphDeltaMax: 0.2359`
  - Animations (10): `Idle_Grounded`, `Blink`, `Head_Look`, `Tail_Sway`, `Wing_Flap_Grounded`, `Wing_Fold`, `Happy_Reaction`, `Feeding_Reaction`, `Walk`, `Evolution_Flourish`
  - Owner-requested fixes applied in `r2`:
    - Removed dark tear-stripe strips beside the nose for a clean, cute cream muzzle closer to the mockup.
    - Removed the extra upper floating eyebrow bar; kept 1 sleek arched lash hugging each eye rim.
    - Replaced the stiff torus collar ring with a soft parametric pleated crimson-red silk bandana cloth drape and two thin rippling scarf tails, paired with a compact gold diamond clasp.
    - Refined head & coat toward mockup: removed forehead hair fin and oversized cheek puffs, kept clean sunny golden-amber forehead with sparse crisp round crown/side spots, boosted iris warmth and twin catchlights.
    - Replaced stretched dashed leg UVs with continuous golden-amber-to-cream paw gradient shafts tucked smoothly into rounded spotted shoulder/haunch domes.
  - Physical Android runtime test: not yet performed.

- `citah-lari-starter-lv1-r1` (Lv. 1–2 Starter, base `c8aa578` — superseded by `r2`, kept immutable):
  - GLB: `revisions/citah-lari-starter-lv1-r1/citah-lari-starter-lv1.glb` (`9,355,968` bytes / `8.92 MB`)
  - SHA-256: `2d5925b7b1bc737cd133e53bb8f63995b6aee7f60b3601253305c49ace92fdaa`
  - Bounds: `0.6873 × 0.9004 × 1.1189 m`, `minY: 0.0020 m`
  - Rig & Geo: `21` joints, `16` meshes, `15` materials, `26` textures, `88,367` verts / `32,396` tris, `multiBoneRatio: 0.5308`, `morphDeltaMax: 0.2582`
  - Animations (10): `Idle_Grounded`, `Blink`, `Head_Look`, `Tail_Sway`, `Wing_Flap_Grounded`, `Wing_Fold`, `Happy_Reaction`, `Feeding_Reaction`, `Walk`, `Evolution_Flourish`
  - Owner feedback on `r1`: nose-side tear stripes looked awkward, double eyebrow visible, collar ring looked stiff rather than draped cloth, silhouette needed closer fidelity to mockup.
  - Physical Android runtime test: not yet performed.
