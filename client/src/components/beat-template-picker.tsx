import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { BookOpen, Plus, Pencil, Trash2, Check, Layers } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import type { BeatTemplate } from "@shared/schema";

interface TemplateBeat {
  act: number;
  beatName: string;
  description: string;
  sortOrder: number;
}

interface BeatTemplatePickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  currentTemplateId?: string | null;
  onApplied?: () => void;
}

export default function BeatTemplatePicker({ open, onOpenChange, projectId, currentTemplateId, onApplied }: BeatTemplatePickerProps) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string | null>(null);
  const [preview, setPreview] = useState<TemplateBeat[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formAuthor, setFormAuthor] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formBeats, setFormBeats] = useState("");

  const { data: templates } = useQuery<BeatTemplate[]>({
    queryKey: ["/api/beat-templates"],
    enabled: open,
  });

  const applyMutation = useMutation({
    mutationFn: async (templateId: string) => {
      await apiRequest("POST", `/api/projects/${projectId}/apply-template`, { templateId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/beats`] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}`] });
      onOpenChange(false);
      onApplied?.();
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: { name: string; author: string; description: string; beats: TemplateBeat[] }) => {
      const res = await apiRequest("POST", /api/beat-templates", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/beat-templates"] });
      setCreating(false);
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { name: string; author: string; description: string; beats: TemplateBeat[] } }) => {
      const res = await apiRequest("PATCH", `/api/beat-templates/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/beat-templates"] });
      setEditing(null);
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/beat-templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/beat-templates"] });
    },
  });

  function resetForm() {
    setFormName("");
    setFormAuthor("");
    setFormDescription("");
    setFormBeats("");
  }

  function parseBeatsText(text: string): TemplateBeat[] {
    // Format: "Act 1: Beat Name - Description" per line
    const beats: TemplateBeat[] = [];
    let sortOrder = 0;
    for (const line of text.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const actMatch = trimmed.match(/^Act\s*(\d+):\s*(.+)/i);
      if (actMatch) {
        const act = parseInt(actMatch[1]);
        const rest = actMatch[2];
        const [beatName, ...descParts] = rest.split(" - ");
        beats.push({ act, beatName: beatName.trim(), description: descParts.join(" - ").trim(), sortOrder: sortOrder++ });
      }
    }
    return beats;
  }

  function startEdit(template: BeatTemplate) {
    setEditing(template.id);
    setFormName(template.name);
    setFormAuthor(template.author || "");
    setFormDescription(template.description || "");
    const beats = JSON.parse(template.beats) as TemplateBeat[];
    setFormBeats(beats.map(b => `Act ${b.act}: ${b.beatName}${b.description ? ` - ${b.description}` : ""}`).join("\n"));
  }

  function handleSave() {
    const beats = parseBeatsText(formBeats);
    if (!formName || beats.length === 0) return;
    const data = { name: formName, author: formAuthor, description: formDescription, beats };
    if (editing) {
      updateMutation.mutate({ id: editing, data });
    } else {
      createMutation.mutate(data);
    }
  }

  const showForm = creating || editing;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col" data-testid="beat-template-picker">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-amber-400" />
            Beat Structure Templates
          </DialogTitle>
        </DialogHeader>

        {showForm ? (
          <div className="space-y-3 p-1" data-testid="template-form">
            <Input
              placeholder="Template name"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              data-testid="template-form-name"
            />
            <Input
              placeholder="Author (optional)"
              value={formAuthor}
              onChange={(e) => setFormAuthor(e.target.value)}
              data-testid="template-form-author"
            />
            <Input
              placeholder="Short description"
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              data-testid="template-form-description"
            />
            <Textarea
              placeholder={"Enter beats, one per line:\nAct 1: Beat Name - Description\nAct 2: Beat Name - Description\nAct 3: Beat Name - Description"}
              value={formBeats}
              onChange={(e) => setFormBeats(e.target.value)}
              rows={10}
              className="font-mono text-xs"
              data-testid="template-form-beats"
            />
            <div className="flex gap-2 justify-end">
              <Button variant="ghost" size="sm" onClick={() => { setCreating(false); setEditing(null); resetForm(); }}>
                Cancel
              </Button>
              <Button size="sm" onClick={handleSave} disabled={!formName || !formBeats.trim()} data-testid="template-form-save">
                {editing ? "Update" : "Create"} Template
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex gap-2 mb-2">
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => { resetForm(); setCreating(true); }} data-testid="create-custom-template">
                <Plus className="h-3.5 w-3.5" />
                Create Custom
              </Button>
            </div>

            <ScrollArea className="flex-1 max-h-[50vh]">
              <div className="grid grid-cols-1 gap-2 pr-3">
                {templates?.map((tmpl) => {
                  const beats = JSON.parse(tmpl.beats) as TemplateBeat[];
                  const isActive = selected === tmpl.id;
                  const isCurrent = currentTemplateId === tmpl.id;
                  return (
                    <div
                      key={tmpl.id}
                      className={`rounded-lg border p-3 cursor-pointer transition-all ${
                        isActive ? "border-amber-400/60 bg-amber-400/5" : "border-border hover:border-muted-foreground/30"
                      }`}
                      onClick={() => {
                        setSelected(tmpl.id);
                        setPreview(beats);
                      }}
                      data-testid={`template-card-${tmpl.id}`}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <BookOpen className="h-4 w-4 text-amber-400" />
                            <span className="text-sm font-medium">{tmpl.name}</span>
                            {isCurrent && <Badge variant="secondary" className="text-[10px] h-4">Current</Badge>}
                            {tmpl.isBuiltIn ? (
                              <Badge variant="outline" className="text-[10px] h-4">Built-in</Badge>
                            ) : null}
                          </div>
                          {tmpl.author && <p className="text-[11px] text-muted-foreground mt-0.5 ml-6">{tmpl.author}</p>}
                          {tmpl.description && <p className="text-[11px] text-muted-foreground mt-0.5 ml-6">{tmpl.description}</p>}
                          <p className="text-[10px] text-muted-foreground mt-1 ml-6">{beats.length} beats across 3 acts</p>
                        </div>
                        <div className="flex items-center gap-1">
                          {!tmpl.isBuiltIn && (
                            <>
                              <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={(e) => { e.stopPropagation(); startEdit(tmpl); }} data-testid={`edit-template-${tmpl.id}`}>
                                <Pencil className="h-3 w-3" />
                              </Button>
                              <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" onClick={(e) => { e.stopPropagation(); deleteMutation.mutate(tmpl.id); }} data-testid={`delete-template-${tmpl.id}`}>
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </>
                          )}
                        </div>
                      </div>

                      {isActive && preview && (
                        <div className="mt-3 ml-6 space-y-2" data-testid="template-preview">
                          {[1, 2, 3].map((act) => {
                            const actBeats = preview.filter((b) => b.act === act);
                            if (actBeats.length === 0) return null;
                            return (
                              <div key={act}>
                                <p className="text-[10px] font-semibold text-amber-400/80 mb-1">Act {act}</p>
                                {actBeats.map((b, i) => (
                                  <div key={i} className="text-[11px] text-muted-foreground ml-2">
                                    <span className="text-foreground/80">{b.beatName}</span>
                                    {b.description && <span className="text-muted-foreground"> — {b.description}</span>}
                                  </div>
                                ))}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </ScrollArea>

            {selected && (
              <div className="flex justify-end pt-2 border-t border-border">
                <Button
                  size="sm"
                  className="gap-1.5"
                  onClick={() => applyMutation.mutate(selected)}
                  disabled={applyMutation.isPending}
                  data-testid="apply-template-btn"
                >
                  <Check className="h-3.5 w-3.5" />
                  Apply Template
                </Button>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
