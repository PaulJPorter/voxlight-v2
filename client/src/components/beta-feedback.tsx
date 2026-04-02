import { useState } from "react";
import { useBeta } from "./beta-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { apiRequest } from "@/lib/queryClient";
import { MessageCircle, X, Star, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const PHASES = [
  "Inspirations", "Story Workshop", "Characters", "Locations",
  "Script Editor", "Script Breakdown", "Storyboard", "Previsualization",
];

function StarRating({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex gap-1" data-testid="star-rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          className="focus:outline-none"
          data-testid={`star-${n}`}
        >
          <Star
            className={`h-5 w-5 transition-colors ${n <= value ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`}
          />
        </button>
      ))}
    </div>
  );
}

export function BetaFeedbackWidget() {
  const { betaEmail, discountCode } = useBeta();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("rate");
  const [submitting, setSubmitting] = useState(false);

  // Rate Phase
  const [phase, setPhase] = useState(PHASES[0]);
  const [rating, setRating] = useState(0);
  const [rateComment, setRateComment] = useState("");

  // General
  const [generalComment, setGeneralComment] = useState("");

  // Bug
  const [bugComment, setBugComment] = useState("");

  // Feature
  const [featureComment, setFeatureComment] = useState("");

  const submit = async (feedbackType: string, data: Record<string, any>) => {
    if (!betaEmail) return;
    setSubmitting(true);
    try {
      await apiRequest("POST", /api/beta/feedback", {
        testerEmail: betaEmail,
        feedbackType,
        ...data,
      });
      toast({ title: "Feedback sent!", description: "Thank you for your feedback." });
      // Reset
      setRating(0);
      setRateComment("");
      setGeneralComment("");
      setBugComment("");
      setFeatureComment("");
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  if (!betaEmail) return null;

  return (
    <>
      {/* Floating button */}
      <button
        onClick={() => setOpen(!open)}
        className="fixed bottom-5 right-5 z-[9998] w-12 h-12 rounded-full bg-amber-500 hover:bg-amber-600 text-black flex items-center justify-center shadow-lg transition-transform hover:scale-105"
        data-testid="beta-feedback-toggle"
      >
        {open ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
      </button>

      {/* Feedback panel */}
      {open && (
        <div
          className="fixed bottom-20 right-5 z-[9998] w-80 bg-[#1A1917] border border-border rounded-xl shadow-2xl overflow-hidden"
          data-testid="beta-feedback-panel"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-border bg-[#0E0D0B]">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Beta Feedback</h3>
              <button onClick={() => setOpen(false)} className="text-muted-foreground hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            {discountCode && (
              <p className="text-[10px] text-amber-400/70 mt-1 font-mono">
                Code: {discountCode}
              </p>
            )}
          </div>

          <Tabs value={tab} onValueChange={setTab} className="p-3">
            <TabsList className="w-full grid grid-cols-4 h-8 bg-[#0E0D0B]">
              <TabsTrigger value="rate" className="text-[10px] px-1">Rate</TabsTrigger>
              <TabsTrigger value="general" className="text-[10px] px-1">General</TabsTrigger>
              <TabsTrigger value="bug" className="text-[10px] px-1">Bug</TabsTrigger>
              <TabsTrigger value="feature" className="text-[10px] px-1">Feature</TabsTrigger>
            </TabsList>

            <TabsContent value="rate" className="space-y-3 mt-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Phase</label>
                <select
                  value={phase}
                  onChange={(e) => setPhase(e.target.value)}
                  className="w-full rounded-md bg-[#0E0D0B] border border-border text-sm text-white p-2"
                  data-testid="feedback-phase-select"
                >
                  {PHASES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Rating</label>
                <StarRating value={rating} onChange={setRating} />
              </div>
              <Textarea
                placeholder="Comments (optional)"
                value={rateComment}
                onChange={(e) => setRateComment(e.target.value)}
                className="bg-[#0E0D0B] border-border text-sm h-16 resize-none"
                data-testid="feedback-rate-comment"
              />
              <Button
                size="sm"
                className="w-full bg-amber-500 hover:bg-amber-600 text-black"
                disabled={submitting || rating === 0}
                onClick={() => submit("rate_phase", { phase, rating, comment: rateComment })}
                data-testid="feedback-rate-submit"
              >
                {submitting ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}
                Submit Rating
              </Button>
            </TabsContent>

            <TabsContent value="general" className="space-y-3 mt-3">
              <Textarea
                placeholder="Share your thoughts..."
                value={generalComment}
                onChange={(e) => setGeneralComment(e.target.value)}
                className="bg-[#0E0D0B] border-border text-sm h-24 resize-none"
                data-testid="feedback-general-comment"
              />
              <Button
                size="sm"
                className="w-full bg-amber-500 hover:bg-amber-600 text-black"
                disabled={submitting || !generalComment.trim()}
                onClick={() => submit("general", { comment: generalComment })}
                data-testid="feedback-general-submit"
              >
                {submitting ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}
                Send Feedback
              </Button>
            </TabsContent>

            <TabsContent value="bug" className="space-y-3 mt-3">
              <Textarea
                placeholder="Describe the bug..."
                value={bugComment}
                onChange={(e) => setBugComment(e.target.value)}
                className="bg-[#0E0D0B] border-border text-sm h-24 resize-none"
                data-testid="feedback-bug-comment"
              />
              <Button
                size="sm"
                className="w-full bg-amber-500 hover:bg-amber-600 text-black"
                disabled={submitting || !bugComment.trim()}
                onClick={() => submit("bug", { comment: bugComment })}
                data-testid="feedback-bug-submit"
              >
                {submitting ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}
                Report Bug
              </Button>
            </TabsContent>

            <TabsContent value="feature" className="space-y-3 mt-3">
              <Textarea
                placeholder="Describe the feature..."
                value={featureComment}
                onChange={(e) => setFeatureComment(e.target.value)}
                className="bg-[#0E0D0B] border-border text-sm h-24 resize-none"
                data-testid="feedback-feature-comment"
              />
              <Button
                size="sm"
                className="w-full bg-amber-500 hover:bg-amber-600 text-black"
                disabled={submitting || !featureComment.trim()}
                onClick={() => submit("feature_request", { comment: featureComment })}
                data-testid="feedback-feature-submit"
              >
                {submitting ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}
                Request Feature
              </Button>
            </TabsContent>
          </Tabs>
        </div>
      )}
    </>
  );
}
