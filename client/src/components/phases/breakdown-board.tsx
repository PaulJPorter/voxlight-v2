import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  ClipboardList,
  Plus,
  Sparkles,
  Trash2,
  GripVertical,
  ArrowUpDown,
  FileText,
  Users,
  Car,
  Shirt,
  Scissors,
  Dog,
  Zap,
  AlertTriangle,
  Armchair,
  TreePine,
  Wrench,
  Music,
  Volume2,
  StickyNote,
  UserPlus,
  Loader2,
  Printer,
  CalendarDays,
  Flag,
  ChevronDown,
  ChevronRight,
  X,
  FileDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { PhaseGuide, GuidedTip } from "@/components/guided-mode-context";
import type {
  Scene,
  Character,
  Location,
  BreakdownElement,
  StripboardEntry,
  CastNumber,
} from "@shared/schema";

// ─── Constants ────────────────────────────────────────────────────

const BREAKDOWN_CATEGORIES = [
  { key: "cast", label: "Cast", icon: Users },
  { key: "background_actors", label: "Background Actors", icon: UserPlus },
  { key: "props", label: "Props", icon: FileText },
  { key: "vehicles", label: "Vehicles", icon: Car },
  { key: "wardrobe", label: "Wardrobe", icon: Shirt },
  { key: "makeup_hair", label: "Makeup/Hair", icon: Scissors },
  { key: "animals", label: "Animals", icon: Dog },
  { key: "special_effects", label: "Special Effects", icon: Zap },
  { key: "stunts", label: "Stunts", icon: AlertTriangle },
  { key: "extras", label: "Extras", icon: UserPlus },
  { key: "set_dressing", label: "Set Dressing", icon: Armchair },
  { key: "greenery", label: "Greenery", icon: TreePine },
  { key: "special_equipment", label: "Special Equipment", icon: Wrench },
  { key: "music", label: "Music", icon: Music },
  { key: "sound", label: "Sound", icon: Volume2 },
  { key: "notes", label: "Notes", icon: StickyNote },
] as const;

const STRIP_COLORS: Record<string, { bg: string; text: string }> = {
  INT_DAY: { bg: "#FFFFFF", text: "#1a1a1a" },
  INT_NIGHT: { bg: "#4CAF50", text: "#FFFFFF" },
  EXT_DAY: { bg: "#FFD54F", text: "#1a1a1a" },
  EXT_NIGHT: { bg: "#4CAF50", text: "#FFFFFF" },
  INT_EVENING: { bg: "#FF9800", text: "#1a1a1a" },
  EXT_EVENING: { bg: "#FFB74D", text: "#1a1a1a" },
  INT_MORNING: { bg: "#FFFFFF", text: "#1a1a1a" },
  EXT_MORNING: { bg: "#FFF59D", text: "#1a1a1a" },
  DAY_BREAK: { bg: "#455A64", text: "#FFFFFF" },
  BANNER: { bg: "#455A64", text: "#FFFFFF" },
  VFX: { bg: "#5D0000", text: "#FFFFFF" },
};

function parseSceneHeading(heading: string) {
  const match = heading.match(
    /^(INT|EXT|INT\/EXT)\.?\s+(.+?)\s*[-–—]\s*(.+)$/i
  );
  if (!match) return { intExt: "", location: heading, timeOfDay: "" };
  return {
    intExt: match[1].toUpperCase(),
    location: match[2].trim(),
    timeOfDay: match[3].trim().toUpperCase(),
  };
}

function getStripColorKey(heading: string): string {
  const { intExt, timeOfDay } = parseSceneHeading(heading);
  const tod = timeOfDay.toLowerCase();
  if (tod.includes("night")) return `${intExt.replace("/", "")}_NIGHT`;
  if (tod.includes("evening") || tod.includes("dusk"))
    return `${intExt.replace("/", "")}_EVENING`;
  if (tod.includes("morning") || tod.includes("dawn"))
    return `${intExt.replace("/", "")}_MORNING`;
  return `${intExt.replace("/", "")}_DAY`;
}

function getStripColor(heading: string) {
  const key = getStripColorKey(heading);
  return STRIP_COLORS[key] || STRIP_COLORS.INT_DAY;
}

// ─── Component ────────────────────────────────────────────────────

interface BreakdownBoardProps {
  projectId: string;
}

