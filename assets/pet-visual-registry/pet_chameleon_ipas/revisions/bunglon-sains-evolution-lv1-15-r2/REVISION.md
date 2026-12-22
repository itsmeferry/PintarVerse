# Bunglon Sains — Evolution Suite Lv. 1–15 (Revision `r2`)

- **Pet ID:** `pet_chameleon_ipas`
- **Branch:** `feat/premium-roblox-3d-visual-upgrade`
- **Immutable Previous Revision:** `bunglon-sains-evolution-lv1-15-r1` (commit `aade086`) — preserved untouched.
- **Rebuilt Stage:** **Ultimate (Lv. 15)** only (per owner request; Lv. 1–14 GLBs preserved byte-for-byte from `r1`).

## Ultimate `r2` Upgrade Summary
- **Towering Scale:** `bodyScale` increased `2.34 → 2.88` (**`4.9051 × 3.7414 × 3.3408 m`**, **+86.4% taller** than Mythic `2.0076 m`, **+43.8% taller** than Ultimate `r1` `2.6024 m`).
- **Grand Royal Scholar Coat-Cape:** custom `bakeUltimateRoyalCoatTextures` with royal cobalt-gold hem borders, glowing cyan circuit bands & diamond filigree emissives; dramatic flared silhouette (`coatBottomY: 0.086`), raised 3D gold hem/lapel borders, high standing collar with royal-blue inner flare & cyan peak gems, curved layered winged cobalt-gold shoulder pauldrons, royal belt with cyan reactor buckle & tassets, and knee-high royal armored greaves/boots.
- **Headgear:** 3-pronged golden crest diadem crown above brow + glowing cyan HUD rings around cyber visor lenses.
- **VFX & Aura Suite (embedded PBR/emissive GLB meshes, software-WebGL safe):**
  - Arched celestial crystal wings (7 blades) + curved cyan plasma wing-aura arcs + 8 detached floating crystalline wing-shards.
  - Triple concentric arcane-science halo (cyan/gold/cyan) with diamond star nodes + circular astrolabe aura disc (`CircleGeometry`).
  - Circular glowing arcane-science floor energy circle (`CircleGeometry`) at `y = 0.024s` + concentric emissive rings + rising diamond sparkles.
  - 3 sweeping spiraling translucent cyan plasma energy ribbons around coat/torso/tail.
  - Larger projected 3D Atom Hologram above right palm with dual projector cones, 3 glowing orbits, golden electrons, outer ring & diamond sparks.

## Verified GLB Metrics
| Stage | Level | Size (W × H × D, m) | Min Y (m) | File Size | Verts / Tris | SHA-256 |
| --- | --- | --- | --- | --- | --- | --- |
| starter | Lv. 1 | 0.6444 × 0.9774 × 0.7053 | 0.0018 | 7.26 MB | 105,451 / 37,816 | `0d00619f23dd8c5752396d37542a4bdc9b2c6b610e29b01455d359969bec2776` |
| youngling | Lv. 3 | 0.7787 × 1.1549 × 0.8121 | 0.0021 | 7.86 MB | 116,592 / 41,684 | `c397e2fcb956de6489949e51db04faa352fbc97523b15f876d5cf0f45671eeed` |
| awakened | Lv. 5 | 0.9190 × 1.3612 × 0.9465 | 0.0024 | 9.30 MB | 140,933 / 49,634 | `a85699ca60434cb2aea575fd7a49e05f2b5456bd5de57d0d60c481959d36999e` |
| ascendant | Lv. 8 | 1.9239 × 1.6296 × 1.1538 | 0.0028 | 9.96 MB | 148,561 / 52,176 | `d4f380c65b68dcb33c94a44cb04e330134858b516fb53b1cff892d858266e81c` |
| mythic | Lv. 11 | 3.0338 × 2.0076 × 1.3969 | 0.0034 | 10.82 MB | 164,581 / 57,516 | `cd0de83eead5af71b67c69c4fdc226230248d3af03b22ef2a3a2a929b3e3beaa` |
| ultimate | Lv. 15 | 4.9051 × 3.7414 × 3.3408 | 0.0053 | 15.64 MB | 245,721 / 84,652 | `f542f410d72b0364e74ac52875a708799d83f9feb65d7566f0e50f16a12f5202` |

## Notes
- `distinctSha256Count`: **6**
- `monotonicGrowthVerified`: **true**
- Physical Android runtime testing has **not** yet been performed.
