import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Upload, Download, History, FileBarChart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { useStore } from "@/lib/store";
import { downloadText, toCsv } from "@/lib/export";

export const Route = createFileRoute("/_app/attendance")({
  head: () => ({ meta: [
    { title: "Attendance – CounselTrack Admin" },
    { name: "description", content: "Upload and monitor student attendance." },
    { property: "og:title", content: "Attendance Management" },
    { property: "og:description", content: "Track attendance and flag students needing counseling." },
  ] }),
  component: AttendancePage,
});

function AttendancePage() {
  const store = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [page, setPage] = useState(1);
  const perPage = 20;

  const counselingNeeded = useMemo(
    () => store.students.filter((s) => s.attendance < 75).length,
    [store.students],
  );
  const absentToday = useMemo(
    () => store.students.filter((s) => s.todayStatus === "Absent").length,
    [store.students],
  );

  const pageCount = Math.max(1, Math.ceil(store.students.length / perPage));
  const shown = store.students.slice((page - 1) * perPage, page * perPage);

  const downloadTemplate = () => {
    const csv = toCsv(
      ["Hall Ticket", "Date", "Status"],
      store.students.slice(0, 3).map((s) => [s.hallTicket, new Date().toISOString().slice(0, 10), s.todayStatus]),
    );
    downloadText("attendance-template.csv", csv);
    toast.success("Template downloaded");
  };

  const generateReport = () => {
    const csv = toCsv(
      ["hallTicket", "name", "department", "attendance", "todayStatus", "counseling"],
      store.students.map((s) => [
        s.hallTicket,
        s.name,
        s.department,
        s.attendance,
        s.todayStatus,
        s.attendance < 75 ? "Needed" : "Normal",
      ]),
    );
    downloadText(`attendance-report-${new Date().toISOString().slice(0, 10)}.csv`, csv);
    store.bumpReportsGenerated();
    toast.success("Attendance report downloaded");
  };

  const onUpload = async (file: File) => {
    try {
      await store.importAttendanceFile(file);
      store.pushAttendanceUpload({
        filename: file.name,
        date: new Date().toISOString().slice(0, 10),
        records: 0,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Attendance import failed");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Management"
        description="Upload attendance sheets and automatically flag students needing counseling."
        actions={
          <>
            <Button variant="outline" onClick={downloadTemplate}><Download className="mr-2 h-4 w-4" />Template</Button>
            <Button variant="outline" onClick={() => setHistoryOpen(true)}><History className="mr-2 h-4 w-4" />History</Button>
            <Button variant="outline" onClick={generateReport}><FileBarChart className="mr-2 h-4 w-4" />Report</Button>
            <Button className="text-white" style={{ background: "var(--gradient-primary)" }} onClick={() => fileRef.current?.click()}>
              <Upload className="mr-2 h-4 w-4" />Upload
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.xlsx,.xls,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onUpload(f);
                e.target.value = "";
              }}
            />
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        {[
          { label: "Total Students", value: store.students.length, tone: "text-primary" },
          { label: "Counseling Needed", value: counselingNeeded, tone: "text-rose-600" },
          { label: "Absent Today", value: absentToday, tone: "text-orange-600" },
        ].map((m) => (
          <Card key={m.label} className="shadow-[var(--shadow-card)]">
            <CardContent className="p-5">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">{m.label}</div>
              <div className={`mt-2 text-3xl font-bold ${m.tone}`}>{m.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="shadow-[var(--shadow-card)]">
        <CardContent className="p-4 md:p-6">
          <div className="overflow-x-auto rounded-lg border border-border/60">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Hall Ticket</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Dept</TableHead>
                  <TableHead className="min-w-[180px]">Attendance</TableHead>
                  <TableHead>Today</TableHead>
                  <TableHead>Counseling Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((s) => {
                  const need = s.attendance < 75;
                  return (
                    <TableRow key={s.id} className={need ? "bg-rose-50/60" : s.todayStatus === "Absent" ? "bg-orange-50/60" : ""}>
                      <TableCell className="font-mono text-xs">{s.hallTicket}</TableCell>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell>{s.department}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Progress value={s.attendance} className="h-2 w-24" />
                          <span className={`text-xs font-semibold ${need ? "text-rose-600" : "text-emerald-600"}`}>{s.attendance}%</span>
                        </div>
                      </TableCell>
                      <TableCell><StatusBadge status={s.todayStatus} /></TableCell>
                      <TableCell><StatusBadge status={need ? "Counseling Needed" : "Normal"} /></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-muted-foreground">Showing {shown.length} of {store.students.length}</div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
              <div className="text-sm">Page {page} / {pageCount}</div>
              <Button variant="outline" size="sm" disabled={page === pageCount} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Upload History</DialogTitle></DialogHeader>
          <div className="max-h-80 space-y-2 overflow-y-auto">
            {store.attendanceHistory.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">No uploads yet.</p>
            )}
            {store.attendanceHistory.map((h) => (
              <div key={h.id} className="flex items-center justify-between rounded-lg border border-border/60 p-3 text-sm">
                <div>
                  <div className="font-medium">{h.filename}</div>
                  <div className="text-xs text-muted-foreground">{h.date}</div>
                </div>
                <div className="text-xs font-semibold text-primary">{h.records} records</div>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setHistoryOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
