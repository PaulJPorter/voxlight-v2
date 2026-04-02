import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  Film,
  Camera,
  Clapperboard,
  Save,
  X,
  Plus,
  Sparkles,
  Palette,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { CinematicProfile } from "@shared/schema";

// ─── Curated Lists ──────────────────────────────────────────────
const CURATED_DIRECTORS = [
  "Terrence Malick", "Stanley Kubrick", "Denis Villeneuve", "Christopher Nolan",
  "David Fincher", "Ridley Scott", "Wes Anderson", "Martin Scorsese",
  "Quentin Tarantino", "Spike Lee", "Steven Spielberg", "Alfonso Cuarón",
  "Park Chan-wook", "Wong Kar-wai", "Andrei Tarkovsky", "Paul Thomas Anderson",
  "Coen Brothers", "Sofia Coppola", "David Lynch", "Kathryn Bigelow",
  "Michael Mann", "Alejandro González Iñárritu", "Guillermo del Toro",
  "Jordan Peele", "Barry Jenkins", "Chloé Zhao", "Sam Mendes",
  "Darren Aronofsky", "Yorgos Lanthimos", "Bong Joon-ho",
];

const CURATED_CINEMATOGRAPHERS = [
  "Roger Deakins", "Emmanuel Lubezki", "Hoyte van Hoytema", "Robert Richardson",
  "Janusz Kamiński", "Bradford Young", "Vittorio Storaro", "Gordon Willis",
  "Greig Fraser", "Rachel Morrison", "Ari Wegner", "Robbie Ryan",
  "Matthew Libatique", "Darius Khondji", "Wally Pfister", "Rodrigo Prieto",
  "Robert Elswit", "Bruno Delbonnel", "Caleb Deschanel", "John Toll",
];

const ASPECT_RATIOS = [
  { value: "16:9", label: "16:9 — Standard Widescreen" },
  { value: "2.35:1", label: "2.35:1 — CinemaScope" },
  { value: "2.39:1", label: "2.39:1 — Anamorphic Widescreen" },
  { value: "1.85:1", label: "1.85:1 — Flat Widescreen" },
  { value: "4:3", label: "4:3 — Academy" },
  { value: "9:16", label: "9:16 — Vertical" },
  { value: "1.33:1", label: "1.33:1 — Classic Academy" },
  { value: "1.66:1", label: "1.66:1 — European Widescreen" },
  { value: "2.76:1", label: "2.76:1 — Ultra Panavision" },
];

const EDIT_PACINGS = [
  { value: "contemplative", label: "Contemplative", desc: "Longer takes, meditative rhythm" },
  { value: "moderate", label: "Moderate", desc: "Balanced pacing, mixed durations" },
  { value: "fast-paced", label: "Fast-Paced", desc: "Quick cuts, dynamic energy" },
];

const SHOT_SIZES = ["wide", "medium", "close-up", "extreme close-up"];
const CAMERA_ANGLES = ["eye-level", "low angle", "high angle", "bird's eye", "dutch angle"];
const CAMERA_MOTIONS = ["static", "dolly", "pan", "tilt", "tracking", "crane", "drone", "steadicam", "handheld"];
const LENS_STYLES = ["wide lens", "normal", "long lens"];

