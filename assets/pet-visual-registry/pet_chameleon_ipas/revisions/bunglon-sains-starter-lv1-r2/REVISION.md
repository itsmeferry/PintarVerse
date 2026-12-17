# Bunglon Sains — `bunglon-sains-starter-lv1-r2` (Starter Level 1–2 · Refined)

- **Pet ID:** `pet_chameleon_ipas`
- **Stage:** Level 1–2 (Starter · Si bunglon kecil peneliti cerdas)
- **Authoring Script:** `tools/pet-asset-authoring/v3/author_bunglon_sains_starter.ts` (`chameleonEvolutionKit.ts`)
- **Status:** Stage 1 Starter R2 complete (addressing owner feedback on rear coiled tail detail, anatomically seated forehead goggles, and smooth articulated joints); pending owner visual approval before authoring Levels 3–15
- **Model File:** `bunglon-sains-starter-lv1.glb` (`7,140,028` bytes / `6.81 MB`, SHA-256 `ee67db9847c1ef050fa84cd26f08d9b75976154a3dc4028c262102f762a81cdb`)
- **Rig & Animation Contract:** 21-bone chameleon skeleton (`CHAMELEON_BONE_NAMES`), `99,611` vertices, `35,172` triangles (`multiBoneRatio: 0.6346`), 18 meshes, 17 PBR materials, 19 textures, `Blink` eyelid morph target (`morphDeltaMax: 0.8209`), 10 shared animations (`Idle_Grounded`, `Blink`, `Head_Look`, `Tail_Sway`, `Wing_Flap_Grounded`, `Wing_Fold`, `Happy_Reaction`, `Feeding_Reaction`, `Walk`, `Evolution_Flourish`).
- **Measured Bounds:** `0.6444m W × 0.9545m H × 0.7372m D` (`minY = 0.0018m` grounded stance)

## Visual Improvements in R2

- **Detailed Rear-Directed Spiral Tail (`-Z`):** Re-routed the tail straight backward from `Pelvis` behind the cobalt backpack (`max -Z = -0.4892m`), eliminating sideways protrusion in front view; upgraded `bakeChameleonTailCoilTextures` to authentic transverse emerald-lime-gold chameleon bands with pebble-scale bump detail plus 20 sculpted 3D dorsal ridge crest beads.
- **Anatomically Seated Science Goggles:** Computed true brow-dome surface normals for both goggle barrels, added contoured dark-rubber brow cushions flush against the skull (zero floating gap), stepped chrome lens bezels with recessed sapphire lenses, curved nose bridge, outer brass-pinned strap lugs, and a smooth 48-point flat woven elastic headband clearing cleanly above the eye turrets to a chrome rear buckle.
- **Clean Articulated Joints & Attire:** Replaced boxy chest lapels with contoured curved coat lapels, added hollow cyan-piped sleeve cuffs & hemmed trouser cuffs with inner shadow depth, smoothed wrist/palm transitions with 3-segment articulated fingers + opposable thumbs, blended continuous shin-ankle-heel-instep foot pads seamlessly (`minY = 0.0018m`), unified conical eye turrets, and added dual holster clamp rings on the backpack test tube.
