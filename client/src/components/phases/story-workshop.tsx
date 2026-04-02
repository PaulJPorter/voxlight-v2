import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen,
  Plus,
  Trash2,
  Save,
  ChevronDown,
  ChevronRight,
  Sparkles,
  Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { PhaseGuide, GuidedTip } from "@/components/guided-mode-context";
import BeatTemplatePicker from "@/components/beat-template-picker";
import type { Project, StoryBeat, BeatTemplate } from "@shared/schema";

interface StoryWorkshopProps {
  projectId: string;
  project: Project;
}

interface LocalBeat {
  id?: string;
  beatName: string;
  description: string;
  sortOrder: number;
}

export default function StoryWorkshop({
  projectId,
  project,
}: StoryWorkshopProps) {
  const { toast } = useToast();
  const [logline, setLogline] = useState(project.logline ?? "");
  const [synopsis, setSynopsis] = useState(project.synopsis ?? "");
  const [acts, setActs] = useState<Record<number, LocalBeat[]>>({
    1: [],
    2: [],
    3: [],
  });
  const [openActs, setOpenActs] = useState<Record<number, boolean>>({
    1: true,
    2: true,
    3: true,
  });
  const [isSaving, setIsSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState<string | null>(null);
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);

  const { data: templates } = useQuery<BeatTemplate[]>({
    queryKey: ["/api/beat-templates"],
  });
  const currentTemplate = templates?.find((t) => t.id === project.beatTemplateId);

  const aiAssistMutation = useMutation({
    mutationFn: async (field: string) => {
      const res = await apiRequest("POST", /api/develop/assist-step", {
        step: field, // use "logline" or "synopsis" to match backend prompt map
        currentData: {
          title: project.title ?? "",
          genre: project.genre ?? "",
          concept: project.logline || project.synopsis || project.title || "",
          logline: logline,
          synopsis: synopsis,
        },
      });
      return res.json();
    },
    onSuccess: (data, field) => {
      if (field === "logline" && data.logline) {
        setLogline(data.logline);
      }
      if (field === "synopsis" && data.synopsis) {
        setSynopsis(data.synopsis);
      }
      setAiLoading(null);
      toast({ title: "AI suggestion applied" });
    },
    onError: (err: Error) => {
      setAiLoading(null);
      toast({ title: "AI assist failed", description: err.message, variant: "destructive" });
    },
  });

  const handleAiAssist = (field: string) => {
    setAiLoading(field);
    aiAssistMutation.mutate(field);
  };

  const { data: storyBeats } = useQuery<StoryBeat[]>({
    queryKey: [`/api/projects/${projectId}/story-beats`],
  });

  useEffect(() => {
    if (storyBeats) {
      const grouped: Record<number, LocalBeat[]> = { 1: [], 2: [], 3: [] };
      storyBeats.forEach((beat) => {
        const act = beat.act as 1 | 2 | 3;
        if (grouped[act]) {
          grouped[act].push({
            id: beat.id,
            beatName: beat.beatName,
            description: beat.description ?? "",
            sortOrder: beat.sortOrder,
          });
        }
      });
      setActs(grouped);
    }
  }, [storyBeats]);

  useEffect(() => {
    setLogline(project.logline ?? "");
    setSynopsis(project.synopsis ?? "");
  }, [project]);

  const addBeat = (act: number) => {
    setActs((prev) => ({
      ...prev,
      [act]: [
        ...prev[act],
        {
          beatName: "",
          description: "",
          sortOrder: prev[act].length,
        },
      ],
    }));
  };

  const updateBeat = (
    act: number,
    index: number,
    field: "beatName" | "description",
    value: string
  ) => {
    setActs((prev) => ({
      ...prev,
      [act]: prev[act].map((b, i) => (i === index ? { ...b, [field]: value } : b)),
    }));
  };

  const removeBeat = (act: number, index: number) => {
    const beat = acts[act][index];
    setActs((prev) => ({
      ...prev,
      [act]: prev[act].filter((_, i) => i !== index),
    }));
    if (beat.id) {
      apiRequest("DELETE", `/api/story-beats/${beat.id}`).then(() => {
        queryClient.invalidateQueries({
          queryKey: [`/api/projects/${projectId}/story-beats`],
        });
      });
    }
  };

  const saveAll = async () => {
    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/projects/${projectId}`, {
        logline,
        synopsis,
      });

      for (const actNum of [1, 2, 3]) {
        for (let i = 0; i < acts[actNum].length; i++) {
          const beat = acts[actNum][i];
          if (beat.id) {
            await apiRequest("PATCH", `/api/story-beats/${beat.id}`, {
              beatName: beat.beatName,
              description: beat.description,
              sortOrder: i,
            });
          } else {
            await apiRequest(
              "POST",
              `/api/projects/${projectId}/story-beats`,
              {
                act: actNum,
                beatName: beat.beatName || "Untitled Beat",
                description: beat.description,
                sortOrder: i,
              }
            );
          }
        }
      }

      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}`],
      });
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/story-beats`],
      });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });

      toast({ title: "Saved", description: "Story workshop saved successfully." });
    } catch {
      toast({
        title: "Error",
        description: "Failed to save. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const actLabels: Record<number, string> = {
    1: "Act I — Setup",
    2: "Act II — Confrontation",
    3: "Act III — Resolution",
  };

  const actDescriptions: Record<number, string> = {
    1: "Save the Cat!: Opening Image → Debate  ·  Syd Field: Setup",
    2: "Save the Cat!: Break into Two → Dark Night of the Soul  ·  Syd Field: Confrontation",
    3: "Save the Cat!: Break into Three → Final Image  ·  Syd Field: Resolution",
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BookOpen className="h-6 w-6 text-primary" />
          <h2 className="text-xl font-bold">Story Workshop</h2>
        </div>
        <Button onClick={saveAll} disabled={isSaving} data-testid="save-story">
          <Save className="h-4 w-4 mr-2" />
          {isSaving ? "Saving..." : "Save All"}
        </Button>
      </div>

      <PhaseGuide phase="story" title="Story Workshop">
        <p>Start by writing a <strong>logline</strong> — a one-sentence hook for your film.</p>
        <p>Then expand into a <strong>synopsis</strong> covering beginning, middle, and end.</p>
        <p>Finally, break your story into <strong>beats</strong> using a structure template (Save the Cat!, Syd Field, etc.).</p>
        <p>Use the <span className="text-teal-400">AI Assist</span> buttons for inspiration at any step.</p>
      </PhaseGuide>

      {/* Logline */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Logline
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 text-xs text-teal-400 hover:text-teal-300"
              onClick={() => handleAiAssist("logline")}
              disabled={aiLoading === "logline"}
              data-testid="ai-assist-logline"
            >
              <Sparkles className="h-3 w-3 mr-1" />
              {aiLoading === "logline" ? "Generating..." : logline ? "Regenerate" : "AI Assist"}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <GuidedTip title="What makes a good logline?">
            A strong logline names the protagonist, the conflict, and the stakes in 1–2 sentences.
            Example: "When a young archaeologist discovers a map to a lost city, she must outwit a ruthless
            treasure hunter before he unleashes an ancient curse."
          </GuidedTip>
          <Textarea
            value={logline}
            onChange={(e) => setLogline(e.target.value)}
            placeholder="A one or two sentence summary of your film's story..."
            className="resize-none bg-background"
            rows={2}
            data-testid="logline-input"
          />
        </CardContent>
      </Card>

      {/* Synopsis */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Synopsis
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 text-xs text-teal-400 hover:text-teal-300"
              onClick={() => handleAiAssist("synopsis")}
              disabled={aiLoading === "synopsis"}
              data-testid="ai-assist-synopsis"
            >
              <Sparkles className="h-3 w-3 mr-1" />
              {aiLoading === "synopsis" ? "Generating..." : synopsis ? "Regenerate" : "AI Assist"}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <GuidedTip title="Synopsis tips">
            Write 3–5 paragraphs covering your story's beginning, middle, and end. Include the protagonist's
            goal, the main obstacles, and how the story resolves. Don't worry about dialogue — focus on the
            emotional arc and key turning points.
          </GuidedTip>
          <Textarea
            value={synopsis}
            onChange={(e) => setSynopsis(e.target.value)}
            placeholder="A more detailed summary of your story. Describe the beginning, middle, and end..."
            className="resize-none bg-background"
            rows={6}
            data-testid="synopsis-input"
          />
        </CardContent>
      </Card>

      {/* 3-Act Structure */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              Beat Sheet
            </h3>
            <p className="text-xs text-muted-foreground ml-7 mt-0.5">
              {currentTemplate
                ? `Using: ${currentTemplate.name}${currentTemplate.author ? ` by ${currentTemplate.author}` : ""}`
                : "Freeform — choose a template to get started"}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => setTemplatePickerOpen(true)}
            data-testid="open-template-picker"
          >
            <Layers className="h-4 w-4" />
            {currentTemplate ? "Change Template" : "Choose Template"}
          </Button>
        </div>

        {[1, 2, 3].map((actNum) => (
          <Collapsible
            key={actNum}
            open={openActs[actNum]}
            onOpenChange={(open) =>
              setOpenActs((prev) => ({ ...prev, [actNum]: open }))
            }
          >
            <Card>
              <CollapsibleTrigger asChild>
                <CardHeader className="cursor-pointer hover:bg-muted/30 transition-colors">
                  <CardTitle className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-2 text-base">
                      {openActs[actNum] ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                      {actLabels[actNum]}
                      <span className="text-xs text-muted-foreground ml-2">
                        ({acts[actNum]?.length || 0} beats)
                      </span>
                    </div>
                    <span className="text-[10px] text-muted-foreground/60 font-normal ml-6">
                      {actDescriptions[actNum]}
                    </span>
                  </CardTitle>
                </CardHeader>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <CardContent className="space-y-3">
                  <AnimatePresence>
                    {acts[actNum]?.map((beat, index) => (
                      <motion.div
                        key={beat.id || `new-${index}`}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="flex gap-3 items-start p-3 rounded-lg bg-muted/20 border border-border/50"
                      >
                        <div className="w-7 h-7 rounded-full bg-primary/15 text-primary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                          {index + 1}
                        </div>
                        <div className="flex-1 space-y-2">
                          <Input
                            value={beat.beatName}
                            onChange={(e) =>
                              updateBeat(actNum, index, "beatName", e.target.value)
                            }
                            placeholder="Beat name — e.g. Catalyst (Inciting Incident)"
                            className="bg-background h-8 text-sm font-medium"
                            data-testid={`beat-name-${actNum}-${index}`}
                          />
                          {/* Show scene heading on first line if present */}
                          {beat.description && beat.description.startsWith("Sc.") && (
                            <div className="text-xs text-primary/80 font-mono px-1">
                              {beat.description.split("\n")[0]}
                            </div>
                          )}
                          <Textarea
                            value={beat.description}
                            onChange={(e) =>
                              updateBeat(
                                actNum,
                                index,
                                "description",
                                e.target.value
                              )
                            }
                            placeholder="Describe what happens in this beat..."
                            className="resize-none bg-background text-sm"
                            rows={3}
                            data-testid={`beat-desc-${actNum}-${index}`}
                          />
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="shrink-0 text-muted-foreground hover:text-destructive"
                          onClick={() => removeBeat(actNum, index)}
                          data-testid={`remove-beat-${actNum}-${index}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => addBeat(actNum)}
                    className="w-full border-dashed"
                    data-testid={`add-beat-act-${actNum}`}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Beat
                  </Button>
                </CardContent>
              </CollapsibleContent>
            </Card>
          </Collapsible>
        ))}
      </div>

      <BeatTemplatePicker
        open={templatePickerOpen}
        onOpenChange={setTemplatePickerOpen}
        projectId={projectId}
        currentTemplateId={project.beatTemplateId}
        onApplied={() => {
          queryClient.invalidateQueries({
            queryKey: [`/api/projects/${projectId}/story-beats`],
          });
          queryClient.invalidateQueries({
            queryKey: [`/api/projects/${projectId}`],
          });
        }}
      />
    </div>
  );
}
