import { storage } from "./storage";

export interface PropagationMatch {
  entityType: "scene" | "beat" | "location" | "character" | "frame";
  entityId: string;
  entityLabel: string;
  field: string;
  oldValue: string;
  newValue: string;
  matchStart: number;
  matchEnd: number;
}

export interface PropagationResult {
  oldName: string;
  newName: string;
  matches: PropagationMatch[];
}

function replaceAllCaseInsensitive(text: string, search: string, replace: string): string {
  const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.replace(new RegExp(escaped, "gi"), replace);
}

function findMatches(
  text: string | null | undefined,
  search: string
): boolean {
  if (!text) return false;
  const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(escaped, "i").test(text);
}

export async function scanForPropagation(
  projectId: string,
  oldName: string,
  newName: string
): Promise<PropagationResult> {
  const matches: PropagationMatch[] = [];

  if (!oldName || !newName || oldName === newName) {
    return { oldName, newName, matches };
  }

  // Scan scenes
  const scenes = await storage.getScenes(projectId);
  for (const scene of scenes) {
    const fields = [
      { field: "heading", value: scene.heading },
      { field: "action", value: scene.action },
      { field: "dialogue", value: scene.dialogue },
      { field: "notes", value: scene.notes },
    ];
    for (const { field, value } of fields) {
      if (findMatches(value, oldName)) {
        matches.push({
          entityType: "scene",
          entityId: scene.id,
          entityLabel: `Scene ${scene.sceneNumber}: ${scene.heading}`,
          field,
          oldValue: value!,
          newValue: replaceAllCaseInsensitive(value!, oldName, newName),
          matchStart: 0,
          matchEnd: 0,
        });
      }
    }
  }

  // Scan beats
  const beats = await storage.getStoryBeats(projectId);
  for (const beat of beats) {
    if (findMatches(beat.description, oldName)) {
      matches.push({
        entityType: "beat",
        entityId: beat.id,
        entityLabel: `Beat: ${beat.beatName}`,
        field: "description",
        oldValue: beat.description!,
        newValue: replaceAllCaseInsensitive(beat.description!, oldName, newName),
        matchStart: 0,
        matchEnd: 0,
      });
    }
  }

  // Scan locations
  const locations = await storage.getLocations(projectId);
  for (const loc of locations) {
    if (findMatches(loc.description, oldName)) {
      matches.push({
        entityType: "location",
        entityId: loc.id,
        entityLabel: `Location: ${loc.name}`,
        field: "description",
        oldValue: loc.description!,
        newValue: replaceAllCaseInsensitive(loc.description!, oldName, newName),
        matchStart: 0,
        matchEnd: 0,
      });
    }
  }

  // Scan characters
  const chars = await storage.getCharacters(projectId);
  for (const char of chars) {
    const fields = [
      { field: "description", value: char.description },
      { field: "backstory", value: char.backstory },
    ];
    for (const { field, value } of fields) {
      if (findMatches(value, oldName)) {
        matches.push({
          entityType: "character",
          entityId: char.id,
          entityLabel: `Character: ${char.name}`,
          field,
          oldValue: value!,
          newValue: replaceAllCaseInsensitive(value!, oldName, newName),
          matchStart: 0,
          matchEnd: 0,
        });
      }
    }
  }

  // Scan storyboard frames
  const frames = await storage.getStoryboardFrames(projectId);
  for (const frame of frames) {
    if (findMatches(frame.description, oldName)) {
      matches.push({
        entityType: "frame",
        entityId: frame.id,
        entityLabel: `Frame #${frame.frameNumber}`,
        field: "description",
        oldValue: frame.description!,
        newValue: replaceAllCaseInsensitive(frame.description!, oldName, newName),
        matchStart: 0,
        matchEnd: 0,
      });
    }
  }

  return { oldName, newName, matches };
}

export async function applyPropagation(
  matches: PropagationMatch[]
): Promise<{ applied: number; errors: string[] }> {
  let applied = 0;
  const errors: string[] = [];

  for (const match of matches) {
    try {
      switch (match.entityType) {
        case "scene":
          await storage.updateScene(match.entityId, { [match.field]: match.newValue } as any);
          break;
        case "beat":
          await storage.updateStoryBeat(match.entityId, { [match.field]: match.newValue } as any);
          break;
        case "location":
          await storage.updateLocation(match.entityId, { [match.field]: match.newValue } as any);
          break;
        case "character":
          await storage.updateCharacter(match.entityId, { [match.field]: match.newValue } as any);
          break;
        case "frame":
          await storage.updateStoryboardFrame(match.entityId, { [match.field]: match.newValue } as any);
          break;
      }
      applied++;
    } catch (err: any) {
      errors.push(`Failed to update ${match.entityType} ${match.entityId}: ${err.message}`);
    }
  }

  return { applied, errors };
}
