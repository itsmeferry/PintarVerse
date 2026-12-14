# Merpati Pustaka (`pet_dove_indo`) — 6-Stage Evolution Revision `r2`

- **Revision ID:** `merpati-pustaka-evolution-lv1-15-r2`
- **Target Branch:** `feat/premium-roblox-3d-visual-upgrade`
- **Authoring Pipeline:** `tools/pet-asset-authoring/v3/merpatiEvolutionKit.ts` + stage entries (`author_merpati_pustaka_{youngling,awakened,ascendant,mythic,ultimate}.ts`), reusing owner-approved `merpati-pustaka-starter-lv1.glb` from `merpati-pustaka-starter-lv1-r1` (`8bbd89f`).
- **Master Comparison Sheet:** `merpati-pustaka-evolution-sheet.png` (`3000×720`, identical fixed world camera across all 6 stages).

## 6-Stage Evolution Roster (Level 1–15)

| Stage | Levels | GLB Asset | Dimensions (`W × H × D`) | Key Visual & Silhouette Unlocks |
| :--- | :--- | :--- | :--- | :--- |
| **Starter** | Lv. 1–2 | `merpati-pustaka-starter-lv1.glb` | `0.94m × 1.01m × 0.80m` | Owner-approved chibi dove, deep sapphire eyes, royal-blue collar + chest medal (`8bbd89f`) |
| **Youngling** | Lv. 3–4 | `merpati-pustaka-youngling-lv3.glb` | `1.39m × 1.13m × 0.88m` | Cobalt forehead tuft, open illuminated parchment book chest badge, wider white-over-cobalt wings |
| **Awakened** | Lv. 5–7 | `merpati-pustaka-awakened-lv5.glb` | `1.84m × 1.28m × 1.02m` | Cobalt+gold brow gem crest, expanded fan wings, sleek sculpted gold shoulder trim |
| **Ascendant** | Lv. 8–10 | `merpati-pustaka-ascendant-lv8.glb` | `2.32m × 1.45m × 1.19m` | 3-spire royal gold brow tiara, sculpted V-chestplate & crescent shoulder pauldrons with cyan sapphires, golden ankle greaves |
| **Mythic** | Lv. 11–14 | `merpati-pustaka-mythic-lv11.glb` | `2.90m × 1.90m × 1.45m` | 5-spire Mythic gold crown, elevated sapphire celestial halo arch, gold wing filigree, 1 levitating open Magic Book |
| **Ultimate** | Lv. 15 | `merpati-pustaka-ultimate-lv15.glb` | `4.02m × 2.65m × 1.94m` | Sovereign 7-spire gold crown, Dual Gold & Sapphire Wisdom Halo arch, grand radiant wings (`+38% W / +39% H` vs Mythic), 2 symmetrical floating open Magic Books |

## Shared Rig & Validation Summary

- **Skeleton:** Shared 19-bone avian hierarchy (`Root`, `Pelvis`, `Spine_01`, `Spine_02`, `Neck`, `Head`, `Jaw`, `Tail_01..Tip`, `Hind_Leg_L/R`, `Wing_Root/Mid/Tip_L/R`) with `updateMatrixWorld(true)` pre-bind normalization.
- **Animation Clips (10 per GLB):** `Idle_Grounded`, `Blink`, `Head_Look`, `Tail_Sway`, `Wing_Flap_Grounded`, `Wing_Fold`, `Happy_Reaction`, `Feeding_Reaction`, `Walk`, `Evolution_Flourish`.
- **Structural & Visual Checks:** All 6 GLBs have distinct SHA-256 hashes, zero NaNs/unskinned gaps, strictly grounded `minY` (`0.0007m..0.0021m`), monotonic W/H/D progression Lv. 1 → Lv. 15, and pass `validate_glb_v3.mjs` + `validatePetAssetManifest()`.
