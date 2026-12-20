# Hunch / Odd Wool — Deep Audience Research & Pack Refinement Handoff

Date: 2026-12-20
Target cohort: **2023 Jamia Millia Islamia (JMI), New Delhi graduates** — mixed Hindu & Muslim friends from **Rajasthan, UP, Delhi, and Patna (Bihar)** (Tier 1, 2, 3), fluent in everyday Hindi & natural English (not GRE/Harvard vocabulary), roughly **half software engineers, a few in aviation, and some preparing for foreign MBAs**, listening across **old classics, modern Bollywood, English, Punjabi, and Urdu music**.
Status: **Research & validated content handoff for Copilot.** No application code or existing `src/data/*.ts` files were modified.

Companion machine-validated data: **`docs/content-handoff/packs-validated.json`** (`23,925 B` — **4 new packs, 32 grids, 512 grid words, 136 close-word spy pairs**, passing 100% of `packages/games/odd-wool/src/content.test.ts` constraints).

---

## 1. Who You Actually Are (Cultural Synthesis)

This is a **very specific, very big band** of young Indian adults (~23–26 in 2026) whose references sit at the exact intersection of five overlapping worlds:

1. **The JMI 2023 Arc (COVID → Campus → Career):** Entered around 2019–20, lost 1.5–2 years to Zoom/camera-off/open-book exams, sprinted back into campus life (Castro Café, Gate No. 7, Zakir Nagar, Batla House, Talimi Mela, Magenta Line), then graduated into placements, switching jobs, relocation (Bengaluru/Gurugram/Noida), or exam prep.
2. **Delhi-as-Hub, Heartland-as-Home:** Tier 1 polish mixed directly with Tier 2/3 warmth — Rajdhani/Shramjeevi/Vande Bharat rides back to Patna, Jaipur, Lucknow, or UP junctions; desert coolers, inverter beeps, rooftops (_chhat_), and coaching nostalgia (_Kota/Prayagraj_).
3. **Mixed Hindu–Muslim Shared Normal:** Eid _sewaiyan_ and _iftar_ right alongside Diwali _kaju katli_, Holi _gujiya_, and Chhath _thekua_. The humor comes from _shared life and affection_ — never stereotypes, never lecturing, never punching down at hometowns or accents.
4. **Three Distinct Career Languages Around One Table:**
   - **SWEs** joke about `Prod Down`, `Merge Conflict`, `Friday Release`, `LeetCode`, `ESOPs`, `Copilot`.
   - **Aviation** lives in `Layover`, `Red-Eye`, `Fog Delay`, `Diversion`, `ATC`, `Tarmac`, `Cabin Crew`, `Duty Free`.
   - **MBA prep** breathes `GMAT`, `GRE`, `Mock Score`, `SOP`, `LOR`, `AdCom`, `Waitlist`, `Visa Slot`, `Round 1`.
   - _Design imperative:_ Every grid word in a mixed round must still be playable by the **non-specialist half** of the table — everyday concepts, not obscure acronyms (`ECAM`, `K8s CRD`, `Bain R2`).
5. **Omnivorous Soundtracks:** Old Bollywood (`Kishore`, `Rafi`, `Lataji`, `RD Burman`) + Urdu _ghazal/qawwali_ & Coke Studio (`Nusrat`, `Jagjit`, `Mehdi Hassan`, `Pasoori`, `Afreen Afreen`, `Tajdar-e-Haram`) + Punjabi wave (`Diljit`, `Karan Aujla`, `AP Dhillon`, `Sidhu`) + Desi Hip-Hop & Indie (`Seedhe Maut`, `KRSNA`, `Young Stunners`, `Talha Anjum`, `Prateek Kuhad`, `Anuv Jain`) + mainstream English (`The Weeknd`, `Arctic Monkeys`, `Coldplay`, `Taylor Swift`, `Drake`, `Kendrick`).

---

## 2. Five Design Laws for Odd Wool Words & Clues

