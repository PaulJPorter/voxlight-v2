import { useState } from "react";
import { useBeta } from "./beta-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Shield, Loader2 } from "lucide-react";

const NDA_TEXT = `VOXLIGHT BETA TESTER NON-DISCLOSURE AGREEMENT

Effective Date: Upon acceptance

This Non-Disclosure Agreement ("Agreement") is entered into by and between Emma Jean LLC, doing business as Voxlight ("Company"), and the undersigned beta tester ("Tester").

By signing below, Tester acknowledges they have read, understood, and agree to the terms.`;

export function NdaGate({ children }: { children: React.ReactNode }) {
  const { agreed, loading, signNda, checkAgreement } = useBeta();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mode, setMode] = useState<"sign" | "check">("sign");
  const [error, setError] = useState("");
  const [showWelcome, setShowWelcome] = useState(false);

  if (agreed && !showWelcome) return <>{children}</>;

  if (agreed && showWelcome) {
    return (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#0E0D0B]">
        <div className="max-w-md text-center space-y-6 px-6">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-amber-500/10 mb-2">
            <Shield className="h-8 w-8 text-amber-400" />
          </div>
          <h1 className="text-2xl font-bold text-white">Welcome to Voxlight Beta!</h1>
          <Button onClick={() => setShowWelcome(false)} className="bg-amber-500 hover:bg-amber-600 text-black font-medium">
            Enter Voxlight
          </Button>
        </div>
      </div>
    );
  }

  const handleSign = async () => {
    setError("");
    if (!name.trim() || !email.trim()) {
      setError("Please enter name and email.");
      return;
    }
    try {
      await signNda(name.trim(), email.trim().toLowerCase(), "");
      setShowWelcome(true);
    } catch (e: any) {
      setError(e.message || "Failed to submit agreement.");
    }
  };

  const handleLogin = async () => {
    setError("");
    if (!email.trim()) {
      setError("Please enter your email.");
      return;
    }
    try {
      const found = await checkAgreement(email.trim().toLowerCase());
      if (found) {
        setShowWelcome(true);
      } else {
        setError("No agreement found for this email. Please sign the NDA first.");
        setMode("sign");
      }
    } catch (e: any) {
      setError("Login failed.");
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#0E0D0B]">
      <div className="w-full max-w-2xl mx-auto px-6">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-amber-500/10 mb-3">
            <Shield className="h-7 w-7 text-amber-400" />
          </div>
          <h1 className="text-2xl font-bold text-white">Voxlight Beta Access</h1>
        </div>

        <div className="flex gap-2 justify-center mb-4">
          <Button variant={mode === "sign" ? "default" : "outline"} size="sm" onClick={() => { setMode("sign"); setError(""); }}>
            Sign NDA
          </Button>
          <Button variant={mode === "check" ? "default" : "outline"} size="sm" onClick={() => { setMode("check"); setError(""); }}>
            Already Signed
          </Button>
        </div>

        {mode === "sign" && (
          <>
            <ScrollArea className="h-64 rounded-lg border border-border bg-[#1A1917] p-4 mb-4">
              <pre className="whitespace-pre-wrap text-xs text-muted-foreground font-mono leading-relaxed">{NDA_TEXT}</pre>
            </ScrollArea>
            <div className="space-y-3">
              <Input placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} className="bg-[#1A1917] border-border" />
              <Input placeholder="Email Address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="bg-[#1A1917] border-border" />
              {error && <p className="text-sm text-red-400">{error}</p>}
              <Button onClick={handleSign} disabled={loading} className="w-full bg-amber-500 hover:bg-amber-600 text-black font-medium">
                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                I Agree & Sign
              </Button>
            </div>
          </>
        )}

        {mode === "check" && (
          <div className="space-y-3">
            <Input placeholder="Email Address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="bg-[#1A1917] border-border" />
            {error && <p className="text-sm text-red-400">{error}</p>}
            <Button onClick={handleLogin} disabled={loading} className="w-full bg-amber-500 hover:bg-amber-600 text-black font-medium">
              {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Verify My Agreement
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
