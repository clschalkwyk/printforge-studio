# AI T-Shirt Asset Generator — Implementation Plan

## Goal
Build a web application that turns skull/gothic t-shirt artwork into ready-to-post product assets:
1. Design upload & management
2. **Design editor** — magic-wand color selection with adjustable tolerance, delete selected pixels (transparency)
3. T-shirt mockup generation (local compositing)
4. Deterministic model photo composition from a saved base model image
5. Short video of the model for social media (Wavespeed video API)
6. Platform-specific crops/exports (website, TikTok, Instagram, Facebook)

## Constraints
- 5–10 designs, 3–4 model "looks", multiple poses
- Local GPU is limited → use **Wavespeed API** for base model images and video generation
- Budget: max ~$6 USD per design for mockups + videos
- User wants a full **Next.js / React** web app

## Proposed Stack
- **Framework**: Next.js 15 (App Router) + TypeScript
- **Styling**: Tailwind CSS + shadcn/ui
- **Database**: SQLite + Prisma ORM
- **Image compositing**: Sharp (Node.js) for mockups and editor rendering
- **Client-side editing**: HTML5 Canvas + OffscreenCanvas for interactive magic-wand
- **AI generation**: Wavespeed API (base model image + image-to-video)
- **Storage**: Local filesystem under `public/uploads/`
- **Queue/status**: In-app status polling via Next.js API routes

## Design Editor Feature

### What it does
- Open any uploaded design in an editor at `/designs/[id]/edit`.
- Render the design on a canvas at working resolution (e.g. 1024px on the long side).
- **Magic wand select**: click any pixel; a flood-fill-like selection expands to all connected pixels whose color is within a tolerance of the clicked pixel.
- **Tolerance slider**: increase to select more variation of the color; decrease to be strict.
- **Delete selected pixels**: convert selected pixels to transparent (alpha = 0).
- **Preview mask**: show selected area as a red/pink overlay.
- **Undo / reset / save**: persist edited PNG back to the design.

### Algorithm
On the client:
1. Draw uploaded image into an `OffscreenCanvas`.
2. Read `ImageData` (`Uint8ClampedArray` RGBA).
3. On click, compute coordinates, get seed color `[r,g,b,a]`.
4. Use 4-directional flood fill with a queue. For each neighbor, compute color distance from seed color.
   - Use Euclidean distance in RGB: `sqrt(dr² + dg² + db²)`.
   - Optionally weight alpha or ignore fully transparent pixels.
   - Compare against `tolerance * maxChannelDistance` where tolerance is 0–255.
5. Mark matching pixels in a selection mask.
6. Overlay mask on canvas.
7. On delete: set selected pixels' alpha to 0.
8. Export canvas to Blob and POST to `/api/designs/[id]/edit` to save.

### Why client-side?
- Instant feedback as user moves tolerance slider.
- No server round-trip per click or preview.
- Server only receives final saved image.

### API additions
- `POST /api/designs/[id]/edit` — accepts a new PNG/SVG/WEBP Blob and replaces the design file while keeping design metadata + model/pose/generation records intact.

### UI additions
- `/designs/[id]/edit/page.tsx` — editor page.
- New `DesignEditor` component with canvas, tolerance slider, delete/undo/reset/save buttons.
- Add "Edit" button on design cards in `/designs`.

## Database Schema (Prisma)

Unchanged from original MVP except Design keeps a single `artworkPath` for the latest edited version.

```prisma
model Design {
  id          String   @id @default(uuid())
  name        String
  artworkPath String
  tags        String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  mockups     Mockup[]
  generations Generation[]
}
```

## Implementation Phases

### Phase 1 — MVP (done)
1. Scaffold Next.js + Prisma + SQLite project.
2. Build CRUD for Designs, Models, Poses.
3. Add local file uploads.
4. Build mockup compositor with Sharp + 2 t-shirt templates.
5. Use local Sharp compositing for deterministic model-photo generation.
6. Gallery + download.

### Phase 2 — Design Editor (current)
1. Create `/designs/[id]/edit` page and `DesignEditor` component.
2. Implement canvas rendering and OffscreenCanvas pixel buffer.
3. Implement flood-fill magic wand with tolerance (RGB distance).
4. Add selection mask overlay and delete-to-transparent.
5. Add tolerance slider, undo stack, reset, save.
6. Add `POST /api/designs/[id]/edit` to save edited image and invalidate/regenerate mockups.

### Phase 3 — Video & Social (done)
1. Integrate Wavespeed image-to-video API.
2. Add PlatformPreset seed data and export worker.
3. Cost tracking per generation.
4. Batch queue: generate all poses for a design at once.

### Phase 4 — Polish
1. Preset prompt library / prompt tuning.
2. Optional ComfyUI bridge for local testing when GPU allows.
3. Deployment notes (Vercel or self-host).

## Why This Approach
- **Client-side editing**: gives instant, Photoshop-like feedback for tolerance and selection.
- **Flood fill with tolerance**: standard magic-wand behavior users expect.
- **Server save only**: keeps the API simple and file operations on the server (Sharp/Prisma).