const ART_STYLE_CATEGORIES = [
  {
    category: "Traditional",
    styles: [
      { value: "sketch", label: "Pencil Sketch", desc: "Charcoal/pencil, loose linework, grayscale" },
      { value: "realistic", label: "Realistic", desc: "Photorealistic pencil drawing, detailed shading" },
      { value: "watercolor", label: "Watercolor", desc: "Soft washes, bleed effects, painterly" },
      { value: "ink-wash", label: "Ink Wash", desc: "Sumi-e inspired, fluid brushwork" },
    ],
  },
  {
    category: "Cinematic",
    styles: [
      { value: "noir", label: "Film Noir", desc: "High contrast, deep shadows, dramatic lighting" },
      { value: "70s-gritty", label: "70s Gritty", desc: "Grainy, desaturated, New Hollywood aesthetic" },
      { value: "technicolor", label: "Technicolor", desc: "Vivid saturated colors, golden-age Hollywood" },
      { value: "neon-noir", label: "Neon Noir", desc: "Cyberpunk neon lighting, dark urban" },
    ],
  },
  {
    category: "Animation",
    styles: [
      { value: "anime-modern", label: "Modern Anime", desc: "Clean lines, cel shading, vibrant" },
      { value: "anime-90s", label: "90s Anime", desc: "Akira/Ghost in the Shell era, detailed" },
      { value: "anime-80s", label: "80s Anime", desc: "Retro aesthetic, high detail, earthy tones" },
      { value: "ghibli", label: "Studio Ghibli", desc: "Soft, painterly, pastoral, Miyazaki-esque" },
      { value: "manga", label: "Manga", desc: "Black & white, screentone, panel-ready" },
    ],
  },
  {
    category: "Stylized",
    styles: [
      { value: "comic", label: "Comic Book", desc: "Bold ink lines, halftone dots, high contrast" },
      { value: "graphic-novel", label: "Graphic Novel", desc: "Moody, painted panels, muted palette" },
      { value: "pop-art", label: "Pop Art", desc: "Warhol/Lichtenstein, bold colors, dots" },
      { value: "stop-motion", label: "Stop Motion", desc: "Claymation/puppet texture, tactile" },
      { value: "tim-burton", label: "Tim Burton", desc: "Gothic, spindly, high contrast, whimsical-dark" },
      { value: "wes-anderson", label: "Wes Anderson", desc: "Symmetrical, pastel palette, dollhouse aesthetic" },
      { value: "pixel-art", label: "Pixel Art", desc: "Retro 8/16-bit game aesthetic" },
    ],
  },
];

// Flat list for backward compat
const ART_STYLES = ART_STYLE_CATEGORIES.flatMap(c => c.styles);

interface CinematicProfilePanelProps {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function TagInput({
  items,
  curatedList,
  onAdd,
  onRemove,
  placeholder,
  testId,
}: {
  items: string[];
  curatedList?: string[];
  onAdd: (item: string) => void;
  onRemove: (index: number) => void;
  placeholder: string;
  testId: string;
}) {
  const [input, setInput] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);

  const filtered = curatedList
    ? curatedList.filter(
        (c) =>
          c.toLowerCase().includes(input.toLowerCase()) &&
          !items.includes(c)
      )
    : [];

