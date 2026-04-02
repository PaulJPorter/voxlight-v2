import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { sql } from "drizzle-orm";

// ─── Beat Structure Templates ───────────────────────────────────────
export const beatTemplates = sqliteTable("beat_templates", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  author: text("author"),
  description: text("description"),
  isBuiltIn: integer("is_built_in").notNull().default(0),
  beats: text("beats").notNull(), // JSON array of { act, beatName, description, sortOrder }
});

export const insertBeatTemplateSchema = createInsertSchema(beatTemplates).omit({ id: true });
export type InsertBeatTemplate = z.infer<typeof insertBeatTemplateSchema>;
export type BeatTemplate = typeof beatTemplates.$inferSelect;

// ─── Projects ───────────────────────────────────────────────────────
export const projects = sqliteTable("projects", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: text("title").notNull(),
  genre: text("genre").notNull(),
  logline: text("logline"),
  synopsis: text("synopsis"),
  currentPhase: integer("current_phase").notNull().default(0),
  coverImageUrl: text("cover_image_url"),
  beatTemplateId: text("beat_template_id"),
});

export const insertProjectSchema = createInsertSchema(projects).omit({ id: true });
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projects.$inferSelect;

// ─── Story Structure ────────────────────────────────────────────────
export const storyBeats = sqliteTable("story_beats", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id").notNull(),
  act: integer("act").notNull(), // 1, 2, 3
  beatName: text("beat_name").notNull(),
  description: text("description"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const insertStoryBeatSchema = createInsertSchema(storyBeats).omit({ id: true });
export type InsertStoryBeat = z.infer<typeof insertStoryBeatSchema>;
export type StoryBeat = typeof storyBeats.$inferSelect;

// ─── Characters ─────────────────────────────────────────────────────
export const characters = sqliteTable("characters", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id").notNull(),
  name: text("name").notNull(),
  role: text("role").notNull(), // protagonist, antagonist, supporting, etc.
  description: text("description"),
  backstory: text("backstory"),
  traits: text("traits"), // comma-separated or JSON string
  imageUrl: text("image_url"),
  referenceImageUrl: text("reference_image_url"),
  parentCharacterId: text("parent_character_id"),
  ageState: text("age_state"),
  variantLabel: text("variant_label"),
});

export const insertCharacterSchema = createInsertSchema(characters).omit({ id: true });
export type InsertCharacter = z.infer<typeof insertCharacterSchema>;
export type Character = typeof characters.$inferSelect;

// ─── Locations ──────────────────────────────────────────────────────
export const locations = sqliteTable("locations", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  timeOfDay: text("time_of_day"), // dawn, day, dusk, night
  mood: text("mood"),
  imageUrl: text("image_url"),
  referenceImageUrl: text("reference_image_url"),
  parentLocationId: text("parent_location_id"),
  era: text("era"),
  variantLabel: text("variant_label"),
});

export const insertLocationSchema = createInsertSchema(locations).omit({ id: true });
export type InsertLocation = z.infer<typeof insertLocationSchema>;
export type Location = typeof locations.$inferSelect;

