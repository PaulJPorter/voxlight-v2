import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

export interface AnalysisResult {
  genre: string;
  tone: string;
  initialIdeas: string;
  questions: Array<{ question: string; why: string }>;
}

export interface GeneratedProject {
  title: string;
  genre: string;
  logline: string;
  synopsis: string;
  characters: Array<{
    name: string;
    role: string;
    description: string;
    backstory: string;
    traits: string;
  }>;
  locations: Array<{
    name: string;
    description: string;
    timeOfDay: string;
    mood: string;
  }>;
  beats: Array<{
    act: number;
    beatName: string;
    description: string;
    sortOrder: number;
  }>;
}

function extractJSON(text: string): string {
  // Try to find JSON in code blocks first
  const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlockMatch) return codeBlockMatch[1].trim();
  // Otherwise find the first { ... } block
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end !== -1) return text.slice(start, end + 1);
  return text;
}

export async function analyzeIdea(
  description: string,
  imageBase64?: string
): Promise<AnalysisResult> {
  const systemPrompt = `You are a Hollywood screenwriting consultant. A filmmaker has come to you with the seed of an idea for a film. Analyze their concept and ask 3-5 targeted questions to help develop it into a full screenplay. For each question, explain why it matters for the story. Also suggest: genre, tone, and any initial character/setting ideas you can infer. Respond in JSON format: { "genre": string, "tone": string, "initialIdeas": string, "questions": Array<{ "question": string, "why": string }> }`;

  const content: Anthropic.MessageCreateParams["messages"][0]["content"] = [];

  if (imageBase64) {
    // Detect media type from base64 header or default to jpeg
    let mediaType: "image/jpeg" | "image/png" | "image/gif" | "image/webp" = "image/jpeg";
    if (imageBase64.startsWith("data:")) {
      const match = imageBase64.match(/^data:(image\/\w+);base64,/);
      if (match) {
        mediaType = match[1] as typeof mediaType;
        imageBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");
      }
    }
    content.push({
      type: "image",
      source: { type: "base64", media_type: mediaType, data: imageBase64 },
    });
  }

  content.push({
    type: "text",
    text: `Here is the filmmaker's idea:\n\n${description}\n\nAnalyze this concept and respond with JSON only.`,
  });

  const response = await client.messages.create({
    model: "claude_sonnet_4_6",
    max_tokens: 2048,
    system: systemPrompt,
    messages: [{ role: "user", content }],
  });

  const text =
    response.content[0].type === "text" ? response.content[0].text : "";
  return JSON.parse(extractJSON(text)) as AnalysisResult;
}

// ─── Storyboard Frame Generation ────────────────────────────────────

export interface GeneratedFrame {
  frameNumber: number;
  description: string;
  shotSize: string;
  cameraAngle: string;
  cameraMovement: string;
  lensStyle: string;
  shotType: string;
  styleNotes: string;
}