  const handleAdd = (val: string) => {
    if (val.trim() && !items.includes(val.trim())) {
      onAdd(val.trim());
    }
    setInput("");
    setShowSuggestions(false);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5 min-h-[28px]">
        {items.map((item, i) => (
          <Badge key={i} variant="secondary" className="gap-1 text-xs">
            {item}
            <button onClick={() => onRemove(i)} className="hover:text-destructive ml-0.5">
              <X className="h-3 w-3" />
            </button>
          </Badge>
        ))}
      </div>
      <div className="relative">
        <Input
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setShowSuggestions(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAdd(input);
            }
          }}
          onFocus={() => setShowSuggestions(true)}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
          placeholder={placeholder}
          data-testid={testId}
          className="text-sm"
        />
        {showSuggestions && filtered.length > 0 && input.length > 0 && (
          <div className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-md shadow-lg max-h-48 overflow-y-auto">
            {filtered.slice(0, 8).map((item) => (
              <button
                key={item}
                className="w-full text-left px-3 py-2 text-sm hover:bg-accent/50 transition-colors"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleAdd(item);
                }}
              >
                {item}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function CinematicProfilePanel({
  projectId,
  open,
  onOpenChange,
}: CinematicProfilePanelProps) {
  const { toast } = useToast();

  const { data: profile, isLoading } = useQuery<CinematicProfile | null>({
    queryKey: [`/api/projects/${projectId}/cinematic-profile`],
  });

  const [form, setForm] = useState({
    directors: [] as string[],
    cinematographers: [] as string[],
    referenceFilms: [] as string[],
    aspectRatio: "16:9",
    editPacing: "moderate",
    defaultShotSize: "medium",
    defaultCameraAngle: "eye-level",
    defaultCameraMotion: "static",
    defaultLensStyle: "normal",
    freeTextNotes: "",
    storyboardArtStyle: "sketch",
  });

  useEffect(() => {
    if (profile) {
      setForm({
        directors: profile.directors ? JSON.parse(profile.directors) : [],
        cinematographers: profile.cinematographers ? JSON.parse(profile.cinematographers) : [],
        referenceFilms: profile.referenceFilms ? JSON.parse(profile.referenceFilms) : [],
        aspectRatio: profile.aspectRatio || "16:9",
        editPacing: profile.editPacing || "moderate",
        defaultShotSize: profile.defaultShotSize || "medium",
        defaultCameraAngle: profile.defaultCameraAngle || "eye-level",
        defaultCameraMotion: profile.defaultCameraMotion || "static",
        defaultLensStyle: profile.defaultLensStyle || "normal",
        freeTextNotes: profile.freeTextNotes || "",
        storyboardArtStyle: profile.storyboardArtStyle || "sketch",
      });
    }
  }, [profile]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("PUT", `/api/projects/${projectId}/cinematic-profile`, {
        directors: JSON.stringify(form.directors),
        cinematographers: JSON.stringify(form.cinematographers),
        referenceFilms: JSON.stringify(form.referenceFilms),
        aspectRatio: form.aspectRatio,
        editPacing: form.editPacing,
        defaultShotSize: form.defaultShotSize,
        defaultCameraAngle: form.defaultCameraAngle,
        defaultCameraMotion: form.defaultCameraMotion,
        defaultLensStyle: form.defaultLensStyle,
        freeTextNotes: form.freeTextNotes,
        storyboardArtStyle: form.storyboardArtStyle,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${projectId}/cinematic-profile`],
      });
      toast({ title: "Style profile saved" });
      onOpenChange(false);
    },
    onError: () => {
      toast({ title: "Failed to save", variant: "destructive" });
    },
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[460px] sm:w-[500px] overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Cinematic Style Profile
          </SheetTitle>
          <SheetDescription>
            Define the visual style for your project. These preferences guide AI storyboard generation.
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-6 mt-6">
          {/* Director Influences */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Clapperboard className="h-4 w-4 text-muted-foreground" />
              Director Influences
            </Label>
            <TagInput
              items={form.directors}
              curatedList={CURATED_DIRECTORS}
              onAdd={(d) => setForm({ ...form, directors: [...form.directors, d] })}
              onRemove={(i) => setForm({ ...form, directors: form.directors.filter((_, idx) => idx !== i) })}
              placeholder="Type or select directors..."
              testId="directors-input"
            />
          </div>

          {/* Cinematographer Influences */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Camera className="h-4 w-4 text-muted-foreground" />
              Cinematographer Influences
            </Label>
            <TagInput
              items={form.cinematographers}
              curatedList={CURATED_CINEMATOGRAPHERS}
              onAdd={(c) => setForm({ ...form, cinematographers: [...form.cinematographers, c] })}
              onRemove={(i) => setForm({ ...form, cinematographers: form.cinematographers.filter((_, idx) => idx !== i) })}
              placeholder="Type or select cinematographers..."
              testId="cinematographers-input"
            />
          </div>

          {/* Reference Films */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Film className="h-4 w-4 text-muted-foreground" />
              Reference Films
            </Label>
            <TagInput
              items={form.referenceFilms}
              onAdd={(f) => setForm({ ...form, referenceFilms: [...form.referenceFilms, f] })}
              onRemove={(i) => setForm({ ...form, referenceFilms: form.referenceFilms.filter((_, idx) => idx !== i) })}
              placeholder="Type film titles and press Enter..."
              testId="films-input"
            />
          </div>

          <div className="h-px bg-border" />

          {/* Aspect Ratio */}
          <div className="space-y-2">
            <Label>Aspect Ratio</Label>
            <Select
              value={form.aspectRatio}
              onValueChange={(v) => setForm({ ...form, aspectRatio: v })}
            >
              <SelectTrigger data-testid="aspect-ratio-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ASPECT_RATIOS.map((ar) => (
                  <SelectItem key={ar.value} value={ar.value}>
                    {ar.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Edit Pacing */}
          <div className="space-y-2">
            <Label>Edit Pacing</Label>
            <div className="grid grid-cols-3 gap-2">
              {EDIT_PACINGS.map((p) => (
                <button
                  key={p.value}
                  className={`rounded-lg border px-3 py-2.5 text-center transition-all ${
                    form.editPacing === p.value
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border hover:border-muted-foreground/30"
                  }`}
                  onClick={() => setForm({ ...form, editPacing: p.value })}
                  data-testid={`pacing-${p.value}`}
                >
                  <span className="block text-sm font-medium">{p.label}</span>
                  <span className="block text-[10px] text-muted-foreground mt-0.5">
                    {p.desc}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Storyboard Art Style */}
          <div className="space-y-3">
            <Label className="flex items-center gap-2">
              <Palette className="h-4 w-4 text-muted-foreground" />
              Storyboard Art Style
            </Label>
            <p className="text-[11px] text-muted-foreground">
              Choose the visual style for generated storyboard frames.
            </p>
            {ART_STYLE_CATEGORIES.map((cat) => (
              <div key={cat.category} className="space-y-1.5">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                  {cat.category}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {cat.styles.map((s) => (
                    <button
                      key={s.value}
                      className={`rounded-lg border px-2.5 py-2 text-left transition-all ${
                        form.storyboardArtStyle === s.value
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border hover:border-muted-foreground/30"
                      }`}
                      onClick={() => setForm({ ...form, storyboardArtStyle: s.value })}
                      data-testid={`art-style-${s.value}`}
                    >
                      <span className="block text-xs font-medium">{s.label}</span>
                      <span className="block text-[9px] text-muted-foreground mt-0.5 leading-tight">
                        {s.desc}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="h-px bg-border" />

          {/* Camera Defaults */}
          <div>
            <Label className="text-muted-foreground uppercase tracking-wider text-[10px] mb-3 block">
              Default Camera Preferences
            </Label>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Shot Size</Label>
                <Select
                  value={form.defaultShotSize}
                  onValueChange={(v) => setForm({ ...form, defaultShotSize: v })}
                >
                  <SelectTrigger data-testid="shot-size-select" className="text-sm">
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
                <Select
                  value={form.defaultCameraAngle}
                  onValueChange={(v) => setForm({ ...form, defaultCameraAngle: v })}
                >
                  <SelectTrigger data-testid="camera-angle-default" className="text-sm">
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
                  value={form.defaultCameraMotion}
                  onValueChange={(v) => setForm({ ...form, defaultCameraMotion: v })}
                >
                  <SelectTrigger data-testid="camera-motion-default" className="text-sm">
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
                  value={form.defaultLensStyle}
                  onValueChange={(v) => setForm({ ...form, defaultLensStyle: v })}
                >
                  <SelectTrigger data-testid="lens-style-default" className="text-sm">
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
          </div>

          <div className="h-px bg-border" />

          {/* Free Text Notes */}
          <div className="space-y-2">
            <Label>Additional Style Notes</Label>
            <Textarea
              value={form.freeTextNotes}
              onChange={(e) => setForm({ ...form, freeTextNotes: e.target.value })}
              placeholder="Describe any additional visual style preferences, references, or notes for the AI..."
              rows={4}
              data-testid="style-notes-input"
              className="text-sm"
            />
          </div>

          {/* Save */}
          <Button
            className="w-full"
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
            data-testid="save-profile"
          >
            <Save className="h-4 w-4 mr-2" />
            {saveMutation.isPending ? "Saving..." : "Save Style Profile"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
