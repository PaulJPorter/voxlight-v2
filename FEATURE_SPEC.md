# CineForge Feature Spec — Three New Features

## Project Context
- Express + Vite + React + Tailwind + shadcn/ui + Drizzle ORM + SQLite
- Dark cinema theme (amber primary #D49A0B, teal accent)
- Hash-based routing with wouter (`useHashLocation`)
- API base uses `API_BASE` from `@/lib/queryClient` (exported const)
- No localStorage/sessionStorage (sandboxed iframe)
- Build: `npm run build` → `NODE_ENV=production node dist/index.cjs` on port 5000

## Critical Technical Notes
- SQLite driver: Drizzle queries need `.all()` or `.get()` (synchronous). DELETE without `.returning()` needs `.run()`.
- Must use `randomUUID()` explicitly for all IDs in storage layer (`$defaultFn` doesn't work in bundled builds).
- Server starts with `api_credentials=["llm-api:website"]` for AI features.
- The Python script at `server/extract-pdf.py` handles PDF text extraction (called via `child_process.execSync`).
- Multipart uploads use `multer` with `memoryStorage()`.

## Feature 1: Fix Scene Tab Import

The Script Editor phase (`client/src/components/phases/script-editor.tsx`) needs to display scenes that exactly match the scene headings from the imported script.

**What exists now:**
- `server/routes.ts` POST `/api/projects/:projectId/upload-script` already creates scenes from parsed data
- The scenes are created with `heading`, `action`, `dialogue`, `sceneNumber`, `locationId`, `sortOrder`
- The `script-parser.ts` extracts scene headings accurately

**What needs to change:**
- The scene import already works correctly in the backend — each parsed scene becomes a DB scene with the exact heading from the script
- The script-editor.tsx frontend needs to display these properly: show the scene heading prominently (e.g. "INT. MISSION DUNGEON - NIGHT"), the scene number, the action text, and the dialogue blocks
- The replace/merge toggle in the upload dialog already controls whether existing scenes are cleared or not — this is correct, keep it

**Verify:** After a script import, the Scene tab should list every scene in order with its exact heading from the screenplay.

## Feature 2: Reference Scripts

Add a new "References" section accessible from the project workspace. This allows users to:

### 2a. Upload Reference Scripts
- Upload PDF/TXT screenplay files as reference material (NOT imported into the project data)
- Stored in a new `reference_scripts` table: `id, projectId, title, filename, content (full extracted text), createdAt`
- Display the reference script text in a readable panel
- User can view multiple reference scripts side by side or toggle between them

### 2b. Web Search for Screenplay Breakdowns
- A search bar where users type a film title (e.g. "The Godfather beat sheet")
- Backend endpoint that uses web search to find screenplay breakdowns/beat analyses
- Display search results with titles, snippets, and links
- This does NOT require an AI API — just a simple proxy to avoid CORS issues

**Implementation:**
1. Add `reference_scripts` table to schema + storage layer
2. Add API routes: POST upload, GET list, GET single, DELETE
3. Add search route: GET `/api/search-screenplay?q=...` — uses a simple fetch to a search API
4. New frontend component: `client/src/components/references-panel.tsx`
   - Accessible via a "References" button in the project workspace header (next to "Upload Script")
   - Opens as a slide-out sheet/panel
   - Two tabs: "My References" (uploaded scripts) and "Search" (web search for breakdowns)
   - Upload tab: file upload zone + list of uploaded reference scripts with ability to expand/read
   - Search tab: search input + results list with titles, snippets, links that open in new tabs

## Feature 3: Develop Mode (AI-Driven)

Add a "Develop from Idea" option on the projects list page, alongside the existing "New Project" button.

### Flow:
1. User clicks "Develop from Idea"
2. A multi-step wizard dialog opens:
   - **Step 1 — Seed**: User provides their starting point:
     - Text description (a character concept, a setting, a theme, a "what if" question, a logline fragment)
     - OR uploads an image (a photo, artwork, sketch) that inspires the story
     - OR both
   - **Step 2 — AI Analysis**: The backend sends the seed to an AI model which:
     - Analyzes the input and identifies what type of seed it is
     - Generates 3-5 clarifying questions to flesh out the concept
     - Returns suggested genre, tone, initial character ideas, setting ideas
   - **Step 3 — Q&A**: User answers the AI's questions (text inputs)
   - **Step 4 — AI Development**: The backend takes all answers and generates:
     - Project title suggestion
     - Genre
     - Logline
     - Synopsis (2-3 paragraphs)
     - Initial character list (3-5 characters with names, roles, brief descriptions)
     - Initial location list (3-5 locations)
     - Beat sheet (Save the Cat! structure with suggested beats)
   - **Step 5 — Review & Create**: User reviews all generated content, can edit any field, then clicks "Create Project"
3. A new project is created with all the AI-generated data pre-populated

### Backend:
- POST `/api/develop/analyze` — Takes `{ description: string, imageBase64?: string }` → Returns AI analysis + questions
- POST `/api/develop/generate` — Takes `{ seed, answers }` → Returns full project data
- Both endpoints call the Anthropic Claude API (model: `claude_sonnet_4_6`)
- Server must be started with `api_credentials=["llm-api:website"]`

### AI Prompts:
**Analyze prompt:** "You are a Hollywood screenwriting consultant. A filmmaker has come to you with the seed of an idea for a film. Analyze their concept and ask 3-5 targeted questions to help develop it into a full screenplay. For each question, explain why it matters for the story. Also suggest: genre, tone, and any initial character/setting ideas you can infer. Respond in JSON format: { genre: string, tone: string, initialIdeas: string, questions: Array<{ question: string, why: string }> }"

**Generate prompt:** "You are a Hollywood screenwriting consultant helping develop a film from scratch. Based on the filmmaker's concept and their answers to your questions, create a comprehensive project blueprint. Respond in JSON format: { title: string, genre: string, logline: string (one sentence), synopsis: string (2-3 paragraphs), characters: Array<{ name, role (protagonist/supporting/antagonist/minor), description, backstory, traits }>, locations: Array<{ name, description, timeOfDay, mood }>, beats: Array<{ act: 1|2|3, beatName, description, sortOrder }> }"

### Frontend:
- `client/src/components/develop-wizard.tsx` — Multi-step dialog wizard
- Step indicators showing progress
- Image upload with preview
- Rich text areas for description input
- Loading states during AI processing
- Editable review form before final creation
- On completion, navigates to the new project workspace

## Schema Changes

Add to `shared/schema.ts`:
```typescript
export const referenceScripts = sqliteTable("reference_scripts", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  title: text("title").notNull(),
  filename: text("filename").notNull(),
  content: text("content").notNull(),
});
```

Add to storage.ts:
- CREATE TABLE IF NOT EXISTS reference_scripts (same as above)
- CRUD methods: getReferenceScripts(projectId), createReferenceScript(data), deleteReferenceScript(id)

Also add cascade delete of reference_scripts in deleteProject().

## UI/UX Notes
- Dark cinema theme — all new components use the existing dark amber/teal palette
- The Develop wizard should feel cinematic — use motion/framer-motion for step transitions
- The References panel should be a Sheet (slide-out from right) to avoid navigating away from work
- All new interactive elements need `data-testid` attributes
- Use existing shadcn components (Dialog, Sheet, Tabs, Input, Textarea, Button, Card, etc.)
