import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutGrid,
  Plus,
  Wand2,
  Trash2,
  Camera,
  Frame,
  Sparkles,
  RefreshCw,
  ChevronRight,
  Film,
  Loader2,
  ImageIcon,
  Palette,
  Download,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import CinematicProfilePanel from "@/components/cinematic-profile";
import type { StoryboardFrame, Scene, CinematicProfile, Project } from "@shared/schema";
import { Progress } from "@/components/ui/progress";
import { PhaseGuide, GuidedTip } from "@/components/guided-mode-context";

const SHOT_SIZES = ["wide", "medium", "close-up", "extreme close-up"];
const CAMERA_ANGLES = ["eye-level", "low angle", "high angle", "bird's eye", "dutch angle"];
const CAMERA_MOTIONS = ["static", "dolly", "pan", "tilt", "tracking", "crane", "drone", "steadicam", "handheld"];
const LENS_STYLES = ["wide lens", "normal", "long lens"];
const SHOT_TYPES = ["establishing", "master", "insert", "reaction", "over-the-shoulder", "POV", "two-shot"];

function getAspectClass(ar: string): string {
  switch (ar) {
    case "2.35:1": return "aspect-[2.35/1]";
    case "2.39:1": return "aspect-[2.39/1]";
    case "1.85:1": return "aspect-[1.85/1]";
    case "4:3": return "aspect-[4/3]";
    case "9:16": return "aspect-[9/16]";
    case "1.33:1": return "aspect-[1.33/1]";
    case "1.66:1": return "aspect-[1.66/1]";
    case "2.76:1": return "aspect-[2.76/1]";
    default: return "aspect-video"; // 16:9
  }
}

interface StoryboardProps {
  projectId: string;
}