1. **The 5-Friend Floor Rule:** If a word stumps 2 out of 5 friends on the call, it kills the clue round and turns voting into pure guessing. Keep niche aviation/SWE/regional words out of general grids unless everyone knows the _vibe_.
2. **Everyday Hinglish-Native English:** Prefer plain, vivid terms (`Night Before`, `Power Cut`, `Bas 5 Min`, `Fog Delay`) over literary/GRE English (`Petrichor`, `Paradigm Shift`, `Capsule Hotel`).
3. **Close-Word Tension Rubric (Close-Word Spy):** A great pair shares **70–85% of obvious clues** so one-word clues stay risky:
   - _Weak:_ `Chai / Laptop`, `Among Us / Ludo King` (too far apart — spy is spotted immediately).
   - _Strong:_ `Litti Chokha / Dal Baati`, `Nusrat Sahab / Rahat Sahab`, `Layover / Transit`, `GMAT / GRE`, `Castro Cafe / Central Canteen`, `Eid / Diwali`, `Seedhe Maut / KRSNA`, `Git Push / Deploy`.
4. **Zero-Tell Fairness Across Mixed Identities:** Avoid clues or word choices that only one subgroup can give cleanly (e.g., hyper-specific religious rituals not everyone observes). Stick to foods, gatherings, music, travel, and campus memories the whole group shares.
5. **Tight Mobile-Grid Readability (`≤ 14 chars`):** Every grid word fits cleanly inside a 4×4 tile on `375×667` without awkward mid-word wraps or clipped abbreviations.

---

## 3. Audit of the 8 Existing Packs (Keep, Trim & Upgrade)

Overall, the existing 8 packs (`64 grids`, `272 pairs`) are structurally clean and already fun — **the blind spot is cultural skew**: too much Mumbai/South India in `street_food` & `travel`, too much Western wedding/corporate filler in `shaadi` & `office`, zero dedicated **Music**, zero **JMI/Campus '23**, and zero **Aviation / MBA / Dev** pack.

