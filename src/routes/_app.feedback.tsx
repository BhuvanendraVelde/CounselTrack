import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Star, Search, Check, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/_app/feedback")({
  head: () => ({ meta: [
    { title: "Feedback – CounselTrack Admin" },
    { name: "description", content: "Review feedback students give after counseling sessions." },
    { property: "og:title", content: "Feedback Management" },
    { property: "og:description", content: "Student feedback for counseling sessions." },
  ] }),
  component: FeedbackPage,
});

function FeedbackPage() {
  const store = useStore();
  const [q, setQ] = useState("");
  const [rating, setRating] = useState("all");
  const [status, setStatus] = useState("all");

  const filtered = useMemo(() => store.feedbacks.filter((f) =>
    (rating === "all" || f.rating === Number(rating)) &&
    (status === "all" || f.status === status) &&
    (f.student.toLowerCase().includes(q.toLowerCase()) || f.counselor.toLowerCase().includes(q.toLowerCase()))
  ), [q, rating, status, store.feedbacks]);

  const newCount = store.feedbacks.filter((f) => f.status === "New").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={store.role === "student" ? "My Feedback" : "Feedback Management"}
        description={store.role === "student" ? "Rate your counseling sessions." : "Review student feedback and evaluate counseling effectiveness."}
        actions={
          store.role === "student" ? (
            <SubmitFeedbackDialog />
          ) : newCount > 0 ? (
            <Button
              variant="outline"
              onClick={() => {
                store.markAllFeedbackReviewed();
                toast.success(`Marked ${newCount} feedback items as reviewed`);
              }}
            >
              <Check className="mr-2 h-4 w-4" />Mark all reviewed
            </Button>
          ) : undefined
        }
      />
      <Card className="shadow-[var(--shadow-card)]">
        <CardContent className="p-4 md:p-6">
          <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search feedback..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
            </div>
            <Select value={rating} onValueChange={setRating}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Ratings</SelectItem>
                {[5, 4, 3, 2, 1].map((n) => <SelectItem key={n} value={String(n)}>{n} stars</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="New">New</SelectItem>
                <SelectItem value="Reviewed">Reviewed</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="overflow-x-auto rounded-lg border border-border/60">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead className="hidden md:table-cell">Counselor</TableHead>
                  <TableHead>Rating</TableHead>
                  <TableHead>Comment</TableHead>
                  <TableHead className="hidden sm:table-cell">Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell className="font-medium">{f.student}</TableCell>
                    <TableCell className="hidden md:table-cell text-xs">{f.counselor}</TableCell>
                    <TableCell>
                      <div className="flex gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} className={`h-3.5 w-3.5 ${i < f.rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40"}`} />
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-md text-xs text-muted-foreground">{f.comment}</TableCell>
                    <TableCell className="hidden sm:table-cell">{f.date}</TableCell>
                    <TableCell><StatusBadge status={f.status} /></TableCell>
                    <TableCell className="text-right">
                      {store.role === "student" ? (
                        <span className="text-xs text-muted-foreground">Submitted</span>
                      ) : f.status === "New" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            store.markFeedbackReviewed(f.id);
                            toast.success("Marked as reviewed");
                          }}
                        >
                          Review
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">Done</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {filtered.length === 0 && (
                  <TableRow><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">No feedback match filters.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function SubmitFeedbackDialog() {
  const store = useStore();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState("5");
  const [comments, setComments] = useState("");
  const [sessionId, setSessionId] = useState("none");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await store.submitFeedback({
        rating: Number(rating),
        comments,
        sessionId: sessionId && sessionId !== "none" ? sessionId : undefined,
      });
      setOpen(false);
      setComments("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit feedback");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="text-white" style={{ background: "var(--gradient-primary)" }}>
          <Plus className="mr-2 h-4 w-4" />Submit Feedback
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Rate your counseling</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label>Session (optional)</Label>
            <Select value={sessionId} onValueChange={setSessionId}>
              <SelectTrigger><SelectValue placeholder="Latest assigned counselor" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Assigned counselor</SelectItem>
                {store.sessions.map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.type} · {s.date}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label>Rating</Label>
            <Select value={rating} onValueChange={setRating}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {[5, 4, 3, 2, 1].map((n) => <SelectItem key={n} value={String(n)}>{n} stars</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label>Comments</Label>
            <Textarea value={comments} onChange={(e) => setComments(e.target.value)} placeholder="How was your session?" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={() => void submit()} disabled={busy} className="text-white" style={{ background: "var(--gradient-primary)" }}>
            {busy ? "Submitting..." : "Submit"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
