import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users,
  Plus,
  Film,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { PropagationDialog } from "@/components/propagation-dialog";
import { PhaseGuide, GuidedTip } from "@/components/guided-mode-context";
import type { Character } from "@shared/schema";

const ROLES = ["protagonist", "antagonist", "supporting", "minor"];

const roleColors: Record<string, string> = {
  protagonist: "bg-primary/20 text-primary",
  antagonist: "bg-destructive/20 text-red-400",
  supporting: "bg-accent/20 text-teal-400",
  minor: "bg-muted text-muted-foreground",
};

interface CharacterBuilderProps {
  projectId: string;
}

export default function CharacterBuilder({ projectId }: CharacterBuilderProps) {
  const { toast } = useToast();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingCharacter, setEditingCharacter] = useState<Character | null>(null);
  const [form, setForm] = useState({
    name: "",
    role: "supporting",
    description: "",
    backstory: "",
    traits: "",
    parentCharacterId: null as string | null,
    ageState: "",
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

  const { data: characters, isLoading } = useQuery<Character[]>({
    queryKey: [`/api/projects/${projectId}/characters`],
  });

  const createCharacter = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/projects/${projectId}/characters`, form);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/characters`],
      });
      resetForm();
      setSheetOpen(false);
      toast({ title: "Character created" });
    },
  });

  const updateCharacter = useMutation({
    mutationFn: async () => {
      if (!editingCharacter) return;
      await apiRequest("PATCH", `/api/characters/${editingCharacter.id}`, form);
    },
    onSuccess: async () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/characters`],
      });
      // Check if name changed and trigger propagation scan
      if (editingCharacter && originalNameRef.current && originalNameRef.current !== form.name) {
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
      toast({ title: "Character updated" });
    },
  });

  const deleteCharacter = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/characters/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/characters`],
      });
      toast({ title: "Character deleted" });
    },
  });

  const aiAssistMutation = useMutation({
    mutationFn: async (field: string) => {
      const res = await apiRequest("POST", /api/develop/assist-step", {
        step: "characters",
        currentData: {
          title: "",
          genre: "",
          concept: form.name ? `Character: ${form.name} (${form.role})` : "",
          characters: form.name
            ? [{ name: form.name, role: form.role, description: form.description, backstory: form.backstory, traits: form.traits }]
            : [],
        },
        prompt: field === "description"
          ? `Generate a vivid physical and personality description for this character. Return JSON: { "characters": [{ "description": "..." }] }`
          : `Generate a compelling backstory for this character. Return JSON: { "characters": [{ "backstory": "..." }] }`,
      });
      return res.json();
    },
    onSuccess: (data, field) => {
      if (data.characters?.[0]) {
        const char = data.characters[0];
        if (field === "description" && char.description) {
          setForm((f) => ({ ...f, description: char.description }));
        }
        if (field === "backstory" && char.backstory) {
          setForm((f) => ({ ...f, backstory: char.backstory }));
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
    setForm({ name: "", role: "supporting", description: "", backstory: "", traits: "", parentCharacterId: null, ageState: "", variantLabel: "" });
    setEditingCharacter(null);
    originalNameRef.current = "";
  };

  const openNew = (parentId?: string) => {
    resetForm();
    if (parentId) {
      const parent = characters?.find((c) => c.id === parentId);
      if (parent) {
        setForm((f) => ({
          ...f,
          name: parent.name,
          role: parent.role,
          description: parent.description ?? "",
          backstory: parent.backstory ?? "",
          traits: parent.traits ?? "",
          parentCharacterId: parentId,
        }));
      }
    }
    setSheetOpen(true);
  };

  const openEdit = (character: Character) => {
    setEditingCharacter(character);
    originalNameRef.current = character.name;
    setForm({
      name: character.name,
      role: character.role,
      description: character.description ?? "",
      backstory: character.backstory ?? "",
      traits: character.traits ?? "",
      parentCharacterId: character.parentCharacterId ?? null,
      ageState: character.ageState ?? "",
      variantLabel: character.variantLabel ?? "",
    });
    setSheetOpen(true);
  };

  const handleSave = () => {
    if (editingCharacter) {
      updateCharacter.mutate();
    } else {
      createCharacter.mutate();
    }
  };

  // Separate parents and variants
  const parentCharacters = characters?.filter((c) => !c.parentCharacterId) ?? [];
  const variantMap = new Map<string, Character[]>();
  characters?.forEach((c) => {
    if (c.parentCharacterId) {
      const list = variantMap.get(c.parentCharacterId) ?? [];
      list.push(c);
      variantMap.set(c.parentCharacterId, list);
    }
  });

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Users className="h-6 w-6 text-primary" />
          <h2 className="text-xl font-bold">Characters</h2>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const link = document.createElement('a');
              link.href = `/api/projects/${projectId}/export-reference-sheet?type=characters`;
              link.download = 'Characters_Reference.pdf';
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              toast({ title: 'Exporting character reference sheet...' });
            }}
            data-testid="export-character-reference-sheet"
          >
            <FileDown className="h-4 w-4 mr-1.5" />
            Reference Sheet
          </Button>
          <Button onClick={() => openNew()} data-testid="add-character">
            <Plus className="h-4 w-4 mr-2" />
            Add Character
          </Button>
        </div>
      </div>

      <PhaseGuide phase="characters" title="Characters">
        <p>Great stories are built on compelling characters. Here's how to craft them:</p>
        <ul className="list-disc list-inside space-y-1 mt-1">
          <li><span className="text-teal-400/80">Motivation</span> — every character needs a clear want and a deeper need that may conflict with it.</li>
          <li><span className="text-teal-400/80">Arc</span> — decide how your character will change (or refuse to change) by the end of the story.</li>
          <li><span className="text-teal-400/80">Relationships</span> — characters reveal themselves through how they treat others; map key alliances and tensions.</li>
          <li><span className="text-teal-400/80">Backstory</span> — a rich history explains present behavior without needing to be shown on screen.</li>
          <li><span className="text-teal-400/80">Variants</span> — use the "Add Variant" feature to track the same character across different ages or story states.</li>
        </ul>
      </PhaseGuide>

      <GuidedTip title="What are reference sheets?" data-testid="guided-tip-reference-sheets">
        Reference sheets are printable PDF documents used in film production to keep your crew aligned.
        Character sheets show each character's photo, role, traits, and backstory at a glance.
        Click the <strong className="text-foreground/80">Reference Sheet</strong> button above to
        generate a professional PDF you can print and distribute to cast, costume, and makeup departments.
      </GuidedTip>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-64 rounded-xl" />
          ))}
        </div>
      ) : parentCharacters.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Users className="h-16 w-16 text-muted-foreground/30 mb-4" />
          <h3 className="text-lg font-medium text-muted-foreground">No characters yet</h3>
          <p className="text-sm text-muted-foreground/70 mt-1">
            Create your first character to populate your story
          </p>
        </div>
      ) : (
        <motion.div
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <AnimatePresence>
            {parentCharacters.map((character, index) => {
              const variants = variantMap.get(character.id) ?? [];
              return (
                <div key={character.id} className="space-y-2">
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <Card
                      className="cursor-pointer hover:border-primary/30 transition-all group overflow-hidden"
                      onClick={() => openEdit(character)}
                      data-testid={`character-card-${character.id}`}
                    >
                      <CardContent className="p-0">
                        <div className="h-40 bg-gradient-to-br from-muted/50 to-background flex items-center justify-center border-b border-border/50">
                          {character.imageUrl ? (
                            <img
                              src={character.imageUrl}
                              alt={character.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Film className="h-12 w-12 text-muted-foreground/20" />
                          )}
                        </div>
                        <div className="p-4 space-y-2">
                          <div className="flex items-start justify-between">
                            <h4 className="font-semibold group-hover:text-primary transition-colors">
                              {character.name}
                            </h4>
                            <Badge
                              variant="secondary"
                              className={`text-xs capitalize ${roleColors[character.role] || ""}`}
                            >
                              {character.role}
                            </Badge>
                          </div>
                          {character.description && (
                            <p className="text-xs text-muted-foreground line-clamp-2">
                              {character.description}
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
                                {variant.variantLabel || variant.ageState || "Variant"}
                              </span>
                              {variant.ageState && (
                                <Badge variant="outline" className="text-[10px]">
                                  {variant.ageState}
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
                    onClick={() => openNew(character.id)}
                    data-testid={`add-variant-${character.id}`}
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
        <SheetContent className="overflow-y-auto" data-testid="character-sheet">
          <SheetHeader>
            <SheetTitle>
              {editingCharacter ? "Edit Character" : form.parentCharacterId ? "New Variant" : "New Character"}
            </SheetTitle>
            <SheetDescription>
              {editingCharacter
                ? "Update this character's details"
                : form.parentCharacterId
                ? "Create a variant (different age/state) of this character"
                : "Create a new character for your project"}
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-4 mt-6">
            {form.parentCharacterId && (
              <>
                <div className="space-y-2">
                  <Label>Variant Label</Label>
                  <Input
                    value={form.variantLabel}
                    onChange={(e) => setForm({ ...form, variantLabel: e.target.value })}
                    placeholder="e.g. Young Marcus, Old Marcus"
                    data-testid="character-variant-label"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Age / State</Label>
                  <Input
                    value={form.ageState}
                    onChange={(e) => setForm({ ...form, ageState: e.target.value })}
                    placeholder="e.g. Age 12, Elderly, Transformed"
                    data-testid="character-age-state"
                  />
                </div>
              </>
            )}
            <div className="space-y-2">
              <Label>Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Character name"
                data-testid="character-name-input"
              />
              <GuidedTip title="Naming your character" data-testid="guided-tip-character-name">
                A memorable name should fit the world and feel unique. Avoid names too similar to other characters. Consider how the name sounds when spoken aloud — it will live in your audience's ears for the whole film.
              </GuidedTip>
            </div>
            <div className="space-y-2">
              <Label>Role</Label>
              <Select
                value={form.role}
                onValueChange={(val) => setForm({ ...form, role: val })}
              >
                <SelectTrigger data-testid="character-role-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      <span className="capitalize">{r}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <GuidedTip title="Choosing a role" data-testid="guided-tip-character-role">
                <strong className="text-foreground/80">Protagonist</strong> — the driving force of your story; their goal shapes the plot. <strong className="text-foreground/80">Antagonist</strong> — opposes the protagonist; the best antagonists believe they are right. <strong className="text-foreground/80">Supporting</strong> — enables or challenges the lead's journey. <strong className="text-foreground/80">Minor</strong> — functional characters who populate the world.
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
                  data-testid="ai-assist-character-description"
                >
                  <Sparkles className="h-3 w-3 mr-1" />
                  {aiLoading === "description" ? "Generating..." : form.description ? "Regenerate" : "AI Assist"}
                </Button>
              </div>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Physical appearance, personality, quirks..."
                rows={3}
                data-testid="character-description-input"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Backstory</Label>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 text-xs text-teal-400 hover:text-teal-300"
                  onClick={() => handleAiAssist("backstory")}
                  disabled={aiLoading === "backstory"}
                  data-testid="ai-assist-character-backstory"
                >
                  <Sparkles className="h-3 w-3 mr-1" />
                  {aiLoading === "backstory" ? "Generating..." : form.backstory ? "Regenerate" : "AI Assist"}
                </Button>
              </div>
              <Textarea
                value={form.backstory}
                onChange={(e) => setForm({ ...form, backstory: e.target.value })}
                placeholder="Character's history and motivations..."
                rows={4}
                data-testid="character-backstory-input"
              />
              <GuidedTip title="Writing a compelling backstory" data-testid="guided-tip-character-backstory">
                The backstory informs every decision your character makes on screen, even if it's never explicitly shown. Focus on: a formative wound or event, what the character wants most, and what they're afraid of. Keep it grounded — specific details are more powerful than vague generalities.
              </GuidedTip>
            </div>
            <div className="space-y-2">
              <Label>Traits</Label>
              <Textarea
                value={form.traits}
                onChange={(e) => setForm({ ...form, traits: e.target.value })}
                placeholder="Brave, intelligent, secretive..."
                rows={2}
                data-testid="character-traits-input"
              />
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
              data-testid="generate-character-look"
            >
              <Wand2 className="h-4 w-4 mr-2" />
              Generate Look
            </Button>

            <div className="flex gap-2 pt-4">
              {editingCharacter && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    deleteCharacter.mutate(editingCharacter.id);
                    setSheetOpen(false);
                    resetForm();
                  }}
                  data-testid="delete-character"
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
                  createCharacter.isPending ||
                  updateCharacter.isPending
                }
                data-testid="save-character"
              >
                {createCharacter.isPending || updateCharacter.isPending
                  ? "Saving..."
                  : editingCharacter
                  ? "Update Character"
                  : "Create Character"}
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