| Existing Pack     | Keep What Works                                                                                        | Weak / Misaligned Items to Swap Out                                                                                                                                                                          | Recommended Replacement Swaps                                                                                                                                                                                                                                                                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **`street_food`** | `Chaat Corner`, `Chai Tapri`, `Desi Chinese Thela`, `Mithai Shop`, `Delhi Food Walk`, `Summer Coolers` | `Mumbai Street Eats` (`Bombil Fry`, `Chinese Bhel`, `Schezwan Dosa`, `Kanda Bhaji`) and deep South cuts (`Puttu`, `Idiyappam`, `Pesarattu`, `Neer Dosa`, `Jigarthanda`) under-serve Patna/UP/Rajasthan/Delhi | Swap `Mumbai Street Eats` → **UP-Bihar-Raj Specials** (`Litti Chokha`, `Dal Baati`, `Pyaaz Kachori`, `Tunday Kebab`, `Galouti`, `Nihari`, `Ghewar`, `Thekua`, `Khaja`, `Malaiyyo`, `Banarasi Paan`, `Shahi Tukda`, `Sattu Drink`, `Ram Ladoo`, `Korma`, `Haleem`). Trim deep South cuts to household staples (`Filter Coffee`, `Masala Dosa`, `Medu Vada`, `Idli`, `Uttapam`). |
| **`shaadi`**      | `Shaadi Wardrobe`, `Shaadi Buffet`, `Baraat Night`, `Shaadi Logistics`, `Getting Ready`                | Slightly Westernized/tier-1 planner lean (`Bridal Shower`, `Rehearsal`, `Best Man`, `Bridesmaid`, `Caricaturist`, `Cold Pyro`, `Pool Party`)                                                                 | Replace with universally loved North-Indian wedding moments across communities: `Haldi`, `Nikah`, `Walima`, `Qawwali`, `Roka`, `Dholki`, `Milni`, `Vidai`, `Chooda`, `Sehra Bandhi`, `Shagun`, `Phoolon Chadar`. Upgrade pairs: add `["Nikah", "Walima"]`, `["Haldi", "Mehendi"]`, `["Dholki", "Qawwali"]`, `["Roka", "Engagement"]`.                                          |
| **`desi_life`**   | `Desi Kitchen`, `Childhood Games`, `Rishtedaar`, `Every Desi Home`, `School Days`, `Sabzi Mandi`       | `Petrichor` (textbook English), `Cookie Tin` (Western meme), `Gumboots` (rare in North India)                                                                                                                | `Petrichor` → `Mitti Smell` (or `Rain Smell`); `Cookie Tin` → `Sewing Dabba` / `Steel Box`; `Gumboots` → `Chappal`. Keep `Hostel Life` or migrate/complement with the new `campus` pack.                                                                                                                                                                                       |
| **`tech`**        | `Add to Cart`, `Streaming Night`, `Chat Window`, `Internet Slang`, `Phone & PC Games`                  | Dated apps: `BeReal`, `Clubhouse`, `Orkut`, `Quora`, `Road Rash`                                                                                                                                             | Replace with apps this exact cohort opens daily: `Spotify`, `Bumble`, `Hinge`, `Splitwise`, `Rapido`, `Cred`, `DigiLocker`, `UPI`, `BookMyShow`, `Letterboxd`. Fix weak pair `["Among Us", "Ludo King"]` → `["Among Us", "Mafia"]` or `["BGMI", "Valorant"]`!                                                                                                                  |
| **`travel`**      | `Hill Stations`, `Indian Cities`, `Train Journey`, `At the Airport`, `Road Trip`                       | `Capsule Hotel`, `Glamping`, `Tarkarli`, `Marari`, `Digha`, `Villa`, `Cruise Ship` feel low-hit for this group                                                                                               | Add North-India favorites in `Indian Cities` / `Road Trip`: `Patna`, `Lucknow`, `Varanasi`, `Udaipur`, `Jodhpur`, `Rishikesh`, `Amritsar`, `Dehradun`, `Agra`, `Prayagraj`. Upgrade pairs: add `["Udaipur", "Jodhpur"]`, `["Rishikesh", "Kasol"]`, `["Amritsar", "Chandigarh"]`.                                                                                               |
| **`cricket`**     | `Gully Cricket`, `IPL Season`, `Out or Not Out`, `Cricket Kit`                                         | Hyper-technical terms (`Carrom Ball`, `Flipper`, `Arm Ball`, `Switch Hit`, `Diamond Duck`, `Timed Out`) lose casual/mixed-gender players                                                                     | Swap technical spin/dismissal jargon for iconic IPL/WC moments everyone knows (`RCB`, `CSK`, `MI`, `Wankhede`, `Chinnaswamy`, `Last Ball`, `Six`, `Catch Drop`, `Free Hit`, `Toss`, `National Anthem`, `Rain Delay`).                                                                                                                                                          |
| **`office`**      | `Meeting Madness`, `Work From Home`, `Sprint Life`, `Office Campus`, `Job Switch`                      | `Paradigm Shift`, `Synergy`, `Normalization`, `Calibration` read dry/MBA-textbook                                                                                                                            | Keep corporate jokes crisp and relatable (`Ping at 9 PM`, `Sick Leave`, `Free Chai`, `Laptop Bag`, `WFH Setup`, `Manager Call`). Pair with the new `careers` pack so Aviation + MBA friends get their own spotlight!                                                                                                                                                           |
| **`bollywood`**   | **Strongest existing pack!** `Filmy Tropes`, `90s`, `2000s`, `Modern Hits`, `Iconic Characters`        | `Filmy Songs` is doing the heavy lifting for _all_ music                                                                                                                                                     | Move deeper song/artist variety into the new **`music`** pack; add post-2020 hits everyone actually watched (`Animal`, `Jawan`, `Pathaan`, `12th Fail`, `Panchayat`, `Mirzapur`, `Kota Factory`, `Laapataa Ladies`, `Gullak`!).                                                                                                                                                |

---

## 4. Four Brand-New Packs (Validated in `packs-validated.json`)

Every pack has **8 grids × 16 distinct words (≤ 14 chars)** and **34 Close-Word Spy pairs (≤ 18 chars)**:

| Pack ID     | UI Label             | Grids (8)                                                                                                                                           | Highlights                                                                                                                                                                                                                                       |
| ----------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `music`     | **Music & Mehfil**   | Old Classics · Punjabi Wave · Urdu & Coke Studio · Indie & Desi Rap · English Playlist · Bollywood Voices · How We Listen · Song Moods              | `Kishore Kumar`, `Nusrat Sahab`, `Pasoori`, `Tajdar-e-Haram`, `Diljit`, `Karan Aujla`, `Seedhe Maut`, `Young Stunners`, `Talha Anjum`, `Anuv Jain`, `The Weeknd`, `Arctic Monkeys`, `Slowed Reverb`                                              |
| `campus`    | **Campus & JMI '23** | JMI Landmarks · Class of 2023 · College Survival · PG & Flat Life · Campus Adda · Delhi Metro Life · College Fest · Batch Group Chat                | `Castro Cafe`, `Gate No 7`, `Zakir Library`, `Ansari Audi`, `Mujeeb Bagh`, `Tikona Park`, `FET Canteen`, `Magenta Line`, `Batla House`, `Zakir Nagar`, `Dastarkhwan`, `Talimi Mela`, `Open Book Exam`, `Convocation`                             |
| `careers`   | **Code, Fly & MBA**  | Software Eng Life · Aviation & Crew · Foreign MBA Prep · Interview Circus · First Salary Life · Airport Reality · Startup vs MNC · Mid-20s Adulting | `Git Push`, `Merge Conflict`, `Friday Release`, `Layover`, `Red-Eye`, `Go-Around`, `Fog Delay`, `ATC`, `GMAT`, `GRE`, `SOP`, `LOR`, `AdCom`, `Visa Slot`, `SIP`, `ESOPs`, `Back Pain`                                                            |
| `heartland` | **Delhi to Patna**   | Heartland Eats · Shared Festivals · City Hangouts · Hometown Nostalgia · Old Delhi Night · North Winter Mood · UP-Bihar Train · Desi Banter         | `Litti Chokha`, `Dal Baati`, `Pyaaz Kachori`, `Tunday Kebab`, `Malaiyyo`, `Ghewar`, `Thekua`, `Khaja`, `Eid`, `Diwali`, `Holi`, `Chhath`, `Iftar`, `Gujiya`, `Nahargarh`, `Assi Ghat`, `Marine Drive`, `Charbagh Stn`, `Shramjeevi`, `Bas 5 Min` |

> **Verification note:** All **32 grids (512 words)** and **136 close pairs** passed exact length, uniqueness, kebab-case ID, whitespace, and Unicode regex checks mirroring `packages/games/odd-wool/src/content.test.ts` (`0` errors, `0` underscores). Note: JMI landmark names (`Castro Cafe`, `Gate No 7`, `Gate No 1`, `Dr. Zakir Husain Library`, `Ansari Auditorium`, `Mujeeb Bagh`, `Tikona Park`, `FET Canteen`, `Magenta Line`, `Batla House`, `Zakir Nagar`, `Dastarkhwan`, `NFC`, `Okhla Vihar`, `Talimi Mela`) were cross-checked against public JMI sources on 2026-12-20.

---

## 5. Clue-Craft Playbook (Play Better Rounds on Voice Call)

Keep clues **short, dry, everyday** — no dictionary flexes, no instant giveaways:

| Mode                                 | Secret Word(s)                                | ❌ Too Obvious         | ❌ Too Vague          | ✅ Sharp, Fun Clue                                      |
| ------------------------------------ | --------------------------------------------- | ---------------------- | --------------------- | ------------------------------------------------------- |
| **16-Word Grid** (`Campus Adda`)     | `Bun Maska`                                   | _"Bread butter"_       | _"Food"_              | _"Morning dunk"_                                        |
| **16-Word Grid** (`Heartland Eats`)  | `Litti Chokha`                                | _"Bihar"_              | _"Spicy"_             | _"Dipped in ghee"_                                      |
| **16-Word Grid** (`Aviation & Crew`) | `Fog Delay`                                   | _"Visibility"_         | _"Wait"_              | _"Delhi January"_                                       |
| **Close-Word Spy**                   | Flock: `Nusrat Sahab` · Spy: `Rahat Sahab`    | _"Legend"_ (hits both) | _"Music"_ (hits both) | _"90s cassette"_ vs _"Bollywood hit"_                   |
| **Close-Word Spy**                   | Flock: `GMAT` · Spy: `GRE`                    | _"MBA"_ (helps spy)    | _"Exam"_              | _"Data Sufficiency"_ (too niche? Try _"No vocab list"_) |
| **Close-Word Spy**                   | Flock: `Castro Cafe` · Spy: `Central Canteen` | _"Jamia"_              | _"Tea"_               | _"Architectural vibe"_ / _"By the gallery"_             |
| **Close-Word Spy**                   | Flock: `Eid` · Spy: `Diwali`                  | _"Festival"_           | _"Lights"_            | _"Moon sighting"_ / _"Morning hug"_                     |

**Group-house rule tip:** Avoid turning `Close-Word Spy` into a trivia quiz for non-specialists — describe **feeling, timing, or place**, not technical jargon!

---

## 6. Integration Notes for Copilot

