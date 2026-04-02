import { useState, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Lightbulb,
  Upload,
  Zap,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Loader2,
  Check,
  Plus,
  Trash2,
  FileText,
  ImagePlus,
  X,
  BookOpen,
  Users,
  MapPin,
  ListOrdered,
  Type,
  Film,
  AlignLeft,
  PenTool,
  Compass,
  Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent } from "@/components/ui/card";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { apiRequest, queryClient, API_BASE } from "@/lib/queryClient";
import type { BeatTemplate } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";

// ─── Constants ──────────────────────────────────────────────────────

const GENRES = [
  "Drama", "Thriller", "Horror", "Sci-Fi", "Comedy",
  "Action", "Romance", "Documentary", "Animation", "Fantasy",
  "Western", "Musical", "Crime", "War", "Mystery",
];

type EntryPath = "scratch" | "import" | "quick" | null;

interface CharacterDraft {
  name: string;
  role: string;
  description: string;
  backstory: string;
  traits: string;
}

interface LocationDraft {
  name: string;
  description: string;
  timeOfDay: string;
  mood: string;
}

interface BeatDraft {
  act: number;
  beatName: string;
  description: string;
  sortOrder: number;
}

interface InspirationDraft {
  type: string;
  title: string;
  creator: string;
  year: string;
  description: string;
}

// ─── Step Definitions ──────────────────────────────────────────────

const DEV_STEPS = [
  { id: "concept", label: "Concept", icon: Lightbulb, description: "Your initial idea or inspiration" },
  { id: "inspirations", label: "Inspirations", icon: Compass, description: "Creative references" },
  { id: "genre", label: "Genre", icon: Film, description: "Genre and tone" },
  { id: "structure", label: "Structure", icon: Layers, description: "Story framework" },
  { id: "title", label: "Title", icon: Type, description: "Working title" },
  { id: "logline", label: "Logline", icon: AlignLeft, description: "One-sentence pitch" },
  { id: "synopsis", label: "Synopsis", icon: BookOpen, description: "Story summary" },
  { id: "characters", label: "Characters", icon: Users, description: "Key characters" },
  { id: "locations", label: "Locations", icon: MapPin, description: "Settings and places" },
  { id: "beats", label: "Beat Sheet", icon: ListOrdered, description: "Story structure" },
];

// ─── Main Component ────────────────────────────────────────────────

