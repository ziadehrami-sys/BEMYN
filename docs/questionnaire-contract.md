# Hair ID questionnaire: the protected contract

Version 2.0 changes how questions are worded and presented. It does not change what they
measure. This file records the decision system as it runs in production (bank snapshot
`scripts/fixtures/question-bank.production-2026-12-04.json`, commit ae70f72) and how
equivalence is checked.

Run `npx tsx scripts/test-questionnaire-equivalence.ts` after any change to
`data/question-bank.json`. It must end with *Questionnaire is equivalent to production, plus the approved hijab change.*

## What decides the result

Only these fields are read by the engine. They are frozen:

- question `id`, `dimension`, `effort_seconds`, `decisive`, `is_microtest`, `sort`, `active`
- option `id` and its `likelihoods` per dimension

Wording (`prompt_*`, `help_*`, `label_*`) is presentation only. It is copied into the
evidence notes shown on the result page, and nothing else.

## How the engine works (src/lib/engine)

1. **Dimensions and classes.** scalp O/B/D · hijab 1/0 · texture S/W/C · thickness 1/2/3 ·
   porosity 1/2 · damage 0/1/2. Every class starts equally likely.
2. **Evidence.** Each answer multiplies the classes of each dimension it touches by the
   option's likelihoods (answers and tests at full reliability; voice and photo evidence
   tempered by the admin's source reliability settings).
3. **"Not sure" answers** (`unsure`, `later`, `No thread nearby`) carry equal likelihoods for
   every class, so they add no evidence. They never route to a category.
4. **No fixed branching.** The next question is chosen adaptively:
   conflicting dimensions first (decisive questions favoured), then the stage order
   Root (scalp, hijab) → Strand (texture, thickness, porosity) → Story (damage), then
   expected information gain ÷ √effort. A question is never asked twice.
5. **Stop rule.** A dimension is settled at 95% confidence (`confidence_threshold`).
   The fitting ends when all six are settled or no question can add information.
   `soft_cap_questions` is 0, so no "best estimate" button appears.
6. **Hair ID.** `<scalp><1 if hijab> <texture><thickness> P<porosity> D<damage>`,
   for example `O1 C2 P1 D0`. 324 identities.
7. **Products** (`id_mappings`, highest priority first, one SKU per product kind):
   shampoo by scalp + hijab, the repair version for D2; conditioner by texture + porosity,
   the light version for thickness 1.

## Wording changes in Version 2.0

