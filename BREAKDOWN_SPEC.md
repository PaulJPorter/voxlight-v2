# Script Breakdown & Stripboard Feature Spec

## Overview
Add a "Script Breakdown" phase to CineForge that organizes production elements from scenes into industry-standard breakdown categories, generates a colorized stripboard for scheduling, and produces standard production reports (Cast List, Prop List, Set List, Set Dressing).

This only activates once there's at least a complete scene list. The goal is to let the auteur translate their CineForge project into traditional physical production documents if desired — matching output formats from Movie Magic Scheduling.

## Part 1: Remove Time-of-Day from Locations

The `timeOfDay` field on locations must be removed from the UI only (keep the DB column to avoid migration issues). Time of day belongs to scenes (parsed from scene headings like "INT. LOCATION - NIGHT"), not locations.

### Changes:
- **location-builder.tsx**: Remove the time-of-day selector, `TIMES_OF_DAY` constant, `timeIcons`, `timeColors`, and all references. Remove the badge that showed time of day on cards. Keep the form fields: name, description, mood, era, variantLabel, referenceImage.
- Do NOT remove the column from the schema or DB — just hide it from the UI.

## Part 2: Scene Breakdown Elements

### New DB Tables (schema.ts)

```typescript
// ─── Breakdown Elements ───────────────────────────────────────────
export const breakdownElements = sqliteTable("breakdown_elements", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id").notNull(),
  sceneId: text("scene_id").notNull(),
  category: text("category").notNull(), 
  // Categories: cast, background_actors, props, vehicles, wardrobe, 
  // makeup_hair, animals, special_effects, stunts, extras, 
  // set_dressing, greenery, special_equipment, music, sound, notes
  name: text("name").notNull(),
  description: text("description"),
  quantity: integer("quantity").default(1),
});
```

### Storage methods needed:
- `getBreakdownElements(projectId: string): Promise<BreakdownElement[]>`
- `getBreakdownElementsByScene(sceneId: string): Promise<BreakdownElement[]>`
- `createBreakdownElement(data: InsertBreakdownElement): Promise<BreakdownElement>`
- `updateBreakdownElement(id, data): Promise<BreakdownElement | undefined>`
- `deleteBreakdownElement(id): Promise<boolean>`
- `deleteBreakdownElementsByScene(sceneId: string): Promise<void>`

### API Routes:
- `GET /api/projects/:id/breakdown` — all elements for project
- `GET /api/projects/:id/scenes/:sceneId/breakdown` — elements for one scene
- `POST /api/projects/:id/scenes/:sceneId/breakdown` — create element
- `PATCH /api/projects/:id/breakdown/:elementId` — update
- `DELETE /api/projects/:id/breakdown/:elementId` — delete
- `POST /api/projects/:id/breakdown/ai-generate` — AI auto-populate from scene text

### AI Integration:
Add to ai.ts an `analyzeSceneBreakdown(sceneHeading, sceneAction, sceneDialogue, existingCharacters, existingLocations)` function that:
- Parses the scene to identify cast members present
- Identifies props mentioned in action lines
- Identifies vehicles, animals, background actors, special effects
- Returns structured breakdown elements
- Cross-references with existing project characters

## Part 3: Stripboard View

### Color Coding (industry standard, matching EVL sample):
Based on INT/EXT + time of day parsed from scene heading:

| Condition | Color | Hex |
|-----------|-------|-----|
| INT / Day | White/Light | `#FFFFFF` |
| INT / Night | Green | `#4CAF50` (bg) with white text |
| EXT / Day | Yellow | `#FFD54F` (bg) with dark text |
| EXT / Night | Green | `#4CAF50` (bg) with white text |
| INT / Evening | Orange | `#FF9800` (bg) with dark text |
| EXT / Evening | Orange/Yellow | `#FFB74D` (bg) |
| INT / Morning | White | `#FFFFFF` |
| EXT / Morning | Yellow | `#FFF59D` (bg) |
| Day Break banner | Grey | `#9E9E9E` |
| VFX/Special | Dark Red/Maroon | `#5D0000` with white text |

### Strip Content (per the EVL/DD samples):
Each strip shows:
- **Sheet #** (scene number)
- **Page count** (in 8ths: "2 3/8 pgs")
- **Scenes** (linked scene numbers)
- **INT/EXT** badge
- **Time of day**
- **Set/Location name**
- **Synopsis/Description** (one-line summary)
- **Cast member numbers** (comma-separated IDs)
- **Est. Time** field

