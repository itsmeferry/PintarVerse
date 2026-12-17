# Burung Hantu Kalkulator (`pet_owl_math`) — 6-Stage Evolution Revision `r2`

- **Revision ID:** `burung-hantu-evolution-lv1-15-r2`
- **Target Branch:** `feat/premium-roblox-3d-visual-upgrade`
- **Authoring Pipeline:** `tools/pet-asset-authoring/v3/owlEvolutionKit.ts` + stage entry scripts (`author_burung_hantu_{starter,youngling,awakened,ascendant,mythic,ultimate}.ts`), preserving owner-approved `burung-hantu-starter-lv1.glb` from `burung-hantu-starter-lv1-r1` (`d556f5e13d38...`).
- **Master Comparison Sheet:** `burung-hantu-evolution-sheet.png` (`3000×720`, identical fixed world camera across all 6 stages).

## 6-Stage Evolution Roster (Level 1–15)

| Stage | Levels | GLB Asset | Size | SHA-256 (prefix) | Dimensions (`W × H × D`) | Key Visual & Silhouette Unlocks |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Starter** | Lv. 1–2 | `burung-hantu-starter-lv1.glb` | 8.55 MB | `d556f5e13d38` | `0.68m × 0.93m × 0.63m` | Owner-approved chibi owl, open left hand & gripping right hand on 16-button 3D calculator (`1+2=3`), purple mortarboard & brooch |
| **Youngling** | Lv. 3–4 | `burung-hantu-youngling-lv3.glb` | 8.68 MB | `4d6cb5fc440f` | `0.84m × 1.05m × 0.78m` | Round dark academic spectacles with gold bridge, budding shoulder plumes, longer cloak |
| **Awakened** | Lv. 5–7 | `burung-hantu-awakened-lv5.glb` | 9.73 MB | `4cb272f81fcf` | `1.65m × 1.22m × 0.90m` | Taller forehead-gem mortarboard, gold-filigree robe + front stole lapels, glowing magenta-violet-gold 6-feather wings, awakened LCD (`3×7=21`) |
| **Ascendant** | Lv. 8–10 | `burung-hantu-ascendant-lv8.glb` | 10.40 MB | `d0917aca645f` | `2.21m × 1.46m × 1.03m` | Royal-purple pointed hood + horizontal gold circlet crown & sapphire gem, sculpted gold shoulder pauldrons, wrist cuffs & ankle rings, 8-feather wings |
| **Mythic** | Lv. 11–14 | `burung-hantu-mythic-lv11.glb` | 11.56 MB | `0778588c087a` | `2.95m × 1.90m × 1.21m` | Horizontal 5-pronged royal gold crown with blue diamond gems, full gold V-chestplate & ankle greaves, 9-feather wings, back wisdom halo arch, ice-cyan calculator (`3×7=21`) |
| **Ultimate** | Lv. 15 | `burung-hantu-ultimate-lv15.glb` | 12.73 MB | `01210c8ca396` | `4.42m × 2.60m × 1.97m` | Sovereign scale (`+50% W / +37% H` vs Mythic), horizontal 7-pronged towering archmage gold crown, colossal dual-tier wings (`11` primary + `6` covert feathers), Dual Gold Wisdom Halos (crown halo arch + base rune ring), twin floating math parchment scrolls, Archmage cyan calculator (`Σπ=∞`) |

## Shared Rig & Validation Summary

- **Skeleton:** Shared 19-bone avian hierarchy (`Root`, `Pelvis`, `Spine_01`, `Spine_02`, `Neck`, `Head`, `Jaw`, `Tail_01..Tip`, `Hind_Leg_L/R`, `Wing_Root/Mid/Tip_L/R`) with smooth multi-bone weighting (`0.4721..0.6232`) and `Blink` morph target.
- **Animation Clips (10 per GLB):** `Idle_Grounded`, `Blink`, `Head_Look`, `Tail_Sway`, `Wing_Flap_Grounded`, `Wing_Fold`, `Happy_Reaction`, `Feeding_Reaction`, `Walk`, `Evolution_Flourish`.
- **Structural & Visual Checks:** All 6 GLBs have distinct SHA-256 hashes (`6/6`), zero NaNs/unskinned gaps, strictly grounded `minY` (`0.0016m..0.0034m`), monotonic W/H/D progression Lv. 1 → Lv. 15, and pass `validate_glb_v3.mjs` + `render_burung_hantu_evolution_sheet.mjs`.
