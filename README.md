# AI T-Shirt Asset Generator

A Next.js app that turns your gothic/skull t-shirt artwork into product mockups,
model lifestyle photos, and short social-media videos.

## Features

- **Designs** — upload transparent PNG artwork.
- **Models** — manage 3–4 model looks with base prompts and optional reference images.
- **Poses** — describe poses with prompt fragments.
- **Mockups** — local compositing onto white/black t-shirt templates.
- **Base Model Images** — create blank-shirt model reference images with Wavespeed.
- **Model Photos** — deterministic local overlay of the design onto a saved model reference image.
- **Videos** — Wavespeed image-to-video from a generated model photo.
- **Platform Exports** — auto-cropped variants for website, Instagram, Facebook, TikTok.
- **Cost Tracking** — tracks estimated spend per generation.

## Tech Stack

- Next.js 16 + React 19 + TypeScript
- Tailwind CSS + shadcn/ui
- Prisma 5 + SQLite
- Sharp (local image compositing)
- Wavespeed API (base model image + video generation)

## Setup

```bash
npm install
npx prisma db push
npx prisma db seed   # seeds platform presets + sample models/poses
```

Copy `.env.example` to `.env` and fill in:

```env
ADMIN_USERNAME=admin
ADMIN_PASSWORD=use-a-long-random-password-in-production
WAVESPEED_API_KEY=your_key_here
WAVESPEED_BASE_URL=https://api.wavespeed.ai/api/v1
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

`ADMIN_PASSWORD` enables Basic Auth. It is optional for local development, but
production fails closed without it.

Before deploying, run:

```bash
NODE_ENV=production npm run doctor
npm run check
```

Use `/api/health` for runtime monitoring. It checks the database and upload
volume and returns `503` if either is unavailable.

Then run the dev server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Usage

1. Go to **Designs** and upload your artwork.
2. Check **Models** and **Poses** — edit the seeded samples or add your own.
3. In **Generate**, create or select a model reference image.
4. Pick a design, t-shirt, model, and pose, tune the composition, then generate a model photo.
5. Once you have a model photo, generate a **Video** from it.
6. Visit **Gallery** to download platform-specific exports.

## Important Notes

### Production Storage

This app is production-safe only on a persistent self-hosted server or container
with durable volumes for:

- `prisma/*.db` or the SQLite path in `DATABASE_URL`
- `public/uploads/`

Do not deploy the current local SQLite/uploads setup to Vercel, Netlify, Lambda,
or other ephemeral/serverless hosts. `npm run doctor` fails those deployments.
It also verifies that the SQLite directory and `public/uploads/` are writable.

Create a backup before deploys, upgrades, and host migrations:

```bash
npm run backup
```

The backup command snapshots SQLite with `sqlite3 .backup` and packages it with
`public/uploads/` into `backups/skullstock-*.tar.gz`.

Restore a backup only while the app is stopped:

```bash
RESTORE_CONFIRM=replace-current-data npm run restore -- backups/skullstock-YYYYMMDD-HHMMSS.tar.gz
```

Restore creates a pre-restore backup before replacing the SQLite database and
`public/uploads/`.

### Stuck Generation Recovery

Model photos/videos are kicked off after the API response returns. If the Node
process exits mid-job, a row can remain `running`. Run this from cron or after a
restart:

```bash
npm run jobs:retry-stuck
```

Defaults: retries up to 10 `running` rows older than 30 minutes. Override with
`STUCK_GENERATION_MINUTES` and `STUCK_GENERATION_LIMIT`.
`POST /api/generate` also uses the same `STUCK_GENERATION_MINUTES` window when
enforcing `MAX_RUNNING_GENERATIONS`, so old stuck rows do not block new work.

### Generation Throughput

To reduce queue overload, set a global running-generation cap:

```bash
MAX_RUNNING_GENERATIONS=3
```

When the cap is reached, `POST /api/generate` returns HTTP 429 with
`Retry-After: 5`.

### T-Shirt Templates

The mockup generator currently creates simple vector-style white/black t-shirt
templates on first run. For realistic product shots, replace these template files:

```
public/uploads/mockups/template-white.png
public/uploads/mockups/template-black.png
```

with high-quality blank t-shirt photos. Keep them 1024×1024 and align the chest
print area around the center of the shirt.

### Wavespeed API

`WAVESPEED_API_KEY` is only required for base model reference images and videos.
Model-photo generation is deterministic local compositing once a model reference
image exists.

### Cost

Model-photo generation is local and records `$0`. Video generation currently
records a fixed estimate in `app/api/generate/route.ts`; update it when your
chosen Wavespeed model pricing changes.

## Project Structure

```
app/
  api/            # REST API routes
  designs/        # design management UI
  models/         # model management UI
  poses/          # pose management UI
  generate/       # generation workspace
  gallery/        # results + downloads
components/ui/    # shadcn/ui components
lib/
  db.ts           # Prisma client singleton
  mockup.ts       # local mockup compositor
  wavespeed.ts    # Wavespeed API client
  export.ts       # platform crop variants
  prompts.ts      # prompt builders
  storage.ts      # upload path helpers
prisma/
  schema.prisma   # SQLite schema
  seed.ts         # default presets/models/poses
public/uploads/   # generated assets (gitignored)
```
