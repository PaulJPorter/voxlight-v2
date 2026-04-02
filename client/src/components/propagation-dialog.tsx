import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface PropagationMatch {
  entityType: "scene" | "beat" | "location" | "character" | "frame";
  entityId: string;
  entityLabel: string;
  field: string;
  oldValue: string;
  newValue: string;
}

interface PropagationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  oldName: string;
  newName: string;
  matches: PropagationMatch[];
}

const TYPE_LABELS: Record<string, string> = {
  scene: "Scenes",
  beat: "Beats",
  location: "Locations",
  character: "Characters",
  frame: "Frames",
};

const TYPE_COLORS: Record<string, string> = {
  scene: "bg-blue-500/20 text-blue-400",
  beat: "bg-purple-500/20 text-purple-400",
  location: "bg-green-500/20 text-green-400",
  character: "bg-amber-500/20 text-amber-400",
  frame: "bg-pink-500/20 text-pink-400",
};

function MiniDiff({ oldValue, newValue, oldName, newName }: { oldValue: string; newValue: string; oldName: string; newName: string }) {
  // Show a snippet around the first match
  const idx = oldValue.toLowerCase().indexOf(oldName.toLowerCase());
  if (idx === -1) return null;

  const contextStart = Math.max(0, idx - 40);
  const contextEnd = Math.min(oldValue.length, idx + oldName.length + 40);
  const prefix = contextStart > 0 ? "..." : "";
  const suffix = contextEnd < oldValue.length ? "..." : "";

  const before = oldValue.slice(contextStart, idx);
  const match = oldValue.slice(idx, idx + oldName.length);
  const after = oldValue.slice(idx + oldName.length, contextEnd);

  return (
    <div className="text-xs font-mono mt-1 space-y-0.5">
      <div className="text-muted-foreground/70">
        {prefix}{before}<span className="line-through text-red-400">{match}</span>{after}{suffix}
      </div>
      <div className="text-muted-foreground/70">
        {prefix}{before}<span className="text-green-400 font-semibold">{newName}</span>{after}{suffix}
      </div>
    </div>
  );
}

export function PropagationDialog({
  open,
  onOpenChange,
  projectId,
  oldName,
  newName,
  matches,
}: PropagationDialogProps) {
  const { toast } = useToast();
  const [selected, setSelected] = useState<Set<number>>(
    () => new Set(matches.map((_, i) => i))
  );

  const applyMutation = useMutation({
    mutationFn: async () => {
      const selectedMatches = matches.filter((_, i) => selected.has(i));
      const res = await apiRequest("POST", `/api/projects/${projectId}/apply-propagation`, {
        matches: selectedMatches,
      });
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Changes propagated",
        description: `Updated ${data.applied} reference${data.applied !== 1 ? "s" : ""}`,
      });
      // Invalidate all relevant queries
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/scenes`] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/beats`] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/locations`] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/characters`] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/frames`] });
      onOpenChange(false);
    },
    onError: (err: Error) => {
      toast({ title: "Propagation failed", description: err.message, variant: "destructive" });
    },
  });

  const toggleSelect = (index: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const toggleAll = () => {
    if (selected.size === matches.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(matches.map((_, i) => i)));
    }
  };

  // Group by entity type
  const grouped = matches.reduce<Record<string, { match: PropagationMatch; index: number }[]>>(
    (acc, match, index) => {
      const type = match.entityType;
      if (!acc[type]) acc[type] = [];
      acc[type].push({ match, index });
      return acc;
    },
    {}
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg" data-testid="propagation-dialog">
        <DialogHeader>
          <DialogTitle>Propagate Name Change</DialogTitle>
          <p className="text-sm text-muted-foreground">
            Rename "<span className="text-red-400">{oldName}</span>" to "
            <span className="text-green-400">{newName}</span>" across {matches.length} reference
            {matches.length !== 1 ? "s" : ""}
          </p>
        </DialogHeader>

        <ScrollArea className="max-h-[400px] pr-4">
          <div className="space-y-4">
            {Object.entries(grouped).map(([type, items]) => (
              <div key={type}>
                <div className="flex items-center gap-2 mb-2">
                  <Badge className={TYPE_COLORS[type] + " border-0 text-xs"}>
                    {TYPE_LABELS[type] || type}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    ({items.length})
                  </span>
                </div>
                <div className="space-y-2 ml-2">
                  {items.map(({ match, index }) => (
                    <label
                      key={`${match.entityId}-${match.field}`}
                      className="flex items-start gap-2 cursor-pointer group"
                      data-testid={`propagation-item-${index}`}
                    >
                      <Checkbox
                        checked={selected.has(index)}
                        onCheckedChange={() => toggleSelect(index)}
                        className="mt-0.5"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm">
                          {match.entityLabel}
                          <span className="text-muted-foreground ml-1">
                            ({match.field})
                          </span>
                        </div>
                        <MiniDiff
                          oldValue={match.oldValue}
                          newValue={match.newValue}
                          oldName={oldName}
                          newName={newName}
                        />
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>

        <DialogFooter className="flex items-center justify-between sm:justify-between">
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleAll}
            data-testid="propagation-toggle-all"
          >
            {selected.size === matches.length ? "Deselect All" : "Select All"}
          </Button>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              data-testid="propagation-skip"
            >
              Skip
            </Button>
            <Button
              onClick={() => applyMutation.mutate()}
              disabled={selected.size === 0 || applyMutation.isPending}
              data-testid="propagation-apply"
            >
              {applyMutation.isPending
                ? "Applying..."
                : `Apply Selected (${selected.size})`}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
