# Project Handoff: AI T-Shirt Asset Generator

Last updated: 2026-07-02

## Current State

This is a Next.js 16 + React 19 app for creating t-shirt advertising assets from three controlled inputs:

- `Design`: the money-maker artwork to advertise.
- `Shirt`: the base garment or t-shirt template.
- `Model`: the human reference image wearing a blank shirt.

The app is no longer relying on AI to redraw the design onto the shirt for model-photo output. The current production path is deterministic local compositing with Sharp:

1. Upload/edit design artwork.
2. Create or upload a blank-shirt model reference image.
3. Select shirt, model, pose, and composition settings.
4. Locally overlay the exact design image onto the model reference.
5. Generate platform crops and optional Wavespeed video from the composed model photo.

Wavespeed is still used for base model reference image creation and image-to-video. Model-photo composition is local and deterministic once the reference image exists.

## Business Goal

Ship a practical product-asset studio for ecommerce/social ads, focused on repeatable gothic/skull t-shirt visuals. The priority is predictable design fidelity over generative novelty.

## Core Routes

- `/designs`: upload designs, generate mockups, open design editor.
- `/designs/[id]/edit`: canvas editor for background cleanup, magic wand deletion, brightness/contrast preview, and background swatches.
- `/shirts`: manage base garment assets.
- `/models`: manage model profiles and upload/reference body images.
- `/poses`: manage reusable pose metadata.
- `/generate`: create base model images, tune composition, generate model photos/videos.
- `/gallery`: view generated outputs and platform exports.

## Core Files

- `app/api/generate/route.ts`: validates generation requests, creates generation rows, schedules work.
- `lib/generation-runner.ts`: executes local model-photo composition or Wavespeed video jobs.
- `lib/mockup.ts`: Sharp compositing, fold shading, auto garment mask, output writing.
- `lib/composition-settings.ts`: placement presets, adult crew-neck print spec, sanitization.
- `app/generate/composition-settings-panel.tsx`: UI for placement, print box, fold, brightness, contrast, mask editing.
- `app/generate/mask-editor.tsx`: manual mask editor for garment clipping.
- `lib/print-area-detection.ts`: heuristic dark/light garment print-area detection.
- `components/editor/design-editor.tsx`: design cleanup editor.
- `components/editor/magic-wand.ts`: selection and image adjustment logic.
- `prisma/schema.prisma`: SQLite schema.
- `lib/wavespeed.ts`: Wavespeed image/video client and stable seed generation.
- `scripts/doctor.ts`: production environment checks.

## Data Model

Main Prisma models:

- `Design`: uploaded/edited artwork.
- `Shirt`: base garment, color, optional image.
- `Model`: model profile with `basePrompt` and optional `referenceImagePath`.
- `Pose`: pose descriptions and prompt fragments.
- `CompositionSetting`: saved placement per `modelId + shirtId + poseId`.
- `Mockup`: generated design-on-shirt mockups.
- `Generation`: async model-photo/video outputs and parameter snapshots.
- `PlatformPreset`: export sizes.

Important invariant: `CompositionSetting` is unique per model/shirt/pose combination.

## Generation Flow

Model photo:

1. Client submits `designId`, `shirtId`, `modelId`, `poseId`, and optional `compositionSettings`.
2. API requires a model `referenceImagePath`; no reference image means no deterministic model photo.
3. API ensures source design/reference files exist.
4. If no saved settings are supplied, API derives defaults from detected garment print area.
5. A generation row is created as `running`.
6. `runGeneration()` calls `overlayArtworkOnModelPhoto()`.
7. Output is saved under `public/uploads/models/`.
8. Platform variants are created.
9. Generation row becomes `done` with JSON output paths.

Video:

1. Client selects a completed model-photo generation.
2. API validates original output exists.
3. Stable seed is built from source generation, pose, prompt, resolution, and duration.
4. Wavespeed image-to-video runs.
5. MP4 is downloaded under `public/uploads/videos/`.

## Placement System

The current placement engine is based on an adult unisex crew-neck spec:

