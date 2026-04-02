/**
 * Screenplay Parser
 * Parses standard screenplay format (.txt, .fountain, plain text) and extracts:
 * - Scene headings (INT./EXT. LOCATION - TIME)
 * - Action lines
 * - Dialogue (character name + lines)
 * - Character names (unique)
 * - Locations (unique, with interior/exterior and time of day)
 * - Title page metadata (title, logline/synopsis if present)
 */

export interface ParsedDialogue {
  character: string;
  text: string;
}

export interface ParsedScene {
  sceneNumber: number;
  heading: string;
  interiorExterior: string;
  locationName: string;
  timeOfDay: string;
  action: string;
  dialogue: ParsedDialogue[];
  notes: string;
}

export interface ParsedCharacter {
  name: string;
  role: string;
  dialogueCount: number;
}

export interface ParsedLocation {
  name: string;
  timeOfDay: string;
  interiorExterior: string;
  sceneCount: number;
}

export interface ParsedScript {
  title: string;
  author: string;
  logline: string;
  synopsis: string;
  scenes: ParsedScene[];
  characters: ParsedCharacter[];
  locations: ParsedLocation[];
}

// Scene heading pattern: INT. or EXT. (or INT./EXT.) followed by location - time
// Also handles PDF artifacts where page/scene numbers get appended (e.g. "DAY1 1" or "NIGHT5 5*")
const SCENE_HEADING_RE = /^(INT\.|EXT\.|INT\.\/EXT\.|I\/E\.)\s+(.+?)(?:\s*[-–—]\s*(.+))?$/i;

// Strips trailing scene/page numbers that PDF extraction appends to headings
// e.g. "EXT. DESERT - DAY1 1" → "EXT. DESERT - DAY"
// e.g. "INT. JOE'S KITCHEN - MORNING23 23*" → "INT. JOE'S KITCHEN - MORNING"
// e.g. "EXT. CEMENT PLANT PARKING LOT - DAY- DELETED17 17*" → "EXT. CEMENT PLANT PARKING LOT - DAY - DELETED"
function stripPdfPageNumbers(heading: string): string {
  // Remove trailing pattern: digits + optional space + digits + optional asterisk
  // This handles "DAY1 1", "NIGHT5 5", "MORNING23 23*", etc.
  return heading.replace(/\d+\s+\d+\*?\s*$/, '').trim();
}

// Character cue: ALL CAPS name on its own line (possibly with parenthetical extension like (V.O.) or (O.S.) or (CONT'D))
const CHARACTER_CUE_RE = /^([A-Z][A-Z\s.'-]{1,40})(?:\s*\((?:V\.O\.|O\.S\.|O\.C\.|CONT'D|CONT\.)\))?$/;

// Title page patterns (Fountain format)
const TITLE_RE = /^Title:\s*(.+)$/im;
const AUTHOR_RE = /^(?:Author|Written by|By):\s*(.+)$/im;

// Transition patterns
const TRANSITION_RE = /^(?:CUT TO:|FADE IN:|FADE OUT\.|FADE TO BLACK\.|DISSOLVE TO:|SMASH CUT TO:|MATCH CUT TO:|JUMP CUT TO:)$/i;

// Parenthetical inside dialogue
const PARENTHETICAL_RE = /^\(.+\)$/;

function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

function normalizeLocation(loc: string): string {
  return loc.trim().toUpperCase().replace(/\s+/g, ' ');
}

function normalizeTimeOfDay(tod: string | undefined): string {
  if (!tod) return "DAY";
  const t = tod.trim().toUpperCase();
  if (t.includes("NIGHT")) return "NIGHT";
  if (t.includes("DAWN") || t.includes("MORNING") || t.includes("SUNRISE")) return "DAWN";
  if (t.includes("DUSK") || t.includes("EVENING") || t.includes("SUNSET")) return "DUSK";
  if (t.includes("CONTINUOUS") || t.includes("CONT")) return "CONTINUOUS";
  if (t.includes("LATER")) return "LATER";
  if (t.includes("DAY")) return "DAY";
  return t;
}

function isAllCaps(str: string): boolean {
  const letters = str.replace(/[^a-zA-Z]/g, '');
  return letters.length > 0 && letters === letters.toUpperCase();
}

