# Inspirations Board — Implementation Spec

## Overview
A new "Inspirations" feature for CineForge that lets users collect, analyze, and tag creative references (films, shows, screenplays, images, etc.) and connect them to their project. The feature serves as both a step in the New Project guided flow AND a persistent phase in the sidebar.

## Data Model

### New table: `inspirations`
```
id: text PK (UUID)
projectId: text NOT NULL (FK to projects)
type: text NOT NULL — "film" | "show" | "book" | "screenplay" | "image" | "video" | "audio" | "other"
title: text NOT NULL — name of the reference (e.g. "No Country for Old Men")
creator: text — director, author, artist
year: text — release year
description: text — user's note about why this is a reference
url: text — link to streaming, YouTube, IMDB, etc.
fileUrl: text — uploaded file path (for PDFs, images, scripts)
thumbnailUrl: text — thumbnail/poster image
aiAnalysis: text — JSON string with AI-generated analysis
sortOrder: integer NOT NULL DEFAULT 0
```

### New table: `inspiration_tags`
```
id: text PK (UUID)
inspirationId: text NOT NULL (FK to inspirations)
category: text NOT NULL — "theme" | "visual_style" | "narrative" | "character_archetype" | "tone" | "cinematography" | "music" | "dialogue" | "world_building" | "pacing"
label: text NOT NULL — the specific element (e.g. "moral ambiguity", "desaturated palette", "unreliable narrator")
stance: text NOT NULL DEFAULT "include" — "include" | "exclude" | "neutral"
notes: text — optional user notes on why
```

## Storage Methods
Add to IStorage and DatabaseStorage:
- getInspirations(projectId): Inspiration[]
- getInspiration(id): Inspiration | undefined
- createInspiration(data): Inspiration
- updateInspiration(id, data): Inspiration | undefined
- deleteInspiration(id): boolean
- getInspirationTags(inspirationId): InspirationTag[]
- getProjectInspirationTags(projectId): InspirationTag[] (with join)
- createInspirationTag(data): InspirationTag
- updateInspirationTag(id, data): InspirationTag | undefined
- deleteInspirationTag(id): boolean
- deleteInspirationTagsByInspiration(inspirationId): void

Also add to deleteProject cascade: delete inspiration_tags (via join), then inspirations.

## API Routes

### CRUD
- GET /api/projects/:projectId/inspirations → list all
- POST /api/projects/:projectId/inspirations → create (JSON body)
- PATCH /api/inspirations/:id → update
- DELETE /api/inspirations/:id → delete (cascade tags)
- GET /api/inspirations/:id/tags → list tags
- POST /api/inspirations/:id/tags → create tag
- PATCH /api/inspiration-tags/:id → update tag (change stance, notes)
- DELETE /api/inspiration-tags/:id → delete tag

### File Upload
- POST /api/projects/:projectId/inspirations/upload → multer upload
  - Accept: PDF, images (jpg/png/gif/webp), text files, video files
  - For PDFs: extract text with existing extractPdfText
  - Store file info, create inspiration entry
  - For images: store as-is, no text extraction

### AI Analysis
- POST /api/inspirations/:id/analyze → AI analyzes the reference
  - For named films/shows: Use AI knowledge to analyze themes, visual style, narrative structure, cinematography, tone, character archetypes, pacing
  - For uploaded screenplays/PDFs: Extract text and analyze content
  - Returns structured analysis + suggested tags
  - Save aiAnalysis JSON to the inspiration record
  - Auto-create suggested tags (user can modify/remove later)

### Cross-Reference Analysis
- POST /api/projects/:projectId/inspirations/analyze-common → analyze ALL inspirations together
  - Find common themes, contrasts, patterns across all references
  - Return a synthesis that identifies shared DNA and divergences

## AI Analysis Schema
The AI should return JSON like:
```json
{
  "summary": "Brief overview of the reference",
  "themes": ["moral ambiguity", "fate vs free will"],
  "visualStyle": ["desaturated palette", "wide landscape shots", "practical lighting"],
  "narrativeStructure": ["non-linear timeline", "slow burn tension"],
  "characterArchetypes": ["reluctant hero", "unstoppable force antagonist"],
  "tone": ["bleak", "contemplative", "darkly comic"],
  "cinematography": ["Deakins-style naturalism", "deep focus", "long takes"],
  "pacing": ["deliberate", "tension building"],
  "notableElements": ["coin flip motif", "violence as consequence not spectacle"],
  "suggestedTags": [
    { "category": "theme", "label": "moral ambiguity" },
    { "category": "visual_style", "label": "desaturated palette" },
    { "category": "cinematography", "label": "natural lighting" },
    ...
  ]
}
```

## AI Prompt for Analysis
```
You are a film studies professor and screenwriting consultant. Analyze the following reference for a filmmaker's project.

For the reference "{title}" ({type}, {year}, by {creator}):

Provide a comprehensive analysis covering:
1. Key themes
2. Visual style and aesthetic
3. Narrative structure and storytelling techniques  
4. Character archetypes present
5. Tone and mood
6. Cinematography techniques
7. Pacing and rhythm
8. Notable/distinctive elements worth calling out

Return your analysis as JSON with the schema above.
```

