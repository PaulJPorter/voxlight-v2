import { createContext, useContext, useState, type ReactNode } from "react";
import { Lightbulb, ChevronDown, ChevronRight, X } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

// ─── Context ────────────────────────────────────────────────────────
interface GuidedModeContextValue {
  guidedMode: boolean;
  setGuidedMode: (v: boolean) => void;
}

const GuidedModeContext = createContext<GuidedModeContextValue>({
  guidedMode: true,
  setGuidedMode: () => {},
});

export function GuidedModeProvider({ children }: { children: ReactNode }) {
  const [guidedMode, setGuidedMode] = useState(true);
  return (
    <GuidedModeContext.Provider value={{ guidedMode, setGuidedMode }}>
      {children}
    </GuidedModeContext.Provider>
  );
}

export function useGuidedMode() {
  return useContext(GuidedModeContext);
}

// ─── GuidedTip ──────────────────────────────────────────────────────
export function GuidedTip({ title, children }: { title: string; children: ReactNode }) {
  const { guidedMode } = useGuidedMode();
  const [open, setOpen] = useState(false);
  if (!guidedMode) return null;
  return (
    <Collapsible open={open} onOpenChange={setOpen} data-testid="guided-tip">
      <CollapsibleTrigger className="flex items-center gap-1.5 text-xs text-teal-400/80 hover:text-teal-300 transition-colors cursor-pointer">
        <Lightbulb className="h-3 w-3" />
        <span>{title}</span>
        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="mt-1.5 ml-4.5 pl-3 border-l-2 border-teal-500/30 text-xs text-muted-foreground leading-relaxed">
          {children}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

// ─── PhaseGuide ─────────────────────────────────────────────────────
export function PhaseGuide({
  phase,
  title,
  children,
}: {
  phase: string;
  title: string;
  children: ReactNode;
}) {
  const { guidedMode } = useGuidedMode();
  const [dismissed, setDismissed] = useState(false);
  if (!guidedMode || dismissed) return null;
  return (
    <div
      className="relative mb-4 rounded-lg border border-teal-500/20 bg-teal-500/5 p-4"
      data-testid={`phase-guide-${phase}`}
    >
      <button
        onClick={() => setDismissed(true)}
        className="absolute top-2 right-2 text-muted-foreground hover:text-foreground transition-colors"
        data-testid="phase-guide-dismiss"
      >
        <X className="h-3.5 w-3.5" />
      </button>
      <div className="flex items-center gap-2 mb-2">
        <Lightbulb className="h-4 w-4 text-teal-400" />
        <span className="text-sm font-medium text-teal-300">Getting Started: {title}</span>
      </div>
      <div className="text-xs text-muted-foreground leading-relaxed space-y-1">
        {children}
      </div>
    </div>
  );
}
