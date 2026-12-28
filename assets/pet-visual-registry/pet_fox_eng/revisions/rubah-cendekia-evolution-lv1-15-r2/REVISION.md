# Rubah Cendekia (`pet_fox_eng`) — Evolution Suite Lv. 1–15 (`r2`)

**Status:** Menunggu persetujuan owner (`awaiting_owner_approval`)  
**Catatan pengujian perangkat:** Pengujian runtime Android fisik **belum dilakukan**.

## Ringkasan Perubahan dari `r1` ke `r2`
- **Starter (Lv. 1–2)**, **Youngling (Lv. 3–4)**, dan **Awakened (Lv. 5–7)** **dipertahankan byte-for-byte** dari `r1` (4 kaki, 1 ekor). Revisi `r1` tetap utuh dan tidak ditimpa.
- **Ascendant (Lv. 8–10)** dibangun ulang berdiri **bipedal** (2 kaki belakang menapak, 2 tangan depan bergestur + buku melayang) dengan **3 ekor** lebat berujung krem mengipas simetris.
- **Mythic (Lv. 11–14)** berdiri **bipedal** dengan **5 ekor** lebat mengipas simetris, grimoire terbuka + 3 buku mengorbit, halo belakang, pita aura spiral jauh dari wajah, dan mandala lantai.
- **Ultimate (Lv. 15)** berdiri **bipedal** dengan **7 ekor** megah berformasi kipas merak, mahkota beludru ungu 7 puncak, jas putih-emas berlist hem bawah emas, grimoire atom hero + 5 buku mengorbit, halo ganda di belakang ekor (`CircleGeometry`, `minY > 0`), pita aura spiral, dan mandala lantai.

## Metrik Verifikasi (`6/6` SHA-256 unik · pertumbuhan monotonik ketat W/H/D)

| Stage | Postur | Ekor | Ukuran File | Dimensi (W × H × D) | minY | SHA-256 |
|---|---|---:|---:|---:|---:|---|
| Starter (Lv. 1–2) | `quadruped` | 1 | 7.95 MB (`8,340,172` B) | `0.5872 × 1.0747 × 1.1926` m | `0.0020` m | `8ece25c180e2…` |
| Youngling (Lv. 3–4) | `quadruped` | 1 | 8.17 MB (`8,570,040` B) | `0.6811 × 1.2472 × 1.4314` m | `0.0023` m | `4e1beabd8fa6…` |
| Awakened (Lv. 5–7) | `quadruped` | 1 | 9.35 MB (`9,805,156` B) | `0.8569 × 1.4414 × 1.7088` m | `0.0027` m | `fe3e910e1d66…` |
| Ascendant (Lv. 8–10) | `upright_bipedal` | 3 | 9.64 MB (`10,107,048` B) | `2.0460 × 1.9854 × 1.9946` m | `0.0030` m | `cf7c1d364e7b…` |
| Mythic (Lv. 11–14) | `upright_bipedal` | 5 | 10.70 MB (`11,221,736` B) | `2.9174 × 2.6539 × 2.9547` m | `0.0036` m | `b1177b2e8595…` |
| Ultimate (Lv. 15–15) | `upright_bipedal` | 7 | 12.06 MB (`12,650,488` B) | `4.4775 × 4.6140 × 4.7364` m | `0.0048` m | `97260e7c18a8…` |

**Lonjakan Ultimate vs Mythic:** W `+53.5%`, H `+73.9%`, D `+60.3%`.