export default function Storyboard({ projectId }: StoryboardProps) {
  const { toast } = useToast();
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingFrame, setEditingFrame] = useState<StoryboardFrame | null>(null);
  const [form, setForm] = useState({
    description: "",
    shotSize: "medium",
    cameraAngle: "eye-level",
    cameraMovement: "static",
    lensStyle: "normal",
    shotType: "master",
    styleNotes: "",
    notes: "",
  });

  const { data: project } = useQuery<Project>({
    queryKey: [`/api/projects/${projectId}`],
  });

  const { data: scenes, isLoading: scenesLoading } = useQuery<Scene[]>({
    queryKey: [`/api/projects/${projectId}/scenes`],
  });

  const { data: allFrames, isLoading: framesLoading } = useQuery<StoryboardFrame[]>({
    queryKey: [`/api/projects/${projectId}/storyboard-frames`],
  });

  const { data: profile } = useQuery<CinematicProfile | null>({
    queryKey: [`/api/projects/${projectId}/cinematic-profile`],
  });

  const aspectRatio = profile?.aspectRatio || "16:9";

  // Count frames per scene
  const frameCountByScene: Record<string, number> = {};
  allFrames?.forEach((f) => {
    if (f.sceneId) {
      frameCountByScene[f.sceneId] = (frameCountByScene[f.sceneId] || 0) + 1;
    }
  });

  const scenesWithFrames = Object.keys(frameCountByScene).length;
  const totalScenes = scenes?.length || 0;

  // Frames for the selected scene
  const selectedFrames = allFrames
    ?.filter((f) => f.sceneId === selectedSceneId)
    .sort((a, b) => a.sortOrder - b.sortOrder) || [];

  const selectedScene = scenes?.find((s) => s.id === selectedSceneId);

  // Generate storyboard for a single scene
  const generateScene = useMutation({
    mutationFn: async (sceneId: string) => {
      const res = await apiRequest(
        "POST",
        `/api/projects/${projectId}/generate-storyboard/${sceneId}`,
        {}
      );
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/storyboard-frames`],
      });
      toast({ title: `Generated ${data.framesGenerated} frames` });
    },
    onError: (err: any) => {
      toast({ title: "Generation failed", description: err.message, variant: "destructive" });
    },
  });

  // Generate storyboard for all scenes
  const generateAll = useMutation({
    mutationFn: async () => {
      const res = await apiRequest(
        "POST",
        `/api/projects/${projectId}/generate-storyboard-all`,
        {}
      );
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/storyboard-frames`],
      });
      toast({ title: `Batch complete`, description: `${data.totalFramesGenerated} frames across ${data.scenesProcessed} scenes` });
    },
    onError: (err: any) => {
      toast({ title: "Batch generation failed", description: err.message, variant: "destructive" });
    },
  });

  // CRUD for individual frames
  const createFrame = useMutation({
    mutationFn: async () => {
      const frameNumber = selectedFrames.length + 1;
      await apiRequest("POST", `/api/projects/${projectId}/storyboard-frames`, {
        ...form,
        frameNumber,
        sortOrder: frameNumber - 1,
        sceneId: selectedSceneId,
        aspectRatio,
        imageUrl: null,
        lensType: null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/storyboard-frames`],
      });
      resetForm();
      setSheetOpen(false);
      toast({ title: "Frame created" });
    },
  });

  const updateFrame = useMutation({
    mutationFn: async () => {
      if (!editingFrame) return;
      await apiRequest("PATCH", `/api/storyboard-frames/${editingFrame.id}`, form);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/storyboard-frames`],
      });
      resetForm();
      setSheetOpen(false);
      toast({ title: "Frame updated" });
    },
  });

  const deleteFrame = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/storyboard-frames/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/storyboard-frames`],
      });
      toast({ title: "Frame deleted" });
    },
  });

  // Generate image for a single frame
  const [generatingImageId, setGeneratingImageId] = useState<string | null>(null);
  const generateImage = useMutation({
    mutationFn: async (frameId: string) => {
      setGeneratingImageId(frameId);
      const res = await apiRequest(
        "POST",
        `/api/storyboard-frames/${frameId}/generate-image`,
        {}
      );
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/storyboard-frames`],
      });
      setGeneratingImageId(null);
      toast({ title: "Image generated" });
    },
    onError: (err: any) => {
      setGeneratingImageId(null);
      toast({ title: "Image generation failed", description: err.message, variant: "destructive" });
    },
  });

  // Generate images for all frames in the current scene — with live status
  const [generatingAllImages, setGeneratingAllImages] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0, currentFrameNum: 0 });
  const generateAllImages = async () => {
    if (!selectedSceneId || selectedFrames.length === 0) return;
    const framesToGen = selectedFrames.filter(f => !f.imageUrl);
    if (framesToGen.length === 0) {
      toast({ title: "All frames already have images", description: "Use the regenerate button on individual frames to re-generate." });
      return;
    }
    setGeneratingAllImages(true);
    setBatchProgress({ current: 0, total: framesToGen.length, currentFrameNum: 0 });
    let successCount = 0;
    for (let i = 0; i < framesToGen.length; i++) {
      const frame = framesToGen[i];
      setBatchProgress({ current: i, total: framesToGen.length, currentFrameNum: frame.frameNumber });
      setGeneratingImageId(frame.id);
      try {
        await apiRequest("POST", `/api/storyboard-frames/${frame.id}/generate-image`, {});
        successCount++;
        // Refresh frames after each success so thumbnails appear as they're generated
        queryClient.invalidateQueries({
          queryKey: [`/api/projects/${projectId}/storyboard-frames`],
        });
      } catch (err: any) {
        console.error(`Failed to generate image for frame ${frame.frameNumber}:`, err);
      }
    }
    setGeneratingImageId(null);
    setGeneratingAllImages(false);
    setBatchProgress({ current: 0, total: 0, currentFrameNum: 0 });
    if (successCount > 0) {
      toast({ title: `Generated ${successCount} image${successCount !== 1 ? "s" : ""}` });
    }
  };

  // Helper: check if image URL is a data URI vs API path
  const isDataUri = (url: string) => url.startsWith('data:');

  // Helper: convert a data URL to a Blob for reliable downloads
  const dataUrlToBlob = (dataUrl: string): Blob => {
    const [header, b64] = dataUrl.split(",");
    const mime = header.match(/:(.*?);/)?.[1] || "image/png";
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  };

  // Fetch an image as a blob (works for both data URIs and API paths)
  const fetchImageBlob = async (imageUrl: string): Promise<Blob> => {
    if (isDataUri(imageUrl)) {
      return dataUrlToBlob(imageUrl);
    }
    const response = await fetch(imageUrl);
    return response.blob();
  };

  // Download a single image with proper naming
  const downloadImage = async (frame: StoryboardFrame, scene: Scene | undefined, projectTitle: string) => {
    if (!frame.imageUrl) return;
    const safeTitle = projectTitle.replace(/[^a-zA-Z0-9]/g, "_");
    const sceneNum = scene?.sceneNumber ?? 0;
    const filename = `${safeTitle}_Scene${sceneNum}_Shot${frame.frameNumber}.png`;
    const blob = await fetchImageBlob(frame.imageUrl);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Download all images for the current scene as a single ZIP file
  const [downloadingAll, setDownloadingAll] = useState(false);
  const downloadAllImages = async (projectTitle: string) => {
    const framesWithImages = selectedFrames.filter(f => f.imageUrl);
    if (framesWithImages.length === 0) {
      toast({ title: "No images to download", description: "Generate images first." });
      return;
    }
    setDownloadingAll(true);
    try {
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      const safeTitle = projectTitle.replace(/[^a-zA-Z0-9]/g, "_");
      const sceneNum = selectedScene?.sceneNumber ?? 0;

      for (const frame of framesWithImages) {
        const filename = `${safeTitle}_Scene${sceneNum}_Shot${frame.frameNumber}.png`;
        if (isDataUri(frame.imageUrl!)) {
          // Legacy: extract raw base64 from data URL
          const b64 = frame.imageUrl!.split(",")[1];
          zip.file(filename, b64, { base64: true });
        } else {
          // New: fetch from API path
          const blob = await fetch(frame.imageUrl!).then(r => r.blob());
          zip.file(filename, blob);
        }
      }

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${safeTitle}_Scene${sceneNum}_Storyboard.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast({ title: `Downloaded ${framesWithImages.length} image${framesWithImages.length !== 1 ? "s" : ""} as ZIP` });
    } catch (err) {
      console.error("Download all failed:", err);
      toast({ title: "Download failed", description: "Could not create ZIP file.", variant: "destructive" });
    }
    setDownloadingAll(false);
  };

  const resetForm = () => {
    setForm({
      description: "",
      shotSize: "medium",
      cameraAngle: "eye-level",
      cameraMovement: "static",
      lensStyle: "normal",
      shotType: "master",
      styleNotes: "",
      notes: "",
    });
    setEditingFrame(null);
  };

  const openNew = () => {
    resetForm();
    setSheetOpen(true);
  };

  const openEdit = (frame: StoryboardFrame) => {
    setEditingFrame(frame);
    setForm({
      description: frame.description ?? "",
      shotSize: frame.shotSize ?? "medium",
      cameraAngle: frame.cameraAngle ?? "eye-level",
      cameraMovement: frame.cameraMovement ?? "static",
      lensStyle: frame.lensStyle ?? "normal",
      shotType: frame.shotType ?? "master",
      styleNotes: frame.styleNotes ?? "",
      notes: frame.notes ?? "",
    });
    setSheetOpen(true);
  };

  const handleSave = () => {
    if (editingFrame) {
      updateFrame.mutate();
    } else {
      createFrame.mutate();
    }
  };

  const isGenerating = generateScene.isPending || generateAll.isPending || generatingAllImages;

  return (
    <div className="flex h-[calc(100vh-8rem)]">
      {/* Left Panel: Scene List */}
      <div className="w-[340px] border-r border-border flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-border space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <LayoutGrid className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-bold">Storyboard</h2>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setProfileOpen(true)}
              data-testid="open-style-profile"
            >
              <Sparkles className="h-3.5 w-3.5 mr-1.5" />
              Style
            </Button>
          </div>

          {/* Summary */}
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {scenesWithFrames} / {totalScenes} scenes storyboarded
            </span>
            {profile && (
              <Badge variant="outline" className="text-[10px]">
                {aspectRatio}
              </Badge>
            )}
          </div>

          {/* Generate All */}
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => generateAll.mutate()}
            disabled={isGenerating || totalScenes === 0}
            data-testid="generate-all"
          >
            {generateAll.isPending ? (
              <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
            ) : (
              <Wand2 className="h-3.5 w-3.5 mr-1.5" />
            )}
            {generateAll.isPending ? "Generating..." : "Generate All Scenes"}
          </Button>
        </div>

        {/* Guided Mode: Storyboard Phase Guide */}
        <div className="px-4 pt-3" data-testid="storyboard-phase-guide-wrapper">
          <PhaseGuide phase="storyboard" title="Storyboard">
            <p>
              Plan your film visually by mapping out each scene as a series of storyboard frames. Before production begins, use this phase to:
            </p>
            <ul className="mt-1.5 space-y-1 list-disc list-inside">
              <li>Sketch key frames that represent the visual beats of each scene.</li>
              <li>Define camera angles (eye-level, low, high, bird's eye) to shape perspective and emotion.</li>
              <li>Choose shot types (establishing, master, insert, POV) to control what the audience sees and when.</li>
              <li>Select camera motion (static, dolly, pan, crane) to give movement and energy to your shots.</li>
              <li>Set transitions between frames to guide the edit rhythm and pacing of your film.</li>
            </ul>
            <p className="mt-1.5">
              A well-prepared storyboard communicates your visual vision to your crew and reduces costly on-set decisions.
            </p>
          </PhaseGuide>
        </div>

        {/* Scene List */}
        <ScrollArea className="flex-1">
          {scenesLoading ? (
            <div className="p-3 space-y-2">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-16 rounded-lg" />
              ))}
            </div>
          ) : scenes?.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">
              No scenes found. Import a script first.
            </div>
          ) : (
            <div className="p-2 space-y-1">
              {scenes?.map((scene) => {
                const count = frameCountByScene[scene.id] || 0;
                const isSelected = scene.id === selectedSceneId;
                const isSceneGenerating =
                  generateScene.isPending &&
                  generateScene.variables === scene.id;

                return (
                  <button
                    key={scene.id}
                    className={`w-full text-left rounded-lg px-3 py-2.5 transition-all group ${
                      isSelected
                        ? "bg-primary/10 border border-primary/30"
                        : "hover:bg-muted/50 border border-transparent"
                    }`}
                    onClick={() => setSelectedSceneId(scene.id)}
                    data-testid={`scene-item-${scene.sceneNumber}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        <span
                          className={`inline-flex items-center justify-center h-5 min-w-[20px] px-1 rounded text-[10px] font-bold mt-0.5 ${
                            count > 0
                              ? "bg-primary/20 text-primary"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {scene.sceneNumber}
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`text-xs font-mono leading-tight truncate ${
                              count > 0
                                ? "text-foreground"
                                : "text-muted-foreground"
                            }`}
                          >
                            {scene.heading
                              .replace(/^(INT\.|EXT\.|INT\.\/EXT\.)\s*/i, "")
                              .split(" - ")[0]}
                          </p>
                          <div className="flex items-center gap-1.5 mt-1">
                            <Badge
                              variant="outline"
                              className="text-[9px] px-1 py-0"
                            >
                              {scene.heading.startsWith("INT") ? "INT" : "EXT"}
                            </Badge>
                            {count > 0 && (
                              <span className="text-[10px] text-primary">
                                {count} frame{count !== 1 ? "s" : ""}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0 mt-0.5">
                        {count === 0 && !isSceneGenerating && (
                          <button
                            className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-primary/10"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedSceneId(scene.id);
                              generateScene.mutate(scene.id);
                            }}
                            title="Generate storyboard"
                          >
                            <Wand2 className="h-3.5 w-3.5 text-primary" />
                          </button>
                        )}
                        {isSceneGenerating && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                        )}
                        <ChevronRight
                          className={`h-3.5 w-3.5 transition-transform ${
                            isSelected
                              ? "text-primary rotate-0"
                              : "text-muted-foreground/30"
                          }`}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </ScrollArea>
      </div>

      {/* Right Panel: Frame Grid */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {!selectedSceneId ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
            <Film className="h-16 w-16 text-muted-foreground/20 mb-4" />
            <h3 className="text-lg font-medium text-muted-foreground">
              Select a scene
            </h3>
            <p className="text-sm text-muted-foreground/70 mt-1 max-w-sm">
              Choose a scene from the left to view or generate its storyboard
              frames. Set up your cinematic style profile first for best results.
            </p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => setProfileOpen(true)}
            >
              <Sparkles className="h-4 w-4 mr-2" />
              Set Up Style Profile
            </Button>
          </div>
        ) : (
          <>
            {/* Scene Header */}
            <div className="p-4 border-b border-border space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold font-mono">
                    Scene {selectedScene?.sceneNumber}: {selectedScene?.heading}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {selectedFrames.length} frame{selectedFrames.length !== 1 ? "s" : ""}
                    {aspectRatio !== "16:9" && ` · ${aspectRatio}`}
                    {" · "}{selectedFrames.filter(f => f.imageUrl).length} images
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {/* Export PDF */}
                  {selectedFrames.some(f => f.imageUrl) && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const link = document.createElement('a');
                        link.href = `/api/projects/${projectId}/export-storyboard-pdf`;
                        link.download = `${(project?.title || 'Untitled').replace(/[^a-zA-Z0-9]/g, '_')}_Storyboard.pdf`;
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                        toast({ title: 'Exporting storyboard as PDF...' });
                      }}
                      data-testid="export-storyboard-pdf"
                    >
                      <FileText className="h-3.5 w-3.5 mr-1.5" />
                      Export PDF
                    </Button>
                  )}
                  {/* Download All */}
                  {selectedFrames.some(f => f.imageUrl) && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => downloadAllImages(project?.title || "Untitled")}
                      disabled={downloadingAll}
                      data-testid="download-all-images"
                    >
                      {downloadingAll ? (
                        <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5 mr-1.5" />
                      )}
                      Download All
                    </Button>
                  )}
                  {/* Generate Images */}
                  {selectedFrames.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={generateAllImages}
                      disabled={isGenerating || generatingAllImages}
                      data-testid="generate-all-images"
                    >
                      {generatingAllImages ? (
                        <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                      ) : (
                        <ImageIcon className="h-3.5 w-3.5 mr-1.5" />
                      )}
                      {generatingAllImages ? "Generating..." : "Generate Images"}
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (selectedSceneId) generateScene.mutate(selectedSceneId);
                    }}
                    disabled={isGenerating}
                    data-testid="generate-scene"
                  >
                    {generateScene.isPending &&
                    generateScene.variables === selectedSceneId ? (
                      <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                    )}
                    {selectedFrames.length > 0 ? "Regenerate" : "Generate"}
                  </Button>
                  <Button size="sm" onClick={openNew} data-testid="add-frame">
                    <Plus className="h-3.5 w-3.5 mr-1.5" />
                    Add Frame
                  </Button>
                </div>
              </div>

              {/* Batch Generation Progress */}
              {generatingAllImages && batchProgress.total > 0 && (
                <div className="space-y-1.5" data-testid="batch-progress">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground flex items-center gap-1.5">
                      <Loader2 className="h-3 w-3 animate-spin text-primary" />
                      Generating Shot {batchProgress.currentFrameNum}...
                    </span>
                    <span className="text-muted-foreground font-mono">
                      {batchProgress.current + 1} / {batchProgress.total}
                    </span>
                  </div>
                  <Progress
                    value={((batchProgress.current + 1) / batchProgress.total) * 100}
                    className="h-1.5"
                  />
                </div>
              )}
            </div>

            {/* Frame Grid */}
            <ScrollArea className="flex-1">
              <div className="p-4">
                {framesLoading ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className={`${getAspectClass(aspectRatio)} rounded-xl`} />
                    ))}
                  </div>
                ) : selectedFrames.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <Frame className="h-12 w-12 text-muted-foreground/20 mb-3" />
                    <h3 className="text-sm font-medium text-muted-foreground">
                      No frames yet
                    </h3>
                    <p className="text-xs text-muted-foreground/70 mt-1 max-w-xs">
                      Generate storyboard frames based on your cinematic style profile, or add frames manually.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-4"
                      onClick={() => {
                        if (selectedSceneId) generateScene.mutate(selectedSceneId);
                      }}
                      disabled={isGenerating}
                    >
                      <Wand2 className="h-3.5 w-3.5 mr-1.5" />
                      Generate Storyboard
                    </Button>
                  </div>
                ) : (
                  <motion.div
                    className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                  >
                    <AnimatePresence>
                      {selectedFrames.map((frame, index) => (
                        <motion.div
                          key={frame.id}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.9 }}
                          transition={{ delay: index * 0.03 }}
                        >
                          <Card
                            className="cursor-pointer hover:border-primary/30 transition-all group overflow-hidden"
                            onClick={() => openEdit(frame)}
                            data-testid={`frame-card-${frame.id}`}
                          >
                            <CardContent className="p-0">
                              <div
                                className={`${getAspectClass(
                                  frame.aspectRatio || aspectRatio
                                )} bg-gradient-to-br from-muted/30 to-background border-b border-border/50 relative overflow-hidden`}
                              >
                                {frame.imageUrl ? (
                                  <img
                                    src={frame.imageUrl}
                                    alt={`Frame ${frame.frameNumber}`}
                                    className="absolute inset-0 w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5">
                                    <Camera className="h-6 w-6 text-muted-foreground/15" />
                                    <span className="text-[10px] text-muted-foreground/30 font-mono">
                                      {frame.shotSize || "medium"} &middot;{" "}
                                      {frame.cameraMovement || "static"}
                                    </span>
                                  </div>
                                )}
                                <div className="absolute top-2 left-2 z-10">
                                  <Badge
                                    variant="secondary"
                                    className="text-[10px] bg-black/60 text-white border-0"
                                  >
                                    #{frame.frameNumber}
                                  </Badge>
                                </div>
                                {/* Frame action buttons */}
                                <div className="absolute bottom-2 right-2 z-10 flex gap-1">
                                  {/* Download button */}
                                  {frame.imageUrl && (
                                    <button
                                      className="bg-black/50 text-white opacity-0 group-hover:opacity-100 hover:bg-primary/80 p-1.5 rounded-md transition-all"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        downloadImage(frame, selectedScene, project?.title || "Untitled");
                                      }}
                                      title="Download image"
                                      data-testid={`download-image-${frame.id}`}
                                    >
                                      <Download className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                  {/* Generate / Regenerate image button */}
                                  <button
                                    className={`p-1.5 rounded-md transition-all ${
                                      generatingImageId === frame.id
                                        ? "bg-primary/80 text-primary-foreground"
                                        : "bg-black/50 text-white opacity-0 group-hover:opacity-100 hover:bg-primary/80"
                                    }`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      generateImage.mutate(frame.id);
                                    }}
                                    disabled={generatingImageId === frame.id}
                                    title={frame.imageUrl ? "Regenerate image" : "Generate image"}
                                    data-testid={`gen-image-${frame.id}`}
                                  >
                                    {generatingImageId === frame.id ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <ImageIcon className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                </div>
                              </div>
                              <div className="p-3 space-y-2">
                                {frame.description && (
                                  <p className="text-xs text-foreground/80 line-clamp-2">
                                    {frame.description}
                                  </p>
                                )}
                                <div className="flex flex-wrap gap-1">
                                  {frame.shotSize && (
                                    <Badge variant="outline" className="text-[9px] capitalize">
                                      {frame.shotSize}
                                    </Badge>
                                  )}
                                  {frame.cameraAngle && frame.cameraAngle !== "eye-level" && (
                                    <Badge variant="outline" className="text-[9px] capitalize">
                                      {frame.cameraAngle}
                                    </Badge>
                                  )}
                                  {frame.cameraMovement && frame.cameraMovement !== "static" && (
                                    <Badge variant="outline" className="text-[9px] capitalize">
                                      {frame.cameraMovement}
                                    </Badge>
                                  )}
                                  {frame.lensStyle && frame.lensStyle !== "normal" && (
                                    <Badge variant="outline" className="text-[9px] capitalize">
                                      {frame.lensStyle}
                                    </Badge>
                                  )}
                                  {frame.shotType && (
                                    <Badge variant="outline" className="text-[9px] capitalize text-primary/70 border-primary/20">
                                      {frame.shotType}
                                    </Badge>
                                  )}
                                </div>
                                {frame.styleNotes && (
                                  <p className="text-[10px] text-muted-foreground italic line-clamp-1">
                                    {frame.styleNotes}
                                  </p>
                                )}
                              </div>
                            </CardContent>
                          </Card>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </motion.div>
                )}
              </div>
            </ScrollArea>
          </>
        )}
      </div>

      {/* Cinematic Profile Panel */}
      <CinematicProfilePanel
        projectId={projectId}
        open={profileOpen}
        onOpenChange={setProfileOpen}
      />

      {/* Frame Edit Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="overflow-y-auto" data-testid="frame-sheet">
          <SheetHeader>
            <SheetTitle>
              {editingFrame
                ? `Edit Frame #${editingFrame.frameNumber}`
                : "New Frame"}
            </SheetTitle>
            <SheetDescription>
              {editingFrame
                ? "Update this storyboard frame"
                : "Add a new storyboard frame"}
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-4 mt-6">
            <div className="space-y-2">
              <Label>Description</Label>
              <GuidedTip title="Writing a strong shot description" data-testid="guided-tip-description">
                Describe the action, subject, and mood of this frame. Be specific: instead of "they talk," write "Sarah leans in, whispering urgently as Marcus looks away." Include lighting cues, key props, or character positions that matter to the composition.
              </GuidedTip>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe what happens in this frame..."
                rows={3}
                data-testid="frame-description-input"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Shot Size</Label>
                <Select
                  value={form.shotSize}
                  onValueChange={(v) => setForm({ ...form, shotSize: v })}
                >
                  <SelectTrigger data-testid="shot-size-edit">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SHOT_SIZES.map((s) => (
                      <SelectItem key={s} value={s}>
                        <span className="capitalize">{s}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Camera Angle</Label>
                <GuidedTip title="Choosing a camera angle" data-testid="guided-tip-camera-angle">
                  Camera angle controls the audience's psychological relationship to the subject. Eye-level feels neutral and objective. Low angle makes subjects look powerful or threatening. High angle conveys vulnerability. Bird's eye gives an omniscient, detached overview. Dutch angle creates unease and disorientation.
                </GuidedTip>
                <Select
                  value={form.cameraAngle}
                  onValueChange={(v) => setForm({ ...form, cameraAngle: v })}
                >
                  <SelectTrigger data-testid="camera-angle-edit">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CAMERA_ANGLES.map((a) => (
                      <SelectItem key={a} value={a}>
                        <span className="capitalize">{a}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Camera Motion</Label>
                <Select
                  value={form.cameraMovement}
                  onValueChange={(v) => setForm({ ...form, cameraMovement: v })}
                >
                  <SelectTrigger data-testid="camera-motion-edit">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CAMERA_MOTIONS.map((m) => (
                      <SelectItem key={m} value={m}>
                        <span className="capitalize">{m}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Lens Style</Label>
                <Select
                  value={form.lensStyle}
                  onValueChange={(v) => setForm({ ...form, lensStyle: v })}
                >
                  <SelectTrigger data-testid="lens-style-edit">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LENS_STYLES.map((l) => (
                      <SelectItem key={l} value={l}>
                        <span className="capitalize">{l}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Shot Type</Label>
              <GuidedTip title="Picking the right shot type" data-testid="guided-tip-shot-type">
                Shot type defines the narrative role of the frame. Use an <strong>establishing</strong> shot to orient the audience in a new location. A <strong>master</strong> shot covers the full scene and anchors coverage. An <strong>insert</strong> highlights a specific detail. A <strong>POV</strong> shot puts the viewer inside a character's perspective. <strong>Over-the-shoulder</strong> and <strong>two-shot</strong> are ideal for dialogue scenes.
              </GuidedTip>
              <Select
                value={form.shotType}
                onValueChange={(v) => setForm({ ...form, shotType: v })}
              >
                <SelectTrigger data-testid="shot-type-edit">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SHOT_TYPES.map((s) => (
                    <SelectItem key={s} value={s}>
                      <span className="capitalize">{s}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {form.styleNotes && (
              <div className="space-y-2">
                <Label>AI Style Notes</Label>
                <Textarea
                  value={form.styleNotes}
                  onChange={(e) => setForm({ ...form, styleNotes: e.target.value })}
                  rows={2}
                  className="text-xs italic text-muted-foreground"
                  data-testid="style-notes-edit"
                />
              </div>
            )}

            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Additional notes for this frame..."
                rows={2}
                data-testid="frame-notes-input"
              />
            </div>

            <div className="flex gap-2 pt-4">
              {editingFrame && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    deleteFrame.mutate(editingFrame.id);
                    setSheetOpen(false);
                    resetForm();
                  }}
                  data-testid="delete-frame"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
              )}
              {editingFrame && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => generateImage.mutate(editingFrame.id)}
                  disabled={generatingImageId === editingFrame.id}
                  data-testid="gen-image-sheet"
                >
                  {generatingImageId === editingFrame.id ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <ImageIcon className="h-4 w-4 mr-2" />
                  )}
                  {editingFrame.imageUrl ? "Regen Image" : "Gen Image"}
                </Button>
              )}
              <Button
                className="flex-1"
                onClick={handleSave}
                disabled={createFrame.isPending || updateFrame.isPending}
                data-testid="save-frame"
              >
                {createFrame.isPending || updateFrame.isPending
                  ? "Saving..."
                  : editingFrame
                  ? "Update Frame"
                  : "Create Frame"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