- Full front default: 11 in width, top 3 in below collar.
- Streetwear: 13 in width, top 2.5 in below collar.
- Minimal brand: left chest 3.5 in, optional back collar 2 in.
- Concert/gothic/tattoo: full front 11 in, chest-forward placement.
- Size scaling: XS through 3XL front/back width charts.
- All placements respect a 0.5 in printable-area clearance.
- Asymmetrical artwork is anchored by visual alpha center, not canvas center.

The implementation lives in `lib/composition-settings.ts` and is covered by `lib/composition-settings.test.ts`.

## Image Realism

Implemented:

- Exact design overlay instead of AI redraw.
- Fold-aware luminance shading from the base model image.
- Auto garment masking from luminance.
- Manual mask override.
- Brightness and contrast controls.
- Rotation, scale, X/Y, print-box controls.
- 0.5 in printable-boundary clamping.
- Deterministic output for identical source inputs/settings.

Known ceiling:

- `lib/print-area-detection.ts` is a heuristic, not true body/garment segmentation.
- Fold detection is luminance/edge based; it does not perform cloth geometry warping.
- No perspective mesh/deformation tool yet.
- No layer stack, blend modes, or Photoshop-grade transform handles yet.

## Environment

Required:

```bash
DATABASE_URL="file:./dev.db"
```

Optional but needed for base model image creation and video:

```bash
WAVESPEED_API_KEY="..."
WAVESPEED_BASE_URL="https://api.wavespeed.ai"
```

Recommended for production:

```bash
ADMIN_USERNAME="admin"
ADMIN_PASSWORD="long-random-password"
NEXT_PUBLIC_APP_URL="https://your-domain"
MAX_RUNNING_GENERATIONS=3
STUCK_GENERATION_MINUTES=30
```

Do not deploy the current SQLite/local-upload setup to ephemeral serverless storage. Use a persistent VM/container volume or migrate storage/database first.

## Commands

Install and prepare:

```bash
npm install
npx prisma migrate deploy
npm run seed
```

Development:

```bash
npm run dev
```

Validation:

```bash
npm run lint
npm test
npm run build
npm run doctor
```

Backup/restore:

```bash
npm run backup
RESTORE_CONFIRM=replace-current-data npm run restore -- backups/skullstock-YYYYMMDD-HHMMSS.tar.gz
```

Retry stuck generation rows:

```bash
npm run jobs:retry-stuck
```

## Last Verified

Current session validation passed on 2026-07-02 (full suite):

```bash
npm run check
# or explicitly:
npm run lint && npm test && npm run build && npm run doctor
```

Full test suite: 134 tests passed, 0 failures.

Notable improvements applied during polish pass:
- Basic Auth now actively enforced via Next.js proxy (proxy.ts).
- Stronger best-effort file cleanup for replaced references, masks, artwork, generations, and mockups using shared `safeDeletePublicFile`.

## Production Readiness Gaps

Highest priority:

- Replace local SQLite/uploads with persistent production storage or clearly enforce self-hosted persistent volume deployment.
- Move async generation work out of `after()` into a durable worker/queue if traffic increases.
- Add real auth/session model if this becomes multi-user.
- Add audit/logging around file uploads, generation failures, and external API calls.
- Add rate limits to upload and generation endpoints.
- Add stronger file cleanup for replaced design/reference/mask files.

Product quality:

- Add a real composition studio with transform handles, layer ordering, opacity/blend modes, and non-destructive saved presets.
- Improve garment detection with segmentation or user-calibrated shirt landmarks.
- Add perspective/mesh warp for angled poses and folded fabric.
- Add batch generation for all selected designs/poses once single-output quality is stable.
- Add visual regression checks for representative model/design/shirt combinations.

## Notes For Next Developer

- Keep model-photo generation deterministic. Do not reintroduce AI redraw as the primary design-placement path.
- Preserve the exact artwork image in final output; AI should create base bodies/videos, not reinterpret the print.
- Before changing Next.js APIs, read the relevant docs under `node_modules/next/dist/docs/`; this repo explicitly targets Next.js 16.
- Do not add heavy dependencies for editor controls until the current Sharp/canvas flow actually blocks the product.
- The current worktree is dirty and has many untracked app files. Check `git status --short` before staging anything.