For uploaded text content, include relevant excerpts in the prompt.

## Frontend: Inspirations Phase Component

### File: `client/src/components/phases/inspiration-board.tsx`

Layout:
- Header: "Inspirations" title + "Add Reference" button + "Analyze All" button
- Grid of inspiration cards (2-3 columns)
- Each card shows:
  - Thumbnail/icon (film reel for movies, book for screenplays, image for photos)
  - Title, creator, year
  - Type badge
  - Tag count
  - User's description snippet
  - Quick actions: Edit, Analyze, Delete

### Add Reference Dialog/Sheet
Two modes:
1. **Name a Reference** — text input for title, select type (Film, Show, Book, etc.), optional creator/year, optional URL
2. **Upload a File** — file input accepting PDF/images/text/video, auto-detect type

### Inspiration Detail Sheet
When clicking a card, slide-out sheet shows:
- Full details (title, creator, year, type, description, link)
- AI Analysis section (collapsible) — shows the structured analysis
- "Analyze" button if not yet analyzed
- Tags section — grid of tag chips, each with:
  - Category label (color-coded)
  - Element text
  - Include/Exclude/Neutral toggle (green check / red X / gray dash)
  - Optional notes
- "Add Tag" button for manual tags
- User notes/description textarea

### Cross-Reference Summary
"Analyze All" button triggers the cross-reference analysis.
Shows results in a modal/sheet with:
- Common themes across all references
- Visual style DNA
- Narrative patterns
- Contrasts and divergences
- "This could be your film's unique voice" synthesis

## Frontend: New Project Step

### Add "Inspirations" as step 2 in the DEV_STEPS array (between Concept and Genre):
```
{ id: "inspirations", label: "Inspirations", icon: Compass, description: "Films, books, or images that inspire this project" }
```

Step content:
- Simplified version of the inspiration board
- Quick-add references by name with type selector
- Upload option
- Each added reference shows as a mini card
- AI Assist button: "Analyze References" — runs analysis on all added references and synthesizes common elements
- The user can review suggested tags and include/exclude before proceeding

When the project is created, all inspiration references and tags are saved.

## Wiring into AI Context

### Update assistStep in ai.ts
When building context for ANY AI assist call, include inspiration context:
- Add to currentData gathering: fetch project's inspirations + tags
- Include in the context parts: "Creative References: [list of inspirations with include/exclude tags]"
- The AI should consider "include" elements as desired DNA and "exclude" elements as things to avoid

### Update other AI functions similarly
- generateStoryboardFrames: include visual style tags from inspirations
- analyzeIdea: cross-reference with existing inspirations if any

## Phase Integration

### Sidebar (app-sidebar.tsx)
Add to PHASES array at index 0 (push everything else down by 1):
```
{ name: "Inspirations", icon: Compass, index: 0 }
```
Move Story Workshop to index 1, Characters to 2, etc.

Wait — actually, to avoid breaking phase indexes for existing data:
Insert "Inspirations" AFTER Story Workshop (index 0) would shift everything.

**Better approach**: Add Inspirations as a NEW phase at the END or use a non-numeric approach.

Actually, since currentPhase is just a progress marker and phases are displayed by the PHASES array, I should:
1. Add Inspirations to the beginning of both PHASES arrays (sidebar + workspace)
2. Shift all existing indices up by 1
3. This means existing projects with currentPhase=0 (Story Workshop) would now point to Inspirations. 

**Safest approach**: Add Inspirations AFTER Story Workshop as index 1, shift Characters→2, Locations→3, Script→4, Storyboard→5, Previz→6. The currentPhase field is rarely set beyond 0 for existing projects, so this is low risk. OR just insert at the BEGINNING:
- 0: Inspirations (new)  
- 1: Story Workshop (was 0)
- 2: Characters (was 1)
- 3: Locations (was 2)
- 4: Script Editor (was 3)
- 5: Storyboard (was 4)
- 6: Previsualization (was 5)

Since the Dark Desert project has currentPhase=0, it would show Inspirations as active, which is fine — it's a new feature they haven't used yet.

## TAG CATEGORIES AND COLORS
```
theme: purple-500
visual_style: blue-500
narrative: amber-500
character_archetype: rose-500
tone: teal-500
cinematography: cyan-500
music: violet-500
dialogue: orange-500
world_building: emerald-500
pacing: yellow-500
```

## STANCE INDICATORS
- include: green check icon, green bg
- exclude: red X icon, red bg  
- neutral: gray dash, gray bg

## Important Implementation Notes
- Use `api_credentials=["llm-api:website"]` for server start
- Anthropic SDK: `import Anthropic from "@anthropic-ai/sdk"`, model: `claude_sonnet_4_6`
- Hash-based routing: `useHashLocation` from wouter
- No localStorage/sessionStorage
- `API_BASE` from queryClient.ts
- SQLite ALTER TABLE uses `addColumnSafe()` wrapper
- PDF parsing uses Python pypdf via child_process
- DELETE without `.returning()` needs `.run()` not `.all()` in Drizzle SQLite
- Build: `npm run build` then `NODE_ENV=production node dist/index.cjs` on port 5000
- File uploads for inspirations should be saved to `/home/user/workspace/cineforge/data/inspirations/` for persistence