// ─── Script / Scenes ────────────────────────────────────────────────
export const scenes = sqliteTable("scenes", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id").notNull(),
  sceneNumber: integer("scene_number").notNull(),
  heading: text("heading").notNull(), // INT. LOCATION - TIME
  action: text("action"),
  dialogue: text("dialogue"), // JSON string of dialogue entries
  notes: text("notes"),
  locationId: text("location_id"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const insertSceneSchema = createInsertSchema(scenes).omit({ id: true });
export type InsertScene = z.infer<typeof insertSceneSchema>;
export type Scene = typeof scenes.$inferSelect;

// ─── Cinematic Profile ─────────────────────────────────────────────
export const cinematicProfiles = sqliteTable("cinematic_profiles", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id").notNull().unique(),
  directors: text("directors"),               // JSON array of strings
  cinematographers: text("cinematographers"), // JSON array of strings
  referenceFilms: text("reference_films"),    // JSON array of strings
  aspectRatio: text("aspect_ratio").notNull().default("16:9"),
  editPacing: text("edit_pacing").notNull().default("moderate"),
  defaultShotSize: text("default_shot_size").default("medium"),
  defaultCameraAngle: text("default_camera_angle").default("eye-level"),
  defaultCameraMotion: text("default_camera_motion").default("static"),
  defaultLensStyle: text("default_lens_style").default("normal"),
  freeTextNotes: text("free_text_notes"),
  storyboardArtStyle: text("storyboard_art_style").default("sketch"),
});

export const insertCinematicProfileSchema = createInsertSchema(cinematicProfiles).omit({ id: true });
export type InsertCinematicProfile = z.infer<typeof insertCinematicProfileSchema>;
export type CinematicProfile = typeof cinematicProfiles.$inferSelect;

// ─── Storyboard Frames ─────────────────────────────────────────────
export const storyboardFrames = sqliteTable("storyboard_frames", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id").notNull(),
  sceneId: text("scene_id"),
  frameNumber: integer("frame_number").notNull(),
  imageUrl: text("image_url"),
  description: text("description"),
  cameraAngle: text("camera_angle"),     // eye-level, low angle, high angle, bird's eye, dutch angle
  cameraMovement: text("camera_movement"), // static, dolly, pan, tilt, tracking, crane, drone, steadicam, handheld
  shotSize: text("shot_size"),           // wide, medium, close-up, extreme close-up
  lensStyle: text("lens_style"),         // wide lens, normal, long lens
  shotType: text("shot_type"),           // establishing, master, insert, reaction, over-the-shoulder, POV, two-shot
  aspectRatio: text("aspect_ratio").default("16:9"),
  styleNotes: text("style_notes"),       // AI cinematography reasoning
  notes: text("notes"),
  sortOrder: integer("sort_order").notNull().default(0),
  // Keep legacy columns for backward compat
  lensType: text("lens_type"),
});

export const insertStoryboardFrameSchema = createInsertSchema(storyboardFrames).omit({ id: true });
export type InsertStoryboardFrame = z.infer<typeof insertStoryboardFrameSchema>;
export type StoryboardFrame = typeof storyboardFrames.$inferSelect;

// ─── Inspirations ─────────────────────────────────────────────────
export const inspirations = sqliteTable("inspirations", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id").notNull(),
  type: text("type").notNull(), // film, show, book, screenplay, image, video, audio, other
  title: text("title").notNull(),
  creator: text("creator"),
  year: text("year"),
  description: text("description"),
  url: text("url"),
  fileUrl: text("file_url"),
  thumbnailUrl: text("thumbnail_url"),
  aiAnalysis: text("ai_analysis"), // JSON string
  sortOrder: integer("sort_order").notNull().default(0),
});

export const insertInspirationSchema = createInsertSchema(inspirations).omit({ id: true });
export type InsertInspiration = z.infer<typeof insertInspirationSchema>;
export type Inspiration = typeof inspirations.$inferSelect;

// ─── Inspiration Tags ─────────────────────────────────────────────
export const inspirationTags = sqliteTable("inspiration_tags", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  inspirationId: text("inspiration_id").notNull(),
  category: text("category").notNull(), // theme, visual_style, narrative, character_archetype, tone, cinematography, music, dialogue, world_building, pacing
  label: text("label").notNull(),
  stance: text("stance").notNull().default("include"), // include, exclude, neutral
  notes: text("notes"),
});

export const insertInspirationTagSchema = createInsertSchema(inspirationTags).omit({ id: true });
export type InsertInspirationTag = z.infer<typeof insertInspirationTagSchema>;
export type InspirationTag = typeof inspirationTags.$inferSelect;

// ─── Breakdown Elements ──────────────────────────────────────────
export const breakdownElements = sqliteTable("breakdown_elements", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id").notNull(),
  sceneId: text("scene_id").notNull(),
  category: text("category").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  quantity: integer("quantity").default(1),
});

export const insertBreakdownElementSchema = createInsertSchema(breakdownElements).omit({ id: true });
export type InsertBreakdownElement = z.infer<typeof insertBreakdownElementSchema>;
export type BreakdownElement = typeof breakdownElements.$inferSelect;

// ─── Stripboard Entries ──────────────────────────────────────────
export const stripboardEntries = sqliteTable("stripboard_entries", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id").notNull(),
  sceneId: text("scene_id"),
  entryType: text("entry_type").notNull().default("scene"),
  sortOrder: integer("sort_order").notNull().default(0),
  dayNumber: integer("day_number"),
  shootDate: text("shoot_date"),
  bannerText: text("banner_text"),
  estimatedTime: text("estimated_time"),
  pageCount: text("page_count"),
  notes: text("notes"),
});

export const insertStripboardEntrySchema = createInsertSchema(stripboardEntries).omit({ id: true });
export type InsertStripboardEntry = z.infer<typeof insertStripboardEntrySchema>;
export type StripboardEntry = typeof stripboardEntries.$inferSelect;