export function parseScreenplay(text: string): ParsedScript {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');

  let title = "";
  let author = "";
  let logline = "";

  // Try to extract title page info
  const titleMatch = text.match(TITLE_RE);
  if (titleMatch) title = titleMatch[1].trim();

  const authorMatch = text.match(AUTHOR_RE);
  if (authorMatch) author = authorMatch[1].trim();

  const scenes: ParsedScene[] = [];
  const characterDialogueCount: Record<string, number> = {};
  const locationMap: Record<string, { timeOfDay: string; ie: string; count: number }> = {};

  let currentScene: ParsedScene | null = null;
  let currentCharacter: string | null = null;
  let collectingDialogue = false;
  let currentDialogueText = "";
  let inTitlePage = false;
  let sceneCounter = 0;

  // Detect if file starts with title page metadata (Fountain style)
  if (lines.length > 0) {
    const firstLines = lines.slice(0, 20).join('\n');
    if (TITLE_RE.test(firstLines) || AUTHOR_RE.test(firstLines)) {
      inTitlePage = true;
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trimEnd();
    const stripped = trimmed.trim();

    // Skip title page until we hit a blank line or scene heading
    if (inTitlePage) {
      if (stripped === "" && i > 2) {
        inTitlePage = false;
      }
      continue;
    }

    // Skip transitions
    if (TRANSITION_RE.test(stripped)) continue;

    // Check for scene heading
    // Strip PDF page/scene number artifacts before matching
    const cleanedLine = stripPdfPageNumbers(stripped);
    const headingMatch = cleanedLine.match(SCENE_HEADING_RE);
    if (headingMatch) {
      // Flush any pending dialogue
      if (currentScene && currentCharacter && currentDialogueText.trim()) {
        currentScene.dialogue.push({
          character: currentCharacter,
          text: currentDialogueText.trim(),
        });
        characterDialogueCount[currentCharacter] = (characterDialogueCount[currentCharacter] || 0) + 1;
      }
      currentCharacter = null;
      collectingDialogue = false;
      currentDialogueText = "";

      sceneCounter++;
      const ie = headingMatch[1].toUpperCase();
      const locName = normalizeLocation(headingMatch[2]);
      const tod = normalizeTimeOfDay(headingMatch[3]);

      currentScene = {
        sceneNumber: sceneCounter,
        heading: cleanedLine.toUpperCase(),
        interiorExterior: ie,
        locationName: locName,
        timeOfDay: tod,
        action: "",
        dialogue: [],
        notes: "",
      };
      scenes.push(currentScene);

      // Track location
      const locKey = locName;
      if (!locationMap[locKey]) {
        locationMap[locKey] = { timeOfDay: tod, ie, count: 0 };
      }
      locationMap[locKey].count++;

      continue;
    }

    if (!currentScene) continue;

    // Empty line - flush dialogue if collecting
    if (stripped === "") {
      if (collectingDialogue && currentCharacter && currentDialogueText.trim()) {
        currentScene.dialogue.push({
          character: currentCharacter,
          text: currentDialogueText.trim(),
        });
        characterDialogueCount[currentCharacter] = (characterDialogueCount[currentCharacter] || 0) + 1;
        currentDialogueText = "";
      }
      collectingDialogue = false;
      currentCharacter = null;
      continue;
    }

    // Skip parentheticals (they stay part of dialogue context)
    if (PARENTHETICAL_RE.test(stripped)) {
      if (collectingDialogue) {
        currentDialogueText += ` ${stripped}`;
      }
      continue;
    }

    // Check if this is a character cue
    // Character cues: all caps, not too long, preceded by blank line
    const prevLine = i > 0 ? lines[i - 1].trim() : "";
    if (
      prevLine === "" &&
      isAllCaps(stripped.replace(/\(.*\)/, '').trim()) &&
      CHARACTER_CUE_RE.test(stripped) &&
      stripped.length < 45 &&
      !SCENE_HEADING_RE.test(stripped) &&
      !TRANSITION_RE.test(stripped)
    ) {
      // Flush previous dialogue
      if (currentCharacter && currentDialogueText.trim()) {
        currentScene.dialogue.push({
          character: currentCharacter,
          text: currentDialogueText.trim(),
        });
        characterDialogueCount[currentCharacter] = (characterDialogueCount[currentCharacter] || 0) + 1;
      }

      // Start new dialogue block
      const charName = normalizeName(stripped.replace(/\s*\(.*\)\s*$/, '').trim());
      currentCharacter = charName;
      collectingDialogue = true;
      currentDialogueText = "";

      // Track character
      if (!characterDialogueCount[charName]) {
        characterDialogueCount[charName] = 0;
      }
      continue;
    }

    // If we're collecting dialogue, this is dialogue text
    if (collectingDialogue && currentCharacter) {
      currentDialogueText += (currentDialogueText ? " " : "") + stripped;
      continue;
    }

    // Otherwise it's action/description
    currentScene.action += (currentScene.action ? "\n" : "") + stripped;
  }

  // Flush final dialogue
  if (currentScene && currentCharacter && currentDialogueText.trim()) {
    currentScene.dialogue.push({
      character: currentCharacter,
      text: currentDialogueText.trim(),
    });
    characterDialogueCount[currentCharacter] = (characterDialogueCount[currentCharacter] || 0) + 1;
  }

  // Build characters list, sorted by dialogue count
  const characters: ParsedCharacter[] = Object.entries(characterDialogueCount)
    .filter(([name]) => name.length > 1) // filter single letters
    .sort(([, a], [, b]) => b - a)
    .map(([name, count], index) => ({
      name: name.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' '),
      role: index === 0 ? "protagonist" : index === 1 ? "supporting" : count > 3 ? "supporting" : "minor",
      dialogueCount: count,
    }));

  // Build locations list
  const locations: ParsedLocation[] = Object.entries(locationMap)
    .sort(([, a], [, b]) => b.count - a.count)
    .map(([name, data]) => ({
      name: name.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' '),
      timeOfDay: data.timeOfDay.toLowerCase(),
      interiorExterior: data.ie,
      sceneCount: data.count,
    }));

  // Generate a basic synopsis from scenes if we have them
  if (!logline && scenes.length > 0) {
    const firstScene = scenes[0];
    const lastScene = scenes[scenes.length - 1];
    const mainChar = characters.length > 0 ? characters[0].name : "The protagonist";
    logline = `${mainChar} in ${firstScene.locationName.toLowerCase()} to ${lastScene.locationName.toLowerCase()}. ${scenes.length} scenes across ${locations.length} locations.`;
  }

  return {
    title,
    author,
    logline: logline || "",
    synopsis: "",
    scenes,
    characters,
    locations,
  };
}
