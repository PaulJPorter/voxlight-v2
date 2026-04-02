import { useState, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { Upload, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { apiRequest, queryClient, API_BASE } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface UploadScriptDialogProps {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function UploadScriptDialog({ projectId, open, onOpenChange }: UploadScriptDialogProps) {
  const [fileName, setFileName] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`${API_BASE}/api/projects/${projectId}/upload-script`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error("Upload failed");
      return await res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/scenes`] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/characters`] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/locations`] });
      toast({ 
        title: "Script imported", 
        description: `${data.parsed.scenesCount} scenes, ${data.parsed.charactersCount} characters, ${data.parsed.locationsCount} locations populated` 
      });
      onOpenChange(false);
    },
    onError: () => toast({ title: "Import failed", variant: "destructive" }),
  });

  const handleFile = (file: File) => { setFileName(file.name); setSelectedFile(file); };
  const handleDrop = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(false); const file = e.dataTransfer.files[0]; if (file) handleFile(file); };
  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = () => setIsDragging(false);
  const handleClick = () => fileInputRef.current?.click();
  const handleUpload = () => { if (selectedFile) uploadMutation.mutate(selectedFile); };
  const handleClose = () => { setFileName(""); setSelectedFile(null); onOpenChange(false); };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5 text-primary" />
            Upload Script
          </DialogTitle>
          <DialogDescription>Drag & drop your screenplay (.pdf, .txt, .fountain, .fdx) to auto-populate the project</DialogDescription>
        </DialogHeader>

        <div
          className={`border-2 border-dashed rounded-xl p-12 text-center cursor-pointer min-h-[260px] flex flex-col items-center justify-center transition-all ${
            isDragging ? "border-primary bg-primary/10" : "border-muted hover:border-primary/50"
          }`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={handleClick}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.fountain,.fdx,.pdf"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          />
          <Upload className="h-12 w-12 mx-auto text-muted-foreground" />
          <p className="mt-6 text-lg font-medium">Drop your script here</p>
          <p className="text-sm text-muted-foreground">or click to browse</p>
          {fileName && <div className="mt-6 text-sm bg-muted px-4 py-2 rounded">{fileName}</div>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>Cancel</Button>
          <Button onClick={handleUpload} disabled={!selectedFile || uploadMutation.isPending}>
            {uploadMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Importing...
              </>
            ) : (
              "Import & Create Project"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
