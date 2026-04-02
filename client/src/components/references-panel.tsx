import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  BookMarked,
  Upload,
  Search,
  FileText,
  Trash2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Loader2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { apiRequest, queryClient, API_BASE } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { ReferenceScript } from "@shared/schema";

interface ReferencesPanelProps {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface SearchResult {
  title: string;
  snippet: string;
  url: string;
}

export default function ReferencesPanel({
  projectId,
  open,
  onOpenChange,
}: ReferencesPanelProps) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const { data: references } = useQuery<ReferenceScript[]>({
    queryKey: [`/api/projects/${projectId}/reference-scripts`],
    enabled: open,
  });

  const uploadRef = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(
        `${API_BASE}/api/projects/${projectId}/reference-scripts`,
        { method: "POST", body: formData }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Upload failed" }));
        throw new Error(err.error || "Upload failed");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/reference-scripts`],
      });
      toast({ title: "Reference uploaded" });
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
    onError: (err: Error) => {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    },
  });

  const deleteRef = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/reference-scripts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/reference-scripts`],
      });
      setExpandedId(null);
      toast({ title: "Reference deleted" });
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadRef.mutate(file);
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/search-screenplay?q=${encodeURIComponent(searchQuery)}`
      );
      if (!res.ok) throw new Error("Search failed");
      const data = await res.json();
      setSearchResults(data.results || []);
    } catch {
      toast({ title: "Search failed", variant: "destructive" });
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        className="w-[480px] sm:max-w-[480px] p-0 flex flex-col"
        data-testid="references-panel"
      >
        <SheetHeader className="px-6 pt-6 pb-4 border-b border-border">
          <SheetTitle className="flex items-center gap-2">
            <BookMarked className="h-5 w-5 text-primary" />
            References
          </SheetTitle>
        </SheetHeader>

        <Tabs defaultValue="my-refs" className="flex-1 flex flex-col min-h-0">
          <TabsList className="grid w-full grid-cols-2 mx-6 mt-3" style={{ width: "calc(100% - 3rem)" }}>
            <TabsTrigger value="my-refs" className="text-xs gap-1.5" data-testid="tab-my-refs">
              <FileText className="h-3.5 w-3.5" />
              My References
            </TabsTrigger>
            <TabsTrigger value="search" className="text-xs gap-1.5" data-testid="tab-search">
              <Search className="h-3.5 w-3.5" />
              Search
            </TabsTrigger>
          </TabsList>

          <TabsContent value="my-refs" className="flex-1 flex flex-col min-h-0 mt-0 px-6 pt-3">
            {/* Upload zone */}
            <div
              className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-4 text-center cursor-pointer hover:border-primary/40 transition-colors mb-3"
              onClick={() => fileInputRef.current?.click()}
              data-testid="ref-upload-zone"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.fountain,.fdx,.pdf"
                className="hidden"
                onChange={handleFileChange}
                data-testid="ref-file-input"
              />
              {uploadRef.isPending ? (
                <div className="flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span className="text-sm text-muted-foreground">Uploading...</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1.5">
                  <Upload className="h-5 w-5 text-muted-foreground/50" />
                  <p className="text-xs text-muted-foreground">
                    Upload reference screenplay (PDF/TXT)
                  </p>
                </div>
              )}
            </div>

            {/* Reference list */}
            <ScrollArea className="flex-1">
              <div className="space-y-2 pb-4">
                {(!references || references.length === 0) && (
                  <p className="text-xs text-muted-foreground text-center py-8">
                    No reference scripts yet. Upload one above.
                  </p>
                )}
                {references?.map((ref) => (
                  <div
                    key={ref.id}
                    className="rounded-lg border border-border bg-muted/20"
                    data-testid={`ref-item-${ref.id}`}
                  >
                    <div className="flex items-center gap-2 p-3">
                      <button
                        className="flex items-center gap-2 flex-1 text-left"
                        onClick={() =>
                          setExpandedId(expandedId === ref.id ? null : ref.id)
                        }
                        data-testid={`ref-expand-${ref.id}`}
                      >
                        {expandedId === ref.id ? (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        )}
                        <FileText className="h-3.5 w-3.5 shrink-0 text-primary" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{ref.title}</p>
                          <p className="text-[10px] text-muted-foreground">{ref.filename}</p>
                        </div>
                      </button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0"
                        onClick={() => deleteRef.mutate(ref.id)}
                        data-testid={`ref-delete-${ref.id}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    {expandedId === ref.id && (
                      <div className="border-t border-border p-3">
                        <ScrollArea className="max-h-[300px]">
                          <pre className="text-xs font-mono whitespace-pre-wrap text-muted-foreground leading-relaxed">
                            {ref.content}
                          </pre>
                        </ScrollArea>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="search" className="flex-1 flex flex-col min-h-0 mt-0 px-6 pt-3">
            <div className="flex gap-2 mb-3">
              <Input
                placeholder="Search for screenplay breakdowns..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                className="flex-1"
                data-testid="ref-search-input"
              />
              <Button
                size="sm"
                onClick={handleSearch}
                disabled={isSearching || !searchQuery.trim()}
                data-testid="ref-search-button"
              >
                {isSearching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
              </Button>
            </div>

            <ScrollArea className="flex-1">
              <div className="space-y-3 pb-4">
                {searchResults.length === 0 && !isSearching && (
                  <p className="text-xs text-muted-foreground text-center py-8">
                    Search for film breakdowns, beat sheets, and screenplay analyses.
                  </p>
                )}
                {isSearching && (
                  <div className="flex items-center justify-center py-8 gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    <span className="text-sm text-muted-foreground">Searching...</span>
                  </div>
                )}
                {searchResults.map((result, i) => (
                  <a
                    key={i}
                    href={result.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-lg border border-border p-3 hover:border-primary/30 transition-colors group"
                    data-testid={`search-result-${i}`}
                  >
                    <div className="flex items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium group-hover:text-primary transition-colors line-clamp-2">
                          {result.title}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                          {result.snippet}
                        </p>
                      </div>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground mt-0.5" />
                    </div>
                  </a>
                ))}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
