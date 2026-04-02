import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Compass,
  BookOpen,
  Users,
  MapPin,
  FileText,
  ClipboardList,
  LayoutGrid,
  Play,
  Upload,
  Home,
  Plus,
  Settings,
  Keyboard,
  Search,
  BookMarked,
} from "lucide-react";

interface CommandPaletteProps {
  projectId?: string;
  activePhase?: number;
  onPhaseChange?: (phase: number) => void;
  onUploadScript?: () => void;
  onOpenReferences?: () => void;
}

const PHASES = [
  { name: "Inspirations", icon: Compass, index: 0, shortcut: "1" },
  { name: "Story Workshop", icon: BookOpen, index: 1, shortcut: "2" },
  { name: "Characters", icon: Users, index: 2, shortcut: "3" },
  { name: "Locations", icon: MapPin, index: 3, shortcut: "4" },
  { name: "Script Editor", icon: FileText, index: 4, shortcut: "5" },
  { name: "Script Breakdown", icon: ClipboardList, index: 5, shortcut: "6" },
  { name: "Storyboard", icon: LayoutGrid, index: 6, shortcut: "7" },
  { name: "Previsualization", icon: Play, index: 7, shortcut: "8" },
];

export default function CommandPalette({
  projectId,
  activePhase,
  onPhaseChange,
  onUploadScript,
  onOpenReferences,
}: CommandPaletteProps) {
  const [open, setOpen] = useState(false);
  const [, navigate] = useLocation();

  // Ctrl/Cmd+K to open command palette
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  // Number keys 1-8 for phase navigation (only when in project and no input focused)
  useEffect(() => {
    if (!projectId || !onPhaseChange) return;
    const down = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= 8) {
        e.preventDefault();
        onPhaseChange(num - 1);
      }
      // ? for help/shortcuts
      if (e.key === "?" && e.shiftKey) {
        e.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [projectId, onPhaseChange]);

  const runCommand = useCallback((command: () => void) => {
    setOpen(false);
    command();
  }, []);

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Search commands, phases, actions..." />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        {/* Phase Navigation */}
        {projectId && onPhaseChange && (
          <CommandGroup heading="Go to Phase">
            {PHASES.map((phase) => {
              const Icon = phase.icon;
              return (
                <CommandItem
                  key={phase.index}
                  value={`phase ${phase.name}`}
                  onSelect={() => runCommand(() => onPhaseChange(phase.index))}
                >
                  <Icon className="mr-2 h-4 w-4" />
                  {phase.name}
                  <span className="ml-auto text-xs text-muted-foreground font-mono">{phase.shortcut}</span>
                </CommandItem>
              );
            })}
          </CommandGroup>
        )}

        <CommandSeparator />

        {/* Project Actions */}
        {projectId && (
          <CommandGroup heading="Actions">
            {onUploadScript && (
              <CommandItem
                value="upload script screenplay"
                onSelect={() => runCommand(onUploadScript)}
              >
                <Upload className="mr-2 h-4 w-4" />
                Upload Script
                <span className="ml-auto text-xs text-muted-foreground font-mono">U</span>
              </CommandItem>
            )}
            {onOpenReferences && (
              <CommandItem
                value="references source material"
                onSelect={() => runCommand(onOpenReferences)}
              >
                <BookMarked className="mr-2 h-4 w-4" />
                References
                <span className="ml-auto text-xs text-muted-foreground font-mono">R</span>
              </CommandItem>
            )}
          </CommandGroup>
        )}

        <CommandSeparator />

        {/* Navigation */}
        <CommandGroup heading="Navigate">
          <CommandItem
            value="home dashboard projects"
            onSelect={() => runCommand(() => navigate("/"))}
          >
            <Home className="mr-2 h-4 w-4" />
            Dashboard
          </CommandItem>
          <CommandItem
            value="new project create"
            onSelect={() => runCommand(() => navigate("/new"))}
          >
            <Plus className="mr-2 h-4 w-4" />
            New Project
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Help">
          <CommandItem value="keyboard shortcuts help">
            <Keyboard className="mr-2 h-4 w-4" />
            Keyboard Shortcuts
            <span className="ml-auto text-xs text-muted-foreground font-mono">?</span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
