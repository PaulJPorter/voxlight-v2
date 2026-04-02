import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  MapPin,
  Plus,
  Image,
  Wand2,
  Trash2,
  Sparkles,
  GitBranch,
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
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { PropagationDialog } from "@/components/propagation-dialog";
import { PhaseGuide, GuidedTip } from "@/components/guided-mode-context";
import type { Location } from "@shared/schema";


interface LocationBuilderProps {
  projectId: string;
}

export default function LocationBuilder({ projectId }: LocationBuilderProps) {
  const { toast } = useToast();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  const [form, setForm] = useState({
    name: "",
    description: "",
    mood: "",
    parentLocationId: null as string | null,
    era: "",
    variantLabel: "",
  });
  const originalNameRef = useRef<string>("");
  const [aiLoading, setAiLoading] = useState<string | null>(null);

  // Propagation state
  const [propagationOpen, setPropagationOpen] = useState(false);
  const [propagationData, setPropagationData] = useState<{
    oldName: string;
    newName: string;
    matches: any[];
  }>({ oldName: "", newName: "", matches: [] });

  const { data: locations, isLoading } = useQuery<Location[]>({
    queryKey: [`/api/projects/${projectId}/locations`],
  });

  const createLocation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/projects/${projectId}/locations`, form);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/locations`],
      });
      resetForm();
      setSheetOpen(false);
      toast({ title: "Location created" });
    },
  });

  const updateLocation = useMutation({
    mutationFn: async () => {
      if (!editingLocation) return;
      await apiRequest("PATCH", `/api/locations/${editingLocation.id}`, form);
    },
    onSuccess: async () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/locations`],
      });
      // Check if name changed and trigger propagation scan
      if (editingLocation && originalNameRef.current && originalNameRef.current !== form.name) {
        try {
          const res = await apiRequest("POST", `/api/projects/${projectId}/scan-propagation`, {
            oldName: originalNameRef.current,
            newName: form.name,
          });
          const result = await res.json();
          if (result.matches && result.matches.length > 0) {
            setPropagationData({
              oldName: originalNameRef.current,
              newName: form.name,
              matches: result.matches,
            });
            setPropagationOpen(true);
          }
        } catch {
          // silently skip propagation scan errors
        }
      }
      resetForm();
      setSheetOpen(false);
      toast({ title: "Location updated" });
    },
  });

  const deleteLocation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/locations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/locations`],
      });
      toast({ title: "Location deleted" });
    },
  });

  const aiAssistMutation = useMutation({
    mutationFn: async (field: string) => {
      const res = await apiRequest("POST", /api/develop/assist-step", {
        step: "locations",
        currentData: {
          title: "",
          genre: "",
          concept: form.name ? `Location: ${form.name}` : "",
          locations: form.name
            ? [{ name: form.name, description: form.description, mood: form.mood }]
            : [],
        },
        prompt: field === "description"
          ? `Generate a vivid visual description for this location. Return JSON: { "locations": [{ "description": "..." }] }`
          : `Generate an evocative mood/atmosphere description for this location. Return JSON: { "locations": [{ "mood": "..." }] }`,
      });
      return res.json();
    },
    onSuccess: (data, field) => {
      if (data.locations?.[0]) {
        const loc = data.locations[0];
        if (field === "description" && loc.description) {
          setForm((f) => ({ ...f, description: loc.description }));
        }
        if (field === "mood" && loc.mood) {
          setForm((f) => ({ ...f, mood: loc.mood }));
        }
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

  const resetForm = () => {
    setForm({ name: "", description: "", mood: "", parentLocationId: null, era: "", variantLabel: "" });
    setEditingLocation(null);
    originalNameRef.current = "";
  };

  const openNew = (parentId?: string) => {
    resetForm();
    if (parentId) {
      const parent = locations?.find((l) => l.id === parentId);
      if (parent) {
        setForm((f) => ({
          ...f,
          name: parent.name,
          description: parent.description ?? "",
          mood: parent.mood ?? "",
          parentLocationId: parentId,
        }));
      }
    }
    setSheetOpen(true);
  };

  const openEdit = (location: Location) => {
    setEditingLocation(location);
    originalNameRef.current = location.name;
    setForm({
      name: location.name,
      description: location.description ?? "",
      mood: location.mood ?? "",
      parentLocationId: location.parentLocationId ?? null,
      era: location.era ?? "",
      variantLabel: location.variantLabel ?? "",
    });
    setSheetOpen(true);
  };

  const handleSave = () => {
    if (editingLocation) {
      updateLocation.mutate();
    } else {
      createLocation.mutate();
    }
  };

  // Separate parents and variants
  const parentLocations = locations?.filter((l) => !l.parentLocationId) ?? [];
  const variantMap = new Map<string, Location[]>();
  locations?.forEach((l) => {
    if (l.parentLocationId) {
      const list = variantMap.get(l.parentLocationId) ?? [];
      list.push(l);
      variantMap.set(l.parentLocationId, list);
    }
  });

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <MapPin className="h-6 w-6 text-primary" />
          <h2 className="text-xl font-bold">Locations</h2>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const link = document.createElement('a');
              link.href = `/api/projects/${projectId}/export-reference-sheet?type=locations`;
              link.download = 'Locations_Reference.pdf';
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              toast({ title: 'Exporting location reference sheet...' });
            }}
            data-testid="export-location-reference-sheet"
          >
            <FileDown className="h-4 w-4 mr-1.5" />
            Reference Sheet
          </Button>
          <Button onClick={() => openNew()} data-testid="add-location">
            <Plus className="h-4 w-4 mr-2" />
            Add Location
          </Button>
        </div>
      </div>

      <PhaseGuide phase="locations" title="Locations">
        <p>Locations are more than backdrops — they shape mood, character, and narrative. Each space you define becomes a visual storytelling tool.</p>
        <p>When scouting or inventing a location, consider: What does this place say about the story? A crumbling mansion signals decay and memory; a glass-walled boardroom signals power and exposure.</p>
        <p>Practical considerations matter too — think about lighting conditions (natural vs. artificial), acoustic qualities, and how camera movement will work within the space.</p>
        <p>Use <strong className="text-teal-300">variants</strong> to capture the same location across different eras, seasons, or states (e.g. the warehouse before and after the fire).</p>
      </PhaseGuide>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-56 rounded-xl" />
          ))}
        </div>
      ) : parentLocations.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <MapPin className="h-16 w-16 text-muted-foreground/30 mb-4" />
          <h3 className="text-lg font-medium text-muted-foreground">No locations yet</h3>
          <p className="text-sm text-muted-foreground/70 mt-1">
            Add locations where your story takes place
          </p>
        </div>
      ) : (
        <motion.div
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <AnimatePresence>
            {parentLocations.map((location, index) => {
              const variants = variantMap.get(location.id) ?? [];
              return (
                <div key={location.id} className="space-y-2">
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <Card
                      className="cursor-pointer hover:border-primary/30 transition-all group overflow-hidden"
                      onClick={() => openEdit(location)}
                      data-testid={`location-card-${location.id}`}
                    >
                      <CardContent className="p-0">
                        <div className="h-32 bg-gradient-to-br from-muted/50 to-background flex items-center justify-center border-b border-border/50">
                          {location.imageUrl ? (
                            <img
                              src={location.imageUrl}
                              alt={location.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Image className="h-10 w-10 text-muted-foreground/20" />
                          )}
                        </div>
                        <div className="p-4 space-y-2">
                          <div className="flex items-start justify-between">
                            <h4 className="font-semibold group-hover:text-primary transition-colors">
                              {location.name}
                            </h4>
                          </div>
                          {location.mood && (
                            <p className="text-xs text-muted-foreground italic">
                              {location.mood}
                            </p>
                          )}
                          {location.description && (
                            <p className="text-xs text-muted-foreground line-clamp-2">
                              {location.description}
                            </p>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                  {/* Variants */}
                  {variants.map((variant) => (
                    <motion.div
                      key={variant.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="ml-6"
                    >
                      <Card
                        className="cursor-pointer hover:border-primary/30 transition-all group border-dashed"
                        onClick={() => openEdit(variant)}
                        data-testid={`variant-card-${variant.id}`}
                      >
                        <CardContent className="p-3 flex items-center gap-3">
                          <GitBranch className="h-4 w-4 text-muted-foreground shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium group-hover:text-primary">
                                {variant.variantLabel || variant.era || "Variant"}
                              </span>
                              {variant.era && (
                                <Badge variant="outline" className="text-[10px]">
                                  {variant.era}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="ml-6 text-xs text-muted-foreground"
                    onClick={() => openNew(location.id)}
                    data-testid={`add-variant-${location.id}`}
                  >
                    <GitBranch className="h-3 w-3 mr-1" />
                    Add Variant
                  </Button>
                </div>
              );
            })}
          </AnimatePresence>
        </motion.div>
      )}

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="overflow-y-auto" data-testid="location-sheet">
          <SheetHeader>
            <SheetTitle>
              {editingLocation ? "Edit Location" : form.parentLocationId ? "New Variant" : "New Location"}
            </SheetTitle>
            <SheetDescription>
              {editingLocation
                ? "Update this location's details"
                : form.parentLocationId
                ? "Create a variant (different era/state) of this location"
                : "Add a new location to your project"}
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-4 mt-6">
            {form.parentLocationId && (
              <>
                <div className="space-y-2">
                  <Label>Variant Label</Label>
                  <Input
                    value={form.variantLabel}
                    onChange={(e) => setForm({ ...form, variantLabel: e.target.value })}
                    placeholder="e.g. Mansion (Ruins), Mansion (Restored)"
                    data-testid="location-variant-label"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Era / State</Label>
                  <Input
                    value={form.era}
                    onChange={(e) => setForm({ ...form, era: e.target.value })}
                    placeholder="e.g. 1920s, Post-apocalyptic, Winter"
                    data-testid="location-era"
                  />
                </div>
              </>
            )}
            <div className="space-y-2">
              <Label>Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Location name"
                data-testid="location-name-input"
              />
              <GuidedTip title="Naming your location" data-testid="guided-tip-location-name">
                Choose a name that is evocative and specific — "Hargrove Manor" is more cinematic than "Old House". A strong name anchors the space in the audience's imagination and makes script references instantly recognisable to your crew.
              </GuidedTip>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Description</Label>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 text-xs text-teal-400 hover:text-teal-300"
                  onClick={() => handleAiAssist("description")}
                  disabled={aiLoading === "description"}
                  data-testid="ai-assist-location-description"
                >
                  <Sparkles className="h-3 w-3 mr-1" />
                  {aiLoading === "description" ? "Generating..." : form.description ? "Regenerate" : "AI Assist"}
                </Button>
              </div>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe the location's appearance and feel..."
                rows={4}
                data-testid="location-description-input"
              />
              <GuidedTip title="Writing a strong location description" data-testid="guided-tip-location-description">
                Describe what the camera would actually see: textures, colours, scale, and light. Include sensory detail — the smell of salt water, the echo of footsteps on marble — to help cast and crew inhabit the space. Note anything that makes the location unique or challenging to shoot.
              </GuidedTip>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Mood</Label>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 text-xs text-teal-400 hover:text-teal-300"
                  onClick={() => handleAiAssist("mood")}
                  disabled={aiLoading === "mood"}
                  data-testid="ai-assist-location-mood"
                >
                  <Sparkles className="h-3 w-3 mr-1" />
                  {aiLoading === "mood" ? "Generating..." : form.mood ? "Regenerate" : "AI Assist"}
                </Button>
              </div>
              <Textarea
                value={form.mood}
                onChange={(e) => setForm({ ...form, mood: e.target.value })}
                placeholder="Eerie, peaceful, chaotic, intimate..."
                rows={2}
                data-testid="location-mood-input"
              />
              <GuidedTip title="Defining atmosphere and mood" data-testid="guided-tip-location-mood">
                Mood guides your cinematographer's lighting choices, your composer's cues, and your actors' performances. Think about emotional temperature: does this place feel threatening, comforting, melancholic, or charged with tension? A few precise adjectives are more useful than a long description here.
              </GuidedTip>
            </div>

            <Button
              variant="outline"
              className="w-full"
              onClick={() =>
                toast({
                  title: "Coming Soon",
                  description: "AI image generation will be available in a future update.",
                })
              }
              data-testid="generate-location-image"
            >
              <Wand2 className="h-4 w-4 mr-2" />
              Generate Location
            </Button>

            <div className="flex gap-2 pt-4">
              {editingLocation && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    deleteLocation.mutate(editingLocation.id);
                    setSheetOpen(false);
                    resetForm();
                  }}
                  data-testid="delete-location"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
              )}
              <Button
                className="flex-1"
                onClick={handleSave}
                disabled={
                  !form.name ||
                  createLocation.isPending ||
                  updateLocation.isPending
                }
                data-testid="save-location"
              >
                {createLocation.isPending || updateLocation.isPending
                  ? "Saving..."
                  : editingLocation
                  ? "Update Location"
                  : "Create Location"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <PropagationDialog
        open={propagationOpen}
        onOpenChange={setPropagationOpen}
        projectId={projectId}
        oldName={propagationData.oldName}
        newName={propagationData.newName}
        matches={propagationData.matches}
      />
    </div>
  );
}