| Question | Dimension | Effort | Production wording | Version 2.0 wording | Option ids (unchanged) |
|---|---|---|---|---|---|
| `hijab_cover` (now yes/no, see Approved changes) | hijab | 4s · decisive | Do you wear hijab? | Do you wear hijab? | `daily` · `sometimes` · `no` |
| `scalp_day_after` | scalp | 8s | Picture the day after you wash your hair. How does your scalp feel? | The day after washing, your scalp feels… | `tight` · `fresh` · `greasy` · `unsure` |
| `scalp_greasy_when` | scalp | 6s | Be honest, no dry shampoo: when do your roots start to look greasy? | Without dry shampoo, when do your roots start to look greasy? | `same_day` · `day2` · `day3` · `rarely` |
| `scalp_tissue_test` | scalp | 20s · test · decisive | Up for a quick test? The morning after washing, press a clean tissue on the top of your scalp for five seconds. What do you see? | Optional quick check: the morning after washing, press a tissue on your scalp for 5 seconds. What do you see? | `oil_marks` · `faint` · `nothing_tight` · `later` |
| `scalp_flakes` | scalp | 6s | And if you ever get flakes, what are they like? | If you ever get flakes, what are they like? | `none` · `oily` · `dry` |
| `texture_air_dry` | texture | 6s | When your hair dries on its own, no products and no styling, it… | Left to dry on its own, your hair is… | `straight` · `wavy` · `curly` · `unsure` |
| `texture_strand_shape` | texture | 15s · test · decisive | Try this: hold one long strand at the root and let it hang. What shape does it make? | Let one long hair hang from your fingers. What shape is it? | `line` · `s_bend` · `spiral` |
| `thickness_roll` | thickness | 15s · test · decisive | Now roll a single strand between your thumb and finger. What do you feel? | Roll one hair between your fingers. Can you feel it? | `barely` · `feel` · `wiry` |
| `thickness_thread` | thickness | 12s · test | If there's a sewing thread nearby, hold a strand next to it. Your hair looks… | Next to a sewing thread, one hair looks… | `thinner` · `similar` · `thicker` · `unsure` |
| `thickness_self` | thickness | 4s | How would you describe each strand of your hair? | Each single hair on your head is… | `fine` · `medium` · `coarse` |
| `thickness_rich_products` | thickness | 6s | When you use a rich conditioner or an oil, your hair… | After a rich conditioner or an oil, your hair… | `flat` · `nice` · `wants_more` |
| `porosity_wetting` | porosity | 8s | In the shower, how does your hair take the water? | In the shower, water on your hair… | `resists` · `normal` · `instant` · `unsure` |
| `porosity_drying` | porosity | 8s | And after washing, how does it dry? | After washing, your hair dries… | `slow` · `normal` · `fast_rough` |
| `porosity_spray_test` | porosity | 20s · test · decisive | Quick one: mist a dry section of hair with water. After a few seconds, the water… | Optional quick check: spray a little water on dry hair. After a few seconds, the water… | `beads` · `slow` · `instant` |
| `porosity_humidity` | porosity | 5s | On humid days, or after a hot shower, your hair… | On humid days, your hair… | `same` · `little` · `lots` |
| `damage_chemical` | damage | 8s | In the last six months, what has your hair been through? | In the last six months, your hair has had… | `nothing` · `colour` · `bleach` |
| `damage_heat` | damage | 5s | How often do the heat tools come out? Dryer, straightener, curling iron… | Dryer, straightener or curling iron: how often? | `rarely` · `weekly` · `daily` |
| `damage_ends` | damage | 10s · test · decisive | Look at your ends in good light. They're… | The ends of your hair are… | `healthy` · `some` · `thin` |
| `damage_breakage` | damage | 5s | Do you spot short broken hairs on your brush, your clothes or around your hairline? | Short broken hairs on your brush or clothes? | `no` · `some` · `lots` |

What changed and why:

- Shorter prompts that describe an everyday moment (the day after washing, the shower,
  humid days) instead of asking her to diagnose her hair.
- Options cut to a few words each, one idea per option.
- The three at-home tests (tissue, thread, water spray) are labelled *optional quick check*
  with a one-line help. Two already had a skip option (`later`, `unsure`).
- Short help lines where a word could be misread ("one hair, not how much hair you have").
- Arabic rewritten to say the same thing in natural Jordanian Arabic, not translated word
  for word.
- Visual answer cards (simple line drawings) for texture, strand shape, the thread
  comparison, the water spray and the ends. Presentation only; the option ids are the same.

## Approved changes (founder, 2026-12-06)

These change the contract on purpose. The test compares against
`scripts/fixtures/question-bank.approved-2026-12-06.json` (production plus these changes)
and separately proves that nothing else moved.

1. **Hijab is yes or no.** `hijab_cover` now has two options, `daily` (label "Yes" / "آه")
   and `no`. "Sometimes" is removed: anyone who wears hijab answers yes.
   Likelihoods: yes → hijab 1: 0.98, hijab 0: 0.015 · no → hijab 1: 0.02, hijab 0: 0.985.
   One answer settles the hijab reading at over 95%, as before. Customers who answer yes or no
   get exactly the production Hair ID (tested on 1,000+ simulated customers).
   Migration: `migrations/007_routine_and_prices.sql`.
