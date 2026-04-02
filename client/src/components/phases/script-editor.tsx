import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  FileText,
  Plus,
  Trash2,
  Save,
  MessageSquare,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Scene, Location, Character } from "@shared/schema";
import { PhaseGuide, GuidedTip } from "@/components/guided-mode-context";

interface DialogueEntry {
  character: string;
  text: string;
}

interface ScriptEditorProps {
  projectId: string;
}

export default function ScriptEditor({ projectId }: ScriptEditorProps) {
  const { toast } = useToast();
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null);
  const [interiorExterior, setInteriorExterior] = useState("INT.");
  const [locationName, setLocationName] = useState("");
  const [timeOfDay, setTimeOfDay] = useState("DAY");
  const [action, setAction] = useState("");
  const [dialogueEntries, setDialogueEntries] = useState<DialogueEntry[]>([]);
  const [notes, setNotes] = useState("");
  const [selectedLocationId, setSelectedLocationId] = useState<string>("");

  const { data: scenes } = useQuery<Scene[]>({
    queryKey: [`/api/projects/${projectId}/scenes`],
  });

  const { data: locations } = useQuery<Location[]>({
    queryKey: [`/api/projects/${projectId}/locations`],
  });

  const { data: characters } = useQuery<Character[]>({
    queryKey: [`/api/projects/${projectId}/characters`],
  });

  const selectedScene = scenes?.find((s) => s.id === selectedSceneId);

  useEffect(() => {
    if (selectedScene) {
      const heading = selectedScene.heading || "";
      const ieMatch = heading.match(/^(INT\.|EXT\.)/);
      setInteriorExterior(ieMatch?.[1] || "INT.");

      const rest = heading.replace(/^(INT\.|EXT\.)\s*/, "");
      const parts = rest.split(" - ");
      setLocationName(parts[0]?.trim() || "");
      setTimeOfDay(parts[1]?.trim() || "DAY");

      setAction(selectedScene.action || "");
      setNotes(selectedScene.notes || "");
      setSelectedLocationId(selectedScene.locationId || "");

      try {
        const parsed = selectedScene.dialogue
          ? JSON.parse(selectedScene.dialogue)
          : [];
        setDialogueEntries(Array.isArray(parsed) ? parsed : []);
      } catch {
        setDialogueEntries([]);
      }
    }
  }, [selectedScene]);

  const createScene = useMutation({
    mutationFn: async () => {
      const sceneNumber = (scenes?.length ?? 0) + 1;
      const res = await apiRequest("POST", `/api/projects/${projectId}/scenes`, {
        sceneNumber,
        heading: "INT. NEW LOCATION - DAY",
        sortOrder: sceneNumber - 1,
      });
      return res.json();
    },
    onSuccess: (scene: Scene) => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/scenes`],
      });
      setSelectedSceneId(scene.id);
    },
  });

  const saveScene = useMutation({
    mutationFn: async () => {
      if (!selectedSceneId) return;
      const heading = `${interiorExterior} ${locationName} - ${timeOfDay}`;
      await apiRequest("PATCH", `/api/scenes/${selectedSceneId}`, {
        heading,
        action,
        dialogue: JSON.stringify(dialogueEntries),
        notes,
        locationId: selectedLocationId || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/scenes`],
      });
      toast({ title: "Scene saved" });
    },
  });

  const deleteScene = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/scenes/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/scenes`],
      });
      setSelectedSceneId(null);
      toast({ title: "Scene deleted" });
    },
  });

  const addDialogue = () => {
    setDialogueEntries([...dialogueEntries, { character: "", text: "" }]);
  };

  const updateDialogue = (
    index: number,
    field: "character" | "text",
    value: string
  ) => {
    setDialogueEntries((prev) =>
      prev.map((d, i) => (i === index ? { ...d, [field]: value } : d))
    );
  };

  const removeDialogue = (index: number) => {
    setDialogueEntries((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="flex h-[calc(100vh-8rem)]">
      {/* Scene List */}
      <div className="w-64 border-r border-border flex flex-col shrink-0">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold">Scenes</span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => createScene.mutate()}
            data-testid="add-scene"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        <ScrollArea className="flex-1">
          <div className="p-2 space-y-1">
            {scenes?.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-8 px-2">
                No scenes yet. Click + to add your first scene.
              </p>
            )}
            {scenes?.map((scene) => (
              <button
                key={scene.id}
                onClick={() => setSelectedSceneId(scene.id)}
                className={`w-full text-left p-2.5 rounded-md transition-colors ${
                  selectedSceneId === scene.id
                    ? "bg-primary/10 text-primary"
                    : "hover:bg-muted/50 text-muted-foreground"
                }`}
                data-testid={`scene-item-${scene.id}`}
              >
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="inline-flex items-center justify-center h-4 min-w-[1.25rem] px-1 rounded bg-muted text-[10px] font-bold font-mono leading-none">
                    {scene.sceneNumber}
                  </span>
                  <Separator orientation="vertical" className="h-3" />
                  <span className="text-[10px] uppercase tracking-wider opacity-60">
                    {scene.heading.match(/^(INT\.|EXT\.)/)?.[1] || ""}
                  </span>
                </div>
                <div className="screenplay-heading text-xs leading-snug font-medium">
                  {scene.heading.replace(/^(INT\.|EXT\.)\s*/, "")}
                </div>
              </button>
            ))}
          </div>
        </ScrollArea>
      </div>

      {/* Scene Editor */}
      <div className="flex-1 overflow-y-auto">
        {!selectedSceneId ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <FileText className="h-16 w-16 text-muted-foreground/20 mb-4" />
            <h3 className="text-lg font-medium text-muted-foreground">
              Select or create a scene
            </h3>
            <p className="text-sm text-muted-foreground/70 mt-1">
              Choose a scene from the list or create a new one
            </p>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="p-6 max-w-3xl mx-auto space-y-6"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">
                Scene {selectedScene?.sceneNumber}
              </h3>
              <div className="flex gap-2">
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => deleteScene.mutate(selectedSceneId)}
                  data-testid="delete-scene"
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  Delete
                </Button>
                <Button
                  size="sm"
                  onClick={() => saveScene.mutate()}
                  disabled={saveScene.isPending}
                  data-testid="save-scene"
                >
                  <Save className="h-4 w-4 mr-1" />
                  {saveScene.isPending ? "Saving..." : "Save"}
                </Button>
              </div>
            </div>

            <PhaseGuide phase="script" title="Script Editor">
              <p>Write your screenplay scene by scene using standard formatting conventions:</p>
              <ul className="list-disc list-inside space-y-1 mt-1">
                <li><span className="text-amber-400/80 font-mono">Scene Heading</span> — starts with <span className="font-mono">INT.</span> (interior) or <span className="font-mono">EXT.</span> (exterior), followed by the location and time of day (e.g. <span className="font-mono">INT. COFFEE SHOP - DAY</span>).</li>
                <li><span className="text-amber-400/80 font-mono">Action Lines</span> — present-tense prose describing what the audience sees and hears. Keep them concise and visual.</li>
                <li><span className="text-amber-400/80 font-mono">Dialogue</span> — spoken words attributed to a character. Add one entry per line of speech, selecting or typing the character name above each line.</li>
                <li>Use <span className="text-teal-400/80">Notes</span> for director hints, blocking ideas, or references that do not appear on screen.</li>
              </ul>
            </PhaseGuide>

            {/* Scene Heading */}
            <Card>
              <CardContent className="p-4 space-y-3">
                <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                  Scene Heading
                </Label>
                <GuidedTip title="How to write a scene heading" data-testid="guided-tip-scene-heading">
                  A scene heading (slug line) tells the reader where and when the scene takes place. Choose <span className="font-mono text-amber-400/80">INT.</span> for indoor locations and <span className="font-mono text-amber-400/80">EXT.</span> for outdoor ones. Follow with the location name in ALL CAPS, a dash, and the time of day — for example: <span className="font-mono text-teal-300/80">EXT. ROOFTOP - NIGHT</span>.
                </GuidedTip>
                <div className="flex gap-2">
                  <Select
                    value={interiorExterior}
                    onValueChange={setInteriorExterior}
                  >
                    <SelectTrigger className="w-24" data-testid="ie-select">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="INT.">INT.</SelectItem>
                      <SelectItem value="EXT.">EXT.</SelectItem>
                    </SelectContent>
                  </Select>

                  {locations && locations.length > 0 ? (
                    <Select
                      value={selectedLocationId}
                      onValueChange={(val) => {
                        setSelectedLocationId(val);
                        const loc = locations.find((l) => l.id === val);
                        if (loc) setLocationName(loc.name.toUpperCase());
                      }}
                    >
                      <SelectTrigger className="flex-1" data-testid="location-select">
                        <SelectValue placeholder="Select location" />
                      </SelectTrigger>
                      <SelectContent>
                        {locations.map((loc) => (
                          <SelectItem key={loc.id} value={loc.id}>
                            {loc.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      value={locationName}
                      onChange={(e) =>
                        setLocationName(e.target.value.toUpperCase())
                      }
                      placeholder="LOCATION"
                      className="flex-1 screenplay-heading"
                      data-testid="location-name-input"
                    />
                  )}

                  <Select value={timeOfDay} onValueChange={setTimeOfDay}>
                    <SelectTrigger className="w-32" data-testid="time-select">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DAY">DAY</SelectItem>
                      <SelectItem value="NIGHT">NIGHT</SelectItem>
                      <SelectItem value="DAWN">DAWN</SelectItem>
                      <SelectItem value="DUSK">DUSK</SelectItem>
                      <SelectItem value="CONTINUOUS">CONTINUOUS</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="p-3 rounded-md bg-muted/30 border border-border/50">
                  <p className="screenplay-heading text-sm">
                    {interiorExterior} {locationName || "LOCATION"} - {timeOfDay}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Action */}
            <Card>
              <CardContent className="p-4 space-y-3">
                <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                  Action
                </Label>
                <GuidedTip title="Writing action lines" data-testid="guided-tip-action">
                  Action lines describe what the audience sees and hears — always written in the present tense (e.g. "Rain hammers the empty street."). Be concise and visual: avoid directing the camera or describing characters' inner thoughts unless revealed through behavior. One idea per paragraph.
                </GuidedTip>
                <Textarea
                  value={action}
                  onChange={(e) => setAction(e.target.value)}
                  placeholder="Describe the action in this scene..."
                  className="screenplay-action resize-none min-h-[100px]"
                  rows={4}
                  data-testid="action-textarea"
                />
              </CardContent>
            </Card>

            {/* Dialogue */}
            <Card>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                    Dialogue
                  </Label>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={addDialogue}
                    data-testid="add-dialogue"
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    Add Line
                  </Button>
                </div>

                {dialogueEntries.length === 0 && (
                  <p className="text-xs text-muted-foreground text-center py-4">
                    No dialogue yet. Add lines to this scene.
                  </p>
                )}

                <div className="space-y-4">
                  {dialogueEntries.map((entry, index) => (
                    <div
                      key={index}
                      className="space-y-2 p-3 rounded-lg bg-muted/20 border border-border/50"
                    >
                      <div className="flex items-center gap-2">
                        <MessageSquare className="h-3 w-3 text-muted-foreground" />
                        {characters && characters.length > 0 ? (
                          <Select
                            value={entry.character}
                            onValueChange={(val) =>
                              updateDialogue(index, "character", val)
                            }
                          >
                            <SelectTrigger
                              className="flex-1 h-8"
                              data-testid={`dialogue-character-${index}`}
                            >
                              <SelectValue placeholder="Character" />
                            </SelectTrigger>
                            <SelectContent>
                              {characters.map((c) => (
                                <SelectItem key={c.id} value={c.name}>
                                  {c.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <Input
                            value={entry.character}
                            onChange={(e) =>
                              updateDialogue(index, "character", e.target.value)
                            }
                            placeholder="Character name"
                            className="flex-1 h-8 screenplay-character text-xs"
                            data-testid={`dialogue-character-${index}`}
                          />
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 shrink-0"
                          onClick={() => removeDialogue(index)}
                          data-testid={`remove-dialogue-${index}`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                      <Textarea
                        value={entry.text}
                        onChange={(e) =>
                          updateDialogue(index, "text", e.target.value)
                        }
                        placeholder="Dialogue text..."
                        className="screenplay-dialogue resize-none text-sm"
                        rows={2}
                        data-testid={`dialogue-text-${index}`}
                      />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Notes */}
            <Card>
              <CardContent className="p-4 space-y-3">
                <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                  Notes
                </Label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Director notes, blocking ideas, references..."
                  className="resize-none"
                  rows={3}
                  data-testid="notes-textarea"
                />
              </CardContent>
            </Card>
          </motion.div>
        )}
      </div>
    </div>
  );
}
