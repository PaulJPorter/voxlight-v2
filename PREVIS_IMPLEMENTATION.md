# Previsualization Implementation Instructions

## Context
CineForge is a filmmaking pre-production tool. We're adding a "Previsualization" phase (phase 7 in the sidebar, currently the last phase). It creates animatics from storyboard frames — timed sequences with Ken Burns motion effects, transitions, and audio overlays.

## Stack
- Express + Vite + React + Tailwind CSS + shadcn/ui + Drizzle ORM + SQLite (better-sqlite3)
- Dark theme app, uses `apiRequest` from `@/lib/queryClient` for mutations
- Hash-based routing with `useHashLocation` from `wouter/use-hash-location`
- No localStorage/sessionStorage (sandbox restriction)
- The Anthropic SDK is imported as `import Anthropic from "@anthropic-ai/sdk"` with model `claude_sonnet_4_6`

## Schema Already Added (in shared/schema.ts)
The `animaticClips` and `animaticSettings` tables are already defined. See the end of schema.ts.

## What Needs to Be Implemented

### 1. Storage (server/storage.ts)

Add to the imports at top of file:
```
type AnimaticClip, type InsertAnimaticClip,
type AnimaticSettings, type InsertAnimaticSettings,
animaticClips, animaticSettings,
```

Add to IStorage interface (before the closing `}`):
```typescript
getAnimaticClips(projectId: string): Promise<AnimaticClip[]>;
getAnimaticClip(id: string): Promise<AnimaticClip | undefined>;
createAnimaticClip(data: InsertAnimaticClip): Promise<AnimaticClip>;
updateAnimaticClip(id: string, data: Partial<InsertAnimaticClip>): Promise<AnimaticClip | undefined>;
deleteAnimaticClip(id: string): Promise<boolean>;
deleteAnimaticClipsByProject(projectId: string): Promise<void>;

getAnimaticSettings(projectId: string): Promise<AnimaticSettings | undefined>;
upsertAnimaticSettings(projectId: string, data: Partial<InsertAnimaticSettings>): Promise<AnimaticSettings>;
```

Add implementations to DatabaseStorage class (before the closing `}`).

### 2. API Routes (server/routes.ts)

Add these routes BEFORE the existing `// ─── Script Upload & Parse` section:

```
// ─── Animatic / Previsualization ──────────────────────────────────
GET  /api/projects/:projectId/animatic          → getAnimaticClips
POST /api/projects/:projectId/animatic          → createAnimaticClip  
POST /api/projects/:projectId/animatic/auto-generate → auto-create clips from storyboard frames
POST /api/projects/:projectId/animatic/reorder  → reorder clips (accepts { orderedIds: string[] })
PATCH /api/animatic/:id                         → updateAnimaticClip
DELETE /api/animatic/:id                        → deleteAnimaticClip
GET  /api/projects/:projectId/animatic/settings → getAnimaticSettings
PUT  /api/projects/:projectId/animatic/settings → upsertAnimaticSettings
POST /api/animatic/:clipId/generate-dialogue    → Generate TTS audio for clip dialogue
```

**Auto-generate logic**: Get all storyboard frames for the project, sorted by sceneId then sortOrder. Create an animatic clip for each frame with default timing. Clear existing clips first.

**Generate-dialogue route**: 
- Get the clip's frameId → look up the storyboard frame
- Get the frame's sceneId → look up the scene
- Extract dialogue from scene.dialogue (JSON string of dialogue entries)
- Call Python subprocess `server/generate_dialogue_audio.py` (create this file)
- Save the returned audio data URL to clip.audioDialogueUrl

### 3. Python Audio Generation Script (server/generate_dialogue_audio.py)

Create this file based on the image generation pattern. It should:
- Read JSON from stdin: `{ "text": "dialogue text to speak", "voice": "kore" }`
- Use the generate_audio helper from pplx SDK
- Return JSON: `{ "audio": "data:audio/mp3;base64,..." }`

