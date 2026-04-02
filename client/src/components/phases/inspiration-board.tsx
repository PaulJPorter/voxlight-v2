import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Compass,
  Plus,
  Trash2,
  Sparkles,
  Film,
  BookOpen,
  Image,
  Video,
  Music,
  FileText,
  Upload,
  ExternalLink,
  Check,
  X,
  Minus,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { PhaseGuide, GuidedTip } from "@/components/guided-mode-context";
import type { Project, Inspiration, InspirationTag } from "@shared/schema";

interface InspirationBoardProps {
  projectId: string;
  project: Project;
}

const TYPE_OPTIONS = [
  { value: "film", label: "Film", icon: Film },
  { value: "show", label: "TV Show", icon: Film },
  { value: "book", label: "Book", icon: BookOpen },
  { value: "screenplay", label: "Screenplay", icon: FileText },
  { value: "image", label: "Image", icon: Image },
  { value: "video", label: "Video", icon: Video },
  { value: "audio", label: "Audio", icon: Music },
  { value: "other", label: "Other", icon: FileText },
];

const TAG_COLORS: Record<string, string> = {
  theme: "bg-purple-500/20 text-purple-300 border-purple-500/30",
  visual_style: "bg-blue-500/20 text-blue-300 border-blue-500/30",
  narrative: "bg-amber-500/20 text-amber-300 border-amber-500/30",
  character_archetype: "bg-rose-500/20 text-rose-300 border-rose-500/30",
  tone: "bg-teal-500/20 text-teal-300 border-teal-500/30",
  cinematography: "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
  music: "bg-violet-500/20 text-violet-300 border-violet-500/30",
  dialogue: "bg-orange-500/20 text-orange-300 border-orange-500/30",
  world_building: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
  pacing: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30",
};

const TAG_CATEGORIES = [
  { value: "theme", label: "Theme" },
  { value: "visual_style", label: "Visual Style" },
  { value: "narrative", label: "Narrative" },
  { value: "character_archetype", label: "Character" },
  { value: "tone", label: "Tone" },
  { value: "cinematography", label: "Cinematography" },
  { value: "music", label: "Music" },
  { value: "dialogue", label: "Dialogue" },
  { value: "world_building", label: "World Building" },
  { value: "pacing", label: "Pacing" },
];

function getTypeIcon(type: string) {
  const opt = TYPE_OPTIONS.find((t) => t.value === type);
  return opt?.icon || FileText;
}

