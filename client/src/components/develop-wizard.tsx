import { useState, useRef } from "react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Lightbulb,
  Sparkles,
  Loader2,
  ChevronRight,
  ChevronLeft,
  ImagePlus,
  X,
  Check,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiRequest, queryClient, API_BASE } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface AnalysisResult {
  genre: string;
  tone: string;
  initialIdeas: string;
  questions: Array<{ question: string; why: string }>;
}

interface GeneratedProject {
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

interface DevelopWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const STEPS = ["Seed", "Analysis", "Q&A", "Generate", "Review"];

const GENRES = [
  "Drama", "Thriller", "Horror", "Sci-Fi", "Comedy",
  "Action", "Romance", "Documentary", "Animation", "Fantasy",
];

export default function DevelopWizard({ open, onOpenChange }: DevelopWizardProps) {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState(0);
  const [description, setDescription] = useState("");
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [generated, setGenerated] = useState<GeneratedProject | null>(null);

  // Editable review state
  const [editTitle, setEditTitle] = useState("");
  const [editGenre, setEditGenre] = useState("");
  const [editLogline, setEditLogline] = useState("");
  const [editSynopsis, setEditSynopsis] = useState("");
  const [editCharacters, setEditCharacters] = useState<GeneratedProject["characters"]>([]);
  const [editLocations, setEditLocations] = useState<GeneratedProject["locations"]>([]);
  const [editBeats, setEditBeats] = useState<GeneratedProject["beats"]>([]);

  const resetWizard = () => {
    setStep(0);
    setDescription("");
    setImageBase64(null);
    setImagePreview(null);
    setAnalysis(null);
    setAnswers({});
    setGenerated(null);
  };

  const handleClose = () => {
    resetWizard();
    onOpenChange(false);
  };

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

  const analyzeMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", /api/develop/analyze", {
        description,
        imageBase64: imageBase64 || undefined,
      });
      return res.json() as Promise<AnalysisResult>;
    },
    onSuccess: (data) => {
      setAnalysis(data);
      // Initialize answers
      const init: Record<string, string> = {};
      data.questions.forEach((q) => {
        init[q.question] = "";
      });
      setAnswers(init);
      setStep(2);
    },
    onError: (err: Error) => {
      toast({ title: "Analysis failed", description: err.message, variant: "destructive" });
    },
  });

  const generateMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", /api/develop/generate", {
        seed: description,
        answers,
        analysis,
      });
      return res.json() as Promise<GeneratedProject>;
    },
    onSuccess: (data) => {
      setGenerated(data);
      setEditTitle(data.title);
      setEditGenre(data.genre);
      setEditLogline(data.logline);
      setEditSynopsis(data.synopsis);
      setEditCharacters([...data.characters]);
      setEditLocations([...data.locations]);
      setEditBeats([...data.beats]);
      setStep(4);
    },
    onError: (err: Error) => {
      toast({ title: "Generation failed", description: err.message, variant: "destructive" });
    },
  });

  const createProjectMutation = useMutation({
    mutationFn: async () => {
      // Create the project
      const projectRes = await apiRequest("POST", /api/projects", {
        title: editTitle,
        genre: editGenre,
        logline: editLogline,
        synopsis: editSynopsis,
      });
      const project = await projectRes.json();

      // Create characters
      for (const char of editCharacters) {
        await apiRequest("POST", `/api/projects/${project.id}/characters`, {
          name: char.name,
          role: char.role,
          description: char.description,
          backstory: char.backstory,
          traits: char.traits,
        });
      }

      // Create locations
      for (const loc of editLocations) {
        await apiRequest("POST", `/api/projects/${project.id}/locations`, {
          name: loc.name,
          description: loc.description,
          timeOfDay: loc.timeOfDay,
          mood: loc.mood,
        });
      }

      // Create beats
      for (const beat of editBeats) {
        await apiRequest("POST", `/api/projects/${project.id}/story-beats`, {
          act: beat.act,
          beatName: beat.beatName,
          description: beat.description,
          sortOrder: beat.sortOrder,
        });
      }

      return project;
    },
    onSuccess: (project) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      handleClose();
      setLocation(`/project/${project.id}`);
      toast({ title: "Project created", description: `"${project.title}" is ready` });
    },
    onError: (err: Error) => {
      toast({ title: "Creation failed", description: err.message, variant: "destructive" });
    },
  });

  const handleNext = () => {
    if (step === 0) {
      // Go to analysis step (step 1 = loading, then auto-advance to 2)
      setStep(1);
      analyzeMutation.mutate();
    } else if (step === 2) {
      // Go to generation step (step 3 = loading, then auto-advance to 4)
      setStep(3);
      generateMutation.mutate();
    }
  };

  const isLoading = step === 1 || step === 3;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        className="sm:max-w-2xl max-h-[85vh] flex flex-col"
        data-testid="develop-wizard-dialog"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Develop from Idea
          </DialogTitle>
        </DialogHeader>

        {/* Step indicator */}
        <div className="flex items-center gap-1 px-1" data-testid="wizard-steps">
          {STEPS.map((name, i) => (
            <div key={name} className="flex items-center gap-1 flex-1">
              <div
                className={`flex items-center justify-center h-6 w-6 rounded-full text-xs font-bold shrink-0 ${
                  i < step
                    ? "bg-primary text-primary-foreground"
                    : i === step
                    ? "bg-primary/20 text-primary border border-primary/50"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {i < step ? <Check className="h-3 w-3" /> : i + 1}
              </div>
              <span
                className={`text-[10px] truncate hidden sm:inline ${
                  i === step ? "text-primary font-medium" : "text-muted-foreground"
                }`}
              >
                {name}
              </span>
              {i < STEPS.length - 1 && (
                <div className={`flex-1 h-px ${i < step ? "bg-primary" : "bg-border"}`} />
              )}
            </div>
          ))}
        </div>

        <Separator />

        {/* Step content */}
        <ScrollArea className="flex-1 min-h-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
              className="py-2 px-1"
            >
              {/* Step 0: Seed */}
              {step === 0 && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-sm">Describe your idea</Label>
                    <Textarea
                      placeholder="A character concept, a setting, a theme, a 'what if' question, a logline fragment... anything that sparks a story."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="min-h-[120px] resize-none"
                      data-testid="seed-description"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm">Inspiration image (optional)</Label>
                    {imagePreview ? (
                      <div className="relative inline-block">
                        <img
                          src={imagePreview}
                          alt="Inspiration"
                          className="max-h-40 rounded-lg border border-border"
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
                          data-testid="remove-seed-image"
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ) : (
                      <div
                        className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-6 text-center cursor-pointer hover:border-primary/40 transition-colors"
                        onClick={() => fileInputRef.current?.click()}
                        data-testid="seed-image-upload"
                      >
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleImageUpload}
                        />
                        <ImagePlus className="h-6 w-6 mx-auto text-muted-foreground/50 mb-2" />
                        <p className="text-xs text-muted-foreground">
                          Upload a photo, artwork, or sketch for inspiration
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Step 1: Analyzing (loading) */}
              {step === 1 && (
                <div className="flex flex-col items-center justify-center py-16 gap-4">
                  <Loader2 className="h-10 w-10 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground">
                    Analyzing your concept...
                  </p>
                  <p className="text-xs text-muted-foreground/60">
                    Our AI screenwriting consultant is studying your idea
                  </p>
                </div>
              )}

              {/* Step 2: Q&A */}
              {step === 2 && analysis && (
                <div className="space-y-5">
                  {/* Analysis summary */}
                  <div className="rounded-lg bg-muted/30 border border-border/50 p-4 space-y-3">
                    <h4 className="text-sm font-semibold">AI Analysis</h4>
                    <div className="flex gap-2 flex-wrap">
                      <Badge variant="secondary" className="bg-primary/10 text-primary border-0">
                        {analysis.genre}
                      </Badge>
                      <Badge variant="secondary" className="bg-accent/10 text-teal-400 border-0">
                        {analysis.tone}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {analysis.initialIdeas}
                    </p>
                  </div>

                  {/* Questions */}
                  <div className="space-y-4">
                    <h4 className="text-sm font-semibold">Development Questions</h4>
                    {analysis.questions.map((q, i) => (
                      <div key={i} className="space-y-2">
                        <Label className="text-sm leading-snug">{q.question}</Label>
                        <p className="text-[10px] text-muted-foreground italic">
                          Why: {q.why}
                        </p>
                        <Textarea
                          value={answers[q.question] || ""}
                          onChange={(e) =>
                            setAnswers((prev) => ({ ...prev, [q.question]: e.target.value }))
                          }
                          placeholder="Your answer..."
                          className="min-h-[60px] resize-none"
                          data-testid={`qa-answer-${i}`}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 3: Generating (loading) */}
              {step === 3 && (
                <div className="flex flex-col items-center justify-center py-16 gap-4">
                  <Loader2 className="h-10 w-10 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground">
                    Generating your project...
                  </p>
                  <p className="text-xs text-muted-foreground/60">
                    Creating title, characters, locations, and beat sheet
                  </p>
                </div>
              )}

              {/* Step 4: Review */}
              {step === 4 && (
                <div className="space-y-5">
                  {/* Title & Genre */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Title</Label>
                      <Input
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        data-testid="review-title"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Genre</Label>
                      <Select value={editGenre} onValueChange={setEditGenre}>
                        <SelectTrigger data-testid="review-genre">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {GENRES.map((g) => (
                            <SelectItem key={g} value={g}>{g}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Logline */}
                  <div className="space-y-1.5">
                    <Label className="text-xs">Logline</Label>
                    <Textarea
                      value={editLogline}
                      onChange={(e) => setEditLogline(e.target.value)}
                      className="resize-none"
                      rows={2}
                      data-testid="review-logline"
                    />
                  </div>

                  {/* Synopsis */}
                  <div className="space-y-1.5">
                    <Label className="text-xs">Synopsis</Label>
                    <Textarea
                      value={editSynopsis}
                      onChange={(e) => setEditSynopsis(e.target.value)}
                      className="resize-none"
                      rows={4}
                      data-testid="review-synopsis"
                    />
                  </div>

                  <Separator />

                  {/* Characters */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                        Characters ({editCharacters.length})
                      </Label>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 text-xs"
                        onClick={() =>
                          setEditCharacters([
                            ...editCharacters,
                            { name: "", role: "supporting", description: "", backstory: "", traits: "" },
                          ])
                        }
                        data-testid="review-add-character"
                      >
                        <Plus className="h-3 w-3 mr-1" />
                        Add
                      </Button>
                    </div>
                    {editCharacters.map((char, i) => (
                      <div
                        key={i}
                        className="rounded-lg bg-muted/20 border border-border/50 p-3 space-y-2"
                      >
                        <div className="flex gap-2">
                          <Input
                            value={char.name}
                            onChange={(e) => {
                              const c = [...editCharacters];
                              c[i] = { ...c[i], name: e.target.value };
                              setEditCharacters(c);
                            }}
                            placeholder="Name"
                            className="flex-1 h-8 text-sm"
                            data-testid={`review-char-name-${i}`}
                          />
                          <Select
                            value={char.role}
                            onValueChange={(v) => {
                              const c = [...editCharacters];
                              c[i] = { ...c[i], role: v };
                              setEditCharacters(c);
                            }}
                          >
                            <SelectTrigger className="w-32 h-8" data-testid={`review-char-role-${i}`}>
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
                            onClick={() =>
                              setEditCharacters(editCharacters.filter((_, j) => j !== i))
                            }
                            data-testid={`review-char-delete-${i}`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                        <Textarea
                          value={char.description}
                          onChange={(e) => {
                            const c = [...editCharacters];
                            c[i] = { ...c[i], description: e.target.value };
                            setEditCharacters(c);
                          }}
                          placeholder="Description"
                          className="resize-none text-xs"
                          rows={2}
                          data-testid={`review-char-desc-${i}`}
                        />
                      </div>
                    ))}
                  </div>

                  <Separator />

                  {/* Locations */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                        Locations ({editLocations.length})
                      </Label>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 text-xs"
                        onClick={() =>
                          setEditLocations([
                            ...editLocations,
                            { name: "", description: "", timeOfDay: "day", mood: "" },
                          ])
                        }
                        data-testid="review-add-location"
                      >
                        <Plus className="h-3 w-3 mr-1" />
                        Add
                      </Button>
                    </div>
                    {editLocations.map((loc, i) => (
                      <div
                        key={i}
                        className="flex gap-2 items-start"
                      >
                        <Input
                          value={loc.name}
                          onChange={(e) => {
                            const l = [...editLocations];
                            l[i] = { ...l[i], name: e.target.value };
                            setEditLocations(l);
                          }}
                          placeholder="Location name"
                          className="flex-1 h-8 text-sm"
                          data-testid={`review-loc-name-${i}`}
                        />
                        <Select
                          value={loc.timeOfDay}
                          onValueChange={(v) => {
                            const l = [...editLocations];
                            l[i] = { ...l[i], timeOfDay: v };
                            setEditLocations(l);
                          }}
                        >
                          <SelectTrigger className="w-24 h-8" data-testid={`review-loc-tod-${i}`}>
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
                          onClick={() =>
                            setEditLocations(editLocations.filter((_, j) => j !== i))
                          }
                          data-testid={`review-loc-delete-${i}`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>

                  <Separator />

                  {/* Beats */}
                  <div className="space-y-3">
                    <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                      Beat Sheet ({editBeats.length} beats)
                    </Label>
                    {[1, 2, 3].map((act) => {
                      const actBeats = editBeats.filter((b) => b.act === act);
                      if (actBeats.length === 0) return null;
                      return (
                        <div key={act} className="space-y-1.5">
                          <p className="text-xs font-semibold text-primary">Act {act}</p>
                          {actBeats.map((beat) => {
                            const idx = editBeats.indexOf(beat);
                            return (
                              <div
                                key={idx}
                                className="flex gap-2 items-center rounded bg-muted/20 px-2 py-1.5"
                              >
                                <span className="text-xs font-medium w-28 shrink-0 truncate">
                                  {beat.beatName}
                                </span>
                                <Input
                                  value={beat.description}
                                  onChange={(e) => {
                                    const b = [...editBeats];
                                    b[idx] = { ...b[idx], description: e.target.value };
                                    setEditBeats(b);
                                  }}
                                  className="flex-1 h-7 text-xs"
                                  data-testid={`review-beat-${idx}`}
                                />
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </ScrollArea>

        <Separator />

        {/* Footer buttons */}
        <div className="flex items-center justify-between pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (step === 0 || isLoading) handleClose();
              else if (step === 2) setStep(0);
              else if (step === 4) setStep(2);
            }}
            disabled={isLoading}
            data-testid="wizard-back"
          >
            {step === 0 || isLoading ? (
              "Cancel"
            ) : (
              <>
                <ChevronLeft className="h-4 w-4 mr-1" />
                Back
              </>
            )}
          </Button>

          {step === 0 && (
            <Button
              size="sm"
              onClick={handleNext}
              disabled={!description.trim()}
              data-testid="wizard-analyze"
            >
              Analyze
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          )}

          {step === 2 && (
            <Button
              size="sm"
              onClick={handleNext}
              disabled={Object.values(answers).some((a) => !a.trim())}
              data-testid="wizard-generate"
            >
              Generate
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          )}

          {step === 4 && (
            <Button
              size="sm"
              onClick={() => createProjectMutation.mutate()}
              disabled={!editTitle || !editGenre || createProjectMutation.isPending}
              data-testid="wizard-create-project"
            >
              {createProjectMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-1" />
                  Create Project
                </>
              )}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
