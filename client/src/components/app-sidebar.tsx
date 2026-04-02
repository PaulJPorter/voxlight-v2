import { useQuery } from "@tanstack/react-query";
import { useLocation, useRoute } from "wouter";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import {
  Compass,
  BookOpen,
  Users,
  MapPin,
  FileText,
  ClipboardList,
  LayoutGrid,
  Play,
  FolderOpen,
  CheckCircle2,
  Plus,
  Lightbulb,
  Shield,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useGuidedMode } from "@/components/guided-mode-context";
import type { Project } from "@shared/schema";

const PHASES = [
  { name: "Inspirations", icon: Compass, index: 0 },
  { name: "Story Workshop", icon: BookOpen, index: 1 },
  { name: "Characters", icon: Users, index: 2 },
  { name: "Locations", icon: MapPin, index: 3 },
  { name: "Script Editor", icon: FileText, index: 4 },
  { name: "Script Breakdown", icon: ClipboardList, index: 5 },
  { name: "Storyboard", icon: LayoutGrid, index: 6 },
  { name: "Previsualization", icon: Play, index: 7 },
];

function VoxlightLogo() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-label="Voxlight"
    >
      {/* Radiating light rays */}
      <line x1="16" y1="2" x2="16" y2="7" stroke="hsl(36, 90%, 55%)" strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
      <line x1="8.5" y1="5" x2="11" y2="9" stroke="hsl(36, 90%, 55%)" strokeWidth="1" strokeLinecap="round" opacity="0.4" />
      <line x1="23.5" y1="5" x2="21" y2="9" stroke="hsl(36, 90%, 55%)" strokeWidth="1" strokeLinecap="round" opacity="0.4" />
      {/* Stylized V letterform with light emanating from vertex */}
      <path
        d="M6 10 L16 28 L26 10"
        stroke="hsl(36, 90%, 55%)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* Inner light core at V vertex */}
      <circle cx="16" cy="26" r="2" fill="hsl(36, 90%, 55%)" opacity="0.7" />
      {/* Lens flare accent */}
      <circle cx="16" cy="10" r="1.5" fill="hsl(36, 90%, 55%)" opacity="0.5" />
    </svg>
  );
}

export function AppSidebar() {
  const [location, setLocation] = useLocation();
  const [isProject, params] = useRoute("/project/:id");
  const projectId = isProject ? params?.id : null;
  const { guidedMode, setGuidedMode } = useGuidedMode();

  const { data: projects } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const { data: currentProject } = useQuery<Project>({
    queryKey: [`/api/projects/${projectId}`],
    enabled: !!projectId,
  });

  return (
    <Sidebar data-testid="app-sidebar">
      <SidebarHeader className="p-4">
        <button
          onClick={() => setLocation("/")}
          className="flex items-center gap-3 hover:opacity-80 transition-opacity"
          data-testid="sidebar-logo"
        >
          <VoxlightLogo />
          <span className="text-lg font-semibold tracking-tight text-primary">
            Voxlight
          </span>
        </button>
      </SidebarHeader>

      <SidebarSeparator />

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>
            <FolderOpen className="mr-2 h-4 w-4" />
            Projects
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <div className="px-2 mb-1">
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start gap-2 text-xs h-8 border-dashed"
                onClick={() => setLocation("/new-project")}
                data-testid="sidebar-new-project"
              >
                <Plus className="h-3.5 w-3.5" />
                New Project
              </Button>
            </div>
            <SidebarMenu>
              {projects?.map((project) => (
                <SidebarMenuItem key={project.id}>
                  <SidebarMenuButton
                    isActive={projectId === project.id}
                    onClick={() => setLocation(`/project/${project.id}`)}
                    data-testid={`sidebar-project-${project.id}`}
                  >
                    <span className="truncate">{project.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {projectId && currentProject && (
          <>
            <SidebarSeparator />
            <SidebarGroup>
              <SidebarGroupLabel>
                Phases
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {PHASES.map((phase) => {
                    const Icon = phase.icon;
                    const isComplete =
                      currentProject.currentPhase > phase.index;
                    const isCurrent =
                      currentProject.currentPhase === phase.index;
                    return (
                      <SidebarMenuItem key={phase.index}>
                        <SidebarMenuButton
                          isActive={isCurrent}
                          onClick={() =>
                            setLocation(
                              `/project/${projectId}?phase=${phase.index}`
                            )
                          }
                          className={
                            isCurrent
                              ? "text-primary font-medium"
                              : isComplete
                              ? "text-accent-foreground"
                              : ""
                          }
                          data-testid={`sidebar-phase-${phase.index}`}
                        >
                          {isComplete ? (
                            <CheckCircle2 className="h-4 w-4 text-teal-500" />
                          ) : (
                            <Icon className="h-4 w-4" />
                          )}
                          <span>{phase.name}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}
      </SidebarContent>

      <div className="mt-auto border-t border-border px-4 py-3 space-y-2">
        <label
          className="flex items-center justify-between cursor-pointer"
          data-testid="guided-mode-toggle"
        >
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Lightbulb className="h-4 w-4 text-teal-400" />
            <span>Guide Mode</span>
          </div>
          <Switch
            checked={guidedMode}
            onCheckedChange={setGuidedMode}
            data-testid="guided-mode-switch"
          />
        </label>
        <a
          href="#/beta-admin"
          className="flex items-center gap-2 text-xs text-muted-foreground hover:text-amber-400 transition-colors"
          data-testid="beta-admin-link"
        >
          <Shield className="h-3.5 w-3.5" />
          <span>Beta Admin</span>
        </a>
      </div>
    </Sidebar>
  );
}