### Stripboard Features:
- Drag-and-drop reordering of strips
- "Shooting Day" dividers that can be added between strips
- Summary at each day break: "End of Shooting Day X — DATE — X Pages — Time Estimate: X:XX"
- Cast member number assignment (auto from project characters, ordered by prominence)
- Section headers (like "EXT Scenes", "Begin Main Location Scenes")
- Batch AI generation from all scenes

### Data Model for Stripboard:
```typescript
export const stripboardEntries = sqliteTable("stripboard_entries", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id").notNull(),
  sceneId: text("scene_id"), // null for day breaks / banners
  entryType: text("entry_type").notNull().default("scene"), // scene, day_break, banner
  sortOrder: integer("sort_order").notNull().default(0),
  // Day break fields
  dayNumber: integer("day_number"),
  shootDate: text("shoot_date"),
  // Banner fields
  bannerText: text("banner_text"),
  // Scene override fields (for scheduling — doesn't change script)
  estimatedTime: text("estimated_time"),
  pageCount: text("page_count"), // e.g. "2 3/8"
  notes: text("notes"),
});

export const castNumbers = sqliteTable("cast_numbers", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id").notNull(),
  characterId: text("character_id").notNull(),
  castNumber: integer("cast_number").notNull(),
});
```

## Part 4: Production Reports

Reports generated client-side from breakdown data:

### 4a. Cast List Report
- Numbered list of all cast members with their assigned numbers
- Matches the DD_CastList format: "List of Cast Members" header, numbered entries

### 4b. Prop List Report
- All props from breakdown elements, with:
  - Name
  - First scene (Start date placeholder)
  - Last scene (Finish date placeholder)
  - Total shooting days
  - Total pages

### 4c. Set List Report (Day Out of Days for Sets)
- All unique locations/sets used
- Start/Finish dates
- Total shooting days

### 4d. Set Dressing Report
- All set_dressing breakdown elements
- Start/Finish
- Total days

These reports should be viewable as tabs within the Script Breakdown phase, with a "Print / Export" button.

## Part 5: UI Component — Script Breakdown Phase

### Component: `breakdown-board.tsx`

#### Layout:
The Breakdown phase has 3 sub-tabs:
1. **Scene Breakdown** — Per-scene element management
2. **Stripboard** — Colorized scheduling strips
3. **Reports** — Cast List, Prop List, Set List, Set Dressing

#### Scene Breakdown Tab:
- Shows an "empty state" if no scenes exist: "Add scenes in the Script Editor first"
- If scenes exist, shows a list/grid of scenes
- Clicking a scene opens a breakdown sheet/panel
- In the breakdown panel:
  - Scene heading displayed prominently
  - Category sections: Cast, Background Actors, Props, Vehicles, Wardrobe, Makeup/Hair, Animals, Special Effects, Stunts, Set Dressing, Special Equipment
  - Each category has an "Add" button
  - Items show as chips/badges that can be clicked to edit or deleted
  - "AI Auto-Populate" button that analyzes the scene text and suggests elements
  - Cast members auto-linked from project characters mentioned in scene

#### Stripboard Tab:
- Full-width horizontal strips, each color-coded
- Each strip is a card/row showing the key info
- Day break dividers as grey bars with summary
- "Auto-Generate Stripboard" button that creates entries from all scenes, sorted by location for efficiency
- Manual reorder via drag handles
- Add Day Break button
- Add Banner button

#### Reports Tab:
- Sub-tabs or accordion for each report type
- Clean, printable layout matching the Movie Magic format
- Print button per report

## Phase Integration

### Sidebar & Navigation:
Add "Script Breakdown" as phase index 7 (after Previsualization index 6), OR better — insert it between Script Editor and Storyboard:

New phase order:
0. Inspirations
1. Story Workshop
2. Characters
3. Locations
4. Script Editor
5. **Script Breakdown** (NEW)
6. Storyboard
7. Previsualization

Icon: `ClipboardList` from lucide-react

Update:
- `app-sidebar.tsx` — PHASES array
- `project-workspace.tsx` — PHASES array + renderPhase switch + import

## Implementation Notes

- Use the existing `addColumnSafe()` pattern for new tables — actually for new tables, use `CREATE TABLE IF NOT EXISTS` in the init block
- Parse INT/EXT and time of day from scene headings: `heading.match(/^(INT|EXT|INT\/EXT)\.?\s+(.+?)\s*[-–—]\s*(.+)$/i)`
- Cast numbers should auto-assign on first generation based on character order/frequency
- The stripboard should be functional without requiring actual production dates — dates are optional
- Keep the interface clean and not overwhelming — collapsible sections, progressive disclosure
- The "AI Auto-Populate" for breakdown should use the same Anthropic SDK pattern as other AI features
