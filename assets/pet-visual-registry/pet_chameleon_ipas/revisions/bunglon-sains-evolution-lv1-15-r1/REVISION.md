# Bunglon Sains — Full 6-Stage Evolution Suite (`bunglon-sains-evolution-lv1-15-r1`)

- Pet ID: `pet_chameleon_ipas`
- Revision ID: `bunglon-sains-evolution-lv1-15-r1`
- Source base commit: `d85d001` (Starter R3 approved by owner at `c773c1d` / `d85d001`)
- Renderer: `Three.js r187 GLTFLoader + RoomEnvironment + ACESFilmicToneMapping (Playwright Chromium WebGL2)`
- Validated at: `2026-12-21T19:09:37.792Z`
- Distinct SHA-256 GLBs: `6 / 6`
- Monotonic growth verified (W & H): `true`
- Shared skeleton: `21` joints · `10` animation clips (`Idle_Grounded`, `Blink`, `Head_Look`, `Tail_Sway`, `Wing_Flap_Grounded`, `Wing_Fold`, `Happy_Reaction`, `Feeding_Reaction`, `Walk`, `Evolution_Flourish`) · `Blink` morph target
- Runtime Android device test: **not yet performed**

## Stage Metrics

| Stage | Level | GLB File | Size | Dimensions (W × H × D) | minY | Vertices / Tris | Mats / Tex | SHA-256 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Starter | Lv. 1–2 | `bunglon-sains-starter-lv1.glb` | 7.26 MB (7,610,476 B) | 0.6444 × 0.9774 × 0.7053m | 0.0018m | 105,451 / 37,816 | 17 / 21 | `0d00619f23dd8c5752396d37542a4bdc9b2c6b610e29b01455d359969bec2776` |
| Youngling | Lv. 3–4 | `bunglon-sains-youngling-lv3.glb` | 7.86 MB (8,242,636 B) | 0.7787 × 1.1549 × 0.8121m | 0.0021m | 116,592 / 41,684 | 19 / 21 | `c397e2fcb956de6489949e51db04faa352fbc97523b15f876d5cf0f45671eeed` |
| Awakened | Lv. 5–7 | `bunglon-sains-awakened-lv5.glb` | 9.30 MB (9,748,676 B) | 0.9190 × 1.3612 × 0.9465m | 0.0024m | 140,933 / 49,634 | 21 / 24 | `a85699ca60434cb2aea575fd7a49e05f2b5456bd5de57d0d60c481959d36999e` |
| Ascendant | Lv. 8–10 | `bunglon-sains-ascendant-lv8.glb` | 9.96 MB (10,448,376 B) | 1.9239 × 1.6296 × 1.1538m | 0.0028m | 148,561 / 52,176 | 22 / 26 | `d4f380c65b68dcb33c94a44cb04e330134858b516fb53b1cff892d858266e81c` |
| Mythic | Lv. 11–14 | `bunglon-sains-mythic-lv11.glb` | 10.82 MB (11,344,260 B) | 3.0338 × 2.0076 × 1.3969m | 0.0034m | 164,581 / 57,516 | 22 / 26 | `cd0de83eead5af71b67c69c4fdc226230248d3af03b22ef2a3a2a929b3e3beaa` |
| Ultimate | Lv. 15 | `bunglon-sains-ultimate-lv15.glb` | 11.33 MB (11,882,840 B) | 4.4297 × 2.6024 × 1.7357m | 0.0043m | 179,059 / 62,368 | 22 / 23 | `ce2b143160b6a8c4f7235c92bc4e0c41a22dcc160f78c514c7e462e3a179c87a` |

## Visual Polish Applied Before Final Render
- Scaled all unscaled `buildLoftedMesh` limb/torso/shirt/shorts/cuff/sleeve/crest/flask/spar radii proportionally via `loftS` so `youngling`–`ultimate` preserve cohesive heroic proportions matching Starter R3.
- Fixed royal blue coat inner lining `scaleRef` and inward recess so zero blue triangles poke through the white outer scholar coat.
- Fixed chartreuse belly vs cyan shirt chest seam and lifted crest dorsal spikes cleanly.
- Fixed eye outer sclera UV fallback clamping so no radial seam appears on side views.
- Fixed Ultimate lowered visor dome scaling axis and nose bridge attachment points (connecting inner rims, leaving both eyes wide open and clear).
- Tightened gold ankle cuff collar trim and waist belt, seated forehead diadem diamond cleanly on the brow curve, and reframed single/dual orbital halo rings cleanly behind head and crystal wings.
