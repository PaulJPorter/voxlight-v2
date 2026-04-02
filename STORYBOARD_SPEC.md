# Storyboard Generation with Cinematic Style Profiles — Implementation Spec

## Overview
Add a Cinematic Style Profile to each project that influences AI-generated storyboard frames.
Users configure their visual/cinematic preferences once at the project level, then generate storyboards
per-scene (or batch all scenes). Each frame can be individually tweaked.

## 1. Schema Changes (shared/schema.ts)

### New table: `cinematic_profiles`
```sql
CREATE TABLE IF NOT EXISTS cinematic_profiles (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL UNIQUE,
  directors TEXT,         -- JSON array of strings: ["Terrence Malick", "Denis Villeneuve"]
  cinematographers TEXT,  -- JSON array: ["Roger Deakins", "Emmanuel Lubezki"]
  reference_films TEXT,   -- JSON array: ["Blade Runner 2049", "The Revenant"]
  aspect_ratio TEXT NOT NULL DEFAULT '16:9',  -- "16:9", "2.35:1", "2.39:1", "1.85:1", "4:3", "9:16"
  edit_pacing TEXT NOT NULL DEFAULT 'moderate', -- "contemplative", "moderate", "fast-paced"
  default_shot_size TEXT DEFAULT 'medium',  -- "wide", "medium", "close-up", "extreme close-up"
  default_camera_angle TEXT DEFAULT 'eye-level', -- "eye-level", "low angle", "high angle", "bird's eye", "dutch angle"
  default_camera_motion TEXT DEFAULT 'static', -- "static", "dolly", "pan", "tilt", "tracking", "crane", "drone", "steadicam", "handheld"
  default_lens_style TEXT DEFAULT 'normal', -- "wide lens", "normal", "long lens"
  free_text_notes TEXT,   -- Free-form user description of their vision
  UNIQUE(project_id)
);
```

### Updated storyboard_frames (ADD columns via ALTER TABLE):
```sql
ALTER TABLE storyboard_frames ADD COLUMN aspect_ratio TEXT DEFAULT '16:9';
ALTER TABLE storyboard_frames ADD COLUMN style_notes TEXT;
```

### Drizzle schema additions in shared/schema.ts:

```typescript
// ─── Cinematic Profile ──────────────────────────────────────────
export const cinematicProfiles = sqliteTable("cinematic_profiles", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id").notNull().unique(),
  directors: text("directors"),           // JSON array
  cinematographers: text("cinematographers"), // JSON array
  referenceFilms: text("reference_films"),    // JSON array
  aspectRatio: text("aspect_ratio").notNull().default("16:9"),
  editPacing: text("edit_pacing").notNull().default("moderate"),
  defaultShotSize: text("default_shot_size").default("medium"),
  defaultCameraAngle: text("default_camera_angle").default("eye-level"),
  defaultCameraMotion: text("default_camera_motion").default("static"),
  defaultLensStyle: text("default_lens_style").default("normal"),
  freeTextNotes: text("free_text_notes"),
});
```

Update storyboardFrames to add:
```typescript
  aspectRatio: text("aspect_ratio").default("16:9"),
  styleNotes: text("style_notes"),
```

## 2. Storage Changes (server/storage.ts)

Add to IStorage interface and DatabaseStorage class:
- `getCinematicProfile(projectId: string): Promise<CinematicProfile | undefined>`
- `upsertCinematicProfile(projectId: string, data: Partial<InsertCinematicProfile>): Promise<CinematicProfile>`
- `deleteFramesByScene(sceneId: string): Promise<void>` — for regenerating a scene's storyboard
- `deleteFramesByProject(projectId: string): Promise<void>` — for batch regeneration

Also add cinematic_profiles to the cascade delete in `deleteProject`.

## 3. AI Storyboard Generation (server/ai.ts)

Add new function `generateStoryboardFrames`:
```typescript
export interface GeneratedFrame {
  frameNumber: number;
  description: string;       // What happens visually
  shotSize: string;          // wide, medium, close-up, extreme close-up
  cameraAngle: string;       // eye-level, low angle, high angle, bird's eye, dutch angle
  cameraMovement: string;    // static, dolly, pan, tilt, tracking, crane, drone, steadicam, handheld
  lensStyle: string;         // wide lens, normal, long lens
  shotType: string;          // establishing, master, insert, reaction, over-the-shoulder, POV, two-shot
  notes: string;             // Cinematography notes (why this choice fits the style)
}

export async function generateStoryboardFrames(
  scene: { heading: string; action: string; dialogue: string | null },
  profile: CinematicProfile,
  projectContext: { genre: string; synopsis: string }
): Promise<GeneratedFrame[]>
```

