# Revision Notes — `garuda-cilik-evolution-lv1-15-r1`

- **Pet ID:** `pet_garuda_pkn` (Garuda Cilik · Pendidikan Pancasila)
- **Revision:** `garuda-cilik-evolution-lv1-15-r1`
- **Source Starter Baseline:** `garuda-cilik-starter-lv1-r1` (owner-approved commit `8ae0d2c`, preserved byte-for-byte)
- **Status:** Built, WebGL2 validated, awaiting owner approval
- **Runtime Note:** Physical Android device runtime testing has **not** yet been performed.

## Verified Metrics (`validation-report.json`)

| Stage | GLB | Bytes (MB) | SHA-256 | W × H × D (m) | `minY` (m) | Meshes/Mats/Tex | Verts/Tris | `multiBone` | `morphMax` |
|---|---|---|---|---|---|---|---|---|---|
| **Starter (Lv. 1)** | `garuda-cilik-starter-lv1.glb` | `11,311,520` (`10.79 MB`) | `42266135823419406c9374d62588b0b2bc4d7682d2a81fa8961c8c05efc9fcd4` | `1.8737 × 1.4044 × 1.0555` | `0.0020` | `14/13/27` | `160,320/53,880` | `0.6022` | `0.1843` |
| **Youngling (Lv. 3)** | `garuda-cilik-youngling-lv3.glb` | `11,452,828` (`10.92 MB`) | `6aa1645b4bea8362a1b3abdce4f98329fa1f157f1e8676512226b218984aa959` | `2.3202 × 1.7219 × 1.2455` | `0.0024` | `14/13/27` | `162,840/54,720` | `0.5985` | `0.2175` |
| **Awakened (Lv. 5)** | `garuda-cilik-awakened-lv5.glb` | `11,727,432` (`11.18 MB`) | `540c00498fccf963080b3bb95d2f3b775cae7f5b4c3f2effac1e9868db199aae` | `2.8156 × 2.0904 × 1.4566` | `0.0028` | `16/14/27` | `167,483/57,320` | `0.5981` | `0.2544` |
| **Ascendant (Lv. 8)** | `garuda-cilik-ascendant-lv8.glb` | `12,870,188` (`12.27 MB`) | `feb5c94ec9696521fc2755f200aeea8e63fee963bb50e02491d764f3bbfb0e4e` | `3.4553 × 2.5441 × 1.7099` | `0.0032` | `17/15/27` | `187,968/63,096` | `0.6355` | `0.2986` |
| **Mythic (Lv. 11)** | `garuda-cilik-mythic-lv11.glb` | `13,482,888` (`12.86 MB`) | `2d9949e7b7ed53b1351cad666c6fe92269ee6f601b16ee5cf58ad2a61e84f4e1` | `4.6463 × 3.3316 × 2.0265` | `0.0038` | `17/15/27` | `198,912/66,744` | `0.6175` | `0.3539` |
| **Ultimate (Lv. 15)** | `garuda-cilik-ultimate-lv15.glb` | `14,863,680` (`14.18 MB`) | `349d3c0f321cfeebf93b7500f4d9d9f6cf1710116d5f10a2c88df9651a74942a` | `7.3154 × 5.0776 × 4.8208` | `0.0052` | `22/18/30` | `210,923/72,216` | `0.6356` | `0.4830` |

- **Distinct SHA-256s:** `6 / 6`
- **Monotonic growth (W, H, D):** Verified (`true`)
- **Ultimate vs Mythic scale jump:** `+57.4%` wider (`7.3154 m` vs `4.6463 m`), `+52.4%` taller (`5.0776 m` vs `3.3316 m`)
- **Animations (all 6 stages):** 10 clips (`Idle_Grounded`, `Blink`, `Head_Look`, `Tail_Sway`, `Wing_Flap_Grounded`, `Wing_Fold`, `Happy_Reaction`, `Feeding_Reaction`, `Walk`, `Evolution_Flourish`)

## Key Visual Details & Polish
- **Starter (Lv. 1–2):** Preserved byte-for-byte from approved `r1` (`8ae0d2c`).
- **Youngling → Awakened → Ascendant → Mythic → Ultimate:** Progressive heroic armor, expanded crimson-and-white wing tiers, tasset plates, forearm gauntlets, double-to-triple golden solar halo rings, mandala ground aura circle, spiraling golden flame ribbons, floating energy shards, and 7-point Supreme Sun Crown on Ultimate Lv. 15.
- **Rear Cape & Standing Collar Polish (Ascendant/Mythic/Ultimate):** Separated outer crimson mantle panels (`-0.022` Z offset, matched arch `0.14`) from solid gold border sheets (`+0.022` forward) and staggered standing collar blades so rear renders show clean crimson velvet framed by gleaming gold trim with zero z-fighting.
- **Single-GLB Rendering:** Every evolved stage was built and rendered individually in Playwright Chromium WebGL2 (`Three.js r187`).
