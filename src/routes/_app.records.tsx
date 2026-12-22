import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Eye, Download, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { type Session } from "@/lib/mock-data";
import { useStore } from "@/lib/store";
import { downloadText, toCsv } from "@/lib/export";

export const Route = createFileRoute("/_app/records")({
  head: () => ({ meta: [
    { title: "Counseling Records – CounselTrack Admin" },
    { name: "description", content: "Search and export the history of counseling sessions." },
    { property: "og:title", content: "Counseling Records" },
    { property: "og:description", content: "Complete counseling session history." },
  ] }),
  component: RecordsPage,
});

function RecordsPage() {
  const store = useStore();
  const [q, setQ] = useState("");
  const [viewing, setViewing] = useState<Session | null>(null);

  const filtered = useMemo(() => [...store.sessions]
    .filter((s) =>
      s.student.toLowerCase().includes(q.toLowerCase()) ||
      s.counselor.toLowerCase().includes(q.toLowerCase()) ||
      s.type.toLowerCase().includes(q.toLowerCase()) ||
      s.id.toLowerCase().includes(q.toLowerCase())
    )
    .sort((a, b) => {
      const tb = b.createdAt || b.date || "";
      const ta = a.createdAt || a.date || "";
      return tb.localeCompare(ta) || String(b.id).localeCompare(String(a.id));
    }), [q, store.sessions]);

  const exportExcel = () => {
    const csv = toCsv(
      ["student", "counselor", "date", "type", "status", "notes"],
      filtered.map((s) => [s.student, s.counselor, s.date, s.type, s.status, s.remarks]),
    );
    downloadText(`counseling-records-${new Date().toISOString().slice(0, 10)}.csv`, csv);
    store.bumpReportsGenerated();
    toast.success("Exported to Excel (CSV)");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={store.role === "student" ? "Counseling History" : "Counseling Records"}
        description={store.role === "student" ? "Your counseling sessions." : "Complete history of counseling sessions."}
        actions={<Button variant="outline" onClick={exportExcel}><Download className="mr-2 h-4 w-4" />Export</Button>}
      />
      <Card className="shadow-[var(--shadow-card)]">
        <CardContent className="p-4 md:p-6">
          <div className="relative mb-4 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Search by student, counselor, or type..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
          </div>
          <div className="overflow-x-auto rounded-lg border border-border/60">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead className="hidden md:table-cell">Counselor</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="hidden sm:table-cell">Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden lg:table-cell">Notes</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.student}</TableCell>
                    <TableCell className="hidden md:table-cell text-xs">{s.counselor}</TableCell>
                    <TableCell>{s.date}</TableCell>
                    <TableCell className="hidden sm:table-cell">{s.type}</TableCell>
                    <TableCell><StatusBadge status={s.status} /></TableCell>
                    <TableCell className="hidden lg:table-cell text-xs text-muted-foreground max-w-xs truncate">{s.remarks || s.discussion || "—"}</TableCell>
                    <TableCell className="text-right">
                      <Button size="icon" variant="ghost" onClick={() => setViewing(s)}><Eye className="h-4 w-4" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
                {filtered.length === 0 && (
                  <TableRow><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">No sessions found.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Session notes · {viewing?.student}</DialogTitle></DialogHeader>
          {viewing && (
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <Field label="Student" value={viewing.student} />
              <Field label="Counselor" value={viewing.counselor} />
              <Field label="Date" value={viewing.date} />
              <Field label="Type" value={viewing.type} />
              <Field label="Status" value={viewing.status} />
              <div className="sm:col-span-2">
                <div className="text-xs text-muted-foreground">Discussion</div>
                <p className="mt-1 rounded-lg border border-border/60 bg-muted/30 p-3">{viewing.discussion || "—"}</p>
              </div>
              <div className="sm:col-span-2">
                <div className="text-xs text-muted-foreground">Counselor notes</div>
                <p className="mt-1 rounded-lg border border-border/60 bg-muted/30 p-3">{viewing.remarks || "—"}</p>
              </div>
              <div className="sm:col-span-2">
                <div className="text-xs text-muted-foreground">Action plan</div>
                <p className="mt-1 rounded-lg border border-border/60 bg-muted/30 p-3">{viewing.actionPlan || "—"}</p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewing(null)}>Close</Button>
            {viewing?.status === "Ongoing" && (
              <Button
                onClick={() => {
                  store.updateSession(viewing.id, { status: "Completed", remarks: viewing.remarks + " Session completed." });
                  toast.success("Session marked completed");
                  setViewing(null);
                }}
                className="text-white"
                style={{ background: "var(--gradient-primary)" }}
              >
                Mark Completed
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}