2. **The routine** (new `id_mappings` rules, one product per kind):
   - Leave-in (`LI-01`) for every customer: `* * * *`
   - Hijabi spray (`HJ-01`) when she wears hijab: `?1 * * *`
   - Hair mask (`MK-01`) for fine hair `* ?1 * *`, curly hair `* C? * *` or high damage `* * * D2`
   - Growth tonic (`GT-01`) has no rule; it is sold but never added automatically.
   Tested on all 324 Hair IDs.
3. **Prices (JOD):** shampoo 23 · conditioner 23 · hair mask 26 · leave-in 17 ·
   hijabi spray 17 · growth tonic 29.

4. **No optional at-home tests (2026-12-07).** `scalp_tissue_test` and `thickness_thread`
   are switched off (`active = false`), so no customer is asked to fetch a tissue or a
   thread. The thread comparison now sits in the help line of `thickness_self`, and the spray
   test no longer says "optional". Simulated on 2,000 realistic customers: about 1.4 fewer
   questions on average, readings right 87.2% → 85.9% (within simulation noise).
   Migration: `migrations/009_no_optional_tests.sql`.

## Approved changes (founder, 2026-12-07)

The baseline fixture is now `scripts/fixtures/question-bank.approved-2026-12-07.json`; `scripts/test-discovery.ts` covers the new rules.

1. **Confidence threshold 0.85** (was 0.95, under which nobody finished early).
2. **Clear vs tentative statements** (`src/lib/statements.ts`), EN and AR. A plain statement ("my hair is fine", "ما بلبس حجاب") is confirmed: it settles that reading, which is not asked again, and no photo can outvote it. A hedged one ("I think…", "يمكن…") is tentative and the reading is still asked. Negation is read only next to the words it negates, including "و/ف + ما/مش".
3. **Chemical treatments.** Bleach, keratin, relaxer or chemical straightening (picked in `damage_chemical`, or mentioned in a voice note or typed note) leads to exactly one follow-up, `damage_after_treatment`: all → D2-leaning, some → D1, no → D0 with the history kept. No extra general damage question is asked after it. A treatment no longer sets porosity.
4. **Porosity** is shown as Low or Medium to high. `porosity_humidity` (frizz) is off, so frizz alone never sets porosity. Below the threshold the result page marks the reading "likely".
5. **Shedding.** Everyone is asked `shed_more` once, near the end. "Yes" leads to `shed_pattern`. Full-length strands or a mix (or a Length/Volume goal) adds the Growth Serum, explained as cosmetic care and never as diagnosing or treating hair loss. Short snapped pieces lean toward repair (damage).
6. **Routine and offers** (`src/lib/routine.ts`, `src/lib/bundles.ts`). Mask for fine, curly or D2 hair. One leave-in, unless she wears hijab and needs the full routine: then the Hijabi Leave-In is the 5th product. Without a mask, the Hijabi Leave-In replaces the regular leave-in, so there is never a duplicate. 4 products = 70 JOD, 5 = 80 JOD, anything else at its catalog price. The same function prices the result page, the cart (live as items are unticked) and the order API.

## Founder review (2026-12-07, evening)

Fixture: `scripts/fixtures/question-bank.approved-2026-12-07-review.json` (migration 012).

1. Hijab is asked after a scalp question, never first (`after: scalp`).
2. Scalp: one plain question ("The day after washing, how does your scalp feel?"). The dry-shampoo question is off.
3. Porosity: the two easiest questions (water in the shower, how it dries). The water-spray test is off.
4. "Do you see short broken hairs on your brush or clothes?"
5. Treatments: choose all that apply (colour, highlights, henna, bleach, keratin, relaxer, chemical straightening). The strongest one counts. Bleach, keratin, relaxer or straightening leads to one human follow-up: "Mm, OK. Hair that's been through that often gets dry and frizzy, and loses its shine. Sound familiar?" Yes → damaged (high), some → moderate, no → healthy with the history kept. Colour, highlights or bleach leads to "What colour is your hair now?", which is kept for our records and changes no reading.
6. Shedding: the yes/no gate is gone. Everyone is asked once: "When you wash or brush your hair, do you see full-length hairs or half hairs?" Full-length or both → Growth Serum.
7. No scents, no free-text hair questions (her name stays). Checkout asks for email instead of street; the courier calls for the address.