// ─── Cast Numbers ────────────────────────────────────────────────
export const castNumbers = sqliteTable("cast_numbers", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id").notNull(),
  characterId: text("character_id").notNull(),
  castNumber: integer("cast_number").notNull(),
});

export const insertCastNumberSchema = createInsertSchema(castNumbers).omit({ id: true });
export type InsertCastNumber = z.infer<typeof insertCastNumberSchema>;
export type CastNumber = typeof castNumbers.$inferSelect;

// ─── Reference Scripts ────────────────────────────────────────────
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

// ─── Animatic Clips ──────────────────────────────────────────────
export const animaticClips = sqliteTable("animatic_clips", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id").notNull(),
  sceneId: text("scene_id"),
  frameId: text("frame_id").notNull(),
  duration: text("duration").notNull().default("3"),  // seconds as string for SQLite
  motionPreset: text("motion_preset").notNull().default("static"),
  motionIntensity: text("motion_intensity").default("0.15"),
  transitionIn: text("transition_in").notNull().default("cut"),
  transitionDuration: text("transition_duration").default("0.5"),
  sortOrder: integer("sort_order").notNull().default(0),
  audioDialogueUrl: text("audio_dialogue_url"),
  audioSfxUrl: text("audio_sfx_url"),
  notes: text("notes"),
});

export const insertAnimaticClipSchema = createInsertSchema(animaticClips).omit({ id: true });
export type InsertAnimaticClip = z.infer<typeof insertAnimaticClipSchema>;
export type AnimaticClip = typeof animaticClips.$inferSelect;

// ─── Animatic Settings ───────────────────────────────────────────
export const animaticSettings = sqliteTable("animatic_settings", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id").notNull().unique(),
  defaultDuration: text("default_duration").default("3"),
  defaultTransition: text("default_transition").default("cut"),
  defaultMotion: text("default_motion").default("static"),
  tempMusicUrl: text("temp_music_url"),
  tempMusicVolume: text("temp_music_volume").default("0.3"),
  dialogueVolume: text("dialogue_volume").default("1.0"),
  sfxVolume: text("sfx_volume").default("0.7"),
});  

export const insertAnimaticSettingsSchema = createInsertSchema(animaticSettings).omit({ id: true });
export type InsertAnimaticSettings = z.infer<typeof insertAnimaticSettingsSchema>;
export type AnimaticSettings = typeof animaticSettings.$inferSelect;

// ─── Beta Agreements (NDA) ──────────────────────────────────────
export const betaAgreements = sqliteTable("beta_agreements", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  testerName: text("tester_name").notNull(),
  testerEmail: text("tester_email").notNull(),
  agreedAt: text("agreed_at").notNull(),
  ipAddress: text("ip_address"),
  agreementVersion: text("agreement_version").notNull().default("1.0"),
});

export const insertBetaAgreementSchema = createInsertSchema(betaAgreements).omit({ id: true });
export type InsertBetaAgreement = z.infer<typeof insertBetaAgreementSchema>;
export type BetaAgreement = typeof betaAgreements.$inferSelect;

// ─── Beta Feedback ──────────────────────────────────────────────
export const betaFeedback = sqliteTable("beta_feedback", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  testerEmail: text("tester_email").notNull(),
  feedbackType: text("feedback_type").notNull(), // rate_phase, general, bug, feature_request
  phase: text("phase"),
  rating: integer("rating"),
  comment: text("comment"),
  createdAt: text("created_at").notNull(),
});

export const insertBetaFeedbackSchema = createInsertSchema(betaFeedback).omit({ id: true });
export type InsertBetaFeedback = z.infer<typeof insertBetaFeedbackSchema>;
export type BetaFeedback = typeof betaFeedback.$inferSelect;

// ─── Beta Rewards ───────────────────────────────────────────────
export const betaRewards = sqliteTable("beta_rewards", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  testerEmail: text("tester_email").notNull().unique(),
  discountCode: text("discount_code").notNull().unique(),
  discountPercent: integer("discount_percent").notNull().default(30),
  createdAt: text("created_at").notNull(),
  redeemedAt: text("redeemed_at"),
});

export const insertBetaRewardSchema = createInsertSchema(betaRewards).omit({ id: true });
export type InsertBetaReward = z.infer<typeof insertBetaRewardSchema>;
export type BetaReward = typeof betaRewards.$inferSelect;