export async function generateStoryboardFrames(
  scene: { heading: string; action: string; dialogue: string | null },
  profile: {
    directors?: string;
    cinematographers?: string;
    referenceFilms?: string;
    aspectRatio: string;
    editPacing: string;
    defaultShotSize?: string;
    defaultCameraAngle?: string;
    defaultCameraMotion?: string;
    defaultLensStyle?: string;
    freeTextNotes?: string;
  },
  projectContext: { genre: string; synopsis: string | null }
): Promise<GeneratedFrame[]> {
  const directors = profile.directors ? JSON.parse(profile.directors) : [];
  const dps = profile.cinematographers ? JSON.parse(profile.cinematographers) : [];
  const films = profile.referenceFilms ? JSON.parse(profile.referenceFilms) : [];

  const styleDesc = [
    directors.length > 0 ? `Visual inspiration from directors: ${directors.join(", ")}` : "",
    dps.length > 0 ? `Cinematography inspired by: ${dps.join(", ")}` : "",
    films.length > 0 ? `Reference films for visual style: ${films.join(", ")}` : "",
    `Aspect ratio: ${profile.aspectRatio}`,
    `Edit pacing: ${profile.editPacing} (${profile.editPacing === "contemplative" ? "fewer cuts, longer takes, meditative rhythm" : profile.editPacing === "fast-paced" ? "quick cuts, dynamic movement, high energy" : "balanced pacing, mix of shot durations"})`,
    `Default preferences — shot size: ${profile.defaultShotSize || "medium"}, camera angle: ${profile.defaultCameraAngle || "eye-level"}, camera motion: ${profile.defaultCameraMotion || "static"}, lens style: ${profile.defaultLensStyle || "normal"}`,
    profile.freeTextNotes ? `Filmmaker's additional notes: ${profile.freeTextNotes}` : "",
  ].filter(Boolean).join("\n");

  const dialogueText = scene.dialogue
    ? (() => {
        try {
          const parsed = JSON.parse(scene.dialogue);
          return Array.isArray(parsed)
            ? parsed.map((d: any) => `${d.character}: ${d.text}`).join("\n")
            : scene.dialogue;
        } catch {
          return scene.dialogue;
        }
      })()
    : "(no dialogue)";

  const systemPrompt = `You are a professional storyboard artist and cinematographer working on a ${projectContext.genre || "drama"} film. Given a screenplay scene and the filmmaker's visual style preferences, break the scene into individual storyboard frames (shots). Each frame represents a single camera setup/shot.

Consider:
- The pacing preference determines how many frames: contemplative = fewer frames with longer takes, fast-paced = more frames with quick cuts, moderate = balanced
- The director/cinematographer references inform the visual grammar (e.g., Malick = natural light + wide landscapes + flowing camera; Kubrick = symmetrical compositions + one-point perspective; Deakins = motivated practical lighting)
- The default camera settings are starting points — vary them to serve the story moment
- Each frame should have a clear visual purpose and advance the scene

For shotSize use one of: wide, medium, close-up, extreme close-up
For cameraAngle use one of: eye-level, low angle, high angle, bird's eye, dutch angle
For cameraMovement use one of: static, dolly, pan, tilt, tracking, crane, drone, steadicam, handheld
For lensStyle use one of: wide lens, normal, long lens
For shotType use one of: establishing, master, insert, reaction, over-the-shoulder, POV, two-shot

Respond with ONLY a JSON array of frame objects. No other text.`;

  const userMessage = `SCENE: ${scene.heading}

ACTION:
${scene.action || "(no action description)"}

DIALOGUE:
${dialogueText}

FILMMAKER'S VISUAL STYLE:
${styleDesc}

${projectContext.synopsis ? `FILM SYNOPSIS (for context): ${projectContext.synopsis.slice(0, 500)}` : ""}

Break this scene into storyboard frames. Return a JSON array where each object has: frameNumber (starting from 1), description (what we see in the frame), shotSize, cameraAngle, cameraMovement, lensStyle, shotType, styleNotes (brief note on why this shot choice fits the style).`;

  const response = await client.messages.create({
    model: "claude_sonnet_4_6",
    max_tokens: 4096,
    system: systemPrompt,
    messages: [{ role: "user", content: userMessage }],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "[]";
  const parsed = JSON.parse(extractJSON(text));
  // Handle both array and object with frames key
  const frames: GeneratedFrame[] = Array.isArray(parsed) ? parsed : (parsed.frames || []);
  return frames;
}

// ─── Per-Step AI Assist ────────────────────────────────────────────

export interface StepAssistRequest {
  step: string; // logline, synopsis, characters, locations, beats, genre, title
  currentData: Record<string, any>; // whatever the user has so far
  prompt?: string; // optional user guidance
}

export async function assistStep(req: StepAssistRequest): Promise<Record<string, any>> {
  const prompts: Record<string, string> = {
    logline: `You are a Hollywood screenwriting consultant. Based on the context provided, suggest a compelling logline (one sentence, 25-40 words) that captures the protagonist, conflict, and stakes. Return JSON: { "logline": string, "alternatives": string[] } with 2-3 alternatives.`,
    synopsis: `You are a Hollywood screenwriting consultant. Based on the context provided, write a compelling synopsis (2-3 paragraphs) that outlines the main story arc. Return JSON: { "synopsis": string }`,
    characters: `You are a Hollywood screenwriting consultant. Based on the context provided, suggest key characters for this story. Return JSON: { "characters": Array<{ "name": string, "role": "protagonist"|"antagonist"|"supporting"|"minor", "description": string, "backstory": string, "traits": string }> }. Suggest 3-6 characters.`,
    locations: `You are a Hollywood screenwriting consultant. Based on the context provided, suggest key locations for this story. Return JSON: { "locations": Array<{ "name": string, "description": string, "timeOfDay": "dawn"|"day"|"dusk"|"night", "mood": string }> }. Suggest 3-8 locations.`,
    beats: `You are a Hollywood screenwriting consultant using Blake Snyder's Save the Cat! structure. Based on the context provided, create a beat sheet. Return JSON: { "beats": Array<{ "act": 1|2|3, "beatName": string, "description": string, "sortOrder": number }> }. Include all 15 Save the Cat beats.`,
    genre: `You are a Hollywood screenwriting consultant. Based on the concept described, suggest the most fitting genre and 2 alternatives. Return JSON: { "genre": string, "alternatives": string[], "reasoning": string }`,
    title: `You are a Hollywood screenwriting consultant. Based on the context provided, suggest a compelling working title and alternatives. Return JSON: { "title": string, "alternatives": string[], "reasoning": string }`,
  };

  const systemPrompt = prompts[req.step] || prompts.logline;

  const contextParts: string[] = [];
  if (req.currentData.title) contextParts.push(`Title: ${req.currentData.title}`);
  if (req.currentData.genre) contextParts.push(`Genre: ${req.currentData.genre}`);
  if (req.currentData.logline) contextParts.push(`Logline: ${req.currentData.logline}`);
  if (req.currentData.synopsis) contextParts.push(`Synopsis: ${req.currentData.synopsis}`);
  if (req.currentData.concept) contextParts.push(`Concept/Idea: ${req.currentData.concept}`);
  if (req.currentData.characters && Array.isArray(req.currentData.characters) && req.currentData.characters.length > 0) {
    contextParts.push(`Characters: ${JSON.stringify(req.currentData.characters)}`);
  }
  if (req.currentData.locations && Array.isArray(req.currentData.locations) && req.currentData.locations.length > 0) {
    contextParts.push(`Locations: ${JSON.stringify(req.currentData.locations)}`);
  }
  if (req.currentData.beats && Array.isArray(req.currentData.beats) && req.currentData.beats.length > 0) {
    contextParts.push(`Beat Sheet: ${JSON.stringify(req.currentData.beats)}`);
  }
  if (req.currentData.inspirations && Array.isArray(req.currentData.inspirations) && req.currentData.inspirations.length > 0) {
    const inspCtx = req.currentData.inspirations.map((insp: any) => {
      const tags = (insp.tags || []).map((t: any) => `[${t.stance}] ${t.category}: ${t.label}`).join(", ");
      return `"${insp.title}" (${insp.type})${tags ? ` — Tags: ${tags}` : ""}`;
    }).join("\n");
    contextParts.push(`Creative References:\n${inspCtx}\n(\"include\" tags = desired DNA; \"exclude\" tags = things to avoid)`);
  }
  if (req.prompt) contextParts.push(`User guidance: ${req.prompt}`);

  // Ensure at least some context is available
  if (contextParts.length === 0) {
    contextParts.push("No project context available yet. Generate suggestions from scratch.");
  }

  const userMessage = `Here is the project context so far:\n\n${contextParts.join("\n\n")}\n\nGenerate the requested content as JSON only.`;

  const response = await client.messages.create({
    model: "claude_sonnet_4_6",
    max_tokens: 4096,
    system: systemPrompt,
    messages: [{ role: "user", content: userMessage }],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "{}";
  try {
    return JSON.parse(extractJSON(text));
  } catch {
    return { error: "Failed to parse AI response", raw: text.slice(0, 500) };
  }
}

export async function generateProject(
  seed: string,
  answers: Record<string, string>,
  analysis?: AnalysisResult
): Promise<GeneratedProject> {
  const systemPrompt = `You are a Hollywood screenwriting consultant helping develop a film from scratch. Based on the filmmaker's concept and their answers to your questions, create a comprehensive project blueprint. Respond in JSON format: { "title": string, "genre": string, "logline": string (one sentence), "synopsis": string (2-3 paragraphs), "characters": Array<{ "name": string, "role": "protagonist"|"supporting"|"antagonist"|"minor", "description": string, "backstory": string, "traits": string }>, "locations": Array<{ "name": string, "description": string, "timeOfDay": "dawn"|"day"|"dusk"|"night", "mood": string }>, "beats": Array<{ "act": 1|2|3, "beatName": string, "description": string, "sortOrder": number }> }`;

  const answersText = Object.entries(answers)
    .map(([q, a]) => `Q: ${q}\nA: ${a}`)
    .join("\n\n");

  const analysisContext = analysis
    ? `\n\nPrevious analysis suggested:\n- Genre: ${analysis.genre}\n- Tone: ${analysis.tone}\n- Initial ideas: ${analysis.initialIdeas}`
    : "";

  const userMessage = `Original concept:\n${seed}${analysisContext}\n\nFilmmaker's answers to development questions:\n${answersText}\n\nGenerate the full project blueprint as JSON only.`;

  const response = await client.messages.create({
    model: "claude_sonnet_4_6",
    max_tokens: 4096,
    system: systemPrompt,
    messages: [{ role: "user", content: userMessage }],
  });

  const text =
    response.content[0].type === "text" ? response.content[0].text : "";
  return JSON.parse(extractJSON(text)) as GeneratedProject;
}

// ─── Inspiration Analysis ─────────────────────────────────────────

export interface InspirationAnalysis {
  summary: string;
  themes: string[];
  visualStyle: string[];
  narrativeStructure: string[];
  characterArchetypes: string[];
  tone: string[];
  cinematography: string[];
  pacing: string[];
  notableElements: string[];
  suggestedTags: Array<{ category: string; label: string }>;
}

export async function analyzeInspiration(
  inspiration: { title: string; type: string; creator?: string | null; year?: string | null; description?: string | null },
  extractedText?: string
): Promise<InspirationAnalysis> {
  const systemPrompt = `You are a film studies professor and screenwriting consultant. Analyze the following reference for a filmmaker's project.

Provide a comprehensive analysis covering:
1. Key themes
2. Visual style and aesthetic
3. Narrative structure and storytelling techniques
4. Character archetypes present
5. Tone and mood
6. Cinematography techniques
7. Pacing and rhythm
8. Notable/distinctive elements worth calling out

Return your analysis as JSON with this schema:
{
  "summary": "Brief overview of the reference",
  "themes": ["theme1", "theme2"],
  "visualStyle": ["style1", "style2"],
  "narrativeStructure": ["technique1", "technique2"],
  "characterArchetypes": ["archetype1", "archetype2"],
  "tone": ["tone1", "tone2"],
  "cinematography": ["technique1", "technique2"],
  "pacing": ["descriptor1", "descriptor2"],
  "notableElements": ["element1", "element2"],
  "suggestedTags": [
    { "category": "theme", "label": "theme text" },
    { "category": "visual_style", "label": "style text" }
  ]
}

For suggestedTags, use these categories: theme, visual_style, narrative, character_archetype, tone, cinematography, music, dialogue, world_building, pacing.
Suggest 8-15 tags covering the most important elements.`;

  let userMessage = `Analyze the reference "${inspiration.title}" (${inspiration.type}`;
  if (inspiration.year) userMessage += `, ${inspiration.year}`;
  if (inspiration.creator) userMessage += `, by ${inspiration.creator}`;
  userMessage += `).`;
  if (inspiration.description) userMessage += `\n\nUser's notes: ${inspiration.description}`;
  if (extractedText) userMessage += `\n\nExtracted text content:\n${extractedText.slice(0, 8000)}`;
  userMessage += `\n\nRespond with JSON only.`;

  const response = await client.messages.create({
    model: "claude_sonnet_4_6",
    max_tokens: 4096,
    system: systemPrompt,
    messages: [{ role: "user", content: userMessage }],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "{}";
  return JSON.parse(extractJSON(text)) as InspirationAnalysis;
}

export interface CommonInspirationAnalysis {
  commonThemes: string[];
  visualStyleDNA: string[];
  narrativePatterns: string[];
  contrastsAndDivergences: string[];
  synthesis: string;
}

export async function analyzeCommonInspirations(
  inspirationsData: Array<{ title: string; type: string; creator?: string | null; tags: Array<{ category: string; label: string; stance: string }> }>
): Promise<CommonInspirationAnalysis> {
  const systemPrompt = `You are a film studies professor and screenwriting consultant. A filmmaker has collected multiple creative references. Analyze ALL references together to find common patterns, shared DNA, and meaningful divergences.

Return your analysis as JSON with this schema:
{
  "commonThemes": ["shared theme across references"],
  "visualStyleDNA": ["shared visual elements"],
  "narrativePatterns": ["shared narrative techniques"],
  "contrastsAndDivergences": ["interesting contrasts between references"],
  "synthesis": "A paragraph synthesizing what these references together suggest about the filmmaker's voice and vision. End with a statement like: This could be your film's unique voice."
}`;

  const refList = inspirationsData.map((insp, i) => {
    const tagStr = insp.tags.length > 0
      ? `\n  Tags: ${insp.tags.map(t => `[${t.stance}] ${t.category}: ${t.label}`).join(", ")}`
      : "";
    return `${i + 1}. "${insp.title}" (${insp.type}${insp.creator ? `, by ${insp.creator}` : ""})${tagStr}`;
  }).join("\n");

  const userMessage = `Here are the filmmaker's creative references:\n\n${refList}\n\nAnalyze the common patterns and contrasts across ALL references. Respond with JSON only.`;

  const response = await client.messages.create({
    model: "claude_sonnet_4_6",
    max_tokens: 4096,
    system: systemPrompt,
    messages: [{ role: "user", content: userMessage }],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "{}";
  return JSON.parse(extractJSON(text)) as CommonInspirationAnalysis;
}

// ─── Scene Breakdown Analysis ─────────────────────────────────────

export interface BreakdownElementSuggestion {
  category: string;
  name: string;
  description?: string;
  quantity?: number;
}

export async function analyzeSceneBreakdown(
  sceneHeading: string,
  sceneAction: string | null,
  sceneDialogue: string | null,
  existingCharacters: Array<{ name: string; role: string }>,
  existingLocations: Array<{ name: string }>
): Promise<BreakdownElementSuggestion[]> {
  const dialogueText = sceneDialogue
    ? (() => {
        try {
          const parsed = JSON.parse(sceneDialogue);
          return Array.isArray(parsed)
            ? parsed.map((d: any) => `${d.character}: ${d.text}`).join("\n")
            : sceneDialogue;
        } catch {
          return sceneDialogue;
        }
      })()
    : "";

  const systemPrompt = `You are a professional script supervisor / breakdown artist. Analyze the given screenplay scene and identify all production elements needed.

Categories to identify:
- cast: Named characters present or referenced in the scene
- background_actors: Extras, crowds, passersby
- props: Physical objects used by characters
- vehicles: Cars, trucks, bikes, boats, aircraft
- wardrobe: Notable costume pieces mentioned
- makeup_hair: Special makeup, prosthetics, or hair styling
- animals: Any animals present
- special_effects: Practical effects (rain, fog, fire, explosions)
- stunts: Action sequences requiring stunt coordination
- set_dressing: Furniture, decorations, environmental details
- greenery: Plants, trees, landscaping
- special_equipment: Special camera rigs, cranes, etc.
- music: Source music or specific music cues mentioned
- sound: Notable sound effects or audio requirements
- notes: General production notes

Cross-reference with the provided existing characters to use their exact names.

Return a JSON array of objects: [{ "category": string, "name": string, "description": string (optional), "quantity": number (default 1) }]`;

  const charList = existingCharacters.length > 0
    ? `\nExisting project characters: ${existingCharacters.map(c => `${c.name} (${c.role})`).join(", ")}`
    : "";

  const locList = existingLocations.length > 0
    ? `\nExisting project locations: ${existingLocations.map(l => l.name).join(", ")}`
    : "";

  const userMessage = `SCENE: ${sceneHeading}

ACTION:
${sceneAction || "(no action)"}

DIALOGUE:
${dialogueText || "(no dialogue)"}
${charList}${locList}

Identify all breakdown elements. Return JSON array only.`;

  const response = await client.messages.create({
    model: "claude_sonnet_4_6",
    max_tokens: 4096,
    system: systemPrompt,
    messages: [{ role: "user", content: userMessage }],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "[]";
  const parsed = JSON.parse(extractJSON(text));
  return Array.isArray(parsed) ? parsed : (parsed.elements || []);
}
