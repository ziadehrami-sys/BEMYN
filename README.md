# bemyn — website, Hair ID engine and admin

Personalised haircare for Jordan first, then KSA, the GCC and Iraq. A customer gets a **Hair ID**, for example `O1 C2 P1 D1`, from a voice note, guided photos and the fewest questions needed. The Hair ID decides her shampoo and conditioner.

| Token | Meaning | Classes |
|---|---|---|
| `O1` | Scalp + hijab | O oily · B balanced · D dry; `1` = covered hair (incl. "sometimes"), no digit = uncovered |
| `C2` | Texture + strand thickness | S straight · W wavy · C curly (coily folded in) × 1 fine · 2 medium · 3 thick |
| `P1` | Porosity | 1 low–medium · 2 medium–high |
| `D1` | Damage | 0 none · 1 low–medium · 2 medium–severe |

That is 324 possible identities.

---

## Run it on Replit (from GitHub)

1. In Replit: **Create → Import from GitHub** and pick this repo.
2. Add **PostgreSQL** from the Tools panel. `DATABASE_URL` is set for you.
3. In **Secrets**, add at least:
   - `APP_SECRET` (a long random string)
   - `SITE_URL` (for example `https://bemyn.replit.app`, later your domain)
   - `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` (12+ characters), `SEED_ADMIN_NAME`
   - `CRON_SECRET`
4. In the Shell, run:
   ```bash
   npm install
   npm run setup        # creates the tables, then seeds questions, placeholder products, rules, SEO and your Super Admin
   npm run test:engine  # engine checks + a simulation of 2,000 customers
   npm run dev
   ```
5. Open `/en` for the site, `/ar` for Arabic and `/admin` for the admin panel.
6. Deploy with **Deploy → Autoscale**. The build runs migrations automatically, as set in `.replit`.
7. Schedule the daily clean-up of expired photos and voice notes with a Replit Scheduled Deployment (or any cron):
   `curl -H "Authorization: Bearer $CRON_SECRET" https://<your-site>/api/cron/retention`

All other keys are optional. Without them the site still works on questions only. See `.env.example`.

| Secret | What it switches on |
|---|---|
| `ANTHROPIC_API_KEY` (+ `ANTHROPIC_MODEL`) | Reads voice transcripts and typed notes, and reads photos against the rubric |
| `OPENAI_API_KEY` | Speech-to-text for the voice note (Arabic dialects + English) |
| `PERFECTCORP_API_KEY` | Perfect Corp hair-type model on the front, right and left photos |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | Real SMS codes. Without Twilio, the phone number is captured unverified. `OTP_DEMO=true` shows the code on screen, for testing only |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Card payments. Needs a Stripe-supported entity (UK/UAE); Jordan-registered companies cannot use Stripe directly |

> **First build note:** this code was written in an environment without package-registry access, so it has not been through `next build` yet. The engine was tested by running it (`npm run test:engine`), the SQL was run against PostgreSQL 16, and every file was syntax- and type-checked against stub types. `next.config.mjs` sets `typescript.ignoreBuildErrors: true` so the first build is not blocked. After `npm install`, run `npm run typecheck`, fix anything it reports, then set that flag back to `false`.

---

## The customer journey

`/[locale]/hair-id`, mobile-first, English and Arabic (full RTL):

1. **Consent.** Analysis consent is required. Training consent is optional and separate.
2. **Voice note** (up to 2 minutes), with prompts showing what to talk about. She can type instead, or skip.
3. **Photos:** front, left 45° and right 45°, plus an optional scalp close-up. Before upload, the browser resizes each photo and checks it for darkness and blur.
4. **Adaptive questions** until every dimension reaches the confidence threshold (95% by default). Live confidence bars show progress.
5. **Personalise:** bottle name, age, goals, scent, and optional hormonal changes (restricted data).
6. **Phone + OTP** before the full result.
7. **Result:** the Hair ID with the evidence behind each letter, the matched products, a downloadable Hair ID card (1080×1350) and a referral code.
8. **Checkout:** one-time or subscription, cash on delivery, delivery fee and referral discount, all priced on the server.

## How the engine decides (`src/lib/engine`)

- Each dimension holds a probability distribution. Each piece of evidence (voice, photo, Perfect Corp, answer, at-home test) updates it with Bayes' rule.
- **Source reliability** (Admin → Settings) tempers weaker sources. A photo cannot settle porosity or strand thickness, so those always end with a question or a micro-test. This reflects the physical limits of a phone camera.
- **Next question** = highest expected information gain on the dimensions still below the threshold, divided by √(seconds it takes). When two sources disagree on a dimension, the engine first asks a *decisive* question for it.
- It stops when every dimension reaches the threshold, or when no remaining question would help. Anything below the threshold, any conflict, or a missing product rule puts the session in the **review queue**.
- **Corrections from review become training labels** for a future in-house model. Photos are kept for training only with the customer's consent.

