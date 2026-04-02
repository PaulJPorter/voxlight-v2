import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRoute } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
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
  BookMarked,
  Command,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import UploadScriptDialog from "@/components/upload-script-dialog";
import ReferencesPanel from "@/components/references-panel";
import StoryWorkshop from "@/components/phases/story-workshop";
import CharacterBuilder from "@/components/phases/character-builder";
import LocationBuilder from "@/components/phases/location-builder";
import ScriptEditor from "@/components/phases/script-editor";
import Storyboard from "@/components/phases/storyboard";
import BreakdownBoard from "@/components/phases/breakdown-board";
import Previsualization from "@/components/phases/previsualization";
import InspirationBoard from "@/components/phases/inspiration-board";
import CommandPalette from "@/components/command-palette";
import type { Project } from "@shared/schema";

const PHASES = [
  { name: "Inspirations", icon: Compass, index: 0 },
  { name: "Story", icon: BookOpen, index: 1 },
  { name: "Characters", icon: Users, index: 2 },
  { name: "Locations", icon: MapPin, index: 3 },
  { name: "Script", icon: FileText, index: 4 },
  { name: "Breakdown", icon: ClipboardList, index: 5 },
  { name: "Storyboard", icon: LayoutGrid, index: 6 },
  { name: "Previz", icon: Play, index: 7 },
];

export default function ProjectWorkspace() {
  const [, routeParams] = useRoute("/project/:id");
  const projectId = routeParams?.id ?? "";
  const [activePhase, setActivePhase] = useState(0);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [refsOpen, setRefsOpen] = useState(false);

  const { data: project, isLoading } = useQuery<Project>({
    queryKey: [`/api/projects/${projectId}`],
    enabled: !!projectId,
  });

  useEffect(() => {
    const hash = window.location.hash;
    const phaseMatch = hash.match(/[?&]phase=(\d+)/);
    if (phaseMatch) {
      setActivePhase(parseInt(phaseMatch[1], 10));
    }
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen p-6">
        <Skeleton className="h-10 w-64 mb-6" />
        <Skeleton className="h-16 w-full mb-6" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Project not found</p>
      </div>
    );
  }

  const renderPhase = () => {
    switch (activePhase) {
      case 0:
        return <InspirationBoard projectId={projectId} project={project} />;
      case 1:
        return <StoryWorkshop projectId={projectId} project={project} />;
      case 2:
        return <CharacterBuilder projectId={projectId} />;
      case 3:
        return <LocationBuilder projectId={projectId} />;
      case 4:
        return <ScriptEditor projectId={projectId} />;
      case 5:
        return <BreakdownBoard projectId={projectId} />;
      case 6:
        return <Storyboard projectId={projectId} />;
      case 7:
        return <Previsualization projectId={projectId} />;
      default:
        return <InspirationBoard projectId={projectId} project={project} />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="flex items-center gap-4 border-b border-border px-6 py-3">
        <SidebarTrigger />
        <div className="flex-1">
          <h1 className="text-xl font-bold tracking-tight">{project.title}</h1>
          <p className="text-xs text-muted-foreground">{project.genre}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5 text-xs"
          onClick={() => setRefsOpen(true)}
          data-testid="references-button"
        >
          <BookMarked className="h-3.5 w-3.5" />
          References
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="gap-1 text-[10px] text-muted-foreground hidden md:flex"
          onClick={() => {
            const event = new KeyboardEvent('keydown', { key: 'k', metaKey: true });
            document.dispatchEvent(event);
          }}
          data-testid="command-palette-trigger"
        >
          <Command className="h-3 w-3" />
          <span>K</span>
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5 text-xs"
          onClick={() => setUploadOpen(true)}
          data-testid="upload-script-button"
        >
          <Upload className="h-3.5 w-3.5" />
          Upload Script
        </Button>
      </header>

      <CommandPalette
        projectId={projectId}
        activePhase={activePhase}
        onPhaseChange={setActivePhase}
        onUploadScript={() => setUploadOpen(true)}
        onOpenReferences={() => setRefsOpen(true)}
      />

      <UploadScriptDialog
        projectId={projectId}
        open={uploadOpen}
        onOpenChange={setUploadOpen}
      />

      <ReferencesPanel
        projectId={projectId}
        open={refsOpen}
        onOpenChange={setRefsOpen}
      />

      {/* Phase Stepper */}
      <div className="border-b border-border px-6 py-3" data-testid="phase-stepper">
        <div className="flex items-center gap-1 max-w-4xl mx-auto">
          {PHASES.map((phase, index) => {
            const Icon = phase.icon;
            const isActive = activePhase === phase.index;
            const isComplete = (project.currentPhase ?? 0) > phase.index;
            return (
              <button
                key={phase.index}
                onClick={() => setActivePhase(phase.index)}
                className={`
                  flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all flex-1 justify-center
                  ${
                    isActive
                      ? "bg-primary/10 text-primary phase-active"
                      : isComplete
                      ? "bg-accent/10 text-teal-400 hover:bg-accent/20"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  }
                `}
                data-testid={`phase-step-${phase.index}`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="hidden md:inline truncate">{phase.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Phase Content */}
      <div className="flex-1 overflow-auto">
        <AnimatePresence mode="wait">
          <motion.div
            key={activePhase}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
            className="h-full"
          >
            {renderPhase()}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}