## Founder rules: treatments and prices (2026-12-07, night)

- Bleach, relaxer, chemical straightening or keratin: never "no damage" (at least medium), whatever she answers next (migration 013).
- "Yeah, I agree" (dryness, frizz, lost shine) after one of them: severe damage, and porosity is set to high outright (the option `sets: { porosity: '2' }`, a confirmed statement that also stops the porosity questions).
- "Some of these": medium to severe, leaning severe. "No": medium, with the history kept.
- Every routine includes the leave-in; with hijab the scalp care comes as well.
- Prices (`src/lib/bundles.ts`): the hijab scalp care is a free gift with 3 or more other products and is not counted; 4 products cost 70 JOD; 5 or more cost 80 JOD (the full haircare journey); with 3 products she is offered one more for 70 JOD in total. Her order can hold only her own shampoo and conditioner plus the add-ons (mask, leave-in, serum).

## Founder review (2026-12-08)

- Heat: everyone is asked which heat tools she uses (choose all), then how often (migration 014). Daily or most-days heat is named in her identity paragraph.
- "Make it even more exact": on the result page, any reading below 80% offers up to four more questions on just those readings (target 95%); the Hair ID and routine are then recomputed (migration 015, `refine`).
- Quick order: she sets the six readings herself; they count as plain statements, so no questions are asked; she then gives her name and goals (migration 016).
- The hijab product is renamed Hijab Scalp Care (migration 017); the mask and leave-in are made to her Hair ID; scalp care and Growth Serum are the same for everyone.

## Proposals for review (not implemented)

These would change the contract, so they are flagged instead of made:

0. **Lower the stop rule from 95% to 85% confidence** (admin setting `confidence_threshold`).
   With realistic answers almost no customer reaches 95% on all six readings, so nearly
   everyone answers every useful question (about 15). At 85%: about 12.6 questions, the same
   share of readings right (simulated on 2,000 customers).
1. **`porosity_spray_test` has no skip option.** The engine only asks it when it is the
   most useful remaining question, but a customer without a spray bottle has to guess.
   Proposal: add a `later` option with equal likelihoods (adds no evidence), like the
   tissue test.
2. **Replace the three tests with everyday questions.** For example, swap the tissue test
   for "By the evening of wash day, your roots look…". This would measure something
   different (appearance rather than oil on a tissue), so it needs new likelihoods agreed
   by the formulation team before it could replace the test.
3. **`thickness_self` asks her to judge her own strand.** It is kept, with a help line.
   A visual comparison card could replace it, with the same likelihoods, once photographed
   reference strands exist.

## Option likelihoods (frozen)