export default function BreakdownBoard({ projectId }: BreakdownBoardProps) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("breakdown");

  // ─── Data Queries ────────────────────────────────────
  const { data: scenes, isLoading: scenesLoading } = useQuery<Scene[]>({
    queryKey: [`/api/projects/${projectId}/scenes`],
  });

  const { data: characters } = useQuery<Character[]>({
    queryKey: [`/api/projects/${projectId}/characters`],
  });

  const { data: locations } = useQuery<Location[]>({
    queryKey: [`/api/projects/${projectId}/locations`],
  });

  const { data: allElements } = useQuery<BreakdownElement[]>({
    queryKey: [`/api/projects/${projectId}/breakdown`],
  });

  const { data: stripboardEntries } = useQuery<StripboardEntry[]>({
    queryKey: [`/api/projects/${projectId}/stripboard`],
  });

  const { data: castNumbers } = useQuery<CastNumber[]>({
    queryKey: [`/api/projects/${projectId}/cast-numbers`],
  });

  const sortedScenes = scenes
    ? [...scenes].sort((a, b) => a.sceneNumber - b.sceneNumber)
    : [];

  if (scenesLoading) {
    return (
      <div className="p-6 max-w-6xl mx-auto space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!scenes || scenes.length === 0) {
    return (
      <div className="p-6 max-w-5xl mx-auto">
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <ClipboardList className="h-16 w-16 text-muted-foreground/30 mb-4" />
          <h3 className="text-lg font-medium text-muted-foreground">
            No scenes yet
          </h3>
          <p className="text-sm text-muted-foreground/70 mt-1">
            Add scenes in the Script Editor first to use Script Breakdown
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ClipboardList className="h-6 w-6 text-primary" />
          <h2 className="text-xl font-bold">Script Breakdown</h2>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            const link = document.createElement('a');
            link.href = `/api/projects/${projectId}/export-reference-sheet?type=props`;
            link.download = 'Props_Reference.pdf';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            toast({ title: 'Exporting props reference sheet...' });
          }}
          data-testid="export-props-reference-sheet"
        >
          <FileDown className="h-4 w-4 mr-1.5" />
          Props Sheet
        </Button>
      </div>

      <PhaseGuide phase="breakdown" title="Script Breakdown" data-testid="phase-guide-breakdown">
        <p>
          Script breakdown is the process of reading your script scene-by-scene
          and identifying every production element that needs to be sourced,
          scheduled, or budgeted for.
        </p>
        <p>For each scene, tag elements across all departments:</p>
        <ul className="list-disc list-inside space-y-0.5 mt-1">
          <li><span className="text-foreground/80">Props</span> — hand props, hero props, and dressing props used by actors</li>
          <li><span className="text-foreground/80">Wardrobe</span> — costumes, period clothing, or continuity-sensitive garments</li>
          <li><span className="text-foreground/80">Vehicles</span> — picture cars, hero vehicles, and background traffic</li>
          <li><span className="text-foreground/80">Special Effects</span> — on-set practical FX such as rain, fire, or explosions</li>
          <li><span className="text-foreground/80">Extras / Background Actors</span> — number of background performers needed</li>
          <li><span className="text-foreground/80">Stunts</span> — any action requiring a stunt coordinator or performer</li>
          <li><span className="text-foreground/80">Animals</span> — trained animals, wranglers, and permits</li>
          <li><span className="text-foreground/80">Special Equipment</span> — cranes, underwater rigs, helicopters, and specialty camera gear</li>
        </ul>
        <p className="mt-1">
          Use <span className="text-amber-400/90">AI Auto-Populate</span> to get an instant first pass, then review
          and refine each scene. Complete breakdowns feed directly into your
          stripboard and department reports.
        </p>
      </PhaseGuide>

      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        data-testid="breakdown-tabs"
      >
        <TabsList>
          <TabsTrigger value="breakdown" data-testid="tab-breakdown">
            Scene Breakdown
          </TabsTrigger>
          <TabsTrigger value="stripboard" data-testid="tab-stripboard">
            Stripboard
          </TabsTrigger>
          <TabsTrigger value="reports" data-testid="tab-reports">
            Reports
          </TabsTrigger>
        </TabsList>

        <TabsContent value="breakdown">
          <SceneBreakdownTab
            projectId={projectId}
            scenes={sortedScenes}
            characters={characters ?? []}
            locations={locations ?? []}
            allElements={allElements ?? []}
          />
        </TabsContent>

        <TabsContent value="stripboard">
          <StripboardTab
            projectId={projectId}
            scenes={sortedScenes}
            entries={stripboardEntries ?? []}
            castNumbers={castNumbers ?? []}
            characters={characters ?? []}
            allElements={allElements ?? []}
          />
        </TabsContent>

        <TabsContent value="reports">
          <ReportsTab
            projectId={projectId}
            scenes={sortedScenes}
            allElements={allElements ?? []}
            castNumbers={castNumbers ?? []}
            characters={characters ?? []}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// Scene Breakdown Tab
// ═══════════════════════════════════════════════════════════════════

function SceneBreakdownTab({
  projectId,
  scenes,
  characters,
  locations,
  allElements,
}: {
  projectId: string;
  scenes: Scene[];
  characters: Character[];
  locations: Location[];
  allElements: BreakdownElement[];
}) {
  const { toast } = useToast();
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null);
  const [addingCategory, setAddingCategory] = useState<string | null>(null);
  const [newElementName, setNewElementName] = useState("");
  const [newElementDesc, setNewElementDesc] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  const selectedScene = scenes.find((s) => s.id === selectedSceneId);
  const sceneElements = allElements.filter(
    (e) => e.sceneId === selectedSceneId
  );

  const createElement = useMutation({
    mutationFn: async ({
      category,
      name,
      description,
    }: {
      category: string;
      name: string;
      description?: string;
    }) => {
      await apiRequest(
        "POST",
        `/api/projects/${projectId}/scenes/${selectedSceneId}/breakdown`,
        {
          projectId,
          sceneId: selectedSceneId,
          category,
          name,
          description: description || undefined,
        }
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/breakdown`],
      });
      setNewElementName("");
      setNewElementDesc("");
      setAddingCategory(null);
      toast({ title: "Element added" });
    },
    onError: (err: Error) => {
      toast({
        title: "Failed to add element",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const deleteElement = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest(
        "DELETE",
        `/api/projects/${projectId}/breakdown/${id}`
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/breakdown`],
      });
      toast({ title: "Element removed" });
    },
  });

  const aiAutoPopulate = useMutation({
    mutationFn: async () => {
      if (!selectedScene) return;
      const res = await apiRequest(
        "POST",
        `/api/projects/${projectId}/breakdown/ai-generate`,
        { sceneId: selectedScene.id }
      );
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/breakdown`],
      });
      setAiLoading(false);
      const count = data?.created ?? 0;
      toast({ title: `AI added ${count} element${count !== 1 ? "s" : ""}` });
    },
    onError: (err: Error) => {
      setAiLoading(false);
      toast({
        title: "AI auto-populate failed",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const handleAiPopulate = () => {
    setAiLoading(true);
    aiAutoPopulate.mutate();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-4 mt-4">
      {/* Scene list */}
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-muted-foreground px-1">
          Scenes
        </h3>
        <ScrollArea className="h-[calc(100vh-280px)]">
          <div className="space-y-1 pr-2">
            {scenes.map((scene) => {
              const count = allElements.filter(
                (e) => e.sceneId === scene.id
              ).length;
              return (
                <button
                  key={scene.id}
                  onClick={() => setSelectedSceneId(scene.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all ${
                    selectedSceneId === scene.id
                      ? "bg-primary/10 text-primary border border-primary/20"
                      : "hover:bg-muted/50 text-foreground"
                  }`}
                  data-testid={`breakdown-scene-${scene.id}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium truncate">
                      {scene.sceneNumber}. {scene.heading}
                    </span>
                    {count > 0 && (
                      <Badge variant="secondary" className="ml-2 text-[10px]">
                        {count}
                      </Badge>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </ScrollArea>
      </div>

      {/* Breakdown panel */}
      <div className="min-h-[400px]">
        {selectedScene ? (
          <motion.div
            key={selectedScene.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">{selectedScene.heading}</h3>
                {selectedScene.action && (
                  <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                    {selectedScene.action}
                  </p>
                )}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleAiPopulate}
                disabled={aiLoading}
                data-testid="ai-auto-populate"
              >
                {aiLoading ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 mr-2" />
                )}
                {sceneElements.length > 0 ? "Regenerate" : "AI Auto-Populate"}
              </Button>
            </div>

            <ScrollArea className="h-[calc(100vh-340px)]">
              <div className="space-y-3 pr-2">
                {BREAKDOWN_CATEGORIES.map((cat) => {
                  const catElements = sceneElements.filter(
                    (e) => e.category === cat.key
                  );
                  const Icon = cat.icon;
                  return (
                    <CategorySection
                      key={cat.key}
                      category={cat.key}
                      label={cat.label}
                      icon={<Icon className="h-4 w-4" />}
                      elements={catElements}
                      isAdding={addingCategory === cat.key}
                      onStartAdd={() => {
                        setAddingCategory(cat.key);
                        setNewElementName("");
                        setNewElementDesc("");
                      }}
                      onCancelAdd={() => setAddingCategory(null)}
                      onAdd={(name, desc) =>
                        createElement.mutate({
                          category: cat.key,
                          name,
                          description: desc,
                        })
                      }
                      onDelete={(id) => deleteElement.mutate(id)}
                      newName={
                        addingCategory === cat.key ? newElementName : ""
                      }
                      newDesc={
                        addingCategory === cat.key ? newElementDesc : ""
                      }
                      onNewNameChange={setNewElementName}
                      onNewDescChange={setNewElementDesc}
                      isPending={createElement.isPending}
                    />
                  );
                })}
              </div>
            </ScrollArea>
          </motion.div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full py-20 text-center">
            <ClipboardList className="h-12 w-12 text-muted-foreground/20 mb-3" />
            <p className="text-sm text-muted-foreground">
              Select a scene to view its breakdown
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Category Section ─────────────────────────────────────────────

function CategorySection({
  category,
  label,
  icon,
  elements,
  isAdding,
  onStartAdd,
  onCancelAdd,
  onAdd,
  onDelete,
  newName,
  newDesc,
  onNewNameChange,
  onNewDescChange,
  isPending,
}: {
  category: string;
  label: string;
  icon: React.ReactNode;
  elements: BreakdownElement[];
  isAdding: boolean;
  onStartAdd: () => void;
  onCancelAdd: () => void;
  onAdd: (name: string, desc?: string) => void;
  onDelete: (id: string) => void;
  newName: string;
  newDesc: string;
  onNewNameChange: (v: string) => void;
  onNewDescChange: (v: string) => void;
  isPending: boolean;
}) {
  const [expanded, setExpanded] = useState(true);

  return (
    <div
      className="border border-border/50 rounded-lg"
      data-testid={`category-${category}`}
    >
      <button
        className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium hover:bg-muted/30 transition-colors rounded-t-lg"
        onClick={() => setExpanded(!expanded)}
        data-testid={`category-toggle-${category}`}
      >
        {expanded ? (
          <ChevronDown className="h-3 w-3" />
        ) : (
          <ChevronRight className="h-3 w-3" />
        )}
        {icon}
        <span>{label}</span>
        {elements.length > 0 && (
          <Badge variant="secondary" className="ml-auto text-[10px]">
            {elements.length}
          </Badge>
        )}
      </button>

      {expanded && (
        <div className="px-3 pb-2 space-y-1">
          <AnimatePresence>
            {elements.map((el) => (
              <motion.div
                key={el.id}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="flex items-center gap-2 group"
              >
                <Badge
                  variant="outline"
                  className="text-xs flex-1 justify-between py-1"
                >
                  <span>
                    {el.name}
                    {el.quantity && el.quantity > 1 && (
                      <span className="text-muted-foreground ml-1">
                        x{el.quantity}
                      </span>
                    )}
                  </span>
                  <button
                    onClick={() => onDelete(el.id)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity ml-2"
                    data-testid={`delete-element-${el.id}`}
                  >
                    <X className="h-3 w-3 text-destructive" />
                  </button>
                </Badge>
              </motion.div>
            ))}
          </AnimatePresence>

          {isAdding ? (
            <div className="space-y-2 pt-1">
              <GuidedTip title={`Tips for adding ${label}`} data-testid={`guided-tip-${category}`}>
                Be specific with element names so they're easy to source and
                track — e.g. "hero revolver (period, 1920s)" rather than just
                "gun". Duplicate elements across scenes are automatically
                consolidated in the Reports tab.
              </GuidedTip>
              <Input
                placeholder="Element name"
                value={newName}
                onChange={(e) => onNewNameChange(e.target.value)}
                autoFocus
                className="h-8 text-xs"
                data-testid={`new-element-name-${category}`}
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="h-7 text-xs"
                  disabled={!newName || isPending}
                  onClick={() => onAdd(newName, newDesc || undefined)}
                  data-testid={`confirm-add-${category}`}
                >
                  Add
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={onCancelAdd}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs w-full justify-start text-muted-foreground"
              onClick={onStartAdd}
              data-testid={`add-element-${category}`}
            >
              <Plus className="h-3 w-3 mr-1" />
              Add {label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// Stripboard Tab
// ═══════════════════════════════════════════════════════════════════

type StripboardSortMode = "scene_order" | "location" | "manual";

function StripboardTab({
  projectId,
  scenes,
  entries,
  castNumbers,
  characters,
  allElements,
}: {
  projectId: string;
  scenes: Scene[];
  entries: StripboardEntry[];
  castNumbers: CastNumber[];
  characters: Character[];
  allElements: BreakdownElement[];
}) {
  const { toast } = useToast();
  const [generating, setGenerating] = useState(false);
  const [assigningCast, setAssigningCast] = useState(false);
  const [sortMode, setSortMode] = useState<StripboardSortMode>("scene_order");

  const sceneMap = new Map(scenes.map((s) => [s.id, s]));
  const castMap = new Map(castNumbers.map((c) => [c.characterId, c]));
  const charMap = new Map(characters.map((c) => [c.id, c]));

  // Sort entries based on current mode
  const sortedEntries = (() => {
    const base = [...entries].sort((a, b) => a.sortOrder - b.sortOrder);
    if (sortMode === "manual") return base;
    if (sortMode === "location") {
      // Group non-scene entries at their original position, re-sort scene entries by location
      const sceneEntries = base.filter(e => e.entryType === "scene");
      const nonSceneEntries = base.filter(e => e.entryType !== "scene");
      sceneEntries.sort((a, b) => {
        const sA = a.sceneId ? sceneMap.get(a.sceneId) : null;
        const sB = b.sceneId ? sceneMap.get(b.sceneId) : null;
        if (!sA || !sB) return 0;
        const locA = sA.heading.replace(/^(INT|EXT|INT\/EXT)\.?\s*/i, "").split(/\s*[-\u2013\u2014]\s*/)[0].trim();
        const locB = sB.heading.replace(/^(INT|EXT|INT\/EXT)\.?\s*/i, "").split(/\s*[-\u2013\u2014]\s*/)[0].trim();
        if (locA !== locB) return locA.localeCompare(locB);
        return sA.sceneNumber - sB.sceneNumber;
      });
      return [...sceneEntries, ...nonSceneEntries];
    }
    // scene_order: sort scene entries by sceneNumber
    const sceneEntries = base.filter(e => e.entryType === "scene");
    const nonSceneEntries = base.filter(e => e.entryType !== "scene");
    sceneEntries.sort((a, b) => {
      const sA = a.sceneId ? sceneMap.get(a.sceneId) : null;
      const sB = b.sceneId ? sceneMap.get(b.sceneId) : null;
      if (!sA || !sB) return 0;
      return sA.sceneNumber - sB.sceneNumber;
    });
    return [...sceneEntries, ...nonSceneEntries];
  })();

  const autoGenerate = useMutation({
    mutationFn: async () => {
      await apiRequest(
        "POST",
        `/api/projects/${projectId}/stripboard/auto-generate`,
        { sortBy: sortMode === "location" ? "location" : "scene_order" }
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/stripboard`],
      });
      setGenerating(false);
      toast({ title: "Stripboard generated" });
    },
    onError: (err: Error) => {
      setGenerating(false);
      toast({
        title: "Generation failed",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const autoAssignCast = useMutation({
    mutationFn: async () => {
      await apiRequest(
        "POST",
        `/api/projects/${projectId}/cast-numbers/auto-assign`
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/cast-numbers`],
      });
      setAssigningCast(false);
      toast({ title: "Cast numbers assigned" });
    },
    onError: (err: Error) => {
      setAssigningCast(false);
      toast({
        title: "Cast assignment failed",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const addDayBreak = useMutation({
    mutationFn: async () => {
      const maxOrder = sortedEntries.length > 0
        ? Math.max(...sortedEntries.map((e) => e.sortOrder))
        : 0;
      const dayCount = sortedEntries.filter(
        (e) => e.entryType === "day_break"
      ).length;
      await apiRequest("POST", `/api/projects/${projectId}/stripboard`, {
        projectId,
        entryType: "day_break",
        sortOrder: maxOrder + 1,
        dayNumber: dayCount + 1,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/stripboard`],
      });
      toast({ title: "Day break added" });
    },
  });

  const addBanner = useMutation({
    mutationFn: async () => {
      const maxOrder = sortedEntries.length > 0
        ? Math.max(...sortedEntries.map((e) => e.sortOrder))
        : 0;
      await apiRequest("POST", `/api/projects/${projectId}/stripboard`, {
        projectId,
        entryType: "banner",
        sortOrder: maxOrder + 1,
        bannerText: "New Section",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/stripboard`],
      });
      toast({ title: "Banner added" });
    },
  });

  const deleteEntry = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/stripboard/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/stripboard`],
      });
    },
  });

  const getCastNumbersForScene = (sceneId: string): string => {
    const sceneElems = allElements.filter(
      (e) => e.sceneId === sceneId && e.category === "cast"
    );
    const nums: number[] = [];
    for (const el of sceneElems) {
      const char = characters.find(
        (c) => c.name.toLowerCase() === el.name.toLowerCase()
      );
      if (char) {
        const cn = castMap.get(char.id);
        if (cn) nums.push(cn.castNumber);
      }
    }
    return nums.sort((a, b) => a - b).join(", ");
  };

  return (
    <div className="mt-4 space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setGenerating(true);
            autoGenerate.mutate();
          }}
          disabled={generating}
          data-testid="auto-generate-stripboard"
        >
          {generating ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4 mr-2" />
          )}
          {entries.length > 0 ? "Regenerate Stripboard" : "Auto-Generate Stripboard"}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setAssigningCast(true);
            autoAssignCast.mutate();
          }}
          disabled={assigningCast}
          data-testid="auto-assign-cast"
        >
          {assigningCast ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Users className="h-4 w-4 mr-2" />
          )}
          {castNumbers.length > 0 ? "Reassign Cast Numbers" : "Auto-Assign Cast Numbers"}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => addDayBreak.mutate()}
          data-testid="add-day-break"
        >
          <CalendarDays className="h-4 w-4 mr-2" />
          Day Break
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => addBanner.mutate()}
          data-testid="add-banner"
        >
          <Flag className="h-4 w-4 mr-2" />
          Banner
        </Button>

        <div className="ml-auto flex items-center gap-1 border border-border rounded-md p-0.5">
          <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground ml-1.5" />
          {(["scene_order", "location", "manual"] as StripboardSortMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => setSortMode(mode)}
              className={`text-xs px-2.5 py-1 rounded transition-all ${
                sortMode === mode
                  ? "bg-primary text-primary-foreground font-medium"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              }`}
              data-testid={`sort-${mode}`}
            >
              {mode === "scene_order" ? "Script Order" : mode === "location" ? "By Location" : "Manual"}
            </button>
          ))}
        </div>
      </div>

      {sortedEntries.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <GripVertical className="h-12 w-12 text-muted-foreground/20 mb-3" />
          <p className="text-sm text-muted-foreground">
            No stripboard entries yet. Click "Auto-Generate" to create from
            scenes.
          </p>
        </div>
      ) : (
        <div className="space-y-1" data-testid="stripboard-entries">
          {sortedEntries.map((entry) => {
            if (entry.entryType === "day_break") {
              return (
                <motion.div
                  key={entry.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex items-center gap-2"
                >
                  <div
                    className="flex-1 rounded-md px-4 py-2 text-sm font-semibold flex items-center justify-between"
                    style={{
                      backgroundColor: STRIP_COLORS.DAY_BREAK.bg,
                      color: STRIP_COLORS.DAY_BREAK.text,
                    }}
                    data-testid={`strip-daybreak-${entry.id}`}
                  >
                    <span>
                      End of Shooting Day {entry.dayNumber ?? "?"}
                      {entry.shootDate && ` — ${entry.shootDate}`}
                    </span>
                    <button
                      onClick={() => deleteEntry.mutate(entry.id)}
                      className="opacity-60 hover:opacity-100"
                      data-testid={`delete-strip-${entry.id}`}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </motion.div>
              );
            }

            if (entry.entryType === "banner") {
              return (
                <motion.div
                  key={entry.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex items-center gap-2"
                >
                  <div
                    className="flex-1 rounded-md px-4 py-2 text-sm font-semibold italic flex items-center justify-between"
                    style={{
                      backgroundColor: STRIP_COLORS.BANNER.bg,
                      color: STRIP_COLORS.BANNER.text,
                    }}
                    data-testid={`strip-banner-${entry.id}`}
                  >
                    <span>{entry.bannerText || "Section"}</span>
                    <button
                      onClick={() => deleteEntry.mutate(entry.id)}
                      className="opacity-60 hover:opacity-100"
                      data-testid={`delete-strip-${entry.id}`}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </motion.div>
              );
            }

            // Scene strip
            const scene = entry.sceneId ? sceneMap.get(entry.sceneId) : null;
            if (!scene) return null;

            const { intExt, location, timeOfDay } = parseSceneHeading(
              scene.heading
            );
            const stripColor = getStripColor(scene.heading);
            const castNums = getCastNumbersForScene(scene.id);

            return (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-stretch gap-0"
                data-testid={`strip-scene-${entry.id}`}
              >
                <div
                  className="flex-1 rounded-md px-4 py-2 text-sm flex items-center gap-4"
                  style={{
                    backgroundColor: stripColor.bg,
                    color: stripColor.text,
                  }}
                >
                  <span className="font-bold w-8 shrink-0">
                    {scene.sceneNumber}
                  </span>
                  <Badge
                    variant="outline"
                    className="text-[10px] shrink-0"
                    style={{
                      borderColor: stripColor.text + "40",
                      color: stripColor.text,
                    }}
                  >
                    {intExt}
                  </Badge>
                  <span className="font-medium truncate flex-1">
                    {location}
                  </span>
                  <span className="text-xs opacity-70 shrink-0">
                    {timeOfDay}
                  </span>
                  {entry.pageCount && (
                    <span className="text-xs opacity-70 shrink-0">
                      {entry.pageCount}
                    </span>
                  )}
                  {castNums && (
                    <span className="text-xs opacity-60 shrink-0">
                      Cast: {castNums}
                    </span>
                  )}
                  {entry.estimatedTime && (
                    <span className="text-xs opacity-60 shrink-0">
                      Est: {entry.estimatedTime}
                    </span>
                  )}
                  <button
                    onClick={() => deleteEntry.mutate(entry.id)}
                    className="opacity-40 hover:opacity-100 transition-opacity shrink-0"
                    data-testid={`delete-strip-${entry.id}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// Reports Tab
// ═══════════════════════════════════════════════════════════════════

function ReportsTab({
  projectId,
  scenes,
  allElements,
  castNumbers,
  characters,
}: {
  projectId: string;
  scenes: Scene[];
  allElements: BreakdownElement[];
  castNumbers: CastNumber[];
  characters: Character[];
}) {
  const [reportTab, setReportTab] = useState("cast");

  const charMap = new Map(characters.map((c) => [c.id, c]));
  const sceneMap = new Map(scenes.map((s) => [s.id, s]));
  const sortedCast = [...castNumbers].sort(
    (a, b) => a.castNumber - b.castNumber
  );

  // Group elements by category for prop/set reports
  const propElements = allElements.filter((e) => e.category === "props");
  const setDressingElements = allElements.filter(
    (e) => e.category === "set_dressing"
  );

  // Unique locations from scenes
  const uniqueLocations = new Map<string, { name: string; sceneIds: string[] }>();
  for (const scene of scenes) {
    const { location } = parseSceneHeading(scene.heading);
    if (location) {
      const existing = uniqueLocations.get(location);
      if (existing) {
        existing.sceneIds.push(scene.id);
      } else {
        uniqueLocations.set(location, { name: location, sceneIds: [scene.id] });
      }
    }
  }

  // Unique props with scene info
  const uniqueProps = new Map<
    string,
    { name: string; scenes: number[]; sceneIds: string[] }
  >();
  for (const el of propElements) {
    const scene = sceneMap.get(el.sceneId);
    const existing = uniqueProps.get(el.name.toLowerCase());
    if (existing) {
      if (scene && !existing.scenes.includes(scene.sceneNumber)) {
        existing.scenes.push(scene.sceneNumber);
        existing.sceneIds.push(el.sceneId);
      }
    } else {
      uniqueProps.set(el.name.toLowerCase(), {
        name: el.name,
        scenes: scene ? [scene.sceneNumber] : [],
        sceneIds: [el.sceneId],
      });
    }
  }

  const uniqueSetDressing = new Map<
    string,
    { name: string; scenes: number[]; sceneIds: string[] }
  >();
  for (const el of setDressingElements) {
    const scene = sceneMap.get(el.sceneId);
    const existing = uniqueSetDressing.get(el.name.toLowerCase());
    if (existing) {
      if (scene && !existing.scenes.includes(scene.sceneNumber)) {
        existing.scenes.push(scene.sceneNumber);
        existing.sceneIds.push(el.sceneId);
      }
    } else {
      uniqueSetDressing.set(el.name.toLowerCase(), {
        name: el.name,
        scenes: scene ? [scene.sceneNumber] : [],
        sceneIds: [el.sceneId],
      });
    }
  }

  return (
    <div className="mt-4">
      <Tabs
        value={reportTab}
        onValueChange={setReportTab}
        data-testid="report-tabs"
      >
        <TabsList>
          <TabsTrigger value="cast" data-testid="report-tab-cast">
            Cast List
          </TabsTrigger>
          <TabsTrigger value="props" data-testid="report-tab-props">
            Prop List
          </TabsTrigger>
          <TabsTrigger value="sets" data-testid="report-tab-sets">
            Set List
          </TabsTrigger>
          <TabsTrigger value="dressing" data-testid="report-tab-dressing">
            Set Dressing
          </TabsTrigger>
        </TabsList>

        <TabsContent value="cast">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold">List of Cast Members</h3>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                  data-testid="print-cast-report"
                >
                  <Printer className="h-4 w-4 mr-2" />
                  Print
                </Button>
              </div>
              {sortedCast.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No cast numbers assigned. Use "Auto-Assign Cast Numbers" in
                  the Stripboard tab.
                </p>
              ) : (
                <Table data-testid="cast-report-table">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-16">#</TableHead>
                      <TableHead>Character</TableHead>
                      <TableHead>Role</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedCast.map((cn) => {
                      const char = charMap.get(cn.characterId);
                      return (
                        <TableRow key={cn.id}>
                          <TableCell className="font-bold">
                            {cn.castNumber}
                          </TableCell>
                          <TableCell>{char?.name ?? "Unknown"}</TableCell>
                          <TableCell className="text-muted-foreground">
                            {char?.role ?? "—"}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="props">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold">Prop List</h3>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                  data-testid="print-props-report"
                >
                  <Printer className="h-4 w-4 mr-2" />
                  Print
                </Button>
              </div>
              {uniqueProps.size === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No props found in breakdown elements.
                </p>
              ) : (
                <Table data-testid="props-report-table">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Prop</TableHead>
                      <TableHead>First Scene</TableHead>
                      <TableHead>Last Scene</TableHead>
                      <TableHead>Total Scenes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...uniqueProps.values()].map((prop) => {
                      const sorted = [...prop.scenes].sort((a, b) => a - b);
                      return (
                        <TableRow key={prop.name}>
                          <TableCell className="font-medium">
                            {prop.name}
                          </TableCell>
                          <TableCell>Sc. {sorted[0]}</TableCell>
                          <TableCell>Sc. {sorted[sorted.length - 1]}</TableCell>
                          <TableCell>{sorted.length}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sets">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold">Set List</h3>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                  data-testid="print-sets-report"
                >
                  <Printer className="h-4 w-4 mr-2" />
                  Print
                </Button>
              </div>
              {uniqueLocations.size === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No locations found in scene headings.
                </p>
              ) : (
                <Table data-testid="sets-report-table">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Set / Location</TableHead>
                      <TableHead>Total Scenes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...uniqueLocations.values()]
                      .sort((a, b) => b.sceneIds.length - a.sceneIds.length)
                      .map((loc) => (
                        <TableRow key={loc.name}>
                          <TableCell className="font-medium">
                            {loc.name}
                          </TableCell>
                          <TableCell>{loc.sceneIds.length}</TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="dressing">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold">Set Dressing Report</h3>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                  data-testid="print-dressing-report"
                >
                  <Printer className="h-4 w-4 mr-2" />
                  Print
                </Button>
              </div>
              {uniqueSetDressing.size === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No set dressing elements found in breakdown.
                </p>
              ) : (
                <Table data-testid="dressing-report-table">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead>First Scene</TableHead>
                      <TableHead>Last Scene</TableHead>
                      <TableHead>Total Scenes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...uniqueSetDressing.values()].map((item) => {
                      const sorted = [...item.scenes].sort((a, b) => a - b);
                      return (
                        <TableRow key={item.name}>
                          <TableCell className="font-medium">
                            {item.name}
                          </TableCell>
                          <TableCell>Sc. {sorted[0]}</TableCell>
                          <TableCell>Sc. {sorted[sorted.length - 1]}</TableCell>
                          <TableCell>{sorted.length}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
