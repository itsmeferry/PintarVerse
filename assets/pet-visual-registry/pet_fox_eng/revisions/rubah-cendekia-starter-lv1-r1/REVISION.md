# Rubah Cendekia — Revision `rubah-cendekia-starter-lv1-r1`

- **Pet ID:** `pet_fox_eng`
- **Subject:** Bahasa Inggris
- **Stage:** Starter (Lv. 1–2) ONLY — Lv. 3–15 locked pending owner approval
- **Pipeline:** `v3.7.0-rubah-cendekia` (`tools/pet-asset-authoring/v3/foxEvolutionKit.ts` + `author_rubah_cendekia_starter.ts`)
- **Renderer:** Three.js r187 `GLTFLoader` + `RoomEnvironment` + `ACESFilmicToneMapping` (Playwright Chromium WebGL2)
- **Validated at:** `2026-12-26T16:53:46.192Z`

## Asset metrics (verified from `validation-report.json`)

| Field | Value |
| --- | --- |
| GLB file | `rubah-cendekia-starter-lv1.glb` |
| File size | `8,340,172` bytes (`7.95 MB`) |
| SHA-256 | `8ece25c180e278067d1d27dddb719b869666062d4496ffb6860d2c7064ce172e` |
| Dimensions (W × H × D) | `0.5872 × 1.0747 × 1.1926 m` |
| Bounds `minY` | `0.002 m` (4 cream paws grounded flush) |
| Meshes / Materials / Textures | `12` / `11` / `23` |
| Skeleton | `21` joints quadruped fox rig |
| Geometry | `66,482` vertices / `23,432` triangles |
| Skinning | `multiBoneRatio: 0.3968` |
| Morph target | `Blink` (`morphDeltaMax: 0.1609`) |
| Animations (10) | `Idle_Grounded`, `Blink`, `Head_Look`, `Tail_Sway`, `Wing_Flap_Grounded`, `Wing_Fold`, `Happy_Reaction`, `Feeding_Reaction`, `Walk`, `Evolution_Flourish` |

## Concept fidelity notes (Starter Lv. 1–2)

- Warm fiery orange painterly fur with cream muzzle, cheeks, chest ruff, belly, paw socks, and S-curved fluffy tail with zigzag orange-to-cream tip.
- Dark russet-tipped pointed ears with rosy inner ears.
- Glossy dark espresso/amber crescent eyes with flush upper lash arches, rounded eyebrows, rosy cheek blush, and joyful open grin with coral-pink tongue.
- Crimson woven neck scarf with central back knot, twin draping ribbon tails, bold folded front bandana, and gleaming gold coin medallion with crimson center button.
- No mortarboard, glasses, cape, or floating books (reserved for Lv. 3–15 evolution milestones after owner approval).

## Visual verification & caveats

- All 6 renders visually inspected (`front`, `three-quarter`, `side`, `back`, `podium`, `poses-sheet`): cheek profile cleanly merged, scarf bandana + gold medallion seated boldly in front of chest, back knot connected, tail root buried inside rump, legs grounded flush with buried upper caps, all 4 poses animate cleanly.
- **Runtime caveat:** Physical Android runtime testing has not yet been performed.