| Question | Option | Version 2.0 label | Likelihoods |
|---|---|---|---|
| `hijab_cover` | `daily` | Yes, most days | hijab: 1=0.65, 0=0.005 |
| `hijab_cover` | `sometimes` | Sometimes | hijab: 1=0.33, 0=0.01 |
| `hijab_cover` | `no` | No | hijab: 1=0.02, 0=0.985 |
| `scalp_day_after` | `tight` | Tight, itchy or a bit flaky | scalp: O=0.03, B=0.1, D=0.7 |
| `scalp_day_after` | `fresh` | Comfortable and fresh | scalp: O=0.1, B=0.75, D=0.2 |
| `scalp_day_after` | `greasy` | Already a little greasy | scalp: O=0.8, B=0.12, D=0.03 |
| `scalp_day_after` | `unsure` | Not sure | scalp: O=0.05, B=0.05, D=0.05 |
| `scalp_greasy_when` | `same_day` | Same day | scalp: O=0.55, B=0.05, D=0.02 |
| `scalp_greasy_when` | `day2` | Day two | scalp: O=0.35, B=0.25, D=0.05 |
| `scalp_greasy_when` | `day3` | Day three or later | scalp: O=0.08, B=0.55, D=0.25 |
| `scalp_greasy_when` | `rarely` | Rarely, it feels dry first | scalp: O=0.02, B=0.15, D=0.68 |
| `scalp_tissue_test` | `oil_marks` | Clear oil marks | scalp: O=0.85, B=0.1, D=0.02 |
| `scalp_tissue_test` | `faint` | A faint mark, or nothing | scalp: O=0.12, B=0.75, D=0.18 |
| `scalp_tissue_test` | `nothing_tight` | Nothing, and my scalp feels tight | scalp: O=0.03, B=0.15, D=0.8 |
| `scalp_tissue_test` | `later` | Skip for now | scalp: O=0.1, B=0.1, D=0.1 |
| `scalp_flakes` | `none` | I don't get flakes | scalp: O=0.45, B=0.8, D=0.3 |
| `scalp_flakes` | `oily` | Bigger, yellowish, stuck to the scalp | scalp: O=0.45, B=0.08, D=0.05 |
| `scalp_flakes` | `dry` | Small, white, fall easily | scalp: O=0.1, B=0.12, D=0.65 |
| `texture_air_dry` | `straight` | Straight | texture: S=0.85, W=0.12, C=0.02 |
| `texture_air_dry` | `wavy` | Wavy | texture: S=0.12, W=0.78, C=0.12 |
| `texture_air_dry` | `curly` | Curly or coily | texture: S=0.02, W=0.1, C=0.86 |
| `texture_air_dry` | `unsure` | Not sure, I always style it | texture: S=0.1, W=0.1, C=0.1 |
| `texture_strand_shape` | `line` | A straight line | texture: S=0.85, W=0.1, C=0.02 |
| `texture_strand_shape` | `s_bend` | A soft S | texture: S=0.12, W=0.8, C=0.13 |
| `texture_strand_shape` | `spiral` | A spiral or zig-zag | texture: S=0.02, W=0.1, C=0.85 |
| `thickness_roll` | `barely` | Barely | thickness: 1=0.8, 2=0.15, 3=0.03 |
| `thickness_roll` | `feel` | Yes, soft and smooth | thickness: 1=0.17, 2=0.7, 3=0.2 |
| `thickness_roll` | `wiry` | Yes, strong and a little wiry | thickness: 1=0.03, 2=0.15, 3=0.77 |
| `thickness_thread` | `thinner` | Thinner | thickness: 1=0.75, 2=0.25, 3=0.05 |
| `thickness_thread` | `similar` | About the same | thickness: 1=0.2, 2=0.6, 3=0.3 |
| `thickness_thread` | `thicker` | Thicker | thickness: 1=0.05, 2=0.15, 3=0.65 |
| `thickness_thread` | `unsure` | No thread nearby | thickness: 1=0.1, 2=0.1, 3=0.1 |
| `thickness_self` | `fine` | Fine | thickness: 1=0.6, 2=0.25, 3=0.15 |
| `thickness_self` | `medium` | Medium | thickness: 1=0.3, 2=0.55, 3=0.3 |
| `thickness_self` | `coarse` | Thick | thickness: 1=0.1, 2=0.2, 3=0.55 |
| `thickness_rich_products` | `flat` | Goes flat or greasy | thickness: 1=0.65, 2=0.25, 3=0.1; porosity: 1=0.55, 2=0.15 |
| `thickness_rich_products` | `nice` | Loves it | thickness: 1=0.25, 2=0.5, 3=0.35; porosity: 1=0.3, 2=0.35 |
| `thickness_rich_products` | `wants_more` | Drinks it up, wants more | thickness: 1=0.1, 2=0.25, 3=0.55; porosity: 1=0.15, 2=0.5 |
| `porosity_wetting` | `resists` | Sits on top at first | porosity: 1=0.7, 2=0.1 |
| `porosity_wetting` | `normal` | Soaks in normally | porosity: 1=0.25, 2=0.35 |
| `porosity_wetting` | `instant` | Soaks in straight away | porosity: 1=0.05, 2=0.55 |
| `porosity_wetting` | `unsure` | Never noticed | porosity: 1=0.1, 2=0.1 |
| `porosity_drying` | `slow` | Slowly, products feel heavy | porosity: 1=0.7, 2=0.12 |
| `porosity_drying` | `normal` | Normally, stays soft | porosity: 1=0.25, 2=0.28 |
| `porosity_drying` | `fast_rough` | Fast, then rough or frizzy | porosity: 1=0.05, 2=0.6 |
| `porosity_spray_test` | `beads` | Sits in drops on top | porosity: 1=0.8, 2=0.08 |
| `porosity_spray_test` | `slow` | Soaks in slowly | porosity: 1=0.17, 2=0.3 |
| `porosity_spray_test` | `instant` | Disappears at once | porosity: 1=0.03, 2=0.62 |
| `porosity_humidity` | `same` | Stays the same | porosity: 1=0.6, 2=0.2 |
| `porosity_humidity` | `little` | Frizzes a little | porosity: 1=0.3, 2=0.35 |
| `porosity_humidity` | `lots` | Puffs up a lot | porosity: 1=0.1, 2=0.45 |
| `damage_chemical` | `nothing` | Nothing, it's natural | damage: 0=0.8, 1=0.15, 2=0.03; porosity: 1=0.5, 2=0.25 |
| `damage_chemical` | `colour` | Colour, henna or highlights | damage: 0=0.12, 1=0.55, 2=0.25; porosity: 1=0.35, 2=0.4 |
| `damage_chemical` | `bleach` | Bleach, keratin, relaxer or perm | damage: 0=0.03, 1=0.25, 2=0.7; porosity: 1=0.15, 2=0.6 |
| `damage_heat` | `rarely` | Rarely or never | damage: 0=0.55, 1=0.3, 2=0.2 |
| `damage_heat` | `weekly` | Once or twice a week | damage: 0=0.3, 1=0.4, 2=0.3 |
| `damage_heat` | `daily` | Most days | damage: 0=0.15, 1=0.3, 2=0.5 |
| `damage_ends` | `healthy` | Smooth and even | damage: 0=0.75, 1=0.2, 2=0.05 |
| `damage_ends` | `some` | A bit split or rough | damage: 0=0.2, 1=0.6, 2=0.25 |
| `damage_ends` | `thin` | Thin, see-through, splitting | damage: 0=0.05, 1=0.2, 2=0.7 |
| `damage_breakage` | `no` | No | damage: 0=0.6, 1=0.35, 2=0.15 |
| `damage_breakage` | `some` | Some | damage: 0=0.3, 1=0.45, 2=0.35 |
| `damage_breakage` | `lots` | A lot | damage: 0=0.1, 1=0.2, 2=0.5 |

## 2026-12-08 (afternoon): psychology review, approved by the founder

- `damage_after_treatment`: kinder wording ("That's a lot of care for your hair…"); answers "Yes, that's my hair" / "A little" / "No, it's smooth and shiny". Same ids and rules: `all` still sets porosity 2 and severe damage.
- `thickness_self`: adds "Not sure" (`unsure`, flat likelihoods).
- `damage_breakage` is retired; `shed_pattern` now asks "On your brush or after washing, you mostly see…" (Full-length hairs / Short pieces that broke off / Both / Very little). Ids unchanged, so the Growth Serum rule still reads `full` and `mix`.
- After an answer that describes a problem, the fitting replies with a thank-you (`journey.reactions_hard`), never "Lovely" or "Perfect".
- Her Hair ID and its six readings are shown before she is asked for her mobile number.
- Migration: `018_psychology_review.sql`.
