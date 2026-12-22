import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Upload, Download, Plus, Search, Eye, Pencil, Trash2, KeyRound, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { DEPARTMENTS, YEARS, SECTIONS, type Student } from "@/lib/mock-data";
import { useStore } from "@/lib/store";
import { downloadText, toCsv } from "@/lib/export";

export const Route = createFileRoute("/_app/students")({
  head: () => ({ meta: [
    { title: "Students – CounselTrack Admin" },
    { name: "description", content: "Manage student records, uploads, and assignments." },
    { property: "og:title", content: "Student Management – CounselTrack" },
    { property: "og:description", content: "Manage student records for CounselTrack." },
  ] }),
  component: StudentsPage,
});

function StudentsPage() {
  const store = useStore();
  const isCounselor = store.role === "counselor";
  const fileRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [dept, setDept] = useState("all");
  const [year, setYear] = useState("all");
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<Student | null>(null);
  const [editing, setEditing] = useState<Student | null>(null);
  const [notesFor, setNotesFor] = useState<Student | null>(null);
  const [discussion, setDiscussion] = useState("");
  const [sessionNotes, setSessionNotes] = useState("");
  const [actionPlan, setActionPlan] = useState("");
  const perPage = 8;

  const filtered = useMemo(() => store.students.filter((s) =>
    (dept === "all" || s.department === dept) &&
    (year === "all" || s.year === year) &&
    (s.name.toLowerCase().includes(q.toLowerCase()) || s.hallTicket.toLowerCase().includes(q.toLowerCase()))
  ), [store.students, q, dept, year]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / perPage));
  const shown = filtered.slice((page - 1) * perPage, page * perPage);

  const downloadTemplate = () => {
    const csv = toCsv(
      ["hallTicket", "name", "email", "mobile", "department", "year", "section"],
      [["22CS1001", "Sample Student", "sample@college.edu", "9876543210", "CSE", "1", "A"]],
    );
    downloadText("student-template.csv", csv);
    toast.success("Template downloaded");
  };

  const onUpload = async (file: File) => {
    try {
      await store.importStudentsFile(file);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import failed");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isCounselor ? "Assigned Students" : "Student Management"}
        description={isCounselor ? "Students assigned to you, including counseling-needed flags from attendance rules." : "Upload rosters, add students individually, and manage records."}
        actions={
          isCounselor ? undefined : (
          <>
            <Button variant="outline" onClick={downloadTemplate}><Download className="mr-2 h-4 w-4" />Template</Button>
            <Button variant="outline" onClick={() => fileRef.current?.click()}><Upload className="mr-2 h-4 w-4" />Upload Excel</Button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onUpload(f);
                e.target.value = "";
              }}
            />
            <AddStudentDialog onAdd={(s) => store.addStudent(s)} />
          </>
          )
        }
      />

      <Card className="shadow-[var(--shadow-card)]">
        <CardContent className="p-4 md:p-6">
          <div className="mb-4 grid gap-3 md:grid-cols-[1fr_auto_auto]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search by name or hall ticket..." value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className="pl-9" />
            </div>
            <Select value={dept} onValueChange={(v) => { setDept(v); setPage(1); }}>
              <SelectTrigger className="w-full md:w-40"><SelectValue placeholder="Department" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={year} onValueChange={(v) => { setYear(v); setPage(1); }}>
              <SelectTrigger className="w-full md:w-32"><SelectValue placeholder="Year" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Years</SelectItem>
                {YEARS.map((y) => <SelectItem key={y} value={y}>Year {y}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border/60">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Hall Ticket</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="hidden lg:table-cell">Email</TableHead>
                  <TableHead className="hidden md:table-cell">Mobile</TableHead>
                  <TableHead>Dept</TableHead>
                  <TableHead className="hidden sm:table-cell">Year</TableHead>
                  <TableHead className="hidden sm:table-cell">Sec</TableHead>
                  {!isCounselor && <TableHead className="hidden xl:table-cell">Counselor</TableHead>}
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono text-xs">{s.hallTicket}</TableCell>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell className="hidden lg:table-cell text-muted-foreground">{s.email}</TableCell>
                    <TableCell className="hidden md:table-cell">{s.mobile}</TableCell>
                    <TableCell>{s.department}</TableCell>
                    <TableCell className="hidden sm:table-cell">{s.year}</TableCell>
                    <TableCell className="hidden sm:table-cell">{s.section}</TableCell>
                    {!isCounselor && <TableCell className="hidden xl:table-cell text-xs">{s.counselor}</TableCell>}
                    <TableCell><StatusBadge status={s.status} /></TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button size="icon" variant="ghost" title="View" onClick={() => setViewing(s)}><Eye className="h-4 w-4" /></Button>
                        {isCounselor && (
                          <Button size="icon" variant="ghost" title="Session notes" onClick={() => setNotesFor(s)}>
                            <FileText className="h-4 w-4" />
                          </Button>
                        )}
                        {!isCounselor && (
                          <>
                        <Button size="icon" variant="ghost" title="Edit" onClick={() => setEditing(s)}><Pencil className="h-4 w-4" /></Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Reset password"
                          onClick={() => {
                            const pw = store.resetEntityPassword(s.id, s.hallTicket);
                            toast.success(`Password reset to ${pw}`);
                          }}
                        >
                          <KeyRound className="h-4 w-4" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button size="icon" variant="ghost" className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete this student?</AlertDialogTitle>
                              <AlertDialogDescription>This will permanently remove {s.name} ({s.hallTicket}).</AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => {
                                  store.deleteStudent(s.id);
                                  toast.success("Student deleted");
                                }}
                                className="bg-destructive text-destructive-foreground"
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {shown.length === 0 && (
                  <TableRow><TableCell colSpan={10} className="py-10 text-center text-muted-foreground">No students match filters.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-muted-foreground">Showing {shown.length} of {filtered.length}</div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
              <div className="text-sm">Page {page} / {pageCount}</div>
              <Button variant="outline" size="sm" disabled={page === pageCount} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Student Details</DialogTitle></DialogHeader>
          {viewing && (
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <Detail label="Hall Ticket" value={viewing.hallTicket} />
              <Detail label="Name" value={viewing.name} />
              <Detail label="Email" value={viewing.email} />
              <Detail label="Mobile" value={viewing.mobile} />
              <Detail label="Department" value={viewing.department} />
              <Detail label="Year / Section" value={`${viewing.year} / ${viewing.section}`} />
              {!isCounselor && <Detail label="Counselor" value={viewing.counselor} />}
              <Detail label="Status" value={viewing.status} />
              <Detail label="Attendance" value={`${viewing.attendance}%`} />
              <Detail label="Today" value={viewing.todayStatus} />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewing(null)}>Close</Button>
            {viewing && !isCounselor && (
              <Button onClick={() => { setEditing(viewing); setViewing(null); }}>Edit</Button>
            )}
            {viewing && isCounselor && (
              <Button onClick={() => { setNotesFor(viewing); setViewing(null); }}>Add session notes</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!notesFor} onOpenChange={(o) => !o && setNotesFor(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Session notes · {notesFor?.name}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Write notes about this student. They will appear in Counseling Records.</p>
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label>Discussion</Label>
              <Textarea value={discussion} onChange={(e) => setDiscussion(e.target.value)} placeholder="What was discussed?" />
            </div>
            <div className="grid gap-1.5">
              <Label>Counselor notes</Label>
              <Textarea value={sessionNotes} onChange={(e) => setSessionNotes(e.target.value)} placeholder="Your remarks about the student" />
            </div>
            <div className="grid gap-1.5">
              <Label>Action plan</Label>
              <Textarea value={actionPlan} onChange={(e) => setActionPlan(e.target.value)} placeholder="Follow-up actions" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNotesFor(null)}>Cancel</Button>
            <Button
              className="text-white"
              style={{ background: "var(--gradient-primary)" }}
              onClick={() => {
                if (!notesFor) return;
                if (!sessionNotes.trim()) return toast.error("Please write session notes");
                void store.addStudentSession(notesFor.id, {
                  discussion,
                  counselorRemarks: sessionNotes,
                  actionPlan,
                }).then(() => {
                  setNotesFor(null);
                  setDiscussion("");
                  setSessionNotes("");
                  setActionPlan("");
                }).catch(() => {});
              }}
            >
              Save notes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <StudentFormDialog
        open={!!editing}
        student={editing}
        onOpenChange={(o) => !o && setEditing(null)}
        onSave={(patch) => {
          if (!editing) return;
          store.updateStudent(editing.id, patch);
          toast.success("Student updated");
          setEditing(null);
        }}
      />
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium">{value || "—"}</div>
    </div>
  );
}

function AddStudentDialog({ onAdd }: { onAdd: (s: Omit<Student, "id">) => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    hallTicket: "", name: "", email: "", mobile: "", department: "CSE", year: "1", section: "A",
  });
  const submit = () => {
    if (!form.hallTicket || !form.name) return toast.error("Hall ticket and name required");
    onAdd({
      ...form,
      counselor: "Unassigned", status: "Active", attendance: 100, todayStatus: "Present",
    });
    toast.success("Student added. Default password = hall ticket.");
    setForm({ hallTicket: "", name: "", email: "", mobile: "", department: "CSE", year: "1", section: "A" });
    setOpen(false);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="text-white" style={{ background: "var(--gradient-primary)" }}><Plus className="mr-2 h-4 w-4" />Add Student</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Add New Student</DialogTitle></DialogHeader>
        <StudentFields form={form} setForm={(patch) => setForm((f) => ({ ...f, ...patch }))} />
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={submit} className="text-white" style={{ background: "var(--gradient-primary)" }}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function StudentFormDialog({
  open, student, onOpenChange, onSave,
}: {
  open: boolean;
  student: Student | null;
  onOpenChange: (o: boolean) => void;
  onSave: (patch: Partial<Student>) => void;
}) {
  const [form, setForm] = useState({
    hallTicket: "", name: "", email: "", mobile: "", department: "CSE", year: "1", section: "A", status: "Active" as Student["status"],
  });

  useEffect(() => {
    if (student) {
      setForm({
        hallTicket: student.hallTicket,
        name: student.name,
        email: student.email,
        mobile: student.mobile,
        department: student.department,
        year: student.year,
        section: student.section,
        status: student.status,
      });
    }
  }, [student]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Edit Student</DialogTitle></DialogHeader>
        <StudentFields form={form} setForm={(patch) => setForm((f) => ({ ...f, ...patch }))} showStatus />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            onClick={() => {
              if (!form.hallTicket || !form.name) return toast.error("Hall ticket and name required");
              onSave(form);
            }}
            className="text-white"
            style={{ background: "var(--gradient-primary)" }}
          >
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function StudentFields({
  form, setForm, showStatus,
}: {
  form: { hallTicket: string; name: string; email: string; mobile: string; department: string; year: string; section: string; status?: Student["status"] };
  setForm: (patch: Partial<{ hallTicket: string; name: string; email: string; mobile: string; department: string; year: string; section: string; status: Student["status"] }>) => void;
  showStatus?: boolean;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Hall Ticket" value={form.hallTicket} onChange={(v) => setForm({ hallTicket: v })} />
      <Field label="Name" value={form.name} onChange={(v) => setForm({ name: v })} />
      <Field label="Email" value={form.email} onChange={(v) => setForm({ email: v })} />
      <Field label="Mobile" value={form.mobile} onChange={(v) => setForm({ mobile: v })} />
      <div className="grid gap-1.5"><Label>Department</Label>
        <Select value={form.department} onValueChange={(v) => setForm({ department: v })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5"><Label>Year</Label>
        <Select value={form.year} onValueChange={(v) => setForm({ year: v })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{YEARS.map((y) => <SelectItem key={y} value={y}>Year {y}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5"><Label>Section</Label>
        <Select value={form.section} onValueChange={(v) => setForm({ section: v })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{SECTIONS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {showStatus && (
        <div className="grid gap-1.5"><Label>Status</Label>
          <Select value={form.status} onValueChange={(v) => setForm({ status: v as Student["status"] })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="Active">Active</SelectItem>
              <SelectItem value="Inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
