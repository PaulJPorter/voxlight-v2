# Implementation Plan — Three Features

## Files to Create
1. `client/src/components/references-panel.tsx` — Reference Scripts slide-out sheet
2. `client/src/components/develop-wizard.tsx` — AI-driven Develop from Idea wizard
3. `server/ai.ts` — Anthropic Claude API integration for Develop mode

## Files to Modify
1. `shared/schema.ts` — Add `referenceScripts` table
2. `server/storage.ts` — Add reference_scripts table creation + CRUD methods + cascade delete + interface additions
3. `server/routes.ts` — Add reference script routes + search route + develop AI routes
4. `client/src/components/phases/script-editor.tsx` — Enhance scene list to show headings prominently
5. `client/src/pages/project-workspace.tsx` — Add References button in header + import references panel
6. `client/src/pages/projects-list.tsx` — Add "Develop from Idea" button + import wizard

## Detailed Changes

### 1. Schema (shared/schema.ts)
Add after storyboardFrames:
```ts
export const referenceScripts = sqliteTable("reference_scripts", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id").notNull(),
  title: text("title").notNull(),
  filename: text("filename").notNull(),
  content: text("content").notNull(),
});

export const insertReferenceScriptSchema = createInsertSchema(referenceScripts).omit({ id: true });
export type InsertReferenceScript = z.infer<typeof insertReferenceScriptSchema>;
export type ReferenceScript = typeof referenceScripts.$inferSelect;
```

### 2. Storage (server/storage.ts)
- Import new types + table
- Add CREATE TABLE IF NOT EXISTS for reference_scripts
- Add interface methods: getReferenceScripts, getReferenceScript, createReferenceScript, deleteReferenceScript
- Add implementation
- Add cascade delete in deleteProject: `db.delete(referenceScripts).where(eq(referenceScripts.projectId, id)).run();`

### 3. Routes (server/routes.ts)
Add:
- GET `/api/projects/:projectId/reference-scripts` — list references
- POST `/api/projects/:projectId/reference-scripts` — upload reference (multipart, extract text like upload-script)
- DELETE `/api/reference-scripts/:id` — delete a reference
- GET `/api/search-screenplay` — proxy search (use fetch to search web)
- POST `/api/develop/analyze` — AI analysis of idea seed
- POST `/api/develop/generate` — AI generation of full project data

### 4. AI Module (server/ai.ts)
- Import Anthropic SDK
- Create analyze function with Hollywood screenwriting consultant prompt
- Create generate function with full project blueprint prompt
- Both return structured JSON

### 5. Script Editor Enhancement (script-editor.tsx)
The scene list sidebar currently shows:
```
Scene {sceneNumber}
{heading} (truncated, 10px)
```
Change to show the heading more prominently — make it the primary display with scene number as a badge/prefix. Show full heading without truncation (or at least more of it). When a scene is selected, the heading should be displayed prominently at the top.

### 6. References Panel (references-panel.tsx)
- Sheet component sliding from right
- Two tabs: "My References" and "Search"
- My References: Upload zone + list with expand/collapse
- Search: Input + results from web search proxy

### 7. Develop Wizard (develop-wizard.tsx)
- Dialog with 5 steps
- Step indicators
- Step 1: Text description + optional image upload
- Step 2: Loading → AI analysis display
- Step 3: Answer AI questions
- Step 4: Loading → Generated content display  
- Step 5: Editable review → Create Project button
- On create: POST to /api/projects with all data, then create beats/characters/locations, navigate to workspace

### 8. Projects List (projects-list.tsx)
Add "Develop from Idea" card alongside the "New Project" card.

### 9. Project Workspace (project-workspace.tsx)
Add "References" button in header next to "Upload Script" button.
