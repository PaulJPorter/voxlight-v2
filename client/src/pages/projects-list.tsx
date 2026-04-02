import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Film, Clapperboard } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { SidebarTrigger } from "@/components/ui/sidebar";
import type { Project } from "@shared/schema";

export default function ProjectsList() {
  const [, setLocation] = useLocation();

  const { data: projects, isLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  return (
    <div className="min-h-screen">
      <header className="flex items-center gap-4 border-b border-border px-6 py-4">
        <SidebarTrigger />
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Projects</h1>
          <p className="text-sm text-muted-foreground">
            Your film preproduction workspace
          </p>
        </div>
      </header>

      <main className="p-6">
        <AnimatePresence mode="wait">
          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-48 rounded-xl" />
              ))}
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
            >
              {/* New Project Card */}
              <motion.div
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <Card
                  className="h-48 cursor-pointer border-dashed border-2 border-muted hover:border-primary/50 transition-colors group"
                  onClick={() => setLocation("/new-project")}
                  data-testid="new-project-card"
                >
                  <CardContent className="flex flex-col items-center justify-center h-full gap-3">
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                      <Plus className="h-6 w-6 text-primary" />
                    </div>
                    <span className="text-sm font-medium text-muted-foreground group-hover:text-foreground transition-colors">
                      New Project
                    </span>
                  </CardContent>
                </Card>
              </motion.div>

              {/* Project Cards */}
              {projects?.map((project, index) => (
                <motion.div
                  key={project.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Card
                    className="h-48 cursor-pointer hover:border-primary/30 transition-all group overflow-hidden relative"
                    onClick={() => setLocation(`/project/${project.id}`)}
                    data-testid={`project-card-${project.id}`}
                  >
                    <div className="absolute inset-0 cinema-gradient opacity-60" />
                    <CardContent className="relative h-full flex flex-col justify-between p-5">
                      <div>
                        <div className="flex items-start justify-between mb-2">
                          <Clapperboard className="h-5 w-5 text-primary opacity-70" />
                          <Badge
                            variant="secondary"
                            className="text-xs bg-primary/10 text-primary border-0"
                          >
                            {project.genre}
                          </Badge>
                        </div>
                        <h3 className="text-lg font-semibold mt-2 group-hover:text-primary transition-colors">
                          {project.title}
                        </h3>
                      </div>
                      <div>
                        {project.logline && (
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            {project.logline}
                          </p>
                        )}
                        <div className="flex items-center gap-1 mt-2">
                          {[0, 1, 2, 3, 4, 5].map((i) => (
                            <div
                              key={i}
                              className={`h-1 flex-1 rounded-full ${
                                i <= (project.currentPhase ?? 0)
                                  ? "bg-primary"
                                  : "bg-muted"
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}

              {projects?.length === 0 && (
                <div className="col-span-full flex flex-col items-center justify-center py-20 text-center">
                  <Film className="h-16 w-16 text-muted-foreground/30 mb-4" />
                  <h3 className="text-lg font-medium text-muted-foreground">
                    No projects yet
                  </h3>
                  <p className="text-sm text-muted-foreground/70 mt-1">
                    Create your first project to start preproduction
                  </p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

    </div>
  );
}