The system prompt should say:
"You are a professional storyboard artist and cinematographer. Given a screenplay scene and the filmmaker's visual style preferences, break the scene into individual storyboard frames (shots). Each frame represents a single camera setup. Consider the pacing preference, the directors/cinematographers referenced for visual inspiration, and the default camera settings. For each frame, justify your shot choices in the notes field. Return JSON array."

## 4. Routes (server/routes.ts)

Add:
- `GET /api/projects/:projectId/cinematic-profile` — get profile
- `PUT /api/projects/:projectId/cinematic-profile` — create/update (upsert)
- `POST /api/projects/:projectId/generate-storyboard/:sceneId` — generate frames for one scene
- `POST /api/projects/:projectId/generate-storyboard-all` — batch generate for all scenes (without existing frames)

## 5. Frontend Components

### A. Cinematic Style Profile Panel (`client/src/components/cinematic-profile.tsx`)
- Accessible from the Storyboard phase header area as a "Style Profile" button/sheet
- Curated multi-select for Directors (searchable):
  Notable directors: Terrence Malick, Stanley Kubrick, Denis Villeneuve, Christopher Nolan, 
  David Fincher, Ridley Scott, Wes Anderson, Martin Scorsese, Quentin Tarantino, Spike Lee,
  Steven Spielberg, Alfonso Cuarón, Park Chan-wook, Wong Kar-wai, Andrei Tarkovsky,
  Paul Thomas Anderson, Coen Brothers, Sofia Coppola, David Lynch, Kathryn Bigelow
- Curated multi-select for Cinematographers:
  Roger Deakins, Emmanuel Lubezki, Hoyte van Hoytema, Robert Richardson, Janusz Kamiński,
  Bradford Young, Vittorio Storaro, Gordon Willis, Greig Fraser, Rachel Morrison,
  Ari Wegner, Robbie Ryan, Matthew Libatique, Darius Khondji, Wally Pfister
- Curated multi-select for Reference Films (free text + suggestions):
  User types film names freely, could suggest from popular ones
- Aspect Ratio selector: 16:9, 2.35:1 (Scope), 2.39:1 (Anamorphic), 1.85:1 (Flat), 4:3, 9:16 (Vertical)
- Edit Pacing: Contemplative / Moderate / Fast-Paced
- Default Shot Size: Wide / Medium / Close-Up / Extreme Close-Up  
- Default Camera Angle: Eye Level / Low Angle / High Angle / Bird's Eye / Dutch Angle
- Default Camera Motion: Static / Dolly / Pan / Tilt / Tracking / Crane / Drone / Steadicam / Handheld
- Default Lens Style: Wide Lens / Normal / Long Lens
- Free text notes textarea

### B. Rebuilt Storyboard Phase (`client/src/components/phases/storyboard.tsx`)
Major overhaul:
- Left panel: Scene list (like Script editor) — shows all scenes from the project
  - Each scene shows scene number, heading, and frame count badge (e.g. "5 frames")
  - "Generate Storyboard" button per scene (Wand2 icon)
  - Scenes with 0 frames are dimmed with a "Generate" prompt
- Right panel: Frame grid for the selected scene
  - Shows frames in a 16:9 (or configured aspect ratio) grid
  - Each frame card shows: frame number, description, shot badges (size, angle, motion)
  - Click frame to edit in a slide-out sheet (same as now but with updated fields)
  - "Regenerate Scene" button to wipe and re-generate
- Header area:
  - "Style Profile" button opens the cinematic profile sheet
  - "Generate All" button — generates storyboards for all scenes that don't have any
  - Scene count summary: "47 / 117 scenes storyboarded"

### C. Frame aspect ratio rendering
- Frame placeholder/image container should respect the project's aspect ratio
- CSS classes: `aspect-[16/9]`, `aspect-[2.35/1]`, `aspect-[4/3]`, etc.

## 6. Curated Data (embed in component, no separate file needed)

Directors, cinematographers, and aspect ratios are constant arrays in the cinematic-profile component.
Reference films are free-text tags (user types, presses Enter to add).

## Important Implementation Notes
- SQLite ALTER TABLE for existing tables: use `sqlite.exec()` with try/catch to add columns
- The frame sheet (edit panel) should show all the per-frame fields: description, shot size, camera angle, camera motion, lens style, shot type, style notes, and the scene link
- AI generation should use scene.action + scene.dialogue for context
- When generating frames, the frameNumber should be sequential within the scene starting from 1
- The "Generate All" should process scenes sequentially (not parallel) to avoid overloading the API
- Frame data should be sorted by sceneId then sortOrder
- ALWAYS use `randomUUID()` from crypto for IDs in storage, not `$defaultFn`

