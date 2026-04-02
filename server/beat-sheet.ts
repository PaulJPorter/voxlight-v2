/**
 * Beat Sheet Generator
 * Maps parsed screenplay scenes to Blake Snyder's "Save the Cat!" beat sheet,
 * cross-referenced with Syd Field's "Screenplay" paradigm.
 *
 * Save the Cat! beat sheet (based on 110-page screenplay):
 *   Act I  (pp. 1-25):  Opening Image, Theme Stated, Set-Up, Catalyst, Debate
 *   Act II (pp. 25-85): Break into Two, B Story, Fun & Games, Midpoint,
 *                        Bad Guys Close In, All Is Lost, Dark Night of the Soul
 *   Act III (pp. 85-110): Break into Three, Finale, Final Image
 *
 * Syd Field mapping:
 *   Act I  Setup          → Opening Image through Catalyst
 *   Plot Point 1          → Break into Two
 *   Act II Confrontation  → B Story through Dark Night
 *   Midpoint              → Midpoint
 *   Plot Point 2          → Break into Three
 *   Act III Resolution    → Finale through Final Image
 */

import type { ParsedScene } from "./script-parser";

export interface BeatSheetEntry {
  act: number;
  beatName: string;
  /** Syd Field equivalent label */
  fieldLabel: string;
  /** Page-percentage position in a standard screenplay (0-1) */
  position: number;
  sortOrder: number;
}

/**
 * The 15-beat Save the Cat! template with Syd Field cross-reference.
 * `position` = fraction of total page count where the beat typically lands.
 */
const STC_TEMPLATE: BeatSheetEntry[] = [
  // ─── ACT I ───────────────────────────────────
  { act: 1, beatName: "Opening Image",       fieldLabel: "Setup",                    position: 0.00, sortOrder: 0 },
  { act: 1, beatName: "Theme Stated",        fieldLabel: "Setup",                    position: 0.045, sortOrder: 1 },
  { act: 1, beatName: "Set-Up",              fieldLabel: "Setup",                    position: 0.09, sortOrder: 2 },
  { act: 1, beatName: "Catalyst",            fieldLabel: "Inciting Incident",        position: 0.11, sortOrder: 3 },
  { act: 1, beatName: "Debate",              fieldLabel: "Setup / Lock-In",          position: 0.18, sortOrder: 4 },

  // ─── ACT II-A ────────────────────────────────
  { act: 2, beatName: "Break into Two",      fieldLabel: "Plot Point 1",             position: 0.23, sortOrder: 0 },
  { act: 2, beatName: "B Story",             fieldLabel: "Subplot Introduction",     position: 0.27, sortOrder: 1 },
  { act: 2, beatName: "Fun & Games",         fieldLabel: "Confrontation (Rising)",   position: 0.30, sortOrder: 2 },
  { act: 2, beatName: "Midpoint",            fieldLabel: "Midpoint",                 position: 0.50, sortOrder: 3 },

  // ─── ACT II-B ────────────────────────────────
  { act: 2, beatName: "Bad Guys Close In",   fieldLabel: "Confrontation (Falling)",  position: 0.55, sortOrder: 4 },
  { act: 2, beatName: "All Is Lost",         fieldLabel: "Crisis",                   position: 0.68, sortOrder: 5 },
  { act: 2, beatName: "Dark Night of the Soul", fieldLabel: "Pre-Climax Low Point",  position: 0.73, sortOrder: 6 },

  // ─── ACT III ─────────────────────────────────
  { act: 3, beatName: "Break into Three",    fieldLabel: "Plot Point 2",             position: 0.77, sortOrder: 0 },
  { act: 3, beatName: "Finale",              fieldLabel: "Climax",                   position: 0.85, sortOrder: 1 },
  { act: 3, beatName: "Final Image",         fieldLabel: "Resolution",               position: 0.98, sortOrder: 2 },
];

/**
 * Given a list of parsed scenes, map each Save the Cat! beat to the nearest
 * scene in the screenplay. Returns beat entries with scene heading + action summary.
 */
export function generateBeatSheet(
  scenes: ParsedScene[]
): Array<{
  act: number;
  beatName: string;
  description: string;
  sortOrder: number;
}> {
  const total = scenes.length;
  if (total === 0) return [];

  // For very short scripts (< 8 scenes), use a reduced beat set
  const template = total < 8 ? getReducedTemplate() : STC_TEMPLATE;

  return template.map((beat) => {
    // Map the beat's position (0-1) to a scene index
    let sceneIdx = Math.round(beat.position * (total - 1));
    sceneIdx = Math.max(0, Math.min(total - 1, sceneIdx));

    const scene = scenes[sceneIdx];
    const actionPreview = (scene.action || "").replace(/\n/g, " ").trim();
    const truncatedAction = actionPreview.length > 200
      ? actionPreview.slice(0, 200) + "..."
      : actionPreview;

    // Format: "Beat Name (Syd Field: equivalent)"
    // Description: "Sc. 12 — INT. MISSION COURTYARD - NIGHT\nAction preview..."
    const heading = scene.heading || `Scene ${scene.sceneNumber}`;
    const description = [
      `Sc. ${scene.sceneNumber} — ${heading}`,
      truncatedAction || null,
    ]
      .filter(Boolean)
      .join("\n");

    return {
      act: beat.act,
      beatName: `${beat.beatName} (${beat.fieldLabel})`,
      description,
      sortOrder: beat.sortOrder,
    };
  });
}

/**
 * Reduced beat set for short scripts (< 8 scenes).
 * Keeps the essential structural beats only.
 */
function getReducedTemplate(): BeatSheetEntry[] {
  return [
    { act: 1, beatName: "Opening Image",  fieldLabel: "Setup",             position: 0.00, sortOrder: 0 },
    { act: 1, beatName: "Catalyst",        fieldLabel: "Inciting Incident", position: 0.15, sortOrder: 1 },
    { act: 2, beatName: "Break into Two",  fieldLabel: "Plot Point 1",      position: 0.25, sortOrder: 0 },
    { act: 2, beatName: "Midpoint",        fieldLabel: "Midpoint",          position: 0.50, sortOrder: 1 },
    { act: 2, beatName: "All Is Lost",     fieldLabel: "Crisis",            position: 0.70, sortOrder: 2 },
    { act: 3, beatName: "Break into Three",fieldLabel: "Plot Point 2",      position: 0.80, sortOrder: 0 },
    { act: 3, beatName: "Finale",          fieldLabel: "Climax",            position: 0.90, sortOrder: 1 },
    { act: 3, beatName: "Final Image",     fieldLabel: "Resolution",        position: 0.98, sortOrder: 2 },
  ];
}