export default function NewProject() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Path selection
  const [selectedPath, setSelectedPath] = useState<EntryPath>(null);

  // Development state
  const [activeStep, setActiveStep] = useState(0);
  const [concept, setConcept] = useState("");
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [genre, setGenre] = useState("");
  const [title, setTitle] = useState("");
  const [logline, setLogline] = useState("");
  const [synopsis, setSynopsis] = useState("");
  const [characters, setCharacters] = useState<CharacterDraft[]>([]);
  const [locations, setLocations] = useState<LocationDraft[]>([]);
  const [beats, setBeats] = useState<BeatDraft[]>([]);
  const [inspirationDrafts, setInspirationDrafts] = useState<InspirationDraft[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);

  // Quick start state
  const [quickTitle, setQuickTitle] = useState("");
  const [quickGenre, setQuickGenre] = useState("");

  // Import state
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importText, setImportText] = useState("");
  const [importMode, setImportMode] = useState<"file" | "paste">("file");
  const [importTitle, setImportTitle] = useState("");
  const [importGenre, setImportGenre] = useState("");
  const importFileRef = useRef<HTMLInputElement>(null);

  // AI assist state
  const [aiLoading, setAiLoading] = useState<string | null>(null);

  // Templates
  const { data: beatTemplates } = useQuery<BeatTemplate[]>({
    queryKey: ["/api/beat-templates"],
  });

  // Get current project data for AI context
  const getCurrentData = useCallback(() => ({
    concept,
    genre,
    title,
    logline,
    synopsis,
    characters,
    locations,
    beats,
    inspirations: inspirationDrafts.filter(i => i.title).map(i => ({
      title: i.title,
      type: i.type,
      tags: [],
    })),
  }), [concept, genre, title, logline, synopsis, characters, locations, beats, inspirationDrafts]);

  // ─── Image Upload ──────────────────────────────────────────────

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result as string;
      setImagePreview(result);
      setImageBase64(result);
    };
    reader.readAsDataURL(file);
  };

  // ─── AI Assist Mutation ──────────────────────────────────────────

  const aiAssistMutation = useMutation({
    mutationFn: async ({ step, prompt }: { step: string; prompt?: string }) => {
      const res = await apiRequest("POST", /api/develop/assist-step", {
        step,
        currentData: getCurrentData(),
        prompt,
      });
      return res.json();
    },
    onSuccess: (data, variables) => {
      const { step } = variables;
      if (step === "logline" && data.logline) setLogline(data.logline);
      if (step === "synopsis" && data.synopsis) setSynopsis(data.synopsis);
      if (step === "characters" && data.characters) setCharacters(data.characters);
      if (step === "locations" && data.locations) setLocations(data.locations);
      if (step === "beats" && data.beats) setBeats(data.beats);
      if (step === "genre" && data.genre) {
        const match = GENRES.find(g => g.toLowerCase() === data.genre.toLowerCase());
        setGenre(match || data.genre);
      }
      if (step === "title" && data.title) setTitle(data.title);
      setAiLoading(null);
      toast({ title: "AI suggestion applied", description: `${step} has been updated` });
    },
    onError: (err: Error) => {
      setAiLoading(null);
      toast({ title: "AI assist failed", description: err.message, variant: "destructive" });
    },
  });

  const handleAiAssist = (step: string) => {
    setAiLoading(step);
    aiAssistMutation.mutate({ step });
  };

  // ─── Create Project ──────────────────────────────────────────────

  const createProjectMutation = useMutation({
    mutationFn: async (data: {
      title: string;
      genre: string;
      logline?: string;
      synopsis?: string;
      characters?: CharacterDraft[];
      locations?: LocationDraft[];
      beats?: BeatDraft[];
      inspirations?: InspirationDraft[];
    }) => {
      const projectRes = await apiRequest("POST", /api/projects", {
        title: data.title,
        genre: data.genre,
        logline: data.logline || null,
        synopsis: data.synopsis || null,
      });
      const project = await projectRes.json();

      if (data.characters?.length) {
        for (const char of data.characters) {
          await apiRequest("POST", `/api/projects/${project.id}/characters`, {
            name: char.name,
            role: char.role,
            description: char.description,
            backstory: char.backstory,
            traits: char.traits,
          });
        }
      }

      if (data.locations?.length) {
        for (const loc of data.locations) {
          await apiRequest("POST", `/api/projects/${project.id}/locations`, {
            name: loc.name,
            description: loc.description,
            timeOfDay: loc.timeOfDay,
            mood: loc.mood,
          });
        }
      }

      if (data.beats?.length) {
        for (const beat of data.beats) {
          await apiRequest("POST", `/api/projects/${project.id}/story-beats`, {
            act: beat.act,
            beatName: beat.beatName,
            description: beat.description,
            sortOrder: beat.sortOrder,
          });
        }
      }

      if (data.inspirations?.length) {
        for (const insp of data.inspirations) {
          await apiRequest("POST", `/api/projects/${project.id}/inspirations`, {
            type: insp.type,
            title: insp.title,
            creator: insp.creator || null,
            year: insp.year || null,
            description: insp.description || null,
          });
        }
      }

      return project;
    },
    onSuccess: (project) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      setLocation(`/project/${project.id}`);
      toast({ title: "Project created", description: `"${project.title}" is ready` });
    },
    onError: (err: Error) => {
      toast({ title: "Creation failed", description: err.message, variant: "destructive" });
    },
  });

  // ─── Import Upload ──────────────────────────────────────────────

  const importMutation = useMutation({
    mutationFn: async () => {
      // First create a minimal project
      const projectRes = await apiRequest("POST", /api/projects", {
        title: importTitle || "Untitled Project",
        genre: importGenre || "Drama",
      });
      const project = await projectRes.json();

      // Then upload the script to it
      if (importMode === "file" && importFile) {
        const formData = new FormData();
        formData.append("file", importFile);
        formData.append("mode", "replace");
        const uploadRes = await fetch(`${API_BASE}/api/projects/${project.id}/upload-script`, {
          method: "POST",
          body: formData,
        });
        if (!uploadRes.ok) {
          const err = await uploadRes.text();
          throw new Error(err);
        }
      } else if (importText.trim()) {
        await apiRequest("POST", `/api/projects/${project.id}/upload-script`, {
          scriptText: importText,
          mode: "replace",
        });
      }

      // Re-fetch the project (upload may have updated title)
      const updatedRes = await apiRequest("GET", `/api/projects/${project.id}`);
      return updatedRes.json();
    },
    onSuccess: (project) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      setLocation(`/project/${project.id}`);
      toast({ title: "Project imported", description: `"${project.title}" is ready` });
    },
    onError: (err: Error) => {
      toast({ title: "Import failed", description: err.message, variant: "destructive" });
    },
  });

  const handleCreateFromScratch = () => {
    if (!title && !genre) {
      toast({ title: "Need at least a title or genre", variant: "destructive" });
      return;
    }
    createProjectMutation.mutate({
      title: title || "Untitled Project",
      genre: genre || "Drama",
      logline: logline || undefined,
      synopsis: synopsis || undefined,
      characters: characters.filter(c => c.name),
      locations: locations.filter(l => l.name),
      beats: beats.filter(b => b.beatName),
      inspirations: inspirationDrafts.filter(i => i.title.trim()),
    });
  };

  const handleQuickStart = () => {
    if (!quickTitle) {
      toast({ title: "Please enter a title", variant: "destructive" });
      return;
    }
    createProjectMutation.mutate({
      title: quickTitle,
      genre: quickGenre || "Drama",
    });
  };

  // ─── Step completeness checks ──────────────────────────────────

  const stepHasContent = (stepId: string): boolean => {
    switch (stepId) {
      case "concept": return !!concept.trim();
      case "inspirations": return inspirationDrafts.some(i => i.title.trim());
      case "genre": return !!genre;
      case "structure": return !!selectedTemplateId;
      case "title": return !!title.trim();
      case "logline": return !!logline.trim();
      case "synopsis": return !!synopsis.trim();
      case "characters": return characters.some(c => c.name.trim());
      case "locations": return locations.some(l => l.name.trim());
      case "beats": return beats.some(b => b.beatName.trim());
      default: return false;
    }
  };

  // ─── AI Assist Button ──────────────────────────────────────────

  const AiAssistButton = ({ step, disabled }: { step: string; disabled?: boolean }) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5 text-xs text-teal-400 hover:text-teal-300 hover:bg-teal-400/10"
          onClick={() => handleAiAssist(step)}
          disabled={disabled || aiLoading === step}
          data-testid={`ai-assist-${step}`}
        >
          {aiLoading === step ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          AI Assist
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        <p>Let AI suggest content based on what you have so far</p>
      </TooltipContent>
    </Tooltip>
  );

  // ─── Render: Path Selection ──────────────────────────────────────

  if (!selectedPath) {
    return (
      <div className="min-h-screen">
        <header className="flex items-center gap-4 border-b border-border px-6 py-4">
          <SidebarTrigger />
          <div>
            <h1 className="text-xl font-bold tracking-tight">New Project</h1>
            <p className="text-sm text-muted-foreground">How would you like to get started?</p>
          </div>
        </header>

        <main className="max-w-3xl mx-auto px-6 py-12">
          <div className="grid gap-4">
            {/* Start from Scratch */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
            >
              <Card
                className="cursor-pointer hover:border-primary/40 transition-all group"
                onClick={() => setSelectedPath("scratch")}
                data-testid="path-scratch"
              >
                <CardContent className="flex items-center gap-5 p-5">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 group-hover:bg-primary/20 transition-colors">
                    <Lightbulb className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-base font-semibold group-hover:text-primary transition-colors">
                      Start from Scratch
                    </h3>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      Develop your story step by step — from a vague idea to a full project. 
                      Start with whatever you have: a character, a setting, a "what if" question, or just a feeling.
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
                </CardContent>
              </Card>
            </motion.div>

            {/* Bring What You Have */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <Card
                className="cursor-pointer hover:border-primary/40 transition-all group"
                onClick={() => setSelectedPath("import")}
                data-testid="path-import"
              >
                <CardContent className="flex items-center gap-5 p-5">
                  <div className="w-12 h-12 rounded-xl bg-teal-400/10 flex items-center justify-center shrink-0 group-hover:bg-teal-400/20 transition-colors">
                    <Upload className="h-6 w-6 text-teal-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-base font-semibold group-hover:text-primary transition-colors">
                      Bring What You Have
                    </h3>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      Upload a finished screenplay, import from Final Draft (FDX), 
                      or paste a script. Voxlight will extract scenes, characters, and locations automatically.
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
                </CardContent>
              </Card>
            </motion.div>

            {/* Quick Start */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
            >
              <Card
                className="cursor-pointer hover:border-primary/40 transition-all group"
                onClick={() => setSelectedPath("quick")}
                data-testid="path-quick"
              >
                <CardContent className="flex items-center gap-5 p-5">
                  <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center shrink-0 group-hover:bg-amber-500/20 transition-colors">
                    <Zap className="h-6 w-6 text-amber-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-base font-semibold group-hover:text-primary transition-colors">
                      Quick Start
                    </h3>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      Just give it a title and genre. Jump straight into the workspace and 
                      build out your project from there. Best for experienced writers.
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
                </CardContent>
              </Card>
            </motion.div>
          </div>

          <Button
            variant="ghost"
            size="sm"
            className="mt-6 text-muted-foreground"
            onClick={() => setLocation("/")}
            data-testid="back-to-projects"
          >
            <ChevronLeft className="h-4 w-4 mr-1" />
            Back to Projects
          </Button>
        </main>
      </div>
    );
  }

  // ─── Render: Quick Start ─────────────────────────────────────────

  if (selectedPath === "quick") {
    return (
      <div className="min-h-screen">
        <header className="flex items-center gap-4 border-b border-border px-6 py-4">
          <SidebarTrigger />
          <div>
            <h1 className="text-xl font-bold tracking-tight">Quick Start</h1>
            <p className="text-sm text-muted-foreground">Name your project and jump in</p>
          </div>
        </header>

        <main className="max-w-lg mx-auto px-6 py-12">
          <div className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="quick-title">Title</Label>
              <Input
                id="quick-title"
                placeholder="My Film Project"
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                autoFocus
                data-testid="quick-title-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="quick-genre">Genre</Label>
              <Select value={quickGenre} onValueChange={setQuickGenre}>
                <SelectTrigger data-testid="quick-genre-select">
                  <SelectValue placeholder="Select genre" />
                </SelectTrigger>
                <SelectContent>
                  {GENRES.map((g) => (
                    <SelectItem key={g} value={g}>{g}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center gap-3 mt-8">
            <Button
              variant="outline"
              onClick={() => setSelectedPath(null)}
              data-testid="quick-back"
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Back
            </Button>
            <Button
              onClick={handleQuickStart}
              disabled={!quickTitle || createProjectMutation.isPending}
              className="flex-1"
              data-testid="quick-create"
            >
              {createProjectMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Project"
              )}
            </Button>
          </div>
        </main>
      </div>
    );
  }

  // ─── Render: Import ──────────────────────────────────────────────

  if (selectedPath === "import") {
    return (
      <div className="min-h-screen">
        <header className="flex items-center gap-4 border-b border-border px-6 py-4">
          <SidebarTrigger />
          <div>
            <h1 className="text-xl font-bold tracking-tight">Import Script</h1>
            <p className="text-sm text-muted-foreground">Upload or paste your screenplay</p>
          </div>
        </header>

        <main className="max-w-xl mx-auto px-6 py-12">
          <div className="space-y-5">
            {/* Title & Genre */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Project Title</Label>
                <Input
                  placeholder="Auto-detected from script"
                  value={importTitle}
                  onChange={(e) => setImportTitle(e.target.value)}
                  data-testid="import-title"
                />
              </div>
              <div className="space-y-2">
                <Label>Genre</Label>
                <Select value={importGenre} onValueChange={setImportGenre}>
                  <SelectTrigger data-testid="import-genre">
                    <SelectValue placeholder="Select genre" />
                  </SelectTrigger>
                  <SelectContent>
                    {GENRES.map((g) => (
                      <SelectItem key={g} value={g}>{g}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Separator />

            {/* Mode toggle */}
            <div className="flex gap-2">
              <Button
                variant={importMode === "file" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setImportMode("file")}
                data-testid="import-mode-file"
              >
                <Upload className="h-3.5 w-3.5 mr-1.5" />
                Upload File
              </Button>
              <Button
                variant={importMode === "paste" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setImportMode("paste")}
                data-testid="import-mode-paste"
              >
                <FileText className="h-3.5 w-3.5 mr-1.5" />
                Paste Text
              </Button>
            </div>

            {importMode === "file" ? (
              <div className="space-y-3">
                {importFile ? (
                  <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
                    <FileText className="h-5 w-5 text-primary shrink-0" />
                    <span className="text-sm font-medium truncate flex-1">{importFile.name}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => {
                        setImportFile(null);
                        if (importFileRef.current) importFileRef.current.value = "";
                      }}
                      data-testid="import-remove-file"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : (
                  <div
                    className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-8 text-center cursor-pointer hover:border-primary/40 transition-colors"
                    onClick={() => importFileRef.current?.click()}
                    data-testid="import-file-dropzone"
                  >
                    <input
                      ref={importFileRef}
                      type="file"
                      accept=".pdf,.txt,.fdx,.fountain,.doc,.docx"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) setImportFile(f);
                      }}
                    />
                    <Upload className="h-8 w-8 mx-auto text-muted-foreground/40 mb-3" />
                    <p className="text-sm text-muted-foreground font-medium">
                      Drop your screenplay here or click to browse
                    </p>
                    <p className="text-xs text-muted-foreground/60 mt-1">
                      PDF, TXT, FDX (Final Draft), Fountain
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <Textarea
                placeholder="Paste your screenplay text here..."
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                className="min-h-[200px] font-mono text-sm"
                data-testid="import-paste-area"
              />
            )}
          </div>

          <div className="flex items-center gap-3 mt-8">
            <Button
              variant="outline"
              onClick={() => setSelectedPath(null)}
              data-testid="import-back"
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Back
            </Button>
            <Button
              onClick={() => importMutation.mutate()}
              disabled={
                importMutation.isPending ||
                (importMode === "file" ? !importFile : !importText.trim())
              }
              className="flex-1"
              data-testid="import-create"
            >
              {importMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Importing...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4 mr-2" />
                  Import & Create Project
                </>
              )}
            </Button>
          </div>
        </main>
      </div>
    );
  }

  // ─── Render: Start from Scratch (Guided Development) ─────────────

  const currentStepDef = DEV_STEPS[activeStep];

  return (
    <div className="min-h-screen flex flex-col">
      <header className="flex items-center gap-4 border-b border-border px-6 py-3">
        <SidebarTrigger />
        <div className="flex-1">
          <h1 className="text-xl font-bold tracking-tight">
            {title || "New Project"}
          </h1>
          <p className="text-xs text-muted-foreground">
            Develop your story · {currentStepDef.label}
          </p>
        </div>
        <Button
          onClick={handleCreateFromScratch}
          disabled={(!title && !genre) || createProjectMutation.isPending}
          size="sm"
          data-testid="create-project-final"
        >
          {createProjectMutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
              Creating...
            </>
          ) : (
            <>
              <Check className="h-4 w-4 mr-1.5" />
              Create Project
            </>
          )}
        </Button>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Step Sidebar */}
        <nav className="w-56 border-r border-border bg-muted/20 shrink-0 overflow-y-auto" data-testid="dev-step-sidebar">
          <div className="py-3 px-2 space-y-0.5">
            {DEV_STEPS.map((step, idx) => {
              const Icon = step.icon;
              const isActive = activeStep === idx;
              const hasContent = stepHasContent(step.id);
              return (
                <button
                  key={step.id}
                  onClick={() => setActiveStep(idx)}
                  className={`
                    w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all text-left
                    ${isActive
                      ? "bg-primary/10 text-primary font-medium"
                      : hasContent
                        ? "text-foreground hover:bg-muted/50"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                    }
                  `}
                  data-testid={`dev-step-${step.id}`}
                >
                  {hasContent && !isActive ? (
                    <Check className="h-4 w-4 text-teal-400 shrink-0" />
                  ) : (
                    <Icon className="h-4 w-4 shrink-0" />
                  )}
                  <span className="truncate">{step.label}</span>
                </button>
              );
            })}
          </div>

          <Separator className="mx-3" />

          <div className="px-3 py-3">
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start text-xs text-muted-foreground"
              onClick={() => setSelectedPath(null)}
              data-testid="dev-back-to-paths"
            >
              <ChevronLeft className="h-3.5 w-3.5 mr-1" />
              Change start method
            </Button>
          </div>
        </nav>

        {/* Step Content */}
        <div className="flex-1 overflow-hidden">
          <ScrollArea className="h-full">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStepDef.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.15 }}
                className="max-w-2xl mx-auto px-6 py-6"
              >
                {/* Concept Step */}
                {currentStepDef.id === "concept" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-lg font-semibold">What's your idea?</h2>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          Describe anything that sparks a story — a character, a setting, a "what if" question, a theme, a visual.
                        </p>
                      </div>
                    </div>
                    <Textarea
                      placeholder="A retired astronaut living alone on a Mars colony, haunted by the crew she couldn't save..."
                      value={concept}
                      onChange={(e) => setConcept(e.target.value)}
                      className="min-h-[140px] resize-none"
                      autoFocus
                      data-testid="concept-input"
                    />

                    <div className="space-y-2">
                      <Label className="text-sm text-muted-foreground">Inspiration image (optional)</Label>
                      {imagePreview ? (
                        <div className="relative inline-block">
                          <img
                            src={imagePreview}
                            alt="Inspiration"
                            className="max-h-36 rounded-lg border border-border"
                          />
                          <Button
                            variant="destructive"
                            size="icon"
                            className="absolute -top-2 -right-2 h-6 w-6 rounded-full"
                            onClick={() => {
                              setImagePreview(null);
                              setImageBase64(null);
                              if (fileInputRef.current) fileInputRef.current.value = "";
                            }}
                            data-testid="remove-concept-image"
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      ) : (
                        <div
                          className="border-2 border-dashed border-muted-foreground/20 rounded-lg p-5 text-center cursor-pointer hover:border-primary/30 transition-colors"
                          onClick={() => fileInputRef.current?.click()}
                          data-testid="concept-image-upload"
                        >
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={handleImageUpload}
                          />
                          <ImagePlus className="h-5 w-5 mx-auto text-muted-foreground/40 mb-1.5" />
                          <p className="text-xs text-muted-foreground">
                            Upload a photo, artwork, or sketch
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="flex justify-end pt-2">
                      <Button
                        size="sm"
                        onClick={() => setActiveStep(1)}
                        disabled={!concept.trim()}
                        data-testid="concept-next"
                      >
                        Next: Inspirations
                        <ChevronRight className="h-4 w-4 ml-1" />
                      </Button>
                    </div>
                  </div>
                )}

                {/* Inspirations Step */}
                {currentStepDef.id === "inspirations" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-lg font-semibold">Creative References</h2>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          Add films, books, art, or other works that inspire this project. You can expand these later in the Inspirations Board.
                        </p>
                      </div>
                    </div>

                    {inspirationDrafts.map((insp, idx) => (
                      <Card key={idx} className="border-border/50">
                        <CardContent className="p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-medium text-muted-foreground">
                              Reference {idx + 1}
                            </span>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-muted-foreground hover:text-destructive"
                              onClick={() => setInspirationDrafts(prev => prev.filter((_, i) => i !== idx))}
                              data-testid={`remove-inspiration-${idx}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <Label className="text-xs">Title</Label>
                              <Input
                                placeholder="e.g. Blade Runner"
                                value={insp.title}
                                onChange={(e) => {
                                  const updated = [...inspirationDrafts];
                                  updated[idx] = { ...updated[idx], title: e.target.value };
                                  setInspirationDrafts(updated);
                                }}
                                data-testid={`inspiration-title-${idx}`}
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label className="text-xs">Type</Label>
                              <Select
                                value={insp.type}
                                onValueChange={(val) => {
                                  const updated = [...inspirationDrafts];
                                  updated[idx] = { ...updated[idx], type: val };
                                  setInspirationDrafts(updated);
                                }}
                              >
                                <SelectTrigger data-testid={`inspiration-type-${idx}`}>
                                  <SelectValue placeholder="Select type" />
                                </SelectTrigger>
                                <SelectContent>
                                  {["film", "show", "book", "screenplay", "image", "video", "audio", "other"].map((t) => (
                                    <SelectItem key={t} value={t}>
                                      {t.charAt(0).toUpperCase() + t.slice(1)}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <Label className="text-xs">Creator (optional)</Label>
                              <Input
                                placeholder="Director, author..."
                                value={insp.creator}
                                onChange={(e) => {
                                  const updated = [...inspirationDrafts];
                                  updated[idx] = { ...updated[idx], creator: e.target.value };
                                  setInspirationDrafts(updated);
                                }}
                                data-testid={`inspiration-creator-${idx}`}
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label className="text-xs">Year (optional)</Label>
                              <Input
                                placeholder="2024"
                                value={insp.year}
                                onChange={(e) => {
                                  const updated = [...inspirationDrafts];
                                  updated[idx] = { ...updated[idx], year: e.target.value };
                                  setInspirationDrafts(updated);
                                }}
                                data-testid={`inspiration-year-${idx}`}
                              />
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs">Why it inspires you (optional)</Label>
                            <Textarea
                              placeholder="What about this work speaks to your project?"
                              value={insp.description}
                              onChange={(e) => {
                                const updated = [...inspirationDrafts];
                                updated[idx] = { ...updated[idx], description: e.target.value };
                                setInspirationDrafts(updated);
                              }}
                              className="min-h-[60px] resize-none"
                              data-testid={`inspiration-description-${idx}`}
                            />
                          </div>
                        </CardContent>
                      </Card>
                    ))}

                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 border-dashed"
                      onClick={() =>
                        setInspirationDrafts(prev => [
                          ...prev,
                          { type: "film", title: "", creator: "", year: "", description: "" },
                        ])
                      }
                      data-testid="add-inspiration-draft"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Reference
                    </Button>

                    <StepNav
                      onBack={() => setActiveStep(0)}
                      onNext={() => setActiveStep(2)}
                      nextLabel="Next: Genre"
                    />
                  </div>
                )}

                {/* Genre Step */}
                {currentStepDef.id === "genre" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-lg font-semibold">Genre & Tone</h2>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          What kind of film are you making?
                        </p>
                      </div>
                      <AiAssistButton step="genre" disabled={!concept.trim()} />
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {GENRES.map((g) => (
                        <button
                          key={g}
                          onClick={() => setGenre(g)}
                          className={`
                            px-3 py-2.5 rounded-lg text-sm font-medium transition-all border
                            ${genre === g
                              ? "bg-primary/15 border-primary/50 text-primary"
                              : "bg-muted/20 border-border/50 text-muted-foreground hover:text-foreground hover:border-border"
                            }
                          `}
                          data-testid={`genre-option-${g.toLowerCase()}`}
                        >
                          {g}
                        </button>
                      ))}
                    </div>

                    <StepNav
                      onBack={() => setActiveStep(1)}
                      onNext={() => setActiveStep(3)}
                      nextLabel="Next: Structure"
                      nextDisabled={!genre}
                    />
                  </div>
                )}

                {/* Structure Step */}
                {currentStepDef.id === "structure" && (
                  <div className="space-y-4">
                    <div>
                      <h2 className="text-lg font-semibold">Story Structure</h2>
                      <p className="text-sm text-muted-foreground mt-0.5">
                        Choose a beat structure template to organize your story, or go freeform.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-2">
                      {/* Freeform option */}
                      <button
                        onClick={() => {
                          setSelectedTemplateId("freeform");
                          setBeats([]);
                        }}
                        className={`
                          text-left px-4 py-3 rounded-lg border transition-all
                          ${selectedTemplateId === "freeform"
                            ? "bg-primary/15 border-primary/50"
                            : "bg-muted/20 border-border/50 hover:border-border"
                          }
                        `}
                        data-testid="structure-freeform"
                      >
                        <span className="text-sm font-medium">Freeform (No Template)</span>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Add your own beats from scratch in the Story Workshop.
                        </p>
                      </button>

                      {/* Template options */}
                      {beatTemplates?.map((tmpl) => {
                        const beats = JSON.parse(tmpl.beats) as { act: number; beatName: string; description: string; sortOrder: number }[];
                        return (
                          <button
                            key={tmpl.id}
                            onClick={() => {
                              setSelectedTemplateId(tmpl.id);
                              setBeats(beats.map((b) => ({
                                act: b.act,
                                beatName: b.beatName,
                                description: "",
                                sortOrder: b.sortOrder,
                              })));
                            }}
                            className={`
                              text-left px-4 py-3 rounded-lg border transition-all
                              ${selectedTemplateId === tmpl.id
                                ? "bg-amber-400/10 border-amber-400/50"
                                : "bg-muted/20 border-border/50 hover:border-border"
                              }
                            `}
                            data-testid={`structure-template-${tmpl.id}`}
                          >
                            <div className="flex items-center gap-2">
                              <Layers className="h-4 w-4 text-amber-400" />
                              <span className="text-sm font-medium">{tmpl.name}</span>
                              <span className="text-[10px] text-muted-foreground">({beats.length} beats)</span>
                            </div>
                            {tmpl.author && (
                              <p className="text-[11px] text-muted-foreground mt-0.5 ml-6">{tmpl.author}</p>
                            )}
                            {tmpl.description && (
                              <p className="text-xs text-muted-foreground mt-0.5 ml-6">{tmpl.description}</p>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <StepNav
                      onBack={() => setActiveStep(2)}
                      onNext={() => setActiveStep(4)}
                      nextLabel="Next: Title"
                    />
                  </div>
                )}

                {/* Title Step */}
                {currentStepDef.id === "title" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-lg font-semibold">Working Title</h2>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          You can always change this later.
                        </p>
                      </div>
                      <AiAssistButton step="title" disabled={!concept.trim() && !genre} />
                    </div>

                    <Input
                      placeholder="The Last Signal"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="text-lg font-medium h-12"
                      autoFocus
                      data-testid="title-input"
                    />

                    <StepNav
                      onBack={() => setActiveStep(3)}
                      onNext={() => setActiveStep(5)}
                      nextLabel="Next: Logline"
                      nextDisabled={!title.trim()}
                    />
                  </div>
                )}

                {/* Logline Step */}
                {currentStepDef.id === "logline" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-lg font-semibold">Logline</h2>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          One sentence that captures your story's protagonist, conflict, and stakes.
                        </p>
                      </div>
                      <AiAssistButton step="logline" />
                    </div>

                    <Textarea
                      placeholder="When [protagonist] is [inciting incident], they must [goal] before [stakes]."
                      value={logline}
                      onChange={(e) => setLogline(e.target.value)}
                      className="min-h-[80px] resize-none"
                      autoFocus
                      data-testid="logline-input"
                    />

                    <StepNav
                      onBack={() => setActiveStep(4)}
                      onNext={() => setActiveStep(6)}
                      nextLabel="Next: Synopsis"
                    />
                  </div>
                )}

                {/* Synopsis Step */}
                {currentStepDef.id === "synopsis" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-lg font-semibold">Synopsis</h2>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          A 2-3 paragraph overview of your story's arc.
                        </p>
                      </div>
                      <AiAssistButton step="synopsis" />
                    </div>

                    <Textarea
                      placeholder="In the opening act..."
                      value={synopsis}
                      onChange={(e) => setSynopsis(e.target.value)}
                      className="min-h-[200px] resize-none"
                      autoFocus
                      data-testid="synopsis-input"
                    />

                    <StepNav
                      onBack={() => setActiveStep(5)}
                      onNext={() => setActiveStep(7)}
                      nextLabel="Next: Characters"
                    />
                  </div>
                )}

                {/* Characters Step */}
                {currentStepDef.id === "characters" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-lg font-semibold">Characters</h2>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          Define your key players.
                        </p>
                      </div>
                      <AiAssistButton step="characters" />
                    </div>

                    <div className="space-y-3">
                      {characters.map((char, i) => (
                        <div key={i} className="rounded-lg bg-muted/20 border border-border/50 p-3 space-y-2">
                          <div className="flex gap-2">
                            <Input
                              value={char.name}
                              onChange={(e) => {
                                const c = [...characters];
                                c[i] = { ...c[i], name: e.target.value };
                                setCharacters(c);
                              }}
                              placeholder="Name"
                              className="flex-1 h-8 text-sm"
                              data-testid={`char-name-${i}`}
                            />
                            <Select
                              value={char.role}
                              onValueChange={(v) => {
                                const c = [...characters];
                                c[i] = { ...c[i], role: v };
                                setCharacters(c);
                              }}
                            >
                              <SelectTrigger className="w-32 h-8" data-testid={`char-role-${i}`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="protagonist">Protagonist</SelectItem>
                                <SelectItem value="antagonist">Antagonist</SelectItem>
                                <SelectItem value="supporting">Supporting</SelectItem>
                                <SelectItem value="minor">Minor</SelectItem>
                              </SelectContent>
                            </Select>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 shrink-0"
                              onClick={() => setCharacters(characters.filter((_, j) => j !== i))}
                              data-testid={`char-delete-${i}`}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                          <Textarea
                            value={char.description}
                            onChange={(e) => {
                              const c = [...characters];
                              c[i] = { ...c[i], description: e.target.value };
                              setCharacters(c);
                            }}
                            placeholder="Brief description, key traits, motivation..."
                            className="resize-none text-xs min-h-[48px]"
                            rows={2}
                            data-testid={`char-desc-${i}`}
                          />
                        </div>
                      ))}

                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() =>
                          setCharacters([
                            ...characters,
                            { name: "", role: "supporting", description: "", backstory: "", traits: "" },
                          ])
                        }
                        data-testid="add-character"
                      >
                        <Plus className="h-3.5 w-3.5 mr-1.5" />
                        Add Character
                      </Button>
                    </div>

                    <StepNav
                      onBack={() => setActiveStep(6)}
                      onNext={() => setActiveStep(8)}
                      nextLabel="Next: Locations"
                    />
                  </div>
                )}

                {/* Locations Step */}
                {currentStepDef.id === "locations" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-lg font-semibold">Locations</h2>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          Where does your story take place?
                        </p>
                      </div>
                      <AiAssistButton step="locations" />
                    </div>

                    <div className="space-y-3">
                      {locations.map((loc, i) => (
                        <div key={i} className="flex gap-2 items-start">
                          <div className="flex-1 space-y-1.5">
                            <Input
                              value={loc.name}
                              onChange={(e) => {
                                const l = [...locations];
                                l[i] = { ...l[i], name: e.target.value };
                                setLocations(l);
                              }}
                              placeholder="Location name"
                              className="h-8 text-sm"
                              data-testid={`loc-name-${i}`}
                            />
                            <Input
                              value={loc.description}
                              onChange={(e) => {
                                const l = [...locations];
                                l[i] = { ...l[i], description: e.target.value };
                                setLocations(l);
                              }}
                              placeholder="Brief description"
                              className="h-8 text-xs"
                              data-testid={`loc-desc-${i}`}
                            />
                          </div>
                          <Select
                            value={loc.timeOfDay}
                            onValueChange={(v) => {
                              const l = [...locations];
                              l[i] = { ...l[i], timeOfDay: v };
                              setLocations(l);
                            }}
                          >
                            <SelectTrigger className="w-24 h-8" data-testid={`loc-tod-${i}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="dawn">Dawn</SelectItem>
                              <SelectItem value="day">Day</SelectItem>
                              <SelectItem value="dusk">Dusk</SelectItem>
                              <SelectItem value="night">Night</SelectItem>
                            </SelectContent>
                          </Select>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 shrink-0"
                            onClick={() => setLocations(locations.filter((_, j) => j !== i))}
                            data-testid={`loc-delete-${i}`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      ))}

                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() =>
                          setLocations([
                            ...locations,
                            { name: "", description: "", timeOfDay: "day", mood: "" },
                          ])
                        }
                        data-testid="add-location"
                      >
                        <Plus className="h-3.5 w-3.5 mr-1.5" />
                        Add Location
                      </Button>
                    </div>

                    <StepNav
                      onBack={() => setActiveStep(7)}
                      onNext={() => setActiveStep(9)}
                      nextLabel="Next: Beat Sheet"
                    />
                  </div>
                )}

                {/* Beat Sheet Step */}
                {currentStepDef.id === "beats" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-lg font-semibold">Beat Sheet</h2>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          Story structure using Save the Cat! beats.
                        </p>
                      </div>
                      <AiAssistButton step="beats" />
                    </div>

                    {beats.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-muted-foreground/25 p-8 text-center">
                        <ListOrdered className="h-8 w-8 mx-auto text-muted-foreground/30 mb-3" />
                        <p className="text-sm text-muted-foreground mb-3">
                          No beats yet. Add them manually or let AI generate a structure.
                        </p>
                        <div className="flex gap-2 justify-center">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const defaultBeats: BeatDraft[] = [
                                { act: 1, beatName: "Opening Image", description: "", sortOrder: 0 },
                                { act: 1, beatName: "Theme Stated", description: "", sortOrder: 1 },
                                { act: 1, beatName: "Set-Up", description: "", sortOrder: 2 },
                                { act: 1, beatName: "Catalyst", description: "", sortOrder: 3 },
                                { act: 1, beatName: "Debate", description: "", sortOrder: 4 },
                                { act: 2, beatName: "Break into Two", description: "", sortOrder: 5 },
                                { act: 2, beatName: "B Story", description: "", sortOrder: 6 },
                                { act: 2, beatName: "Fun and Games", description: "", sortOrder: 7 },
                                { act: 2, beatName: "Midpoint", description: "", sortOrder: 8 },
                                { act: 2, beatName: "Bad Guys Close In", description: "", sortOrder: 9 },
                                { act: 2, beatName: "All Is Lost", description: "", sortOrder: 10 },
                                { act: 2, beatName: "Dark Night of the Soul", description: "", sortOrder: 11 },
                                { act: 3, beatName: "Break into Three", description: "", sortOrder: 12 },
                                { act: 3, beatName: "Finale", description: "", sortOrder: 13 },
                                { act: 3, beatName: "Final Image", description: "", sortOrder: 14 },
                              ];
                              setBeats(defaultBeats);
                            }}
                            data-testid="beats-template"
                          >
                            <ListOrdered className="h-3.5 w-3.5 mr-1.5" />
                            Use Template
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleAiAssist("beats")}
                            disabled={aiLoading === "beats"}
                            data-testid="beats-ai-generate"
                          >
                            {aiLoading === "beats" ? (
                              <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                            ) : (
                              <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                            )}
                            AI Generate
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {[1, 2, 3].map((act) => {
                          const actBeats = beats.filter((b) => b.act === act);
                          if (actBeats.length === 0) return null;
                          return (
                            <div key={act} className="space-y-1.5">
                              <p className="text-xs font-semibold text-primary uppercase tracking-wider">
                                Act {act}
                              </p>
                              {actBeats.map((beat) => {
                                const idx = beats.indexOf(beat);
                                return (
                                  <div
                                    key={idx}
                                    className="flex gap-2 items-center rounded-lg bg-muted/20 px-3 py-2"
                                  >
                                    <span className="text-xs font-medium w-36 shrink-0 truncate text-muted-foreground">
                                      {beat.beatName}
                                    </span>
                                    <Input
                                      value={beat.description}
                                      onChange={(e) => {
                                        const b = [...beats];
                                        b[idx] = { ...b[idx], description: e.target.value };
                                        setBeats(b);
                                      }}
                                      className="flex-1 h-7 text-xs"
                                      placeholder="Describe this beat..."
                                      data-testid={`beat-desc-${idx}`}
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-4">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setActiveStep(8)}
                        data-testid="beats-back"
                      >
                        <ChevronLeft className="h-4 w-4 mr-1" />
                        Back
                      </Button>
                      <Button
                        onClick={handleCreateFromScratch}
                        disabled={(!title && !genre) || createProjectMutation.isPending}
                        size="sm"
                        data-testid="beats-create-project"
                      >
                        {createProjectMutation.isPending ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                            Creating...
                          </>
                        ) : (
                          <>
                            <Check className="h-4 w-4 mr-1.5" />
                            Create Project
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </ScrollArea>
        </div>
      </div>
    </div>
  );
}

// ─── Step Navigation Helper ────────────────────────────────────────

function StepNav({
  onBack,
  onNext,
  nextLabel,
  nextDisabled,
}: {
  onBack: () => void;
  onNext: () => void;
  nextLabel: string;
  nextDisabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between pt-4">
      <Button variant="outline" size="sm" onClick={onBack} data-testid="step-back">
        <ChevronLeft className="h-4 w-4 mr-1" />
        Back
      </Button>
      <Button size="sm" onClick={onNext} disabled={nextDisabled} data-testid="step-next">
        {nextLabel}
        <ChevronRight className="h-4 w-4 ml-1" />
      </Button>
    </div>
  );
}