```python
import asyncio, base64, json, sys
from pplx.python.sdks.llm_api import (
    AudioGenParams, Client, Conversation, Identity,
    LLMAPIClient, MediaGenParams, SamplingParams,
)

async def main():
    data = json.loads(sys.stdin.read())
    text = data["text"]
    voice = data.get("voice", "kore")
    
    client = LLMAPIClient()
    convo = Conversation()
    convo.set_single_audio_prompt(text)
    
    result = await client.messages.create(
        model="gemini_2_5_pro_tts",
        convo=convo,
        identity=Identity(client=Client.ASI, use_case="webserver_audio_gen"),
        sampling_params=SamplingParams(max_tokens=1),
        media_gen_params=MediaGenParams(
            audio=AudioGenParams(voice=voice, output_format="mp3_44100_128"),
        ),
    )
    
    if not result.audios:
        raise RuntimeError("No audio generated")
    b64 = result.audios[0].b64_data
    print(json.dumps({"audio": f"data:audio/mp3;base64,{b64}"}))

if __name__ == "__main__":
    asyncio.run(main())
```

### 4. Frontend UI (client/src/components/phases/previsualization.tsx)

Create a new component. The layout has three sections:

#### Top: Preview Player (large)
- Shows the current frame image with CSS animation for Ken Burns motion
- Playback controls: Play/Pause, Previous Frame, Next Frame
- Progress bar showing total animatic timeline
- Current time / total time display
- Playback uses `requestAnimationFrame` loop advancing through clips based on their duration

#### Middle: Timeline Filmstrip
- Horizontal scrollable strip of frame thumbnails
- Each thumbnail shows: frame image (small), duration badge, motion icon, transition indicator  
- Click to select a frame → opens settings panel
- Current playback position highlighted
- Drag to reorder (use sortOrder)

#### Right: Settings Panel (Sheet/sidebar)
When a clip is selected:
- Duration slider (0.5s to 15s, step 0.5)
- Motion preset dropdown: static, pan_left, pan_right, pan_up, pan_down, zoom_in, zoom_out, push_in, pull_out
- Motion intensity slider (5% to 40%)
- Transition selector: cut, dissolve, fade_from_black, fade_from_white
- Transition duration slider (for non-cut transitions, 0.25s to 2s)
- Generate Dialogue button (generates TTS from scene dialogue)
- Audio playback if dialogue exists
- Notes textarea

#### Header Bar
- "Auto-Generate Animatic" button (creates clips from all storyboard frames)
- Settings gear icon (opens global settings sheet: default duration, transition, motion, volumes)
- "Export MP4" button (calls export route — show "coming soon" toast for now)
- Total duration display

### Ken Burns Motion Implementation (CSS)
Each motion preset translates to a CSS `@keyframes` animation on the frame image:
- `static`: no animation
- `pan_left`: `transform: translateX(0%) → translateX(-intensity*100%)`
- `pan_right`: `transform: translateX(-intensity*100%) → translateX(0%)`
- `zoom_in`: `transform: scale(1) → scale(1 + intensity*2)`
- `zoom_out`: `transform: scale(1 + intensity*2) → scale(1)`
- etc.

The image is displayed in an overflow:hidden container. The animation duration matches the clip duration.

### Transition Implementation
- `cut`: instant opacity switch
- `dissolve`: crossfade with opacity transitions (outgoing fades out, incoming fades in)
- `fade_from_black`: black overlay fades out
- `fade_from_white`: white overlay fades out

### Phase Registration
In `client/src/pages/project-workspace.tsx`, the Previsualization phase is already registered as phase 7. Update it to render the new `<Previsualization />` component.

Currently it likely renders a placeholder. Import and use the new component:
```tsx
import Previsualization from "@/components/phases/previsualization";
// In the phase rendering:
case 7: return <Previsualization projectId={projectId} />;
```

### Important Notes
- Use `data-testid` on all interactive elements
- Use existing UI patterns from the storyboard.tsx component for consistency
- Keep the component in a single file (previsualization.tsx)
- Use `apiRequest` from `@/lib/queryClient` for API calls
- Use `@tanstack/react-query` for data fetching
- The player should be functional with play/pause and frame advancement even without audio
- Motion animations should be smooth CSS transforms, not JavaScript-driven
- The timeline filmstrip should be horizontally scrollable with a scrollbar
