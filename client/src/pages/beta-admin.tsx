import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Download, Shield, MessageCircle, Gift } from "lucide-react";

function downloadCsv(filename: string, headers: string[], rows: string[][]) {
  const csv = [headers.join(","), ...rows.map((r) => r.map((c) => `"${(c ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function BetaAdmin() {
  const { data: agreements = [] } = useQuery<any[]>({ queryKey: ["/api/beta/agreements"] });
  const { data: feedback = [] } = useQuery<any[]>({ queryKey: ["/api/beta/feedback"] });
  const { data: rewards = [] } = useQuery<any[]>({ queryKey: ["/api/beta/rewards"] });
  const { data: stats } = useQuery<any>({ queryKey: ["/api/beta/feedback/stats"] });

  return (
    <div className="p-6 max-w-5xl mx-auto" data-testid="beta-admin">
      <div className="flex items-center gap-3 mb-6">
        <Shield className="h-6 w-6 text-amber-400" />
        <h1 className="text-xl font-bold">Beta Admin</h1>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">NDA Agreements</p>
          <p className="text-2xl font-bold" data-testid="stat-agreements">{agreements.length}</p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Feedback Items</p>
          <p className="text-2xl font-bold" data-testid="stat-feedback">{feedback.length}</p>
          {stats?.averageRating && (
            <p className="text-xs text-amber-400 mt-1">Avg rating: {stats.averageRating}/5</p>
          )}
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Reward Codes</p>
          <p className="text-2xl font-bold" data-testid="stat-rewards">{rewards.length}</p>
        </div>
      </div>

      <Tabs defaultValue="agreements">
        <TabsList className="bg-muted">
          <TabsTrigger value="agreements" className="gap-1.5">
            <Shield className="h-3.5 w-3.5" /> Agreements
          </TabsTrigger>
          <TabsTrigger value="feedback" className="gap-1.5">
            <MessageCircle className="h-3.5 w-3.5" /> Feedback
          </TabsTrigger>
          <TabsTrigger value="rewards" className="gap-1.5">
            <Gift className="h-3.5 w-3.5" /> Rewards
          </TabsTrigger>
        </TabsList>

        {/* Agreements Tab */}
        <TabsContent value="agreements" className="mt-4">
          <div className="flex justify-end mb-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                downloadCsv(
                  "beta-agreements.csv",
                  ["Name", "Email", "Agreed At", "IP", "Version"],
                  agreements.map((a: any) => [a.testerName, a.testerEmail, a.agreedAt, a.ipAddress || "", a.agreementVersion]),
                )
              }
              data-testid="export-agreements"
            >
              <Download className="h-3.5 w-3.5 mr-1.5" /> Export CSV
            </Button>
          </div>
          <div className="rounded-lg border border-border overflow-auto">
            <table className="w-full text-sm" data-testid="agreements-table">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="text-left p-3 font-medium">Name</th>
                  <th className="text-left p-3 font-medium">Email</th>
                  <th className="text-left p-3 font-medium">Agreed At</th>
                  <th className="text-left p-3 font-medium">Version</th>
                </tr>
              </thead>
              <tbody>
                {agreements.map((a: any) => (
                  <tr key={a.id} className="border-b border-border last:border-0">
                    <td className="p-3">{a.testerName}</td>
                    <td className="p-3 text-muted-foreground">{a.testerEmail}</td>
                    <td className="p-3 text-muted-foreground text-xs">{new Date(a.agreedAt).toLocaleString()}</td>
                    <td className="p-3 text-muted-foreground">{a.agreementVersion}</td>
                  </tr>
                ))}
                {agreements.length === 0 && (
                  <tr><td colSpan={4} className="p-6 text-center text-muted-foreground">No agreements yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>

        {/* Feedback Tab */}
        <TabsContent value="feedback" className="mt-4">
          <div className="flex justify-between items-center mb-3">
            {stats && (
              <div className="flex gap-4 text-xs text-muted-foreground">
                {stats.byType && Object.entries(stats.byType).map(([type, count]) => (
                  <span key={type} className="bg-muted px-2 py-1 rounded">{type}: {count as number}</span>
                ))}
              </div>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                downloadCsv(
                  "beta-feedback.csv",
                  ["Email", "Type", "Phase", "Rating", "Comment", "Date"],
                  feedback.map((f: any) => [f.testerEmail, f.feedbackType, f.phase || "", f.rating?.toString() || "", f.comment || "", f.createdAt]),
                )
              }
              data-testid="export-feedback"
            >
              <Download className="h-3.5 w-3.5 mr-1.5" /> Export CSV
            </Button>
          </div>
          <div className="rounded-lg border border-border overflow-auto">
            <table className="w-full text-sm" data-testid="feedback-table">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="text-left p-3 font-medium">Email</th>
                  <th className="text-left p-3 font-medium">Type</th>
                  <th className="text-left p-3 font-medium">Phase</th>
                  <th className="text-left p-3 font-medium">Rating</th>
                  <th className="text-left p-3 font-medium">Comment</th>
                  <th className="text-left p-3 font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {feedback.map((f: any) => (
                  <tr key={f.id} className="border-b border-border last:border-0">
                    <td className="p-3 text-muted-foreground text-xs">{f.testerEmail}</td>
                    <td className="p-3">
                      <span className="inline-block px-2 py-0.5 rounded text-xs bg-muted">{f.feedbackType}</span>
                    </td>
                    <td className="p-3 text-muted-foreground text-xs">{f.phase || "—"}</td>
                    <td className="p-3 text-amber-400">{f.rating ? `${f.rating}/5` : "—"}</td>
                    <td className="p-3 text-xs max-w-[200px] truncate">{f.comment || "—"}</td>
                    <td className="p-3 text-muted-foreground text-xs">{new Date(f.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
                {feedback.length === 0 && (
                  <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">No feedback yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>

        {/* Rewards Tab */}
        <TabsContent value="rewards" className="mt-4">
          <div className="flex justify-end mb-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                downloadCsv(
                  "beta-rewards.csv",
                  ["Email", "Code", "Discount %", "Created", "Redeemed"],
                  rewards.map((r: any) => [r.testerEmail, r.discountCode, r.discountPercent?.toString(), r.createdAt, r.redeemedAt || ""]),
                )
              }
              data-testid="export-rewards"
            >
              <Download className="h-3.5 w-3.5 mr-1.5" /> Export CSV
            </Button>
          </div>
          <div className="rounded-lg border border-border overflow-auto">
            <table className="w-full text-sm" data-testid="rewards-table">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="text-left p-3 font-medium">Email</th>
                  <th className="text-left p-3 font-medium">Code</th>
                  <th className="text-left p-3 font-medium">Discount</th>
                  <th className="text-left p-3 font-medium">Created</th>
                  <th className="text-left p-3 font-medium">Redeemed</th>
                </tr>
              </thead>
              <tbody>
                {rewards.map((r: any) => (
                  <tr key={r.id} className="border-b border-border last:border-0">
                    <td className="p-3 text-muted-foreground text-xs">{r.testerEmail}</td>
                    <td className="p-3 font-mono text-amber-400">{r.discountCode}</td>
                    <td className="p-3">{r.discountPercent}%</td>
                    <td className="p-3 text-muted-foreground text-xs">{new Date(r.createdAt).toLocaleString()}</td>
                    <td className="p-3 text-muted-foreground text-xs">{r.redeemedAt ? new Date(r.redeemedAt).toLocaleString() : "—"}</td>
                  </tr>
                ))}
                {rewards.length === 0 && (
                  <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">No reward codes yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
