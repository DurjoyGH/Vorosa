# ভরসা (Bharosha)

> আপনার যোগ্যতা, আপনার সুযোগ, আপনার ভরসা।

ভরসা finds Bangladesh government jobs that a person with an HSC, SSC or JSC qualification can apply for. It collects circulars from [Alljobs by Teletalk](https://alljobs.teletalk.com.bd/), reads the education requirement of each post, and publishes only the posts it can verify. Each published post comes with a step-by-step guide to applying for it, taken from its own circular.

- Government jobs only, one source, no accounts, no admin panel.
- Visitors read from MongoDB. No page view ever calls Teletalk.
- Uncertain posts are kept back for review instead of being guessed.

## Tech stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Motion (Framer Motion), Lucide, MongoDB with the official Node.js driver, Zod, PDF.js, Tesseract.js (Bengali and English OCR), Vitest. Requires **Node.js 22.24 or newer** (a requirement of MongoDB driver 8).

## How it works

```
Cron (every 6 h) ──► POST /api/cron/collect ──► Collection orchestrator ──► collection_logs
                                                   │
                     Teletalk adapter: listings ──►│ validate, normalise, upsert
                                                   │ expire / withdraw
                     details + circular PDF ──────►│ extract the table of posts
                                                   │ match the post to its row
                                                   │ classify education, mark reposts
                     scanned circulars ───────────►│ OCR page by page, then the same
                                                   │ matching and rules, plus OCR checks
                     published posts ─────────────►│ build the application guide
                                                   ▼
                                                MongoDB ──► Next.js pages and /api/jobs
```

**One listing is one post.** An Alljobs listing is a single post, and several posts share one circular. The extractor uses the PDF's ruling lines to split the table into rows, and the matcher finds the row of the listed post by title and vacancy. Only that row decides eligibility, so a driver post is never judged by the engineer post beside it.

**Eligibility rules** (`src/lib/eligibility/rules.ts`):

| Row mentions | Result |
| --- | --- |
| JSC / class 8, SSC or HSC, and nothing higher | `eligible` |
| Only a diploma, bachelor's or master's degree | `not_eligible` |
| Both, neither, no matching row, or an unreadable circular | `needs_review` |

Many circulars embed fonts with wrong character maps (`মাধ্যমিক` is extracted as `মাধ্যশমক`), so the rules include the garbled spellings seen in real files. After changing a rule, raise `CLASSIFIER_VERSION`; the next run reclassifies stored jobs from cached circulars without downloading them again. After changing extraction, raise `EXTRACTOR_VERSION`, which does download them again.

**Scanned circulars** (`src/lib/ocr/`). Most circulars are photographs of paper. They are read on the server with Tesseract and its Bengali data from npm; no file is sent to any outside service. The page is straightened, its ruling lines are found, and each table cell is read separately, so text cannot leak from one post to another. The result goes through the same matcher and rules as other circulars, and then every one of these checks must pass (`src/lib/eligibility/ocr-gate.ts`). If any fails, the post stays in `needs_review`:

| Check | Why |
| --- | --- |
| Title at least 85% similar, and the vacancy confirmed by the scan | Rules out the wrong row |
| Average confidence at least 80, and at least 70 for words that name a level | Rejects blurred text |
| A second reading at another scale gives the same level | Catches unstable readings |
| At most 3% of the cell's ink lies outside recognised words | Catches a dropped line, which confidence does not show |
| For `eligible`: every word is in a list of known school-level words | `স্নাতক` (graduate) has been read as `রাতক` with 86% confidence |
| The row cannot continue on a page that was not read | Catches cut-off requirements |

Published posts that were read this way carry the label **Scan-derived**, show the OCR confidence and link to the original circular. In the API they have `scanDerived: true` and `ocrConfidence`. Pay and grade are shown only when they confirm each other. To let more posts through, add words to `src/lib/ocr/vocabulary.ts`, but never one that names a degree. After changing how scans are read, raise `OCR_VERSION` and `EXTRACTOR_VERSION`.

A circular that posts of two different organisations point to is a mix-up at the source, so all its posts go to review.

**Application guides** (`src/lib/application-guide/`). Every circular behind a published, open post gets one guide: papers, image sizes, steps, fee, SMS payment and warnings. Posts of one circular share it, and `for-job.ts` picks the fee of a single post when its page is requested.

| Step | File |
| --- | --- |
| Get the page text: from the PDF, or by OCR with Bengali and English together. Pages with instructions are read again at other sizes, two to four times. | `text-layer.ts`, `read-circular.ts` |
| Extract facts from each reading separately | `extract-*.ts` |
| Keep a value only when nothing speaks against it | `validate-guide.ts` |
| Select what applies to one post, and judge the result | `for-job.ts` |
| Wording shown to visitors, written by hand | `labels.ts` |

A value that is not confirmed is stored as `null` with the state `needs_review` and its page number, so it cannot be shown by mistake. These are the checks:

| Value | Shown as verified only when |
| --- | --- |
| Any number or code from a scan | Two readings agree, none contradicts, and confidence is at least 60 |
| Fee | Fee plus charge equals the total, no two groups of posts overlap, and the fee suits the post's pay grade |
| Fee of one post in a scan | Its serial number is printed beside its title, or its pay grade points to the same fee |
| SMS code | Both messages give the same code and number |
| Closing date | The circular states it and the listing gives the same day. Otherwise the listing's date is shown and named as such. |
| Whole guide | The application site in the circular is the post's own |

A guide is `verified` when dates, image sizes, fee, SMS code, steps and papers are all confirmed, `partially_verified` when some are missing, and `needs_review` when too little is certain. In that last case the page shows only links and what to look for. After changing how facts are extracted, raise `GUIDE_VERSION`: guides are rebuilt from stored page text without downloading or reading anything again. After changing how pages are read, raise `TEXT_VERSION` as well.

The checklist's ticks are kept in the visitor's own browser. The site never asks for papers, a User ID, a PIN or a password.

**Runs are bounded and resumable.** Unfinished jobs stay in a queue in MongoDB, scans and guides are saved page by page, a lock prevents overlapping runs, failed jobs retry with a growing delay, and details are rechecked daily.

**Contact form** (`/contact`). Messages are validated on the server and saved in MongoDB; nothing is e-mailed, so look at `npm run messages` regularly. One sender can send 8 messages an hour and all senders together 100. The sender's address is taken from the last entry of `X-Forwarded-For`, which the host or proxy adds.

The privacy policy (`src/app/privacy/page.tsx`) describes exactly what the code does: no cookies, no analytics, messages kept for one year. If you add analytics, ads, e-mail delivery or another storage period, change the policy and its date in the same step.

### Collections

| Collection | Contents | Indexes |
| --- | --- | --- |
| `jobs` | One document per post, including the matched row as evidence | unique `{source, sourceJobId}`; `{eligibilityStatus, status, publishedAt, _id}`; `{eligibilityStatus, status, deadline, _id}`; `{source, processing.state, processing.nextAttemptAt}`; `{source, fingerprint}` |
| `circulars` | Extracted posts and the application guide (`guide`, optional) per PDF, so unchanged files are read once | `urls`; `{source, reuseKey}` |
| `circular_texts` | Page text of circulars, from which guides are built. `_id` is the circular's id. | `_id` |
| `collection_logs` | One document per run, deleted after 180 days | `startedAt` (TTL) |
| `locks` | The current run's lock | `_id` |
| `contact_messages` | Messages from the contact form, deleted after one year | `createdAt` (TTL) |
| `contact_limits` | Messages per sender (keyed hash of the address) and in total, per hour; deleted when the hour ends | `expiresAt` (TTL) |

Indexes are created automatically at the start of each run.

## Project structure

```
src/app/                  Pages, API routes, sitemap, robots, Open Graph image
src/components/           Interface components
src/lib/collectors/       Source adapter interface and the Teletalk adapter
src/lib/extractors/       PDF text and table extraction
src/lib/ocr/              Page images, line detection, OCR, resumable scan queue
src/lib/application-guide/  How to apply: page text, extraction, checks, wording
src/lib/eligibility/      Rules, classifier, post-to-row matching, OCR checks
src/lib/contact/          Contact form: fields, validation, storage, limits
src/lib/jobs/             Upsert, duplicates, expiry, public queries
src/lib/scheduler/        Orchestrator, lock, per-job processing
src/lib/db/               Connection and indexes
scripts/                  Command-line collection and status
tests/                    Unit and integration tests, with four real circulars
vendor/canvas-stub/       See "Dependency note"
```

To add another government source, implement `SourceAdapter` (`src/lib/collectors/index.ts`) and add it to `createAdapters`.

## Local setup

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run collect              # fills the database; the first run takes about 45 minutes
npm run dev                  # http://localhost:3000
```

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | yes | Atlas connection string. The database is always named `yourgoal`. |
| `CRON_SECRET` | for the cron endpoint | Long random string, e.g. `openssl rand -hex 32` |
| `NEXT_PUBLIC_SITE_URL` | in production | Public origin for canonical links, the sitemap and social previews |

### MongoDB Atlas

1. Create a cluster, then a **database user limited to `readWrite` on `yourgoal`**.
2. Under *Network Access*, allow your own IP. Vercel has no fixed outgoing IPs on standard plans, so deployments need `0.0.0.0/0` with a strong password.
3. Copy the connection string into `.env.local`. Never commit that file.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev`, `npm run build`, `npm start` | Develop, build, serve |
| `npm run collect` | Collect now, repeating until the queue is empty |
| `npm run collect:status` | Recent runs, verdict counts with reasons, failing jobs, lock |
| `npm run messages` | Read the newest contact messages; `npm run messages -- --delete <id>` removes one |
| `npm test` | All tests |
| `npm run test:unit`, `npm run test:integration` | One group |
| `npm run lint`, `npm run typecheck` | Static checks |

Tests never contact Teletalk. Integration tests start a temporary local MongoDB and download its binary (about 90 MB) the first time.

## API

Responses are `{ success: true, data, meta? }` or `{ success: false, error: { code, message } }`.

| Endpoint | Notes |
| --- | --- |
| `GET /api/jobs` | `q`, `education` (`class8`, `ssc`, `hsc`), `deadline` (closing within `3`, `7`, `15`, `30` days), `published` (within `7` or `30` days), `location`, `sort` (`latest`, `deadline`), `page`, `limit` (up to 50) |
| `GET /api/jobs/:id` | One verified job, with its application guide in `guide` (or `null`) |
| `GET /api/jobs/stats` | Counts |
| `POST /api/cron/collect` | Needs `Authorization: Bearer <CRON_SECRET>`. `meta.remaining` (jobs, scans and guides) above 0 means call again to continue. `409` means a run is already active. |

## Deploying to Vercel

1. Push the repository to GitHub and import it in Vercel.
2. Set `MONGODB_URI`, `CRON_SECRET` and `NEXT_PUBLIC_SITE_URL` for Production, and select Node.js 22 or newer.
3. Choose a scheduler:
   - **Vercel Pro:** `vercel.json` already runs the collector every 6 hours. Vercel sends a `GET` request with the secret, which the route also accepts.
   - **Vercel Hobby:** deployments with a cron more frequent than daily are rejected. Remove `crons` from `vercel.json` and use `.github/workflows/collect.yml`, which needs the repository secrets `SITE_URL` and `CRON_SECRET`.
4. Run `npm run collect` once from your computer against the production database. The first run reads every circular, which is too much for one serverless call.

Test the endpoint:

```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://your-domain/api/cron/collect
```

## Debugging a failed run

Start with `npm run collect:status`.

| What you see | Meaning and fix |
| --- | --- |
| `failed`, stage `listings` | Teletalk was unreachable or changed its response. Stored jobs stay online. Compare `/api/v1/published-jobs/search?page=1` with `teletalk/schemas.ts`. |
| `partial`, `remaining` above 0 | The time budget ended. Run it again; it resumes. |
| `partial`, `scansLeft` above 0 | Scans are waiting for OCR. Run it again; it resumes at the next page. |
| Stage `scan` | One scan could not be read. It is tried three times, then its posts stay in review. |
| `partial`, `guidesLeft` above 0 | Circulars are waiting for a guide. Run it again; it resumes at the next page. |
| Stage `guide` | A circular could not be read. It is tried three times, then its guide asks the reader to check the circular. |
| `partial`, `failed` above 0 | Those jobs retry automatically; the reason is listed under each job. |
| `Another collection run is in progress` | Wait. A lock left by a crashed run expires by itself in under 7 minutes. |
| Still `running` long after it started | The process was stopped. The next run continues its queue. |
| Many `position_not_matched` | A new circular layout or font. Look at `position` and `circulars.positions`, then extend the rules and add the PDF to `tests/fixtures`. |

Other problems:

- **`queryTxt ETIMEOUT`**: your network drops DNS TXT queries. The app detects this and connects through the SRV record, which adds about 2.5 seconds to the first connection.
- **`Server selection timed out`**: the IP address is not allowed in Atlas.
- **Cron returns `503`**: `CRON_SECRET` is not set. **`401`**: the token does not match.

## Known limitations

- **Not every scan can be verified.** Posts with blurred text, English terms inside the requirement, tables without clear lines or rows that hold several posts stay in `needs_review`. The site says how many there are and links to Alljobs.
- OCR needs about 5 to 30 seconds per circular and about 420 MB of memory. A cron call reads one scan at a time within its time budget, so a day with many new scans may take several calls.
- A guide for a scanned circular takes about 2 to 4 minutes of OCR. On a serverless host that is spread over several cron calls; until then the job page says that the guide is not ready.
- Guides cover what the circular itself says. The application websites are not read, and district or quota conditions, special papers for a single post and the wording of attestation rules are left to the circular, which every entry links to by page.
- Circulars typed in old Bijoy fonts (SutonnyMJ) and tables without ruling lines also go to review.
- The Alljobs endpoints are the public ones its own website uses, but they are **not officially documented** and can change without notice.
- Alljobs leaves location empty, so the location filter appears only if the source starts supplying it.
- Conditions such as home district, quota and marital status are not extracted. Every job page tells the reader to check the original circular.

## Dependency note

PDF.js optionally installs `@napi-rs/canvas`, a native image library whose bundled Brotli decoder has a reported memory-safety flaw. This app decodes scans without it, so `package.json` replaces it with the empty package in `vendor/canvas-stub`.
