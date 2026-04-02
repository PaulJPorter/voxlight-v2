import { Switch, Route, Router } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { GuidedModeProvider } from "@/components/guided-mode-context";
import { BetaProvider } from "@/components/beta-context";
import { NdaGate } from "@/components/nda-gate";
import { BetaFeedbackWidget } from "@/components/beta-feedback";
import { AppSidebar } from "@/components/app-sidebar";
import ProjectsList from "@/pages/projects-list";
import ProjectWorkspace from "@/pages/project-workspace";
import NewProject from "@/pages/new-project";
import BetaAdmin from "@/pages/beta-admin";
import NotFound from "@/pages/not-found";

function AppRouter() {
  return (
    <Switch>
      <Route path="/" component={ProjectsList} />
      <Route path="/new-project" component={NewProject} />
      <Route path="/project/:id" component={ProjectWorkspace} />
      <Route path="/beta-admin" component={BetaAdmin} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <BetaProvider>
        <NdaGate>
        <GuidedModeProvider>
        <Router hook={useHashLocation}>
          <SidebarProvider
            style={{ "--sidebar-width": "16rem" } as React.CSSProperties}
          >
            <AppSidebar />
            <SidebarInset>
              <AppRouter />
            </SidebarInset>
          </SidebarProvider>
        </Router>
        <BetaFeedbackWidget />
        </GuidedModeProvider>
        </NdaGate>
        </BetaProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