export default function InspirationBoard({
  projectId,
  project,
}: InspirationBoardProps) {
  const { toast } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [crossRefOpen, setCrossRefOpen] = useState(false);
  const [crossRefData, setCrossRefData] = useState<any>(null);
  const [analysisOpen, setAnalysisOpen] = useState(true);

  // Add form state
  const [addTab, setAddTab] = useState("name");
  const [addTitle, setAddTitle] = useState("");
  const [addType, setAddType] = useState("film");
  const [addCreator, setAddCreator] = useState("");
  const [addYear, setAddYear] = useState("");
  const [addUrl, setAddUrl] = useState("");
  const [addDesc, setAddDesc] = useState("");

  // Tag add form
  const [newTagCategory, setNewTagCategory] = useState("theme");
  const [newTagLabel, setNewTagLabel] = useState("");

  const { data: inspirations = [] } = useQuery<Inspiration[]>({
    queryKey: [`/api/projects/${projectId}/inspirations`],
  });

  const selected = inspirations.find((i) => i.id === selectedId);

  const { data: selectedTags = [] } = useQuery<InspirationTag[]>({
    queryKey: [`/api/inspirations/${selectedId}/tags`],
    enabled: !!selectedId,
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest(
        "POST",
        `/api/projects/${projectId}/inspirations`,
        data
      );
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/inspirations`],
      });
      setAddOpen(false);
      resetAddForm();
      toast({ title: "Reference added" });
    },
    onError: (err: Error) => {
      toast({
        title: "Failed to add reference",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const res = await fetch(
        `/api/projects/${projectId}/inspirations/upload`,
        { method: "POST", body: formData }
      );
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/inspirations`],
      });
      setAddOpen(false);
      resetAddForm();
      toast({ title: "File uploaded" });
    },
    onError: (err: Error) => {
      toast({
        title: "Upload failed",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/inspirations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/inspirations`],
      });
      if (selectedId) {
        setDetailOpen(false);
        setSelectedId(null);
      }
      toast({ title: "Reference removed" });
    },
  });

  const analyzeMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest(
        "POST",
        `/api/inspirations/${id}/analyze`,
        {}
      );
      return res.json();
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/inspirations`],
      });
      queryClient.invalidateQueries({
        queryKey: [`/api/inspirations/${id}/tags`],
      });
      toast({ title: "Analysis complete" });
    },
    onError: (err: Error) => {
      toast({
        title: "Analysis failed",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const crossRefMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest(
        "POST",
        `/api/projects/${projectId}/inspirations/analyze-common`,
        {}
      );
      return res.json();
    },
    onSuccess: (data) => {
      setCrossRefData(data);
      setCrossRefOpen(true);
    },
    onError: (err: Error) => {
      toast({
        title: "Cross-reference analysis failed",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const updateDescMutation = useMutation({
    mutationFn: async ({
      id,
      description,
    }: {
      id: string;
      description: string;
    }) => {
      const res = await apiRequest("PATCH", `/api/inspirations/${id}`, {
        description,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/inspirations`],
      });
    },
  });

  const createTagMutation = useMutation({
    mutationFn: async ({
      inspirationId,
      category,
      label,
    }: {
      inspirationId: string;
      category: string;
      label: string;
    }) => {
      const res = await apiRequest(
        "POST",
        `/api/inspirations/${inspirationId}/tags`,
        { category, label, stance: "include" }
      );
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/inspirations/${selectedId}/tags`],
      });
      setNewTagLabel("");
    },
  });

  const updateTagStanceMutation = useMutation({
    mutationFn: async ({ id, stance }: { id: string; stance: string }) => {
      const res = await apiRequest("PATCH", `/api/inspiration-tags/${id}`, {
        stance,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/inspirations/${selectedId}/tags`],
      });
    },
  });

  const deleteTagMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/inspiration-tags/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/inspirations/${selectedId}/tags`],
      });
    },
  });

  function resetAddForm() {
    setAddTitle("");
    setAddType("film");
    setAddCreator("");
    setAddYear("");
    setAddUrl("");
    setAddDesc("");
    setAddTab("name");
  }

  function handleAddByName() {
    if (!addTitle.trim()) return;
    createMutation.mutate({
      type: addType,
      title: addTitle.trim(),
      creator: addCreator.trim() || null,
      year: addYear.trim() || null,
      description: addDesc.trim() || null,
      url: addUrl.trim() || null,
      fileUrl: null,
      thumbnailUrl: null,
      aiAnalysis: null,
      sortOrder: inspirations.length,
    });
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    if (addTitle.trim()) formData.append("title", addTitle.trim());
    if (addCreator.trim()) formData.append("creator", addCreator.trim());
    if (addYear.trim()) formData.append("year", addYear.trim());
    uploadMutation.mutate(formData);
  }

  function cycleStance(current: string): string {
    if (current === "include") return "exclude";
    if (current === "exclude") return "neutral";
    return "include";
  }

  function getStanceIcon(stance: string) {
    if (stance === "include")
      return <Check className="h-3 w-3 text-green-400" />;
    if (stance === "exclude") return <X className="h-3 w-3 text-red-400" />;
    return <Minus className="h-3 w-3 text-gray-400" />;
  }

  function getStanceBg(stance: string) {
    if (stance === "include") return "bg-green-500/10 border-green-500/30";
    if (stance === "exclude") return "bg-red-500/10 border-red-500/30";
    return "bg-gray-500/10 border-gray-500/30";
  }

  const parsedAnalysis = selected?.aiAnalysis
    ? (() => {
        try {
          return JSON.parse(selected.aiAnalysis);
        } catch {
          return null;
        }
      })()
    : null;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Compass className="h-6 w-6 text-primary" />
          <h2 className="text-xl font-bold">Inspirations</h2>
          <span className="text-sm text-muted-foreground">
            {inspirations.length} reference{inspirations.length !== 1 ? "s" : ""}
          </span>
        </div>
        <div className="flex gap-2">
          {inspirations.length >= 2 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => crossRefMutation.mutate()}
              disabled={crossRefMutation.isPending}
              data-testid="analyze-all-btn"
            >
              <Sparkles className="h-4 w-4 mr-2" />
              {crossRefMutation.isPending ? "Analyzing..." : "Analyze All"}
            </Button>
          )}
          <Button
            size="sm"
            onClick={() => setAddOpen(true)}
            data-testid="add-reference-btn"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Reference
          </Button>
        </div>
      </div>

      {/* Phase Guide */}
      <PhaseGuide phase="inspiration" title="Inspirations">
        <p>
          Build your creative reference library by adding films, books, images, and other works that
          capture the tone, style, or themes you want to explore.
        </p>
        <p>
          Think of this as your mood board — gather visual inspirations, narrative references, and
          cinematic touchstones that speak to the world you're crafting.
        </p>
        <p>
          Use <span className="text-teal-400">Analyze</span> on any reference to extract AI-powered
          insights on themes, visual style, and narrative structure. Once you have two or more
          references, run <span className="text-teal-400">Analyze All</span> to surface the common
          threads running through your inspirations.
        </p>
      </PhaseGuide>

      {/* Grid */}
      {inspirations.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Compass className="h-12 w-12 text-muted-foreground/30 mb-4" />
            <p className="text-muted-foreground">
              No references yet. Add films, books, or images that inspire this
              project.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => setAddOpen(true)}
              data-testid="add-first-reference-btn"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Your First Reference
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <AnimatePresence>
            {inspirations.map((insp) => {
              const TypeIcon = getTypeIcon(insp.type);
              return (
                <motion.div
                  key={insp.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                >
                  <Card
                    className="cursor-pointer hover:border-primary/50 transition-colors group"
                    onClick={() => {
                      setSelectedId(insp.id);
                      setDetailOpen(true);
                    }}
                    data-testid={`inspiration-card-${insp.id}`}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                          <TypeIcon className="h-5 w-5 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-sm truncate">
                            {insp.title}
                          </h3>
                          <div className="flex items-center gap-2 mt-0.5">
                            {insp.creator && (
                              <span className="text-xs text-muted-foreground truncate">
                                {insp.creator}
                              </span>
                            )}
                            {insp.year && (
                              <span className="text-xs text-muted-foreground">
                                ({insp.year})
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-2">
                            <Badge variant="outline" className="text-[10px]">
                              {insp.type}
                            </Badge>
                            {insp.aiAnalysis && (
                              <Badge
                                variant="outline"
                                className="text-[10px] border-teal-500/30 text-teal-400"
                              >
                                analyzed
                              </Badge>
                            )}
                          </div>
                          {insp.description && (
                            <p className="text-xs text-muted-foreground mt-2 line-clamp-2">
                              {insp.description}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex justify-end gap-1 mt-3 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={(e) => {
                            e.stopPropagation();
                            analyzeMutation.mutate(insp.id);
                          }}
                          disabled={analyzeMutation.isPending}
                          data-testid={`analyze-btn-${insp.id}`}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteMutation.mutate(insp.id);
                          }}
                          data-testid={`delete-btn-${insp.id}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Add Reference Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Reference</DialogTitle>
          </DialogHeader>
          <Tabs value={addTab} onValueChange={setAddTab}>
            <TabsList className="w-full">
              <TabsTrigger value="name" className="flex-1">
                Name a Reference
              </TabsTrigger>
              <TabsTrigger value="upload" className="flex-1">
                Upload a File
              </TabsTrigger>
            </TabsList>
            <TabsContent value="name" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Title *</Label>
                <Input
                  value={addTitle}
                  onChange={(e) => setAddTitle(e.target.value)}
                  placeholder='e.g. "No Country for Old Men"'
                  data-testid="add-title-input"
                />
              </div>
              <div className="space-y-2">
                <Label>Type</Label>
                <Select value={addType} onValueChange={setAddType}>
                  <SelectTrigger data-testid="add-type-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TYPE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Creator</Label>
                  <Input
                    value={addCreator}
                    onChange={(e) => setAddCreator(e.target.value)}
                    placeholder="Director, author..."
                    data-testid="add-creator-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Year</Label>
                  <Input
                    value={addYear}
                    onChange={(e) => setAddYear(e.target.value)}
                    placeholder="2007"
                    data-testid="add-year-input"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>URL (optional)</Label>
                <Input
                  value={addUrl}
                  onChange={(e) => setAddUrl(e.target.value)}
                  placeholder="IMDB, YouTube, etc."
                  data-testid="add-url-input"
                />
              </div>
              <div className="space-y-2">
                <Label>Notes (optional)</Label>
                <div data-testid="guided-tip-add-notes">
                  <GuidedTip title="What to write here">
                    Describe what draws you to this reference — a specific scene, a colour palette, a
                    structural choice, or an emotional quality. The more specific you are, the more
                    useful this board becomes when you're deep in production.
                  </GuidedTip>
                </div>
                <Textarea
                  value={addDesc}
                  onChange={(e) => setAddDesc(e.target.value)}
                  placeholder="Why is this a reference?"
                  rows={2}
                  className="resize-none"
                  data-testid="add-desc-input"
                />
              </div>
            </TabsContent>
            <TabsContent value="upload" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Title (optional)</Label>
                <Input
                  value={addTitle}
                  onChange={(e) => setAddTitle(e.target.value)}
                  placeholder="Will use filename if empty"
                  data-testid="upload-title-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Creator</Label>
                  <Input
                    value={addCreator}
                    onChange={(e) => setAddCreator(e.target.value)}
                    placeholder="Director, author..."
                    data-testid="upload-creator-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Year</Label>
                  <Input
                    value={addYear}
                    onChange={(e) => setAddYear(e.target.value)}
                    placeholder="2007"
                    data-testid="upload-year-input"
                  />
                </div>
              </div>
              <div className="border-2 border-dashed rounded-lg p-6 text-center">
                <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground mb-2">
                  PDF, images, text, or video files
                </p>
                <Input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.gif,.webp,.txt,.fountain,.fdx,.mp4,.mov,.avi,.mp3,.wav"
                  onChange={handleFileUpload}
                  className="max-w-xs mx-auto"
                  data-testid="upload-file-input"
                />
                {uploadMutation.isPending && (
                  <div className="flex items-center justify-center gap-2 mt-3">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="text-sm">Uploading...</span>
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>
          {addTab === "name" && (
            <DialogFooter>
              <Button
                onClick={handleAddByName}
                disabled={!addTitle.trim() || createMutation.isPending}
                data-testid="add-reference-submit"
              >
                {createMutation.isPending ? "Adding..." : "Add Reference"}
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      {/* Detail Sheet */}
      <Sheet open={detailOpen} onOpenChange={setDetailOpen}>
        <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
          {selected && (
            <>
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  {(() => {
                    const Icon = getTypeIcon(selected.type);
                    return <Icon className="h-5 w-5 text-primary" />;
                  })()}
                  {selected.title}
                </SheetTitle>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  {selected.creator && <span>{selected.creator}</span>}
                  {selected.year && <span>({selected.year})</span>}
                  <Badge variant="outline" className="text-[10px]">
                    {selected.type}
                  </Badge>
                  {selected.url && (
                    <a
                      href={selected.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-teal-400 hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Link
                    </a>
                  )}
                </div>
              </SheetHeader>

              <div className="mt-6 space-y-6">
                {/* Description */}
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground uppercase tracking-wider">
                    Notes
                  </Label>
                  <div data-testid="guided-tip-detail-notes">
                    <GuidedTip title="Capture your specific takeaways">
                      Note the exact elements that resonate — a lighting technique, a pacing rhythm,
                      how a character's arc is structured. These observations become raw material for
                      your own creative decisions later in the process.
                    </GuidedTip>
                  </div>
                  <Textarea
                    value={selected.description || ""}
                    onChange={(e) =>
                      updateDescMutation.mutate({
                        id: selected.id,
                        description: e.target.value,
                      })
                    }
                    placeholder="Why is this a reference for your project?"
                    rows={3}
                    className="resize-none bg-background"
                    data-testid="detail-notes-input"
                  />
                </div>

                {/* AI Analysis */}
                <Collapsible
                  open={analysisOpen}
                  onOpenChange={setAnalysisOpen}
                >
                  <div className="flex items-center justify-between">
                    <CollapsibleTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs text-muted-foreground uppercase tracking-wider hover:text-foreground"
                      >
                        AI Analysis{" "}
                        {analysisOpen ? "▾" : "▸"}
                      </Button>
                    </CollapsibleTrigger>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 text-xs text-teal-400 hover:text-teal-300"
                      onClick={() => analyzeMutation.mutate(selected.id)}
                      disabled={analyzeMutation.isPending}
                      data-testid="detail-analyze-btn"
                    >
                      <Sparkles className="h-3 w-3 mr-1" />
                      {analyzeMutation.isPending
                        ? "Analyzing..."
                        : parsedAnalysis
                          ? "Re-analyze"
                          : "Analyze"}
                    </Button>
                  </div>
                  <CollapsibleContent>
                    {parsedAnalysis ? (
                      <div className="space-y-3 mt-2 text-sm">
                        {parsedAnalysis.summary && (
                          <p className="text-muted-foreground">
                            {parsedAnalysis.summary}
                          </p>
                        )}
                        {[
                          { key: "themes", label: "Themes" },
                          { key: "visualStyle", label: "Visual Style" },
                          {
                            key: "narrativeStructure",
                            label: "Narrative Structure",
                          },
                          {
                            key: "characterArchetypes",
                            label: "Character Archetypes",
                          },
                          { key: "tone", label: "Tone" },
                          { key: "cinematography", label: "Cinematography" },
                          { key: "pacing", label: "Pacing" },
                          {
                            key: "notableElements",
                            label: "Notable Elements",
                          },
                        ].map(({ key, label }) =>
                          parsedAnalysis[key]?.length > 0 ? (
                            <div key={key}>
                              <span className="text-xs text-muted-foreground font-medium">
                                {label}:
                              </span>
                              <div className="flex flex-wrap gap-1 mt-1">
                                {parsedAnalysis[key].map(
                                  (item: string, i: number) => (
                                    <Badge
                                      key={i}
                                      variant="outline"
                                      className="text-[10px]"
                                    >
                                      {item}
                                    </Badge>
                                  )
                                )}
                              </div>
                            </div>
                          ) : null
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground mt-2">
                        Click "Analyze" to get AI-generated insights about this
                        reference.
                      </p>
                    )}
                  </CollapsibleContent>
                </Collapsible>

                {/* Tags */}
                <div className="space-y-3">
                  <Label className="text-xs text-muted-foreground uppercase tracking-wider">
                    Tags
                  </Label>
                  <div className="flex flex-wrap gap-2">
                    {selectedTags.map((tag) => (
                      <div
                        key={tag.id}
                        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-xs ${TAG_COLORS[tag.category] || "bg-gray-500/20 text-gray-300 border-gray-500/30"} ${getStanceBg(tag.stance)}`}
                      >
                        <button
                          className="hover:opacity-80"
                          onClick={() =>
                            updateTagStanceMutation.mutate({
                              id: tag.id,
                              stance: cycleStance(tag.stance),
                            })
                          }
                          data-testid={`tag-stance-${tag.id}`}
                        >
                          {getStanceIcon(tag.stance)}
                        </button>
                        <span className="text-[10px] opacity-60">
                          {TAG_CATEGORIES.find((c) => c.value === tag.category)
                            ?.label || tag.category}
                        </span>
                        <span>{tag.label}</span>
                        <button
                          className="hover:text-destructive ml-1"
                          onClick={() => deleteTagMutation.mutate(tag.id)}
                          data-testid={`delete-tag-${tag.id}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                  {/* Add Tag */}
                  <div data-testid="guided-tip-tags">
                    <GuidedTip title="How to use tags">
                      Tags let you label specific qualities extracted from each reference — themes,
                      visual styles, character archetypes, and more. Use the stance toggle (✓ / − / ✗)
                      to mark whether you want to <span className="text-green-400">include</span>,
                      stay <span className="text-muted-foreground">neutral</span> on, or{" "}
                      <span className="text-red-400">avoid</span> each quality in your own project.
                    </GuidedTip>
                  </div>
                  <div className="flex items-end gap-2">
                    <div className="space-y-1">
                      <Label className="text-[10px]">Category</Label>
                      <Select
                        value={newTagCategory}
                        onValueChange={setNewTagCategory}
                      >
                        <SelectTrigger
                          className="h-8 w-36 text-xs"
                          data-testid="new-tag-category"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TAG_CATEGORIES.map((cat) => (
                            <SelectItem key={cat.value} value={cat.value}>
                              {cat.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex-1 space-y-1">
                      <Label className="text-[10px]">Label</Label>
                      <Input
                        value={newTagLabel}
                        onChange={(e) => setNewTagLabel(e.target.value)}
                        placeholder="e.g. moral ambiguity"
                        className="h-8 text-xs"
                        data-testid="new-tag-label"
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && newTagLabel.trim()) {
                            createTagMutation.mutate({
                              inspirationId: selected.id,
                              category: newTagCategory,
                              label: newTagLabel.trim(),
                            });
                          }
                        }}
                      />
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8"
                      disabled={
                        !newTagLabel.trim() || createTagMutation.isPending
                      }
                      onClick={() =>
                        createTagMutation.mutate({
                          inspirationId: selected.id,
                          category: newTagCategory,
                          label: newTagLabel.trim(),
                        })
                      }
                      data-testid="add-tag-btn"
                    >
                      <Plus className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* Cross-Reference Analysis Dialog */}
      <Dialog open={crossRefOpen} onOpenChange={setCrossRefOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-teal-400" />
              Cross-Reference Analysis
            </DialogTitle>
          </DialogHeader>
          {crossRefData && (
            <div className="space-y-4 text-sm">
              {crossRefData.commonThemes?.length > 0 && (
                <div>
                  <h4 className="font-medium text-purple-400 mb-1">
                    Common Themes
                  </h4>
                  <ul className="list-disc list-inside text-muted-foreground space-y-0.5">
                    {crossRefData.commonThemes.map(
                      (t: string, i: number) => (
                        <li key={i}>{t}</li>
                      )
                    )}
                  </ul>
                </div>
              )}
              {crossRefData.visualStyleDNA?.length > 0 && (
                <div>
                  <h4 className="font-medium text-blue-400 mb-1">
                    Visual Style DNA
                  </h4>
                  <ul className="list-disc list-inside text-muted-foreground space-y-0.5">
                    {crossRefData.visualStyleDNA.map(
                      (t: string, i: number) => (
                        <li key={i}>{t}</li>
                      )
                    )}
                  </ul>
                </div>
              )}
              {crossRefData.narrativePatterns?.length > 0 && (
                <div>
                  <h4 className="font-medium text-amber-400 mb-1">
                    Narrative Patterns
                  </h4>
                  <ul className="list-disc list-inside text-muted-foreground space-y-0.5">
                    {crossRefData.narrativePatterns.map(
                      (t: string, i: number) => (
                        <li key={i}>{t}</li>
                      )
                    )}
                  </ul>
                </div>
              )}
              {crossRefData.contrastsAndDivergences?.length > 0 && (
                <div>
                  <h4 className="font-medium text-rose-400 mb-1">
                    Contrasts & Divergences
                  </h4>
                  <ul className="list-disc list-inside text-muted-foreground space-y-0.5">
                    {crossRefData.contrastsAndDivergences.map(
                      (t: string, i: number) => (
                        <li key={i}>{t}</li>
                      )
                    )}
                  </ul>
                </div>
              )}
              {crossRefData.synthesis && (
                <div className="border-t pt-4">
                  <h4 className="font-medium text-teal-400 mb-1">
                    Your Film's Voice
                  </h4>
                  <p className="text-muted-foreground">
                    {crossRefData.synthesis}
                  </p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