### Simulation results (`npm run test:engine`, 2,000 truthful customers, questions only)

- Confidence is well calibrated: when a dimension reaches 95%, it is right 95–98% of the time.
- **Reaching 95% on all six dimensions through questions alone is rare.** Strand thickness and damage are the hardest to settle from self-report. On average 15–16 of the 19 questions get asked.
- Good photos and voice cut this down, but only for texture, scalp and damage.

Two levers to decide on with real data:

1. Lower `confidence_threshold`, or set `soft_cap_questions` (for example 6) to offer "continue with best estimate" plus team review.
2. Improve or add questions for thickness and damage in Admin → Questions. The weights are editable, and the simulation re-runs instantly.

## Admin (`/admin`)

| Area | What it does |
|---|---|
| Dashboard | Sessions, completion, AI-path share, average questions, leads, orders, revenue, subscribers, top Hair IDs |
| Leads | Search, filter, edit, add, CSV import, CSV export |
| Hair ID sessions / Review queue | Confidence and distribution per dimension, every piece of evidence, transcript, photos and voice (every view logged), override the final Hair ID |
| Orders | Status and payment updates, subscriptions due, CSV export |
| Questions | Edit wording (EN/AR), options, weights matrix, effort, decisive or micro-test flags; version history with restore |
| ID → product rules | Pattern rules such as `O1 * * D2 → SH-OH-R`, with a live tester |
| Products | SKUs, bilingual names and descriptions, size, price |
| Content | Every line of site copy in EN/AR, CSV import/export, FAQ items |
| SEO | Title, description, social image, noindex per page and language |
| Media library | Public site images |
| Users | 4 roles (Super Admin, Marketing/Content, Formulation/Hair ID, Orders/CS), invite, deactivate, reset password, sign out everywhere |
| Audit log | Every sign-in (including failed ones), change (before/after), export, and view of photos or health answers. Append-only: the database rejects edits and deletes. Filter and CSV export |
| Settings | Threshold, soft cap, retention days, delivery fee, discounts, payment methods, source reliability, photo slots, cities, contacts; integration status |
| Security | Authenticator-app 2FA (TOTP), change password |

**Security:** scrypt password hashing, httpOnly/SameSite=strict session cookies with a 12-hour lifetime and 60-minute idle timeout, account lockout, rate limits on login, OTP, uploads and orders, role-based permissions on every page, action and export, CSP and security headers, magic-byte checks on uploads, CSV formula-injection protection, and server-side prices.

## SEO and GEO

- Server-rendered pages, `hreflang` between `/en` and `/ar`, canonical URLs, Open Graph.
- `sitemap.xml`, plus a `robots.txt` that allows AI assistants (GPTBot, ClaudeBot, PerplexityBot and others) on public pages and blocks customer pages.
- `/llms.txt` with a plain summary of the brand and how to read a Hair ID.
- JSON-LD: Organization, HowTo, FAQPage, Article (with references on `/science`).

## Payments

`src/lib/payments` has one interface. Cash on delivery works now. Stripe is wired in and waits for a supported entity. A Jordanian gateway (HyperPay, Network International, MEPS, Tap…) is a new provider in the same file, listed in Settings → `payment_providers`.

## Placeholder data to replace

- **Products:** 12 shampoos (scalp × hijab × daily/repair) and 12 conditioners (texture × porosity × light/rich) at JOD 24, with rules to match. Replace them with your real SKUs and formulas.
- **Question weights:** starting values; tune them with real outcomes.
- **Copy:** written to the Brand Bible voice. Check any product claim with your regulatory route before publishing.

## Project structure

```
src/app/(site)/[locale]/     public site (home, hair-id, result, checkout, order, science, faq, privacy)
src/app/(admin)/admin/       admin panel (login, MFA, panel pages, server actions)
src/app/api/                 journey, orders, media, exports, webhooks, cron
src/lib/engine/              Hair ID engine (pure TypeScript, tested)
src/lib/ai/                  rubric, Anthropic, transcription, Perfect Corp, keyword fallback
src/lib/auth/                passwords, sessions, TOTP, permissions
migrations/                  SQL schema
data/                        question bank + default copy (EN/AR)
scripts/                     migrate, seed, engine test
```