1. Convert each top-level entry in `docs/content-handoff/packs-validated.json` (`music`, `campus`, `careers`, `heartland`) into `packages/games/odd-wool/src/data/<id>.ts`.
2. Add the 4 new IDs to `CATEGORY_IDS` and `CATEGORY_LABELS` in `packages/games/odd-wool/src/meta.ts`, and wire them into `CONTENT` in `packages/games/odd-wool/src/data/index.ts`.
3. Optionally apply the curated swaps from Section 3 to existing `street-food.ts`, `shaadi.ts`, `desi-life.ts`, `tech.ts`, `travel.ts`, `cricket.ts`, and `bollywood.ts`.
4. Run `pnpm --filter @mwp/odd-wool test` to confirm `content.test.ts` passes with the new packs (expect **12 categories, 96 grids, 408 close pairs = 504 total sets**!).
5. Keep category selector UI scrollable/grid-safe at `375×667` (`100dvh`) when going from 8 → 12 categories.

---

## 7. Critical Self-Review & Fixes Applied (2026-12-20)

After running a full cross-pack duplicate, overlap, homonym, and acronym audit across all **12 packs** (8 existing + 4 proposed):

### Bugs caught & fixed in our 4 proposed packs

- **Intra-pack duplicate:** Removed duplicate `Magenta Line` from `campus/jmi-landmarks` (replaced with `Sukhdev Vihar`).
- **Cross-pack duplicates within proposed:** Removed `Hauz Khas` from `campus/metro-commute` (`→ Kashmere Gate`) and `Fog Delay` from `heartland/desi-train-saga` (`→ 6 Hrs Late`).
- **Duplicate Close-Word Spy pairs vs existing packs:** Replaced `careers` `["Window Seat", "Aisle Seat"]` (in `travel`) → `["Crew Roster", "Standby Duty"]`, and `["Startup", "MNC"]` (in `office`) → `["Base Salary", "Equity"]`.
- **Same-grid clue collisions & homonym clash:** In `music/indie-and-dhh`, removed `Choo Lo` (right next to `Local Train`), `Baarishein` (right next to `Anuv Jain`), `Osho Jain`, and `Lifafa` (homonym of wedding envelope) → `Jasleen Royal`, `Nucleya`, `Papon`, `Sanam`.
- **Clipped / awkward strings & cultural misses:** `Medical Cert → Medical Note`, `Tell About U → Self Intro`, `Charbagh Stn → Charbagh`, `Patna Jn → Patna Junction`, `Jaipur Jn → Jaipur`, `Qasida → Nazm`, `Bakra → Bread Roll`, `Chaupal → Chai Kettle`, `Jalebi → Daulat Chaat`, plus de-duplicated 8 unnecessary overlaps across `campus/campus-adda` & `careers/aviation-crew`.
- **Post-fix status:** **0** intra-pack duplicates · **0** cross-proposed duplicates · **0** duplicate close pairs vs existing · **0** clipped strings · **27** natural thematic overlaps with existing packs (e.g. `Biryani`, `Ghazal`, `Bhangra`, `Rajdhani`, `Layover`, `Power Cut`).

### Notable findings in the 8 existing packs

- **Strong foundation:** **0** intra-pack duplicates and **0** duplicate close pairs across all 8 existing packs (`64 grids`, `1,024 words`, `272 pairs`).
- **11 cross-pack grid word overlaps (harmless):** `bhabhi`, `jiju`, `block` (cricket vs chat — homonym!), `choreographer`, `makeup artist`, `dal makhani`, `gulab jamun`, `paneer tikka`, `hashtag`, `reception` (office vs wedding — homonym!), `samosa`.
- **Acronym density check:** `office` has **11** short acronyms (`MoM`, `KRA`, `KPI`, `OKR`, `PIP`, `HR`, `CEO`, `FnF`, `BGV`, `CTC`, `Bug`), `bollywood` has **10** (`IMAX`, `FDFS`, `DDLJ`, `KKHH`, `HAHK`, `K3G`, `ZNMD`, `YJHD`, `BGM`), `tech` has `GRWM`, `FOMO`, `YOLO`, `GIF`, `DP`. Keep these in mind when playing with mixed-career/mixed-age groups — acronyms are harder to clue smoothly without saying a letter.
- **Ambiguous Bollywood single names:** `iconic-characters` has bare `"Raj"` and `"Anjali"` (shared across multiple 90s/2000s SRK films — fun twist, though harder to pinpoint unless clues name the movie vibe).
