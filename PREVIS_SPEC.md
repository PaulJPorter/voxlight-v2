# Previsualization Phase — Tier 2 Animatic Spec

## Overview
The Previsualization phase takes storyboard frames (still images + descriptions) and sequences them into a timed animatic with Ken Burns motion effects, transitions, and audio layers. The result is a playable/exportable rough cut of the project.

## Data Model

### animatic_clips (per-frame timing & motion in the animatic)
Each storyboard frame that appears in the animatic gets an animatic_clip record controlling its timing and motion.

| Column | Type | Description |
|--------|------|-------------|
| id | TEXT PK | UUID |
| projectId | TEXT NOT NULL | FK to projects |
| sceneId | TEXT | FK to scenes |
| frameId | TEXT NOT NULL | FK to storyboard_frames |
| duration | REAL NOT NULL DEFAULT 3.0 | Duration in seconds (0.5 - 30) |
| motionPreset | TEXT DEFAULT 'static' | Ken Burns motion: static, pan_left, pan_right, pan_up, pan_down, zoom_in, zoom_out, push_in, pull_out |
| motionIntensity | REAL DEFAULT 0.15 | How much motion (0.05 - 0.4, as % of frame) |
| transitionIn | TEXT DEFAULT 'cut' | Transition from previous: cut, dissolve, fade_from_black, fade_from_white |
| transitionDuration | REAL DEFAULT 0.5 | Transition duration in seconds |
| sortOrder | INTEGER NOT NULL DEFAULT 0 | Position in the animatic sequence |
| audioDialogueUrl | TEXT | Generated TTS audio URL for this frame's dialogue |
| audioSfxUrl | TEXT | Sound effect audio URL |
| notes | TEXT | User notes |

### animatic_settings (project-level animatic configuration)
One per project, stores global settings.

| Column | Type | Description |
|--------|------|-------------|
| id | TEXT PK | UUID |
| projectId | TEXT NOT NULL UNIQUE | FK to projects |
| defaultDuration | REAL DEFAULT 3.0 | Default frame duration |
| defaultTransition | TEXT DEFAULT 'cut' | Default transition type |
| defaultMotion | TEXT DEFAULT 'static' | Default motion preset |
| tempMusicUrl | TEXT | Background music audio URL |
| tempMusicVolume | REAL DEFAULT 0.3 | Music volume (0-1) |
| dialogueVolume | REAL DEFAULT 1.0 | Dialogue volume (0-1) |
| sfxVolume | REAL DEFAULT 0.7 | SFX volume (0-1) |
| exportFormat | TEXT DEFAULT 'mp4' | Export format |
| exportResolution | TEXT DEFAULT '1920x1080' | Export resolution |

## Motion Presets
- **static** — No motion, frame displayed as-is
- **pan_left** — Slow pan from right to left
- **pan_right** — Slow pan from left to right
- **pan_up** — Slow pan from bottom to top
- **pan_down** — Slow pan from top to bottom
- **zoom_in** — Slow zoom toward center (most cinematic)
- **zoom_out** — Slow zoom out from center (reveal)
- **push_in** — Combined zoom_in + slight pan_down (dramatic)
- **pull_out** — Combined zoom_out + slight pan_up (establishing)

Implemented via CSS transforms/animations in the player, calculated with keyframes for ffmpeg export.

## Transitions
- **cut** — Instant switch (0ms)
- **dissolve** — Cross-fade between frames (default 0.5s)
- **fade_from_black** — Fade in from black
- **fade_from_white** — Fade in from white

## Audio Layers
Three audio layers mixed together:
1. **Dialogue** — Per-frame TTS generated from scene dialogue. Uses scene dialogue JSON, matched to frame descriptions. Voice assignment per character.
2. **SFX** — Per-frame sound effect cues (future: AI-generated ambient sounds)
3. **Music** — Project-level temp music track. User can upload or AI generates mood-appropriate background.

## UI Layout
Split into three sections:

### Top: Preview Player (60% height)
- Large playback area showing the current frame with Ken Burns motion
- Playback controls: Play/Pause, Skip Back, Skip Forward, timeline scrubber
- Current timecode display
- Fullscreen toggle

### Bottom: Timeline Editor (40% height)
- Horizontal filmstrip showing all frames in sequence
- Each frame thumbnail shows: duration label, motion icon, transition indicator
- Click a frame to select it → shows settings in side panel
- Drag to reorder frames
- Playhead indicator synced with player

### Right Panel (Sheet): Frame Settings
When a frame is selected:
- Duration slider (0.5s - 30s)
- Motion preset selector (visual icons)
- Motion intensity slider
- Transition type selector
- Generate Dialogue button (TTS from scene dialogue)
- Audio playback controls
- Notes field

### Header Bar
- Auto-populate button (creates animatic clips from all storyboard frames in scene order)
- Global settings (default duration, transition, motion)
- Export to MP4 button
- Scene filter dropdown

## API Routes
- GET /api/projects/:id/animatic — Get all animatic clips for project
- POST /api/projects/:id/animatic/auto-generate — Create clips from storyboard frames
- POST /api/projects/:id/animatic — Create individual clip
- PATCH /api/animatic/:id — Update clip
- DELETE /api/animatic/:id — Delete clip
- POST /api/projects/:id/animatic/reorder — Reorder clips
- GET /api/projects/:id/animatic/settings — Get animatic settings
- PUT /api/projects/:id/animatic/settings — Update settings
- POST /api/animatic/:id/generate-dialogue — Generate TTS audio for clip
- POST /api/projects/:id/animatic/export — Export to MP4

## Export Pipeline (ffmpeg)
1. For each clip: apply Ken Burns motion via ffmpeg zoompan filter on the source image
2. Apply transitions between clips via ffmpeg xfade filter
3. Mix audio layers (dialogue per-clip + global music track)
4. Output as MP4 (H.264 + AAC)
5. Serve as downloadable file
